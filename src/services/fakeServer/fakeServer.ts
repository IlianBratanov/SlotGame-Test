import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';
import type { FreeSpinsState, GameServer } from '../../core/types';
import { evaluateWins, findScatters } from './evaluateWins';
import { freeSpinScenarios as defaultFreeSpinScenarios, scenarios as defaultScenarios } from './scenarios';

export interface FakeServerOptions {
  startBalance?: number;
  /** Scenarios for the base game. */
  scenarios?: number[][];
  /** Scenarios for free spins (a separate "strip" of results). */
  freeSpinScenarios?: number[][];
  /** Artificial delay to feel like a network. 0 in tests. */
  latencyMs?: number;
}

export function createFakeServer(options: FakeServerOptions = {}): GameServer {
  const {
    startBalance = 1000,
    scenarios = defaultScenarios,
    freeSpinScenarios = defaultFreeSpinScenarios,
    latencyMs = 400,
  } = options;

  // The state is "on the server": the client can't change the balance
  // or decide how many free spins there are.
  let balance = startBalance;
  let next = 0;
  let nextFree = 0;
  /** null = base game. Otherwise: the current free spins session and the bet it started with. */
  let free: (FreeSpinsState & { bet: number }) | null = null;

  const delay = <T>(value: T) => new Promise<T>(resolve => setTimeout(() => resolve(value), latencyMs));

  return {
    init: () => delay({ balance }),

    async spin(requestedBet) {
      const inFree = free !== null;
      let bet: number;
      let stops: number[];

      if (free) {
        // Free spin: the client's bet is ignored; it's paid with the trigger bet.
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

      // Scatter: a trigger (in the base game) or a retrigger (during free spins).
      const scatterPositions = findScatters(grid, gameConfig);
      const awarded = scatterPositions.length > 0 ? gameConfig.scatter.freeSpins : 0;
      if (awarded > 0) {
        free ??= { remaining: 0, total: 0, totalWin: 0, bet };
        free.remaining += awarded;
        free.total += awarded;
      }
      if (inFree && free) free.totalWin += totalWin;

      const freeSpins = free ? { remaining: free.remaining, total: free.total, totalWin: free.totalWin } : null;
      // The last free spin returns the final state, and the server goes back to the base game.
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
