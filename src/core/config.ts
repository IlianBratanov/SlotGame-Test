import type { GameConfig } from './types';

// The whole "description" of the game is data. A different game means a different config; the code stays the same.
export const gameConfig: GameConfig = {
  reels: 5,
  rows: 3,
  reelStrips: [
    // STAR is appended at the END of strips 0, 2 and 4 so the indices of the other symbols don't shift.
    ['Q', 'SEVEN', 'K', 'BELL', 'A', 'BAR', 'Q', 'K', 'A', 'BELL', 'STAR'],
    ['K', 'A', 'SEVEN', 'Q', 'BAR', 'BELL', 'K', 'Q', 'A', 'BAR'],
    ['A', 'Q', 'BELL', 'SEVEN', 'K', 'BAR', 'A', 'Q', 'K', 'BELL', 'STAR'],
    ['BAR', 'K', 'Q', 'SEVEN', 'A', 'BELL', 'Q', 'K', 'BAR', 'A'],
    ['Q', 'BELL', 'A', 'K', 'SEVEN', 'BAR', 'K', 'A', 'Q', 'BELL', 'STAR'],
  ],
  paylines: [
    [1, 1, 1, 1, 1], // 0: middle row
    [0, 0, 0, 0, 0], // 1: top row
    [2, 2, 2, 2, 2], // 2: bottom row
    [0, 1, 2, 1, 0], // 3: V
    [2, 1, 0, 1, 2], // 4: inverted V
  ],
  paytable: {
    Q: { 3: 1, 4: 2, 5: 5 },
    K: { 3: 1, 4: 3, 5: 8 },
    A: { 3: 2, 4: 4, 5: 10 },
    BAR: { 3: 3, 4: 8, 5: 20 },
    BELL: { 3: 5, 4: 15, 5: 40 },
    SEVEN: { 3: 10, 4: 30, 5: 100 },
  },
  scatter: { symbol: 'STAR', minCount: 3, freeSpins: 3 },
  bets: [1, 2, 5, 10],
  // The initial screen: no win and no scatter (pinned in scenarios.test.ts).
  initialStops: [3, 4, 1, 2, 6],
};
