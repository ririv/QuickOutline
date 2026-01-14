import { StateField, EditorState } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";

export interface BlockInfo {
    id: string;
    from: number;
    to: number;
    type: string;
}

interface CandidateBlock {
    id: string;
    type: string;
    mappedFrom: number;
    used: boolean;
}

interface NewRawBlock {
    from: number;
    to: number;
    type: string;
    assignedId?: string;
}

export const blockInfoField = StateField.define<BlockInfo[]>({
    create(state) {
        return parseBlocks(state, []);
    },
    update(oldBlocks, tr) {
        if (tr.docChanged) {
            return mapAndParse(oldBlocks, tr);
        }
        return oldBlocks;
    }
});

function mapAndParse(oldBlocks: BlockInfo[], tr: any): BlockInfo[] {
    // 1. 准备旧块候选池
    // 性能优化：保持数组有序 (默认就是有序的，除非发生大规模重排，但通常 blockInfo 是按顺序生成的)
    const candidates: CandidateBlock[] = oldBlocks.map(b => ({
        id: b.id,
        type: b.type,
        // assoc: 1 确保插入时向后推
        mappedFrom: tr.changes.mapPos(b.from, 1),
        used: false
    }));

    // 2. 解析并匹配
    return parseBlocks(tr.state, candidates);
}

function parseBlocks(state: EditorState, candidates: CandidateBlock[]): BlockInfo[] {
    const tree = syntaxTree(state);
    const newBlocks: NewRawBlock[] = [];
    
    // Step 1: 收集所有新块 (First Pass)
    // 假设 tree.cursor() 是按顺序遍历的 (Pre-order/Linear)，所以 newBlocks 天然有序
    let cursor = tree.cursor();
    if (cursor.firstChild()) {
        do {
            newBlocks.push({
                from: cursor.from,
                to: cursor.to,
                type: cursor.name
            });
        } while (cursor.nextSibling());
    }

    // Step 2: 建立精确匹配索引 (HashMap Optimization)
    // 键格式: "Type:Pos" -> Candidate
    // 复杂度: O(N) 构建
    const exactMap = new Map<string, CandidateBlock>();
    
    // Step 2.1: 同时也为了模糊匹配，我们需要一个有序的 candidates 列表
    // 过滤掉极其离谱的（例如已被 mapPos 推到负数的? 应该不会）
    // 为了支持滑动窗口，我们假设 candidates 也是按 mappedFrom 大致有序的。
    // 如果 mapPos 导致顺序错乱（极少见），滑动窗口可能会漏掉一些，但那是边缘情况。
    
    for (const c of candidates) {
        // 构建 Map 供第一轮 O(1) 查找
        const key = `${c.type}:${c.mappedFrom}`;
        // 如果有重叠(极其罕见)，后者覆盖前者，或者我们可以存数组。对于 Block 来说，位置通常唯一。
        exactMap.set(key, c);
    }

    // Step 3: 第一轮 - 精确匹配 (Exact Match) - O(N)
    for (const block of newBlocks) {
        const key = `${block.type}:${block.from}`;
        const match = exactMap.get(key);
        if (match && !match.used) {
            block.assignedId = match.id;
            match.used = true;
        }
    }

    // Step 4: 第二轮 - 模糊匹配 (Fuzzy Match) - O(N) via Sliding Window
    // 仅针对未匹配的块
    
    // 我们的目标是：对于每个 newBlock，在 candidates 中找到一个 pos 在 [from-3, from+3] 范围内的 match
    // 因为两个数组都是有序的，我们可以维护一个 windowStart 指针
    
    let windowStart = 0;
    const sortedCandidates = candidates; // 引用同一个数组

    for (const block of newBlocks) {
        if (block.assignedId) continue; // 已在第一轮匹配

        const targetPos = block.from;
        const minPos = targetPos - 3;
        const maxPos = targetPos + 3;

        // 4.1 移动窗口起始点：跳过那些已经远小于当前位置的候选者
        // 这一步保证了 windowStart 随 block.from 单调增加，总复杂度 O(N)
        while (windowStart < sortedCandidates.length && sortedCandidates[windowStart].mappedFrom < minPos) {
            windowStart++;
        }

        // 4.2 在窗口内搜索 (通常只有 1-2 个元素，因为块不会重叠)
        // 向前扫描直到超出 maxPos
        for (let i = windowStart; i < sortedCandidates.length; i++) {
            const candidate = sortedCandidates[i];
            if (candidate.mappedFrom > maxPos) break; // 超出范围，停止搜索

            if (!candidate.used && candidate.type === block.type) {
                // 找到了！
                block.assignedId = candidate.id;
                candidate.used = true;
                break; // 一个新块只匹配一个老块
            }
        }
    }

    // Step 5: 生成最终结果
    return newBlocks.map(b => ({
        id: b.assignedId || crypto.randomUUID(),
        from: b.from,
        to: b.to,
        type: b.type
    }));
}

export function getStructuredBlocks(state: EditorState) {
    const infos = state.field(blockInfoField);
    return infos.map(info => ({
        id: info.id,
        type: info.type,
        content: state.sliceDoc(info.from, info.to)
    }));
}
