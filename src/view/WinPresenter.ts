import { Container, Graphics, Text, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';
import { formatMoney } from '../core/format';
import type { GameConfig, LineWin, Position } from '../core/types';
import type { ReelSet } from './ReelSet';
import type { SymbolView } from './SymbolView';
import { paylinePoints, uniquePositions } from './helpers/winMath';

const LINE_COLORS = [0xf5c542, 0xff5d8f, 0x4cc9f0, 0x80ed99, 0xc77dff];

/**
 * Показва печалбите като ОПАШКА от стъпки. Опашката е GSAP timeline:
 *   1. всички печеливши символи и линии заедно;
 *   2. всяка линия поотделно, със сумата ѝ;
 *   3. край → Promise-ът се изпълнява.
 * После, докато играчът не натисне SPIN, линиите се въртят в цикъл (loop).
 *
 * Не знае за store-а и за машината. SlotGame му казва какво да покаже и чака Promise-а.
 */
export class WinPresenter extends Container {
  private readonly lines = new Graphics();
  private readonly amount = new Text({
    text: '',
    style: { fill: 0xffffff, fontSize: 40, fontWeight: '900', stroke: { color: 0x14142b, width: 8 } },
  });
  private timeline: gsap.core.Timeline | null = null;
  /** true по време на present(), false по време на loop(). Само present() може да се прескочи. */
  private presenting = false;

  constructor(
    private readonly reelSet: ReelSet,
    private readonly config: GameConfig,
  ) {
    super();
    this.amount.anchor.set(0.5);
    this.amount.visible = false;
    this.addChild(this.lines, this.amount);
  }

  /**
   * Пълната презентация. Изпълнява се, когато свърши или бъде прескочена.
   * scatters: позициите на scatter символите, ако има тригер. Те се показват първи.
   */
  present(wins: LineWin[], scatters: Position[] = [], speed = 1): Promise<void> {
    this.clear();
    return new Promise(resolve => {
      const tl = gsap.timeline({
        onComplete: () => {
          this.presenting = false;
          resolve();
        },
      });
      if (scatters.length > 0) this.addScatterStep(tl, scatters);
      if (wins.length > 0) {
        this.addAllWinsStep(tl, wins);
        wins.forEach(win => this.addLineStep(tl, win));
      }
      tl.timeScale(speed);
      this.timeline = tl;
      this.presenting = true;
    });
  }

  /** Прескача до края на present(). Promise-ът му се изпълнява веднага. */
  skip() {
    if (this.presenting) this.timeline?.progress(1);
  }

  /** Безкраен цикъл по линиите, докато не се извика clear(). */
  loop(wins: LineWin[], speed = 1) {
    this.clear();
    if (wins.length === 0) return;
    const tl = gsap.timeline({ repeat: -1 });
    wins.forEach(win => this.addLineStep(tl, win));
    tl.timeScale(speed);
    this.timeline = tl;
  }

  /** Спира всичко и връща символите в нормален вид. */
  clear() {
    this.timeline?.kill();
    this.timeline = null;
    this.presenting = false;
    this.lines.clear();
    this.amount.visible = false;
    this.reelSet.visibleSymbols().forEach(s => {
      gsap.killTweensOf(s.scale);
      s.resetLook();
    });
  }

  override destroy(options?: DestroyOptions) {
    this.timeline?.kill();
    super.destroy(options);
  }

  // ---- стъпките на опашката ----

  private addScatterStep(tl: gsap.core.Timeline, positions: Position[]) {
    const symbols = positions.map(p => this.reelSet.symbolAt(p));
    tl.call(() => {
      this.spotlight(symbols);
      this.lines.clear();
      this.amount.visible = false;
    });
    this.pulse(tl, symbols, 4);
    tl.to({}, { duration: 0.2 });
  }

  private addAllWinsStep(tl: gsap.core.Timeline, wins: LineWin[]) {
    const symbols = uniquePositions(wins).map(p => this.reelSet.symbolAt(p));
    tl.call(() => {
      this.spotlight(symbols);
      this.lines.clear();
      wins.forEach(w => this.drawLine(w));
      this.amount.visible = false;
    });
    this.pulse(tl, symbols, 3);
    tl.to({}, { duration: 0.3 });
  }

  private addLineStep(tl: gsap.core.Timeline, win: LineWin) {
    const symbols = win.positions.map(p => this.reelSet.symbolAt(p));
    tl.call(() => {
      this.spotlight(symbols);
      this.lines.clear();
      this.drawLine(win);
      this.showAmount(win);
    });
    this.pulse(tl, symbols, 1);
    tl.to({}, { duration: 0.5 });
  }

  // ---- визуални помощници ----

  /** Печелившите на 100%, останалите затъмнени. */
  private spotlight(winning: SymbolView[]) {
    const set = new Set(winning);
    this.reelSet.visibleSymbols().forEach(s => {
      s.scale.set(1);
      s.alpha = set.has(s) ? 1 : 0.3;
    });
  }

  private pulse(tl: gsap.core.Timeline, symbols: SymbolView[], times: number) {
    tl.to(
      symbols.map(s => s.scale),
      { x: 1.1, y: 1.1, duration: 0.18, ease: 'sine.inOut', yoyo: true, repeat: times * 2 - 1 },
    );
  }

  private drawLine(win: LineWin) {
    const [first, ...rest] = paylinePoints(this.config.paylines[win.lineIndex]);
    this.lines.moveTo(first.x, first.y);
    rest.forEach(p => this.lines.lineTo(p.x, p.y));
    this.lines.stroke({ width: 6, color: LINE_COLORS[win.lineIndex % LINE_COLORS.length], alpha: 0.9, cap: 'round', join: 'round' });
  }

  private showAmount(win: LineWin) {
    // Сумата стои върху последния печеливш символ на линията.
    const points = paylinePoints(this.config.paylines[win.lineIndex]);
    const p = points[win.count - 1];
    this.amount.text = formatMoney(win.amount);
    this.amount.position.set(p.x, p.y);
    this.amount.visible = true;
  }
}
