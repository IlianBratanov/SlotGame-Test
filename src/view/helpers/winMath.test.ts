import { describe, it, expect } from 'vitest';
import { paylinePoints, uniquePositions } from './winMath';
import type { LineWin } from '../../core/types';

describe('paylinePoints', () => {
  it('returns the center of each cell on the line, in reel-set coordinates', () => {
    expect(paylinePoints([0, 1, 2, 1, 0])).toEqual([
      { x: 80, y: 65 },
      { x: 240, y: 195 },
      { x: 400, y: 325 },
      { x: 560, y: 195 },
      { x: 720, y: 65 },
    ]);
  });
});

describe('uniquePositions', () => {
  const win = (positions: [number, number][]): LineWin => ({ lineIndex: 0, symbol: 'Q', count: 3, amount: 1, positions });

  it('merges positions of all wins without duplicates, in order of first appearance', () => {
    const wins = [win([[0, 0], [1, 1], [2, 2]]), win([[0, 0], [1, 0], [2, 0]])];
    expect(uniquePositions(wins)).toEqual([[0, 0], [1, 1], [2, 2], [1, 0], [2, 0]]);
  });

  it('returns nothing for no wins', () => {
    expect(uniquePositions([])).toEqual([]);
  });
});
