import Taro from '@tarojs/taro';

export const MAX_LOCAL_PDF_BYTES = 30 * 1024 * 1024;

export async function readLocalFile(filePath: string): Promise<ArrayBuffer> {
  const fileSystem = Taro.getFileSystemManager();
  return new Promise((resolve, reject) => {
    fileSystem.readFile({
      filePath,
      success(result) {
        if (typeof result.data === 'string') {
          reject(new Error('读取 PDF 时返回了文本数据'));
          return;
        }
        resolve(result.data);
      },
      fail(error) {
        reject(new Error(`读取 PDF 失败：${error.errMsg}`));
      },
    });
  });
}

export async function writeOutputPdf(data: ArrayBuffer): Promise<string> {
  const filePath = `${Taro.env.USER_DATA_PATH}/quickoutline-output.pdf`;
  const fileSystem = Taro.getFileSystemManager();
  await new Promise<void>((resolve, reject) => {
    fileSystem.writeFile({
      filePath,
      data,
      success: () => resolve(),
      fail: (error) => reject(new Error(`保存 PDF 失败：${error.errMsg}`)),
    });
  });
  return filePath;
}
