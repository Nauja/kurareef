import { BASE_NUTRIENTS, FLOOR_LIMIT, GRID_W, MAX_NUTRIENTS, SURFACE_LIMIT } from './constants';
import type { Reef } from './reef';
import type { StepContext } from './types';

export function updateBubbles(reef: Reef, step: StepContext): void {
  const { dt, t, currentStrength } = step;
  for (const b of reef.bubbles) {
    b.y += b.vy * dt;
    b.x += Math.sin(t * 2 + b.wobblePhase) * 2.5 * dt + currentStrength * 0.15 * dt;
    if (b.y < SURFACE_LIMIT - 3) {
      b.y = FLOOR_LIMIT + 4;
      b.x = 18 + Math.random() * (GRID_W - 36);
    }
    if (b.x > GRID_W - 6) b.x = 10;
  }
}

export function updatePulseWaves(reef: Reef, step: StepContext): void {
  const { dt } = step;
  for (const w of reef.pulseWaves) {
    w.radius += w.speed * dt;
    w.alpha = Math.max(0, 1 - w.radius / w.maxRadius);
  }
  reef.pulseWaves = reef.pulseWaves.filter((w) => w.alpha > 0.03);
}

export function updateNutrients(reef: Reef, step: StepContext): void {
  const { dt, t, currentStrength } = step;
  const algaeNodes = reef.algae;
  let total = reef.nutrients.length;
  for (const np of reef.nutrients) {
    if (np.absorbed) continue;
    np.x += (np.vx + currentStrength * 0.65 + Math.sin(t * 1.6 + np.wobblePhase) * 2.5) * dt;
    np.y += (np.vy + Math.cos(t * 2.1 + np.wobblePhase) * 1.8) * dt;
    for (let k = 0; k < algaeNodes.length; k++) {
      const an = algaeNodes[k];
      if (Math.abs(an.worldX - np.x) <= 3.2 && Math.abs(an.worldY - np.y) <= 3.2) {
        np.absorbed = true;
        an.energy = Math.min(1.5, an.energy + 0.58);
        break;
      }
    }
    // Recycled nutrients are used up by the algae; only the dissolved base pool is renewed.
    if (np.absorbed && total > BASE_NUTRIENTS) {
      total--;
      continue;
    }
    if (np.absorbed || np.x > GRID_W - 4 || np.x < 4 || np.y >= FLOOR_LIMIT + 5) {
      np.absorbed = false;
      np.x = currentStrength > 2 ? 6 + Math.random() * 14 : 10 + Math.random() * (GRID_W - 20);
      np.y = SURFACE_LIMIT + 4 + Math.random() * (FLOOR_LIMIT - SURFACE_LIMIT - 12);
      np.vx = 2.5 + Math.random() * 4.5;
      np.vy = 1 + Math.random() * 2.2;
    }
  }
  reef.nutrients = reef.nutrients.filter((np) => !np.absorbed).slice(-MAX_NUTRIENTS);
}

export function updatePellets(reef: Reef, step: StepContext): void {
  const { dt, t, currentStrength } = step;
  for (const p of reef.pellets) {
    if (p.eaten) continue;
    p.y += p.vy * dt;
    p.x += Math.sin(t * 3 + p.id) * 2.5 * dt + currentStrength * 0.2 * dt;
    if (p.y >= FLOOR_LIMIT + 4) {
      p.y = FLOOR_LIMIT + 4;
      p.vy = 0;
    }
  }
  reef.pellets = reef.pellets.filter((p) => !p.eaten);
}
