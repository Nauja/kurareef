import { afterEach, expect, it } from 'vitest';
import {
  MAX_ALGAE_NODES,
  MAX_HERBIVORE_POP,
  MAX_PLANKTON,
  MAX_PREDATOR_POP,
  MIN_PLANKTON,
} from '../src/simulation/constants';
import { createReef, type Reef, reseedReef, stepReef } from '../src/simulation/reef';
import type { RulePresetKey } from '../src/simulation/types';

export const FPS = 30;
const SEEDS = [1, 2, 3];

const realRandom = Math.random;

/**
 * Replaces Math.random with a repeatable sequence (mulberry32). A plain function, because a
 * spy would record millions of calls.
 */
export function seedRandom(seed: number): void {
  let state = seed * 7919;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

afterEach(() => {
  Math.random = realRandom;
});

export function countFish(reef: Reef) {
  const predators = reef.fish.filter((fish) => fish.species === 3).length;
  return { herbivores: reef.fish.length - predators, predators };
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Counts the times a population climbs to `high` after having fallen to `low`. */
function countBooms(values: number[], low: number, high: number): number {
  let booms = 0;
  let wasLow = true;
  for (const value of values) {
    if (value <= low) wasLow = true;
    else if (value >= high && wasLow) {
      booms++;
      wasLow = false;
    }
  }
  return booms;
}

/** Runs the reef under a preset and checks that its populations keep rising and falling. */
export function checkEcology(preset: RulePresetKey): void {
  const run = (seed: number) => {
    seedRandom(seed);
    const reef = createReef();
    reseedReef(reef);
    reef.params.rulePreset = preset;
    reef.isMuted = true;

    const herbivores: number[] = [];
    const predators: number[] = [];
    const algae: number[] = [];
    const plankton: number[] = [];
    const sync: number[] = [];
    for (let second = 0; second < 12 * 60; second++) {
      for (let frame = 0; frame < FPS; frame++) stepReef(reef, 1 / FPS);
      const fish = countFish(reef);
      herbivores.push(fish.herbivores);
      predators.push(fish.predators);
      algae.push(reef.algae.length);
      plankton.push(reef.plankton.length);
      sync.push(reef.orderParam);
    }

    expect(reef.fish.every((f) => Number.isFinite(f.x + f.y + f.energy + f.oscPhase))).toBe(true);

    // Nothing outgrows its cap.
    expect(Math.max(...herbivores)).toBeLessThanOrEqual(MAX_HERBIVORE_POP);
    expect(Math.max(...predators)).toBeLessThanOrEqual(MAX_PREDATOR_POP);
    expect(Math.max(...algae)).toBeLessThanOrEqual(MAX_ALGAE_NODES);
    expect(Math.max(...plankton)).toBeLessThanOrEqual(MAX_PLANKTON);

    // Booms keep coming back, in the second half as well: the reef neither dies nor settles.
    expect(countBooms(herbivores, 5, 10)).toBeGreaterThanOrEqual(3);
    expect(countBooms(herbivores.slice(6 * 60), 5, 10)).toBeGreaterThanOrEqual(1);
    expect(countBooms(predators, 1, 3)).toBeGreaterThanOrEqual(3);
    expect(median(algae)).toBeGreaterThan(40);
    // The tank starts with 18 plankton, so look at blooms after the first minute.
    expect(Math.max(...plankton.slice(60))).toBeGreaterThan(MIN_PLANKTON * 3);

    // Synchronization stays between noise and lockstep.
    expect(mean(sync)).toBeGreaterThan(0.25);
    expect(mean(sync)).toBeLessThan(0.75);
  };

  it.each(SEEDS)(`${preset} keeps cycling for 12 minutes (seed %i)`, run, 30_000);
}
