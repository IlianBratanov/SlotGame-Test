import type { GameState } from '../../core/store';
import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

/**
 * Показва печалбата от последния рунд, а по време на free spins натрупаната сума от сесията.
 * Selector-ът връща ЧИСЛО, а не обект: компонентът се ре-рендерира само когато сумата се смени.
 */
function shownWin(s: GameState): number {
  if (s.freeSpins) return s.freeSpins.totalWin;
  if (s.phase === 'showWins' || s.phase === 'idle') return s.result?.totalWin ?? 0;
  return 0;
}

export function WinDisplay() {
  const win = useGame(shownWin);
  return (
    <div className={`hud-box hud-winbox ${win > 0 ? 'hud-win' : ''}`}>
      <div className="hud-label">Печалба</div>
      <div className="hud-value">{win > 0 ? <AnimatedNumber value={win} /> : '—'}</div>
    </div>
  );
}
