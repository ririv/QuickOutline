import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'default' | 'plain-primary' | 'plain-important' | 'ghost' | 'text' | 'text-primary' | 'text-info' | 'danger' | 'secondary';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  active?: boolean; // For toggle buttons like graph-toggle-button
}

export const Button: React.FC<ButtonProps> = ({ 
  variant = 'primary', 
  size = 'md', 
  className = '', 
  children, 
  active = false,
  ...props 
}) => {
  // Base styles from my-button / default controls
  const baseStyles = "inline-flex items-center justify-center rounded-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--el-color-primary-shadow)] disabled:opacity-50 disabled:cursor-not-allowed font-medium select-none";
  
  const variants = {
    // JavaFX: button-primary (map to primary blue)
    primary: "bg-[var(--el-color-primary)] text-white border border-[var(--el-color-primary)] hover:brightness-105",

    // JavaFX: default-button
    default: "bg-white text-[var(--el-color-default-text)] border-[var(--el-color-default-border)] hover:bg-[var(--el-color-default-active-bg)] hover:text-[var(--el-color-primary)] hover:border-[var(--el-color-primary)]",
    
    // JavaFX: plain-button-primary
    'plain-primary': "bg-[var(--el-color-plain-primary-bg)] text-[var(--el-color-primary)] border-[var(--el-color-plain-primary-border)] hover:bg-[var(--el-color-primary)] hover:text-white hover:border-[var(--el-color-primary)]",

    // JavaFX: plain-button-important
    'plain-important': "bg-[var(--el-color-plain-important-bg)] text-[var(--el-color-important)] border-[var(--el-color-plain-important-border)] hover:bg-[var(--el-color-important)] hover:text-white hover:border-[var(--el-color-important)]",

    // Added for backward compatibility (map to plain-important or plain-primary)
    danger: "bg-[var(--el-color-important)] text-white border-[var(--el-color-important)] hover:brightness-105",
    secondary: "bg-[var(--el-color-info)] text-white border-[var(--el-color-info)] hover:brightness-105",

    // JavaFX: graph-button / text-button (transparent background)
    ghost: "bg-transparent border-transparent text-[var(--fg-primary)] hover:bg-[var(--el-color-textbtn-hover-bg)] shadow-none",
    
    // JavaFX: text-button (no specific background, just text color)
    text: "bg-transparent border-transparent text-[var(--el-color-default-text)] hover:bg-[var(--el-color-textbtn-hover-bg)] hover:text-[var(--el-color-primary)] shadow-none",
    'text-primary': "bg-transparent border-transparent text-[var(--el-color-primary)] hover:bg-[var(--el-color-textbtn-hover-bg)] shadow-none",
    'text-info': "bg-transparent border-transparent text-[var(--el-color-info)] hover:bg-[var(--el-color-textbtn-hover-bg)] shadow-none",
  };

  const sizes = {
    sm: "text-xs h-6 px-3",     // JavaFX my-button has height 35, text-xs is 12px, so px-3 is good
    md: "text-xs h-8 px-4",    // More like default button height, but using text-sm for consistency
    lg: "text-base px-4 py-2 h-10",
    icon: "p-1 w-7 h-7" 
  };
  
  // graph-toggle-button:selected
  const activeClass = active 
    ? "bg-[var(--btn-selected-bg)] text-[var(--fg-primary)]" // active text-color will be from fg-primary if not white
    : "";

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${activeClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};