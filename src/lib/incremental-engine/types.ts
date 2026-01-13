export interface Block {
    id: string;
    type: 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'ul' | 'ol' | 'li' | 'blockquote' | 'pre' | 'hr' | 'table' | 'div' | 'img';
    content: string; // HTML content or text
    metadata?: any;
}

export interface RenderedBlock {
    blockId: string;
    pageIndex: number;
    top: number;      // Relative to the PAGE
    left: number;     // Relative to the PAGE
    width: number;
    height: number;
    zIndex?: number;
}

export interface PageLayout {
    pageIndex: number;
    height: number;   // e.g., 1123 for A4 @ 96dpi
    width: number;    // e.g., 794 for A4 @ 96dpi
    marginTop: number;
    marginBottom: number;
    blocks: RenderedBlock[];
}

export interface LayoutConfig {
    pageWidth: number;
    pageHeight: number;
    marginTop: number;
    marginBottom: number;
    marginLeft: number;
    marginRight: number;
}
