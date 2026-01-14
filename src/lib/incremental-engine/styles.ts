import coreStyles from '@/components/incremental/virtual-paged-view.css?inline';

/**
 * Singleton sheet for core layout UI.
 * Shared across all component instances to save memory.
 */
export const coreSheet = new CSSStyleSheet();
coreSheet.replaceSync(coreStyles);

/**
 * Creates a set of new stylesheets for a specific document instance.
 * These are meant to be updated dynamically.
 */
export function createDocumentSheets() {
    return {
        markdownSheet: new CSSStyleSheet(),
        unoSheet: new CSSStyleSheet()
    };
}

/**
 * Injects KaTeX CSS link into a Shadow Root.
 */
export function injectKatexStyles(root: ShadowRoot) {
    const katexLink = document.createElement('link');
    katexLink.rel = 'stylesheet';
    katexLink.href = '/libs/katex.min.css';
    root.appendChild(katexLink);
}

