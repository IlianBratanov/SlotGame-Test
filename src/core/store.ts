import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';
import { gameConfig } from './config';
import type { Phase, SpinResult } from './types';

// Store-ът е само ДАННИ. Няма actions като spin() или setBet(): решенията ги взима
// state machine-ът, а store-ът пази резултата от тях.
export interface GameState {
  phase: Phase;
  balance: number;
  bet: number;
  /** Последният отговор от сървъра. Pixi го ползва, за да спре барабаните на верните места. */
  result: SpinResult | null;
  error: string | null;
}

const defaults: GameState = {
  phase: 'idle',
  balance: 0,
  bet: gameConfig.bets[0],
  result: null,
  error: null,
};

/**
 * Vanilla store: не зависи от React. Различните слоеве го ползват по различен начин:
 * - React чете през useStore(store, selector);
 * - Pixi слуша през store.subscribe(selector, listener);
 * - FSM-ът чете и пише през getState() и setState().
 */
export function createGameStore(initial: Partial<GameState> = {}) {
  return createStore<GameState>()(subscribeWithSelector(() => ({ ...defaults, ...initial })));
}

export type GameStore = ReturnType<typeof createGameStore>;
