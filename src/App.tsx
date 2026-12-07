import { GameCanvas } from './GameCanvas';
import { HelpPage } from './ui/HelpPage';
import { Hud } from './ui/hud/Hud';
import { Preloader } from './ui/Preloader';

// App is just the "frame": GameCanvas (Pixi) and the HUD (React) sit side by side
// and don't know about each other. The Preloader is on top while the game is loading.
// App contains no game logic.
export function App() {
  return (
    <div className="app">
      <div className="stage">
        <GameCanvas />
      </div>
      <Hud />
      <Preloader />
      <HelpPage />
    </div>
  );
}
