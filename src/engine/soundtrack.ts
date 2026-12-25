import { RealmId } from './realms';
import { BiomeId } from './types';

export type JapaneseSoundscapeId =
  | 'auto'
  | 'kyoto-zen'
  | 'bamboo-mist'
  | 'crimson-shrine'
  | 'mountain-stream'
  | 'off';

export type ActiveSoundscapePresetId = Exclude<JapaneseSoundscapeId, 'auto' | 'off'>;

export interface JapaneseSoundscapeDefinition {
  id: JapaneseSoundscapeId;
  label: string;
  japaneseName: string;
  scaleName: string;
  description: string;
  /** Primary pentatonic scale frequencies in Hz (low -> high) */
  scaleHz: readonly number[];
  /** Shakuhachi breathy flute register frequencies in Hz */
  fluteHz: readonly number[];
  /** Average seconds between koto plucks */
  kotoIntervalRange: readonly [number, number];
  /** Average seconds between meditative shakuhachi phrases */
  fluteIntervalRange: readonly [number, number];
  /** Relative balance of koto, shakuhachi, and soft temple bell/chime (0..1) */
  kotoGain: number;
  fluteGain: number;
  bellGain: number;
  /** Accent hex color for HUD/Settings display */
  accentHex: string;
}

// Traditional Japanese modal pentatonic scales anchored around D (Re):
// - Hirajoshi (Kyoto Zen): D, E, F, A, Bb
const HIRAJOSHI_KOTO = [146.83, 164.81, 174.61, 220.0, 233.08, 293.66, 329.63, 349.23, 440.0, 466.16, 587.33];
const HIRAJOSHI_FLUTE = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25];

// - Kumoi (Arashiyama Bamboo Mist): D, E, F, A, B
const KUMOI_KOTO = [146.83, 164.81, 174.61, 220.0, 246.94, 293.66, 329.63, 349.23, 440.0, 493.88, 587.33];
const KUMOI_FLUTE = [293.66, 329.63, 349.23, 440.0, 493.88, 587.33, 698.46];

// - In-Sen (Crimson Torii Dusk): D, Eb, G, A, C
const INSEN_KOTO = [146.83, 155.56, 196.0, 220.0, 261.63, 293.66, 311.13, 392.0, 440.0, 523.25, 587.33];
const INSEN_FLUTE = [261.63, 293.66, 311.13, 392.0, 440.0, 523.25, 587.33];

// - Yo (Alpine Mountain Stream): D, E, G, A, B
const YO_KOTO = [146.83, 164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25];
const YO_FLUTE = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99];

export const JAPANESE_SOUNDSCAPES: Record<JapaneseSoundscapeId, JapaneseSoundscapeDefinition> = {
  auto: {
    id: 'auto',
    label: 'Realm Auto',
    japaneseName: 'Shizen',
    scaleName: 'Adaptive',
    description: 'Automatically matches traditional koto & shakuhachi scales to your active realm and biome.',
    scaleHz: HIRAJOSHI_KOTO,
    fluteHz: HIRAJOSHI_FLUTE,
    kotoIntervalRange: [1.6, 3.4],
    fluteIntervalRange: [5.5, 9.5],
    kotoGain: 0.72,
    fluteGain: 0.68,
    bellGain: 0.42,
    accentHex: '#e5c896',
  },
  'kyoto-zen': {
    id: 'kyoto-zen',
    label: 'Kyoto Zen Garden',
    japaneseName: 'Karesansui',
    scaleName: 'Hirajoshi',
    description: 'Serene Hirajoshi koto plucks, warm low shakuhachi breath, and distant temple bonsho bells.',
    scaleHz: HIRAJOSHI_KOTO,
    fluteHz: HIRAJOSHI_FLUTE,
    kotoIntervalRange: [1.55, 3.2],
    fluteIntervalRange: [5.2, 8.8],
    kotoGain: 0.82,
    fluteGain: 0.66,
    bellGain: 0.55,
    accentHex: '#f9a8d4',
  },
  'bamboo-mist': {
    id: 'bamboo-mist',
    label: 'Bamboo Mist',
    japaneseName: 'Chikurin',
    scaleName: 'Kumoi',
    description: 'Expressive breathy shakuhachi bamboo flute solos drifting over sparse echoing koto harmonics.',
    scaleHz: KUMOI_KOTO,
    fluteHz: KUMOI_FLUTE,
    kotoIntervalRange: [2.1, 4.1],
    fluteIntervalRange: [4.2, 7.2],
    kotoGain: 0.62,
    fluteGain: 0.88,
    bellGain: 0.28,
    accentHex: '#6ee7b7',
  },
  'crimson-shrine': {
    id: 'crimson-shrine',
    label: 'Crimson Torii Dusk',
    japaneseName: 'Akane Torii',
    scaleName: 'In-Sen',
    description: 'Contemplative twilight In-Sen koto chords, haunting shakuhachi phrases, and resonant shrine bells.',
    scaleHz: INSEN_KOTO,
    fluteHz: INSEN_FLUTE,
    kotoIntervalRange: [1.85, 3.6],
    fluteIntervalRange: [5.0, 8.6],
    kotoGain: 0.78,
    fluteGain: 0.74,
    bellGain: 0.64,
    accentHex: '#fb923c',
  },
  'mountain-stream': {
    id: 'mountain-stream',
    label: 'Mountain Stream',
    japaneseName: 'Keiryū',
    scaleName: 'Yo Scale',
    description: 'Flowing crystalline Yo-scale koto cascades paired with airy high-register bamboo flute.',
    scaleHz: YO_KOTO,
    fluteHz: YO_FLUTE,
    kotoIntervalRange: [1.2, 2.5],
    fluteIntervalRange: [4.8, 8.2],
    kotoGain: 0.86,
    fluteGain: 0.72,
    bellGain: 0.32,
    accentHex: '#7dd3fc',
  },
  off: {
    id: 'off',
    label: 'Nature Only (Off)',
    japaneseName: 'Mu-on',
    scaleName: 'Silent',
    description: 'Mutes melodic koto and shakuhachi soundtrack while keeping wind, rain, crickets, and birdsong.',
    scaleHz: HIRAJOSHI_KOTO,
    fluteHz: HIRAJOSHI_FLUTE,
    kotoIntervalRange: [4, 6],
    fluteIntervalRange: [8, 12],
    kotoGain: 0,
    fluteGain: 0,
    bellGain: 0,
    accentHex: '#9c8e7b',
  },
};

export const SOUNDSCAPE_ORDER: readonly JapaneseSoundscapeId[] = [
  'auto',
  'kyoto-zen',
  'bamboo-mist',
  'crimson-shrine',
  'mountain-stream',
  'off',
];

/**
 * Resolves the concrete musical preset from the user's selected soundscape,
 * active realm, and current biome. Returns `null` when set to `'off'`.
 */
export function resolveJapaneseSoundscape(
  selected: JapaneseSoundscapeId,
  realmId: RealmId,
  biome: BiomeId
): ActiveSoundscapePresetId | null {
  if (selected === 'off') return null;
  if (selected !== 'auto') return selected;

  switch (realmId) {
    case 'emerald-sanctuary':
    case 'kailash-dham':
    case 'sunken-armada':
    case 'takamagahara':
    case 'fuji-forest':
      return 'mountain-stream';
    case 'red-canyon':
    case 'crimson-sea':
    case 'haunted-village':
    case 'shadow-citadel':
    case 'swarna-mandir':
    case 'kuroi-labyrinth':
      return 'crimson-shrine';
    case 'himavat-peaks':
    case 'frost-peaks':
    case 'abandoned-ruins':
      return 'bamboo-mist';
    case 'sakura-edo':
    default:
      if (biome === 1) return 'bamboo-mist';
      if (biome === 2) return 'mountain-stream';
      if (biome === 3 || biome === 4) return 'crimson-shrine';
      return 'kyoto-zen';
  }
}

export function getNextSoundscapeId(current: JapaneseSoundscapeId): JapaneseSoundscapeId {
  const idx = SOUNDSCAPE_ORDER.indexOf(current);
  return SOUNDSCAPE_ORDER[(idx + 1) % SOUNDSCAPE_ORDER.length];
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * Meditative procedural Web Audio API Koto & Shakuhachi soundtrack generator.
 * Synthesizes plucked koto harp phrases (with subtle oshide pitch-bends),
 * breathy shakuhachi bamboo flute phrases (with airy chiff, portamento, and vibrato),
 * and occasional resonant temple bells routed through a warm meditative hall delay.
 */
export class JapaneseSoundtrackGenerator {
  private ctx: AudioContext | null = null;
  private initialized = false;
  private muted = false;
  private masterVolume = 0.55;
  private duckScale = 1.0;

  private selectedSoundscape: JapaneseSoundscapeId = 'auto';
  private activePreset: ActiveSoundscapePresetId | null = 'kyoto-zen';

  private musicBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayFilter: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private kotoTimer = 0.9;
  private fluteTimer = 3.2;
  private bellTimer = 9.5;
  private lastKotoIdx = 5;
  private lastFluteIdx = 2;
  private rngState = 0x5a17c391;

  private nextRand(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return (this.rngState & 0xffff) / 65536;
  }

  public configure(muted: boolean, volume: number, soundscape: JapaneseSoundscapeId): void {
    this.muted = muted;
    this.masterVolume = clamp01(volume);
    const changed = this.selectedSoundscape !== soundscape;
    this.selectedSoundscape = soundscape;
    if (changed) {
      // Gently schedule a fresh opening note shortly after switching soundscape
      this.kotoTimer = Math.min(this.kotoTimer, 0.35);
      this.fluteTimer = Math.min(this.fluteTimer, 1.45);
    }
    this.applyBusGain(0.28);
  }

  public setDuckScale(scale: number): void {
    this.duckScale = clamp01(scale);
    this.applyBusGain(0.32);
  }

  public getSelectedSoundscape(): JapaneseSoundscapeId {
    return this.selectedSoundscape;
  }

  public getActivePreset(): ActiveSoundscapePresetId | null {
    return this.activePreset;
  }

  public unlock(sharedCtx?: AudioContext | null): void {
    if (typeof window === 'undefined') return;
    const userActivation = (
      navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }
    ).userActivation;
    if (userActivation && !userActivation.hasBeenActive && !sharedCtx) {
      return;
    }
    if (sharedCtx && !this.ctx) {
      this.ctx = sharedCtx;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.initialized && this.ctx && this.ctx.state === 'running') {
      this.buildMusicBus(this.ctx);
    } else if (!this.initialized && this.ctx) {
      this.ctx
        .resume()
        .then(() => {
          if (!this.initialized && this.ctx && this.ctx.state === 'running') {
            this.buildMusicBus(this.ctx);
            this.applyBusGain(0.3);
          }
        })
        .catch(() => {});
    }
    this.applyBusGain(0.3);
  }

  private buildMusicBus(ctx: AudioContext): void {
    this.initialized = true;
    const now = ctx.currentTime;

    const musicBus = ctx.createGain();
    musicBus.gain.setValueAtTime(0.0001, now);
    musicBus.connect(ctx.destination);
    this.musicBus = musicBus;

    // Warm meditative temple-hall feedback delay (softened through lowpass so it blooms naturally)
    const delayNode = ctx.createDelay(1.2);
    delayNode.delayTime.setValueAtTime(0.39, now);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.setValueAtTime(2200, now);

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.34, now);

    const delayWet = ctx.createGain();
    delayWet.gain.setValueAtTime(0.36, now);

    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(musicBus);

    this.delayNode = delayNode;
    this.delayFilter = delayFilter;
    this.delayFeedback = delayFeedback;

    // 1.5s pink-ish breath buffer reused for shakuhachi chiff & koto plectrum transient
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 1.5);
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.985 * b0 + w * 0.04;
      b1 = 0.92 * b1 + w * 0.08;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + w * 0.16) * 1.4));
    }
    this.noiseBuf = buf;
    this.applyBusGain(0.3);
  }

  private applyBusGain(timeConstant: number): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    const silent = this.muted || this.selectedSoundscape === 'off' || this.masterVolume <= 0.005;
    // Keep melodic soundtrack soothing and spacious underneath combat SFX
    const level = silent ? 0.0001 : Math.max(0.0001, this.masterVolume * this.duckScale * 0.34);
    this.musicBus.gain.setTargetAtTime(level, now, timeConstant);
  }

  public update(dt: number, realmId: RealmId, biome: BiomeId): void {
    this.activePreset = resolveJapaneseSoundscape(this.selectedSoundscape, realmId, biome);
    if (!this.activePreset) {
      this.applyBusGain(0.3);
      return;
    }

    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    if (this.muted || this.masterVolume <= 0.005) return;

    this.applyBusGain(0.35);
    const def = JAPANESE_SOUNDSCAPES[this.activePreset];
    const safeDt = Math.min(0.1, Math.max(0, dt));

    // 1. Koto Plucked Phrase Scheduler
    this.kotoTimer -= safeDt;
    if (this.kotoTimer <= 0) {
      this.triggerKotoMotif(def);
      const [minT, maxT] = def.kotoIntervalRange;
      this.kotoTimer = minT + this.nextRand() * (maxT - minT);
    }

    // 2. Breathy Shakuhachi Bamboo Flute Phrase Scheduler
    this.fluteTimer -= safeDt;
    if (this.fluteTimer <= 0) {
      this.triggerShakuhachiPhrase(def);
      const [minF, maxF] = def.fluteIntervalRange;
      this.fluteTimer = minF + this.nextRand() * (maxF - minF);
    }

    // 3. Occasional Distant Temple Bonsho Bell / Wind Chime
    this.bellTimer -= safeDt;
    if (this.bellTimer <= 0) {
      if (def.bellGain > 0.05) {
        this.triggerTempleBell(def.scaleHz[0], def.bellGain);
      }
      this.bellTimer = 14 + this.nextRand() * 14;
    }
  }

  private triggerKotoMotif(def: JapaneseSoundscapeDefinition): void {
    if (!this.ctx || !this.musicBus) return;
    const scale = def.scaleHz;
    const len = scale.length;
    if (len === 0) return;

    // Choose between single meditative pluck, 2-note grace flourish, or 3-note flowing koto arpeggio
    const roll = this.nextRand();
    const noteCount = roll < 0.42 ? 1 : roll < 0.78 ? 2 : 3;
    let idx = Math.max(0, Math.min(len - 1, this.lastKotoIdx));
    const stepBase = def.id === 'mountain-stream' ? 0.24 : 0.34;

    for (let i = 0; i < noteCount; i++) {
      // Gentle stepwise pentatonic movement with occasional fifth leaps
      const moveRoll = this.nextRand();
      const delta =
        moveRoll < 0.22
          ? -2
          : moveRoll < 0.46
            ? -1
            : moveRoll < 0.72
              ? 1
              : moveRoll < 0.90
                ? 2
                : 3;
      idx = (idx + delta + len) % len;
      // Keep most notes in warm middle register, occasionally dipping to resonant bass string
      if (i === 0 && this.nextRand() < 0.22) {
        idx = Math.floor(this.nextRand() * Math.min(4, len));
      }
      const freq = scale[idx];
      const offset = i * (stepBase + this.nextRand() * 0.14);
      const vel = (i === 0 ? 0.92 : 0.68 + this.nextRand() * 0.2) * def.kotoGain;
      const oshideBend = i === noteCount - 1 && this.nextRand() < 0.32;
      this.pluckKotoString(freq, offset, vel, oshideBend);
    }
    this.lastKotoIdx = idx;
  }

  private pluckKotoString(
    freq: number,
    delaySec: number,
    level: number,
    oshideBend: boolean
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02 + delaySec;
    const dur = 2.1 + this.nextRand() * 1.1;

    // Primary string oscillator + bright harmonic string overtone
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freq, t0);

    const overtoneOsc = ctx.createOscillator();
    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(freq * 2.003, t0);

    if (oshideBend) {
      // Traditional koto left-hand string press (oshide) gently lifting pitch after the pluck
      bodyOsc.frequency.setValueAtTime(freq, t0 + 0.14);
      bodyOsc.frequency.exponentialRampToValueAtTime(freq * 1.045, t0 + 0.42);
      bodyOsc.frequency.exponentialRampToValueAtTime(freq * 1.01, t0 + 0.85);
      overtoneOsc.frequency.setValueAtTime(freq * 2.003, t0 + 0.14);
      overtoneOsc.frequency.exponentialRampToValueAtTime(freq * 2.093, t0 + 0.42);
    }

    // Resonant lowpass filter mimicking paulownia wood koto soundboard decay
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(4200, freq * 7.5), t0);
    lp.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.65), t0 + dur * 0.72);
    lp.Q.setValueAtTime(1.6, t0);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t0);
    bodyGain.gain.linearRampToValueAtTime(0.24 * level, t0 + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.0001, t0);
    overGain.gain.linearRampToValueAtTime(0.095 * level, t0 + 0.006);
    overGain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.48);

    bodyOsc.connect(lp);
    overtoneOsc.connect(overGain).connect(lp);
    lp.connect(bodyGain);
    bodyGain.connect(this.musicBus);
    if (this.delayNode) {
      bodyGain.connect(this.delayNode);
    }

    // Crisp ivory plectrum (tsume) pluck transient
    if (this.noiseBuf) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(3400, freq * 4.2), t0);
      bp.Q.setValueAtTime(2.8, t0);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.08 * level, t0);
      cg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.028);
      click.connect(bp).connect(cg).connect(this.musicBus);
      click.start(t0, this.nextRand() * 0.6, 0.035);
    }

    bodyOsc.start(t0);
    overtoneOsc.start(t0);
    bodyOsc.stop(t0 + dur + 0.04);
    overtoneOsc.stop(t0 + dur * 0.52 + 0.04);
  }

  private triggerShakuhachiPhrase(def: JapaneseSoundscapeDefinition): void {
    if (!this.ctx || !this.musicBus) return;
    const flute = def.fluteHz;
    if (flute.length === 0) return;

    const noteCount = this.nextRand() < 0.48 ? 2 : 3;
    let idx = Math.max(0, Math.min(flute.length - 1, this.lastFluteIdx));
    let cursor = 0.05;

    for (let i = 0; i < noteCount; i++) {
      const step = this.nextRand() < 0.35 ? -1 : this.nextRand() < 0.72 ? 1 : 0;
      const prevFreq = flute[idx];
      idx = Math.max(0, Math.min(flute.length - 1, idx + step));
      const freq = flute[idx];
      const dur = i === noteCount - 1 ? 2.4 + this.nextRand() * 1.4 : 1.25 + this.nextRand() * 0.85;
      const slideFrom = i === 0 ? freq * 0.96 : prevFreq;
      this.playShakuhachiNote(freq, slideFrom, cursor, dur, def.fluteGain * (i === 0 ? 0.88 : 1.0));
      cursor += dur * 0.82;
    }
    this.lastFluteIdx = idx;
  }

  private playShakuhachiNote(
    freq: number,
    slideFromHz: number,
    delaySec: number,
    dur: number,
    level: number
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02 + delaySec;
    const attack = Math.min(0.55, dur * 0.34);

    // Expressive bamboo flute core (sine fundamental + soft hollow 2nd harmonic)
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(slideFromHz, t0);
    osc1.frequency.exponentialRampToValueAtTime(freq, t0 + Math.min(0.24, attack));

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(slideFromHz * 2, t0);
    osc2.frequency.exponentialRampToValueAtTime(freq * 2, t0 + Math.min(0.24, attack));

    // Gentle organic shakuhachi vibrato (yuri) blooming after note onset
    const vibLfo = ctx.createOscillator();
    vibLfo.type = 'sine';
    vibLfo.frequency.setValueAtTime(4.2 + this.nextRand() * 0.9, t0);
    const vibDepth = ctx.createGain();
    vibDepth.gain.setValueAtTime(0.01, t0);
    vibDepth.gain.linearRampToValueAtTime(freq * 0.012, t0 + attack + 0.35);
    vibLfo.connect(vibDepth);
    vibDepth.connect(osc1.frequency);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.08, t0);

    const fluteFilter = ctx.createBiquadFilter();
    fluteFilter.type = 'lowpass';
    fluteFilter.frequency.setValueAtTime(Math.min(2600, freq * 3.8), t0);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.14 * level, t0 + attack);
    env.gain.setTargetAtTime(0.095 * level, t0 + attack + 0.1, dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc1.connect(fluteFilter);
    osc2.connect(osc2Gain).connect(fluteFilter);
    fluteFilter.connect(env);
    env.connect(this.musicBus);
    if (this.delayNode) {
      env.connect(this.delayNode);
    }

    // Airy bamboo breath chiff tracking flute frequency
    if (this.noiseBuf) {
      const breath = ctx.createBufferSource();
      breath.buffer = this.noiseBuf;
      breath.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(2800, freq * 2.4), t0);
      bp.Q.setValueAtTime(3.2, t0);

      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t0);
      bg.gain.linearRampToValueAtTime(0.042 * level, t0 + Math.min(0.22, attack));
      bg.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.92);

      breath.connect(bp).connect(bg).connect(this.musicBus);
      breath.start(t0);
      breath.stop(t0 + dur + 0.05);
    }

    osc1.start(t0);
    osc2.start(t0);
    vibLfo.start(t0);
    osc1.stop(t0 + dur + 0.05);
    osc2.stop(t0 + dur + 0.05);
    vibLfo.stop(t0 + dur + 0.05);
  }

  private triggerTempleBell(baseHz: number, level: number): void {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + 0.02;
    const dur = 4.6;
    const partials: Array<[number, number]> = [
      [baseHz, 0.12],
      [baseHz * 2.0, 0.055],
      [baseHz * 2.756, 0.032],
    ];
    for (const [f, amp] of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(amp * level, t0 + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g).connect(this.musicBus);
      if (this.delayNode) g.connect(this.delayNode);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    }
  }

  public dispose(): void {
    this.musicBus?.disconnect();
    this.delayNode?.disconnect();
    this.delayFeedback?.disconnect();
    this.delayFilter?.disconnect();
    this.musicBus = null;
    this.delayNode = null;
    this.delayFeedback = null;
    this.delayFilter = null;
    this.noiseBuf = null;
    this.initialized = false;
  }
}
