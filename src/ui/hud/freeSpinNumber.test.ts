import { describe, it, expect } from 'vitest';
import { freeSpinNumber } from './freeSpinNumber';
import type { Phase } from '../../core/types';

// total = 3. remaining е стойността от сървъра, която машината копира при REELS_STOPPED.
const at = (phase: Phase, remaining: number) => freeSpinNumber(phase, { remaining, total: 3, totalWin: 0 });

describe('freeSpinNumber', () => {
  it('shows the spin that is about to start in the intro', () => {
    expect(at('fsIntro', 3)).toBe(1);
  });

  it('shows the same number while a spin runs and while its wins are shown', () => {
    // spin 1: преди REELS_STOPPED remaining е още 3, след това е 2
    expect(at('spinning', 3)).toBe(1);
    expect(at('stopping', 3)).toBe(1);
    expect(at('showWins', 2)).toBe(1);
    // spin 2
    expect(at('spinning', 2)).toBe(2);
    expect(at('showWins', 1)).toBe(2);
  });

  it('shows the last spin in the outro', () => {
    expect(at('fsOutro', 0)).toBe(3);
  });
});
