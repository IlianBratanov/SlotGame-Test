import { describe, it, expect } from 'vitest';
import { visibleSymbols } from './grid';

describe('visibleSymbols', () => {
  const strips = [
    ['A', 'K', 'Q', 'BAR'],
    ['Q', 'BELL', 'SEVEN', 'A'],
  ] as const;

  it('returns rows symbols per reel starting at stop index', () => {
    expect(visibleSymbols(strips.map(s => [...s]), [0, 1], 3)).toEqual([
      ['A', 'K', 'Q'],
      ['BELL', 'SEVEN', 'A'],
    ]);
  });

  it('wraps around the end of the strip', () => {
    expect(visibleSymbols(strips.map(s => [...s]), [3, 3], 3)).toEqual([
      ['BAR', 'A', 'K'],
      ['A', 'Q', 'BELL'],
    ]);
  });
});
