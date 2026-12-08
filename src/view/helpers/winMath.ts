import { LineWin, Position } from "../../core/types";
import { CELL } from "../constants/layout";


export function paylinePoints(line: number[]): { x: number; y: number }[] {
  return line.map((row, reel) => ({ x: reel * CELL.width + CELL.width / 2, y: row * CELL.height + CELL.height / 2 }));
}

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
