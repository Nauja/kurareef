// Draws the paper's pictures with the app's own sprites and renderer, and writes the plot data:
// node paper/experiments/figures.mjs  (needs data/results.json from experiments.mjs)
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';
import { build, bundlePath, seedRandom } from './build.mjs';

await build();
globalThis.window = {};
const { createReef, reseedReef, stepReef, renderFrame, SPRITES, RULE_PRESETS, BALANCE } = await import(bundlePath);
const out = (p) => new URL(`../${p}`, import.meta.url);

// ---- a canvas that only knows fillRect, and a PNG writer
const parse = (s) => {
  if (s[0] === '#') return [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16)).concat(1);
  const v = s.match(/[\d.]+/g).map(Number);
  return v.length === 3 ? [...v, 1] : v;
};
class Recorder {
  rects = [];
  ox = 0;
  fillStyle = '#000000';
  save() {}
  restore() {}
  translate(x) { this.ox += x; }
  fillRect(x, y, w, h) { this.rects.push([x + this.ox, y, w, h, this.fillStyle]); }
}
function raster(rects, x0, y0, w, h) {
  const px = new Float64Array(w * h * 4);
  for (const [rx, ry, rw, rh, style] of rects) {
    const [r, g, b, a] = parse(style);
    for (let y = Math.max(0, ry - y0); y < Math.min(h, ry - y0 + rh); y++)
      for (let x = Math.max(0, rx - x0); x < Math.min(w, rx - x0 + rw); x++) {
        const i = (y * w + x) * 4;
        const A = a + px[i + 3] * (1 - a);
        [r, g, b].forEach((c, k) => { px[i + k] = A ? (c * a + px[i + k] * px[i + 3] * (1 - a)) / A : 0; });
        px[i + 3] = A;
      }
  }
  return { px, w, h };
}
function png({ px, w, h }, file, s) {
  const raw = Buffer.alloc((w * s * 4 + 1) * h * s);
  let o = 0;
  for (let y = 0; y < h * s; y++) {
    raw[o++] = 0;
    for (let x = 0; x < w * s; x++) {
      const i = (Math.floor(y / s) * w + Math.floor(x / s)) * 4;
      for (let k = 0; k < 3; k++) raw[o++] = Math.round(px[i + k]);
      raw[o++] = Math.round(px[i + 3] * 255);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const b = Buffer.alloc(body.length + 8);
    b.writeUInt32BE(data.length, 0);
    body.copy(b, 4);
    b.writeUInt32BE(crc32(body), body.length + 4);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w * s, 0);
  head.writeUInt32BE(h * s, 4);
  head.set([8, 6, 0, 0, 0], 8);
  writeFileSync(out(`figures/${file}.png`), Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}
const draw = (reef) => {
  const ctx = new Recorder();
  renderFrame(ctx, reef);
  return ctx.rects;
};

// ---- fish: straight from the sprite tables
['clownfish', 'tetra', 'tang', 'barracuda'].forEach((name, id) => {
  SPRITES[id].frames.forEach((rows, f) => {
    const rects = rows.flatMap((row, y) => [...row].flatMap((ch, x) => (SPRITES[id].palette[ch] ? [[x, y, 1, 1, SPRITES[id].palette[ch]]] : [])));
    png(raster(rects, 0, 0, rows[0].length, rows.length), `${name}${f}`, 24);
  });
});

// ---- the others have no sprite table: draw a tank with and without the creature, keep the difference
seedRandom(7);
const LIFE = ['fish', 'algae', 'nutrients', 'benthic', 'jellyfish', 'plankton', 'clams', 'pellets', 'bubbles', 'pulseWaves'];
const empty = createReef();
for (const k of LIFE) empty[k] = [];
const full = createReef();
for (let i = 0; i < 30 * 45; i++) stepReef(full, 1 / 30);
function creature(kind, items, file, time = 1) {
  empty.time = time;
  const key = (r) => r.join();
  const base = new Map();
  for (const r of draw(empty)) base.set(key(r), (base.get(key(r)) ?? 0) + 1);
  empty[kind] = items;
  const mine = draw(empty).filter((r) => {
    const n = base.get(key(r)) ?? 0;
    if (n) base.set(key(r), n - 1);
    return !n;
  });
  empty[kind] = [];
  const x0 = Math.min(...mine.map((r) => r[0]));
  const y0 = Math.min(...mine.map((r) => r[1]));
  png(raster(mine, x0, y0, Math.max(...mine.map((r) => r[0] + r[2])) - x0, Math.max(...mine.map((r) => r[1] + r[3])) - y0), file, 24);
}
const jelly = { ...full.jellyfish[0], x: 120, y: 50 };
creature('jellyfish', [{ ...jelly, oscPhase: 4, pulseFlash: 0 }], 'jellyfish0');
creature('jellyfish', [{ ...jelly, oscPhase: 1.5, pulseFlash: 1 }], 'jellyfish1');
const [crab, snail] = ['crab', 'snail'].map((kind) => ({ ...full.benthic.find((b) => b.kind === kind), x: 100, flash: 0 }));
creature('benthic', [crab], 'crab');
creature('benthic', [snail], 'snail');
creature('clams', [{ ...full.clams[0], openAmount: 0.08, pulseFlash: 0 }], 'clam0');
creature('clams', [{ ...full.clams[0], openAmount: 1, pulseFlash: 0 }], 'clam1');
creature('plankton', [{ ...full.plankton[0], sparkleFlash: 1 }], 'plankton');
creature('pellets', [{ id: 1, x: 100, y: 50, vy: 0, eaten: false }], 'pellet');
for (const hue of ['emerald', 'teal', 'lime']) {
  const sizes = new Map();
  for (const n of full.algae) if (n.hue === hue) sizes.set(n.rootId, (sizes.get(n.rootId) ?? 0) + 1);
  const root = [...sizes].sort((a, b) => b[1] - a[1])[0][0];
  creature('algae', full.algae.filter((n) => n.rootId === root), `algae-${hue}`);
}

// ---- a busy moment of the recorded run (seed 1001)
seedRandom(1001);
const reef = createReef();
reseedReef(reef);
reef.isMuted = true;
let best = null;
for (let i = 1; i <= 30 * 600; i++) {
  stepReef(reef, 1 / 30);
  if (i % 30) continue;
  const n = [0, 1, 2, 3].map((s) => reef.fish.filter((f) => f.species === s).length);
  const rings = new Set(reef.pulseWaves.map((w) => w.sourceKind)).size;
  const score = Math.min(n[0], 4) + Math.min(n[1], 4) + Math.min(n[2], 4) + 2 * Math.min(n[3], 3) + rings + reef.algae.length / 40;
  if (!best || score > best.score) best = { score, t: reef.time, n, algae: reef.algae.length, R: reef.orderParam, rects: draw(reef) };
}
png(raster(best.rects, 0, 0, 240, 135), 'tank', 6);
console.log('tank', best.t.toFixed(0), best.n, best.algae, best.R.toFixed(2));

// ---- plot data
const R = JSON.parse(readFileSync(out('data/results.json')));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a) => Math.sqrt(a.reduce((s, v) => s + (v - mean(a)) ** 2, 0) / (a.length - 1));
const table = (file, head, rows) => writeFileSync(out(`data/${file}.dat`), `${[head, ...rows].map((r) => r.map((v) => (typeof v === 'number' ? +v.toFixed(5) : v)).join(' ')).join('\n')}\n`);
const stat = (runs, g) => [mean(runs.map(g)), sd(runs.map(g))];
table('series', ['t', 'clown', 'tetra', 'tang', 'P', 'H', 'A', 'Z', 'R'], R.series[0].rows.filter((r) => r[0] % 2 === 0));
const sweep = (prefix, at) => Object.keys(R).filter((k) => k.startsWith(prefix)).map((k) => [Number(k.slice(prefix.length)), R[k]]).concat([[at, R['preset/balanced']]]).sort((a, b) => a[0] - b[0]);
table('coupling', ['K', 'near', 'nearsd', 'far', 'farsd', 'cross', 'crosssd', 'pp', 'ppsd', 'H', 'Hsd', 'P', 'Psd'],
  sweep('coupling/', 1.25).map(([K, r]) => [K, ...['sameNear', 'sameFar', 'crossNear', 'predPrey'].flatMap((p) => stat(r, (x) => x.pairs[p])), ...stat(r, (x) => x.meanH), ...stat(r, (x) => x.meanP)]));
table('lag', ['lag', 'pred', 'predsd'], Array.from({ length: 121 }, (_, l) => [l - 60, ...stat(R['preset/balanced'], (x) => x.predLagCorr[l])]));

// ---- theory: frond equilibrium against light
const G = BALANCE.algae;
const frond = (L) => {
  // Largest n at which the average node of a full-height frond breaks even; roots sit near y=120.
  const gain = (y) => G.photosynthesis * L * Math.exp((-1.25 * (y - 14)) / 107) * 0.85;
  const cost = (d) => G.respiration + d * G.respirationPerDepth;
  return { root: Math.max(0, G.frondCapacity * (1 - cost(0) / gain(120))), tip: Math.max(0, G.frondCapacity * (1 - cost(13) / gain(94))) };
};
table('light', ['L', 'H', 'Hsd', 'P', 'Psd', 'A', 'Asd', 'Aroot', 'Atip'],
  sweep('light/', 68).map(([L, r]) => [L, ...stat(r, (x) => x.meanH), ...stat(r, (x) => x.meanP), ...stat(r, (x) => x.meanA), 7 * frond(L / 100).root, 7 * frond(L / 100).tip]));
console.log('critical light root/tip', G.respiration / (0.9 * 0.85 * Math.exp((-1.25 * 106) / 107)), (G.respiration + 13 * G.respirationPerDepth) / (0.9 * 0.85 * Math.exp((-1.25 * 80) / 107)), 'cap at .68', 7 * frond(0.68).root, 7 * frond(0.68).tip);

// ---- theory: phase shift one passing pulse gives a fish swimming away from the source at v
const prof = RULE_PRESETS.balanced.profiles;
function kick(species, v, d0 = 12) {
  const p = prof[species];
  const k = (2 * Math.PI) / p.pulseWavelength;
  const b = Math.max(4.5, 0.75 * p.pulseWavelength);
  let top = 0;
  for (let j = 0; j < 48; j++) {
    let th = (j / 48) * 2 * Math.PI;
    const start = th;
    let t = 0;
    const dt = 1 / 2000;
    for (;; t += dt) {
      const r = 1.5 + p.pulseSpeed * t;
      const a = 1 - r / p.pulseRadius;
      const d = d0 + v * t;
      if (a < 0.03) break;
      const env = Math.exp(-((d - r) ** 2) / (2 * b * b)) * a;
      const torque = d <= p.pulseRadius * 1.15 && env >= 0.03 ? p.phaseCoupling[species] * 1.25 * p.pulseAmplitude * env * Math.sin(-k * (d - r) - th) : 0;
      th += (p.baseOmega + torque) * dt;
    }
    top = Math.max(top, Math.abs(th - start - p.baseOmega * t));
  }
  return top;
}
const speeds = Array.from({ length: 56 }, (_, v) => v);
table('kick', ['v', 'clown', 'tetra', 'tang'], speeds.map((v) => [v, kick(0, v), kick(1, v), kick(2, v)]));
for (const s of [0, 1, 2, 3]) {
  const p = prof[s];
  console.log(p.name, 'v*', (p.pulseSpeed - (p.baseOmega * p.pulseWavelength) / 2 / Math.PI).toFixed(1), 'pass freq', ((2 * Math.PI * p.pulseSpeed) / p.pulseWavelength).toFixed(1), 'kick rest', s < 3 ? kick(s, 0).toFixed(3) : '', 'max', s < 3 ? Math.max(...speeds.map((v) => kick(s, v))).toFixed(2) : '');
}

// ---- theory: locking distance of an isolated pair, d* = 24 ln(0.65 K (Kij+Kji) / dOmega)
for (const [i, j] of [[0, 0], [1, 1], [2, 2], [3, 3], [0, 1], [0, 2], [1, 2], [0, 3], [1, 3], [2, 3]]) {
  const S = prof[i].phaseCoupling[j] + prof[j].phaseCoupling[i];
  const D = i === j ? prof[i].baseOmega * 0.24 : Math.abs(prof[i].baseOmega - prof[j].baseOmega);
  const ratio = (0.65 * 1.25 * Math.abs(S)) / D;
  console.log('pair', i, j, 'S', S.toFixed(2), 'dOmega', D.toFixed(2), 'c|S|', (0.65 * 1.25 * Math.abs(S)).toFixed(2), 'd*', ratio > 1 ? (24 * Math.log(ratio)).toFixed(1) : 'never', 'kappa_c', (D / 0.65 / Math.abs(S)).toFixed(2));
}
