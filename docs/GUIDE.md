# Слот игра с React + PixiJS: наръчник от начало докрай

Този документ обяснява **целия код на играта** в реда, в който е направен. Описан е кодът такъв, какъвто е **сега** (включително по-късните поправки), а не такъв, какъвто е бил по време на всяка стъпка.

Как да го четеш:
- Част 1 дава голямата картина (включително кръгът на данните и таблицата с преходи в 1.4–1.5). Прочети я първа, защото всичко останало се връзва към нея.
- Част 2 минава стъпките 1–13. Всяка има **какво**, **как** и **защо**. Отвори файловете, към които сочи, и ги чети паралелно.
- Част 3 проследява един рунд от клика до края, през всички слоеве.
- Части 4–6 обобщават моделите, капаните и как се добавя нещо ново.
- Част 7 (най-отдолу) е архитектурата за следващата стъпка: по една нова игра на месец, без копиране на код.
- [MULTI-GAME.md](MULTI-GAME.md) е практичният вариант на Част 7: същият код като библиотека и тънка папка за всяка игра.

---

## Част 1. Голямата картина

### 1.1 Три слоя и едно правило

```
┌──────────── React (HUD / UI) ────────────┐
│ Balance  WinDisplay  BetSelector  Spin   │   src/ui/
└───────────────▲──────────────┬───────────┘
   useGame(selector)           │ send({ type: 'SPIN' })
┌───────────────┴──────────────▼───────────┐
│  Game Core (чист TypeScript)             │   src/core/
│  • machine: таблица с преходи по фази    │
│  • store: Zustand vanilla (само данни)   │
│  • types, config                         │
└───────────────▲──────────────┬───────────┘
 send(REELS_STOPPED...)        │ store.subscribe(s => s.phase)
┌───────────────┴──────────────▼───────────┐
│  Presentation (PixiJS, императивно)      │   src/view/
│  SlotGame → ReelSet → Reel → SymbolView  │
│  WinPresenter, FreeSpinsBanner           │
└──────────────────────────────────────────┘
        "Сървър": src/services/fakeServer/
```

| Слой | Отговаря за | Не прави |
|---|---|---|
| **React** | бутони, числа, preloader, съобщения | не взима решения, не знае за Pixi |
| **Core** | какво е състоянието и кой преход е позволен | не рисува, не знае за React и Pixi |
| **Pixi** | барабани, анимации, линии, банери | не взима решения, не знае за React |
| **Сървър** | резултата, баланса, печалбите, free spins | — |

**Основното правило:** React и Pixi **никога** не се импортират взаимно. Говорят си само през core:
- **четат** от store-а (React с `useGame`, Pixi със `store.subscribe`);
- **пишат** само като пращат събития на машината (`send`).

Само машината пише в store-а.

### 1.2 Кой кого може да импортира

```
src/
  core/       ← всички могат да го импортират
  services/   ← импортира само core (и main.tsx го създава)
  view/       ← импортира core; НИКОГА ui/
  ui/         ← импортира core; НИКОГА view/
  GameCanvas.tsx  ← единственият файл, който импортира и view/, и ui/
  main.tsx        ← composition root: създава всичко и го свързва
```

Ако някога видиш `import ... from '../view'` в React компонент, архитектурата е нарушена.

### 1.3 Карта на файловете

| Файл | Какво е |
|---|---|
| [main.tsx](../src/main.tsx) | Създава store, server и machine и рендерира React |
| [App.tsx](../src/App.tsx) | Рамката: canvas, HUD и preloader |
| [GameCanvas.tsx](../src/GameCanvas.tsx) | Мостът React → Pixi |
| [core/types.ts](../src/core/types.ts) | Общите типове (договорът между слоевете) |
| [core/config.ts](../src/core/config.ts) | Играта като данни: ленти, линии, paytable, залози |
| [core/grid.ts](../src/core/grid.ts) | stops → видими символи |
| [core/format.ts](../src/core/format.ts) | `1234.5` → `"1 234.50"` |
| [core/store.ts](../src/core/store.ts) | Zustand vanilla store (само данни) |
| [core/machine.ts](../src/core/machine.ts) | State machine-ът: сърцето на играта |
| [services/fakeServer/](../src/services/fakeServer/) | „Сървърът“: сценарии, сметка на печалби, free spins |
| [view/SlotGame.ts](../src/view/SlotGame.ts) | Входната точка на Pixi; слуша store-а |
| [view/ReelSet.ts](../src/view/ReelSet.ts), [Reel.ts](../src/view/Reel.ts), [SymbolView.ts](../src/view/SymbolView.ts) | Барабаните |
| [view/reelMath.ts](../src/view/helpers/reelMath.ts), [reelTiming.ts](../src/view/helpers/reelTiming.ts) | Математиката и „усещането“ на барабаните |
| [view/WinPresenter.ts](../src/view/WinPresenter.ts), [winMath.ts](../src/view/helpers/winMath.ts) | Показването на печалбите |
| [view/FreeSpinsBanner.ts](../src/view/FreeSpinsBanner.ts) | Банерите на free spins |
| [view/responsive.ts](../src/view/constants/responsive.ts), [layout.ts](../src/view/constants/layout.ts) | Подредба и мащаб |
| [view/assets.ts](../src/view/constants/assets.ts) | Pixi manifest и зареждане |
| [ui/GameContext.tsx](../src/ui/GameContext.tsx) | `useGame`, `useSend`, `useGameServices` |
| [ui/hud/](../src/ui/hud/) | HUD компонентите |
| [ui/Preloader.tsx](../src/ui/Preloader.tsx) | Екранът при зареждане |

### 1.4 Кръгът на данните

```
UI / Pixi ──send(event)──▶ machine ──set()──▶ store ──subscribe──▶ UI / Pixi
```

Това е цялата архитектура в един ред. Участниците са четири и всеки има **една** работа:

| Участник | Работа | Какво **не** прави |
|---|---|---|
| **UI** (React) | показва данни, хваща кликове | не решава нищо и не пише в store-а |
| **Pixi** (SlotGame) | рисува, анимира, казва кога анимацията е свършила | не решава нищо и не пише в store-а |
| **Machine** | решава какво значи събитието и какво следва | не рисува и не знае за React или Pixi |
| **Store** (Zustand) | пази текущото състояние и известява, когато се промени | не решава нищо, защото е само данни |

#### `send(event)`: „нещо се случи“

Събитието е **факт**, не заповед. `{ type: 'SPIN' }` значи „играчът натисна бутона“, а не „завърти барабаните“. Дали ще се завъртят, решава машината.

Затова Pixi праща `REELS_STOPPED` („барабаните спряха“), а не `SHOW_WINS`. Pixi докладва какво е станало, а машината решава какво следва.

#### Откъде идва `send`

`send` се създава **веднъж**, в [main.tsx](../src/main.tsx), извън React:

```ts
const machine = createGameMachine({ store, server, log: console.log });
```

`createGameMachine` е фабрична функция. Вътре в нея живеят `transitions`, `dispatch`, `startRound` и т.н., а накрая връща:

```ts
return {
  send: (event: GameEvent) => dispatch(event),
  async start() { ... },
};
```

`send` е **closure**: функция, която „помни“ `dispatch`, `store`, `server` и таблицата от момента на създаването си. Отвън не се виждат нито `dispatch`, нито `transitions`, вижда се само `send`. Това е капсулация без клас и private полета.

`send` приема само `GameEvent` (външните събития), а `dispatch` приема и вътрешните (`SERVER_RESULT`, `SERVER_ERROR`). Така TypeScript не позволява на бутон да прати `SERVER_RESULT` и да „излъже“, че сървърът е отговорил.

Една и съща функция стига до двата слоя по два пътя:

```
               main.tsx: createGameMachine() → machine.send
                  ┌──────────────┴──────────────┐
        Context (useSend)                constructor deps
                  │                              │
   SpinButton: send({type:'SPIN'})    SlotGame: send({type:'REELS_STOPPED'})
                  └──────────────┬──────────────┘
                             dispatch()
```

- **React:** `<GameProvider machine={machine}>` → `useSend()` връща `machine.send`.
- **Pixi:** `new SlotGame({ store, send: machine.send })` в [GameCanvas.tsx](../src/GameCanvas.tsx).

`send` **не връща нищо** и не чака нищо. Резултатът от събитието се вижда само като промяна в store-а.

#### `machine`: решава

Машината поглежда текущата фаза, намира в **таблицата** (виж 1.5) какво значи събитието в тази фаза и го изпълнява. Само тя има право на следващата стъпка.

#### `set()`: записва решението

```ts
set({ phase: 'spinning', balance: 999 });
```

`set` е `store.setState`. Zustand прави нов state обект (`{ ...стария, phase, balance }`) и известява абонатите. Машината не вика React или Pixi директно и не знае, че съществуват. Тя просто записва.

#### `store`: пази истината

В store-а е **текущата** снимка: фаза, баланс, залог, последен резултат, free spins. Всеки може да я прочете по всяко време, но само машината пише в нея.

#### `subscribe`: всеки реагира на своето

Двата слоя се абонират по различен начин, но за едно и също нещо:

```ts
// React: ре-рендер, когато резултатът на селектора се смени
const phase = useGame(s => s.phase);

// Pixi: callback, когато резултатът на селектора се смени
store.subscribe(s => s.phase, (phase, prev) => this.onPhase(phase, prev));
```

Store-ът не знае кой го слуша. Може да добавиш звук като трети абонат (`store.subscribe(s => s.phase, playSound)`), без да пипаш машината, React или Pixi.

#### Кръгът се затваря

Pixi реагира на `phase: 'stopping'`, анимира спирането и **когато свърши**, праща ново събитие. Това е стрелката обратно към началото:

```
SpinButton ──SPIN──▶ machine ──set(spinning)──▶ store ──▶ Pixi върти, React показва STOP
                        ▲
server отговаря ──SERVER_RESULT──▶ machine ──set(stopping)──▶ store ──▶ Pixi спира барабаните
                        ▲                                                       │
                        └──────────────── REELS_STOPPED ◀───────────────────────┘
                     machine ──set(showWins, balance)──▶ store ──▶ Pixi показва линиите, React брои баланса
                        ▲                                                       │
                        └──────────────── WINS_SHOWN ◀──────────────────────────┘
                     machine ──set(idle)──▶ store ──▶ React: бутонът пак е SPIN
```

Един рунд прави кръга **четири пъти**. Всеки път стрелките са в една и съща посока.

#### Защо в една посока

Ако Pixi можеше да пише директно (`store.setState({ phase: 'showWins' })`), а React също, щеше да има три места, които решават. Тогава въпросът „защо балансът е грешен?“ има три възможни отговора.

С една посока:
- **Всяка промяна има един източник.** Ако нещо е грешно в store-а, грешката е в машината.
- **Логът е пълна история.** `[fsm] idle --SPIN--> spinning`, `[fsm] spinning --SERVER_RESULT--> stopping`… Това е всичко, което се е случило, по ред.
- **Машината се тества без браузър.** В `machine.test.ts` пращаш събития и проверяваш store-а, без React и без Pixi.

### 1.5 Таблицата с преходи

„Таблицата“ е обектът `transitions` в [machine.ts](../src/core/machine.ts). Това е **таблица на преходите** (state transition table): за всяка фаза описва кои събития приема и какво прави с тях.

В кода е обект от обекти:

```ts
const transitions: Transitions = {
  idle: {
    SET_BET:   ({ bet }) => { ... },
    SPIN:      () => startRound(),
    SHOW_HELP: () => set({ phase: 'help-page' }),
  },
  spinning: {
    SPIN:          () => set({ skipRequested: true }),
    SERVER_RESULT: ({ result }) => set({ phase: 'stopping', result }),
    SERVER_ERROR:  ({ message }) => { ... },
  },
  stopping: {
    SPIN:          () => set({ skipRequested: true }),
    REELS_STOPPED: () => { ... },
  },
  // ...
};
```

Ако я начертаеш като истинска таблица (**редове = фази, колони = събития**), изглежда така:

| фаза ↓ / събитие → | `SPIN` | `SET_BET` | `SERVER_RESULT` | `REELS_STOPPED` | `WINS_SHOWN` | `FS_INTRO_DONE` |
|---|---|---|---|---|---|---|
| **loading** | — | — | — | — | — | — |
| **idle** | → spinning | сменя залога | — | — | — | — |
| **spinning** | skip флаг | — | → stopping | — | — | — |
| **stopping** | skip флаг | — | — | → showWins / idle | — | — |
| **showWins** | skip флаг | — | — | — | → idle / fsIntro / spin | — |
| **fsIntro** | skip флаг | — | — | — | — | → spinning |

`—` значи, че в обекта няма такъв ключ, и събитието се **игнорира**. Затова `SET_BET` по време на spin не прави нищо, без нито един `if`. Защитата идва от самата форма на таблицата.

Едно и също събитие прави различни неща в различните фази. `SPIN` в `idle` започва рунд, в `spinning`/`stopping`/`showWins` значи „побързай“, а в `loading` се игнорира. Затова бутонът винаги праща едно и също, а сменя само иконата.

#### Как се чете от `dispatch`

```ts
function dispatch(event) {
  const phase = get().phase;
  const handler = always[event.type] ?? transitions[phase][event.type];
  //                                    └── ред ──┘└──── колона ────┘   → клетката
  if (!handler) { log(`[fsm] ${phase}: ignored ${event.type}`); return; }
  handler(event);
  log(`[fsm] ${phase} --${event.type}--> ${get().phase}`);
}
```

Това е просто търсене на клетка по ред и колона. Ако клетката е празна, нищо не се случва. `always` е отделен „ред“ за събития, валидни във всяка фаза (например `TOGGLE_TURBO`).

**Честа грешка:** събитието се слага във фазата, **от която** тръгваш, а не в тази, **в която** отиваш. `SHOW_HELP` трябва да е в `idle`. Ако го сложиш в `'help-page'`, никога няма да се изпълни, защото за да стигнеш до там, вече трябва да си в `help-page`. Логът го казва директно: `[fsm] idle: ignored SHOW_HELP`.

#### Защо таблица, а не `switch` или `if`

Ако същото се напише с `if`-ове, изглежда така:

```ts
if (event.type === 'SPIN') {
  if (phase === 'idle') startRound();
  else if (phase === 'spinning' || phase === 'stopping' || ...) set({ skipRequested: true });
} else if (event.type === 'SET_BET') {
  if (phase === 'idle') ...
}
```

Проблемът е, че логиката за една фаза е разпръсната по целия файл. Таблицата е подредена **по фаза**. Когато питаш „какво може да стане, докато барабаните спират?“, гледаш само `stopping: { ... }`.

TypeScript също помага. Типът `Transitions = { [P in Phase]: Handlers }` изисква ред за **всяка** фаза. Ако добавиш нова фаза в `Phase` и забравиш ред в таблицата, кодът не се компилира. Компилаторът те кара да решиш какво става в нея.

Таблицата е сърцето на машината. Всичко останало (`startRound`, `afterRound`, `dispatch`) са помощници, които таблицата вика.

---

## Част 2. Стъпка по стъпка

### Стъпка 1: Scaffold

**Какво:** празен проект с Vite, React 19, TypeScript, PixiJS v8, Zustand, GSAP и Vitest.

**Ключови файлове:** [package.json](../package.json), [tsconfig.json](../tsconfig.json), [vite.config.ts](../vite.config.ts), [index.html](../index.html).

**Защо така:**
- `tsconfig`: `strict: true` хваща най-много грешки. `moduleResolution: "bundler"` казва на TS, че импортите ги разрешава Vite. `noEmit`, защото кодът го компилира Vite, а `tsc` само проверява типовете (`npm run build` = `tsc --noEmit && vite build`).
- Папките `core/ services/ view/ ui/` **са** архитектурата. Още преди да има код, структурата казва кое къде живее.

---

### Стъпка 2: Config и „сървър“

**Какво:** описанието на играта като данни и fake сървър, който връща предварително зададени резултати.

#### Договорът: [types.ts](../src/core/types.ts)

Най-важният тип в цялата игра е **`SpinResult`**, тоест това, което сървърът връща след spin:

```ts
interface SpinResult {
  stops: number[];        // за всеки барабан: индекс в лентата на символа на горния ред
  wins: LineWin[];        // печелившите линии (сметнати от сървъра)
  totalWin: number;
  balance: number;        // балансът СЛЕД залога и печалбата
  scatter: {...} | null;  // стъпка 13
  freeSpins: {...} | null;// стъпка 13
}
```

Сървърът **не** праща „кои символи излязоха“, а само `stops`, тоест индекси в лентите. Лентите клиентът ги има в config-а и сам ги нарежда. Така работят истинските сървъри: отговорът е малък, а клиентът не може да „измисли“ резултат.

#### Играта е данни: [config.ts](../src/core/config.ts)

```ts
reelStrips: [ ['Q','SEVEN','K',...], ... ],  // 5 ленти
paylines:   [ [1,1,1,1,1], [0,0,0,0,0], ... ],// ред за всеки барабан
paytable:   { SEVEN: {3:10, 4:30, 5:100}, ... },
bets:       [1, 2, 5, 10],
initialStops: [3, 4, 1, 2, 6],               // началният екран
scatter:    { symbol: 'STAR', minCount: 3, freeSpins: 3 },
```

Кодът никъде не знае за SEVEN или BELL, а само чете config-а. Друга игра значи друг config. Това е семето на „config-driven engine“.

#### stops → символи: [grid.ts](../src/core/grid.ts)

```ts
visibleSymbols(strips, stops, rows) // → grid[reel][row]
```
Прави wrap-around в края на лентата. Ползват я **и двете страни**: сървърът, за да смята печалби, и view-то, за да знае какво да нарисува. Затова е в `core/`.

#### Сметката на печалбите: [evaluateWins.ts](../src/services/fakeServer/evaluateWins.ts)

**Нарочно е в `services/`, а не в `core/`.** Клиентът никога не смята печалби. В истинска игра този файл живее на сървъра. Алгоритъмът е прост: за всяка линия се броят поредните еднакви символи от първия барабан надясно, а 3 или повече е печалба `bet × paytable[symbol][count]`.

#### Сървърът: [fakeServer.ts](../src/services/fakeServer/fakeServer.ts)

- Имплементира интерфейса `GameServer` (`init()`, `spin(bet)`). Останалата част от играта вижда **само интерфейса**.
- **Балансът живее в сървъра.** Клиентът получава новия баланс в отговора.
- Валидира: `INVALID_BET`, `INSUFFICIENT_FUNDS`.
- `latencyMs: 400` симулира мрежа.

#### Детерминизъм: [scenarios.ts](../src/services/fakeServer/scenarios.ts)

„Файлът с хардкоднатите стойности“: списък от stops, които сървърът връща подред и в кръг (загуба, Q x3, тригер на free spins, загуба, 5×SEVEN, загуба, две линии). При разработка винаги знаеш какво идва. В студиата същото се прави с „forced outcomes“ и debug менюта.

---

### Стъпка 3: Store

**Какво:** едно място за данните, което всички слоеве могат да четат.

#### [store.ts](../src/core/store.ts)

```ts
interface GameState {
  phase; loadProgress; balance; bet; result; error;
  skipRequested; turbo; freeSpins;
}
createStore<GameState>()(subscribeWithSelector(() => ({ ...defaults })));
```

**Store-ът е само данни.** В него няма `spin()` или `setBet()`. В повечето Zustand примери actions-ите стоят в store-а. Тук решенията ги взима машината, а store-ът е само таблото, на което се записват.

**Защо `zustand/vanilla`:** обикновеният `create()` е React hook. `createStore()` е обикновен JS обект, който всеки слой ползва по свой начин:

| Кой | Как |
|---|---|
| React | `useStore(store, selector)`: ре-рендер само при промяна на парчето |
| Pixi | `store.subscribe(s => s.phase, (phase, prev) => ...)` |
| Машината | `getState()` / `setState()` |

**`subscribeWithSelector`** позволява абонамент за **едно парче** и подава `(нова, стара)` стойност. Pixi го ползва, за да реагира само на смяна на фазата.

#### [GameContext.tsx](../src/ui/GameContext.tsx)

Store-ът **не е глобален singleton**. Създава се в `main.tsx` и се подава през Context:

```ts
useGame(s => s.balance)   // чете ЕДНО парче
useSend()                 // връща machine.send
useGameServices()         // суровите store и machine; само за GameCanvas
```

> **Капан:** `useGame(s => ({ a: s.a, b: s.b }))` връща нов обект при всяко извикване. Zustand решава, че нещо се е променило, и получаваш безкраен цикъл от ре-рендери. Ползвай отделни селектори или `useShallow`.

#### [main.tsx](../src/main.tsx): composition root

Единственото място, където се **създават** частите и се свързват. Всички останали файлове получават зависимостите си отвън. Това е dependency injection без библиотека.

---

### Стъпка 4: State machine

**Какво:** логиката на рунда в чист TS.

#### [machine.ts](../src/core/machine.ts): таблица с преходи

```ts
const transitions = {
  loading:  { LOAD_PROGRESS, ASSETS_LOADED, ASSETS_FAILED, SERVER_READY, SERVER_ERROR },
  idle:     { SET_BET, SPIN },
  spinning: { SPIN, SERVER_RESULT, SERVER_ERROR },
  stopping: { SPIN, REELS_STOPPED },
  showWins: { SPIN, WINS_SHOWN },
  fsIntro:  { SPIN, FS_INTRO_DONE },
  fsOutro:  { SPIN, FS_OUTRO_DONE },
};
```

`dispatch` прави едно нещо:
```ts
const handler = always[event.type] ?? transitions[phase][event.type];
if (!handler) return; // събитието не е за тази фаза → игнорира се
handler(event);
```

**Затова в кода няма `if (phase === ...)` за защита.** Двоен клик на SPIN, `SET_BET` по време на въртене или `REELS_STOPPED` в `idle` не чупят нищо, защото таблицата няма ред за тях. С Phaser вероятно си виждал флагове `isSpinning`, `canSpin` и `isShowingWins`, които се разминават. Тук има **една** променлива (`phase`), а таблицата решава всичко останало.

#### Отговорът на сървъра също е събитие

```ts
server.spin(bet).then(
  result => dispatch({ type: 'SERVER_RESULT', result }),
  err    => dispatch({ type: 'SERVER_ERROR', message }),
);
```
Отговорът не пише в store-а директно, а минава през таблицата. Приема се **само в `spinning`**, така че остарял отговор се игнорира автоматично. Това са `InternalEvent`. Отвън (`send`) не могат да се пратят, защото TypeScript не позволява.

#### Кога се сменя балансът

| Момент | Показан баланс | Защо |
|---|---|---|
| SPIN | `balance - bet` | играчът вижда веднага, че е платил |
| докато се върти | `balance - bet` | резултатът не се издава преди барабаните да спрат |
| REELS_STOPPED | `result.balance` | сега вече се показва печалбата |
| SERVER_ERROR | залогът се връща | rollback |

Сървърът изпраща новия баланс веднага, но **клиентът решава кога да го покаже**.

#### Dependency inversion

Интерфейсът `GameServer` е в `core/types.ts`, а не в `services/`. Иначе core щеше да зависи от конкретна имплементация. Сега core казва „ето какво ми трябва“, services казва „ето как го правя“, а `main.tsx` ги свързва. Истински `ApiClient` би бил друга имплементация на същия интерфейс, без промяна в core.

---

### Стъпка 5: Pixi и мостът

**Какво:** Pixi `Application` и мястото, където React му дава `<div>`.

#### [GameCanvas.tsx](../src/GameCanvas.tsx): целият мост

```tsx
useEffect(() => {
  const game = new SlotGame({ store, send: machine.send });
  game.init(ref.current!).catch(err => console.error(...));
  return () => game.destroy();
}, [store, machine]);
return <div ref={ref} className="game-canvas" />;
```
React дава празен `<div>` и казва кога да се създаде и унищожи играта. **Не** подава props при всеки render и **не** вика методи на `SlotGame` после.

#### [SlotGame.ts](../src/view/SlotGame.ts): входната точка на Pixi

Обикновен клас с `init(container)` и `destroy()`. Получава `store` и `send` веднъж и оттам живее сам.

**Как Pixi слуша:**
```ts
store.subscribe(s => s.phase, (phase, prev) => this.onPhase(phase, prev), { fireImmediately: true });
store.subscribe(s => s.skipRequested, r => r && this.onSkipRequested());
store.subscribe(s => s.freeSpins !== null, inFree => { /* рамка и заглавие */ });
```
Pixi реагира на **фазата**, а не на бутони. Не знае кой е натиснал SPIN: мишка, Space или (в бъдеще) autoplay.

**Как Pixi говори:** само `this.deps.send({ type: 'REELS_STOPPED' })`.

#### Капанът със StrictMode

В dev React нарочно прави `mount → unmount → mount`. `app.init()` е асинхронен, затова:
```
effect #1: A.init() започва (await…)
cleanup:   A.destroy()   ← init на A още не е свършил!
effect #2: B.init()
           …A.init() свършва → закача ВТОРИ canvas
```
Решението: **след всеки `await` проверявай дали междувременно не са те унищожили.**
```ts
await this.app.init({...});
if (this.destroyed) { this.app.destroy(true); return; }
```

#### `destroy()`: каквото си закачил, го откачаш

Абонаментите за store-а, `ResizeObserver`, Pixi app-ът, а в `Reel` и `WinPresenter` и GSAP анимациите. Ако остане абонамент, унищожен `SlotGame` продължава да реагира и да праща събития. Затова навсякъде е `if (!this.destroyed) send(...)`.

---

### Стъпка 6: Барабаните (статично)

**Какво:** структурата на барабана, без въртене.

#### Барабанът е едно число

`Reel` няма „списък символи, които се движат“. Има **`reelPosition`**: позиция в лентата.

| `reelPosition` | Значи |
|---|---|
| `3` | символ 3 от лентата е на горния ред (стои) |
| `2.25` | между символ 2 и 3: изместено с ¼ клетка (върти се) |
| `-0.5` | същото, в другата посока през началото на лентата |

Сетерът вика `redraw()`, който подрежда символите. Последиците са огромни: **въртенето е tween на едно число**, а **спирането на резултат е да завършиш на правилното число**.

#### [reelMath.ts](../src/view/helpers/reelMath.ts)

```ts
reelWindow(stripLength, position, rows) // → [{ stripIndex, y }] за rows+2 слота
mod(n, m)                               // винаги положителен: mod(-1,10) === 9
```
Чиста математика без Pixi. `mod` съществува, защото в JS `-1 % 10 === -1`.

#### [Reel.ts](../src/view/Reel.ts): рециклиране

Лентата има 10–11 символа, но барабанът държи само **`rows + 2 = 5`** `SymbolView`-а:
```
[буфер]  ← скрит от маската
[ред 0]
[ред 1]  ← маската показва само тези
[ред 2]
[буфер]  ← скрит от маската
```
Когато символ излезе отдолу, **същият обект** се появява отгоре с нов символ. Нула алокации по време на spin: това е pooling в най-добрата му форма. Маската (`Graphics` правоъгълник) изрязва буферите.

#### [SymbolView.ts](../src/view/SymbolView.ts)

```ts
setSymbol(id) {
  if (id === this.current) return; // вика се ~60 пъти/сек за всеки слот
  ...
}
```
Pivot-ът е в центъра, за да може `scale` при анимацията на печалби да е около средата.

#### [ReelSet.ts](../src/view/ReelSet.ts): фасада

`SlotGame` не говори с отделните `Reel`-ове, а с `ReelSet`: `spin()`, `stopAt()`, `quickStop()`, `showStops()`, `symbolAt()`, `visibleSymbols()`.

> **Капан:** когато наследяваш Pixi `Container`, не ползвай имена като `position`, `label`, `scale`, `x`, `y`, `children` или такива с `_`. Първата версия имаше `_position` и `label`, които засенчваха вътрешни полета на Pixi. TypeScript го хвана; в JS щеше да мине тихо.

---

### Стъпка 7: Въртене и спиране с GSAP

**Какво:** барабаните тръгват, въртят се, докато чакат сървъра, и кацат **точно** на резултата.

#### Безкрайно въртене без ticker

```ts
tl.to(this, { reelPosition: `+=${t.windUp}`, ... });                        // дръпване нагоре
tl.to(this, { reelPosition: `-=${len}`, ease: 'none', repeat: -1 });        // вечно
```
Tween-ът върти една обиколка на лентата и се повтаря. При повторението позицията скача с `+len`, но `mod(pos, len)` е същият, така че **скокът е невидим**. Няма `update(dt)` и няма ръчна сметка.

#### Кацане на резултата: `stopTarget`

```ts
stopTarget(current, stop, stripLength, minTravel)
// най-голямото t ≤ current − minTravel, такова че mod(t, len) === stop
```
`minTravel` гарантира, че барабанът изминава поне няколко клетки. Иначе символите на резултата щяха да „изскочат“ на място, вместо да слязат отгоре.

После спирането е две анимации:
```
from ──(линейно, същата скорост)──▶ target − bounce ──(power2.out)──▶ target
```
Продължителността е `разстояние / скорост`, затова скоростта не прескача в момента на спиране. Накрая позицията се нормализира до `stop`.

#### Целта се смята в момента на спиране

`stopAt(stop, delay)` изчаква `delay` (барабаните спират един след друг), докато продължава да се върти, и **чак тогава** взима текущата позиция. Сметната предварително, целта вече би била зад барабана.

#### Оркестрация в `ReelSet`

- старт: барабан `i` тръгва след `i × startStagger`;
- стоп: барабан `i` спира след `i × stopStagger`, а `Promise.all` чака всички;
- `minSpinTime`: ако сървърът отговори за 20 ms, барабаните пак се въртят поне толкова. Това е решение на **презентацията**, затова е във view-то, а не в машината.

#### [reelTiming.ts](../src/view/helpers/reelTiming.ts): усещането е config

Скорост, stagger, bounce, minTravel: всички „магически числа“ са на едно място, в именувани набори (`NORMAL_TIMING`, `TURBO_TIMING`, `QUICK_STOP_TIMING`).

#### Животът на анимацията

- Всеки `Reel` има **най-много едно** активно движение (`motion`). `setMotion()` убива старото, преди да пусне новото, така че два tween-а никога не се борят за `reelPosition`.
- `pending` е изчакването преди спиране; пази се отделно, за да може да се убие.
- `override destroy()` убива всичко. Иначе GSAP продължава да вика сетера на унищожен обект.

---

### Стъпка 8: React HUD

**Какво:** баланс, печалба, залог, бутон SPIN.

#### Всеки компонент се абонира сам

[Hud.tsx](../src/ui/hud/Hud.tsx) **не** чете store-а и **не** подава props. Всеки компонент има свой селектор. При смяна на баланса се ре-рендерира само `Balance`.

#### Селекторът връща примитив

```ts
useGame(s => s.phase === 'idle')                  // boolean, не цялата фаза
useGame(modeOf)                                   // 'spin' | 'stop' | 'skip' | 'wait'
```
Zustand сравнява резултата с `Object.is`. Ако е същият, компонентът не се пипа. Бутон, който се интересува само от „idle ли сме“, се ре-рендерира 2 пъти на рунд, а не при всяка смяна на фаза.

#### [AnimatedNumber.tsx](../src/ui/hud/AnimatedNumber.tsx): 60 FPS без React

```tsx
// React рендерира ПРАЗЕН <span> и никога не пише текста в него
useLayoutEffect(() => { ref.current.textContent = formatMoney(shown.current.n) }, []);
useEffect(() => {
  gsap.to(shown.current, { n: value, onUpdate: () => el.textContent = formatMoney(shown.current.n) });
}, [value]);
return <span ref={ref} />;
```
- React се ре-рендерира **веднъж**, когато `value` се смени.
- GSAP пише междинните стойности **директно в DOM-а**.
- React **не пише** текста. Ако рендерираше `{formatMoney(value)}`, при всяка нова стойност DOM-ът първо щеше да покаже крайната сума и чак после да брои от старата (мигане).

Това е целият модел React + Pixi в малък мащаб: **React дава контейнера, а съдържанието на всеки кадър е наше.**

Намалението (залогът) се показва веднага, а увеличението се брои, само ако е поискано (`animate`):
- [Balance.tsx](../src/ui/hud/Balance.tsx) брои само когато балансът се е вдигнал **заедно** с влизане в `showWins`. Машината ги сменя в един `set`, така че това означава печалба. Зареждането и връщането на залог се показват веднага.
- [WinDisplay.tsx](../src/ui/hud/WinDisplay.tsx) държи `AnimatedNumber` **монтиран и при 0** (само скрит). Ако го демонтираше, при следваща печалба той щеше да се монтира наново вече с крайната стойност и нямаше да има от какво да брои.

#### `disabled` е UX, не защита

`disabled` казва на играча „сега не може“. Защитата е машината. Ако някой махне `disabled` от DevTools, `SPIN` извън правилната фаза пак се игнорира.

#### Hotkey-ят е в UI-а

Space → `send({ type: 'SPIN' })` в [SpinButton.tsx](../src/ui/hud/SpinButton.tsx). `e.preventDefault()`, защото иначе Space „натиска“ и фокусирания бутон.

#### Кодове в core, текстове в UI

Машината пише `error: 'INSUFFICIENT_FUNDS'`, а [ErrorMessage.tsx](../src/ui/hud/ErrorMessage.tsx) го превежда. Core никога не съдържа текст за играча.

---

### Стъпка 9: WinPresenter

**Какво:** показването на печалбите като опашка от анимации.

#### Опашката е GSAP timeline

```ts
const tl = gsap.timeline({ onComplete: resolve });
addScatterStep(tl, scatters);          // ако има тригер
addAllWinsStep(tl, wins);              // всички линии заедно
wins.forEach(w => addLineStep(tl, w)); // линия по линия
```
Всяка стъпка добавя `tl.call()` (моментна промяна: затъмняване, линия, сума), `tl.to(scale)` (пулс) и пауза.

**Защо timeline, а не верига от `await`:**
- **skip** е `tl.progress(1)`: прескача до края и вика `onComplete`;
- **turbo** е `tl.timeScale(2)`;
- **убиване** е `tl.kill()`. С `await` трябва флаг „отменено ли е“ след всяка стъпка.

#### `present` и `loop`

| | `present()` | `loop()` |
|---|---|---|
| Кога | фаза `showWins` | след `WINS_SHOWN`, ако машината е в `idle` |
| Край | Promise → `WINS_SHOWN` | никога (`repeat: -1`) |
| Спира | — | `clear()` при следващ spin |

**Рундът свършва преди анимацията да спре.** Машината е в `idle` и играчът може да завърти, а линиите още се въртят като козметика.

#### `WinPresenter` не знае за store-а

`SlotGame` му казва какво да покаже и чака Promise-а. `Reel`, `ReelSet`, `WinPresenter` и `FreeSpinsBanner` са „тъпи“ компоненти с Promise-и. Само `SlotGame` говори с играта.

#### `clear()` е важен

Убива timeline-а и пулсиращите tween-ове и връща символите на `alpha = 1`, `scale = 1`. Без това, ако играчът завърти по средата на пулс, някой символ ще остане с размер 1.07.

---

### Стъпка 10: Quick stop, skip, turbo

**Какво:** играчът може да побърза.

#### Машината записва намерение, view-то решава как

В машината има само:
```ts
spinning: { SPIN: () => set({ skipRequested: true }) }
stopping: { SPIN: () => set({ skipRequested: true }) }
showWins: { SPIN: () => set({ skipRequested: true }) }
fsIntro / fsOutro: същото
```
Машината **не знае** какво е бърз стоп или skip. Знае само „играчът иска да побърза“. View-то решава:

| Фаза | `SlotGame.onSkipRequested()` |
|---|---|
| `spinning` | нищо засега; резултатът го няма |
| `stopping` | `reelSet.quickStop()` |
| `showWins` | `winPresenter.skip()` |
| `fsIntro` / `fsOutro` | `banner.skip()` |

И във всички случаи view-то **само** съобщава, когато е готово. Машината не прави прехода сама. Това е моделът навсякъде: **машината казва какво, view-то казва кога е свършило.**

#### Натискане преди да има резултат

Флагът чака в store-а. Когато дойде резултатът, `onPhase('stopping')` го вижда и вика `quickStop()` веднага след `stopAt()`.

#### Бърз стоп ≠ skip на печалбите

`REELS_STOPPED` нулира `skipRequested`. Иначе натиснат STOP по време на въртене щеше да прескочи и печалбите, и играчът нямаше да види, че е спечелил. Същото важи при влизане в `fsIntro`, `fsOutro` и `idle`.

#### `Reel.slam()`: един Promise, два пътя

`Reel` пази заявката за спиране (`request`). При `slam()`:
- ако барабанът още **чака реда си** → изчакването се убива и спира веднага с `QUICK_STOP_TIMING`;
- ако **вече спира** → `motion.timeScale(3)`.

И в двата случая се изпълнява **същият** `resolve`. Който чака Promise-а, не разбира разликата.

#### Turbo е данни

`timingFor(turbo)` връща друг набор числа, а `winSpeedFor(turbo)` друг `timeScale`. В `Reel` няма `if (turbo)`. `TOGGLE_TURBO` е в таблицата `always`, защото важи във всяка фаза.

#### Бутонът праща едно и също

[SpinButton.tsx](../src/ui/hud/SpinButton.tsx) показва ⟳, ■, » или … според `modeOf(state)`, но **винаги праща `SPIN`**.

---

### Стъпка 11: Responsive

**Какво:** portrait и landscape, на desktop и телефон.

#### Два слоя, които не се координират

| Слой | Как се адаптира |
|---|---|
| Pixi | две дизайн резолюции, мащаб с letterbox, пренареждане при смяна на ориентацията |
| React HUD | CSS media queries: един ред, два реда (portrait), компактен (нисък landscape) |

HUD-ът сменя височината си чрез CSS, контейнерът на canvas-а се свива, а Pixi го забелязва. Никой не вика никого.

#### [responsive.ts](../src/view/constants/responsive.ts)

```ts
DESIGNS = { landscape: 1280×720, portrait: 840×1400 }
orientationOf(w, h)             // 'portrait' | 'landscape'
fitDesign(w, h, design)         // { scale, x, y }
sceneLayout(orientation)        // къде са машината и заглавието
```

#### Мащаб ≠ подредба

В `SlotGame.resizeTo()`:
1. **подредбата** се сменя само при смяна на ориентацията: местят се `machine` и `title`;
2. **мащабът** се сменя при всяка промяна на размера: `root.scale` и `root.position`.

Само с мащабиране portrait на телефон би бил малка landscape картинка с огромни ивици.

#### Контейнер `machine`

Рамката, барабаните, `WinPresenter` и банерът са в един `Container` с локални координати. При смяна на ориентацията се мести само той.

#### `ResizeObserver` вместо `resizeTo`

`app.init({ resizeTo })` слуша само `window.resize`. Нашият контейнер обаче може да смени размера си и без това (HUD-ът минава на два реда). `ResizeObserver` следи самия елемент.

#### Мобилни детайли в CSS ([styles.css](../src/styles.css))

`100dvh` (адресната лента на мобилни), `viewport-fit=cover` + `env(safe-area-inset-bottom)` (home индикаторът на iPhone), `touch-action: manipulation` (без zoom при двоен тап), `overscroll-behavior: none`.

---

### Стъпка 12: Assets и зареждане

**Какво:** SVG символи, Pixi manifest, фаза `loading` и preloader.

#### [assets.ts](../src/view/constants/assets.ts): manifest и bundles

```ts
import sevenUrl from '../assets/symbols/seven.svg';  // Vite → URL с хеш
const manifest = { bundles: [{ name: 'symbols', assets: [{ alias: 'symbol:SEVEN', src: sevenUrl }, ...] }] };
```
- **Manifest:** всички assets на едно място, с alias-и. Кодът никога не ползва URL-и директно.
- **Bundle:** група, която се зарежда заедно. В истинска игра стартовият bundle е минимален, а `bigwin` и `freespins` се зареждат на заден план. Това е основната печалба: по-бърз първи екран.
- `Assets.init()` може да се извика **само веднъж**, а StrictMode създава `SlotGame` два пъти: `initOnce ??= Assets.init(...)`.

**Assets в `src/`, а не в `public/`:** Vite слага хеш в името (cache busting), а липсващ файл е грешка при build, не 404 в продукция. Малките файлове се вграждат директно в JS-а.

#### Фаза `loading`: чака две независими неща

```
SERVER_READY ─┐
              ├──▶ idle   (в какъвто и ред да дойдат)
ASSETS_LOADED ┘
```
Флаговете `assetsReady` и `serverReady` са в closure-а на машината, **не** в store-а. Никой друг няма нужда да ги чете. В store-а е само това, което някой показва.

Едно и също събитие има различно значение по фази. `SERVER_ERROR` в `loading` само записва грешката, а в `spinning` връща залога и минава в `idle`.

Ако зареждането на assets се провали, `SlotGame` праща `ASSETS_FAILED`, машината записва грешката, а preloader-ът я показва.

#### Прогресът минава през машината

```
Pixi ──LOAD_PROGRESS──▶ machine ──setState──▶ store ──useGame──▶ Preloader
```
Защо Pixi не пише директно в store-а? Защото **само машината пише в store-а**. Едно изключение „само за прогреса“ води до следващото. Освен това машината приема `LOAD_PROGRESS` само в `loading`.

#### `SymbolView`: смяната е локална

`Graphics + Text` → `Sprite`. `setSymbol()` сменя `sprite.texture`. **Нищо друго не се промени**, защото символът беше капсулиран от стъпка 6.

#### [Preloader.tsx](../src/ui/Preloader.tsx)

Остава в DOM-а и само избледнява (`opacity: 0`, `pointer-events: none`). Canvas-ът отдолу вече се рисува, така че fade-out-ът разкрива готова сцена.

---

### Стъпка 13: Free spins

**Какво:** 3 звезди (scatter) където и да е → 3 безплатни завъртания, които вървят сами.

#### Сървърът решава всичко

[fakeServer.ts](../src/services/fakeServer/fakeServer.ts) пази сесията: колко остават, със какъв залог и колко е спечелено. Отговорът има:
```ts
scatter:   { positions, awarded } | null           // тригер или ретригер в ТОЗИ spin
freeSpins: { remaining, total, totalWin } | null   // състоянието СЛЕД този spin
```
Клиентът **не брои** сам: машината копира `freeSpins` от отговора. По време на free spins сървърът игнорира залога от клиента и ползва залога от тригера. Отделна поредица `freeSpinScenarios` дава резултатите им.

#### Типовете пазят от грешки

```ts
type LineSymbol = Exclude<SymbolId, 'STAR'>;
paytable: Record<LineSymbol, Payout>;   // STAR не може да влезе в paytable
```
`evaluateWins` изрично пропуска линии, които започват със scatter. Звездата е добавена **в края** на лентите, така че индексите на старите сценарии не се местят.

#### Машината: две функции и две фази

```
                              ┌─ няма тригер ───────────────▶ idle
REELS_STOPPED / WINS_SHOWN ─▶ afterRound() ─┼─ тригер ────────────────────▶ fsIntro ─FS_INTRO_DONE─▶ startRound()
                              ├─ free spins, остават още ───▶ startRound()  (автоматично)
                              └─ free spins, последният ────▶ fsOutro ─FS_OUTRO_DONE─▶ idle
```
- **`startRound()`**: една функция за бутона и за автоматичните spin-ове. Free spin просто не маха залог.
- **`afterRound(reveal)`**: **едно** място, което решава „накъде след рунда“. `reveal` (новият баланс и free spins) се записва **в същия `set`** като новата фаза.

Free spins са **режим** (`freeSpins !== null` в store-а), а не отделни фази: `spinning`, `stopping` и `showWins` са същите. Различно е само какво става след рунда.

#### Същите модели, нови места

- `skipRequested` в `fsIntro`/`fsOutro` → `banner.skip()` (стъпка 10);
- [FreeSpinsBanner.ts](../src/view/FreeSpinsBanner.ts): timeline + Promise + `skip()` (стъпка 9);
- `FS_INTRO_DONE`, `FS_OUTRO_DONE`: view-то казва „готово“ (стъпка 5);
- рамката и заглавието следят отделен абонамент `s.freeSpins !== null` (режим, а не фаза);
- [Hud.tsx](../src/ui/hud/Hud.tsx): `BetOrFreeSpins` показва брояча на мястото на залога.

#### Детайли в HUD-а

- [freeSpinNumber.ts](../src/ui/hud/freeSpinNumber.ts): номерът „2 / 3“ зависи от фазата, защото `remaining` се обновява при `REELS_STOPPED`. Преди това (intro, spinning, stopping) текущият spin още не е отброен.
- [WinDisplay.tsx](../src/ui/hud/WinDisplay.tsx): по време на free spins показва **натрупаната** сума. След outro-то машината изчиства `result`, за да не се покаже последният free spin като „печалба от рунда“.

---

## Част 3. Един рунд от начало докрай

Ето какво става при натискане на SPIN в печеливш рунд. В скоби е файлът.

| # | Кой | Какво |
|---|---|---|
| 1 | React | `SpinButton` → `send({ type: 'SPIN' })` ([SpinButton.tsx](../src/ui/hud/SpinButton.tsx)) |
| 2 | Машината | `idle.SPIN` → `startRound()`: `phase: 'spinning'`, `balance − bet`, вика `server.spin(bet)` ([machine.ts](../src/core/machine.ts)) |
| 3 | React | `Balance` показва новия баланс веднага; `SpinButton` става ■ |
| 4 | Pixi | абонаментът за `phase` → `onPhase('spinning')` → `winPresenter.clear()`, `reelSet.spin()` ([SlotGame.ts](../src/view/SlotGame.ts)) |
| 5 | Сървърът | след ~400 ms връща `SpinResult` ([fakeServer.ts](../src/services/fakeServer/fakeServer.ts)) |
| 6 | Машината | `SERVER_RESULT` (само в `spinning`) → `phase: 'stopping'`, `result` |
| 7 | Pixi | `onPhase('stopping')` → `reelSet.stopAt(result.stops)`; всеки барабан смята `stopTarget` и кацва ([Reel.ts](../src/view/Reel.ts)) |
| 8 | Pixi | когато и последният спре → `send({ type: 'REELS_STOPPED' })` |
| 9 | Машината | `stopping.REELS_STOPPED` → в **един** `set`: `balance: result.balance`, `phase: 'showWins'` |
| 10 | React | `Balance` брои нагоре (увеличение + `showWins`); `WinDisplay` брои печалбата |
| 11 | Pixi | `onPhase('showWins')` → `winPresenter.present(wins)` ([WinPresenter.ts](../src/view/WinPresenter.ts)) |
| 12 | Pixi | timeline-ът свършва → `send({ type: 'WINS_SHOWN' })` |
| 13 | Машината | `showWins.WINS_SHOWN` → `afterRound()` → `phase: 'idle'` |
| 14 | Pixi | машината е в `idle` → `winPresenter.loop(wins)` |

**Ако играчът натисне SPIN на стъпка 7:** машината записва `skipRequested: true`, Pixi вика `reelSet.quickStop()` и същият Promise се изпълнява по-рано. От стъпка 8 нататък всичко е същото.

**Ако сървърът върне грешка на стъпка 5:** машината (`spinning.SERVER_ERROR`) връща залога и минава в `idle` с `error`. Pixi вижда `spinning → idle` и спира барабаните на последните показани stops. React показва грешката. В браузъра може да се види с `?failSpin=1`.

**Ако резултатът е тригер за free spins:** на стъпка 13 `afterRound` вижда `result.freeSpins` и отива в `fsIntro`. Pixi показва банера и праща `FS_INTRO_DONE`, а машината вика `startRound()` сама. Всеки следващ рунд минава през стъпки 4–13 без клик, докато `remaining` не стане 0. Тогава идват `fsOutro`, `FS_OUTRO_DONE` и `idle`.

---

## Част 4. Моделите на едно място

| Модел | Къде | Защо |
|---|---|---|
| Таблица с преходи по фази | `machine.ts` | невалидни събития се игнорират без `if`-ове |
| Само машината пише в store-а | навсякъде | едно място за решения, лесно за следене |
| Store-ът е само данни | `store.ts` | разделя „какво е“ от „какво може да стане“ |
| Тесни селектори, които връщат примитиви | `ui/hud/*` | минимум ре-рендери |
| Машината казва какво, view-то казва кога е свършило | `SlotGame.onPhase` | анимациите не са в core, а core не чака таймери |
| Намерение в store-а (`skipRequested`) | `machine.ts`, `SlotGame.ts` | машината не знае за анимации |
| Анимация = timeline + Promise + `skip()` | `Reel`, `WinPresenter`, `FreeSpinsBanner` | skip, turbo и kill са по един ред |
| Едно число движи барабана | `Reel.reelPosition` | въртене и кацане са tween до число |
| Рециклиране вместо създаване | `Reel` | нула алокации по време на spin |
| Чиста математика извън Pixi | `reelMath`, `winMath`, `responsive` | тества се без браузър |
| Набори от числа вместо `if` | `reelTiming.ts` | turbo и quick stop са данни |
| Dependency inversion | `GameServer` в `core/types.ts` | core не зависи от имплементация |
| Composition root | `main.tsx` | всичко се създава на едно място |
| React дава контейнера, ние пишем съдържанието | `GameCanvas`, `AnimatedNumber` | React не участва в работата на всеки кадър |
| Проверка след всеки `await` | `SlotGame.init` | StrictMode и бърз unmount |
| Каквото си закачил, го откачаш | всички `destroy()` | без „призрачни“ абонаменти и tween-ове |

---

## Част 5. Капаните, в които паднахме

1. **StrictMode и асинхронен `init`:** два canvas-а и два абонамента. Решението е проверка за `destroyed` след всеки `await` и `initOnce` за `Assets.init`.
2. **Имена, които засенчват Pixi `Container`:** `_position` и `label`. Решението е други имена.
3. **Сценарии, написани на ръка:** два не даваха печалбата от коментара си. Решението е изходът на всеки сценарий да е заключен в код, а не само в коментар.
4. **Селектор, който връща нов обект:** безкрайни ре-рендери в Zustand v5.
5. **React и GSAP пишат в един DOM възел:** `AnimatedNumber` мигаше с крайната сума. Решението е React да не пише текста изобщо.
6. **Демонтиран брояч:** `WinDisplay` не броеше, защото `AnimatedNumber` се монтираше наново вече с крайната стойност.
7. **Пътят на грешката, видян само в core:** машината връщаше `idle` при грешка, но view-то не спираше барабаните. Всеки преход в машината трябва да има отговор и във view-то.
8. **`resizeTo` слуша само прозореца:** canvas-ът не следеше контейнера. Решението е `ResizeObserver`.
9. **Headless Chrome не е телефон:** прозорец под ~500 px не става по-тесен. За мобилни проверки се ползва device emulation.

---

## Част 6. Как да добавиш нещо ново

**Нов символ:**
1. `SymbolId` в [types.ts](../src/core/types.ts) (и в `paytable`, ако плаща по линии);
2. в лентите в [config.ts](../src/core/config.ts) (в края, ако не искаш да местиш сценариите);
3. SVG в `src/assets/symbols/` и ред в manifest-а в [assets.ts](../src/view/constants/assets.ts).

Кодът на барабаните не се пипа.

**Нова анимация между фазите (например big win):**
1. нова фаза в `Phase` и ред в `transitions` (кога се влиза, какво събитие я приключва);
2. клас във `view/` по модела timeline + Promise + `skip()`;
3. в `SlotGame.onPhase`: покажи го и прати „готово“; в `onSkipRequested`: `skip()`.

**Истински сървър:**
1. клас `ApiClient implements GameServer` в `services/`;
2. в [main.tsx](../src/main.tsx): `const server = new ApiClient(...)`;
3. преместване на `evaluateWins.ts` и логиката на free spins на бекенда.

Core и view не се пипат.

**Session restore** (затворен таб по време на free spins):
1. `InitResponse` връща и последния `SpinResult` и/или `freeSpins`;
2. `SERVER_READY` в машината записва `result` и `freeSpins`;
3. `finishLoading` отива в `fsIntro` или директно в автоматичен spin, ако `freeSpins` не е `null`.

`SlotGame` вече показва `result.stops` при създаване, ако ги има.

**Кога е време за XState:** когато проверките `if (get().freeSpins)` (сега в `SET_BET`, `SERVER_ERROR` и `startRound`) започнат да се умножават с още режими (bonus игра, gamble, respins). XState с вложени състояния (`base.*`, `freeSpins.*`) позволява всяко дете да наследи поведението на родителя и да предефинира само разликите.

---

## Какво нарочно липсва

- истински бекенд и RNG;
- session restore;
- регулаторни изисквания (лимити на autoplay, reality check, RTP, история на рундовете);
- звук;
- Spine анимации и big win.

---

## Част 7. От една игра към игра всеки месец

> Практичният вариант (минимални промени, без plugin система) е в отделен файл: [MULTI-GAME.md](MULTI-GAME.md).

Целта: всеки месец нова слот игра с различни бонуси и механики. Всяка се прави „от нулата“, но без копиране на код от старата.

Отговорът не е „копирай старата игра и я промени“, а **engine с точки за разширение**. Всяка нова игра е тънък пакет с config, assets и собствените си функции, който „включва“ общите части. Най-трудното не е да преизползваш React компонентите, а да направиш така, че **различните механики** (cascade, hold & win, pick бонус) да се добавят, без да пипаш engine-а.

### 7.1 Какво от сегашния код е общо и какво не

| Вече е общо (engine) | Общо е, но е „запечено“ за тази игра | Специфично за игра |
|---|---|---|
| `Reel`, `ReelSet`, `reelMath`, `reelTiming` | `machine.ts`: free spins са вградени в `afterRound`, `SET_BET`, `startRound` | лентите, линиите, paytable-ът |
| `WinPresenter`, `FreeSpinsBanner` | `SpinResult` има поле `freeSpins` и `scatter` директно | символите и SVG-тата |
| `responsive`, `assets` (механизмът) | `SlotGame.onPhase` е един голям `if` по фази | бонус игрите |
| `store`, `GameContext`, `GameCanvas` | `gameConfig` се **импортира директно** в `machine`, `SlotGame`, `BetSelector` | заглавие, цветове, звук |
| целият HUD, `AnimatedNumber`, `Preloader` | `'LUCKY SEVENS'`, `LINE_COLORS`, manifest-ът са хардкоднати | layout (5×3, 6×4, megaways…) |

Средната колона е работата. Принципите вече са правилни (машина, store, view, което слуша), но местата за разширение са **затворени**.

### 7.2 Целева структура: monorepo

```
packages/
  core/        ← FSM ядро, store фабрика, базови типове, GameServer интерфейс
  reels/       ← Pixi: Reel, ReelSet, SymbolView, WinPresenter, responsive, assets loader
  ui/          ← React: HUD компоненти, Preloader, GameContext, теми (CSS променливи)
  features/
    free-spins/    ← машинен модул + Pixi банер + HUD брояч
    hold-and-win/
    pick-bonus/
    cascade/
  testing/     ← replay на записани сървърни отговори, fake сървър
games/
  lucky-sevens/    ← config.ts, assets/, theme.css, main.ts (10–50 реда)
  neon-fruits/     ← config + cascade + free-spins
  dragon-coins/    ← config + hold-and-win + свой pick бонус в games/dragon-coins/src/
```

Технологично: **pnpm workspaces + Turborepo (или Nx) + Changesets** за версиите.

Правилото за импортите от Част 1 се запазва, само че на ниво пакети: `core` не зависи от нищо, `reels` и `ui` зависят от `core`, но не един от друг, а `games/*` зависят от всичко.

### 7.3 Четирите точки за разширение (това е същината)

#### А) Config: всичко, което е данни

Лентите, линиите, paytable-ът, залозите, размерът на мрежата (`reels`, `rows`), таймингите и заглавието. Валидира се със схема (например zod) при старт, така че грешка в config-а гърми веднага, а не по средата на spin.

**Правило:** нищо в `packages/` не прави `import { gameConfig }`. Config-ът се **подава** (`createGame({ config })` → Context за React, deps за Pixi и машината). Сега това е най-голямото нарушение в кода.

#### Б) Feature модули: една механика = един пакет с три части

```ts
// packages/features/free-spins/index.ts
export const freeSpins = (): Feature => ({
  id: 'freeSpins',
  machine: {               // фази и преходи, които се "вливат" в таблицата
    phases: { fsIntro: {...}, fsOutro: {...} },
    afterRound: ctx => ...,  // "аз ли поемам след този рунд?"
    spinCost: ctx => ctx.state.freeSpins ? 0 : ctx.state.bet,
  },
  view: (scene) => new FreeSpinsView(scene),   // Pixi: банер, рамка
  hud:  { replaces: 'bet', component: FreeSpinsCounter },  // React слот
});
```

Тук отиват `if (get().freeSpins)`-овете от сегашната машина: в модула, а не в ядрото. Ядрото знае само „има features, питам ги по ред“.

На този етап **XState си струва**: всеки feature е вложено състояние (`base.*`, `freeSpins.*`, `holdAndWin.*`), което наследява поведението на родителя и сменя само разликите.

#### В) Презентацията се води от резултата

Сега `afterRound` решава накъде с фиксирани `if`-ове. При различни механики сървърът връща **последователност от стъпки**, а клиентът ги изиграва с регистрирани presenter-и:

```ts
round.steps = [
  { type: 'reelStop', stops },
  { type: 'wins', wins },            // линии, ways или клъстери: все са позиции + сума
  { type: 'cascade', removed, dropped },
  { type: 'wins', wins },
  { type: 'trigger', feature: 'freeSpins', awarded: 10 },
]
```

```ts
for (const step of round.steps) await presenters[step.type].play(step);
```

Това е обобщението на модела, който вече имаме („view-то казва кога е свършило“), само че с опашка от стъпки. Cascade-ът не е специален код в ядрото, а още един presenter.

Две свързани обобщения:
- `LineWin` → общ `Win { positions, amount, kind: 'line' | 'ways' | 'cluster', path? }`. `WinPresenter` вече работи с позиции, а линията е само опционална рисунка.
- `ReelSet` → интерфейс `SymbolGrid { spin, stopAt, quickStop, symbolAt }`. Класическите барабани, cascade мрежата и megaways са три имплементации на един интерфейс.

#### Г) Skin: как изглежда

- **React:** HUD компонентите четат CSS променливи (`--accent`, `--hud-bg`, `--font`). Всяка игра има `theme.css`. Ако някъде трябва различна подредба, HUD-ът има **слотове** (`<Hud slots={{ center: <MySpinButton/> }} />`), вместо да се копира целият компонент.
- **Pixi:** конвенция за alias-и (`symbol:<ID>`, `frame`, `bg`). Engine-ът иска текстура по име, а играта я дава в manifest-а си.

### 7.4 Как изглежда една нова игра

```ts
// games/neon-fruits/src/main.ts
import { createSlotGame } from '@studio/core';
import { freeSpins } from '@studio/features/free-spins';
import { cascade } from '@studio/features/cascade';
import { config } from './config';
import { manifest } from './assets';
import './theme.css';

createSlotGame({
  config,
  manifest,
  features: [cascade(), freeSpins({ intro: 'NEON SPINS' })],
  server: new ApiClient('/api/neon-fruits'),
}).mount('#root');
```

Ако играта има нещо уникално (например pick бонус с избор на сандъци), то живее в `games/neon-fruits/src/features/` като локален feature със същата форма. Ако втора игра поиска същото, **тогава** се мести в `packages/features/`.

