// Всички "усещания" на въртенето на едно място. Тук се настройва играта, без да се пипа логиката.
// Turbo и бързият стоп не са отделен код, а просто друг набор от същите числа.

export interface ReelTiming {
  /** Скорост на въртене, в клетки за секунда. */
  speed: number;
  /** Колко нагоре "дръпва" барабанът, преди да тръгне (в клетки). */
  windUp: number;
  windUpDuration: number;
  /** Закъснение между тръгването на съседни барабани (сек). */
  startStagger: number;
  /** Закъснение между спирането на съседни барабани (сек). */
  stopStagger: number;
  /** Минимум клетки, които барабанът изминава след заповедта за спиране. */
  minTravel: number;
  /** Колко подминава целта, преди да се върне (в клетки). */
  bounce: number;
  bounceDuration: number;
  /** Минимално време на въртене, дори ако сървърът отговори веднага (сек). */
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

/** Бърз стоп (slam stop): всички барабани спират веднага, с къс bounce. */
export const QUICK_STOP_TIMING: ReelTiming = {
  ...TURBO_TIMING,
  speed: 30,
  stopStagger: 0,
  minTravel: 1,
  minSpinTime: 0,
};

export const timingFor = (turbo: boolean) => (turbo ? TURBO_TIMING : NORMAL_TIMING);

/** Колко по-бързо върви презентацията на печалбите в turbo. */
export const winSpeedFor = (turbo: boolean) => (turbo ? 2 : 1);
