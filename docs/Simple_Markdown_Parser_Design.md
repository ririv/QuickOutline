# Simple Markdown Parser 设计文档

## 1. 目标与背景

为了解决当前 `markdown-it` 全量渲染导致的 **Stable ID 缺失** 及 **增量排版抖动** 问题，我们需要实现一个轻量级、面向行（Line-oriented）的 Markdown 解析器。

**核心使命**：将 Markdown 文本切分为带有**稳定行号 ID** 的 `Block` 数组，直接服务于 `LayoutState` 增量排版引擎。

---

## 2. 核心设计原则

### 2.1 以行为锚点 (Line as Anchor)
*   **输入**：Markdown 源码字符串（按 `\n` 分割为行数组）。
*   **ID 生成**：`Block.id = "line-{startLineIndex}"`。
    *   **优势**：在中间插入行时，虽然下方行号会变，但未修改内容的行号相对偏移是线性的。结合 Reactivity，这比 Hash ID 更直观且易于追踪。
    *   **进阶**：配合 CodeMirror 的 `ViewUpdate`，甚至可以做到真正的 ID 跟踪（但初期版本仅基于纯文本行号）。

### 2.2 状态机解析 (State Machine Parsing)
为了处理 Markdown 的跨行结构，解析器维护一个简单的状态机：

| 状态 (Mode) | 触发条件 | 行为 | 结束条件 |
| :--- | :--- | :--- | :--- |
| **Normal** | 默认状态 | 识别标题、空行、普通段落 | 遇到特殊符号 |
| **CodeBlock** | 行首 ` ``` ` | 吞噬所有行内容，保留格式 | 行首 ` ``` ` |
| **Table** | `|` 开头 | 合并表格行 | 遇到空行 |
| **List** | `- ` 或 `1. ` | (可选) 合并列表项 | 遇到空行 |

### 2.3 内联处理 (Inline Processing)
*   **Block** 负责结构（`div`, `pre`, `h1`）。
*   **Inline** 负责内容（加粗、斜体、公式）。
*   **策略**：我们将实现一个极简的正则替换器，或者允许注入外部的 `inlineRenderer`（如 `markdown-it.renderInline`）来保证渲染质量。

---

## 3. 数据结构定义

```typescript
export interface ParseOptions {
    // 可选：传入外部的高亮或公式渲染器
    renderInline?: (text: string) => string;
}

export interface MarkdownBlock {
    id: string;         // e.g., "line-12"
    type: string;       // e.g., "h1", "p", "pre", "empty"
    content: string;    // 渲染后的 HTML 字符串
    sourceStart: number; // 源码起始行号
    sourceEnd: number;   // 源码结束行号
    raw: string;        // 原始 Markdown 文本（用于调试或纯文本渲染）
}
```

---

## 4. 解析流程伪代码

```typescript
function parse(text: string): MarkdownBlock[] {
    const lines = text.split('\n');
    const blocks = [];
    
    let currentBlock = null;
    let mode = 'NORMAL'; 

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // 1. 状态机检查 (CodeBlock, Table...)
        if (mode === 'CODE') {
            if (line.trim().startsWith('```')) {
                closeBlock(); // 结束代码块
                mode = 'NORMAL';
            } else {
                currentBlock.raw += '\n' + line;
            }
            continue;
        }

        // 2. 普通模式匹配
        if (line.startsWith('# ')) {
            createBlock('h1', i, line);
        } else if (line.startsWith('```')) {
            createBlock('pre', i, line);
            mode = 'CODE';
        } else if (line.trim() === '') {
            createBlock('empty', i, ''); // 空行也是一个 Block，占位用
        } else {
            // 普通段落
            if (currentBlock && currentBlock.type === 'p') {
                // 合并到上一段（Markdown 换行不换段）
                currentBlock.raw += '\n' + line;
            } else {
                createBlock('p', i, line);
            }
        }
    }
    
    return blocks.map(renderBlock); // 最后统一转 HTML
}
```

---

## 5. 预期收益

1.  **解决抖动**：插入新行时，旧有的 Block ID（行号）虽然数字变了，但我们可以通过简单的 Diff 算法或者 Reactivity Key 机制，让 Svelte 尽可能复用 DOM。
    *   *修正*：如果 ID 是行号，插入行会导致后续所有 ID 变化。**但是**，由于我们控制了解析过程，我们可以轻易实现 **Hash ID**，而且是 **Block 级别的 Hash**，比全文 Hash 稳定得多。
    *   **最终方案**：`id = hash(block.raw)`。行号仅用于辅助。

2.  **性能**：O(N) 线性扫描，比 Markdown-it 的复杂嵌套解析快得多。
3.  **可控性**：我们可以给每个 Block 注入任意我们想要的 Metadata（如 `data-line`），完美配合双向滚动同步。

---

## 6. 实现路线图

1.  **Phase 1**: 实现基础 Block Parser (Headers, Paragraphs, CodeBlocks)。
2.  **Phase 2**: 实现 Inline Renderer (Basic Bold/Italic/Link)。
3.  **Phase 3**: 集成 KaTeX 公式支持。
4.  **Phase 4**: 替换 `Preview.svelte` 中的数据源。
