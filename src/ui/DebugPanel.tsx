import { gameConfig } from '../core/config';
import { useGame, useSend } from './GameContext';

// Временен панел, който показва какво има в store-а. Всеки ред е отделен компонент
// със собствен selector, за да се види, че се ре-рендерира само това, което се е променило.
function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <b>{label}:</b> {value}
    </div>
  );
}

function PhaseRow() {
  return <Row label="phase" value={useGame(s => s.phase)} />;
}
function BalanceRow() {
  return <Row label="balance" value={useGame(s => s.balance)} />;
}
function BetRow() {
  return <Row label="bet" value={useGame(s => s.bet)} />;
}
function WinRow() {
  return <Row label="win" value={useGame(s => s.result?.totalWin ?? '-')} />;
}
function ErrorRow() {
  const error = useGame(s => s.error);
  return error ? <Row label="error" value={error} /> : null;
}

// Бутоните само ПРАЩАТ събития. Не проверяват фазата: това е работа на машината.
// "REELS_STOPPED" и "WINS_SHOWN" после ще ги праща Pixi. Засега ги натискаш ти.
function Controls() {
  const send = useSend();
  return (
    <div className="debug-controls">
      {gameConfig.bets.map(bet => (
        <button key={bet} onClick={() => send({ type: 'SET_BET', bet })}>
          bet {bet}
        </button>
      ))}
      <button onClick={() => send({ type: 'SPIN' })}>SPIN</button>
      <button onClick={() => send({ type: 'REELS_STOPPED' })}>[pixi] REELS_STOPPED</button>
      <button onClick={() => send({ type: 'WINS_SHOWN' })}>[pixi] WINS_SHOWN</button>
    </div>
  );
}

export function DebugPanel() {
  return (
    <div className="debug">
      <PhaseRow />
      <BalanceRow />
      <BetRow />
      <WinRow />
      <ErrorRow />
      <Controls />
    </div>
  );
}
