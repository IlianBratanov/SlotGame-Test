import { Container, Graphics } from 'pixi.js';
import type { SymbolId } from '../core/types';
import { CELL } from './layout';
import { reelWindow } from './reelMath';
import { SymbolView } from './SymbolView';

/**
 * Един барабан: лента от символи, видима през маска.
 *
 * Не държи по един SymbolView за всеки символ от лентата. Държи само rows + 2
 * (видимите и по един буфер горе и долу) и ги рециклира: когато символ излезе
 * от рамката, същият обект се мести от другата страна и показва следващия символ.
 * Затова по време на spin не се създава нищо ново.
 */
export class Reel extends Container {
  private readonly slots: SymbolView[] = [];
  private readonly content = new Container();
  private stripPos = 0;

  constructor(
    private readonly strip: SymbolId[],
    private readonly rows: number,
  ) {
    super();

    for (let i = 0; i < rows + 2; i++) {
      const view = new SymbolView();
      this.slots.push(view);
      this.content.addChild(view);
    }

    // Маската изрязва всичко извън видимите редове, включително буферите.
    const mask = new Graphics().rect(0, 0, CELL.width, CELL.height * rows).fill(0xffffff);
    this.addChild(this.content, mask);
    this.content.mask = mask;

    this.redraw();
  }

  /** Позицията в лентата (може да е дробна). Стъпка 7 ще я анимира с GSAP. */
  get reelPosition() {
    return this.stripPos;
  }

  set reelPosition(value: number) {
    this.stripPos = value;
    this.redraw();
  }

  /** Поставя барабана точно на stop позиция от сървъра. */
  setStop(stop: number) {
    this.reelPosition = stop;
  }

  /** SymbolView-ът на видим ред (0 = горе). Валидно само когато барабанът стои на цяла позиция. */
  symbolAt(row: number): SymbolView {
    return this.slots[row + 1];
  }

  private redraw() {
    const window = reelWindow(this.strip.length, this.stripPos, this.rows);
    window.forEach((slot, i) => {
      const view = this.slots[i];
      view.setSymbol(this.strip[slot.stripIndex]);
      view.y = slot.y * CELL.height;
    });
  }
}
