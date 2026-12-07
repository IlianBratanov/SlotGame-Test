import { Application, Container, Graphics, Text } from 'pixi.js';
import { gameConfig } from '../core/config';
import { formatMoney } from '../core/format';
import type { GameEvent } from '../core/machine';
import type { GameStore } from '../core/store';
import type { Phase } from '../core/types';
import { MACHINE, fitDesign, orientationOf, sceneLayout, DESIGNS, type Orientation } from './constants/responsive';
import { loadStartupAssets } from './constants/assets';
import { FreeSpinsBanner } from './FreeSpinsBanner';
import { ReelSet } from './ReelSet';
import { timingFor, winSpeedFor } from './helpers/reelTiming';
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

  private resizeObserver: ResizeObserver | null = null;
  private orientation: Orientation | null = null;

  /** Рамка + барабани + линии. Мести се като едно цяло при смяна на ориентацията. */
  private readonly machine = new Container();
  private readonly frame = new Graphics();
  private title!: Text;
  private reelSet!: ReelSet;
  private winPresenter!: WinPresenter;
  private banner!: FreeSpinsBanner;
  /** Stops, на които барабаните стоят в момента (последният показан резултат). */
  private shownStops: number[] = gameConfig.initialStops;

  constructor(private readonly deps: SlotGameDeps) {}

  async init(container: HTMLElement) {
    await this.app.init({
      // Без resizeTo: Pixi слуша само window.resize, а нашият контейнер може да промени
      // размера си и без това (например HUD-ът под него стане по-висок). Ползваме ResizeObserver.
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

    // Зареждаме assets и докладваме прогреса на машината. React показва preloader-а
    // според phase/loadProgress в store-а: Pixi и React пак не се познават.
    try {
      await loadStartupAssets(progress => this.deps.send({ type: 'LOAD_PROGRESS', progress }));
    } catch (err) {
      console.error('[SlotGame] asset loading failed', err);
      if (!this.destroyed) this.deps.send({ type: 'ASSETS_FAILED' });
      return;
    }
    if (this.destroyed) return;

    this.buildScene();
    // Началният екран: последният резултат (ако SlotGame е пресъздаден по средата на играта)
    // или началните stops от config-а.
    this.shownStops = this.deps.store.getState().result?.stops ?? gameConfig.initialStops;
    this.reelSet.showStops(this.shownStops);

    // Следим размера на контейнера, а не на прозореца.
    this.resizeObserver = new ResizeObserver(() => this.resizeTo(container));
    this.resizeObserver.observe(container);
    this.resizeTo(container);

    this.bindStore();
    this.deps.send({ type: 'ASSETS_LOADED' });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.unsubscribers.forEach(off => off());
    this.resizeObserver?.disconnect();
    if (this.initialized) {
      this.app.destroy(true, { children: true });
    }
  }

  private resizeTo(container: HTMLElement) {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;
    this.app.renderer.resize(width, height);

    // 1. Ориентацията избира дизайна и подредбата. Пренареждаме само ако се е сменила.
    const orientation = orientationOf(width, height);
    if (orientation !== this.orientation) {
      this.orientation = orientation;
      const { machine, title } = sceneLayout(orientation);
      this.machine.position.set(machine.x, machine.y);
      this.title.position.set(title.x, title.y);
    }

    // 2. Мащабът вписва дизайна в екрана при всяка промяна на размера.
    const fit = fitDesign(width, height, DESIGNS[orientation]);
    this.root.scale.set(fit.scale);
    this.root.position.set(fit.x, fit.y);
  }

  private buildScene() {
    this.drawFrame(false);

    this.reelSet = new ReelSet(gameConfig);

    // Над барабаните и без маска: линиите и сумите могат да излизат извън рамката.
    this.winPresenter = new WinPresenter(this.reelSet, gameConfig);

    // Всичко в machine е в координати спрямо горния ляв ъгъл на барабаните.
    // Банерът е над всичко в машината, центриран върху барабаните.
    this.banner = new FreeSpinsBanner(MACHINE.width - 80, 260);
    this.banner.position.set(MACHINE.width / 2, MACHINE.height / 2);

    this.machine.addChild(this.frame, this.reelSet, this.winPresenter, this.banner);

    this.title = new Text({
      text: 'LUCKY SEVENS',
      style: { fill: 0xf5c542, fontSize: 56, fontWeight: '900', letterSpacing: 6 },
    });
    this.title.anchor.set(0.5);

    this.root.addChild(this.title, this.machine);
  }

  /** Рамката е златна в базовата игра и лилава по време на free spins. */
  private drawFrame(freeSpins: boolean) {
    const { padding } = MACHINE;
    this.frame
      .clear()
      .roundRect(-padding, -padding, MACHINE.width + padding * 2, MACHINE.height + padding * 2, 16)
      .fill(freeSpins ? 0x3a1450 : 0x24244a)
      .stroke({ width: 4, color: freeSpins ? 0xff7ce5 : 0xf5c542 });
  }

  /** Pixi слуша store-а. Не React, не машината: само данните. */
  private bindStore() {
    const { store } = this.deps;
    this.unsubscribers.push(
      store.subscribe(s => s.phase, (phase, prev) => this.onPhase(phase, prev), { fireImmediately: true }),
      store.subscribe(s => s.skipRequested, requested => requested && this.onSkipRequested()),
      // Режимът (базова игра или free spins) е отделен абонамент от фазата.
      store.subscribe(
        s => s.freeSpins !== null,
        inFree => {
          this.drawFrame(inFree);
          this.title.text = inFree ? 'FREE SPINS' : 'LUCKY SEVENS';
        },
        { fireImmediately: true },
      ),
    );
  }

  private onPhase(phase: Phase, prev: Phase) {
    const { turbo, result, skipRequested, freeSpins } = this.deps.store.getState();
    const speed = winSpeedFor(turbo);

    if (phase === 'spinning') {
      this.winPresenter.clear();
      this.reelSet.spin(timingFor(turbo));
    }
    // Spin-ът е прекъснат (грешка от сървъра): резултат няма, затова връщаме барабаните
    // там, където бяха. Машината вече е в idle, така че не пращаме нищо.
    if (phase === 'idle' && prev === 'spinning') {
      this.reelSet.stopAt(this.shownStops, timingFor(turbo));
    }
    if (phase === 'stopping') {
      const stops = result!.stops;
      this.reelSet.stopAt(stops, timingFor(turbo)).then(() => {
        this.shownStops = stops;
        // Ако играта е унищожена, докато барабаните са спирали, не казваме нищо на никого.
        if (!this.destroyed) this.deps.send({ type: 'REELS_STOPPED' });
      });
      // Играчът е натиснал STOP още докато чакахме сървъра.
      if (skipRequested) this.reelSet.quickStop();
    }
    if (phase === 'showWins') {
      const { wins, scatter } = result!;
      this.winPresenter.present(wins, scatter?.positions ?? [], speed).then(() => {
        if (this.destroyed) return;
        this.deps.send({ type: 'WINS_SHOWN' });
        // Рундът свърши, но линиите продължават да се показват, докато играчът не завърти пак.
        // Само ако машината наистина е в idle: във free spins следващият spin вече е тръгнал.
        if (this.deps.store.getState().phase === 'idle') this.winPresenter.loop(wins, speed);
      });
    }
    if (phase === 'fsIntro') {
      this.winPresenter.clear();
      this.banner.show('FREE SPINS', `x${freeSpins!.total}`, speed).then(() => {
        if (!this.destroyed) this.deps.send({ type: 'FS_INTRO_DONE' });
      });
    }
    if (phase === 'fsOutro') {
      this.winPresenter.clear();
      this.banner.show('ПЕЧАЛБА', formatMoney(freeSpins!.totalWin), speed).then(() => {
        if (!this.destroyed) this.deps.send({ type: 'FS_OUTRO_DONE' });
      });
    }
  }

  /** Машината е записала "побързай". Какво значи това, зависи от фазата. */
  private onSkipRequested() {
    const { phase } = this.deps.store.getState();
    if (phase === 'stopping') this.reelSet.quickStop();
    if (phase === 'showWins') this.winPresenter.skip();
    if (phase === 'fsIntro' || phase === 'fsOutro') this.banner.skip();
    // В 'spinning' още няма резултат: ще спрем бързо, когато дойде (виж onPhase('stopping')).
  }
}
