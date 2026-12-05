import { useEffect } from 'react';
import { useGame, useSend } from '../GameContext';

export function SpinButton() {
  const idle = useGame(s => s.phase === 'idle');
  const send = useSend();

  // Space също върти. Hotkey-ят е UI грижа, затова е тук, а не в Pixi или в машината.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault(); // иначе Space "натиска" и бутона, който е на фокус
      send({ type: 'SPIN' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send]);

  return (
    <button className="spin-button" disabled={!idle} onClick={() => send({ type: 'SPIN' })} aria-label="Spin">
      ⟳
    </button>
  );
}
