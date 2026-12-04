import { describe, it, expect } from 'vitest';
import { createFakeServer } from './fakeServer';
import { gameConfig } from '../../core/config';
import { visibleSymbols } from '../../core/grid';

describe('fakeServer', () => {
  it('returns the starting balance on init', async () => {
    const server = createFakeServer({ startBalance: 500, latencyMs: 0 });
    expect(await server.init()).toEqual({ balance: 500 });
  });

  it('plays the hardcoded scenarios in order and loops', async () => {
    const scenarios = [[0, 0, 0, 0, 0], [1, 2, 3, 4, 5]];
    const server = createFakeServer({ scenarios, latencyMs: 0 });
    expect((await server.spin(1)).stops).toEqual(scenarios[0]);
    expect((await server.spin(1)).stops).toEqual(scenarios[1]);
    expect((await server.spin(1)).stops).toEqual(scenarios[0]);
  });

  it('takes the bet and adds the win to the balance', async () => {
    const server = createFakeServer({ startBalance: 100, latencyMs: 0 });
    const r = await server.spin(5);
    expect(r.balance).toBe(100 - 5 + r.totalWin);
    expect(r.totalWin).toBe(r.wins.reduce((sum, w) => sum + w.amount, 0));
  });

  it('returns wins that match the symbols on the stops', async () => {
    const server = createFakeServer({ latencyMs: 0 });
    for (let i = 0; i < 6; i++) {
      const r = await server.spin(1);
      const grid = visibleSymbols(gameConfig.reelStrips, r.stops, gameConfig.rows);
      for (const w of r.wins) {
        for (const [reel, row] of w.positions) expect(grid[reel][row]).toBe(w.symbol);
      }
    }
  });

  it('includes at least one losing and one winning scenario by default', async () => {
    const server = createFakeServer({ latencyMs: 0 });
    const results = [];
    for (let i = 0; i < 6; i++) results.push(await server.spin(1));
    expect(results.some(r => r.totalWin === 0)).toBe(true);
    expect(results.some(r => r.totalWin > 0)).toBe(true);
  });

  it('rejects a bet that is not in the config', async () => {
    const server = createFakeServer({ latencyMs: 0 });
    await expect(server.spin(3)).rejects.toThrow('INVALID_BET');
  });

  it('rejects a bet larger than the balance and keeps the balance', async () => {
    const server = createFakeServer({ startBalance: 4, latencyMs: 0 });
    await expect(server.spin(5)).rejects.toThrow('INSUFFICIENT_FUNDS');
    expect(await server.init()).toEqual({ balance: 4 });
  });
});
