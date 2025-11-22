import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ViewScaleType } from '../model/types';
import { Bookmark } from '../model/Bookmark';
import { BookmarkViewModel, createViewModel } from '../viewmodel/BookmarkViewModel';
import { Button } from './ui/Button';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';

// Set up the worker source
// @ts-ignore
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PdfViewerProps {
  pdfData: Uint8Array | null;
  onOutlineLoaded: (outline: BookmarkViewModel[]) => void;
  onPageChange: (pageNumber: number) => void;
  currentPage: number;
  onPdfLoaded?: (numPages: number) => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({ pdfData, onOutlineLoaded, onPageChange, currentPage, onPdfLoaded }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [scale, setScale] = useState(1.0);
  const [numPages, setNumPages] = useState(0);

  const renderPage = useCallback(async () => {
    if (!pdfDoc || !canvasRef.current) return;
    try {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current!;
      const context = canvas.getContext('2d');
      if (!context) return;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      await page.render({ canvasContext: context, viewport: viewport }).promise;
    } catch (error) {
      console.error('Error rendering page:', error);
    }
  }, [pdfDoc, currentPage, scale]);

  useEffect(() => {
    if (!pdfData) return;
    const loadPdf = async () => {
      try {
        const loadingTask = pdfjsLib.getDocument({ data: pdfData });
        const doc = await loadingTask.promise;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        if (onPdfLoaded) onPdfLoaded(doc.numPages);
        onPageChange(1);

        const pdfOutline = await doc.getOutline();
        if (pdfOutline) {
          const processItems = async (items: any[]): Promise<Bookmark[]> => {
             return Promise.all(items.map(async (item: any) => {
                let pageNum = 1;
                try {
                    if (item.dest) {
                        const destIndex = await doc.getPageIndex(item.dest);
                        pageNum = destIndex + 1;
                    }
                } catch (e) { console.warn("Failed to resolve page dest", e); }

                const subItems = item.items ? await processItems(item.items) : [];
                
                return {
                    title: item.title,
                    pageNumber: pageNum,
                    children: subItems,
                    dest: item.dest
                };
             }));
          };
          const bookmarkTree = await processItems(pdfOutline);
          const viewModelTree = bookmarkTree.map(b => createViewModel(b));
          onOutlineLoaded(viewModelTree);
        } else {
          onOutlineLoaded([]);
        }

      } catch (error) {
        console.error('Error loading PDF:', error);
        onOutlineLoaded([]);
      }
    };
    loadPdf();
  }, [pdfData]); // Only re-run when pdfData changes

  useEffect(() => {
    renderPage();
  }, [renderPage]);

  const goToPage = useCallback((pageNumber: number) => {
    if (pageNumber >= 1 && pageNumber <= numPages) {
      onPageChange(pageNumber);
    }
  }, [numPages, onPageChange]);

  if (!pdfData) {
    return <div className="flex items-center justify-center h-full text-[var(--fg-secondary)] bg-[var(--bg-app)]">Please open a PDF file</div>;
  }

  return (
    <div className="flex flex-col h-full bg-[var(--bg-app)]">
      {/* Toolbar */}
      <div className="h-12 bg-[var(--bg-header)] flex items-center justify-center gap-4 shadow-sm z-10 border-b border-[var(--border-color)] select-none shrink-0">
        <div className="flex items-center gap-2 bg-[var(--bg-panel)] p-1 rounded border border-[var(--border-color)]">
          <Button variant="ghost" size="icon" onClick={() => goToPage(currentPage - 1)} disabled={currentPage <= 1} title="Previous Page">
            <ChevronLeft size={18} />
          </Button>
          <span className="font-mono text-sm text-[var(--fg-primary)] min-w-[80px] text-center">
            Page {currentPage} / {numPages}
          </span>
          <Button variant="ghost" size="icon" onClick={() => goToPage(currentPage + 1)} disabled={currentPage >= numPages} title="Next Page">
            <ChevronRight size={18} />
          </Button>
        </div>
        <div className="flex items-center gap-2 bg-[var(--bg-panel)] p-1 rounded border border-[var(--border-color)]">
          <Button variant="ghost" size="icon" onClick={() => setScale(s => Math.max(0.5, parseFloat((s - 0.1).toFixed(1))))} title="Zoom Out">
            <ZoomOut size={18} />
          </Button>
          <span className="font-mono text-sm text-[var(--fg-primary)] w-12 text-center">{Math.round(scale * 100)}%</span>
          <Button variant="ghost" size="icon" onClick={() => setScale(s => Math.min(3.0, parseFloat((s + 0.1).toFixed(1))))} title="Zoom In">
            <ZoomIn size={18} />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto flex justify-center p-8 bg-[var(--bg-app)] relative scrollbar-thin scrollbar-thumb-[var(--border-color)] scrollbar-track-transparent">
        <div className="relative shadow-lg shadow-black/10">
          <canvas ref={canvasRef} className="bg-white block" />
        </div>
      </div>
    </div>
  );
};