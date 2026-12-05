import { DebugPanel } from './ui/DebugPanel';

// App е само "рамката": тук по-късно ще стоят GameCanvas (Pixi) и HUD (React)
// един до друг. App не съдържа игрова логика.
export function App() {
  return (
    <div className="app">
      <div className="stage">{/* Стъпка 5: <GameCanvas /> */}</div>
      <div className="hud">
        <DebugPanel />
      </div>
    </div>
  );
}
