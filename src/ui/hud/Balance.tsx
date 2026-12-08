import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

export function Balance() {
  const balance = useGame(s => s.balance);
  // The machine raises the balance and enters showWins in ONE setState on REELS_STOPPED
  // (pinned in machine.test.ts: "reveals the new balance and enters showWins in ONE store update").
  // So "an increase during showWins" means a win worth counting up.
  // Any other increase (loading, refunding the bet after an error) is shown immediately.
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
