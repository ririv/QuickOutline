<script lang="ts">
    import { onMount } from 'svelte';
    import VirtualBlock from './VirtualBlock.svelte';
    import { LayoutState } from '@/lib/incremental-engine/layout-state.svelte';
    import type { Block, LayoutConfig } from '@/lib/incremental-engine/types';

    // Input Data
    let props = $props();
    
    // Internal state for scrolling to bypass prop issues
    let internalScrollTop = $state(0);
    let internalViewportHeight = $state(800);

    const config = $derived(props.config || {
        pageWidth: 794,
        pageHeight: 1123,
        marginTop: 40,
        marginBottom: 40,
        marginLeft: 40,
        marginRight: 40
    });
    const blocks = $derived(props.blocks || []);
    // Fallback to props if provided, but prioritize internal listener
    const scrollTop = $derived(internalScrollTop || props.scrollTop || 0);
    const viewportHeight = $derived(internalViewportHeight || props.viewportHeight || 800);
    const debugId = props.debugId || 'default';

    // Reactive State Manager
    const layout = new LayoutState(config);
    
    let rootEl: HTMLElement | undefined = $state();

    onMount(() => {
        // Find the closest scrollable ancestor
        let scroller = rootEl?.parentElement;
        while (scroller) {
            const style = window.getComputedStyle(scroller);
            if (style.overflowY === 'auto' || style.overflowY === 'scroll' || scroller.classList.contains('viewport-container')) {
                break;
            }
            scroller = scroller.parentElement;
        }

        if (scroller) {
            const update = () => {
                internalScrollTop = scroller.scrollTop;
                internalViewportHeight = scroller.clientHeight;
            };
            scroller.addEventListener('scroll', update);
            // Initial sync
            update();
            
            // Watch for resize
            const ro = new ResizeObserver(update);
            ro.observe(scroller);
            
            return () => {
                scroller.removeEventListener('scroll', update);
                ro.disconnect();
            };
        } else {
            console.warn('[VirtualPagedView] No scroll container found!');
        }
    });

    const blockHeights = new Map<string, number>();
    (window as any)[`__debug_blockHeightsMap_${debugId}`] = blockHeights;
    
    let updateScheduled = false;

    // --- Virtualization Logic ---
    let visibleRange = $derived.by(() => {
        // Debug exposure
        (window as any)[`__debug_scroll_${debugId}`] = { scrollTop, viewportHeight };
        return layout.getVisiblePageRange(scrollTop, viewportHeight);
    });
    
    let visiblePageIndices = $derived.by(() => {
        const indices = [];
        const maxPage = layout.pages.length - 1;
        const end = Math.min(visibleRange.end, maxPage);
        for (let i = visibleRange.start; i <= end; i++) {
            if (i >= 0) indices.push(i);
        }
        // Debug exposure
        (window as any)[`__debug_visibleIndices_${debugId}`] = indices;
        return indices;
    });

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
        const old = blockHeights.get(id);
        if (old === newHeight) return;
        
        blockHeights.set(id, newHeight);
        scheduleUpdate();
    }
</script>

<div bind:this={rootEl} class="virtual-paged-view" style="height: {layout.totalHeight}px; width: {config.pageWidth}px;">
    
    <!-- Layer 1: Page Backgrounds -->
    <div class="layer-pages">
        {#each visiblePageIndices as pageIndex (pageIndex)}
            {@const pageTop = (config.pageHeight + 20) * pageIndex}
            <div 
                class="page-sheet"
                style="
                    height: {config.pageHeight}px; 
                    width: {config.pageWidth}px;
                    top: {pageTop}px;
                "
            >
                <div class="page-number">{pageIndex + 1}</div>
            </div>
        {/each}
    </div>

    <!-- Layer 2: Content Blocks -->
    <div class="layer-content">
        {#each visiblePageIndices as pageIndex (pageIndex)}
            {@const pageBlockList = layout.pageBlocks.get(pageIndex) || []}
            {#each pageBlockList as block (block.id)}
                {@const position = layout.positions.get(block.id)}
                {#if position}
                    <VirtualBlock 
                        {block}
                        {position}
                        onHeightChange={handleBlockHeightChange}
                    />
                {/if}
            {/each}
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