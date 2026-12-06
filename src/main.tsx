import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createGameMachine } from './core/machine';
import { createGameStore } from './core/store';
import { createFakeServer } from './services/fakeServer/fakeServer';
import { withFailures } from './services/fakeServer/withFailures';
import { GameProvider } from './ui/GameContext';
import './styles.css';

// Composition root: тук се създават всички части и се свързват.
// Нищо друго в приложението не вика "new" или "create" на тези неща.
const store = createGameStore();
// Debug: ?failSpin=2 (или ?failSpin=2,5) проваля тези spin-ове, за да се види пътят на грешката.
const failOn = new URLSearchParams(location.search).get('failSpin')?.split(',').map(Number) ?? [];
const server = failOn.length ? withFailures(createFakeServer(), failOn) : createFakeServer();
const machine = createGameMachine({ store, server, log: console.log });

machine.start();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider store={store} machine={machine}>
      <App />
    </GameProvider>
  </StrictMode>,
);
// Dependency injection тук е единственното място където се създават (store server machine Pixi) и свързват всички части на приложението. Всички останали части на приложението получават зависимостите си чрез props или context.