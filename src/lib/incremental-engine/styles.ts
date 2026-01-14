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
