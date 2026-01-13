export interface Block {
    id: string;
    // 使用内置的 HTMLElementTagNameMap 获取所有标准 HTML 标签，并允许自定义标签
    // (string & {}) 技巧用于在保留字符串字面量提示的同时，允许任意字符串
    type: keyof HTMLElementTagNameMap | (string & {});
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
