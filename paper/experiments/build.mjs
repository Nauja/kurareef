// Bundles the simulation exactly as the app ships it, and adds switches (globalThis.ABLATE)
// at the few places the ablation study needs. Every patched line must match exactly once.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const bundlePath = `${root}node_modules/.cache/kurareef-paper/sim.mjs`;

const PATCHES = {
  'fish.ts': [
    [
      'waveTorque / Math.max(1, waveWeight) + neighborTorque / Math.max(1, neighborWeight)',
      '(ABLATE.waveTorque ? 0 : waveTorque / Math.max(1, waveWeight)) + (ABLATE.neighborTorque ? 0 : neighborTorque / Math.max(1, neighborWeight))',
    ],
    ['projectedHerbivores < 3 &&', '!ABLATE.immigration && projectedHerbivores < 3 &&'],
    ['predatorsLeft === 0 &&', '!ABLATE.immigration && predatorsLeft === 0 &&'],
  ],
};

export async function build() {
  mkdirSync(`${root}node_modules/.cache/kurareef-paper`, { recursive: true });
  const bundle = await rolldown({
    input: 'virtual:entry',
    cwd: root,
    plugins: [
      {
        name: 'paper',
        resolveId: (id) => (id === 'virtual:entry' ? id : null),
        load: (id) =>
          id === 'virtual:entry'
            ? `globalThis.ABLATE ??= {};
               export { createReef, reseedReef, stepReef } from '${root}src/simulation/reef.ts';
               export { BALANCE } from '${root}src/simulation/balance.ts';
               export { RULE_PRESETS } from '${root}src/simulation/presets.ts';
               export { SPRITES } from '${root}src/rendering/sprites.ts';
               export { renderFrame } from '${root}src/rendering/renderFrame.ts';`
            : null,
        transform(code, id) {
          const patches = PATCHES[id.split('/').pop()];
          if (!patches || !id.includes('/simulation/')) return null;
          for (const [from, to] of patches) {
            if (code.split(from).length !== 2) throw new Error(`patch no longer matches: ${from}`);
            code = code.replace(from, to);
          }
          return { code };
        },
      },
    ],
  });
  await bundle.write({ file: bundlePath, format: 'esm' });
}

/** mulberry32, the generator the test suite uses. */
export function seedRandom(seed) {
  let state = seed * 7919;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
