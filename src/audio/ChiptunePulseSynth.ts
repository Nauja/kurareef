import type { SpeciesId, WaveSourceKind } from '../simulation/types';

interface PadVoice {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  voiceGain: GainNode;
}

const PENTATONIC_FREQS = [
  130.81, 146.83, 164.81, 196, 220,
  // Octave 3 (Predator sub-pulse / pad root)
  261.63, 293.66, 329.63, 392, 440,
  // Octave 4 (Algae / Clownfish / Tang / pad intervals)
  523.25, 587.33, 659.25, 783.99, 880,
  // Octave 5 (Neon Tetra / Food sparkle / upper pad shimmer)
];
const ALGAE_PAD_CHORDS = [
  [0, 3, 5, 7, 9],
  // C3 - G3 - C4 - E4 - A4 (C6/9 warm reef tonic)
  [2, 4, 6, 8, 10],
  // E3 - A3 - D4 - G4 - C5 (Am11 suspended drift)
  [1, 3, 6, 8, 11],
  // D3 - G3 - D4 - G4 - D5 (G5/9 open quartal shimmer)
  [0, 2, 4, 7, 9],
  // C3 - E3 - A3 - E4 - A4 (Am7/C lush bloom)
  [1, 4, 5, 8, 12],
  // D3 - A3 - C4 - G4 - E5 (Dm11 radiant modal lift)
  [3, 5, 7, 10, 12],
  // G3 - C4 - E4 - C5 - E5 (C/G bright pelagic chord)
];
export class ChiptunePulseSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeVoices = 0;
  private lastGlobalTrigger = 0;
  // Continuous polyphonic chiptune pad state
  private padFilter: BiquadFilterNode | null = null;
  private padMasterGain: GainNode | null = null;
  private padVoices: PadVoice[] = [];
  private padBreathPhase = 0;
  private padChordIndex = 0;
  private padChordTimer = 0;
  private padPulseBoost = 0;
  private initPadGraph(ctx: AudioContext, destination: AudioNode): void {
    if (this.padVoices.length > 0) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 3.2;
    const padGain = ctx.createGain();
    padGain.gain.value = 1e-4;
    filter.connect(padGain);
    padGain.connect(destination);
    this.padFilter = filter;
    this.padMasterGain = padGain;
    const initialChord = ALGAE_PAD_CHORDS[0];
    for (let v = 0; v < 5; v++) {
      const freq = PENTATONIC_FREQS[initialChord[v]];
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const voiceGain = ctx.createGain();
      oscA.type = v % 2 === 0 ? 'square' : 'triangle';
      oscB.type = 'triangle';
      oscA.frequency.value = freq;
      oscB.frequency.value = freq * 1.0035;
      oscA.detune.value = (v - 2) * 3.5;
      oscB.detune.value = -(v - 2) * 4;
      voiceGain.gain.value = 1e-4;
      oscA.connect(voiceGain);
      oscB.connect(voiceGain);
      voiceGain.connect(filter);
      oscA.start();
      oscB.start();
      this.padVoices.push({ oscA, oscB, voiceGain });
    }
  }
  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.22;
      this.masterGain.connect(this.ctx.destination);
      this.initPadGraph(this.ctx, this.masterGain);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  /** Browsers only start audio after a user gesture: call this from event handlers. */
  unlock(): void {
    this.ensureContext();
  }
  suspend(): void {
    if (this.ctx?.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }
  resume(): void {
    if (this.ctx?.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }
  // Trigger a gentle filter/volume breath accent when an algae frond emits a photosynthetic pulse
  accentAlgaePad(strength = 1): void {
    this.padPulseBoost = Math.min(1, this.padPulseBoost + 0.45 * strength);
  }
  // Shift the algae chiptune pad chord interval immediately when a filter-feeding clam opens on a pulse
  shiftAlgaePadChord(step = 1): void {
    this.padChordIndex =
      (this.padChordIndex + step + ALGAE_PAD_CHORDS.length) % ALGAE_PAD_CHORDS.length;
    this.padChordTimer = 0;
    this.padPulseBoost = Math.min(1, this.padPulseBoost + 0.55);
  }
  // Continuously modulate the polyphonic chiptune pad by total algae biomass, light intensity, and slow rhythmic breath pulses
  updateAlgaePad(
    dt: number,
    algaeNodeCount: number,
    maxAlgaeNodes: number,
    lightNorm: number,
    tempoScale: number,
    isPlaying: boolean,
    muted: boolean,
  ): void {
    if (!this.ctx || !this.padFilter || !this.padMasterGain || this.padVoices.length === 0) {
      return;
    }
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (muted || !isPlaying || algaeNodeCount <= 0) {
      this.padMasterGain.gain.setTargetAtTime(1e-4, now, 0.14);
      return;
    }
    const biomass = Math.max(0, Math.min(1, algaeNodeCount / Math.max(1, maxAlgaeNodes)));
    const breathRate = (0.18 + biomass * 0.12) * Math.max(0.5, Math.min(1.8, tempoScale));
    this.padBreathPhase = (this.padBreathPhase + dt * breathRate * Math.PI * 2) % (Math.PI * 2);
    const rawBreath = 0.5 - 0.5 * Math.cos(this.padBreathPhase);
    const breathSwell = Math.pow(rawBreath, 1.35);
    this.padPulseBoost = Math.max(0, this.padPulseBoost - dt * 0.85);
    this.padChordTimer += dt * Math.max(0.6, tempoScale);
    if (this.padChordTimer >= 9.5 && rawBreath < 0.08) {
      this.padChordTimer = 0;
      const availableChords = biomass > 0.35 ? ALGAE_PAD_CHORDS.length : 3;
      this.padChordIndex = (this.padChordIndex + 1) % availableChords;
    }
    const chord = ALGAE_PAD_CHORDS[this.padChordIndex];
    const voiceThresholds = [0, 0.06, 0.2, 0.38, 0.58];
    const voiceBaseWeights = [0.34, 0.28, 0.22, 0.18, 0.15];
    for (let v = 0; v < this.padVoices.length; v++) {
      const voice = this.padVoices[v];
      const baseFreq = PENTATONIC_FREQS[chord[v]];
      const vibrato = 1 + Math.sin(this.padBreathPhase * 2 + v * 1.1) * (12e-4 + biomass * 15e-4);
      voice.oscA.frequency.setTargetAtTime(baseFreq * vibrato, now, 0.08);
      voice.oscB.frequency.setTargetAtTime(baseFreq * 1.0038 * vibrato, now, 0.08);
      const threshold = voiceThresholds[v];
      const presence = Math.max(0, Math.min(1, (biomass - threshold) / 0.22));
      const harmonicBreath = v >= 2 ? 0.55 + 0.45 * breathSwell : 0.78 + 0.22 * breathSwell;
      const targetVoiceGain = Math.max(1e-4, voiceBaseWeights[v] * presence * harmonicBreath);
      voice.voiceGain.gain.setTargetAtTime(targetVoiceGain, now, 0.12);
    }
    const baseCutoff = 210 + biomass * 620 + lightNorm * 240;
    const breathCutoff = breathSwell * (180 + biomass * 520) + this.padPulseBoost * 340;
    const targetCutoff = Math.min(2600, Math.max(180, baseCutoff + breathCutoff));
    this.padFilter.frequency.setTargetAtTime(targetCutoff, now, 0.09);
    this.padFilter.Q.setTargetAtTime(2.2 + biomass * 2.8 + this.padPulseBoost * 1.4, now, 0.12);
    const biomassGain = 0.035 + Math.pow(biomass, 0.85) * 0.165;
    const breathEnv = 0.58 + 0.42 * breathSwell + this.padPulseBoost * 0.16;
    const targetPadGain = Math.min(0.26, Math.max(1e-4, biomassGain * breathEnv));
    this.padMasterGain.gain.setTargetAtTime(targetPadGain, now, 0.1);
  }
  triggerPulseNote(
    kind: WaveSourceKind,
    species: SpeciesId | undefined,
    normX: number,
    normY: number,
    muted: boolean,
  ): void {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (this.activeVoices >= 8 || now - this.lastGlobalTrigger < 0.032) return;
    this.lastGlobalTrigger = now;
    const posIndex = Math.max(0, Math.min(4, Math.floor(normX * 5)));
    let octaveOffset = 5;
    let waveType: OscillatorType = 'triangle';
    let peakGain = 0.14;
    let duration = 0.14;
    let pitchSlide = 1;
    if (kind === 'predator' || species === 3) {
      octaveOffset = 0;
      waveType = 'square';
      peakGain = 0.16;
      duration = 0.22;
      pitchSlide = 0.86;
    } else if (kind === 'algae') {
      octaveOffset = 5;
      waveType = 'triangle';
      peakGain = 0.085;
      duration = 0.16;
      pitchSlide = 1.02;
    } else if (kind === 'pellet') {
      octaveOffset = 10;
      waveType = 'square';
      peakGain = 0.12;
      duration = 0.18;
      pitchSlide = 1.12;
    } else if (species === 1) {
      octaveOffset = 10;
      waveType = 'square';
      peakGain = 0.095;
      duration = 0.11;
    } else if (species === 0) {
      octaveOffset = 5 + (normY < 0.45 ? 5 : 0);
      waveType = 'triangle';
      peakGain = 0.115;
      duration = 0.13;
    } else {
      octaveOffset = 5;
      waveType = 'triangle';
      peakGain = 0.115;
      duration = 0.15;
    }
    let freq = PENTATONIC_FREQS[Math.min(PENTATONIC_FREQS.length - 1, octaveOffset + posIndex)];
    if (kind === 'detritivore') {
      waveType = 'square';
      peakGain = 0.095;
      duration = 0.042;
      freq = 980 + posIndex * 185;
      pitchSlide = 0.28;
    } else if (kind === 'jellyfish') {
      waveType = 'sine';
      peakGain = 0.13;
      duration = 0.38;
      freq = PENTATONIC_FREQS[10 + ((posIndex + 2) % 5)] * 1.5;
      pitchSlide = 0.992;
    } else if (kind === 'plankton') {
      waveType = 'triangle';
      peakGain = 0.085;
      duration = 0.11;
      freq = PENTATONIC_FREQS[10 + ((posIndex * 2) % 5)] * 2;
      pitchSlide = 1.18;
    } else if (kind === 'clam') {
      waveType = 'triangle';
      peakGain = 0.11;
      duration = 0.24;
      freq = PENTATONIC_FREQS[5 + ((posIndex + 1) % 5)];
      pitchSlide = 1.04;
    }
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = waveType;
    osc.frequency.setValueAtTime(freq, now);
    if (pitchSlide !== 1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * pitchSlide), now + duration);
    }
    env.gain.setValueAtTime(1e-4, now);
    env.gain.linearRampToValueAtTime(peakGain, now + 8e-3);
    env.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
      osc.disconnect();
      env.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }
}
