import { TileType } from './types';

export type WeatherType = 'clear' | 'rain' | 'snow' | 'fog';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export const SEASON_ORDER: readonly SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];

/** Radius (in world tiles) around any cherry blossom tree where falling blossoms are visible */
export const SAKURA_BLOSSOM_RADIUS = 7.0;

export interface NearbySakuraTree {
  x: number;
  y: number;
  dist: number;
}

/**
 * Finds all cherry blossom trees (`TileType.SakuraTree`) within `radius` world tiles of `(x, y)`.
 */
export function findNearbySakuraTrees(
  x: number,
  y: number,
  getTile: (wx: number, wy: number) => TileType,
  radius = SAKURA_BLOSSOM_RADIUS
): NearbySakuraTree[] {
  const results: NearbySakuraTree[] = [];
  const rCeil = Math.ceil(radius);
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const rSq = radius * radius;

  for (let ty = cy - rCeil; ty <= cy + rCeil; ty++) {
    for (let tx = cx - rCeil; tx <= cx + rCeil; tx++) {
      if (getTile(tx, ty) !== TileType.SakuraTree) continue;
      const dx = tx + 0.5 - x;
      const dy = ty + 0.5 - y;
      const dSq = dx * dx + dy * dy;
      if (dSq <= rSq) {
        results.push({ x: tx + 0.5, y: ty + 0.5, dist: Math.sqrt(dSq) });
      }
    }
  }
  return results;
}

/**
 * Computes cherry blossom proximity intensity in [0, 1] around `(x, y)`.
 * Returns strictly `0` when no `TileType.SakuraTree` exists within `radius` tiles,
 * ensuring blossoms stop completely once the player leaves a cherry blossom tree's radius.
 */
export function computeSakuraTreeProximity(
  x: number,
  y: number,
  getTile: (wx: number, wy: number) => TileType,
  radius = SAKURA_BLOSSOM_RADIUS
): number {
  const trees = findNearbySakuraTrees(x, y, getTile, radius);
  if (trees.length === 0) return 0;

  let minDist = radius;
  for (let i = 0; i < trees.length; i++) {
    if (trees[i].dist < minDist) minDist = trees[i].dist;
  }
  const coreSpan = Math.max(0.5, radius - 1.5);
  const base = Math.max(0, Math.min(1, 1 - Math.max(0, minDist - 1.5) / coreSpan));
  // Subtle grove boost when standing amidst multiple cherry blossom trees
  const groveBonus = Math.min(0.22, (trees.length - 1) * 0.08);
  return Math.max(0.12, Math.min(1, base + groveBonus));
}

/**
 * Fast local tile-grid check for whether a floor tile sits underneath/beside a cherry blossom tree.
 */
export function hasNearbySakuraTree(
  tileX: number,
  tileY: number,
  getTile: (wx: number, wy: number) => TileType,
  tileRadius = 2
): boolean {
  for (let dy = -tileRadius; dy <= tileRadius; dy++) {
    for (let dx = -tileRadius; dx <= tileRadius; dx++) {
      if (dx * dx + dy * dy <= tileRadius * tileRadius + 1) {
        if (getTile(tileX + dx, tileY + dy) === TileType.SakuraTree) {
          return true;
        }
      }
    }
  }
  return false;
}

export interface SeasonConfig {
  id: SeasonType;
  label: string;
  shortLabel: string;
  accentHex: string;
  ambientMultR: number;
  ambientMultG: number;
  ambientMultB: number;
  baseSpeedMult: number;
  preferredWeathers: readonly WeatherType[];
  windDelta: number;
  cricketsMult: number;
  rainMult: number;
}

export const SEASON_CONFIGS: Record<SeasonType, SeasonConfig> = {
  spring: {
    id: 'spring',
    label: 'Spring · Sakura',
    shortLabel: 'Spring',
    accentHex: '#f9a8d4',
    ambientMultR: 1.05,
    ambientMultG: 1.02,
    ambientMultB: 1.04,
    baseSpeedMult: 1.06,
    preferredWeathers: ['clear', 'clear', 'rain'],
    windDelta: 0.04,
    cricketsMult: 1.12,
    rainMult: 0.92,
  },
  summer: {
    id: 'summer',
    label: 'Summer · Cicada',
    shortLabel: 'Summer',
    accentHex: '#fde047',
    ambientMultR: 1.09,
    ambientMultG: 1.04,
    ambientMultB: 0.93,
    baseSpeedMult: 1.0,
    preferredWeathers: ['clear', 'clear', 'rain', 'fog'],
    windDelta: -0.02,
    cricketsMult: 1.38,
    rainMult: 1.12,
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn · Momiji',
    shortLabel: 'Autumn',
    accentHex: '#fb923c',
    ambientMultR: 1.12,
    ambientMultG: 0.94,
    ambientMultB: 0.80,
    baseSpeedMult: 0.97,
    preferredWeathers: ['clear', 'fog', 'rain'],
    windDelta: 0.16,
    cricketsMult: 0.72,
    rainMult: 1.0,
  },
  winter: {
    id: 'winter',
    label: 'Winter · Yuki',
    shortLabel: 'Winter',
    accentHex: '#bae6fd',
    ambientMultR: 0.90,
    ambientMultG: 0.96,
    ambientMultB: 1.12,
    baseSpeedMult: 0.93,
    preferredWeathers: ['snow', 'snow', 'fog', 'clear'],
    windDelta: 0.26,
    cricketsMult: 0.06,
    rainMult: 0.35,
  },
};

export function getSeasonConfig(season: SeasonType): SeasonConfig {
  return SEASON_CONFIGS[season] ?? SEASON_CONFIGS.spring;
}

export interface SeasonState {
  current: SeasonType;
  /** Progress through current season in [0, 1) */
  progress: number;
  /** Seconds per full season before advancing */
  duration: number;
  /** Accumulated snow blanket on ground & roofs in [0, 1] */
  snowBuildup: number;
}

export function createSeasonState(
  initial: SeasonType = 'spring',
  duration = 90,
  initialSnowBuildup?: number
): SeasonState {
  const defaultSnow = initial === 'winter' ? 0.68 : 0;
  return {
    current: initial,
    progress: 0,
    duration: Math.max(10, duration),
    snowBuildup: Math.max(0, Math.min(1, initialSnowBuildup ?? defaultSnow)),
  };
}

export function cycleNextSeason(current: SeasonType): SeasonType {
  const idx = SEASON_ORDER.indexOf(current);
  return SEASON_ORDER[(idx + 1) % SEASON_ORDER.length];
}

export interface MovementSpeedImpact {
  multiplier: number;
  label: string;
}

/**
 * Computes player traversal speed multiplier from active season, snow buildup, and weather.
 * Spring tailwinds slightly quicken footing, while winter snow buildup & storm squalls impede steps.
 */
export function computeMovementSpeedMultiplier(
  season: SeasonType,
  weather: WeatherType,
  weatherIntensity: number,
  snowBuildup: number
): MovementSpeedImpact {
  const cfg = getSeasonConfig(season);
  const k = Math.max(0, Math.min(1, weatherIntensity));
  const snow = Math.max(0, Math.min(1, snowBuildup));

  let mult = cfg.baseSpeedMult;

  // Deepening snowdrifts noticeably slow strides regardless of whether flakes are currently falling
  mult -= snow * 0.16;

  // Active weather footing modifiers (clear, tangible traversal impact)
  if (weather === 'snow') {
    mult -= 0.14 * k;
  } else if (weather === 'rain') {
    mult -= 0.13 * k;
  } else if (weather === 'fog') {
    mult -= 0.10 * k;
  }

  mult = Math.max(0.68, Math.min(1.12, Number(mult.toFixed(3))));
  const pct = Math.round((mult - 1) * 100);
  const pctStr = pct > 0 ? `+${pct}%` : `${pct}%`;

  let label = 'Normal';
  if (snow >= 0.55) {
    label = `Deep Snow (${pctStr})`;
  } else if (snow >= 0.2) {
    label = `Snowdrifts (${pctStr})`;
  } else if (weather === 'rain' && k >= 0.35) {
    label = `Slick Rain (${pctStr})`;
  } else if (weather === 'fog' && k >= 0.35) {
    label = `Dense Mist (${pctStr})`;
  } else if (pct > 2) {
    label = `Spring Breeze (${pctStr})`;
  } else if (pct < -2) {
    label = `${cfg.shortLabel} Wind (${pctStr})`;
  }

  return { multiplier: mult, label };
}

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

const seasonalPoolScratch: WeatherType[] = [];

export function pickRealmWeather(
  preferredPool: readonly WeatherType[],
  current: WeatherType,
  roll: number
): WeatherType {
  const len = preferredPool.length;
  if (len === 0) return 'clear';
  let eligible = 0;
  for (let i = 0; i < len; i++) {
    if (preferredPool[i] !== current) eligible++;
  }
  if (eligible === 0) {
    return preferredPool[Math.floor(Math.abs(roll) * len) % len];
  }
  let target = Math.floor(Math.abs(roll) * eligible) % eligible;
  for (let i = 0; i < len; i++) {
    if (preferredPool[i] === current) continue;
    if (target === 0) return preferredPool[i];
    target--;
  }
  return preferredPool[0];
}

export function cycleNextWeather(current: WeatherType): WeatherType {
  const idx = WEATHER_ORDER.indexOf(current);
  return WEATHER_ORDER[(idx + 1) % WEATHER_ORDER.length];
}

export function stepWeatherState(
  state: WeatherState,
  dt: number,
  preferredPool: readonly WeatherType[],
  randomFn: () => number = Math.random,
  season?: SeasonType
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
    let pool: readonly WeatherType[] = preferredPool;
    if (season) {
      seasonalPoolScratch.length = 0;
      for (let i = 0; i < preferredPool.length; i++) {
        seasonalPoolScratch.push(preferredPool[i]);
      }
      const sp = getSeasonConfig(season).preferredWeathers;
      for (let i = 0; i < sp.length; i++) {
        seasonalPoolScratch.push(sp[i]);
      }
      pool = seasonalPoolScratch;
    }
    state.current = pickRealmWeather(pool, state.current, randomFn());
    state.intensity = state.current === 'clear' ? 0.25 : 0.35;
    state.timer = 32 + randomFn() * 28;
  }
}

/**
 * Advances the seasonal cycle and updates ground snow accumulation / spring thaw.
 * Returns `true` on the tick when a new season begins.
 */
export function stepSeasonState(
  seasonState: SeasonState,
  weatherState: WeatherState,
  dt: number,
  randomFn: () => number = Math.random
): boolean {
  const safeDt = Math.max(0, dt);
  if (safeDt <= 0) return false;

  let seasonChanged = false;
  seasonState.progress += safeDt / Math.max(10, seasonState.duration);
  if (seasonState.progress >= 1) {
    seasonState.progress -= Math.floor(seasonState.progress);
    seasonState.current = cycleNextSeason(seasonState.current);
    seasonChanged = true;

    // Smoothly align weather to the newly arrived season
    const nextCfg = getSeasonConfig(seasonState.current);
    const nextWeather = pickRealmWeather(nextCfg.preferredWeathers, weatherState.current, randomFn());
    weatherState.current = nextWeather;
    weatherState.intensity = nextWeather === 'clear' ? 0.2 : 0.45;
    weatherState.timer = 34 + randomFn() * 20;
  }

  // Snow buildup accumulates in winter or during active snowfall, and thaws smoothly in warmer seasons
  const isSnowing = weatherState.current === 'snow' && weatherState.intensity > 0.08;
  if (seasonState.current === 'winter') {
    const accumRate = isSnowing ? 0.085 * weatherState.intensity : 0.026;
    seasonState.snowBuildup = Math.min(1, seasonState.snowBuildup + safeDt * accumRate);
  } else if (isSnowing) {
    seasonState.snowBuildup = Math.min(1, seasonState.snowBuildup + safeDt * 0.055 * weatherState.intensity);
  } else {
    const meltRate =
      seasonState.current === 'summer'
        ? 0.12
        : seasonState.current === 'spring'
          ? 0.068
          : 0.045;
    seasonState.snowBuildup = Math.max(0, seasonState.snowBuildup - safeDt * meltRate);
  }

  return seasonChanged;
}
