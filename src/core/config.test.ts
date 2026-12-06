import { describe, it, expect } from 'vitest';
import { gameConfig } from './config';

describe('gameConfig', () => {
  it('has one strip per reel, each longer than the visible rows', () => {
    expect(gameConfig.reelStrips).toHaveLength(gameConfig.reels);
    for (const strip of gameConfig.reelStrips) {
      expect(strip.length).toBeGreaterThan(gameConfig.rows);
    }
  });

  it('uses only symbols that exist in the paytable (or the scatter)', () => {
    const known = new Set([...Object.keys(gameConfig.paytable), gameConfig.scatter.symbol]);
    for (const strip of gameConfig.reelStrips) {
      for (const s of strip) expect(known.has(s)).toBe(true);
    }
  });

  it('has paylines with one valid row index per reel', () => {
    for (const line of gameConfig.paylines) {
      expect(line).toHaveLength(gameConfig.reels);
      for (const row of line) {
        expect(row).toBeGreaterThanOrEqual(0);
        expect(row).toBeLessThan(gameConfig.rows);
      }
    }
  });

  it('does not put the scatter in the paytable (it never pays on lines)', () => {
    expect(Object.keys(gameConfig.paytable)).not.toContain(gameConfig.scatter.symbol);
  });
});
