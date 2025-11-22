import React, { useState } from 'react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Trash2, Download, Upload, ArrowLeftRight, FileText, BookOpen } from 'lucide-react';

interface BookmarkBottomPaneProps {
  offset: string;
  onOffsetChange: (val: string) => void;
  onDelete: () => void;
  onGetContents: (mode: 'bookmark' | 'toc') => void;
  onSetContents: (scale: 'fit-height' | 'fit-width' | 'actual') => void;
  viewMode: 'text' | 'tree';
  onSwitchView: () => void;
}

export const BookmarkBottomPane: React.FC<BookmarkBottomPaneProps> = ({
  offset,
  onOffsetChange,
  onDelete,
  onGetContents,
  onSetContents,
  viewMode,
  onSwitchView
}) => {
  const [showGetPopup, setShowGetPopup] = useState(false);
  const [showSetPopup, setShowSetPopup] = useState(false);

  return (
    <div className="h-14 bg-[var(--bg-sidebar)] border-t border-[var(--border-divider)] flex items-center px-4 gap-4 shrink-0 z-20 text-[var(--fg-primary)]">
      
      {/* Delete Button (TrashIcon) */}
      <Button variant="plain-important" size="icon" onClick={onDelete} title="删除当前目录" className="w-8 h-8 rounded-md">
        <Trash2 size={16} strokeWidth={2} />
      </Button>

      <div className="flex-1 flex items-center justify-center gap-6">
        
        {/* Get Contents Button (plain-button-primary) */}
        <div className="relative" onMouseEnter={() => setShowGetPopup(true)} onMouseLeave={() => setShowGetPopup(false)}>
          {showGetPopup && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-40 bg-white border border-[var(--border-divider)] shadow-lg rounded-md p-1 flex flex-col gap-1 z-50 animate-in fade-in slide-in-from-bottom-1">
               <div className="px-3 py-1 text-[10px] font-bold text-[var(--fg-secondary)] border-b border-[var(--border-divider)] mb-1">
                  获取来源
               </div>
               <button className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 hover:text-blue-600 rounded text-xs text-[var(--fg-primary)] transition-colors text-left" onClick={() => onGetContents('bookmark')}>
                  <BookOpen size={14} />
                  <span>从 PDF 书签</span>
               </button>
               <button className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 hover:text-blue-600 rounded text-xs text-[var(--fg-primary)] transition-colors text-left" onClick={() => onGetContents('toc')}>
                  <FileText size={14} />
                  <span>智能提取 TOC</span>
               </button>
            </div>
          )}
          <Button 
            className="w-32 bg-[var(--el-color-plain-primary-bg)] text-[var(--el-color-primary)] border-[var(--el-color-plain-primary-border)] hover:bg-[var(--el-color-primary)] hover:text-white hover:border-[var(--el-color-primary)] font-medium"
          >
            获取目录
          </Button>
        </div>

        {/* Set Contents Button (plain-button-important) */}
        <div className="relative" onMouseEnter={() => setShowSetPopup(true)} onMouseLeave={() => setShowSetPopup(false)}>
           {showSetPopup && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-40 bg-white border border-[var(--border-divider)] shadow-lg rounded-md p-1 flex flex-col gap-1 z-50 animate-in fade-in slide-in-from-bottom-1">
               <div className="px-3 py-1 text-[10px] font-bold text-[var(--fg-secondary)] border-b border-[var(--border-divider)] mb-1">
                  初始视图缩放
               </div>
               <button className="text-left px-3 py-1.5 hover:bg-red-50 hover:text-red-600 rounded text-xs text-[var(--fg-primary)] transition-colors" onClick={() => onSetContents('fit-height')}>
                  适合高度
               </button>
               <button className="text-left px-3 py-1.5 hover:bg-red-50 hover:text-red-600 rounded text-xs text-[var(--fg-primary)] transition-colors" onClick={() => onSetContents('fit-width')}>
                  适合宽度
               </button>
               <button className="text-left px-3 py-1.5 hover:bg-red-50 hover:text-red-600 rounded text-xs text-[var(--fg-primary)] transition-colors" onClick={() => onSetContents('actual')}>
                  实际大小
               </button>
            </div>
          )}
          <Button 
            className="w-32 bg-[var(--el-color-plain-important-bg)] text-[var(--el-color-important)] border-[var(--el-color-plain-important-border)] hover:bg-[var(--el-color-important)] hover:text-white hover:border-[var(--el-color-important)] font-medium"
          >
            添加目录
          </Button>
        </div>

        {/* Offset Input (underlineTF) */}
        <div className="w-24 flex items-center relative group">
          <input 
            type="text"
            placeholder="偏移量" 
            value={offset} 
            onChange={(e) => onOffsetChange(e.target.value)}
            className="w-full text-center bg-transparent border-b border-[#909090] px-1 py-1 text-sm text-[var(--fg-primary)] focus:outline-none focus:border-[var(--input-focus-border)] transition-colors placeholder-[var(--fg-placeholder)] hover:border-black"
            title="页码偏移量 (+/-)"
          />
        </div>

      </div>

      {/* Switch View Button */}
      <Button 
        variant="ghost" 
        size="icon" 
        onClick={onSwitchView} 
        title={viewMode === 'text' ? "切换到树形视图" : "切换到文本视图"}
        className="w-8 h-8 rounded-md hover:bg-[var(--btn-hover-bg)]"
      >
        <ArrowLeftRight size={18} strokeWidth={2} />
      </Button>

    </div>
  );
};
