import {
  MonumentArchitecture,
  sampleMonumentWallTexture,
} from './monuments';
import { REALMS, RealmVisualTheme } from './realms';
import { AsciiTerminalBuffer } from './terminalBuffer';
import { TileType } from './types';
import { sampleThemedWallTexture } from './wallTextures3d';
import { ProceduralWorld } from './world';

export interface WarmupProgress {
  progress: number; // 0..1
  stage: string;
  stepIndex: number;
  totalSteps: number;
  completed: boolean;
}

export interface WarmupTargetHost {
  readonly warmupStepCount: number;
  runWarmupStep(stepIndex: number): void;
}

export const WARMUP_STAGE_LABELS: readonly string[] = [
  'Preparing display glyphs…',
  'Mapping valley terrain…',
  'Expanding horizon chunks…',
  'Shaping temple & castle walls…',
  'Warming 3D corridor view…',
  'Warming 2.5D isometric view…',
  'Preparing samurai & landmarks…',
  'Lighting bridge lanterns…',
];

const ALL_VISUAL_THEMES: readonly RealmVisualTheme[] = [
  'edo',
  'frost',
  'haunted',
  'ruins',
  'sea',
  'shadow',
  'india-temple',
  'india-divine',
  'wreck',
  'celestial',
  'alpine',
  'canyon',
  'sanctuary',
  'fuji',
  'labyrinth',
];

const ALL_MONUMENT_ARCHES: readonly MonumentArchitecture[] = [
  'himeji-castle',
  'fushimi-inari',
  'kinkaku-ji',
  'pagoda',
  'kaminarimon',
  'matsumoto-castle',
  'todai-ji',
  'itsukushima-torii',
  'osaka-castle',
  'tokyo-tower',
  'taj-mahal',
  'golden-temple',
  'hawa-mahal',
  'india-gate',
];

const WARMUP_WALL_TILES: readonly TileType[] = [
  TileType.ShrineWall,
  TileType.RockWall,
  TileType.ToriiPillar,
  TileType.MonumentWall,
  TileType.MazeWall,
  TileType.RedHoodoo,
];

/**
 * Pure Japanese taiko-bashi arch curve used by the ASCII loading bridge.
 * `t` runs from 0 (left abutment) to 1 (right abutment).
 */
export function computeBridgeDeckY(
  t: number,
  edgeY: number,
  archRise: number
): number {
  const clamped = Math.max(0, Math.min(1, t));
  const centered = clamped * 2 - 1; // -1..1
  // Broad graceful arch with subtle flattening near abutments
  const archProfile = Math.pow(Math.max(0, 1 - centered * centered), 0.85);
  return edgeY - archRise * archProfile;
}

/**
 * Derivative slope (dy / dt) of the bridge deck curve, used to gently pitch
 * the walking samurai's posture as he climbs and descends the huge arch.
 */
export function computeBridgeSlope(
  t: number,
  edgeY: number,
  archRise: number
): number {
  const eps = 0.004;
  const y0 = computeBridgeDeckY(Math.max(0, t - eps), edgeY, archRise);
  const y1 = computeBridgeDeckY(Math.min(1, t + eps), edgeY, archRise);
  const dt = Math.min(1, t + eps) - Math.max(0, t - eps);
  return dt > 0 ? (y1 - y0) / dt : 0;
}

export interface CanyonBridgeSample {
  /** Normalized horizontal screen coordinate (0 = left edge, 1 = right edge). */
  nx: number;
  /** Normalized vertical centerline coordinate on the bridge deck surface. */
  ny: number;
  /** Unit tangent direction along the bridge walkway (left -> right). */
  tx: number;
  ty: number;
  /** True when the point falls on the lower-right descending wooden stair flight. */
  isStair: boolean;
  /** Subtle vertical arch height above the chord line (for beam depth & shadow offset). */
  archClearance: number;
}

/**
 * High-angle 3/4 diagonal curved wooden footbridge spline inspired by a
 * canyon arch bridge: enters mid-left, arches gracefully over the gorge rapids,
 * curves downward-right with wooden stair steps, and lands on the lower-right ledge.
 */
export function sampleCanyonBridgePoint(tRaw: number): CanyonBridgeSample {
  const t = Math.max(0, Math.min(1, tRaw));
  // Cubic Bezier centerline sweeping diagonally mid-left -> upper-center arch -> lower-right stairs
  const p0x = -0.04;
  const p0y = 0.455;
  const p1x = 0.30;
  const p1y = 0.335;
  const p2x = 0.62;
  const p2y = 0.465;
  const p3x = 1.04;
  const p3y = 0.805;

  const u = 1 - t;
  const nx =
    u * u * u * p0x +
    3 * u * u * t * p1x +
    3 * u * t * t * p2x +
    t * t * t * p3x;

  // Base curve plus gentle crisp stair-step cadence on the lower-right flight (t >= 0.64)
  let ny =
    u * u * u * p0y +
    3 * u * u * t * p1y +
    3 * u * t * t * p2y +
    t * t * t * p3y;

  const isStair = t >= 0.62;
  if (isStair) {
    // Subtle physical stair drop so the samurai visibly steps down the treads
    const stairT = (t - 0.62) / 0.38;
    const steps = 11;
    const stepped = Math.floor(stairT * steps) / steps;
    const blend = Math.min(1, stairT * 4.5);
    ny += (stairT - stepped) * 0.008 * blend;
  }

  // Tangent via finite difference on smooth curve
  const eps = 0.004;
  const tA = Math.max(0, t - eps);
  const tB = Math.min(1, t + eps);
  const uA = 1 - tA;
  const uB = 1 - tB;
  const ax = uA * uA * uA * p0x + 3 * uA * uA * tA * p1x + 3 * uA * tA * tA * p2x + tA * tA * tA * p3x;
  const ay = uA * uA * uA * p0y + 3 * uA * uA * tA * p1y + 3 * uA * tA * tA * p2y + tA * tA * tA * p3y;
  const bx = uB * uB * uB * p0x + 3 * uB * uB * tB * p1x + 3 * uB * tB * tB * p2x + tB * tB * tB * p3x;
  const by = uB * uB * uB * p0y + 3 * uB * uB * tB * p1y + 3 * uB * tB * tB * p2y + tB * tB * tB * p3y;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.max(1e-6, Math.hypot(dx, dy));

  const chordY = p0y + (p3y - p0y) * t;
  const archClearance = Math.max(0, chordY - ny + 0.06 * Math.sin(t * Math.PI));

  return {
    nx,
    ny,
    tx: dx / len,
    ty: dy / len,
    isStair,
    archClearance,
  };
}

/**
 * Diagonal canyon river centerline flowing from upper-right gorge boulders,
 * rushing directly beneath the curved wooden arch bridge, down to lower-left.
 */
export function sampleCanyonRiverCenterX(nyRaw: number): number {
  const ny = Math.max(0, Math.min(1, nyRaw));
  // Smooth S-curve sweeping upper-right (0.94, 0.05) -> under bridge (0.58, 0.50) -> lower-left (0.20, 1.0)
  const base = 0.96 - ny * 0.78;
  const bend = Math.sin(ny * Math.PI * 2.1 - 0.5) * 0.055;
  return base + bend;
}

/**
 * Yields briefly so the loading screen bridge animation stays silky-smooth
 * at 60fps between heavy background warmup slices.
 */
function yieldFrame(): Promise<void> {
  if (typeof requestAnimationFrame === 'function') {
    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    });
  }
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Preloads web fonts and warms the browser's Canvas2D glyph rasterization
 * cache for ASCII & monospace characters so the first rendered frame never stalls.
 */
export async function warmupFontsAndGlyphs(): Promise<void> {
  if (typeof document === 'undefined') return;
  try {
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => setTimeout(resolve, 750)),
      ]);
    }
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (ctx) {
      const sampleLine =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()-_=+[]{}|;:\'",.<>?/`~';
      ctx.font = '11px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#e5e7eb';
      ctx.fillText(sampleLine, 4, 24);
      ctx.font = 'bold 13px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('≈^\\/|#+=~-_[](){}*<>', 4, 48);
      ctx.font = '16px Georgia, "Times New Roman", serif';
      ctx.fillText('KAZE NO KEN', 4, 76);
    }
  } catch {
    // Non-fatal in restricted/headless contexts
  }
}

/**
 * Warms V8 JIT paths across all realm wall themes and monument facade textures.
 */
export function warmupProceduralTextures(): number {
  let checksum = 0;
  for (let ti = 0; ti < ALL_VISUAL_THEMES.length; ti++) {
    const theme = ALL_VISUAL_THEMES[ti];
    for (let wi = 0; wi < WARMUP_WALL_TILES.length; wi++) {
      const tile = WARMUP_WALL_TILES[wi];
      for (let s = 0; s < 4; s++) {
        const u = (s + 0.31) * 0.25;
        const v = ((s * 3 + ti) % 4 + 0.42) * 0.25;
        const sample = sampleThemedWallTexture(tile, u, v, (s & 1) as 0 | 1, theme, 1.2);
        checksum += sample.ch + sample.r;
      }
    }
  }

  for (let ai = 0; ai < ALL_MONUMENT_ARCHES.length; ai++) {
    const arch = ALL_MONUMENT_ARCHES[ai];
    for (let s = 0; s < 5; s++) {
      const u = (s + 0.2) * 0.19;
      const v = (s + 0.15) * 0.18;
      const sample = sampleMonumentWallTexture(
        arch,
        u,
        v,
        (s & 1) as 0 | 1,
        [232, 222, 205],
        [244, 194, 92],
        1.5
      );
      checksum += sample.ch + sample.g;
    }
  }

  // Touch realm metadata lookup table so initial title/realm switches stay instant
  for (const key of Object.keys(REALMS)) {
    const def = REALMS[key as keyof typeof REALMS];
    if (def) checksum += def.index;
  }

  return checksum;
}

/**
 * Pre-generates terrain chunks around spawn and samples elevations/tiles so
 * first steps inside the starting valley never stall on lazy chunk generation.
 */
export function warmupWorldTerrain(world: ProceduralWorld, phase: 'inner' | 'outer'): number {
  let count = 0;
  if (phase === 'inner') {
    world.ensureChunksAround(world.spawnX, world.spawnY, 2);
    for (let dy = -12; dy <= 12; dy += 2) {
      for (let dx = -12; dx <= 12; dx += 2) {
        count += world.getTile(Math.floor(world.spawnX + dx), Math.floor(world.spawnY + dy));
      }
    }
  } else {
    world.ensureChunksAround(world.spawnX, world.spawnY, 4);
    const shrineCap = Math.min(world.shrines.length, 3);
    for (let i = 0; i < shrineCap; i++) {
      const sh = world.shrines[i];
      world.ensureChunksAround(sh.x, sh.y, 1);
      count += world.getTile(Math.floor(sh.x), Math.floor(sh.y));
    }
    const monCap = Math.min(world.monuments.length, 2);
    for (let i = 0; i < monCap; i++) {
      const mon = world.monuments[i];
      world.ensureChunksAround(mon.x, mon.y, 1);
      count += world.getTile(Math.floor(mon.x), Math.floor(mon.y));
    }
  }
  return count;
}

/**
 * Warms the bitmap ASCII glyph blitting loop onto an offscreen canvas so the
 * very first live terminal flush has zero first-call stalls.
 */
export function warmupTerminalBlit(terminal: AsciiTerminalBuffer): void {
  if (typeof document === 'undefined') return;
  try {
    const off = document.createElement('canvas');
    off.width = 640;
    off.height = 320;
    const ctx = off.getContext('2d', { alpha: false });
    if (!ctx) return;
    terminal.clearBack(8, 12, 18);
    const dirty = new Uint32Array(terminal.cols * terminal.rows);
    terminal.invalidateAll();
    terminal.flushToCanvas(ctx, off.width, off.height, 0, 0, dirty);
  } catch {
    // Safe fallback
  }
}

/**
 * Orchestrates all preload/warmup steps cooperatively across frames while
 * reporting monotonically increasing progress to the ASCII bridge loading screen.
 */
export async function runGamePreloadWarmup(options: {
  host?: WarmupTargetHost | null;
  onProgress?: (info: WarmupProgress) => void;
  signal?: AbortSignal;
}): Promise<WarmupProgress> {
  const { host, onProgress, signal } = options;
  const totalSteps = host ? host.warmupStepCount : WARMUP_STAGE_LABELS.length;

  const emit = (stepIndex: number, completed = false): WarmupProgress => {
    const clampedIdx = Math.max(0, Math.min(totalSteps, stepIndex));
    const progress = completed ? 1 : Math.min(0.99, clampedIdx / Math.max(1, totalSteps));
    const stageIdx = Math.min(WARMUP_STAGE_LABELS.length - 1, Math.max(0, clampedIdx - (completed ? 1 : 0)));
    const info: WarmupProgress = {
      progress,
      stage: completed ? 'Ready to enter the valley' : WARMUP_STAGE_LABELS[stageIdx],
      stepIndex: clampedIdx,
      totalSteps,
      completed,
    };
    onProgress?.(info);
    return info;
  };

  emit(0, false);

  for (let i = 0; i < totalSteps; i++) {
    if (signal?.aborted) {
      return emit(i, false);
    }

    await yieldFrame();
    if (signal?.aborted) {
      return emit(i, false);
    }

    try {
      if (i === 0) {
        await warmupFontsAndGlyphs();
      } else if (host) {
        host.runWarmupStep(i);
      } else if (i === 3) {
        warmupProceduralTextures();
      }
    } catch {
      // Never block entering the game on an optional warmup step
    }

    emit(i + 1, i === totalSteps - 1);
  }

  return emit(totalSteps, true);
}
