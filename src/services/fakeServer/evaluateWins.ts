import type { GameConfig, LineSymbol, LineWin, Position, SymbolId } from '../../core/types';

// В истинска игра този код живее САМО на сървъра. Клиентът никога не смята печалби,
// а получава готовия списък. Тук е в services/, защото fakeServer играе ролята на сървъра.
export function evaluateWins(grid: SymbolId[][], bet: number, config: GameConfig): LineWin[] {
  const wins: LineWin[] = [];

  config.paylines.forEach((line, lineIndex) => {
    const first = grid[0][line[0]];
    // Scatter-ът не плаща по линии.
    if (first === config.scatter.symbol) return;
    const positions: Position[] = [[0, line[0]]];

    // Броим поредните еднакви символи отляво надясно.
    for (let reel = 1; reel < line.length; reel++) {
      if (grid[reel][line[reel]] !== first) break;
      positions.push([reel, line[reel]]);
    }

    const count = positions.length;
    if (count >= 3) {
      const c = count as 3 | 4 | 5;
      const symbol = first as LineSymbol;
      wins.push({ lineIndex, symbol, count: c, amount: bet * config.paytable[symbol][c], positions });
    }
  });

  return wins;
}

/** Позициите на scatter символите, ако са поне minCount. Иначе празен масив. */
export function findScatters(grid: SymbolId[][], config: GameConfig): Position[] {
  const positions: Position[] = [];
  grid.forEach((column, reel) =>
    column.forEach((symbol, row) => {
      if (symbol === config.scatter.symbol) positions.push([reel, row]);
    }),
  );
  return positions.length >= config.scatter.minCount ? positions : [];
}
