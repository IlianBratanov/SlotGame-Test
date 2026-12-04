import { describe, it, expect } from 'vitest';
import { scenarios } from './scenarios';
import { evaluateWins } from './evaluateWins';
import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';

const summary = (stops: number[]) =>
  evaluateWins(visibleSymbols(gameConfig.reelStrips, stops, gameConfig.rows), 1, gameConfig).map(
    w => `L${w.lineIndex}:${w.symbol}x${w.count}`,
  );

describe('hardcoded scenarios', () => {
  it('produce exactly the outcomes described in their comments', () => {
    expect(scenarios.map(summary)).toEqual([
      [],
      ['L0:Qx3'],
      [],
      ['L0:SEVENx5'],
      [],
      ['L1:Kx4', 'L2:Ax3'],
    ]);
  });
});
