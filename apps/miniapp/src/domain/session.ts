import type { BookmarkUI } from 'outline-parser/bookmark';

export type DocumentSession = {
  fileName: string;
  pageCount: number;
  offset: number;
  pdfBytes: ArrayBuffer;
  root: BookmarkUI;
  originalRoot: BookmarkUI;
};

export function cloneBookmarkTree(bookmark: BookmarkUI): BookmarkUI {
  return {
    ...bookmark,
    children: bookmark.children.map(cloneBookmarkTree),
  };
}

let current: DocumentSession | null = null;

export const documentSession = {
  get: (): DocumentSession | null => current,
  set(value: DocumentSession): void {
    current = value;
  },
  clear(): void {
    current = null;
  },
};
