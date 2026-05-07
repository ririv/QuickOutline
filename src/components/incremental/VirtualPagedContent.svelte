<script lang="ts">
    import VirtualBlock from './VirtualBlock.svelte';
    import Measurer from './Measurer.svelte';
    import type { LayoutState } from '@/lib/incremental-engine/layout-state.svelte';
    import type { Block, LayoutConfig } from '@/lib/incremental-engine/model.ts';
    import type { MeasureScheduler } from '@/lib/incremental-engine/measure-scheduler.svelte';

    // 接收响应式上下文对象
    // 这是 Svelte 5 手动挂载组件时保持响应性的最佳实践
    let { ctx }: {
        ctx: {
            layout: LayoutState,
            config: LayoutConfig,
            visiblePageIndices: number[],
            blockHeights: Map<string, number>,
            onHeightChange: (id: string, h: number) => void,
            scheduler: MeasureScheduler
        }
    } = $props();

    // 在组件内部计算可见范围，确保响应性
</script>

<div class="virtual-paged-content markdown-body" style="height: {ctx.layout.totalHeight}px; width: {ctx.config.pageWidth}px;">
    
    <!-- Layer 1: Page Backgrounds -->
    <div class="layer-pages">
        {#each ctx.visiblePageIndices as pageIndex (pageIndex)}
            {@const pageTop = (ctx.config.pageHeight + 20) * pageIndex}
            <div 
                class="page-sheet"
                style="
                    height: {ctx.config.pageHeight}px; 
                    width: {ctx.config.pageWidth}px;
                    top: {pageTop}px;
                "
            >
                <div class="page-number">{pageIndex + 1}</div>
            </div>
        {/each}
    </div>

    <!-- Layer 2: Content Blocks -->
    <div class="layer-content">
        {#each ctx.visiblePageIndices as pageIndex (pageIndex)}
            {@const pageBlockList = ctx.layout.pageBlocks.get(pageIndex) || []}
            {#each pageBlockList as block (block.id)}
                {@const position = ctx.layout.positions.get(block.id)}
                {#if position}
                    <VirtualBlock 
                        {block}
                        {position}
                        onHeightChange={ctx.onHeightChange}
                    />
                {/if}
            {/each}
        {/each}
    </div>

    <!-- Hidden Measurer for background height calculation -->
    <Measurer
        scheduler={ctx.scheduler}
        width={Math.max(0, ctx.config.pageWidth - ctx.config.marginLeft - ctx.config.marginRight)}
    />

</div>

<style>
    .virtual-paged-content {
        position: relative;
        margin: 0 auto; /* Center in viewport */
        background-color: transparent;
    }

    .layer-pages {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        pointer-events: none;
    }

    .page-sheet {
        position: absolute;
        left: 0;
        background: white;
        box-shadow: 0 4px 15px rgba(0,0,0,0.15);
        border: 1px solid #d9d9d9;
        margin: 0 !important;
        padding: 0 !important;
    }

    .page-number {
        position: absolute;
        bottom: 15px;
        right: 25px;
        color: #999;
        font-size: 12px;
        font-family: sans-serif;
    }

    .layer-content {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        z-index: 1;
        margin: 0 !important;
    }
</style>
