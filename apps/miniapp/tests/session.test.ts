import { describe, expect, test } from 'bun:test';
import type { BookmarkUI } from 'outline-parser/bookmark';

import { cloneBookmarkTree } from '../src/domain/session';

describe('目录会话', () => {
  test('原始目录快照与编辑目录互不影响', () => {
    const root: BookmarkUI = {
      id: 'root',
      title: '目录',
      pageNum: null,
      level: 0,
      expanded: true,
      children: [{
        id: 'chapter-1',
        title: '第一章',
        pageNum: '1',
        level: 1,
        expanded: true,
        children: [],
      }],
    };

    const originalRoot = cloneBookmarkTree(root);
    root.children[0].title = '已修改';
    root.children.push({
      id: 'chapter-2',
      title: '第二章',
      pageNum: '2',
      level: 1,
      expanded: true,
      children: [],
    });

    expect(originalRoot.children.map((node) => node.title)).toEqual(['第一章']);
  });
});
