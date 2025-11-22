import React, { useState } from 'react';
import { Button } from './ui/Button';
import { Input } from './ui/Input';
import { Select } from './ui/Select';
import { RefreshCw, Play } from 'lucide-react';

interface TocGeneratorTabProps {
  onGenerate: (title: string, content: string, insertPos: number) => void;
}

export const TocGeneratorTab: React.FC<TocGeneratorTabProps> = ({ onGenerate }) => {
  // State for inputs
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [offset, setOffset] = useState('');
  const [insertPos, setInsertPos] = useState('1');
  const [numberingStyle, setNumberingStyle] = useState('decimal');

  // Mock preview data
  const previewContent = (
    <div className="w-[595px] min-h-[842px] bg-white text-black p-10 shadow-lg origin-top scale-75 mx-auto">
      <h1 className="text-2xl font-bold text-center mb-8">{title || "Table of Contents"}</h1>
      <pre className="font-serif whitespace-pre-wrap">{content || "Preview area..."}</pre>
    </div>
  );

  const handleGenerate = () => {
      const pos = parseInt(insertPos, 10) || 1;
      onGenerate(title, content, pos);
  };

  return (
    <div className="flex flex-col h-full w-full bg-[var(--bg-app)] overflow-hidden">
      {/* Main Split Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Side: Editor */}
        <div className="flex-1 flex flex-col border-r border-[var(--border-color)] p-0 min-w-0">
          {/* Title Input */}
          <div className="p-4 border-b border-[var(--border-color)] bg-[var(--bg-header)]">
            <input 
              type="text"
              className="w-full bg-transparent text-xl font-bold text-center text-[var(--fg-primary)] placeholder-[var(--fg-placeholder)] focus:outline-none border-b border-transparent focus:border-[var(--input-focus-border)] transition-colors pb-1"
              placeholder="Table of Contents Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          
          {/* Content Text Area */}
          <textarea 
            className="flex-1 bg-[var(--bg-app)] text-[var(--fg-primary)] p-4 font-mono text-sm resize-none focus:outline-none leading-relaxed"
            placeholder="Enter TOC content here...&#10;Introduction ...................... 1&#10;Chapter 1 ......................... 5"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>

        {/* Right Side: Preview */}
        <div className="flex-1 bg-[var(--bg-sidebar)] relative overflow-hidden flex flex-col">
          <div className="flex-1 overflow-auto p-8 flex justify-center">
             {/* Scale wrapper for page preview */}
             {previewContent}
          </div>

          {/* Floating Refresh Button */}
          <div className="absolute bottom-4 right-4">
            <Button size="icon" variant="default" className="rounded-full w-10 h-10 shadow-lg" title="Refresh Preview">
              <RefreshCw size={18} />
            </Button>
          </div>
        </div>
      </div>

      {/* Bottom Toolbar */}
      <div className="h-16 bg-[var(--bg-panel)] border-t border-[var(--border-color)] flex items-center px-6 gap-4 shrink-0 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="w-32">
          <Input 
            placeholder="Offset (e.g. 0)" 
            value={offset}
            onChange={(e) => setOffset(e.target.value)}
            title="Page Offset"
            className="text-center"
          />
        </div>
        <div className="w-32">
          <Input 
            placeholder="Insert Pos" 
            value={insertPos}
            onChange={(e) => setInsertPos(e.target.value)}
            title="Insert Position (Page #)"
            className="text-center"
          />
        </div>
        <div className="w-48">
          <Select 
            options={[
              { value: 'decimal', label: '1, 2, 3 ...' },
              { value: 'roman_upper', label: 'I, II, III ...' },
              { value: 'roman_lower', label: 'i, ii, iii ...' },
            ]}
            value={numberingStyle}
            onChange={(e) => setNumberingStyle(e.target.value)}
          />
        </div>
        
        <div className="flex-1"></div>

        <Button variant="primary" className="shadow-md shadow-blue-900/20" onClick={handleGenerate}>
          <Play size={16} className="mr-2 fill-current" />
          Generate TOC Page
        </Button>
      </div>
    </div>
  );
};