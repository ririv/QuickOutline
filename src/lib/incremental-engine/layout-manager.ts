import type { Block, RenderedBlock, PageLayout, LayoutConfig } from './model.ts';

export class LayoutManager {
    private config: LayoutConfig;
    private blockHeights: Map<string, number> = new Map();
    
    // The master list of blocks in order
    private blocks: Block[] = [];

    constructor(config: LayoutConfig) {
        this.config = config;
    }

    public updateConfig(config: LayoutConfig) {
        this.config = config;
    }

    public setBlocks(blocks: Block[]) {
        this.blocks = blocks;
    }

    public updateBlockHeight(blockId: string, height: number) {
        this.blockHeights.set(blockId, height);
    }

    /**
     * The core function: Recalculates the position of every block.
     * This is pure math, no DOM operations.
     */
    public paginate(): PageLayout[] {
        const pages: PageLayout[] = [];
        const contentHeight = this.config.pageHeight - this.config.marginTop - this.config.marginBottom;
        const contentWidth = this.config.pageWidth - this.config.marginLeft - this.config.marginRight;

        let currentPageIndex = 0;
        let currentY = 0; // Relative to content area top
        let currentPageBlocks: RenderedBlock[] = [];

        const startNewPage = () => {
            pages.push({
                pageIndex: currentPageIndex,
                width: this.config.pageWidth,
                height: this.config.pageHeight,
                marginTop: this.config.marginTop,
                marginBottom: this.config.marginBottom,
                blocks: currentPageBlocks
            });
            currentPageIndex++;
            currentY = 0;
            currentPageBlocks = [];
        };

        for (const block of this.blocks) {
            const height = this.blockHeights.get(block.id) || 24; // Default/Estimated height
            
            // Check if block fits in current page
            if (currentY + height > contentHeight) {
                // If the block is taller than a single page, we have a problem (Splitting required).
                // MVP Strategy: If it's huge, just let it overflow the page (or clip it) 
                // but start it on a fresh page to maximize space.
                if (currentY > 0) {
                    startNewPage();
                }
            }

            // Place the block
            currentPageBlocks.push({
                blockId: block.id,
                pageIndex: currentPageIndex,
                top: this.config.marginTop + currentY, // Convert to absolute page coordinates
                left: this.config.marginLeft,
                width: contentWidth,
                height: height
            });

            currentY += height;
            
            // Handle massive blocks that overflow even a fresh page
            // For MVP, we just let currentY grow beyond contentHeight, effectively overflowing the visual page.
            // A more advanced version would force a split here.
             if (currentY > contentHeight) {
                // For the MVP, if we already started a new page and it still doesn't fit,
                // we technically should split. But since we don't support split yet,
                // we just let it sit there. The next block will definitely start on a NEW page.
                // We do NOT call startNewPage() immediately here, because that would leave the huge block
                // stranded on the previous page object but visually overflowing.
                // We'll just ensure the NEXT loop iteration triggers a new page.
            }
        }

        // Push the final page
        if (currentPageBlocks.length > 0 || pages.length === 0) {
            startNewPage();
        }

        return pages;
    }
}
