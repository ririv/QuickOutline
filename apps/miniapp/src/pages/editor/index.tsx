import { Button, Image, Input, ScrollView, Text, View } from '@tarojs/components';
import Taro, { useDidShow } from '@tarojs/taro';
import type { BookmarkUI } from 'outline-parser/bookmark';
import { createBookmark, withBookmarkIdGenerator } from 'outline-parser/bookmarkUtils';
import { toRustBookmark } from 'outline-parser/rustBookmark';
import { findNode, getVisibleNodes, insertNode, moveNode, removeNode } from 'outline-parser/treeUtils';
import { resolveDisplayedPageNumber, type PageNumberDisplayMode } from 'outline-parser/pageOffset';
import { useMemo, useState } from 'react';

import helpIcon from '../../../../../src/assets/icons/help.svg';
import offsetIcon from '../../../../../src/assets/icons/offset.svg';
import {
  createPageOffsetInput,
  parsePageOffsetInput,
  requirePageOffset,
  type PageOffsetInput,
} from '../../domain/pageOffset';
import { cloneBookmarkTree, documentSession, type DocumentSession } from '../../domain/session';
import { writeOutputPdf } from '../../services/localFile';
import { writeOutlineLocally } from '../../wasm/runtime';
import './index.scss';

type ScreenState =
  | { type: 'ready' }
  | { type: 'saving' }
  | { type: 'failed'; message: string };

type OffsetHelpState = { type: 'closed' } | { type: 'open' };

export default function EditorPage() {
  const [session, setSession] = useState<DocumentSession | null>(() => documentSession.get());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [screen, setScreen] = useState<ScreenState>({ type: 'ready' });
  const [offsetInput, setOffsetInput] = useState<PageOffsetInput>(() => (
    createPageOffsetInput(documentSession.get()?.offset ?? 0)
  ));
  const [offsetHelp, setOffsetHelp] = useState<OffsetHelpState>({ type: 'closed' });
  const [pageNumberDisplayMode, setPageNumberDisplayMode] = useState<PageNumberDisplayMode>('original');

  useDidShow(() => {
    const current = documentSession.get();
    setSession(current);
    setOffsetInput(createPageOffsetInput(current?.offset ?? 0));
  });
  const nodes = useMemo(() => session ? getVisibleNodes(session.root.children) : [], [session]);
  const selected = useMemo(() => {
    if (!session || !selectedId) return null;
    return findNode(session.root.children, selectedId)?.node ?? null;
  }, [session, selectedId]);

  const updateTree = (mutate: (root: BookmarkUI) => void) => {
    if (!session) return;
    mutate(session.root);
    const next = { ...session, root: { ...session.root, children: [...session.root.children] } };
    documentSession.set(next);
    setSession(next);
    setScreen({ type: 'ready' });
  };

  const updateSelected = (patch: Partial<Pick<BookmarkUI, 'title' | 'pageNum'>>) => {
    if (!selectedId) return;
    updateTree((root) => {
      const found = findNode(root.children, selectedId);
      if (found) Object.assign(found.node, patch);
    });
  };

  const addTopLevel = () => updateTree((root) => {
    const node = createMiniappBookmark(1);
    root.children.push(node);
    setSelectedId(node.id);
  });

  const addRelative = (position: 'after' | 'inside') => {
    if (!selectedId) return;
    updateTree((root) => {
      const node = createMiniappBookmark(1);
      insertNode(root.children, selectedId, position, node);
      setSelectedId(node.id);
    });
  };

  const removeSelected = async () => {
    if (!selectedId || !selected) return;
    const result = await Taro.showModal({
      title: '删除目录节点',
      content: `确定删除“${selected.title}”及其所有子级吗？`,
      confirmText: '删除',
      confirmColor: '#c9362b',
    });
    if (!result.confirm) return;
    updateTree((root) => { removeNode(root.children, selectedId); });
    setSelectedId(null);
  };

  const clearOutline = async () => {
    const result = await Taro.showModal({
      title: '清空目录',
      content: '确定清空全部目录节点吗？',
      confirmText: '清空',
      confirmColor: '#c9362b',
    });
    if (!result.confirm) return;
    updateTree((root) => { root.children = []; });
    setSelectedId(null);
  };

  const resetOutline = async () => {
    if (!session) return;
    const result = await Taro.showModal({
      title: '重置目录',
      content: '确定放弃当前目录修改，恢复为 PDF 原始目录吗？',
      confirmText: '重置',
      confirmColor: '#c9362b',
    });
    if (!result.confirm) return;
    const next = { ...session, root: cloneBookmarkTree(session.originalRoot) };
    documentSession.set(next);
    setSession(next);
    setSelectedId(null);
    setScreen({ type: 'ready' });
  };

  const moveSelected = (direction: 'up' | 'down' | 'promote' | 'demote') => {
    if (!selectedId) return;
    updateTree((root) => {
      const found = findNode(root.children, selectedId);
      if (!found) return;
      if (direction === 'up' && found.index > 0) {
        moveNode(root.children, selectedId, found.list[found.index - 1].id, 'before');
      } else if (direction === 'down' && found.index < found.list.length - 1) {
        moveNode(root.children, selectedId, found.list[found.index + 1].id, 'after');
      } else if (direction === 'promote' && found.parent) {
        moveNode(root.children, selectedId, found.parent.id, 'after');
      } else if (direction === 'demote' && found.index > 0) {
        moveNode(root.children, selectedId, found.list[found.index - 1].id, 'inside');
      }
    });
  };

  const updateOffset = (text: string) => {
    const nextInput = parsePageOffsetInput(text);
    setOffsetInput(nextInput);
    if (!session || nextInput.type !== 'valid') return;
    const nextSession = { ...session, offset: nextInput.value };
    documentSession.set(nextSession);
    setSession(nextSession);
    setScreen({ type: 'ready' });
  };

  const generatePdf = async () => {
    if (!session) return;
    try {
      setScreen({ type: 'saving' });
      const offset = requirePageOffset(offsetInput);
      const output = await writeOutlineLocally(
        session.pdfBytes,
        toRustBookmark(session.root),
        offset,
      );
      const outputPath = await writeOutputPdf(output);
      await Taro.openDocument({
        filePath: outputPath,
        fileType: 'pdf',
        showMenu: true,
      });
      setScreen({ type: 'ready' });
    } catch (error) {
      setScreen({ type: 'failed', message: error instanceof Error ? error.message : '生成 PDF 失败' });
    }
  };

  if (!session) {
    return <View className='empty-page'><Text>当前没有打开的 PDF</Text></View>;
  }

  return (
    <View className='editor-page'>
      <View className='document-header'>
        <View>
          <Text className='file-name'>{session.fileName}</Text>
          <Text className='file-meta'>{session.pageCount} 页 · {nodes.length} 个目录节点</Text>
        </View>
      </View>
      {screen.type === 'failed' && <Text className='error-banner'>{screen.message}</Text>}
      <ScrollView className='tree' scrollY onClick={() => setSelectedId(null)}>
        {nodes.length === 0 && <Text className='empty-tip'>PDF 还没有目录，请新增一级目录。</Text>}
        {nodes.map((node) => (
          <View
            key={node.id}
            className={`tree-node ${selectedId === node.id ? 'selected' : ''}`}
            style={{ paddingLeft: `${12 + (node.level - 1) * 18}px` }}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedId(node.id);
            }}
          >
            <Text className='node-title'>{node.title}</Text>
            <Text className={`node-page ${pageNumberDisplayMode === 'calculated' ? 'calculated' : ''}`}>
              {resolveDisplayedPageNumber(node.pageNum, session.offset, pageNumberDisplayMode) || '—'}
            </Text>
          </View>
        ))}
      </ScrollView>
      {selected && (
        <View className='node-editor'>
          <View className='field'>
            <Text className='label'>标题</Text>
            <Input className='input' value={selected.title} onInput={(event) => updateSelected({ title: event.detail.value })} />
          </View>
          <View className='field page-field'>
            <Text className='label'>页码</Text>
            <Input className='input' type='number' value={selected.pageNum ?? ''} onInput={(event) => updateSelected({ pageNum: event.detail.value || null })} />
          </View>
        </View>
      )}
      <View className='toolbar'>
        <View className='toolbar-group'>
          <Text className='toolbar-label'>新增</Text>
          <View className='toolbar-actions toolbar-actions-create'>
            <Button size='mini' onClick={addTopLevel}>一级</Button>
            <Button size='mini' disabled={!selected} onClick={() => addRelative('after')}>同级</Button>
            <Button size='mini' disabled={!selected} onClick={() => addRelative('inside')}>子级</Button>
          </View>
        </View>
        <View className='toolbar-group'>
          <Text className='toolbar-label'>调整</Text>
          <View className='toolbar-actions toolbar-actions-adjust'>
            <Button size='mini' disabled={!selected} onClick={() => moveSelected('up')}>上移</Button>
            <Button size='mini' disabled={!selected} onClick={() => moveSelected('down')}>下移</Button>
            <Button size='mini' disabled={!selected} onClick={() => moveSelected('promote')}>升级</Button>
            <Button size='mini' disabled={!selected} onClick={() => moveSelected('demote')}>降级</Button>
          </View>
        </View>
        <View className='toolbar-group'>
          <Text className='toolbar-label'>目录</Text>
          <View className='toolbar-actions toolbar-actions-danger'>
            {selected
              ? <Button size='mini' className='danger' onClick={removeSelected}>删除</Button>
              : <View className='toolbar-action-placeholder' />}
            <Button size='mini' className='danger' disabled={session.root.children.length === 0} onClick={clearOutline}>清空</Button>
            <Button size='mini' className='danger' onClick={resetOutline}>重置</Button>
          </View>
        </View>
      </View>
      <View className='document-actions'>
        <View className='offset-control'>
          <Text className='offset-name'>偏移量</Text>
          <Input
            className={`offset-input ${offsetInput.type === 'invalid' ? 'invalid' : ''}`}
            type='number'
            value={offsetInput.text}
            placeholder='0'
            onInput={(event) => updateOffset(event.detail.value)}
          />
          <View className='offset-help-wrap'>
            <View
              className='offset-help-button'
              onClick={() => setOffsetHelp(offsetHelp.type === 'open' ? { type: 'closed' } : { type: 'open' })}
            >
              <Image className='offset-help-icon' src={helpIcon} mode='aspectFit' />
            </View>
            {offsetHelp.type === 'open' && (
              <View className='offset-tooltip'>
                <Text>实际 PDF 页 = 目录页 + 偏移量。例如偏移量为 3 时，目录页 1 会链接到 PDF 第 4 页。</Text>
              </View>
            )}
          </View>
          <Button
            className={`offset-mode-button ${pageNumberDisplayMode === 'calculated' ? 'active' : ''}`}
            ariaLabel={pageNumberDisplayMode === 'calculated' ? '显示原始页码' : '显示计算后页码'}
            onClick={() => setPageNumberDisplayMode(
              pageNumberDisplayMode === 'original' ? 'calculated' : 'original',
            )}
          >
            <Image className='offset-mode-icon' src={offsetIcon} mode='aspectFit' />
          </Button>
        </View>
        <Button
          className='generate'
          loading={screen.type === 'saving'}
          disabled={screen.type === 'saving'}
          onClick={generatePdf}
        >生成 PDF</Button>
      </View>
    </View>
  );
}

function createMiniappBookmark(level: number): BookmarkUI {
  return withBookmarkIdGenerator(
    createMiniappBookmarkId,
    () => createBookmark('新目录', null, level),
  );
}

function createMiniappBookmarkId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
