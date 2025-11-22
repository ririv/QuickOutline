import React from 'react';
import { BookmarkViewModel } from '../viewmodel/BookmarkViewModel';

interface TreeSubViewProps {
  outline: BookmarkViewModel[];
  onNavigate: (page: number) => void;
  currentPage: number;
  onToggleExpand: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}

export const TreeSubView: React.FC<TreeSubViewProps> = ({ 
  outline, 
  onNavigate, 
  currentPage, 
  onToggleExpand, 
  onContextMenu 
}) => {
  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-panel)]">
      <div className="flex h-8 bg-[var(--bg-header)] border-b border-[var(--border-color)] text-xs font-bold text-[var(--fg-secondary)] select-none">
        <div className="flex-[9] flex items-center px-4 border-r border-[var(--border-color)]">标题</div>
        <div className="flex-[1] flex items-center justify-center min-w-[60px]">页码</div>
      </div>
      <div className="flex-1 overflow-y-auto p-0 scrollbar-thin scrollbar-thumb-[var(--border-color)] scrollbar-track-transparent bg-[var(--bg-panel)]">
        {outline.length === 0 ? (
          <div className="p-8 text-center text-[var(--fg-secondary)] italic text-sm select-none">
            无书签数据。
          </div>
        ) : (
          <div className="py-0">
             {outline.map((item) => (
                <TreeRow 
                  key={item.id} 
                  item={item} 
                  level={0}
                  currentPage={currentPage}
                  onNavigate={onNavigate}
                  onToggleExpand={onToggleExpand}
                  onContextMenu={onContextMenu}
                />
             ))}
          </div>
        )}
      </div>
    </div>
  );
};

const TreeRow: React.FC<{
  item: BookmarkViewModel, 
  level: number, 
  currentPage: number,
  onNavigate: (p: number) => void,
  onToggleExpand: (id: string) => void,
  onContextMenu: (e: React.MouseEvent, id: string) => void
}> = ({ item, level, currentPage, onNavigate, onToggleExpand, onContextMenu }) => {
  const isSelected = item.model.pageNumber === currentPage;
  
  return (
    <>
      <div 
        className={`flex h-7 items-center cursor-pointer transition-colors border-b border-transparent hover:border-[var(--border-color)] ${isSelected ? 'bg-[var(--selected-item-bg)] text-[var(--selected-item-fg)]' : 'text-[var(--fg-primary)] hover:bg-[var(--active-item-bg)]'}`}
        onClick={() => item.model.pageNumber && onNavigate(item.model.pageNumber)}
        onContextMenu={(e) => onContextMenu(e, item.id)}
      >
        <div className="flex-[9] flex items-center overflow-hidden pr-2 border-r border-transparent h-full" style={{ paddingLeft: `${level * 16 + 8}px` }}>
           <span 
             className={`w-4 h-4 flex items-center justify-center mr-1 rounded-sm hover:bg-black/10 cursor-pointer ${item.children.length > 0 ? 'visible' : 'invisible'}`}
             onClick={(e) => { e.stopPropagation(); onToggleExpand(item.id); }}
           >
             <span className="text-[10px] leading-none transform transition-transform">{item.isExpanded ? '▼' : '▶'}</span>
           </span>
           <span className="truncate text-sm select-none">{item.model.title}</span>
        </div>
        <div className={`flex-[1] flex items-center justify-center text-xs font-mono h-full min-w-[60px] border-l border-[var(--border-color)] ${isSelected ? 'text-[var(--selected-item-fg)]' : 'text-[var(--fg-secondary)]'}`}>
          {item.model.pageNumber}
        </div>
      </div>
      {item.isExpanded && item.children.map(child => (
        <TreeRow 
          key={child.id} 
          item={child} 
          level={level + 1}
          currentPage={currentPage}
          onNavigate={onNavigate}
          onToggleExpand={onToggleExpand}
          onContextMenu={onContextMenu}
        />
      ))}
    </>
  );
};