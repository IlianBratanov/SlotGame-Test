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
    // Очакваните грешки (assets) SlotGame ги докладва на машината сам. Тук хващаме
    // неочакваните (например WebGL не е наличен), за да не останат "тихи".
    game.init(ref.current!).catch(err => console.error('[GameCanvas] init failed', err));
    return () => game.destroy();
  }, [store, machine]);

  return <div ref={ref} className="game-canvas" />;
}
