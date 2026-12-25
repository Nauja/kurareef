// Runs one simulation job and returns its statistics. Used as a worker by experiments.mjs.
import { parentPort } from 'node:worker_threads';
import { bundlePath, seedRandom } from './build.mjs';

globalThis.window = {};
globalThis.ABLATE = {};
const { createReef, reseedReef, stepReef, BALANCE } = await import(bundlePath);
const DEFAULTS = structuredClone(BALANCE);

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))];
function corr(a, b) {
  const ma = mean(a);
  const mb = mean(b);
  let n = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < a.length; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    x += (a[i] - ma) ** 2;
    y += (b[i] - mb) ** 2;
  }
  return n / Math.sqrt(x * y || 1);
}
const lagged = (a, b, lag) =>
  lag >= 0 ? corr(a.slice(0, a.length - lag), b.slice(lag)) : lagged(b, a, -lag);

/** Position of the first peak of the autocorrelation after it has gone negative. */
function period(a) {
  const ac = Array.from({ length: 241 }, (_, l) => corr(a.slice(0, a.length - l), a.slice(l)));
  const start = ac.findIndex((v) => v < 0);
  if (start < 0) return NaN;
  let best = start;
  for (let l = start; l < ac.length; l++) if (ac[l] > ac[best]) best = l;
  return ac[best] > 0.1 ? best : NaN;
}
function booms(a, low, high) {
  let n = 0;
  let wasLow = true;
  for (const v of a) {
    if (v <= low) wasLow = true;
    else if (v >= high && wasLow) {
      n++;
      wasLow = false;
    }
  }
  return n;
}

export function run({ seed, preset = 'balanced', params = {}, balance = {}, ablate = {}, noJelly, minutes = 25, fps = 30, series }) {
  for (const k of Object.keys(DEFAULTS)) Object.assign(BALANCE[k], DEFAULTS[k], balance[k]);
  globalThis.ABLATE = ablate;
  seedRandom(seed);
  const reef = createReef();
  reseedReef(reef);
  Object.assign(reef.params, { rulePreset: preset }, params);
  reef.isMuted = true;
  if (noJelly) reef.jellyfish = [];

  const H = [];
  const P = [];
  const A = [];
  const Z = [];
  const S = [[], [], []];
  const R = [];
  const rows = [];
  // Mean cosine of the phase difference per kind of pair: 0 for independent phases, any N.
  const pairs = { sameNear: [0, 0], sameFar: [0, 0], crossNear: [0, 0], predPrey: [0, 0], all: [0, 0], tetraNear: [0, 0] };
  const add = (k, c) => {
    pairs[k][0] += c;
    pairs[k][1]++;
  };
  let eaten = [0, 0, 0];
  let starvedH = 0;
  let starvedP = 0;
  let snacks = 0;
  let maxWaves = 0;
  let predExtinct = null;
  let herbExtinct = null;
  const steps = fps * 60 * minutes;
  const sampleEvery = Math.max(1, Math.round(fps / 5));
  for (let i = 1; i <= steps; i++) {
    const before = reef.fish;
    stepReef(reef, 1 / fps);
    maxWaves = Math.max(maxWaves, reef.pulseWaves.length);
    for (const pl of reef.plankton) if (pl.eaten) snacks++;
    if (reef.fish !== before) {
      const alive = new Set(reef.fish);
      for (const f of before) {
        if (alive.has(f)) continue;
        if (f.species === 3) starvedP++;
        else if (f.energy <= 0) starvedH++;
        else eaten[f.species]++;
      }
    }
    if (i % sampleEvery === 0 && i > fps * 60) {
      const fs = reef.fish;
      if (fs.length) R.push(reef.orderParam);
      for (let a = 0; a < fs.length; a++) {
        for (let b = a + 1; b < fs.length; b++) {
          const c = Math.cos(fs[a].oscPhase - fs[b].oscPhase);
          const near = Math.hypot(fs[a].x - fs[b].x, fs[a].y - fs[b].y) < 44;
          add('all', c);
          if (fs[a].species === fs[b].species) {
            if (fs[a].species !== 3) add(near ? 'sameNear' : 'sameFar', c);
            if (fs[a].species === 1 && near) add('tetraNear', c);
          } else if (near) add(fs[a].species === 3 || fs[b].species === 3 ? 'predPrey' : 'crossNear', c);
        }
      }
    }
    if (i % fps === 0) {
      const n = [0, 0, 0, 0];
      for (const f of reef.fish) n[f.species]++;
      const h = n[0] + n[1] + n[2];
      H.push(h);
      P.push(n[3]);
      A.push(reef.algae.length);
      Z.push(reef.plankton.length);
      for (const k of [0, 1, 2]) S[k].push(n[k]);
      if (n[3] === 0) predExtinct ??= i / fps;
      if (h === 0) herbExtinct ??= i / fps;
      if (series) rows.push([i / fps, ...n, h, reef.algae.length, reef.plankton.length, reef.orderParam]);
    }
  }
  let lag = 0;
  for (let l = 0; l <= 60; l++) if (lagged(H, P, l) > lagged(H, P, lag)) lag = l;
  const q = (a) => [0.05, 0.5, 0.95].map((x) => quantile(a, x));
  const absent = (a) => a.filter((v) => v === 0).length / a.length;
  return {
    H: q(H), P: q(P), A: q(A), Z: q(Z),
    meanH: mean(H), meanP: mean(P), meanA: mean(A), meanZ: mean(Z),
    species: S.map(mean), absentSpecies: S.map(absent), absentH: absent(H), absentP: absent(P),
    booms: booms(H, 5, 10), period: period(H), lag, lagCorr: lagged(H, P, lag),
    algaeLagCorr: Array.from({ length: 61 }, (_, l) => lagged(H, A, l - 30)),
    predLagCorr: Array.from({ length: 121 }, (_, l) => lagged(H, P, l - 60)),
    R: mean(R), pairs: Object.fromEntries(Object.entries(pairs).map(([k, [s, n]]) => [k, s / n])),
    eatenPerMin: eaten.map((v) => v / minutes), starvedH: starvedH / minutes, starvedP: starvedP / minutes,
    snacks: snacks / minutes, maxWaves, predExtinct, herbExtinct,
    finite: reef.fish.every((f) => Number.isFinite(f.x + f.y + f.energy + f.oscPhase)),
    rows: series ? rows : undefined,
  };
}

parentPort?.on('message', ({ id, job }) => parentPort.postMessage({ id, result: run(job) }));
