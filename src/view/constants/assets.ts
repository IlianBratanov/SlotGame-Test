import { Assets, type AssetsManifest, type Texture } from 'pixi.js';
import type { SymbolId } from '../../core/types';
// Vite turns these imports into URLs with a hash in the name (seven-a1b2c3.svg): the cache busts itself
// on change, and a missing file is a build error, not a runtime one.
import sevenUrl from '../../assets/symbols/seven.svg';
import bellUrl from '../../assets/symbols/bell.svg';
import barUrl from '../../assets/symbols/bar.svg';
import aUrl from '../../assets/symbols/a.svg';
import kUrl from '../../assets/symbols/k.svg';
import qUrl from '../../assets/symbols/q.svg';
import starUrl from '../../assets/symbols/star.svg';

/**
  * Manifest: ALL of the game's assets, grouped into bundles.
  * A bundle is a group that loads together. For now we only have "symbols", but a real game
  * would have "ui", "bigwin", "freespins"... and the bonus bundles load only when needed.
 */
const manifest: AssetsManifest = {
  bundles: [
    {
      name: 'symbols',
      assets: [
        { alias: 'symbol:SEVEN', src: sevenUrl },
        { alias: 'symbol:BELL', src: bellUrl },
        { alias: 'symbol:BAR', src: barUrl },
        { alias: 'symbol:A', src: aUrl },
        { alias: 'symbol:K', src: kUrl },
        { alias: 'symbol:Q', src: qUrl },
        { alias: 'symbol:STAR', src: starUrl },
      ],
    },
  ],
};

// Assets is a global Pixi singleton and init() can be called only once.
// In dev, StrictMode creates SlotGame twice, so we keep the Promise.
let initOnce: Promise<void> | null = null;

/** Loads everything needed for startup. onProgress receives 0..1. */
export async function loadStartupAssets(onProgress: (progress: number) => void) {
  initOnce ??= Assets.init({ manifest });
  await initOnce;
  await Assets.loadBundle('symbols', onProgress);
}

/** A symbol's texture. Call only after loadStartupAssets(). */
export function symbolTexture(id: SymbolId): Texture {
  return Assets.get<Texture>(`symbol:${id}`);
}
