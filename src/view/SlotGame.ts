import { Application, Container, Graphics, Text } from 'pixi.js';
import { gameConfig } from '../core/config';
import type { GameEvent } from '../core/machine';
import type { GameStore } from '../core/store';
import type { Phase } from '../core/types';
import { CELL, DESIGN } from './layout';
import { ReelSet } from './ReelSet';
import { timingFor, winSpeedFor } from './reelTiming';
import { WinPresenter } from './WinPresenter';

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
  private initialized = false;
  private destroyed = false;

  private reelSet!: ReelSet;
  private winPresenter!: WinPresenter;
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
    const { reels, rows } = gameConfig;
    const gridW = reels * CELL.width;
    const gridH = rows * CELL.height;
    const x0 = (DESIGN.width - gridW) / 2;
    const y0 = (DESIGN.height - gridH) / 2;

    const frame = new Graphics()
      .roundRect(x0 - 12, y0 - 12, gridW + 24, gridH + 24, 16)
      .fill(0x24244a)
      .stroke({ width: 4, color: 0xf5c542 });
    this.root.addChild(frame);

    this.reelSet = new ReelSet(gameConfig);
    this.reelSet.position.set(x0, y0);
    this.root.addChild(this.reelSet);

    // Над барабаните и без маска: линиите и сумите могат да излизат извън рамката.
    this.winPresenter = new WinPresenter(this.reelSet, gameConfig);
    this.winPresenter.position.copyFrom(this.reelSet.position);
    this.root.addChild(this.winPresenter);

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
      store.subscribe(s => s.skipRequested, requested => requested && this.onSkipRequested()),
    );
  }

  private onPhase(phase: Phase) {
    this.phaseText.text = phase;

    const { turbo, result, skipRequested } = this.deps.store.getState();

    if (phase === 'spinning') {
      this.winPresenter.clear();
      this.reelSet.spin(timingFor(turbo));
    }
    if (phase === 'stopping') {
      this.reelSet.stopAt(result!.stops, timingFor(turbo)).then(() => {
        // Ако играта е унищожена, докато барабаните са спирали, не казваме нищо на никого.
        if (!this.destroyed) this.deps.send({ type: 'REELS_STOPPED' });
      });
      // Играчът е натиснал STOP още докато чакахме сървъра.
      if (skipRequested) this.reelSet.quickStop();
    }
    if (phase === 'showWins') {
      const { wins } = result!;
      this.winPresenter.present(wins, winSpeedFor(turbo)).then(() => {
        if (this.destroyed) return;
        this.deps.send({ type: 'WINS_SHOWN' });
        // Рундът свърши, но линиите продължават да се показват, докато играчът не завърти пак.
        this.winPresenter.loop(wins, winSpeedFor(turbo));
      });
    }
  }

  /** Машината е записала "побързай". Какво значи това, зависи от фазата. */
  private onSkipRequested() {
    const { phase } = this.deps.store.getState();
    if (phase === 'stopping') this.reelSet.quickStop();
    if (phase === 'showWins') this.winPresenter.skip();
    // В 'spinning' още няма резултат: ще спрем бързо, когато дойде (виж onPhase('stopping')).
  }
}
