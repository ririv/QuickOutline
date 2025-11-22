import React from 'react';

interface PanelProps {
  children: React.ReactNode;
  title?: string;
  className?: string;
  actions?: React.ReactNode;
}

export const Panel: React.FC<PanelProps> = ({ children, title, className = '', actions }) => {
  return (
    <div className={`bg-[var(--bg-panel)] border border-[var(--border-color)] rounded-sm overflow-hidden flex flex-col shadow-sm ${className}`}>
      {(title || actions) && (
        <div className="px-3 py-2 border-b border-[var(--border-color)] bg-[var(--bg-header)] flex justify-between items-center">
          {title && <h3 className="text-xs font-bold text-[var(--fg-primary)] tracking-wide uppercase">{title}</h3>}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className="p-3">
        {children}
      </div>
    </div>
  );
};
