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
      <div className="hud-value">
        {/* AnimatedNumber остава монтиран и при 0. Ако го демонтираме, при следващата печалба
            се монтира наново вече с крайната стойност и няма от какво да брои. */}
        <span className="win-amount" hidden={win === 0}>
          <AnimatedNumber value={win} />
        </span>
        {win === 0 && '—'}
      </div>
    </div>
  );
}
