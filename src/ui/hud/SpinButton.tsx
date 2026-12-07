import { useEffect } from 'react';
import type { GameState } from '../../core/store';
import { useGame, useSend } from '../GameContext';

type Mode = 'spin' | 'stop' | 'skip' | 'wait';

/**
  * What the button will do if you press it now. Only for the ICON: the button always
  * sends the same thing (SPIN), and the machine decides what it means in the current phase.
 */
function modeOf(s: GameState): Mode {
  if (s.phase === 'idle') return 'spin';
  if (s.skipRequested) return 'wait'; // already pressed, nothing more to speed up
  return s.phase === 'showWins' || s.phase === 'fsIntro' || s.phase === 'fsOutro' ? 'skip' : 'stop';
}

const ICON: Record<Mode, string> = { spin: '⟳', stop: '■', skip: '»', wait: '…' };
const LABEL: Record<Mode, string> = { spin: 'Spin', stop: 'Stop', skip: 'Skip', wait: 'Wait' };

export function SpinButton() {
  const mode = useGame(modeOf);
  const send = useSend();

  // Space also spins, stops and skips. The hotkey is a UI concern, so it lives here.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault(); // otherwise Space also "presses" the focused button
      send({ type: 'SPIN' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [send]);

  return (
    <button
      className={`spin-button spin-${mode}`}
      disabled={mode === 'wait'}
      onClick={() => send({ type: 'SPIN' })}
      aria-label={LABEL[mode]}
    >
      {ICON[mode]}
    </button>
  );
}
