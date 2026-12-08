import { Container, Graphics, Text, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';
import { formatMoney } from '../core/format';
import type { GameConfig, LineWin, Position } from '../core/types';
import type { ReelSet } from './ReelSet';
import type { SymbolView } from './SymbolView';
import { paylinePoints, uniquePositions } from './helpers/winMath';

const LINE_COLORS = [0xf5c542, 0xff5d8f, 0x4cc9f0, 0x80ed99, 0xc77dff];

/**
  * Shows the wins as a QUEUE of steps. The queue is a GSAP timeline:
  *   1. all winning symbols and lines together;
  *   2. each line on its own, with its amount;
  *   3. end → the Promise resolves.
  * Then, until the player presses SPIN, the lines cycle in a loop.
 *
  * Doesn't know about the store or the machine. SlotGame tells it what to show and awaits the Promise.
 */
export class WinPresenter extends Container {
  private readonly lines = new Graphics();
  private readonly amount = new Text({
    text: '',
    style: { fill: 0xffffff, fontSize: 40, fontWeight: '900', stroke: { color: 0x14142b, width: 8 } },
  });
  private timeline: gsap.core.Timeline | null = null;
  /** true during present(), false during loop(). Only present() can be skipped. */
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
    * The full presentation. Resolves when it finishes or is skipped.
    * scatters: positions of the scatter symbols if there is a trigger. They are shown first.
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

  /** Skips to the end of present(). Its Promise resolves immediately. */
  skip() {
    if (this.presenting) this.timeline?.progress(1);
  }

  /** Infinite loop over the lines until clear() is called. */
  loop(wins: LineWin[], speed = 1) {
    this.clear();
    if (wins.length === 0) return;
    const tl = gsap.timeline({ repeat: -1 });
    wins.forEach(win => this.addLineStep(tl, win));
    tl.timeScale(speed);
    this.timeline = tl;
  }

  /** Stops everything and returns the symbols to their normal look. */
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

  // ---- queue steps ----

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

  // ---- visual helpers ----

  /** Winners at 100%, the rest dimmed. */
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
    // The amount sits on the last winning symbol of the line.
    const points = paylinePoints(this.config.paylines[win.lineIndex]);
    const p = points[win.count - 1];
    this.amount.text = formatMoney(win.amount);
    this.amount.position.set(p.x, p.y);
    this.amount.visible = true;
  }
}
