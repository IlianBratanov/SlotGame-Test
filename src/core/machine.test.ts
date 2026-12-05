import { describe, it, expect, vi } from 'vitest';
import { createGameMachine } from './machine';
import { createGameStore } from './store';
import { createFakeServer } from '../services/fakeServer/fakeServer';
import type { GameServer } from './types';
import { scenarios } from '../services/fakeServer/scenarios';

const LOSE = scenarios[0];
const WIN = scenarios[1]; // Q x3 на средния ред

function setup(opts: { scenarios?: number[][]; startBalance?: number; server?: GameServer } = {}) {
  const store = createGameStore();
  const server =
    opts.server ?? createFakeServer({ latencyMs: 0, scenarios: opts.scenarios ?? [LOSE], startBalance: opts.startBalance ?? 100 });
  const machine = createGameMachine({ store, server });
  return { store, server, machine };
}

/** Чака, докато store-ът стигне фазата (сървърът е асинхронен). */
const waitForPhase = (store: ReturnType<typeof createGameStore>, phase: string) =>
  vi.waitFor(() => expect(store.getState().phase).toBe(phase));

describe('game machine', () => {
  it('loads the balance from the server on start', async () => {
    const { store, machine } = setup({ startBalance: 300 });
    await machine.start();
    expect(store.getState().balance).toBe(300);
  });

  it('SPIN in idle: goes to spinning and takes the bet from the shown balance at once', async () => {
    const { store, machine } = setup();
    await machine.start();
    machine.send({ type: 'SPIN' });
    expect(store.getState().phase).toBe('spinning');
    expect(store.getState().balance).toBe(99);
  });

  it('goes to stopping and stores the result when the server answers', async () => {
    const { store, machine } = setup();
    await machine.start();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    expect(store.getState().result?.stops).toEqual(LOSE);
  });

  it('ignores SPIN while a round is running', async () => {
    const { store, server, machine } = setup();
    const spy = vi.spyOn(server, 'spin');
    await machine.start();
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'SPIN' });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('losing round: REELS_STOPPED goes back to idle with the server balance', async () => {
    const { store, machine } = setup();
    await machine.start();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'REELS_STOPPED' });
    expect(store.getState().phase).toBe('idle');
    expect(store.getState().balance).toBe(99);
  });

  it('winning round: REELS_STOPPED goes to showWins, WINS_SHOWN goes to idle', async () => {
    const { store, machine } = setup({ scenarios: [WIN] });
    await machine.start();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'stopping');
    machine.send({ type: 'REELS_STOPPED' });
    expect(store.getState().phase).toBe('showWins');
    expect(store.getState().balance).toBe(100 - 1 + 1);
    machine.send({ type: 'WINS_SHOWN' });
    expect(store.getState().phase).toBe('idle');
  });

  it('ignores REELS_STOPPED and WINS_SHOWN when they do not belong to the phase', async () => {
    const { store, machine } = setup();
    await machine.start();
    machine.send({ type: 'REELS_STOPPED' });
    machine.send({ type: 'WINS_SHOWN' });
    expect(store.getState().phase).toBe('idle');
  });

  it('SET_BET changes the bet only in idle and only to a configured value', async () => {
    const { store, machine } = setup();
    await machine.start();
    machine.send({ type: 'SET_BET', bet: 5 });
    expect(store.getState().bet).toBe(5);
    machine.send({ type: 'SET_BET', bet: 3 });
    expect(store.getState().bet).toBe(5);
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SET_BET', bet: 10 });
    expect(store.getState().bet).toBe(5);
  });

  it('does not call the server when the bet is larger than the balance', async () => {
    const { store, server, machine } = setup({ startBalance: 4 });
    const spy = vi.spyOn(server, 'spin');
    await machine.start();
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
    const { store, machine } = setup({ server });
    await machine.start();
    machine.send({ type: 'SPIN' });
    await waitForPhase(store, 'idle');
    expect(store.getState()).toMatchObject({ balance: 50, error: 'NETWORK', result: null });
  });

  it('a new SPIN clears the previous error', async () => {
    const { store, machine } = setup({ startBalance: 4 });
    await machine.start();
    machine.send({ type: 'SET_BET', bet: 5 });
    machine.send({ type: 'SPIN' });
    machine.send({ type: 'SET_BET', bet: 1 });
    machine.send({ type: 'SPIN' });
    expect(store.getState().error).toBeNull();
  });
});
