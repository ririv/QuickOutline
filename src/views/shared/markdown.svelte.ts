import { messageStore } from '@/stores/messageStore.svelte.ts';
import { printStore } from '@/stores/printStore.svelte.js';
import { markdownStore } from '@/stores/markdownStore.svelte.js';
import { invoke } from '@tauri-apps/api/core';
import { getEditorPreviewCss } from '@/lib/editor/style-converter.ts';
import markdownPreviewCss from '@/lib/editor/styles/markdown-preview.css?inline';
import { PageSectionTemplate } from '@/lib/templates/PageSectionTemplate.tsx';
import { generatePageCss } from '@/lib/preview-engine/css-generator.ts';
import { MarkdownPrintTemplate } from '@/lib/templates/MarkdownPrintTemplate.tsx';
import { PAGE_SIZES_MM } from '@/lib/types/page';
import type { EditorMode, StylesConfig } from '@/lib/editor';

import { useAdaptiveDebounce } from '@/lib/composables/useAdaptiveDebounce.ts';
import { markdownService } from '@/lib/services/MarkdownService.ts';
import { BlockSplitter, type RawBlock } from '@/lib/editor/block-splitter.ts';

// Define an interface for the editor interaction
export interface EditorInterface {
    init(content: string, mode: EditorMode, options?: Partial<StylesConfig>): void;
    getValue(): string;
}

export function useMarkdownActions() {
    const { handleRenderStats, debouncedTrigger, clearDebounce } = useAdaptiveDebounce({
        initialTime: 10,
        minTime: 10,
        maxTime: 1000,
        penaltyTime: 300,
        maxWait: 3000 // Force refresh every 3s during continuous typing
    });

    async function triggerPreview() {
        const content = markdownStore.content;
        const tableStyle = markdownStore.tableStyle;
        const enableIndentedCodeBlocks = markdownStore.enableIndentedCodeBlocks;

        if (!content) {
            await updatePreview("", tableStyle);
            return;
        }

        // Phase 1: Split Structure
        // Priority: Use blocks from CodeMirror (Stable IDs tracked by Editor)
        // Fallback: Use Lezer Splitter (Content Hash IDs)
        let rawBlocks: RawBlock[] = [];
        if (markdownStore.structuredBlocks && markdownStore.structuredBlocks.length > 0) {
             rawBlocks = markdownStore.structuredBlocks as RawBlock[];
        } else {
             rawBlocks = BlockSplitter.split(content);
        }

        // Phase 2: Render Content via Markdown-it (High Fidelity)
        const renderedBlocks = rawBlocks.map((block: RawBlock) => {
            const html = markdownService.compileHtml(block.content, {
                enableIndentedCodeBlocks
            });
            return {
                id: block.id,
                type: block.type,
                content: html
            };
        });

        // Also generate full HTML for Print/PDF export (Legacy support)
        const fullHtml = renderedBlocks.map((b: {content: string}) => b.content).join('\n');

        await updatePreview(fullHtml, tableStyle, renderedBlocks);
    }

    async function updatePreview(htmlContent: string, tableStyle: StylesConfig['tableStyle'], blocks?: any[]) {
        const editorThemeCss = getEditorPreviewCss(tableStyle, ".markdown-body");
        
        const generatedCss = `
            ${markdownPreviewCss}
            ${editorThemeCss}
        `;

        markdownStore.currentPagedContent = {
            html: `<div class="markdown-body">${htmlContent}</div>`, // Keep for PDF export
            blocks: blocks, // New: Structured Blocks for Incremental Engine
            styles: generatedCss,
            header: markdownStore.headerConfig,
            footer: markdownStore.footerConfig,
            pageLayout: markdownStore.pageLayout,
            hfLayout: markdownStore.hfLayout
        };
    }

    async function handleGenerate() {
        const pagedContent = markdownStore.currentPagedContent;
        if (!pagedContent || !pagedContent.html) {
            messageStore.add("No content to generate.", "WARNING");
            return;
        }
   
       markdownStore.isGenerating = true;
       try {
           messageStore.add("Preparing PDF resources...", "INFO");
       
           const baseUrl = '.';
       
           // Generate Header/Footer HTML
           const headerHtml = PageSectionTemplate(pagedContent.header);
           const footerHtml = PageSectionTemplate(pagedContent.footer);
       
           // Generate Page CSS
           const pageCss = generatePageCss(pagedContent.header, pagedContent.footer, pagedContent.pageLayout, pagedContent.hfLayout);
       
           // Construct full HTML for printing
       
           const fullHtml = MarkdownPrintTemplate({
              styles: pagedContent.styles,
              pageCss: pageCss,
              headerHtml: headerHtml,
              footerHtml: footerHtml,
              contentHtml: pagedContent.html,
              baseUrl: baseUrl
           });
           messageStore.add("Generating PDF...", "INFO");
            const filename = `markdown_${Date.now()}.pdf`;
            
            let modeParam = printStore.mode.toLowerCase();
            if (printStore.mode === 'HeadlessChrome') {
                modeParam = 'headless_chrome';
            }

            let dimensions: { width: number, height: number } | undefined = undefined;
            const ps = pagedContent.pageLayout.pageSize;
            if (ps.type === 'preset') {
                const std = PAGE_SIZES_MM[ps.size] || PAGE_SIZES_MM['A4'];
                if (ps.orientation === 'landscape') {
                    dimensions = { width: std[1], height: std[0] };
                } else {
                    dimensions = { width: std[0], height: std[1] };
                }
            } else {
                dimensions = { width: ps.width, height: ps.height };
            }
   
            const pdfPath = await invoke('print_to_pdf', { 
                html: fullHtml,
                filename: filename,
                mode: modeParam,
                dimensions: dimensions
            });
            
            console.log("PDF Generated at:", pdfPath);
            messageStore.add(`PDF Generated successfully!`, "SUCCESS");
   
        } catch (e: any) {
            console.error("Generate failed", e);
            messageStore.add("Failed: " + (e.message || e), "ERROR");
        } finally {
            markdownStore.isGenerating = false;
        }
    }

    function saveContent(editor: EditorInterface) {
        if (!editor) return;
        markdownStore.updateContent(editor.getValue());
    }

    return {
        handleRenderStats,
        debouncedTrigger,
        triggerPreview,
        clearDebounce,
        updatePreview,
        handleGenerate,
        saveContent
    };
}
