<script lang="ts">
    import {
        TreeView,
        type TreeAdapter,
        type TreeExpansion,
        type TreeSelection,
    } from 'shared-kit';
    import { getDragTargetInfo } from '@/lib/drag-drop/dragLogic';

    interface TestNode {
        id: string;
        label: string;
        expanded: boolean;
        children: TestNode[];
    }

    let items = $state<TestNode[]>([
        {
            id: 'alpha',
            label: 'Alpha',
            expanded: true,
            children: [
                { id: 'alpha-child', label: 'Alpha Child', expanded: true, children: [] },
            ],
        },
        { id: 'bravo', label: 'Bravo', expanded: true, children: [] },
        { id: 'charlie', label: 'Charlie', expanded: true, children: [] },
    ]);
    let selectedId = $state<string | null>(null);
    let draggedId = $state<string | null>(null);
    let dropTargetId = $state<string | null>(null);

    const adapter: TreeAdapter<TestNode> = {
        getId: (item) => item.id,
        getChildren: (item) => item.children,
    };
    const expansion: TreeExpansion<TestNode> = {
        kind: 'controlled',
        isExpanded: (item) => item.expanded,
        setExpanded: (item, expanded) => item.expanded = expanded,
    };
    const selection: TreeSelection<TestNode> = {
        kind: 'single',
        isSelected: (item) => item.id === selectedId,
        select: (item) => selectedId = item.id,
    };

    function handleDragStart(event: DragEvent, id: string) {
        draggedId = id;
        event.dataTransfer!.effectAllowed = 'move';
        event.dataTransfer!.setData('text/plain', id);
    }

    function handleDragOver(event: DragEvent) {
        event.preventDefault();
        dropTargetId = getDragTargetInfo(event.clientX, event.clientY)?.id ?? null;
    }

    function handleDrop(event: DragEvent) {
        event.preventDefault();
        const sourceId = event.dataTransfer?.getData('text/plain') || draggedId;
        if (sourceId && dropTargetId && sourceId !== dropTargetId) {
            const sourceIndex = items.findIndex((item) => item.id === sourceId);
            const targetIndex = items.findIndex((item) => item.id === dropTargetId);
            if (sourceIndex !== -1 && targetIndex !== -1) {
                const [source] = items.splice(sourceIndex, 1);
                const adjustedTargetIndex = items.findIndex((item) => item.id === dropTargetId);
                items.splice(adjustedTargetIndex + 1, 0, source);
                items = [...items];
            }
        }
        draggedId = null;
        dropTargetId = null;
    }
</script>

<main>
    <TreeView
        {items}
        {adapter}
        {expansion}
        {selection}
        aria-label="测试树"
        ondragover={handleDragOver}
        ondrop={handleDrop}
    >
        {#snippet children(context)}
            <div
                class="node-row"
                data-testid="row-{context.item.id}"
                onclick={() => context.selection.kind === 'single' && context.selection.select()}
                role="presentation"
            >
                <button
                    data-testid="toggle-{context.item.id}"
                    disabled={!context.hasChildren}
                    onclick={(event) => {
                        event.stopPropagation();
                        if (context.expansion.kind === 'collapsible') context.expansion.toggle();
                    }}
                >展开</button>
                <span
                    data-testid="drag-{context.item.id}"
                    draggable="true"
                    ondragstart={(event) => handleDragStart(event, context.item.id)}
                >拖动</span>
                <span>{context.item.label}</span>
                <output data-testid="depth-{context.item.id}">{context.depth}</output>
            </div>
        {/snippet}
    </TreeView>

    <output data-testid="selected">{selectedId ?? ''}</output>
    <output data-testid="root-order">{items.map((item) => item.id).join(',')}</output>
</main>

<style>
    main {
        width: 400px;
        padding: 24px;
        font-family: sans-serif;
    }

    .node-row {
        display: flex;
        align-items: center;
        gap: 12px;
        min-height: 40px;
        margin-left: calc((var(--depth, 1) - 1) * 20px);
        border: 1px solid #cccccc;
    }

    [draggable='true'] {
        cursor: grab;
        padding: 6px;
        background: #eeeeee;
    }
</style>
