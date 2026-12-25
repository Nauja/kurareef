/** 0: clownfish, 1: neon tetra, 2: royal tang, 3: reef barracuda (predator). */
export type SpeciesId = 0 | 1 | 2 | 3;

export type WaveSourceKind =
  'herbivore' | 'predator' | 'algae' | 'pellet' | 'jellyfish' | 'clam' | 'detritivore' | 'plankton';

export type RulePresetKey = 'balanced' | 'reef_symbiosis' | 'grazing_frenzy';

export interface SpeciesProfile {
  name: string;
  shortLabel: string;
  color: string;
  waveColor: string;
  isPredator: boolean;
  /** Natural angular frequency ω, in rad/s at 100 BPM. */
  baseOmega: number;
  /** Kuramoto K towards each species, indexed by SpeciesId. */
  phaseCoupling: [number, number, number, number];
  /** Attraction (+) or repulsion (-) to the wave crests of each source. */
  crestSurfGain: Record<WaveSourceKind, number>;
  pulseRadius: number;
  pulseSpeed: number;
  pulseWavelength: number;
  pulseAmplitude: number;
  grazingRate: number;
  algaeNutrientBoost: number;
  cruiseSpeed: number;
  maxSpeed: number;
}

export interface RulePreset {
  label: string;
  formulaHint: string;
  profiles: Record<SpeciesId, SpeciesProfile>;
}

export interface Fish {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  species: SpeciesId;
  phase: number;
  /** Kuramoto phase θ. */
  oscPhase: number;
  /** Individual spread around the species' natural frequency ω. */
  freqScale: number;
  pulseFlash: number;
  lastNoteTime: number;
  sizeScale: number;
  grazingCooldown: number;
  energy: number;
  reproCooldown: number;
  burstTimer: number;
}

export type AlgaeHue = 'emerald' | 'teal' | 'lime';

export interface AlgaeSeed {
  baseX: number;
  hue: AlgaeHue;
  phase: number;
  freq: number;
  initialSteps: number;
}

export interface AlgaeNode {
  id: number;
  parentId: number | null;
  /** Node anchoring this frond in the sand. */
  rootId: number;
  x: number;
  y: number;
  localOffsetX: number;
  localOffsetY: number;
  depth: number;
  energy: number;
  age: number;
  hue: AlgaeHue;
  phase: number;
  freq: number;
  childrenCount: number;
  worldX: number;
  worldY: number;
}

export interface Nutrient {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wobblePhase: number;
  absorbed: boolean;
}

export interface BenthicCleaner {
  id: number;
  kind: 'crab' | 'snail';
  x: number;
  vx: number;
  phase: number;
  clickCooldown: number;
  flash: number;
  recycledCount: number;
}

export interface Jellyfish {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  oscPhase: number;
  naturalFreq: number;
  pulseFlash: number;
  lastNoteTime: number;
}

export interface Plankton {
  id: number;
  eaten: boolean;
  x: number;
  y: number;
  vx: number;
  phase: number;
  sparkleFlash: number;
  cooldown: number;
  lastWaveId: number;
}

export interface Clam {
  id: number;
  x: number;
  openAmount: number;
  pulseFlash: number;
  lastWaveId: number;
  chordShiftCooldown: number;
}

export interface Pellet {
  id: number;
  x: number;
  y: number;
  vy: number;
  eaten: boolean;
}

export interface Bubble {
  x: number;
  y: number;
  vy: number;
  wobblePhase: number;
  size: number;
}

export interface PulseWave {
  id: number;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  wavelength: number;
  amplitude: number;
  phaseOrigin: number;
  sourceKind: WaveSourceKind;
  sourceSpecies?: SpeciesId;
  sourceId?: number;
  alpha: number;
  /** Negative coupling carried by jellyfish waves. */
  phaseInversion?: number;
}

export interface Rock {
  x: number;
  w: number;
  h: number;
  shade: number;
}

export interface Shell {
  x: number;
  yOffset: number;
  kind: 'scallop' | 'spiral';
}

export interface HistorySample {
  t: number;
  prey: number;
  predators: number;
  algae: number;
  plankton: number;
}

export interface SpriteDefinition {
  palette: Record<string, string>;
  frames: string[][];
}

export interface ReefParams {
  tempoBpm: number;
  kuramotoCoupling: number;
  lightIntensity: number;
  currentSpeed: number;
  rulePreset: RulePresetKey;
}

/** Values derived from the parameters once per step. */
export interface StepContext {
  dt: number;
  t: number;
  tempoScale: number;
  couplingScale: number;
  currentStrength: number;
  lightNorm: number;
  profiles: Record<SpeciesId, SpeciesProfile>;
}
