<script lang="ts">
    import { onMount, onDestroy, mount, unmount } from 'svelte';
    import VirtualPagedContent from './VirtualPagedContent.svelte';
    import { LayoutState } from '@/lib/incremental-engine/layout-state.svelte';
    import { MeasureScheduler } from '@/lib/incremental-engine/measure-scheduler.svelte';
    import type { Block, LayoutConfig } from '@/lib/incremental-engine/types';
    import coreStyles from './virtual-paged-view.css?inline';

    let props = $props();
    
    // Derived props
    const config = $derived(props.config || {
        pageWidth: 794, pageHeight: 1123, marginTop: 40, marginBottom: 40, marginLeft: 40, marginRight: 40
    });
    const blocks = $derived(props.blocks || []);
    const styles = $derived(props.styles || ''); 
    const debugId = props.debugId || 'default';

    // State
    const layout = new LayoutState(config);
    const blockHeights = new Map<string, number>();
    // Scheduler for off-screen measurement
    const scheduler = new MeasureScheduler((id, height) => {
        handleBlockHeightChange(id, height);
    });

    let updateScheduled = false;
    let rootEl: HTMLElement | undefined = $state();
    let shadowRoot: ShadowRoot | undefined;
    let mountedComponent: any;

    // Constructable Stylesheets
    const coreSheet = new CSSStyleSheet();
    coreSheet.replaceSync(coreStyles);
    
    const markdownSheet = new CSSStyleSheet();

    // Internal Scroll State
    let internalScrollTop = $state(0);
    let internalViewportHeight = $state(800);
    
    // Expose debug info
    (window as any)[`__debug_layout_${debugId}`] = layout;
    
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
            layout.syncLayout(blocks, blockHeights);
            updateScheduled = false;
        });
    }

    function checkUnmeasuredBlocks() {
        // Idle scanning for unmeasured blocks
        const run = (window.requestIdleCallback || ((cb: any) => setTimeout(cb, 100)));
        run(() => {
            // Priority: measure blocks around current viewport first?
            // For now, simple linear scan is fine as queue handles deduplication
            for (const block of blocks) {
                if (!blockHeights.has(block.id)) {
                    scheduler.enqueue(block);
                }
            }
        });
    }

    function handleBlockHeightChange(id: string, newHeight: number) {
        const old = blockHeights.get(id);
        if (old === newHeight) return;
        blockHeights.set(id, newHeight);
        scheduleUpdate();
    }

    // --- Context State for Shadow Component ---
    // This object serves as the bridge. It is reactive ($state).
    const contentContext = $state({
        layout,
        config,
        visiblePageIndices: [] as number[],
        blockHeights,
        onHeightChange: handleBlockHeightChange,
        scheduler // Pass scheduler to context
    });
    // Debug exposure
    (window as any)[`__debug_ctx_${debugId}`] = contentContext;

    // Synchronize derived values to the context
    $effect(() => {
        contentContext.visiblePageIndices = visiblePageIndices;
        contentContext.config = config;
    });

    // Layout Sync Logic
    $effect(() => { if (blocks) { scheduleUpdate(); checkUnmeasuredBlocks(); } });
    $effect(() => { if (config) { layout.updateConfig(config); scheduleUpdate(); } });

    // Shadow DOM Lifecycle
    onMount(() => {
        if (!rootEl) return;
        
        shadowRoot = rootEl.attachShadow({ mode: 'open' });
        
        // Apply Constructable Stylesheets
        shadowRoot.adoptedStyleSheets = [coreSheet, markdownSheet];

        // Inject 3rd-party Library Styles (KaTeX)
        // Shadow DOM supports <link> tags, which is the cleanest way to load external CSS
        const katexLink = document.createElement('link');
        katexLink.rel = 'stylesheet';
        katexLink.href = '/libs/katex.min.css';
        shadowRoot.appendChild(katexLink);

        // Initial Mount with Context
        mountedComponent = mount(VirtualPagedContent, {
            target: shadowRoot,
            props: {
                ctx: contentContext
            }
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

        if (scroller) {
            const update = () => {
                internalScrollTop = scroller.scrollTop;
                internalViewportHeight = scroller.clientHeight;
            };
            scroller.addEventListener('scroll', update);
            update(); // initial sync
            
            const ro = new ResizeObserver(update);
            ro.observe(scroller);
            
            return () => {
                scroller.removeEventListener('scroll', update);
                ro.disconnect();
                if (mountedComponent) unmount(mountedComponent);
            };
        }
    });

    $effect(() => {
        // Update markdown sheet when styles change
        if (styles) {
            markdownSheet.replaceSync(styles);
        }
    });

</script>

<div 
    bind:this={rootEl} 
    class="virtual-paged-view-host"
    style="height: {layout.totalHeight}px; width: {config.pageWidth}px; margin: 0 auto; position: relative;"
></div>