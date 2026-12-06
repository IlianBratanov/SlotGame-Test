import type { FreeSpinsState, Phase } from '../../core/types';

/**
 * Номерът на free spin-а, който играчът вижда в момента ("2 / 3").
 *
 * remaining идва от сървъра и машината го копира при REELS_STOPPED. Затова:
 *   - преди REELS_STOPPED (intro, spinning, stopping) текущият spin още НЕ е отброен → played + 1
 *   - след това (showWins, outro, idle след грешка) вече е отброен → played
 */
export function freeSpinNumber(phase: Phase, fs: FreeSpinsState): number {
  const played = fs.total - fs.remaining;
  const beforeReveal = phase === 'fsIntro' || phase === 'spinning' || phase === 'stopping';
  return beforeReveal ? played + 1 : played;
}
