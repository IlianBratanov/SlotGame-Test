import { gameConfig } from '../../core/config';
import { useGame, useSend } from '../GameContext';
import { formatMoney } from '../../core/format';

export function BetSelector() {
  const bet = useGame(s => s.bet);
  const idle = useGame(s => s.phase === 'idle');
  const send = useSend();

  const { bets } = gameConfig;
  const i = bets.indexOf(bet);

  // disabled is only a visual hint. If someone bypasses it, the machine still
  // ignores SET_BET outside idle. The protection is there, not here.
  return (
    <div className="hud-box hud-betbox">
      <div className="hud-label">Залог</div>
      <div className="hud-bet">
        <button disabled={!idle || i === 0} onClick={() => send({ type: 'SET_BET', bet: bets[i - 1] })}>
          −
        </button>
        <span className="hud-value">{formatMoney(bet)}</span>
        <button disabled={!idle || i === bets.length - 1} onClick={() => send({ type: 'SET_BET', bet: bets[i + 1] })}>
          +
        </button>
      </div>
    </div>
  );
}
