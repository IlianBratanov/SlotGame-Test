import { useGame } from './GameContext';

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

export function DebugPanel() {
  return (
    <div className="debug">
      <PhaseRow />
      <BalanceRow />
      <BetRow />
    </div>
  );
}
