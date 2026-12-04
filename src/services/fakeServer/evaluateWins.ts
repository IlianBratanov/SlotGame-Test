import type { GameConfig, LineWin, Position, SymbolId } from '../../core/types';

// В истинска игра този код живее САМО на сървъра. Клиентът никога не смята печалби,
// а получава готовия списък. Тук е в services/, защото fakeServer играе ролята на сървъра.
export function evaluateWins(grid: SymbolId[][], bet: number, config: GameConfig): LineWin[] {
  const wins: LineWin[] = [];

  config.paylines.forEach((line, lineIndex) => {
    const first = grid[0][line[0]];
    const positions: Position[] = [[0, line[0]]];

    // Броим поредните еднакви символи отляво надясно.
    for (let reel = 1; reel < line.length; reel++) {
      if (grid[reel][line[reel]] !== first) break;
      positions.push([reel, line[reel]]);
    }

    const count = positions.length;
    if (count >= 3) {
      const c = count as 3 | 4 | 5;
      wins.push({ lineIndex, symbol: first, count: c, amount: bet * config.paytable[first][c], positions });
    }
  });

  return wins;
}
