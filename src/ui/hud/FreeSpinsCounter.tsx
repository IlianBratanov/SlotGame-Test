import { useGame } from '../GameContext';
import { freeSpinNumber } from './freeSpinNumber';

/** "FREE SPINS 2 / 3". Shown in place of the bet while we're in free spins. */
export function FreeSpinsCounter() {
  // The selectors return numbers (primitives) to avoid needless re-renders (see step 3).
  const current = useGame(s => (s.freeSpins ? freeSpinNumber(s.phase, s.freeSpins) : 0));
  const total = useGame(s => s.freeSpins?.total ?? 0);
  return (
    <div className="hud-box hud-betbox hud-free">
      <div className="hud-label">Free spins</div>
      <div className="hud-value">
        {current} / {total}
      </div>
    </div>
  );
}
