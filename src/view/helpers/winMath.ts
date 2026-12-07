import { LineWin, Position } from "../../core/types";
import { CELL } from "../constants/layout";


/** Точките на линията: центърът на клетката ѝ във всеки барабан. */
export function paylinePoints(line: number[]): { x: number; y: number }[] {
  return line.map((row, reel) => ({ x: reel * CELL.width + CELL.width / 2, y: row * CELL.height + CELL.height / 2 }));
}

/** Всички печеливши позиции без повторения (символ може да участва в няколко линии). */
export function uniquePositions(wins: LineWin[]): Position[] {
  const seen = new Set<string>();
  const out: Position[] = [];
  for (const w of wins) {
    for (const p of w.positions) {
      const key = `${p[0]}:${p[1]}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(p);
      }
    }
  }
  return out;
}
