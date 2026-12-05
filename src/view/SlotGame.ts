import { Application, Container, Graphics, Text } from 'pixi.js';
import { gameConfig } from '../core/config';
import { visibleSymbols } from '../core/grid';
import type { GameEvent } from '../core/machine';
import type { GameStore } from '../core/store';
import type { Phase } from '../core/types';
import { CELL, DESIGN } from './layout';

export interface SlotGameDeps {
  store: GameStore;
  /** Единственият начин view-то да "каже" нещо на играта. */
  send: (event: GameEvent) => void;
}

/**
 * Входната точка на Pixi слоя. Притежава Application и всички display обекти.
 * Не знае за React: получава store и send отвън.
 */
export class SlotGame {
  private readonly app = new Application();
  private readonly root = new Container();
  private readonly unsubscribers: Array<() => void> = [];
  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private initialized = false;
  private destroyed = false;

  // ВРЕМЕННО (до стъпка 6): мрежа от текстове вместо истински барабани.
  private cells: Text[][] = [];
  private phaseText!: Text;

  constructor(private readonly deps: SlotGameDeps) {}

  async init(container: HTMLElement) {
    await this.app.init({
      resizeTo: container,
      background: '#14142b',
      antialias: true,
      resolution: window.devicePixelRatio,
      autoDensity: true,
    });

    // React StrictMode в dev вика effect -> cleanup -> effect. Ако destroy() е дошъл,
    // докато сме чакали init(), спираме тук, вместо да закачаме canvas на страницата.
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.initialized = true;

    container.appendChild(this.app.canvas);
    this.app.stage.addChild(this.root);
    this.buildScene();

    this.app.renderer.on('resize', this.layout);
    this.layout();

    this.bindStore();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.unsubscribers.forEach(off => off());
    this.timers.forEach(clearTimeout);
    if (this.initialized) {
      this.app.renderer.off('resize', this.layout);
      this.app.destroy(true, { children: true });
    }
  }

  /** Вписва дизайн резолюцията в реалния размер, като запазва пропорциите. */
  private layout = () => {
    const { width, height } = this.app.screen;
    const scale = Math.min(width / DESIGN.width, height / DESIGN.height);
    this.root.scale.set(scale);
    this.root.position.set((width - DESIGN.width * scale) / 2, (height - DESIGN.height * scale) / 2);
  };

  private buildScene() {
    const { reels, rows, reelStrips } = gameConfig;
    const gridW = reels * CELL.width;
    const gridH = rows * CELL.height;
    const x0 = (DESIGN.width - gridW) / 2;
    const y0 = (DESIGN.height - gridH) / 2;

    const frame = new Graphics()
      .roundRect(x0 - 12, y0 - 12, gridW + 24, gridH + 24, 16)
      .fill(0x24244a)
      .stroke({ width: 4, color: 0xf5c542 });
    this.root.addChild(frame);

    const initial = visibleSymbols(reelStrips, new Array(reels).fill(0), rows);
    this.cells = initial.map((column, reel) =>
      column.map((symbol, row) => {
        const text = new Text({ text: symbol, style: { fill: 0xffffff, fontSize: 40, fontWeight: 'bold' } });
        text.anchor.set(0.5);
        text.position.set(x0 + reel * CELL.width + CELL.width / 2, y0 + row * CELL.height + CELL.height / 2);
        this.root.addChild(text);
        return text;
      }),
    );

    this.phaseText = new Text({ text: '', style: { fill: 0x9999cc, fontSize: 24 } });
    this.phaseText.anchor.set(0.5);
    this.phaseText.position.set(DESIGN.width / 2, y0 + gridH + 50);
    this.root.addChild(this.phaseText);
  }

  /** Pixi слуша store-а. Не React, не машината: само данните. */
  private bindStore() {
    const { store } = this.deps;
    this.unsubscribers.push(
      store.subscribe(s => s.phase, phase => this.onPhase(phase), { fireImmediately: true }),
    );
  }

  private onPhase(phase: Phase) {
    this.phaseText.text = phase;

    // ВРЕМЕННО: имитираме барабаните и анимацията на печалбите със setTimeout.
    // В стъпка 6-7 това става Reel/ReelSet, а в стъпка 9 WinPresenter.
    if (phase === 'spinning') {
      this.cells.flat().forEach(cell => (cell.alpha = 0.25));
    }
    if (phase === 'stopping') {
      const { stops } = this.deps.store.getState().result!;
      const grid = visibleSymbols(gameConfig.reelStrips, stops, gameConfig.rows);
      this.later(800, () => {
        grid.forEach((column, reel) =>
          column.forEach((symbol, row) => {
            this.cells[reel][row].text = symbol;
            this.cells[reel][row].alpha = 1;
          }),
        );
        this.deps.send({ type: 'REELS_STOPPED' });
      });
    }
    if (phase === 'showWins') {
      const { wins } = this.deps.store.getState().result!;
      const winning = new Set(wins.flatMap(w => w.positions.map(([reel, row]) => `${reel}:${row}`)));
      this.cells.forEach((column, reel) =>
        column.forEach((cell, row) => (cell.alpha = winning.has(`${reel}:${row}`) ? 1 : 0.3)),
      );
      this.later(1500, () => {
        this.cells.flat().forEach(cell => (cell.alpha = 1));
        this.deps.send({ type: 'WINS_SHOWN' });
      });
    }
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms));
  }
}
