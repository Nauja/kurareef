import { BALANCE } from './balance';
import { GRID_H, GRID_W, MAX_ALGAE_NODES, MAX_BRANCH_DEPTH, SURFACE_LIMIT } from './constants';
import type { Reef } from './reef';
import type { AlgaeNode, StepContext } from './types';
import { getSandSurfaceY } from './world';

export function updateAlgae(reef: Reef, step: StepContext): void {
  const { dt, t, tempoScale, lightNorm } = step;
  const algaeNodes = reef.algae;
  const frondSizes = new Map<number, number>();
  for (const node of algaeNodes) {
    frondSizes.set(node.rootId, (frondSizes.get(node.rootId) ?? 0) + 1);
  }
  const newAlgaeNodes: AlgaeNode[] = [];
  const survivingAlgae: AlgaeNode[] = [];
  const algaeTips: AlgaeNode[] = [];
  for (let i = 0; i < algaeNodes.length; i++) {
    const node = algaeNodes[i];
    node.age += dt;
    if (node.childrenCount === 0 && node.depth >= 1) {
      algaeTips.push(node);
    }
    const depthFromSurface = Math.max(0, node.worldY - SURFACE_LIMIT);
    const opticalDepth = depthFromSurface / (GRID_H - 28);
    const causticBoost = 0.85 + 0.25 * Math.sin(node.worldX * 0.11 - t * 0.6);
    // Logistic growth, per frond: the closer to its carrying capacity, the more it shades itself.
    const freeSpace = Math.max(
      0,
      1 - (frondSizes.get(node.rootId) ?? 0) / BALANCE.algae.frondCapacity,
    );
    const photosynthesis =
      BALANCE.algae.photosynthesis *
      lightNorm *
      Math.exp(-1.25 * opticalDepth) *
      causticBoost *
      freeSpace;
    const respiration = BALANCE.algae.respiration + node.depth * BALANCE.algae.respirationPerDepth;
    node.energy += (photosynthesis - respiration) * dt;
    if (
      node.energy >= 1.05 &&
      node.depth < MAX_BRANCH_DEPTH &&
      algaeNodes.length + newAlgaeNodes.length < MAX_ALGAE_NODES &&
      node.worldY > SURFACE_LIMIT + 8
    ) {
      const branchProb = node.childrenCount === 0 ? 0.72 : 0.14;
      if (node.childrenCount < 2 && Math.random() < branchProb) {
        node.energy -= 0.74;
        const isLateral = node.childrenCount === 1;
        node.childrenCount += 1;
        const hash = Math.sin(node.id * 12.9898 + node.depth * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        let dx = 0;
        if (isLateral) {
          dx = frac < 0.5 ? -2 : 2;
        } else {
          dx = frac < 0.34 ? -1 : frac > 0.66 ? 1 : 0;
        }
        const dy = -2;
        newAlgaeNodes.push({
          id: reef.nextId++,
          parentId: node.id,
          rootId: node.rootId,
          x: Math.max(8, Math.min(GRID_W - 8, node.x + dx)),
          y: Math.max(SURFACE_LIMIT + 6, node.y + dy),
          localOffsetX: dx,
          localOffsetY: dy,
          depth: node.depth + 1,
          energy: 0.32,
          age: 0,
          hue: node.hue,
          phase: node.phase + (isLateral ? 0.45 : 0.08),
          freq: node.freq,
          childrenCount: 0,
          worldX: node.worldX + dx,
          worldY: node.worldY + dy,
        });
      } else {
        node.energy = 0.85;
      }
    }
    const starvedTip =
      node.parentId !== null &&
      node.childrenCount === 0 &&
      node.energy <= -0.35 &&
      algaeNodes.length > 24;
    if (starvedTip) {
      const parent = algaeNodes.find((p) => p.id === node.parentId);
      if (parent && parent.childrenCount > 0) {
        parent.childrenCount -= 1;
      }
    } else {
      node.energy = Math.max(-0.4, node.energy);
      survivingAlgae.push(node);
    }
  }
  if (newAlgaeNodes.length > 0 || survivingAlgae.length !== algaeNodes.length) {
    reef.algae = survivingAlgae.concat(newAlgaeNodes);
  }
  const algaePulseInterval = Math.max(0.55, (2.3 - lightNorm * 1.45) / Math.max(0.4, tempoScale));
  if (lightNorm > 0.08 && algaeTips.length > 0 && t - reef.algaePulseClock >= algaePulseInterval) {
    reef.algaePulseClock = t;
    let brightestTip = algaeTips[0];
    for (let k = 1; k < algaeTips.length; k++) {
      if (algaeTips[k].energy > brightestTip.energy) {
        brightestTip = algaeTips[k];
      }
    }
    reef.pulseWaves.push({
      id: reef.nextId++,
      x: brightestTip.worldX,
      y: brightestTip.worldY,
      radius: 1.5,
      maxRadius: 36 + lightNorm * 16,
      speed: 32,
      wavelength: 9,
      amplitude: 0.75 + lightNorm * 0.65,
      phaseOrigin: (t * 3.8) % (Math.PI * 2),
      sourceKind: 'algae',
      sourceId: brightestTip.id,
      alpha: 0.85,
    });
    reef.synth.accentAlgaePad(0.55 + lightNorm * 0.45);
    reef.synth.triggerPulseNote(
      'algae',
      undefined,
      brightestTip.worldX / GRID_W,
      brightestTip.worldY / GRID_H,
      reef.isMuted,
    );
  }
}

/** Bends each frond with the current. Feeding and light use these swayed positions. */
export function swayAlgae(reef: Reef): void {
  const t = reef.time;
  const normCurrent = reef.params.currentSpeed / 100;
  const waveSpeed = 1.3 + normCurrent * 2.8;
  const waveAmp = 1.5 + normCurrent * 4.2;
  const steadyLean = normCurrent * 7.2;
  const algaeNodes = reef.algae;
  const nodeMap = new Map<number, AlgaeNode>();
  for (const node of algaeNodes) {
    nodeMap.set(node.id, node);
  }
  for (const node of algaeNodes) {
    const parent = node.parentId !== null ? nodeMap.get(node.parentId) : undefined;
    if (!parent) {
      node.worldX = node.x;
      node.worldY = getSandSurfaceY(node.x);
    } else {
      const frac = Math.min(1, node.depth / MAX_BRANCH_DEPTH);
      const bendCurve = Math.pow(frac, 1.35);
      const travelingWave = Math.sin(t * waveSpeed * node.freq + node.phase - node.depth * 0.36);
      const harmonicRipple = Math.sin(
        t * (waveSpeed * 1.65) + node.phase * 1.5 - node.depth * 0.62,
      );
      const swayDelta =
        bendCurve *
        (travelingWave * (waveAmp * 0.28) + harmonicRipple * (waveAmp * 0.08) + steadyLean * 0.24);
      node.worldX = parent.worldX + node.localOffsetX + swayDelta;
      node.worldY = parent.worldY + node.localOffsetY;
    }
  }
}

/** Removes the tips eaten this step. Mutates `reef.algae`. */
export function removeGrazedAlgae(reef: Reef, grazedNodeIds: Set<number>): void {
  if (grazedNodeIds.size > 0) {
    const parentLossCounts = new Map<number, number>();
    for (const node of reef.algae) {
      if (grazedNodeIds.has(node.id) && node.parentId !== null) {
        parentLossCounts.set(node.parentId, (parentLossCounts.get(node.parentId) ?? 0) + 1);
      }
    }
    reef.algae = reef.algae
      .filter((node) => !grazedNodeIds.has(node.id))
      .map((node) => {
        const lost = parentLossCounts.get(node.id);
        if (lost) {
          node.childrenCount = Math.max(0, node.childrenCount - lost);
        }
        return node;
      });
  }
}
