import { describe, it, expect, vi } from 'vitest';
import { createGameStore } from './store';
import { gameConfig } from './config';

describe('gameStore', () => {
  it('starts loading, with the lowest bet and no result', () => {
    const store = createGameStore();
    expect(store.getState()).toEqual({
      phase: 'loading',
      loadProgress: 0,
      balance: 0,
      bet: gameConfig.bets[0],
      result: null,
      error: null,
      skipRequested: false,
      turbo: false,
      freeSpins: null,
    });
  });

  it('accepts initial overrides', () => {
    expect(createGameStore({ balance: 250 }).getState().balance).toBe(250);
  });

  it('notifies a slice subscriber only when that slice changes', () => {
    const store = createGameStore();
    const onPhase = vi.fn();
    store.subscribe(s => s.phase, onPhase);

    store.setState({ balance: 999 });
    expect(onPhase).not.toHaveBeenCalled();

    store.setState({ phase: 'spinning' });
    expect(onPhase).toHaveBeenCalledTimes(1);
    expect(onPhase).toHaveBeenCalledWith('spinning', 'loading');
  });

  it('creates independent stores', () => {
    const a = createGameStore();
    const b = createGameStore();
    a.setState({ balance: 1 });
    expect(b.getState().balance).toBe(0);
  });
});
