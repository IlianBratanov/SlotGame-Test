import type { GameServer } from '../../core/types';

/**
  * Debug wrapper: fails the chosen spins (counted from 1) without sending them to the server.
  * That way you can see in the browser how the game reacts to a network error.
  * Used by main.tsx with ?failSpin=2 (or ?failSpin=2,5).
 */
export function withFailures(server: GameServer, failOn: number[]): GameServer {
  let count = 0;
  return {
    init: () => server.init(),
    spin: bet => (failOn.includes(++count) ? Promise.reject(new Error('DEBUG_FAILURE')) : server.spin(bet)),
  };
}
