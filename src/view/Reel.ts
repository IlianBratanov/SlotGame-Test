import { Container, Graphics, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';
import type { SymbolId } from '../core/types';
import { CELL } from './layout';
import { reelWindow, stopTarget } from './reelMath';
import { REEL_TIMING as T } from './reelTiming';
import { SymbolView } from './SymbolView';

/**
 * Един барабан: лента от символи, видима през маска.
 *
 * Не държи по един SymbolView за всеки символ от лентата. Държи само rows + 2
 * (видимите и по един буфер горе и долу) и ги рециклира: когато символ излезе
 * от рамката, същият обект се мести от другата страна и показва следващия символ.
 * Затова по време на spin не се създава нищо ново.
 *
 * Цялото движение е анимация на ЕДНО число: reelPosition.
 */
export class Reel extends Container {
  private readonly slots: SymbolView[] = [];
  private readonly content = new Container();
  private stripPos = 0;
  /** Текущото движение (wind-up + въртене или спиране). Винаги само едно. */
  private motion: gsap.core.Animation | null = null;
  /** Изчакването преди спиране (stopAt с delay). Междувременно motion продължава да върти. */
  private pending: gsap.core.Timeline | null = null;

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

  /** Позицията в лентата (може да е дробна). GSAP анимира точно това поле. */
  get reelPosition() {
    return this.stripPos;
  }

  set reelPosition(value: number) {
    this.stripPos = value;
    this.redraw();
  }

  /** Поставя барабана точно на stop позиция, без анимация. */
  setStop(stop: number) {
    this.pending?.kill();
    this.setMotion(null);
    this.reelPosition = stop;
  }

  /** Тръгва и се върти безкрайно, докато не дойде stopAt(). */
  spin(delay = 0) {
    const len = this.strip.length;
    const tl = gsap.timeline({ delay });
    // 1. Малко "дръпване" нагоре, както при механичните машини.
    tl.to(this, { reelPosition: `+=${T.windUp}`, duration: T.windUpDuration, ease: 'power1.out' });
    // 2. Безкрайно въртене: една обиколка на лентата, повтаряна вечно. Скокът с цяла
    //    обиколка при повторението не се вижда, защото mod(pos, len) е същият.
    tl.to(this, { reelPosition: `-=${len}`, duration: len / T.speed, ease: 'none', repeat: -1 });
    this.setMotion(tl);
  }

  /** Спира на stop. Promise-ът се изпълнява, когато барабанът е напълно спрял. */
  stopAt(stop: number, delay = 0): Promise<void> {
    return new Promise(resolve => {
      // Продължаваме да се въртим през delay-а, после смятаме спирането от ТЕКУЩАТА позиция.
      const tl = gsap.timeline({ delay });
      tl.add(() => {
        const from = this.stripPos;
        const target = stopTarget(from, stop, this.strip.length, T.minTravel);
        const brake = gsap.timeline({
          onComplete: () => {
            // Нормализираме: -47 и 3 изглеждат еднакво, но не искаме числото да расте вечно.
            this.reelPosition = stop;
            resolve();
          },
        });
        // Със същата скорост до малко след целта, после назад до нея (bounce).
        brake.to(this, {
          reelPosition: target - T.bounce,
          duration: (from - (target - T.bounce)) / T.speed,
          ease: 'none',
        });
        brake.to(this, { reelPosition: target, duration: T.bounceDuration, ease: 'power2.out' });
        this.setMotion(brake);
      });
      this.pending?.kill();
      this.pending = tl;
    });
  }

  /** SymbolView-ът на видим ред (0 = горе). Валидно само когато барабанът стои на цяла позиция. */
  symbolAt(row: number): SymbolView {
    return this.slots[row + 1];
  }

  override destroy(options?: DestroyOptions) {
    this.pending?.kill();
    this.setMotion(null);
    super.destroy(options);
  }

  private setMotion(next: gsap.core.Animation | null) {
    this.motion?.kill();
    this.motion = next;
  }

  private redraw() {
    const window = reelWindow(this.strip.length, this.stripPos, this.rows);
    window.forEach((slot, i) => {
      const view = this.slots[i];
      view.setSymbol(this.strip[slot.stripIndex]);
      // SymbolView е с pivot в центъра, затова позиционираме центъра на клетката.
      view.x = CELL.width / 2;
      view.y = slot.y * CELL.height + CELL.height / 2;
    });
  }
}
