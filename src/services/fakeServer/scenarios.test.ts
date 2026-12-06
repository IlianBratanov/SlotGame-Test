import { describe, it, expect } from 'vitest';
import { freeSpinScenarios, scenarios } from './scenarios';
import { evaluateWins, findScatters } from './evaluateWins';
import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';

const summary = (stops: number[]) => {
  const grid = visibleSymbols(gameConfig.reelStrips, stops, gameConfig.rows);
  const lines = evaluateWins(grid, 1, gameConfig).map(w => `L${w.lineIndex}:${w.symbol}x${w.count}`);
  const scatters = findScatters(grid, gameConfig).length;
  return scatters ? [...lines, `SCATTERx${scatters}`] : lines;
};

describe('hardcoded scenarios', () => {
  it('produce exactly the outcomes described in their comments', () => {
    expect(scenarios.map(summary)).toEqual([
      [],
      ['L0:Qx3'],
      ['SCATTERx3'],
      [],
      ['L0:SEVENx5'],
      [],
      ['L1:Kx4', 'L2:Ax3'],
    ]);
  });

  it('free spin scenarios produce the outcomes in their comments', () => {
    expect(freeSpinScenarios.map(summary)).toEqual([['L1:Kx4', 'L2:Ax3'], [], ['L0:Qx3']]);
  });

  it('the initial screen from the config shows no win and no scatter', () => {
    expect(summary(gameConfig.initialStops)).toEqual([]);
  });
});
