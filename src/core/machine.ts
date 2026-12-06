import { gameConfig } from './config';
import type { GameStore } from './store';
import type { GameConfig, GameServer, Phase, SpinResult } from './types';

/** Събития отвън: от React (SPIN, SET_BET) и от Pixi (REELS_STOPPED, WINS_SHOWN). */
export type GameEvent =
  | { type: 'SPIN' }
  | { type: 'SET_BET'; bet: number }
  | { type: 'TOGGLE_TURBO' }
  | { type: 'REELS_STOPPED' }
  | { type: 'WINS_SHOWN' };

/** Вътрешни събития: отговорът на сървъра също минава през таблицата с преходи. */
type InternalEvent =
  | { type: 'SERVER_RESULT'; result: SpinResult }
  | { type: 'SERVER_ERROR'; message: string };

type AnyEvent = GameEvent | InternalEvent;

type Handlers = { [T in AnyEvent['type']]?: (event: Extract<AnyEvent, { type: T }>) => void };

/** За всяка фаза: кои събития приема и какво прави с тях. Всичко останало се игнорира. */
type Transitions = { [P in Phase]: Handlers };

export interface GameMachineDeps {
  store: GameStore;
  server: GameServer;
  config?: GameConfig;
  /** По избор: лог на всяко събитие, за да виждаш какво става. */
  log?: (message: string) => void;
}

export function createGameMachine({ store, server, config = gameConfig, log }: GameMachineDeps) {
  const get = store.getState;
  const set = store.setState;

  const transitions: Transitions = {
    idle: {
      SET_BET: ({ bet }) => {
        if (config.bets.includes(bet)) set({ bet });
      },

      SPIN: () => {
        const { bet, balance } = get();
        // Клиентска проверка, за да не пращаме заявка, която знаем, че ще се провали.
        // Сървърът пак проверява: клиентът не е източник на истина.
        if (bet > balance) {
          set({ error: 'INSUFFICIENT_FUNDS' });
          return;
        }
        // Залогът се маха от показания баланс веднага, още преди сървърът да отговори.
        set({ phase: 'spinning', balance: balance - bet, result: null, error: null, skipRequested: false });

        server.spin(bet).then(
          result => dispatch({ type: 'SERVER_RESULT', result }),
          (err: unknown) => dispatch({ type: 'SERVER_ERROR', message: err instanceof Error ? err.message : String(err) }),
        );
      },
    },

    spinning: {
      // Резултатът още го няма, затова не можем да спрем. Записваме желанието:
      // когато дойде резултатът, барабаните ще спрат бързо.
      SPIN: () => set({ skipRequested: true }),

      SERVER_RESULT: ({ result }) => set({ phase: 'stopping', result }),

      SERVER_ERROR: ({ message }) => {
        const { balance, bet } = get();
        set({ phase: 'idle', balance: balance + bet, error: message });
      },
    },

    stopping: {
      SPIN: () => set({ skipRequested: true }),

      // Барабаните са спрели (казва го Pixi). Чак сега показваме новия баланс.
      // skipRequested се нулира: бързото спиране не трябва автоматично да прескочи и печалбите.
      REELS_STOPPED: () => {
        const result = get().result!;
        set({ phase: result.totalWin > 0 ? 'showWins' : 'idle', balance: result.balance, skipRequested: false });
      },
    },

    showWins: {
      SPIN: () => set({ skipRequested: true }),
      WINS_SHOWN: () => set({ phase: 'idle' }),
    },
  };

  /** Събития, които важат във всяка фаза. Проверяват се преди таблицата на фазата. */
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
    /** Единственият начин отвън да се промени нещо в играта. */
    send: (event: GameEvent) => dispatch(event),

    async start() {
      const { balance } = await server.init();
      set({ balance });
    },
  };
}

export type GameMachine = ReturnType<typeof createGameMachine>;
