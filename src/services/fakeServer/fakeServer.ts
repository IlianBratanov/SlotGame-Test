import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';
import type { FreeSpinsState, GameServer } from '../../core/types';
import { evaluateWins, findScatters } from './evaluateWins';
import { freeSpinScenarios as defaultFreeSpinScenarios, scenarios as defaultScenarios } from './scenarios';

export interface FakeServerOptions {
  startBalance?: number;
  /** Сценарии за базовата игра. */
  scenarios?: number[][];
  /** Сценарии за free spins (отделна "лента" резултати). */
  freeSpinScenarios?: number[][];
  /** Изкуствено забавяне, за да прилича на мрежа. В тестовете е 0. */
  latencyMs?: number;
}

export function createFakeServer(options: FakeServerOptions = {}): GameServer {
  const {
    startBalance = 1000,
    scenarios = defaultScenarios,
    freeSpinScenarios = defaultFreeSpinScenarios,
    latencyMs = 400,
  } = options;

  // Състоянието е "на сървъра": клиентът не може да промени баланса,
  // нито да реши колко free spins има.
  let balance = startBalance;
  let next = 0;
  let nextFree = 0;
  /** null = базова игра. Иначе: текущата free spins сесия и залогът, с който е започнала. */
  let free: (FreeSpinsState & { bet: number }) | null = null;

  const delay = <T>(value: T) => new Promise<T>(resolve => setTimeout(() => resolve(value), latencyMs));

  return {
    init: () => delay({ balance }),

    async spin(requestedBet) {
      const inFree = free !== null;
      let bet: number;
      let stops: number[];

      if (free) {
        // Free spin: залогът от клиента се игнорира, плаща се със залога от тригера.
        bet = free.bet;
        free.remaining -= 1;
        stops = freeSpinScenarios[nextFree];
        nextFree = (nextFree + 1) % freeSpinScenarios.length;
      } else {
        if (!gameConfig.bets.includes(requestedBet)) throw new Error('INVALID_BET');
        if (requestedBet > balance) throw new Error('INSUFFICIENT_FUNDS');
        bet = requestedBet;
        balance -= bet;
        stops = scenarios[next];
        next = (next + 1) % scenarios.length;
      }

      const grid = visibleSymbols(gameConfig.reelStrips, stops, gameConfig.rows);
      const wins = evaluateWins(grid, bet, gameConfig);
      const totalWin = wins.reduce((sum, w) => sum + w.amount, 0);
      balance += totalWin;

      // Scatter: тригер (в базовата игра) или ретригер (по време на free spins).
      const scatterPositions = findScatters(grid, gameConfig);
      const awarded = scatterPositions.length > 0 ? gameConfig.scatter.freeSpins : 0;
      if (awarded > 0) {
        free ??= { remaining: 0, total: 0, totalWin: 0, bet };
        free.remaining += awarded;
        free.total += awarded;
      }
      if (inFree && free) free.totalWin += totalWin;

      const freeSpins = free ? { remaining: free.remaining, total: free.total, totalWin: free.totalWin } : null;
      // Последният free spin връща финалното състояние, а сървърът се връща в базова игра.
      if (free && free.remaining === 0) free = null;

      return delay({
        stops: [...stops],
        wins,
        totalWin,
        balance,
        scatter: awarded > 0 ? { positions: scatterPositions, awarded } : null,
        freeSpins,
      });
    },
  };
}
