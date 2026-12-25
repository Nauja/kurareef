import { describe, expect, it } from 'vitest';
import { createReef, type Reef, stepReef } from '../src/simulation/reef';
import { countFish, FPS, seedRandom } from './ecology';

/** Runs the reef and returns the largest populations seen on the way. */
function run(reef: Reef, minutes: number) {
  const peak = { herbivores: 0, predators: 0 };
  for (let i = 0; i < minutes * 60 * FPS; i++) {
    stepReef(reef, 1 / FPS);
    const { herbivores, predators } = countFish(reef);
    peak.herbivores = Math.max(peak.herbivores, herbivores);
    peak.predators = Math.max(peak.predators, predators);
  }
  return peak;
}

function mutedReef(): Reef {
  seedRandom(1);
  const reef = createReef();
  reef.isMuted = true;
  return reef;
}

describe('extinction', () => {
  it('lets the last fish starve', () => {
    const reef = mutedReef();
    reef.params.lightIntensity = 0;
    run(reef, 10);
    expect(countFish(reef)).toEqual({ herbivores: 0, predators: 0 });
  }, 30_000);

  it('brings barracudas back once there is prey again', () => {
    const reef = mutedReef();
    reef.fish = reef.fish.filter((fish) => fish.species !== 3);
    expect(run(reef, 4).predators).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it('recovers from an empty tank', () => {
    const reef = mutedReef();
    reef.fish = [];
    const peak = run(reef, 6);
    expect(peak.herbivores).toBeGreaterThanOrEqual(10);
    expect(peak.predators).toBeGreaterThanOrEqual(2);
  }, 30_000);

  it('recovers when the light returns after a long night', () => {
    const reef = mutedReef();
    reef.params.lightIntensity = 0;
    run(reef, 10);
    reef.params.lightIntensity = 68;
    const peak = run(reef, 8);
    expect(peak.herbivores).toBeGreaterThanOrEqual(10);
    expect(peak.predators).toBeGreaterThanOrEqual(2);
  }, 30_000);
});
