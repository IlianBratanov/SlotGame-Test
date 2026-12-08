import { Container, Sprite } from 'pixi.js';
import type { SymbolId } from '../core/types';
import { symbolTexture } from './constants/assets';
import { CELL } from './constants/layout';

const PAD = 8;

/**
  * One symbol. Doesn't know which reel it's on or where it is: Reel decides that.
  * It can change what it shows (setSymbol) without creating a new object:
  * only the texture of the same Sprite changes.
 */
export class SymbolView extends Container {
  private readonly sprite = new Sprite();
  private current: SymbolId | null = null;

  constructor() {
    super();
    // Pivot at the centre: scale and rotation (for win animations) happen around the middle,
    // not around the top-left corner.
    this.pivot.set(CELL.width / 2, CELL.height / 2);
    this.sprite.position.set(PAD, PAD);
    this.addChild(this.sprite);
  }

  setSymbol(id: SymbolId) {
    // During a spin this is called ~60 times per second. If the symbol is the same, we do nothing.
    // (Swapping a texture is cheap, but there's still no point doing it.)
    if (id === this.current) return;
    this.current = id;
    this.sprite.texture = symbolTexture(id);
    // The SVGs are drawn 2x larger so they stay sharp on retina screens.
    this.sprite.setSize(CELL.width - PAD * 2, CELL.height - PAD * 2);
  }

  get symbol() {
    return this.current;
  }

  /** Restores the default look (after a win animation). */
  resetLook() {
    this.alpha = 1;
    this.scale.set(1);
  }
}
