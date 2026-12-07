import { Container, Graphics, Text, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';

/**
  * Panel "FREE SPINS x3" / "FREE SPINS WIN 12.00".
  * Like WinPresenter: show() returns a Promise, and skip() finishes it early.
  * Doesn't know about the machine. SlotGame decides when to show it and what to send afterwards.
 */
export class FreeSpinsBanner extends Container {
  private readonly panel = new Graphics();
  private readonly titleText = new Text({
    text: '',
    style: { fill: 0xf5c542, fontSize: 64, fontWeight: '900', letterSpacing: 4, stroke: { color: 0x2a0b3d, width: 10 } },
  });
  private readonly subtitleText = new Text({
    text: '',
    style: { fill: 0xffffff, fontSize: 44, fontWeight: '800', stroke: { color: 0x2a0b3d, width: 8 } },
  });
  private timeline: gsap.core.Timeline | null = null;

  constructor(width: number, height: number) {
    super();
    // Position (0,0) is the centre of the banner.
    this.panel.roundRect(-width / 2, -height / 2, width, height, 28).fill({ color: 0x2a0b3d, alpha: 0.92 }).stroke({
      width: 6,
      color: 0xf5c542,
    });
    this.titleText.anchor.set(0.5);
    this.titleText.y = -36;
    this.subtitleText.anchor.set(0.5);
    this.subtitleText.y = 44;
    this.addChild(this.panel, this.titleText, this.subtitleText);
    this.visible = false;
  }

  /** Shows, holds and hides. The Promise resolves when the banner is hidden. */
  show(title: string, subtitle: string, speed = 1): Promise<void> {
    this.timeline?.kill();
    this.titleText.text = title;
    this.subtitleText.text = subtitle;
    this.visible = true;
    this.alpha = 0;
    this.scale.set(0.6);

    return new Promise(resolve => {
      const tl = gsap.timeline({
        onComplete: () => {
          this.visible = false;
          this.timeline = null;
          resolve();
        },
      });
      tl.to(this, { alpha: 1, duration: 0.25 });
      tl.to(this.scale, { x: 1, y: 1, duration: 0.45, ease: 'back.out(2)' }, '<');
      tl.to({}, { duration: 1.8 }); // hold
      tl.to(this, { alpha: 0, duration: 0.25 });
      tl.timeScale(speed);
      this.timeline = tl;
    });
  }

  /** Skips to the end. */
  skip() {
    this.timeline?.progress(1);
  }

  override destroy(options?: DestroyOptions) {
    this.timeline?.kill();
    super.destroy(options);
  }
}
