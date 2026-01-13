import type { Block, LayoutConfig } from './types';

export interface BlockPosition {
    top: number;
    left: number;
    pageIndex: number;
    height: number;
    width: number;
    // 缓存排版后的上下文，用于检测“涟漪”是否平息
    lastEndY: number; 
}

export class LayoutState {
    // Svelte 5 的 Map 响应式在修改内部对象属性时可能失效
    // 因此我们在更新位置时，采用“替换对象”的策略
    public positions = $state(new Map<string, BlockPosition>());
    
    // 响应式页面列表
    public pages = $state<Array<{ index: number, top: number }>>([]);
    
    // 总高度信号
    public totalHeight = $state(0);
    
    // 页面到 Block 的索引 (用于虚拟化渲染)
    public pageBlocks = $state(new Map<number, Block[]>());

    private config: LayoutConfig;
    private PAGE_GAP = 20;

    constructor(config: LayoutConfig) {
        this.config = config;
    }

    public updateConfig(config: LayoutConfig) {
        this.config = config;
    }

    /**
     * 真正的增量布局算法 (True Incremental Layout)
     */
    public syncLayout(blocks: Block[], heights: Map<string, number>) {
        if (blocks.length === 0) {
            this.positions.clear();
            this.updatePageInfo([]);
            return;
        }

        const contentHeight = this.config.pageHeight - this.config.marginTop - this.config.marginBottom;
        const contentWidth = this.config.pageWidth - this.config.marginLeft - this.config.marginRight;

        let currentY = 0;
        let currentPageIndex = 0;
        let startIndex = 0;

        // --- 1. 寻找稳定前缀 ---
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const h = heights.get(block.id) || 24;
            const pos = this.positions.get(block.id);

            const wouldWrap = currentY + h > contentHeight && currentY > 0;
            const expectedStartPage = wouldWrap ? currentPageIndex + 1 : currentPageIndex;
            const expectedStartY = wouldWrap ? 0 : currentY;

            if (pos && 
                Math.abs(pos.height - h) < 0.1 && 
                pos.pageIndex === expectedStartPage &&
                Math.abs(pos.top - (this.calculateGlobalTop(expectedStartY, expectedStartPage))) < 0.1
            ) {
                currentY = expectedStartY + h;
                currentPageIndex = expectedStartPage;
                startIndex = i + 1;
            } else {
                startIndex = i;
                break;
            }
        }

        // --- 2. 增量重排 ---
        if (startIndex < blocks.length) {
            for (let i = startIndex; i < blocks.length; i++) {
                const block = blocks[i];
                const h = heights.get(block.id) || 24;

                if (currentY + h > contentHeight && currentY > 0) {
                    currentPageIndex++;
                    currentY = 0;
                }

                const globalTop = this.calculateGlobalTop(currentY, currentPageIndex);
                const cached = this.positions.get(block.id);

                // Early Exit Check: 如果当前块及后续块的位置已经稳定
                if (i > startIndex && cached && 
                    Math.abs(cached.top - globalTop) < 0.1 && 
                    cached.pageIndex === currentPageIndex &&
                    Math.abs(cached.height - h) < 0.1 &&
                    Math.abs(cached.lastEndY - (currentY + h)) < 0.1) {
                    break;
                }

                // 更新位置
                const newPos: BlockPosition = {
                    top: globalTop,
                    left: this.config.marginLeft,
                    pageIndex: currentPageIndex,
                    height: h,
                    width: contentWidth,
                    lastEndY: currentY + h
                };

                // 核心修复：Svelte 5 Map 的子属性更新不具有响应性。
                // 我们通过 positions.set() 一个新对象来触发更新。
                // 只有当坐标、页码或尺寸真的变了才执行 set，避免不必要的渲染。
                if (!cached || 
                    Math.abs(cached.top - globalTop) > 0.1 || 
                    cached.pageIndex !== currentPageIndex ||
                    Math.abs(cached.height - h) > 0.1) {
                    this.positions.set(block.id, newPos);
                }

                currentY += h;
            }
        }

        // --- 3. 后处理 ---
        this.cleanupOrphans(blocks);
        this.updatePageInfo(blocks);
    }

    private calculateGlobalTop(y: number, page: number) {
        return this.config.marginTop + y + (this.config.pageHeight + this.PAGE_GAP) * page;
    }

    private updatePageInfo(blocks: Block[]) {
        let maxPage = 0;
        if (blocks.length > 0) {
            const lastBlock = blocks[blocks.length - 1];
            const lastPos = this.positions.get(lastBlock.id);
            if (lastPos) maxPage = lastPos.pageIndex;
        }
        
        const totalPages = maxPage + 1;
        this.totalHeight = totalPages * (this.config.pageHeight + this.PAGE_GAP);
        
        if (this.pages.length !== totalPages) {
            const newPages = [];
            for (let i = 0; i < totalPages; i++) {
                newPages.push({ index: i, top: (this.config.pageHeight + this.PAGE_GAP) * i });
            }
            this.pages = newPages;
        }

        const newPageBlocks = new Map<number, Block[]>();
        for (let i = 0; i <= maxPage; i++) {
            newPageBlocks.set(i, []);
        }

        for (const block of blocks) {
            const pos = this.positions.get(block.id);
            if (pos) {
                const list = newPageBlocks.get(pos.pageIndex);
                if (list) list.push(block);
            }
        }

        this.pageBlocks = newPageBlocks;
    }

    private cleanupOrphans(currentBlocks: Block[]) {
        if (this.positions.size > currentBlocks.length) {
            const validIds = new Set(currentBlocks.map(b => b.id));
            for (const id of this.positions.keys()) {
                if (!validIds.has(id)) this.positions.delete(id);
            }
        }
    }
    
    public getVisiblePageRange(scrollTop: number, viewportHeight: number, overscan = 1) {
        const pageTotalHeight = this.config.pageHeight + this.PAGE_GAP;
        if (pageTotalHeight <= 0) return { start: 0, end: 0 };

        const startPage = Math.floor(scrollTop / pageTotalHeight);
        const endPage = Math.floor((scrollTop + viewportHeight) / pageTotalHeight);

        return {
            start: Math.max(0, startPage - overscan),
            end: Math.max(0, endPage + overscan)
        };
    }
}