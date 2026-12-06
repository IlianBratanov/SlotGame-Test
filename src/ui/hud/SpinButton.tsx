import { useEffect } from 'react';
import type { GameState } from '../../core/store';
import { useGame, useSend } from '../GameContext';

type Mode = 'spin' | 'stop' | 'skip' | 'wait';

/**
 * Какво ще направи бутонът, ако го натиснеш сега. Само за ИКОНАТА: бутонът винаги
 * праща едно и също (SPIN), а машината решава какво значи то в текущата фаза.
 */
function modeOf(s: GameState): Mode {
  if (s.phase === 'idle') return 'spin';
  if (s.skipRequested) return 'wait'; // вече е натиснат, няма какво повече да се ускори
  return s.phase === 'showWins' || s.phase === 'fsIntro' || s.phase === 'fsOutro' ? 'skip' : 'stop';
}

const ICON: Record<Mode, string> = { spin: '⟳', stop: '■', skip: '»', wait: '…' };
const LABEL: Record<Mode, string> = { spin: 'Spin', stop: 'Stop', skip: 'Skip', wait: 'Wait' };

export function SpinButton() {
  const mode = useGame(modeOf);
  const send = useSend();

  // Space също върти, спира и прескача. Hotkey-ят е UI грижа, затова е тук.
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
