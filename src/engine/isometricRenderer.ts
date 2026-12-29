import { BattleDecalSystem } from './battleEffects';
import { CrocodileEntity } from './crocodiles';
import {
  applySobelEdgePass,
  computeAtmosphericIsoColor,
  getTileElevationInfo,
  isoDepth,
  isoDepthRad,
  isoYawStepsToRadians,
  mapLuminanceToAscii,
  normalizeIsoAngleRad,
  projectIsometricRad,
  projectIsometricRadInto,
  unprojectIsometricToWorldRad,
  unrotateIsoGrid,
  unrotateIsoGridRad,
} from './isometric25d';
import { drawCrispCrocodile25D, drawCrispEnemy25D } from './isometricEntities25d';
import { getAmbientLight } from './lighting';
import {
  MonumentPoint,
  computeMonumentSacredGlowColor,
  findMonumentContaining,
  isPointInsideMonumentInterior,
  sampleMonumentWallTexture,
} from './monuments';
import {
  BushDisturbance,
  FUJI_TIMBERLINE_Z,
  FUJI_TREE_SPECS,
  bushTileKey,
  getFujiAltitudeAtmosphere,
  getFujiTreeSizeTier,
  getFujiTreeWeatherStyle,
} from './fujiWorld';
import { computeGuidewayPathPoints } from './guideway';
import { TargetMarkerSnapshot } from './progression';
import { REALMS, RealmVisualTheme, SWORDS, SwordId } from './realms';
import {
  pickTrailCharCode,
  resolveElementalTrailProfile,
  sampleTrailRgb,
} from './swordTrails';
import { AsciiTerminalBuffer } from './terminalBuffer';
import { sampleThemedWallTexture } from './wallTextures3d';
import {
  ElementType,
  EnemyEntity,
  LightSource,
  Projectile,
  STANCES,
  TileType,
  ValleyDeathAnimState,
  WaterRipple,
  WildlifeEntity,
} from './types';
import {
  SAKURA_BLOSSOM_RADIUS,
  SeasonType,
  WeatherType,
  findNearbySakuraTrees,
  getWeatherModifiers,
  hasNearbySakuraTree,
} from './weather';
import { drawCrispWildlife25D } from './wildlife';
import { ProceduralWorld } from './world';

export interface IsometricViewParams {
  camX: number;
  camY: number;
  camZ: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerGroundZ: number;
  playerAngle: number;
  walkDistance: number;
  timeOfDay: number;
  elapsedSec: number;
  stance: ElementType;
  slashProgress: number;
  slashComboStep: number;
  skillFlash: number;
  burstFlash: number;
  playerHitFlash: number;
  showHero: boolean;
  equippedSword: SwordId;
  shieldActive: boolean;
  shieldBlockFlash: number;
  parryActive: boolean;
  parryFlash: number;
  riposteReady: boolean;
  cycloneFlash: number;
  plungeFlash: number;
  dashTimer: number;
  weather: WeatherType;
  weatherIntensity: number;
  lightningFlash: number;
  season?: SeasonType;
  snowBuildup?: number;
  canyonRainFill?: number;
  waterRipples?: readonly WaterRipple[];
  cactusSpikeFlash?: number;
  submerged?: boolean;
  oxygenRatio?: number;
  sakuraProximity?: number;
  secretCaveUnlocked?: boolean;
  portalsOpen?: boolean;
  valleyDeath?: ValleyDeathAnimState | null;
  summitViewpoint?: boolean;
  bushDisturbances?: ReadonlyMap<number, BushDisturbance>;
  isoYaw?: number;
  isoYawRad?: number;
  isoRotating?: number;
  viewTransitionFlash: number;
  flashbangScreenFlash?: number;
  flashbangRevealTimer?: number;
  /** Active mission target for in-world golden guideway trail (null in blind maze or when disabled) */
  guidewayTarget?: TargetMarkerSnapshot | null;
}

interface IsoTilePalette {
  topRgb: [number, number, number];
  sideRgb: [number, number, number];
  emissive?: boolean;
}

interface IsoWallCapSample {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  bold: number;
  emissive?: boolean;
}

function isArchitecturalWallTile(tile: TileType): boolean {
  return (
    tile === TileType.ShrineWall ||
    tile === TileType.MonumentWall ||
    tile === TileType.RockWall ||
    tile === TileType.ToriiPillar ||
    tile === TileType.MazeWall ||
    tile === TileType.MazeShiftWall ||
    tile === TileType.MazeIllusionWall
  );
}

/**
 * Crisp ASCII texture for vermilion lacquered Torii gate pillars in 2.5D mode.
 */
function sampleIsoToriiPillarTexture(
  u: number,
  v: number,
  side: 0 | 1
): {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  bold: number;
  emissive?: boolean;
} {
  const shade = side === 1 ? 0.78 : 1.0;
  // Dark lacquered kasagi cap beam
  if (v < 0.14) {
    return {
      ch: 61, // '='
      r: 72 * shade,
      g: 62 * shade,
      b: 70 * shade,
      bgR: 26 * shade,
      bgG: 22 * shade,
      bgB: 28 * shade,
      bold: 1,
    };
  }
  // Ornate gold collar band
  if (v >= 0.21 && v <= 0.28) {
    return {
      ch: 61, // '='
      r: 238 * shade,
      g: 192 * shade,
      b: 88 * shade,
      bgR: 92 * shade,
      bgG: 62 * shade,
      bgB: 24 * shade,
      bold: 1,
    };
  }
  // Granite stone plinth base
  if (v > 0.78) {
    const stone = ((Math.floor(u * 4) + Math.floor(v * 10)) & 1) === 0;
    return {
      ch: stone ? 35 : 61, // '#' '='
      r: 132 * shade,
      g: 128 * shade,
      b: 136 * shade,
      bgR: 46 * shade,
      bgG: 44 * shade,
      bgB: 50 * shade,
      bold: 0,
    };
  }
  // Lacquered vermilion vertical cylindrical shaft
  const edge = u < 0.2 || u > 0.8;
  return {
    ch: edge ? 124 : u > 0.42 && u < 0.58 ? 124 : 58, // '|' ':'
    r: (edge ? 156 : 226) * shade,
    g: (edge ? 46 : 68) * shade,
    b: (edge ? 40 : 54) * shade,
    bgR: (edge ? 62 : 96) * shade,
    bgG: (edge ? 18 : 24) * shade,
    bgB: (edge ? 18 : 22) * shade,
    bold: edge ? 0 : 1,
  };
}

/**
 * Structured architectural ASCII roof/parapet cap sampler for 2.5D wall top faces,
 * replacing noisy luminance letters with kawara roof tiles, stone masonry, and cliff strata.
 */
function sampleIsoWallTopCap(
  tile: TileType,
  theme: RealmVisualTheme,
  mon: MonumentPoint | null,
  u: number,
  v: number,
  isCutaway: boolean,
  snowCover: number,
  tx: number,
  ty: number,
  tSec: number,
  mazeGateRgb?: [number, number, number]
): IsoWallCapSample {
  const onEdge = u < 0.14 || u > 0.86 || v < 0.14 || v > 0.86;
  const ridge = Math.abs(v - 0.5) < 0.11;
  const rib = ((Math.floor(u * 6)) & 1) === 0;
  const rowAlt = ((Math.floor(v * 4)) & 1) === 0;
  const hash = (((tx * 73856093) ^ (ty * 19349663) ^ Math.floor(u * 7) * 37 ^ Math.floor(v * 7) * 91) >>> 0) % 16;

  // Snow-dusted winter rooftops & cliff crests
  if (snowCover > 0.46) {
    const sparkle = hash === 0;
    return {
      ch: onEdge ? 61 : sparkle ? 42 : ridge ? 95 : 126, // '=' '*' '_' '~'
      r: onEdge ? 168 : sparkle ? 248 : 222,
      g: onEdge ? 194 : sparkle ? 252 : 238,
      b: onEdge ? 222 : 255,
      bgR: onEdge ? 58 : 96,
      bgG: onEdge ? 76 : 118,
      bgB: onEdge ? 98 : 146,
      bold: onEdge || sparkle ? 1 : 0,
    };
  }

  if (tile === TileType.ToriiPillar) {
    return {
      ch: onEdge ? 61 : ridge ? 61 : 45, // '=' '-'
      r: onEdge ? 82 : 224,
      g: onEdge ? 68 : 74,
      b: onEdge ? 74 : 58,
      bgR: onEdge ? 28 : 88,
      bgG: onEdge ? 22 : 22,
      bgB: onEdge ? 26 : 18,
      bold: onEdge || ridge ? 1 : 0,
    };
  }

  if (tile === TileType.MonumentWall) {
    const pr = mon ? (isCutaway ? mon.accentRgb[0] * 0.85 : mon.primaryRgb[0]) : 186;
    const pg = mon ? (isCutaway ? mon.accentRgb[1] * 0.85 : mon.primaryRgb[1]) : 178;
    const pb = mon ? (isCutaway ? mon.accentRgb[2] * 0.85 : mon.primaryRgb[2]) : 168;
    const ar = mon ? mon.accentRgb[0] : 226;
    const ag = mon ? mon.accentRgb[1] : 188;
    const ab = mon ? mon.accentRgb[2] : 118;
    const isCorner = (u < 0.18 || u > 0.82) && (v < 0.18 || v > 0.82);
    return {
      ch: isCorner ? 43 : onEdge ? 61 : rib ? 45 : 58, // '+' '=' '-' ':'
      r: isCorner || onEdge ? ar : pr * 0.92,
      g: isCorner || onEdge ? ag : pg * 0.92,
      b: isCorner || onEdge ? ab : pb * 0.92,
      bgR: (onEdge ? ar * 0.24 : pr * 0.30),
      bgG: (onEdge ? ag * 0.24 : pg * 0.30),
      bgB: (onEdge ? ab * 0.24 : pb * 0.32),
      bold: isCorner || onEdge ? 1 : 0,
    };
  }

  if (tile === TileType.MazeShiftWall) {
    const [gr, gg, gb] = mazeGateRgb ?? [240, 170, 58];
    return {
      ch: onEdge ? 61 : ridge ? 64 : 124, // '=' '@' '|'
      r: onEdge || ridge ? gr : 184,
      g: onEdge || ridge ? gg : 138,
      b: onEdge || ridge ? gb : 68,
      bgR: ridge ? gr * 0.22 : 34,
      bgG: ridge ? gg * 0.22 : 24,
      bgB: ridge ? gb * 0.22 : 18,
      bold: onEdge || ridge ? 1 : 0,
      emissive: ridge,
    };
  }

  if (tile === TileType.MazeWall || tile === TileType.MazeIllusionWall) {
    const shimmer =
      tile === TileType.MazeIllusionWall &&
      Math.sin(tSec * 5.2 + tx * 2.1 + u * 8 + v * 6) > 0.86;
    const corner = (u < 0.18 || u > 0.82) && (v < 0.18 || v > 0.82);
    const mortar = !onEdge && (Math.abs(u - 0.5) < 0.08 || Math.abs(v - 0.5) < 0.08);
    return {
      ch: shimmer ? 126 : corner ? 43 : onEdge ? 61 : mortar ? 45 : 35, // '~' '+' '=' '-' '#'
      r: shimmer ? 128 : onEdge || corner ? 148 : mortar ? 62 : 108,
      g: shimmer ? 222 : onEdge || corner ? 132 : mortar ? 56 : 98,
      b: shimmer ? 255 : onEdge || corner ? 196 : mortar ? 86 : 152,
      bgR: shimmer ? 22 : onEdge ? 32 : 22,
      bgG: shimmer ? 40 : onEdge ? 28 : 20,
      bgB: shimmer ? 68 : onEdge ? 54 : 38,
      bold: shimmer || onEdge || corner ? 1 : 0,
      emissive: shimmer,
    };
  }

  if (tile === TileType.ShrineWall) {
    if (theme === 'india-temple' || theme === 'india-divine') {
      const isCorner = (u < 0.2 || u > 0.8) && (v < 0.2 || v > 0.8);
      return {
        ch: isCorner ? 94 : onEdge ? 61 : ridge ? 42 : 45, // '^' '=' '*' '-'
        r: isCorner || ridge ? 248 : 212,
        g: isCorner || ridge ? 204 : 154,
        b: isCorner || ridge ? 92 : 92,
        bgR: 84,
        bgG: 50,
        bgB: 28,
        bold: isCorner || onEdge ? 1 : 0,
      };
    }
    if (theme === 'sea' || theme === 'wreck') {
      const plankSeam = (Math.floor(v * 5) & 1) === 0 && Math.abs((v * 5) % 1 - 0.5) > 0.35;
      return {
        ch: onEdge ? 61 : plankSeam ? 45 : 95, // '=' '-' '_'
        r: theme === 'wreck' ? 116 : 148,
        g: theme === 'wreck' ? 118 : 112,
        b: theme === 'wreck' ? 124 : 78,
        bgR: theme === 'wreck' ? 32 : 48,
        bgG: theme === 'wreck' ? 36 : 34,
        bgB: theme === 'wreck' ? 42 : 24,
        bold: onEdge ? 1 : 0,
      };
    }
    if (theme === 'haunted') {
      const moss = hash < 3 && !ridge;
      return {
        ch: onEdge ? 61 : ridge ? 94 : moss ? 44 : rib ? 45 : 95, // '=' '^' ',' '-' '_'
        r: moss ? 82 : onEdge || ridge ? 96 : 68,
        g: moss ? 148 : onEdge || ridge ? 124 : 88,
        b: moss ? 118 : onEdge || ridge ? 128 : 94,
        bgR: moss ? 22 : 20,
        bgG: moss ? 44 : 28,
        bgB: moss ? 36 : 32,
        bold: ridge ? 1 : 0,
      };
    }
    if (theme === 'ruins') {
      const ivy = hash < 3 && onEdge;
      return {
        ch: ivy ? 38 : onEdge ? 61 : hash === 7 ? 47 : rowAlt ? 45 : 58, // '&' '=' '/' '-' ':'
        r: ivy ? 94 : onEdge ? 148 : 126,
        g: ivy ? 158 : onEdge ? 138 : 118,
        b: ivy ? 84 : onEdge ? 122 : 104,
        bgR: ivy ? 28 : 44,
        bgG: ivy ? 48 : 40,
        bgB: ivy ? 24 : 36,
        bold: 0,
      };
    }
    if (theme === 'celestial') {
      return {
        ch: onEdge || ridge ? 61 : hash === 4 ? 42 : 45, // '=' '*' '-'
        r: onEdge || ridge ? 255 : 232,
        g: onEdge || ridge ? 226 : 224,
        b: onEdge || ridge ? 124 : 210,
        bgR: onEdge || ridge ? 104 : 92,
        bgG: onEdge || ridge ? 82 : 88,
        bgB: onEdge || ridge ? 34 : 84,
        bold: onEdge || ridge ? 1 : 0,
      };
    }
    // Classic Edo / Frost / Shadow Kawara ceramic tiled roof cap!
    const trim = onEdge;
    const isCorner = (u < 0.18 || u > 0.82) && (v < 0.18 || v > 0.82);
    return {
      ch: isCorner ? 43 : ridge ? 61 : trim ? 95 : rib ? 45 : 58, // '+' '=' '_' '-' ':'
      r: isCorner ? 204 : ridge ? 142 : trim ? 116 : rib ? 92 : 76,
      g: isCorner ? 168 : ridge ? 152 : trim ? 126 : rib ? 98 : 84,
      b: isCorner ? 118 : ridge ? 176 : trim ? 148 : rib ? 118 : 104,
      bgR: ridge ? 38 : trim ? 30 : 24,
      bgG: ridge ? 42 : trim ? 34 : 26,
      bgB: ridge ? 54 : trim ? 46 : 36,
      bold: isCorner || ridge ? 1 : 0,
    };
  }

  // RockWall: clean stratified horizontal rock ledge cap
  if (theme === 'canyon') {
    return {
      ch: onEdge ? 61 : hash < 3 ? 94 : rowAlt ? 45 : 46, // '=' '^' '-' '.'
      r: onEdge ? 236 : hash < 3 ? 212 : 178,
      g: onEdge ? 148 : hash < 3 ? 118 : 88,
      b: onEdge ? 92 : hash < 3 ? 72 : 58,
      bgR: onEdge ? 96 : 68,
      bgG: onEdge ? 52 : 34,
      bgB: onEdge ? 32 : 24,
      bold: onEdge ? 1 : 0,
    };
  }
  if (theme === 'sanctuary') {
    return {
      ch: onEdge ? 61 : hash < 4 ? 34 : rowAlt ? 45 : 46, // '=' '"' '-' '.'
      r: onEdge ? 128 : hash < 4 ? 92 : 98,
      g: onEdge ? 196 : hash < 4 ? 186 : 148,
      b: onEdge ? 132 : hash < 4 ? 108 : 112,
      bgR: 26,
      bgG: hash < 4 ? 64 : 46,
      bgB: 38,
      bold: onEdge ? 1 : 0,
    };
  }
  if (theme === 'alpine' || theme === 'frost') {
    return {
      ch: onEdge ? 61 : hash === 0 ? 42 : rowAlt ? 126 : 45, // '=' '*' '~' '-'
      r: onEdge ? 188 : 226,
      g: onEdge ? 214 : 240,
      b: onEdge ? 242 : 254,
      bgR: onEdge ? 72 : 98,
      bgG: onEdge ? 98 : 126,
      bgB: onEdge ? 128 : 158,
      bold: onEdge || hash === 0 ? 1 : 0,
    };
  }
  if (theme === 'fuji') {
    return {
      ch: onEdge ? 61 : hash < 3 ? 94 : rowAlt ? 45 : 58, // '=' '^' '-' ':'
      r: onEdge ? 136 : 104,
      g: onEdge ? 128 : 96,
      b: onEdge ? 142 : 110,
      bgR: 38,
      bgG: 34,
      bgB: 42,
      bold: onEdge ? 1 : 0,
    };
  }
  // Classic mossy cliff rock ledge
  const mossCap = hash < 3 && !onEdge;
  return {
    ch: onEdge ? 61 : mossCap ? 44 : hash === 9 ? 94 : rowAlt ? 45 : 46, // '=' ',' '^' '-' '.'
    r: mossCap ? 96 : onEdge ? 136 : 104,
    g: mossCap ? 152 : onEdge ? 138 : 108,
    b: mossCap ? 92 : onEdge ? 148 : 118,
    bgR: mossCap ? 26 : 36,
    bgG: mossCap ? 48 : 38,
    bgB: mossCap ? 28 : 44,
    bold: onEdge ? 1 : 0,
  };
}

function getIsoTilePalette(
  tile: TileType,
  theme: RealmVisualTheme,
  tSec: number,
  wx: number,
  wy: number
): IsoTilePalette {
  const wave = Math.sin(tSec * 2.8 + wx * 0.7 + wy * 0.5) * 0.5 + 0.5;
  switch (tile) {
    case TileType.Water:
      return {
        topRgb:
          theme === 'fuji'
            ? [26 + wave * 24, 154 + wave * 36, 188 + wave * 34]
            : theme === 'sanctuary'
              ? [32 + wave * 34, 186 + wave * 42, 210 + wave * 34]
              : theme === 'haunted' || theme === 'wreck'
                ? [24 + wave * 22, 82 + wave * 34, 96 + wave * 34]
                : theme === 'india-temple' || theme === 'india-divine'
                  ? [34 + wave * 24, 118 + wave * 36, 152 + wave * 38]
                  : [22 + wave * 20, 96 + wave * 38, 138 + wave * 42],
        sideRgb:
          theme === 'fuji'
            ? [16, 94, 128]
            : theme === 'sanctuary'
              ? [16, 112, 136]
              : [14, 52, 74],
      };

    case TileType.LavaRift:
      return {
        topRgb: [232 + wave * 23, 98 + wave * 58, 28 + wave * 24],
        sideRgb: [142, 42, 18],
        emissive: true,
      };

    case TileType.StoneRoad:
      return theme === 'canyon'
        ? { topRgb: [236, 152, 92], sideRgb: [154, 68, 38] }
        : theme === 'fuji'
          ? { topRgb: [128, 134, 136], sideRgb: [68, 72, 76] }
          : theme === 'sanctuary'
            ? { topRgb: [176, 214, 168], sideRgb: [82, 132, 92] }
            : theme === 'india-temple' || theme === 'india-divine'
              ? { topRgb: [182, 148, 96], sideRgb: [118, 86, 54] }
              : theme === 'sea' || theme === 'wreck'
                ? { topRgb: [142, 114, 82], sideRgb: [86, 66, 48] }
                : { topRgb: [122, 146, 158], sideRgb: [72, 92, 108] };

    case TileType.Bridge:
      if (theme === 'canyon') {
        return { topRgb: [224, 58, 52], sideRgb: [138, 26, 26], emissive: true };
      }
      if (theme === 'sanctuary') {
        return { topRgb: [216, 234, 206], sideRgb: [62, 138, 106], emissive: true };
      }
      return { topRgb: [164, 122, 78], sideRgb: [96, 68, 42] };

    case TileType.StoneFloor:
      return theme === 'canyon'
        ? { topRgb: [238, 162, 104], sideRgb: [162, 74, 42] }
        : theme === 'sanctuary'
          ? { topRgb: [188, 220, 184], sideRgb: [78, 128, 94] }
          : theme === 'india-temple' || theme === 'india-divine'
            ? { topRgb: [214, 168, 92], sideRgb: [142, 98, 52] }
            : theme === 'frost'
              ? { topRgb: [158, 198, 224], sideRgb: [86, 126, 154] }
              : theme === 'celestial'
                ? { topRgb: [222, 206, 162], sideRgb: [138, 126, 98] }
                : { topRgb: [142, 168, 184], sideRgb: [74, 102, 118] };

    case TileType.ShrineWall:
      return theme === 'india-temple' || theme === 'india-divine'
        ? { topRgb: [236, 174, 82], sideRgb: [168, 104, 48] }
        : theme === 'haunted'
          ? { topRgb: [118, 168, 162], sideRgb: [58, 94, 96] }
          : theme === 'sea' || theme === 'wreck'
            ? { topRgb: [148, 112, 76], sideRgb: [88, 66, 48] }
            : theme === 'ruins'
              ? { topRgb: [146, 142, 134], sideRgb: [82, 86, 88] }
              : theme === 'frost'
                ? { topRgb: [184, 218, 240], sideRgb: [94, 132, 162] }
                : { topRgb: [184, 198, 212], sideRgb: [112, 134, 152] };

    case TileType.RockWall:
      if (theme === 'alpine') {
        return { topRgb: [236, 246, 255], sideRgb: [108, 142, 178] };
      }
      if (theme === 'fuji') {
        return { topRgb: [226, 236, 248], sideRgb: [74, 70, 82] };
      }
      if (theme === 'canyon') {
        return { topRgb: [228, 106, 62], sideRgb: [136, 46, 34] };
      }
      if (theme === 'sanctuary') {
        return { topRgb: [88, 162, 104], sideRgb: [46, 96, 72] };
      }
      return { topRgb: [108, 138, 152], sideRgb: [52, 76, 92] };

    case TileType.SnowSlope:
      return { topRgb: [232, 244, 255], sideRgb: [132, 168, 204] };

    case TileType.CanyonAbyss: {
      // Dry shadowed red-canyon rocky floor (fills with shimmering rainwater ONLY when it rains!)
      const band = Math.abs(Math.floor(wx * 0.4 + wy * 0.4 + Math.sin(wx * 0.3) * 1.3)) % 3;
      if (band === 0) return { topRgb: [108, 48, 34], sideRgb: [62, 24, 20] };
      if (band === 1) return { topRgb: [88, 36, 28], sideRgb: [52, 20, 18] };
      return { topRgb: [122, 62, 40], sideRgb: [68, 28, 22] };
    }

    case TileType.RedRockSlope: {
      // Stratified Bryce Canyon & Red Valley mineral bands (burnt orange, crimson-maroon, sunlit ochre)
      const band = Math.abs(Math.floor(wx * 0.35 + wy * 0.35 + Math.sin(wx * 0.25) * 1.4)) % 3;
      if (band === 0) return { topRgb: [238, 126, 68], sideRgb: [158, 62, 38] };
      if (band === 1) return { topRgb: [204, 78, 56], sideRgb: [128, 42, 36] };
      return { topRgb: [246, 162, 96], sideRgb: [168, 78, 44] };
    }

    case TileType.RedHoodoo:
      return { topRgb: [252, 172, 106], sideRgb: [188, 78, 44] };

    case TileType.CanyonCheckpoint:
      return theme === 'sanctuary'
        ? { topRgb: [134, 239, 172], sideRgb: [42, 138, 106], emissive: true }
        : { topRgb: [255, 214, 114], sideRgb: [188, 92, 46], emissive: true };

    case TileType.SaguaroCactus:
      return { topRgb: [72, 146, 82], sideRgb: [44, 96, 56] };

    case TileType.DesertFlora:
      return { topRgb: [112, 162, 88], sideRgb: [148, 72, 42] };

    case TileType.WildflowerMeadow: {
      const sp = ((Math.floor(wx) * 31 + Math.floor(wy) * 17) >>> 0) % 5;
      if (sp === 0) return { topRgb: [118, 184, 104], sideRgb: [44, 118, 68] };
      if (sp === 1) return { topRgb: [136, 196, 94], sideRgb: [46, 124, 68] };
      if (sp === 2) return { topRgb: [98, 178, 122], sideRgb: [42, 114, 74] };
      if (sp === 3) return { topRgb: [82, 184, 138], sideRgb: [38, 116, 82] };
      return { topRgb: [124, 188, 118], sideRgb: [44, 118, 72] };
    }

    case TileType.EmeraldCanopyTree:
      return { topRgb: [56, 168, 92], sideRgb: [32, 98, 62] };

    case TileType.ForestBush:
      return { topRgb: [46, 146, 72], sideRgb: [24, 88, 44] };

    case TileType.FujiTree:
      return { topRgb: [34, 122, 58], sideRgb: [20, 74, 38] };

    case TileType.GiantWaterfall:
      return {
        topRgb: [176 + wave * 74, 246 + wave * 9, 255],
        sideRgb: [54 + wave * 84, 214 + wave * 38, 248],
        emissive: true,
      };

    case TileType.SecretCave:
      return { topRgb: [94, 214, 162], sideRgb: [126, 64, 42], emissive: true };

    case TileType.MazeWall:
      return { topRgb: [112, 98, 152], sideRgb: [48, 42, 74] };

    case TileType.MazeShiftWall:
      return { topRgb: [224, 158, 52], sideRgb: [92, 58, 28], emissive: false };

    case TileType.MazeIllusionWall: {
      const shimmer = Math.sin(tSec * 5.2 + wx * 1.4 + wy * 1.1) > 0.72;
      return {
        topRgb: shimmer ? [116, 178, 224] : [114, 98, 158],
        sideRgb: shimmer ? [52, 92, 128] : [50, 42, 78],
      };
    }

    case TileType.MazeBouncePad:
      return {
        topRgb: [42 + wave * 42, 214 + wave * 34, 198 + wave * 44],
        sideRgb: [18, 96, 88],
        emissive: true,
      };

    case TileType.MazeSwitch:
      return {
        topRgb: [248, 204, 62],
        sideRgb: [132, 98, 24],
        emissive: true,
      };

    case TileType.MazeExitGate:
      return {
        topRgb: [72 + wave * 54, 246, 174 + wave * 36],
        sideRgb: [22, 134, 92],
        emissive: true,
      };

    case TileType.TallPine:
      return { topRgb: [224, 242, 252], sideRgb: [42, 92, 68] };

    case TileType.Waterfall:
      return {
        topRgb: [168 + wave * 72, 236 + wave * 18, 255],
        sideRgb: [68 + wave * 78, 192 + wave * 48, 246],
        emissive: true,
      };

    case TileType.ToriiPillar:
      return { topRgb: [226, 74, 62], sideRgb: [148, 42, 38] };

    case TileType.ToriiCore:
      return { topRgb: [248, 198, 96], sideRgb: [176, 114, 48], emissive: true };

    case TileType.Portal:
      return { topRgb: [114, 224, 255], sideRgb: [58, 128, 196], emissive: true };

    case TileType.RelicAltar:
    case TileType.Chest:
      return { topRgb: [248, 206, 98], sideRgb: [146, 108, 44], emissive: true };

    case TileType.MonumentCore:
      return { topRgb: [252, 232, 168], sideRgb: [176, 134, 62], emissive: true };

    case TileType.MonumentFloor:
      return { topRgb: [204, 194, 178], sideRgb: [122, 114, 102] };

    case TileType.MonumentArch:
      return { topRgb: [242, 212, 146], sideRgb: [158, 126, 72] };

    case TileType.MonumentWall:
      return { topRgb: [232, 224, 210], sideRgb: [154, 146, 136] };

    case TileType.SakuraTree:
      return theme === 'frost' || theme === 'alpine'
        ? { topRgb: [184, 224, 248], sideRgb: [96, 118, 132] }
        : theme === 'haunted'
          ? { topRgb: [112, 186, 168], sideRgb: [54, 72, 74] }
          : theme === 'india-temple' || theme === 'india-divine'
            ? { topRgb: [248, 178, 72], sideRgb: [116, 82, 48] }
            : { topRgb: [236, 148, 178], sideRgb: [112, 78, 64] };

    case TileType.Bamboo:
      return { topRgb: [92, 188, 132], sideRgb: [46, 112, 82] };

    case TileType.Brazier:
    case TileType.Lantern:
      return { topRgb: [255, 196, 86], sideRgb: [122, 84, 48], emissive: true };

    case TileType.AshGround:
      return { topRgb: [86, 104, 114], sideRgb: [46, 62, 74] };

    case TileType.TallGrass:
    case TileType.Reed:
      return { topRgb: [68, 138, 116], sideRgb: [36, 82, 76] };

    default:
      // Grass / courtyard ground
      if (theme === 'alpine') return { topRgb: [216, 232, 248], sideRgb: [118, 152, 186] };
      if (theme === 'fuji') return { topRgb: [48, 124, 66], sideRgb: [28, 76, 44] };
      if (theme === 'canyon') return { topRgb: [224, 122, 72], sideRgb: [148, 62, 38] };
      if (theme === 'sanctuary') return { topRgb: [66, 178, 96], sideRgb: [40, 112, 72] };
      if (theme === 'frost') return { topRgb: [132, 172, 196], sideRgb: [66, 96, 118] };
      if (theme === 'india-temple' || theme === 'india-divine') {
        return { topRgb: [188, 142, 78], sideRgb: [112, 78, 44] };
      }
      if (theme === 'haunted' || theme === 'wreck') {
        return { topRgb: [52, 108, 104], sideRgb: [26, 62, 68] };
      }
      if (theme === 'shadow') return { topRgb: [72, 86, 108], sideRgb: [36, 48, 68] };
      if (theme === 'sea') return { topRgb: [128, 104, 76], sideRgb: [74, 58, 42] };
      return { topRgb: [66, 128, 112], sideRgb: [32, 74, 72] };
  }
}

/**
 * Dual-pass Isometric 2.5D Hybrid Renderer:
 *   Pass 1 -> Luminance-mapped color-preserving ASCII environment + 3x3 Sobel edge-aware geometry
 *             sorted strictly back-to-front by Painter's Algorithm into AsciiTerminalBuffer.
 *   Pass 2 -> Selective high-detail Canvas2D compositing of hero, weapons, slash ribbons, enemies,
 *             and projectiles with dynamic contact shadows & pixel-exact height-based wall occlusion.
 */
export class IsometricHybridRenderer {
  // Terminal-cell isometric basis (2:1 pixel diamond ratio on 6x8 bitmap cells)
  public readonly tileWCells = 6.4;
  public readonly tileHCells = 2.4;
  public readonly heightScaleCells = 4.6;

  private bufSize = 0;
  private heightBuf = new Float32Array(1);
  private depthBuf = new Float32Array(1);
  private faceBuf = new Uint8Array(1);
  private lastCols = 220;
  private lastRows = 100;
  private lastIsoYawRad = 0;
  private rotTileX = new Int32Array(0);
  private rotTileY = new Int32Array(0);
  private rotTileD = new Float32Array(0);
  private rotTileIdx = new Int32Array(0);
  private readonly projScratch = { x: 0, y: 0, depth: 0 };
  private readonly cutawayElevScratch = {
    groundZ: 0,
    topZ: 1.12,
    isStair: false,
    isRaisedLedge: false,
    isWall: true,
  };
  private readonly shOff1Scratch = { dx: 0, dy: 0 };
  private readonly shOff2Scratch = { dx: 0, dy: 0 };
  private readonly shOff3Scratch = { dx: 0, dy: 0 };
  private readonly drawItemsPool: Array<{
    depth: number;
    wx: number;
    wy: number;
    wz: number;
    isHero?: boolean;
    skipWallOcclusion?: boolean;
    waterfallOcclusion?: {
      topPxY: number;
      botPxY: number;
      topZ: number;
      botZ: number;
    };
    propOcclusion?: {
      topPxY: number;
      botPxY: number;
      topZ: number;
      botZ: number;
    };
    draw: () => { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number };
  }> = [];
  private readonly labelWidthCache = new Map<string, number>();
  private readonly screenGradCache = new Map<string, CanvasGradient>();

  private measureLabelCached(ctx: CanvasRenderingContext2D, label: string): number {
    const key = `${ctx.font}|${label}`;
    const hit = this.labelWidthCache.get(key);
    if (hit !== undefined) return hit;
    const w = ctx.measureText(label).width;
    if (this.labelWidthCache.size >= 128) {
      this.labelWidthCache.clear();
    }
    this.labelWidthCache.set(key, w);
    return w;
  }

  private getCachedScreenGrad(
    key: string,
    factory: () => CanvasGradient
  ): CanvasGradient {
    const hit = this.screenGradCache.get(key);
    if (hit) return hit;
    if (this.screenGradCache.size >= 48) {
      this.screenGradCache.clear();
    }
    const g = factory();
    this.screenGradCache.set(key, g);
    return g;
  }

  private readonly sortStackLo = new Int32Array(64);
  private readonly sortStackHi = new Int32Array(64);

  private sortRotIndicesInPlace(count: number): void {
    const idx = this.rotTileIdx;
    const depths = this.rotTileD;
    // Iterative quicksort with insertion-sort cutoff (zero allocations)
    const stackLo = this.sortStackLo;
    const stackHi = this.sortStackHi;
    let sp = 0;
    stackLo[sp] = 0;
    stackHi[sp] = count - 1;
    sp++;
    while (sp > 0) {
      sp--;
      const lo = stackLo[sp];
      const hi = stackHi[sp];
      if (hi - lo <= 16) {
        for (let i = lo + 1; i <= hi; i++) {
          const v = idx[i];
          const vd = depths[v];
          let j = i - 1;
          while (j >= lo && depths[idx[j]] > vd) {
            idx[j + 1] = idx[j];
            j--;
          }
          idx[j + 1] = v;
        }
        continue;
      }
      const mid = (lo + hi) >> 1;
      const pivotD = depths[idx[mid]];
      let i = lo;
      let j = hi;
      while (i <= j) {
        while (depths[idx[i]] < pivotD) i++;
        while (depths[idx[j]] > pivotD) j--;
        if (i <= j) {
          const t = idx[i];
          idx[i] = idx[j];
          idx[j] = t;
          i++;
          j--;
        }
      }
      if (lo < j && sp < 64) {
        stackLo[sp] = lo;
        stackHi[sp] = j;
        sp++;
      }
      if (i < hi && sp < 64) {
        stackLo[sp] = i;
        stackHi[sp] = hi;
        sp++;
      }
    }
  }

  private ensureBuffers(cols: number, rows: number): void {
    const size = cols * rows;
    if (size !== this.bufSize) {
      this.bufSize = size;
      this.heightBuf = new Float32Array(size);
      this.depthBuf = new Float32Array(size);
      this.faceBuf = new Uint8Array(size);
    }
    this.lastCols = cols;
    this.lastRows = rows;
  }

  private ensureRotScratch(cap: number): void {
    if (this.rotTileX.length < cap) {
      this.rotTileX = new Int32Array(cap);
      this.rotTileY = new Int32Array(cap);
      this.rotTileD = new Float32Array(cap);
      this.rotTileIdx = new Int32Array(cap);
    }
  }

  /**
   * Unprojects a canvas pixel (mouse hover / click) back into world (x, y) coordinates.
   */
  public screenToWorld(
    canvasX: number,
    canvasY: number,
    canvasW: number,
    canvasH: number,
    camX: number,
    camY: number,
    camZ: number,
    planeZ: number,
    isoYawRad?: number
  ): { worldX: number; worldY: number } {
    const scaleX = canvasW / Math.max(1, this.lastCols);
    const scaleY = canvasH / Math.max(1, this.lastRows);
    const yawRad = isoYawRad !== undefined ? isoYawRad : this.lastIsoYawRad;
    return unprojectIsometricToWorldRad(
      canvasX,
      canvasY,
      planeZ,
      camX,
      camY,
      camZ,
      this.tileWCells * scaleX,
      this.tileHCells * scaleY,
      this.heightScaleCells * scaleY,
      canvasW * 0.5,
      canvasH * 0.54,
      yawRad
    );
  }

  /**
   * Pass 1: Renders the isometric multi-tiered ASCII environment into `terminal`,
   * applying directional cast shadows, dynamic point lighting, distance attenuation,
   * luminance-mapped ASCII shading, and a 3x3 Sobel architectural edge pass.
   */
  public renderAsciiEnvironment(
    terminal: AsciiTerminalBuffer,
    world: ProceduralWorld,
    view: IsometricViewParams,
    lights: LightSource[],
    battleDecals?: BattleDecalSystem
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    this.ensureBuffers(cols, rows);

    const isoYawRad =
      view.isoYawRad !== undefined
        ? normalizeIsoAngleRad(view.isoYawRad)
        : isoYawStepsToRadians(view.isoYaw ?? 0);
    this.lastIsoYawRad = isoYawRad;
    const isCardinal = Math.abs(Math.sin(2 * isoYawRad)) < 0.002;
    const isoYaw = Math.round(isoYawRad / (Math.PI * 0.5)) & 3;

    this.heightBuf.fill(-4);
    this.depthBuf.fill(-9999);
    this.faceBuf.fill(0);

    const realm = REALMS[world.realmId];
    const theme = realm.visualTheme;
    const season: SeasonType = view.season ?? 'spring';
    const snowBuildup = Math.max(0, Math.min(1, view.snowBuildup ?? 0));
    const sakuraProximity = Math.max(0, Math.min(1, view.sakuraProximity ?? 0));
    const ambient = getAmbientLight(
      view.timeOfDay,
      view.weather,
      view.weatherIntensity,
      view.lightningFlash,
      season
    );
    const weatherMods = getWeatherModifiers(
      view.weather,
      view.weatherIntensity,
      view.lightningFlash
    );

    // Deep atmospheric backdrop: warm sun-baked canyon umber, lush sanctuary teal, Mt. Fuji cedar mist, or obsidian-teal elsewhere
    const isValleyTheme = theme === 'canyon' || theme === 'sanctuary';
    const isFujiTheme = theme === 'fuji';
    const fujiAtmo = isFujiTheme ? getFujiAltitudeAtmosphere(view.playerZ) : null;
    const isFujiWhiteout = fujiAtmo?.zone === 'whiteout';
    const isFujiSummit = fujiAtmo?.zone === 'summit';

    const bgFog = isFujiWhiteout ? 0.88 : weatherMods.fogBlend * 0.28;
    const bgFlash = Math.max(0, view.lightningFlash) * 42;
    const baseBgR = isFujiWhiteout
      ? 206
      : isFujiSummit
        ? 34
        : isFujiTheme
          ? 12
          : theme === 'canyon'
            ? 28
            : theme === 'sanctuary'
              ? 8
              : 6;
    const baseBgG = isFujiWhiteout
      ? 218
      : isFujiSummit
        ? 38
        : isFujiTheme
          ? 28
          : theme === 'canyon'
            ? 11
            : theme === 'sanctuary'
              ? 30
              : 16;
    const baseBgB = isFujiWhiteout
      ? 230
      : isFujiSummit
        ? 68
        : isFujiTheme
          ? 26
          : theme === 'canyon'
            ? 12
            : theme === 'sanctuary'
              ? 28
              : 22;
    const effFogR = isFujiWhiteout ? 228 : weatherMods.fogTintR;
    const effFogG = isFujiWhiteout ? 236 : weatherMods.fogTintG;
    const effFogB = isFujiWhiteout ? 245 : weatherMods.fogTintB;
    const backR = Math.min(255, Math.round(baseBgR * (1 - bgFog) + effFogR * bgFog + bgFlash));
    const backG = Math.min(255, Math.round(baseBgG * (1 - bgFog) + effFogG * bgFog + bgFlash * 1.05));
    const backB = Math.min(255, Math.round(baseBgB * (1 - bgFog) + effFogB * bgFog + bgFlash * 1.2));
    terminal.clearBack(backR, backG, backB);

    const centerX = cols * 0.5;
    const centerY = rows * 0.54;
    const tileW = this.tileWCells;
    const tileH = this.tileHCells;
    const hScale = this.heightScaleCells;

    const getTile = (x: number, y: number) => world.getTile(x, y);
    const getBaseElev =
      theme === 'alpine'
        ? (x: number, y: number) => world.getAlpineElevation(x, y)
        : isValleyTheme || isFujiTheme
          ? (x: number, y: number) => world.getTerrainElevation(x, y)
          : undefined;
    const baseTileX = Math.floor(view.camX);
    const baseTileY = Math.floor(view.camY);

    // Cover full viewport diamond with safe overdraw margin for tall walls, snow mountains, canyon cliffs & sloped Fuji flanks
    const hasContinuousSlope = isFujiTheme || isValleyTheme;
    const radius = hasContinuousSlope ? 23 : 19;
    const minS = -2 * radius;
    const maxS = 2 * radius;

    // Continuous basis vectors for unit tile (+1,0) -> (ax, ay) and (0,+1) -> (bx, by) on screen
    const yawCos = Math.cos(isoYawRad);
    const yawSin = Math.sin(isoYawRad);
    const ax = (yawCos + yawSin) * tileW;
    const ay = (yawCos - yawSin) * tileH;
    const bx = (yawSin - yawCos) * tileW;
    const by = (yawSin + yawCos) * tileH;
    const det = ax * by - ay * bx;
    const invDet = Math.abs(det) > 0.0001 ? 1 / det : 0;
    const halfSpanX = 0.5 * (Math.abs(ax) + Math.abs(bx));
    const halfSpanY = 0.5 * (Math.abs(ay) + Math.abs(by));

    // Screen-space upper-left light offsets mapped into world coordinates for consistent shading in all angles
    const shOff1 = this.shOff1Scratch;
    const shOff2 = this.shOff2Scratch;
    const shOff3 = this.shOff3Scratch;
    if (isCardinal) {
      const o1 = unrotateIsoGrid(-1, 0, isoYaw);
      const o2 = unrotateIsoGrid(0, -1, isoYaw);
      const o3 = unrotateIsoGrid(-1, -1, isoYaw);
      shOff1.dx = o1.dx; shOff1.dy = o1.dy;
      shOff2.dx = o2.dx; shOff2.dy = o2.dy;
      shOff3.dx = o3.dx; shOff3.dy = o3.dy;
    } else {
      shOff1.dx = Math.round(-yawCos); shOff1.dy = Math.round(-yawSin);
      shOff2.dx = Math.round(yawSin); shOff2.dy = Math.round(-yawCos);
      shOff3.dx = Math.round(-yawCos + yawSin); shOff3.dy = Math.round(-yawSin - yawCos);
    }

    const ambientLevel = Math.max(0.45, (ambient.r + ambient.g + ambient.b) / 3);
    // When the player walks inside a monument hall, lower foreground MonumentWalls to a clean RPG cutaway height
    let activeInteriorMon = null;
    for (let mi = 0; mi < world.monuments.length; mi++) {
      const m = world.monuments[mi];
      if (isPointInsideMonumentInterior(view.playerX, view.playerY, m)) {
        activeInteriorMon = m;
        break;
      }
    }
    const activeMonDepth = activeInteriorMon
      ? isoDepthRad(activeInteriorMon.x, activeInteriorMon.y, isoYawRad)
      : 0;

    // Build strict Back-to-Front Painter's Algorithm traversal list:
    // - Fast integer diagonal loop when aligned on a cardinal angle
    // - Allocation-free in-place depth sort while smoothly orbiting between cardinal angles
    const spanDiam = 2 * radius + 1;
    let rotCount = 0;
    if (!isCardinal) {
      this.ensureRotScratch(spanDiam * spanDiam);
      const maxD = radius + 2.8;
      const maxDSq = maxD * maxD;
      for (let dy = -radius; dy <= radius; dy++) {
        const ty0 = baseTileY + dy;
        const ddy = ty0 + 0.5 - view.camY;
        const ddySq = ddy * ddy;
        for (let dx = -radius; dx <= radius; dx++) {
          const tx0 = baseTileX + dx;
          const ddx = tx0 + 0.5 - view.camX;
          if (ddx * ddx + ddySq > maxDSq) continue;
          this.rotTileX[rotCount] = tx0;
          this.rotTileY[rotCount] = ty0;
          this.rotTileD[rotCount] =
            (tx0 + 0.5) * (yawCos - yawSin) + (ty0 + 0.5) * (yawSin + yawCos);
          this.rotTileIdx[rotCount] = rotCount;
          rotCount++;
        }
      }
      if (rotCount > 1) {
        this.sortRotIndicesInPlace(rotCount);
      }
    }

    const totalIter = isCardinal ? spanDiam * spanDiam : rotCount;
    const cardinalMaxDSq = (radius + 2.5) * (radius + 2.5);
    let iterS = minS;
    let iterRx = Math.max(-radius, iterS - radius);

    for (let stepIdx = 0; stepIdx < totalIter; stepIdx++) {
      let tx: number;
      let ty: number;
      if (isCardinal) {
        const endRx = Math.min(radius, iterS + radius);
        const ry = iterS - iterRx;
        const wOff = unrotateIsoGrid(iterRx, ry, isoYaw);
        tx = baseTileX + wOff.dx;
        ty = baseTileY + wOff.dy;
        iterRx++;
        if (iterRx > endRx) {
          iterS++;
          iterRx = Math.max(-radius, iterS - radius);
        }
      } else {
        const k = this.rotTileIdx[stepIdx];
        tx = this.rotTileX[k];
        ty = this.rotTileY[k];
      }

      if (isCardinal) {
        const ddx = tx + 0.5 - view.camX;
        const ddy = ty + 0.5 - view.camY;
        if (ddx * ddx + ddy * ddy > cardinalMaxDSq) continue;
      }

      {
        const tile = getTile(tx, ty);
        const rawElev = getTileElevationInfo(tile, tx, ty, getTile, getBaseElev);
        const isCutawayWall =
          activeInteriorMon !== null &&
          tile === TileType.MonumentWall &&
          Math.abs(tx - activeInteriorMon.x) <= activeInteriorMon.interiorRadius + 1 &&
          Math.abs(ty - activeInteriorMon.y) <= activeInteriorMon.interiorRadius + 1 &&
          isoDepthRad(tx, ty, isoYawRad) > activeMonDepth + 1;
        let elev = rawElev;
        if (tile === TileType.MazeShiftWall && world.isMazeShiftWallOpenAt(tx, ty)) {
          // Open sliding gate retracts flush into the floor so players & light pass cleanly through
          const cw = this.cutawayElevScratch;
          cw.groundZ = rawElev.groundZ;
          cw.topZ = rawElev.groundZ + 0.04;
          cw.isStair = false;
          cw.isRaisedLedge = false;
          cw.isWall = false;
          elev = cw;
        } else if (isCutawayWall) {
          const cw = this.cutawayElevScratch;
          cw.groundZ = rawElev.groundZ;
          cw.topZ = 1.12;
          cw.isStair = rawElev.isStair;
          cw.isRaisedLedge = rawElev.isRaisedLedge;
          cw.isWall = rawElev.isWall;
          elev = cw;
        }

        // Quick screen frustum cull (zero-allocation scratch projection)
        const centerProj = projectIsometricRadInto(
          this.projScratch,
          tx + 0.5,
          ty + 0.5,
          elev.topZ,
          view.camX,
          view.camY,
          view.camZ,
          tileW,
          tileH,
          hScale,
          centerX,
          centerY,
          isoYawRad
        );
        const yCullPad = hScale * (hasContinuousSlope ? 28.0 : 5.5);
        if (
          centerProj.x < -tileW * 2.5 ||
          centerProj.x > cols + tileW * 2.5 ||
          centerProj.y < -yCullPad ||
          centerProj.y > rows + yCullPad
        ) {
          continue;
        }

        // Compute directional cast shadow from taller neighboring blocks to the screen upper-left
        let shadowFactor = 1.0;
        if (!elev.isWall) {
          if (isFujiTheme) {
            const g1 = world.getTerrainElevation(tx + shOff1.dx, ty + shOff1.dy);
            const g2 = world.getTerrainElevation(tx + shOff2.dx, ty + shOff2.dy);
            const g3 = world.getTerrainElevation(tx + shOff3.dx, ty + shOff3.dy);
            const maxSlopeG = Math.max(g1, g2, g3);
            const underTree =
              getTile(tx + shOff1.dx, ty + shOff1.dy) === TileType.FujiTree ||
              getTile(tx + shOff2.dx, ty + shOff2.dy) === TileType.FujiTree ||
              getTile(tx + shOff3.dx, ty + shOff3.dy) === TileType.FujiTree;
            if (maxSlopeG > elev.groundZ + 1.15) {
              shadowFactor = 0.72;
            } else if (underTree) {
              shadowFactor = 0.82;
            }
          } else {
            const nw1 = getTileElevationInfo(
              getTile(tx + shOff1.dx, ty + shOff1.dy),
              tx + shOff1.dx,
              ty + shOff1.dy,
              getTile,
              getBaseElev
            ).topZ;
            const nw2 = getTileElevationInfo(
              getTile(tx + shOff2.dx, ty + shOff2.dy),
              tx + shOff2.dx,
              ty + shOff2.dy,
              getTile,
              getBaseElev
            ).topZ;
            const nw3 = getTileElevationInfo(
              getTile(tx + shOff3.dx, ty + shOff3.dy),
              tx + shOff3.dx,
              ty + shOff3.dy,
              getTile,
              getBaseElev
            ).topZ;
            const maxNeighbor = Math.max(nw1, nw2, nw3);
            if (maxNeighbor > elev.groundZ + 0.85) {
              shadowFactor = 0.44;
            } else if (maxNeighbor > elev.groundZ + 0.25) {
              shadowFactor = 0.72;
            }
          }
        }

        // Accumulate dynamic point lighting at tile center
        let ptR = 0;
        let ptG = 0;
        let ptB = 0;
        for (let li = 0; li < lights.length; li++) {
          const l = lights[li];
          const dx = tx + 0.5 - l.x;
          const dy = ty + 0.5 - l.y;
          const dSq = dx * dx + dy * dy;
          const rSq = l.radius * l.radius;
          if (dSq < rSq) {
            const att = 1 - Math.sqrt(dSq) / l.radius;
            const a2 = att * att * l.intensity * 0.75;
            ptR += (l.r / 255) * a2;
            ptG += (l.g / 255) * a2;
            ptB += (l.b / 255) * a2;
          }
        }
        ptR = Math.min(1.4, ptR);
        ptG = Math.min(1.4, ptG);
        ptB = Math.min(1.4, ptB);

        // Distance attenuation (tight atmospheric blind-maze shroud in Kuroi Shadow Labyrinth!)
        const isLabyrinthTheme = theme === 'labyrinth';
        const distFromCam = Math.hypot(tx + 0.5 - view.camX, ty + 0.5 - view.camY);
        const visRange = isFujiWhiteout
          ? 7.2
          : isLabyrinthTheme
            ? 10.6
            : 17.5 * weatherMods.visibilityScale;
        const distAtten = Math.max(
          isLabyrinthTheme ? 0.06 : isFujiWhiteout ? 0.14 : 0.24,
          Math.min(1.06, 1.08 - (distFromCam / visRange) * (isLabyrinthTheme ? 1.04 : isFujiWhiteout ? 0.92 : 0.68))
        );

        const asciiTileForPalette =
          tile === TileType.SakuraTree || tile === TileType.Bamboo
            ? TileType.Grass
            : tile === TileType.Chest ||
                tile === TileType.Lantern ||
                tile === TileType.Brazier
              ? TileType.StoneFloor
              : tile;
        const basePalette = getIsoTilePalette(asciiTileForPalette, theme, view.elapsedSec, tx, ty);
        let topR = basePalette.topRgb[0];
        let topG = basePalette.topRgb[1];
        let topB = basePalette.topRgb[2];
        let sideR = basePalette.sideRgb[0];
        let sideG = basePalette.sideRgb[1];
        let sideB = basePalette.sideRgb[2];
        if (tile === TileType.Portal && view.portalsOpen === false) {
          topR = 64;
          topG = 60;
          topB = 72;
          sideR = 38;
          sideG = 34;
          sideB = 44;
        } else if (tile === TileType.MazeShiftWall) {
          const [gr, gg, gb] = world.getMazeGateColorAt(tx, ty);
          if (world.isMazeShiftWallOpenAt(tx, ty)) {
            topR = gr * 0.42;
            topG = gg * 0.42;
            topB = gb * 0.42;
            sideR = gr * 0.28;
            sideG = gg * 0.28;
            sideB = gb * 0.28;
          } else {
            topR = gr;
            topG = gg;
            topB = gb;
            sideR = gr * 0.55;
            sideG = gg * 0.55;
            sideB = gb * 0.55;
          }
        } else if (tile === TileType.MazeIllusionWall && (view.flashbangRevealTimer ?? 0) > 0) {
          const pulse = Math.sin(view.elapsedSec * 9.0) * 0.5 + 0.5;
          topR = 72 + pulse * 86;
          topG = 228;
          topB = 255;
          sideR = 32;
          sideG = 148 + pulse * 52;
          sideB = 212;
        }

        const isMonTile =
          tile === TileType.MonumentWall ||
          tile === TileType.MonumentFloor ||
          tile === TileType.MonumentArch ||
          tile === TileType.MonumentCore;
        const isMonInteriorTile =
          tile === TileType.MonumentFloor ||
          tile === TileType.MonumentArch ||
          tile === TileType.MonumentCore;
        let monTileRef: MonumentPoint | null = null;
        if (isMonTile) {
          const mon = findMonumentContaining(tx + 0.5, ty + 0.5, world.monuments, 3);
          monTileRef = mon;
          if (mon) {
            const [pr, pg, pb] = mon.primaryRgb;
            const [ar, ag, ab] = mon.accentRgb;
            if (tile === TileType.MonumentWall) {
              topR = isCutawayWall ? ar * 0.85 : pr;
              topG = isCutawayWall ? ag * 0.85 : pg;
              topB = isCutawayWall ? ab * 0.85 : pb;
              sideR = pr * 0.72;
              sideG = pg * 0.72;
              sideB = pb * 0.76;
            } else if (tile === TileType.MonumentArch) {
              topR = Math.min(255, ar * 0.96);
              topG = Math.min(255, ag * 0.94);
              topB = Math.min(255, ab * 0.90);
              sideR = pr * 0.65;
              sideG = pg * 0.65;
              sideB = pb * 0.68;
            } else if (tile === TileType.MonumentFloor) {
              const checker = ((tx + ty) & 1) === 0;
              const onAisle = Math.abs(tx - mon.x) <= 1 || Math.abs(ty - mon.y) <= 1;
              if (onAisle) {
                topR = pr * 0.55 + ar * 0.45;
                topG = pg * 0.55 + ag * 0.45;
                topB = pb * 0.55 + ab * 0.45;
              } else {
                const mul = checker ? 0.84 : 0.68;
                topR = pr * mul;
                topG = pg * mul;
                topB = pb * mul;
              }
              sideR = pr * 0.5;
              sideG = pg * 0.5;
              sideB = pb * 0.54;
            }
          }
        }

        // Seasonal world tinting & progressive snow buildup on ground and roofs (skip dry indoor monument floors!)
        if (
          !basePalette.emissive &&
          tile !== TileType.Water &&
          tile !== TileType.LavaRift &&
          tile !== TileType.MonumentFloor &&
          tile !== TileType.MonumentArch &&
          tile !== TileType.MonumentCore
        ) {
          if (season === 'spring') {
            if (tile === TileType.SakuraTree) {
              // Scattered fallen cherry blossom petals on the ground beneath crisp Canvas2D sakura tree
              if (theme !== 'frost' && theme !== 'haunted' && theme !== 'india-temple' && theme !== 'india-divine') {
                topR = topR * 0.48 + 244 * 0.52;
                topG = topG * 0.48 + 168 * 0.52;
                topB = topB * 0.48 + 202 * 0.52;
              }
            } else if (
              tile === TileType.Grass &&
              ((tx * 17 + ty * 31) & 7) === 0 &&
              theme !== 'frost' &&
              theme !== 'haunted' &&
              theme !== 'india-temple' &&
              theme !== 'india-divine' &&
              theme !== 'sea' &&
              theme !== 'wreck' &&
              hasNearbySakuraTree(tx, ty, getTile, 2)
            ) {
              // Fallen sakura petal patches ONLY underneath/around cherry blossom trees
              topR = topR * 0.58 + 244 * 0.42;
              topG = topG * 0.58 + 168 * 0.42;
              topB = topB * 0.58 + 202 * 0.42;
            }
          } else if (season === 'autumn') {
            if (
              tile === TileType.Grass ||
              tile === TileType.TallGrass ||
              tile === TileType.Reed ||
              tile === TileType.SakuraTree ||
              tile === TileType.Bamboo
            ) {
              topR = Math.min(255, topR * 1.45 + 58);
              topG = topG * 0.78 + 22;
              topB = topB * 0.52;
              sideR = Math.min(255, sideR * 1.3 + 28);
              sideG = sideG * 0.76;
              sideB = sideB * 0.58;
            }
          } else if (season === 'summer') {
            if (tile === TileType.Grass || tile === TileType.TallGrass || tile === TileType.Bamboo) {
              topG = Math.min(255, topG * 1.14);
              topR = Math.min(255, topR * 1.06);
            }
          }

          if (snowBuildup > 0.04 && !isValleyTheme && !isFujiTheme) {
            const tileJitter = (((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 100;
            const snowWeight =
              tile === TileType.StoneRoad || tile === TileType.StoneFloor || tile === TileType.Bridge
                ? snowBuildup * 0.72
                : elev.isWall
                  ? snowBuildup * 0.82
                  : snowBuildup;
            const cover = Math.max(0, Math.min(0.92, snowWeight * 1.15 - (tileJitter / 240)));
            if (cover > 0.05) {
              topR = topR * (1 - cover) + 216 * cover;
              topG = topG * (1 - cover) + 236 * cover;
              topB = topB * (1 - cover) + 252 * cover;
              const sideCover = cover * 0.36;
              sideR = sideR * (1 - sideCover) + 148 * sideCover;
              sideG = sideG * (1 - sideCover) + 178 * sideCover;
              sideB = sideB * (1 - sideCover) + 210 * sideCover;
            }
          }
        }

        // On Red Canyon & Emerald Sanctuary, add altitude tier shading on climbable valley terraces
        // AND visibly fill submerged lower valley gaps with shimmering rainwater during rain!
        const canyonRainWaterZ =
          isValleyTheme && (view.canyonRainFill ?? 0) > 0.015
            ? world.getCanyonRainWaterLevel(tx, ty, view.canyonRainFill ?? 0)
            : null;
        if (theme === 'canyon' && tile === TileType.RedRockSlope) {
          const tierBand = Math.floor(Math.max(0, elev.groundZ) / 0.60) % 4;
          if (tierBand === 0) {
            topR = Math.min(255, topR * 1.06);
            topG = Math.min(255, topG * 1.08);
          } else if (tierBand === 2) {
            topR = Math.min(255, topR * 0.94 + 14);
            topG = Math.max(40, topG * 0.86);
            topB = Math.max(30, topB * 0.88);
          }
        } else if (
          theme === 'sanctuary' &&
          (tile === TileType.Grass || tile === TileType.TallGrass || tile === TileType.WildflowerMeadow)
        ) {
          const tierBand = Math.floor(Math.max(0, elev.groundZ) / 0.65) % 4;
          if (tierBand === 0) {
            topG = Math.min(255, topG * 1.09);
            topB = Math.min(255, topB * 1.04);
          } else if (tierBand === 2) {
            topR = Math.min(255, topR * 1.06 + 8);
            topG = Math.min(255, topG * 1.04);
          }
        }
        if (canyonRainWaterZ !== null && tile !== TileType.Water) {
          const rWave = Math.sin(view.elapsedSec * 3.6 + tx * 0.85 + ty * 0.65) * 0.5 + 0.5;
          const depthRatio = Math.min(1, Math.max(0, (canyonRainWaterZ - elev.groundZ) / 3.4));
          const isShore = depthRatio < 0.18;
          // Depth-graded valley rainwater: frothy turquoise shoreline -> deep cerulean basin (ONLY when raining!)
          topR = isShore ? 112 + rWave * 44 : 22 + rWave * 24 + (1 - depthRatio) * 34;
          topG = isShore ? 204 + rWave * 36 : 114 + rWave * 34 + (1 - depthRatio) * 42;
          topB = isShore ? 228 + rWave * 24 : 156 + rWave * 38 + (1 - depthRatio) * 24;
          sideR = 16 + rWave * 14;
          sideG = 78 + rWave * 22;
          sideB = 114 + rWave * 26;
        }

        const palette: IsoTilePalette = {
          topRgb: [topR, topG, topB],
          sideRgb: [sideR, sideG, sideB],
          emissive:
            basePalette.emissive ||
            (canyonRainWaterZ !== null && tile !== TileType.Water),
        };
        const depth = isCardinal ? isoDepth(tx, ty, isoYaw) : isoDepthRad(tx, ty, isoYawRad);

        const wfSite =
          tile === TileType.Waterfall || tile === TileType.GiantWaterfall || tile === TileType.RockWall
            ? world.getWaterfallSiteAt(tx, ty)
            : null;
        const isCaveCliff =
          tile === TileType.RockWall && theme === 'canyon' && world.isCanyonSecretCaveWallAt(tx, ty);

        // Determine extruded vertical span (from base floor below to topZ)
        let canyonBaseZ = elev.groundZ - 1.65;
        if (isValleyTheme) {
          if (tile === TileType.CanyonAbyss) {
            canyonBaseZ = elev.groundZ - 0.15;
          } else if (theme === 'sanctuary' && tile === TileType.Water) {
            const minWaterNbrZ = Math.min(
              world.getTerrainElevation(tx + 1, ty),
              world.getTerrainElevation(tx, ty + 1),
              world.getTerrainElevation(tx - 1, ty),
              world.getTerrainElevation(tx, ty - 1)
            );
            canyonBaseZ = Math.max(
              elev.groundZ - 8.0,
              Math.min(elev.groundZ - 0.35, minWaterNbrZ - 0.55)
            );
          } else if (tile === TileType.GiantWaterfall) {
            // Structured 10-storey waterfall plunging down the sheer cliff wall!
            canyonBaseZ = wfSite ? wfSite.baseZ - 0.4 : -1.2;
          } else if (wfSite && tile === TileType.RockWall) {
            canyonBaseZ = wfSite.baseZ - 0.4;
          } else if (tile === TileType.Bridge) {
            // Luxury suspension bridge deck hovers over open chasm air!
            canyonBaseZ = elev.groundZ - 0.45;
          } else {
            // Continuous 8-neighbor deep skirt across all valley slopes, terraces, cliffs & flora tiles
            // so zero empty void cracks ever open between stepped elevations!
            const minNeighborZ = Math.min(
              world.getTerrainElevation(tx + 1, ty),
              world.getTerrainElevation(tx, ty + 1),
              world.getTerrainElevation(tx - 1, ty),
              world.getTerrainElevation(tx, ty - 1),
              world.getTerrainElevation(tx + 1, ty + 1),
              world.getTerrainElevation(tx + 1, ty - 1),
              world.getTerrainElevation(tx - 1, ty + 1),
              world.getTerrainElevation(tx - 1, ty - 1)
            );
            const maxSkirt = isCaveCliff ? 12.0 : 22.0;
            canyonBaseZ = Math.max(
              elev.groundZ - maxSkirt,
              Math.min(elev.groundZ - 0.65, minNeighborZ - 0.85)
            );
          }
        }
        let fujiBaseZ = elev.groundZ - 1.4;
        if (isFujiTheme) {
          const minNeighborZ = Math.min(
            world.getTerrainElevation(tx + 1, ty),
            world.getTerrainElevation(tx, ty + 1),
            world.getTerrainElevation(tx - 1, ty),
            world.getTerrainElevation(tx, ty - 1),
            world.getTerrainElevation(tx + 1, ty + 1),
            world.getTerrainElevation(tx + 1, ty - 1),
            world.getTerrainElevation(tx - 1, ty + 1),
            world.getTerrainElevation(tx - 1, ty - 1)
          );
          // Deep continuous skirt across all Fuji slope tiles (including bushes & trees) so zero void gaps ever open!
          fujiBaseZ = Math.max(
            elev.groundZ - 8.0,
            Math.min(elev.groundZ - 0.55, minNeighborZ - 0.75)
          );
        }
        const isHybridGroundProp =
          tile === TileType.SakuraTree ||
          tile === TileType.Bamboo ||
          tile === TileType.Chest ||
          tile === TileType.Lantern ||
          tile === TileType.Brazier;
        const writesWallDepth = elev.isWall && !isHybridGroundProp;
        const baseZ =
          theme === 'alpine'
            ? tile === TileType.TallPine
              ? elev.groundZ
              : wfSite
                ? wfSite.baseZ - 0.35
                : tile === TileType.Waterfall
                  ? -0.35
                  : Math.min(-0.35, elev.groundZ - 0.95)
            : isValleyTheme
              ? canyonBaseZ
              : isFujiTheme
                ? fujiBaseZ
                : elev.isWall
                  ? Math.min(0, elev.groundZ)
                  : -0.35;
        const baseTopZ = wfSite
          ? tile === TileType.RockWall
            ? wfSite.crestZ + (theme === 'sanctuary' ? 1.25 : 0.95)
            : wfSite.crestZ
          : isCaveCliff
            ? elev.groundZ + 3.8
            : tile === TileType.ForestBush ||
                  tile === TileType.FujiTree ||
                  tile === TileType.SakuraTree ||
                  tile === TileType.Bamboo
              ? elev.groundZ + (isFujiTheme ? 0.04 : 0.0)
              : tile === TileType.Chest ||
                  tile === TileType.Lantern ||
                  tile === TileType.Brazier
                ? elev.groundZ
                : tile === TileType.TallPine ||
                    tile === TileType.RedHoodoo ||
                    tile === TileType.SaguaroCactus ||
                    tile === TileType.DesertFlora ||
                    tile === TileType.WildflowerMeadow ||
                    tile === TileType.EmeraldCanopyTree ||
                    tile === TileType.SecretCave
                  ? elev.groundZ + 0.14
                  : elev.topZ;
        const topZ =
          canyonRainWaterZ !== null && tile !== TileType.Water
            ? Math.max(baseTopZ, canyonRainWaterZ)
            : baseTopZ;

        // Project top diamond center and bottom base center
        const topPt = projectIsometricRad(
          tx + 0.5,
          ty + 0.5,
          topZ,
          view.camX,
          view.camY,
          view.camZ,
          tileW,
          tileH,
          hScale,
          centerX,
          centerY,
          isoYawRad
        );
        const botPt = projectIsometricRad(
          tx + 0.5,
          ty + 0.5,
          baseZ,
          view.camX,
          view.camY,
          view.camZ,
          tileW,
          tileH,
          hScale,
          centerX,
          centerY,
          isoYawRad
        );

        const extrudeRows = Math.max(0, Math.round(botPt.y - topPt.y));

        // 1. Extruded Left (SW) & Right (SE) Vertical Block Faces (walls, raised ledges, snow mountain tiers & canyon/sanctuary cliffs)
        const shouldExtrude =
          extrudeRows > 0 &&
          tile !== TileType.CanyonAbyss &&
          (elev.isWall ||
            elev.isRaisedLedge ||
            tile === TileType.StoneRoad ||
            tile === TileType.SnowSlope ||
            tile === TileType.RedRockSlope ||
            tile === TileType.Waterfall ||
            tile === TileType.GiantWaterfall ||
            (theme === 'alpine' && elev.groundZ > 0.08) ||
            isValleyTheme ||
            isFujiTheme);
        if (shouldExtrude) {
          const hasWallBlood =
            elev.isWall && battleDecals !== undefined && battleDecals.hasWallDecalsOnTile(tx, ty);
          const isWaterfallTile = tile === TileType.Waterfall || tile === TileType.GiantWaterfall;
          const isArchWall = isArchitecturalWallTile(tile);
          const wallSnowCover =
            isArchWall && snowBuildup > 0.04 && !isValleyTheme && !isFujiTheme
              ? Math.max(
                  0,
                  Math.min(
                    0.92,
                    snowBuildup * 0.92 -
                      ((((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 100) / 240
                  )
                )
              : 0;
          const mazeGateRgb =
            tile === TileType.MazeShiftWall ? world.getMazeGateColorAt(tx, ty) : undefined;

          const drawExtrudeCol = (
            col: number,
            rimY: number,
            isLeftFace: boolean,
            wallU: number,
            faceLightScale: number
          ) => {
            if (col < 0 || col >= cols) return;
            const rStart = Math.max(0, Math.ceil(rimY));
            const rEnd = Math.min(rows - 1, Math.floor(rimY + extrudeRows));
            const faceLight = isWaterfallTile
              ? (isLeftFace ? 1.18 : 0.92) * ambientLevel
              : faceLightScale * ambientLevel;
            const faceId = isLeftFace ? 2 : 3;

            for (let row = rStart; row <= rEnd; row++) {
              const fracV = (row - rimY) / Math.max(1, extrudeRows);
              let ch: number;
              let fr: number;
              let fg: number;
              let fb: number;
              let br: number;
              let bg: number;
              let bb: number;
              let bold: number;

              if (isWaterfallTile) {
                const streamPhase = (fracV * 3.5 - view.elapsedSec * 2.8 + Math.sin(col * 0.9) * 0.35) % 1;
                const sWrap = streamPhase < 0 ? streamPhase + 1 : streamPhase;
                if (fracV > 0.78) {
                  ch = (col + Math.floor(view.elapsedSec * 12)) % 2 === 0 ? 42 : 126;
                  fr = 246 * distAtten;
                  fg = 252 * distAtten;
                  fb = 255 * distAtten;
                  br = 96 * distAtten;
                  bg = 186 * distAtten;
                  bb = 228 * distAtten;
                  bold = 1;
                } else {
                  const bright = sWrap < 0.34;
                  ch = bright ? (sWrap < 0.16 ? 33 : 124) : 58;
                  fr = (bright ? 236 : 128) * distAtten;
                  fg = (bright ? 250 : 216) * distAtten;
                  fb = 255 * distAtten;
                  br = (bright ? 54 : 24) * distAtten;
                  bg = (bright ? 152 : 108) * distAtten;
                  bb = (bright ? 216 : 176) * distAtten;
                  bold = bright ? 1 : 0;
                }
              } else if (isArchWall) {
                // Sample crisp architectural ASCII wall textures matching 3D mode!
                const side: 0 | 1 = isLeftFace ? 0 : 1;
                let wCh: number;
                let wR: number;
                let wG: number;
                let wB: number;
                let wBgR: number;
                let wBgG: number;
                let wBgB: number;
                let wBold: number;
                let wEmissive = false;

                if (tile === TileType.MonumentWall && monTileRef) {
                  const mTex = sampleMonumentWallTexture(
                    monTileRef.architecture,
                    wallU,
                    fracV,
                    side,
                    monTileRef.primaryRgb,
                    monTileRef.accentRgb,
                    view.elapsedSec
                  );
                  wCh = mTex.ch;
                  wR = mTex.r;
                  wG = mTex.g;
                  wB = mTex.b;
                  wBgR = mTex.bgR;
                  wBgG = mTex.bgG;
                  wBgB = mTex.bgB;
                  wBold = mTex.bold ?? 0;
                  wEmissive = Boolean(mTex.emissive);
                } else if (tile === TileType.ToriiPillar) {
                  const tTex = sampleIsoToriiPillarTexture(wallU, fracV, side);
                  wCh = tTex.ch;
                  wR = tTex.r;
                  wG = tTex.g;
                  wB = tTex.b;
                  wBgR = tTex.bgR;
                  wBgG = tTex.bgG;
                  wBgB = tTex.bgB;
                  wBold = tTex.bold;
                  wEmissive = Boolean(tTex.emissive);
                } else {
                  const tex = sampleThemedWallTexture(tile, wallU, fracV, side, theme, view.elapsedSec);
                  wCh = tex.ch;
                  wR = tex.r;
                  wG = tex.g;
                  wB = tex.b;
                  wBgR = tex.bgR;
                  wBgG = tex.bgG;
                  wBgB = tex.bgB;
                  wBold = tex.bold;

                  if (tile === TileType.MazeShiftWall && mazeGateRgb) {
                    if (wCh === 64 || wCh === 61) {
                      wR = mazeGateRgb[0];
                      wG = mazeGateRgb[1];
                      wB = mazeGateRgb[2];
                      wEmissive = true;
                    }
                  } else if (
                    tile === TileType.MazeIllusionWall &&
                    (view.flashbangRevealTimer ?? 0) > 0
                  ) {
                    wCh = 126; // '~'
                    wR = 112;
                    wG = 236;
                    wB = 255;
                    wBgR = 24;
                    wBgG = 78;
                    wBgB = 118;
                    wBold = 1;
                    wEmissive = true;
                  } else if (tile === TileType.ShrineWall) {
                    // Preserve luminous shoji windows, haunted ofuda seals, temple diyas & wreck portholes
                    if (
                      theme === 'haunted' &&
                      wallU > 0.43 &&
                      wallU < 0.57 &&
                      fracV > 0.25 &&
                      fracV < 0.55
                    ) {
                      wEmissive = true;
                    } else if (
                      (theme === 'india-temple' || theme === 'india-divine') &&
                      (wCh === 64 || wCh === 42)
                    ) {
                      wEmissive = true;
                    } else if (theme === 'wreck' && wCh === 42) {
                      wEmissive = true;
                    } else if (
                      (theme === 'edo' || theme === 'frost' || theme === 'shadow') &&
                      wCh === 58 &&
                      wallU > 0.30 &&
                      wallU < 0.70 &&
                      fracV > 0.31 &&
                      fracV < 0.57
                    ) {
                      wEmissive = true;
                    }
                  }
                }

                // Subtle snow dusting along upper roof/eave rim during winter buildup
                if (wallSnowCover > 0.16 && fracV < 0.14) {
                  const snowMix = Math.min(0.82, wallSnowCover * (1 - fracV / 0.14));
                  wR = wR * (1 - snowMix) + 224 * snowMix;
                  wG = wG * (1 - snowMix) + 240 * snowMix;
                  wB = wB * (1 - snowMix) + 255 * snowMix;
                  wBgR = wBgR * (1 - snowMix * 0.65) + 124 * snowMix * 0.65;
                  wBgG = wBgG * (1 - snowMix * 0.65) + 150 * snowMix * 0.65;
                  wBgB = wBgB * (1 - snowMix * 0.65) + 182 * snowMix * 0.65;
                }

                // Ambient occlusion gently grounds the bottom course where walls meet the floor
                const ao = fracV > 0.84 ? 1.0 - (fracV - 0.84) * 1.1 : 1.0;
                const dirShade = isLeftFace ? 1.08 : 0.86;
                const baseLit = wEmissive
                  ? Math.max(1.02, ambientLevel * 1.12)
                  : Math.max(0.44, Math.min(1.26, (0.48 + ambientLevel * 0.64) * dirShade * (0.76 + shadowFactor * 0.28) * ao));

                const fogR = theme === 'canyon' ? 38 : isFujiWhiteout ? 186 : 10;
                const fogG = theme === 'canyon' ? 18 : isFujiWhiteout ? 202 : 20;
                const fogB = theme === 'canyon' ? 16 : isFujiWhiteout ? 220 : 28;
                const bgFogScale = isFujiWhiteout ? 0.92 : 0.72;

                const litR = wR * baseLit + ptR * (wEmissive ? 80 : 148);
                const litG = wG * baseLit + ptG * (wEmissive ? 70 : 124);
                const litB = wB * baseLit + ptB * (wEmissive ? 50 : 88);
                const litBgR = wBgR * baseLit + ptR * 44;
                const litBgG = wBgG * baseLit + ptG * 36;
                const litBgB = wBgB * baseLit + ptB * 28;

                ch = wCh;
                fr = Math.max(0, Math.min(255, litR * distAtten + fogR * (1 - distAtten)));
                fg = Math.max(0, Math.min(255, litG * distAtten + fogG * (1 - distAtten)));
                fb = Math.max(0, Math.min(255, litB * distAtten + fogB * (1 - distAtten)));
                br = Math.max(0, Math.min(255, litBgR * distAtten + fogR * bgFogScale * (1 - distAtten)));
                bg = Math.max(0, Math.min(255, litBgG * distAtten + fogG * bgFogScale * (1 - distAtten)));
                bb = Math.max(0, Math.min(255, litBgB * distAtten + fogB * bgFogScale * (1 - distAtten)));
                bold = wBold;
              } else {
                const ao = 1.0 - fracV * 0.28;
                const brickBand = elev.isWall && Math.floor(fracV * 5) % 2 === 0 ? 1.06 : 0.94;
                const stairBand = elev.isStair && Math.floor(fracV * 3) % 2 === 0 ? 1.18 : 0.85;
                const mult = ao * (elev.isStair ? stairBand : brickBand);

                const colShaded = computeAtmosphericIsoColor(
                  palette.sideRgb[0],
                  palette.sideRgb[1],
                  palette.sideRgb[2],
                  faceLight * mult,
                  isLeftFace ? shadowFactor * 0.95 : shadowFactor * 0.78,
                  ptR,
                  ptG,
                  ptB,
                  distAtten,
                  theme === 'canyon'
                );
                ch = mapLuminanceToAscii(colShaded.luminance);
                fr = colShaded.fr;
                fg = colShaded.fg;
                fb = colShaded.fb;
                br = colShaded.br;
                bg = colShaded.bg;
                bb = colShaded.bb;
                bold = colShaded.luminance > 0.72 ? 1 : 0;
              }

              if (hasWallBlood && battleDecals) {
                const splat = battleDecals.sampleWallDecal(
                  tx,
                  ty,
                  wallU,
                  fracV,
                  isLeftFace ? 0 : 1
                );
                if (splat) {
                  const a = splat.alpha;
                  if (a > 0.2) {
                    ch = splat.ch;
                    bold = splat.bold;
                  }
                  const shade = isLeftFace ? 1.0 : 0.72;
                  fr = fr * (1 - a) + splat.r * shade * distAtten * a;
                  fg = fg * (1 - a) + splat.g * shade * distAtten * a;
                  fb = fb * (1 - a) + splat.b * shade * distAtten * a;
                  br = br * (1 - a * 0.82) + splat.bgR * shade * distAtten * a * 0.82;
                  bg = bg * (1 - a * 0.82) + splat.bgG * shade * distAtten * a * 0.82;
                  bb = bb * (1 - a * 0.82) + splat.bgB * shade * distAtten * a * 0.82;
                }
              }

              const idx = row * cols + col;
              terminal.setCell(col, row, ch, fr, fg, fb, br, bg, bb, bold);
              this.heightBuf[idx] = topZ - fracV * (topZ - baseZ) * 0.35;
              this.depthBuf[idx] = depth + (writesWallDepth ? 0.45 : 0.05);
              this.faceBuf[idx] = faceId;
            }
          };

          if (isCardinal) {
            const minC = Math.max(0, Math.floor(topPt.x - tileW));
            const maxC = Math.min(cols - 1, Math.ceil(topPt.x + tileW));
            for (let col = minC; col <= maxC; col++) {
              const relX = (col - topPt.x) / tileW;
              if (Math.abs(relX) > 1.0) continue;
              const isLeftFace = relX < 0;
              const wallU = isLeftFace ? Math.max(0, Math.min(1, relX + 1)) : Math.max(0, Math.min(1, 1 - relX));
              const rimY = topPt.y + tileH * (1 - Math.abs(relX));
              drawExtrudeCol(col, rimY, isLeftFace, wallU, isLeftFace ? 0.94 : 0.36);
            }
          } else {
            // Exact continuous-angle front-facing edges of the rotated square (clockwise order)
            const c0x = topPt.x + (-ax - bx) * 0.5;
            const c0y = topPt.y + (-ay - by) * 0.5;
            const c1x = topPt.x + (ax - bx) * 0.5;
            const c1y = topPt.y + (ay - by) * 0.5;
            const c2x = topPt.x + (ax + bx) * 0.5;
            const c2y = topPt.y + (ay + by) * 0.5;
            const c3x = topPt.x + (-ax + bx) * 0.5;
            const c3y = topPt.y + (-ay + by) * 0.5;
            const corners: [number, number, number, number][] = [
              [c0x, c0y, c1x, c1y],
              [c1x, c1y, c2x, c2y],
              [c2x, c2y, c3x, c3y],
              [c3x, c3y, c0x, c0y],
            ];
            for (let e = 0; e < 4; e++) {
              const [ex0, ey0, ex1, ey1] = corners[e];
              const edx = ex1 - ex0;
              if (edx >= -0.001) continue; // Only bottom (front-facing) edges visible from camera
              const edy = ey1 - ey0;
              // Smooth screen-normal shading: edge leaning down-right (left face) catches upper-left light
              const slopeN = -edy / Math.max(0.01, Math.hypot(edx, edy));
              const isLeftFace = slopeN > 0;
              const faceLightScale = 0.65 + slopeN * 0.32;
              const colMin = Math.max(0, Math.floor(ex1 - 0.35));
              const colMax = Math.min(cols - 1, Math.ceil(ex0 + 0.35));
              for (let col = colMin; col <= colMax; col++) {
                const t = Math.max(0, Math.min(1, (col - ex0) / edx));
                const rimY = ey0 + edy * t;
                drawExtrudeCol(col, rimY, isLeftFace, t, faceLightScale);
              }
            }
          }
        }

        // 2. Isometric Top Diamond / Rotated Parallelogram Surface
        const minC = Math.max(0, Math.floor(topPt.x - (isCardinal ? tileW : halfSpanX + 0.8)));
        const maxC = Math.min(cols - 1, Math.ceil(topPt.x + (isCardinal ? tileW : halfSpanX + 0.8)));
        const minR = Math.max(0, Math.floor(topPt.y - (isCardinal ? tileH : halfSpanY + 0.8)));
        const maxR = Math.min(rows - 1, Math.ceil(topPt.y + (isCardinal ? tileH : halfSpanY + 0.8)));

        // Warm sacred radiance lift on enclosed monument interior floors & archways vs darker outdoors
        let sanctumGlowStrength = 0;
        let sanctumGlowR = 255;
        let sanctumGlowG = 224;
        let sanctumGlowB = 146;
        if (isMonInteriorTile && monTileRef) {
          const [gR, gG, gB] = computeMonumentSacredGlowColor(monTileRef);
          sanctumGlowR = gR;
          sanctumGlowG = gG;
          sanctumGlowB = gB;
          const dMon = Math.hypot(tx - monTileRef.x, ty - monTileRef.y);
          const radial = Math.max(0, 1 - dMon / (monTileRef.interiorRadius + 1.5));
          const breath = 0.90 + 0.10 * Math.sin(view.elapsedSec * 1.65 + monTileRef.x * 0.4);
          sanctumGlowStrength = (tile === TileType.MonumentArch ? 0.24 : 0.22 + radial * radial * 0.42) * breath;
        }

        const topFaceLight =
          ((palette.emissive ? 1.28 : elev.isWall ? 1.08 : elev.isStair ? 0.88 : 0.66) +
            sanctumGlowStrength * 0.48) *
          ambientLevel;
        const floorPointScale = elev.isWall || palette.emissive ? 1.0 : isMonInteriorTile ? 0.82 : 0.52;
        const hasGroundBlood =
          !elev.isWall && battleDecals !== undefined && battleDecals.hasGroundDecalsOnTile(tx, ty);
        const rotPad = hasContinuousSlope ? 0.585 : 0.54;

        for (let row = minR; row <= maxR; row++) {
          const dyPx = row - topPt.y;
          const relY = dyPx / tileH;
          const absY = Math.abs(relY);
          if (isCardinal && absY > 1.0) continue;

          for (let col = minC; col <= maxC; col++) {
            const dxPx = col - topPt.x;
            const relX = dxPx / tileW;
            let localU = 0;
            let localV = 0;
            if (isCardinal) {
              if (Math.abs(relX) + absY > (hasContinuousSlope ? 1.12 : 1.04)) continue;
            } else {
              localU = (dxPx * by - dyPx * bx) * invDet;
              localV = (-dxPx * ay + dyPx * ax) * invDet;
              if (Math.abs(localU) > rotPad || Math.abs(localV) > rotPad) continue;
            }

            // Micro surface detail: stair treads, stone flagstones, water wave glints, bamboo canopy
            let micro = 1.0;
            if (elev.isStair) {
              const stepPhase = Math.floor((relY + 1) * 2.5);
              micro = stepPhase % 2 === 0 ? 1.18 : 0.72;
            } else if (tile === TileType.Water) {
              const ripple = Math.sin(relX * 5 + relY * 4 + view.elapsedSec * 3.4 + tx + ty);
              micro = 0.85 + ripple * 0.22;
            } else if (tile === TileType.StoneFloor || tile === TileType.StoneRoad) {
              const checker = isCardinal
                ? ((Math.floor(relX * 2) + Math.floor(relY * 2)) & 1) === 0
                : ((Math.floor(localU * 4) + Math.floor(localV * 4)) & 1) === 0;
              micro = checker ? 1.06 : 0.88;
            } else if (tile === TileType.SakuraTree || tile === TileType.Bamboo) {
              // Soft ambient occlusion ground shadow directly beneath the ASCII tree trunk/grove
              const d = isCardinal ? Math.hypot(relX, relY) : Math.hypot(localU * 2, localV * 2);
              micro = 0.72 + Math.min(0.28, d * 0.34);
            } else if (tile === TileType.Lantern || tile === TileType.Brazier) {
              // Warm illuminated stone pool directly beneath the ASCII tōrō lantern / brazier
              const d = isCardinal ? Math.hypot(relX, relY) : Math.hypot(localU * 2, localV * 2);
              micro = 1.24 - Math.min(0.34, d * 0.42);
            }

            const colShaded = computeAtmosphericIsoColor(
              palette.topRgb[0],
              palette.topRgb[1],
              palette.topRgb[2],
              topFaceLight * micro,
              palette.emissive || isMonInteriorTile ? 1.0 : shadowFactor,
              ptR * floorPointScale,
              ptG * floorPointScale,
              ptB * floorPointScale,
              distAtten,
              theme === 'canyon' && (tile !== TileType.CanyonAbyss || canyonRainWaterZ === null)
            );

            let ch: number;
            let fr: number;
            let fg: number;
            let fb: number;
            let br: number;
            let bg: number;
            let bb: number;
            let bold: number;

            if (isArchitecturalWallTile(tile) && !isHybridGroundProp) {
              const capU = isCardinal
                ? Math.max(0, Math.min(1, 0.5 + 0.5 * (relX + relY)))
                : Math.max(0, Math.min(1, 0.5 + localU));
              const capV = isCardinal
                ? Math.max(0, Math.min(1, 0.5 + 0.5 * (relY - relX)))
                : Math.max(0, Math.min(1, 0.5 + localV));
              const capSnowCover =
                snowBuildup > 0.04 && !isValleyTheme && !isFujiTheme
                  ? Math.max(
                      0,
                      Math.min(
                        0.92,
                        snowBuildup * 0.92 -
                          ((((tx * 73856093) ^ (ty * 19349663)) >>> 0) % 100) / 240
                      )
                    )
                  : 0;
              const cap = sampleIsoWallTopCap(
                tile,
                theme,
                monTileRef,
                capU,
                capV,
                isCutawayWall,
                capSnowCover,
                tx,
                ty,
                view.elapsedSec,
                tile === TileType.MazeShiftWall ? world.getMazeGateColorAt(tx, ty) : undefined
              );
              const capLit = cap.emissive
                ? Math.max(1.04, ambientLevel * 1.1)
                : Math.max(0.46, Math.min(1.22, (0.50 + ambientLevel * 0.62) * (0.78 + shadowFactor * 0.24)));
              const fogR = theme === 'canyon' ? 38 : isFujiWhiteout ? 186 : 10;
              const fogG = theme === 'canyon' ? 18 : isFujiWhiteout ? 202 : 20;
              const fogB = theme === 'canyon' ? 16 : isFujiWhiteout ? 220 : 28;
              const bgFogScale = isFujiWhiteout ? 0.92 : 0.72;
              ch = cap.ch;
              fr = Math.max(0, Math.min(255, (cap.r * capLit + ptR * 112) * distAtten + fogR * (1 - distAtten)));
              fg = Math.max(0, Math.min(255, (cap.g * capLit + ptG * 96) * distAtten + fogG * (1 - distAtten)));
              fb = Math.max(0, Math.min(255, (cap.b * capLit + ptB * 68) * distAtten + fogB * (1 - distAtten)));
              br = Math.max(0, Math.min(255, (cap.bgR * capLit + ptR * 36) * distAtten + fogR * bgFogScale * (1 - distAtten)));
              bg = Math.max(0, Math.min(255, (cap.bgG * capLit + ptG * 30) * distAtten + fogG * bgFogScale * (1 - distAtten)));
              bb = Math.max(0, Math.min(255, (cap.bgB * capLit + ptB * 22) * distAtten + fogB * bgFogScale * (1 - distAtten)));
              bold = cap.bold;
            } else {
              // Reserve dense bright glyphs (@ $ %) for walls, stair rims & emissives; keep walkable floors richly textured
              const lumBoost = palette.emissive
                ? Math.min(1, colShaded.luminance + 0.14)
                : elev.isWall && !isHybridGroundProp
                  ? colShaded.luminance
                  : Math.min(0.68, colShaded.luminance * (isMonInteriorTile ? 0.92 : 0.80));
              ch = mapLuminanceToAscii(lumBoost);
              fr = colShaded.fr;
              fg = colShaded.fg;
              fb = colShaded.fb;
              br = colShaded.br;
              bg = colShaded.bg;
              bb = colShaded.bb;
              bold = lumBoost > 0.74 ? 1 : 0;
            }

            if (sanctumGlowStrength > 0.01) {
              const wMix = Math.min(0.55, sanctumGlowStrength * 0.78) * distAtten;
              fr = Math.min(255, fr * (1 - wMix * 0.55) + sanctumGlowR * wMix * 0.88);
              fg = Math.min(255, fg * (1 - wMix * 0.55) + sanctumGlowG * wMix * 0.84);
              fb = Math.min(255, fb * (1 - wMix * 0.55) + sanctumGlowB * wMix * 0.72);
              br = Math.min(255, br + sanctumGlowR * wMix * 0.24);
              bg = Math.min(255, bg + sanctumGlowG * wMix * 0.20);
              bb = Math.min(255, bb + sanctumGlowB * wMix * 0.14);
            }

            if (hasGroundBlood && battleDecals) {
              let fx: number;
              let fy: number;
              if (isCardinal) {
                const decalOff = unrotateIsoGrid(0.5 * (relX + relY), 0.5 * (relY - relX), isoYaw);
                fx = Math.max(0, Math.min(0.999, 0.5 + decalOff.dx));
                fy = Math.max(0, Math.min(0.999, 0.5 + decalOff.dy));
              } else {
                fx = Math.max(0, Math.min(0.999, 0.5 + localU));
                fy = Math.max(0, Math.min(0.999, 0.5 + localV));
              }
              const splat = battleDecals.sampleGroundDecal(tx, ty, fx, fy);
              if (splat) {
                const a = splat.alpha;
                if (a > 0.2) {
                  ch = splat.ch;
                  bold = splat.bold;
                }
                fr = fr * (1 - a) + splat.r * distAtten * a;
                fg = fg * (1 - a) + splat.g * distAtten * a;
                fb = fb * (1 - a) + splat.b * distAtten * a;
                br = br * (1 - a * 0.85) + splat.bgR * distAtten * a * 0.85;
                bg = bg * (1 - a * 0.85) + splat.bgG * distAtten * a * 0.85;
                bb = bb * (1 - a * 0.85) + splat.bgB * distAtten * a * 0.85;
              }
            }

            const idx = row * cols + col;
            terminal.setCell(col, row, ch, fr, fg, fb, br, bg, bb, bold);
            this.heightBuf[idx] = topZ;
            this.depthBuf[idx] = depth + (writesWallDepth ? 0.45 : 0);
            this.faceBuf[idx] = elev.isStair ? 4 : 1;
          }
        }
      }
    }

    // 2.5. Fast Atmospheric Horizon, Canyon Haze & Sea-of-Clouds Fill
    // Replaces any far-edge unfilled viewport cells beyond terrain radius with theme-matched sky/mist
    // while leaving depthBuf (-9999) and faceBuf (0) intact for crisp Sobel outlines & entity occlusion.
    if (hasContinuousSlope) {
      const driftT = view.elapsedSec * 0.28;
      const yawPan = isoYawRad * 18;
      for (let row = 0; row < rows; row++) {
        const vNorm = row / Math.max(1, rows - 1);
        const rowOff = row * cols;
        const horizonBand = Math.max(0, 1 - Math.abs(vNorm - 0.34) * 2.6);
        for (let col = 0; col < cols; col++) {
          const idx = rowOff + col;
          if (this.depthBuf[idx] > -999) continue;

          const uNorm = col / Math.max(1, cols - 1);
          const wx = col * 0.085 + yawPan + driftT * 0.85;
          const wy = row * 0.16;
          const wisp =
            Math.sin(wx * 1.1 + Math.sin(wy * 1.8) * 1.4) * 0.5 +
            Math.cos(wx * 0.52 - wy * 1.3 + driftT * 0.4) * 0.5;
          const cloudMask = Math.max(0, Math.min(1, (wisp + 0.35 + horizonBand * 0.45) * 0.65));

          let br: number;
          let bg: number;
          let bb: number;
          let fr: number;
          let fg: number;
          let fb: number;
          let ch = 32;

          if (theme === 'canyon') {
            // Sun-baked terracotta horizon haze & distant dusty mesa mist
            const mesaRidge =
              0.24 +
              Math.sin((uNorm * 8.5 + isoYawRad * 1.7)) * 0.045 +
              Math.cos((uNorm * 19.0 + isoYawRad * 3.1)) * 0.018;
            const isDistantMesa = vNorm > mesaRidge;
            const rBase = isDistantMesa ? 78 + vNorm * 28 : 112 - vNorm * 42 + horizonBand * 48;
            const gBase = isDistantMesa ? 34 + vNorm * 12 : 52 - vNorm * 18 + horizonBand * 30;
            const bBase = isDistantMesa ? 28 + vNorm * 8 : 36 - vNorm * 10 + horizonBand * 16;
            br = rBase * ambientLevel;
            bg = gBase * ambientLevel;
            bb = bBase * ambientLevel;
            fr = Math.min(255, (isDistantMesa ? 132 : 216) * ambientLevel);
            fg = Math.min(255, (isDistantMesa ? 64 : 138) * ambientLevel);
            fb = Math.min(255, (isDistantMesa ? 44 : 88) * ambientLevel);
            if (isDistantMesa) {
              ch = vNorm < mesaRidge + 0.03 ? 45 : ((col + row) & 3) === 0 ? 58 : 46;
            } else if (cloudMask > 0.62) {
              ch = cloudMask > 0.78 ? 126 : 45;
            } else if (((col * 17 + row * 31) & 15) === 0) {
              ch = 46;
            }
          } else if (theme === 'sanctuary') {
            // Tranquil emerald-jade valley mist & distant sunlit waterfall-ridge haze
            const ridge =
              0.25 +
              Math.sin(uNorm * 7.2 + isoYawRad * 1.9) * 0.055 +
              Math.cos(uNorm * 15.5 + isoYawRad * 2.8) * 0.022;
            const isDistantPeak = vNorm > ridge;
            const rBase = isDistantPeak ? 18 + vNorm * 14 : 34 + horizonBand * 32;
            const gBase = isDistantPeak ? 58 + vNorm * 24 : 92 - vNorm * 14 + horizonBand * 44;
            const bBase = isDistantPeak ? 58 + vNorm * 22 : 96 - vNorm * 12 + horizonBand * 38;
            br = rBase * ambientLevel;
            bg = gBase * ambientLevel;
            bb = bBase * ambientLevel;
            fr = Math.min(255, (isDistantPeak ? 74 : 158) * ambientLevel);
            fg = Math.min(255, (isDistantPeak ? 156 : 228) * ambientLevel);
            fb = Math.min(255, (isDistantPeak ? 142 : 214) * ambientLevel);
            if (isDistantPeak) {
              ch = vNorm < ridge + 0.028 ? 94 : ((col + row) & 3) === 0 ? 58 : 46;
            } else if (cloudMask > 0.58) {
              ch = cloudMask > 0.76 ? 126 : 45;
            } else if (((col * 13 + row * 29) & 15) === 0) {
              ch = 46;
            }
          } else if (isFujiWhiteout) {
            br = 204 + cloudMask * 26;
            bg = 216 + cloudMask * 22;
            bb = 228 + cloudMask * 18;
            fr = 242;
            fg = 248;
            fb = 255;
            ch = cloudMask > 0.62 ? 126 : 46;
          } else {
            // Mount Fuji distant indigo sky & sea-of-clouds wisps
            const rBase = isFujiSummit ? 34 + horizonBand * 92 : 16 + horizonBand * 28;
            const gBase = isFujiSummit ? 44 + horizonBand * 62 : 34 + horizonBand * 36;
            const bBase = isFujiSummit ? 78 + horizonBand * 42 : 46 + horizonBand * 38;
            br = rBase * ambientLevel + cloudMask * 26;
            bg = gBase * ambientLevel + cloudMask * 32;
            bb = bBase * ambientLevel + cloudMask * 38;
            fr = Math.min(255, (isFujiSummit ? 242 : 138) * ambientLevel + 45);
            fg = Math.min(255, (isFujiSummit ? 204 : 182) * ambientLevel + 45);
            fb = Math.min(255, (isFujiSummit ? 178 : 206) * ambientLevel + 42);
            if (cloudMask > 0.6) {
              ch = cloudMask > 0.78 ? 126 : 45;
            } else if (((col * 19 + row * 37) & 31) === 0) {
              ch = 46;
            }
          }

          terminal.setCell(col, row, ch, fr, fg, fb, br, bg, bb, 0);
        }
      }
    }

    // 3. Sobel / Edge-Aware Architectural Glyph Pass (sharpens corners, ledges & stairs with | / \ _ =)
    applySobelEdgePass(terminal, this.heightBuf, this.faceBuf, cols, rows);

    // 4. Subtle atmospheric ASCII seasonal & weather overlays
    this.drawIsoSeasonalAscii(
      terminal,
      world,
      view,
      season,
      snowBuildup,
      sakuraProximity,
      tileW,
      tileH,
      hScale,
      centerX,
      centerY,
      view.elapsedSec
    );
    if (isFujiWhiteout) {
      // Mid-to-upper Mount Fuji whiteout altitude: snow & dense fog ONLY
      this.drawIsoWeatherAscii(terminal, 'fog', 0.96, 0, view.elapsedSec);
      this.drawIsoWeatherAscii(terminal, 'snow', 0.98, 0, view.elapsedSec);
    } else if (view.weather !== 'clear' && view.weatherIntensity > 0.04) {
      this.drawIsoWeatherAscii(
        terminal,
        view.weather,
        view.weatherIntensity,
        view.lightningFlash,
        view.elapsedSec
      );
    }
    // Flashbang pickup orbs projected in 2.5D isometric view
    if (world.mazeLayout) {
      const m = world.mazeLayout;
      const orbPulse = Math.sin(view.elapsedSec * 6.2) * 0.5 + 0.5;
      for (let i = 0; i < m.flashbangPickups.length; i++) {
        const p = m.flashbangPickups[i];
        if (p.collected) continue;
        if (Math.hypot(p.x - view.camX, p.y - view.camY) > 14) continue;
        const projPt = projectIsometricRad(
          p.x,
          p.y,
          0.75 + orbPulse * 0.25,
          view.camX,
          view.camY,
          view.camZ,
          tileW,
          tileH,
          hScale,
          centerX,
          centerY,
          isoYawRad
        );
        const col = Math.round(projPt.x);
        const row = Math.round(projPt.y);
        if (col >= 1 && row >= 1 && col < terminal.cols - 1 && row < terminal.rows - 1) {
          terminal.setCell(col, row, 64, 255, 252, 210, 180, 148, 36, 1);
          terminal.setCell(col - 1, row, 42, 255, 224, 96, 0, 0, 0, 1);
          terminal.setCell(col + 1, row, 42, 255, 224, 96, 0, 0, 0, 1);
        }
      }
    }
    // Brief bright golden-white flashbang screen bloom
    if (view.flashbangScreenFlash && view.flashbangScreenFlash > 0.04) {
      const a = Math.min(0.88, view.flashbangScreenFlash * 0.88);
      const tCols = terminal.cols;
      const tRows = terminal.rows;
      for (let r = 0; r < tRows; r++) {
        const rowOff = r * tCols;
        for (let c = 0; c < tCols; c++) {
          const idx = rowOff + c;
          terminal.back.bgR[idx] = Math.min(255, terminal.back.bgR[idx] * (1 - a) + 255 * a);
          terminal.back.bgG[idx] = Math.min(255, terminal.back.bgG[idx] * (1 - a) + 250 * a);
          terminal.back.bgB[idx] = Math.min(255, terminal.back.bgB[idx] * (1 - a) + 220 * a);
        }
      }
    }
  }

  private drawIsoSeasonalAscii(
    terminal: AsciiTerminalBuffer,
    world: ProceduralWorld,
    view: IsometricViewParams,
    season: SeasonType,
    snowBuildup: number,
    sakuraProximity: number,
    tileW: number,
    tileH: number,
    hScale: number,
    centerX: number,
    centerY: number,
    tSec: number
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    if (season === 'spring') {
      // Only render falling cherry blossoms while player is inside a Sakura tree's radius,
      // and emit petals locally around those Sakura trees instead of across the whole map.
      if (sakuraProximity <= 0.01) return;
      const nearbyTrees = findNearbySakuraTrees(
        view.playerX,
        view.playerY,
        (wx, wy) => world.getTile(wx, wy),
        SAKURA_BLOSSOM_RADIUS
      );
      if (nearbyTrees.length === 0) return;

      const petalsPerTree = Math.max(4, Math.round(14 * sakuraProximity));
      for (let ti = 0; ti < nearbyTrees.length; ti++) {
        const tree = nearbyTrees[ti];
        const treePt = projectIsometricRad(
          tree.x,
          tree.y,
          1.45,
          view.camX,
          view.camY,
          view.camZ,
          tileW,
          tileH,
          hScale,
          centerX,
          centerY,
          view.isoYawRad !== undefined
            ? normalizeIsoAngleRad(view.isoYawRad)
            : isoYawStepsToRadians(view.isoYaw ?? 0)
        );
        const spreadX = tileW * 2.3;
        const spreadY = tileH * 2.8;
        for (let i = 0; i < petalsPerTree; i++) {
          const seed = ((ti * 97 + i + 19) * 2654435761) >>> 0;
          const phase = ((tSec * (0.42 + (seed % 5) * 0.08) + ((seed >>> 6) % 100) * 0.01) % 1 + 1) % 1;
          const startOffX = ((((seed >>> 12) % 100) / 100) * 2 - 1) * spreadX * 0.72;
          const sway = Math.sin(tSec * 2.2 + i + ti) * (tileW * 0.35);
          const col = Math.round(treePt.x + startOffX + phase * spreadX * 0.55 + sway);
          const row = Math.round(treePt.y - tileH * 0.8 + phase * spreadY);
          if (col < 0 || col >= cols || row < 0 || row >= rows) continue;
          const idx = row * cols + col;
          terminal.setCell(
            col,
            row,
            i % 3 === 0 ? 42 : 44, // '*' or ','
            255,
            i % 2 === 0 ? 186 : 154,
            212,
            terminal.back.bgR[idx],
            terminal.back.bgG[idx],
            terminal.back.bgB[idx],
            i % 3 === 0 ? 1 : 0
          );
        }
      }
    } else if (season === 'summer') {
      const count = 34;
      for (let i = 0; i < count; i++) {
        const pulse = Math.sin(tSec * 2.8 + i * 1.7) * 0.5 + 0.5;
        if (pulse < 0.4) continue;
        const seed = (i + 53) * 1597334677;
        const col = (((seed >>> 7) + Math.floor(Math.sin(tSec + i) * 3)) % cols + cols) % cols;
        const row = (((seed >>> 15) + Math.floor(Math.cos(tSec * 0.8 + i) * 2)) % rows + rows) % rows;
        const idx = row * cols + col;
        terminal.setCell(
          col,
          row,
          pulse > 0.78 ? 42 : 46,
          252,
          230,
          126,
          terminal.back.bgR[idx],
          terminal.back.bgG[idx],
          terminal.back.bgB[idx],
          pulse > 0.78 ? 1 : 0
        );
      }
    } else if (season === 'autumn') {
      const count = 58;
      for (let i = 0; i < count; i++) {
        const seed = (i + 89) * 2246822519;
        const drift = Math.floor(Math.sin(tSec * 1.9 + i) * 4 - tSec * 9);
        const col = (((seed >>> 8) + drift) % cols + cols) % cols;
        const row = (((seed >>> 16) + Math.floor(tSec * 14 + i * 6)) % rows + rows) % rows;
        const idx = row * cols + col;
        const crimson = i % 2 === 0;
        terminal.setCell(
          col,
          row,
          i % 3 === 0 ? 126 : 44, // '~' or ','
          crimson ? 246 : 252,
          crimson ? 92 : 168,
          44,
          terminal.back.bgR[idx],
          terminal.back.bgG[idx],
          terminal.back.bgB[idx],
          i % 3 === 0 ? 1 : 0
        );
      }
    } else if (season === 'winter') {
      const count = Math.floor(42 + snowBuildup * 46);
      for (let i = 0; i < count; i++) {
        const seed = (i + 107) * 3266489917;
        const col = (((seed >>> 7) - Math.floor(tSec * 11)) % cols + cols) % cols;
        const row = (((seed >>> 15) + Math.floor(tSec * 15 + i * 5)) % rows + rows) % rows;
        const idx = row * cols + col;
        terminal.setCell(
          col,
          row,
          i % 3 === 0 ? 42 : 46,
          232,
          246,
          255,
          terminal.back.bgR[idx],
          terminal.back.bgG[idx],
          terminal.back.bgB[idx],
          i % 3 === 0 ? 1 : 0
        );
      }
    }
  }

  private drawIsoWeatherAscii(
    terminal: AsciiTerminalBuffer,
    weather: WeatherType,
    intensity: number,
    lightningFlash: number,
    tSec: number
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    const k = Math.max(0, Math.min(1, intensity));
    const flash = Math.max(0, Math.min(1, lightningFlash));

    if (weather === 'rain') {
      // Dense slanted rain streaks falling down-left ('/' + trailing streak + ground splash 'o')
      const count = Math.floor(cols * rows * 0.015 * k);
      for (let i = 0; i < count; i++) {
        const seed = ((i + 17) * 2654435761) >>> 0;
        const speed = 44 + (seed % 24);
        const col = (((seed >>> 8) - Math.floor(tSec * speed * 0.36)) % cols + cols) % cols;
        const row = (((seed >>> 16) + Math.floor(tSec * speed + i * 5)) % rows + rows) % rows;
        const near = (seed & 3) === 0;
        const idx = row * cols + col;
        terminal.setCell(
          col,
          row,
          near ? 47 : 39, // '/' or '\''
          Math.min(255, (near ? 188 : 138) + flash * 66),
          Math.min(255, (near ? 228 : 186) + flash * 36),
          255,
          Math.min(255, terminal.back.bgR[idx] * 0.86 + 10 + flash * 24),
          Math.min(255, terminal.back.bgG[idx] * 0.86 + 20 + flash * 28),
          Math.min(255, terminal.back.bgB[idx] * 0.86 + 34 + flash * 36),
          near ? 1 : 0
        );
        if (near && row > 0 && col + 1 < cols) {
          const idx2 = (row - 1) * cols + (col + 1);
          terminal.setCell(
            col + 1,
            row - 1,
            47,
            Math.min(255, 146 + flash * 74),
            Math.min(255, 194 + flash * 50),
            245,
            terminal.back.bgR[idx2],
            terminal.back.bgG[idx2],
            terminal.back.bgB[idx2],
            0
          );
        }
        if (near && (seed & 7) === 0 && row > rows * 0.25) {
          terminal.setCell(
            col,
            row,
            111, // 'o' splash ripple on stone/ground
            205,
            238,
            255,
            terminal.back.bgR[idx],
            terminal.back.bgG[idx],
            terminal.back.bgB[idx],
            0
          );
        }
      }
    } else if (weather === 'snow') {
      // Multi-depth drifting snowflakes ('*' '+' '.' ',') across the isometric view
      const count = Math.floor(cols * rows * 0.016 * k);
      for (let i = 0; i < count; i++) {
        const seed = ((i + 31) * 1597334677) >>> 0;
        const near = (seed & 3) === 0;
        const fallSpeed = near ? 16 + (seed % 7) : 9 + (seed % 5);
        const drift = Math.floor(Math.sin(tSec * (near ? 2.1 : 1.3) + (seed & 127)) * (near ? 4.2 : 2.2) - tSec * (near ? 4.8 : 2.4));
        const col = (((seed >>> 7) + drift) % cols + cols) % cols;
        const row = (((seed >>> 15) + Math.floor(tSec * fallSpeed + i * 5)) % rows + rows) % rows;
        const idx = row * cols + col;
        const ch = near ? ((seed & 4) ? 42 : 43) : ((seed & 4) ? 46 : 44);
        terminal.setCell(
          col,
          row,
          ch,
          near ? 250 : 214,
          near ? 253 : 232,
          255,
          Math.min(255, terminal.back.bgR[idx] * 0.88 + (near ? 24 : 12)),
          Math.min(255, terminal.back.bgG[idx] * 0.88 + (near ? 28 : 16)),
          Math.min(255, terminal.back.bgB[idx] * 0.88 + (near ? 36 : 22)),
          near ? 1 : 0
        );
      }
    } else if (weather === 'fog') {
      // Smooth continuous mist veil + organic drifting ASCII mist ribbons across the isometric terrain
      const cx = cols * 0.5;
      const cy = rows * 0.54;
      for (let row = 0; row < rows; row++) {
        const rowPhase = tSec * (0.48 + (row % 3) * 0.14) + row * 0.22;
        const dyN = (row - cy) / (rows * 0.48);
        for (let col = 0; col < cols; col++) {
          const dxN = (col - cx) / (cols * 0.48);
          const distN = Math.hypot(dxN, dyN);
          const wisp =
            Math.sin(col * 0.048 + rowPhase) * Math.cos(col * 0.024 - rowPhase * 0.6 + row * 0.12);
          const fogStrength = Math.min(1, (0.20 + distN * 0.54 + wisp * 0.28) * k);
          if (fogStrength < 0.26) continue;
          const idx = row * cols + col;
          const blend = Math.min(0.56, fogStrength * 0.48);
          const newBgR = Math.round(terminal.back.bgR[idx] * (1 - blend) + 102 * blend);
          const newBgG = Math.round(terminal.back.bgG[idx] * (1 - blend) + 118 * blend);
          const newBgB = Math.round(terminal.back.bgB[idx] * (1 - blend) + 130 * blend);

          // Place subtle organic drifting mist glyphs only along ribbon crests (never a rigid checkerboard)
          const hash = (((col * 73856093) ^ (row * 19349663)) >>> 0) & 15;
          const drawGlyph = wisp > 0.28 && fogStrength > 0.44 && (hash < 4 || (wisp > 0.55 && hash < 7));
          if (drawGlyph) {
            const dense = fogStrength > 0.68 && wisp > 0.46;
            const ch = dense ? 126 : hash < 2 ? 45 : 46; // '~' '-' '.'
            terminal.setCell(
              col,
              row,
              ch,
              Math.round(terminal.back.fgR[idx] * (1 - blend) + (dense ? 196 : 168) * blend),
              Math.round(terminal.back.fgG[idx] * (1 - blend) + (dense ? 212 : 184) * blend),
              Math.round(terminal.back.fgB[idx] * (1 - blend) + (dense ? 224 : 198) * blend),
              newBgR,
              newBgG,
              newBgB,
              0
            );
          } else {
            // Smoothly soften existing terrain glyph & background into mist without destroying terrain shapes
            terminal.setCell(
              col,
              row,
              terminal.back.chars[idx],
              Math.round(terminal.back.fgR[idx] * (1 - blend * 0.72) + 168 * blend * 0.72),
              Math.round(terminal.back.fgG[idx] * (1 - blend * 0.72) + 186 * blend * 0.72),
              Math.round(terminal.back.fgB[idx] * (1 - blend * 0.72) + 198 * blend * 0.72),
              newBgR,
              newBgG,
              newBgB,
              terminal.back.bold[idx]
            );
          }
        }
      }
    }
  }

  /**
   * Pass 2: Selective Crisp Hybrid Compositing rendered directly on the Canvas2D viewport
   * AFTER the stylized ASCII terrain has been flushed. Draws crisp high-detail hero,
   * weapon slash ribbons, active projectiles, enemies, crocodiles, and re-composites
   * closer taller ASCII wall cells on top for true height-based depth occlusion.
   */
  public renderCrispForegroundHybrid(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    terminal: AsciiTerminalBuffer,
    world: ProceduralWorld,
    view: IsometricViewParams,
    enemies: EnemyEntity[],
    projectiles: Projectile[],
    crocodiles: CrocodileEntity[],
    battleDecals?: BattleDecalSystem,
    particles?: {
      active: Uint8Array;
      x: Float32Array;
      y: Float32Array;
      z: Float32Array;
      age: Float32Array;
      life: Float32Array;
      char: Uint8Array;
      r: Uint8Array;
      g: Uint8Array;
      b: Uint8Array;
      glow?: Uint8Array;
      count: number;
    },
    wildlife: readonly WildlifeEntity[] = []
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    const scaleX = canvasW / Math.max(1, cols);
    const scaleY = canvasH / Math.max(1, rows);
    const tileWPx = this.tileWCells * scaleX;
    const tileHPx = this.tileHCells * scaleY;
    const heightScalePx = this.heightScaleCells * scaleY;
    const centerPxX = canvasW * 0.5;
    const centerPxY = canvasH * 0.54;

    const isoYawRad =
      view.isoYawRad !== undefined
        ? normalizeIsoAngleRad(view.isoYawRad)
        : isoYawStepsToRadians(view.isoYaw ?? 0);
    this.lastIsoYawRad = isoYawRad;
    const depthOf = (wx: number, wy: number) => isoDepthRad(wx, wy, isoYawRad);

    const proj = (wx: number, wy: number, wz: number) =>
      projectIsometricRad(
        wx,
        wy,
        wz,
        view.camX,
        view.camY,
        view.camZ,
        tileWPx,
        tileHPx,
        heightScalePx,
        centerPxX,
        centerPxY,
        isoYawRad
      );

    const getTile = (x: number, y: number) => world.getTile(x, y);
    const theme = REALMS[world.realmId].visualTheme;
    const isValleyOverlay = theme === 'canyon' || theme === 'sanctuary';
    const isFujiOverlay = theme === 'fuji';
    const getBaseElev =
      theme === 'alpine'
        ? (x: number, y: number) => world.getAlpineElevation(x, y)
        : isValleyOverlay || isFujiOverlay
          ? (x: number, y: number) => world.getTerrainElevation(x, y)
          : undefined;

    // Draw crisp glowing ground beacons for active Portals & Relic Altars
    if (view.portalsOpen !== false) {
      for (const p of world.portals) {
        if (Math.hypot(p.x - view.camX, p.y - view.camY) > 17) continue;
        const gZ = getTileElevationInfo(TileType.Portal, p.x, p.y, getTile, getBaseElev).groundZ;
        const pt = proj(p.x + 0.5, p.y + 0.5, gZ + 0.35);
        this.drawPortalBeacon(ctx, pt.x, pt.y, p.colorRgb, REALMS[p.targetRealm].name, view.elapsedSec);
      }
    }
    for (const r of world.relicAltars) {
      if (r.claimed || Math.hypot(r.x - view.camX, r.y - view.camY) > 17) continue;
      const gZ = getTileElevationInfo(TileType.RelicAltar, r.x, r.y, getTile, getBaseElev).groundZ;
      const pt = proj(r.x + 0.5, r.y + 0.5, gZ + 0.35);
      this.drawRelicBeacon(ctx, pt.x, pt.y, r.colorRgb, r.title, view.elapsedSec);
    }

    // Animated golden guideway stepping stones leading new players toward the active mission goal
    if (view.guidewayTarget && view.showHero && !view.valleyDeath && !view.summitViewpoint) {
      this.drawGoldenGuideway25D(ctx, view, view.guidewayTarget, proj, getTile, getBaseElev, tileWPx);
    }

    // Collect foreground entities into pooled reusable array for strict back-to-front painter's sort
    const items = this.drawItemsPool;
    items.length = 0;

    // 0.0. Alpine Tall Snow-Draped Pine Trees & Cascading Waterfall Plunge Mist (2.5D depth-sorted!)
    if (theme === 'alpine') {
      const scanR = 17;
      const cx0 = Math.floor(view.camX);
      const cy0 = Math.floor(view.camY);
      for (let ty = cy0 - scanR; ty <= cy0 + scanR; ty++) {
        for (let tx = cx0 - scanR; tx <= cx0 + scanR; tx++) {
          const t = getTile(tx, ty);
          if (t === TileType.TallPine) {
            const gZ = world.getAlpineElevation(tx, ty);
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const sway = Math.sin(view.elapsedSec * 1.9 + tx * 0.7 + ty * 1.1) * 2.4;
            items.push({
              depth: depthOf(pxW, pyW) + 0.08,
              wx: pxW,
              wy: pyW,
              wz: gZ + 1.8,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                // Tall towering multi-tiered snow-covered alpine conifer!
                const treeH = 98 * s;
                const trunkH = 22 * s;
                ctx.save();
                // Ground shadow
                ctx.fillStyle = 'rgba(8, 22, 38, 0.42)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 4 * s, basePt.y + 2 * s, 14 * s, 6.5 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Sturdy dark alpine timber trunk
                ctx.fillStyle = '#4a3222';
                ctx.fillRect(basePt.x - 3 * s, basePt.y - trunkH, 6 * s, trunkH + 2 * s);
                // 4 towering tiered evergreen pine boughs draped in gleaming white snow
                const tiers = [
                  { yOff: 18, w: 22, h: 28 },
                  { yOff: 38, w: 18.5, h: 26 },
                  { yOff: 56, w: 14.5, h: 24 },
                  { yOff: 72, w: 10, h: 24 },
                ];
                for (let ti = 0; ti < tiers.length; ti++) {
                  const tier = tiers[ti];
                  const topY = basePt.y - (tier.yOff + tier.h) * s;
                  const botY = basePt.y - tier.yOff * s;
                  const tipShift = sway * ((ti + 1) / 4);
                  // Dark evergreen pine needles
                  ctx.fillStyle = ti % 2 === 0 ? '#14532d' : '#166534';
                  ctx.strokeStyle = '#052e16';
                  ctx.lineWidth = 1.2;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x + tipShift, topY);
                  ctx.lineTo(basePt.x + tier.w * s + tipShift * 0.5, botY);
                  ctx.lineTo(basePt.x - tier.w * s + tipShift * 0.5, botY);
                  ctx.closePath();
                  ctx.fill();
                  ctx.stroke();
                  // Thick snowpack blanket over upper 55% of each tier
                  ctx.fillStyle = '#f0f9ff';
                  ctx.beginPath();
                  ctx.moveTo(basePt.x + tipShift, topY);
                  ctx.lineTo(basePt.x + tier.w * 0.74 * s + tipShift * 0.7, topY + tier.h * 0.56 * s);
                  ctx.quadraticCurveTo(
                    basePt.x + tipShift * 0.8,
                    topY + tier.h * 0.44 * s,
                    basePt.x - tier.w * 0.74 * s + tipShift * 0.7,
                    topY + tier.h * 0.56 * s
                  );
                  ctx.closePath();
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 24 * s,
                  minPxY: basePt.y - treeH,
                  maxPxX: basePt.x + 24 * s,
                  maxPxY: basePt.y + 8 * s,
                };
              },
            });
          } else if (t === TileType.Waterfall) {
            const wfSite = world.getWaterfallSiteAt(tx, ty);
            const gZ = wfSite ? wfSite.crestZ : Math.max(world.getAlpineElevation(tx, ty) + 2.85, 2.85);
            const botZ = wfSite ? wfSite.baseZ : -0.25;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const topPtPre = proj(pxW, pyW, gZ);
            const botPtPre = proj(pxW, pyW, botZ);
            items.push({
              depth: depthOf(pxW, pyW) + 0.12,
              wx: pxW,
              wy: pyW,
              wz: botZ,
              waterfallOcclusion: {
                topPxY: topPtPre.y,
                botPxY: botPtPre.y,
                topZ: gZ,
                botZ,
              },
              draw: () => {
                const topPt = topPtPre;
                const botPt = botPtPre;
                const s = tileWPx / 42;
                ctx.save();
                // Shimmering vertical water ribbons pouring down the cliff
                for (let k = -2; k <= 2; k++) {
                  const phase = ((view.elapsedSec * 2.4 + k * 0.27 + tx * 0.13) % 1 + 1) % 1;
                  const rx = topPt.x + k * 4.2 * s;
                  const ry = topPt.y + phase * (botPt.y - topPt.y) * 0.85;
                  ctx.strokeStyle = k % 2 === 0 ? 'rgba(224, 248, 255, 0.78)' : 'rgba(56, 189, 248, 0.72)';
                  ctx.lineWidth = (k === 0 ? 3.2 : 2.1) * s;
                  ctx.lineCap = 'round';
                  ctx.beginPath();
                  ctx.moveTo(rx, ry);
                  ctx.lineTo(rx, Math.min(botPt.y, ry + 18 * s));
                  ctx.stroke();
                }
                // Churning white waterfall plunge spray mist clouds at the base
                const puff = Math.sin(view.elapsedSec * 6.5 + tx + ty) * 2.5 * s;
                ctx.fillStyle = 'rgba(232, 248, 255, 0.62)';
                ctx.beginPath();
                ctx.ellipse(botPt.x, botPt.y + 2 * s, 16 * s + puff, 7 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.ellipse(botPt.x, botPt.y + 3 * s, 21 * s + puff, 9.5 * s, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
                return {
                  minPxX: botPt.x - 24 * s,
                  minPxY: topPt.y - 6 * s,
                  maxPxX: botPt.x + 24 * s,
                  maxPxY: botPt.y + 14 * s,
                };
              },
            });
          }
        }
      }
    }

    // 0.05. Red Canyon & Emerald Blossom Sanctuary Sculpted Flora, 10-Storey Waterfalls, Secret Cave, Luxury Bridges & Checkpoints
    if (isValleyOverlay) {
      const scanR = 17;
      const cx0 = Math.floor(view.camX);
      const cy0 = Math.floor(view.camY);
      for (let ty = cy0 - scanR; ty <= cy0 + scanR; ty++) {
        for (let tx = cx0 - scanR; tx <= cx0 + scanR; tx++) {
          const t = getTile(tx, ty);
          if (t === TileType.RedHoodoo) {
            const gZ = world.getTerrainElevation(tx, ty);
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const seed = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
            const spireScale = 0.88 + (seed % 32) / 100;
            items.push({
              depth: depthOf(pxW, pyW) + 0.1,
              wx: pxW,
              wy: pyW,
              wz: gZ + 1.9,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = (tileWPx / 42) * spireScale;
                const h = 84 * s;
                ctx.save();
                // Warm canyon shadow
                ctx.fillStyle = 'rgba(42, 12, 10, 0.45)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 5 * s, basePt.y + 2 * s, 13 * s, 5.5 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Tapered stratified Bryce Canyon sandstone hoodoo shaft (5 glowing mineral bands)
                const bands = [
                  { y0: 0, y1: 18, w0: 12.5, w1: 10.5, fill: '#9a3412', lit: '#c2410c' },
                  { y0: 18, y1: 38, w0: 10.5, w1: 8.2, fill: '#c2410c', lit: '#ea580c' },
                  { y0: 38, y1: 56, w0: 8.2, w1: 10.2, fill: '#ea580c', lit: '#fb923c' },
                  { y0: 56, y1: 70, w0: 10.2, w1: 7.4, fill: '#fb923c', lit: '#fed7aa' },
                  { y0: 70, y1: 84, w0: 8.8, w1: 5.0, fill: '#f97316', lit: '#ffedd5' },
                ];
                for (const b of bands) {
                  const yb = basePt.y - b.y0 * s;
                  const yt = basePt.y - b.y1 * s;
                  // Full silhouette
                  ctx.fillStyle = b.fill;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - b.w0 * s, yb);
                  ctx.lineTo(basePt.x + b.w0 * s, yb);
                  ctx.lineTo(basePt.x + b.w1 * s, yt);
                  ctx.lineTo(basePt.x - b.w1 * s, yt);
                  ctx.closePath();
                  ctx.fill();
                  // Sunlit SW left facet
                  ctx.fillStyle = b.lit;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - b.w0 * s, yb);
                  ctx.lineTo(basePt.x - b.w0 * 0.08 * s, yb);
                  ctx.lineTo(basePt.x - b.w1 * 0.08 * s, yt);
                  ctx.lineTo(basePt.x - b.w1 * s, yt);
                  ctx.closePath();
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 16 * s,
                  minPxY: basePt.y - h - 4 * s,
                  maxPxX: basePt.x + 16 * s,
                  maxPxY: basePt.y + 8 * s,
                };
              },
            });
          } else if (t === TileType.SaguaroCactus) {
            // Tall sculpted Saguaro Cactus with ribbed columnar trunk, curved side arms & desert crown blossoms
            const gZ = world.getTerrainElevation(tx, ty) + 0.12;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const seed = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
            const cScale = 0.86 + (seed % 28) / 100;
            const hasLeftArm = (seed & 3) !== 0;
            const hasRightArm = ((seed >> 2) & 3) !== 0;
            const leftArmH = 26 + ((seed >> 4) % 14);
            const rightArmH = 22 + ((seed >> 7) % 16);
            items.push({
              depth: depthOf(pxW, pyW) + 0.12,
              wx: pxW,
              wy: pyW,
              wz: gZ + 1.6,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = (tileWPx / 42) * cScale;
                const h = 66 * s;
                ctx.save();
                // Warm desert shadow
                ctx.fillStyle = 'rgba(34, 12, 8, 0.42)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 5 * s, basePt.y + 2 * s, 11 * s, 4.8 * s, 0, 0, Math.PI * 2);
                ctx.fill();

                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                // Left curved Saguaro arm
                if (hasLeftArm) {
                  const ay = basePt.y - leftArmH * s;
                  ctx.strokeStyle = '#14532d';
                  ctx.lineWidth = 8.4 * s;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - 2 * s, ay);
                  ctx.quadraticCurveTo(basePt.x - 14 * s, ay, basePt.x - 14 * s, ay - 16 * s);
                  ctx.stroke();
                  ctx.strokeStyle = '#22c55e';
                  ctx.lineWidth = 4.6 * s;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - 3 * s, ay - 0.5 * s);
                  ctx.quadraticCurveTo(basePt.x - 14.5 * s, ay - 0.5 * s, basePt.x - 14.5 * s, ay - 16 * s);
                  ctx.stroke();
                }
                // Right curved Saguaro arm
                if (hasRightArm) {
                  const ay = basePt.y - rightArmH * s;
                  ctx.strokeStyle = '#14532d';
                  ctx.lineWidth = 8.0 * s;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x + 2 * s, ay);
                  ctx.quadraticCurveTo(basePt.x + 13 * s, ay, basePt.x + 13 * s, ay - 15 * s);
                  ctx.stroke();
                  ctx.strokeStyle = '#16a34a';
                  ctx.lineWidth = 4.2 * s;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x + 2 * s, ay - 0.5 * s);
                  ctx.quadraticCurveTo(basePt.x + 12.4 * s, ay - 0.5 * s, basePt.x + 12.4 * s, ay - 15 * s);
                  ctx.stroke();
                }
                // Main ribbed trunk
                ctx.strokeStyle = '#14532d';
                ctx.lineWidth = 11.2 * s;
                ctx.beginPath();
                ctx.moveTo(basePt.x, basePt.y - 2 * s);
                ctx.lineTo(basePt.x, basePt.y - h);
                ctx.stroke();
                ctx.strokeStyle = '#22c55e';
                ctx.lineWidth = 6.2 * s;
                ctx.beginPath();
                ctx.moveTo(basePt.x - 1.4 * s, basePt.y - 2 * s);
                ctx.lineTo(basePt.x - 1.4 * s, basePt.y - h);
                ctx.stroke();
                ctx.strokeStyle = '#86efac';
                ctx.lineWidth = 1.6 * s;
                ctx.beginPath();
                ctx.moveTo(basePt.x - 2.4 * s, basePt.y - 4 * s);
                ctx.lineTo(basePt.x - 2.4 * s, basePt.y - h + 2 * s);
                ctx.stroke();
                // Delicate cream-gold desert crown blossoms (each in its own path so no connecting fill!)
                ctx.fillStyle = '#fef08a';
                ctx.beginPath();
                ctx.arc(basePt.x, basePt.y - h - 2.5 * s, 2.8 * s, 0, Math.PI * 2);
                ctx.fill();
                if (hasLeftArm) {
                  ctx.beginPath();
                  ctx.arc(basePt.x - 14.2 * s, basePt.y - (leftArmH + 17) * s, 2.2 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                if (hasRightArm) {
                  ctx.beginPath();
                  ctx.arc(basePt.x + 12.8 * s, basePt.y - (rightArmH + 16) * s, 2.1 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 20 * s,
                  minPxY: basePt.y - h - 8 * s,
                  maxPxX: basePt.x + 20 * s,
                  maxPxY: basePt.y + 8 * s,
                };
              },
            });
          } else if (t === TileType.DesertFlora) {
            // 3 Desert Flora species: Prickly Pear with magenta blooms, Blue-Green Agave rosette, Flowering Yucca
            const gZ = world.getTerrainElevation(tx, ty) + 0.08;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const seed = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
            const species = seed % 3;
            items.push({
              depth: depthOf(pxW, pyW) + 0.05,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.4,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                ctx.save();
                ctx.fillStyle = 'rgba(38, 14, 10, 0.35)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 2 * s, basePt.y + 1.5 * s, 10 * s, 4.2 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                if (species === 0) {
                  // Prickly Pear cactus pads + magenta/gold buds
                  const pads = [
                    { dx: -6, dy: -6, rx: 5.2, ry: 6.8, rot: -0.32, col: '#15803d' },
                    { dx: 5, dy: -5, rx: 4.8, ry: 6.2, rot: 0.35, col: '#166534' },
                    { dx: 0, dy: -12, rx: 5.0, ry: 6.5, rot: 0.05, col: '#22c55e' },
                  ];
                  for (const p of pads) {
                    ctx.save();
                    ctx.translate(basePt.x + p.dx * s, basePt.y + p.dy * s);
                    ctx.rotate(p.rot);
                    ctx.fillStyle = p.col;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, p.rx * s, p.ry * s, 0, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                  }
                  ctx.fillStyle = '#f43f5e';
                  ctx.beginPath();
                  ctx.arc(basePt.x - 1 * s, basePt.y - 19 * s, 2.5 * s, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.beginPath();
                  ctx.arc(basePt.x + 8 * s, basePt.y - 11 * s, 2.2 * s, 0, Math.PI * 2);
                  ctx.fill();
                } else if (species === 1) {
                  // Spiky Blue-Green Desert Agave rosette
                  const blades = [-1.15, -0.75, -0.35, 0.0, 0.35, 0.75, 1.15];
                  for (let b = 0; b < blades.length; b++) {
                    const ang = blades[b] - Math.PI * 0.5;
                    const len = (14 + (b === 3 ? 6 : b === 2 || b === 4 ? 3 : 0)) * s;
                    ctx.fillStyle = b % 2 === 0 ? '#0d9488' : '#2dd4bf';
                    ctx.beginPath();
                    ctx.moveTo(basePt.x - 2.6 * s, basePt.y);
                    ctx.lineTo(basePt.x + Math.cos(ang) * len, basePt.y + Math.sin(ang) * len);
                    ctx.lineTo(basePt.x + 2.6 * s, basePt.y);
                    ctx.closePath();
                    ctx.fill();
                  }
                } else {
                  // Flowering Desert Yucca with golden-cream flower spire
                  for (let k = -3; k <= 3; k++) {
                    ctx.strokeStyle = k % 2 === 0 ? '#65a30d' : '#a3e635';
                    ctx.lineWidth = 2.0 * s;
                    ctx.beginPath();
                    ctx.moveTo(basePt.x, basePt.y);
                    ctx.lineTo(basePt.x + k * 4.2 * s, basePt.y - (11 - Math.abs(k) * 1.4) * s);
                    ctx.stroke();
                  }
                  ctx.strokeStyle = '#ca8a04';
                  ctx.lineWidth = 2.0 * s;
                  ctx.beginPath();
                  ctx.moveTo(basePt.x, basePt.y - 4 * s);
                  ctx.lineTo(basePt.x, basePt.y - 26 * s);
                  ctx.stroke();
                  ctx.fillStyle = '#fef9c3';
                  ctx.beginPath();
                  ctx.arc(basePt.x, basePt.y - 26 * s, 3.6 * s, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.beginPath();
                  ctx.arc(basePt.x - 2.2 * s, basePt.y - 22 * s, 2.5 * s, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.beginPath();
                  ctx.arc(basePt.x + 2.2 * s, basePt.y - 21 * s, 2.5 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 16 * s,
                  minPxY: basePt.y - 30 * s,
                  maxPxX: basePt.x + 16 * s,
                  maxPxY: basePt.y + 6 * s,
                };
              },
            });
          } else if (t === TileType.WildflowerMeadow) {
            // 5 Lush Paradise Wildflower Species swaying across Emerald Sanctuary valleys!
            const gZ = world.getTerrainElevation(tx, ty) + 0.06;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const seed = ((tx * 31 + ty * 17) >>> 0);
            const species = seed % 5;
            const petalColors: [string, string, string][] = [
              ['#fb7185', '#f43f5e', '#fef08a'], // 0: Crimson Hibiscus
              ['#facc15', '#f59e0b', '#fef9c3'], // 1: Golden Marigold
              ['#c084fc', '#a855f7', '#fde047'], // 2: Royal Violet Orchid
              ['#38bdf8', '#0ea5e9', '#e0f2fe'], // 3: Sky-Blue Lotus
              ['#f472b6', '#ec4899', '#fff1f2'], // 4: Sakura-Blush Blossom
            ];
            const [petalLit, petalDeep, centerCol] = petalColors[species];
            items.push({
              depth: depthOf(pxW, pyW) + 0.04,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.35,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                const sway = Math.sin(view.elapsedSec * 2.2 + tx * 0.9 + ty * 0.7) * 2.1 * s;
                ctx.save();
                const stems = [
                  { dx: -9, dy: 1, h: 12, r: 3.1 },
                  { dx: -2, dy: -2, h: 16, r: 3.8 },
                  { dx: 6, dy: 0, h: 14, r: 3.4 },
                  { dx: 11, dy: 3, h: 10, r: 2.8 },
                ];
                for (let si = 0; si < stems.length; si++) {
                  const st = stems[si];
                  const bx = basePt.x + st.dx * s;
                  const by = basePt.y + st.dy * s;
                  const tipX = bx + sway * (0.7 + si * 0.15);
                  const tipY = by - st.h * s;
                  ctx.strokeStyle = si % 2 === 0 ? '#15803d' : '#16a34a';
                  ctx.lineWidth = 1.6 * s;
                  ctx.beginPath();
                  ctx.moveTo(bx, by);
                  ctx.quadraticCurveTo(bx + sway * 0.35, by - st.h * 0.5 * s, tipX, tipY);
                  ctx.stroke();
                  // Multi-petal flower bloom
                  for (let p = 0; p < 5; p++) {
                    const ang = (p / 5) * Math.PI * 2 + (seed % 7) * 0.2;
                    ctx.fillStyle = p % 2 === 0 ? petalLit : petalDeep;
                    ctx.beginPath();
                    ctx.arc(
                      tipX + Math.cos(ang) * st.r * 0.65 * s,
                      tipY + Math.sin(ang) * st.r * 0.55 * s,
                      st.r * 0.58 * s,
                      0,
                      Math.PI * 2
                    );
                    ctx.fill();
                  }
                  ctx.fillStyle = centerCol;
                  ctx.beginPath();
                  ctx.arc(tipX, tipY, st.r * 0.36 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 16 * s,
                  minPxY: basePt.y - 24 * s,
                  maxPxX: basePt.x + 18 * s,
                  maxPxY: basePt.y + 8 * s,
                };
              },
            });
          } else if (t === TileType.EmeraldCanopyTree) {
            // Towering lush flowering Emerald Sanctuary canopy tree!
            const gZ = world.getTerrainElevation(tx, ty) + 0.08;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const seed = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;
            const tScale = 0.92 + (seed % 28) / 100;
            const blossomCol = ['#f472b6', '#facc15', '#c084fc', '#fb7185'][seed % 4];
            items.push({
              depth: depthOf(pxW, pyW) + 0.14,
              wx: pxW,
              wy: pyW,
              wz: gZ + 2.2,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = (tileWPx / 42) * tScale;
                const sway = Math.sin(view.elapsedSec * 1.65 + tx * 0.6 + ty * 0.9) * 2.2 * s;
                const treeH = 92 * s;
                ctx.save();
                // Dappled emerald shadow
                ctx.fillStyle = 'rgba(6, 46, 32, 0.38)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 5 * s, basePt.y + 2 * s, 19 * s, 8.2 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Sculpted warm bark trunk + flaring roots
                ctx.strokeStyle = '#5c3a21';
                ctx.lineWidth = 8.4 * s;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(basePt.x, basePt.y);
                ctx.quadraticCurveTo(basePt.x + 2 * s, basePt.y - 28 * s, basePt.x + sway * 0.4, basePt.y - 54 * s);
                ctx.stroke();
                ctx.strokeStyle = '#855834';
                ctx.lineWidth = 3.2 * s;
                ctx.beginPath();
                ctx.moveTo(basePt.x - 1.5 * s, basePt.y - 2 * s);
                ctx.quadraticCurveTo(basePt.x, basePt.y - 28 * s, basePt.x - 1 * s + sway * 0.4, basePt.y - 52 * s);
                ctx.stroke();
                // 4 layered lush emerald foliage clouds
                const puffs = [
                  { dx: -13, dy: -52, rx: 16, ry: 12, col: '#15803d' },
                  { dx: 13, dy: -50, rx: 15, ry: 11.5, col: '#166534' },
                  { dx: 0, dy: -66, rx: 20, ry: 15, col: '#16a34a' },
                  { dx: -2, dy: -76, rx: 14, ry: 11, col: '#4ade80' },
                ];
                for (const pf of puffs) {
                  ctx.fillStyle = pf.col;
                  ctx.beginPath();
                  ctx.ellipse(
                    basePt.x + pf.dx * s + sway,
                    basePt.y + pf.dy * s,
                    pf.rx * s,
                    pf.ry * s,
                    0,
                    0,
                    Math.PI * 2
                  );
                  ctx.fill();
                }
                // Scattered canopy blossoms catching sunlight
                ctx.fillStyle = blossomCol;
                const bSpots = [
                  [-10, -56],
                  [9, -54],
                  [-3, -72],
                  [6, -68],
                  [1, -60],
                ];
                for (const [bdx, bdy] of bSpots) {
                  ctx.beginPath();
                  ctx.arc(basePt.x + bdx * s + sway, basePt.y + bdy * s, 2.6 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 32 * s,
                  minPxY: basePt.y - treeH,
                  maxPxX: basePt.x + 32 * s,
                  maxPxY: basePt.y + 10 * s,
                };
              },
            });
          } else if (t === TileType.GiantWaterfall) {
            // Structured 10-Storey Sanctuary Waterfall plunging from its cliff crest down into its plunge pool & outflow river,
            // strictly depth-and-elevation occluded against foreground ground & cliff rim tiles so it NEVER draws over the ground!
            const wfSite = world.getWaterfallSiteAt(tx, ty);
            const topZ = wfSite ? wfSite.crestZ : Math.max(world.getTerrainElevation(tx, ty) + 2.4, 19.6);
            const botZ = wfSite ? wfSite.baseZ : -3.8;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const fx = wfSite ? (wfSite.facing === 'e' ? 1 : wfSite.facing === 'w' ? -1 : 0) : 0;
            const fy = wfSite ? (wfSite.facing === 's' ? 1 : wfSite.facing === 'n' ? -1 : 0) : 1;
            const topPtPre = proj(pxW, pyW, topZ);
            const botPtPre = proj(pxW, pyW, botZ);
            const poolPtPre = proj(pxW + fx * 0.62, pyW + fy * 0.62, botZ);
            items.push({
              depth: depthOf(pxW, pyW) + 0.08,
              wx: pxW,
              wy: pyW,
              wz: botZ,
              waterfallOcclusion: {
                topPxY: topPtPre.y,
                botPxY: botPtPre.y,
                topZ,
                botZ,
              },
              draw: () => {
                const topPt = topPtPre;
                const botPt = botPtPre;
                const poolPt = poolPtPre;
                const s = tileWPx / 42;
                const dropH = Math.max(36 * s, botPt.y - topPt.y);
                ctx.save();
                // Towering translucent turquoise-white waterfall sheet anchored strictly inside the cliff face
                const sheetGrad = ctx.createLinearGradient(topPt.x, topPt.y, topPt.x, botPt.y);
                sheetGrad.addColorStop(0, 'rgba(224, 249, 255, 0.88)');
                sheetGrad.addColorStop(0.35, 'rgba(56, 219, 248, 0.74)');
                sheetGrad.addColorStop(0.85, 'rgba(125, 245, 255, 0.80)');
                sheetGrad.addColorStop(1, 'rgba(240, 253, 255, 0.92)');
                ctx.fillStyle = sheetGrad;
                ctx.fillRect(topPt.x - 14 * s, topPt.y, 28 * s, dropH);

                // 7 rushing animated vertical foam cascades plunging down the 10-storey drop!
                for (let k = -3; k <= 3; k++) {
                  const rx = topPt.x + k * 4.0 * s;
                  for (let seg = 0; seg < 4; seg++) {
                    const phase = ((view.elapsedSec * 1.45 + seg * 0.25 + k * 0.17 + tx * 0.11) % 1 + 1) % 1;
                    const ry = topPt.y + phase * (dropH - 18 * s);
                    ctx.strokeStyle =
                      (k + seg) % 2 === 0 ? 'rgba(255, 255, 255, 0.90)' : 'rgba(165, 243, 252, 0.80)';
                    ctx.lineWidth = (k === 0 ? 3.5 : 2.1) * s;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(rx, ry);
                    ctx.lineTo(rx, Math.min(botPt.y, ry + 24 * s));
                    ctx.stroke();
                  }
                }
                // Crest lip foam at the 10-storey rim
                ctx.fillStyle = 'rgba(240, 253, 255, 0.86)';
                ctx.beginPath();
                ctx.ellipse(topPt.x, topPt.y + 2 * s, 16 * s, 5.8 * s, 0, 0, Math.PI * 2);
                ctx.fill();

                // Billowing sunlit mist clouds anchored at the plunge pool basin below!
                const puff = Math.sin(view.elapsedSec * 4.8 + tx + ty) * 3.5 * s;
                const mistGrad = ctx.createRadialGradient(
                  poolPt.x,
                  poolPt.y,
                  4 * s,
                  poolPt.x,
                  poolPt.y,
                  30 * s + puff
                );
                mistGrad.addColorStop(0, 'rgba(240, 253, 255, 0.84)');
                mistGrad.addColorStop(0.55, 'rgba(165, 243, 252, 0.40)');
                mistGrad.addColorStop(1, 'rgba(165, 243, 252, 0)');
                ctx.fillStyle = mistGrad;
                ctx.beginPath();
                ctx.ellipse(poolPt.x, poolPt.y, 30 * s + puff, 14 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Delicate prismatic mist shimmer arc over the plunge basin
                ctx.strokeStyle = 'rgba(253, 224, 71, 0.30)';
                ctx.lineWidth = 1.8 * s;
                ctx.beginPath();
                ctx.arc(poolPt.x, poolPt.y - 3 * s, 21 * s, Math.PI * 1.12, Math.PI * 1.88);
                ctx.stroke();
                ctx.restore();
                return {
                  minPxX: Math.min(topPt.x - 18 * s, poolPt.x - 36 * s),
                  minPxY: topPt.y - 10 * s,
                  maxPxX: Math.max(topPt.x + 18 * s, poolPt.x + 36 * s),
                  maxPxY: Math.max(botPt.y, poolPt.y) + 20 * s,
                };
              },
            });
          } else if (t === TileType.SecretCave) {
            // Hidden Red Canyon Secret Cave Archway (mystical sealed alcove -> radiant emerald sanctuary portal!)
            const gZ = world.getTerrainElevation(tx, ty) + 0.1;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const unlocked = Boolean(view.secretCaveUnlocked);
            items.push({
              depth: depthOf(pxW, pyW) + 0.25,
              wx: pxW,
              wy: pyW,
              wz: gZ + 1.4,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                const pulse = 0.75 + 0.25 * Math.sin(view.elapsedSec * 3.4);
                ctx.save();
                // Sandstone cavern archway frame
                ctx.fillStyle = '#7c2d12';
                ctx.beginPath();
                ctx.arc(basePt.x, basePt.y - 18 * s, 21 * s, Math.PI, 0);
                ctx.lineTo(basePt.x + 21 * s, basePt.y + 4 * s);
                ctx.lineTo(basePt.x - 21 * s, basePt.y + 4 * s);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = unlocked ? '#34d399' : '#c2410c';
                ctx.lineWidth = 2.4 * s;
                ctx.stroke();
                // Cavern interior (dark mystic recess before unlock -> glowing emerald blossom portal once revealed!)
                if (unlocked) {
                  const pGrad = ctx.createRadialGradient(
                    basePt.x,
                    basePt.y - 14 * s,
                    2 * s,
                    basePt.x,
                    basePt.y - 14 * s,
                    20 * s
                  );
                  pGrad.addColorStop(0, `rgba(236, 253, 245, ${(0.95 * pulse).toFixed(2)})`);
                  pGrad.addColorStop(0.45, `rgba(52, 211, 153, ${(0.88 * pulse).toFixed(2)})`);
                  pGrad.addColorStop(1, 'rgba(6, 95, 70, 0.92)');
                  ctx.fillStyle = pGrad;
                } else {
                  ctx.fillStyle = '#1c1010';
                }
                ctx.beginPath();
                ctx.arc(basePt.x, basePt.y - 15 * s, 14 * s, Math.PI, 0);
                ctx.lineTo(basePt.x + 14 * s, basePt.y + 3 * s);
                ctx.lineTo(basePt.x - 14 * s, basePt.y + 3 * s);
                ctx.closePath();
                ctx.fill();
                // Hanging emerald sanctuary vines over the sandstone lip
                ctx.strokeStyle = unlocked ? '#4ade80' : '#166534';
                ctx.lineWidth = 2.0 * s;
                for (let v = -2; v <= 2; v++) {
                  const vx = basePt.x + v * 6.5 * s;
                  const vLen = (8 + (Math.abs(v) === 1 ? 6 : 2)) * s;
                  ctx.beginPath();
                  ctx.moveTo(vx, basePt.y - 34 * s + Math.abs(v) * 2.5 * s);
                  ctx.lineTo(vx + Math.sin(view.elapsedSec * 2 + v) * 1.5 * s, basePt.y - 34 * s + vLen);
                  ctx.stroke();
                }
                if (unlocked) {
                  // Floating beacon label
                  const label = 'SECRET CAVE [F]';
                  ctx.font = `bold ${Math.max(9, Math.round(10 * s))}px monospace`;
                  ctx.textAlign = 'center';
                  const tw = this.measureLabelCached(ctx, label) + 12 * s;
                  ctx.fillStyle = 'rgba(6, 46, 32, 0.86)';
                  ctx.fillRect(basePt.x - tw * 0.5, basePt.y - 58 * s, tw, 15 * s);
                  ctx.strokeStyle = '#34d399';
                  ctx.lineWidth = 1.2;
                  ctx.strokeRect(basePt.x - tw * 0.5, basePt.y - 58 * s, tw, 15 * s);
                  ctx.fillStyle = '#a7f3d0';
                  ctx.fillText(label, basePt.x, basePt.y - 47.5 * s);
                }
                ctx.restore();
                return {
                  minPxX: basePt.x - 42 * s,
                  minPxY: basePt.y - 64 * s,
                  maxPxX: basePt.x + 42 * s,
                  maxPxY: basePt.y + 10 * s,
                };
              },
            });
          } else if (t === TileType.Bridge) {
            // Luxury Crimson & Gold Suspension Bridge ornamental edge balustrade & brass deck lamps
            const gZ = world.getTerrainElevation(tx, ty) + 0.16;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const edgeN = getTile(tx, ty - 1) !== TileType.Bridge;
            const edgeS = getTile(tx, ty + 1) !== TileType.Bridge;
            const edgeW = getTile(tx - 1, ty) !== TileType.Bridge;
            const edgeE = getTile(tx + 1, ty) !== TileType.Bridge;
            if (edgeN || edgeS || edgeW || edgeE) {
              const hasDeckLamp = ((tx + ty) & 3) === 0;
              items.push({
                depth: depthOf(pxW, pyW) + 0.35,
                wx: pxW,
                wy: pyW,
                wz: gZ + 0.72,
                skipWallOcclusion: true,
                draw: () => {
                  const s = tileWPx / 42;
                  const railH = 18 * s;
                  const pNW = proj(tx, ty, gZ);
                  const pNE = proj(tx + 1, ty, gZ);
                  const pSW = proj(tx, ty + 1, gZ);
                  const pSE = proj(tx + 1, ty + 1, gZ);
                  ctx.save();
                  const drawLuxuryBalustrade = (
                    a: { x: number; y: number },
                    b: { x: number; y: number }
                  ) => {
                    const mx = (a.x + b.x) * 0.5;
                    const my = (a.y + b.y) * 0.5;
                    // Deep crimson base girder
                    ctx.strokeStyle = '#7f1d1d';
                    ctx.lineWidth = 3.2 * s;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                    // Ornamental filigree vertical posts & diamond lattice
                    ctx.strokeStyle = '#b91c1c';
                    ctx.lineWidth = 2.0 * s;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(a.x, a.y - railH);
                    ctx.moveTo(b.x, b.y);
                    ctx.lineTo(b.x, b.y - railH);
                    ctx.moveTo(mx, my);
                    ctx.lineTo(mx, my - railH);
                    ctx.stroke();
                    // Gilded Art-Deco diagonal lattice filigree
                    ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
                    ctx.lineWidth = 1.15 * s;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y - 2 * s);
                    ctx.lineTo(mx, my - railH + 2 * s);
                    ctx.lineTo(b.x, b.y - 2 * s);
                    ctx.stroke();
                    // Vivid crimson-scarlet main handrail + golden top trim
                    ctx.strokeStyle = '#dc2626';
                    ctx.lineWidth = 3.0 * s;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y - railH);
                    ctx.lineTo(b.x, b.y - railH);
                    ctx.stroke();
                    ctx.strokeStyle = '#fde68a';
                    ctx.lineWidth = 1.3 * s;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y - railH - 1.2 * s);
                    ctx.lineTo(b.x, b.y - railH - 1.2 * s);
                    ctx.stroke();
                    // Warm glowing brass deck lamp post on alternating balustrade spans
                    if (hasDeckLamp) {
                      ctx.strokeStyle = '#f59e0b';
                      ctx.lineWidth = 2.2 * s;
                      ctx.beginPath();
                      ctx.moveTo(mx, my - railH);
                      ctx.lineTo(mx, my - railH - 11 * s);
                      ctx.stroke();
                      const glow = ctx.createRadialGradient(
                        mx,
                        my - railH - 12 * s,
                        0.5,
                        mx,
                        my - railH - 12 * s,
                        10 * s
                      );
                      glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
                      glow.addColorStop(0.5, 'rgba(251, 191, 36, 0.35)');
                      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
                      ctx.fillStyle = glow;
                      ctx.beginPath();
                      ctx.arc(mx, my - railH - 12 * s, 10 * s, 0, Math.PI * 2);
                      ctx.fill();
                    }
                  };
                  if (edgeN) drawLuxuryBalustrade(pNW, pNE);
                  if (edgeS) drawLuxuryBalustrade(pSW, pSE);
                  if (edgeW) drawLuxuryBalustrade(pNW, pSW);
                  if (edgeE) drawLuxuryBalustrade(pNE, pSE);
                  ctx.restore();
                  const minPxX = Math.min(pNW.x, pNE.x, pSW.x, pSE.x) - 10;
                  const maxPxX = Math.max(pNW.x, pNE.x, pSW.x, pSE.x) + 10;
                  const minPxY = Math.min(pNW.y, pNE.y, pSW.y, pSE.y) - railH - 16 * s;
                  const maxPxY = Math.max(pNW.y, pNE.y, pSW.y, pSE.y) + 4;
                  return { minPxX, minPxY, maxPxX, maxPxY };
                },
              });
            }
          } else if (t === TileType.CanyonCheckpoint) {
            const gZ = world.getTerrainElevation(tx, ty) + 0.16;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const sh = world.shrines.find((s0) => Math.abs(s0.x - tx) <= 1 && Math.abs(s0.y - ty) <= 1);
            const activated = sh?.attuned ?? false;
            const label = sh?.name ?? 'Checkpoint';
            items.push({
              depth: depthOf(pxW, pyW) + 0.25,
              wx: pxW,
              wy: pyW,
              wz: gZ + 1.2,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                const flutter = Math.sin(view.elapsedSec * 5.2 + tx) * 3.5 * s;
                const pulse = 0.55 + 0.45 * Math.sin(view.elapsedSec * 3.6 + tx);
                ctx.save();
                // Luminous checkpoint aura ring
                ctx.strokeStyle = activated
                  ? `rgba(52, 211, 153, ${0.45 + pulse * 0.4})`
                  : `rgba(251, 191, 36, ${0.45 + pulse * 0.4})`;
                ctx.lineWidth = 2.2 * s;
                ctx.beginPath();
                ctx.ellipse(basePt.x, basePt.y + 1 * s, 16 * s, 7.5 * s, 0, 0, Math.PI * 2);
                ctx.stroke();
                // Stacked red-sandstone expedition cairn
                ctx.fillStyle = '#c2410c';
                ctx.beginPath();
                ctx.ellipse(basePt.x, basePt.y - 2 * s, 10 * s, 4.5 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ea580c';
                ctx.beginPath();
                ctx.ellipse(basePt.x, basePt.y - 7 * s, 7 * s, 3.5 * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Tall expedition flagstaff
                ctx.strokeStyle = '#fde68a';
                ctx.lineWidth = 2.4 * s;
                ctx.beginPath();
                ctx.moveTo(basePt.x, basePt.y - 8 * s);
                ctx.lineTo(basePt.x, basePt.y - 46 * s);
                ctx.stroke();
                // Fluttering golden/emerald pennant flag
                ctx.fillStyle = activated ? '#10b981' : '#f59e0b';
                ctx.beginPath();
                ctx.moveTo(basePt.x, basePt.y - 45 * s);
                ctx.quadraticCurveTo(
                  basePt.x + 12 * s,
                  basePt.y - 43 * s + flutter,
                  basePt.x + 22 * s,
                  basePt.y - 38 * s - flutter * 0.6
                );
                ctx.lineTo(basePt.x, basePt.y - 31 * s);
                ctx.closePath();
                ctx.fill();
                // Lantern finial
                ctx.fillStyle = activated ? '#6ee7b7' : '#fef08a';
                ctx.beginPath();
                ctx.arc(basePt.x, basePt.y - 47 * s, 3.5 * s, 0, Math.PI * 2);
                ctx.fill();
                // Crisp checkpoint name badge
                ctx.font = `700 ${Math.max(10, Math.round(10.5 * s))}px ui-monospace, monospace`;
                ctx.textAlign = 'center';
                ctx.fillStyle = 'rgba(24, 10, 8, 0.78)';
                const tw = this.measureLabelCached(ctx, label) + 10;
                ctx.fillRect(basePt.x - tw * 0.5, basePt.y - 63 * s, tw, 14 * s);
                ctx.fillStyle = activated ? '#6ee7b7' : '#fde68a';
                ctx.fillText(label, basePt.x, basePt.y - 52.5 * s);
                ctx.restore();
                return {
                  minPxX: basePt.x - 36 * s,
                  minPxY: basePt.y - 66 * s,
                  maxPxX: basePt.x + 36 * s,
                  maxPxY: basePt.y + 12 * s,
                };
              },
            });
          } else if (theme === 'canyon' && t === TileType.CanyonAbyss) {
            // Deep Red Canyon valley floor rocks, jagged boulder crags, rubble slabs, bleached skulls & dry desert scrub!
            const h = (Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663)) >>> 0;
            const roll = h % 100;
            const gZ = world.getTerrainElevation(tx, ty);
            const rainWaterZ =
              (view.canyonRainFill ?? 0) > 0.015
                ? world.getCanyonRainWaterLevel(tx, ty, view.canyonRainFill ?? 0)
                : null;
            const pxW = tx + 0.5 + (((h >>> 8) % 9) - 4) * 0.07;
            const pyW = ty + 0.5 + (((h >>> 12) % 9) - 4) * 0.07;

            if (roll < 34) {
              const rockVariant = h % 4;
              const isTallRock = roll < 14;
              const propBaseZ = gZ;
              // Low props submerge once rainwater rises over them; tall jagged boulders still poke through!
              const submergedByRain = rainWaterZ !== null && !isTallRock && rainWaterZ > propBaseZ + 0.65;
              if (!submergedByRain) {
                items.push({
                  depth: depthOf(pxW, pyW) + 0.04,
                  wx: pxW,
                  wy: pyW,
                  wz: propBaseZ + (isTallRock ? 1.0 : 0.35),
                  draw: () => {
                    const pt = proj(pxW, pyW, propBaseZ);
                    const s = tileWPx / 42;
                    ctx.save();
                    if (roll < 14) {
                      // 1. Jagged Red Canyon Rock Spire & Sharp Boulders
                      const scale = (0.85 + (rockVariant * 0.14)) * s;
                      ctx.fillStyle = 'rgba(28, 10, 8, 0.58)';
                      ctx.beginPath();
                      ctx.ellipse(pt.x, pt.y + 3 * scale, 15 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
                      ctx.fill();

                      // Back shaded crag
                      ctx.fillStyle = '#5c1d14';
                      ctx.beginPath();
                      ctx.moveTo(pt.x - 13 * scale, pt.y + 2 * scale);
                      ctx.lineTo(pt.x - 5 * scale, pt.y - 16 * scale);
                      ctx.lineTo(pt.x + 12 * scale, pt.y + 3 * scale);
                      ctx.closePath();
                      ctx.fill();

                      // Sunlit front facet
                      ctx.fillStyle = rockVariant % 2 === 0 ? '#c2410c' : '#b45309';
                      ctx.beginPath();
                      ctx.moveTo(pt.x - 13 * scale, pt.y + 2 * scale);
                      ctx.lineTo(pt.x - 5 * scale, pt.y - 16 * scale);
                      ctx.lineTo(pt.x + 1 * scale, pt.y + 3 * scale);
                      ctx.closePath();
                      ctx.fill();

                      // Companion sharp side spire
                      ctx.fillStyle = '#7c2d12';
                      ctx.beginPath();
                      ctx.moveTo(pt.x + 2 * scale, pt.y + 4 * scale);
                      ctx.lineTo(pt.x + 9 * scale, pt.y - 10 * scale);
                      ctx.lineTo(pt.x + 15 * scale, pt.y + 4 * scale);
                      ctx.closePath();
                      ctx.fill();
                      ctx.fillStyle = '#ea580c';
                      ctx.beginPath();
                      ctx.moveTo(pt.x + 2 * scale, pt.y + 4 * scale);
                      ctx.lineTo(pt.x + 9 * scale, pt.y - 10 * scale);
                      ctx.lineTo(pt.x + 8 * scale, pt.y + 4 * scale);
                      ctx.closePath();
                      ctx.fill();

                      // If rain has pooled in the valley, draw white water foam lapping around the boulder!
                      if (rainWaterZ !== null && rainWaterZ > propBaseZ + 0.1) {
                        const wPt = proj(pxW, pyW, rainWaterZ);
                        ctx.strokeStyle = 'rgba(204, 246, 255, 0.72)';
                        ctx.lineWidth = 1.4 * s;
                        ctx.beginPath();
                        ctx.ellipse(wPt.x, wPt.y, 13 * scale, 5.5 * scale, 0, 0, Math.PI * 2);
                        ctx.stroke();
                      }
                    } else if (roll < 22) {
                      // 2. Fallen Stratified Sandstone Slabs & Gravel Rubble Pile
                      ctx.fillStyle = 'rgba(24, 9, 8, 0.5)';
                      ctx.beginPath();
                      ctx.ellipse(pt.x, pt.y + 2 * s, 12 * s, 5 * s, 0, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.fillStyle = '#9a3412';
                      ctx.beginPath();
                      ctx.ellipse(pt.x - 3 * s, pt.y - 1 * s, 7.5 * s, 4 * s, -0.18, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.fillStyle = '#d97706';
                      ctx.beginPath();
                      ctx.ellipse(pt.x - 4 * s, pt.y - 2.5 * s, 5.5 * s, 2.2 * s, -0.18, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.fillStyle = '#7c2d12';
                      ctx.beginPath();
                      ctx.ellipse(pt.x + 5.5 * s, pt.y + 1 * s, 4.5 * s, 2.8 * s, 0.2, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.fillStyle = '#b45309';
                      ctx.beginPath();
                      ctx.arc(pt.x - 9 * s, pt.y + 2.5 * s, 2 * s, 0, Math.PI * 2);
                      ctx.arc(pt.x + 1 * s, pt.y + 3.5 * s, 1.8 * s, 0, Math.PI * 2);
                      ctx.fill();
                    } else if (roll < 28) {
                      // 3. Dead Gnarled Desert Scrub / Parched Canyon Driftwood & Tumbleweed
                      ctx.strokeStyle = '#78350f';
                      ctx.lineWidth = 2.0 * s;
                      ctx.lineCap = 'round';
                      ctx.beginPath();
                      ctx.moveTo(pt.x - 6 * s, pt.y + 2 * s);
                      ctx.quadraticCurveTo(pt.x - 1 * s, pt.y - 5 * s, pt.x + 7 * s, pt.y - 9 * s);
                      ctx.moveTo(pt.x - 1 * s, pt.y - 2 * s);
                      ctx.lineTo(pt.x - 7 * s, pt.y - 9 * s);
                      ctx.moveTo(pt.x + 2 * s, pt.y - 4 * s);
                      ctx.lineTo(pt.x + 9 * s, pt.y - 3 * s);
                      ctx.stroke();
                      // Dry pale desert twigs
                      ctx.strokeStyle = '#b45309';
                      ctx.lineWidth = 1.2 * s;
                      ctx.beginPath();
                      ctx.arc(pt.x - 4 * s, pt.y - 4 * s, 4.5 * s, 0.2, Math.PI * 1.5);
                      ctx.stroke();
                    } else {
                      // 4. Sun-Bleached Desert Skull & Rib Bones on Canyon Stones
                      ctx.fillStyle = '#7c2d12';
                      ctx.beginPath();
                      ctx.ellipse(pt.x + 4 * s, pt.y + 2 * s, 5.5 * s, 2.8 * s, 0.1, 0, Math.PI * 2);
                      ctx.fill();
                      // Bleached ivory skull cranium & curved horns
                      ctx.fillStyle = '#f5f0dc';
                      ctx.beginPath();
                      ctx.ellipse(pt.x - 2 * s, pt.y - 1 * s, 4.2 * s, 3.0 * s, -0.15, 0, Math.PI * 2);
                      ctx.fill();
                      ctx.strokeStyle = '#e7dec4';
                      ctx.lineWidth = 1.4 * s;
                      ctx.beginPath();
                      ctx.moveTo(pt.x - 5 * s, pt.y - 2.5 * s);
                      ctx.quadraticCurveTo(pt.x - 9 * s, pt.y - 6.5 * s, pt.x - 6 * s, pt.y - 9 * s);
                      ctx.moveTo(pt.x + 0.5 * s, pt.y - 2.5 * s);
                      ctx.quadraticCurveTo(pt.x + 4 * s, pt.y - 6.5 * s, pt.x + 2 * s, pt.y - 9 * s);
                      ctx.stroke();
                      // Eye sockets
                      ctx.fillStyle = '#29140e';
                      ctx.fillRect(pt.x - 4 * s, pt.y - 1.5 * s, 1.4 * s, 1.4 * s);
                      ctx.fillRect(pt.x - 1 * s, pt.y - 1.5 * s, 1.4 * s, 1.4 * s);
                      // Scattered bone fragment
                      ctx.strokeStyle = '#ede5ce';
                      ctx.lineWidth = 1.6 * s;
                      ctx.beginPath();
                      ctx.moveTo(pt.x + 3 * s, pt.y + 1 * s);
                      ctx.lineTo(pt.x + 9 * s, pt.y - 1 * s);
                      ctx.stroke();
                    }
                    ctx.restore();
                    return {
                      minPxX: pt.x - 18 * s,
                      minPxY: pt.y - 22 * s,
                      maxPxX: pt.x + 18 * s,
                      maxPxY: pt.y + 10 * s,
                    };
                  },
                });
              }
            } else if (rainWaterZ !== null && roll % 5 === 0) {
              // Concentric rain ripples across rainwater pooled in the deep canyon gorge (ONLY when raining!)
              items.push({
                depth: depthOf(pxW, pyW) + 0.02,
                wx: pxW,
                wy: pyW,
                wz: rainWaterZ + 0.04,
                draw: () => {
                  const pt = proj(pxW, pyW, rainWaterZ + 0.04);
                  const s = tileWPx / 42;
                  const phase = ((view.elapsedSec * 1.65 + (tx * 0.37 + ty * 0.53)) % 1 + 1) % 1;
                  const rx = (3.5 + phase * 13) * s;
                  const ry = rx * 0.46;
                  const alpha = (1 - phase) * 0.62;
                  ctx.save();
                  ctx.strokeStyle = `rgba(186, 244, 255, ${alpha.toFixed(3)})`;
                  ctx.lineWidth = 1.4 * s;
                  ctx.beginPath();
                  ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
                  ctx.stroke();
                  ctx.restore();
                  return {
                    minPxX: pt.x - rx - 2,
                    minPxY: pt.y - ry - 2,
                    maxPxX: pt.x + rx + 2,
                    maxPxY: pt.y + ry + 2,
                  };
                },
              });
            }
          } else if (theme === 'canyon' && t === TileType.RedRockSlope) {
            const gZ = world.getTerrainElevation(tx, ty);
            const waterZ =
              (view.canyonRainFill ?? 0) > 0.02
                ? world.getCanyonRainWaterLevel(tx, ty, view.canyonRainFill ?? 0)
                : null;
            if (waterZ !== null && ((tx * 3 + ty * 7) & 3) === 0) {
              // Animated concentric raindrop ripples shimmering across pooled rainwater in valley basins!
              const pxW = tx + 0.5;
              const pyW = ty + 0.5;
              items.push({
                depth: depthOf(pxW, pyW) + 0.02,
                wx: pxW,
                wy: pyW,
                wz: waterZ + 0.04,
                skipWallOcclusion: true,
                draw: () => {
                  const pt = proj(pxW, pyW, waterZ + 0.04);
                  const s = tileWPx / 42;
                  const phase = ((view.elapsedSec * 1.65 + (tx * 0.37 + ty * 0.53)) % 1 + 1) % 1;
                  const rx = (3.5 + phase * 14) * s;
                  const ry = rx * 0.46;
                  const alpha = (1 - phase) * 0.65;
                  ctx.save();
                  ctx.strokeStyle = `rgba(186, 244, 255, ${alpha.toFixed(3)})`;
                  ctx.lineWidth = 1.4 * s;
                  ctx.beginPath();
                  ctx.ellipse(pt.x, pt.y, rx, ry, 0, 0, Math.PI * 2);
                  ctx.stroke();
                  ctx.restore();
                  return {
                    minPxX: pt.x - rx - 2,
                    minPxY: pt.y - ry - 2,
                    maxPxX: pt.x + rx + 2,
                    maxPxY: pt.y + ry + 2,
                  };
                },
              });
            } else if (waterZ === null && gZ < 5.4 && (((Math.imul(tx, 37) ^ Math.imul(ty, 73)) >>> 0) % 11 === 0)) {
              // Scattered sandstone pebbles, small boulders & dry twigs inside dry climbable canyon valleys!
              const pxW = tx + 0.5;
              const pyW = ty + 0.5;
              items.push({
                depth: depthOf(pxW, pyW) + 0.03,
                wx: pxW,
                wy: pyW,
                wz: gZ + 0.2,
                draw: () => {
                  const pt = proj(pxW, pyW, gZ);
                  const s = tileWPx / 42;
                  ctx.save();
                  ctx.fillStyle = '#7c2d12';
                  ctx.beginPath();
                  ctx.ellipse(pt.x - 3 * s, pt.y, 5.5 * s, 3.0 * s, -0.15, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = '#c2410c';
                  ctx.beginPath();
                  ctx.ellipse(pt.x - 4 * s, pt.y - 1.2 * s, 4.0 * s, 1.8 * s, -0.15, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.fillStyle = '#9a3412';
                  ctx.beginPath();
                  ctx.ellipse(pt.x + 4.5 * s, pt.y + 1.5 * s, 3.2 * s, 2.0 * s, 0.2, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.restore();
                  return {
                    minPxX: pt.x - 10 * s,
                    minPxY: pt.y - 6 * s,
                    maxPxX: pt.x + 10 * s,
                    maxPxY: pt.y + 6 * s,
                  };
                },
              });
            }
          }
        }
      }

      // 0.06. Luxury Art-Deco Crimson Suspension Bridges (twin gilded towers, parabolic catenary cables,
      //       vertical steel suspender hangers, backstay cliff anchors, and beacon spires)
      for (let bIdx = 0; bIdx < world.canyonBridges.length; bIdx++) {
        const b = world.canyonBridges[bIdx];
        if (Math.hypot(b.centerX - view.camX, b.centerY - view.camY) > 30) continue;
        const deckZ = world.getTerrainElevation(Math.round(b.centerX), Math.round(b.centerY)) + 0.16;
        const isEW = b.orientation === 'ew';
        const hw = b.halfWidth;
        const towerH = b.towerHeight;

        items.push({
          depth: depthOf(b.centerX, b.centerY) + 1.1,
          wx: b.centerX,
          wy: b.centerY,
          wz: deckZ + towerH * 0.5,
          skipWallOcclusion: true,
          draw: () => {
            const s = tileWPx / 42;
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            const drawArtDecoTower = (txW: number, tyW: number) => {
              const pL0 = isEW ? proj(txW, tyW - hw, deckZ) : proj(txW - hw, tyW, deckZ);
              const pR0 = isEW ? proj(txW, tyW + hw, deckZ) : proj(txW + hw, tyW, deckZ);
              const pLTop = isEW ? proj(txW, tyW - hw, deckZ + towerH) : proj(txW - hw, tyW, deckZ + towerH);
              const pRTop = isEW ? proj(txW, tyW + hw, deckZ + towerH) : proj(txW + hw, tyW, deckZ + towerH);
              const pLMid = isEW ? proj(txW, tyW - hw, deckZ + towerH * 0.55) : proj(txW - hw, tyW, deckZ + towerH * 0.55);
              const pRMid = isEW ? proj(txW, tyW + hw, deckZ + towerH * 0.55) : proj(txW + hw, tyW, deckZ + towerH * 0.55);
              const pLHi = isEW ? proj(txW, tyW - hw, deckZ + towerH * 0.84) : proj(txW - hw, tyW, deckZ + towerH * 0.84);
              const pRHi = isEW ? proj(txW, tyW + hw, deckZ + towerH * 0.84) : proj(txW + hw, tyW, deckZ + towerH * 0.84);

              // Stepped Art-Deco crimson-and-gold masonry pedestals
              for (const base of [pL0, pR0]) {
                ctx.fillStyle = '#7f1d1d';
                ctx.fillRect(base.x - 5.2 * s, base.y - 6 * s, 10.4 * s, 7 * s);
                ctx.fillStyle = '#f59e0b';
                ctx.fillRect(base.x - 5.6 * s, base.y - 7.4 * s, 11.2 * s, 1.8 * s);
              }
              // Diagonal steel X-truss cross-bracing between twin piers
              ctx.strokeStyle = 'rgba(185, 28, 28, 0.9)';
              ctx.lineWidth = 2.0 * s;
              ctx.beginPath();
              ctx.moveTo(pLMid.x, pLMid.y);
              ctx.lineTo(pRHi.x, pRHi.y);
              ctx.moveTo(pRMid.x, pRMid.y);
              ctx.lineTo(pLHi.x, pLHi.y);
              ctx.stroke();

              // Gilded Art-Deco portal arch beam & upper crown crossbeam
              ctx.strokeStyle = '#991b1b';
              ctx.lineWidth = 5.4 * s;
              ctx.beginPath();
              ctx.moveTo(pLMid.x, pLMid.y);
              ctx.quadraticCurveTo((pLMid.x + pRMid.x) * 0.5, (pLMid.y + pRMid.y) * 0.5 - 9 * s, pRMid.x, pRMid.y);
              ctx.moveTo(pLHi.x, pLHi.y);
              ctx.lineTo(pRHi.x, pRHi.y);
              ctx.stroke();

              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 1.8 * s;
              ctx.beginPath();
              ctx.moveTo(pLMid.x, pLMid.y - 2 * s);
              ctx.quadraticCurveTo((pLMid.x + pRMid.x) * 0.5, (pLMid.y + pRMid.y) * 0.5 - 11 * s, pRMid.x, pRMid.y - 2 * s);
              ctx.moveTo(pLHi.x, pLHi.y - 2.2 * s);
              ctx.lineTo(pRHi.x, pRHi.y - 2.2 * s);
              ctx.stroke();

              // Twin towering crimson steel piers with golden edge inlays
              for (const [bPt, tPt] of [
                [pL0, pLTop],
                [pR0, pRTop],
              ]) {
                ctx.strokeStyle = '#7f1d1d';
                ctx.lineWidth = 7.4 * s;
                ctx.beginPath();
                ctx.moveTo(bPt.x, bPt.y);
                ctx.lineTo(tPt.x, tPt.y);
                ctx.stroke();

                ctx.strokeStyle = '#dc2626';
                ctx.lineWidth = 4.4 * s;
                ctx.beginPath();
                ctx.moveTo(bPt.x - 0.8 * s, bPt.y);
                ctx.lineTo(tPt.x - 0.8 * s, tPt.y);
                ctx.stroke();

                ctx.strokeStyle = '#fde68a';
                ctx.lineWidth = 1.25 * s;
                ctx.beginPath();
                ctx.moveTo(bPt.x - 2.2 * s, bPt.y - 4 * s);
                ctx.lineTo(tPt.x - 2.2 * s, tPt.y);
                ctx.stroke();

                // Art-Deco gilded finial spire & warm glowing beacon orb
                ctx.strokeStyle = '#f59e0b';
                ctx.lineWidth = 2.4 * s;
                ctx.beginPath();
                ctx.moveTo(tPt.x, tPt.y);
                ctx.lineTo(tPt.x, tPt.y - 12 * s);
                ctx.stroke();

                const pulse = 0.78 + 0.22 * Math.sin(view.elapsedSec * 2.8 + txW);
                const orbGrad = ctx.createRadialGradient(
                  tPt.x,
                  tPt.y - 13 * s,
                  0.6,
                  tPt.x,
                  tPt.y - 13 * s,
                  11 * s
                );
                orbGrad.addColorStop(0, `rgba(254, 249, 195, ${pulse.toFixed(2)})`);
                orbGrad.addColorStop(0.45, `rgba(251, 191, 36, ${(pulse * 0.45).toFixed(2)})`);
                orbGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
                ctx.fillStyle = orbGrad;
                ctx.beginPath();
                ctx.arc(tPt.x, tPt.y - 13 * s, 11 * s, 0, Math.PI * 2);
                ctx.fill();
              }
            };

            const drawSuspensionCableSide = (sideSign: number) => {
              const lateral = sideSign * hw;
              const aX = isEW ? b.towerA.x : b.towerA.x + lateral;
              const aY = isEW ? b.towerA.y + lateral : b.towerA.y;
              const bX = isEW ? b.towerB.x : b.towerB.x + lateral;
              const bY = isEW ? b.towerB.y + lateral : b.towerB.y;
              const ancAX = isEW ? b.start - 1.2 : b.towerA.x + lateral;
              const ancAY = isEW ? b.towerA.y + lateral : b.start - 1.2;
              const ancBX = isEW ? b.end + 1.2 : b.towerB.x + lateral;
              const ancBY = isEW ? b.towerB.y + lateral : b.end + 1.2;

              // 1. Vertical steel suspender hanger cables dropping from parabolic main catenary to deck
              const hangerCount = 11;
              ctx.strokeStyle = 'rgba(254, 215, 170, 0.72)';
              ctx.lineWidth = 1.15 * s;
              ctx.beginPath();
              for (let k = 1; k < hangerCount; k++) {
                const u = k / hangerCount;
                const wxH = aX + (bX - aX) * u;
                const wyH = aY + (bY - aY) * u;
                const sag = 4 * u * (1 - u);
                const cableZ = deckZ + towerH - sag * (towerH - 1.15);
                const topH = proj(wxH, wyH, cableZ);
                const botH = proj(wxH, wyH, deckZ + 0.45);
                ctx.moveTo(topH.x, topH.y);
                ctx.lineTo(botH.x, botH.y);
              }
              ctx.stroke();

              // 2. Main parabolic suspension cable + cliff anchor backstays (crimson steel core + golden specular)
              const segs = 16;
              const drawPath = (color: string, width: number, yOff: number) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = width;
                ctx.beginPath();
                const pAncA = proj(ancAX, ancAY, deckZ + 0.2);
                const pTopA = proj(aX, aY, deckZ + towerH);
                const pTopB = proj(bX, bY, deckZ + towerH);
                const pAncB = proj(ancBX, ancBY, deckZ + 0.2);
                ctx.moveTo(pAncA.x, pAncA.y + yOff);
                ctx.lineTo(pTopA.x, pTopA.y + yOff);
                for (let k = 1; k <= segs; k++) {
                  const u = k / segs;
                  const wxC = aX + (bX - aX) * u;
                  const wyC = aY + (bY - aY) * u;
                  const sag = 4 * u * (1 - u);
                  const cz = deckZ + towerH - sag * (towerH - 1.15);
                  const pt = proj(wxC, wyC, cz);
                  ctx.lineTo(pt.x, pt.y + yOff);
                }
                ctx.lineTo(pAncB.x, pAncB.y + yOff);
                ctx.stroke();
                // Gilded anchor saddle caps
                void pTopB;
              };
              drawPath('#7f1d1d', 4.0 * s, 0);
              drawPath('#ef4444', 2.2 * s, -0.5 * s);
              drawPath('rgba(253, 224, 71, 0.78)', 0.95 * s, -1.2 * s);
            };

            // Golden centerline runner inlaid down the luxury bridge deck
            const deckStart = isEW ? proj(b.start, b.centerY + 0.5, deckZ + 0.05) : proj(b.centerX + 0.5, b.start, deckZ + 0.05);
            const deckEnd = isEW ? proj(b.end, b.centerY + 0.5, deckZ + 0.05) : proj(b.centerX + 0.5, b.end, deckZ + 0.05);
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.42)';
            ctx.lineWidth = 2.0 * s;
            ctx.setLineDash([5 * s, 5 * s]);
            ctx.beginPath();
            ctx.moveTo(deckStart.x, deckStart.y);
            ctx.lineTo(deckEnd.x, deckEnd.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Back suspension cable -> Twin Art-Deco Towers -> Front suspension cable
            drawSuspensionCableSide(-1);
            drawArtDecoTower(b.towerA.x, b.towerA.y);
            drawArtDecoTower(b.towerB.x, b.towerB.y);
            drawSuspensionCableSide(1);

            ctx.restore();
            const pA = proj(b.towerA.x, b.towerA.y, deckZ + towerH);
            const pB = proj(b.towerB.x, b.towerB.y, deckZ + towerH);
            const pBase = proj(b.centerX, b.centerY, deckZ);
            return {
              minPxX: Math.min(pA.x, pB.x, pBase.x) - 180 * s,
              minPxY: Math.min(pA.y, pB.y, pBase.y) - 40 * s,
              maxPxX: Math.max(pA.x, pB.x, pBase.x) + 180 * s,
              maxPxY: Math.max(pA.y, pB.y, pBase.y) + 80 * s,
            };
          },
        });
      }
    }

    // 0.07. Mount Fuji Ancient Forest: 4-Scale Trees (small/medium/big/huge) & Walkable Forest Bushes!
    if (theme === 'fuji') {
      const scanR = 17;
      const cx0 = Math.floor(view.camX);
      const cy0 = Math.floor(view.camY);
      const fujiAtmo25 = getFujiAltitudeAtmosphere(view.playerZ);
      const inHighSnowOrFog = fujiAtmo25.zone === 'whiteout';
      const fujiWeatherStyle25 = getFujiTreeWeatherStyle(
        view.weather,
        view.weatherIntensity,
        view.snowBuildup ?? 0,
        view.season ?? 'spring'
      );

      for (let ty = cy0 - scanR; ty <= cy0 + scanR; ty++) {
        for (let tx = cx0 - scanR; tx <= cx0 + scanR; tx++) {
          const t = getTile(tx, ty);
          if (t === TileType.FujiTree) {
            const gZ = world.getTerrainElevation(tx, ty);
            // Inside high-altitude whiteout zone, hide lower-valley trees far down slope
            if (inHighSnowOrFog && view.playerZ - gZ > 8.5) continue;
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const { variant } = world.getBiomeAndVariant(tx, ty);
            const tier = getFujiTreeSizeTier(variant);
            const isSacred = tier === 'sacred';
            const spec = FUJI_TREE_SPECS[tier];
            const scaleMul =
              isSacred ? 3.0 : tier === 'small' ? 0.56 : tier === 'medium' ? 0.92 : tier === 'big' ? 1.38 : 1.94;
            const sway = Math.sin(view.elapsedSec * 1.45 + tx * 0.5 + ty * 0.7) * (isSacred ? 1.2 : 1.8 * scaleMul);
            const snowCapAlpha = Math.max(gZ >= FUJI_TIMBERLINE_Z - 8 ? 0.9 : 0, fujiWeatherStyle25.snowCapAlpha);

            items.push({
              depth: depthOf(pxW, pyW) + 0.08,
              wx: pxW,
              wy: pyW,
              wz: gZ + spec.heightScale3D * 0.55,
              skipWallOcclusion: true,
              draw: () => {
                const basePt = proj(pxW, pyW, gZ);
                const s = (tileWPx / 42) * scaleMul;
                const trunkH = ((isSacred ? 30 : 22) + (fujiWeatherStyle25.branchVisibility > 0.35 ? 26 : 0)) * s;
                const tiersCount = isSacred ? 6 : tier === 'small' ? 3 : tier === 'medium' ? 4 : 5;
                ctx.save();
                // Sacred golden shrine glow aura beneath and around 1,000-year-old Shinboku cedar
                if (isSacred) {
                  const aura = ctx.createRadialGradient(
                    basePt.x,
                    basePt.y - 36 * s,
                    6 * s,
                    basePt.x,
                    basePt.y - 36 * s,
                    64 * s
                  );
                  aura.addColorStop(0, 'rgba(255, 224, 130, 0.28)');
                  aura.addColorStop(0.55, 'rgba(250, 204, 92, 0.10)');
                  aura.addColorStop(1, 'rgba(250, 204, 92, 0)');
                  ctx.fillStyle = aura;
                  ctx.beginPath();
                  ctx.arc(basePt.x, basePt.y - 36 * s, 64 * s, 0, Math.PI * 2);
                  ctx.fill();
                }
                // Forest shadow
                ctx.fillStyle = isSacred ? 'rgba(6, 18, 10, 0.44)' : 'rgba(6, 20, 12, 0.34)';
                ctx.beginPath();
                ctx.ellipse(basePt.x + 3 * s, basePt.y + 2 * s, (isSacred ? 18 : 10 + 5 * fujiWeatherStyle25.foliageDensity) * s, (isSacred ? 8.8 : 6.2) * s, 0, 0, Math.PI * 2);
                ctx.fill();
                // Weather-tinted cedar trunk (massive flared buttressed roots on 1,000-year-old sacred tree)
                const tw = isSacred ? 7.2 * s : tier === 'huge' ? 4.4 * s : 3.0 * s;
                ctx.fillStyle = fujiWeatherStyle25.barkHex;
                if (isSacred) {
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - tw * 1.48, basePt.y + 3 * s);
                  ctx.quadraticCurveTo(basePt.x - tw * 1.05, basePt.y - trunkH * 0.4, basePt.x - tw * 0.85, basePt.y - trunkH);
                  ctx.lineTo(basePt.x + tw * 0.85, basePt.y - trunkH);
                  ctx.quadraticCurveTo(basePt.x + tw * 1.05, basePt.y - trunkH * 0.4, basePt.x + tw * 1.48, basePt.y + 3 * s);
                  ctx.closePath();
                  ctx.fill();
                  // Bark ridge texture lines
                  ctx.strokeStyle = 'rgba(42, 24, 14, 0.45)';
                  ctx.lineWidth = Math.max(1.2, 1.3 * s);
                  for (let bi = -2; bi <= 2; bi++) {
                    ctx.beginPath();
                    ctx.moveTo(basePt.x + bi * tw * 0.42, basePt.y + 2 * s);
                    ctx.lineTo(basePt.x + bi * tw * 0.28, basePt.y - trunkH * 0.92);
                    ctx.stroke();
                  }
                  // Sacred golden braided shimenawa rope + white shide paper zigzags
                  const ropeY = basePt.y - trunkH * 0.48;
                  ctx.strokeStyle = '#facc15';
                  ctx.lineWidth = Math.max(2.5, 2.8 * s);
                  ctx.beginPath();
                  ctx.moveTo(basePt.x - tw * 1.12, ropeY);
                  ctx.quadraticCurveTo(basePt.x, ropeY + 3.2 * s, basePt.x + tw * 1.12, ropeY);
                  ctx.stroke();
                  ctx.fillStyle = '#fafaf5';
                  for (let zi = -1.5; zi <= 1.5; zi += 1) {
                    const zx = basePt.x + zi * tw * 0.56;
                    ctx.beginPath();
                    ctx.moveTo(zx - 1.4 * s, ropeY + 1.8 * s);
                    ctx.lineTo(zx + 1.6 * s, ropeY + 5.2 * s);
                    ctx.lineTo(zx - 0.8 * s, ropeY + 8.0 * s);
                    ctx.lineTo(zx + 1.8 * s, ropeY + 11.4 * s);
                    ctx.lineTo(zx - 0.2 * s, ropeY + 11.4 * s);
                    ctx.lineTo(zx - 2.2 * s, ropeY + 8.0 * s);
                    ctx.lineTo(zx + 0.2 * s, ropeY + 5.2 * s);
                    ctx.lineTo(zx - 2.4 * s, ropeY + 1.8 * s);
                    ctx.closePath();
                    ctx.fill();
                  }
                } else {
                  ctx.fillRect(basePt.x - tw, basePt.y - trunkH, tw * 2, trunkH + 2 * s);
                }
                // Upper spine trunk & side skeleton limbs visibly revealed when rain/fog/snow thins the leaves!
                if (fujiWeatherStyle25.branchVisibility > 0.14) {
                  const fullSpineH = (20 + tiersCount * 18 + 8) * s;
                  ctx.strokeStyle = fujiWeatherStyle25.barkHex;
                  ctx.lineWidth = Math.max(1.4, tw * 0.85);
                  ctx.beginPath();
                  ctx.moveTo(basePt.x, basePt.y - 12 * s);
                  ctx.lineTo(basePt.x + sway * 0.55, basePt.y - fullSpineH);
                  ctx.stroke();
                  ctx.lineWidth = Math.max(1.0, 1.8 * s);
                  for (let ti = 0; ti < tiersCount; ti++) {
                    const frac = ti / Math.max(1, tiersCount - 1);
                    const yOff = (18 + ti * 18) * s;
                    const limbW = (20 - frac * 11) * s;
                    ctx.beginPath();
                    ctx.moveTo(basePt.x + sway * frac * 0.4, basePt.y - yOff - 8 * s);
                    ctx.lineTo(basePt.x - limbW, basePt.y - yOff + 2 * s);
                    ctx.moveTo(basePt.x + sway * frac * 0.4, basePt.y - yOff - 8 * s);
                    ctx.lineTo(basePt.x + limbW, basePt.y - yOff + 2 * s);
                    ctx.stroke();
                  }
                }
                // Draw each tier's individual leaf cluster fronds scaled by foliageDensity!
                for (let ti = 0; ti < tiersCount; ti++) {
                  const frac = ti / Math.max(1, tiersCount - 1);
                  const yOff = ((isSacred ? 22 : 16) + ti * (isSacred ? 15 : 18)) * s;
                  const boughW = ((isSacred ? 28 : 24) - frac * 13) * s;
                  const boughH = (26 - frac * 4) * s;
                  const tipX = basePt.x + sway * (0.25 + frac * 0.75);
                  const tipY = basePt.y - yOff - boughH;
                  const maxFronds = isSacred ? 9 : tier === 'huge' ? 7 : 5;
                  const activeFronds = Math.max(
                    1,
                    Math.round(maxFronds * fujiWeatherStyle25.foliageDensity)
                  );
                  for (let fi = 0; fi < activeFronds; fi++) {
                    const uF = activeFronds === 1 ? 0.5 : fi / (activeFronds - 1);
                    const offsetW = (uF - 0.5) * boughW * 1.45;
                    const frondW = (boughW * 0.46) * (0.68 + 0.34 * fujiWeatherStyle25.foliageDensity);
                    const frondH = boughH * (0.62 + 0.38 * fujiWeatherStyle25.foliageDensity);
                    ctx.fillStyle = fi % 2 === 0 ? fujiWeatherStyle25.leafPrimaryHex : fujiWeatherStyle25.leafShadowHex;
                    ctx.beginPath();
                    ctx.moveTo(tipX + offsetW * 0.32, tipY + (1 - Math.abs(uF - 0.5) * 2) * 2 * s);
                    ctx.lineTo(basePt.x + offsetW - frondW * 0.55, basePt.y - yOff + 2 * s);
                    ctx.lineTo(basePt.x + offsetW + frondW * 0.55, basePt.y - yOff - 1 * s + frondH * 0.12);
                    ctx.closePath();
                    ctx.fill();
                  }
                  if (fujiWeatherStyle25.foliageDensity > 0.36) {
                    ctx.fillStyle = fujiWeatherStyle25.leafHighlightHex;
                    ctx.globalAlpha = 0.55 + 0.45 * fujiWeatherStyle25.foliageDensity;
                    ctx.beginPath();
                    ctx.moveTo(tipX, tipY);
                    ctx.lineTo(basePt.x - boughW * 0.48 * fujiWeatherStyle25.foliageDensity, basePt.y - yOff - boughH * 0.36);
                    ctx.lineTo(basePt.x + boughW * 0.48 * fujiWeatherStyle25.foliageDensity, basePt.y - yOff - boughH * 0.36);
                    ctx.closePath();
                    ctx.fill();
                    ctx.globalAlpha = 1;
                  }
                  if (snowCapAlpha > 0.12) {
                    ctx.save();
                    ctx.globalAlpha = snowCapAlpha;
                    ctx.fillStyle = '#e8f4ff';
                    ctx.beginPath();
                    ctx.moveTo(tipX, tipY - 0.8 * s);
                    ctx.lineTo(basePt.x - boughW * 0.58, basePt.y - yOff - boughH * 0.42);
                    ctx.lineTo(basePt.x + boughW * 0.58, basePt.y - yOff - boughH * 0.42);
                    ctx.closePath();
                    ctx.fill();
                    ctx.restore();
                  }
                }
                // Floating golden spirit motes around sacred tree crown
                if (isSacred) {
                  ctx.fillStyle = '#fef08a';
                  for (let mi = 0; mi < 8; mi++) {
                    const ang = view.elapsedSec * 0.55 + mi * 0.785;
                    const mx = basePt.x + Math.cos(ang) * (18 + (mi % 3) * 7) * s;
                    const my = basePt.y - (26 + ((mi * 13 + view.elapsedSec * 6) % 72)) * s;
                    ctx.globalAlpha = 0.45 + 0.45 * Math.sin(view.elapsedSec * 2.8 + mi * 1.9);
                    ctx.beginPath();
                    ctx.arc(mx, my, 1.55 * s, 0, Math.PI * 2);
                    ctx.fill();
                  }
                  ctx.globalAlpha = 1;
                }
                ctx.restore();
                const treeH = (20 + tiersCount * 18 + 28) * s;
                return {
                  minPxX: basePt.x - (isSacred ? 42 : 28) * s,
                  minPxY: basePt.y - treeH - 8 * s,
                  maxPxX: basePt.x + (isSacred ? 42 : 28) * s,
                  maxPxY: basePt.y + 10 * s,
                };
              },
            });
          } else if (t === TileType.ForestBush) {
            const gZ = world.getTerrainElevation(tx, ty);
            const pxW = tx + 0.5;
            const pyW = ty + 0.5;
            const { variant } = world.getBiomeAndVariant(tx, ty);
            const bushState = view.bushDisturbances?.get(bushTileKey(tx, ty));
            const openAmt = bushState?.openAmount ?? 0;
            const crushAmt = bushState?.crushed ?? 0;
            const windSway = Math.sin(view.elapsedSec * 2.1 + tx * 0.8 + ty * 0.6) * 1.6;
            const bladeCount = 30;
            const frostTips = fujiWeatherStyle25.snowCapAlpha > 0.25 && crushAmt < 0.52;

            items.push({
              depth: depthOf(pxW, pyW) + 0.04,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.35,
              draw: () => {
                const pt = proj(pxW, pyW, gZ);
                const s = tileWPx / 42;
                ctx.save();
                // Fuller woodland base shadow under lush medium-thin tuft
                ctx.fillStyle = 'rgba(6, 22, 12, 0.32)';
                ctx.beginPath();
                ctx.ellipse(pt.x, pt.y + 1.5 * s, (21 + openAmt * 7) * s, 6.0 * s, 0, 0, Math.PI * 2);
                ctx.fill();

                const trampled = crushAmt > 0.52;
                const backHex = trampled ? '#463d24' : fujiWeatherStyle25.leafShadowHex;
                const frontHex = trampled ? '#625634' : fujiWeatherStyle25.bushBaseHex;
                const tipHex = frostTips
                  ? '#eef6ff'
                  : trampled
                    ? '#8d7a4a'
                    : fujiWeatherStyle25.bushTipHex;

                ctx.lineCap = 'round';
                // Two overlapping depth passes: back darker shorter blades, then front brighter medium-thin blades
                for (let pass = 0; pass < 2; pass++) {
                  const isFront = pass === 1;
                  for (let si = pass; si < bladeCount; si += 2) {
                    const seed = ((si * 43 + variant * 17 + pass * 11) >>> 0) % 29;
                    const uNorm = si / (bladeCount - 1) - 0.5;
                    const side = uNorm < 0 ? -1 : 1;
                    const depthJitterY = (isFront ? 2.4 : -2.6) * s + ((seed % 5) - 2) * 0.9 * s;
                    const rootX = pt.x + uNorm * 40 * s + ((seed % 3) - 1) * 1.1 * s;
                    const rootY = pt.y + depthJitterY;
                    const baseH = (isFront ? 14.8 : 11.4) * s + (seed / 29) * 6.8 * s;
                    const h = baseH * (1 - crushAmt * 0.72);
                    const fanCurve = side * (3.5 + Math.abs(uNorm) * 13) * s;
                    const partX = side * openAmt * (11 + (0.5 - Math.abs(uNorm)) * 18) * s;
                    const crushX = side * crushAmt * (12 + (seed % 4) * 2.2) * s;
                    const swayPx = windSway * (isFront ? 1.1 : 0.65) * s * (1 - crushAmt * 0.78);
                    const totalDx = fanCurve + partX + crushX + swayPx;
                    const tipX = rootX + totalDx;
                    const tipY = rootY - h;

                    // Medium-thin tapered blade stem (1.75px–2.5px scaled) — lush, visible & natural!
                    ctx.strokeStyle = isFront ? frontHex : backHex;
                    ctx.lineWidth = Math.max(1.5, (isFront ? 2.35 : 1.85) * s);
                    ctx.beginPath();
                    ctx.moveTo(rootX, rootY);
                    ctx.quadraticCurveTo(
                      rootX + totalDx * 0.28,
                      rootY - h * 0.68,
                      tipX,
                      tipY
                    );
                    ctx.stroke();

                    // Tapered lighter / snow-frosted tip
                    if (isFront || (frostTips && seed % 2 === 0)) {
                      ctx.strokeStyle = tipHex;
                      ctx.lineWidth = Math.max(1.1, 1.38 * s);
                      ctx.beginPath();
                      ctx.moveTo(
                        rootX + totalDx * 0.66,
                        rootY - h * 0.72
                      );
                      ctx.lineTo(tipX, tipY);
                      ctx.stroke();
                    }
                  }
                }
                ctx.restore();
                return {
                  minPxX: pt.x - 30 * s,
                  minPxY: pt.y - 26 * s,
                  maxPxX: pt.x + 30 * s,
                  maxPxY: pt.y + 10 * s,
                };
              },
            });
          }
        }
      }
    }

    // 0.06. Crisp Depth-Sorted 2.5D ASCII Sakura Trees, Bamboo Groves, Stone Lanterns/Braziers & Chests
    // (strictly occluded behind closer walls via vertical-Z interpolation and dimmed by distance fog)
    {
      const scanR = 17;
      const cx0 = Math.floor(view.camX);
      const cy0 = Math.floor(view.camY);
      const propSeason: SeasonType = view.season ?? 'spring';
      const propSnow = Math.max(0, Math.min(1, view.snowBuildup ?? 0));
      const propWeatherMods = getWeatherModifiers(
        view.weather,
        view.weatherIntensity,
        view.lightningFlash
      );
      const propIsFujiWhiteout =
        isFujiOverlay && getFujiAltitudeAtmosphere(view.playerZ).zone === 'whiteout';
      const propIsLabyrinth = theme === 'labyrinth';
      const propVisRange = propIsFujiWhiteout
        ? 7.2
        : propIsLabyrinth
          ? 10.6
          : 17.5 * propWeatherMods.visibilityScale;
      const propCullDist = Math.min(17.5, propVisRange * 1.06);
      const propScale = tileWPx / 42;
      const fogRgb: [number, number, number] = propIsFujiWhiteout
        ? [206, 218, 228]
        : [10, 18, 26];

      for (let ty = cy0 - scanR; ty <= cy0 + scanR; ty++) {
        for (let tx = cx0 - scanR; tx <= cx0 + scanR; tx++) {
          const t = getTile(tx, ty);
          if (
            t !== TileType.SakuraTree &&
            t !== TileType.Bamboo &&
            t !== TileType.Chest &&
            t !== TileType.Lantern &&
            t !== TileType.Brazier
          ) {
            continue;
          }
          const pxW = tx + 0.5;
          const pyW = ty + 0.5;
          const distFromCam = Math.hypot(pxW - view.camX, pyW - view.camY);
          if (distFromCam > propCullDist) continue;
          const distAtten = Math.max(
            propIsLabyrinth ? 0.06 : propIsFujiWhiteout ? 0.14 : 0.24,
            Math.min(
              1.0,
              1.08 -
                (distFromCam / propVisRange) *
                  (propIsLabyrinth ? 1.04 : propIsFujiWhiteout ? 0.92 : 0.68)
            )
          );
          const elevInfo = getTileElevationInfo(t, tx, ty, getTile, getBaseElev);
          const gZ = elevInfo.groundZ;
          const seed = (((tx * 73856093) ^ (ty * 19349663)) >>> 0);
          if (t === TileType.SakuraTree) {
            const basePtPre = proj(pxW, pyW, gZ);
            items.push({
              depth: depthOf(pxW, pyW) + 0.08,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.5,
              propOcclusion: {
                topPxY: basePtPre.y - 78 * propScale,
                botPxY: basePtPre.y,
                topZ: gZ + 2.15,
                botZ: gZ,
              },
              draw: () => {
                this.drawCrispSakuraTree25D(
                  ctx,
                  basePtPre,
                  propScale,
                  theme,
                  propSeason,
                  propSnow,
                  seed,
                  view.elapsedSec,
                  distAtten,
                  fogRgb
                );
                return {
                  minPxX: basePtPre.x - 46 * propScale,
                  minPxY: basePtPre.y - 86 * propScale,
                  maxPxX: basePtPre.x + 46 * propScale,
                  maxPxY: basePtPre.y + 14 * propScale,
                };
              },
            });
          } else if (t === TileType.Bamboo) {
            const basePtPre = proj(pxW, pyW, gZ);
            items.push({
              depth: depthOf(pxW, pyW) + 0.07,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.5,
              propOcclusion: {
                topPxY: basePtPre.y - 92 * propScale,
                botPxY: basePtPre.y,
                topZ: gZ + 2.35,
                botZ: gZ,
              },
              draw: () => {
                this.drawCrispBambooGrove25D(
                  ctx,
                  basePtPre,
                  propScale,
                  propSeason,
                  propSnow,
                  seed,
                  view.elapsedSec,
                  distAtten,
                  fogRgb
                );
                return {
                  minPxX: basePtPre.x - 44 * propScale,
                  minPxY: basePtPre.y - 98 * propScale,
                  maxPxX: basePtPre.x + 44 * propScale,
                  maxPxY: basePtPre.y + 12 * propScale,
                };
              },
            });
          } else if (t === TileType.Lantern || t === TileType.Brazier) {
            const basePtPre = proj(pxW, pyW, gZ);
            const isBrazier = t === TileType.Brazier;
            items.push({
              depth: depthOf(pxW, pyW) + 0.12,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.35,
              propOcclusion: {
                topPxY: basePtPre.y - (isBrazier ? 44 : 68) * propScale,
                botPxY: basePtPre.y,
                topZ: gZ + (isBrazier ? 1.25 : 1.95),
                botZ: gZ,
              },
              draw: () => {
                this.drawCrispAsciiLantern25D(
                  ctx,
                  basePtPre,
                  propScale,
                  isBrazier,
                  propSnow,
                  seed,
                  view.elapsedSec,
                  distAtten,
                  fogRgb
                );
                return {
                  minPxX: basePtPre.x - 32 * propScale,
                  minPxY: basePtPre.y - (isBrazier ? 52 : 76) * propScale,
                  maxPxX: basePtPre.x + 32 * propScale,
                  maxPxY: basePtPre.y + 14 * propScale,
                };
              },
            });
          } else {
            const ctrPre = proj(pxW, pyW, gZ);
            items.push({
              depth: depthOf(pxW, pyW) + 0.14,
              wx: pxW,
              wy: pyW,
              wz: gZ + 0.15,
              draw: () => {
                this.drawCrispChest25D(
                  ctx,
                  pxW,
                  pyW,
                  gZ,
                  proj,
                  propScale,
                  view.elapsedSec,
                  distAtten,
                  fogRgb
                );
                return {
                  minPxX: ctrPre.x - 34 * propScale,
                  minPxY: ctrPre.y - 46 * propScale,
                  maxPxX: ctrPre.x + 34 * propScale,
                  maxPxY: ctrPre.y + 14 * propScale,
                };
              },
            });
          }
        }
      }
    }

    // 0.08. Rare Passive Wildlife (Canyon Cougar/Condor/Bat, Sanctuary Cranes/Deer/Butterflies, Fuji Rabbits/Raccoons/Squirrels/Birds/River Fish)
    for (let i = 0; i < wildlife.length; i++) {
      const w = wildlife[i];
      if (Math.hypot(w.x - view.camX, w.y - view.camY) > 22) continue;
      items.push({
        depth: depthOf(w.x, w.y) + (w.kind === 'wild-cat' ? 0.05 : 0.45),
        wx: w.x,
        wy: w.y,
        wz: w.z,
        skipWallOcclusion: w.kind !== 'wild-cat',
        draw: () => {
          const s = tileWPx / 42;
          const pt = proj(w.x, w.y, w.z);
          const gZ = getBaseElev ? getBaseElev(Math.floor(w.x), Math.floor(w.y)) : w.z;
          const groundPt = proj(w.x, w.y, gZ);
          drawCrispWildlife25D(ctx, w, pt.x, pt.y, groundPt.y, view.elapsedSec, s);
          const pad = (w.kind === 'giant-bird' ? 28 : 20) * s;
          return {
            minPxX: pt.x - pad,
            minPxY: Math.min(pt.y, groundPt.y) - pad,
            maxPxX: pt.x + pad,
            maxPxY: Math.max(pt.y, groundPt.y) + 12 * s,
          };
        },
      });
    }

    // 0. Huge Iconic Country-Matched Tourist Monuments (massive exterior roofs outside; RPG cutaway sanctum inside!)
    for (let i = 0; i < world.monuments.length; i++) {
      const m = world.monuments[i];
      if (Math.hypot(m.x + 0.5 - view.camX, m.y + 0.5 - view.camY) > 30) continue;
      const gZ = getTileElevationInfo(TileType.MonumentCore, m.x, m.y, getTile, getBaseElev).groundZ;
      const insideInterior = isPointInsideMonumentInterior(view.playerX, view.playerY, m);
      items.push({
        depth: insideInterior ? depthOf(m.x, m.y) - 0.15 : depthOf(m.x, m.y) + 0.6,
        wx: m.x + 0.5,
        wy: m.y + 0.5,
        wz: insideInterior ? gZ + 0.4 : gZ + 3.2,
        skipWallOcclusion: true,
        draw: () =>
          this.drawGrandMonument25D(
            ctx,
            m,
            proj,
            gZ,
            tileWPx,
            view.elapsedSec,
            insideInterior
          ),
      });
    }

    // 1. Enemies
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (Math.hypot(e.x - view.camX, e.y - view.camY) > 19) continue;
      const gZ = getTileElevationInfo(getTile(e.x, e.y), e.x, e.y, getTile, getBaseElev).groundZ;
      const hoverZ =
        e.archetype === 'yurei' || e.archetype === 'tengu' || e.archetype === 'yuki-onna'
          ? 0.25 + Math.sin(view.elapsedSec * 4 + e.id) * 0.1
          : 0;
      items.push({
        depth: depthOf(e.x, e.y),
        wx: e.x,
        wy: e.y,
        wz: gZ + hoverZ,
        draw: () => this.drawCrispEnemy(ctx, e, proj, gZ, hoverZ, tileWPx, view.elapsedSec),
      });
    }

    // 2. River Crocodiles (with dramatic parabolic leap height!)
    for (let i = 0; i < crocodiles.length; i++) {
      const c = crocodiles[i];
      if (Math.hypot(c.x - view.camX, c.y - view.camY) > 19) continue;
      const leapZ = c.state === 'leap' ? Math.sin(c.leapProgress * Math.PI) * 1.45 : 0;
      items.push({
        depth: depthOf(c.x, c.y),
        wx: c.x,
        wy: c.y,
        wz: -0.18 + leapZ,
        draw: () => this.drawCrispCrocodile(ctx, c, proj, leapZ, tileWPx, view.elapsedSec),
      });
    }

    // 3. Samurai Player Hero (highest fidelity selective crisp foreground character — replaced by valley death sequence when falling/drowning!)
    if (view.showHero && !view.valleyDeath) {
      items.push({
        depth: depthOf(view.playerX, view.playerY),
        wx: view.playerX,
        wy: view.playerY,
        wz: view.playerZ,
        isHero: true,
        draw: () => this.drawCrispSamuraiHero(ctx, view, proj, tileWPx, heightScalePx),
      });
    } else if (view.valleyDeath) {
      const vd = view.valleyDeath;
      items.push({
        depth: depthOf(vd.x, vd.y) + 0.35,
        wx: vd.x,
        wy: vd.y,
        wz: vd.currentZ,
        skipWallOcclusion: true,
        draw: () => this.drawValleyDeathEntity25D(ctx, vd, proj, tileWPx, view.elapsedSec),
      });
    }

    // 4. Active Projectiles (crisp glowing orbs & piercing Iaijutsu Blade Waves)
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.active) continue;
      const pdx = p.x - view.camX;
      const pdy = p.y - view.camY;
      if (pdx * pdx + pdy * pdy > 400) continue;
      const gZ = getTileElevationInfo(getTile(p.x, p.y), p.x, p.y, getTile, getBaseElev).groundZ;
      const airZ = gZ + 0.58;
      items.push({
        depth: depthOf(p.x, p.y) + 0.15,
        wx: p.x,
        wy: p.y,
        wz: airZ,
        draw: () => this.drawCrispProjectile(ctx, p, proj, gZ, airZ, tileWPx, view.elapsedSec),
      });
    }

    items.sort((a, b) => a.depth - b.depth);

    const offCanvas = terminal.getOffscreenCanvas();

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const bounds = item.draw();

      // Exact Elevation-Interpolated Ground & Cliff Occlusion for Waterfalls (prevents bleeding over foreground ground!)
      if (offCanvas && item.waterfallOcclusion) {
        this.applyWaterfallTerrainOcclusion(
          ctx,
          offCanvas,
          terminal,
          canvasW,
          canvasH,
          bounds.minPxX,
          bounds.minPxY,
          bounds.maxPxX,
          bounds.maxPxY,
          item.depth,
          item.waterfallOcclusion.topPxY,
          item.waterfallOcclusion.botPxY,
          item.waterfallOcclusion.topZ,
          item.waterfallOcclusion.botZ
        );
      } else if (offCanvas && item.propOcclusion) {
        // Vertical-Z wall occlusion for tall props (Sakura trees & Bamboo groves) so walls strictly cover them
        this.applyPropTerrainOcclusion(
          ctx,
          offCanvas,
          terminal,
          canvasW,
          canvasH,
          bounds.minPxX,
          bounds.minPxY,
          bounds.maxPxX,
          bounds.maxPxY,
          item.depth,
          item.propOcclusion.topPxY,
          item.propOcclusion.botPxY,
          item.propOcclusion.topZ,
          item.propOcclusion.botZ
        );
      } else if (offCanvas && !item.skipWallOcclusion) {
        // Height-Based Wall Occlusion: re-blit any closer taller ASCII wall cells cleanly over this entity
        const occludedCells = this.applyWallOcclusionOverRect(
          ctx,
          offCanvas,
          terminal,
          canvasW,
          canvasH,
          bounds.minPxX,
          bounds.minPxY,
          bounds.maxPxX,
          bounds.maxPxY,
          item.depth,
          item.wz
        );
        if (item.isHero && occludedCells > 0) {
          this.drawHeroOcclusionSilhouette(ctx, view, proj, tileWPx);
        }
      }
    }

    // Subtle diegetic orbiting compass halo around the hero during smooth 2.5D camera rotations
    if (view.showHero && view.isoRotating && view.isoRotating > 0.02) {
      this.drawIsoOrbitCompassRing(ctx, view, proj, tileWPx, view.isoRotating);
    }

    // 5. Expanding Enemy Death Shockwave Rings (archetype-colored impact bursts on the isometric plane)
    if (battleDecals && battleDecals.burstRings.length > 0) {
      ctx.save();
      for (let i = 0; i < battleDecals.burstRings.length; i++) {
        const ring = battleDecals.burstRings[i];
        const prog = ring.age / Math.max(0.01, ring.maxAge);
        const fade = Math.max(0, 1 - prog);
        const center = proj(ring.x, ring.y, ring.z + 0.12);
        const rx = ring.maxRadius * tileWPx * (0.15 + Math.pow(prog, 0.65) * 0.95);
        const ry = rx * 0.5;
        const [pr, pg, pb] = ring.primaryRgb;
        const [ar, ag, ab] = ring.accentRgb;

        ctx.strokeStyle = `rgba(${pr},${pg},${pb},${(fade * 0.92).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, (1 - prog) * 4.2);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner flash burst core on initial kill impact
        if (prog < 0.35) {
          const coreAlpha = (1 - prog / 0.35) * 0.45;
          ctx.fillStyle = `rgba(${ar},${ag},${ab},${coreAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(center.x, center.y, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Archetype burst spokes (ice 6-point star, divine 8-ray mandala, vortex spiral)
        if (
          ring.pattern === 'ice-shatter' ||
          ring.pattern === 'divine-radiance' ||
          ring.pattern === 'vortex-spiral'
        ) {
          const spokes = ring.pattern === 'ice-shatter' ? 6 : 8;
          ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(fade * 0.78).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          for (let k = 0; k < spokes; k++) {
            const ang = (k / spokes) * Math.PI * 2 + prog * (ring.pattern === 'vortex-spiral' ? 2.6 : 0.4);
            ctx.beginPath();
            ctx.moveTo(center.x + Math.cos(ang) * rx * 0.35, center.y + Math.sin(ang) * ry * 0.35);
            ctx.lineTo(center.x + Math.cos(ang) * rx * 1.15, center.y + Math.sin(ang) * ry * 1.15);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    // 5.2 Player Water Entry & Wading Concentric Ripple Rings (on pooled canyon rainwater & rivers)
    if (view.waterRipples && view.waterRipples.length > 0) {
      ctx.save();
      const s = tileWPx / 42;
      for (let i = 0; i < view.waterRipples.length; i++) {
        const rip = view.waterRipples[i];
        const prog = Math.max(0, Math.min(1, rip.age / Math.max(0.01, rip.maxAge)));
        const fade = (1 - prog) * (1 - prog * 0.45);
        if (fade < 0.03) continue;
        const center = proj(rip.x, rip.y, rip.z + 0.06);
        const rx = (0.28 + Math.pow(prog, 0.68) * rip.maxRadius) * tileWPx * 0.52;
        const ry = rx * 0.48;

        // Primary outer water crest ring
        ctx.strokeStyle = rip.strong
          ? `rgba(224, 248, 255, ${(fade * 0.92).toFixed(3)})`
          : `rgba(165, 236, 255, ${(fade * 0.78).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.1, (rip.strong ? 2.6 : 1.8) * (1 - prog * 0.45) * s);
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Trailing secondary concentric inner wave ring
        if (prog > 0.14) {
          const innerRx = rx * 0.64;
          const innerRy = ry * 0.64;
          ctx.strokeStyle = `rgba(125, 211, 252, ${(fade * 0.56).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.9, 1.3 * (1 - prog * 0.4) * s);
          ctx.beginPath();
          ctx.ellipse(center.x, center.y, innerRx, innerRy, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 5.3 Cactus Contact Spike Thorn Burst Effect around Samurai Hero
    if ((view.cactusSpikeFlash ?? 0) > 0.04 && view.showHero) {
      const sf = Math.min(1, view.cactusSpikeFlash ?? 0);
      const heroCenter = proj(view.playerX, view.playerY, view.playerZ + 0.65);
      const s = tileWPx / 42;
      const spread = (1 - sf) * 26 * s;
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + 0.2;
        const r0 = (10 + spread * 0.45) * s;
        const r1 = (24 + spread) * s;
        ctx.strokeStyle =
          i % 2 === 0
            ? `rgba(217, 249, 157, ${(sf * 0.95).toFixed(3)})`
            : `rgba(254, 240, 138, ${(sf * 0.88).toFixed(3)})`;
        ctx.lineWidth = (2.4 - (1 - sf) * 1.1) * s;
        ctx.beginPath();
        ctx.moveTo(heroCenter.x + Math.cos(ang) * r0, heroCenter.y + Math.sin(ang) * r0 * 0.72);
        ctx.lineTo(heroCenter.x + Math.cos(ang) * r1, heroCenter.y + Math.sin(ang) * r1 * 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5.4 Subtle Underwater Submersion Overlay Tint & Rising Breath Bubbles in 2.5D
    if (view.submerged && !view.valleyDeath) {
      ctx.save();
      const ox = view.oxygenRatio ?? 1;
      ctx.fillStyle = ox <= 0.32 ? 'rgba(14, 96, 128, 0.26)' : 'rgba(14, 116, 144, 0.22)';
      ctx.fillRect(0, 0, canvasW, canvasH);
      const heroPt = proj(view.playerX, view.playerY, view.playerZ + 0.9);
      const s = tileWPx / 42;
      for (let b = 0; b < 5; b++) {
        const phase = ((view.elapsedSec * 1.15 + b * 0.21) % 1 + 1) % 1;
        const bx = heroPt.x + Math.sin(view.elapsedSec * 4.2 + b * 1.9) * 10 * s;
        const by = heroPt.y - phase * 42 * s;
        const rad = (2.1 + (b % 2) * 1.1) * s;
        ctx.strokeStyle = `rgba(207, 250, 254, ${((1 - phase) * 0.85).toFixed(3)})`;
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5.45 Mount Fuji Altitude Atmosphere: 56F-91F Whiteout Snow/Fog Veil OR >= 92F Summit Goraiko Sea-of-Clouds Vista
    if (theme === 'fuji') {
      const fujiAtmoFg = getFujiAltitudeAtmosphere(view.playerZ);
      if (fujiAtmoFg.zone === 'whiteout') {
        const densQ = Math.round(Math.max(0.32, fujiAtmoFg.fogIntensity) * 20) / 20;
        ctx.save();
        // Cached mountain whiteout radial fog shroud that keeps immediate footing readable
        const whiteGrad = this.getCachedScreenGrad(`fuji-wo|${canvasW}|${canvasH}|${densQ}`, () => {
          const g = ctx.createRadialGradient(
            canvasW * 0.5,
            canvasH * 0.52,
            Math.min(canvasW, canvasH) * 0.20,
            canvasW * 0.5,
            canvasH * 0.52,
            Math.max(canvasW, canvasH) * 0.68
          );
          g.addColorStop(0, `rgba(226, 236, 246, ${(densQ * 0.14).toFixed(3)})`);
          g.addColorStop(0.55, `rgba(222, 233, 244, ${(densQ * 0.46).toFixed(3)})`);
          g.addColorStop(1, `rgba(216, 229, 242, ${(densQ * 0.78).toFixed(3)})`);
          return g;
        });
        ctx.fillStyle = whiteGrad;
        ctx.fillRect(0, 0, canvasW, canvasH);
        // Batched high-altitude snow flurry wisps (single path fill instead of 42 fills)
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        for (let f = 0; f < 42; f++) {
          const seed = ((f + 13) * 2654435761) >>> 0;
          const fx = ((seed % canvasW) - view.elapsedSec * (55 + (seed % 40)) + canvasW * 20) % canvasW;
          const fy = (((seed >>> 8) % canvasH) + view.elapsedSec * (78 + (seed % 32))) % canvasH;
          const r = 1.3 + (seed % 3) * 0.7;
          ctx.moveTo(fx + r, fy);
          ctx.arc(fx, fy, r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      } else if (fujiAtmoFg.zone === 'summit' || view.summitViewpoint) {
        // Above the clouds at 100F Summit: warm golden Goraiko sunrise rays + luminescent Unkai Sea of Clouds below
        const boost = view.summitViewpoint ? 1.35 : 1.0;
        ctx.save();
        const sunGrad = this.getCachedScreenGrad(`fuji-sun|${canvasW}|${canvasH}|${boost}`, () => {
          const g = ctx.createRadialGradient(
            canvasW * 0.5,
            canvasH * 0.08,
            12,
            canvasW * 0.5,
            canvasH * 0.14,
            Math.max(canvasW, canvasH) * 0.76
          );
          g.addColorStop(0, `rgba(254, 243, 199, ${(0.32 * boost).toFixed(3)})`);
          g.addColorStop(0.4, `rgba(251, 146, 60, ${(0.14 * boost).toFixed(3)})`);
          g.addColorStop(1, 'rgba(15, 23, 42, 0)');
          return g;
        });
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, canvasW, canvasH);
        const cloudSeaGrad = this.getCachedScreenGrad(`fuji-cloud|${canvasW}|${canvasH}|${boost}`, () => {
          const g = ctx.createLinearGradient(0, canvasH * 0.64, 0, canvasH);
          g.addColorStop(0, 'rgba(255, 237, 213, 0)');
          g.addColorStop(1, `rgba(255, 237, 213, ${(0.24 * boost).toFixed(3)})`);
          return g;
        });
        ctx.fillStyle = cloudSeaGrad;
        ctx.fillRect(0, canvasH * 0.64, canvasW, canvasH * 0.36);
        ctx.restore();
      }
    }

    // 5.5 Dramatic 2.5D Screen-Space Valley Death Vignette, Impact Flash & Surging Water Waves
    if (view.valleyDeath) {
      this.drawValleyDeathScreenOverlay25D(ctx, view.valleyDeath, canvasW, canvasH, view.elapsedSec);
    }

    // 6. Crisp 3D ASCII World Burst Particles & Luminous Sacred Monument Interior Glow Motes
    if (particles) {
      ctx.save();
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = 'rgba(4, 10, 14, 0.85)';

      for (let i = 0; i < particles.count; i++) {
        if (!particles.active[i]) continue;
        const px = particles.x[i];
        const py = particles.y[i];
        if (Math.hypot(px - view.camX, py - view.camY) > 22) continue;
        const lifeFrac = Math.max(0, Math.min(1, particles.age[i] / Math.max(0.01, particles.life[i])));
        const isGlowMote = particles.glow !== undefined && particles.glow[i] === 1;
        const alpha = isGlowMote
          ? Math.sin(lifeFrac * Math.PI) * (0.76 + 0.24 * Math.sin(view.elapsedSec * 3.8 + i * 1.9))
          : Math.max(0, 1 - lifeFrac * lifeFrac);
        if (alpha < 0.05) continue;

        const pt = proj(px, py, particles.z[i]);
        if (pt.x < -16 || pt.x > canvasW + 16 || pt.y < -16 || pt.y > canvasH + 16) continue;

        const ch = String.fromCharCode(particles.char[i]);
        const pr = particles.r[i];
        const pg = particles.g[i];
        const pb = particles.b[i];

        if (isGlowMote) {
          // Soft additive luminous aura halo behind floating sacred dust mote
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const haloR = 8.5 + (i % 4) * 1.6;
          const grad = ctx.createRadialGradient(pt.x, pt.y, 0.5, pt.x, pt.y, haloR);
          grad.addColorStop(0, `rgba(${pr},${pg},${pb},${(alpha * 0.44).toFixed(3)})`);
          grad.addColorStop(0.45, `rgba(${pr},${pg},${pb},${(alpha * 0.18).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${pr},${pg},${pb},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          ctx.globalAlpha = Math.min(1, alpha * 0.96);
          ctx.fillStyle = `rgb(${Math.min(255, pr + 22)},${Math.min(255, pg + 18)},${Math.min(255, pb + 16)})`;
          ctx.fillText(ch, pt.x, pt.y);
        } else {
          ctx.globalAlpha = alpha;
          ctx.strokeText(ch, pt.x, pt.y);
          ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
          ctx.fillText(ch, pt.x, pt.y);
        }
      }
      ctx.restore();
    }

    // 7. Crisp Foreground Weather Atmosphere Pass (Rain streaks/splashes/lightning, Snow flurries, Rolling Fog)
    if (view.weather !== 'clear' && view.weatherIntensity > 0.04) {
      this.drawIsoWeatherForeground(ctx, canvasW, canvasH, view);
    }

    // Subtle smooth transition shimmer right after pressing [T]
    if (view.viewTransitionFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(94, 234, 212, ${(view.viewTransitionFlash * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, canvasW, canvasH);
      ctx.restore();
    }
  }

  /**
   * Renders atmospheric foreground weather effects over the 2.5D Isometric scene so
   * Storm Rain, Snowfall, and Dense Fog are immediately vivid and unmistakable.
   */
  private drawIsoWeatherForeground(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    view: IsometricViewParams
  ): void {
    const k = Math.max(0, Math.min(1, view.weatherIntensity));
    const flash = Math.max(0, Math.min(1, view.lightningFlash));
    const t = view.elapsedSec;

    ctx.save();

    if (view.weather === 'rain') {
      // Subtle cool overcast storm wash
      ctx.fillStyle = `rgba(28, 52, 86, ${(0.14 * k).toFixed(3)})`;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Slanted diagonal storm rain streaks falling smoothly down-left
      const streakCount = Math.floor(115 * k);
      ctx.lineCap = 'round';
      for (let i = 0; i < streakCount; i++) {
        const seed = ((i + 41) * 2654435761) >>> 0;
        const near = (seed & 3) === 0;
        const speed = near ? 760 + (seed % 220) : 520 + (seed % 180);
        const len = near ? 22 + (seed % 12) : 13 + (seed % 8);
        const x = (((seed >>> 4) % (canvasW + 240)) - t * speed * 0.28 % (canvasW + 240) + (canvasW + 240)) % (canvasW + 240) - 80;
        const y = (((seed >>> 12) % (canvasH + 120)) + t * speed % (canvasH + 120)) % (canvasH + 120) - 40;

        ctx.strokeStyle = near
          ? `rgba(${Math.min(255, 195 + Math.round(flash * 60))}, ${Math.min(255, 228 + Math.round(flash * 27))}, 255, ${(0.48 * k).toFixed(3)})`
          : `rgba(148, 196, 240, ${(0.28 * k).toFixed(3)})`;
        ctx.lineWidth = near ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.28, y + len);
        ctx.stroke();
      }

      // Expanding isometric puddle splash ripples scattered across the scene
      const rippleCount = Math.floor(24 * k);
      ctx.lineWidth = 1.1;
      for (let i = 0; i < rippleCount; i++) {
        const seed = ((i + 109) * 1597334677) >>> 0;
        const cycle = (t * (1.8 + (seed % 7) * 0.18) + (seed % 100) * 0.01) % 1;
        const rx = ((seed >>> 6) % Math.max(1, canvasW - 80)) + 40;
        const ry = ((seed >>> 14) % Math.max(1, canvasH - 80)) + 40;
        const rad = 2.5 + cycle * 9.5;
        ctx.strokeStyle = `rgba(186, 230, 253, ${((1 - cycle) * 0.42 * k).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(rx, ry, rad, rad * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dramatic storm lightning flash pulse
      if (flash > 0.02) {
        ctx.fillStyle = `rgba(218, 238, 255, ${(flash * 0.28).toFixed(3)})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      }
    } else if (view.weather === 'snow') {
      const kQ = Math.round(k * 20) / 20;
      const frostGrad = this.getCachedScreenGrad(`wx-frost|${canvasW}|${canvasH}|${kQ}`, () => {
        const g = ctx.createRadialGradient(
          canvasW * 0.5,
          canvasH * 0.52,
          Math.min(canvasW, canvasH) * 0.26,
          canvasW * 0.5,
          canvasH * 0.52,
          Math.max(canvasW, canvasH) * 0.72
        );
        g.addColorStop(0, 'rgba(186, 224, 250, 0)');
        g.addColorStop(1, `rgba(186, 224, 250, ${(0.18 * kQ).toFixed(3)})`);
        return g;
      });
      ctx.fillStyle = frostGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Batched multi-depth drifting foreground snow flurries (2 fills instead of up to 96)
      const flakeCount = Math.floor(96 * k);
      ctx.fillStyle = `rgba(216, 236, 255, ${(0.52 * k).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < flakeCount; i++) {
        const seed = ((i + 73) * 2246822519) >>> 0;
        if ((seed & 3) === 0) continue;
        const fallSpeed = 68 + (seed % 42);
        const sway = Math.sin(t * 1.2 + (seed & 255)) * 16;
        const x = ((((seed >>> 5) % canvasW) - t * 20 + sway) % canvasW + canvasW) % canvasW;
        const y = ((((seed >>> 13) % canvasH) + t * fallSpeed) % canvasH + canvasH) % canvasH;
        const rad = 1.4 + (seed % 2) * 0.5;
        ctx.moveTo(x + rad, y);
        ctx.arc(x, y, rad, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.fillStyle = `rgba(248, 252, 255, ${(0.82 * k).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < flakeCount; i++) {
        const seed = ((i + 73) * 2246822519) >>> 0;
        if ((seed & 3) !== 0) continue;
        const fallSpeed = 128 + (seed % 54);
        const sway = Math.sin(t * 1.9 + (seed & 255)) * 28;
        const x = ((((seed >>> 5) % canvasW) - t * 42 + sway) % canvasW + canvasW) % canvasW;
        const y = ((((seed >>> 13) % canvasH) + t * fallSpeed) % canvasH + canvasH) % canvasH;
        const rad = 2.6 + (seed % 2) * 0.9;
        ctx.moveTo(x + rad, y);
        ctx.arc(x, y, rad, 0, Math.PI * 2);
      }
      ctx.fill();
    } else if (view.weather === 'fog') {
      const kQ = Math.round(k * 20) / 20;
      const fogVignette = this.getCachedScreenGrad(`wx-fog|${canvasW}|${canvasH}|${kQ}`, () => {
        const g = ctx.createRadialGradient(
          canvasW * 0.5,
          canvasH * 0.54,
          Math.min(canvasW, canvasH) * 0.14,
          canvasW * 0.5,
          canvasH * 0.54,
          Math.max(canvasW, canvasH) * 0.62
        );
        g.addColorStop(0, `rgba(148, 166, 178, ${(0.08 * kQ).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(142, 158, 170, ${(0.30 * kQ).toFixed(3)})`);
        g.addColorStop(1, `rgba(130, 146, 158, ${(0.58 * kQ).toFixed(3)})`);
        return g;
      });
      ctx.fillStyle = fogVignette;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Slow drifting layered mist cloud banks rolling across the isometric battlefield
      for (let i = 0; i < 9; i++) {
        const speed = 16 + (i % 3) * 10;
        const dir = i % 2 === 0 ? 1 : -1;
        const spanW = canvasW + 460;
        const bx = (((i * 217 + t * speed * dir) % spanW) + spanW) % spanW - 230;
        const by = (i / 9) * canvasH + Math.sin(t * 0.45 + i * 1.6) * 28;
        const br = 150 + (i % 4) * 55;
        const grad = ctx.createRadialGradient(bx, by, 10, bx, by, br);
        grad.addColorStop(0, `rgba(186, 202, 212, ${(0.22 * k).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(156, 174, 186, ${(0.11 * k).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(148, 166, 178, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(bx, by, br * 1.45, br * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private applyWallOcclusionOverRect(
    ctx: CanvasRenderingContext2D,
    offCanvas: HTMLCanvasElement,
    terminal: AsciiTerminalBuffer,
    canvasW: number,
    canvasH: number,
    minPxX: number,
    minPxY: number,
    maxPxX: number,
    maxPxY: number,
    entityDepth: number,
    entityZ: number
  ): number {
    const cols = terminal.cols;
    const rows = terminal.rows;
    const cw = terminal.cellW;
    const ch = terminal.cellH;
    const scaleX = canvasW / Math.max(1, cols);
    const scaleY = canvasH / Math.max(1, rows);

    const c0 = Math.max(0, Math.floor(minPxX / scaleX));
    const c1 = Math.min(cols - 1, Math.ceil(maxPxX / scaleX));
    const r0 = Math.max(0, Math.floor(minPxY / scaleY));
    const r1 = Math.min(rows - 1, Math.ceil(maxPxY / scaleY));

    const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const effScaleX = transform ? Math.hypot(transform.a, transform.b) : 1;
    const effScaleY = transform ? Math.hypot(transform.c, transform.d) : 1;
    const isDownscaling =
      canvasW * effScaleX < cols * cw * 0.99 || canvasH * effScaleY < rows * ch * 0.99;
    ctx.imageSmoothingEnabled = isDownscaling;
    if (isDownscaling && 'imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }
    let occludedCount = 0;

    for (let r = r0; r <= r1; r++) {
      const rowOff = r * cols;
      for (let c = c0; c <= c1; c++) {
        const idx = rowOff + c;
        if (this.depthBuf[idx] > entityDepth + 0.55 && this.heightBuf[idx] > entityZ + 0.72) {
          ctx.drawImage(
            offCanvas,
            c * cw,
            r * ch,
            cw,
            ch,
            c * scaleX,
            r * scaleY,
            scaleX + 0.5,
            scaleY + 0.5
          );
          occludedCount++;
        }
      }
    }
    return occludedCount;
  }

  /**
   * Subtle translucent X-ray silhouette rendered ONLY when foreground walls, trunks, or ridges
   * momentarily cover the player in 2.5D mode, ensuring the samurai is always readable.
   */
  private drawHeroOcclusionSilhouette(
    ctx: CanvasRenderingContext2D,
    view: IsometricViewParams,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    tileWPx: number
  ): void {
    const groundPt = proj(view.playerX, view.playerY, view.playerGroundZ);
    const bodyPt = proj(view.playerX, view.playerY, view.playerZ);
    const s = Math.max(1.12, (tileWPx / 42) * 1.28);
    const hx = bodyPt.x;
    const hy = bodyPt.y;
    const stanceColor = STANCES[view.stance].colorHex;
    const pulse = 0.52 + Math.sin(view.elapsedSec * 5.2) * 0.14;

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#99f6e4';
    ctx.fillStyle = 'rgba(45, 212, 191, 0.18)';
    ctx.lineWidth = Math.max(1.4, 1.8 * s);

    // Subtle glowing ground position ring
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y + 2 * s, 18 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Haori cloak & torso outline
    ctx.beginPath();
    ctx.moveTo(hx - 10 * s, hy - 3 * s);
    ctx.lineTo(hx - 8 * s, hy - 22 * s);
    ctx.lineTo(hx + 8 * s, hy - 22 * s);
    ctx.lineTo(hx + 10 * s, hy - 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Iconic conical bamboo kasa hat outline
    ctx.strokeStyle = stanceColor;
    ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
    ctx.beginPath();
    ctx.moveTo(hx - 15 * s, hy - 27 * s);
    ctx.lineTo(hx, hy - 38 * s);
    ctx.lineTo(hx + 15 * s, hy - 27 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Diegetic rotating compass ring around the hero rendered softly while the 2.5D camera smoothly orbits,
   * giving an unmistakable spatial cue (gold North marker + subtle cyan arc) with zero jarring flash.
   */
  private drawIsoOrbitCompassRing(
    ctx: CanvasRenderingContext2D,
    view: IsometricViewParams,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    tileWPx: number,
    fade: number
  ): void {
    const groundPt = proj(view.playerX, view.playerY, view.playerGroundZ);
    const northPt = proj(view.playerX, view.playerY - 1.55, view.playerGroundZ);
    const s = Math.max(1.0, tileWPx / 42);
    const alpha = Math.max(0, Math.min(1, fade)) * 0.85;
    const rx = 46 * s;
    const ry = 22 * s;
    const northAng = Math.atan2(northPt.y - groundPt.y, northPt.x - groundPt.x);
    const nx = groundPt.x + Math.cos(northAng) * rx;
    const ny = groundPt.y + 2 * s + Math.sin(northAng) * ry;

    ctx.save();
    ctx.globalAlpha = alpha;
    // Faint orbital ring
    ctx.strokeStyle = 'rgba(94, 234, 212, 0.58)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y + 2 * s, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Crisp North marker rotating in sync with world geometry
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = 'rgba(12, 24, 32, 0.9)';
    ctx.lineWidth = 2.4;
    ctx.font = `bold ${Math.round(11 * Math.max(1, s * 0.92))}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('N', nx, ny);
    ctx.fillText('N', nx, ny);
    ctx.restore();
  }

  /**
   * Exact vertical-elevation terrain occlusion for 2.5D waterfalls (`Waterfall` & `GiantWaterfall`).
   * At each screen row `r`, interpolates the waterfall's true world height `pixelZ` between `topZ` and `botZ`,
   * then re-blits any closer foreground terrain cell from `offCanvas` whose depth is nearer AND elevation is higher,
   * guaranteeing the waterfall NEVER paints over foreground canyon/sanctuary ground tiles!
   */
  private applyWaterfallTerrainOcclusion(
    ctx: CanvasRenderingContext2D,
    offCanvas: HTMLCanvasElement,
    terminal: AsciiTerminalBuffer,
    canvasW: number,
    canvasH: number,
    minPxX: number,
    minPxY: number,
    maxPxX: number,
    maxPxY: number,
    wfDepth: number,
    topPxY: number,
    botPxY: number,
    topZ: number,
    botZ: number
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    const cw = terminal.cellW;
    const ch = terminal.cellH;
    const scaleX = canvasW / Math.max(1, cols);
    const scaleY = canvasH / Math.max(1, rows);

    const c0 = Math.max(0, Math.floor(minPxX / scaleX));
    const c1 = Math.min(cols - 1, Math.ceil(maxPxX / scaleX));
    const r0 = Math.max(0, Math.floor(minPxY / scaleY));
    const r1 = Math.min(rows - 1, Math.ceil(maxPxY / scaleY));
    const spanY = Math.max(1, botPxY - topPxY);

    const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const effScaleX = transform ? Math.hypot(transform.a, transform.b) : 1;
    const effScaleY = transform ? Math.hypot(transform.c, transform.d) : 1;
    const isDownscaling =
      canvasW * effScaleX < cols * cw * 0.99 || canvasH * effScaleY < rows * ch * 0.99;
    ctx.imageSmoothingEnabled = isDownscaling;
    if (isDownscaling && 'imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }

    for (let r = r0; r <= r1; r++) {
      const rowOff = r * cols;
      const py = (r + 0.5) * scaleY;
      const frac = Math.max(0, Math.min(1, (py - topPxY) / spanY));
      const pixelZ = topZ + frac * (botZ - topZ);

      for (let c = c0; c <= c1; c++) {
        const idx = rowOff + c;
        // Any closer foreground ground, cliff rim, or raised wall above this waterfall slice cleanly occludes it!
        if (this.depthBuf[idx] > wfDepth + 0.08 && this.heightBuf[idx] > pixelZ - 0.35) {
          ctx.drawImage(
            offCanvas,
            c * cw,
            r * ch,
            cw,
            ch,
            c * scaleX,
            r * scaleY,
            scaleX + 0.5,
            scaleY + 0.5
          );
        }
      }
    }
  }

  /**
   * Vertical-Z wall occlusion for tall 2.5D props (Sakura trees & Bamboo groves).
   * Strictly re-blits closer raised walls/cliffs and opaque vertical wall faces (faceBuf 2/3)
   * over the tree while leaving roots and shadows unclipped against flat ground.
   */
  private applyPropTerrainOcclusion(
    ctx: CanvasRenderingContext2D,
    offCanvas: HTMLCanvasElement,
    terminal: AsciiTerminalBuffer,
    canvasW: number,
    canvasH: number,
    minPxX: number,
    minPxY: number,
    maxPxX: number,
    maxPxY: number,
    propDepth: number,
    topPxY: number,
    botPxY: number,
    topZ: number,
    botZ: number
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    const cw = terminal.cellW;
    const ch = terminal.cellH;
    const scaleX = canvasW / Math.max(1, cols);
    const scaleY = canvasH / Math.max(1, rows);

    const c0 = Math.max(0, Math.floor(minPxX / scaleX));
    const c1 = Math.min(cols - 1, Math.ceil(maxPxX / scaleX));
    const r0 = Math.max(0, Math.floor(minPxY / scaleY));
    const r1 = Math.min(rows - 1, Math.ceil(maxPxY / scaleY));
    const spanY = Math.max(1, botPxY - topPxY);

    const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const effScaleX = transform ? Math.hypot(transform.a, transform.b) : 1;
    const effScaleY = transform ? Math.hypot(transform.c, transform.d) : 1;
    const isDownscaling =
      canvasW * effScaleX < cols * cw * 0.99 || canvasH * effScaleY < rows * ch * 0.99;
    ctx.imageSmoothingEnabled = isDownscaling;
    if (isDownscaling && 'imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }

    for (let r = r0; r <= r1; r++) {
      const rowOff = r * cols;
      const py = (r + 0.5) * scaleY;
      const frac = Math.max(0, Math.min(1, (py - topPxY) / spanY));
      const pixelZ = topZ + frac * (botZ - topZ);

      for (let c = c0; c <= c1; c++) {
        const idx = rowOff + c;
        if (this.depthBuf[idx] <= propDepth + 0.5) continue;
        const hVal = this.heightBuf[idx];
        if (hVal <= botZ + 0.35) continue;
        const faceId = this.faceBuf[idx];
        const isSolidWallFace = faceId === 2 || faceId === 3;
        if (isSolidWallFace || hVal > pixelZ - 0.15) {
          ctx.drawImage(
            offCanvas,
            c * cw,
            r * ch,
            cw,
            ch,
            c * scaleX,
            r * scaleY,
            scaleX + 0.5,
            scaleY + 0.5
          );
        }
      }
    }
  }

  private dimHexForFog(
    hex: string,
    distAtten: number,
    fogRgb: [number, number, number]
  ): string {
    if (distAtten >= 0.99) return hex;
    const a = Math.max(0.08, Math.min(1, distAtten));
    const clean = hex.charCodeAt(0) === 35 ? hex.slice(1) : hex;
    const r0 = parseInt(clean.slice(0, 2), 16);
    const g0 = parseInt(clean.slice(2, 4), 16);
    const b0 = parseInt(clean.slice(4, 6), 16);
    const r = Math.round(fogRgb[0] + (r0 - fogRgb[0]) * a);
    const g = Math.round(fogRgb[1] + (g0 - fogRgb[1]) * a);
    const b = Math.round(fogRgb[2] + (b0 - fogRgb[2]) * a);
    return `rgb(${r},${g},${b})`;
  }

  /**
   * 2.5D World-Space Valley Death Animation:
   * - Red Canyon ('canyon-rock-fall'): Tumbling samurai falling into the gorge -> jagged crimson boulders at the valley bottom -> explosive rock impact shatter, dust ring & crumpled samurai!
   * - Emerald Sanctuary ('sanctuary-wave-drown'): Plunging samurai hit by towering swirling water waves, splash plume, vortex ripples & frantic rising bubbles as the waters pull him under!
   */
  private drawValleyDeathEntity25D(
    ctx: CanvasRenderingContext2D,
    vd: ValleyDeathAnimState,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number },
    tileWPx: number,
    tSec: number
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    const s = tileWPx / 42;
    const floorPt = proj(vd.x, vd.y, vd.floorZ);
    const bodyPt = proj(vd.x, vd.y, vd.currentZ);

    ctx.save();

    if (vd.kind === 'canyon-rock-fall') {
      const fallT = Math.max(0, Math.min(1, vd.age / Math.max(0.05, vd.impactTime)));
      const impacted = vd.age >= vd.impactTime;
      const postT = impacted
        ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.08, vd.duration - vd.impactTime)))
        : 0;

      if (!impacted) {
        // Growing impact shadow on the canyon rocks below as the samurai approaches
        ctx.fillStyle = `rgba(12, 4, 4, ${(0.22 + fallT * 0.62).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(floorPt.x, floorPt.y + 1 * s, (5 + fallT * 11) * s, (2.5 + fallT * 5.2) * s, 0, 0, Math.PI * 2);
        ctx.fill();

        // Upward rushing vertical wind streaks around falling samurai
        ctx.strokeStyle = 'rgba(255, 226, 182, 0.78)';
        ctx.lineWidth = 1.6 * s;
        ctx.lineCap = 'round';
        for (let k = -2; k <= 2; k++) {
          const sx = bodyPt.x + k * 7.5 * s;
          const sy = bodyPt.y - 10 * s - ((tSec * 140 + k * 23) % 34) * s;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx, sy - (16 + Math.abs(k) * 3) * s);
          ctx.stroke();
        }

        // Tumbling samurai silhouette shrinking slightly into the deep valley
        const spin = vd.age * 9.5;
        const shrink = 1.0 - fallT * 0.24;
        ctx.save();
        ctx.translate(bodyPt.x, bodyPt.y - 12 * s);
        ctx.rotate(spin);
        ctx.scale(shrink, shrink);
        // Flowing crimson haori cape flailing upward
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-6 * s, -6 * s);
        ctx.lineTo(-14 * s, -22 * s);
        ctx.lineTo(10 * s, -18 * s);
        ctx.lineTo(6 * s, -4 * s);
        ctx.closePath();
        ctx.fill();
        // Samurai dark armor torso
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-5 * s, -8 * s, 10 * s, 14 * s);
        // Straw/lacquered conical kasa helmet
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(-11 * s, -9 * s);
        ctx.lineTo(0, -17 * s);
        ctx.lineTo(11 * s, -9 * s);
        ctx.closePath();
        ctx.fill();
        // Flailing katana blade
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2.2 * s;
        ctx.beginPath();
        ctx.moveTo(4 * s, -2 * s);
        ctx.lineTo(18 * s, -16 * s);
        ctx.stroke();
        ctx.restore();
      } else {
        // ROCK IMPACT! Synced to exact frame body hits floorZ -> sharp impact boulders, shockwave, shards & fallen samurai
        const drawRockPeak = (ox: number, oy: number, w: number, h: number, lit: string, dark: string) => {
          ctx.fillStyle = dark;
          ctx.beginPath();
          ctx.moveTo(floorPt.x + ox - w * s, floorPt.y + oy + 4 * s);
          ctx.lineTo(floorPt.x + ox - w * 0.25 * s, floorPt.y + oy - h * s);
          ctx.lineTo(floorPt.x + ox + w * s, floorPt.y + oy + 5 * s);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = lit;
          ctx.beginPath();
          ctx.moveTo(floorPt.x + ox - w * s, floorPt.y + oy + 4 * s);
          ctx.lineTo(floorPt.x + ox - w * 0.25 * s, floorPt.y + oy - h * s);
          ctx.lineTo(floorPt.x + ox + w * 0.1 * s, floorPt.y + oy + 4 * s);
          ctx.closePath();
          ctx.fill();
        };
        ctx.fillStyle = 'rgba(26, 8, 8, 0.72)';
        ctx.beginPath();
        ctx.ellipse(floorPt.x, floorPt.y + 5 * s, 28 * s, 12 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        drawRockPeak(-12, 2, 11, 15, '#c2410c', '#6c1f16');
        drawRockPeak(11, 3, 12, 14, '#b45309', '#5c1a14');
        drawRockPeak(0, 5, 14, 18, '#ea580c', '#7c2d12');

        const ringR = (10 + Math.pow(postT, 0.55) * 48) * s;
        const ringFade = Math.max(0, 1 - postT * 1.15);
        if (ringFade > 0.02) {
          ctx.strokeStyle = `rgba(251, 146, 60, ${(ringFade * 0.95).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, (4.8 - postT * 3.8) * s);
          ctx.beginPath();
          ctx.ellipse(floorPt.x, floorPt.y - 2 * s, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(254, 215, 170, ${(ringFade * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, (2.4 - postT * 1.8) * s);
          ctx.beginPath();
          ctx.ellipse(floorPt.x, floorPt.y - 2 * s, ringR * 0.65, ringR * 0.32, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Expanding crimson impact pool & dust cloud over the rocks
        const dustGrad = ctx.createRadialGradient(
          floorPt.x,
          floorPt.y - 2 * s,
          2 * s,
          floorPt.x,
          floorPt.y - 2 * s,
          (22 + postT * 24) * s
        );
        dustGrad.addColorStop(0, `rgba(185, 28, 28, ${(0.72 * (1 - postT * 0.25)).toFixed(3)})`);
        dustGrad.addColorStop(0.55, `rgba(217, 119, 6, ${(0.45 * (1 - postT * 0.5)).toFixed(3)})`);
        dustGrad.addColorStop(1, 'rgba(124, 45, 18, 0)');
        ctx.fillStyle = dustGrad;
        ctx.beginPath();
        ctx.ellipse(floorPt.x, floorPt.y - 2 * s, (24 + postT * 24) * s, (12 + postT * 11) * s, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crumpled fallen samurai resting across the jagged boulders + dropped katana & kasa hat
        ctx.save();
        ctx.translate(floorPt.x, floorPt.y - 4 * s);
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.ellipse(-2 * s, 1 * s, 11 * s, 5.5 * s, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-7 * s, -3 * s, 13 * s, 6 * s);
        // Knocked-off conical hat rolling slightly away
        const hatShift = Math.min(1, postT * 1.8) * 14 * s;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(6 * s + hatShift, 2 * s);
        ctx.lineTo(13 * s + hatShift, -5 * s);
        ctx.lineTo(20 * s + hatShift, 2 * s);
        ctx.closePath();
        ctx.fill();
        // Dropped gleaming katana
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(-18 * s, 5 * s);
        ctx.lineTo(-4 * s, -4 * s);
        ctx.stroke();
        ctx.restore();

        // Flying rock shards & crimson sparks bursting outward from the boulders!
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + 0.3;
          const dist = (8 + postT * (38 + (i % 4) * 14)) * s;
          const arcY = -Math.sin(Math.min(1, postT * 1.6) * Math.PI) * (20 + (i % 3) * 10) * s;
          const sx = floorPt.x + Math.cos(ang) * dist;
          const sy = floorPt.y - 4 * s + Math.sin(ang) * dist * 0.48 + arcY;
          const shardFade = Math.max(0, 1 - postT * 1.1);
          if (shardFade <= 0.04) continue;
          ctx.fillStyle = i % 3 === 0 ? `rgba(254, 215, 170, ${shardFade.toFixed(3)})` : `rgba(234, 88, 12, ${shardFade.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(sx, sy - 3 * s);
          ctx.lineTo(sx + 3.5 * s, sy + 2 * s);
          ctx.lineTo(sx - 3 * s, sy + 2.5 * s);
          ctx.closePath();
          ctx.fill();
        }
      }

      ctx.restore();
      return {
        minPxX: Math.min(floorPt.x, bodyPt.x) - 64 * s,
        minPxY: Math.min(floorPt.y, bodyPt.y) - 64 * s,
        maxPxX: Math.max(floorPt.x, bodyPt.x) + 64 * s,
        maxPxY: Math.max(floorPt.y, bodyPt.y) + 32 * s,
      };
    }

    // ------------------------------------------------------------------
    // SANCTUARY STRONG WATER WAVES & DROWNING 2.5D ENTITY ANIMATION
    // ------------------------------------------------------------------
    const splashT = Math.max(0, Math.min(1, vd.age / Math.max(0.08, vd.impactTime)));
    const inWater = vd.age >= vd.impactTime;
    const drownT = inWater
      ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.1, vd.duration - vd.impactTime)))
      : 0;

    // 1. Swirling deep-valley whirlpool & concentric surging water rings around the plunge point
    for (let ring = 0; ring < 4; ring++) {
      const cycle = ((tSec * 2.1 + ring * 0.25) % 1 + 1) % 1;
      const rx = (12 + cycle * 44) * s;
      const ry = rx * 0.48;
      ctx.strokeStyle =
        ring % 2 === 0
          ? `rgba(224, 249, 255, ${((1 - cycle) * 0.92).toFixed(3)})`
          : `rgba(56, 219, 248, ${((1 - cycle) * 0.85).toFixed(3)})`;
      ctx.lineWidth = (3.4 - cycle * 2.2) * s;
      ctx.beginPath();
      ctx.ellipse(floorPt.x, floorPt.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Plunging or struggling samurai bobbing & sinking beneath strong water waves!
    if (!inWater) {
      // Plunging down into the deep gorge water
      ctx.save();
      ctx.translate(bodyPt.x, bodyPt.y - 10 * s);
      ctx.rotate(vd.age * 7.5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5 * s, -8 * s, 10 * s, 14 * s);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-10 * s, -9 * s);
      ctx.lineTo(0, -16 * s);
      ctx.lineTo(10 * s, -9 * s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      // Huge erupting splash plume right after hitting the water
      if (drownT < 0.45) {
        const sp = drownT / 0.45;
        const plumeH = Math.sin(sp * Math.PI) * 44 * s;
        for (let k = -3; k <= 3; k++) {
          const sx = floorPt.x + k * 6.5 * s * (0.6 + sp * 0.8);
          const sh = plumeH * (1 - Math.abs(k) * 0.16);
          ctx.strokeStyle = `rgba(224, 249, 255, ${((1 - sp) * 0.94).toFixed(3)})`;
          ctx.lineWidth = (3.6 - Math.abs(k) * 0.4) * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(floorPt.x + k * 2.5 * s, floorPt.y);
          ctx.quadraticCurveTo(sx, floorPt.y - sh * 1.1, sx + k * 3 * s, floorPt.y - sh * 0.35);
          ctx.stroke();
        }
      }

      // Samurai tossed & dragged underwater as drownT goes 0 -> 1
      const sinkPx = drownT * 20 * s;
      const bobX = Math.sin(tSec * 11.5) * 6 * s * (1 - drownT * 0.5);
      const visibleAlpha = Math.max(0.12, 1 - drownT * 0.95);
      ctx.save();
      ctx.globalAlpha = visibleAlpha;
      ctx.translate(floorPt.x + bobX, floorPt.y - 6 * s + sinkPx);
      ctx.rotate(Math.sin(tSec * 9.5) * 0.45);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5 * s, -7 * s, 10 * s, 11 * s);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-7 * s, -5 * s, 14 * s, 4 * s);
      // Reaching arm breaking above the waves before sinking
      if (drownT < 0.72) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2.6 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(3 * s, -5 * s);
        ctx.lineTo(7 * s, -15 * s + Math.sin(tSec * 14) * 3 * s);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Three towering curling strong water-wave crests crashing right over the samurai!
      for (let w = 0; w < 3; w++) {
        const waveShift = Math.sin(tSec * (7.2 + w * 1.8) + w * 2.1) * 18 * s;
        const wy = floorPt.y + (w - 1) * 8 * s;
        const crestH = (12 + Math.sin(tSec * 8.5 + w) * 5) * s;
        ctx.fillStyle = w === 1 ? 'rgba(14, 165, 233, 0.78)' : 'rgba(6, 182, 212, 0.68)';
        ctx.beginPath();
        ctx.moveTo(floorPt.x - 38 * s + waveShift, wy + 5 * s);
        ctx.quadraticCurveTo(
          floorPt.x - 10 * s + waveShift,
          wy - crestH,
          floorPt.x + 16 * s + waveShift,
          wy - crestH * 0.55
        );
        ctx.quadraticCurveTo(
          floorPt.x + 30 * s + waveShift,
          wy - crestH * 0.15,
          floorPt.x + 38 * s + waveShift,
          wy + 6 * s
        );
        ctx.closePath();
        ctx.fill();

        // Roaring white foam lip along each crashing wave crest
        ctx.strokeStyle = 'rgba(240, 253, 255, 0.94)';
        ctx.lineWidth = 2.4 * s;
        ctx.beginPath();
        ctx.moveTo(floorPt.x - 28 * s + waveShift, wy + 1 * s);
        ctx.quadraticCurveTo(
          floorPt.x - 6 * s + waveShift,
          wy - crestH,
          floorPt.x + 20 * s + waveShift,
          wy - crestH * 0.45
        );
        ctx.stroke();
      }

      // 4. Frantic rising air bubbles floating up from beneath the drowning samurai
      for (let b = 0; b < 9; b++) {
        const bp = ((tSec * 1.9 + b * 0.13) % 1 + 1) % 1;
        const bx = floorPt.x + Math.sin(tSec * 6.5 + b * 1.7) * 16 * s;
        const by = floorPt.y - bp * 38 * s;
        ctx.strokeStyle = `rgba(224, 249, 255, ${((1 - bp) * 0.92).toFixed(3)})`;
        ctx.lineWidth = 1.4 * s;
        ctx.beginPath();
        ctx.arc(bx, by, (2.2 + (b % 3) * 1.1) * s, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    ctx.restore();
    void splashT;
    return {
      minPxX: Math.min(floorPt.x, bodyPt.x) - 68 * s,
      minPxY: Math.min(floorPt.y, bodyPt.y) - 64 * s,
      maxPxX: Math.max(floorPt.x, bodyPt.x) + 68 * s,
      maxPxY: Math.max(floorPt.y, bodyPt.y) + 34 * s,
    };
  }

  /**
   * 2.5D Screen-Space Valley Death Overlay (crimson rock-impact flash & vignette OR surging turquoise wave drown vignette).
   */
  private drawValleyDeathScreenOverlay25D(
    ctx: CanvasRenderingContext2D,
    vd: ValleyDeathAnimState,
    canvasW: number,
    canvasH: number,
    tSec: number
  ): void {
    ctx.save();
    if (vd.kind === 'canyon-rock-fall') {
      const impacted = vd.age >= vd.impactTime;
      const postT = impacted
        ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.08, vd.duration - vd.impactTime)))
        : 0;

      // Blinding impact flash when striking the canyon rocks
      if (impacted && postT < 0.24) {
        const flashAlpha = (1 - postT / 0.24) * 0.62;
        ctx.fillStyle = `rgba(255, 218, 175, ${flashAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, canvasW, canvasH);
      }

      // Dramatic crimson death vignette closing in
      const vigAlpha = impacted ? 0.35 + postT * 0.52 : (vd.age / Math.max(0.1, vd.impactTime)) * 0.24;
      const grad = ctx.createRadialGradient(
        canvasW * 0.5,
        canvasH * 0.52,
        Math.min(canvasW, canvasH) * 0.16,
        canvasW * 0.5,
        canvasH * 0.52,
        Math.max(canvasW, canvasH) * 0.68
      );
      grad.addColorStop(0, 'rgba(127, 29, 29, 0)');
      grad.addColorStop(1, `rgba(127, 29, 29, ${Math.min(0.88, vigAlpha).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Clean dramatic center-top banner
      const label = impacted ? 'SHATTERED ON THE CANYON ROCKS' : 'FALLING INTO THE RED CANYON ABYSS';
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 6, 6, 0.92)';
      ctx.strokeText(label, canvasW * 0.5, canvasH * 0.22);
      ctx.fillStyle = impacted ? '#fca5a5' : '#fde68a';
      ctx.fillText(label, canvasW * 0.5, canvasH * 0.22);
    } else {
      // Sanctuary Strong Water Waves & Drowning screen overlay
      const prog = Math.max(0, Math.min(1, vd.age / Math.max(0.1, vd.duration)));
      const inWater = vd.age >= vd.impactTime;
      const drownT = inWater
        ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.1, vd.duration - vd.impactTime)))
        : 0;

      // Rolling foreground water-wave silhouettes surging along the bottom of the 2.5D viewport!
      for (let layer = 0; layer < 3; layer++) {
        const baseH = canvasH * (0.96 - (0.14 + prog * 0.34) + layer * 0.055);
        ctx.fillStyle =
          layer === 0
            ? `rgba(6, 182, 212, ${(0.22 + drownT * 0.22).toFixed(3)})`
            : layer === 1
              ? `rgba(14, 116, 144, ${(0.28 + drownT * 0.26).toFixed(3)})`
              : `rgba(8, 47, 73, ${(0.34 + drownT * 0.32).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, canvasH);
        const step = 32;
        for (let x = 0; x <= canvasW + step; x += step) {
          const y =
            baseH +
            Math.sin(x * 0.014 - tSec * (6.5 + layer * 2.2) + layer * 1.7) * (16 + layer * 5) +
            Math.cos(x * 0.028 + tSec * 4.8) * 8;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(canvasW, canvasH);
        ctx.closePath();
        ctx.fill();

        // White foaming crest line
        ctx.strokeStyle = `rgba(224, 249, 255, ${(0.42 + (2 - layer) * 0.16).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= canvasW + step; x += step) {
          const y =
            baseH +
            Math.sin(x * 0.014 - tSec * (6.5 + layer * 2.2) + layer * 1.7) * (16 + layer * 5) +
            Math.cos(x * 0.028 + tSec * 4.8) * 8;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Crushing deep-turquoise drowning vignette
      const grad = ctx.createRadialGradient(
        canvasW * 0.5,
        canvasH * 0.5,
        Math.min(canvasW, canvasH) * 0.15,
        canvasW * 0.5,
        canvasH * 0.5,
        Math.max(canvasW, canvasH) * 0.68
      );
      grad.addColorStop(0, `rgba(8, 51, 68, ${(drownT * 0.22).toFixed(3)})`);
      grad.addColorStop(1, `rgba(6, 32, 54, ${(0.28 + drownT * 0.58).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      const label =
        vd.causeName.toLowerCase().includes('wave') || vd.causeName.toLowerCase().includes('gorge')
          ? 'ENGULFED BY STRONG VALLEY WAVES'
          : 'DROWNED IN THE DEEP VALLEY WATERS';
      ctx.font = 'bold 16px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(4, 24, 38, 0.94)';
      ctx.strokeText(label, canvasW * 0.5, canvasH * 0.22);
      ctx.fillStyle = '#a5f3fc';
      ctx.fillText(label, canvasW * 0.5, canvasH * 0.22);
    }
    ctx.restore();
  }

  private drawPortalBeacon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rgb: [number, number, number],
    realmName: string,
    tSec: number
  ): void {
    ctx.save();
    const pulse = 0.78 + Math.sin(tSec * 4.5) * 0.22;
    const col = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, 16 * pulse, 9 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.22)`;
    ctx.beginPath();
    ctx.ellipse(x, y - 16, 12, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const label = `PORTAL: ${realmName.split(' ')[0].toUpperCase()}`;
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6, 10, 14, 0.94)';
    ctx.strokeText(label, x, y - 42);
    ctx.fillStyle = col;
    ctx.fillText(label, x, y - 42);
    ctx.restore();
  }

  private drawRelicBeacon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rgb: [number, number, number],
    title: string,
    tSec: number
  ): void {
    ctx.save();
    const bob = Math.sin(tSec * 4) * 4;
    const col = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x, y - 24 + bob);
    ctx.lineTo(x + 7, y - 14 + bob);
    ctx.lineTo(x, y - 4 + bob);
    ctx.lineTo(x - 7, y - 14 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff9db';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const label = title.split(' ').slice(0, 2).join(' ').toUpperCase();
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6, 10, 14, 0.94)';
    ctx.strokeText(label, x, y - 30 + bob);
    ctx.fillStyle = col;
    ctx.fillText(label, x, y - 30 + bob);
    ctx.restore();
  }

  private drawAsciiRowWithBacking(
    ctx: CanvasRenderingContext2D,
    rowStr: string,
    cx: number,
    cy: number,
    cellW: number,
    cellH: number,
    colorForCell: (ch: string, colIdx: number) => string | null,
    backFill: string
  ): void {
    const len = rowStr.length;
    const startX = cx - (len * cellW) * 0.5;
    // Pass 1: crisp terminal cell backing behind every non-space character so glyphs stay razor sharp
    ctx.fillStyle = backFill;
    for (let i = 0; i < len; i++) {
      const ch = rowStr[i];
      if (ch === ' ') continue;
      ctx.fillRect(
        startX + i * cellW - 0.35,
        cy - cellH * 0.52,
        cellW + 0.7,
        cellH + 0.45
      );
    }
    // Pass 2: individually shaded monospace ASCII glyphs
    for (let i = 0; i < len; i++) {
      const ch = rowStr[i];
      if (ch === ' ') continue;
      const col = colorForCell(ch, i);
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillText(ch, startX + (i + 0.5) * cellW, cy);
    }
  }

  private drawCrispSakuraTree25D(
    ctx: CanvasRenderingContext2D,
    basePt: { x: number; y: number; depth: number },
    s: number,
    theme: RealmVisualTheme,
    season: SeasonType,
    snowBuildup: number,
    seed: number,
    tSec: number,
    distAtten = 1,
    fogRgb: [number, number, number] = [10, 18, 26]
  ): void {
    if (s <= 0.12) return;
    const rng = (offset: number): number => {
      const x = Math.sin((seed + offset * 127.1) * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    const bx = basePt.x;
    const by = basePt.y;
    const scale = s * (0.9 + rng(1) * 0.2);
    const cellW = 4.6 * scale;
    const cellH = 5.4 * scale;
    const fontPx = Math.max(5.5, 8.2 * scale);
    const sway = Math.sin(tSec * 1.15 + (seed & 0xff) * 0.17) * 2.2 * scale;
    const flip = (seed & 4) !== 0;

    // Realm- & season-aware blossom palette
    let darkCol = '#9d4363';
    let midCol = '#e27fa3';
    let lightCol = '#ffc7dc';
    let hiCol = '#fff0f6';
    let barkDark = '#4a2f26';
    let barkMid = '#734a3c';
    let barkHi = '#a1705d';
    if (theme === 'frost' || theme === 'alpine') {
      darkCol = '#6b709c';
      midCol = '#b5b8e3';
      lightCol = '#e6e8ff';
      hiCol = '#ffffff';
      barkDark = '#303442';
      barkMid = '#52586c';
      barkHi = '#7b839c';
    } else if (theme === 'haunted') {
      darkCol = '#4c264f';
      midCol = '#8a4c94';
      lightCol = '#ca8dd4';
      hiCol = '#f2c9fa';
      barkDark = '#291f30';
      barkMid = '#463554';
      barkHi = '#6c5380';
    } else if (theme === 'india-temple' || theme === 'india-divine') {
      darkCol = '#a33c48';
      midCol = '#e87970';
      lightCol = '#ffd0b0';
      hiCol = '#fff4e0';
    } else if (season === 'autumn') {
      darkCol = '#7d261d';
      midCol = '#c94f2d';
      lightCol = '#f09448';
      hiCol = '#ffd27a';
    } else if (season === 'winter') {
      darkCol = '#7b5d74';
      midCol = '#b88ca8';
      lightCol = '#e6c8da';
      hiCol = '#faf0f6';
    }
    darkCol = this.dimHexForFog(darkCol, distAtten, fogRgb);
    midCol = this.dimHexForFog(midCol, distAtten, fogRgb);
    lightCol = this.dimHexForFog(lightCol, distAtten, fogRgb);
    hiCol = this.dimHexForFog(hiCol, distAtten, fogRgb);
    barkDark = this.dimHexForFog(barkDark, distAtten, fogRgb);
    barkMid = this.dimHexForFog(barkMid, distAtten, fogRgb);
    barkHi = this.dimHexForFog(barkHi, distAtten, fogRgb);
    const snowCol = this.dimHexForFog('#eef6ff', distAtten, fogRgb);
    const shadowCol = this.dimHexForFog('#18242e', distAtten, fogRgb);
    const backFill = `rgba(${fogRgb[0]},${fogRgb[1]},${fogRgb[2]},${(0.55 + distAtten * 0.25).toFixed(2)})`;

    const variant = seed & 1;
    const rawRows =
      variant === 0
        ? [
            "     ..'*@*'..   ",
            '   .*@o@@@o@*.   ',
            ' .*#@@@***@@@#*. ',
            '(@*#@@@#o#@@@*@) ',
            '.*o@#@@@*@*@@@#@*',
            " '~*@#*#@@@#*@*~'",
            "   '~~*==+==*~~' ",
            '     \\_ || _/    ',
            '       \\||/      ',
            '        ||       ',
            '        ||       ',
            '       /||\\      ',
            '     _/ || \\_    ',
            "    ..,:''':,..  ",
          ]
        : [
            "    ..'*o@*'..   ",
            '  .*@@*@@@*@@*.  ',
            '.*#@@@o***o@@@#*.',
            '(*@*@@@#*#@@@*@*)',
            ' .*@#@@@*@*@@@#@.',
            "  '~*@#**#@#*~'  ",
            "    '~~*==*~~'   ",
            '     \\_ || _/    ',
            '       \\||/      ',
            '       (||)      ',
            '        ||       ',
            '       /||\\      ',
            '     _/ || \\_    ',
            "    ..,:''':,..  ",
          ];

    ctx.save();
    ctx.font = `bold ${fontPx.toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const rowCount = rawRows.length;
    for (let r = 0; r < rowCount; r++) {
      let rowStr = rawRows[r];
      if (flip && r <= 6) {
        rowStr = rowStr
          .split('')
          .reverse()
          .map((c) => (c === '(' ? ')' : c === ')' ? '(' : c === '/' ? '\\' : c === '\\' ? '/' : c))
          .join('');
      }
      const heightFrac = Math.max(0, 1 - r / (rowCount - 1));
      const rowSway = r <= 6 ? sway * (0.45 + heightFrac * 0.55) : r <= 8 ? sway * 0.25 : 0;
      const cy = by - (rowCount - 1 - r) * cellH;
      const isCanopy = r <= 6;
      const isGround = r === rowCount - 1;
      const isTopSnowRow = snowBuildup > 0.25 && r <= 2;

      this.drawAsciiRowWithBacking(
        ctx,
        rowStr,
        bx + rowSway,
        cy,
        cellW,
        cellH,
        (ch, colIdx) => {
          if (isGround) {
            if (ch === "'" || ch === ',') return season === 'spring' ? lightCol : midCol;
            return shadowCol;
          }
          if (!isCanopy) {
            if (colIdx <= 6) return barkHi;
            if (ch === '|' && colIdx >= 8) return barkMid;
            return barkDark;
          }
          if (isTopSnowRow && (ch === '*' || ch === '.' || ch === "'" || (snowBuildup > 0.55 && ch === 'o'))) {
            return snowCol;
          }
          if (r === 6 || ch === '~' || ch === '=' || ch === '+') return ch === '=' || ch === '+' ? barkMid : darkCol;
          if (r === 5) return ch === '@' ? midCol : darkCol;
          if (ch === '*' || ch === "'") return r <= 2 ? hiCol : lightCol;
          if (ch === 'o' || ch === '.') return lightCol;
          if (ch === '(' || ch === ')') return darkCol;
          if (ch === '#') return midCol;
          return r <= 2 ? hiCol : colIdx < rowStr.length * 0.52 ? lightCol : midCol;
        },
        backFill
      );
    }

    // 3 tiny drifting ASCII blossom petals
    const petalGlyphs = ['*', "'", ','];
    ctx.fillStyle = hiCol;
    for (let i = 0; i < 3; i++) {
      const drift = (tSec * 0.55 + rng(40 + i) * 7) % 1;
      const px = bx + (rng(50 + i) - 0.5) * 58 * scale + Math.sin(tSec * 2 + i * 2) * 5 * scale + sway * 0.6;
      const py = by - 56 * scale + drift * 52 * scale;
      ctx.globalAlpha = Math.sin(drift * Math.PI) * 0.85;
      ctx.fillText(petalGlyphs[i], px, py);
    }

    ctx.restore();
  }

  private drawCrispBambooGrove25D(
    ctx: CanvasRenderingContext2D,
    basePt: { x: number; y: number; depth: number },
    s: number,
    season: SeasonType,
    snowBuildup: number,
    seed: number,
    tSec: number,
    distAtten = 1,
    fogRgb: [number, number, number] = [10, 18, 26]
  ): void {
    if (s <= 0.12) return;
    const rng = (offset: number): number => {
      const x = Math.sin((seed + offset * 91.7) * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };

    const bx = basePt.x;
    const by = basePt.y;
    const scale = s * (0.92 + rng(1) * 0.18);
    const cellW = 4.4 * scale;
    const cellH = 5.4 * scale;
    const fontPx = Math.max(5.5, 8.2 * scale);
    const sway = Math.sin(tSec * 1.45 + (seed & 0xff) * 0.13) * 2.5 * scale;
    const flip = (seed & 2) !== 0;

    const isAutumn = season === 'autumn';
    const isWinter = season === 'winter';
    const stalkDark = this.dimHexForFog(isAutumn ? '#4b5724' : '#24522a', distAtten, fogRgb);
    const stalkMid = this.dimHexForFog(isAutumn ? '#899639' : '#4f9e48', distAtten, fogRgb);
    const stalkHi = this.dimHexForFog(isAutumn ? '#bfd064' : '#96db72', distAtten, fogRgb);
    const nodeRingCol = this.dimHexForFog(isAutumn ? '#e2eb9a' : '#c6f0aa', distAtten, fogRgb);
    const leafDark = this.dimHexForFog(isAutumn ? '#6b6d24' : isWinter ? '#355c3f' : '#327536', distAtten, fogRgb);
    const leafMid = this.dimHexForFog(isAutumn ? '#b0ac35' : isWinter ? '#568c5c' : '#5ab04e', distAtten, fogRgb);
    const leafHi = this.dimHexForFog(isAutumn ? '#e0d562' : isWinter ? '#89ba85' : '#99e06e', distAtten, fogRgb);
    const snowCol = this.dimHexForFog('#eef6ff', distAtten, fogRgb);
    const shadowCol = this.dimHexForFog('#16241a', distAtten, fogRgb);
    const backFill = `rgba(${fogRgb[0]},${fogRgb[1]},${fogRgb[2]},${(0.55 + distAtten * 0.25).toFixed(2)})`;

    const rawRows = [
      "   ,'\\  |  /`,   ",
      '  ~/\\\\  H  //\\~  ',
      "  '  \\==+==/  '  ",
      '      | | |      ',
      " ,'\\  H | H  /`, ",
      '~/\\\\ /|\\|/\\\\ //\\~',
      "'   \\|  |  |/   '",
      '     |  H  |     ',
      '     H  |  |  /\\ ',
      '     |  |  H /\\\\ ',
      "     |  H  |  '  ",
      '     H  |  |     ',
      '     |  |  H     ',
      '     |  H  |     ',
      '    [|][|][|]    ',
      "   ..,:'''::,..  ",
    ];

    ctx.save();
    ctx.font = `bold ${fontPx.toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const rowCount = rawRows.length;
    for (let r = 0; r < rowCount; r++) {
      let rowStr = rawRows[r];
      if (flip) {
        rowStr = rowStr
          .split('')
          .reverse()
          .map((c) => (c === '/' ? '\\' : c === '\\' ? '/' : c === '[' ? ']' : c === ']' ? '[' : c))
          .join('');
      }
      const heightFrac = Math.max(0, 1 - r / (rowCount - 1));
      const rowSway = sway * heightFrac * heightFrac;
      const cy = by - (rowCount - 1 - r) * cellH;
      const isGround = r === rowCount - 1;
      const isTopSnowRow = snowBuildup > 0.28 && r <= 2;

      this.drawAsciiRowWithBacking(
        ctx,
        rowStr,
        bx + rowSway,
        cy,
        cellW,
        cellH,
        (ch, colIdx) => {
          if (isGround) {
            return ch === "'" || ch === ',' ? leafDark : shadowCol;
          }
          if (ch === 'H' || ch === '+' || ch === '=') {
            return nodeRingCol;
          }
          if (ch === '|' || ch === '[' || ch === ']') {
            if (colIdx <= 6) return stalkHi;
            if (colIdx <= 9) return stalkMid;
            return stalkDark;
          }
          // Twig branches & drooping lanceolate leaf blades
          if (isTopSnowRow && (ch === '~' || ch === "'" || ch === ',')) {
            return snowCol;
          }
          if (ch === "'" || ch === ',' || ch === '~') return leafHi;
          if (r <= 2 || r === 4 || r === 8) return colIdx < rowStr.length * 0.5 ? leafHi : leafMid;
          return ch === '/' ? leafMid : leafDark;
        },
        backFill
      );
    }

    ctx.restore();
  }

  private drawCrispAsciiLantern25D(
    ctx: CanvasRenderingContext2D,
    basePt: { x: number; y: number; depth: number },
    s: number,
    isBrazier: boolean,
    snowBuildup: number,
    seed: number,
    tSec: number,
    distAtten = 1,
    fogRgb: [number, number, number] = [10, 18, 26]
  ): void {
    if (s <= 0.12) return;
    const bx = basePt.x;
    const by = basePt.y;
    const scale = s;
    const cellW = 4.8 * scale;
    const cellH = 5.4 * scale;
    const fontPx = Math.max(5.5, 8.6 * scale);
    const flicker = Math.sin(tSec * 9.2 + (seed & 0xff) * 0.7) * 0.5 + Math.sin(tSec * 15.7 + seed * 0.3) * 0.5;
    const frameIdx = Math.abs(Math.floor(tSec * 6.5 + (seed & 7))) % 4;

    const stoneDark = this.dimHexForFog(isBrazier ? '#383d46' : '#616873', distAtten, fogRgb);
    const stoneMid = this.dimHexForFog(isBrazier ? '#58606d' : '#8f97a3', distAtten, fogRgb);
    const stoneHi = this.dimHexForFog(isBrazier ? '#7c8594' : '#c8d0dc', distAtten, fogRgb);
    const snowCol = this.dimHexForFog('#eef6ff', distAtten, fogRgb);
    const shadowCol = this.dimHexForFog('#181c22', distAtten, fogRgb);
    // Keep warm flame glow luminous even in night/fog!
    const flameAtten = Math.min(1, distAtten + 0.32);
    const flameGold = this.dimHexForFog('#ffe27a', flameAtten, fogRgb);
    const flameCore = this.dimHexForFog('#fff7c2', flameAtten, fogRgb);
    const flameOrange = this.dimHexForFog('#ff8c38', flameAtten, fogRgb);
    const backFill = `rgba(${fogRgb[0]},${fogRgb[1]},${fogRgb[2]},${(0.60 + distAtten * 0.24).toFixed(2)})`;

    ctx.save();

    // Soft radial warm lantern / brazier glow halo
    const glowY = by - (isBrazier ? 24 : 36) * scale;
    const glowR = (isBrazier ? 28 : 34) * scale * (0.94 + flicker * 0.08);
    const glowAlpha = (isBrazier ? 0.30 : 0.24) * flameAtten * (0.92 + flicker * 0.12);
    const grad = ctx.createRadialGradient(bx, glowY, 1, bx, glowY, glowR);
    grad.addColorStop(0, `rgba(255, 206, 92, ${glowAlpha.toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(255, 138, 44, ${(glowAlpha * 0.42).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, glowY, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `bold ${fontPx.toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (isBrazier) {
      const topFlames = ['  ~^~  ', '  ^*~  ', '  ~*~  ', '  ^~^  '];
      const coreFlames = [' (*@*) ', ' (~O~) ', ' (*O*) ', ' (^@^) '];
      const rows = [
        ` ${topFlames[frameIdx]} `,
        ` ${coreFlames[frameIdx]} `,
        ' \\^###^/ ',
        '  \\===/  ',
        '  /| |\\  ',
        ' //   \\\\ ',
        '[_=====_]',
        "..'''''..",
      ];
      const rowCount = rows.length;
      for (let r = 0; r < rowCount; r++) {
        const cy = by - (rowCount - 1 - r) * cellH;
        this.drawAsciiRowWithBacking(
          ctx,
          rows[r],
          bx,
          cy,
          cellW,
          cellH,
          (ch, colIdx) => {
            if (r === rowCount - 1) return ch === "'" ? flameOrange : shadowCol;
            if (r === 0) return ch === '^' ? flameGold : flameOrange;
            if (r === 1) return ch === '@' || ch === 'O' ? flameCore : ch === '*' || ch === '~' || ch === '^' ? flameGold : flameOrange;
            if (r === 2 && (ch === '^' || ch === '#')) return ch === '^' ? flameOrange : stoneMid;
            if (colIdx <= 3) return stoneHi;
            if (ch === '=' || ch === '_') return stoneMid;
            return stoneDark;
          },
          backFill
        );
      }
    } else {
      // Classic Japanese tōrō stone lantern (inspired by the 3D temple lamp!)
      const fireBoxes = ['|[*@*]|', '|[*O*]|', '|[@*@]|', '|[*#*]|'];
      const rows = [
        '    ^    ',
        '   /=\\   ',
        ' _/===\\_ ',
        '/-------\\',
        ' |#####| ',
        ` ${fireBoxes[frameIdx]} `,
        ' |=====| ',
        '  || ||  ',
        '  || ||  ',
        ' _||_||_ ',
        '[=======]',
        "..'''''..",
      ];
      const rowCount = rows.length;
      for (let r = 0; r < rowCount; r++) {
        const cy = by - (rowCount - 1 - r) * cellH;
        const isRoofSnow = snowBuildup > 0.22 && r <= 3;
        this.drawAsciiRowWithBacking(
          ctx,
          rows[r],
          bx,
          cy,
          cellW,
          cellH,
          (ch, colIdx) => {
            if (r === rowCount - 1) return ch === "'" ? flameGold : shadowCol;
            if (r === 5 && colIdx >= 2 && colIdx <= 6) {
              if (ch === '@' || ch === 'O') return flameCore;
              if (ch === '*' || ch === '#') return flameGold;
              return flameOrange;
            }
            if (r === 4 && ch === '#') return flameOrange;
            if (isRoofSnow && (r === 1 || r === 2 || ch === '/' || ch === '\\' || ch === '-' || ch === '_')) {
              return snowCol;
            }
            if (r === 0 && ch === '^') return flameGold;
            if (colIdx <= 3) return stoneHi;
            if (ch === '=' || ch === '-' || ch === '_') return stoneMid;
            return stoneDark;
          },
          backFill
        );
      }
    }

    ctx.restore();
  }

  private drawCrispChest25D(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    gZ: number,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    s: number,
    tSec: number,
    distAtten = 1,
    fogRgb: [number, number, number] = [10, 18, 26]
  ): void {
    if (s <= 0.12) return;
    const ctr = proj(wx, wy, gZ);
    const bx = ctr.x;
    const by = ctr.y;
    const scale = s;
    const cellW = 4.6 * scale;
    const cellH = 5.4 * scale;
    const fontPx = Math.max(5.5, 8.6 * scale);

    const woodDark = this.dimHexForFog('#4a270f', distAtten, fogRgb);
    const woodMid = this.dimHexForFog('#7c4620', distAtten, fogRgb);
    const woodHi = this.dimHexForFog('#a86330', distAtten, fogRgb);
    const goldAtten = Math.min(1, distAtten + 0.2);
    const goldDark = this.dimHexForFog('#8f621c', distAtten, fogRgb);
    const goldMid = this.dimHexForFog('#e5b64c', goldAtten, fogRgb);
    const goldHi = this.dimHexForFog('#ffe896', Math.min(1, distAtten + 0.26), fogRgb);
    const keyHole = this.dimHexForFog('#1d1108', distAtten, fogRgb);
    const shadowCol = this.dimHexForFog('#161c22', distAtten, fogRgb);
    const backFill = `rgba(${fogRgb[0]},${fogRgb[1]},${fogRgb[2]},${(0.62 + distAtten * 0.24).toFixed(2)})`;

    // Pure-ASCII wooden treasure chest with vaulted lid, brass straps & keyhole clasp
    const rows = [
      '  ._______.  ',
      ' /#===#===#\\ ',
      '|#===#=#===#|',
      '|===#[O]#===|',
      '|---#---#---|',
      '[_==#===#==_]',
      " ..:''''':.. ",
    ];

    ctx.save();
    ctx.font = `bold ${fontPx.toFixed(1)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const rowCount = rows.length;
    for (let r = 0; r < rowCount; r++) {
      const cy = by - (rowCount - 1 - r) * cellH;
      this.drawAsciiRowWithBacking(
        ctx,
        rows[r],
        bx,
        cy,
        cellW,
        cellH,
        (ch, colIdx) => {
          if (r === rowCount - 1) {
            return ch === "'" ? goldMid : shadowCol;
          }
          // Ornate brass keyhole lockplate in center of front face
          if (r === 3 && colIdx >= 5 && colIdx <= 7) {
            return ch === 'O' ? keyHole : goldHi;
          }
          // Twin vertical brass straps & gold rim brackets
          if (ch === '#') return r <= 2 ? goldHi : goldMid;
          if (ch === '|' || ch === '/' || ch === '\\' || ch === '[' || ch === ']') {
            return colIdx <= 2 ? goldHi : goldMid;
          }
          if (ch === '_' || ch === '.') {
            return r === 0 ? goldHi : goldDark;
          }
          // Mahogany plank lid & body shading
          if (r === 1) return woodHi;
          if (r === 2) return colIdx < 6 ? woodHi : woodMid;
          if (r === 4) return woodDark;
          return woodMid;
        },
        backFill
      );
    }

    // 3 gentle drifting pure-ASCII golden glint sparkles above the chest lid
    const sparkleChars = ['*', '+', "'"];
    for (let i = 0; i < 3; i++) {
      const phase = (tSec * 0.9 + i * 0.37 + (wx + wy) * 0.19) % 1;
      const gx = bx + Math.sin(tSec * 2.1 + i * 2.4) * 18 * scale;
      const gy = by - 36 * scale - phase * 12 * scale;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.9;
      ctx.fillStyle = i === 0 ? goldHi : goldMid;
      ctx.fillText(sparkleChars[i], gx, gy);
    }

    ctx.restore();
  }

  private drawGoldenGuideway25D(
    ctx: CanvasRenderingContext2D,
    view: IsometricViewParams,
    target: TargetMarkerSnapshot,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    getTile: (wx: number, wy: number) => TileType,
    getBaseElev: ((wx: number, wy: number) => number) | undefined,
    tileWPx: number
  ): void {
    const tSec = view.elapsedSec;
    const s = tileWPx / 42;
    const pts = computeGuidewayPathPoints(
      view.playerX,
      view.playerY,
      target.worldX,
      target.worldY,
      11.5,
      1.35,
      tSec,
      1.1
    );

    ctx.save();
    // 1. Ground stepping-stone chevrons pointing smoothly toward the mission target
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const gZ = getTileElevationInfo(getTile(p.x, p.y), p.x, p.y, getTile, getBaseElev).groundZ;
      const cur = proj(p.x, p.y, gZ + 0.08);
      const ahead = proj(
        p.x + (target.worldX - view.playerX) * 0.04,
        p.y + (target.worldY - view.playerY) * 0.04,
        gZ + 0.08
      );
      const ang = Math.atan2(ahead.y - cur.y, ahead.x - cur.x);
      const fade = (1 - p.t * 0.42) * (0.68 + 0.32 * Math.sin(tSec * 5.2 - i * 0.95));

      ctx.save();
      ctx.translate(cur.x, cur.y);
      ctx.rotate(ang);
      ctx.globalAlpha = fade;

      // Soft warm outer chevron glow
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 4.2 * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.8 * s, -4.4 * s);
      ctx.lineTo(3.2 * s, 0);
      ctx.lineTo(-4.8 * s, 4.4 * s);
      ctx.stroke();

      // Crisp bright ivory-gold inner chevron
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.9 * s;
      ctx.beginPath();
      ctx.moveTo(-4.8 * s, -4.4 * s);
      ctx.lineTo(3.2 * s, 0);
      ctx.lineTo(-4.8 * s, 4.4 * s);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Pulsing golden ring & floating distance tag at target when inside visible range
    const dist = Math.hypot(target.worldX - view.playerX, target.worldY - view.playerY);
    if (dist <= 18) {
      const tz = getTileElevationInfo(
        getTile(target.worldX, target.worldY),
        target.worldX,
        target.worldY,
        getTile,
        getBaseElev
      ).groundZ;
      const tpt = proj(target.worldX, target.worldY, tz + 0.08);
      const pulseR = (18 + Math.sin(tSec * 4.5) * 4) * s;
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.1 * s;
      ctx.beginPath();
      ctx.ellipse(tpt.x, tpt.y, pulseR, pulseR * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      const kindWord =
        target.kind === 'relic'
          ? 'RELIC'
          : target.kind === 'portal'
            ? 'PORTAL'
            : target.kind === 'cave'
              ? 'CAVE'
              : target.kind === 'bird'
                ? 'CONDOR'
                : 'SHRINE';
      const label = `◆ ${kindWord} ${target.dist}m`;
      const bob = Math.sin(tSec * 4) * 3 * s;
      ctx.globalAlpha = 0.96;
      ctx.font = `bold ${Math.max(10, Math.round(10.5 * s))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = 'rgba(8, 7, 10, 0.92)';
      ctx.strokeText(label, tpt.x, tpt.y - 46 * s + bob);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(label, tpt.x, tpt.y - 46 * s + bob);
    }

    ctx.restore();
  }

  private drawCrispSamuraiHero(
    ctx: CanvasRenderingContext2D,
    view: IsometricViewParams,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    tileWPx: number,
    heightScalePx: number
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    const groundPt = proj(view.playerX, view.playerY, view.playerGroundZ);
    const bodyPt = proj(view.playerX, view.playerY, view.playerZ);
    const airHeight = Math.max(0, view.playerZ - view.playerGroundZ);

    const stanceCfg = STANCES[view.stance];
    const swordDef = SWORDS[view.equippedSword];

    // Compute screen-space isometric facing vector from playerAngle
    const aimPt = proj(
      view.playerX + Math.cos(view.playerAngle) * 1.15,
      view.playerY + Math.sin(view.playerAngle) * 1.15,
      view.playerGroundZ
    );
    const aimDx = aimPt.x - groundPt.x;
    const aimDy = aimPt.y - groundPt.y;
    const aimScreenAngle = Math.atan2(aimDy, aimDx);

    const s = Math.max(1.12, (tileWPx / 42) * 1.28);
    const stride = Math.sin(view.walkDistance * 5.2) * 4 * s;
    const breathe = Math.sin(view.elapsedSec * 3.5) * 1.2 * s;

    ctx.save();

    // 1. Grounded Contact Shadow (shrinks & softens cleanly as hero jumps upward along Z!)
    const shadowScale = Math.max(0.42, 1 - airHeight * 0.24);
    const shadowAlpha = Math.max(0.24, 0.64 - airHeight * 0.16);
    ctx.fillStyle = `rgba(3, 10, 14, ${shadowAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y + 3 * s, 16 * s * shadowScale, 8 * s * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Airborne altitude ring when jumping onto steps/ledges
    if (airHeight > 0.08) {
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(groundPt.x, groundPt.y + 3 * s, 19 * s * shadowScale, 9.5 * s * shadowScale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Crisp Directional Facing Indicator (stance ring + luminous chevron arrow)
    ctx.strokeStyle = stanceCfg.colorHex;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y + 2 * s, 21 * s, 10.5 * s, 0, aimScreenAngle - 0.65, aimScreenAngle + 0.65);
    ctx.stroke();

    const arrowTipX = groundPt.x + Math.cos(aimScreenAngle) * 28 * s;
    const arrowTipY = groundPt.y + Math.sin(aimScreenAngle) * 15 * s;
    ctx.fillStyle = stanceCfg.colorHex;
    ctx.beginPath();
    ctx.moveTo(arrowTipX, arrowTipY);
    ctx.lineTo(
      arrowTipX - Math.cos(aimScreenAngle - 0.52) * 8 * s,
      arrowTipY - Math.sin(aimScreenAngle - 0.52) * 5 * s
    );
    ctx.lineTo(
      arrowTipX - Math.cos(aimScreenAngle + 0.52) * 8 * s,
      arrowTipY - Math.sin(aimScreenAngle + 0.52) * 5 * s
    );
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    const hx = bodyPt.x;
    const hy = bodyPt.y - breathe;

    // 3. 360 Cyclone / Sky Plunge / Burst Ground Shockwave Rings
    if (view.cycloneFlash > 0.02) {
      const r = (24 + (1 - view.cycloneFlash) * 56) * s;
      ctx.strokeStyle = `rgba(94, 234, 212, ${view.cycloneFlash.toFixed(2)})`;
      ctx.lineWidth = 4 * s;
      ctx.beginPath();
      ctx.ellipse(hx, hy - 10 * s, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (view.plungeFlash > 0.02) {
      const r = (26 + (1 - view.plungeFlash) * 72) * s;
      ctx.strokeStyle = `rgba(216, 180, 254, ${view.plungeFlash.toFixed(2)})`;
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.ellipse(groundPt.x, groundPt.y, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Dash Afterimage Ghost Trail
    if (view.dashTimer > 0) {
      ctx.fillStyle = `rgba(${stanceCfg.rgb[0]},${stanceCfg.rgb[1]},${stanceCfg.rgb[2]},0.32)`;
      ctx.beginPath();
      ctx.ellipse(hx - Math.cos(aimScreenAngle) * 14 * s, hy - 14 * s, 11 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Crisp High-Detail Samurai Character Silhouette
    const hitTint = view.playerHitFlash > 0;

    // Hakama Legs
    ctx.strokeStyle = hitTint ? '#ffffff' : '#1e2530';
    ctx.lineWidth = 4.2 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hx - 4 * s, hy - 9 * s);
    ctx.lineTo(hx - 5 * s + stride * 0.5, hy + 1 * s);
    ctx.moveTo(hx + 4 * s, hy - 9 * s);
    ctx.lineTo(hx + 5 * s - stride * 0.5, hy + 1 * s);
    ctx.stroke();

    // Flowing Haori Cloak behind hero
    const cloakTailX = hx - Math.cos(aimScreenAngle) * 12 * s;
    const cloakTailY = hy - 8 * s - Math.sin(aimScreenAngle) * 5 * s;
    ctx.fillStyle = hitTint ? '#ffffff' : '#2c2233';
    ctx.strokeStyle = stanceCfg.colorHex;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hx - 8 * s, hy - 23 * s);
    ctx.lineTo(hx + 8 * s, hy - 23 * s);
    ctx.lineTo(cloakTailX + 8 * s, cloakTailY + 3 * s);
    ctx.lineTo(cloakTailX - 8 * s, cloakTailY + 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored Torso & Elemental Obi Sash
    ctx.fillStyle = hitTint ? '#ffffff' : '#171c26';
    ctx.beginPath();
    ctx.roundRect(hx - 7.5 * s, hy - 26 * s, 15 * s, 18 * s, 3 * s);
    ctx.fill();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Glowing Elemental Sash across waist
    ctx.fillStyle = stanceCfg.colorHex;
    ctx.fillRect(hx - 7.5 * s, hy - 14 * s, 15 * s, 3.2 * s);

    // Samurai Straw Kasa Hat (iconic silhouette with gleaming golden rim & red cord)
    ctx.fillStyle = hitTint ? '#ffffff' : '#e6c589';
    ctx.strokeStyle = '#6b4c24';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 39 * s);
    ctx.lineTo(hx + 15.5 * s, hy - 28.5 * s);
    ctx.quadraticCurveTo(hx, hy - 24.5 * s, hx - 15.5 * s, hy - 28.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing crest jewel on hat apex
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(hx, hy - 35 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // Off-hand Ward Shield Buckler (when unlocked & active)
    if (view.shieldActive) {
      const shX = hx - Math.cos(aimScreenAngle + 1.1) * 11 * s;
      const shY = hy - 18 * s;
      ctx.fillStyle = view.shieldBlockFlash > 0 ? '#fef08a' : '#291c1e';
      ctx.strokeStyle = '#f5d27a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(shX, shY, 6.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 6. Equipped Forged Katana Blade (gleaming along facing direction or sweeping through slash!)
    const swingOffset =
      view.slashProgress > 0
        ? (view.slashComboStep === 2 ? 1 : -1) * (-1.35 + view.slashProgress * 2.7)
        : 0.42;
    const bladeAng = aimScreenAngle + swingOffset;
    const handX = hx + Math.cos(bladeAng) * 8 * s;
    const handY = hy - 18 * s + Math.sin(bladeAng) * 4 * s;
    const tipX = handX + Math.cos(bladeAng) * 24 * s;
    const tipY = handY + Math.sin(bladeAng) * 14 * s;

    // Blade glow halo
    ctx.strokeStyle = swordDef.colorHex;
    ctx.lineWidth = 5 * s;
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Razor steel core
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Crisp Sweeping Katana Slash Crescent Ribbon + Vibrant Elemental Trailing ASCII Characters!
    const trailProfile = resolveElementalTrailProfile(view.stance, view.equippedSword);
    if (view.slashProgress > 0 && view.slashProgress < 0.98) {
      const p = view.slashProgress;
      const fade = Math.sin(p * Math.PI);
      const swingDir = view.slashComboStep === 2 ? 1 : -1;
      const arcSpan = view.slashComboStep === 3 ? 2.25 : 1.85;
      const arcStart = swingDir > 0 ? bladeAng - arcSpan : bladeAng;
      const arcEnd = swingDir > 0 ? bladeAng : bladeAng + arcSpan;

      ctx.strokeStyle = trailProfile.primaryHex;
      ctx.lineWidth = (view.slashComboStep === 3 ? 6.5 : 4.5) * s * fade;
      ctx.globalAlpha = 0.72 * fade;
      ctx.beginPath();
      ctx.ellipse(hx, hy - 15 * s, 36 * s, 19 * s, 0, arcStart, arcEnd);
      ctx.stroke();

      ctx.strokeStyle = trailProfile.hotHex;
      ctx.lineWidth = 2.0 * s * fade;
      ctx.globalAlpha = 0.92 * fade;
      ctx.beginPath();
      ctx.ellipse(hx, hy - 15 * s, 33 * s, 17 * s, 0, arcStart, arcEnd);
      ctx.stroke();

      // Vibrant multi-ring trailing elemental ASCII characters peeling directly behind the sword blade!
      const prevFont = ctx.font;
      const prevAlign = ctx.textAlign;
      const prevBaseline = ctx.textBaseline;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const drawAsciiArc = (headAng: number, dir: number, radiusMult: number, seedOffset: number) => {
        const rings = [
          { rx: 41 * s * radiusMult, ry: 22 * s * radiusMult, count: 14, tier: 2 as const, fontScale: 10.5 },
          { rx: 33 * s * radiusMult, ry: 17.5 * s * radiusMult, count: 11, tier: 1 as const, fontScale: 12.0 },
          { rx: 24 * s * radiusMult, ry: 13 * s * radiusMult, count: 7, tier: 0 as const, fontScale: 10.5 },
        ];
        for (let rIdx = 0; rIdx < rings.length; rIdx++) {
          const ring = rings[rIdx];
          const fontPx = Math.max(8, Math.round(ring.fontScale * s));
          ctx.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
          for (let i = 0; i < ring.count; i++) {
            const frac = i / Math.max(1, ring.count - 1); // 0 = right behind blade tip -> 1 = oldest wake tail
            const trailAng = headAng - dir * (0.08 + frac * arcSpan * 1.05);
            const crackle =
              trailProfile.crackleAmp > 0.4
                ? Math.sin(i * 6.1 + rIdx * 3.7 + view.elapsedSec * 36) * 4.2 * s * trailProfile.crackleAmp
                : 0;
            const driftY = trailProfile.verticalDrift * frac * 11 * s;
            const gx = hx + Math.cos(trailAng) * (ring.rx + crackle);
            const gy = hy - 15 * s + Math.sin(trailAng) * (ring.ry + crackle * 0.55) + driftY;
            const alpha = Math.max(0.14, (1 - frac * 0.78) * Math.min(1, fade * 1.28));
            const chCode = pickTrailCharCode(
              trailProfile,
              frac < 0.28 ? 0 : ring.tier,
              i + rIdx * 13 + seedOffset,
              view.elapsedSec
            );
            const chStr = String.fromCharCode(chCode);
            const [cr, cg, cb] = sampleTrailRgb(trailProfile, 1 - frac * 0.85, i + rIdx + seedOffset);

            // Subtle dark contrast backing + luminous elemental character on top
            ctx.globalAlpha = alpha * 0.75;
            ctx.fillStyle = `rgb(${Math.round(trailProfile.glowRgb[0] * 0.35)},${Math.round(trailProfile.glowRgb[1] * 0.35)},${Math.round(trailProfile.glowRgb[2] * 0.35)})`;
            ctx.fillText(chStr, gx + 1, gy + 1);

            ctx.globalAlpha = alpha;
            ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
            ctx.fillText(chStr, gx, gy);
          }
        }
      };

      drawAsciiArc(bladeAng, swingDir, 1.0, view.slashComboStep * 17);
      // Combo Hit 3 (Twin Iaijutsu Finisher) & Mythic Blade emit a second counter-sweeping elemental ASCII echo!
      if (view.slashComboStep === 3 || view.equippedSword === 'mythic') {
        drawAsciiArc(aimScreenAngle - swingOffset * 0.85, -swingDir, 1.12, 71);
      }

      ctx.font = prevFont;
      ctx.textAlign = prevAlign;
      ctx.textBaseline = prevBaseline;
      ctx.globalAlpha = 1;
    }

    // 360° Cyclone Slash Swirling Elemental ASCII Halo in 2.5D
    if (view.cycloneFlash && view.cycloneFlash > 0.04) {
      const cf = view.cycloneFlash;
      const spin = (1 - cf) * Math.PI * 3.5;
      const fontPx = Math.max(9, Math.round(12 * s));
      ctx.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + spin;
        const rad = (26 + (1 - cf) * 24 + (i % 2) * 7) * s;
        const gx = hx + Math.cos(ang) * rad;
        const gy = hy - 14 * s + Math.sin(ang) * rad * 0.52 + trailProfile.verticalDrift * (1 - cf) * 6 * s;
        const chStr = String.fromCharCode(pickTrailCharCode(trailProfile, (i % 3) as 0 | 1 | 2, i * 5, view.elapsedSec));
        const [cr, cg, cb] = sampleTrailRgb(trailProfile, 0.35 + cf * 0.65, i);
        ctx.globalAlpha = Math.min(1, cf * 1.2);
        ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
        ctx.fillText(chStr, gx, gy);
      }
      ctx.globalAlpha = 1;
    }

    // 7. Golden Perfect Parry Guard Dome / Riposte Aura
    if (view.parryActive || view.parryFlash > 0.05) {
      const alpha = view.parryActive ? 0.85 : view.parryFlash;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
      ctx.fillStyle = `rgba(253, 224, 71, ${(alpha * 0.18).toFixed(2)})`;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.arc(hx, hy - 18 * s, 23 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (view.riposteReady) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(hx, hy - 18 * s, 21 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();

    const trailActive = view.slashProgress > 0 || view.cycloneFlash > 0.04;
    const pad = Math.max((trailActive ? 58 : 36) * s, heightScalePx * (trailActive ? 1.35 : 1.1));
    return {
      minPxX: hx - pad,
      minPxY: hy - (trailActive ? 54 : 46) * s,
      maxPxX: hx + pad,
      maxPxY: groundPt.y + (trailActive ? 24 : 16) * s,
    };
  }

  private drawCrispEnemy(
    ctx: CanvasRenderingContext2D,
    enemy: EnemyEntity,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    groundZ: number,
    hoverZ: number,
    tileWPx: number,
    tSec: number
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    return drawCrispEnemy25D(ctx, enemy, proj, groundZ, hoverZ, tileWPx, tSec);
  }

  private drawCrispCrocodile(
    ctx: CanvasRenderingContext2D,
    croc: CrocodileEntity,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    leapZ: number,
    tileWPx: number,
    tSec: number
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    return drawCrispCrocodile25D(ctx, croc, proj, leapZ, tileWPx, tSec);
  }

  private drawCrispProjectile(
    ctx: CanvasRenderingContext2D,
    p: Projectile,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    groundZ: number,
    airZ: number,
    tileWPx: number,
    tSec: number
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    const gPt = proj(p.x, p.y, groundZ);
    const pt = proj(p.x, p.y, airZ);
    const tailPt = proj(p.x - p.vx * 0.055, p.y - p.vy * 0.055, airZ);
    const s = tileWPx / 42;
    const rgbStr = `${p.r},${p.g},${p.b}`;

    ctx.save();
    // Ground contact shadow beneath airborne projectile
    ctx.fillStyle = `rgba(${rgbStr}, 0.28)`;
    ctx.beginPath();
    ctx.ellipse(gPt.x, gPt.y, 7 * s, 3.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous directional trail
    ctx.strokeStyle = `rgba(${rgbStr}, 0.72)`;
    ctx.lineWidth = (p.piercing ? 7 : 4.5) * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tailPt.x, tailPt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();

    // Glowing Energy Core
    const pulse = 1 + Math.sin(tSec * 24) * 0.16;
    const coreR = (p.piercing ? 8.5 : 5.2) * s * pulse;
    ctx.fillStyle = `rgba(${rgbStr}, 0.45)`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, coreR * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, coreR * 0.72, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return {
      minPxX: Math.min(pt.x, tailPt.x) - 14 * s,
      minPxY: Math.min(pt.y, tailPt.y) - 14 * s,
      maxPxX: Math.max(pt.x, tailPt.x) + 14 * s,
      maxPxY: gPt.y + 8 * s,
    };
  }

  /**
   * Renders a huge, unmistakable 2.5D architectural landmark centerpiece rising over each
   * monument compound (Taj Mahal marble dome & 4 minarets, Golden Temple gilded sanctum,
   * Hawa Mahal sandstone crown, India Gate arch, Himeji/Matsumoto/Osaka feudal keeps,
   * Kinkaku-ji pavilion, Five-Story Pagodas, Itsukushima Floating Torii, Tokyo Tower).
   */
  private drawGrandMonument25D(
    ctx: CanvasRenderingContext2D,
    monument: MonumentPoint,
    proj: (wx: number, wy: number, wz: number) => { x: number; y: number; depth: number },
    groundZ: number,
    tileWPx: number,
    tSec: number,
    insideInterior = false
  ): { minPxX: number; minPxY: number; maxPxX: number; maxPxY: number } {
    const base = proj(monument.x + 0.5, monument.y + 0.5, groundZ);
    const s = (tileWPx / 42) * (insideInterior ? 1.24 : 2.08); // Massive towering exterior, crisp cutaway interior!
    const cx = base.x;
    const cy = base.y;
    const [pr, pg, pb] = monument.primaryRgb;
    const [ar, ag, ab] = monument.accentRgb;
    const primary = `rgb(${pr},${pg},${pb})`;
    const primaryDark = `rgb(${Math.round(pr * 0.58)},${Math.round(pg * 0.58)},${Math.round(pb * 0.62)})`;
    const accent = `rgb(${ar},${ag},${ab})`;
    const pulse = 0.85 + 0.15 * Math.sin(tSec * 2.6);

    ctx.save();

    if (insideInterior) {
      // RPG CUTAWAY INTERIOR MODE: Roof lifts away cleanly to reveal sacred glowing sanctuary floor + iconic 2.5D centerpiece!
      const [gR, gG, gB] = computeMonumentSacredGlowColor(monument);
      const rIn = monument.interiorRadius;
      const roofZ = groundZ + 2.35;
      const rcNW = proj(monument.x - rIn, monument.y - rIn, roofZ);
      const rcNE = proj(monument.x + rIn + 1, monument.y - rIn, roofZ);
      const rcSE = proj(monument.x + rIn + 1, monument.y + rIn + 1, roofZ);
      const rcSW = proj(monument.x - rIn, monument.y + rIn + 1, roofZ);

      // Subtle warm ancient sanctuary light pool radiating across the entire interior hall
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy + 2 * s);
      ctx.scale(1, 0.48);
      const poolR = Math.max(92 * s, rIn * tileWPx * 0.96);
      const poolGrad = ctx.createRadialGradient(0, 0, 6 * s, 0, 0, poolR);
      poolGrad.addColorStop(0, `rgba(${gR},${gG},${gB},${(0.26 * pulse).toFixed(3)})`);
      poolGrad.addColorStop(0.45, `rgba(${gR},${gG},${gB},${(0.12 * pulse).toFixed(3)})`);
      poolGrad.addColorStop(1, `rgba(${gR},${gG},${gB},0)`);
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.arc(0, 0, poolR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Delicate translucent rising sacred light shafts / sunbeams behind the sanctum centerpiece
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let b = -1; b <= 1; b++) {
        const bx = cx + b * 24 * s + Math.sin(tSec * 0.8 + b * 1.9) * 3.5 * s;
        const beamH = (76 - Math.abs(b) * 14) * s;
        const beamW = (18 - Math.abs(b) * 3) * s;
        const bGrad = ctx.createLinearGradient(bx, cy + 4 * s, bx, cy - beamH);
        bGrad.addColorStop(0, `rgba(${gR},${gG},${gB},${((0.12 - Math.abs(b) * 0.025) * pulse).toFixed(3)})`);
        bGrad.addColorStop(0.55, `rgba(${gR},${gG},${gB},${((0.05 - Math.abs(b) * 0.01) * pulse).toFixed(3)})`);
        bGrad.addColorStop(1, `rgba(${gR},${gG},${gB},0)`);
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.moveTo(bx - beamW * 0.55, cy + 4 * s);
        ctx.lineTo(bx + beamW * 0.55, cy + 4 * s);
        ctx.lineTo(bx + beamW * 0.28, cy - beamH);
        ctx.lineTo(bx - beamW * 0.28, cy - beamH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Subtle dashed architectural roofline cutaway frame
      ctx.save();
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.34)`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(rcNW.x, rcNW.y);
      ctx.lineTo(rcNE.x, rcNE.y);
      ctx.lineTo(rcSE.x, rcSE.y);
      ctx.lineTo(rcSW.x, rcSW.y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Ornate inlaid geometric floor medallion under the centerpiece
      ctx.fillStyle = `rgba(${pr},${pg},${pb},0.16)`;
      ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.68 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2 * s, 56 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = `rgba(${pr},${pg},${pb},0.55)`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2 * s, 40 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Contact shadow beneath interior centerpiece
      ctx.fillStyle = 'rgba(4, 10, 14, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4 * s, 32 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      let crownY = cy - 64 * s;
      const arch = monument.architecture;

      if (arch === 'taj-mahal') {
        // Octagonal pierced Makrana marble jali screen + twin inlaid cenotaphs + hanging Mughal brass lamp
        ctx.fillStyle = '#f4efe6';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - 26 * s, cy - 16 * s, 52 * s, 18 * s);
        ctx.strokeRect(cx - 26 * s, cy - 16 * s, 52 * s, 18 * s);
        // Twin marble cenotaph tombs
        ctx.fillStyle = '#fffdf7';
        ctx.strokeStyle = '#a89f90';
        ctx.fillRect(cx - 14 * s, cy - 26 * s, 11 * s, 14 * s);
        ctx.strokeRect(cx - 14 * s, cy - 26 * s, 11 * s, 14 * s);
        ctx.fillRect(cx + 3 * s, cy - 24 * s, 9 * s, 12 * s);
        ctx.strokeRect(cx + 3 * s, cy - 24 * s, 9 * s, 12 * s);
        // Hanging gold brass Cairo sanctuary lamp
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 58 * s);
        ctx.lineTo(cx, cy - 38 * s);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 224, 128, ${(0.92 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy - 34 * s, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
        crownY = cy - 64 * s;
      } else if (arch === 'golden-temple') {
        // Gilded Palki Sahib ceremonial golden canopy & glowing sacred scripture dais
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - 26 * s, cy - 12 * s, 52 * s, 14 * s);
        ctx.strokeRect(cx - 26 * s, cy - 12 * s, 52 * s, 14 * s);
        // Four slender gold pillars
        for (const px of [-20, -8, 8, 20]) {
          ctx.fillStyle = '#fde047';
          ctx.fillRect(cx + px * s - 2 * s, cy - 42 * s, 4 * s, 30 * s);
        }
        // Golden lotus canopy dome
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(cx - 26 * s, cy - 42 * s);
        ctx.quadraticCurveTo(cx, cy - 64 * s, cx + 26 * s, cy - 42 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Saffron draped scripture cushion + divine glow
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(cx - 12 * s, cy - 22 * s, 24 * s, 10 * s);
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.85 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy - 26 * s, 7 * s, 0, Math.PI * 2);
        ctx.fill();
        crownY = cy - 68 * s;
      } else if (arch === 'hawa-mahal') {
        // Rose-sandstone lotus courtyard fountain with rippling teal water & floating diyas
        ctx.fillStyle = '#d97768';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 4 * s, 28 * s, 13 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 5 * s, 21 * s, 9 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fountain spire & arcs of water
        ctx.fillStyle = '#f4a28c';
        ctx.fillRect(cx - 4 * s, cy - 30 * s, 8 * s, 24 * s);
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx, cy - 30 * s);
          ctx.quadraticCurveTo(cx + side * 12 * s, cy - 42 * s * pulse, cx + side * 16 * s, cy - 8 * s);
          ctx.stroke();
        }
        crownY = cy - 52 * s;
      } else if (arch === 'india-gate') {
        // Amar Jawan Jyoti black marble memorial plinth with roaring eternal flame
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - 22 * s, cy - 16 * s, 44 * s, 18 * s);
        ctx.strokeRect(cx - 22 * s, cy - 16 * s, 44 * s, 18 * s);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.ellipse(cx, cy - 30 * s, 9 * s, 16 * s * pulse, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, cy - 26 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        crownY = cy - 56 * s;
      } else if (arch === 'todai-ji') {
        // Colossal Bronze Great Buddha (Daibutsu) seated on golden lotus pedestal
        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 6 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Radiant golden halo mandorla
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.82 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy - 38 * s, 22 * s, 0, Math.PI * 2);
        ctx.stroke();
        // Seated bronze torso & head
        ctx.fillStyle = '#5c4b3a';
        ctx.strokeStyle = '#d4af37';
        ctx.beginPath();
        ctx.moveTo(cx - 20 * s, cy - 8 * s);
        ctx.lineTo(cx - 12 * s, cy - 36 * s);
        ctx.lineTo(cx + 12 * s, cy - 36 * s);
        ctx.lineTo(cx + 20 * s, cy - 8 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy - 46 * s, 10 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        crownY = cy - 66 * s;
      } else if (arch === 'tokyo-tower') {
        // Luminous sky-deck compass observatory & holographic glass spire core
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 6 * s, 24 * s, 11 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = primary;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(cx - 12 * s, cy - 6 * s);
        ctx.lineTo(cx, cy - 58 * s);
        ctx.lineTo(cx + 12 * s, cy - 6 * s);
        ctx.stroke();
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.9 * pulse).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy - 58 * s, 5 * s, 0, Math.PI * 2);
        ctx.fill();
        crownY = cy - 68 * s;
      } else {
        // Japanese Castles, Pagodas, Kinkaku-ji & Great Torii Sanctums: Lacquer Daimyo Dais / Reliquary Altar
        ctx.fillStyle = '#7f1d1d';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.fillRect(cx - 24 * s, cy - 14 * s, 48 * s, 16 * s);
        ctx.strokeRect(cx - 24 * s, cy - 14 * s, 48 * s, 16 * s);
        // Ornate gilded armor / reliquary spire centerpiece
        ctx.fillStyle = primary;
        ctx.strokeStyle = '#fef08a';
        ctx.fillRect(cx - 11 * s, cy - 42 * s, 22 * s, 28 * s);
        ctx.strokeRect(cx - 11 * s, cy - 42 * s, 22 * s, 28 * s);
        // Crescent samurai crest / golden finial
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy - 48 * s, 10 * s, Math.PI * 0.15, Math.PI * 0.85, false);
        ctx.stroke();
        // Glowing incense braziers flanking the dais
        for (const bx of [-20, 20]) {
          ctx.fillStyle = `rgba(255, 210, 110, ${(0.88 * pulse).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx + bx * s, cy - 18 * s, 4.5 * s, 0, Math.PI * 2);
          ctx.fill();
        }
        crownY = cy - 64 * s;
      }

      // Sleek Interior Sanctum Plaque
      const label = `★ INTERIOR SANCTUM · ${monument.name.toUpperCase()} · PEACEFUL ZONE`;
      ctx.font = 'bold 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const textW = ctx.measureText(label).width;
      const pillW = textW + 18;
      const pillH = 20;
      const pillY = crownY - 12;

      ctx.fillStyle = 'rgba(10, 16, 22, 0.90)';
      ctx.fillRect(cx - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH);
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(cx - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH);
      ctx.fillStyle = '#5eead4';
      ctx.fillText(label, cx, pillY + 0.5);

      ctx.restore();
      return {
        minPxX: Math.min(rcNW.x, rcSW.x, cx - pillW * 0.5) - 10,
        minPxY: Math.min(rcNW.y, pillY - 14) - 10,
        maxPxX: Math.max(rcNE.x, rcSE.x, cx + pillW * 0.5) + 10,
        maxPxY: Math.max(rcSE.y, cy + 32 * s) + 10,
      };
    }

    // 1. EXTERIOR MODE: Warm sacred light spilling gently from the 4 cardinal entrance archways + grand contact shadow
    {
      const [gR, gG, gB] = computeMonumentSacredGlowColor(monument);
      const rArch = monument.interiorRadius + 0.4;
      const archSpills: ReadonlyArray<[number, number]> = [
        [monument.x + 0.5, monument.y + 0.5 + rArch],
        [monument.x + 0.5, monument.y + 0.5 - rArch],
        [monument.x + 0.5 + rArch, monument.y + 0.5],
        [monument.x + 0.5 - rArch, monument.y + 0.5],
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [ax, ay] of archSpills) {
        const apt = proj(ax, ay, groundZ + 0.08);
        ctx.save();
        ctx.translate(apt.x, apt.y);
        ctx.scale(1, 0.52);
        const spillR = tileWPx * 1.15;
        const sg = ctx.createRadialGradient(0, 0, 2, 0, 0, spillR);
        sg.addColorStop(0, `rgba(${gR},${gG},${gB},${(0.24 * pulse).toFixed(3)})`);
        sg.addColorStop(0.5, `rgba(${gR},${gG},${gB},${(0.09 * pulse).toFixed(3)})`);
        sg.addColorStop(1, `rgba(${gR},${gG},${gB},0)`);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, spillR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(4, 10, 14, 0.46)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6 * s, 68 * s, 30 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(${ar},${ag},${ab},${(0.45 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4 * s, 62 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    let crownY = cy - 118 * s;

    if (monument.architecture === 'taj-mahal') {
      // Grand raised marble plinth
      ctx.fillStyle = '#e7dfd0';
      ctx.strokeStyle = '#8b8378';
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 58 * s, cy - 14 * s, 116 * s, 18 * s);
      ctx.strokeRect(cx - 58 * s, cy - 14 * s, 116 * s, 18 * s);

      // Four slender towering corner minarets
      const minarets = [
        { ox: -54 * s, oy: -4 * s, h: 72 * s, w: 7 * s },
        { ox: 54 * s, oy: -4 * s, h: 72 * s, w: 7 * s },
        { ox: -40 * s, oy: -14 * s, h: 60 * s, w: 5.5 * s },
        { ox: 40 * s, oy: -14 * s, h: 60 * s, w: 5.5 * s },
      ];
      for (const mn of minarets) {
        ctx.fillStyle = primary;
        ctx.strokeStyle = '#9e9588';
        ctx.lineWidth = 1.2;
        ctx.fillRect(cx + mn.ox - mn.w * 0.5, cy + mn.oy - mn.h, mn.w, mn.h);
        ctx.strokeRect(cx + mn.ox - mn.w * 0.5, cy + mn.oy - mn.h, mn.w, mn.h);
        // Minaret balconies & domed cap
        ctx.fillStyle = accent;
        ctx.fillRect(cx + mn.ox - mn.w * 0.78, cy + mn.oy - mn.h * 0.66, mn.w * 1.56, 2.6 * s);
        ctx.fillRect(cx + mn.ox - mn.w * 0.78, cy + mn.oy - mn.h * 0.34, mn.w * 1.56, 2.6 * s);
        ctx.beginPath();
        ctx.arc(cx + mn.ox, cy + mn.oy - mn.h, mn.w * 0.65, Math.PI, 0);
        ctx.fill();
      }

      // Main ivory marble mausoleum body
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#9c9282';
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 34 * s, cy - 58 * s, 68 * s, 44 * s);
      ctx.strokeRect(cx - 34 * s, cy - 58 * s, 68 * s, 44 * s);

      // Flanking marble chhatri side domes
      for (const side of [-24, 24]) {
        ctx.fillStyle = '#f6f1e6';
        ctx.beginPath();
        ctx.arc(cx + side * s, cy - 59 * s, 9 * s, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }

      // Iconic bulbous central onion dome
      ctx.fillStyle = '#fffdf7';
      ctx.strokeStyle = '#a89f90';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 21 * s, cy - 58 * s);
      ctx.bezierCurveTo(cx - 28 * s, cy - 86 * s, cx - 10 * s, cy - 102 * s, cx, cy - 108 * s);
      ctx.bezierCurveTo(cx + 10 * s, cy - 102 * s, cx + 28 * s, cy - 86 * s, cx + 21 * s, cy - 58 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Golden Kalasha finial spire
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 108 * s);
      ctx.lineTo(cx, cy - 122 * s);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy - 122 * s, 3.2 * s, 0, Math.PI * 2);
      ctx.fill();

      // Pointed central Mughal Iwan arch + twin side arches
      ctx.fillStyle = '#253342';
      ctx.beginPath();
      ctx.moveTo(cx - 12 * s, cy - 14 * s);
      ctx.lineTo(cx - 12 * s, cy - 38 * s);
      ctx.quadraticCurveTo(cx, cy - 54 * s, cx + 12 * s, cy - 38 * s);
      ctx.lineTo(cx + 12 * s, cy - 14 * s);
      ctx.closePath();
      ctx.fill();
      // Warm inner sanctuary glow
      ctx.fillStyle = `rgba(255, 212, 120, ${(0.72 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 22 * s, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      for (const sx of [-24, 24]) {
        ctx.fillStyle = '#364656';
        ctx.fillRect(cx + sx * s - 4 * s, cy - 48 * s, 8 * s, 12 * s);
        ctx.fillRect(cx + sx * s - 4 * s, cy - 30 * s, 8 * s, 13 * s);
      }
      crownY = cy - 130 * s;
    } else if (monument.architecture === 'golden-temple') {
      // Shimmering Sarovar reflection shimmer
      ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2 * s, 56 * s, 22 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // White marble base + gilded upper sanctum
      ctx.fillStyle = '#f8f2e4';
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 1.6;
      ctx.fillRect(cx - 42 * s, cy - 28 * s, 84 * s, 26 * s);
      ctx.strokeRect(cx - 42 * s, cy - 28 * s, 84 * s, 26 * s);

      ctx.fillStyle = primary;
      ctx.fillRect(cx - 38 * s, cy - 58 * s, 76 * s, 30 * s);
      ctx.strokeRect(cx - 38 * s, cy - 58 * s, 76 * s, 30 * s);

      // Corner golden domed kiosks
      for (const sx of [-31, 31]) {
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(cx + sx * s, cy - 58 * s, 9 * s, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      }

      // Grand inverted-lotus central golden dome
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 22 * s, cy - 58 * s);
      ctx.bezierCurveTo(cx - 26 * s, cy - 84 * s, cx - 8 * s, cy - 98 * s, cx, cy - 106 * s);
      ctx.bezierCurveTo(cx + 8 * s, cy - 98 * s, cx + 26 * s, cy - 84 * s, cx + 22 * s, cy - 58 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Arched glowing doorways
      ctx.fillStyle = '#78350f';
      for (const ax of [-22, 0, 22]) {
        ctx.fillRect(cx + ax * s - 6 * s, cy - 22 * s, 12 * s, 20 * s);
      }
      crownY = cy - 116 * s;
    } else if (monument.architecture === 'hawa-mahal') {
      // Five stepped rose-sandstone tiers with glowing jharokha lattice windows
      for (let t = 0; t < 5; t++) {
        const w = (88 - t * 14) * s;
        const h = 19 * s;
        const y = cy - 6 * s - (t + 1) * h;
        ctx.fillStyle = t % 2 === 0 ? primary : '#de7b66';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.fillRect(cx - w * 0.5, y, w, h);
        ctx.strokeRect(cx - w * 0.5, y, w, h);

        // Glowing jharokha windows across tier
        const winCount = 7 - t;
        for (let k = 0; k < winCount; k++) {
          const wx = cx - w * 0.4 + (k / Math.max(1, winCount - 1)) * w * 0.8;
          ctx.fillStyle = `rgba(255, 224, 152, ${(0.82 * pulse).toFixed(2)})`;
          ctx.fillRect(wx - 3 * s, y + 5 * s, 6 * s, 9 * s);
        }
      }
      // Crown chhatri domes
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(cx, cy - 102 * s, 10 * s, Math.PI, 0);
      ctx.fill();
      crownY = cy - 118 * s;
    } else if (monument.architecture === 'india-gate') {
      // Massive twin sandstone piers + cornice entablature + open arch + eternal flame
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#7c4d24';
      ctx.lineWidth = 1.8;
      // Left & right massive piers
      ctx.fillRect(cx - 44 * s, cy - 96 * s, 24 * s, 98 * s);
      ctx.fillRect(cx + 20 * s, cy - 96 * s, 24 * s, 98 * s);
      // Upper bridge & stepped attic crown
      ctx.fillRect(cx - 46 * s, cy - 104 * s, 92 * s, 32 * s);
      ctx.fillRect(cx - 36 * s, cy - 116 * s, 72 * s, 12 * s);
      ctx.strokeRect(cx - 46 * s, cy - 104 * s, 92 * s, 32 * s);
      // Arch curve highlight
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy - 52 * s, 20 * s, Math.PI, 0);
      ctx.stroke();
      // Eternal flame (Amar Jawan Jyoti)
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 14 * s, 7 * s, 11 * s * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy - 12 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      crownY = cy - 126 * s;
    } else if (
      monument.architecture === 'itsukushima-torii' ||
      monument.architecture === 'fushimi-inari' ||
      monument.architecture === 'kaminarimon'
    ) {
      // Colossal Vermilion Great Torii / Thunder Gate
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#291214';
      ctx.lineWidth = 1.8;
      // Twin massive columns
      ctx.fillRect(cx - 36 * s, cy - 88 * s, 12 * s, 92 * s);
      ctx.fillRect(cx + 24 * s, cy - 88 * s, 12 * s, 92 * s);
      // Lower Nuki beam
      ctx.fillRect(cx - 48 * s, cy - 72 * s, 96 * s, 9 * s);
      // Sweeping curved upper Kasagi lintel
      ctx.beginPath();
      ctx.moveTo(cx - 60 * s, cy - 96 * s);
      ctx.quadraticCurveTo(cx, cy - 82 * s, cx + 60 * s, cy - 96 * s);
      ctx.lineTo(cx + 56 * s, cy - 84 * s);
      ctx.quadraticCurveTo(cx, cy - 74 * s, cx - 56 * s, cy - 84 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Dark roof cap
      ctx.strokeStyle = '#18141c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx - 61 * s, cy - 96 * s);
      ctx.quadraticCurveTo(cx, cy - 83 * s, cx + 61 * s, cy - 96 * s);
      ctx.stroke();

      if (monument.architecture === 'kaminarimon') {
        // Colossal Glowing Red Chochin Lantern!
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy - 48 * s, 17 * s, 22 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(cx - 9 * s, cy - 72 * s, 18 * s, 5 * s);
        ctx.fillRect(cx - 9 * s, cy - 28 * s, 18 * s, 5 * s);
      } else {
        // Gold-rimmed shrine tablet
        ctx.fillStyle = '#18141c';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.fillRect(cx - 8 * s, cy - 84 * s, 16 * s, 18 * s);
        ctx.strokeRect(cx - 8 * s, cy - 84 * s, 16 * s, 18 * s);
      }
      crownY = cy - 108 * s;
    } else if (monument.architecture === 'tokyo-tower') {
      // Soaring crimson & white lattice spire with twin glowing observation decks
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cx - 34 * s, cy + 2 * s);
      ctx.quadraticCurveTo(cx - 12 * s, cy - 52 * s, cx, cy - 126 * s);
      ctx.quadraticCurveTo(cx + 12 * s, cy - 52 * s, cx + 34 * s, cy + 2 * s);
      ctx.stroke();
      // White alternating cross-trusses
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      for (let y = 16; y <= 98; y += 16) {
        const w = Math.max(4, (1 - y / 122) * 28) * s;
        ctx.beginPath();
        ctx.moveTo(cx - w, cy - y * s);
        ctx.lineTo(cx + w, cy - y * s);
        ctx.stroke();
      }
      // Twin glowing observation decks
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(cx - 17 * s, cy - 56 * s, 34 * s, 8 * s);
      ctx.fillRect(cx - 11 * s, cy - 86 * s, 22 * s, 6 * s);
      // Glowing sky beacon
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy - 128 * s, 4 * s * pulse, 0, Math.PI * 2);
      ctx.fill();
      crownY = cy - 136 * s;
    } else if (monument.architecture === 'pagoda') {
      // Soaring 5-Story Pagoda with sweeping eaves & tall bronze Sorin spire
      for (let t = 0; t < 5; t++) {
        const roofW = (54 - t * 7.5) * s;
        const bodyW = roofW * 0.56;
        const baseY = cy - t * 20 * s;
        ctx.fillStyle = primaryDark;
        ctx.fillRect(cx - bodyW, baseY - 14 * s, bodyW * 2, 14 * s);
        ctx.fillStyle = primary;
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - roofW, baseY - 10 * s);
        ctx.lineTo(cx - bodyW * 0.72, baseY - 21 * s);
        ctx.lineTo(cx + bodyW * 0.72, baseY - 21 * s);
        ctx.lineTo(cx + roofW, baseY - 10 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Tall bronze Sorin spire
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 101 * s);
      ctx.lineTo(cx, cy - 126 * s);
      ctx.stroke();
      crownY = cy - 134 * s;
    } else {
      // Feudal Japanese Castles (Himeji, Matsumoto, Osaka), Kinkaku-ji & Todai-ji
      const isBlack = monument.architecture === 'matsumoto-castle';
      const isGold = monument.architecture === 'kinkaku-ji';
      const tiers = monument.architecture === 'todai-ji' ? 2 : isGold ? 3 : 4;

      // Battered Ishigaki stone foundation
      ctx.fillStyle = '#5c6470';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 52 * s, cy + 4 * s);
      ctx.lineTo(cx - 42 * s, cy - 20 * s);
      ctx.lineTo(cx + 42 * s, cy - 20 * s);
      ctx.lineTo(cx + 52 * s, cy + 4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (let t = 0; t < tiers; t++) {
        const roofW = (52 - t * 9.5) * s;
        const bodyW = roofW * 0.66;
        const y = cy - 20 * s - t * 22 * s;
        ctx.fillStyle = isBlack ? '#242732' : isGold ? '#facc15' : primary;
        ctx.strokeStyle = isGold ? '#fef08a' : '#7a8796';
        ctx.lineWidth = 1.4;
        ctx.fillRect(cx - bodyW, y - 16 * s, bodyW * 2, 16 * s);
        ctx.strokeRect(cx - bodyW, y - 16 * s, bodyW * 2, 16 * s);

        // Warm illuminated shoji windows
        ctx.fillStyle = `rgba(255, 224, 134, ${(0.84 * pulse).toFixed(2)})`;
        ctx.fillRect(cx - bodyW * 0.52, y - 11 * s, 6 * s, 7 * s);
        ctx.fillRect(cx + bodyW * 0.52 - 6 * s, y - 11 * s, 6 * s, 7 * s);

        // Curved sweeping eaves
        ctx.fillStyle = isGold ? '#eab308' : isBlack ? '#383e4c' : '#355464';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx - roofW, y - 12 * s);
        ctx.quadraticCurveTo(cx, y - 28 * s, cx + roofW, y - 12 * s);
        ctx.lineTo(cx + bodyW * 0.85, y - 22 * s);
        ctx.lineTo(cx - bodyW * 0.85, y - 22 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      const topY = cy - 20 * s - tiers * 22 * s;
      // Golden Shachihoko roof ornaments / Phoenix finial
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx - 10 * s, topY - 4 * s, 3.6 * s, 0, Math.PI * 2);
      ctx.arc(cx + 10 * s, topY - 4 * s, 3.6 * s, 0, Math.PI * 2);
      ctx.fill();
      crownY = topY - 16 * s;
    }

    // 2. Crisp Heritage Nameplate Plaque floating above the monument
    const label = `★ ${monument.name.toUpperCase()} · ${monument.country.toUpperCase()}`;
    ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const textW = ctx.measureText(label).width;
    const pillW = textW + 18;
    const pillH = 20;
    const pillY = crownY - 12;

    ctx.fillStyle = 'rgba(10, 12, 18, 0.90)';
    ctx.fillRect(cx - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH);
    ctx.strokeStyle = monument.discovered ? '#5eead4' : accent;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH);

    ctx.fillStyle = monument.discovered ? '#5eead4' : '#fef3c7';
    ctx.fillText(label, cx, pillY + 0.5);

    ctx.restore();

    return {
      minPxX: cx - 72 * s,
      minPxY: pillY - 16,
      maxPxX: cx + 72 * s,
      maxPxY: cy + 36 * s,
    };
  }
}
