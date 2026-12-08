import { Balance } from './Balance';
import { useGame } from '../GameContext';
import { BetSelector } from './BetSelector';
import { ErrorMessage } from './ErrorMessage';
import { FreeSpinsCounter } from './FreeSpinsCounter';
import { SpinButton } from './SpinButton';
import { TurboButton } from './TurboButton';
import { WinDisplay } from './WinDisplay';
import { HelpButton } from './HelpButton';

// Each component subscribes to its OWN slice. Hud doesn't read the store or pass props,
// so a balance change doesn't re-render the bet button.
export function Hud() {
  return (
    <div className="hud">
      <ErrorMessage />
      <Balance />
      <WinDisplay />
      <BetOrFreeSpins />
      <SpinButton />
      <TurboButton />
      <HelpButton />
    </div>
  );
}

/** During free spins the bet is locked, so the counter stands in its place. */
function BetOrFreeSpins() {
  const inFree = useGame(s => s.freeSpins !== null);
  return inFree ? <FreeSpinsCounter /> : <BetSelector />;
}
