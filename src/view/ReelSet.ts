import { Container } from 'pixi.js';
import gsap from 'gsap';
import type { GameConfig, Position } from '../core/types';
import { CELL } from './constants/layout';
import { Reel } from './Reel';
import type { ReelTiming } from './helpers/reelTiming';
import type { SymbolView } from './SymbolView';

/** All reels together. The rest of the view talks to ReelSet, not to individual Reels. */
export class ReelSet extends Container {
  readonly reels: Reel[];
  private readonly rows: number;
  private spinStartedAt = 0;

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

  /** All reels start one after another. */
  spin(t: ReelTiming) {
    this.spinStartedAt = gsap.ticker.time;
    this.reels.forEach((reel, i) => reel.spin(i * t.startStagger, t));
  }

  /**
    * Stops the reels one after another on the server's stops.
    * The Promise resolves when the last one has stopped.
   */
  async stopAt(stops: number[], t: ReelTiming): Promise<void> {
    // If the server responded very quickly, the reels still spin for at least minSpinTime.
    const elapsed = gsap.ticker.time - this.spinStartedAt;
    const wait = Math.max(0, t.minSpinTime - elapsed);
    await Promise.all(this.reels.map((reel, i) => reel.stopAt(stops[i], wait + i * t.stopStagger, t)));
  }

  /** Quick stop on all reels. The Promise from stopAt() resolves earlier. */
  quickStop() {
    this.reels.forEach(reel => reel.slam());
  }

  showStops(stops: number[]) {
    this.reels.forEach((reel, i) => reel.setStop(stops[i]));
  }

  symbolAt([reel, row]: Position): SymbolView {
    return this.reels[reel].symbolAt(row);
  }

  /** All visible symbols, e.g. for dimming the non-winning ones. */
  visibleSymbols(): SymbolView[] {
    return this.reels.flatMap(reel => Array.from({ length: this.rows }, (_, row) => reel.symbolAt(row)));
  }
}
