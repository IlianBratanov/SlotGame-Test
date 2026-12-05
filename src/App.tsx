import { GameCanvas } from './GameCanvas';
import { DebugPanel } from './ui/DebugPanel';

// App е само "рамката": GameCanvas (Pixi) и HUD (React) стоят един до друг
// и не знаят един за друг. App не съдържа игрова логика.
export function App() {
  return (
    <div className="app">
      <div className="stage">
        <GameCanvas />
      </div>
      <div className="hud">
        <DebugPanel />
      </div>
    </div>
  );
}
