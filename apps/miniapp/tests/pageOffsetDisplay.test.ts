import { describe, expect, test } from 'bun:test';
import { resolveDisplayedPageNumber } from 'outline-parser/pageOffset';

describe('目录页码显示', () => {
  test('计算模式对数字页码应用偏移量', () => {
    expect(resolveDisplayedPageNumber('12', 3, 'calculated')).toBe('15');
    expect(resolveDisplayedPageNumber('12', -2, 'calculated')).toBe('10');
  });

  test('原始模式和特殊页码保持原值', () => {
    expect(resolveDisplayedPageNumber('12', 3, 'original')).toBe('12');
    expect(resolveDisplayedPageNumber('#cover', 3, 'calculated')).toBe('#cover');
    expect(resolveDisplayedPageNumber('@label', 3, 'calculated')).toBe('@label');
    expect(resolveDisplayedPageNumber('附录', 3, 'calculated')).toBe('附录');
    expect(resolveDisplayedPageNumber(null, 3, 'calculated')).toBe('');
  });
});
