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

describe('fakeServer free spins', () => {
  // Звезди на барабани 0, 2 и 4 (индекс 10 в лентите им).
  const TRIGGER = [10, 0, 9, 0, 8];
  const LOSE = [5, 6, 4, 0, 1];
  const Q3 = [5, 2, 0, 0, 0]; // Q x3 на средния ред: плаща 1 x залога

  it('awards free spins on 3 scatters and takes the bet for the triggering spin', async () => {
    const server = createFakeServer({ startBalance: 100, latencyMs: 0, scenarios: [TRIGGER] });
    const r = await server.spin(2);
    expect(r.scatter).toEqual({ positions: [[0, 0], [2, 1], [4, 2]], awarded: 3 });
    expect(r.freeSpins).toEqual({ remaining: 3, total: 3, totalWin: 0 });
    expect(r.balance).toBe(98 + r.totalWin);
  });

  it('plays free spins without taking a bet, with the triggering bet, and counts down', async () => {
    const server = createFakeServer({
      startBalance: 100,
      latencyMs: 0,
      scenarios: [TRIGGER, LOSE],
      freeSpinScenarios: [LOSE, Q3, LOSE],
    });
    const trigger = await server.spin(2);
    const balanceAfterTrigger = trigger.balance;

    // Залогът, който клиентът праща по време на free spins, се игнорира.
    const fs1 = await server.spin(10);
    expect(fs1.stops).toEqual(LOSE);
    expect(fs1.balance).toBe(balanceAfterTrigger);
    expect(fs1.freeSpins).toEqual({ remaining: 2, total: 3, totalWin: 0 });

    const fs2 = await server.spin(10);
    expect(fs2.totalWin).toBe(2); // Q x3 с тригериращия залог 2
    expect(fs2.balance).toBe(balanceAfterTrigger + 2);
    expect(fs2.freeSpins).toEqual({ remaining: 1, total: 3, totalWin: 2 });

    const fs3 = await server.spin(10);
    expect(fs3.freeSpins).toEqual({ remaining: 0, total: 3, totalWin: 2 });

    // Обратно в базовата игра: следващият базов сценарий и залогът се плаща.
    const base = await server.spin(1);
    expect(base.stops).toEqual(LOSE);
    expect(base.freeSpins).toBeNull();
    expect(base.balance).toBe(balanceAfterTrigger + 2 - 1);
  });

  it('adds spins on a retrigger during free spins', async () => {
    const server = createFakeServer({ latencyMs: 0, scenarios: [TRIGGER], freeSpinScenarios: [TRIGGER, LOSE] });
    await server.spin(1);
    const re = await server.spin(1);
    expect(re.scatter?.awarded).toBe(3);
    expect(re.freeSpins).toMatchObject({ remaining: 5, total: 6 });
  });

  it('returns no scatter and no free spins in a normal base spin', async () => {
    const server = createFakeServer({ latencyMs: 0, scenarios: [LOSE] });
    const r = await server.spin(1);
    expect(r.scatter).toBeNull();
    expect(r.freeSpins).toBeNull();
  });
});
