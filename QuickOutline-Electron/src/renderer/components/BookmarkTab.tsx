import React, { useState, useEffect, useCallback } from 'react';
import { ViewScaleType } from '../model/types';
import { BookmarkViewModel } from '../viewmodel/BookmarkViewModel';
import { outlineService, Method } from '../services/OutlineService';
import { ContextMenu, MenuOption } from './ContextMenu';
import { BookmarkBottomPane } from './BookmarkBottomPane';
import { TextSubView } from './TextSubView';
import { TreeSubView } from './TreeSubView';

interface BookmarkTabProps {
  outline: BookmarkViewModel[];
  setOutline: (outline: BookmarkViewModel[] | ((prev: BookmarkViewModel[]) => BookmarkViewModel[])) => void;
  onSave: (outlineToSave: BookmarkViewModel[], offset: number, scaleType: ViewScaleType) => void;
  onNavigate: (pageNumber: number) => void;
  currentPage: number;
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  targetId: string;
}

export const BookmarkTab: React.FC<BookmarkTabProps> = ({ outline, setOutline, onSave, onNavigate, currentPage }) => {
  const [viewMode, setViewMode] = useState<'text' | 'tree'>('text');
  const [textValue, setTextValue] = useState('');
  const [offset, setOffset] = useState('');
  const [parseMethod, setParseMethod] = useState<Method>(Method.SEQ);
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({ visible: false, x: 0, y: 0, targetId: '' });

  useEffect(() => {
    if (viewMode === 'tree' || !textValue) {
       setTextValue(outlineService.serializeText(outline));
    }
  }, [outline, viewMode]); 

  const handleSwitchView = () => {
    if (viewMode === 'text') {
      const newOutline = outlineService.parseText(textValue, parseMethod);
      setOutline(newOutline);
      setViewMode('tree');
    } else {
      const newText = outlineService.serializeText(outline);
      setTextValue(newText);
      setViewMode('text');
    }
  };

  const handleTextChange = (val: string) => {
    setTextValue(val);
  };

  const handleDeleteAll = () => {
    if (confirm("删除所有书签?")) {
      setOutline([]);
      setTextValue("");
    }
  };

  const handleGetContents = (mode: 'bookmark' | 'toc') => {
    console.log(`Get contents mode: ${mode}`);
  };

  const handleSetContents = (scale: 'fit-height' | 'fit-width' | 'actual') => {
    let outlineToSave = outline;
    if (viewMode === 'text') {
         const newOutline = outlineService.parseText(textValue, parseMethod);
         setOutline(newOutline);
         outlineToSave = newOutline;
    }
    
    let viewScaleType: ViewScaleType = 'NONE';
    switch (scale) {
        case 'fit-height': viewScaleType = 'FIT_TO_HEIGHT'; break;
        case 'fit-width': viewScaleType = 'FIT_TO_WIDTH'; break;
        case 'actual': viewScaleType = 'ACTUAL_SIZE'; break;
    }

    const offsetNum = parseInt(offset, 10) || 0;
    onSave(outlineToSave, offsetNum, viewScaleType);
  };

  const toggleExpand = useCallback((id: string) => setOutline(prev => outlineService.toggleExpand(prev, id)), [setOutline]);
  const renameItem = useCallback((id: string, newTitle: string) => setOutline(prev => outlineService.renameItem(prev, id, newTitle)), [setOutline]);
  const deleteItem = useCallback((id: string) => setOutline(prev => outlineService.deleteItem(prev, id)), [setOutline]);
  const addSibling = useCallback((targetId: string) => setOutline(prev => outlineService.addSibling(prev, targetId, 1)), [setOutline]);
  const addChild = useCallback((targetId: string) => setOutline(prev => outlineService.addChild(prev, targetId, 1)), [setOutline]);
  const promoteItem = useCallback((id: string) => setOutline(prev => outlineService.promoteItem(prev, id)), [setOutline]);
  const demoteItem = useCallback((id: string) => setOutline(prev => outlineService.demoteItem(prev, id)), [setOutline]);

  const handleContextMenu = useCallback((e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, targetId: id });
  }, []);

  const closeContextMenu = () => setContextMenu({ ...contextMenu, visible: false });

  const menuOptions: MenuOption[] = [
    { label: '重命名', action: () => { const newTitle = prompt("输入新标题:"); if (newTitle) renameItem(contextMenu.targetId, newTitle); } },
    { label: '添加同级项', action: () => addSibling(contextMenu.targetId) },
    { label: '添加子项', action: () => addChild(contextMenu.targetId) },
    { label: '升级 (Shift+Tab)', action: () => promoteItem(contextMenu.targetId) },
    { label: '降级 (Tab)', action: () => demoteItem(contextMenu.targetId) },
    { label: '删除', danger: true, action: () => { if (confirm("确认删除?")) deleteItem(contextMenu.targetId); } }
  ];

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-app)]" onClick={closeContextMenu}>
      <div className="flex-1 overflow-hidden relative">
        {viewMode === 'text' ? (
          <TextSubView 
            content={textValue} 
            onChange={handleTextChange} 
            onAutoFormat={() => setTextValue(outlineService.autoFormat(textValue))}
            parseMethod={parseMethod}
            onMethodChange={setParseMethod}
          />
        ) : (
          <TreeSubView 
            outline={outline}
            onNavigate={onNavigate}
            currentPage={currentPage}
            onToggleExpand={toggleExpand}
            onContextMenu={handleContextMenu}
          />
        )}
        {contextMenu.visible && <ContextMenu {...contextMenu} options={menuOptions} onClose={closeContextMenu} />}
      </div>
      <BookmarkBottomPane 
        offset={offset}
        onOffsetChange={setOffset}
        onDelete={handleDeleteAll}
        onGetContents={handleGetContents}
        onSetContents={handleSetContents}
        viewMode={viewMode}
        onSwitchView={handleSwitchView}
      />
    </div>
  );
};