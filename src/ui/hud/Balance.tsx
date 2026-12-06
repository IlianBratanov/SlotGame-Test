import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

export function Balance() {
  const balance = useGame(s => s.balance);
  // Машината вдига баланса и влиза в showWins в ЕДИН setState при REELS_STOPPED
  // (заковано в machine.test.ts: "reveals the new balance and enters showWins in ONE store update").
  // Затова "увеличение по време на showWins" значи печалба, която си струва да се брои.
  // Всяко друго увеличение (зареждане, връщане на залог при грешка) се показва веднага.
  const isWin = useGame(s => s.phase === 'showWins');
  return (
    <div className="hud-box hud-balance">
      <div className="hud-label">Баланс</div>
      <div className="hud-value">
        <AnimatedNumber value={balance} animate={isWin} />
      </div>
    </div>
  );
}
