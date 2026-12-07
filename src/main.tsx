import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createGameMachine } from './core/machine';
import { createGameStore } from './core/store';
import { createFakeServer } from './services/fakeServer/fakeServer';
import { withFailures } from './services/fakeServer/withFailures';
import { GameProvider } from './ui/GameContext';
import './styles.css';

// Composition root: all the parts are created and wired together here.
// Nothing else in the app calls "new" or "create" on these things.
const store = createGameStore();
// Debug: ?failSpin=2 (or ?failSpin=2,5) fails those spins so you can see the error path.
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
// Dependency injection: this is the only place where the parts (store, server, machine, Pixi) are created and wired together. Every other part of the app receives its dependencies via props or context.