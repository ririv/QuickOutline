import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Button } from './ui/Button';
import { Panel } from './ui/Panel';
import { Save } from 'lucide-react';

interface MarkdownTabProps {
  // Props for future expansion (e.g. load content from file)
}

export const MarkdownTab: React.FC<MarkdownTabProps> = () => {
  const [markdown, setMarkdown] = useState<string>('# Hello Markdown\n\nStart typing here...');

  const handleSavePdf = () => {
    // TODO: Implement convert MD -> HTML -> PDF via IPC
    alert("Export to PDF feature is coming soon!");
  };

  return (
    <div className="flex h-full w-full bg-[var(--bg-app)]">
      {/* Toolbar */}
      {/* We can put a toolbar here or inside the editor panel */}
      
      {/* Editor Side */}
      <div className="flex-1 flex flex-col border-r border-[var(--border-divider)]">
        <div className="h-10 bg-[var(--bg-header)] border-b border-[var(--border-divider)] flex items-center px-4 justify-between">
            <span className="text-xs font-bold text-[var(--fg-secondary)]">MARKDOWN SOURCE</span>
            <Button size="sm" variant="ghost" onClick={handleSavePdf}>
                <Save size={14} className="mr-1"/> Export PDF
            </Button>
        </div>
        <textarea 
            className="flex-1 bg-[var(--bg-panel)] text-[var(--fg-primary)] p-4 font-mono text-sm resize-none focus:outline-none"
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="Type markdown here..."
        />
      </div>

      {/* Preview Side */}
      <div className="flex-1 flex flex-col bg-white">
        <div className="h-10 bg-[var(--bg-header)] border-b border-[var(--border-divider)] flex items-center px-4">
            <span className="text-xs font-bold text-[var(--fg-secondary)]">PREVIEW</span>
        </div>
        <div className="flex-1 overflow-y-auto p-8 prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {markdown}
            </ReactMarkdown>
        </div>
      </div>
    </div>
  );
};
