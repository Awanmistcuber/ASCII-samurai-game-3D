import { BiomeId } from './types';
import { getSeasonConfig, SeasonType, WeatherType } from './weather';

export interface AmbientChannelMix {
  /** Swirling wind & high-altitude gusts (0..1) */
  wind: number;
  /** Rainfall patter & storm downpour (0..1) */
  rain: number;
  /** Twilight Japanese forest crickets / suzumushi chorus (0..1) */
  crickets: number;
}

export const ZERO_AMBIENT_MIX: AmbientChannelMix = {
  wind: 0,
  rain: 0,
  crickets: 0,
};

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

/**
 * Computes target normalized volumes (0..1) for wind, rain, and forest crickets
 * from the active weather type, weather intensity, biome, time of day, season, and snow buildup.
 */
export function computeTargetAmbientMix(
  weather: WeatherType,
  weatherIntensity: number,
  biome: BiomeId,
  timeOfDay: number,
  inWater = false,
  season: SeasonType = 'spring',
  snowBuildup = 0
): AmbientChannelMix {
  const intensity = clamp01(weatherIntensity);
  const snow = clamp01(snowBuildup);
  const seasonCfg = getSeasonConfig(season);
  const t = ((timeOfDay % 1) + 1) % 1;
  // Crickets sing loudest during dusk, twilight, and moonlight; softer at bright noon
  const isNightOrTwilight = t < 0.34 || t >= 0.64;
  const twilightFactor = isNightOrTwilight ? 1.0 : 0.42;

  // Biome base profiles:
  // 0: Sakura Vale (lush garden), 1: Bamboo Highlands (windy forest), 2: Kamo Riverlands,
  // 3: Crimson Shrine Terraces (high elevation), 4: Ash Oni Caldera (volcanic wastes)
  let baseWind = 0.22;
  let baseCrickets = 0.62;

  switch (biome) {
    case 0: // Sakura Vale
      baseWind = 0.2;
      baseCrickets = 0.68;
      break;
    case 1: // Bamboo Highlands
      baseWind = 0.38;
      baseCrickets = 0.76;
      break;
    case 2: // Kamo Riverlands
      baseWind = 0.26;
      baseCrickets = 0.56;
      break;
    case 3: // Crimson Shrine Terraces
      baseWind = 0.44;
      baseCrickets = 0.24;
      break;
    case 4: // Ash Oni Caldera
      baseWind = 0.52;
      baseCrickets = 0.0;
      break;
  }

  let wind = baseWind + seasonCfg.windDelta + snow * 0.14;
  let rain = 0;
  let crickets = baseCrickets * twilightFactor * seasonCfg.cricketsMult * (1 - snow * 0.85);

  if (inWater) {
    wind = Math.min(1, wind + 0.08);
    crickets *= 0.72;
  }

  switch (weather) {
    case 'rain':
      rain = (0.12 + 0.88 * intensity) * seasonCfg.rainMult;
      wind += 0.36 * intensity;
      crickets *= Math.max(0.05, 1 - 0.88 * intensity);
      break;
    case 'snow':
      rain = 0;
      wind += 0.54 * intensity;
      crickets *= Math.max(0, 1 - 0.96 * intensity);
      break;
    case 'fog':
      rain = 0;
      wind += 0.22 * intensity;
      crickets *= Math.max(0.18, 1 - 0.35 * intensity);
      break;
    case 'clear':
    default:
      rain = 0;
      break;
  }

  return {
    wind: clamp01(wind),
    rain: clamp01(rain),
    crickets: clamp01(crickets),
  };
}

/**
 * Smoothly cross-fades current ambient channel levels toward the target mix
 * over `fadeSeconds` so weather and biome transitions never pop or clip abruptly.
 */
export function stepAmbientCrossfade(
  current: AmbientChannelMix,
  target: AmbientChannelMix,
  dt: number,
  fadeSeconds = 1.8
): AmbientChannelMix {
  const safeDt = Math.max(0, dt);
  if (safeDt <= 0) return { ...current };
  const tau = Math.max(0.05, fadeSeconds * 0.45);
  const alpha = 1 - Math.exp(-safeDt / tau);

  const lerpSnap = (cur: number, dst: number): number => {
    const next = cur + (dst - cur) * alpha;
    return Math.abs(dst - next) < 0.0015 ? dst : clamp01(next);
  };

  return {
    wind: lerpSnap(current.wind, target.wind),
    rain: lerpSnap(current.rain, target.rain),
    crickets: lerpSnap(current.crickets, target.crickets),
  };
}

/**
 * Procedural Web Audio API ambient soundscape engine.
 * Synthesizes seamless looping wind, rainfall, and twilight forest crickets
 * with smooth exponential volume cross-fading across weather & biome transitions.
 */
export class DynamicAmbientAudioManager {
  private ctx: AudioContext | null = null;
  private initialized = false;
  private muted = false;
  private masterVolume = 0.55;
  private duckScale = 1.0;

  private currentMix: AmbientChannelMix = { ...ZERO_AMBIENT_MIX };
  private targetMix: AmbientChannelMix = { ...ZERO_AMBIENT_MIX };

  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private cricketsGain: GainNode | null = null;

  private activeSources: AudioScheduledSourceNode[] = [];
  private lastThunderAt = 0;

  public configure(muted: boolean, volume: number): void {
    this.muted = muted;
    this.masterVolume = clamp01(volume);
    this.applyGains(0.18);
  }

  public setDuckScale(scale: number): void {
    this.duckScale = clamp01(scale);
    this.applyGains(0.25);
  }

  public getCurrentMix(): AmbientChannelMix {
    return { ...this.currentMix };
  }

  public getTargetMix(): AmbientChannelMix {
    return { ...this.targetMix };
  }

  /**
   * Unlocks / lazily initializes the procedural ambient audio graph after a user gesture.
   * Accepts an optional shared AudioContext from SamuraiAudioSynth.
   */
  public unlock(sharedCtx?: AudioContext | null): void {
    if (typeof window === 'undefined') return;
    // Defer creating or starting Web Audio nodes until the browser registers a user gesture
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
      this.buildSoundscapeGraph(this.ctx);
    } else if (!this.initialized && this.ctx) {
      this.ctx.resume().then(() => {
        if (!this.initialized && this.ctx && this.ctx.state === 'running') {
          this.buildSoundscapeGraph(this.ctx);
          this.applyGains(0.25);
        }
      }).catch(() => {});
    }
    this.applyGains(0.25);
  }

  /**
   * Updates target weather/biome/season levels and advances smooth volume cross-fading.
   */
  public update(
    dt: number,
    weather: WeatherType,
    weatherIntensity: number,
    biome: BiomeId,
    timeOfDay: number,
    inWater = false,
    lightningFlash = 0,
    season: SeasonType = 'spring',
    snowBuildup = 0
  ): void {
    this.targetMix = computeTargetAmbientMix(
      weather,
      weatherIntensity,
      biome,
      timeOfDay,
      inWater,
      season,
      snowBuildup
    );
    this.currentMix = stepAmbientCrossfade(this.currentMix, this.targetMix, dt, 2.0);

    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;

    this.applyGains(0.22);

    // Subtly shift wind timbre higher during blizzards, winter gales, & autumn gusts
    if (this.windFilter) {
      const now = this.ctx.currentTime;
      const seasonCutoffBoost =
        season === 'winter' ? 140 : season === 'autumn' ? 75 : season === 'spring' ? 20 : -20;
      const targetCutoff =
        (weather === 'snow'
          ? 520 + weatherIntensity * 220
          : weather === 'rain'
            ? 410 + weatherIntensity * 160
            : biome === 4
              ? 290
              : 340) + seasonCutoffBoost;
      this.windFilter.frequency.setTargetAtTime(Math.max(180, targetCutoff), now, 0.55);
    }
    if (this.rainFilter) {
      const now = this.ctx.currentTime;
      this.rainFilter.frequency.setTargetAtTime(1450 + weatherIntensity * 720, now, 0.45);
    }

    // Subtle distant thunder roll on lightning flashes
    if (
      lightningFlash > 0.72 &&
      !this.muted &&
      this.masterVolume > 0.02 &&
      this.ctx.currentTime - this.lastThunderAt > 2.4
    ) {
      this.lastThunderAt = this.ctx.currentTime;
      this.triggerDistantThunder(this.ctx);
    }
  }

  private buildSoundscapeGraph(ctx: AudioContext): void {
    this.initialized = true;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.connect(ctx.destination);
    this.masterGain = masterGain;

    // Create 4-second seamless looped brown/pink/white noise buffers
    const sr = ctx.sampleRate;
    const len = sr * 4;

    const brownBuf = ctx.createBuffer(1, len, sr);
    const brownData = brownBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.028 * white) / 1.028;
      // Gentle loop edge crossfade over last 512 samples
      const fade = i > len - 512 ? (len - i) / 512 : i < 512 ? i / 512 : 1;
      brownData[i] = lastOut * 3.1 * fade;
    }

    const rainBuf = ctx.createBuffer(1, len, sr);
    const rainData = rainBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      // Add crisp micro-droplet impulses
      const drop = Math.random() > 0.9965 ? (Math.random() * 2 - 1) * 0.65 : 0;
      const fade = i > len - 512 ? (len - i) / 512 : i < 512 ? i / 512 : 1;
      rainData[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14 + drop) * 0.72 * fade));
    }

    // 1. WIND LAYER: Looping brown noise -> modulated resonant bandpass -> windGain
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = brownBuf;
    windSrc.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(340, now);
    windFilter.Q.setValueAtTime(1.4, now);

    // Slow gust LFO sweeping wind filter cutoff organically
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.setValueAtTime(0.14, now);
    const windLfoDepth = ctx.createGain();
    windLfoDepth.gain.setValueAtTime(115, now);
    windLfo.connect(windLfoDepth).connect(windFilter.frequency);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);

    windSrc.connect(windFilter).connect(windGain).connect(masterGain);
    windSrc.start(now);
    windLfo.start(now);
    this.windFilter = windFilter;
    this.windGain = windGain;
    this.activeSources.push(windSrc, windLfo);

    // 2. RAIN LAYER: Looping rain-droplet pink noise -> bandpass patter -> rainGain
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1850, now);
    rainFilter.Q.setValueAtTime(0.65, now);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.0001, now);

    rainSrc.connect(rainFilter).connect(rainGain).connect(masterGain);
    rainSrc.start(now);
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;
    this.activeSources.push(rainSrc);

    // 3. FOREST CRICKETS LAYER: Dual high-frequency suzumushi chorus with trill & cadence AM
    const cricketOutGain = ctx.createGain();
    cricketOutGain.gain.setValueAtTime(0.0001, now);

    const cricketFilter = ctx.createBiquadFilter();
    cricketFilter.type = 'bandpass';
    cricketFilter.frequency.setValueAtTime(4280, now);
    cricketFilter.Q.setValueAtTime(5.2, now);
    cricketFilter.connect(cricketOutGain).connect(masterGain);

    // Build two slightly detuned organic cricket voices
    const voices = [
      { carrierHz: 4180, trillHz: 15.5, cadenceHz: 0.78 },
      { carrierHz: 4460, trillHz: 18.2, cadenceHz: 0.54 },
    ];
    for (const v of voices) {
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(v.carrierHz, now);

      const trillGate = ctx.createGain();
      trillGate.gain.setValueAtTime(0.5, now);

      const trillLfo = ctx.createOscillator();
      trillLfo.type = 'sine';
      trillLfo.frequency.setValueAtTime(v.trillHz, now);
      const trillDepth = ctx.createGain();
      trillDepth.gain.setValueAtTime(0.48, now);
      trillLfo.connect(trillDepth).connect(trillGate.gain);

      const cadenceGate = ctx.createGain();
      cadenceGate.gain.setValueAtTime(0.35, now);

      const cadenceLfo = ctx.createOscillator();
      cadenceLfo.type = 'sine';
      cadenceLfo.frequency.setValueAtTime(v.cadenceHz, now);
      const cadenceDepth = ctx.createGain();
      cadenceDepth.gain.setValueAtTime(0.35, now);
      cadenceLfo.connect(cadenceDepth).connect(cadenceGate.gain);

      carrier.connect(trillGate).connect(cadenceGate).connect(cricketFilter);
      carrier.start(now);
      trillLfo.start(now);
      cadenceLfo.start(now);
      this.activeSources.push(carrier, trillLfo, cadenceLfo);
    }

    this.cricketsGain = cricketOutGain;
  }

  private triggerDistantThunder(ctx: AudioContext): void {
    const now = ctx.currentTime;
    const dur = 1.4;
    const bufLen = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let accum = 0;
    for (let i = 0; i < bufLen; i++) {
      const env = Math.pow(1 - i / bufLen, 1.5);
      accum = (accum + 0.04 * (Math.random() * 2 - 1)) / 1.04;
      data[i] = accum * 4.5 * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28 * this.masterVolume * this.duckScale, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp).connect(g).connect(ctx.destination);
    src.start(now);
  }

  private applyGains(timeConstant: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const masterLevel = this.muted ? 0.0001 : Math.max(0.0001, this.masterVolume * this.duckScale);
    this.masterGain.gain.setTargetAtTime(masterLevel, now, timeConstant);

    // Subtle, non-fatiguing per-bus ceiling levels so combat SFX always stay crisp on top
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(
        Math.max(0.0001, this.currentMix.wind * 0.26),
        now,
        timeConstant
      );
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(
        Math.max(0.0001, this.currentMix.rain * 0.24),
        now,
        timeConstant
      );
    }
    if (this.cricketsGain) {
      this.cricketsGain.gain.setTargetAtTime(
        Math.max(0.0001, this.currentMix.crickets * 0.045),
        now,
        timeConstant
      );
    }
  }

  public dispose(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources = [];
    this.masterGain?.disconnect();
    this.windGain?.disconnect();
    this.rainGain?.disconnect();
    this.cricketsGain?.disconnect();
    this.masterGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.cricketsGain = null;
    this.initialized = false;
  }
}
