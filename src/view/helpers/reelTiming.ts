// All the "feel" of the spin in one place. The game is tuned here without touching the logic.
// Turbo and quick stop aren't separate code, just another set of the same numbers.

export interface ReelTiming {
  /** Spin speed, in cells per second. */
  speed: number;
  /** How far up the reel "pulls" before starting (in cells). */
  windUp: number;
  windUpDuration: number;
  /** Delay between neighbouring reels starting (sec). */
  startStagger: number;
  /** Delay between neighbouring reels stopping (sec). */
  stopStagger: number;
  /** Minimum cells the reel travels after the stop command. */
  minTravel: number;
  /** How far it overshoots the target before coming back (in cells). */
  bounce: number;
  bounceDuration: number;
  /** Minimum spin time, even if the server responds immediately (sec). */
  minSpinTime: number;
}

export const NORMAL_TIMING: ReelTiming = {
  speed: 14,
  windUp: 0.25,
  windUpDuration: 0.15,
  startStagger: 0.08,
  stopStagger: 0.25,
  minTravel: 3,
  bounce: 0.2,
  bounceDuration: 0.25,
  minSpinTime: 0.6,
};

export const TURBO_TIMING: ReelTiming = {
  speed: 24,
  windUp: 0.12,
  windUpDuration: 0.08,
  startStagger: 0.03,
  stopStagger: 0.08,
  minTravel: 2,
  bounce: 0.12,
  bounceDuration: 0.15,
  minSpinTime: 0.25,
};

/** Quick stop (slam stop): all reels stop immediately, with a short bounce. */
export const QUICK_STOP_TIMING: ReelTiming = {
  ...TURBO_TIMING,
  speed: 30,
  stopStagger: 0,
  minTravel: 1,
  minSpinTime: 0,
};

export const timingFor = (turbo: boolean) => (turbo ? TURBO_TIMING : NORMAL_TIMING);

/** How much faster the win presentation runs in turbo. */
export const winSpeedFor = (turbo: boolean) => (turbo ? 2 : 1);
