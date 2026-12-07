// Чиста математика на барабана, без Pixi. Затова може да се тества в Node.

/** Модул, който винаги е положителен: mod(-1, 10) === 9 (в JS -1 % 10 === -1). */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export interface ReelSlot {
  /** Кой символ от лентата стои в този слот. */
  stripIndex: number;
  /** Позицията на слота в "клетки": 0 е горният видим ред, -1 е буферът над рамката. */
  y: number;
}

/**
 * Какво се вижда в барабана при дадена позиция.
 *
 * position е индексът в лентата на символа, който стои на горния ред.
 * Може да е дробно число: 2.25 значи "между символ 2 и 3", тоест барабанът се върти.
 * Връща rows + 2 слота: един буфер над видимата част и един под нея, за да няма
 * празно място, докато символите се плъзгат.
 */
export function reelWindow(stripLength: number, position: number, rows: number): ReelSlot[] {
  const base = Math.floor(position);
  const frac = position - base;
  const slots: ReelSlot[] = [];
  for (let i = -1; i <= rows; i++) {
    slots.push({ stripIndex: mod(base + i, stripLength), y: i - frac });
  }
  return slots;
}

/**
 * Къде трябва да спре барабанът, за да покаже stop на горния ред.
 *
 * Барабанът се върти надолу (позицията намалява). Търсим най-голямото число t, такова че:
 *   - mod(t, stripLength) === stop   (кацаме точно на сървърния резултат)
 *   - t <= current - minTravel       (барабанът изминава поне minTravel клетки,
 *                                      за да "влязат" новите символи отгоре)
 */
export function stopTarget(current: number, stop: number, stripLength: number, minTravel: number): number {
  const limit = current - minTravel;
  const laps = Math.floor((limit - stop) / stripLength);
  return stop + laps * stripLength;
}
