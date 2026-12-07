import type { GameConfig, LineSymbol, LineWin, Position, SymbolId } from '../../core/types';

// In a real game this code lives ONLY on the server. The client never calculates wins,
// it receives the finished list. It's in services/ here because fakeServer plays the server.
export function evaluateWins(grid: SymbolId[][], bet: number, config: GameConfig): LineWin[] {
  const wins: LineWin[] = [];

  config.paylines.forEach((line, lineIndex) => {
    const first = grid[0][line[0]];
    // The scatter doesn't pay on lines.
    if (first === config.scatter.symbol) return;
    const positions: Position[] = [[0, line[0]]];

    // Count consecutive matching symbols from left to right.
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

/** Positions of the scatter symbols, if there are at least minCount. Otherwise an empty array. */
export function findScatters(grid: SymbolId[][], config: GameConfig): Position[] {
  const positions: Position[] = [];
  grid.forEach((column, reel) =>
    column.forEach((symbol, row) => {
      if (symbol === config.scatter.symbol) positions.push([reel, row]);
    }),
  );
  return positions.length >= config.scatter.minCount ? positions : [];
}
