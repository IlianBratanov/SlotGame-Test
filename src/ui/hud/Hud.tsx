import { Balance } from './Balance';
import { useGame } from '../GameContext';
import { BetSelector } from './BetSelector';
import { ErrorMessage } from './ErrorMessage';
import { FreeSpinsCounter } from './FreeSpinsCounter';
import { SpinButton } from './SpinButton';
import { TurboButton } from './TurboButton';
import { WinDisplay } from './WinDisplay';
import { HelpButton } from './HelpButton';

// Всеки компонент се абонира САМ за своето парче. Hud не чете store-а и не подава props,
// затова промяна на баланса не ре-рендерира бутона за залог.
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

/** По време на free spins залогът е заключен, затова на негово място стои броячът. */
function BetOrFreeSpins() {
  const inFree = useGame(s => s.freeSpins !== null);
  return inFree ? <FreeSpinsCounter /> : <BetSelector />;
}
