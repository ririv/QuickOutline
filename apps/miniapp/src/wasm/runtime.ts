import Taro from '@tarojs/taro';
import {
  parseRustOutlineDocumentJson,
  type RustBookmark,
  type RustOutlineDocument,
} from 'outline-parser/rustBookmark';

export type LocalOutlineDocument = RustOutlineDocument;

type WorkerRequest =
  | { type: 'readOutline'; requestId: number; pdf: ArrayBuffer }
  | { type: 'writeOutline'; requestId: number; pdf: ArrayBuffer; outline: RustBookmark; offset: number };

type WorkerResponse =
  | { type: 'outlineReady'; requestId: number; documentJson: string }
  | { type: 'pdfReady'; requestId: number; pdf: ArrayBuffer }
  | { type: 'failed'; requestId: number; message: string }
  | { type: 'diagnostic'; requestId: number; event: string; details: unknown };

type PendingRequest =
  | {
      type: 'outline';
      resolve(value: LocalOutlineDocument): void;
      reject(error: Error): void;
      timeout: ReturnType<typeof setTimeout>;
    }
  | {
      type: 'pdf';
      resolve(value: ArrayBuffer): void;
      reject(error: Error): void;
      timeout: ReturnType<typeof setTimeout>;
    };

type RuntimeState =
  | { type: 'idle' }
  | {
      type: 'running';
      worker: ReturnType<typeof Taro.createWorker>;
      nextRequestId: number;
      pending: Map<number, PendingRequest>;
    };

type RunningState = Extract<RuntimeState, { type: 'running' }>;

const WORKER_PATH = 'workers/pdf-abi1.js';
const OPERATION_TIMEOUT_MS = 120_000;

let runtimeState: RuntimeState = { type: 'idle' };

export function readOutlineLocally(pdf: ArrayBuffer): Promise<LocalOutlineDocument> {
  return sendRequest<LocalOutlineDocument>('outline', (requestId) => ({
    type: 'readOutline',
    requestId,
    pdf,
  }));
}

export function writeOutlineLocally(
  pdf: ArrayBuffer,
  outline: RustBookmark,
  offset: number,
): Promise<ArrayBuffer> {
  return sendRequest<ArrayBuffer>('pdf', (requestId) => ({
    type: 'writeOutline',
    requestId,
    pdf,
    outline,
    offset,
  }));
}

function sendRequest<T>(
  expected: 'outline' | 'pdf',
  createRequest: (requestId: number) => WorkerRequest,
): Promise<T> {
  return enqueueRequest(getRunningState(), expected, createRequest);
}

function enqueueRequest<T>(
  state: RunningState,
  expected: 'outline' | 'pdf',
  createRequest: (requestId: number) => WorkerRequest,
): Promise<T> {
  const requestId = state.nextRequestId;
  state.nextRequestId += 1;

  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      state.pending.delete(requestId);
      reject(new Error('本地 PDF 处理超过两分钟，操作已终止'));
    }, OPERATION_TIMEOUT_MS);
    const pending = expected === 'outline'
      ? {
          type: 'outline' as const,
          resolve: resolve as (value: LocalOutlineDocument) => void,
          reject,
          timeout,
        }
      : {
          type: 'pdf' as const,
          resolve: resolve as (value: ArrayBuffer) => void,
          reject,
          timeout,
        };
    state.pending.set(requestId, pending);
    try {
      state.worker.postMessage(createRequest(requestId));
    } catch (error) {
      clearTimeout(timeout);
      state.pending.delete(requestId);
      reject(toError(error, '无法向 PDF Worker 发送任务'));
    }
  });
}

function getRunningState(): RunningState {
  if (runtimeState.type === 'running') return runtimeState;
  const worker = Taro.createWorker(WORKER_PATH);
  const running: RunningState = {
    type: 'running',
    worker,
    nextRequestId: 1,
    pending: new Map(),
  };
  worker.onMessage((message) => handleMessage(running, message));
  worker.onProcessKilled(() => {
    rejectAll(running, new Error('PDF Worker 已被系统终止，请重新操作'));
    runtimeState = { type: 'idle' };
  });
  runtimeState = running;
  return running;
}

function handleMessage(
  state: RunningState,
  value: unknown,
): void {
  if (!isWorkerResponse(value)) {
    rejectAll(state, new Error('PDF Worker 返回了无效数据'));
    return;
  }
  if (value.type === 'diagnostic') {
    console.info(`[PDF整理助手/Worker] ${value.event}`, value.details);
    return;
  }
  const pending = state.pending.get(value.requestId);
  if (!pending) return;
  clearTimeout(pending.timeout);
  state.pending.delete(value.requestId);

  if (value.type === 'failed') {
    pending.reject(new Error(value.message));
  } else if (value.type === 'outlineReady' && pending.type === 'outline') {
    try {
      pending.resolve(parseRustOutlineDocumentJson(value.documentJson));
    } catch (error) {
      pending.reject(toError(error, '无法读取 WASM 目录结果'));
    }
  } else if (value.type === 'pdfReady' && pending.type === 'pdf') {
    pending.resolve(value.pdf);
  } else {
    pending.reject(new Error('PDF Worker 返回的结果类型与请求不一致'));
  }
}

function isWorkerResponse(value: unknown): value is WorkerResponse {
  if (typeof value !== 'object' || value === null) return false;
  if (!('type' in value) || !('requestId' in value)) return false;
  const message = value as { type?: unknown; requestId?: unknown };
  if (typeof message.requestId !== 'number') return false;
  if (message.type === 'outlineReady') {
    return typeof (value as { documentJson?: unknown }).documentJson === 'string';
  }
  if (message.type === 'pdfReady') return (value as { pdf?: unknown }).pdf instanceof ArrayBuffer;
  if (message.type === 'failed') return typeof (value as { message?: unknown }).message === 'string';
  if (message.type !== 'diagnostic') return false;
  const diagnostic = value as { event?: unknown };
  return typeof diagnostic.event === 'string';
}

function rejectAll(
  state: RunningState,
  error: Error,
): void {
  for (const pending of state.pending.values()) {
    clearTimeout(pending.timeout);
    pending.reject(error);
  }
  state.pending.clear();
}

function toError(value: unknown, context: string): Error {
  return value instanceof Error ? new Error(`${context}：${value.message}`) : new Error(context);
}
