import { GRID_H, GRID_W } from './constants';
import type {
  AlgaeNode,
  AlgaeSeed,
  BenthicCleaner,
  Bubble,
  Clam,
  Fish,
  Jellyfish,
  Nutrient,
  Plankton,
  Rock,
  Shell,
  SpeciesId,
} from './types';

function getSpeciesForIndex(idx: number): SpeciesId {
  if (idx % 6 === 4) return 3;
  const herbivoreRank = idx - Math.floor((idx + 1) / 6);
  return (herbivoreRank % 3) as SpeciesId;
}
export function createInitialFish(count: number): Fish[] {
  const list: Fish[] = [];
  for (let i = 0; i < count; i++) {
    const species = getSpeciesForIndex(i);
    const isPred = species === 3;
    const angle = (i * 2.39996) % (Math.PI * 2);
    const speed = isPred ? 21 : 22 + (i % 5) * 4.5;
    list.push({
      id: i + 1,
      x: isPred ? GRID_W * 0.72 : 24 + ((i * 37) % (GRID_W - 48)),
      y: isPred ? GRID_H * 0.38 : 22 + ((i * 29) % (GRID_H - 46)),
      vx: Math.cos(angle) * speed || (i % 2 === 0 ? 24 : -24),
      vy: Math.sin(angle) * (speed * 0.45),
      species,
      phase: i * 1.1,
      oscPhase: ((i * 1.61803) % 1) * Math.PI * 2,
      freqScale: 0.92 + ((i * 7) % 5) * 0.04,
      pulseFlash: 0,
      lastNoteTime: -1,
      sizeScale: isPred ? 1.25 : 1,
      grazingCooldown: (i % 4) * 0.3,
      energy: isPred ? 0.58 + (i % 3) * 0.12 : 0.62 + (i % 4) * 0.08,
      reproCooldown: 1.5 + (i % 3) * 0.8,
      burstTimer: 0,
    });
  }
  return list;
}
export const STATIC_ROCKS: Rock[] = [
  { x: 14, w: 26, h: 12, shade: 0 },
  { x: 34, w: 18, h: 8, shade: 1 },
  { x: 112, w: 22, h: 9, shade: 1 },
  { x: 178, w: 30, h: 14, shade: 0 },
  { x: 202, w: 20, h: 9, shade: 1 },
];
const ALGAE_SEED_SPECS: AlgaeSeed[] = [
  { baseX: 18, hue: 'emerald', phase: 0.2, freq: 1.15, initialSteps: 4 },
  { baseX: 26, hue: 'teal', phase: 1.4, freq: 0.95, initialSteps: 5 },
  { baseX: 64, hue: 'emerald', phase: 2.3, freq: 1.05, initialSteps: 4 },
  { baseX: 121, hue: 'teal', phase: 0.9, freq: 1.2, initialSteps: 5 },
  { baseX: 129, hue: 'emerald', phase: 2.1, freq: 0.92, initialSteps: 4 },
  { baseX: 185, hue: 'emerald', phase: 1.8, freq: 0.96, initialSteps: 5 },
  { baseX: 215, hue: 'lime', phase: 0.5, freq: 1.1, initialSteps: 4 },
];
/** `jitter` moves each frond sideways by up to that many pixels. */
export function createInitialAlgae(jitter = 0): { nodes: AlgaeNode[]; nextId: number } {
  const nodes: AlgaeNode[] = [];
  let nextId = 1;
  for (const spec of ALGAE_SEED_SPECS) {
    const baseX = Math.round(spec.baseX + (Math.random() * 2 - 1) * jitter);
    const rootY = getSandSurfaceY(baseX);
    const rootId = nextId++;
    nodes.push({
      id: rootId,
      parentId: null,
      rootId,
      x: baseX,
      y: rootY,
      localOffsetX: 0,
      localOffsetY: 0,
      depth: 0,
      energy: 0.45,
      age: 0,
      hue: spec.hue,
      phase: spec.phase,
      freq: spec.freq,
      childrenCount: 0,
      worldX: baseX,
      worldY: rootY,
    });
    let parentIdx = nodes.length - 1;
    for (let step = 1; step <= spec.initialSteps; step++) {
      const parent = nodes[parentIdx];
      const dx = step % 2 === 0 ? 1 : -1;
      const dy = -2;
      const id = nextId++;
      parent.childrenCount += 1;
      nodes.push({
        id,
        parentId: parent.id,
        rootId,
        x: parent.x + dx,
        y: parent.y + dy,
        localOffsetX: dx,
        localOffsetY: dy,
        depth: step,
        energy: 0.35,
        age: 0,
        hue: spec.hue,
        phase: spec.phase,
        freq: spec.freq,
        childrenCount: 0,
        worldX: parent.x + dx,
        worldY: parent.y + dy,
      });
      parentIdx = nodes.length - 1;
    }
  }
  return { nodes, nextId };
}
export function createInitialNutrients(count: number): Nutrient[] {
  const list: Nutrient[] = [];
  for (let i = 0; i < count; i++) {
    list.push({
      id: i + 1,
      x: 8 + ((i * 23) % (GRID_W - 16)),
      y: 16 + ((i * 17) % (GRID_H - 36)),
      vx: 3 + (i % 4) * 1.4,
      vy: 1.5 + (i % 3) * 0.8,
      wobblePhase: i * 0.9,
      absorbed: false,
    });
  }
  return list;
}
export function createInitialBenthicCleaners(): BenthicCleaner[] {
  return [
    {
      id: 9001,
      kind: 'crab',
      x: 42,
      vx: 6.5,
      phase: 0.2,
      clickCooldown: 0,
      flash: 0,
      recycledCount: 0,
    },
    {
      id: 9002,
      kind: 'snail',
      x: 104,
      vx: 2.6,
      phase: 1.4,
      clickCooldown: 0,
      flash: 0,
      recycledCount: 0,
    },
    {
      id: 9003,
      kind: 'crab',
      x: 164,
      vx: -6.2,
      phase: 2.5,
      clickCooldown: 0,
      flash: 0,
      recycledCount: 0,
    },
    {
      id: 9004,
      kind: 'snail',
      x: 208,
      vx: -2.4,
      phase: 0.8,
      clickCooldown: 0,
      flash: 0,
      recycledCount: 0,
    },
  ];
}
export function createInitialJellyfish(): Jellyfish[] {
  return [
    {
      id: 9101,
      x: 78,
      y: 44,
      vx: 4.5,
      vy: -2,
      oscPhase: 0.6,
      naturalFreq: 2.15,
      pulseFlash: 0,
      lastNoteTime: -1,
    },
    {
      id: 9102,
      x: 162,
      y: 56,
      vx: -4.2,
      vy: 1.8,
      oscPhase: 3.7,
      naturalFreq: 1.95,
      pulseFlash: 0,
      lastNoteTime: -1,
    },
  ];
}
export function createInitialBioPlankton(): Plankton[] {
  const list: Plankton[] = [];
  for (let i = 0; i < 18; i++) {
    list.push({
      id: 9200 + i,
      eaten: false,
      x: 12 + ((i * 13) % (GRID_W - 24)),
      y: 11 + (i % 4) * 2,
      vx: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.7),
      phase: i * 0.85,
      sparkleFlash: 0,
      cooldown: 0,
      lastWaveId: -1,
    });
  }
  return list;
}
export function createInitialClams(): Clam[] {
  return [
    { id: 9301, x: 52, openAmount: 0.15, pulseFlash: 0, lastWaveId: -1, chordShiftCooldown: 0 },
    { id: 9302, x: 142, openAmount: 0.25, pulseFlash: 0, lastWaveId: -1, chordShiftCooldown: 0 },
    { id: 9303, x: 196, openAmount: 0.1, pulseFlash: 0, lastWaveId: -1, chordShiftCooldown: 0 },
  ];
}
export const STATIC_SHELLS: Shell[] = [
  { x: 48, yOffset: 3, kind: 'scallop' },
  { x: 96, yOffset: 5, kind: 'spiral' },
  { x: 156, yOffset: 4, kind: 'scallop' },
];
export function getSandSurfaceY(x: number): number {
  const base = GRID_H - 15;
  const dune =
    Math.sin(x * 0.045 + 0.6) * 2.2 +
    Math.cos(x * 0.11 - 0.4) * 1.1 +
    Math.sin(x * 0.23 + 1.2) * 0.4;
  return Math.round(base + dune);
}
export function createInitialBubbles(): Bubble[] {
  return [
    { x: 26, y: 110, vy: -12, wobblePhase: 0.4, size: 1 },
    { x: 70, y: 85, vy: -14, wobblePhase: 1.7, size: 2 },
    { x: 188, y: 100, vy: -11, wobblePhase: 2.5, size: 1 },
    { x: 191, y: 65, vy: -15, wobblePhase: 0.9, size: 1 },
    { x: 214, y: 95, vy: -13, wobblePhase: 3.1, size: 2 },
  ];
}

/** Shuffles where the drifting and swimming life starts, and where it is in its rhythm. */
export function scatterLife(life: {
  fish: Fish[];
  jellyfish: Jellyfish[];
  plankton: Plankton[];
  nutrients: Nutrient[];
}): void {
  const between = (min: number, max: number) => min + Math.random() * (max - min);
  for (const f of life.fish) {
    f.x = between(24, GRID_W - 24);
    f.y = between(24, GRID_H - 30);
    if (Math.random() < 0.5) f.vx = -f.vx;
    f.oscPhase = between(0, Math.PI * 2);
    f.freqScale = between(0.92, 1.08);
  }
  for (const jf of life.jellyfish) {
    jf.x = between(30, GRID_W - 30);
    jf.y = between(30, 70);
    jf.oscPhase = between(0, Math.PI * 2);
  }
  for (const drifter of [...life.plankton, ...life.nutrients]) {
    drifter.x = between(12, GRID_W - 12);
  }
}
