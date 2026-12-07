// Pure reel math, no Pixi. That's why it can be tested in Node.

/** A modulo that is always positive: mod(-1, 10) === 9 (in JS -1 % 10 === -1). */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export interface ReelSlot {
  /** Which strip symbol sits in this slot. */
  stripIndex: number;
  /** The slot position in "cells": 0 is the top visible row, -1 is the buffer above the frame. */
  y: number;
}

/**
  * What is visible in the reel at a given position.
 *
  * position is the strip index of the symbol on the top row.
  * It can be fractional: 2.25 means "between symbol 2 and 3", i.e. the reel is spinning.
  * Returns rows + 2 slots: one buffer above the visible part and one below it, so there is
  * no empty space while the symbols slide.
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
  * Where the reel must stop to show stop on the top row.
 *
  * The reel spins down (the position decreases). We look for the largest number t such that:
  *   - mod(t, stripLength) === stop   (we land exactly on the server result)
  *   - t <= current - minTravel       (the reel travels at least minTravel cells,
  *                                      so the new symbols "enter" from above)
 */
export function stopTarget(current: number, stop: number, stripLength: number, minTravel: number): number {
  const limit = current - minTravel;
  const laps = Math.floor((limit - stop) / stripLength);
  return stop + laps * stripLength;
}
