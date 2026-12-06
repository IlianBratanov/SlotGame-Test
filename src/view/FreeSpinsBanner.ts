import { Container, Graphics, Text, type DestroyOptions } from 'pixi.js';
import gsap from 'gsap';

/**
 * Панел "FREE SPINS x3" / "FREE SPINS WIN 12.00".
 * Както WinPresenter: show() връща Promise, а skip() го приключва по-рано.
 * Не знае за машината. SlotGame решава кога да го покаже и какво да прати след това.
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
    // Позицията (0,0) е центърът на банера.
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

  /** Показва, задържа и скрива. Promise-ът се изпълнява, когато банерът е скрит. */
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
      tl.to({}, { duration: 1.8 }); // задържане
      tl.to(this, { alpha: 0, duration: 0.25 });
      tl.timeScale(speed);
      this.timeline = tl;
    });
  }

  /** Прескача до края. */
  skip() {
    this.timeline?.progress(1);
  }

  override destroy(options?: DestroyOptions) {
    this.timeline?.kill();
    super.destroy(options);
  }
}
