import Taro from '@tarojs/taro';
import type { RustBookmark } from 'outline-parser/rustBookmark';

export type UploadDocumentResponse = {
  documentId: string;
  fileName: string;
  pageCount: number;
  outline: RustBookmark;
};

type WriteOutlineResponse = {
  type: 'ready';
  documentId: string;
  downloadPath: string;
};

export async function uploadDocument(filePath: string): Promise<UploadDocumentResponse> {
  const response = await Taro.uploadFile({
    url: `${API_BASE_URL}/api/documents`,
    filePath,
    name: 'file',
  });
  return parseResponse<UploadDocumentResponse>(response.statusCode, response.data);
}

export async function writeOutline(
  documentId: string,
  outline: RustBookmark,
): Promise<WriteOutlineResponse> {
  const response = await Taro.request<WriteOutlineResponse | { message?: string }>({
    url: `${API_BASE_URL}/api/documents/${documentId}/outline`,
    method: 'PUT',
    data: { outline, offset: 0, viewMode: 'NONE' },
    header: { 'content-type': 'application/json' },
  });
  if (response.statusCode < 200 || response.statusCode >= 300) {
    throw new Error(readError(response.data));
  }
  return response.data as WriteOutlineResponse;
}

export async function downloadAndOpen(downloadPath: string): Promise<void> {
  const response = await Taro.downloadFile({ url: `${API_BASE_URL}${downloadPath}` });
  if (response.statusCode !== 200) throw new Error('下载 PDF 失败');
  await Taro.openDocument({
    filePath: response.tempFilePath,
    fileType: 'pdf',
    showMenu: true,
  });
}

function parseResponse<T>(statusCode: number, raw: string): T {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('服务器返回了无法识别的数据');
  }
  if (statusCode < 200 || statusCode >= 300) throw new Error(readError(data));
  return data as T;
}

function readError(value: unknown): string {
  if (typeof value === 'object' && value !== null && 'message' in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === 'string') return message;
  }
  return '请求失败';
}
