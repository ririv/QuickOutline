import type { Snippet } from 'svelte';

/** Describes how a tree reads node identity and child nodes. */
export interface TreeAdapter<T> {
    getId: (item: T) => string;
    getChildren: (item: T) => readonly T[];
}

/** Configures whether expansion is fixed or controlled by the consumer. */
export type TreeExpansion<T> =
    | { kind: 'static' }
    | {
        kind: 'controlled';
        isExpanded: (item: T) => boolean;
        setExpanded: (item: T, expanded: boolean) => void;
    };

export type TreeItemExpansion =
    | { kind: 'static' }
    | {
        kind: 'collapsible';
        expanded: boolean;
        toggle: () => void;
    };

/** Configures selection without forcing selection state into business nodes. */
export type TreeSelection<T> =
    | { kind: 'none' }
    | {
        kind: 'single';
        isSelected: (item: T) => boolean;
        select: (item: T) => void;
    };

export type TreeItemSelection =
    | { kind: 'none' }
    | {
        kind: 'single';
        selected: boolean;
        select: () => void;
    };

/** Data exposed to the consumer's node renderer. */
export interface TreeItemContext<T> {
    item: T;
    index: number;
    depth: number;
    hasChildren: boolean;
    expansion: TreeItemExpansion;
    selection: TreeItemSelection;
}

export type TreeItemRenderer<T> = Snippet<[TreeItemContext<T>]>;
