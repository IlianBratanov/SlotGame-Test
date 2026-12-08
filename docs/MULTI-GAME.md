# Една игра всеки месец, без копиране на код

Този документ продължава [GUIDE.md](GUIDE.md). Отговаря на въпроса: **как да правя нова слот игра всеки месец със същата архитектура, без да копирам код?**

Идеята е проста: **сегашният код става библиотека, а всяка нова игра е тънка папка, която я ползва.** Архитектурата, кръгът (`send → machine → set → store → subscribe`) и таблицата с преходи остават същите (виж GUIDE.md, 1.4 и 1.5). Променят се само няколко места, където кодът сега е „запечен“ за Lucky Sevens.

> По-амбициозният вариант със „feature модули“ и plugin система е описан в GUIDE.md, Част 7. Този документ е практичният път: минимални промени, без нова абстракция.

---

## 1. Структурата

```
slot-studio/                    ← едно repo за всички игри (pnpm workspaces)
  packages/
    engine/                     ← СЕГАШНИЯТ код, почти без промени
      src/core/                   machine, store, types, grid, format
      src/view/                   SlotGame, Reel, ReelSet, WinPresenter, FreeSpinsBanner...
      src/ui/                     GameContext, Hud, Preloader, HelpPage, AnimatedNumber...
      src/GameCanvas.tsx
      src/createGame.tsx          ← сегашният main.tsx, превърнат във функция
  games/
    lucky-sevens/               ← декември
      src/config.ts               ленти, линии, paytable, заглавие, цветове
      src/assets/                 SVG-тата
      src/main.tsx                ~15 реда
    dragon-coins/               ← януари
      src/config.ts
      src/assets/
      src/bonus/                  САМО това, което е ново за тази игра
      src/main.tsx
```

Всяка игра има `package.json` с `"@studio/engine": "workspace:*"` и импортира от там. Кодът съществува **на едно място**. Ако оправиш бъг в `Reel.ts`, се оправя във всички игри.

---

## 2. Какво се мести в engine и какво остава в играта

| Отива в `packages/engine` (пише се веднъж) | Остава в `games/<name>` (пише се всеки месец) |
|---|---|
| `machine.ts`, `store.ts`, `types.ts`, `grid.ts`, `format.ts` | `config.ts`: ленти, линии, paytable, залози |
| `Reel`, `ReelSet`, `SymbolView`, `reelMath`, `reelTiming` | символите (SVG/PNG) и manifest-ът |
| `WinPresenter`, `FreeSpinsBanner`, `responsive` | заглавие, цветове, `theme.css` |
| `GameContext`, `Hud`, `Balance`, `SpinButton`, `Preloader`, `HelpPage` | текстовете в help-а |
| `GameCanvas`, `SlotGame` | бонус игрите, които са нови |
| `fakeServer` и тестовете | сценариите за fakeServer |

---

## 3. Какво трябва да се промени в сегашния код

Пет места, където engine-ът сега „знае“, че е Lucky Sevens.

### 3.1 Config-ът се подава, не се импортира

Сега `machine.ts`, `SlotGame.ts` и `BetSelector.tsx` правят `import { gameConfig }`. В engine-а не трябва да има такъв импорт. Config-ът идва отвън:

```ts
createGameMachine({ store, server, config });     // машината вече го приема
new SlotGame({ store, send, config });            // Pixi
<GameProvider store={store} machine={machine} config={config}>  // React: useConfig()
```

### 3.2 Всичко визуално и специфично отива в config-а

```ts
// games/dragon-coins/src/config.ts
export const config: GameConfig = {
  title: 'DRAGON COINS',
  theme: { frame: 0xc0392b, frameFree: 0x8e44ad, lineColors: [...] },
  reels: 5, rows: 3,
  reelStrips: [...], paylines: [...], paytable: {...},
  scatter: { symbol: 'PEARL', minCount: 3, freeSpins: 8 },
  bets: [1, 2, 5, 10],
  initialStops: [...],
};
```

Сега `'LUCKY SEVENS'`, `LINE_COLORS` и цветовете на рамката са хардкоднати в `SlotGame`. Те стават `config.title` и `config.theme`.

### 3.3 `SymbolId` спира да е фиксиран

Сега е `'SEVEN' | 'BELL' | ...`. В engine-а става `string`, а всяка игра си има свои символи в config-а и manifest-а. Engine-ът иска текстура по име (`symbol:SEVEN`), а играта я дава.

### 3.4 `main.tsx` става функция

```ts
// packages/engine/src/createGame.tsx
export function createGame({ config, manifest, server, extend }: GameOptions) {
  const store = createGameStore();
  const machine = createGameMachine({ store, server, config, extend: extend?.machine });
  createRoot(document.getElementById('root')!).render(
    <GameProvider store={store} machine={machine} config={config}>
      <App manifest={manifest} extend={extend} />
    </GameProvider>,
  );
  machine.start();
}
```

```ts
// games/lucky-sevens/src/main.tsx (целият файл)
import { createGame, createFakeServer } from '@studio/engine';
import { config } from './config';
import { manifest } from './assets';
import { scenarios } from './scenarios';
import './theme.css';

createGame({ config, manifest, server: createFakeServer({ scenarios }) });
```

Lucky Sevens е готова. Нова игра без нови механики е **нов config, нови SVG-та и този файл**. Това е работа за един ден.

### 3.5 Машината приема допълнителни редове в таблицата

Това е единственото място за „нова механика“. Описано е в следващата точка.

---

## 4. Нова бонус игра, без да пипаш engine-а

Тук кръгът помага, защото е отворен по природа:
- **таблицата** е просто обект, към който можеш да добавиш редове;
- **store-ът** приема произволен брой абонати;
- **`send`** е една функция, която всеки може да вика.

Затова бонусът на играта се включва в същия кръг, без engine-ът да знае за него.

Пример: pick бонус в Dragon Coins. Три сандъка, играчът избира един.

### 4.1 Machine: нови редове в таблицата

Engine-ът приема `extend.machine`. Това е еднократна промяна в engine-а:

```ts
// packages/engine/src/core/machine.ts
export function createGameMachine({ store, server, config, extend }: Deps) {
  const transitions = { ...baseTransitions, ...extend?.phases };

  function afterRound(reveal) {
    const next = extend?.afterRound?.({ get, set, result: get().result! });
    if (next) return set({ ...reveal, phase: next, skipRequested: false });
    // ...сегашната логика (free spins / idle) остава
  }
}
```

След това всяка игра добавя своите редове:

```ts
// games/dragon-coins/src/bonus/pickMachine.ts
export const pickMachine = {
  phases: {
    pickIntro:  { PICK_INTRO_DONE: ({ set }) => set({ phase: 'pick' }) },
    pick:       { PICK_CHOSEN: ({ set, index }) => set({ phase: 'pickReveal', pickIndex: index }) },
    pickReveal: { PICK_REVEALED: ({ set }) => set({ phase: 'idle' }) },
  },
  afterRound: ({ result }) => (result.bonus?.type === 'pick' ? 'pickIntro' : null),
};
```

Таблицата на Dragon Coins изглежда така:

| фаза ↓ / събитие → | `SPIN` | `WINS_SHOWN` | `PICK_INTRO_DONE` | `PICK_CHOSEN` | `PICK_REVEALED` |
|---|---|---|---|---|---|
| **idle** *(engine)* | → spinning | — | — | — | — |
| **showWins** *(engine)* | skip | → **afterRound** | — | — | — |
| **pickIntro** *(игра)* | — | — | → pick | — | — |
| **pick** *(игра)* | — | — | — | → pickReveal | — |
| **pickReveal** *(игра)* | — | — | — | — | → idle |

Редовете на engine-а са същите във всяка игра. Играта само добавя свои.

### 4.2 Pixi: още един абонат

Сега `SlotGame` слуша store-а. Бонусът на играта прави същото, отделно от него:

```ts
// games/dragon-coins/src/bonus/PickView.ts
export function pickView({ store, send, scene }: ViewCtx) {
  const chests = new ChestsScreen();
  scene.addChild(chests);

  const off = store.subscribe(s => s.phase, phase => {
    if (phase === 'pickIntro') chests.intro().then(() => send({ type: 'PICK_INTRO_DONE' }));
    if (phase === 'pickReveal') chests.reveal(store.getState().result!.bonus).then(() => send({ type: 'PICK_REVEALED' }));
  });
  chests.onClick = index => send({ type: 'PICK_CHOSEN', index });

  return () => { off(); chests.destroy(); };
}
```

Engine-ът трябва само да пусне такава функция след `buildScene()` и да ѝ даде `scene`. Това е една промяна в `SlotGame`:

```ts
extend.views.forEach(v => this.unsubscribers.push(v({ store, send, scene: this.machine })));
```

### 4.3 React: още един компонент

Ако бонусът има елементи в HTML, той е обикновен компонент, който чете фазата, точно като `HelpPage`:

```tsx
// games/dragon-coins/src/bonus/PickHint.tsx
export function PickHint() {
  const visible = useGame(s => s.phase === 'pick');
  return <div className={`pick-hint ${visible ? '' : 'hidden'}`}>Избери сандък</div>;
}
```

`App` го рендерира, ако играта го е подала (`extend.overlays`).

### 4.4 Сглобяване

```ts
// games/dragon-coins/src/main.tsx
createGame({
  config, manifest, server,
  extend: {
    machine: pickMachine,
    views: [pickView],
    overlays: [PickHint],
  },
});
```

### 4.5 Кръгът е същият

```
SpinButton ──SPIN──▶ machine[idle] ──set(spinning)──▶ store ──▶ SlotGame върти
   ... обикновен рунд (engine) ...
SlotGame ──WINS_SHOWN──▶ machine[showWins] → afterRound() → pickMachine казва "pickIntro"
                      ──set(pickIntro)──▶ store ──▶ PickView показва сандъците
PickView ──PICK_INTRO_DONE──▶ machine[pickIntro] ──set(pick)──▶ store ──▶ PickHint се показва
PickView ──PICK_CHOSEN──▶ machine[pick] ──set(pickReveal)──▶ store ──▶ PickView отваря сандъка
                                                                  └──▶ PickHint се скрива
PickView ──PICK_REVEALED──▶ machine[pickReveal] ──set(idle)──▶ store ──▶ HUD: бутонът пак е SPIN
```

Engine-ът не знае какво е „сандък“. Знае само, че има още редове в таблицата, още абонати и още компоненти. Правилата остават същите: събитията са факти, само машината пише в store-а, потокът е в една посока.

---

## 5. Кога бонус отива в engine-а

```
Месец 1: Dragon Coins има pick бонус   → живее в games/dragon-coins/src/bonus/
Месец 4: Pirate Gold иска pick бонус   → НЕ го копираш. Местиш го в packages/engine/bonus/pick/,
                                         а двете игри го импортират оттам.
```

Правилото: **първият път е в играта, вторият път се мести в engine-а.** Никога не копираш между `games/`. Ако ти се иска да копираш, това е знакът, че нещо трябва да се премести в `packages/`.

Free spins вече е в engine-а, защото почти всяка слот игра го има. Но се включва чрез config (`scatter`). Игра без `scatter` в config-а няма free spins.

---

## 6. Защо не template или копие на repo

Изкушението е да направиш „Lucky Sevens → копирай папката → смени символите“. След 6 месеца имаш 6 копия на `Reel.ts`. Ако намериш бъг в бързия стоп, оправяш го 6 пъти. Ако забравиш едно място, една игра в продукция остава с бъга.

С monorepo и `packages/engine` кодът е един. Тестовете на engine-а пазят всички игри наведнъж.

---

## 7. Версии

Когато игра излезе в продукция (особено ако е сертифицирана), не искаш промяна в engine-а за следващата игра да я промени, без да разбереш. Две прости решения:

- **git tag при release:** `lucky-sevens@1.0.0` сочи към конкретен commit, в който е и engine-ът. Ако трябва hotfix, правиш branch от тага.
- **Changesets** (по-късно): engine-ът има версии, а играта казва `"@studio/engine": "1.4.0"` вместо `workspace:*`. Играта ъпгрейдва, когато ти решиш.

За начало първото е достатъчно.

---

## 8. Първата стъпка в това repo

1. Преместваме кода в `packages/engine` и `games/lucky-sevens` (pnpm workspaces).
2. Махаме директните импорти на `gameConfig` (3.1).
3. Изнасяме заглавието, цветовете и manifest-а в config-а на играта (3.2–3.3).
4. Превръщаме `main.tsx` в `createGame()` (3.4).
5. Добавяме `extend` в машината, `SlotGame` и `App` (3.5 и 4).

След стъпка 4 играта работи точно както сега, но е готова за втората. Стъпка 5 се прави, когато втората игра реално има нужда от нов бонус.
