import { Container } from 'pixi.js';
import type { GameConfig, Position } from '../core/types';
import { CELL } from './layout';
import { Reel } from './Reel';
import type { SymbolView } from './SymbolView';

/** Всички барабани заедно. Останалата част от view-то говори с ReelSet, не с отделните Reel-ове. */
export class ReelSet extends Container {
  readonly reels: Reel[];
  private readonly rows: number;

  constructor(config: GameConfig) {
    super();
    this.rows = config.rows;
    this.reels = config.reelStrips.map((strip, i) => {
      const reel = new Reel(strip, config.rows);
      reel.x = i * CELL.width;
      this.addChild(reel);
      return reel;
    });
  }

  showStops(stops: number[]) {
    this.reels.forEach((reel, i) => reel.setStop(stops[i]));
  }

  symbolAt([reel, row]: Position): SymbolView {
    return this.reels[reel].symbolAt(row);
  }

  /** Всички видими символи, например за затъмняване на непечелившите. */
  visibleSymbols(): SymbolView[] {
    return this.reels.flatMap(reel => Array.from({ length: this.rows }, (_, row) => reel.symbolAt(row)));
  }
}
