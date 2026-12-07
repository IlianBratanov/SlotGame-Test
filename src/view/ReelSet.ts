import { Container } from 'pixi.js';
import gsap from 'gsap';
import type { GameConfig, Position } from '../core/types';
import { CELL } from './constants/layout';
import { Reel } from './Reel';
import type { ReelTiming } from './helpers/reelTiming';
import type { SymbolView } from './SymbolView';

/** Всички барабани заедно. Останалата част от view-то говори с ReelSet, не с отделните Reel-ове. */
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

  /** Всички барабани тръгват един след друг. */
  spin(t: ReelTiming) {
    this.spinStartedAt = gsap.ticker.time;
    this.reels.forEach((reel, i) => reel.spin(i * t.startStagger, t));
  }

  /**
   * Спира барабаните един след друг на stops от сървъра.
   * Promise-ът се изпълнява, когато и последният е спрял.
   */
  async stopAt(stops: number[], t: ReelTiming): Promise<void> {
    // Ако сървърът е отговорил много бързо, барабаните все пак се въртят поне minSpinTime.
    const elapsed = gsap.ticker.time - this.spinStartedAt;
    const wait = Math.max(0, t.minSpinTime - elapsed);
    await Promise.all(this.reels.map((reel, i) => reel.stopAt(stops[i], wait + i * t.stopStagger, t)));
  }

  /** Бърз стоп на всички барабани. Promise-ът от stopAt() се изпълнява по-рано. */
  quickStop() {
    this.reels.forEach(reel => reel.slam());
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
