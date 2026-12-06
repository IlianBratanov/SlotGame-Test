import { describe, it, expect } from 'vitest';
import { evaluateWins, findScatters } from './evaluateWins';
import { gameConfig } from '../../core/config';
import type { SymbolId } from '../../core/types';

// grid е [reel][row]. Помощна функция: подаваме 3 реда, получаваме grid.
function gridFromRows(top: SymbolId[], mid: SymbolId[], bot: SymbolId[]): SymbolId[][] {
  return top.map((_, reel) => [top[reel], mid[reel], bot[reel]]);
}

describe('evaluateWins', () => {
  it('pays 3 of a kind from the left on the middle line', () => {
    const grid = gridFromRows(
      ['A', 'K', 'BAR', 'BELL', 'A'],
      ['Q', 'Q', 'Q', 'K', 'A'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    const wins = evaluateWins(grid, 2, gameConfig);
    expect(wins).toEqual([
      { lineIndex: 0, symbol: 'Q', count: 3, amount: 2 * 1, positions: [[0, 1], [1, 1], [2, 1]] },
    ]);
  });

  it('pays 5 SEVENs on the middle line', () => {
    const grid = gridFromRows(
      ['A', 'K', 'BAR', 'BELL', 'A'],
      ['SEVEN', 'SEVEN', 'SEVEN', 'SEVEN', 'SEVEN'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    const wins = evaluateWins(grid, 1, gameConfig);
    expect(wins).toHaveLength(1);
    expect(wins[0]).toMatchObject({ lineIndex: 0, symbol: 'SEVEN', count: 5, amount: 100 });
  });

  it('does not pay when the run breaks before 3 reels', () => {
    const grid = gridFromRows(
      ['A', 'K', 'BAR', 'BELL', 'A'],
      ['Q', 'Q', 'K', 'Q', 'Q'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    expect(evaluateWins(grid, 1, gameConfig)).toEqual([]);
  });

  it('does not pay a run that does not start on the first reel', () => {
    const grid = gridFromRows(
      ['A', 'K', 'BAR', 'BELL', 'A'],
      ['K', 'Q', 'Q', 'Q', 'Q'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    expect(evaluateWins(grid, 1, gameConfig)).toEqual([]);
  });

  it('pays several lines at once', () => {
    const grid = gridFromRows(
      ['BAR', 'BAR', 'BAR', 'K', 'A'],
      ['Q', 'Q', 'Q', 'K', 'A'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    const wins = evaluateWins(grid, 1, gameConfig);
    expect(wins.map(w => [w.lineIndex, w.symbol, w.count])).toEqual([
      [0, 'Q', 3],
      [1, 'BAR', 3],
    ]);
  });
});

describe('scatter', () => {
  it('never pays a line that starts with the scatter', () => {
    const grid = gridFromRows(
      ['A', 'K', 'BAR', 'BELL', 'A'],
      ['STAR', 'STAR', 'STAR', 'K', 'A'],
      ['K', 'A', 'BELL', 'BAR', 'K'],
    );
    expect(evaluateWins(grid, 1, gameConfig)).toEqual([]);
  });

  it('finds scatters anywhere on the screen when there are at least minCount', () => {
    const grid = gridFromRows(
      ['STAR', 'K', 'BAR', 'BELL', 'A'],
      ['Q', 'Q', 'K', 'K', 'A'],
      ['K', 'A', 'STAR', 'BAR', 'STAR'],
    );
    expect(findScatters(grid, gameConfig)).toEqual([[0, 0], [2, 2], [4, 2]]);
  });

  it('returns nothing for fewer than minCount scatters', () => {
    const grid = gridFromRows(
      ['STAR', 'K', 'BAR', 'BELL', 'A'],
      ['Q', 'Q', 'K', 'K', 'A'],
      ['K', 'A', 'STAR', 'BAR', 'Q'],
    );
    expect(findScatters(grid, gameConfig)).toEqual([]);
  });
});
