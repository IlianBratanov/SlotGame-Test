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
  /** The only way for the view to "say" something to the game. */
  send: (event: GameEvent) => void;
}

/**
  * The entry point of the Pixi layer. Owns the Application and all display objects.
  * Doesn't know about React: it receives store and send from outside.
 */
export class SlotGame {
  private readonly app = new Application();
  private readonly root = new Container();
  private readonly unsubscribers: Array<() => void> = [];
  private initialized = false;
  private destroyed = false;

  private resizeObserver: ResizeObserver | null = null;
  private orientation: Orientation | null = null;

  /** Frame + reels + lines. Moves as one unit when the orientation changes. */
  private readonly machine = new Container();
  private readonly frame = new Graphics();
  private title!: Text;
  private reelSet!: ReelSet;
  private winPresenter!: WinPresenter;
  private banner!: FreeSpinsBanner;
  /** The stops the reels currently rest on (the last shown result). */
  private shownStops: number[] = gameConfig.initialStops;

  constructor(private readonly deps: SlotGameDeps) {}

  async init(container: HTMLElement) {
    await this.app.init({
      // No resizeTo: Pixi only listens to window.resize, but our container can change
      // size without it (e.g. the HUD below gets taller). We use a ResizeObserver.
      background: '#14142b',
      antialias: true,
      resolution: window.devicePixelRatio,
      autoDensity: true,
    });

    // React StrictMode in dev calls effect -> cleanup -> effect. If destroy() came
    // while we were awaiting init(), we stop here instead of attaching the canvas to the page.
    if (this.destroyed) {
      this.app.destroy(true);
      return;
    }
    this.initialized = true;

    container.appendChild(this.app.canvas);
    this.app.stage.addChild(this.root);

    // Load the assets and report progress to the machine. React shows the preloader
    // based on phase/loadProgress in the store: Pixi and React still don't know each other.
    try {
      await loadStartupAssets(progress => this.deps.send({ type: 'LOAD_PROGRESS', progress }));
    } catch (err) {
      console.error('[SlotGame] asset loading failed', err);
      if (!this.destroyed) this.deps.send({ type: 'ASSETS_FAILED' });
      return;
    }
    if (this.destroyed) return;

    this.buildScene();
    // The initial screen: the last result (if SlotGame was recreated mid-game)
    // or the initial stops from the config.
    this.shownStops = this.deps.store.getState().result?.stops ?? gameConfig.initialStops;
    this.reelSet.showStops(this.shownStops);

    // Track the container's size, not the window's.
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

    // 1. The orientation picks the design and the layout. We re-layout only if it changed.
    const orientation = orientationOf(width, height);
    if (orientation !== this.orientation) {
      this.orientation = orientation;
      const { machine, title } = sceneLayout(orientation);
      this.machine.position.set(machine.x, machine.y);
      this.title.position.set(title.x, title.y);
    }

    // 2. The scale fits the design to the screen on every size change.
    const fit = fitDesign(width, height, DESIGNS[orientation]);
    this.root.scale.set(fit.scale);
    this.root.position.set(fit.x, fit.y);
  }

  private buildScene() {
    this.drawFrame(false);

    this.reelSet = new ReelSet(gameConfig);

    // Above the reels and unmasked: lines and amounts may extend past the frame.
    this.winPresenter = new WinPresenter(this.reelSet, gameConfig);

    // Everything in machine is in coordinates relative to the top-left corner of the reels.
    // The banner is above everything in the machine, centred over the reels.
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

  /** The frame is gold in the base game and purple during free spins. */
  private drawFrame(freeSpins: boolean) {
    const { padding } = MACHINE;
    this.frame
      .clear()
      .roundRect(-padding, -padding, MACHINE.width + padding * 2, MACHINE.height + padding * 2, 16)
      .fill(freeSpins ? 0x3a1450 : 0x24244a)
      .stroke({ width: 4, color: freeSpins ? 0xff7ce5 : 0xf5c542 });
  }

  /** Pixi listens to the store. Not to React, not to the machine: only to the data. */
  private bindStore() {
    const { store } = this.deps;
    this.unsubscribers.push(
      store.subscribe(s => s.phase, (phase, prev) => this.onPhase(phase, prev), { fireImmediately: true }),
      store.subscribe(s => s.skipRequested, requested => requested && this.onSkipRequested()),
      // The mode (base game or free spins) is a separate subscription from the phase.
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
    // The spin was interrupted (server error): there's no result, so we return the reels
    // to where they were. The machine is already in idle, so we send nothing.
    if (phase === 'idle' && prev === 'spinning') {
      this.reelSet.stopAt(this.shownStops, timingFor(turbo));
    }
    if (phase === 'stopping') {
      const stops = result!.stops;
      this.reelSet.stopAt(stops, timingFor(turbo)).then(() => {
        this.shownStops = stops;
        // If the game was destroyed while the reels were stopping, we tell nobody anything.
        if (!this.destroyed) this.deps.send({ type: 'REELS_STOPPED' });
      });
      // The player pressed STOP while we were still waiting for the server.
      if (skipRequested) this.reelSet.quickStop();
    }
    if (phase === 'showWins') {
      const { wins, scatter } = result!;
      this.winPresenter.present(wins, scatter?.positions ?? [], speed).then(() => {
        if (this.destroyed) return;
        this.deps.send({ type: 'WINS_SHOWN' });
        // The round is over, but the lines keep showing until the player spins again.
        // Only if the machine really is in idle: in free spins the next spin has already started.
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

  /** The machine has recorded "hurry up". What that means depends on the phase. */
  private onSkipRequested() {
    const { phase } = this.deps.store.getState();
    if (phase === 'stopping') this.reelSet.quickStop();
    if (phase === 'showWins') this.winPresenter.skip();
    if (phase === 'fsIntro' || phase === 'fsOutro') this.banner.skip();
    // In 'spinning' there's no result yet: we'll stop quickly when it arrives (see onPhase('stopping')).
  }
}
