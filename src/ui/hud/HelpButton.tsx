import { useSend } from "../GameContext";

export function HelpButton() {
  const send = useSend();
  return (
    <button
      onClick={() => send({ type: 'SHOW_HELP' })}
    >
      ?
    </button>
  );
}