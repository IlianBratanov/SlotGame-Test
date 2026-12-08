import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';
import { gameConfig } from './config';
import type { FreeSpinsState, Phase, SpinResult } from './types';

// The store is DATA only. There are no actions like spin() or setBet(): decisions are made
// by the state machine, and the store keeps their result.
export interface GameState {
  phase: Phase;
  /** 0..1 while the phase is loading. Written by the machine, supplied by Pixi (LOAD_PROGRESS). */
  loadProgress: number;
  balance: number;
  bet: number;
  /** The last response from the server. Pixi uses it to stop the reels in the right places. */
  result: SpinResult | null;
  error: string | null;
  /**
    * The player pressed SPIN while the round is running: "hurry up".
    * The machine only records it. The view decides what it means in the current phase:
    * in spinning/stopping it stops the reels quickly, in showWins it skips the presentation.
   */
  skipRequested: boolean;
  /** Faster animations for all following rounds. */
  turbo: boolean;
  /** null = base game. Otherwise we're in free spins and this is their state (as SHOWN). */
  freeSpins: FreeSpinsState | null;
}

const defaults: GameState = {
  phase: 'loading',
  loadProgress: 0,
  balance: 0,
  bet: gameConfig.bets[0],
  result: null,
  error: null,
  skipRequested: false,
  turbo: false,
  freeSpins: null,
};

/**
  * Vanilla store: doesn't depend on React. Each layer uses it differently:
  * - React reads via useStore(store, selector);
  * - Pixi listens via store.subscribe(selector, listener);
  * - the FSM reads and writes via getState() and setState().
 */
export function createGameStore(initial: Partial<GameState> = {}) {
  return createStore<GameState>()(subscribeWithSelector(() => ({ ...defaults, ...initial })));
}

export type GameStore = ReturnType<typeof createGameStore>;
