import React, { useEffect } from 'react';
import { CheckCircle, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastProps {
  toast: ToastMessage;
  onClose: (id: string) => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(toast.id);
    }, 3000); // Auto close after 3s (matching Java's parallelOut delay logic roughly)

    return () => clearTimeout(timer);
  }, [toast.id, onClose]);

  const styles = {
    success: "bg-[var(--el-color-message-success-bg)] border-[var(--el-color-message-success-border)] text-[var(--el-color-message-success-text)]",
    warning: "bg-[var(--el-color-message-warning-bg)] border-[var(--el-color-message-warning-border)] text-[var(--el-color-message-warning-text)]",
    info:    "bg-[var(--el-color-message-info-bg)] border-[var(--el-color-message-info-border)] text-[var(--el-color-message-info-text)]",
    error:   "bg-[var(--el-color-message-error-bg)] border-[var(--el-color-message-error-border)] text-[var(--el-color-message-error-text)]",
  };

  const icons = {
    success: <CheckCircle size={16} />,
    warning: <AlertTriangle size={16} />,
    info:    <Info size={16} />,
    error:   <XCircle size={16} />,
  };

  return (
    <div className={`flex items-center gap-2 px-4 py-3 rounded border shadow-md min-w-[300px] max-w-[400px] animate-in slide-in-from-top-2 fade-in duration-300 mb-3 ${styles[toast.type]}`}>
      <div className="shrink-0">{icons[toast.type]}</div>
      <span className="text-sm flex-1 leading-tight break-words">{toast.message}</span>
      <button onClick={() => onClose(toast.id)} className="shrink-0 hover:opacity-70">
        <X size={14} />
      </button>
    </div>
  );
};