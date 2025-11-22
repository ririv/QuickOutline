import React, { useState, useCallback, useEffect } from 'react';
import { PdfViewer } from './components/PdfViewer';
import { ActivityBar } from './components/ActivityBar';
import { BookmarkTab } from './components/BookmarkTab';
import { PageLabelTab } from './components/PageLabelTab';
import { TocGeneratorTab } from './components/TocGeneratorTab'; 
import { MarkdownTab } from './components/MarkdownTab'; 
import { PageLabelRule, ViewScaleType } from './model/types';
import { BookmarkViewModel } from './viewmodel/BookmarkViewModel';
import { Bookmark } from './model/Bookmark';
import { Button } from './components/ui/Button';
import { FolderOpen, Moon, Sun } from 'lucide-react';
import { useToast } from './components/ui/ToastContainer';
import { outlineService } from './services/OutlineService'; 

// 更新全局 API 定义
declare global {
  interface Window {
    electronAPI: {
      openFile: () => Promise<{ filePath: string; content: Uint8Array } | null>;
      savePdfOutline: (filePath: string, outline: Bookmark[], offset: number, scaleType: ViewScaleType) => Promise<boolean>; 
      savePdfPageLabels: (filePath: string, rules: PageLabelRule[]) => Promise<boolean>; 
      getPageLabels: (filePath: string) => Promise<PageLabelRule[]>;
      readSpecificFile: (filePath: string) => Promise<{ filePath: string; content: Uint8Array } | null>; 
      generateTocPage: (filePath: string, outline: Bookmark[], title: string, insertPos: number) => Promise<boolean>; 
      on: (channel: string, callback: (event: any, ...args: any[]) => void) => void;
    }
  }
}

function App() {
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [pdfOutline, setPdfOutline] = useState<BookmarkViewModel[]>([]); // 使用新的 ViewModel
  const [pageLabelRules, setPageLabelRules] = useState<PageLabelRule[]>([]); 
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<string>('bookmark');
  const [isDarkMode, setIsDarkMode] = useState(false); 
  
  const { showToast } = useToast();

  useEffect(() => {
    // 默认设置为浅色
    document.documentElement.classList.remove('dark');
  }, []);

  const toggleTheme = () => {
    document.documentElement.classList.toggle('dark');
    setIsDarkMode(!isDarkMode);
  }
  
  const handleOpenFileLogic = async (path?: string) => {
    try {
      let result;
      if (path) {
          result = await window.electronAPI.readSpecificFile(path);
      } else {
          result = await window.electronAPI.openFile();
      }

      if (result) {
        setFileName(result.filePath);
        setPdfData(result.content);
        setPdfOutline([]); 
        setPageLabelRules([]);
        setCurrentPage(1);
        setTotalPages(0);

        const labels = await window.electronAPI.getPageLabels(result.filePath);
        if (labels) {
            setPageLabelRules(labels);
        }
      }
    } catch (err) {
      console.error("Failed to open file:", err);
      showToast("打开文件失败", "error");
    }
  };

  const handleOpenFile = () => handleOpenFileLogic();

  // 保存书签
  const handleSaveOutline = async (outlineToSave: BookmarkViewModel[], offset: number, scaleType: ViewScaleType) => {
    if (!fileName || !outlineToSave) return;
    try {
      const pureModel = outlineService.stripViewModels(outlineToSave);
      await window.electronAPI.savePdfOutline(fileName, pureModel, offset, scaleType);
      showToast('书签保存成功!', 'success');
    } catch (err) {
      console.error("Failed to save PDF outline:", err);
      showToast('书签保存失败。', 'error');
    }
  };

  // 保存页码标签
  const handleSavePageLabels = async (rulesToSave: PageLabelRule[]) => {
    if (!fileName || !rulesToSave) return;
    try {
      await window.electronAPI.savePdfPageLabels(fileName, rulesToSave);
      showToast('页码标签已应用!', 'success');
    } catch (err) {
      console.error("Failed to apply PDF page labels:", err);
      showToast('应用页码标签失败。', 'error');
    }
  };

  // 生成 TOC 页面
  const handleGenerateTocPage = async (title: string, tocContent: string, insertPos: number) => {
      if (!fileName) {
          showToast("请先打开一个 PDF 文件。", "warning");
          return;
      }
      const outlineModels = outlineService.parseTextToPureModel(tocContent); 
      if (outlineModels.length === 0) {
          showToast("TOC 内容为空或格式无效。", "warning");
          return;
      }
      
      try {
          await window.electronAPI.generateTocPage(fileName, outlineModels, title, insertPos);
          showToast("TOC 页面生成成功!", "success");
      } catch (err) {
          console.error("Failed to generate TOC page:", err);
          showToast("TOC 页面生成失败。", "error");
      }
  };

  const handleNavigate = useCallback((pageNumber: number) => {
    setCurrentPage(pageNumber);
    setActiveTab('preview');
  }, []);

  const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
              // @ts-ignore: Electron exposes 'path' on File object
              const path = file.path; 
              handleOpenFileLogic(path);
          } else {
              showToast("请拖放 PDF 文件。", "warning");
          }
      }
  };

  const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
  };

  return (
    <div 
        className="flex flex-col h-screen w-screen bg-[var(--bg-app)] text-[var(--fg-primary)]"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
    >
      <header className="h-10 bg-[var(--bg-header)] flex items-center px-4 gap-2 border-b border-[var(--border-divider)] shrink-0 select-none">
        <span className="text-sm font-semibold text-[var(--fg-primary)] mr-4">QuickOutline</span>
        <input 
            type="text"
            value={fileName} 
            placeholder="请选择或者拖拽PDF文件到窗口" 
            readOnly 
            className="flex-1 bg-transparent text-sm px-2 py-1 placeholder:text-[var(--fg-secondary)] focus:outline-none"
        />
        <Button variant="ghost" size="icon" onClick={handleOpenFile} title="浏览文件">
            <FolderOpen size={16} />
        </Button>
        
        <div className="w-px h-6 bg-[var(--border-divider)] mx-2"></div>
        
        <Button variant="ghost" size="icon" onClick={toggleTheme} title="切换主题">
            {isDarkMode ? <Sun size={16} /> : <Moon size={16} />}
        </Button>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <ActivityBar activeTab={activeTab} onTabChange={setActiveTab} />

        <main className="flex-1 bg-[var(--bg-app)] relative flex flex-col min-w-0">
          {activeTab === 'bookmark' && (
            <BookmarkTab 
                key={fileName} // Re-mount component on file change
                outline={pdfOutline} 
                setOutline={setPdfOutline}
                onSave={handleSaveOutline} 
                onNavigate={handleNavigate}
                currentPage={currentPage}
            />
          )}
          
          {activeTab === 'toc' && (
            <TocGeneratorTab 
                onGenerate={handleGenerateTocPage}
            />
          )}

          {activeTab === 'labels' && ( 
            <PageLabelTab
              key={fileName}
              initialRules={pageLabelRules}
              onSave={handleSavePageLabels}
              totalPages={totalPages}
            />
          )}

          {activeTab === 'preview' && (
            <PdfViewer 
                pdfData={pdfData} 
                onOutlineLoaded={setPdfOutline} 
                onPageChange={setCurrentPage}
                currentPage={currentPage}
                onPdfLoaded={setTotalPages}
            />
          )}
          
          {activeTab === 'markdown' && (
            <MarkdownTab />
          )}

          {activeTab !== 'bookmark' && activeTab !== 'toc' && activeTab !== 'labels' && activeTab !== 'preview' && activeTab !== 'markdown' && (
             <div className="flex items-center justify-center h-full text-[var(--fg-secondary)] select-none">
                功能 "{activeTab}" 尚未实现。
             </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default App