import { Assets, type AssetsManifest, type Texture } from 'pixi.js';
import type { SymbolId } from '../../core/types';
// Vite превръща тези импорти в URL-и с хеш в името (seven-a1b2c3.svg): кешът се чупи сам
// при промяна, а липсващ файл е грешка при build, не в runtime.
import sevenUrl from '../../assets/symbols/seven.svg';
import bellUrl from '../../assets/symbols/bell.svg';
import barUrl from '../../assets/symbols/bar.svg';
import aUrl from '../../assets/symbols/a.svg';
import kUrl from '../../assets/symbols/k.svg';
import qUrl from '../../assets/symbols/q.svg';
import starUrl from '../../assets/symbols/star.svg';

/**
 * Manifest: ВСИЧКИ assets на играта, групирани в bundles.
 * Bundle е група, която се зарежда заедно. Сега имаме само "symbols", но в истинска игра
 * би имало "ui", "bigwin", "freespins"... и бонус bundle-ите се зареждат чак когато потрябват.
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

// Assets е глобален singleton на Pixi и init() може да се извика само веднъж.
// В dev StrictMode създава SlotGame два пъти, затова пазим Promise-а.
let initOnce: Promise<void> | null = null;

/** Зарежда всичко нужно за старта. onProgress получава 0..1. */
export async function loadStartupAssets(onProgress: (progress: number) => void) {
  initOnce ??= Assets.init({ manifest });
  await initOnce;
  await Assets.loadBundle('symbols', onProgress);
}

/** Текстурата на символ. Вика се само след loadStartupAssets(). */
export function symbolTexture(id: SymbolId): Texture {
  return Assets.get<Texture>(`symbol:${id}`);
}
