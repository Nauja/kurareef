import { BALANCE } from './balance';
import {
  FLOOR_LIMIT,
  GRID_H,
  GRID_W,
  MAX_ALGAE_NODES,
  MAX_PLANKTON,
  MAX_PULSE_WAVES,
  MIN_PLANKTON,
} from './constants';
import type { Reef } from './reef';
import type { StepContext } from './types';
import { getSandSurfaceY } from './world';

export function updateBenthicCleaners(reef: Reef, step: StepContext): void {
  const { dt } = step;
  for (const bc of reef.benthic) {
    bc.clickCooldown = Math.max(0, bc.clickCooldown - dt);
    bc.flash = Math.max(0, bc.flash - dt * 3.2);
    bc.x += bc.vx * dt;
    if (bc.x < 12) {
      bc.x = 12;
      bc.vx = Math.abs(bc.vx);
    } else if (bc.x > GRID_W - 12) {
      bc.x = GRID_W - 12;
      bc.vx = -Math.abs(bc.vx);
    }
    const sandY = getSandSurfaceY(bc.x);
    let recycled = false;
    let atePellet = false;
    for (const p of reef.pellets) {
      if (!p.eaten && Math.abs(p.x - bc.x) < 6 && p.y >= sandY - 6) {
        p.eaten = true;
        recycled = true;
        atePellet = true;
        break;
      }
    }
    if (!recycled) {
      for (const np of reef.nutrients) {
        if (!np.absorbed && Math.abs(np.x - bc.x) < 5 && np.y >= sandY - 5 && np.vy > 0) {
          np.vy = -(2.4 + Math.random() * 2.2);
          np.vx = (Math.random() - 0.5) * 5;
          recycled = true;
          break;
        }
      }
    }
    if (recycled) {
      bc.flash = 1;
      bc.recycledCount += 1;
      // Stirring up a settled nutrient moves it; only a scavenged pellet adds new ones.
      for (let n = 0; atePellet && n < 2; n++) {
        reef.nutrients.push({
          id: reef.nextId++,
          x: bc.x + (n === 0 ? -2 : 2),
          y: sandY - 4,
          vx: (Math.random() - 0.5) * 4,
          vy: -(2.6 + Math.random() * 2),
          wobblePhase: Math.random() * Math.PI * 2,
          absorbed: false,
        });
      }
      if (bc.clickCooldown <= 0) {
        bc.clickCooldown = 0.22;
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: bc.x,
          y: sandY - 3,
          radius: 1,
          maxRadius: 14,
          speed: 34,
          wavelength: 6,
          amplitude: 0.7,
          phaseOrigin: 0,
          sourceKind: 'detritivore',
          alpha: 0.85,
        });
        reef.synth.triggerPulseNote(
          'detritivore',
          undefined,
          bc.x / GRID_W,
          sandY / GRID_H,
          reef.isMuted,
        );
      }
    }
  }
}

export function updateJellyfish(reef: Reef, step: StepContext): void {
  const { dt, t, tempoScale, currentStrength } = step;
  for (const jf of reef.jellyfish) {
    jf.pulseFlash = Math.max(0, jf.pulseFlash - dt * 2);
    const omegaJf = jf.naturalFreq * tempoScale;
    jf.oscPhase += omegaJf * dt;
    const thrust = Math.sin(jf.oscPhase) > 0.25 ? -7.5 : 2.8;
    jf.vy += (thrust - jf.vy * 1.4) * dt;
    jf.vx += (Math.sin(t * 0.5 + jf.id) * 3.5 + currentStrength * 0.12 - jf.vx * 0.6) * dt;
    jf.x += jf.vx * dt;
    jf.y += jf.vy * dt;
    if (jf.x < 18) {
      jf.x = 18;
      jf.vx = Math.abs(jf.vx);
    } else if (jf.x > GRID_W - 18) {
      jf.x = GRID_W - 18;
      jf.vx = -Math.abs(jf.vx);
    }
    if (jf.y < 22) {
      jf.y = 22;
      jf.vy = Math.abs(jf.vy) * 0.5;
    } else if (jf.y > FLOOR_LIMIT - 24) {
      jf.y = FLOOR_LIMIT - 24;
      jf.vy = -Math.abs(jf.vy) * 0.8;
    }
    if (jf.oscPhase >= Math.PI * 2) {
      jf.oscPhase %= Math.PI * 2;
      jf.pulseFlash = 1;
      jf.vy -= 5.5;
      if (reef.pulseWaves.length < MAX_PULSE_WAVES) {
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: jf.x,
          y: jf.y,
          radius: 2,
          maxRadius: 52,
          speed: 34,
          wavelength: 11,
          amplitude: 1.25,
          // phaseInversion alone makes the coupling repulsive: a π shift here would cancel it.
          phaseOrigin: jf.oscPhase,
          sourceKind: 'jellyfish',
          sourceId: jf.id,
          alpha: 0.92,
          phaseInversion: -1.85,
        });
      }
      const minNoteGap = Math.max(0.45, 0.85 / Math.max(0.5, tempoScale));
      if (t - jf.lastNoteTime >= minNoteGap) {
        jf.lastNoteTime = t;
        reef.synth.triggerPulseNote(
          'jellyfish',
          undefined,
          jf.x / GRID_W,
          jf.y / GRID_H,
          reef.isMuted,
        );
      }
    }
  }
}

export function updatePlankton(reef: Reef, step: StepContext): void {
  const { dt, currentStrength } = step;
  bloomPlankton(reef, dt);
  for (const pl of reef.plankton) {
    pl.sparkleFlash = Math.max(0, pl.sparkleFlash - dt * 2.6);
    pl.cooldown = Math.max(0, pl.cooldown - dt);
    pl.x += (pl.vx + currentStrength * 0.18) * dt;
    pl.y = Math.min(BALANCE.plankton.maxDepth, pl.y + BALANCE.plankton.sinkSpeed * dt);
    if (pl.x < 8) {
      pl.x = GRID_W - 8;
    } else if (pl.x > GRID_W - 8) {
      pl.x = 8;
    }
    if (pl.cooldown <= 0) {
      for (let wIdx = 0; wIdx < reef.pulseWaves.length; wIdx++) {
        const w = reef.pulseWaves[wIdx];
        if (w.sourceKind === 'plankton' || w.id === pl.lastWaveId) continue;
        const dist = Math.hypot(pl.x - w.x, pl.y - w.y);
        if (Math.abs(dist - w.radius) <= 2.4 && w.alpha > 0.15) {
          pl.lastWaveId = w.id;
          pl.sparkleFlash = 1;
          pl.cooldown = 0.75;
          reef.synth.triggerPulseNote(
            'plankton',
            undefined,
            pl.x / GRID_W,
            pl.y / GRID_H,
            reef.isMuted,
          );
          break;
        }
      }
    }
  }
}

/** Plankton is born near the surface in proportion to the algae biomass, and fades away. */
function bloomPlankton(reef: Reef, dt: number): void {
  const { bloomRate, mortality } = BALANCE.plankton;
  let alive = reef.plankton.filter((pl) => !pl.eaten).length;
  reef.plankton = reef.plankton.filter((pl) => {
    if (pl.eaten) return false;
    if (alive <= MIN_PLANKTON || Math.random() >= mortality * dt) return true;
    alive--;
    return false;
  });

  const biomass = reef.algae.length / MAX_ALGAE_NODES;
  const births = bloomRate * biomass * (1 - alive / MAX_PLANKTON);
  if (alive >= MIN_PLANKTON && Math.random() >= births * dt) return;
  reef.plankton.push({
    id: reef.nextId++,
    eaten: false,
    x: 12 + Math.random() * (GRID_W - 24),
    y: 11 + Math.random() * 6,
    vx: (Math.random() < 0.5 ? 1 : -1) * (1.8 + Math.random() * 1.4),
    phase: Math.random() * Math.PI * 2,
    sparkleFlash: 0.6,
    cooldown: 0,
    lastWaveId: -1,
  });
}

export function updateClams(reef: Reef, step: StepContext): void {
  const { dt } = step;
  for (const clam of reef.clams) {
    clam.pulseFlash = Math.max(0, clam.pulseFlash - dt * 2.2);
    clam.chordShiftCooldown = Math.max(0, clam.chordShiftCooldown - dt);
    clam.openAmount = Math.max(0.08, clam.openAmount - dt * 0.42);
    const cy = getSandSurfaceY(clam.x) - 2;
    for (let wIdx = 0; wIdx < reef.pulseWaves.length; wIdx++) {
      const w = reef.pulseWaves[wIdx];
      if (w.sourceKind === 'clam' || w.sourceKind === 'detritivore' || w.id === clam.lastWaveId) {
        continue;
      }
      const dist = Math.hypot(clam.x - w.x, cy - w.y);
      if (Math.abs(dist - w.radius) <= 2.8 && w.alpha > 0.18) {
        clam.lastWaveId = w.id;
        clam.openAmount = 1;
        clam.pulseFlash = 1;
        if (clam.chordShiftCooldown <= 0) {
          clam.chordShiftCooldown = 2.6;
          reef.synth.shiftAlgaePadChord(1);
          reef.synth.triggerPulseNote(
            'clam',
            undefined,
            clam.x / GRID_W,
            cy / GRID_H,
            reef.isMuted,
          );
          if (reef.pulseWaves.length < MAX_PULSE_WAVES) {
            reef.pulseWaves.push({
              id: reef.nextId++,
              x: clam.x,
              y: cy - 1,
              radius: 1.5,
              maxRadius: 24,
              speed: 28,
              wavelength: 8,
              amplitude: 0.85,
              phaseOrigin: 0,
              sourceKind: 'clam',
              alpha: 0.85,
            });
          }
        }
        break;
      }
    }
  }
}
