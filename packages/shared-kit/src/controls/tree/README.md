# TreeView

`TreeView` 是一个与业务数据无关的 Svelte 树视图。组件只负责递归结构、层级、展开状态和树语义；节点内容、选择、编辑、菜单及拖放能力由使用方组合提供。

## 数据接口

使用方通过 `TreeAdapter<T>` 显式提供节点标识和子节点读取方法。组件不会要求业务对象继承特定基类，也不会修改业务数据。

```svelte
<script lang="ts">
    import {
        TreeView,
        type TreeAdapter,
        type TreeExpansion,
        type TreeSelection,
    } from 'shared-kit';

    interface Item {
        id: string;
        label: string;
        children: Item[];
        expanded: boolean;
    }

    let items = $state<Item[]>([]);

    const adapter: TreeAdapter<Item> = {
        getId: (item) => item.id,
        getChildren: (item) => item.children,
    };

    const expansion: TreeExpansion<Item> = {
        kind: 'controlled',
        isExpanded: (item) => item.expanded,
        setExpanded: (item, expanded) => item.expanded = expanded,
    };

    const selection: TreeSelection<Item> = { kind: 'none' };
</script>

<TreeView {items} {adapter} {expansion} {selection} aria-label="项目">
    {#snippet children(context)}
        <button onclick={() => context.expansion.kind === 'collapsible' && context.expansion.toggle()}>
            {context.item.label}
        </button>
    {/snippet}
</TreeView>
```

不需要折叠能力时，显式传入 `{ kind: 'static' }`。拖放、复选框或异步加载等能力应作为独立行为与节点渲染器组合，不进入基础组件。
