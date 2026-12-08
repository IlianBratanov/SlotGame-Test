// "The file with the hardcoded values." Each row is one spin: a stop position for each reel.
// The server returns them in order and then starts over. That way you always know what will happen.
// What each scenario produces is pinned in scenarios.test.ts.
export const scenarios: number[][] = [
  [5, 6, 4, 0, 1], // loss
  [5, 2, 0, 0, 0], // small win: Q x3 on the middle row
  [10, 0, 9, 0, 8], // 3 x STAR → 3 free spins
  [9, 7, 6, 8, 6], // loss
  [0, 1, 2, 2, 3], // big win: SEVEN x5 on the middle row
  [3, 4, 9, 5, 9], // loss
  [2, 6, 4, 1, 0], // several lines: K x4 on top and A x3 on the bottom
];

// A separate sequence for free spins: the server uses it only while they run.
export const freeSpinScenarios: number[][] = [
  [2, 6, 4, 1, 0], // several lines
  [5, 6, 4, 0, 1], // loss
  [5, 2, 0, 0, 0], // Q x3
];
