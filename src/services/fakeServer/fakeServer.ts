import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';
import type { InitResponse, SpinResult } from '../../core/types';
import { evaluateWins } from './evaluateWins';
import { scenarios as defaultScenarios } from './scenarios';

export interface FakeServerOptions {
  startBalance?: number;
  scenarios?: number[][];
  /** Изкуствено забавяне, за да прилича на мрежа. В тестовете е 0. */
  latencyMs?: number;
}

/** Същият интерфейс, който би имал истински ApiClient. Останалата част от играта вижда само това. */
export interface GameServer {
  init(): Promise<InitResponse>;
  spin(bet: number): Promise<SpinResult>;
}

export function createFakeServer(options: FakeServerOptions = {}): GameServer {
  const { startBalance = 1000, scenarios = defaultScenarios, latencyMs = 400 } = options;

  // Състоянието е "на сървъра": клиентът не може да промени баланса.
  let balance = startBalance;
  let next = 0;

  const delay = <T>(value: T) => new Promise<T>(resolve => setTimeout(() => resolve(value), latencyMs));

  return {
    init: () => delay({ balance }),

    async spin(bet) {
      if (!gameConfig.bets.includes(bet)) throw new Error('INVALID_BET');
      if (bet > balance) throw new Error('INSUFFICIENT_FUNDS');

      const stops = scenarios[next];
      next = (next + 1) % scenarios.length;

      const grid = visibleSymbols(gameConfig.reelStrips, stops, gameConfig.rows);
      const wins = evaluateWins(grid, bet, gameConfig);
      const totalWin = wins.reduce((sum, w) => sum + w.amount, 0);
      balance = balance - bet + totalWin;

      return delay({ stops: [...stops], wins, totalWin, balance });
    },
  };
}
