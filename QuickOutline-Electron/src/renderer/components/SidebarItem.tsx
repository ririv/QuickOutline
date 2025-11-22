import React from 'react';
import { OutlineItem } from '../model/types';

interface SidebarItemProps {
  item: OutlineItem;
  onOutlineClick: (pageNumber: number) => void;
  currentPage: number;
  onToggleExpand: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}

export const SidebarItem: React.FC<SidebarItemProps> = ({ 
  item, 
  onOutlineClick, 
  currentPage, 
  onToggleExpand,
  onContextMenu
}) => {
  const isCurrentPage = item.pageNumber === currentPage;

  return (
    <div>
      <div 
        className={`flex items-center px-2 py-1 cursor-pointer text-sm rounded-sm truncate transition-colors group ${
          isCurrentPage ? 'bg-blue-700 text-white' : 'text-gray-400 hover:bg-zinc-700 hover:text-white'
        }`}
        style={{ paddingLeft: `${(item.indent || 0) * 16 + 8}px` }}
        onClick={() => item.pageNumber && onOutlineClick(item.pageNumber)}
        onContextMenu={(e) => onContextMenu(e, item.id)}
        title={item.title}
      >
        {/* Expand/Collapse Icon */}
        <span 
          className={`mr-1 w-4 h-4 flex items-center justify-center text-gray-500 hover:text-white rounded-sm ${item.items && item.items.length > 0 ? 'cursor-pointer' : 'invisible'}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleExpand(item.id);
          }}
        >
           {item.isExpanded ? '▼' : '▶'}
        </span>
        
        <span className="truncate select-none">{item.title}</span>
      </div>
      
      {/* Recursive Children */}
      {item.isExpanded && item.items && item.items.length > 0 && (
        <div>
          {item.items.map((subItem: OutlineItem) => (
            <SidebarItem 
              key={subItem.id} 
              item={subItem} 
              onOutlineClick={onOutlineClick} 
              currentPage={currentPage}
              onToggleExpand={onToggleExpand}
              onContextMenu={onContextMenu}
            />
          ))}
        </div>
      )}
    </div>
  );
};

