import { useGame } from '../GameContext';

// Кодовете идват от машината и сървъра. Текстовете за играча са грижа на UI-а.
const MESSAGES: Record<string, string> = {
  INSUFFICIENT_FUNDS: 'Недостатъчен баланс за този залог.',
  INVALID_BET: 'Невалиден залог.',
};

export function ErrorMessage() {
  const error = useGame(s => s.error);
  if (!error) return null;
  return <div className="hud-error">{MESSAGES[error] ?? 'Възникна грешка. Опитай отново.'}</div>;
}
