import React from 'react';
import { BookOpen, FileText, Eye, Settings, HelpCircle, Tag } from 'lucide-react';

interface ActivityBarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const ActivityBar: React.FC<ActivityBarProps> = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'bookmark', icon: BookOpen, label: '书签编辑' },
    { id: 'labels', icon: Tag, label: '页码标签' },
    { id: 'toc', icon: FileText, label: 'TOC 生成器' },
    { id: 'markdown', icon: FileText, label: 'Markdown (待实现)' }, 
    { id: 'preview', icon: Eye, label: 'PDF 预览' },
  ];

  return (
    <div className="w-12 bg-[var(--bg-sidebar)] flex flex-col items-center py-2 border-r border-[var(--border-divider)] shrink-0">
      <div className="flex flex-col w-full items-center">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            title={tab.label}
            className={`relative w-10 h-10 flex items-center justify-center mb-1 transition-all duration-200 group focus:outline-none ${
              activeTab === tab.id 
                ? 'text-[var(--el-color-primary)]' 
                : 'text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:bg-[var(--active-item-bg)]'
            }`}
          >
            {/* Active Indicator (Left Border) */}
            {activeTab === tab.id && (
              <div className="absolute left-0 top-2 bottom-2 w-[3px] bg-[var(--el-color-primary)] rounded-r-sm"></div>
            )}
            
            <tab.icon 
                size={22} 
                strokeWidth={activeTab === tab.id ? 2 : 1.5} 
                className="transition-transform duration-200 group-hover:scale-105"
            />
          </button>
        ))}
      </div>
      
      <div className="flex-1" />
      
      <div className="flex flex-col w-full items-center border-t border-[var(--border-divider)] pt-2">
        <button className="w-10 h-10 flex items-center justify-center text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:bg-[var(--active-item-bg)] mb-1 transition-colors focus:outline-none" title="设置">
          <Settings size={20} strokeWidth={1.5} />
        </button>
        <button className="w-10 h-10 flex items-center justify-center text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:bg-[var(--active-item-bg)] mb-1 transition-colors focus:outline-none" title="帮助">
          <HelpCircle size={20} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
};