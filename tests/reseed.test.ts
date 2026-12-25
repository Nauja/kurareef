import { describe, expect, it } from 'vitest';
import { createReef, reseedReef, stepReef } from '../src/simulation/reef';
import { countFish, FPS, seedRandom } from './ecology';

describe('reseedReef', () => {
  it('restarts the populations but keeps the settings and the sound', () => {
    seedRandom(1);
    const reef = createReef();
    const { synth } = reef;
    const params = { ...reef.params, tempoBpm: 140, lightIntensity: 90 };
    reef.params = params;
    reef.isMuted = true;
    for (let i = 0; i < 60 * FPS; i++) stepReef(reef, 1 / FPS);

    reseedReef(reef);

    expect(reef.time).toBe(0);
    expect(reef.history).toHaveLength(1);
    expect(reef.pulseWaves).toHaveLength(0);
    expect(countFish(reef)).toEqual({ herbivores: 12, predators: 2 });
    expect(reef.params).toBe(params);
    expect(reef.isMuted).toBe(true);
    expect(reef.synth).toBe(synth);
  });

  it('lays the tank out differently each time', () => {
    seedRandom(1);
    const reef = createReef();
    const layout = () => [...reef.fish, ...reef.algae].map((life) => Math.round(life.x)).join();
    reseedReef(reef);
    const first = layout();
    reseedReef(reef);
    expect(layout()).not.toBe(first);
  });
});
