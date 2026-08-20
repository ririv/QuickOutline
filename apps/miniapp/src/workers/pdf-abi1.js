const RESULT_OUTLINE = 1;
const RESULT_PDF = 2;
const RESULT_ERROR = 3;
const RESULT_INTERNAL_ERROR = 4;
const IO_HEADER_LENGTH = 24;
const PROBE_COMPLETE = 0x514f0002;
const WASM_PATH = 'wasm/quickoutline_miniapp_wasm_abi1.wasm';
let exportsPromise = null;
let activeRequestId = -1;

worker.onMessage(async (message) => {
  if (!isRequest(message)) {
    worker.postMessage({ type: 'failed', requestId: -1, message: 'PDF Worker 收到了无效任务' });
    return;
  }

  activeRequestId = message.requestId;
  try {
    if (message.type === 'readOutline') {
      const documentJson = await readOutline(message.pdf);
      worker.postMessage({ type: 'outlineReady', requestId: message.requestId, documentJson });
    } else {
      const pdf = await writeOutline(message.pdf, message.outline, message.offset);
      worker.postMessage({ type: 'pdfReady', requestId: message.requestId, pdf });
    }
  } catch (error) {
    worker.postMessage({
      type: 'failed',
      requestId: message.requestId,
      message: error instanceof Error ? error.message : '本地 PDF 处理失败',
    });
  } finally {
    activeRequestId = -1;
  }
});

async function readOutline(pdf) {
  requireArrayBuffer(pdf);
  const wasm = await loadWasm();
  const result = withIoBlock(wasm, new Uint8Array(pdf), null, (ioPointer) => {
    return wasm.qo_read_outline(ioPointer);
  });
  if (result.kind !== RESULT_OUTLINE) throw readWasmError(result);
  return decodeUtf8(result.bytes);
}

async function writeOutline(pdf, outline, offset) {
  requireArrayBuffer(pdf);
  if (typeof outline !== 'object' || outline === null) throw new Error('目录数据无效');
  requireI32(offset, '页码偏移量');
  const wasm = await loadWasm();
  const outlineJson = encodeUtf8(JSON.stringify({ outline, offset }));
  const result = withIoBlock(wasm, new Uint8Array(pdf), outlineJson, (ioPointer) => {
    return wasm.qo_write_outline(ioPointer);
  });
  if (result.kind !== RESULT_PDF) throw readWasmError(result);
  const output = new Uint8Array(result.bytes.byteLength);
  output.set(result.bytes);
  return output.buffer;
}

async function loadWasm() {
  if (exportsPromise === null) {
    exportsPromise = WXWebAssembly.instantiate(WASM_PATH, {}).then((result) => {
      const instance = result?.instance?.exports ? result.instance : result;
      if (typeof instance !== 'object' || instance === null || typeof instance.exports !== 'object') {
        throw new Error(`WXWebAssembly 返回了无效实例：${describeValue(result)}`);
      }
      debugWasm('loaded', {
        abi: 'abi1',
        resultShape: result?.instance?.exports ? 'instantiatedSource' : 'instance',
        exports: Object.keys(instance.exports).sort(),
      });
      return instance.exports;
    });
  }
  return exportsPromise;
}

function withIoBlock(wasm, pdf, outline, operation) {
  if (pdf.byteLength === 0) throw new Error('不能向 WASM 传入空 PDF');
  const outlineLength = outline === null ? 0 : outline.byteLength;
  const blockLength = IO_HEADER_LENGTH + pdf.byteLength + outlineLength;
  const pointer = wasm.qo_alloc(blockLength);
  debugWasm('allocated', {
    pointer: describeValue(pointer),
    blockLength,
    memoryLength: wasm.memory.buffer.byteLength,
  });
  if (!Number.isInteger(pointer) || pointer <= 0) {
    throw new Error(`WASM 分配函数返回无效地址：${String(pointer)}`);
  }
  try {
    const block = new Uint8Array(wasm.memory.buffer, pointer, blockLength);
    block.fill(0);
    const probeResult = wasm.qo_probe(pointer);
    const probeDescriptor = new DataView(wasm.memory.buffer, pointer, IO_HEADER_LENGTH);
    const probeStage = probeDescriptor.getUint32(12, true);
    debugWasm('probe-complete', {
      probeResult: describeValue(probeResult),
      probeStage,
    });
    if (probeResult !== PROBE_COMPLETE || probeStage !== 77) {
      throw new Error(
        `WASM 调用探针失败：返回 ${describeValue(probeResult)}，执行阶段 ${probeStage}`,
      );
    }
    block.fill(0);
    const input = new DataView(wasm.memory.buffer, pointer, IO_HEADER_LENGTH);
    input.setUint32(16, pdf.byteLength, true);
    input.setUint32(20, outlineLength, true);
    block.set(pdf, IO_HEADER_LENGTH);
    if (outline !== null) block.set(outline, IO_HEADER_LENGTH + pdf.byteLength);
    const operationResult = operation(pointer);
    const descriptor = new DataView(wasm.memory.buffer, pointer, IO_HEADER_LENGTH);
    const kind = descriptor.getInt32(0, true);
    const resultPointer = descriptor.getUint32(4, true);
    const length = descriptor.getUint32(8, true);
    const stage = descriptor.getUint32(12, true);
    debugWasm('operation-complete', {
      operationResult: describeValue(operationResult),
      kind,
      resultPointer,
      length,
      stage,
      memoryLength: wasm.memory.buffer.byteLength,
    });
    if (kind === RESULT_INTERNAL_ERROR) throw new Error(`WASM 内部错误：执行阶段 ${stage}`);
    if (resultPointer === 0 || length === 0) throw new Error(`WASM 没有返回结果：执行阶段 ${stage}`);
    try {
      return { kind, bytes: new Uint8Array(wasm.memory.buffer, resultPointer, length).slice() };
    } finally {
      wasm.qo_dealloc(resultPointer, length);
    }
  } finally {
    wasm.qo_dealloc(pointer, blockLength);
  }
}

function debugWasm(event, details) {
  console.log(`[PDF整理助手/WASM] ${event}`, details);
  worker.postMessage({
    type: 'diagnostic',
    requestId: activeRequestId,
    event,
    details,
  });
}

function describeValue(value) {
  if (value === null) return 'null';
  return `${typeof value}:${String(value)}`;
}

function readWasmError(result) {
  if (result.kind !== RESULT_ERROR) return new Error(`WASM 返回了未知结果类型：${result.kind}`);
  const payload = JSON.parse(decodeUtf8(result.bytes));
  if (payload.type !== 'error') return new Error('WASM 返回了无效错误数据');
  switch (payload.code) {
    case 'invalidPdf':
      return new Error(`无法读取 PDF：${payload.message}`);
    case 'invalidOutline':
      return new Error(`目录数据无效：${payload.message}`);
    case 'pdfWriteFailed':
      return new Error(`无法写入 PDF：${payload.message}`);
    case 'serializationFailed':
      return new Error(`无法生成目录数据：${payload.message}`);
    default:
      return new Error('WASM 返回了未知错误类型');
  }
}

function encodeUtf8(value) {
  const bytes = [];
  for (const character of value) {
    const point = character.codePointAt(0);
    if (point === undefined) throw new Error('字符串包含无效字符');
    if (point <= 0x7f) {
      bytes.push(point);
    } else if (point <= 0x7ff) {
      bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
    } else if (point <= 0xffff) {
      bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    } else {
      bytes.push(
        0xf0 | (point >> 18),
        0x80 | ((point >> 12) & 0x3f),
        0x80 | ((point >> 6) & 0x3f),
        0x80 | (point & 0x3f),
      );
    }
  }
  return Uint8Array.from(bytes);
}

function decodeUtf8(bytes) {
  const points = [];
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index];
    if (first <= 0x7f) {
      points.push(first);
      index += 1;
      continue;
    }
    const width = first >= 0xf0 ? 4 : first >= 0xe0 ? 3 : first >= 0xc0 ? 2 : 0;
    if (width === 0 || index + width > bytes.length) throw new Error('WASM 返回了无效的 UTF-8 数据');
    let point = first & (0x7f >> width);
    for (let offset = 1; offset < width; offset += 1) {
      const next = bytes[index + offset];
      if ((next & 0xc0) !== 0x80) throw new Error('WASM 返回了无效的 UTF-8 数据');
      point = (point << 6) | (next & 0x3f);
    }
    points.push(point);
    index += width;
  }
  let value = '';
  for (let index = 0; index < points.length; index += 4096) {
    value += String.fromCodePoint(...points.slice(index, index + 4096));
  }
  return value;
}

function isRequest(value) {
  if (typeof value !== 'object' || value === null) return false;
  if (!Number.isInteger(value.requestId)) return false;
  if (!(value.pdf instanceof ArrayBuffer)) return false;
  if (value.type === 'readOutline') return true;
  return value.type === 'writeOutline'
    && typeof value.outline === 'object'
    && value.outline !== null
    && isI32(value.offset);
}

function requireArrayBuffer(value) {
  if (!(value instanceof ArrayBuffer)) throw new Error('PDF 数据不是 ArrayBuffer');
}

function requireI32(value, name) {
  if (!isI32(value)) throw new Error(`${name}不是有效整数`);
}

function isI32(value) {
  return Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
}
