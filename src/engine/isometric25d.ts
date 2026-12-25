import { AsciiTerminalBuffer } from './terminalBuffer';
import { TileType } from './types';

/**
 * Dense 69-character luminance-mapped ASCII ramp ordered from empty dark shadow to dense bright highlight.
 */
export const LUMINANCE_ASCII_RAMP =
  " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";

export interface IsoPoint {
  x: number;
  y: number;
  depth: number;
}

export interface TileElevationInfo {
  /** Walkable floor/ledge top Z height (or base height for solid walls) */
  groundZ: number;
  /** Visual top Z of extruded block (walls, pillars, trees rise higher than groundZ) */
  topZ: number;
  /** True when the tile is a stepped stair connecting lower ground to a raised terrace */
  isStair: boolean;
  /** True when the tile is a raised walkable terrace/ledge */
  isRaisedLedge: boolean;
  /** True when the tile is a solid tall architectural wall/obstacle */
  isWall: boolean;
}

/**
 * Normalizes any integer yaw step count into one of the four 90-degree isometric camera orientations:
 *   0 = Camera SE looking NW (default)
 *   1 = Camera SW looking NE
 *   2 = Camera NW looking SE
 *   3 = Camera NE looking SW
 */
export function normalizeIsoYaw(yawSteps = 0): number {
  return ((Math.trunc(yawSteps) % 4) + 4) % 4;
}

/**
 * Rotates a relative world-space offset (dx, dy) into camera-aligned isometric grid space.
 */
export function rotateIsoGrid(
  dx: number,
  dy: number,
  yawSteps = 0
): { rx: number; ry: number } {
  switch (normalizeIsoYaw(yawSteps)) {
    case 1:
      return { rx: dy, ry: -dx };
    case 2:
      return { rx: -dx, ry: -dy };
    case 3:
      return { rx: -dy, ry: dx };
    default:
      return { rx: dx, ry: dy };
  }
}

/**
 * Inverse-rotates a camera-aligned isometric grid offset (rx, ry) back into world space.
 */
export function unrotateIsoGrid(
  rx: number,
  ry: number,
  yawSteps = 0
): { dx: number; dy: number } {
  switch (normalizeIsoYaw(yawSteps)) {
    case 1:
      return { dx: -ry, dy: rx };
    case 2:
      return { dx: -rx, dy: -ry };
    case 3:
      return { dx: ry, dy: -rx };
    default:
      return { dx: rx, dy: ry };
  }
}

/**
 * Computes back-to-front Painter's Algorithm depth for a world position in the given isometric yaw.
 */
export function isoDepth(worldX: number, worldY: number, yawSteps = 0): number {
  switch (normalizeIsoYaw(yawSteps)) {
    case 1:
      return worldY - worldX;
    case 2:
      return -worldX - worldY;
    case 3:
      return worldX - worldY;
    default:
      return worldX + worldY;
  }
}

/**
 * Normalizes any continuous camera yaw angle (in radians) into [0, 2*PI).
 */
export function normalizeIsoAngleRad(angleRad = 0): number {
  const twoPi = Math.PI * 2;
  return ((angleRad % twoPi) + twoPi) % twoPi;
}

/**
 * Converts a discrete 4-way yaw step (0..3) into its corresponding continuous camera angle in radians.
 */
export function isoYawStepsToRadians(yawSteps = 0): number {
  return normalizeIsoYaw(yawSteps) * (Math.PI * 0.5);
}

/**
 * Computes the shortest signed angular delta (in [-PI, PI]) from `fromRad` to `toRad`.
 */
export function shortestIsoAngleDelta(fromRad: number, toRad: number): number {
  const twoPi = Math.PI * 2;
  let d = (toRad - fromRad) % twoPi;
  if (d > Math.PI) d -= twoPi;
  if (d < -Math.PI) d += twoPi;
  return d;
}

/**
 * Rotates a relative world-space offset (dx, dy) into continuous camera-aligned isometric space.
 */
export function rotateIsoGridRad(
  dx: number,
  dy: number,
  yawRad = 0
): { rx: number; ry: number } {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  return {
    rx: dx * c + dy * s,
    ry: -dx * s + dy * c,
  };
}

/**
 * Inverse-rotates a continuous camera-aligned offset (rx, ry) back into world space.
 */
export function unrotateIsoGridRad(
  rx: number,
  ry: number,
  yawRad = 0
): { dx: number; dy: number } {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  return {
    dx: rx * c - ry * s,
    dy: rx * s + ry * c,
  };
}

/**
 * Computes continuous back-to-front Painter's Algorithm depth for any camera yaw angle in radians.
 */
export function isoDepthRad(worldX: number, worldY: number, yawRad = 0): number {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  return (worldX * c + worldY * s) + (-worldX * s + worldY * c);
}

/**
 * Zero-allocation continuous-angle isometric projection into a caller-supplied scratch IsoPoint.
 */
export function projectIsometricRadInto(
  out: IsoPoint,
  worldX: number,
  worldY: number,
  worldZ: number,
  camX: number,
  camY: number,
  camZ: number,
  tileW: number,
  tileH: number,
  heightScale: number,
  centerX: number,
  centerY: number,
  yawRad = 0
): IsoPoint {
  const c = Math.cos(yawRad);
  const s = Math.sin(yawRad);
  const dx = worldX - camX;
  const dy = worldY - camY;
  const rx = dx * c + dy * s;
  const ry = -dx * s + dy * c;
  const dz = worldZ - camZ;
  out.x = (rx - ry) * tileW + centerX;
  out.y = (rx + ry) * tileH - dz * heightScale + centerY;
  out.depth = (worldX * c + worldY * s) + (-worldX * s + worldY * c);
  return out;
}

/**
 * Continuous-angle orthographic 2.5D isometric projection supporting smooth animated camera orbiting.
 */
export function projectIsometricRad(
  worldX: number,
  worldY: number,
  worldZ: number,
  camX: number,
  camY: number,
  camZ: number,
  tileW: number,
  tileH: number,
  heightScale: number,
  centerX: number,
  centerY: number,
  yawRad = 0
): IsoPoint {
  return projectIsometricRadInto(
    { x: 0, y: 0, depth: 0 },
    worldX,
    worldY,
    worldZ,
    camX,
    camY,
    camZ,
    tileW,
    tileH,
    heightScale,
    centerX,
    centerY,
    yawRad
  );
}

/**
 * Continuous-angle inverse isometric projection for mouse aiming during or after camera orbits.
 */
export function unprojectIsometricToWorldRad(
  screenX: number,
  screenY: number,
  planeZ: number,
  camX: number,
  camY: number,
  camZ: number,
  tileW: number,
  tileH: number,
  heightScale: number,
  centerX: number,
  centerY: number,
  yawRad = 0
): { worldX: number; worldY: number } {
  const sx = (screenX - centerX) / Math.max(0.0001, tileW);
  const sy = (screenY - centerY + (planeZ - camZ) * heightScale) / Math.max(0.0001, tileH);
  const rx = 0.5 * (sx + sy);
  const ry = 0.5 * (sy - sx);
  const { dx, dy } = unrotateIsoGridRad(rx, ry, yawRad);
  return {
    worldX: camX + dx,
    worldY: camY + dy,
  };
}

/**
 * Converts screen-aligned directional inputs into normalized world-space movement for any continuous yaw angle.
 */
export function isometricDirectionalInputRad(
  screenRight: number,
  screenDown: number,
  yawRad = 0
): { dx: number; dy: number } {
  const rrx = screenRight + screenDown;
  const rry = screenDown - screenRight;
  const { dx: wx, dy: wy } = unrotateIsoGridRad(rrx, rry, yawRad);
  const len = Math.hypot(wx, wy);
  if (len < 0.0001) return { dx: 0, dy: 0 };
  return { dx: wx / len, dy: wy / len };
}

/**
 * Standard orthographic/axonometric 2.5D isometric projection centered on the camera/player,
 * with optional 90-degree 4-way camera orientation (`yawSteps`: 0..3).
 *   iso_x = (rx - ry) * tile_w
 *   iso_y = (rx + ry) * tile_h - dz * height_scale
 */
export function projectIsometric(
  worldX: number,
  worldY: number,
  worldZ: number,
  camX: number,
  camY: number,
  camZ: number,
  tileW: number,
  tileH: number,
  heightScale: number,
  centerX: number,
  centerY: number,
  yawSteps = 0
): IsoPoint {
  const dx = worldX - camX;
  const dy = worldY - camY;
  const yaw = normalizeIsoYaw(yawSteps);
  let rx = dx;
  let ry = dy;
  let depth = worldX + worldY;
  if (yaw === 1) {
    rx = dy;
    ry = -dx;
    depth = worldY - worldX;
  } else if (yaw === 2) {
    rx = -dx;
    ry = -dy;
    depth = -worldX - worldY;
  } else if (yaw === 3) {
    rx = -dy;
    ry = dx;
    depth = worldX - worldY;
  }
  const dz = worldZ - camZ;
  return {
    x: (rx - ry) * tileW + centerX,
    y: (rx + ry) * tileH - dz * heightScale + centerY,
    depth,
  };
}

/**
 * Inverse isometric projection from screen coordinates onto the plane z = planeZ,
 * enabling accurate mouse aiming and click-to-attack in any 4-way Isometric 2.5D orientation.
 */
export function unprojectIsometricToWorld(
  screenX: number,
  screenY: number,
  planeZ: number,
  camX: number,
  camY: number,
  camZ: number,
  tileW: number,
  tileH: number,
  heightScale: number,
  centerX: number,
  centerY: number,
  yawSteps = 0
): { worldX: number; worldY: number } {
  const sx = (screenX - centerX) / Math.max(0.0001, tileW);
  const sy = (screenY - centerY + (planeZ - camZ) * heightScale) / Math.max(0.0001, tileH);
  // sx = rx - ry, sy = rx + ry  =>  rx = (sx + sy)/2, ry = (sy - sx)/2
  const rx = 0.5 * (sx + sy);
  const ry = 0.5 * (sy - sx);
  const { dx, dy } = unrotateIsoGrid(rx, ry, yawSteps);
  return {
    worldX: camX + dx,
    worldY: camY + dy,
  };
}

/**
 * Converts screen-aligned directional inputs (screenRight: -1..1, screenDown: -1..1)
 * into normalized world-space movement aligned with the active isometric camera orientation.
 */
export function isometricDirectionalInput(
  screenRight: number,
  screenDown: number,
  yawSteps = 0
): { dx: number; dy: number } {
  // In rotated camera space:
  //   Screen Right (+iso_x) => (+rx, -ry)
  //   Screen Down  (+iso_y) => (+rx, +ry)
  const rrx = screenRight + screenDown;
  const rry = screenDown - screenRight;
  const { dx: wx, dy: wy } = unrotateIsoGrid(rrx, rry, yawSteps);
  const len = Math.hypot(wx, wy);
  if (len < 0.0001) return { dx: 0, dy: 0 };
  return { dx: wx / len, dy: wy / len };
}

/**
 * Maps a normalized luminance value [0, 1] onto the 69-character luminance ASCII ramp.
 */
export function mapLuminanceToAscii(luminance: number): number {
  const clamped = luminance <= 0 ? 0 : luminance >= 1 ? 1 : luminance;
  const idx = Math.min(
    LUMINANCE_ASCII_RAMP.length - 1,
    Math.floor(clamped * LUMINANCE_ASCII_RAMP.length)
  );
  return LUMINANCE_ASCII_RAMP.charCodeAt(idx);
}

/**
 * Evaluates multi-tiered 2.5D terrain elevation (depressed rivers/lava, ground plains,
 * stone walkways, stepped stairs, raised shrine/temple terraces, and full-height walls).
 */
export function getTileElevationInfo(
  tile: TileType,
  wx: number,
  wy: number,
  getTile: (x: number, y: number) => TileType,
  getBaseElevation?: (x: number, y: number) => number
): TileElevationInfo {
  const baseElev = getBaseElevation ? getBaseElevation(Math.floor(wx), Math.floor(wy)) : 0;

  switch (tile) {
    case TileType.SnowSlope:
      return {
        groundZ: baseElev,
        topZ: baseElev,
        isStair: false,
        isRaisedLedge: baseElev > 0.2,
        isWall: false,
      };

    case TileType.CanyonAbyss:
      return {
        groundZ: baseElev,
        topZ: baseElev,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.RedRockSlope:
      return {
        groundZ: baseElev,
        topZ: baseElev,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };

    case TileType.RedHoodoo:
      return {
        groundZ: baseElev,
        topZ: baseElev + 3.25,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.CanyonCheckpoint:
      return {
        groundZ: baseElev + 0.14,
        topZ: baseElev + 0.24,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };

    case TileType.SaguaroCactus:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.45,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.DesertFlora:
      return {
        groundZ: baseElev,
        topZ: baseElev + 0.55,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.WildflowerMeadow:
      return {
        groundZ: baseElev,
        topZ: baseElev + 0.42,
        isStair: false,
        isRaisedLedge: baseElev > 0.4,
        isWall: false,
      };

    case TileType.EmeraldCanopyTree:
      return {
        groundZ: baseElev,
        topZ: baseElev + 3.75,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.ForestBush:
      return {
        groundZ: baseElev,
        topZ: baseElev + 0.14,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.FujiTree:
      return {
        groundZ: baseElev,
        topZ: baseElev + 3.6,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.GiantWaterfall:
      return {
        groundZ: baseElev,
        topZ: Math.max(baseElev + 3.2, 19.8),
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.SecretCave:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.8,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };

    case TileType.MazeWall:
    case TileType.MazeIllusionWall:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.35,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.MazeShiftWall:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.25,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.MazeBouncePad:
    case TileType.MazeSwitch:
      return {
        groundZ: baseElev,
        topZ: baseElev + 0.08,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.MazeExitGate:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.9,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.TallPine:
      return {
        groundZ: baseElev,
        topZ: baseElev + 3.45,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.Waterfall:
      return {
        groundZ: baseElev,
        topZ: Math.max(baseElev + 2.85, 2.85),
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.Water:
    case TileType.LavaRift:
      return {
        groundZ: baseElev - 0.26,
        topZ: baseElev - 0.26,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.Bridge:
      return {
        groundZ: baseElev + 0.16,
        topZ: baseElev + 0.16,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };

    case TileType.StoneRoad:
      return {
        groundZ: baseElev + 0.10,
        topZ: baseElev + 0.10,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };

    case TileType.StoneFloor:
    case TileType.ToriiCore:
    case TileType.Portal:
    case TileType.RelicAltar:
    case TileType.MonumentCore:
    case TileType.Chest: {
      // Perimeter StoneFloor tiles adjacent to lower ground become stepped stairs (0.28),
      // while interior sanctuary plazas/courtyard ledges rise to a distinct elevated tier (0.56).
      const ix = Math.floor(wx);
      const iy = Math.floor(wy);
      const isSpecialPedestal =
        tile === TileType.ToriiCore ||
        tile === TileType.Portal ||
        tile === TileType.RelicAltar ||
        tile === TileType.MonumentCore ||
        tile === TileType.Chest;
      if (isSpecialPedestal) {
        return {
          groundZ: baseElev + 0.56,
          topZ: baseElev + 0.64,
          isStair: false,
          isRaisedLedge: true,
          isWall: false,
        };
      }
      const n = getTile(ix, iy - 1);
      const s = getTile(ix, iy + 1);
      const e = getTile(ix + 1, iy);
      const w = getTile(ix - 1, iy);
      const isLow = (t: TileType) =>
        t === TileType.Grass ||
        t === TileType.TallGrass ||
        t === TileType.AshGround ||
        t === TileType.StoneRoad ||
        t === TileType.Water ||
        t === TileType.Reed ||
        t === TileType.SnowSlope;
      const bordersLow = isLow(n) || isLow(s) || isLow(e) || isLow(w);
      if (bordersLow) {
        return {
          groundZ: baseElev + 0.28,
          topZ: baseElev + 0.28,
          isStair: true,
          isRaisedLedge: true,
          isWall: false,
        };
      }
      return {
        groundZ: baseElev + 0.52,
        topZ: baseElev + 0.52,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };
    }

    case TileType.MonumentFloor:
    case TileType.MonumentArch:
      return {
        groundZ: baseElev + 0.56,
        topZ: baseElev + 0.56,
        isStair: false,
        isRaisedLedge: true,
        isWall: false,
      };

    case TileType.MonumentWall:
      return {
        groundZ: baseElev + 0.52,
        topZ: baseElev + 2.85,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.ShrineWall:
      return {
        groundZ: baseElev + 0.52,
        topZ: baseElev + 2.15,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.RockWall:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.35,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.ToriiPillar:
      return {
        groundZ: baseElev + 0.52,
        topZ: baseElev + 2.55,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.SakuraTree:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.0,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.Bamboo:
      return {
        groundZ: baseElev,
        topZ: baseElev + 2.25,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    case TileType.Brazier:
    case TileType.Lantern:
      return {
        groundZ: baseElev + 0.28,
        topZ: baseElev + 1.05,
        isStair: false,
        isRaisedLedge: false,
        isWall: true,
      };

    default:
      return {
        groundZ: baseElev,
        topZ: baseElev,
        isStair: false,
        isRaisedLedge: false,
        isWall: false,
      };
  }
}

/**
 * Computes atmospheric color-preserving luminance shading:
 * - Deep teal/cyan ambient shadows in dark/occluded pockets
 * - Crisp ice-blue highlights on sunlit/elevated planes
 * - Warm amber/gold light spill from point lights (braziers, shrines, portals, player aura)
 */
export function computeAtmosphericIsoColor(
  baseR: number,
  baseG: number,
  baseB: number,
  faceLight: number,
  shadowFactor: number,
  pointR: number,
  pointG: number,
  pointB: number,
  distAtten: number,
  warmCanyon = false
): {
  fr: number;
  fg: number;
  fb: number;
  br: number;
  bg: number;
  bb: number;
  luminance: number;
} {
  const shade = Math.max(0.08, Math.min(1.45, faceLight * shadowFactor));
  if (warmCanyon) {
    // Sun-baked Bryce / Grand Canyon palette: deep crimson-umber canyon shadows + golden-peach zenith light
    const ambUmberR = 34 * (1 - Math.min(1, shade * 0.65));
    const ambUmberG = 12 * (1 - Math.min(1, shade * 0.72));
    const ambUmberB = 10 * (1 - Math.min(1, shade * 0.75));
    const sunBoost = Math.max(0, shade - 0.62) * 56;

    const litR = (baseR * shade + ambUmberR + sunBoost * 1.05 + pointR * 165) * distAtten;
    const litG = (baseG * shade + ambUmberG + sunBoost * 0.62 + pointG * 135) * distAtten;
    const litB = (baseB * shade + ambUmberB + sunBoost * 0.28 + pointB * 88) * distAtten;

    const fr = Math.max(18, Math.min(255, litR));
    const fg = Math.max(10, Math.min(255, litG));
    const fb = Math.max(10, Math.min(255, litB));

    const br = Math.max(10, Math.min(255, fr * 0.34 + 6));
    const bg = Math.max(6, Math.min(255, fg * 0.28 + 3));
    const bb = Math.max(6, Math.min(255, fb * 0.26 + 3));

    const luminance = Math.max(
      0,
      Math.min(1, (0.299 * fr + 0.587 * fg + 0.114 * fb) / 255)
    );
    return { fr, fg, fb, br, bg, bb, luminance };
  }

  // Preserve underlying material color while injecting atmospheric deep teal shadows & ice/amber lights
  const ambTealR = 12 * (1 - Math.min(1, shade * 0.72));
  const ambTealG = 52 * (1 - Math.min(1, shade * 0.62));
  const ambTealB = 68 * (1 - Math.min(1, shade * 0.56));

  // Cool ice-blue zenith highlight on strongly lit faces
  const iceBoost = Math.max(0, shade - 0.72) * 58;

  // Warm amber point-light energy
  const litR = (baseR * shade + ambTealR + iceBoost * 0.45 + pointR * 175) * distAtten;
  const litG = (baseG * shade + ambTealG + iceBoost * 0.85 + pointG * 145) * distAtten;
  const litB = (baseB * shade + ambTealB + iceBoost * 1.15 + pointB * 102) * distAtten;

  const fr = Math.max(8, Math.min(255, litR));
  const fg = Math.max(18, Math.min(255, litG));
  const fb = Math.max(24, Math.min(255, litB));

  // Rich dark atmospheric teal background cell tint to maximize ASCII glyph contrast
  const br = Math.max(4, Math.min(255, fr * 0.24 + 3));
  const bg = Math.max(10, Math.min(255, fg * 0.28 + 9));
  const bb = Math.max(14, Math.min(255, fb * 0.34 + 13));

  const luminance = Math.max(
    0,
    Math.min(1, (0.299 * fr + 0.587 * fg + 0.114 * fb) / 255)
  );

  return { fr, fg, fb, br, bg, bb, luminance };
}

/**
 * Selects a Sobel edge-aware architectural glyph from horizontal/vertical gradients (gx, gy).
 * Returns printable ASCII code: '|' (124), '/' (47), '\\' (92), '_' (95), or '=' (61),
 * or 0 if gradient magnitude is below the architectural edge threshold.
 */
export function selectSobelEdgeGlyph(gx: number, gy: number, threshold = 0.42): number {
  const mag = Math.hypot(gx, gy);
  if (mag < threshold) return 0;

  // Tangent direction is perpendicular to gradient vector (gx, gy): (-gy, gx)
  const angleDeg = (Math.atan2(gx, -gy) * 180) / Math.PI;
  const norm = ((angleDeg % 180) + 180) % 180; // 0..180 deg

  if (norm < 16 || norm >= 164) {
    // Near-horizontal edge (stair tread or flat terrace lip)
    return mag > threshold * 2.1 ? 61 : 95; // '=' or '_'
  }
  if (norm >= 72 && norm <= 108) {
    // Near-vertical wall corner / column edge
    return 124; // '|'
  }
  if (norm > 108 && norm < 164) {
    // Rising-right isometric diagonal edge (NE/SW wall & stair rim)
    return 47; // '/'
  }
  // Rising-left isometric diagonal edge (NW/SE wall & stair rim)
  return 92; // '\'
}

/**
 * Runs a 3x3 Sobel convolution pass over the rendered isometric elevation + face-ID field
 * so wall corners, elevated ledges, and stair edges snap cleanly to directional ASCII glyphs
 * ('|', '/', '\\', '_', '=') with luminous ice-blue / warm-amber edge highlights.
 */
export function applySobelEdgePass(
  terminal: AsciiTerminalBuffer,
  heightBuf: Float32Array,
  faceBuf: Uint8Array,
  cols: number,
  rows: number
): number {
  let edgeCount = 0;
  const b = terminal.back;

  for (let row = 1; row < rows - 1; row++) {
    const rowOff = row * cols;
    const upOff = rowOff - cols;
    const dnOff = rowOff + cols;

    for (let col = 1; col < cols - 1; col++) {
      const idx = rowOff + col;
      const centerFace = faceBuf[idx];
      if (centerFace === 0) continue; // Skip empty void/sky

      const f00 = faceBuf[upOff + col - 1];
      const f01 = faceBuf[upOff + col];
      const f02 = faceBuf[upOff + col + 1];
      const f10 = faceBuf[rowOff + col - 1];
      const f12 = faceBuf[rowOff + col + 1];
      const f20 = faceBuf[dnOff + col - 1];
      const f21 = faceBuf[dnOff + col];
      const f22 = faceBuf[dnOff + col + 1];

      // Only run Sobel where a real face boundary exists (wall corner, rim, stair tread)
      // or a sharp cliff height step occurs, avoiding noisy interior hatching on sloped walls.
      const faceBoundary =
        f00 !== centerFace ||
        f01 !== centerFace ||
        f02 !== centerFace ||
        f10 !== centerFace ||
        f12 !== centerFace ||
        f20 !== centerFace ||
        f21 !== centerFace ||
        f22 !== centerFace;

      // Composite signal: elevation Z + subtle face-ID discontinuity detects wall corners & stair treads
      const s00 = heightBuf[upOff + col - 1] + f00 * 0.14;
      const s01 = heightBuf[upOff + col] + f01 * 0.14;
      const s02 = heightBuf[upOff + col + 1] + f02 * 0.14;
      const s10 = heightBuf[rowOff + col - 1] + f10 * 0.14;
      const s12 = heightBuf[rowOff + col + 1] + f12 * 0.14;
      const s20 = heightBuf[dnOff + col - 1] + f20 * 0.14;
      const s21 = heightBuf[dnOff + col] + f21 * 0.14;
      const s22 = heightBuf[dnOff + col + 1] + f22 * 0.14;

      const gx = -s00 + s02 - 2 * s10 + 2 * s12 - s20 + s22;
      const gy = -s00 - 2 * s01 - s02 + s20 + 2 * s21 + s22;

      const edgeThreshold = faceBoundary ? 0.92 : 3.2;
      const glyph = selectSobelEdgeGlyph(gx, gy, edgeThreshold);
      if (glyph !== 0) {
        // Highlight architectural edges with crisp ice-blue / warm-amber contrast while preserving hue
        const curR = b.fgR[idx];
        const curG = b.fgG[idx];
        const curB = b.fgB[idx];
        const isWarm = curR > curB + 32;
        const boostR = Math.min(255, curR * 1.18 + (isWarm ? 44 : 26));
        const boostG = Math.min(255, curG * 1.2 + (isWarm ? 34 : 52));
        const boostB = Math.min(255, curB * 1.24 + (isWarm ? 14 : 68));
        b.chars[idx] = glyph;
        b.fgR[idx] = (boostR | 0) & 0xfc;
        b.fgG[idx] = (boostG | 0) & 0xfc;
        b.fgB[idx] = (boostB | 0) & 0xfc;
        b.bold[idx] = 1;
        edgeCount++;
      }
    }
  }

  return edgeCount;
}
