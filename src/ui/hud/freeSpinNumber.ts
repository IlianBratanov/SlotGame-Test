import type { FreeSpinsState, Phase } from '../../core/types';

/**
  * The number of the free spin the player is currently seeing ("2 / 3").
 *
  * remaining comes from the server and the machine copies it on REELS_STOPPED. So:
  *   - before REELS_STOPPED (intro, spinning, stopping) the current spin is NOT counted yet → played + 1
  *   - after it (showWins, outro, idle after an error) it is already counted → played
 */
export function freeSpinNumber(phase: Phase, fs: FreeSpinsState): number {
  const played = fs.total - fs.remaining;
  const beforeReveal = phase === 'fsIntro' || phase === 'spinning' || phase === 'stopping';
  return beforeReveal ? played + 1 : played;
}
