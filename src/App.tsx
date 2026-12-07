import { GameCanvas } from './GameCanvas';
import { HelpPage } from './ui/HelpPage';
import { Hud } from './ui/hud/Hud';
import { Preloader } from './ui/Preloader';

// App е само "рамката": GameCanvas (Pixi) и HUD (React) стоят един до друг
// и не знаят един за друг. Preloader-ът е отгоре, докато играта се зарежда.
// App не съдържа игрова логика.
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
