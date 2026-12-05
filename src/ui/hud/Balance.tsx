import { useGame } from '../GameContext';
import { AnimatedNumber } from './AnimatedNumber';

export function Balance() {
  const balance = useGame(s => s.balance);
  return (
    <div className="hud-box">
      <div className="hud-label">Баланс</div>
      <div className="hud-value">
        <AnimatedNumber value={balance} />
      </div>
    </div>
  );
}
