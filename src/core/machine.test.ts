import { describe, it, expect, vi } from 'vitest';
import { createGameMachine } from './machine';
import { createGameStore } from './store';
import { createFakeServer } from '../services/fakeServer/fakeServer';
import type { GameServer } from './types';
import { scenarios } from '../services/fakeServer/scenarios';

const LOSE = scenarios[0];
const WIN = scenarios[1]; // Q x3 on the middle row

function setup(
  opts: { scenarios?: number[][]; freeSpinScenarios?: number[][]; startBalance?: number; server?: GameServer } = {},
) {
  const store = createGameStore();
  const server =
    opts.server ??
    createFakeServer({
      latencyMs: 0,
      scenarios: opts.scenarios ?? [LOSE],
      freeSpinScenarios: opts.freeSpinScenarios,
      startBalance: opts.startBalance ?? 100,
    });
  const machine = createGameMachine({ store, server });
  /** Starts the game the same way the real app does: server + assets. */
  const ready = async () => {
    await machine.start();
    machine.send({ type: 'ASSETS_LOADED' });
  };
  return { store, server, machine, ready };
}

/** Waits until the store reaches the phase (the server is async). */
const waitForPhase = (store: ReturnType<typeof createGameStore>, phase: string) =>
  vi.waitFor(() => expect(store.getState().phase).toBe(phase));

describe('game machine', () => {
  it('loads the balance from the server on start', async () => {
    const { store, ready } = setup({ startBalance: 300 });
    await ready();
    expect(store.getState().balance).toBe(300);
  });

  it('SPIN in idle: goes to spinning and takes the bet from the shown balance at once', async () => {
    const { store, machine, ready } = setup();
    await ready();
    machine.send({ type: 'SPIN' });
    expect(store.getState().phase).toBe('spinning');
    expect(store.getState().balance).toBe(99);
  });

  it('goes to stopping and stores the result when the server answers', async () => {
    const { store, machine, ready } = setup();
    await ready();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    expect(store.getState().result?.stops).toEqual(LOSE);
  });

  it('ignores SPIN while a round is running', async () => {
    const { store, server, machine, ready } = setup();
    const spy = vi.spyOn(server, 'spin');
    await ready();
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'SPIN' });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('losing round: REELS_STOPPED goes back to idle with the server balance', async () => {
    const { store, machine, ready } = setup();
    await ready();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'REELS_STOPPED' });
    expect(store.getState().phase).toBe('idle');
    expect(store.getState().balance).toBe(99);
  });

  it('winning round: REELS_STOPPED goes to showWins, WINS_SHOWN goes to idle', async () => {
    const { store, machine, ready } = setup({ scenarios: [WIN] });
    await ready();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'REELS_STOPPED' });
    expect(store.getState().phase).toBe('showWins');
    expect(store.getState().balance).toBe(100 - 1 + 1);
    machine.send({ type: 'WINS_SHOWN' });
    expect(store.getState().phase).toBe('idle');
  });

  it('ignores REELS_STOPPED and WINS_SHOWN when they do not belong to the phase', async () => {
    const { store, machine, ready } = setup();
    await ready();
    machine.send({ type: 'REELS_STOPPED' });
    machine.send({ type: 'WINS_SHOWN' });
    expect(store.getState().phase).toBe('idle');
  });

  it('SET_BET changes the bet only in idle and only to a configured value', async () => {
    const { store, machine, ready } = setup();
    await ready();
    machine.send({ type: 'SET_BET', bet: 5 });
    expect(store.getState().bet).toBe(5);
    machine.send({ type: 'SET_BET', bet: 3 });
    expect(store.getState().bet).toBe(5);
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SET_BET', bet: 10 });
    expect(store.getState().bet).toBe(5);
  });

  it('does not call the server when the bet is larger than the balance', async () => {
    const { store, server, machine, ready } = setup({ startBalance: 4 });
    const spy = vi.spyOn(server, 'spin');
    await ready();
    machine.send({ type: 'SET_BET', bet: 5 });
    machine.send({ type: 'SPIN' });
    expect(spy).not.toHaveBeenCalled();
    expect(store.getState()).toMatchObject({ phase: 'idle', balance: 4, error: 'INSUFFICIENT_FUNDS' });
  });

  it('server error: back to idle, balance restored, error stored', async () => {
    const server: GameServer = {
      init: async () => ({ balance: 50 }),
      spin: async () => {
        throw new Error('NETWORK');
      },
    };
    const { store, machine, ready } = setup({ server });
    await ready();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'idle');
    expect(store.getState()).toMatchObject({ balance: 50, error: 'NETWORK', result: null });
  });

  it('a new SPIN clears the previous error', async () => {
    const { store, machine, ready } = setup({ startBalance: 4 });
    await ready();
    machine.send({ type: 'SET_BET', bet: 5 });
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SET_BET', bet: 1 });
    machine.send({ type: 'SPIN' });
    expect(store.getState().error).toBeNull();
  });

  describe('hurry up (quick stop / skip)', () => {
    it('SPIN while spinning asks for a quick stop without calling the server again', async () => {
      const { store, server, machine, ready } = setup();
      const spy = vi.spyOn(server, 'spin');
      await ready();
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'spinning', skipRequested: true });
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('SPIN while stopping asks for a quick stop', async () => {
      const { store, machine, ready } = setup();
      await ready();
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'stopping', skipRequested: true });
    });

    it('keeps a quick stop requested while spinning when the server answers', async () => {
      const { store, machine, ready } = setup();
      await ready();
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      expect(store.getState().skipRequested).toBe(true);
    });

    it('entering showWins clears the request, so a quick stop does not also skip the wins', async () => {
      const { store, machine, ready } = setup({ scenarios: [WIN] });
      await ready();
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'REELS_STOPPED' });
      expect(store.getState()).toMatchObject({ phase: 'showWins', skipRequested: false });
    });

    it('SPIN while showing wins asks to skip the presentation and stays in showWins', async () => {
      const { store, machine, ready } = setup({ scenarios: [WIN] });
      await ready();
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'REELS_STOPPED' });
      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'showWins', skipRequested: true });
    });

    it('a new round starts with no request', async () => {
      const { store, machine, ready } = setup();
      await ready();
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'REELS_STOPPED' });
      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'spinning', skipRequested: false });
    });
  });

  describe('turbo', () => {
    it('TOGGLE_TURBO flips turbo in any phase', async () => {
      const { store, machine, ready } = setup();
      await ready();
      machine.send({ type: 'TOGGLE_TURBO' });
      expect(store.getState().turbo).toBe(true);
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'TOGGLE_TURBO' });
      expect(store.getState()).toMatchObject({ phase: 'spinning', turbo: false });
    });
  });

  describe('loading', () => {
    it('starts in loading and ignores SPIN there', async () => {
      const { store, server, machine } = setup();
      const spy = vi.spyOn(server, 'spin');
      machine.send({ type: 'SPIN' });
      expect(store.getState().phase).toBe('loading');
      expect(spy).not.toHaveBeenCalled();
    });

    it('stores asset loading progress', () => {
      const { store, machine } = setup();
      machine.send({ type: 'LOAD_PROGRESS', progress: 0.4 });
      expect(store.getState().loadProgress).toBe(0.4);
    });

    it('waits for assets after the server is ready', async () => {
      const { store, machine } = setup({ startBalance: 300 });
      await machine.start();
      expect(store.getState()).toMatchObject({ phase: 'loading', balance: 300 });
      machine.send({ type: 'ASSETS_LOADED' });
      expect(store.getState()).toMatchObject({ phase: 'idle', loadProgress: 1 });
    });

    it('waits for the server after the assets are ready', async () => {
      const { store, machine } = setup({ startBalance: 300 });
      machine.send({ type: 'ASSETS_LOADED' });
      expect(store.getState().phase).toBe('loading');
      await machine.start();
      expect(store.getState()).toMatchObject({ phase: 'idle', balance: 300 });
    });

    it('stays in loading with an error when the server cannot start', async () => {
      const server: GameServer = {
        init: async () => {
          throw new Error('NETWORK');
        },
        spin: async () => {
          throw new Error('unused');
        },
      };
      const { store, machine } = setup({ server });
      machine.send({ type: 'ASSETS_LOADED' });
      await machine.start();
      expect(store.getState()).toMatchObject({ phase: 'loading', error: 'NETWORK' });
    });
  });

  describe('free spins', () => {
    const TRIGGER = scenarios[2]; // 3 x STAR

    /** Plays one round to the end, the way the view would. */
    async function playRound(machine: ReturnType<typeof setup>['machine'], store: ReturnType<typeof setup>['store']) {
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'REELS_STOPPED' });
      if (store.getState().phase === 'showWins') machine.send({ type: 'WINS_SHOWN' });
    }

    it('runs the whole free spins feature: trigger, intro, auto spins, outro, back to idle', async () => {
      const { store, machine, ready } = setup({ scenarios: [TRIGGER, LOSE], freeSpinScenarios: [LOSE, WIN, LOSE] });
      await ready();

      // Trigger: the scatters are shown in showWins (no money), then the intro.
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'REELS_STOPPED' });
      expect(store.getState().phase).toBe('showWins');
      machine.send({ type: 'WINS_SHOWN' });
      expect(store.getState()).toMatchObject({ phase: 'fsIntro', freeSpins: { remaining: 3, total: 3, totalWin: 0 } });
      const balanceBefore = store.getState().balance;

      // Intro → the first free spin starts on its own and the bet is NOT taken from the balance.
      machine.send({ type: 'FS_INTRO_DONE' });
      expect(store.getState().phase).toBe('spinning');
      expect(store.getState().balance).toBe(balanceBefore);

      await playRound(machine, store); // LOSE → the next one starts on its own
      expect(store.getState()).toMatchObject({ phase: 'spinning', freeSpins: { remaining: 2 } });

      await playRound(machine, store); // WIN (Q x3 = 1)
      expect(store.getState()).toMatchObject({ phase: 'spinning', freeSpins: { remaining: 1, totalWin: 1 } });

      await playRound(machine, store); // LOSE, the last one
      expect(store.getState()).toMatchObject({ phase: 'fsOutro', freeSpins: { remaining: 0, totalWin: 1 } });
      expect(store.getState().balance).toBe(balanceBefore + 1);

      // After the outro the result is cleared: the last free spin is not "the round's win".
      machine.send({ type: 'FS_OUTRO_DONE' });
      expect(store.getState()).toMatchObject({ phase: 'idle', freeSpins: null, result: null });
    });

    it('SPIN during the intro or the outro asks the view to hurry', async () => {
      const { store, machine, ready } = setup({ scenarios: [TRIGGER], freeSpinScenarios: [LOSE] });
      await ready();
      machine.send({ type: 'SPIN' });
      await playRound(machine, store);
      expect(store.getState().phase).toBe('fsIntro');
      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'fsIntro', skipRequested: true });
    });

    it('a quick stop before the trigger does not skip the intro', async () => {
      const { store, machine, ready } = setup({ scenarios: [TRIGGER] });
      await ready();
      machine.send({ type: 'SPIN' });
      machine.send({ type: 'SPIN' }); // quick stop
      await playRound(machine, store);
      expect(store.getState()).toMatchObject({ phase: 'fsIntro', skipRequested: false });
    });

    it('does not allow changing the bet during free spins', async () => {
      const { store, machine, ready } = setup({ scenarios: [TRIGGER], freeSpinScenarios: [LOSE] });
      await ready();
      machine.send({ type: 'SPIN' });
      await playRound(machine, store);
      machine.send({ type: 'SET_BET', bet: 5 });
      expect(store.getState().bet).toBe(1);
    });

    it('a server error during free spins goes to idle without refunding, and SPIN resumes them', async () => {
      let calls = 0;
      const real = createFakeServer({ latencyMs: 0, scenarios: [TRIGGER], freeSpinScenarios: [LOSE] });
      const server: GameServer = {
        init: () => real.init(),
        spin: bet => (++calls === 2 ? Promise.reject(new Error('NETWORK')) : real.spin(bet)),
      };
      const { store, machine, ready } = setup({ server });
      await ready();
      machine.send({ type: 'SPIN' });
      await playRound(machine, store);
      const balance = store.getState().balance;
      machine.send({ type: 'FS_INTRO_DONE' });
      await waitForPhase(store, 'idle');
      expect(store.getState()).toMatchObject({ balance, error: 'NETWORK', freeSpins: { remaining: 3 } });

      machine.send({ type: 'SPIN' });
      expect(store.getState()).toMatchObject({ phase: 'spinning', balance });
    });
  });

  describe('review fixes', () => {
    it('ends in idle with no pending skip after the wins were skipped', async () => {
      const { store, machine, ready } = setup({ scenarios: [WIN] });
      await ready();
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      machine.send({ type: 'REELS_STOPPED' });
      machine.send({ type: 'SPIN' }); // skip
      machine.send({ type: 'WINS_SHOWN' });
      expect(store.getState()).toMatchObject({ phase: 'idle', skipRequested: false });
    });

    it('reveals the new balance and enters showWins in ONE store update', async () => {
      const { store, machine, ready } = setup({ scenarios: [WIN] });
      await ready();
      machine.send({ type: 'SPIN' });
      await waitForPhase(store, 'stopping');
      const seen: Array<{ phase: string; balance: number }> = [];
      store.subscribe(s => seen.push({ phase: s.phase, balance: s.balance }));
      machine.send({ type: 'REELS_STOPPED' });
      expect(seen).toEqual([{ phase: 'showWins', balance: 100 }]);
    });

    it('a valid SET_BET clears an old error', async () => {
      const { store, machine, ready } = setup({ startBalance: 4 });
      await ready();
      machine.send({ type: 'SET_BET', bet: 5 });
      machine.send({ type: 'SPIN' });
      expect(store.getState().error).toBe('INSUFFICIENT_FUNDS');
      machine.send({ type: 'SET_BET', bet: 2 });
      expect(store.getState().error).toBeNull();
    });

    it('ASSETS_FAILED keeps the game in loading and stores an error', () => {
      const { store, machine } = setup();
      machine.send({ type: 'ASSETS_FAILED' });
      expect(store.getState()).toMatchObject({ phase: 'loading', error: 'ASSETS_FAILED' });
    });
  });
});
