import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { GameState, GameStore } from '../core/store';

// Store-ът се създава ИЗВЪН React (в main.tsx) и се подава надолу през Context.
// React не го притежава, само го чете.
const GameContext = createContext<GameStore | null>(null);

export function GameProvider({ store, children }: { store: GameStore; children: ReactNode }) {
  return <GameContext.Provider value={store}>{children}</GameContext.Provider>;
}

/**
 * Абонамент за ЕДНО парче от state-а. Компонентът се ре-рендерира само когато
 * стойността, върната от selector-а, се промени.
 *
 *   const balance = useGame(s => s.balance);
 */
export function useGame<T>(selector: (state: GameState) => T): T {
  const store = useContext(GameContext);
  if (!store) throw new Error('useGame must be used inside <GameProvider>');
  return useStore(store, selector);
}
