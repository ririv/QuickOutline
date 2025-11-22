import React from 'react';
import { Button } from './ui/Button';
import { AlignJustify, Code } from 'lucide-react';
import { Method } from '../services/OutlineService';

interface TextSubViewProps {
  content: string;
  onChange: (val: string) => void;
  onAutoFormat: () => void;
  parseMethod: Method;
  onMethodChange: (method: Method) => void;
}

export const TextSubView: React.FC<TextSubViewProps> = ({ 
  content, 
  onChange, 
  onAutoFormat,
  parseMethod,
  onMethodChange
}) => {
  
  const placeholderText = `请输入目录文本，格式如下：

按序号：
1 我是标题 1
1.1 我是子标题 2
1.1.1 我是子子标题 3
(此方式如有缩进将会自动去除，最终生成的PDF中标题中也会带序号)

按缩进（推荐使用制表符Tab键）：
我是标题 1
    我是子标题 2
        我是子子标题 3
(此方式如有序号将会视作标题保留)`;

  // Tab Indent Handling (replicating EditorTextArea.java logic)
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = textarea.value;
      
      const lines = value.substring(start, end).split('\n');
      const isMultiLine = lines.length > 1;
      
      // Expand selection to full lines if multiline
      let lineStart = value.lastIndexOf('\n', start - 1) + 1;
      let lineEnd = value.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = value.length;
      
      // If single line cursor (not selection), just insert tab
      if (start === end && !e.shiftKey) {
          const newValue = value.substring(0, start) + '\t' + value.substring(end);
          onChange(newValue);
          // Need to restore cursor position next tick, or use a ref
          setTimeout(() => {
              textarea.selectionStart = textarea.selectionEnd = start + 1;
          }, 0);
          return;
      }

      // For formatting block (Shift+Tab or Multi-line Tab)
      const textToProcess = value.substring(lineStart, lineEnd);
      const processLines = textToProcess.split('\n');
      
      const newLines = processLines.map(line => {
          if (e.shiftKey) {
              // Unindent: Remove 1 tab or up to 4 spaces
              return line.replace(/^(\t| {1,4})/, '');
          } else {
              // Indent
              return '\t' + line;
          }
      });
      
      const newTextBlock = newLines.join('\n');
      const newValue = value.substring(0, lineStart) + newTextBlock + value.substring(lineEnd);
      
      onChange(newValue);
      
      // Restore selection
      setTimeout(() => {
          textarea.selectionStart = lineStart;
          textarea.selectionEnd = lineStart + newTextBlock.length;
      }, 0);
    }
  };

  return (
    <div className="flex h-full w-full bg-[var(--bg-panel)] text-[var(--fg-primary)]">
      {/* Main Editor Area */}
      <div className="flex-1 relative">
        <textarea
          className="w-full h-full bg-transparent text-[var(--fg-primary)] p-8 font-mono text-sm resize-none focus:outline-none leading-relaxed border-none placeholder-[var(--fg-placeholder)]"
          value={content}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholderText}
          spellCheck={false}
        />
      </div>

      {/* Right Control Panel */}
      <div className="w-28 border-l border-[var(--border-divider)] bg-[var(--bg-sidebar)] flex flex-col items-center py-6 shrink-0">
        {/* VSCode Button */}
        <Button 
            className="mb-4 w-20 bg-[var(--el-color-plain-primary-bg)] text-[var(--el-color-primary)] border-[var(--el-color-plain-primary-border)] hover:bg-[var(--el-color-primary)] hover:text-white text-xs" 
            title="调用 VSCode 编辑"
        >
          <Code size={14} className="mr-1" />
          VSCode
        </Button>

        <div className="flex-1 flex flex-col justify-center items-center w-full gap-4">
            <Button 
                className="w-20 h-auto py-2 text-xs bg-[var(--el-color-plain-primary-bg)] text-[var(--el-color-primary)] border-[var(--el-color-plain-primary-border)] hover:bg-[var(--el-color-primary)] hover:text-white" 
                onClick={onAutoFormat} 
                title="自动格式化缩进"
            >
              <AlignJustify size={14} className="mr-1" />
              自动缩进
            </Button>
            
            <div className="text-[10px] text-[var(--el-color-info)] text-center leading-tight px-2">
                Tip: 选中后按下 Tab | Shift+Tab 键即可快速缩进
            </div>
        </div>

        <div className="flex flex-col gap-3 w-full px-3 pb-4 mt-auto">
          <label className="flex items-center gap-2 text-xs text-[var(--fg-secondary)] cursor-pointer select-none hover:text-[var(--el-color-primary)] transition-colors">
            <input 
              type="radio" 
              name="method" 
              checked={parseMethod === Method.SEQ} 
              onChange={() => onMethodChange(Method.SEQ)}
              className="accent-[var(--el-color-primary)] w-3.5 h-3.5 cursor-pointer" 
            />
            按序号
          </label>
          <label className="flex items-center gap-2 text-xs text-[var(--fg-secondary)] cursor-pointer select-none hover:text-[var(--el-color-primary)] transition-colors">
            <input 
              type="radio" 
              name="method" 
              checked={parseMethod === Method.INDENT} 
              onChange={() => onMethodChange(Method.INDENT)}
              className="accent-[var(--el-color-primary)] w-3.5 h-3.5 cursor-pointer" 
            />
            按缩进
          </label>
        </div>
      </div>
    </div>
  );
};
