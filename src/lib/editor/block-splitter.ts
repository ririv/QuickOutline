import { parser } from "@lezer/markdown";

export interface RawBlock {
    id: string;
    type: string;
    content: string; // Markdown text
    start: number;
    end: number;
}

// Simple hash function (cyrb53)
const cyrb53 = (str: string, seed = 0) => {
    let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
    for (let i = 0, ch; i < str.length; i++) {
        ch = str.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

export class BlockSplitter {
    static split(markdown: string): RawBlock[] {
        const tree = parser.parse(markdown);
        const cursor = tree.cursor();
        const blocks: RawBlock[] = [];
        
        // Skip Document node
        if (!cursor.firstChild()) return blocks;

        const contentCounts = new Map<string, number>();

        do {
            const type = cursor.name;
            const from = cursor.from;
            const to = cursor.to;
            const content = markdown.slice(from, to);
            
            // Generate Hash-based Stable ID
            const hash = cyrb53(content);
            const count = contentCounts.get(content) || 0;
            contentCounts.set(content, count + 1);
            
            const id = `blk-${hash}-${count}`;

            blocks.push({
                id,
                type,
                content,
                start: from,
                end: to
            });
        } while (cursor.nextSibling());

        return blocks;
    }
}
