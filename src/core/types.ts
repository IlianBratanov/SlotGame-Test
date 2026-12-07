// Shared game types. Used by all layers: core, services, view and ui.

export type SymbolId = 'SEVEN' | 'BELL' | 'BAR' | 'A' | 'K' | 'Q' | 'STAR';

/** Symbols that pay on lines. STAR is the scatter: it doesn't pay on lines, it triggers free spins. */
export type LineSymbol = Exclude<SymbolId, 'STAR'>;

/** Bet multiplier the symbol pays for 3, 4 and 5 in a row. */
export type Payout = { 3: number; 4: number; 5: number };

export interface GameConfig {
  reels: number;
  rows: number;
  /** The strip of each reel. A stop is an index into it. */
  reelStrips: SymbolId[][];
  /** Each line is a row index per reel, e.g. [1,1,1,1,1] is the middle row. */
  paylines: number[][];
  paytable: Record<LineSymbol, Payout>;
  /** Scatter: minCount or more anywhere on screen → freeSpins free spins. */
  scatter: { symbol: SymbolId; minCount: number; freeSpins: number };
  bets: number[];
  /** What the reels show before the first spin is played. */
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

/** What the server returns after a spin. The client only visualises it. */
export interface SpinResult {
  /** For each reel: the strip index of the symbol on the top row. */
  stops: number[];
  wins: LineWin[];
  totalWin: number;
  /** The balance after the bet and the win. */
  balance: number;
  /** Scatter trigger in this spin (or a retrigger during free spins). null if none. */
  scatter: { positions: Position[]; awarded: number } | null;
  /** The free spins state AFTER this spin. null = base game. */
  freeSpins: FreeSpinsState | null;
}

export interface FreeSpinsState {
  /** How many are left. 0 means this was the last one. */
  remaining: number;
  /** How many were won in total (including retriggers). */
  total: number;
  /** The amount won during free spins so far. */
  totalWin: number;
}

export interface InitResponse {
  balance: number;
}

/** The game phases. Only the state machine changes them. */
export type Phase = 'loading' | 'idle' | 'spinning' | 'stopping' | 'showWins' | 'fsIntro' | 'fsOutro' | 'help-page';

/**
  * What the game expects from the server. The interface lives in core/, and the implementations
  * (fakeServer, later a real ApiClient) live in services/ and implement it.
 */
export interface GameServer {
  init(): Promise<InitResponse>;
  spin(bet: number): Promise<SpinResult>;
}
