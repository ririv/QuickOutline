import { StateField, EditorState } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";

export interface BlockInfo {
    id: string;
    from: number;
    to: number;
    type: string;
}

// 辅助接口：内部使用的候选块
interface CandidateBlock {
    id: string;
    from: number;
    to: number;
    type: string;
    mappedFrom: number; // 映射后的预测位置
    used: boolean;      // 是否已被新块认领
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
        // 只要文档变了，或者我们需要强制刷新 ID（虽然 Lezer 是增量的，但为了 ID 稳定性，我们每次 docChanged 都重新计算）
        // 如果 doc 没变，StateField 默认会复用上一次的值，但在 Markdown 中，有时语法树的更新会滞后于 docChanged?
        // CM6 的 update 机制中，Lezer 语法树通常在 docChanged 的同一个事务或者紧接着的事务中更新。
        // 为了安全起见，我们主要关注 docChanged。
        if (tr.docChanged) {
            return mapAndParse(oldBlocks, tr);
        }
        // 如果文档没变，但 blockInfo 依赖的某些状态变了？目前没有。
        // 保持旧状态，避免不必要的计算
        return oldBlocks;
    }
});

function mapAndParse(oldBlocks: BlockInfo[], tr: any): BlockInfo[] {
    // 1. 准备旧块候选池
    const candidates: CandidateBlock[] = oldBlocks.map(b => ({
        id: b.id,
        from: b.from,
        to: b.to,
        type: b.type,
        // 关键点：assoc: 1 表示如果插入发生在 from 处，位置向后推。
        // 这解决了 "在行首按回车，ID 应该跟随内容下移" 的问题。
        mappedFrom: tr.changes.mapPos(b.from, 1),
        used: false
    }));

    // 2. 解析新结构并匹配
    return parseBlocks(tr.state, candidates);
}

function parseBlocks(state: EditorState, candidates: CandidateBlock[]): BlockInfo[] {
    const tree = syntaxTree(state);
    const newBlocks: NewRawBlock[] = [];
    
    // 1. 收集所有新块 (First Pass: Collection)
    // 必须先收集齐，才能进行两轮匹配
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

    // 2. 第一轮匹配：精确匹配 (Exact Match)
    // 优先级最高：位置和类型都完全一致
    // 场景：普通打字、回车换行（内容被推走，mapPos 正确预测了新位置）
    for (const block of newBlocks) {
        const match = candidates.find(c => 
            !c.used && 
            c.type === block.type && 
            c.mappedFrom === block.from // 精确相等
        );

        if (match) {
            block.assignedId = match.id;
            match.used = true;
        }
    }

    // 3. 第二轮匹配：模糊匹配 (Fuzzy Match)
    // 容错范围：4 (覆盖 List 缩进、Blockquote 嵌套等导致的 1-3 字符偏差)
    // 场景：列表项缩进、粘贴带空格的内容
    for (const block of newBlocks) {
        if (block.assignedId) continue; // 已经匹配过的跳过

        const match = candidates.find(c => 
            !c.used && 
            c.type === block.type && 
            Math.abs(c.mappedFrom - block.from) < 4 // 允许 3 像素误差
        );

        if (match) {
            block.assignedId = match.id;
            match.used = true;
        }
    }

    // 4. 生成结果
    return newBlocks.map(b => ({
        id: b.assignedId || crypto.randomUUID(), // 没匹配到的生成新 ID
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