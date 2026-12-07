import { gameConfig } from '../../core/config';
import { CELL } from './layout';

// Pure layout math. Pixi only applies the result.

export type Orientation = 'landscape' | 'portrait';

/** Design resolution per orientation. Everything in the scene is laid out in these coordinates. */
export const DESIGNS: Record<Orientation, { width: number; height: number }> = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 840, height: 1400 },
};

/** The size of the "machine": the reels plus the frame around them. */
export const MACHINE = {
  width: gameConfig.reels * CELL.width,
  height: gameConfig.rows * CELL.height,
  padding: 12,
};

export function orientationOf(width: number, height: number): Orientation {
  return height > width ? 'portrait' : 'landscape';
}

/** Scale and offset to fit the design to the screen without distortion (letterbox). */
export function fitDesign(width: number, height: number, design: { width: number; height: number }) {
  const scale = Math.min(width / design.width, height / design.height);
  return { scale, x: (width - design.width * scale) / 2, y: (height - design.height * scale) / 2 };
}

/** Where the scene elements sit for a given orientation. */
export function sceneLayout(o: Orientation) {
  const d = DESIGNS[o];
  const machineX = (d.width - MACHINE.width) / 2;
  if (o === 'landscape') {
    const machineY = (d.height - MACHINE.height) / 2 + 20;
    return { machine: { x: machineX, y: machineY }, title: { x: d.width / 2, y: machineY - 70 } };
  }
  // Portrait: width is the bottleneck, so the design is slightly wider than the machine (800 + frame).
  // The machine sits a bit above centre so it isn't "glued" to the HUD below.
  const machineY = (d.height - MACHINE.height) / 2 - 60;
  return { machine: { x: machineX, y: machineY }, title: { x: d.width / 2, y: machineY - 110 } };
}
