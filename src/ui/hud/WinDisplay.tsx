import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

/**
 * Показва печалбата от последния рунд. Selector-ът връща ЧИСЛО, а не result обекта:
 * така компонентът не се ре-рендерира, когато result се смени, но сумата остане същата.
 */
export function WinDisplay() {
  const win = useGame(s => (s.phase === 'showWins' || s.phase === 'idle' ? (s.result?.totalWin ?? 0) : 0));
  return (
    <div className={`hud-box hud-winbox ${win > 0 ? 'hud-win' : ''}`}>
      <div className="hud-label">Печалба</div>
      <div className="hud-value">{win > 0 ? <AnimatedNumber value={win} /> : '—'}</div>
    </div>
  );
}
