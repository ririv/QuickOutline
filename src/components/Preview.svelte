<script lang="ts">
    import { onMount } from "svelte";
    import VirtualPagedView from "./incremental/VirtualPagedView.svelte";
    import Icon from "@/components/Icon.svelte";
    import type { Block, LayoutConfig } from "@/lib/incremental-engine/model.ts";
    import { PAGE_SIZES_MM, type HeaderFooterLayout, type PageLayout } from "@/lib/types/page.ts";

    const MM_TO_CSS_PX = 96 / 25.4;

    type PagedPayload = {
        html: string;
        styles: string;
        header: any;
        footer: any;
        blocks?: Block[];
        pageLayout?: PageLayout;
        hfLayout?: HeaderFooterLayout;
    };

    interface Props {
        mode?: "svg" | "image" | "paged";
        onrefresh?: () => void | Promise<void>;
        onScroll?: (top: number) => void;
        onRenderStats?: (stats: { duration: number }) => void;
        isActive?: boolean;
        pagedPayload?: PagedPayload | null;
    }

    let {
        mode = "paged",
        onrefresh,
        onScroll,
        onRenderStats,
        isActive = true,
        pagedPayload = null
    }: Props = $props();

    let container: HTMLDivElement | undefined = $state();
    let viewport: HTMLDivElement | undefined = $state();
    let slider: HTMLInputElement | undefined = $state();

    let currentScale = $state(1.0);
    let sliderPercent = $state("20%");
    let isRefreshing = $state(false); 
    let isHovering = $state(false); 

    // Scroll state for virtualization
    let scrollTop = $state(0);
    let viewportHeight = $state(800);

    // Incremental Engine State
    function pageLayoutToConfig(pageLayout?: PageLayout): LayoutConfig {
        const pageSize = pageLayout?.pageSize;
        let widthMm = PAGE_SIZES_MM.A4[0];
        let heightMm = PAGE_SIZES_MM.A4[1];

        if (pageSize?.type === 'preset') {
            const preset = PAGE_SIZES_MM[pageSize.size] ?? PAGE_SIZES_MM.A4;
            if (pageSize.orientation === 'landscape') {
                widthMm = preset[1];
                heightMm = preset[0];
            } else {
                widthMm = preset[0];
                heightMm = preset[1];
            }
        } else if (pageSize?.type === 'custom') {
            widthMm = pageSize.width;
            heightMm = pageSize.height;
        }

        const margins = pageLayout?.margins ?? { top: 20, bottom: 20, left: 20, right: 20 };

        return {
            pageWidth: Math.max(1, widthMm * MM_TO_CSS_PX),
            pageHeight: Math.max(1, heightMm * MM_TO_CSS_PX),
            marginTop: Math.max(0, margins.top * MM_TO_CSS_PX),
            marginBottom: Math.max(0, margins.bottom * MM_TO_CSS_PX),
            marginLeft: Math.max(0, margins.left * MM_TO_CSS_PX),
            marginRight: Math.max(0, margins.right * MM_TO_CSS_PX)
        };
    }

    function htmlToBlocks(html: string): Block[] {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const root = doc.body.querySelector('.markdown-body') ?? doc.body;
        return Array.from(root.children).map((element, index) => ({
            id: `legacy-${index}`,
            type: element.tagName.toLowerCase(),
            content: element.outerHTML
        }));
    }

    let blocks = $derived.by(() => {
        const payload = pagedPayload;
        // Prefer pre-parsed blocks from Lezer (Stable IDs)
        if (payload?.blocks && payload.blocks.length > 0) {
            return payload.blocks;
        }

        // Fallback for legacy data when the editor has not supplied stable blocks yet.
        if (!payload?.html) return [];
        return htmlToBlocks(payload.html);
    });

    const layoutConfig = $derived(pageLayoutToConfig(pagedPayload?.pageLayout));

    const zoomResetIcon = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 11C3.5 11 4.5 7 8 4.5C11.5 2 17 3.5 20 7.5C23 11.5 21.5 17.5 17.5 20.5C13.5 23.5 7.5 22.5 4.5 18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 5V11H9.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

    export const restoreScroll = (top: number) => {
        if (viewport) viewport.scrollTop = top;
    };

    function updateSliderBackground(val: number) {
        const min = 0.5;
        const max = 3.0;
        const percent = ((val - min) / (max - min)) * 100;
        sliderPercent = `${percent}%`;
    }

    function setZoom(scale: number) {
        scale = Math.max(0.5, Math.min(3.0, scale));
        currentScale = scale;
        if (container) {
            container.style.zoom = `${currentScale}`;
        }
        updateSliderBackground(currentScale);
    }

    function adjustZoom(delta: number) {
        let newScale = Math.round((currentScale + delta) * 10) / 10;
        setZoom(newScale);
    }

    function handleWheel(e: WheelEvent) {
        if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.1 : 0.1;
            adjustZoom(delta);
        }
    }

    function handleScroll() {
        if (onScroll && viewport) {
            onScroll(viewport.scrollTop);
        }
        if (viewport) {
            scrollTop = viewport.scrollTop;
        }
    }

    async function handleRefreshClick() {
        if (isRefreshing || !onrefresh) return;
        isRefreshing = true;
        const animationDuration = 300; 
        const startClickTime = Date.now();
        try {
            await Promise.resolve(onrefresh());
        } finally {
            const elapsedTime = Date.now() - startClickTime;
            const remainingAnimationTime = Math.max(0, animationDuration - elapsedTime);
            setTimeout(() => {
                isRefreshing = false;
            }, remainingAnimationTime);
        }
    }

    $effect(() => {
        if (viewport && viewport.clientHeight > 0) {
            viewportHeight = viewport.clientHeight;
        }
    });

    onMount(() => {
        updateSliderBackground(currentScale);
        setZoom(currentScale);
    });
</script>

<svelte:head>
    {#if pagedPayload?.styles}
        {@html `<style>${pagedPayload.styles}</style>`}
    {/if}
</svelte:head>

<div
    class="preview-root"
    data-mode={mode}
    onmouseenter={() => isHovering = true}
    onmouseleave={() => isHovering = false}
    role="region"
    aria-label="Document Preview"
>
    <!-- Use class instead of id to prevent duplicates -->
    <div
        bind:this={viewport}
        class="viewport-container"
        onwheel={handleWheel}
        onscroll={handleScroll}
    >
        <div id="pages-container" bind:this={container}>
            <VirtualPagedView 
                {blocks} 
                config={layoutConfig} 
                {scrollTop}
                {viewportHeight}
                styles={pagedPayload?.styles || ''}
                onRenderStats={isActive ? onRenderStats : undefined}
                debugId="preview"
            />
        </div>
    </div>

    <div id="toolbar-container" style:opacity={isHovering ? 1 : 0}>
        <div id="toolbar">
            <button
                class="icon-btn"
                onclick={() => adjustZoom(-0.1)}
                title="Zoom Out">−</button
            >
            <input
                type="range"
                bind:this={slider}
                min="0.5"
                max="3.0"
                step="0.1"
                bind:value={currentScale}
                oninput={() => setZoom(currentScale)}
                style="--percent: {sliderPercent};"
            />
            <button
                class="icon-btn"
                onclick={() => adjustZoom(0.1)}
                title="Zoom In">+</button
            >
            <span id="zoom-label">{Math.round(currentScale * 100)}%</span>
            <button class="icon-btn" onclick={() => setZoom(1.0)} title="Reset to 100%">
                <Icon data={zoomResetIcon} width="18" height="18" />
            </button>
        </div>
    </div>

    {#if onrefresh}
        <button
            class="refresh-fab {isRefreshing ? 'spinning' : ''}"
            onclick={handleRefreshClick}
            title="Refresh Preview"
            style:opacity={isHovering ? 1 : 0}
            style:pointer-events={isHovering ? 'auto' : 'none'}
        >
            <Icon name="refresh" width="20" height="20" />
        </button>
    {/if}
</div>

<style>
    .preview-root {
        position: relative;
        width: 100%;
        height: 100%;
        overflow: hidden;
        background-color: #f5f7fa;
        display: flex;
        flex-direction: column;
    }

    /* Fixed positioning for scroll container to ensure it scrolls */
    .viewport-container {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        overflow-y: auto;
        overflow-x: hidden;
        display: flex;
        justify-content: center;
        padding: 40px; 
        text-align: left !important;
    }

    #pages-container {
        display: flex;
        flex-direction: column;
        gap: 20px;
        width: fit-content;
        height: fit-content;
        -webkit-user-select: text;
        user-select: text;
    }

    #toolbar-container {
        position: absolute;
        bottom: 30px;
        left: 0;
        right: 0;
        display: flex;
        justify-content: center;
        z-index: 1000;
        pointer-events: none;
        transition: opacity 0.3s;
    }

    #toolbar {
        pointer-events: auto;
        background-color: rgba(0, 0, 0, 0.3);
        backdrop-filter: blur(4px);
        padding: 8px 20px;
        border-radius: 50px;
        display: flex;
        align-items: center;
        gap: 15px;
        color: rgba(255, 255, 255, 0.8);
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    #toolbar:hover {
        background-color: rgba(0, 0, 0, 0.85);
        backdrop-filter: blur(10px);
        color: #fff;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
        transform: translateY(-2px);
    }

    .icon-btn {
        background: transparent;
        border: none;
        color: inherit;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        cursor: pointer;
        font-size: 18px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.2s;
        font-weight: bold;
    }

    .icon-btn:hover {
        background: rgba(255, 255, 255, 0.15);
    }

    #zoom-label {
        font-size: 14px;
        min-width: 45px;
        text-align: center;
    }

    input[type="range"] {
        appearance: none;
        width: 120px;
        height: 4px;
        background: transparent;
        cursor: pointer;
    }

    input[type="range"]::-webkit-slider-runnable-track {
        width: 100%;
        height: 4px;
        border-radius: 2px;
        background: linear-gradient(
            to right,
            rgba(255, 255, 255, 0.6) 0%,
            rgba(255, 255, 255, 0.6) var(--percent),
            rgba(255, 255, 255, 0.2) var(--percent),
            rgba(255, 255, 255, 0.2) 100%
        );
    }

    #toolbar:hover input[type="range"]::-webkit-slider-runnable-track {
        background: linear-gradient(
            to right,
            #1677ff 0%,
            #1677ff var(--percent),
            rgba(255, 255, 255, 0.3) var(--percent),
            rgba(255, 255, 255, 0.3) 100%
        );
    }

    input[type="range"]::-webkit-slider-thumb {
        -webkit-appearance: none;
        height: 14px;
        width: 14px;
        border-radius: 50%;
        background: #ffffff;
        margin-top: -5px;
    }

    .refresh-fab {
        position: absolute;
        bottom: 15px;
        right: 15px;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: transparent;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 900;
        color: rgba(0, 0, 0, 0.3);
        transition: all 0.3s;
    }

    .refresh-fab:hover {
        background: rgba(0, 0, 0, 0.1);
        color: #1677ff;
    }

    :global(.refresh-fab.spinning svg) {
        animation: spin 0.3s ease-out forwards;
    }

    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }

    @media print {
        :global(body > *:not(.preview-root)),
        #toolbar-container,
        .refresh-fab {
            display: none !important;
        }
        .preview-root, .viewport-container, #pages-container {
            display: block !important;
            height: auto !important;
            background: white;
        }
    }
</style>
