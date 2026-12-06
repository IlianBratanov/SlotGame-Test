import { Balance } from './Balance';
import { BetSelector } from './BetSelector';
import { ErrorMessage } from './ErrorMessage';
import { SpinButton } from './SpinButton';
import { TurboButton } from './TurboButton';
import { WinDisplay } from './WinDisplay';

// Всеки компонент се абонира САМ за своето парче. Hud не чете store-а и не подава props,
// затова промяна на баланса не ре-рендерира бутона за залог.
export function Hud() {
  return (
    <div className="hud">
      <ErrorMessage />
      <Balance />
      <WinDisplay />
      <BetSelector />
      <SpinButton />
      <TurboButton />
    </div>
  );
}
