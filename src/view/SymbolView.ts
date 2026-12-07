import { Container, Sprite } from 'pixi.js';
import type { SymbolId } from '../core/types';
import { symbolTexture } from './constants/assets';
import { CELL } from './constants/layout';

const PAD = 8;

/**
 * Един символ. Не знае на кой барабан е, нито къде е: това решава Reel.
 * Може да смени какво показва (setSymbol), без да се създава нов обект:
 * сменя се само текстурата на същия Sprite.
 */
export class SymbolView extends Container {
  private readonly sprite = new Sprite();
  private current: SymbolId | null = null;

  constructor() {
    super();
    // Pivot в центъра: scale и rotation (за анимациите на печалби) стават около средата,
    // а не около горния ляв ъгъл.
    this.pivot.set(CELL.width / 2, CELL.height / 2);
    this.sprite.position.set(PAD, PAD);
    this.addChild(this.sprite);
  }

  setSymbol(id: SymbolId) {
    // По време на spin това се вика ~60 пъти в секунда. Ако символът е същият, нищо не правим.
    // (Смяната на текстура е евтина, но пак няма смисъл да я правим.)
    if (id === this.current) return;
    this.current = id;
    this.sprite.texture = symbolTexture(id);
    // SVG-тата са нарисувани 2x по-големи, за да са остри на retina екрани.
    this.sprite.setSize(CELL.width - PAD * 2, CELL.height - PAD * 2);
  }

  get symbol() {
    return this.current;
  }

  /** Връща визуалното състояние по подразбиране (след анимация на печалба). */
  resetLook() {
    this.alpha = 1;
    this.scale.set(1);
  }
}
