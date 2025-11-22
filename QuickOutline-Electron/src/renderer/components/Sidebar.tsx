import React from 'react';
import { OutlineItem } from '../model/types';
import { SidebarItem } from './SidebarItem';

interface SidebarProps {
  outline: OutlineItem[];
  onOutlineClick: (pageNumber: number) => void;
  currentPage: number;
  onToggleExpand: (id: string) => void;
  onContextMenu: (e: React.MouseEvent, id: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  outline, 
  onOutlineClick, 
  currentPage,
  onToggleExpand,
  onContextMenu
}) => {

  return (
    <div className="w-full h-full flex flex-col bg-zinc-900 select-none">
      <div className="h-8 flex items-center px-4 text-xs font-bold uppercase text-zinc-500 tracking-wider border-b border-zinc-800/50">
        Structure
      </div>
      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
        {outline.length === 0 ? (
          <div className="px-4 py-8 text-sm text-zinc-600 italic text-center">
            No outline found.<br/>
            <span className="text-xs opacity-70 mt-2 block">Use the Text Editor to create one.</span>
          </div>
        ) : (
          outline.map((item) => (
            <SidebarItem 
              key={item.id} 
              item={item} 
              onOutlineClick={onOutlineClick} 
              currentPage={currentPage}
              onToggleExpand={onToggleExpand}
              onContextMenu={onContextMenu}
            />
          ))
        )}
      </div>
    </div>
  );
};
