import { useGame } from '../GameContext';

// The codes come from the machine and the server. The texts for the player are the UI's concern.
const MESSAGES: Record<string, string> = {
  INSUFFICIENT_FUNDS: 'Недостатъчен баланс за този залог.',
  INVALID_BET: 'Невалиден залог.',
};

export function ErrorMessage() {
  const error = useGame(s => s.error);
  if (!error) return null;
  return <div className="hud-error">{MESSAGES[error] ?? 'Възникна грешка. Опитай отново.'}</div>;
}
