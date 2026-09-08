<script lang="ts" generics="T">
    import TreeItem from './TreeItem.svelte';
    import type {
        TreeAdapter,
        TreeExpansion,
        TreeItemContext,
        TreeItemRenderer,
        TreeSelection,
    } from './types';

    interface Props {
        item: T;
        index: number;
        depth: number;
        adapter: TreeAdapter<T>;
        expansion: TreeExpansion<T>;
        selection: TreeSelection<T>;
        renderItem: TreeItemRenderer<T>;
    }

    let { item, index, depth, adapter, expansion, selection, renderItem }: Props = $props();

    const childItems = $derived(adapter.getChildren(item));
    const hasChildren = $derived(childItems.length > 0);
    const expanded = $derived(
        expansion.kind === 'static' || expansion.isExpanded(item),
    );

    function createContext(): TreeItemContext<T> {
        const itemExpansion = expansion.kind === 'static'
            ? { kind: 'static' as const }
            : {
                kind: 'collapsible' as const,
                expanded,
                toggle: () => expansion.setExpanded(item, !expansion.isExpanded(item)),
            };
        const itemSelection = selection.kind === 'none'
            ? { kind: 'none' as const }
            : {
                kind: 'single' as const,
                selected: selection.isSelected(item),
                select: () => selection.select(item),
            };

        return {
            item,
            index,
            depth,
            hasChildren,
            expansion: itemExpansion,
            selection: itemSelection,
        };
    }
</script>

<div
    class="tree-item"
    class:tree-item-expanded={expanded}
    data-tree-item-id={adapter.getId(item)}
    data-tree-depth={depth}
    role="treeitem"
    aria-expanded={hasChildren ? expanded : undefined}
    aria-selected={selection.kind === 'single' ? selection.isSelected(item) : false}
>
    {@render renderItem(createContext())}

    {#if hasChildren && expanded}
        <div class="tree-group" role="group">
            {#each childItems as child, childIndex (adapter.getId(child))}
                <TreeItem
                    item={child}
                    index={childIndex}
                    depth={depth + 1}
                    {adapter}
                    {expansion}
                    {selection}
                    {renderItem}
                />
            {/each}
        </div>
    {/if}
</div>
