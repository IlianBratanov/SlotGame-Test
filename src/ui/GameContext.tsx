import { createContext, useContext, type ReactNode } from 'react';
import { useStore } from 'zustand';
import type { GameMachine } from '../core/machine';
import type { GameState, GameStore } from '../core/store';

// The store and the machine are created OUTSIDE React (in main.tsx) and passed down via Context.
// React doesn't own them: it reads from the store and sends events to the machine.
interface GameContextValue {
  store: GameStore;
  machine: GameMachine;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ store, machine, children }: GameContextValue & { children: ReactNode }) {
  return <GameContext.Provider value={{ store, machine }}>{children}</GameContext.Provider>;
}

/**
  * Raw access to the store and machine. ONLY the GameCanvas bridge needs it, to hand them to Pixi.
  * Regular UI components use useGame and useSend.
 */
export function useGameServices() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('Game hooks must be used inside <GameProvider>');
  return ctx;
}

/**
  * Subscription to ONE slice of the state. The component re-renders only when
  * the value returned by the selector changes.
 *
 *   const balance = useGame(s => s.balance);
 */
export function useGame<T>(selector: (state: GameState) => T): T {
  return useStore(useGameServices().store, selector);
}

/** The function the UI uses to send events. It's the only thing React can "do". */
export function useSend() {
  return useGameServices().machine.send;
}
