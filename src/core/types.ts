// Общите типове на играта. Ползват ги всички слоеве: core, services, view и ui.

export type SymbolId = 'SEVEN' | 'BELL' | 'BAR' | 'A' | 'K' | 'Q';

/** Колко пъти залога плаща символът при 3, 4 и 5 поредни. */
export type Payout = { 3: number; 4: number; 5: number };

export interface GameConfig {
  reels: number;
  rows: number;
  /** Лентата на всеки барабан. Спирането е индекс в нея. */
  reelStrips: SymbolId[][];
  /** Всяка линия е индекс на ред за всеки барабан, например [1,1,1,1,1] е средният ред. */
  paylines: number[][];
  paytable: Record<SymbolId, Payout>;
  bets: number[];
}

/** [reel, row] */
export type Position = [number, number];

export interface LineWin {
  lineIndex: number;
  symbol: SymbolId;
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
}

export interface InitResponse {
  balance: number;
}

/** Фазите на един рунд. Сменя ги само state machine-ът (стъпка 4). */
export type Phase = 'idle' | 'spinning' | 'stopping' | 'showWins';

/**
 * Какво очаква играта от сървъра. Интерфейсът е в core/, а имплементациите
 * (fakeServer, по-късно истински ApiClient) са в services/ и го имплементират.
 */
export interface GameServer {
  init(): Promise<InitResponse>;
  spin(bet: number): Promise<SpinResult>;
}
