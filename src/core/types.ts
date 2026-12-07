// Общите типове на играта. Ползват ги всички слоеве: core, services, view и ui.

export type SymbolId = 'SEVEN' | 'BELL' | 'BAR' | 'A' | 'K' | 'Q' | 'STAR';

/** Символите, които плащат по линии. STAR е scatter: не плаща по линии, а пуска free spins. */
export type LineSymbol = Exclude<SymbolId, 'STAR'>;

/** Колко пъти залога плаща символът при 3, 4 и 5 поредни. */
export type Payout = { 3: number; 4: number; 5: number };

export interface GameConfig {
  reels: number;
  rows: number;
  /** Лентата на всеки барабан. Спирането е индекс в нея. */
  reelStrips: SymbolId[][];
  /** Всяка линия е индекс на ред за всеки барабан, например [1,1,1,1,1] е средният ред. */
  paylines: number[][];
  paytable: Record<LineSymbol, Payout>;
  /** Scatter: minCount или повече където и да е на екрана → freeSpins безплатни завъртания. */
  scatter: { symbol: SymbolId; minCount: number; freeSpins: number };
  bets: number[];
  /** Какво показват барабаните, преди да е изигран първият spin. */
  initialStops: number[];
}

/** [reel, row] */
export type Position = [number, number];

export interface LineWin {
  lineIndex: number;
  symbol: LineSymbol;
  count: 3 | 4 | 5;
  amount: number;
  positions: Position[];
}

/** Това връща сървърът след spin. Клиентът само го визуализира. */
export interface SpinResult {
  /** За всеки барабан: индексът в лентата на символа, който стои на горния ред. */
  stops: number[];
  wins: LineWin[];
  totalWin: number;
  /** Балансът след залога и печалбата. */
  balance: number;
  /** Scatter тригер в този spin (или ретригер по време на free spins). null ако няма. */
  scatter: { positions: Position[]; awarded: number } | null;
  /** Състоянието на free spins СЛЕД този spin. null = базова игра. */
  freeSpins: FreeSpinsState | null;
}

export interface FreeSpinsState {
  /** Колко още остават. 0 значи, че това беше последният. */
  remaining: number;
  /** Колко са спечелени общо (с ретригерите). */
  total: number;
  /** Сумата, спечелена по време на free spins досега. */
  totalWin: number;
}

export interface InitResponse {
  balance: number;
}

/** Фазите на играта. Сменя ги само state machine-ът. */
export type Phase = 'loading' | 'idle' | 'spinning' | 'stopping' | 'showWins' | 'fsIntro' | 'fsOutro' | 'help-page';

/**
 * Какво очаква играта от сървъра. Интерфейсът е в core/, а имплементациите
 * (fakeServer, по-късно истински ApiClient) са в services/ и го имплементират.
 */
export interface GameServer {
  init(): Promise<InitResponse>;
  spin(bet: number): Promise<SpinResult>;
}
