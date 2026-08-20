import type { BookmarkUI } from 'outline-parser/bookmark';

export type ApiBookmark = {
  id: string;
  title: string;
  pageNum: number | null;
  level: number;
  children: ApiBookmark[];
};

export type ApiOutlineDocument = {
  pageCount: number;
  outline: ApiBookmark;
};

export function parseApiOutlineDocumentJson(raw: string): ApiOutlineDocument {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new Error('WASM 返回的目录不是有效 JSON');
  }
  const document = requireRecord(value, '目录文档');
  return {
    pageCount: requireInteger(document.pageCount, '目录文档.pageCount'),
    outline: parseApiBookmark(document.outline, '目录文档.outline'),
  };
}

export function fromApiBookmark(node: ApiBookmark): BookmarkUI {
  return {
    id: node.id,
    title: node.title,
    pageNum: node.pageNum === null ? null : String(node.pageNum),
    level: node.level,
    expanded: true,
    children: node.children.map(fromApiBookmark),
  };
}

export function toApiBookmark(node: BookmarkUI): ApiBookmark {
  return {
    id: node.id,
    title: node.title.trim(),
    pageNum: parsePageNumber(node.pageNum),
    level: node.level,
    children: node.children.map(toApiBookmark),
  };
}

export function createOutlineNode(level: number): BookmarkUI {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
    title: '新目录',
    pageNum: null,
    level,
    expanded: true,
    children: [],
  };
}

function parsePageNumber(value: string | null): number | null {
  if (value === null || value.trim() === '') return null;
  const page = Number(value);
  if (!Number.isInteger(page)) throw new Error(`页码“${value}”不是整数`);
  return page;
}

function parseApiBookmark(value: unknown, path: string): ApiBookmark {
  const node = requireRecord(value, path);
  if (!Array.isArray(node.children)) throw new Error(`${path}.children 不是数组`);
  const pageNum = node.pageNum;
  if (pageNum !== null && !Number.isInteger(pageNum)) {
    throw new Error(`${path}.pageNum 不是整数或 null`);
  }
  return {
    id: requireString(node.id, `${path}.id`),
    title: requireString(node.title, `${path}.title`),
    pageNum: pageNum as number | null,
    level: requireInteger(node.level, `${path}.level`),
    children: node.children.map((child, index) => parseApiBookmark(child, `${path}.children[${index}]`)),
  };
}

function requireRecord(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path} 不是对象`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new Error(`${path} 不是字符串`);
  return value;
}

function requireInteger(value: unknown, path: string): number {
  if (!Number.isInteger(value)) throw new Error(`${path} 不是整数`);
  return value as number;
}
