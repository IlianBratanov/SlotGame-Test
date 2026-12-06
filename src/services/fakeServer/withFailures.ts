import type { GameServer } from '../../core/types';

/**
 * Debug обвивка: проваля избраните spin-ове (броени от 1), без да ги праща към сървъра.
 * Така може да се види в браузъра как играта реагира на мрежова грешка.
 * Ползва се от main.tsx с ?failSpin=2 (или ?failSpin=2,5).
 */
export function withFailures(server: GameServer, failOn: number[]): GameServer {
  let count = 0;
  return {
    init: () => server.init(),
    spin: bet => (failOn.includes(++count) ? Promise.reject(new Error('DEBUG_FAILURE')) : server.spin(bet)),
  };
}
