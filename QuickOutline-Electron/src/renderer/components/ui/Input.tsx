import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export const Input: React.FC<InputProps> = ({ label, className = '', ...props }) => {
  return (
    <div className="flex flex-col gap-1 w-full">
      {label && <label className="text-xs text-[var(--fg-secondary)] ml-0.5">{label}</label>}
      <input 
        className={`bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--fg-primary)] text-sm rounded-sm px-2 py-1.5 focus:outline-none focus:border-[var(--el-color-primary)] focus:ring-1 focus:ring-[var(--el-color-primary-shadow)] placeholder-[var(--fg-secondary)]/50 transition-colors disabled:opacity-50 ${className}`}
        {...props}
      />
    </div>
  );
};
