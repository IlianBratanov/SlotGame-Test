import type { GameConfig } from './types';

// Цялото "описание" на играта е данни. Друга игра значи друг config, а кодът остава същият.
export const gameConfig: GameConfig = {
  reels: 5,
  rows: 3,
  reelStrips: [
    // STAR е добавена в КРАЯ на лентите 0, 2 и 4, за да не се изместят индексите на останалите.
    ['Q', 'SEVEN', 'K', 'BELL', 'A', 'BAR', 'Q', 'K', 'A', 'BELL', 'STAR'],
    ['K', 'A', 'SEVEN', 'Q', 'BAR', 'BELL', 'K', 'Q', 'A', 'BAR'],
    ['A', 'Q', 'BELL', 'SEVEN', 'K', 'BAR', 'A', 'Q', 'K', 'BELL', 'STAR'],
    ['BAR', 'K', 'Q', 'SEVEN', 'A', 'BELL', 'Q', 'K', 'BAR', 'A'],
    ['Q', 'BELL', 'A', 'K', 'SEVEN', 'BAR', 'K', 'A', 'Q', 'BELL', 'STAR'],
  ],
  paylines: [
    [1, 1, 1, 1, 1], // 0: среден ред
    [0, 0, 0, 0, 0], // 1: горен ред
    [2, 2, 2, 2, 2], // 2: долен ред
    [0, 1, 2, 1, 0], // 3: V
    [2, 1, 0, 1, 2], // 4: обърнато V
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
  // Началният екран: без печалба и без scatter (заковано в scenarios.test.ts).
  initialStops: [3, 4, 1, 2, 6],
};
