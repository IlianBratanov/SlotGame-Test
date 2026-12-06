import { useGame } from '../GameContext';

/** "FREE SPINS 2 / 3". Показва се на мястото на залога, докато сме във free spins. */
export function FreeSpinsCounter() {
  // Два отделни селектора с примитиви, вместо един, който връща обект (виж стъпка 3).
  const remaining = useGame(s => s.freeSpins?.remaining ?? 0);
  const total = useGame(s => s.freeSpins?.total ?? 0);
  // Изиграният в момента spin вече е "изхарчен", но сървърът го отчита чак в отговора.
  // За играча "spin 1 от 3" е по-разбираемо от "остават 3".
  const current = Math.min(total, total - remaining + (remaining > 0 ? 1 : 0));
  return (
    <div className="hud-box hud-betbox hud-free">
      <div className="hud-label">Free spins</div>
      <div className="hud-value">
        {current} / {total}
      </div>
    </div>
  );
}
