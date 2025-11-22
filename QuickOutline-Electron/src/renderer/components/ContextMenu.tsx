import React, { useEffect, useRef } from 'react';

export interface MenuOption {
  label: string;
  action: () => void;
  danger?: boolean;
}

interface ContextMenuProps {
  x: number;
  y: number;
  options: MenuOption[];
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ x, y, options, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    
    // Use mousedown to close immediately when clicking elsewhere
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Prevent menu from going off-screen
  const style: React.CSSProperties = {
    top: y,
    left: x,
  };

  return (
    <div 
      ref={menuRef}
      className="fixed bg-zinc-800 border border-zinc-600 shadow-lg rounded py-1 z-50 min-w-[150px] text-sm"
      style={style}
    >
      {options.map((opt, idx) => (
        <div
          key={idx}
          className={`px-4 py-2 cursor-pointer hover:bg-blue-600 hover:text-white transition-colors ${opt.danger ? 'text-red-400 hover:bg-red-600' : 'text-gray-200'}`}
          onClick={() => {
            opt.action();
            onClose();
          }}
        >
          {opt.label}
        </div>
      ))}
    </div>
  );
};
