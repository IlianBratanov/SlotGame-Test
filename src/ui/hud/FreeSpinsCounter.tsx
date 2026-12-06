import { useGame } from '../GameContext';
import { freeSpinNumber } from './freeSpinNumber';

/** "FREE SPINS 2 / 3". Показва се на мястото на залога, докато сме във free spins. */
export function FreeSpinsCounter() {
  // Селекторите връщат числа (примитиви), за да няма излишни ре-рендери (виж стъпка 3).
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
