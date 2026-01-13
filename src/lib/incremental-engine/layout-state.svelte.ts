import type { Block, LayoutConfig } from './types';

export interface BlockPosition {
    top: number;
    left: number;
    pageIndex: number;
    height: number;
    width: number;
}

export class LayoutState {
    // Reactive map of block positions
    public positions = $state(new Map<string, BlockPosition>());
    
    // Reactive list of pages (for background rendering)
    public pages = $state<Array<{ index: number, top: number }>>([]);
    
    // Total height signal
    public totalHeight = $state(0);

    private config: LayoutConfig;
    private PAGE_GAP = 20;

    constructor(config: LayoutConfig) {
        this.config = config;
    }

    public updateConfig(config: LayoutConfig) {
        this.config = config;
    }

    /**
     * Update a single block's height and trigger a selective re-layout.
     * In Svelte 5, if we only update the 'top' of subsequent blocks, 
     * ONLY those blocks' styles will update in the DOM.
     */
    public syncLayout(blocks: Block[], heights: Map<string, number>) {
        const contentHeight = this.config.pageHeight - this.config.marginTop - this.config.marginBottom;
        const contentWidth = this.config.pageWidth - this.config.marginLeft - this.config.marginRight;

        let currentPageIndex = 0;
        let currentY = 0;
        const newPages: Array<{ index: number, top: number }> = [];

        for (const block of blocks) {
            const h = heights.get(block.id) || 24;
            
            if (currentY + h > contentHeight && currentY > 0) {
                currentPageIndex++;
                currentY = 0;
            }

            const pageOffsetY = (this.config.pageHeight + this.PAGE_GAP) * currentPageIndex;
            const globalTop = this.config.marginTop + currentY + pageOffsetY;

            // Update or Create the reactive position object
            let pos = this.positions.get(block.id);
            if (!pos) {
                // Initial creation
                this.positions.set(block.id, {
                    top: globalTop,
                    left: this.config.marginLeft,
                    pageIndex: currentPageIndex,
                    height: h,
                    width: contentWidth
                });
            } else {
                // Incremental update: Svelte 5 will only trigger updates for changed properties
                if (pos.top !== globalTop) pos.top = globalTop;
                if (pos.pageIndex !== currentPageIndex) pos.pageIndex = currentPageIndex;
                if (pos.height !== h) pos.height = h;
                if (pos.width !== contentWidth) pos.width = contentWidth;
            }

            currentY += h;

            // Track page start positions for backgrounds
            if (newPages.length <= currentPageIndex) {
                newPages.push({ 
                    index: currentPageIndex, 
                    top: (this.config.pageHeight + this.PAGE_GAP) * currentPageIndex 
                });
            }
        }

        // Finalize total height
        this.totalHeight = (currentPageIndex + 1) * (this.config.pageHeight + this.PAGE_GAP);
        
        // Update pages list if length changed or first time
        if (this.pages.length !== newPages.length) {
            this.pages = newPages;
        }
    }
}
