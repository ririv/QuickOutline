<script lang="ts">
    import { onMount, mount, unmount, untrack } from 'svelte';
    import VirtualPagedContent from './VirtualPagedContent.svelte';
    import { LayoutState } from '@/lib/incremental-engine/layout-state.svelte';
    import { MeasureScheduler } from '@/lib/incremental-engine/measure-scheduler.svelte';
    import { unoService } from '@/lib/incremental-engine/unocss-integration';
    import { coreSheet, createDocumentSheets, injectKatexStyles } from '@/lib/incremental-engine/styles';
    import type { Block, LayoutConfig } from '@/lib/incremental-engine/model.ts';
    
    let props = $props();
    
    // Derived props
    const config = $derived(props.config || {
        pageWidth: 794, pageHeight: 1123, marginTop: 40, marginBottom: 40, marginLeft: 40, marginRight: 40
    });
    const blocks = $derived(props.blocks || []);
    const styles = $derived(props.styles || ''); 
    const debugId = props.debugId || 'default';
    const onRenderStats = $derived(props.onRenderStats);

    // State
    // Use untrack to tell Svelte we intentionally only need the initial value here
    const layout = new LayoutState(untrack(() => config)); 
    const blockHeights = new Map<string, number>();
    const blockContentKeys = new Map<string, string>();
    const scheduler = new MeasureScheduler((id, height) => {
        handleBlockHeightChange(id, height);
    });

    let updateScheduled = false;
    let measurementContextKey = '';
    let rootEl: HTMLElement | undefined = $state();
    let shadowRoot: ShadowRoot | undefined;
    let mountedComponent: any;

    // Instance-specific stylesheets
    const { markdownSheet, unoSheet } = createDocumentSheets();

    // Internal Scroll State
    let internalScrollTop = $state(0);
    let internalViewportHeight = $state(800);
    
    // Virtualization Calculation
    const effectiveScrollTop = $derived(internalScrollTop || props.scrollTop || 0);
    const effectiveViewportHeight = $derived(internalViewportHeight || props.viewportHeight || 800);

    let visibleRange = $derived.by(() => layout.getVisiblePageRange(effectiveScrollTop, effectiveViewportHeight));
    
    let visiblePageIndices = $derived.by(() => {
        const indices = [];
        const maxPage = layout.pages.length - 1;
        const end = Math.min(visibleRange.end, maxPage);
        for (let i = visibleRange.start; i <= end; i++) {
            if (i >= 0) indices.push(i);
        }
        return indices;
    });

    function scheduleUpdate() {
        if (updateScheduled) return;
        updateScheduled = true;
        requestAnimationFrame(() => {
            const startedAt = performance.now();
            layout.syncLayout(blocks, blockHeights);
            updateScheduled = false;
            onRenderStats?.({ duration: performance.now() - startedAt });
        });
    }

    function reconcileBlockMeasurements() {
        const validIds = new Set<string>();
        for (const block of blocks as Block[]) {
            validIds.add(block.id);
            const contentKey = `${block.type}\n${block.content}`;
            if (blockContentKeys.get(block.id) !== contentKey) {
                blockContentKeys.set(block.id, contentKey);
                blockHeights.delete(block.id);
                scheduler.enqueue(block);
            }
        }

        for (const id of Array.from(blockContentKeys.keys())) {
            if (!validIds.has(id)) {
                blockContentKeys.delete(id);
                blockHeights.delete(id);
            }
        }
    }

    function enqueueUnmeasuredBlocks() {
        const run = (window.requestIdleCallback || ((cb: any) => setTimeout(cb, 100)));
        run(() => {
            for (const block of blocks as Block[]) {
                if (!blockHeights.has(block.id)) {
                    scheduler.enqueue(block);
                }
            }
        });
    }

    function buildMeasurementContextKey() {
        return [
            config.pageWidth,
            config.pageHeight,
            config.marginTop,
            config.marginBottom,
            config.marginLeft,
            config.marginRight,
            styles
        ].join('|');
    }

    // UnoCSS Integration: Delegated to Service
    $effect(() => {
        if (blocks && blocks.length > 0) {
            const rawHtml = (blocks as Block[]).map((b: Block) => b.content).join('');
            
            unoService.generate(rawHtml).then((css) => {
                if (css) unoSheet.replaceSync(css);
            });
        }
    });

    function handleBlockHeightChange(id: string, newHeight: number) {
        if (!blockContentKeys.has(id)) return;
        const old = blockHeights.get(id);
        if (old === newHeight) return;
        blockHeights.set(id, newHeight);
        scheduleUpdate();
    }

    // --- Context State for Shadow Component ---
    const contentContext = $state({
        layout,
        get config() { return config; }, 
        visiblePageIndices: [] as number[],
        blockHeights,
        onHeightChange: handleBlockHeightChange,
        scheduler
    });

    // Expose debug info
    (window as any)[`__debug_layout_${debugId}`] = layout;
    (window as any)[`__debug_ctx_${debugId}`] = contentContext;

    // Synchronize derived values to the context
    $effect(() => {
        contentContext.visiblePageIndices = visiblePageIndices;
        // config is handled via getter now
    });

    // Layout Sync Logic
    $effect(() => {
        if (blocks) {
            reconcileBlockMeasurements();
            scheduleUpdate();
            enqueueUnmeasuredBlocks();
        }
    });
    $effect(() => {
        if (config) {
            const nextKey = buildMeasurementContextKey();
            if (measurementContextKey && measurementContextKey !== nextKey) {
                blockHeights.clear();
            }
            measurementContextKey = nextKey;
            layout.updateConfig(config);
            scheduleUpdate();
            enqueueUnmeasuredBlocks();
        }
    });

    // Shadow DOM Lifecycle
    onMount(() => {
        if (!rootEl) return;
        
        shadowRoot = rootEl.attachShadow({ mode: 'open' });
        
        // Apply Stylesheets
        shadowRoot.adoptedStyleSheets = [coreSheet, markdownSheet, unoSheet];

        // Inject KaTeX Styles
        injectKatexStyles(shadowRoot);

        // Mount Content
        mountedComponent = mount(VirtualPagedContent, {
            target: shadowRoot,
            props: { ctx: contentContext }
        });

        // Setup Scroll Listener
        let scroller = rootEl.parentElement;
        while (scroller) {
            const style = window.getComputedStyle(scroller);
            if (style.overflowY === 'auto' || style.overflowY === 'scroll' || scroller.classList.contains('viewport-container')) {
                break;
            }
            scroller = scroller.parentElement;
        }

        let ro: ResizeObserver | undefined;
        let update: (() => void) | undefined;
        if (scroller) {
            update = () => {
                internalScrollTop = scroller.scrollTop;
                internalViewportHeight = scroller.clientHeight;
            };
            scroller.addEventListener('scroll', update);
            update();
            ro = new ResizeObserver(update);
            ro.observe(scroller);
        }

        return () => {
            if (scroller && update) scroller.removeEventListener('scroll', update);
            ro?.disconnect();
            if (mountedComponent) {
                unmount(mountedComponent);
                mountedComponent = undefined;
            }
            delete (window as any)[`__debug_layout_${debugId}`];
            delete (window as any)[`__debug_ctx_${debugId}`];
        };
    });

    $effect(() => {
        if (styles) markdownSheet.replaceSync(styles);
    });

</script>

<div 
    bind:this={rootEl} 
    class="virtual-paged-view-host"
    style="height: {layout.totalHeight}px; width: {config.pageWidth}px; margin: 0 auto; position: relative;"
></div>
