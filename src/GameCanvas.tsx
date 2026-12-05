import { useEffect, useRef } from 'react';
import { useGameServices } from './ui/GameContext';
import { SlotGame } from './view/SlotGame';

/**
 * Мостът. Единственото място, където React "докосва" Pixi.
 * React дава само <div>. Всичко вътре в него е на Pixi.
 */
export function GameCanvas() {
  const ref = useRef<HTMLDivElement>(null);
  const { store, machine } = useGameServices();

  useEffect(() => {
    const game = new SlotGame({ store, send: machine.send });
    game.init(ref.current!);
    return () => game.destroy();
  }, [store, machine]);

  return <div ref={ref} className="game-canvas" />;
}
