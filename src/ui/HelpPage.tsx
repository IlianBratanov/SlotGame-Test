import React from "react";
import { useGame, useSend } from "./GameContext";

export function HelpPage(): React.ReactElement {
    const send = useSend();
      const visible = useGame(s => s.phase === 'help-page');

    return (
    <div className={`help-page ${visible ? '' : 'hidden'}`} aria-hidden={!visible}>
      <h1>Help</h1>
      <p>This is a slot game. …</p>
      <p>Use the spin button to start the game. …</p>
      <p>Good luck!</p>
      <button onClick={() => startGameHandler(send)}>Start Game</button>
    </div>
  );
   
}

function startGameHandler(send: Function) {
    send({ type: 'CLOSE_HELP' });
}