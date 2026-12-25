// Regenerates the measurements of the paper: node paper/experiments/experiments.mjs [group ...]
// With group names (preset, coupling, light, fps, ablation, closed, series) only those are rerun.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { build } from './build.mjs';

await build();
const SEEDS = Array.from({ length: 20 }, (_, i) => 1001 + i);
const jobs = [];
const group = (name, job, seeds = SEEDS) => {
  for (const seed of seeds) jobs.push({ name, job: { seed, ...job } });
};

for (const preset of ['balanced', 'reef_symbiosis', 'grazing_frenzy']) group(`preset/${preset}`, { preset });
for (const K of [0, 0.5, 1, 1.5, 2, 2.5, 3]) group(`coupling/${K}`, { params: { kuramotoCoupling: K } });
for (const L of [10, 20, 30, 40, 50, 60, 80, 100]) group(`light/${L}`, { params: { lightIntensity: L } });
for (const fps of [20, 60, 120]) group(`fps/${fps}`, { fps }, SEEDS.slice(0, 10));

const NO_TYPE3 = { predator: { schoolHalf: 0 } };
group('ablation/type3', { balance: NO_TYPE3 });
group('ablation/frond', { balance: { algae: { frondCapacity: 1e9 } } });
group('ablation/plankton', { balance: { plankton: { typicalAffinity: 1e9 } } });
group('ablation/shelter', { balance: { algae: { shelter: 0 } } });
group('ablation/predation', { balance: { predator: { strikeRange: 0, catchRadius: 0 } } });
group('ablation/jellyfish', { noJelly: true });
group('ablation/waveTorque', { ablate: { waveTorque: true } });
group('ablation/neighborTorque', { ablate: { neighborTorque: true } });
group('ablation/bothTorques', { ablate: { waveTorque: true, neighborTorque: true } });
group('closed/full', { ablate: { immigration: true } });
group('closed/type3', { ablate: { immigration: true }, balance: NO_TYPE3 });
jobs.push({ name: 'series', job: { seed: 1001, series: true } });

const wanted = process.argv.slice(2);
if (wanted.length) jobs.splice(0, jobs.length, ...jobs.filter(({ name }) => wanted.includes(name.split('/')[0])));
const file = new URL('../data/results.json', import.meta.url);
const results = {};
let next = 0;
let done = 0;
await Promise.all(
  Array.from({ length: Math.max(1, availableParallelism() - 4) }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./run.mjs', import.meta.url));
    const give = () => {
      if (next >= jobs.length) return worker.terminate().then(resolve);
      worker.postMessage({ id: next, job: jobs[next++].job });
    };
    worker.on('error', reject);
    worker.on('message', ({ id, result }) => {
      (results[jobs[id].name] ??= []).push({ seed: jobs[id].job.seed, ...result });
      done++;
      give();
    });
    give();
  })),
);
for (const runs of Object.values(results)) runs.sort((a, b) => a.seed - b.seed);
const previous = wanted.length && existsSync(file) ? JSON.parse(readFileSync(file)) : {};
writeFileSync(file, JSON.stringify({ ...previous, ...results }));
console.log(`${done} runs`);
