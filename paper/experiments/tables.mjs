// Writes the LaTeX tables from the simulation's own parameters and from data/results.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { build, bundlePath } from './build.mjs';

await build();
globalThis.window = {};
const { RULE_PRESETS } = await import(bundlePath);
const R = JSON.parse(readFileSync(new URL('../data/results.json', import.meta.url)));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => Math.sqrt(a.reduce((s, v) => s + (v - mean(a)) ** 2, 0) / (a.length - 1));
const pm = (runs, g, d) => {
  const a = runs.map(g);
  return `$${mean(a).toFixed(d)}\\pm${sd(a).toFixed(d)}$`;
};
const COLS = [
  (r) => pm(r, (x) => x.meanH, 1),
  (r) => pm(r, (x) => x.meanP, 1),
  (r) => pm(r, (x) => x.meanA, 0),
  (r) => pm(r, (x) => x.booms, 1),
  (r) => pm(r, (x) => 100 * x.absentP, 0),
  (r) => pm(r, (x) => 100 * x.absentSpecies[2], 0),
  (r) => pm(r, (x) => x.eatenPerMin.reduce((a, b) => a + b), 1),
  (r) => pm(r, (x) => x.starvedH, 1),
  (r) => pm(r, (x) => x.pairs.sameNear, 2),
];
const row = (label, key) => `${label} & ${COLS.map((c) => c(R[key])).join(' & ')} \\\\`;
const save = (file, lines) => writeFileSync(new URL(`../tables/${file}.tex`, import.meta.url), `${lines.join('\n')}\n`);
save('ablation', [
  row('Full model (\\emph{Harmonic Lock})', 'preset/balanced'),
  row('\\emph{Algae Chorus} preset', 'preset/reef_symbiosis'),
  row('\\emph{Sync Surge} preset', 'preset/grazing_frenzy'),
  '\\midrule',
  row('No wave torque', 'ablation/waveTorque'),
  row('No neighbour torque', 'ablation/neighborTorque'),
  row('No phase coupling at all', 'ablation/bothTorques'),
  row('$\\kappa=0$ (also no alignment)', 'coupling/0'),
  '\\midrule',
  row('No school focus ($h=0$)', 'ablation/type3'),
  row('No predation', 'ablation/predation'),
  row('No frond limit ($n_{\\max}\\to\\infty$)', 'ablation/frond'),
  row('No plankton feeding', 'ablation/plankton'),
  row('No algae shelter', 'ablation/shelter'),
  row('No jellyfish', 'ablation/jellyfish'),
  '\\midrule',
  row('$1/\\Delta t=20$ Hz', 'fps/20'),
  row('$1/\\Delta t=60$ Hz', 'fps/60'),
  row('$1/\\Delta t=120$ Hz', 'fps/120'),
]);
const F = ['Clownfish', 'Neon Tetra', 'Royal Tang', 'Barracuda'];
const names = { balanced: 'Harmonic Lock', reef_symbiosis: 'Algae Chorus', grazing_frenzy: 'Sync Surge' };
const presets = [];
const surf = [];
for (const [key, title] of Object.entries(names)) {
  if (presets.length) { presets.push('\\midrule'); surf.push('\\midrule'); }
  presets.push(`\\multicolumn{13}{l}{\\emph{${title}}}\\\\`);
  surf.push(`\\multicolumn{9}{l}{\\emph{${title}}}\\\\`);
  Object.values(RULE_PRESETS[key].profiles).forEach((p, i) => {
    presets.push(`${F[i]} & ${[p.baseOmega, ...p.phaseCoupling, p.pulseRadius, p.pulseSpeed, p.pulseWavelength, p.pulseAmplitude, p.isPredator ? '--' : Math.max(0.45, p.grazingRate), p.cruiseSpeed, p.maxSpeed].map((v) => `$${v}$`).join(' & ').replaceAll('$--$', '--')} \\\\`);
    const g = p.crestSurfGain;
    surf.push(`${F[i]} & ${[g.herbivore, g.predator, g.algae, g.pellet, g.jellyfish, g.clam, g.detritivore, g.plankton].map((v) => `$${v}$`).join(' & ')} \\\\`);
  });
}
save('presets', presets);
save('surf', surf);

const b = R['preset/balanced'];
for (const k of ['H', 'P', 'A', 'Z']) console.log(k, [0, 1, 2].map((i) => pm(b, (x) => x[k][i], 1)).join(' '));
const closed = (k) => R[k].map((x) => x.predExtinct).sort((a, z) => a - z);
console.log('closed predators', closed('closed/full').join(' '), '|', closed('closed/type3').join(' '));
console.log('kills share', [0, 1, 2].map((i) => pm(b, (x) => x.eatenPerMin[i] / x.eatenPerMin.reduce((p, q) => p + q), 2)), 'abundance share', [0, 1, 2].map((i) => pm(b, (x) => x.species[i] / x.meanH, 2)));
console.log('max waves', Math.max(...Object.values(R).flat().map((x) => x.maxWaves)), 'finite', Object.values(R).flat().every((x) => x.finite), 'runs', Object.values(R).flat().length);
console.log('algae trough corr', [-30, -20, -10, 0, 10, 20].map((l) => [l, mean(b.map((x) => x.algaeLagCorr[l + 30])).toFixed(2)].join(':')).join(' '));
console.log('period s', pm(b, (x) => 1500 / x.booms, 0), 'lag', pm(b, (x) => x.lag, 1), pm(b, (x) => x.lagCorr, 2), 'plankton/min', pm(b, (x) => x.snacks, 0), 'sp', [0, 1, 2].map((i) => pm(b, (x) => x.species[i], 1)), 'spAbs', [0, 1, 2].map((i) => pm(b, (x) => 100 * x.absentSpecies[i], 0)));
const t3 = R['ablation/type3'];
console.log('type3 sp', [0, 1, 2].map((i) => pm(t3, (x) => x.species[i], 2)), [0, 1, 2].map((i) => pm(t3, (x) => 100 * x.absentSpecies[i], 0)), 'herb absent', pm(t3, (x) => 100 * x.absentH, 0));
const np = R['ablation/predation'];
console.log('nopred sp', [0, 1, 2].map((i) => pm(np, (x) => x.species[i], 1)));
