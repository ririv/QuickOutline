<script lang="ts">
    import { onMount, onDestroy } from 'svelte';
    import type { Block } from '@/lib/incremental-engine/types';

    export let block: Block;
    export let top: number = 0;
    export let left: number = 0;
    export let width: number = 0;
    export let zIndex: number = 0;
    
    // Callback to report height changes
    export let onHeightChange: (id: string, height: number) => void;

    let container: HTMLElement;
    let observer: ResizeObserver;

    onMount(() => {
        observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                // borderBoxSize is preferred for precision
                const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
                // Add a small buffer or check if significantly changed to avoid loops?
                // Usually not needed if the parent handles it correctly.
                onHeightChange(block.id, height);
            }
        });
        
        if (container) {
            observer.observe(container);
        }
    });

    onDestroy(() => {
        if (observer) {
            observer.disconnect();
        }
    });
</script>

<div 
    bind:this={container}
    class="virtual-block"
    data-id={block.id}
    style="
        transform: translate3d({left}px, {top}px, 0);
        width: {width}px;
        z-index: {zIndex};
    "
>
    <!-- Use a wrapper for content isolation -->
    <div class="block-content">
        {#if block.type === 'img'}
             <!-- Special handling for images if needed, usually just HTML -->
             {@html block.content}
        {:else}
             {@html block.content}
        {/if}
    </div>
</div>

<style>
    .virtual-block {
        position: absolute;
        top: 0;
        left: 0;
        /* Critical: Separate layout */
        contain: layout; 
        box-sizing: border-box;
        /* Ensure cursor interactions work */
        pointer-events: auto; 
    }

    .block-content {
        /* Prevent margin collapsing leaking out */
        overflow: hidden; 
    }

    /* Style resets to match Paged.js defaults or expected markdown styles */
    :global(.virtual-block p) {
        margin: 0;
        padding-bottom: 1em;
        line-height: 1.5;
    }
    :global(.virtual-block h1, .virtual-block h2, .virtual-block h3) {
        margin: 0;
        padding-bottom: 0.5em;
        padding-top: 0.5em;
    }
</style>
