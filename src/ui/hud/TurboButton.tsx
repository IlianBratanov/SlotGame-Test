import { useGame, useSend } from '../GameContext';

export function TurboButton() {
  const turbo = useGame(s => s.turbo);
  const send = useSend();
  return (
    <button
      className={`turbo-button ${turbo ? 'on' : ''}`}
      aria-pressed={turbo}
      title="Turbo"
      onClick={() => send({ type: 'TOGGLE_TURBO' })}
    >
      ⚡
    </button>
  );
}
