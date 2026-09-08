<script lang="ts" generics="T">
    import type { HTMLAttributes } from 'svelte/elements';
    import TreeItem from './TreeItem.svelte';
    import type {
        TreeAdapter,
        TreeExpansion,
        TreeItemRenderer,
        TreeSelection,
    } from './types';

    type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
        items: readonly T[];
        adapter: TreeAdapter<T>;
        expansion: TreeExpansion<T>;
        selection: TreeSelection<T>;
        children: TreeItemRenderer<T>;
    };

    let {
        items,
        adapter,
        expansion,
        selection,
        children,
        class: className,
        ...attributes
    }: Props = $props();
</script>

<div {...attributes} class={className} role="tree">
    {#each items as item, index (adapter.getId(item))}
        <TreeItem
            {item}
            {index}
            depth={1}
            {adapter}
            {expansion}
            {selection}
            renderItem={children}
        />
    {/each}
</div>
