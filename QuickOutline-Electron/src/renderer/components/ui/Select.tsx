import React from 'react';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({ label, options, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-1 w-full">
      {label && <label className="text-xs text-[var(--fg-secondary)] ml-0.5">{label}</label>}
      <div className="relative">
        <select 
          className={`appearance-none w-full bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--fg-primary)] text-sm rounded-sm px-2 py-1.5 pr-6 focus:outline-none focus:border-[var(--el-color-primary)] focus:ring-1 focus:ring-[var(--el-color-primary-shadow)] transition-colors disabled:opacity-50 ${className}`}
          {...props}
        >
          {options.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <div className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--fg-secondary)]">
          <svg width="8" height="4" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1 1L5 5L9 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </div>
    </div>
  );
};
