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

export type FujiTreeSizeTier = 'small' | 'medium' | 'big' | 'huge';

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
};

export function getFujiTreeSizeTier(variant: number): FujiTreeSizeTier {
  const v = ((variant | 0) % 16 + 16) % 16;
  if (v < 5) return 'small';
  if (v < 10) return 'medium';
  if (v < 14) return 'big';
  return 'huge';
}

export function pickFujiTreeVariant(ix: number, iy: number, seed: number): number {
  const r = hash2D(ix + 37, iy - 19, seed ^ 0x4f91a2);
  // Rich distribution across small (0..4), medium (5..9), big (10..13), huge (14..15)
  if (r < 0.30) return Math.floor(r * 16) % 5; // small (0..4)
  if (r < 0.62) return 5 + (Math.floor(r * 31) % 5); // medium (5..9)
  if (r < 0.86) return 10 + (Math.floor(r * 53) % 4); // big (10..13)
  return 14 + (Math.floor(r * 97) % 2); // huge (14..15)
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
