import { GRID_H, GRID_W } from './constants';
import type { Reef } from './reef';

/** Drops food and nutrients at a normalized tank position and sends out a shockwave. */
export function dropFood(reef: Reef, normX: number, normY: number): void {
  const gx = Math.max(12, Math.min(GRID_W - 12, normX * GRID_W));
  const gy = Math.max(12, Math.min(GRID_H - 22, normY * GRID_H));
  reef.pulseWaves.push({
    id: reef.nextId++,
    x: gx,
    y: gy,
    radius: 2,
    maxRadius: 68,
    speed: 46,
    wavelength: 10,
    amplitude: 1.5,
    phaseOrigin: 0,
    sourceKind: 'pellet',
    alpha: 0.95,
  });
  reef.synth.triggerPulseNote('pellet', undefined, normX, normY, reef.isMuted);
  for (let i = 0; i < 3; i++) {
    reef.pellets.push({
      id: reef.nextId++,
      x: Math.max(12, Math.min(GRID_W - 12, gx + (i - 1) * 4)),
      y: Math.max(12, gy - 2 + (i % 2) * 2),
      vy: 9 + i * 1.8,
      eaten: false,
    });
  }
  for (let i = 0; i < 4; i++) {
    reef.nutrients.push({
      id: reef.nextId++,
      x: Math.max(8, Math.min(GRID_W - 8, gx + (i - 1.5) * 6)),
      y: Math.max(14, Math.min(GRID_H - 22, gy + (i % 2) * 4)),
      vx: 2 + Math.random() * 3,
      vy: 2.5 + Math.random() * 2,
      wobblePhase: i * 1.2,
      absorbed: false,
    });
  }
}
