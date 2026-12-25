import { ChiptunePulseSynth } from '../audio/ChiptunePulseSynth';
import { swayAlgae, updateAlgae } from './algae';
import { BASE_NUTRIENTS, MAX_ALGAE_NODES } from './constants';
import { updateBubbles, updateNutrients, updatePellets, updatePulseWaves } from './environment';
import { updateBenthicCleaners, updateClams, updateJellyfish, updatePlankton } from './fauna';
import { updateFish } from './fish';
import { RULE_PRESETS } from './presets';
import type {
  AlgaeNode,
  BenthicCleaner,
  Bubble,
  Clam,
  Fish,
  HistorySample,
  Jellyfish,
  Nutrient,
  Pellet,
  Plankton,
  PulseWave,
  ReefParams,
  StepContext,
} from './types';
import {
  createInitialAlgae,
  createInitialBenthicCleaners,
  createInitialBioPlankton,
  createInitialBubbles,
  createInitialClams,
  createInitialFish,
  createInitialJellyfish,
  createInitialNutrients,
  scatterLife,
} from './world';

/** Whole tank state. It is mutated in place every frame, outside of React state. */
export interface Reef {
  fish: Fish[];
  algae: AlgaeNode[];
  nutrients: Nutrient[];
  benthic: BenthicCleaner[];
  jellyfish: Jellyfish[];
  plankton: Plankton[];
  clams: Clam[];
  pellets: Pellet[];
  bubbles: Bubble[];
  pulseWaves: PulseWave[];
  algaePulseClock: number;
  herbivoreSpawnClock: number;
  predatorSpawnClock: number;
  /** Kuramoto order parameter R(t), from 0 (scattered) to 1 (in unison). */
  orderParam: number;
  history: HistorySample[];
  lastSampleTime: number;
  nextId: number;
  time: number;
  isPlaying: boolean;
  isMuted: boolean;
  params: ReefParams;
  synth: ChiptunePulseSynth;
}

export const DEFAULT_PARAMS: ReefParams = {
  tempoBpm: 100,
  kuramotoCoupling: 1.25,
  lightIntensity: 68,
  currentSpeed: 35,
  rulePreset: 'balanced',
};

export function createReef(frondJitter = 0): Reef {
  const { nodes, nextId } = createInitialAlgae(frondJitter);
  const plankton = createInitialBioPlankton();
  const reef: Reef = {
    fish: createInitialFish(14),
    algae: nodes,
    nutrients: createInitialNutrients(BASE_NUTRIENTS),
    benthic: createInitialBenthicCleaners(),
    jellyfish: createInitialJellyfish(),
    plankton,
    clams: createInitialClams(),
    pellets: [],
    bubbles: createInitialBubbles(),
    pulseWaves: [],
    algaePulseClock: 0,
    herbivoreSpawnClock: 0,
    predatorSpawnClock: 0,
    orderParam: 0.5,
    history: [{ t: 0, prey: 12, predators: 2, algae: nodes.length, plankton: plankton.length }],
    lastSampleTime: 0,
    nextId: nextId + 100,
    time: 0,
    isPlaying: true,
    isMuted: false,
    params: { ...DEFAULT_PARAMS },
    synth: new ChiptunePulseSynth(),
  };
  swayAlgae(reef);
  return reef;
}

/** Restarts the tank with a new random layout. The user's settings and the sound carry on. */
export function reseedReef(reef: Reef): void {
  const { params, isPlaying, isMuted, synth } = reef;
  const fresh = createReef(8);
  scatterLife(fresh);
  Object.assign(reef, fresh, { params, isPlaying, isMuted, synth });
}

/** Sends the current biomass, light and tempo to the ambient pad. */
export function syncAlgaePad(reef: Reef, dt: number): void {
  reef.synth.updateAlgaePad(
    dt,
    reef.algae.length,
    MAX_ALGAE_NODES,
    reef.params.lightIntensity / 100,
    reef.params.tempoBpm / 100,
    reef.isPlaying,
    reef.isMuted,
  );
}

/** Advances the whole ecosystem by `dt` seconds. */
export function stepReef(reef: Reef, dt: number): void {
  reef.time += dt;
  const { params } = reef;
  const step: StepContext = {
    dt,
    t: reef.time,
    tempoScale: params.tempoBpm / 100,
    couplingScale: params.kuramotoCoupling,
    currentStrength: (params.currentSpeed / 100) * 24,
    lightNorm: params.lightIntensity / 100,
    profiles: RULE_PRESETS[params.rulePreset].profiles,
  };

  updateBubbles(reef, step);
  updatePulseWaves(reef, step);
  updateNutrients(reef, step);
  updateAlgae(reef, step);
  syncAlgaePad(reef, dt);
  updatePellets(reef, step);
  updateBenthicCleaners(reef, step);
  updateJellyfish(reef, step);
  updatePlankton(reef, step);
  updateClams(reef, step);
  updateFish(reef, step);
  swayAlgae(reef);
}
