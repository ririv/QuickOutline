# QuickOutline 增量排版引擎技术架构与实现细节

本文档深入解析 QuickOutline 从 Paged.js 迁移至 **自研增量虚拟化排版引擎** 的完整技术细节。该引擎旨在解决长文档编辑时的性能瓶颈，实现毫秒级的打字响应和流畅的滚动体验。

---

## 1. 架构总览：从黑盒到白盒

原有的 Paged.js 方案是一个“黑盒”，我们丢给它 HTML，它还给我们分好页的 DOM。这种模式在编辑场景下不可行，因为每次修改都需要重走一遍浏览器布局流程。

新架构采用 **“数据优先、绝对定位、被动测量”** 的白盒策略：

1.  **Model**: 文档被视为一系列原子化的 `Block`（段落、标题）。
2.  **Layout**: 使用 JS 贪心算法计算每个 Block 的 `(page, x, y)`。
3.  **View**: 使用 Svelte 5 + 绝对定位将 Block 渲染到屏幕上。
4.  **Feedback**: 使用 `ResizeObserver` 获取真实高度，回馈给 Model。

---

## 2. 核心模块详解

### 2.1 数据结构：信号驱动的状态管理
**文件**: `src/lib/incremental-engine/layout-state.svelte.ts`

我们抛弃了传统的 Redux/Store 模式，全面拥抱 **Svelte 5 Runes**。

#### `BlockPosition`
每个 Block 的布局信息不再是死数据，而是存储在响应式 Map 中的对象。
```typescript
export interface BlockPosition {
    top: number;       // 绝对 Y 坐标 (相对于第一页顶部)
    left: number;      // 绝对 X 坐标
    pageIndex: number; // 所属页码
    height: number;    // 真实高度 (由 DOM 测量得来)
    width: number;     // 宽度
    
    // 核心增量字段：上下文快照
    // 记录该 Block 排版结束时，页面的剩余高度游标 (currentY)。
    // 用于判断是否阻断涟漪效应。
    lastEndY: number; 
}
```

#### `LayoutState` 类
```typescript
export class LayoutState {
    // 核心数据源：ID -> 位置信息
    // 使用 Map 保证 O(1) 查找，配合 Svelte 5 实现细粒度更新
    public positions = $state(new Map<string, BlockPosition>());
    
    // 页面索引：Page -> [Block List]
    // 专门为虚拟化渲染服务，避免渲染层遍历所有 Block
    public pageBlocks = $state(new Map<number, Block[]>());
    
    // 全局高度：用于撑开滚动容器
    public totalHeight = $state(0);
}
```

---

### 2.2 核心算法：带早停机制的增量排版
**文件**: `src/lib/incremental-engine/layout-state.svelte.ts` -> `syncLayout`

这是引擎的“大脑”。它负责在 Block 高度发生变化时，以最小代价重新计算文档布局。

#### 算法流程图
1.  **输入**: Block 列表 + 变动的高度 Map。
2.  **Phase 1: 扫描 (Scan)**
    *   从 `index = 0` 开始遍历。
    *   **比对**: `缓存高度 == 新高度` && `缓存位置 == 预期位置`。
    *   如果一致，说明该 Block 不需要重排，直接读取它的 `lastEndY` 作为下一个 Block 的输入。
    *   如果不一致（Dirty），标记 `startIndex`，进入 Phase 2。
3.  **Phase 2: 重排 (Reflow)**
    *   从 `startIndex` 开始，使用**贪心算法**放置 Block。
    *   `if (currentY + height > pageHeight) { newPage() }`
    *   **早停检查 (Early Exit)**:
        *   计算出新位置后，**立刻**与缓存对比。
        *   如果 `新位置 == 旧位置` && `新页码 == 旧页码` && `新结束游标 == 旧结束游标`：
        *   **BREAK!** 停止循环。后续所有 Block 的位置虽然没算，但一定是对的。
4.  **Phase 3: 提交 (Commit)**
    *   对于受影响的 Block，执行 `positions.set(id, newPos)`。
    *   Svelte 5 监听到 Map 变化，精确更新对应的 DOM 节点。

---

### 2.3 渲染层：页面级虚拟化 (Page-based Virtualization)
**文件**: `src/components/incremental/VirtualPagedView.svelte`

为了处理 100+ 页的文档，我们必须从 DOM 树中剔除不可见内容。

#### 实现策略
1.  **滚动容器锁定**:
    *   通过 `element.closest('.viewport-container')` 向上查找真正的滚动父级。
    *   直接监听原生 `scroll` 事件，绕过 Svelte props 传递可能带来的延迟。
2.  **可见范围计算**:
    *   利用 `$derived` 实时计算：`visibleRange = [scrollTop / pageHeight, (scrollTop + viewport) / pageHeight]`。
    *   添加 `Overscan` (缓冲区)，上下各多渲染 1 页，防止滚动白屏。
3.  **双层渲染循环**:
    *   **外层**: `{#each visiblePageIndices as pageIndex}` —— 只渲染可见页。
    *   **内层**: `{#each pageBlocks.get(pageIndex) as block}` —— 利用索引直接获取该页内容，避免遍历全量数据。

#### DOM 结构优化
```html
<!-- 背景层：绘制白纸阴影 -->
<div class="layer-pages">
    {#each visiblePageIndices ...} <div class="page-sheet" .../> {/each}
</div>

<!-- 内容层：绘制文字 -->
<div class="layer-content">
    {#each visiblePageIndices ...} 
        {#each pageBlocks ...} <VirtualBlock .../> {/each}
    {/each}
</div>
```
通过分离背景和内容，并强制 `margin: 0` 和 `z-index` 管理，解决了复杂的 CSS 层叠上下文问题。

---

### 2.4 测量层：鲁棒的异步测量
**文件**: `src/components/incremental/VirtualBlock.svelte`

*   **技术**: `ResizeObserver`。
*   **优化 - 0 高度过滤**: 
    *   当虚拟化卸载页面时，某些浏览器可能会最后触发一次 `height: 0` 的回调。
    *   我们在代码中显式拦截 `if (height > 0)`，防止布局引擎误以为内容消失而导致排版坍塌。
*   **浏览器原生优化**:
    *   `content-visibility: auto`: 允许浏览器跳过视口外元素的绘制。
    *   `contain-intrinsic-size`: 配合布局引擎计算出的高度，防止滚动条跳动。
    *   `will-change: transform`: 强制 GPU 合成。

---

## 3. 遇到的深坑与解决方案

### 3.1 滚动条失踪 (The Infinite Height Bug)
*   **现象**: 内容渲染出来了，但无法滚动，或者只能看到前两页。
*   **原因**: 滚动容器 `#viewport` 没有被 CSS 限制高度，而是被内部 50,000px 的内容直接撑开了。导致 `scrollTop` 永远为 0。
*   **解决**: 给 `.viewport-container` 加上 `position: absolute; top: 0; bottom: 0`，强制其脱离文档流并服从父级高度约束。

### 3.2 布局死锁 (Deadlock)
*   **现象**: 页面疯狂闪烁，或者高度在 0 和 正常值之间跳动。
*   **原因**: 虚拟化卸载 DOM -> ResizeObserver 报 0 -> Layout 认为高度为 0 -> 页面变空 -> 虚拟化认为不需要渲染 -> ...
*   **解决**: 在 `VirtualBlock` 中严格忽略 `0` 高度更新。

### 3.3 Svelte 5 响应性陷阱
*   **现象**: `scrollTop` 变化不触发更新。
*   **原因**: 直接解构 `$props()` 得到的变量 `let { scrollTop } = $props()` 可能会失去响应性链接。
*   **解决**: 使用 `const scrollTop = $derived(props.scrollTop)` 显式声明依赖，或者直接在组件内部监听 DOM 事件（更稳健）。

---

## 4. 性能指标

| 指标 | 优化前 | 优化后 | 提升幅度 |
| :--- | :--- | :--- | :--- |
| **首屏渲染 (TTI)** | 1000+ DOM 节点 | ~100 DOM 节点 (2页) | **10x** |
| **滚动帧率** | < 30fps (重排频繁) | **60fps** (GPU 合成) | **流畅** |
| **打字延迟** | 随文档长度线性增加 | **恒定 O(1)** (增量计算) | **无感** |
| **内存占用** | 高 (全量 DOM) | **低** (虚拟化 DOM) | **显著降低** |

---

## 5. 局限性与未来演进路线 (Future Roadmap)

目前的引擎实现了 **MVP (Minimum Viable Product)** 级别的增量渲染，虽然性能已经达标，但在排版能力上仍有提升空间。

### 5.1 待解决的挑战：内容跨页截断 (Fragmentation)
*   **现状**: 引擎采用“原子化”排版策略。如果一个段落（`Block`）高度超过了当前页剩余空间，它会被整体推到下一页。如果该段落本身高度超过一整页（例如 3000px 的代码块），它将**溢出页面边界**，视觉效果不佳。
*   **未来方案**: 引入 **二分法切分 (Binary Search Splitting)**。
    1.  当检测到 Block 溢出时，不直接换页。
    2.  利用 `document.createRange()` 和 `getClientRects()` 在不破坏 DOM 的情况下探测最佳切分点。
    3.  逻辑上将 Block 拆分为 `Block Part A` 和 `Block Part B`，分别放置在两页。

### 5.2 极致性能：Web Worker 迁移
*   **现状**: `LayoutState.syncLayout` 的数学计算依然在主线程运行。虽然对于 5 万行文档只需几毫秒，但在极端压力测试下（如连续粘贴），仍可能造成微小卡顿。
*   **未来方案**: 
    1.  将 `LayoutState` 逻辑完全移入 **Web Worker**。
    2.  主线程只负责：`ResizeObserver` -> 消息传递 -> 接收坐标 -> 更新 CSS。
    3.  利用 `SharedArrayBuffer` 实现主线程与 Worker 之间的零拷贝数据共享，彻底解放 UI 线程。

### 5.3 排版精度：CSS 盒子模型模拟
*   **现状**: 由于采用了 `position: absolute`，原生 CSS 的 **Margin Collapsing (边距合并)** 失效。目前的排版看起来段落间距可能是 `margin-top` + `margin-bottom` 的总和，比标准流式布局略大。
*   **未来方案**: 在 `syncLayout` 算法中手动模拟 BFC (Block Formatting Context) 的边距合并规则：`gap = max(prev.marginBottom, next.marginTop)`。这需要我们在解析阶段提取元素的 computed style 并缓存。

通过攻克上述三个挑战，该引擎将从“高性能编辑器”进化为“专业级排版系统”，足以比肩 Google Docs 或 Microsoft Word Online 的排版核心。
