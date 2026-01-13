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
    // Svelte 5 的 Map 是响应式的，但为了更细粒度的控制，我们直接操作其内部对象的属性
    public positions = $state(new Map<string, BlockPosition>());
    
    // 响应式页面列表（用于渲染背景）
    public pages = $state<Array<{ index: number, top: number }>>([]);
    
    // 总高度信号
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
     * 真正的增量布局算法 (True Incremental Layout)
     * 时间复杂度: O(D) - D 为受影响的块数量。
     * 支持高度变化、节点增删、以及早停优化。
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

        // --- 1. 寻找稳定前缀 (Scanning for the Ripple Start) ---
        // 我们需要找到第一个“失效”的块。失效的原因可能是：
        // a) 块本身的高度变了。
        // b) 块在数组中的顺序变了（增删）。
        // c) 前一个块传下来的坐标（currentY）变了，导致它的起始位置变了。
        for (let i = 0; i < blocks.length; i++) {
            const block = blocks[i];
            const h = heights.get(block.id) || 24;
            const pos = this.positions.get(block.id);

            // 检查：如果这个块放进当前位置，是否会触发换页？
            const wouldWrap = currentY + h > contentHeight && currentY > 0;
            const expectedStartPage = wouldWrap ? currentPageIndex + 1 : currentPageIndex;
            const expectedStartY = wouldWrap ? 0 : currentY;

            // 对比缓存
            if (pos && 
                Math.abs(pos.height - h) < 0.1 && 
                pos.pageIndex === expectedStartPage &&
                Math.abs(pos.top - (this.calculateGlobalTop(expectedStartY, expectedStartPage))) < 0.1
            ) {
                // 稳定！更新游标继续
                currentY = expectedStartY + h;
                currentPageIndex = expectedStartPage;
                startIndex = i + 1;
            } else {
                // 变动点！
                startIndex = i;
                break;
            }
        }

        // 如果所有块都稳定，直接返回
        if (startIndex === blocks.length) {
            this.cleanupOrphans(blocks);
            this.updatePageInfo(blocks);
            return;
        }

        // --- 2. 从 startIndex 开始执行重排 (The Ripple Propagation) ---
        for (let i = startIndex; i < blocks.length; i++) {
            const block = blocks[i];
            const h = heights.get(block.id) || 24;

            // 分页判定
            if (currentY + h > contentHeight && currentY > 0) {
                currentPageIndex++;
                currentY = 0;
            }

            const globalTop = this.calculateGlobalTop(currentY, currentPageIndex);

            // 检查收敛 (Early Exit / Convergence)
            // 如果这不是 startIndex，且新算的坐标和状态与缓存完全一致，说明涟漪消失。
            const cached = this.positions.get(block.id);
            if (i > startIndex && cached && 
                Math.abs(cached.top - globalTop) < 0.1 && 
                cached.pageIndex === currentPageIndex &&
                Math.abs(cached.height - h) < 0.1 &&
                Math.abs(cached.lastEndY - (currentY + h)) < 0.1) {
                // 后面都不用算了，因为输入和输出已经对齐了。
                break;
            }

            // 更新位置对象（直接修改属性以触发细粒度信号）
            if (!cached) {
                this.positions.set(block.id, {
                    top: globalTop,
                    left: this.config.marginLeft,
                    pageIndex: currentPageIndex,
                    height: h,
                    width: contentWidth,
                    lastEndY: currentY + h
                });
            } else {
                if (cached.top !== globalTop) cached.top = globalTop;
                if (cached.pageIndex !== currentPageIndex) cached.pageIndex = currentPageIndex;
                if (cached.height !== h) cached.height = h;
                if (cached.width !== contentWidth) cached.width = contentWidth;
                if (cached.lastEndY !== currentY + h) cached.lastEndY = currentY + h;
            }

            currentY += h;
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
            // 通过最后一个块的位置确定总页数
            const lastBlock = blocks[blocks.length - 1];
            const lastPos = this.positions.get(lastBlock.id);
            if (lastPos) {
                maxPage = lastPos.pageIndex;
            }
        }
        
        const totalPages = maxPage + 1;
        this.totalHeight = totalPages * (this.config.pageHeight + this.PAGE_GAP);
        
        // 只有当页数变化时才更新 pages 数组，减少 {#each} 压力
        if (this.pages.length !== totalPages) {
            const newPages = [];
            for (let i = 0; i < totalPages; i++) {
                newPages.push({ index: i, top: (this.config.pageHeight + this.PAGE_GAP) * i });
            }
            this.pages = newPages;
        }
    }

    private cleanupOrphans(currentBlocks: Block[]) {
        if (this.positions.size > currentBlocks.length) {
            const validIds = new Set(currentBlocks.map(b => b.id));
            for (const id of this.positions.keys()) {
                if (!validIds.has(id)) {
                    this.positions.delete(id);
                }
            }
        }
    }
}