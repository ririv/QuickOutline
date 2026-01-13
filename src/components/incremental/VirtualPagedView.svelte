<script lang="ts">
    import { onMount, tick } from 'svelte';
    import VirtualBlock from './VirtualBlock.svelte';
    import { LayoutManager } from '@/lib/incremental-engine/layout-manager';
    import type { Block, PageLayout, LayoutConfig, RenderedBlock } from '@/lib/incremental-engine/types';

    // Input Data
    export let blocks: Block[] = [];
    export let config: LayoutConfig = {
        pageWidth: 794, // A4 @ 96 DPI
        pageHeight: 1123,
        marginTop: 40,
        marginBottom: 40,
        marginLeft: 40,
        marginRight: 40
    };

    // State
    let layoutManager: LayoutManager;
    let pages: PageLayout[] = [];
    let flatRenderedBlocks: RenderedBlock[] = [];
    let totalHeight = 0;
    
    // Performance optimization: 
    // We use a debounce or microtask to batch layout updates
    let updateScheduled = false;

    function init() {
        layoutManager = new LayoutManager(config);
        layoutManager.setBlocks(blocks);
        refreshLayout();
    }

    // React to blocks change (e.g. external edits)
    $: if (blocks) {
        if (layoutManager) {
            layoutManager.setBlocks(blocks);
            scheduleUpdate();
        }
    }

    // React to config change (e.g. margin change)
    $: if (config && layoutManager) {
        layoutManager.updateConfig(config);
        scheduleUpdate();
    }

    function scheduleUpdate() {
        if (updateScheduled) return;
        updateScheduled = true;
        
        // Use requestAnimationFrame for visual updates
        requestAnimationFrame(() => {
            refreshLayout();
            updateScheduled = false;
        });
    }

    function refreshLayout() {
        if (!layoutManager) return;
        pages = layoutManager.paginate();
        
        // Flatten blocks for rendering
        // We also need to map the 'top' coordinate to GLOBAL coordinates for the flat list
        // Page 1 top is 0.
        // Page 2 top is (pageHeight + gap) * 1
        const PAGE_GAP = 20; 
        
        const newFlatBlocks: RenderedBlock[] = [];
        let currentGlobalTop = 0;

        pages.forEach((page, i) => {
            const pageOffsetY = (config.pageHeight + PAGE_GAP) * i;
            
            page.blocks.forEach(rb => {
                newFlatBlocks.push({
                    ...rb,
                    // The LayoutManager gives us top relative to the PAGE.
                    // We render blocks in a single absolute container, so we add the page offset.
                    top: rb.top + pageOffsetY,
                    left: rb.left // Left is typically relative to page, which is relative to container (centered?)
                });
            });
        });

        flatRenderedBlocks = newFlatBlocks;
        totalHeight = pages.length * (config.pageHeight + PAGE_GAP);
    }

    function handleBlockHeightChange(id: string, newHeight: number) {
        if (!layoutManager) return;
        
        // Check if height actually changed to avoid cycles
        // (LayoutManager could store this internally to be safer)
        layoutManager.updateBlockHeight(id, newHeight);
        scheduleUpdate();
    }

    onMount(() => {
        init();
    });
    
    // Helper to find the Block data object by ID
    function getBlockData(id: string): Block | undefined {
        return blocks.find(b => b.id === id);
    }
</script>

<div class="virtual-paged-view" style="height: {totalHeight}px; width: {config.pageWidth}px;">
    
    <!-- Layer 1: Page Backgrounds -->
    <div class="layer-pages">
        {#each pages as page, i}
            <div 
                class="page-sheet"
                style="
                    height: {config.pageHeight}px; 
                    width: {config.pageWidth}px;
                    top: {(config.pageHeight + 20) * i}px;
                "
            >
                <div class="page-number">{i + 1}</div>
            </div>
        {/each}
    </div>

    <!-- Layer 2: Content Blocks -->
    <div class="layer-content">
        {#each flatRenderedBlocks as rBlock (rBlock.blockId)}
            {@const blockData = getBlockData(rBlock.blockId)}
            {#if blockData}
                <VirtualBlock 
                    block={blockData}
                    top={rBlock.top}
                    left={rBlock.left}
                    width={rBlock.width}
                    zIndex={1}
                    onHeightChange={handleBlockHeightChange}
                />
            {/if}
        {/each}
    </div>

</div>

<style>
    .virtual-paged-view {
        position: relative;
        margin: 0 auto; /* Center in viewport */
        background-color: transparent;
    }

    .layer-pages {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        pointer-events: none; /* Let clicks pass through to blocks? Depends. */
    }

    .page-sheet {
        position: absolute;
        left: 0;
        background: white;
        box-shadow: 0 4px 15px rgba(0,0,0,0.15);
        border: 1px solid #d9d9d9;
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
        /* This layer contains the interactive elements */
    }
</style>
