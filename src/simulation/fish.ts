import { removeGrazedAlgae } from './algae';
import { BALANCE } from './balance';
import {
  FLOOR_LIMIT,
  GRID_H,
  GRID_W,
  HISTORY_LENGTH,
  LEFT_LIMIT,
  MAX_HERBIVORE_POP,
  MAX_PREDATOR_POP,
  MAX_PULSE_WAVES,
  RIGHT_LIMIT,
  SURFACE_LIMIT,
} from './constants';
import type { Reef } from './reef';
import type {
  AlgaeNode,
  Fish,
  Pellet,
  Plankton,
  SpeciesId,
  SpeciesProfile,
  StepContext,
} from './types';

/** Kuramoto phase coupling, crest surfing, feeding, division and starvation for every fish. */
export function updateFish(reef: Reef, step: StepContext): void {
  const { dt, t, tempoScale, couplingScale, currentStrength, profiles: activeProfiles } = step;
  const fishes = reef.fish;
  const currentAlgae = reef.algae;
  const activeWaves = reef.pulseWaves;
  const grazedNodeIds = new Set<number>();
  const consumedPreyIds = new Set<number>();
  const starvedFishIds = new Set<number>();
  const newbornFishes: Fish[] = [];
  let currentHerbivoreCount = 0;
  let currentPredatorCount = 0;
  let sumCos = 0;
  let sumSin = 0;
  for (let i = 0; i < fishes.length; i++) {
    if (fishes[i].species === 3) currentPredatorCount++;
    else currentHerbivoreCount++;
    sumCos += Math.cos(fishes[i].oscPhase);
    sumSin += Math.sin(fishes[i].oscPhase);
  }
  reef.orderParam = fishes.length > 0 ? Math.hypot(sumCos, sumSin) / fishes.length : 0;
  for (let i = 0; i < fishes.length; i++) {
    const f = fishes[i];
    if (consumedPreyIds.has(f.id)) continue;
    const profile = activeProfiles[f.species];
    const isPred = profile.isPredator;
    const diet = isPred ? BALANCE.predator : BALANCE.herbivore;
    f.grazingCooldown = Math.max(0, f.grazingCooldown - dt);
    f.reproCooldown = Math.max(0, f.reproCooldown - dt);
    f.burstTimer = Math.max(0, f.burstTimer - dt);
    f.pulseFlash = Math.max(0, f.pulseFlash - dt * 2.8);
    const currSpeed = Math.hypot(f.vx, f.vy);
    const speedRatio = Math.min(1.4, currSpeed / Math.max(1, profile.maxSpeed));
    f.energy -= (diet.basalCost + diet.kineticCost * speedRatio * speedRatio) * dt;
    let waveTorque = 0;
    let waveWeight = 0;
    let neighborTorque = 0;
    let neighborWeight = 0;
    let surfFx = 0;
    let surfFy = 0;
    let crestBoostSum = 0;
    let threatenedByPredatorWave = false;
    for (let wIdx = 0; wIdx < activeWaves.length; wIdx++) {
      const w = activeWaves[wIdx];
      if (w.sourceId === f.id) continue;
      const dx = f.x - w.x;
      const dy = f.y - w.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 0.5 || dist > w.maxRadius * 1.15) continue;
      const ringDelta = dist - w.radius;
      const bandWidth = Math.max(4.5, w.wavelength * 0.75);
      const envelope = Math.exp(-(ringDelta * ringDelta) / (2 * bandWidth * bandWidth)) * w.alpha;
      if (envelope < 0.03) continue;
      const kWave = (Math.PI * 2) / Math.max(4, w.wavelength);
      const localWavePhase = w.phaseOrigin - kWave * ringDelta;
      let couplingK = 0;
      if (w.sourceSpecies !== undefined) {
        couplingK = profile.phaseCoupling[w.sourceSpecies] * couplingScale;
      } else if (w.sourceKind === 'jellyfish') {
        couplingK = (w.phaseInversion ?? -1.85) * couplingScale;
      } else if (w.sourceKind === 'algae' || w.sourceKind === 'clam') {
        couplingK = (!isPred ? 0.95 : -0.35) * couplingScale;
      } else if (w.sourceKind === 'pellet') {
        couplingK = (!isPred ? 1.4 : 0.2) * couplingScale;
      }
      waveTorque += couplingK * w.amplitude * envelope * Math.sin(localWavePhase - f.oscPhase);
      waveWeight += envelope;
      const surfGain = profile.crestSurfGain[w.sourceKind];
      const crestAlignment = 0.55 + 0.45 * Math.cos(localWavePhase - f.oscPhase);
      const hungerScale =
        !isPred && (w.sourceKind === 'algae' || w.sourceKind === 'pellet')
          ? 0.7 + (1 - Math.min(1, f.energy)) * 0.85
          : isPred && w.sourceKind === 'herbivore'
            ? 0.8 + (1 - Math.min(1, f.energy)) * 0.75
            : 1;
      const surfMag = surfGain * w.amplitude * envelope * crestAlignment * hungerScale * 54;
      surfFx -= (dx / dist) * surfMag;
      surfFy -= (dy / dist) * surfMag;
      crestBoostSum += Math.abs(surfGain) * envelope;
      if (!isPred && w.sourceKind === 'predator' && dist < 44) {
        threatenedByPredatorWave = true;
        if (dist < 28 && f.burstTimer <= 0.05) {
          f.burstTimer = 0.4;
        }
      }
    }
    let antiOverlapX = 0;
    let antiOverlapY = 0;
    let nearestPrey: Fish | null = null;
    let nearestPreyDist = Infinity;
    const sensedBySpecies = [0, 0, 0, 0];
    for (let j = 0; j < fishes.length; j++) {
      if (i === j) continue;
      const other = fishes[j];
      if (consumedPreyIds.has(other.id) || starvedFishIds.has(other.id)) continue;
      const otherIsPred = activeProfiles[other.species].isPredator;
      const dx = other.x - f.x;
      const dy = other.y - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 1e-3) continue;
      if (isPred && !otherIsPred && dist < BALANCE.predator.senseRange) {
        sensedBySpecies[other.species]++;
      }
      if (isPred && !otherIsPred && dist < nearestPreyDist) {
        nearestPreyDist = dist;
        nearestPrey = other;
      }
      if (dist < 44) {
        const directK = profile.phaseCoupling[other.species] * couplingScale;
        const proxWeight = Math.exp(-dist / 24);
        neighborTorque += directK * 0.65 * proxWeight * Math.sin(other.oscPhase - f.oscPhase);
        neighborWeight += proxWeight;
        if (!threatenedByPredatorWave && directK > 0 && !(isPred && !otherIsPred)) {
          const phaseLockFactor = Math.max(0, Math.cos(other.oscPhase - f.oscPhase));
          surfFx += (other.vx - f.vx) * 0.85 * proxWeight * phaseLockFactor;
          surfFy += (other.vy - f.vy) * 0.85 * proxWeight * phaseLockFactor;
        }
      }
      const minBodyDist = isPred && !otherIsPred ? 0 : isPred && otherIsPred ? 28 : 10;
      if (minBodyDist > 0 && dist < minBodyDist) {
        const push = ((minBodyDist - dist) / minBodyDist) * 145;
        antiOverlapX -= (dx / dist) * push;
        antiOverlapY -= (dy / dist) * push;
      }
    }
    const omega =
      profile.baseOmega * f.freqScale * tempoScale * (threatenedByPredatorWave ? 1.25 : 1);
    // The 1/N of the Kuramoto model: crowds average their influence instead of adding it up.
    const phaseCouplingTorque =
      waveTorque / Math.max(1, waveWeight) + neighborTorque / Math.max(1, neighborWeight);
    f.oscPhase += (omega + phaseCouplingTorque) * dt;
    let pulseThrustX = 0;
    let pulseThrustY = 0;
    if (f.oscPhase >= Math.PI * 2) {
      f.oscPhase %= Math.PI * 2;
      f.pulseFlash = 1;
      const headingAngle =
        currSpeed > 1.5 ? Math.atan2(f.vy, f.vx) + Math.sin(t * 1.4 + f.id) * 0.16 : f.phase;
      const kickImpulse = isPred ? 24 : 18;
      pulseThrustX = Math.cos(headingAngle) * kickImpulse;
      pulseThrustY = Math.sin(headingAngle) * kickImpulse;
      if (reef.pulseWaves.length < MAX_PULSE_WAVES - 5) {
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: f.x,
          y: f.y,
          radius: 1.5,
          maxRadius: profile.pulseRadius,
          speed: profile.pulseSpeed,
          wavelength: profile.pulseWavelength,
          amplitude: profile.pulseAmplitude,
          phaseOrigin: f.oscPhase,
          sourceKind: isPred ? 'predator' : 'herbivore',
          sourceSpecies: f.species,
          sourceId: f.id,
          alpha: 0.9,
        });
      }
      const minNoteGap = Math.max(0.22, 0.42 / Math.max(0.5, tempoScale));
      if (t - f.lastNoteTime >= minNoteGap) {
        f.lastNoteTime = t;
        reef.synth.triggerPulseNote(
          isPred ? 'predator' : 'herbivore',
          f.species,
          f.x / GRID_W,
          f.y / GRID_H,
          reef.isMuted,
        );
      }
    }
    const school = nearestPrey ? sensedBySpecies[nearestPrey.species] : 0;
    const focus = school ** 2 / (school ** 2 + BALANCE.predator.schoolHalf ** 2);
    let ax = surfFx + antiOverlapX;
    let ay = surfFy + antiOverlapY;
    if (
      isPred &&
      nearestPrey &&
      !consumedPreyIds.has(nearestPrey.id) &&
      nearestPreyDist < BALANCE.predator.strikeRange * focus &&
      f.grazingCooldown <= 0 &&
      f.energy < BALANCE.predator.satiety
    ) {
      if (f.burstTimer <= 0) {
        f.burstTimer = 0.65;
      }
      const sdx = nearestPrey.x - f.x;
      const sdy = nearestPrey.y - f.y;
      const sd = Math.max(0.1, nearestPreyDist);
      ax += (sdx / sd) * 165;
      ay += (sdy / sd) * 165;
      if (nearestPreyDist < focus * catchRadiusFor(nearestPrey, currentAlgae)) {
        f.grazingCooldown = BALANCE.predator.huntCooldown;
        const transferredEnergy =
          BALANCE.predator.mealGain + nearestPrey.energy * BALANCE.predator.mealEnergyShare;
        f.energy = Math.min(1.38, f.energy + transferredEnergy);
        consumedPreyIds.add(nearestPrey.id);
        currentHerbivoreCount = Math.max(0, currentHerbivoreCount - 1);
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: nearestPrey.x,
          y: nearestPrey.y,
          radius: 1.5,
          maxRadius: 22,
          speed: 46,
          wavelength: 7,
          amplitude: 1.5,
          phaseOrigin: 0,
          sourceKind: 'predator',
          sourceSpecies: 3,
          alpha: 0.95,
        });
        reef.synth.triggerPulseNote(
          'predator',
          3,
          nearestPrey.x / GRID_W,
          nearestPrey.y / GRID_H,
          reef.isMuted,
        );
        for (let n = 0; n < 4; n++) {
          reef.nutrients.push({
            id: reef.nextId++,
            x: nearestPrey.x + (n - 1.5) * 3,
            y: nearestPrey.y + (n % 2) * 2,
            vx: (Math.random() - 0.5) * 6,
            vy: 1.2 + Math.random() * 2.5,
            wobblePhase: Math.random() * Math.PI * 2,
            absorbed: false,
          });
        }
      }
    }
    let nearestTip: AlgaeNode | null = null;
    let nearestTipDist = Infinity;
    let forageTip: AlgaeNode | null = null;
    let forageDist = BALANCE.herbivore.forageRange;
    if (currentAlgae.length > 0) {
      for (let k = 0; k < currentAlgae.length; k++) {
        const node = currentAlgae[k];
        if (grazedNodeIds.has(node.id)) continue;
        const adist = Math.hypot(node.worldX - f.x, node.worldY - f.y);
        const isTip = node.childrenCount === 0 && node.depth >= 1;
        if (isTip && adist < forageDist) {
          forageDist = adist;
          forageTip = node;
        }
        if (adist < 10) {
          if (isTip && adist < nearestTipDist) {
            nearestTipDist = adist;
            nearestTip = node;
          }
          if (profile.algaeNutrientBoost > 0) {
            node.energy = Math.min(1.5, node.energy + profile.algaeNutrientBoost * 0.08 * dt);
          }
        }
      }
    }
    let forageX = forageTip?.worldX;
    let forageY = forageTip?.worldY;
    if (!isPred && f.energy < BALANCE.herbivore.satiety) {
      const { detour, eatRadius, energy } = BALANCE.plankton;
      let snack: Plankton | null = null;
      // Tetras are the keenest on plankton, tangs the least: each keeps its own niche.
      const appetite = profile.crestSurfGain.plankton / BALANCE.plankton.typicalAffinity;
      let snackDist = (forageDist * appetite) / detour;
      for (const pl of reef.plankton) {
        const pd = pl.eaten ? Infinity : Math.hypot(pl.x - f.x, pl.y - f.y);
        if (pd < snackDist) {
          snackDist = pd;
          snack = pl;
        }
      }
      if (snack && snackDist < eatRadius) {
        snack.eaten = true;
        f.energy += energy * appetite;
        reef.synth.triggerPulseNote(
          'plankton',
          undefined,
          snack.x / GRID_W,
          snack.y / GRID_H,
          reef.isMuted,
        );
      } else if (snack) {
        forageDist = snackDist;
        forageX = snack.x;
        forageY = snack.y;
      }
    }
    if (!isPred && forageX !== undefined && forageY !== undefined && !threatenedByPredatorWave) {
      const hunger = Math.max(0, 1 - f.energy / BALANCE.herbivore.satiety);
      const pull = (BALANCE.herbivore.forageForce * hunger) / Math.max(1, forageDist);
      ax += (forageX - f.x) * pull;
      ay += (forageY - f.y) * pull;
    }
    const effectiveGrazingRate = isPred ? 0 : Math.max(0.45, profile.grazingRate);
    if (
      !isPred &&
      nearestTip &&
      nearestTipDist < 9 &&
      f.grazingCooldown <= 0 &&
      f.energy < BALANCE.herbivore.satiety &&
      currentAlgae.length > 6
    ) {
      const nibbleProb = Math.min(
        0.98,
        effectiveGrazingRate * (0.75 + nearestTip.energy * 0.45) * dt * 22,
      );
      if (Math.random() < nibbleProb) {
        grazedNodeIds.add(nearestTip.id);
        f.grazingCooldown = BALANCE.herbivore.biteCooldown / effectiveGrazingRate;
        const algaeGain =
          BALANCE.herbivore.biteGain +
          Math.max(0, nearestTip.energy) * BALANCE.herbivore.biteEnergyShare;
        f.energy = Math.min(1.35, f.energy + algaeGain);
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: nearestTip.worldX,
          y: nearestTip.worldY,
          radius: 1,
          maxRadius: 12,
          speed: 30,
          wavelength: 6,
          amplitude: 0.8,
          phaseOrigin: f.oscPhase,
          sourceKind: 'algae',
          alpha: 0.8,
        });
        reef.nutrients.push({
          id: reef.nextId++,
          x: nearestTip.worldX,
          y: nearestTip.worldY - 2,
          vx: (Math.random() - 0.5) * 4,
          vy: -1.5 - Math.random() * 2,
          wobblePhase: Math.random() * Math.PI * 2,
          absorbed: false,
        });
      }
    }
    let nearestPellet: Pellet | null = null;
    let minPelletDist = 42;
    for (const p of reef.pellets) {
      if (p.eaten) continue;
      const pd = Math.hypot(p.x - f.x, p.y - f.y);
      if (pd < minPelletDist) {
        minPelletDist = pd;
        nearestPellet = p;
      }
    }
    if (nearestPellet) {
      const pdx = nearestPellet.x - f.x;
      const pdy = nearestPellet.y - f.y;
      const pd = Math.max(0.1, minPelletDist);
      ax += (pdx / pd) * 65;
      ay += (pdy / pd) * 65;
      if (pd < 5.2) {
        nearestPellet.eaten = true;
        f.energy = Math.min(1.35, f.energy + 0.38);
        reef.pulseWaves.push({
          id: reef.nextId++,
          x: nearestPellet.x,
          y: nearestPellet.y,
          radius: 1,
          maxRadius: 16,
          speed: 38,
          wavelength: 7,
          amplitude: 1,
          phaseOrigin: f.oscPhase,
          sourceKind: 'pellet',
          alpha: 0.9,
        });
        reef.synth.triggerPulseNote(
          'pellet',
          f.species,
          nearestPellet.x / GRID_W,
          nearestPellet.y / GRID_H,
          reef.isMuted,
        );
      }
    }
    const currentVx =
      Math.sin(t * 0.75 + f.y * 0.07 + f.phase) * currentStrength + currentStrength * 0.45;
    const currentVy = Math.cos(t * 0.9 + f.x * 0.06 + f.phase) * (currentStrength * 0.4 + 6);
    ax += (currentVx - f.vx * 0.12) * 1.1;
    ay += currentVy * 1.1;
    const margin = 16;
    if (f.x < LEFT_LIMIT + margin) ax += (LEFT_LIMIT + margin - f.x) * 6.5;
    if (f.x > RIGHT_LIMIT - margin) ax -= (f.x - (RIGHT_LIMIT - margin)) * 6.5;
    if (f.y < SURFACE_LIMIT + margin * 0.6) ay += (SURFACE_LIMIT + margin * 0.6 - f.y) * 6.5;
    if (f.y > FLOOR_LIMIT - margin * 0.6) ay -= (f.y - (FLOOR_LIMIT - margin * 0.6)) * 6.5;
    const speed = Math.hypot(f.vx, f.vy);
    const minCruise = profile.cruiseSpeed;
    const surfSpeedBonus = Math.min(12, crestBoostSum * 6);
    const burstBonus = f.burstTimer > 0 ? (isPred ? 24 : 20) : 0;
    const maxSpeed =
      (nearestPellet ? profile.maxSpeed + 10 : profile.maxSpeed) + burstBonus + surfSpeedBonus;
    if (speed < minCruise) {
      const dir = f.vx >= 0 ? 1 : -1;
      ax += dir * 24;
    }
    f.vx += ax * dt + pulseThrustX;
    f.vy += ay * dt + pulseThrustY;
    // Same drag whatever the display's refresh rate.
    f.vy *= Math.pow(0.985, dt * 60);
    const newSpeed = Math.hypot(f.vx, f.vy);
    if (newSpeed > maxSpeed) {
      f.vx = (f.vx / newSpeed) * maxSpeed;
      f.vy = (f.vy / newSpeed) * maxSpeed;
    }
    f.x = Math.max(LEFT_LIMIT, Math.min(RIGHT_LIMIT, f.x + f.vx * dt));
    f.y = Math.max(SURFACE_LIMIT, Math.min(FLOOR_LIMIT, f.y + f.vy * dt));
    const canReproduce = isPred
      ? currentPredatorCount + newbornFishes.filter((n) => n.species === 3).length <
        MAX_PREDATOR_POP
      : currentHerbivoreCount + newbornFishes.filter((n) => n.species !== 3).length <
        MAX_HERBIVORE_POP;
    if (f.energy >= diet.splitEnergy && f.reproCooldown <= 0 && canReproduce) {
      const childEnergy = f.energy * 0.45;
      f.energy = childEnergy;
      f.reproCooldown = diet.reproCooldown;
      f.burstTimer = 0.25;
      const perpAngle = Math.atan2(f.vy, f.vx) + (Math.random() > 0.5 ? 0.65 : -0.65);
      const childSpeed = Math.max(profile.cruiseSpeed, newSpeed * 0.9);
      newbornFishes.push({
        id: reef.nextId++,
        x: Math.max(LEFT_LIMIT, Math.min(RIGHT_LIMIT, f.x - Math.sin(perpAngle) * 3)),
        y: Math.max(SURFACE_LIMIT, Math.min(FLOOR_LIMIT, f.y + Math.cos(perpAngle) * 3)),
        vx: Math.cos(perpAngle) * childSpeed,
        vy: Math.sin(perpAngle) * childSpeed,
        species: f.species,
        phase: f.phase + Math.PI * 0.5,
        oscPhase: (f.oscPhase + 0.35) % (Math.PI * 2),
        // Offspring inherit their parent's tempo, slightly perturbed.
        freqScale: Math.max(0.88, Math.min(1.12, f.freqScale + (Math.random() - 0.5) * 0.08)),
        pulseFlash: 1,
        lastNoteTime: t,
        sizeScale: f.sizeScale,
        grazingCooldown: 0.6,
        energy: childEnergy,
        reproCooldown: diet.reproCooldown,
        burstTimer: 0.25,
      });
      reef.pulseWaves.push({
        id: reef.nextId++,
        x: f.x,
        y: f.y,
        radius: 1,
        maxRadius: 18,
        speed: 36,
        wavelength: 8,
        amplitude: 1.1,
        phaseOrigin: f.oscPhase,
        sourceKind: isPred ? 'predator' : 'herbivore',
        sourceSpecies: f.species,
        alpha: 0.9,
      });
    }
    if (f.energy <= 0) {
      starvedFishIds.add(f.id);
      if (isPred) currentPredatorCount--;
      else currentHerbivoreCount--;
      for (let n = 0; n < 3; n++) {
        reef.nutrients.push({
          id: reef.nextId++,
          x: f.x + (n - 1) * 2,
          y: f.y + (n % 2) * 2,
          vx: (Math.random() - 0.5) * 4,
          vy: 1.5 + Math.random() * 2,
          wobblePhase: Math.random() * Math.PI * 2,
          absorbed: false,
        });
      }
    }
  }
  const projectedHerbivores =
    currentHerbivoreCount + newbornFishes.filter((n) => n.species !== 3).length;
  if (projectedHerbivores < 3 && currentAlgae.length >= 28 && t - reef.herbivoreSpawnClock >= 5.5) {
    reef.herbivoreSpawnClock = t;
    const matureNodes = currentAlgae.filter((n) => n.depth >= 2);
    const nurseryPool = matureNodes.length > 0 ? matureNodes : currentAlgae;
    const nursery = nurseryPool[Math.floor(Math.random() * nurseryPool.length)];
    const speciesCounts = [0, 0, 0];
    for (const f of fishes) {
      if (!consumedPreyIds.has(f.id) && !starvedFishIds.has(f.id) && f.species !== 3) {
        speciesCounts[f.species]++;
      }
    }
    for (const nb of newbornFishes) {
      if (nb.species !== 3) speciesCounts[nb.species]++;
    }
    let spawnSpecies: SpeciesId = 0;
    if (speciesCounts[1] < speciesCounts[spawnSpecies]) spawnSpecies = 1;
    if (speciesCounts[2] < speciesCounts[spawnSpecies]) spawnSpecies = 2;
    const spawnProfile = activeProfiles[spawnSpecies];
    const spawnDir = Math.random() < 0.5 ? 1 : -1;
    const spawnX = Math.max(LEFT_LIMIT + 4, Math.min(RIGHT_LIMIT - 4, nursery.worldX));
    const spawnY = Math.max(SURFACE_LIMIT + 6, Math.min(FLOOR_LIMIT - 4, nursery.worldY - 3));
    newbornFishes.push({
      id: reef.nextId++,
      x: spawnX,
      y: spawnY,
      vx: spawnDir * spawnProfile.cruiseSpeed * 1.15,
      vy: -6 - Math.random() * 6,
      species: spawnSpecies,
      phase: Math.random() * Math.PI * 2,
      oscPhase: (t * spawnProfile.baseOmega) % (Math.PI * 2),
      freqScale: 0.94 + Math.random() * 0.12,
      pulseFlash: 1,
      lastNoteTime: t,
      sizeScale: 1,
      grazingCooldown: 0.4,
      energy: 0.68,
      reproCooldown: 2,
      burstTimer: 0.35,
    });
    reef.pulseWaves.push({
      id: reef.nextId++,
      x: spawnX,
      y: spawnY,
      radius: 1.5,
      maxRadius: 22,
      speed: 36,
      wavelength: 8,
      amplitude: 1.15,
      phaseOrigin: 0,
      sourceKind: 'algae',
      alpha: 0.9,
    });
  }
  const predatorsLeft = currentPredatorCount + newbornFishes.filter((n) => n.species === 3).length;
  if (
    predatorsLeft === 0 &&
    projectedHerbivores >= BALANCE.predator.arrivalPrey &&
    t - reef.predatorSpawnClock >= BALANCE.predator.arrivalCooldown
  ) {
    reef.predatorSpawnClock = t;
    newbornFishes.push(createArrivingPredator(reef, activeProfiles[3]));
  }
  if (consumedPreyIds.size > 0 || starvedFishIds.size > 0 || newbornFishes.length > 0) {
    reef.fish = fishes
      .filter((f) => !consumedPreyIds.has(f.id) && !starvedFishIds.has(f.id))
      .concat(newbornFishes);
  }
  recordHistory(reef, t);
  removeGrazedAlgae(reef, grazedNodeIds);
}

/** Once barracudas have died out, a new one swims in from the side when prey is plentiful. */
function createArrivingPredator(reef: Reef, profile: SpeciesProfile): Fish {
  const fromLeft = Math.random() < 0.5;
  return {
    id: reef.nextId++,
    x: fromLeft ? LEFT_LIMIT : RIGHT_LIMIT,
    y: GRID_H * (0.3 + Math.random() * 0.3),
    vx: (fromLeft ? 1 : -1) * profile.cruiseSpeed * 1.15,
    vy: 0,
    species: 3,
    phase: Math.random() * Math.PI * 2,
    oscPhase: Math.random() * Math.PI * 2,
    freqScale: 0.94 + Math.random() * 0.12,
    pulseFlash: 1,
    lastNoteTime: reef.time,
    sizeScale: 1.25,
    grazingCooldown: 0.6,
    energy: 0.7,
    reproCooldown: BALANCE.predator.reproCooldown,
    burstTimer: 0,
  };
}

/** Prey hiding among algae must be approached closer to be caught. */
function catchRadiusFor(prey: Fish, algae: AlgaeNode[]): number {
  let cover = 0;
  for (const node of algae) {
    if (Math.hypot(node.worldX - prey.x, node.worldY - prey.y) < 10) cover++;
  }
  const { shelter, shelterNodes } = BALANCE.algae;
  return BALANCE.predator.catchRadius * (1 - shelter * Math.min(1, cover / shelterNodes));
}

/** Samples the populations for the HUD plot. */
function recordHistory(reef: Reef, t: number): void {
  if (t - reef.lastSampleTime >= 0.35) {
    reef.lastSampleTime = t;
    const liveFishes = reef.fish;
    const preyCount = liveFishes.filter((f) => f.species !== 3).length;
    const predCount = liveFishes.length - preyCount;
    const nextHist = reef.history.concat({
      t,
      prey: preyCount,
      predators: predCount,
      algae: reef.algae.length,
      plankton: reef.plankton.length,
    });
    reef.history =
      nextHist.length > HISTORY_LENGTH
        ? nextHist.slice(nextHist.length - HISTORY_LENGTH)
        : nextHist;
  }
}
