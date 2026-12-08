import { useEffect, useRef } from 'react';
import { useGameServices } from './ui/GameContext';
import { SlotGame } from './view/SlotGame';

/**
  * The bridge. The only place where React "touches" Pixi.
  * React provides only a <div>. Everything inside it belongs to Pixi.
 */
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  const { store, machine } = useGameServices();

  useEffect(() => {
    const game = new SlotGame({ store, send: machine.send });
    // Expected errors (assets) are reported to the machine by SlotGame itself. Here we catch
    // the unexpected ones (e.g. WebGL is not available) so they don't stay "silent".
    game.init(ref.current!).catch(err => console.error('[GameCanvas] init failed', err));
    return () => game.destroy();
  }, [store, machine]);

  return <div ref={ref} className="game-canvas" />;
}
