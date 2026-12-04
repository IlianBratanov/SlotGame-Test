import { describe, it, expect } from 'vitest';
import { gameConfig } from './config';

describe('gameConfig', () => {
  it('has one strip per reel, each longer than the visible rows', () => {
    expect(gameConfig.reelStrips).toHaveLength(gameConfig.reels);
    for (const strip of gameConfig.reelStrips) {
      expect(strip.length).toBeGreaterThan(gameConfig.rows);
    }
  });

  it('uses only symbols that exist in the paytable', () => {
    const known = new Set(Object.keys(gameConfig.paytable));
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
});
