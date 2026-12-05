import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { GameMachine } from '../core/machine';
import type { GameState, GameStore } from '../core/store';

// Store-ът и машината се създават ИЗВЪН React (в main.tsx) и се подават надолу през Context.
// React не ги притежава: от store-а чете, а на машината праща събития.
interface GameContextValue {
  store: GameStore;
  machine: GameMachine;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ store, machine, children }: GameContextValue & { children: ReactNode }) {
  return <GameContext.Provider value={{ store, machine }}>{children}</GameContext.Provider>;
}

function useGameContext() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('Game hooks must be used inside <GameProvider>');
  return ctx;
}

/**
 * Абонамент за ЕДНО парче от state-а. Компонентът се ре-рендерира само когато
 * стойността, върната от selector-а, се промени.
 *
 *   const balance = useGame(s => s.balance);
 */
export function useGame<T>(selector: (state: GameState) => T): T {
  return useStore(useGameContext().store, selector);
}

/** Функцията, с която UI-ът праща събития. Това е единственото, което React може да "прави". */
export function useSend() {
  return useGameContext().machine.send;
}
