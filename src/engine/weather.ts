export type WeatherType = 'clear' | 'rain' | 'snow' | 'fog';

export interface WeatherLightingModifiers {
  ambientMultR: number;
  ambientMultG: number;
  ambientMultB: number;
  /** Multiplier applied to max view/fog distance (1.0 = clear, 0.44 = dense fog) */
  visibilityScale: number;
  /** Target atmospheric haze color blended into distance fog */
  fogTintR: number;
  fogTintG: number;
  fogTintB: number;
  /** [0..1] how strongly weather fog overrides sky horizon fog */
  fogBlend: number;
  label: string;
}

const WEATHER_ORDER: WeatherType[] = ['clear', 'rain', 'snow', 'fog'];

/**
 * Computes lighting and visibility modifiers for a given weather type & intensity [0..1].
 * Directly drives both DynamicLightingEngine ambient light and 3D raycaster visibility fog.
 */
export function getWeatherModifiers(
  weather: WeatherType,
  intensity = 1.0,
  lightningFlash = 0
): WeatherLightingModifiers {
  const k = Math.max(0, Math.min(1, intensity));
  const flash = Math.max(0, Math.min(1, lightningFlash));

  let multR = 1.0;
  let multG = 1.0;
  let multB = 1.0;
  let vis = 1.0;
  let tintR = 110;
  let tintG = 112;
  let tintB = 128;
  let fogBlend = 0;
  let label = 'Clear';

  if (weather === 'rain') {
    multR = 1 - 0.30 * k;
    multG = 1 - 0.24 * k;
    multB = 1 - 0.12 * k;
    vis = 1 - 0.24 * k; // 0.76x visibility
    tintR = 54;
    tintG = 72;
    tintB = 104;
    fogBlend = 0.58 * k;
    label = 'Storm Rain';
  } else if (weather === 'snow') {
    multR = 1 - 0.14 * k;
    multG = 1 - 0.10 * k;
    multB = 1 + 0.04 * k;
    vis = 1 - 0.30 * k; // 0.70x visibility
    tintR = 178;
    tintG = 198;
    tintB = 224;
    fogBlend = 0.64 * k;
    label = 'Snowfall';
  } else if (weather === 'fog') {
    multR = 1 - 0.22 * k;
    multG = 1 - 0.20 * k;
    multB = 1 - 0.16 * k;
    vis = 1 - 0.56 * k; // 0.44x visibility — heavy atmospheric mist!
    tintR = 136;
    tintG = 148;
    tintB = 158;
    fogBlend = 0.86 * k;
    label = 'Dense Fog';
  }

  if (flash > 0.01) {
    multR = Math.min(1.65, multR + flash * 0.75);
    multG = Math.min(1.65, multG + flash * 0.82);
    multB = Math.min(1.75, multB + flash * 0.95);
  }

  return {
    ambientMultR: multR,
    ambientMultG: multG,
    ambientMultB: multB,
    visibilityScale: Math.max(0.36, vis),
    fogTintR: tintR,
    fogTintG: tintG,
    fogTintB: tintB,
    fogBlend,
    label,
  };
}

export interface WeatherState {
  current: WeatherType;
  intensity: number; // 0..1 smooth blend
  timer: number;
  lightningFlash: number;
  windPhase: number;
}

export function createWeatherState(initial: WeatherType = 'clear'): WeatherState {
  return {
    current: initial,
    intensity: initial === 'clear' ? 0 : 0.92,
    timer: 38,
    lightningFlash: 0,
    windPhase: 0,
  };
}

export function pickRealmWeather(
  preferredPool: readonly WeatherType[],
  current: WeatherType,
  roll: number
): WeatherType {
  if (preferredPool.length === 0) return 'clear';
  const filtered = preferredPool.filter((w) => w !== current);
  const pool = filtered.length > 0 ? filtered : preferredPool;
  const idx = Math.floor(Math.abs(roll) * pool.length) % pool.length;
  return pool[idx];
}

export function cycleNextWeather(current: WeatherType): WeatherType {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
}

export function stepWeatherState(
  state: WeatherState,
  dt: number,
  preferredPool: readonly WeatherType[],
  randomFn: () => number = Math.random
): void {
  state.windPhase += dt * 1.4;
  if (state.lightningFlash > 0) {
    state.lightningFlash = Math.max(0, state.lightningFlash - dt * 4.5);
  }

  const targetIntensity = state.current === 'clear' ? 0 : 1.0;
  if (state.intensity < targetIntensity) {
    state.intensity = Math.min(targetIntensity, state.intensity + dt * 0.65);
  } else if (state.intensity > targetIntensity) {
    state.intensity = Math.max(targetIntensity, state.intensity - dt * 0.65);
  }

  // Occasional dramatic storm lightning flash during rain
  if (state.current === 'rain' && state.intensity > 0.75 && state.lightningFlash <= 0) {
    if (randomFn() < dt * 0.14) {
      state.lightningFlash = 0.95;
    }
  }

  state.timer -= dt;
  if (state.timer <= 0) {
    state.current = pickRealmWeather(preferredPool, state.current, randomFn());
    state.intensity = state.current === 'clear' ? 0.25 : 0.35;
    state.timer = 32 + randomFn() * 28;
  }
}
