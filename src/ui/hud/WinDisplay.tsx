import type { GameState } from '../../core/store';
import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

/**
  * Shows the last round's win, and during free spins the session's accumulated amount.
  * The selector returns a NUMBER, not an object: the component re-renders only when the amount changes.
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
        {/* AnimatedNumber stays mounted even at 0. If we unmounted it, on the next win
                it would mount again already holding the final value, with nothing to count from. */}
        <span className="win-amount" hidden={win === 0}>
          <AnimatedNumber value={win} />
        </span>
        {win === 0 && '—'}
      </div>
    </div>
  );
}
