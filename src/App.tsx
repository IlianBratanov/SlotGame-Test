import { GameCanvas } from './GameCanvas';
import { Hud } from './ui/hud/Hud';

// App е само "рамката": GameCanvas (Pixi) и HUD (React) стоят един до друг
// и не знаят един за друг. App не съдържа игрова логика.
export function App() {
  return (
    <div className="app">
      <div className="stage">
        <GameCanvas />
      </div>
      <Hud />
    </div>
  );
}
