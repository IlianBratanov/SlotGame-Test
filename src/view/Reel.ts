import { Container, Graphics, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';
import type { SymbolId } from '../core/types';
import { CELL } from './constants/layout';
import { reelWindow, stopTarget } from './helpers/reelMath';
import { QUICK_STOP_TIMING, type ReelTiming } from './helpers/reelTiming';
import { SymbolView } from './SymbolView';

interface StopRequest {
  stop: number;
  timing: ReelTiming;
  resolve: () => void;
}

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
  private pending: gsap.core.Tween | null = null;
  /** Заявката за спиране, докато не е изпълнена. */
  private request: StopRequest | null = null;
  private braking = false;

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
    this.request = null;
    this.reelPosition = stop;
  }

  /** Тръгва и се върти безкрайно, докато не дойде stopAt(). */
  spin(delay: number, t: ReelTiming) {
    const len = this.strip.length;
    const tl = gsap.timeline({ delay });
    // 1. Малко "дръпване" нагоре, както при механичните машини.
    tl.to(this, { reelPosition: `+=${t.windUp}`, duration: t.windUpDuration, ease: 'power1.out' });
    // 2. Безкрайно въртене: една обиколка на лентата, повтаряна вечно. Скокът с цяла
    //    обиколка при повторението не се вижда, защото mod(pos, len) е същият.
    tl.to(this, { reelPosition: `-=${len}`, duration: len / t.speed, ease: 'none', repeat: -1 });
    this.setMotion(tl);
  }

  /** Спира на stop след delay. Promise-ът се изпълнява, когато барабанът е напълно спрял. */
  stopAt(stop: number, delay: number, timing: ReelTiming): Promise<void> {
    return new Promise(resolve => {
      this.request = { stop, timing, resolve };
      this.braking = false;
      this.pending?.kill();
      // Продължаваме да се въртим през delay-а, после смятаме спирането от ТЕКУЩАТА позиция.
      this.pending = gsap.delayedCall(delay, () => this.brake(timing));
    });
  }

  /**
   * Бърз стоп. Ако барабанът още чака реда си, спира веднага с QUICK_STOP_TIMING.
   * Ако вече спира, просто ускоряваме спирането.
   * Promise-ът от stopAt() остава същият: който чака, не разбира разликата.
   */
  slam() {
    if (!this.request) return;
    if (this.braking) {
      this.motion?.timeScale(3);
      return;
    }
    this.pending?.kill();
    this.brake(QUICK_STOP_TIMING);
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

  private brake(t: ReelTiming) {
    const request = this.request!;
    this.braking = true;

    const from = this.stripPos;
    const target = stopTarget(from, request.stop, this.strip.length, t.minTravel);
    const tl = gsap.timeline({
      onComplete: () => {
        // Нормализираме: -47 и 3 изглеждат еднакво, но не искаме числото да расте вечно.
        this.reelPosition = request.stop;
        this.request = null;
        this.braking = false;
        request.resolve();
      },
    });
    // Със същата скорост до малко след целта, после назад до нея (bounce).
    tl.to(this, { reelPosition: target - t.bounce, duration: (from - (target - t.bounce)) / t.speed, ease: 'none' });
    tl.to(this, { reelPosition: target, duration: t.bounceDuration, ease: 'power2.out' });
    this.setMotion(tl);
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
