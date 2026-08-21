import { Button, Text, View } from '@tarojs/components';
import Taro from '@tarojs/taro';
import type { BookmarkData, BookmarkUI } from 'outline-parser/bookmark';
import { fromRustBookmark } from 'outline-parser/rustBookmark';
import { useState } from 'react';

import { cloneBookmarkTree, documentSession } from '../../domain/session';
import { MAX_LOCAL_PDF_BYTES, readLocalFile } from '../../services/localFile';
import { readOutlineLocally } from '../../wasm/runtime';
import './index.scss';

type UploadState =
  | { type: 'idle' }
  | { type: 'reading'; fileName: string }
  | { type: 'failed'; message: string };

export default function IndexPage() {
  const [state, setState] = useState<UploadState>({ type: 'idle' });

  const choosePdf = async () => {
    try {
      const selected = await Taro.chooseMessageFile({
        count: 1,
        type: 'file',
        extension: ['pdf'],
      });
      const file = selected.tempFiles[0];
      if (!file) throw new Error('没有选择 PDF');
      if (file.size > MAX_LOCAL_PDF_BYTES) throw new Error('第一版仅支持 30 MB 以内的 PDF');
      setState({ type: 'reading', fileName: file.name });
      const pdfBytes = await readLocalFile(file.path);
      const result = await readOutlineLocally(pdfBytes);
      const root = expandBookmark(fromRustBookmark(result.outline));
      documentSession.set({
        fileName: file.name,
        pageCount: result.pageCount,
        offset: 0,
        pdfBytes,
        root,
        originalRoot: cloneBookmarkTree(root),
      });
      await Taro.navigateTo({ url: '/pages/editor/index' });
      setState({ type: 'idle' });
    } catch (error) {
      setState({
        type: 'failed',
        message: error instanceof Error ? error.message : '打开 PDF 失败',
      });
    }
  };

  return (
    <View className='page'>
      <View className='hero'>
        <Text className='title'>PDF整理助手</Text>
        <Text className='subtitle'>在手机上整理 PDF 书签目录</Text>
      </View>
      <View className='card'>
        <Text className='card-title'>选择一个 PDF</Text>
        <Text className='description'>PDF 只在当前设备处理，不会上传。第一版支持 30 MB 以内的文件。</Text>
        <Button
          className='primary'
          loading={state.type === 'reading'}
          disabled={state.type === 'reading'}
          onClick={choosePdf}
        >
          {state.type === 'reading' ? `正在读取 ${state.fileName}` : '从会话选择 PDF'}
        </Button>
        {state.type === 'failed' && <Text className='error'>{state.message}</Text>}
      </View>
    </View>
  );
}

function expandBookmark(bookmark: BookmarkData): BookmarkUI {
  return {
    ...bookmark,
    expanded: true,
    children: bookmark.children.map(expandBookmark),
  };
}
