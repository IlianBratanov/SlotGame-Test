import type { SymbolId } from './types';

/**
  * Turns the stop positions into the visible symbols, as grid[reel][row].
  * Used both by the server (to calculate wins) and by the view (to lay out the reels).
 */
export function visibleSymbols(strips: SymbolId[][], stops: number[], rows: number): SymbolId[][] {
  return strips.map((strip, reel) =>
    Array.from({ length: rows }, (_, row) => strip[(stops[reel] + row) % strip.length]),
  );
}
