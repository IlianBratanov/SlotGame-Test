# Пробна слот игра (React + PixiJS): дизайн

## Цел и защо
Учебен проект. Целта е да се види на практика архитектурата
„React (HUD) / Game Core (чист TS) / PixiJS (сцена)“, а не да се получи готов продукт.
Работи се на малки стъпки, с обяснение след всяка.

## Цели
- Работеща 5x3 слот игра с няколко линии, баланс, залог и spin.
- Ясно разделение на слоевете: React не знае за Pixi, Pixi не знае за React.
- Резултатът винаги идва от „сървъра“ (fake), клиентът само го визуализира.

## Не-цели
- Engine, monorepo, config-driven multi-game.
- Истински бекенд, RNG, математика на RTP.
- Регулаторни изисквания.

## Анти-цели
- Логика в React компоненти.
- Pixi, който чете от React.
- React re-render на всеки кадър.

## Подходи
1. **Собствена малка FSM + Zustand vanilla** (избран). Механизмът се вижда, няма магия.
2. XState. По-мощен, но скрива механизма. Може да се смени по-късно.
3. `@pixi/react`. Отхвърлен, защото reconciler-ът пречи на императивния контрол над барабаните.

## Решения
- Vite + React + TypeScript, PixiJS v8, Zustand (vanilla store), GSAP.
- `services/fakeServer.ts` връща хардкоднати резултати с изкуствено забавяне.
- Placeholder графика (Graphics + Text) до стъпката с assets.

## Структура
```
src/
  core/      FSM, store, типове, config
  services/  fakeServer
  view/      SlotGame, ReelSet, Reel, SymbolView, WinPresenter
  ui/        React HUD
  GameCanvas.tsx  мостът
```

## Стъпки
1. Scaffold и структура.
2. Config и fakeServer.
3. Store и React hook.
4. FSM за рунда.
5. Pixi bootstrap и GameCanvas.
6. Reel с маска и пул.
7. Spin/stop с GSAP до сървърния резултат.
8. React HUD.
9. WinPresenter.
10. Quick stop, skip, turbo.
11. Responsive.
12. Assets.
13. (опция) Free spins.
