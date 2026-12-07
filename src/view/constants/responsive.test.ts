import { describe, it, expect } from 'vitest';
import { DESIGNS, MACHINE, fitDesign, orientationOf, sceneLayout } from './helpers/responsive';

describe('orientationOf', () => {
  it('is portrait only when taller than wide', () => {
    expect(orientationOf(1280, 720)).toBe('landscape');
    expect(orientationOf(390, 844)).toBe('portrait');
    expect(orientationOf(800, 800)).toBe('landscape');
  });
});

describe('fitDesign', () => {
  it('fits by height and centers horizontally when the screen is wider than the design', () => {
    expect(fitDesign(2560, 720, { width: 1280, height: 720 })).toEqual({ scale: 1, x: 640, y: 0 });
  });

  it('fits by width and centers vertically when the screen is taller than the design', () => {
    expect(fitDesign(640, 720, { width: 1280, height: 720 })).toEqual({ scale: 0.5, x: 0, y: 180 });
  });
});

describe('sceneLayout', () => {
  for (const o of ['landscape', 'portrait'] as const) {
    it(`keeps the whole machine (with its frame) inside the ${o} design`, () => {
      const { machine } = sceneLayout(o);
      const d = DESIGNS[o];
      expect(machine.x - MACHINE.padding).toBeGreaterThanOrEqual(0);
      expect(machine.y - MACHINE.padding).toBeGreaterThanOrEqual(0);
      expect(machine.x + MACHINE.width + MACHINE.padding).toBeLessThanOrEqual(d.width);
      expect(machine.y + MACHINE.height + MACHINE.padding).toBeLessThanOrEqual(d.height);
    });

    it(`centers the machine horizontally in ${o}`, () => {
      expect(sceneLayout(o).machine.x * 2 + MACHINE.width).toBe(DESIGNS[o].width);
    });

    it(`puts the title above the machine in ${o}`, () => {
      const { title, machine } = sceneLayout(o);
      expect(title.y).toBeLessThan(machine.y - MACHINE.padding);
    });
  }
});
