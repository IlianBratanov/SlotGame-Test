import { describe, it, expect } from 'vitest';
import { reelWindow, mod, stopTarget } from './helpers/reelMath';
import { visibleSymbols } from '../core/grid';
import { gameConfig } from '../core/config';

describe('mod', () => {
  it('is always positive', () => {
    expect(mod(-1, 10)).toBe(9);
    expect(mod(13, 10)).toBe(3);
  });
});

describe('reelWindow', () => {
  it('at an integer position shows the stop on the top row, with one buffer above and below', () => {
    const w = reelWindow(10, 3, 3);
    expect(w.map(s => s.stripIndex)).toEqual([2, 3, 4, 5, 6]);
    expect(w.map(s => s.y)).toEqual([-1, 0, 1, 2, 3]);
  });

  it('wraps around the start of the strip', () => {
    expect(reelWindow(10, 0, 3).map(s => s.stripIndex)).toEqual([9, 0, 1, 2, 3]);
  });

  it('shifts symbols up by the fractional part (mid-spin)', () => {
    const w = reelWindow(10, 2.25, 3);
    expect(w.map(s => s.stripIndex)).toEqual([1, 2, 3, 4, 5]);
    expect(w.map(s => s.y)).toEqual([-1.25, -0.25, 0.75, 1.75, 2.75]);
  });

  it('handles negative positions (the reel spins backwards through the strip)', () => {
    const w = reelWindow(10, -0.5, 3);
    expect(w.map(s => s.stripIndex)).toEqual([8, 9, 0, 1, 2]);
    expect(w.map(s => s.y)).toEqual([-1.5, -0.5, 0.5, 1.5, 2.5]);
  });

  it('agrees with visibleSymbols for every stop of every reel', () => {
    const { reelStrips, rows } = gameConfig;
    reelStrips.forEach((strip, reel) => {
      for (let stop = 0; stop < strip.length; stop++) {
        const shown = reelWindow(strip.length, stop, rows)
          .filter(s => s.y >= 0 && s.y < rows)
          .map(s => strip[s.stripIndex]);
        const stops = reelStrips.map(() => 0);
        stops[reel] = stop;
        expect(shown).toEqual(visibleSymbols(reelStrips, stops, rows)[reel]);
      }
    });
  });
});

describe('stopTarget', () => {
  // The reel spins "down": symbols move down and the position decreases.
  it('finds the nearest position below current - minTravel that lands on the stop', () => {
    expect(stopTarget(10, 3, 10, 4)).toBe(3);
    expect(stopTarget(2.5, 3, 10, 4)).toBe(-7);
  });

  it('always lands on the stop, travels at least minTravel and less than one extra lap', () => {
    for (let current = -25; current <= 25; current += 0.37) {
      for (let stop = 0; stop < 10; stop++) {
        const target = stopTarget(current, stop, 10, 3);
        expect(mod(target, 10)).toBeCloseTo(stop, 9);
        expect(current - target).toBeGreaterThanOrEqual(3);
        expect(current - target).toBeLessThan(3 + 10);
      }
    }
  });
});
