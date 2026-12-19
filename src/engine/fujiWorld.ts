import { hash2D } from './rng';

export const FUJI_CENTER_X = 128;
export const FUJI_CENTER_Y = 74;
export const FUJI_SPAWN_X = 128;
export const FUJI_SPAWN_Y = 186;

export const FUJI_BASE_RADIUS = 62;
export const FUJI_CRATER_RIM_R = 9.5;
export const FUJI_SUMMIT_Z = 100.0;
export const FUJI_CRATER_FLOOR_Z = 96.8;

export const FUJI_TIMBERLINE_Z = 36.0;
export const FUJI_WHITEOUT_MIN_Z = 56.0;
export const FUJI_SUMMIT_CLEAR_Z = 92.0;

export type FujiTreeSizeTier = 'small' | 'medium' | 'big' | 'huge' | 'sacred';

export const SACRED_TREE_VARIANT = 15;

export interface FujiSacredTreeShrine {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
}

/** Colossal 1,000-year-old Sacred Shinboku Cedar Shrines placed far inside the forest from spawn (128, 186). */
export const FUJI_SACRED_TREE_SHRINES: readonly FujiSacredTreeShrine[] = [
  {
    id: 'west-shinboku',
    name: 'Okusama Millennial Cedar Shrine',
    x: 74,
    y: 152,
    radius: 5.8,
  },
  {
    id: 'east-shinboku',
    name: 'Aokigahara Elder Cedar Shrine',
    x: 184,
    y: 148,
    radius: 5.8,
  },
];

export interface FujiTreeScaleSpec {
  tier: FujiTreeSizeTier;
  label: string;
  heightScale3D: number;
  widthScale3D: number;
  isoHeightPx: number;
  isoRadiusPx: number;
}

export const FUJI_TREE_SPECS: Record<FujiTreeSizeTier, FujiTreeScaleSpec> = {
  small: {
    tier: 'small',
    label: 'Sapling Cedar',
    heightScale3D: 1.25,
    widthScale3D: 0.96,
    isoHeightPx: 42,
    isoRadiusPx: 11,
  },
  medium: {
    tier: 'medium',
    label: 'Forest Cedar',
    heightScale3D: 2.1,
    widthScale3D: 1.38,
    isoHeightPx: 72,
    isoRadiusPx: 17,
  },
  big: {
    tier: 'big',
    label: 'Ancient Pine',
    heightScale3D: 3.15,
    widthScale3D: 1.88,
    isoHeightPx: 108,
    isoRadiusPx: 23,
  },
  huge: {
    tier: 'huge',
    label: 'Millennial Giant Cedar',
    heightScale3D: 4.4,
    widthScale3D: 2.45,
    isoHeightPx: 148,
    isoRadiusPx: 30,
  },
  sacred: {
    tier: 'sacred',
    label: '1,000-Year Sacred Shinboku Cedar',
    heightScale3D: 7.4,
    widthScale3D: 4.25,
    isoHeightPx: 236,
    isoRadiusPx: 54,
  },
};

export function getFujiTreeSizeTier(variant: number): FujiTreeSizeTier {
  const v = ((variant | 0) % 16 + 16) % 16;
  if (v === SACRED_TREE_VARIANT) return 'sacred';
  if (v < 5) return 'small';
  if (v < 10) return 'medium';
  if (v < 13) return 'big';
  return 'huge';
}

export function pickFujiTreeVariant(ix: number, iy: number, seed: number): number {
  const r = hash2D(ix + 37, iy - 19, seed ^ 0x4f91a2);
  // Rich distribution across small (0..4), medium (5..9), big (10..12), huge (13..14); 15 reserved for sacred shrines
  if (r < 0.30) return Math.floor(r * 16) % 5; // small (0..4)
  if (r < 0.62) return 5 + (Math.floor(r * 31) % 5); // medium (5..9)
  if (r < 0.86) return 10 + (Math.floor(r * 53) % 3); // big (10..12)
  return 13 + (Math.floor(r * 97) % 2); // huge (13..14)
}

export interface FujiStationPad {
  id: number;
  name: string;
  s: number; // 0..1 progress along spiral ascent
  x: number;
  y: number;
  z: number;
  radius: number;
}


/**
 * Iconic graceful concave Mount Fuji volcanic cone profile (0 at baseskirt -> 100 storeys at crater rim).
 */
export function computeFujiConeZ(distFromCenter: number, worldX = FUJI_CENTER_X, worldY = FUJI_CENTER_Y): number {
  if (distFromCenter >= FUJI_BASE_RADIUS) return 0;
  if (distFromCenter <= FUJI_CRATER_RIM_R) {
    // Crater rim at r = 9.5 (100.0 Z), gently dipping inside volcanic caldera bowl
    const rimBlend = distFromCenter / FUJI_CRATER_RIM_R;
    return FUJI_CRATER_FLOOR_Z + (FUJI_SUMMIT_Z - FUJI_CRATER_FLOOR_Z) * (rimBlend * rimBlend);
  }
  const s = (FUJI_BASE_RADIUS - distFromCenter) / (FUJI_BASE_RADIUS - FUJI_CRATER_RIM_R);
  const angle = Math.atan2(worldY - FUJI_CENTER_Y, worldX - FUJI_CENTER_X);
  // Subtle geological ridges radiating down the cone, tapering off near base & summit rim
  const ridgeEnv = Math.sin(s * Math.PI) * 0.85;
  const radialNoise =
    (Math.sin(angle * 7 + s * 2.2) * 0.45 + Math.cos(angle * 13 - s * 1.8) * 0.25) * ridgeEnv;
  const profile = 0.45 * s + 0.55 * Math.pow(s, 1.42);
  const baseCone = FUJI_SUMMIT_Z * profile;
  return Math.max(0, Math.min(FUJI_SUMMIT_Z, baseCone + radialNoise));
}

export function fujiSpiralRadius(s: number): number {
  const clamped = Math.max(0, Math.min(1, s));
  return FUJI_BASE_RADIUS - (FUJI_BASE_RADIUS - FUJI_CRATER_RIM_R) * clamped;
}

export function fujiSpiralZ(s: number): number {
  const clamped = Math.max(0, Math.min(1, s));
  return FUJI_SUMMIT_Z * (0.45 * clamped + 0.55 * Math.pow(clamped, 1.42));
}

export function fujiSpiralTheta(s: number): number {
  const clamped = Math.max(0, Math.min(1, s));
  // Starts due South (+PI/2) at Trailhead, winds smoothly 4.8 turns around Mt. Fuji so every tile step is <= 0.42 Z even at summit
  return Math.PI * 0.5 + Math.PI * 2 * (1.8 * clamped + 3.0 * clamped * clamped);
}

export function fujiSpiralPoint(s: number): { x: number; y: number; z: number } {
  const r = fujiSpiralRadius(s);
  const theta = fujiSpiralTheta(s);
  const x = FUJI_CENTER_X + Math.cos(theta) * r;
  const y = FUJI_CENTER_Y + Math.sin(theta) * r;
  const z = fujiSpiralZ(s);
  return { x, y, z };
}

export const FUJI_STATION_SPECS: readonly { id: number; name: string; s: number }[] = [
  { id: 0, name: 'Subashiri Forest Trailhead (Base)', s: 0.015 },
  { id: 1, name: '3rd Station Cedar Gate', s: 0.28 },
  { id: 2, name: '5th Station Timberline Shrine', s: 0.54 },
  { id: 3, name: '8th Station Whiteout Sanctuary', s: 0.80 },
  { id: 4, name: 'Fujisan 100F Summit Torii', s: 0.992 },
];

export const FUJI_STATION_PADS: readonly FujiStationPad[] = FUJI_STATION_SPECS.map((spec) => {
  const pt = fujiSpiralPoint(spec.s);
  return {
    id: spec.id,
    name: spec.name,
    s: spec.s,
    x: Math.round(pt.x),
    y: Math.round(pt.y),
    z: Number(pt.z.toFixed(2)),
    radius: spec.s > 0.95 ? 2.4 : 2.1,
  };
});

export interface FujiStairSample {
  onStairs: boolean;
  onStationPad: FujiStationPad | null;
  stairZ: number;
  blendWeight: number;
  s: number;
}

/**
 * Evaluates whether world coordinates (wx, wy) lie on the continuous spiral stone stairway
 * ascending Mount Fuji from Forest Trailhead (Z=0) to 100F Summit Crater Rim (Z=100).
 */
export function sampleFujiStairway(wx: number, wy: number): FujiStairSample {
  const dx = wx - FUJI_CENTER_X;
  const dy = wy - FUJI_CENTER_Y;
  const dist = Math.hypot(dx, dy);

  // Solve spiral match first so Station pads & upper rim blend into spiral stairs cleanly (never raw radial steepness)
  const angle = Math.atan2(dy, dx);
  const baseTurn = (angle - Math.PI * 0.5) / (Math.PI * 2);

  // Exact closed-form solver across all spiral turns: solve 3.0*s^2 + 1.8*s = turn
  let matchedS = Math.max(
    0,
    Math.min(1, (FUJI_BASE_RADIUS - dist) / (FUJI_BASE_RADIUS - FUJI_CRATER_RIM_R))
  );
  let rMatched = fujiSpiralRadius(matchedS);
  let radialDelta = Infinity;

  for (let turnOffset = -1; turnOffset <= 6; turnOffset++) {
    const turn = baseTurn + turnOffset;
    if (turn < -0.02 || turn > 4.82) continue;
    const clampedTurn = Math.max(0, Math.min(4.8, turn));
    const disc = 1.8 * 1.8 + 12.0 * clampedTurn;
    const sCand = (-1.8 + Math.sqrt(disc)) / 6.0;
    if (sCand < 0 || sCand > 1) continue;
    const rCand = fujiSpiralRadius(sCand);
    const delta = Math.abs(dist - rCand);
    if (delta < radialDelta) {
      radialDelta = delta;
      matchedS = sCand;
      rMatched = rCand;
    }
  }

  const spiralPureZ = fujiSpiralZ(matchedS);
  const halfWidth = 2.05;

  for (let i = 0; i < FUJI_STATION_PADS.length; i++) {
    const pad = FUJI_STATION_PADS[i];
    const pd = Math.hypot(wx - (pad.x + 0.5), wy - (pad.y + 0.5));
    if (pd <= pad.radius) {
      const flatBlend = pd <= 0.95 ? 1 : Math.max(0, 1 - (pd - 0.95) / Math.max(0.4, pad.radius - 0.95));
      const surroundZ =
        radialDelta <= halfWidth + 1.6
          ? spiralPureZ
          : computeFujiConeZ(dist, wx, wy);
      const stairZ = surroundZ * (1 - flatBlend) + pad.z * flatBlend;
      return {
        onStairs: true,
        onStationPad: pad,
        stairZ,
        blendWeight: 1,
        s: pad.s,
      };
    }
  }

  // Summit caldera rim loop tightly hugging r = 9.5 (8.4..9.75)
  if (dist >= 8.4 && dist <= 9.75) {
    const rimS = Math.max(0, Math.min(1, (FUJI_BASE_RADIUS - dist) / (FUJI_BASE_RADIUS - FUJI_CRATER_RIM_R)));
    const rimZ = Math.max(99.0, computeFujiConeZ(dist, wx, wy));
    return {
      onStairs: true,
      onStationPad: null,
      stairZ: rimZ,
      blendWeight: 1,
      s: rimS,
    };
  }

  if (dist < FUJI_CRATER_RIM_R - 1.5 || dist > FUJI_BASE_RADIUS + 4.5) {
    return { onStairs: false, onStationPad: null, stairZ: 0, blendWeight: 0, s: 0 };
  }

  // South approach stairs lead cleanly from forest road (x=128, y=144..136) onto s=0
  if (Math.abs(dx) <= 2.4 && wy >= FUJI_CENTER_Y + FUJI_BASE_RADIUS - 2 && wy <= FUJI_CENTER_Y + FUJI_BASE_RADIUS + 5.5) {
    return { onStairs: true, onStationPad: null, stairZ: 0, blendWeight: 1, s: 0 };
  }

  if (radialDelta <= halfWidth) {
    return {
      onStairs: true,
      onStationPad: null,
      stairZ: spiralPureZ,
      blendWeight: 1,
      s: matchedS,
    };
  }
  if (radialDelta <= halfWidth + 1.6) {
    const w = 1 - (radialDelta - halfWidth) / 1.6;
    return {
      onStairs: false,
      onStationPad: null,
      stairZ: spiralPureZ,
      blendWeight: Math.max(0, Math.min(1, w)),
      s: matchedS,
    };
  }

  return {
    onStairs: false,
    onStationPad: null,
    stairZ: 0,
    blendWeight: 0,
    s: matchedS,
  };
}

/**
 * Returns true along the straight ceremonial South Trail connecting Spawn (128, 186)
 * north across the bridge (y ~ 163) to Mount Fuji's Subashiri Trailhead (128, 136).
 */
export function isFujiApproachRoad(ix: number, iy: number): boolean {
  if (Math.abs(ix - FUJI_SPAWN_X) <= 2 && iy >= FUJI_CENTER_Y + FUJI_BASE_RADIUS - 1 && iy <= FUJI_SPAWN_Y + 4) {
    return true;
  }
  // Forest loop crossroads connecting river banks
  if (Math.abs(iy - 178) <= 1 && Math.abs(ix - FUJI_SPAWN_X) <= 44) return true;
  if (Math.abs(iy - 144) <= 1 && Math.abs(ix - FUJI_SPAWN_X) <= 34) return true;
  return false;
}

/**
 * Computes exact Mount Fuji heightfield elevation (Z = 0.0 forest floor .. 100.0 summit crater).
 */
export function computeFujiElevation(ix: number, iy: number): number {
  const dx = ix + 0.5 - FUJI_CENTER_X;
  const dy = iy + 0.5 - FUJI_CENTER_Y;
  const dist = Math.hypot(dx, dy);

  const stair = sampleFujiStairway(ix + 0.5, iy + 0.5);
  if (stair.onStairs) {
    return Number(stair.stairZ.toFixed(2));
  }

  const cone = computeFujiConeZ(dist, ix + 0.5, iy + 0.5);
  if (stair.blendWeight > 0) {
    return Number((cone * (1 - stair.blendWeight) + stair.stairZ * stair.blendWeight).toFixed(2));
  }
  return Number(cone.toFixed(2));
}

/**
 * Returns the centerline Y of the winding main river flowing east-west south of Mount Fuji,
 * plus the 4 major branching streams spreading across NW, NE, SW, and SE forest quadrants.
 */
export function isFujiRiverAt(ix: number, iy: number, _seed = 0): boolean {
  // Never flood inside the spawn safe pad or Mount Fuji's upper cone
  const dSpawn = Math.hypot(ix - FUJI_SPAWN_X, iy - FUJI_SPAWN_Y);
  if (dSpawn <= 5.5) return false;
  const dFuji = Math.hypot(ix - FUJI_CENTER_X, iy - FUJI_CENTER_Y);
  if (dFuji <= FUJI_BASE_RADIUS - 3) return false;

  // 1. Main Glacial Fuji River (flows East-West south of Mt. Fuji, curving right across the forest!)
  const mainY =
    163 +
    Math.sin(ix * 0.048) * 6.5 +
    Math.cos(ix * 0.022 + 0.8) * 3.5;
  if (Math.abs(iy - mainY) <= 2.35) {
    return true;
  }

  // 2. NW Cedar Creek (branches northwest from main river at x=82 around Mt. Fuji's western forest skirt)
  if (ix >= 14 && ix <= 86 && iy >= 34 && iy <= mainY + 2) {
    const nwX = 82 - (mainY - iy) * 0.44 + Math.sin(iy * 0.085) * 4.6;
    if (Math.abs(ix - nwX) <= 1.65) {
      return true;
    }
  }

  // 3. NE Moss Brook (branches northeast from main river at x=174 around Fuji's eastern ancient forest)
  if (ix >= 168 && ix <= 242 && iy >= 36 && iy <= mainY + 2) {
    const neX = 174 + (mainY - iy) * 0.45 + Math.cos(iy * 0.082) * 4.8;
    if (Math.abs(ix - neX) <= 1.65) {
      return true;
    }
  }

  // 4. SW Mist Tributary (splits southwest below the main river toward south-western bushes & big trees)
  if (ix >= 18 && ix <= 96 && iy >= mainY - 1 && iy <= 246) {
    const swX = 90 - (iy - mainY) * 0.62 + Math.sin(iy * 0.09) * 5.2;
    if (Math.abs(ix - swX) <= 1.65) {
      return true;
    }
  }

  // 5. SE Koi Stream (splits southeast below the main river across the southern woods)
  if (ix >= 158 && ix <= 244 && iy >= mainY - 1 && iy <= 246) {
    const seX = 166 + (iy - mainY) * 0.64 + Math.cos(iy * 0.095) * 5.2;
    if (Math.abs(ix - seX) <= 1.65) {
      return true;
    }
  }

  return false;
}

export function isFujiBridgeAt(ix: number, iy: number, seed = 0): boolean {
  if (!isFujiRiverAt(ix, iy, seed)) return false;
  // Grand timber bridge carrying the South Ceremonial Trail over the main river
  if (Math.abs(ix - FUJI_SPAWN_X) <= 2 && iy >= 154 && iy <= 174) return true;
  // East-West Forest Loop bridges over SW Mist Tributary & SE Koi Stream at y ~ 178
  if (Math.abs(iy - 178) <= 1 && (Math.abs(ix - 82) <= 12 || Math.abs(ix - 174) <= 12)) return true;
  // Northern Forest Loop bridges over NW Cedar Creek & NE Moss Brook at y ~ 144
  if (Math.abs(iy - 144) <= 1 && (Math.abs(ix - 74) <= 10 || Math.abs(ix - 182) <= 10)) return true;
  return false;
}

export interface FujiAtmosphereInfo {
  zone: 'forest' | 'timberline' | 'whiteout' | 'summit';
  storeys: number;
  fogIntensity: number;
  snowIntensity: number;
  visibilityMaxDist: number;
  isWhiteout: boolean;
  isSummitPanorama: boolean;
  label: string;
}

/**
 * Computes Mount Fuji altitude-driven atmosphere:
 * - Z < 36: Ancient forest canopy with crisp long-range sightline toward towering Mt. Fuji
 * - 36 <= Z < 56: Timberline snow & mist transition
 * - 56 <= Z < 92: High-altitude Whiteout — player sees ONLY swirling snow & dense fog
 * - Z >= 92: Summit Peak (100F) — fog clears to reveal the Unkai Sea of Clouds & golden sunrise vista
 */
export function getFujiAltitudeAtmosphere(playerZ: number): FujiAtmosphereInfo {
  const z = Math.max(0, playerZ);
  const storeys = Math.min(100, Math.max(0, Math.round(z)));
  if (z >= FUJI_SUMMIT_CLEAR_Z) {
    const clearBlend = Math.min(1, (z - FUJI_SUMMIT_CLEAR_Z) / 4.0);
    return {
      zone: 'summit',
      storeys,
      fogIntensity: Number(((1 - clearBlend) * 0.25).toFixed(2)),
      snowIntensity: 0.14,
      visibilityMaxDist: 195,
      isWhiteout: false,
      isSummitPanorama: true,
      label: `${storeys}F Summit · Sea of Clouds`,
    };
  }
  if (z >= FUJI_WHITEOUT_MIN_Z) {
    const depth = Math.min(1, (z - FUJI_WHITEOUT_MIN_Z) / 6.0);
    const tail = z > 88 ? 1 - (z - 88) / 4.0 : 1;
    const strength = Math.max(0.84, Math.min(1, (0.86 + 0.14 * depth) * tail));
    return {
      zone: 'whiteout',
      storeys,
      fogIntensity: Number(strength.toFixed(2)),
      snowIntensity: Number(strength.toFixed(2)),
      visibilityMaxDist: 7.4,
      isWhiteout: true,
      isSummitPanorama: false,
      label: `${storeys}F Whiteout · Fog & Snow`,
    };
  }
  if (z >= FUJI_TIMBERLINE_Z) {
    const t = (z - FUJI_TIMBERLINE_Z) / (FUJI_WHITEOUT_MIN_Z - FUJI_TIMBERLINE_Z);
    return {
      zone: 'timberline',
      storeys,
      fogIntensity: Number((0.18 + t * 0.56).toFixed(2)),
      snowIntensity: Number((0.35 + t * 0.52).toFixed(2)),
      visibilityMaxDist: Math.round(85 - t * 62),
      isWhiteout: false,
      isSummitPanorama: false,
      label: `${storeys}F Snow Ridge`,
    };
  }
  return {
    zone: 'forest',
    storeys,
    fogIntensity: 0,
    snowIntensity: 0,
    visibilityMaxDist: 175,
    isWhiteout: false,
    isSummitPanorama: false,
    label: z >= 1 ? `${storeys}F Foothills` : 'Ancient Forest Floor',
  };
}

export interface FujiTreeWeatherStyle {
  /** 0.28 (sparse winter/snow bare limbs) .. 1.0 (lush full clear canopy) */
  foliageDensity: number;
  leafPrimaryRgb: [number, number, number];
  leafHighlightRgb: [number, number, number];
  leafShadowRgb: [number, number, number];
  leafBgRgb: [number, number, number];
  leafPrimaryHex: string;
  leafHighlightHex: string;
  leafShadowHex: string;
  barkRgb: [number, number, number];
  barkHex: string;
  /** 0..1 crisp white snow accumulation sitting along upper bough edges */
  snowCapAlpha: number;
  /** 0..1 exposed inner skeleton branch visibility as leaves thin out */
  branchVisibility: number;
  /** Tint for linear ForestBush stalks so undergrowth harmonizes with weather */
  bushBaseRgb: [number, number, number];
  bushTipRgb: [number, number, number];
  bushBaseHex: string;
  bushTipHex: string;
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Computes Mount Fuji tree leaf color, leaf density, branch exposure, snow frosting,
 * and undergrowth bush tint driven by the active weather state and intensity.
 */
export function getFujiTreeWeatherStyle(
  weather: 'clear' | 'rain' | 'snow' | 'fog' = 'clear',
  weatherIntensity = 0,
  snowBuildup = 0,
  season: 'spring' | 'summer' | 'autumn' | 'winter' = 'spring'
): FujiTreeWeatherStyle {
  // Base lush clear palette (warm golden-momiji edge accent in autumn, vibrant jade otherwise)
  const clearPrimary: [number, number, number] =
    season === 'autumn' ? [184, 96, 44] : season === 'summer' ? [34, 142, 66] : [44, 154, 78];
  const clearHighlight: [number, number, number] =
    season === 'autumn' ? [238, 168, 72] : season === 'summer' ? [86, 206, 98] : [96, 214, 118];
  const clearShadow: [number, number, number] =
    season === 'autumn' ? [108, 48, 24] : [18, 78, 40];
  const clearBg: [number, number, number] =
    season === 'autumn' ? [68, 32, 16] : [14, 56, 28];
  const clearBark: [number, number, number] = [96, 64, 44];
  const clearBushBase: [number, number, number] =
    season === 'autumn' ? [132, 88, 38] : [30, 134, 62];
  const clearBushTip: [number, number, number] =
    season === 'autumn' ? [228, 162, 74] : [96, 218, 112];

  // Ensure switching weather produces a clearly visible shift immediately even during ramp-up
  const wAmt = weather === 'clear' ? 0 : Math.max(0.58, Math.min(1, weatherIntensity));
  const lingerSnow = weather === 'snow' ? Math.max(wAmt, snowBuildup) : snowBuildup * 0.65;

  let density = 1.0;
  let primary = clearPrimary;
  let highlight = clearHighlight;
  let shadow = clearShadow;
  let bg = clearBg;
  let bark = clearBark;
  let snowCap = 0;
  let bushBase = clearBushBase;
  let bushTip = clearBushTip;

  if (weather === 'rain') {
    density = 1.0 - 0.24 * wAmt; // Heavy rain thins fringes & darkens wet needles
    primary = lerpRgb(clearPrimary, [22, 98, 76], wAmt);
    highlight = lerpRgb(clearHighlight, [66, 164, 146], wAmt);
    shadow = lerpRgb(clearShadow, [12, 46, 38], wAmt);
    bg = lerpRgb(clearBg, [10, 34, 30], wAmt);
    bark = lerpRgb(clearBark, [54, 38, 28], wAmt);
    bushBase = lerpRgb(clearBushBase, [18, 86, 62], wAmt);
    bushTip = lerpRgb(clearBushTip, [64, 166, 128], wAmt);
  } else if (weather === 'fog') {
    density = 1.0 - 0.34 * wAmt; // Misty airy blue-sage foliage revealing limbs
    primary = lerpRgb(clearPrimary, [88, 118, 108], wAmt);
    highlight = lerpRgb(clearHighlight, [162, 186, 180], wAmt);
    shadow = lerpRgb(clearShadow, [48, 66, 62], wAmt);
    bg = lerpRgb(clearBg, [38, 52, 50], wAmt);
    bark = lerpRgb(clearBark, [72, 64, 62], wAmt);
    bushBase = lerpRgb(clearBushBase, [58, 92, 78], wAmt);
    bushTip = lerpRgb(clearBushTip, [142, 174, 160], wAmt);
  } else if (weather === 'snow') {
    // Authentic snow-laden Mount Fuji cedar: rich muted winter evergreen supporting continuous white snow pillows!
    density = 1.0 - 0.28 * wAmt;
    primary = lerpRgb(clearPrimary, [42, 78, 76], wAmt);
    highlight = lerpRgb(clearHighlight, [196, 218, 236], wAmt);
    shadow = lerpRgb(clearShadow, [22, 44, 48], wAmt);
    bg = lerpRgb(clearBg, [18, 34, 40], wAmt);
    bark = lerpRgb(clearBark, [72, 56, 48], wAmt);
    snowCap = Math.min(1, 0.52 + 0.44 * wAmt);
    bushBase = lerpRgb(clearBushBase, [38, 82, 68], wAmt);
    bushTip = lerpRgb(clearBushTip, [198, 222, 236], wAmt);
  }

  if (lingerSnow > 0.08 && weather !== 'snow') {
    snowCap = Math.max(snowCap, Math.min(0.82, lingerSnow));
    primary = lerpRgb(primary, [46, 86, 78], lingerSnow * 0.55);
    highlight = lerpRgb(highlight, [228, 240, 252], lingerSnow * 0.62);
    bushBase = lerpRgb(bushBase, [38, 88, 68], lingerSnow * 0.55);
    bushTip = lerpRgb(bushTip, [218, 234, 248], lingerSnow * 0.58);
    density = Math.max(0.62, density - lingerSnow * 0.14);
  }

  const branchVisibility = Math.max(0, Math.min(1, (1 - density) * 1.65));

  return {
    foliageDensity: Number(Math.max(0.28, Math.min(1, density)).toFixed(3)),
    leafPrimaryRgb: primary,
    leafHighlightRgb: highlight,
    leafShadowRgb: shadow,
    leafBgRgb: bg,
    leafPrimaryHex: rgbToHex(primary),
    leafHighlightHex: rgbToHex(highlight),
    leafShadowHex: rgbToHex(shadow),
    barkRgb: bark,
    barkHex: rgbToHex(bark),
    snowCapAlpha: Number(snowCap.toFixed(3)),
    branchVisibility: Number(branchVisibility.toFixed(3)),
    bushBaseRgb: bushBase,
    bushTipRgb: bushTip,
    bushBaseHex: rgbToHex(bushBase),
    bushTipHex: rgbToHex(bushTip),
  };
}

/**
 * Dynamic interaction state for a linear ForestBush tile when the player walks through it.
 */
export interface BushDisturbance {
  tx: number;
  ty: number;
  /** 0 (closed upright hedge) .. 1 (wide corridor parted aside left/right) */
  openAmount: number;
  /** 0 (healthy springy stalks) .. 1 (crushed flat & snapped down on the trail) */
  crushed: number;
  /** Whether this tile already burst crush twig particles */
  crushBurstPlayed: boolean;
  /** Lateral direction bias (-1..1) based on player entry */
  biasX: number;
  lastTouchSec: number;
}

export function bushTileKey(tx: number, ty: number): number {
  return (ty & 0xffff) * 512 + (tx & 0xffff);
}

/**
 * Deterministic check for whether walking squarely through this linear bush crushes it flat
 * (approx. 45% fragile brittle reeds get crushed; 55% resilient spring back upright after parting).
 */
export function isBushFragile(tx: number, ty: number): boolean {
  const h = (((tx * 73856093) ^ (ty * 19349663) ^ 0x5bd1e995) >>> 0) % 100;
  return h < 45;
}

