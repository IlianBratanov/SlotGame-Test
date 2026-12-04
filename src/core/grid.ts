import type { SymbolId } from './types';

/**
 * Превръща stop позициите във видимите символи, като grid[reel][row].
 * Ползват я и сървърът (за да смята печалбите), и view-то (за да нареди барабаните).
 */
export function visibleSymbols(strips: SymbolId[][], stops: number[], rows: number): SymbolId[][] {
  return strips.map((strip, reel) =>
    Array.from({ length: rows }, (_, row) => strip[(stops[reel] + row) % strip.length]),
  );
}
