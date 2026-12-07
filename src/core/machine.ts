import { gameConfig } from './config';
import type { GameState, GameStore } from './store';
import type { GameConfig, GameServer, Phase, SpinResult } from './types';

/**
  * External events: from React (SPIN, SET_BET, TOGGLE_TURBO) and from Pixi
 * (LOAD_PROGRESS, ASSETS_LOADED, REELS_STOPPED, WINS_SHOWN, FS_INTRO_DONE, FS_OUTRO_DONE).
 */
export type GameEvent =
  | { type: 'LOAD_PROGRESS'; progress: number }
  | { type: 'ASSETS_LOADED' }
  | { type: 'ASSETS_FAILED' }
  | { type: 'SPIN' }
  | { type: 'SET_BET'; bet: number }
  | { type: 'TOGGLE_TURBO' }
  | { type: 'REELS_STOPPED' }
  | { type: 'WINS_SHOWN' }
  | { type: 'FS_INTRO_DONE' }
  | { type: 'FS_OUTRO_DONE' }
  | { type: 'SHOW_HELP' }
  | { type: 'CLOSE_HELP' };

/** Internal events: the server's response also goes through the transition table. */
type InternalEvent =
  | { type: 'SERVER_READY'; balance: number }
  | { type: 'SERVER_RESULT'; result: SpinResult }
  | { type: 'SERVER_ERROR'; message: string };

type AnyEvent = GameEvent | InternalEvent;

type Handlers = { [T in AnyEvent['type']]?: (event: Extract<AnyEvent, { type: T }>) => void };

/** For each phase: which events it accepts and what it does with them. Everything else is ignored. */
type Transitions = { [P in Phase]: Handlers };

export interface GameMachineDeps {
  store: GameStore;
  server: GameServer;
  config?: GameConfig;
  /** Optional: a log of every event, so you can see what is happening. */
  log?: (message: string) => void;
}

export function createGameMachine({ store, server, config = gameConfig, log }: GameMachineDeps) {
  const get = store.getState;
  const set = store.setState;

  // Loading waits for TWO independent things. The flags are internal to the machine:
  // nobody outside needs to read them, so they are not in the store.
  let assetsReady = false;
  let serverReady = false;
  const finishLoading = () => {
    if (assetsReady && serverReady) set({ phase: 'idle', loadProgress: 1 });
  };

  const transitions: Transitions = {
    loading: {
      LOAD_PROGRESS: ({ progress }) => set({ loadProgress: progress }),

      ASSETS_LOADED: () => {
        assetsReady = true;
        set({ loadProgress: 1 });
        finishLoading();
      },

      // Without assets the game can't start. It stays in loading and the preloader shows the error.
      ASSETS_FAILED: () => set({ error: 'ASSETS_FAILED' }),

      SERVER_READY: ({ balance }) => {
        serverReady = true;
        set({ balance });
        finishLoading();
      },

      // Same event as in spinning, but here it means something else: there is no bet to refund.
      SERVER_ERROR: ({ message }) => set({ error: message }),
    },

    idle: {
      SET_BET: ({ bet }) => {
        // During free spins the bet is locked (see also SERVER_ERROR below).
        if (get().freeSpins) return;
        // The new bet may be exactly the fix for the previous error (insufficient balance).
        if (config.bets.includes(bet)) set({ bet, error: null });
      },

      SPIN: () => startRound(),
      SHOW_HELP:() => { console.log("SHOW HELP"); set({ phase: 'help-page' })}
    },
    'help-page': {
      CLOSE_HELP:() => { console.log("CLOSE HELP"); set({ phase: 'idle' })}
    },

    spinning: {
      // The result isn't here yet, so we can't stop. We record the intent:
      // when the result arrives, the reels will stop quickly.
      SPIN: () => set({ skipRequested: true }),

      SERVER_RESULT: ({ result }) => set({ phase: 'stopping', result }),

      SERVER_ERROR: ({ message }) => {
        const { balance, bet, freeSpins } = get();
        // A free spin isn't paid for, so there is nothing to refund. We stay in free spins:
        // the next SPIN from idle continues where we left off.
        set({ phase: 'idle', balance: freeSpins ? balance : balance + bet, error: message });
      },
    },

    stopping: {
      SPIN: () => set({ skipRequested: true }),

      // The reels have stopped (Pixi says so). Only now do we show the new balance
      // and the new free spins state.
      // skipRequested is reset: a quick stop must not automatically skip the wins as well.
      REELS_STOPPED: () => {
        const result = get().result!;
        const inFree = get().freeSpins !== null;
        const reveal = { balance: result.balance, skipRequested: false, ...(inFree && { freeSpins: result.freeSpins }) };
        // There is something to show: money on lines or scatters (even without money).
        // Balance and phase change in ONE set: Balance relies on this to decide whether to count up.
        if (result.totalWin > 0 || result.scatter) set({ ...reveal, phase: 'showWins' });
        else afterRound(reveal);
      },
    },

    showWins: {
      SPIN: () => set({ skipRequested: true }),
      WINS_SHOWN: () => afterRound(),
    },

    fsIntro: {
      SPIN: () => set({ skipRequested: true }),
      FS_INTRO_DONE: () => startRound(),
    },

    fsOutro: {
      SPIN: () => set({ skipRequested: true }),
      // result is cleared: in idle, "the last win" would only be the last free spin,
      // and the total has already been shown in the outro.
      FS_OUTRO_DONE: () => set({ phase: 'idle', freeSpins: null, result: null }),
    },
  };

  /**
    * Starts a round. Used by the button (idle + SPIN) and by the automatic free spins.
    * The only difference: a free spin costs nothing.
   */
  function startRound() {
    const { bet, balance, freeSpins } = get();
    const free = freeSpins !== null;
    // Client-side check, so we don't send a request we know will fail.
    // The server checks again: the client is not the source of truth.
    if (!free && bet > balance) {
      set({ error: 'INSUFFICIENT_FUNDS' });
      return;
    }
    // The bet is taken from the displayed balance immediately, before the server responds.
    set({
      phase: 'spinning',
      balance: free ? balance : balance - bet,
      result: null,
      error: null,
      skipRequested: false,
    });

    server.spin(bet).then(
      result => dispatch({ type: 'SERVER_RESULT', result }),
      (err: unknown) => dispatch({ type: 'SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }),
    );
  }

  /**
    * The round is completely over (and shown). Where do we go from here?
    *   base game, no trigger        → idle
    *   base game, with trigger      → fsIntro
    *   free spins, more remaining   → the next spin (automatically)
    *   free spins, this was the last → fsOutro
   */
  function afterRound(reveal: Partial<GameState> = {}) {
    const result = get().result!;
    // reveal (the new balance and free spins) isn't written yet, so we read from it first.
    const current = 'freeSpins' in reveal ? reveal.freeSpins! : get().freeSpins;

    if (!current && result.freeSpins) {
      set({ ...reveal, phase: 'fsIntro', freeSpins: result.freeSpins, skipRequested: false });
    } else if (current && current.remaining > 0) {
      set(reveal); // startRound reads the balance from the store
      startRound();
    } else if (current) {
      set({ ...reveal, phase: 'fsOutro', skipRequested: false });
    } else {
      set({ ...reveal, phase: 'idle', skipRequested: false });
    }
  }

  /** Events valid in every phase. Checked before the phase's table. */
  const always: Handlers = {
    TOGGLE_TURBO: () => set({ turbo: !get().turbo }),
  };

  function dispatch(event: AnyEvent) {
    const phase = get().phase;
    const handler = (always[event.type] ?? transitions[phase][event.type]) as ((e: AnyEvent) => void) | undefined;
    if (!handler) {
      log?.(`[fsm] ${phase}: ignored ${event.type}`);
      return;
    }
    handler(event);
    log?.(`[fsm] ${phase} --${event.type}--> ${get().phase}`);
  }

  return {
    /** The only way to change anything in the game from outside. */
    send: (event: GameEvent) => dispatch(event),

    /** Asks the server for the balance. Assets are loaded by the view, which sends ASSETS_LOADED. */
    async start() {
      try {
        const { balance } = await server.init();
        dispatch({ type: 'SERVER_READY', balance });
      } catch (err) {
        dispatch({ type: 'SERVER_ERROR', message: err instanceof Error ? err.message : String(err) });
      }
    },
  };
}

export type GameMachine = ReturnType<typeof createGameMachine>;
