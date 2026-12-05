import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { createGameStore } from './core/store';
import { createFakeServer } from './services/fakeServer/fakeServer';
import { GameProvider } from './ui/GameContext';
import './styles.css';

// Composition root: тук се създават всички части и се свързват.
// Нищо друго в приложението не вика "new" или "create" на тези неща.
const store = createGameStore();
const server = createFakeServer();

// ВРЕМЕННО (до стъпка 4): зареждаме баланса директно. После това ще го прави state machine-ът.
server.init().then(({ balance }) => store.setState({ balance }));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameProvider store={store}>
      <App />
    </GameProvider>
  </StrictMode>,
);
