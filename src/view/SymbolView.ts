import { Container, Graphics, Text } from 'pixi.js';
import type { SymbolId } from '../core/types';
import { CELL } from './layout';

// Placeholder визия: цветна плочка с текст. В стъпка 12 става Sprite от атлас.
const STYLE: Record<SymbolId, { color: number; label: string }> = {
  SEVEN: { color: 0xd7263d, label: '7' },
  BELL: { color: 0xf5c542, label: 'BELL' },
  BAR: { color: 0x3a86ff, label: 'BAR' },
  A: { color: 0x8338ec, label: 'A' },
  K: { color: 0x2a9d8f, label: 'K' },
  Q: { color: 0x6c757d, label: 'Q' },
};

const PAD = 8;

/**
 * Един символ. Не знае на кой барабан е, нито къде е: това решава Reel.
 * Може да смени какво показва (setSymbol), без да се създава нов обект.
 */
export class SymbolView extends Container {
  private readonly bg = new Graphics();
  private readonly caption = new Text({ text: '', style: { fill: 0xffffff, fontSize: 44, fontWeight: 'bold' } });
  private current: SymbolId | null = null;

  constructor() {
    super();
    // Pivot в центъра: scale и rotation (за анимациите на печалби) стават около средата,
    // а не около горния ляв ъгъл.
    this.pivot.set(CELL.width / 2, CELL.height / 2);
    this.caption.anchor.set(0.5);
    this.caption.position.set(CELL.width / 2, CELL.height / 2);
    this.addChild(this.bg, this.caption);
  }

  setSymbol(id: SymbolId) {
    // По време на spin това се вика ~60 пъти в секунда. Ако символът е същият, нищо не правим:
    // промяната на Text е скъпа (прерисува текстурата).
    if (id === this.current) return;
    this.current = id;
    const { color, label } = STYLE[id];
    this.bg.clear().roundRect(PAD, PAD, CELL.width - PAD * 2, CELL.height - PAD * 2, 12).fill(color);
    this.caption.text = label;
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
