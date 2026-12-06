import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';
import { gameConfig } from './config';
import type { FreeSpinsState, Phase, SpinResult } from './types';

// Store-ът е само ДАННИ. Няма actions като spin() или setBet(): решенията ги взима
// state machine-ът, а store-ът пази резултата от тях.
export interface GameState {
  phase: Phase;
  /** 0..1, докато фазата е loading. Пише го машината, а го подава Pixi (LOAD_PROGRESS). */
  loadProgress: number;
  balance: number;
  bet: number;
  /** Последният отговор от сървъра. Pixi го ползва, за да спре барабаните на верните места. */
  result: SpinResult | null;
  error: string | null;
  /**
   * Играчът е натиснал SPIN, докато рундът тече: "побързай".
   * Машината само го записва. View-то решава какво значи в текущата фаза:
   * в spinning/stopping спира барабаните бързо, в showWins прескача презентацията.
   */
  skipRequested: boolean;
  /** По-бързи анимации за всички следващи рундове. */
  turbo: boolean;
  /** null = базова игра. Иначе сме във free spins и това е състоянието им (каквото е ПОКАЗАНО). */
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
 * Vanilla store: не зависи от React. Различните слоеве го ползват по различен начин:
 * - React чете през useStore(store, selector);
 * - Pixi слуша през store.subscribe(selector, listener);
 * - FSM-ът чете и пише през getState() и setState().
 */
export function createGameStore(initial: Partial<GameState> = {}) {
  return createStore<GameState>()(subscribeWithSelector(() => ({ ...defaults, ...initial })));
}

export type GameStore = ReturnType<typeof createGameStore>;
