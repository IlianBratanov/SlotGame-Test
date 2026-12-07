import { gameConfig } from './config';
import type { GameState, GameStore } from './store';
import type { GameConfig, GameServer, Phase, SpinResult } from './types';

/**
 * Събития отвън: от React (SPIN, SET_BET, TOGGLE_TURBO) и от Pixi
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

/** Вътрешни събития: отговорът на сървъра също минава през таблицата с преходи. */
type InternalEvent =
  | { type: 'SERVER_READY'; balance: number }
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

  // Зареждането чака ДВЕ независими неща. Флаговете са вътрешни за машината:
  // никой отвън няма нужда да ги чете, затова не са в store-а.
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

      // Без assets играта не може да тръгне. Остава в loading, а preloader-ът показва грешката.
      ASSETS_FAILED: () => set({ error: 'ASSETS_FAILED' }),

      SERVER_READY: ({ balance }) => {
        serverReady = true;
        set({ balance });
        finishLoading();
      },

      // Същото събитие като в spinning, но тук значи друго: няма залог за връщане.
      SERVER_ERROR: ({ message }) => set({ error: message }),
    },

    idle: {
      SET_BET: ({ bet }) => {
        // По време на free spins залогът е заключен (виж и SERVER_ERROR по-долу).
        if (get().freeSpins) return;
        // Новият залог може да е точно поправката на старата грешка (недостатъчен баланс).
        if (config.bets.includes(bet)) set({ bet, error: null });
      },

      SPIN: () => startRound(),
      SHOW_HELP:() => { console.log("SHOW HELP"); set({ phase: 'help-page' })}
    },
    'help-page': {
      CLOSE_HELP:() => { console.log("CLOSE HELP"); set({ phase: 'idle' })}
    },

    spinning: {
      // Резултатът още го няма, затова не можем да спрем. Записваме желанието:
      // когато дойде резултатът, барабаните ще спрат бързо.
      SPIN: () => set({ skipRequested: true }),

      SERVER_RESULT: ({ result }) => set({ phase: 'stopping', result }),

      SERVER_ERROR: ({ message }) => {
        const { balance, bet, freeSpins } = get();
        // Free spin не е платен, затова няма какво да се връща. Оставаме във free spins:
        // следващият SPIN от idle ще продължи оттам, където сме спрели.
        set({ phase: 'idle', balance: freeSpins ? balance : balance + bet, error: message });
      },
    },

    stopping: {
      SPIN: () => set({ skipRequested: true }),

      // Барабаните са спрели (казва го Pixi). Чак сега показваме новия баланс
      // и новото състояние на free spins.
      // skipRequested се нулира: бързото спиране не трябва автоматично да прескочи и печалбите.
      REELS_STOPPED: () => {
        const result = get().result!;
        const inFree = get().freeSpins !== null;
        const reveal = { balance: result.balance, skipRequested: false, ...(inFree && { freeSpins: result.freeSpins }) };
        // Има какво да се покаже: пари по линии или scatter-и (дори без пари).
        // Балансът и фазата се сменят в ЕДИН set: Balance разчита на това, за да реши дали да брои.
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
      // result се изчиства: в idle "последната печалба" би бил само последният free spin,
      // а общата сума вече е показана в outro-то.
      FS_OUTRO_DONE: () => set({ phase: 'idle', freeSpins: null, result: null }),
    },
  };

  /**
   * Започва рунд. Ползват я бутонът (idle + SPIN) и автоматичните free spins.
   * Единствената разлика: free spin не струва нищо.
   */
  function startRound() {
    const { bet, balance, freeSpins } = get();
    const free = freeSpins !== null;
    // Клиентска проверка, за да не пращаме заявка, която знаем, че ще се провали.
    // Сървърът пак проверява: клиентът не е източник на истина.
    if (!free && bet > balance) {
      set({ error: 'INSUFFICIENT_FUNDS' });
      return;
    }
    // Залогът се маха от показания баланс веднага, още преди сървърът да отговори.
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
   * Рундът е напълно приключил (и показан). Къде отиваме оттук?
   *   базова игра, без тригер     → idle
   *   базова игра, с тригер       → fsIntro
   *   free spins, остават още     → следващият spin (автоматично)
   *   free spins, това е последният → fsOutro
   */
  function afterRound(reveal: Partial<GameState> = {}) {
    const result = get().result!;
    // reveal (новият баланс и free spins) още не е записан, затова четем от него с предимство.
    const current = 'freeSpins' in reveal ? reveal.freeSpins! : get().freeSpins;

    if (!current && result.freeSpins) {
      set({ ...reveal, phase: 'fsIntro', freeSpins: result.freeSpins, skipRequested: false });
    } else if (current && current.remaining > 0) {
      set(reveal); // startRound чете баланса от store-а
      startRound();
    } else if (current) {
      set({ ...reveal, phase: 'fsOutro', skipRequested: false });
    } else {
      set({ ...reveal, phase: 'idle', skipRequested: false });
    }
  }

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

    /** Пита сървъра за баланса. Assets ги зарежда view-то и праща ASSETS_LOADED. */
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
