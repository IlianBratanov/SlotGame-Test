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
  * One reel: a strip of symbols, visible through a mask.
 *
  * It doesn't keep one SymbolView per strip symbol. It keeps only rows + 2
  * (the visible ones plus one buffer above and below) and recycles them: when a symbol leaves
  * the frame, the same object moves to the other side and shows the next symbol.
  * So nothing new is created during a spin.
 *
  * All movement is an animation of ONE number: reelPosition.
 */
export class Reel extends Container {
  private readonly slots: SymbolView[] = [];
  private readonly content = new Container();
  private stripPos = 0;
  /** The current motion (wind-up + spinning, or stopping). Always exactly one. */
  private motion: gsap.core.Animation | null = null;
  /** The wait before stopping (stopAt with delay). Meanwhile motion keeps spinning. */
  private pending: gsap.core.Tween | null = null;
  /** The stop request, until it's fulfilled. */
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

    // The mask clips everything outside the visible rows, including the buffers.
    const mask = new Graphics().rect(0, 0, CELL.width, CELL.height * rows).fill(0xffffff);
    this.addChild(this.content, mask);
    this.content.mask = mask;

    this.redraw();
  }

  /** The position in the strip (may be fractional). GSAP animates exactly this field. */
  get reelPosition() {
    return this.stripPos;
  }

  set reelPosition(value: number) {
    this.stripPos = value;
    this.redraw();
  }

  /** Puts the reel exactly on a stop position, without animation. */
  setStop(stop: number) {
    this.pending?.kill();
    this.setMotion(null);
    this.request = null;
    this.reelPosition = stop;
  }

  /** Starts and spins forever until stopAt() arrives. */
  spin(delay: number, t: ReelTiming) {
    const len = this.strip.length;
    const tl = gsap.timeline({ delay });
    // 1. A small "pull" upwards, like on mechanical machines.
    tl.to(this, { reelPosition: `+=${t.windUp}`, duration: t.windUpDuration, ease: 'power1.out' });
    // 2. Infinite spin: one turn of the strip, repeated forever. The jump of a full
    //    turn on each repeat isn't visible, because mod(pos, len) is the same.
    tl.to(this, { reelPosition: `-=${len}`, duration: len / t.speed, ease: 'none', repeat: -1 });
    this.setMotion(tl);
  }

  /** Stops on stop after delay. The Promise resolves when the reel has fully stopped. */
  stopAt(stop: number, delay: number, timing: ReelTiming): Promise<void> {
    return new Promise(resolve => {
      this.request = { stop, timing, resolve };
      this.braking = false;
      this.pending?.kill();
      // We keep spinning through the delay, then compute the stop from the CURRENT position.
      this.pending = gsap.delayedCall(delay, () => this.brake(timing));
    });
  }

  /**
    * Quick stop. If the reel is still waiting for its turn, it stops immediately with QUICK_STOP_TIMING.
    * If it's already stopping, we just speed the stop up.
    * The Promise from stopAt() stays the same: whoever is waiting can't tell the difference.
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

  /** The SymbolView on a visible row (0 = top). Valid only when the reel rests on a whole position. */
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
        // Normalise: -47 and 3 look the same, but we don't want the number to grow forever.
        this.reelPosition = request.stop;
        this.request = null;
        this.braking = false;
        request.resolve();
      },
    });
    // At the same speed to just past the target, then back to it (bounce).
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
      // SymbolView has its pivot at the centre, so we position the centre of the cell.
      view.x = CELL.width / 2;
      view.y = slot.y * CELL.height + CELL.height / 2;
    });
  }
}
