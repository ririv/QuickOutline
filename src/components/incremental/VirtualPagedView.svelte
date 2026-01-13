<script lang="ts">
    import { onMount } from 'svelte';
    import VirtualBlock from './VirtualBlock.svelte';
    import { LayoutState } from '@/lib/incremental-engine/layout-state.svelte';
    import type { Block, LayoutConfig } from '@/lib/incremental-engine/types';

    // Input Data
    let { 
        blocks = [], 
        config = {
            pageWidth: 794,
            pageHeight: 1123,
            marginTop: 40,
            marginBottom: 40,
            marginLeft: 40,
            marginRight: 40
        }
    }: {
        blocks?: Block[],
        config?: LayoutConfig
    } = $props();

    // Reactive State Manager
    const layout = new LayoutState(config);
    const blockHeights = new Map<string, number>();
    
    let updateScheduled = false;

    // React to blocks change
    $effect(() => {
        if (blocks) {
            scheduleUpdate();
        }
    });

    // React to config change
    $effect(() => {
        if (config) {
            layout.updateConfig(config);
            scheduleUpdate();
        }
    });

    function scheduleUpdate() {
        if (updateScheduled) return;
        updateScheduled = true;
        requestAnimationFrame(() => {
            layout.syncLayout(blocks, blockHeights);
            updateScheduled = false;
        });
    }

    function handleBlockHeightChange(id: string, newHeight: number) {
        if (blockHeights.get(id) === newHeight) return;
        blockHeights.set(id, newHeight);
        scheduleUpdate();
    }
</script>

<div class="virtual-paged-view" style="height: {layout.totalHeight}px; width: {config.pageWidth}px;">
    
    <!-- Layer 1: Page Backgrounds -->
    <div class="layer-pages">
        {#each layout.pages as page (page.index)}
            <div 
                class="page-sheet"
                style="
                    height: {config.pageHeight}px; 
                    width: {config.pageWidth}px;
                    top: {page.top}px;
                "
            >
                <div class="page-number">{page.index + 1}</div>
            </div>
        {/each}
    </div>

    <!-- Layer 2: Content Blocks -->
    <div class="layer-content">
        {#each blocks as block (block.id)}
            {@const position = layout.positions.get(block.id)}
            {#if position}
                <VirtualBlock 
                    {block}
                    {position}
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
