export type PageOffsetInput =
  | { type: 'valid'; text: string; value: number }
  | { type: 'incomplete'; text: '-' }
  | { type: 'invalid'; text: string };

const MIN_I32 = -2_147_483_648;
const MAX_I32 = 2_147_483_647;

export function createPageOffsetInput(value: number): PageOffsetInput {
  return { type: 'valid', text: value === 0 ? '' : String(value), value };
}

export function parsePageOffsetInput(text: string): PageOffsetInput {
  if (text === '') return { type: 'valid', text, value: 0 };
  if (text === '-') return { type: 'incomplete', text };
  const value = Number(text);
  if (!Number.isInteger(value) || value < MIN_I32 || value > MAX_I32) {
    return { type: 'invalid', text };
  }
  return { type: 'valid', text, value };
}

export function requirePageOffset(input: PageOffsetInput): number {
  if (input.type !== 'valid') throw new Error('页码偏移量必须是整数');
  return input.value;
}
