<script lang="ts">
    import { onMount, onDestroy } from 'svelte';
    import type { Block } from '@/lib/incremental-engine/model.ts';
    import type { BlockPosition } from '@/lib/incremental-engine/layout-state.svelte';

    interface Props {
        block: Block;
        position: BlockPosition;
        zIndex?: number;
        onHeightChange: (id: string, height: number) => void;
    }

    let { block, position, zIndex = 1, onHeightChange }: Props = $props();

    let container: HTMLElement | undefined = $state();
    let observer: ResizeObserver;

    onMount(() => {
        observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
                // Ignore 0 height (hidden/unmounted) to prevent layout thrashing
                if (height > 0) {
                    onHeightChange(block.id, height);
                }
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
        transform: translate3d({Math.round(position.left)}px, {Math.round(position.top)}px, 0);
        width: {Math.floor(position.width)}px;
        height: auto;
        z-index: {zIndex};
        content-visibility: auto;
        contain-intrinsic-size: {Math.floor(position.width)}px {Math.round(position.height)}px;
        will-change: transform;
    "
>
    <div class="block-content">
        {#if block.type === 'img'}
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
