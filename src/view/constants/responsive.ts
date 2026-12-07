import { gameConfig } from '../../core/config';
import { CELL } from './layout';

// Чиста математика на подредбата. Pixi само прилага резултата.

export type Orientation = 'landscape' | 'portrait';

/** Дизайн резолюция за всяка ориентация. Всичко в сцената се подрежда в тези координати. */
export const DESIGNS: Record<Orientation, { width: number; height: number }> = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 840, height: 1400 },
};

/** Размерът на "машината": барабаните плюс рамката около тях. */
export const MACHINE = {
  width: gameConfig.reels * CELL.width,
  height: gameConfig.rows * CELL.height,
  padding: 12,
};

export function orientationOf(width: number, height: number): Orientation {
  return height > width ? 'portrait' : 'landscape';
}

/** Мащаб и отместване, за да се побере дизайнът в екрана, без да се изкриви (letterbox). */
export function fitDesign(width: number, height: number, design: { width: number; height: number }) {
  const scale = Math.min(width / design.width, height / design.height);
  return { scale, x: (width - design.width * scale) / 2, y: (height - design.height * scale) / 2 };
}

/** Къде стоят елементите на сцената за дадена ориентация. */
export function sceneLayout(o: Orientation) {
  const d = DESIGNS[o];
  const machineX = (d.width - MACHINE.width) / 2;
  if (o === 'landscape') {
    const machineY = (d.height - MACHINE.height) / 2 + 20;
    return { machine: { x: machineX, y: machineY }, title: { x: d.width / 2, y: machineY - 70 } };
  }
  // Portrait: ширината е тясното място, затова дизайнът е малко по-широк от машината (800 + рамка).
  // Машината е малко над средата, за да не е "залепена" за HUD-а отдолу.
  const machineY = (d.height - MACHINE.height) / 2 - 60;
  return { machine: { x: machineX, y: machineY }, title: { x: d.width / 2, y: machineY - 110 } };
}
