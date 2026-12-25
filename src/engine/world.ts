import {
  MonumentPoint,
  createRealmMonuments,
  findMonumentContaining,
  isPointInMonumentSanctuary,
  sampleMonumentCompoundTile,
} from './monuments';
import {
  HIDDEN_QUESTS,
  PortalPoint,
  REALMS,
  RealmId,
  RelicAltarPoint,
  SWORDS,
  getNextRealmId,
  getPrevRealmId,
} from './realms';
import {
  FUJI_BASE_RADIUS,
  FUJI_CENTER_X,
  FUJI_CENTER_Y,
  FUJI_SACRED_TREE_SHRINES,
  FUJI_SPAWN_X,
  FUJI_SPAWN_Y,
  FUJI_STATION_PADS,
  SACRED_TREE_VARIANT,
  computeFujiElevation,
  fujiSpiralRadius,
  isFujiApproachRoad,
  isFujiBridgeAt,
  isFujiRiverAt,
  pickFujiTreeVariant,
  sampleFujiStairway,
} from './fujiWorld';
import {
  MazeLayout,
  generateMazeLayout,
  getMazeGateIdAt,
  isMazeGateOpen,
  sampleMazeBaseTile,
} from './mazeWorld';
import { fbm2D, hash2D } from './rng';
import {
  BiomeId,
  ChestPoint,
  LightSource,
  SecretCavePoint,
  ShrinePoint,
  TileType,
} from './types';

export const WORLD_CHUNKS_X = 16;
export const WORLD_CHUNKS_Y = 16;
export const CHUNK_SIZE = 16;
export const WORLD_WIDTH = WORLD_CHUNKS_X * CHUNK_SIZE; // 256
export const WORLD_HEIGHT = WORLD_CHUNKS_Y * CHUNK_SIZE; // 256
export const TOTAL_WORLD_TILES = WORLD_WIDTH * WORLD_HEIGHT; // 65,536 tiles
export const MAX_CACHED_CHUNKS = 64; // LRU cap keeps memory compact (~48 KB active tile data)

export interface WorldChunk {
  cx: number;
  cy: number;
  key: number;
  tiles: Uint8Array; // 256 bytes: TileType
  biomes: Uint8Array; // 256 bytes: BiomeId (low 4 bits) | variant (high 4 bits)
  elevations: Float32Array; // 256 floats on alpine realms (0 length otherwise) for O(1) height lookups
  lastAccessTick: number;
  lights: LightSource[];
}

const EMPTY_ELEVATIONS = new Float32Array(0);

const SHRINE_TITLES: readonly string[] = [
  'Torii of First Blossoms',
  'Shrine of Whispering Bamboo',
  'Sanctuary of the Kamo Bridge',
  'Vermilion Terrace Altar',
  'Caldera Seal of the Oni',
];

const ALPINE_SHRINE_TITLES: readonly string[] = [
  'Shrine of the Frozen Cascade',
  'Pine Gorge Ridge Sanctuary',
  'Glacier Pass Torii',
  'Snowstorm Crest Altar',
  'Himavat Summit Sanctum',
];

export const CANYON_RIM_Z = 19.2;
export const CANYON_STEP_Z = 0.6;
export const CANYON_ABYSS_Z = -3.6;

export type CanyonValleyShape =
  | 's-curve'
  | 'crescent'
  | 'j-hook'
  | 'y-fork'
  | 'horseshoe'
  | 'teardrop'
  | 'serpentine'
  | 'switchback';

export interface ValleySpineNode {
  x: number;
  y: number;
  widthScale: number;
}

export interface ClimbableValleySpec {
  id: string;
  name: string;
  cx: number;
  cy: number;
  radius: number;
  halfWidth: number;
  jumps: number;
  shape: CanyonValleyShape;
  pattern: 'switchback' | 'spiral' | 'pillars' | 'amphitheater' | 'arch-terrace';
  spine: readonly ValleySpineNode[];
  branchSpine?: readonly ValleySpineNode[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  floorZ: number;
  rimZ: number;
}

export interface CanyonBridgeSpec {
  id: string;
  name: string;
  orientation: 'ew' | 'ns';
  centerX: number;
  centerY: number;
  start: number;
  end: number;
  halfWidth: number;
  towerA: { x: number; y: number };
  towerB: { x: number; y: number };
  towerHeight: number;
}

export interface WaterfallSite {
  id: string;
  /** Center tile of the waterfall cascade face */
  x: number;
  y: number;
  /** Outward pouring direction: 'n' (-y), 's' (+y), 'e' (+x), 'w' (-x) */
  facing: 'n' | 's' | 'e' | 'w';
  /** Half-width of the waterfall cascade chute (2 => 5 tiles wide) */
  halfWidth: number;
  /** Elevation of the top cliff crest & source headwaters */
  crestZ: number;
  /** Elevation of the plunge pool & outflow river bed */
  baseZ: number;
  /** Length in tiles of the outflow river flowing away from the waterfall base */
  riverLength: number;
  /** True for colossal 10-storey Sanctuary waterfalls */
  giant: boolean;
  /** Precomputed bounding box for fast O(1) rejection */
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  phase: number;
}

export type WaterfallPartKind =
  | 'cascade'
  | 'cliff-wall'
  | 'headwaters'
  | 'plunge-pool'
  | 'outflow-river';

export interface BirdWaypoint {
  x: number;
  y: number;
  overBridge?: boolean;
  label: string;
}

export interface FarHeightfieldSample {
  elev: number;
  kind: 'rim' | 'water' | 'abyss' | 'bridge' | 'waterfall' | 'cliff' | 'snow' | 'stairs' | 'forest';
}

function buildOrganicValleySpine(
  cx: number,
  cy: number,
  length: number,
  angle: number,
  shape: CanyonValleyShape,
  curveAmp: number,
  flip: number
): { spine: ValleySpineNode[]; branchSpine?: ValleySpineNode[] } {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const px = -sin;
  const py = cos;
  const nodes: ValleySpineNode[] = [];
  const count = 7;

  for (let i = 0; i < count; i++) {
    const u = i / (count - 1); // 0..1
    const s = (u - 0.5) * length;
    let lat = 0;
    let wScale = 1.0;

    if (shape === 's-curve') {
      // Short straight middle stretch bookended by opposing curves
      lat = Math.abs(u - 0.5) < 0.14 ? (u - 0.5) * curveAmp * 0.5 : Math.sin((u - 0.5) * Math.PI * 1.85) * curveAmp * flip;
      wScale = 0.85 + Math.sin(u * Math.PI) * 0.3;
    } else if (shape === 'crescent') {
      lat = (Math.sin(u * Math.PI) - 0.45) * curveAmp * 1.15 * flip;
      wScale = 0.72 + Math.sin(u * Math.PI) * 0.48;
    } else if (shape === 'j-hook') {
      // Straight entry run (~55% straight), then sharp sweeping hook
      lat = u < 0.55 ? 0 : Math.pow((u - 0.55) / 0.45, 1.7) * curveAmp * 1.45 * flip;
      wScale = u < 0.55 ? 0.92 : 0.78 + (1 - Math.abs(u - 0.78) * 3) * 0.35;
    } else if (shape === 'horseshoe') {
      const a = (u - 0.5) * Math.PI * 1.25;
      const hsX = Math.sin(a) * length * 0.48;
      const hsY = (Math.cos(a) - 0.38) * curveAmp * 1.3 * flip;
      nodes.push({
        x: cx + cos * hsX + px * hsY,
        y: cy + sin * hsX + py * hsY,
        widthScale: 0.85 + Math.sin(u * Math.PI) * 0.25,
      });
      continue;
    } else if (shape === 'teardrop') {
      // Short straight neck widening into a curved alcove basin
      lat = Math.sin(u * Math.PI * 1.15) * curveAmp * 0.65 * flip;
      wScale = 0.62 + Math.pow(u, 0.85) * 0.75 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.85 + 0.15);
    } else if (shape === 'serpentine') {
      lat = Math.sin(u * Math.PI * 2.35) * curveAmp * 0.95 * flip;
      wScale = 0.8 + Math.sin(u * Math.PI) * 0.32;
    } else if (shape === 'y-fork') {
      // Straight stem leading into a curved main arm (plus branchSpine below)
      lat = u < 0.42 ? 0 : ((u - 0.42) / 0.58) * curveAmp * 1.05 * flip;
      wScale = u < 0.42 ? 0.95 : 0.82;
    } else {
      // switchback: straight leg -> bend -> straight leg -> bend
      lat = u < 0.3 ? -curveAmp * 0.55 * flip : u < 0.68 ? ((u - 0.3) / 0.38 - 0.5) * curveAmp * 1.1 * flip : curveAmp * 0.55 * flip;
      wScale = 0.86 + Math.sin(u * Math.PI) * 0.28;
    }

    nodes.push({
      x: cx + cos * s + px * lat,
      y: cy + sin * s + py * lat,
      widthScale: Math.max(0.6, Math.min(1.42, wScale)),
    });
  }

  let branchSpine: ValleySpineNode[] | undefined;
  if (shape === 'y-fork') {
    const forkBase = nodes[2];
    branchSpine = [];
    for (let j = 0; j < 4; j++) {
      const bu = j / 3;
      const bs = bu * length * 0.46;
      const blat = -bu * curveAmp * 1.1 * flip - Math.sin(bu * Math.PI) * 1.8 * flip;
      branchSpine.push({
        x: forkBase.x + cos * bs + px * blat,
        y: forkBase.y + sin * bs + py * blat,
        widthScale: 0.85 - bu * 0.15,
      });
    }
  }

  return { spine: nodes, branchSpine };
}

function distToValleySpine(
  px: number,
  py: number,
  spine: readonly ValleySpineNode[]
): { dist: number; widthScale: number; alongT: number } {
  let bestDist = Infinity;
  let bestW = 1;
  let bestT = 0.5;
  const segCount = spine.length - 1;
  for (let i = 0; i < segCount; i++) {
    const a = spine[i];
    const b = spine[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq)) : 0;
    const projX = a.x + dx * t;
    const projY = a.y + dy * t;
    const d = Math.hypot(px - projX, py - projY);
    if (d < bestDist) {
      bestDist = d;
      bestW = a.widthScale + (b.widthScale - a.widthScale) * t;
      bestT = (i + t) / Math.max(1, segCount);
    }
  }
  return { dist: bestDist, widthScale: bestW, alongT: bestT };
}

/**
 * Generates 13 tightly clustered, non-straight, organically curved explorable valleys
 * placed right next to each other across Western, Northern, and Eastern/Southern clusters,
 * with jump counts varying from 10, ~15, up to 30 jumps!
 */
export function generateRedCanyonValleys(seed: number): ClimbableValleySpec[] {
  const templates: Array<{
    id: string;
    name: string;
    cx: number;
    cy: number;
    length: number;
    halfWidth: number;
    baseJumps: number;
    jumpJitter: number;
    angle: number;
    shape: CanyonValleyShape;
    pattern: ClimbableValleySpec['pattern'];
    curveAmp: number;
  }> = [
    // --- WESTERN NEIGHBORING CLUSTER (5 valleys packed right next to each other west of spawn!) ---
    {
      id: 'valley-bryce-hook',
      name: 'Bryce Hook Valley',
      cx: 102,
      cy: 126,
      length: 19,
      halfWidth: 9.2,
      baseJumps: 15,
      jumpJitter: 1,
      angle: 0.35,
      shape: 'j-hook',
      pattern: 'switchback',
      curveAmp: 5.4,
    },
    {
      id: 'valley-scarlet-crescent',
      name: 'Scarlet Crescent Hollow',
      cx: 79,
      cy: 114,
      length: 17,
      halfWidth: 8.2,
      baseJumps: 10,
      jumpJitter: 0, // Guaranteed 10-step quick-climb valley
      angle: -0.62,
      shape: 'crescent',
      pattern: 'arch-terrace',
      curveAmp: 5.2,
    },
    {
      id: 'valley-terracotta-serpent',
      name: 'Terracotta Serpent Chasm',
      cx: 76,
      cy: 141,
      length: 25,
      halfWidth: 10.6,
      baseJumps: 24,
      jumpJitter: 2,
      angle: 0.92,
      shape: 'serpentine',
      pattern: 'spiral',
      curveAmp: 6.2,
    },
    {
      id: 'valley-ochre-fork',
      name: 'Ochre Y-Fork Canyon',
      cx: 101,
      cy: 153,
      length: 20,
      halfWidth: 9.0,
      baseJumps: 16,
      jumpJitter: 2,
      angle: -0.38,
      shape: 'y-fork',
      pattern: 'pillars',
      curveAmp: 5.6,
    },
    {
      id: 'valley-sunstone-drop',
      name: 'Sunstone Teardrop Basin',
      cx: 52,
      cy: 128,
      length: 22,
      halfWidth: 10.0,
      baseJumps: 19,
      jumpJitter: 2,
      angle: 1.48,
      shape: 'teardrop',
      pattern: 'amphitheater',
      curveAmp: 5.0,
    },

    // --- NORTHERN NEIGHBORING CLUSTER (4 valleys clustered side by side!) ---
    {
      id: 'valley-abyssal-30',
      name: 'Titan 30-Step Serpent Abyss',
      cx: 184,
      cy: 56,
      length: 30,
      halfWidth: 13.0,
      baseJumps: 30,
      jumpJitter: 0, // Guaranteed epic 30-jump explorable mega-valley!
      angle: 0.24,
      shape: 's-curve',
      pattern: 'amphitheater',
      curveAmp: 7.4,
    },
    {
      id: 'valley-painted-horseshoe',
      name: 'Painted Horseshoe Bend',
      cx: 152,
      cy: 54,
      length: 21,
      halfWidth: 9.2,
      baseJumps: 15,
      jumpJitter: 1,
      angle: -0.42,
      shape: 'horseshoe',
      pattern: 'switchback',
      curveAmp: 6.0,
    },
    {
      id: 'valley-mesa-switchback',
      name: 'Red Mesa Switchback Rift',
      cx: 96,
      cy: 58,
      length: 23,
      halfWidth: 10.2,
      baseJumps: 21,
      jumpJitter: 2,
      angle: 0.72,
      shape: 'switchback',
      pattern: 'pillars',
      curveAmp: 6.4,
    },
    {
      id: 'valley-copper-pocket',
      name: 'Copper Pocket Alcove',
      cx: 68,
      cy: 64,
      length: 16,
      halfWidth: 8.2,
      baseJumps: 11,
      jumpJitter: 1,
      angle: -1.05,
      shape: 'crescent',
      pattern: 'arch-terrace',
      curveAmp: 4.8,
    },

    // --- EASTERN & SOUTHERN NEIGHBORING CLUSTER (4 valleys right next to each other!) ---
    {
      id: 'valley-hoodoo-spiral',
      name: 'Hoodoo S-Bend Gorge',
      cx: 184,
      cy: 126,
      length: 24,
      halfWidth: 10.6,
      baseJumps: 26,
      jumpJitter: 2,
      angle: -0.52,
      shape: 's-curve',
      pattern: 'spiral',
      curveAmp: 6.6,
    },
    {
      id: 'valley-crimson-elbow',
      name: 'Crimson Elbow Chasm',
      cx: 212,
      cy: 136,
      length: 19,
      halfWidth: 9.0,
      baseJumps: 14,
      jumpJitter: 1,
      angle: 1.15,
      shape: 'j-hook',
      pattern: 'switchback',
      curveAmp: 5.5,
    },
    {
      id: 'valley-rainbow-serpent',
      name: 'Rainbow Serpent Basin',
      cx: 186,
      cy: 194,
      length: 25,
      halfWidth: 11.2,
      baseJumps: 28,
      jumpJitter: 2,
      angle: 0.44,
      shape: 'serpentine',
      pattern: 'amphitheater',
      curveAmp: 6.5,
    },
    {
      id: 'valley-canyon-alcove',
      name: 'Agave Arch Valley',
      cx: 158,
      cy: 202,
      length: 18,
      halfWidth: 8.8,
      baseJumps: 12,
      jumpJitter: 1,
      angle: -0.28,
      shape: 'teardrop',
      pattern: 'arch-terrace',
      curveAmp: 5.0,
    },
  ];

  return templates.map((t, idx) => {
    const r1 = hash2D(idx * 17 + 3, 19, seed + 4099);
    const r2 = hash2D(idx * 29 + 7, 43, seed + 7121);
    const r3 = hash2D(idx * 37 + 11, 61, seed + 9311);
    const jx = (r1 - 0.5) * 4.5;
    const jy = (r2 - 0.5) * 4.5;
    const cx = Math.max(24, Math.min(WORLD_WIDTH - 25, Math.round(t.cx + jx)));
    const cy = Math.max(24, Math.min(WORLD_HEIGHT - 25, Math.round(t.cy + jy)));
    const ang = t.angle + (r3 - 0.5) * 0.55;
    const flip = r1 > 0.5 ? 1 : -1;
    const jumpsDelta = t.jumpJitter > 0 ? Math.round((r2 - 0.5) * 2 * t.jumpJitter) : 0;
    const jumps = Math.max(10, Math.min(30, t.baseJumps + jumpsDelta));

    const { spine, branchSpine } = buildOrganicValleySpine(
      cx,
      cy,
      t.length,
      ang,
      t.shape,
      t.curveAmp,
      flip
    );

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const pad = t.halfWidth * 1.55 + 3.5;
    const scanNodes = branchSpine ? [...spine, ...branchSpine] : spine;
    for (let n = 0; n < scanNodes.length; n++) {
      const nd = scanNodes[n];
      if (nd.x - pad < minX) minX = nd.x - pad;
      if (nd.x + pad > maxX) maxX = nd.x + pad;
      if (nd.y - pad < minY) minY = nd.y - pad;
      if (nd.y + pad > maxY) maxY = nd.y + pad;
    }

    const radius = Math.round(Math.max(t.length * 0.52, t.halfWidth * 1.45));
    return {
      id: t.id,
      name: t.name,
      cx,
      cy,
      radius,
      halfWidth: t.halfWidth,
      jumps,
      shape: t.shape,
      pattern: t.pattern,
      spine,
      branchSpine,
      minX,
      maxX,
      minY,
      maxY,
      floorZ: Math.round((CANYON_RIM_Z - jumps * CANYON_STEP_Z) * 100) / 100,
      rimZ: CANYON_RIM_Z,
    };
  });
}

export const RED_CANYON_VALLEYS: readonly ClimbableValleySpec[] = generateRedCanyonValleys(12947311);

export function isTileWalkable(tile: TileType): boolean {
  switch (tile) {
    case TileType.Grass:
    case TileType.StoneRoad:
    case TileType.Bridge:
    case TileType.TallGrass:
    case TileType.AshGround:
    case TileType.StoneFloor:
    case TileType.Reed:
    case TileType.ToriiCore:
    case TileType.Chest:
    case TileType.Portal:
    case TileType.RelicAltar:
    case TileType.MonumentCore:
    case TileType.MonumentArch:
    case TileType.MonumentFloor:
    case TileType.SnowSlope:
    case TileType.RedRockSlope:
    case TileType.CanyonCheckpoint:
    case TileType.DesertFlora:
    case TileType.WildflowerMeadow:
    case TileType.SecretCave:
    case TileType.ForestBush:
    case TileType.MazeIllusionWall:
    case TileType.MazeBouncePad:
    case TileType.MazeSwitch:
    case TileType.MazeExitGate:
      return true;
    default:
      return false;
  }
}

/**
 * Players can wade directly across rivers (at great peril from crocodiles)
 * or step off canyon ledges into bottomless red-rock abysses.
 */
export function isTilePlayerTraversable(tile: TileType): boolean {
  return tile === TileType.Water || tile === TileType.CanyonAbyss || isTileWalkable(tile);
}

export function isTileOpaque(tile: TileType): boolean {
  switch (tile) {
    case TileType.RockWall:
    case TileType.ShrineWall:
    case TileType.MonumentWall:
    case TileType.SakuraTree:
    case TileType.Bamboo:
    case TileType.ToriiPillar:
    case TileType.TallPine:
    case TileType.Waterfall:
    case TileType.RedHoodoo:
    case TileType.SaguaroCactus:
    case TileType.EmeraldCanopyTree:
    case TileType.GiantWaterfall:
    case TileType.FujiTree:
    case TileType.MazeWall:
    case TileType.MazeShiftWall:
    case TileType.MazeIllusionWall:
      return true;
    default:
      return false;
  }
}

export function getChunkKey(cx: number, cy: number): number {
  return cy * WORLD_CHUNKS_X + cx;
}

/**
 * Memory-optimized 256x256 (65,536 tiles) procedural Japanese world.
 * Uses lazy 16x16 typed-array chunks with an LRU eviction cache so only
 * nearby chunks consume RAM during seamless exploration.
 */
export class ProceduralWorld {
  public readonly seed: number;
  public readonly baseSeed: number;
  public readonly realmId: RealmId;
  public readonly spawnX: number;
  public readonly spawnY: number;
  public readonly shrines: ShrinePoint[];
  public readonly chests: ChestPoint[];
  public readonly portals: PortalPoint[];
  public readonly relicAltars: RelicAltarPoint[];
  public readonly monuments: MonumentPoint[];
  public readonly canyonValleys: readonly ClimbableValleySpec[];
  public readonly canyonBridges: readonly CanyonBridgeSpec[];
  public readonly waterfalls: readonly WaterfallSite[];
  public readonly secretCave: SecretCavePoint | null;
  public readonly canyonBirdRoute: readonly BirdWaypoint[];
  public readonly mazeLayout: MazeLayout | null;
  public readonly exploredChunks: Set<number> = new Set();

  private readonly chunkCache: Map<number, WorldChunk> = new Map();
  private accessTick = 0;
  private readonly isAlpine: boolean;
  private readonly isCanyon: boolean;
  private readonly isSanctuary: boolean;
  private readonly isFuji: boolean;
  private readonly isMaze: boolean;
  private readonly mazeGateOpenState: Map<number, boolean> = new Map();
  private mazeClock = 0;
  private readonly roadSegments: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  private readonly shrineLookup: Map<number, ShrinePoint> = new Map();
  private readonly chestLookup: Map<number, ChestPoint> = new Map();
  private readonly portalLookup: Map<number, PortalPoint> = new Map();
  private readonly relicLookup: Map<number, RelicAltarPoint> = new Map();

  constructor(seed: number, realmId: RealmId = 'sakura-edo') {
    this.baseSeed = seed >>> 0;
    this.realmId = realmId;
    const theme = REALMS[realmId].visualTheme;
    this.isAlpine = theme === 'alpine';
    this.isCanyon = theme === 'canyon';
    this.isSanctuary = theme === 'sanctuary';
    this.isFuji = theme === 'fuji';
    this.isMaze = theme === 'labyrinth';
    this.seed = ((seed >>> 0) + REALMS[realmId].seedOffset) >>> 0;
    this.mazeLayout = this.isMaze ? generateMazeLayout(this.seed) : null;
    if (this.mazeLayout) {
      for (const gate of this.mazeLayout.gates) {
        this.mazeGateOpenState.set(gate.id, gate.initialOpen);
      }
    }
    this.spawnX = this.mazeLayout
      ? this.mazeLayout.spawnX
      : this.isFuji
        ? FUJI_SPAWN_X
        : Math.floor(WORLD_WIDTH * 0.5);
    this.spawnY = this.mazeLayout
      ? this.mazeLayout.spawnY
      : this.isFuji
        ? FUJI_SPAWN_Y
        : Math.floor(WORLD_HEIGHT * 0.5);
    const usesValleyHeightfield = this.isCanyon || this.isSanctuary;
    this.canyonValleys = usesValleyHeightfield ? generateRedCanyonValleys(this.seed) : [];
    this.canyonBridges = usesValleyHeightfield ? this.generateCanyonBridges() : [];
    this.secretCave = this.isCanyon ? this.placeCanyonSecretCave() : null;
    this.canyonBirdRoute = this.isCanyon ? this.generateCanyonBirdRoute() : [];

    this.shrines = this.generateShrineLocations();
    this.chests = this.generateChestLocations();
    this.portals = this.generatePortalLocations();
    this.relicAltars = this.generateRelicAltars();
    this.monuments = createRealmMonuments(
      this.realmId,
      this.spawnX,
      this.spawnY,
      WORLD_WIDTH,
      WORLD_HEIGHT
    );
    this.waterfalls = this.isAlpine
      ? this.generateAlpineWaterfalls()
      : this.isSanctuary
        ? this.generateSanctuaryWaterfalls()
        : [];

    const skipRoads = this.isAlpine || this.isCanyon || this.isSanctuary || this.isFuji || this.isMaze;
    for (const shrine of this.shrines) {
      this.shrineLookup.set(shrine.y * WORLD_WIDTH + shrine.x, shrine);
      if (!skipRoads) {
        this.roadSegments.push({
          x1: this.spawnX,
          y1: this.spawnY,
          x2: shrine.x,
          y2: shrine.y,
        });
      }
    }
    if (!skipRoads) {
      for (const mon of this.monuments) {
        this.roadSegments.push({
          x1: this.spawnX,
          y1: this.spawnY,
          x2: mon.x,
          y2: mon.y,
        });
      }
    }
    for (const chest of this.chests) {
      this.chestLookup.set(chest.y * WORLD_WIDTH + chest.x, chest);
    }
    for (const portal of this.portals) {
      this.portalLookup.set(portal.y * WORLD_WIDTH + portal.x, portal);
    }
    for (const relic of this.relicAltars) {
      this.relicLookup.set(relic.y * WORLD_WIDTH + relic.x, relic);
    }

    // Pre-warm immediate local chunks around spawn (compact 3x3 = 9 chunks on heightfield realms)
    this.ensureChunksAround(this.spawnX, this.spawnY, skipRoads ? 1 : 2);
  }

  private placeCanyonSecretCave(): SecretCavePoint {
    // Place the hidden cliffside cave directly IN FRONT of a solid red sandstone cliff wall massif
    // on a guaranteed flat, reachable plateau with a clear south approach (never over a gorge!).
    const isClearPlateau = (cx: number, cy: number): boolean => {
      if (cx < 20 || cy < 20 || cx > WORLD_WIDTH - 21 || cy > WORLD_HEIGHT - 21) return false;
      if (Math.hypot(cx - this.spawnX, cy - this.spawnY) < 16) return false;
      for (let dy = -4; dy <= 6; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          if (this.isCanyonGorgeChannel(cx + dx, cy + dy) || this.isCanyonBridgeAt(cx + dx, cy + dy)) {
            return false;
          }
        }
      }
      const v = this.sampleClosestCanyonValley(cx, cy);
      return !v || v.normDist > 1.18;
    };

    const candidates: Array<[number, number]> = [
      [166, 122],
      [164, 130],
      [168, 136],
      [160, 118],
      [114, 114],
      [112, 144],
      [172, 124],
      [174, 132],
      [116, 120],
      [110, 136],
      [146, 108],
      [146, 150],
    ];
    for (const [cx, cy] of candidates) {
      if (isClearPlateau(cx, cy)) {
        return {
          x: cx,
          y: cy,
          name: 'Secret Cliff Cave · Emerald Blossom Sanctuary',
          targetRealm: 'emerald-sanctuary',
        };
      }
    }
    // Deterministic ring search around spawn so NO seed ever drops the Secret Cave into a gorge
    for (let radius = 18; radius <= 78; radius += 4) {
      for (let step = 0; step < 24; step++) {
        const ang = (step / 24) * Math.PI * 2;
        const cx = Math.round(this.spawnX + Math.cos(ang) * radius);
        const cy = Math.round(this.spawnY + Math.sin(ang) * radius);
        if (isClearPlateau(cx, cy)) {
          return {
            x: cx,
            y: cy,
            name: 'Secret Cliff Cave · Emerald Blossom Sanctuary',
            targetRealm: 'emerald-sanctuary',
          };
        }
      }
    }
    return {
      x: this.spawnX + 22,
      y: this.spawnY - 4,
      name: 'Secret Cliff Cave · Emerald Blossom Sanctuary',
      targetRealm: 'emerald-sanctuary',
    };
  }

  /**
   * Returns true if (ix, iy) belongs to the towering Red Canyon cliff wall massif directly
   * behind and flanking the Secret Cave entrance (cave opens southward into the courtyard).
   */
  public isCanyonSecretCaveWallAt(ix: number, iy: number): boolean {
    if (!this.isCanyon || !this.secretCave) return false;
    const dx = ix - this.secretCave.x;
    const dy = iy - this.secretCave.y;
    if (Math.abs(dx) > 3 || dy < -2 || dy > 1) return false;
    // Solid cliff wall directly behind cave mouth (dy = -2, -1 across dx = -3..+3)
    if (dy === -2 || dy === -1) return true;
    // Flanking cliff cheeks directly beside the cave archway (dy = 0, dx != 0)
    if (dy === 0 && dx !== 0) return true;
    // Front cliff shoulder buttresses framing the entrance courtyard (dy = +1, |dx| >= 2)
    if (dy === 1 && Math.abs(dx) >= 2) return true;
    return false;
  }

  /**
   * Returns true if (ix, iy) is the clear open sandstone courtyard directly in front (south)
   * of the Secret Cave cliff face so the player can walk cleanly into the cave mouth.
   */
  public isCanyonSecretCaveCourtyardAt(ix: number, iy: number): boolean {
    if (!this.isCanyon || !this.secretCave) return false;
    const dx = ix - this.secretCave.x;
    const dy = iy - this.secretCave.y;
    return (dy === 1 && Math.abs(dx) <= 1) || (dy >= 2 && dy <= 5 && Math.abs(dx) <= 3);
  }

  /**
   * Builds a proper, 100% walkable multi-bridge scenic route across Red Canyon Abyss so the Giant
   * Canyon Condor roams across bridges, rims, and overlooks before leading the player right up
   * to the cliff-walled Secret Cave!
   */
  private generateCanyonBirdRoute(): BirdWaypoint[] {
    const route: BirdWaypoint[] = [];
    const safeSnap = (tx: number, ty: number): { x: number; y: number } => {
      const clampedX = Math.max(18, Math.min(WORLD_WIDTH - 19, Math.round(tx)));
      const clampedY = Math.max(18, Math.min(WORLD_HEIGHT - 19, Math.round(ty)));
      if (
        !this.isCanyonGorgeChannel(clampedX, clampedY) &&
        !this.isCanyonSecretCaveWallAt(clampedX, clampedY)
      ) {
        return { x: clampedX + 0.5, y: clampedY + 0.5 };
      }
      for (let r = 1; r <= 12; r++) {
        for (const [ox, oy] of [
          [r, 0],
          [-r, 0],
          [0, r],
          [0, -r],
          [r, r],
          [-r, -r],
          [r, -r],
          [-r, r],
        ]) {
          const nx = Math.max(18, Math.min(WORLD_WIDTH - 19, clampedX + ox));
          const ny = Math.max(18, Math.min(WORLD_HEIGHT - 19, clampedY + oy));
          if (!this.isCanyonGorgeChannel(nx, ny) && !this.isCanyonSecretCaveWallAt(nx, ny)) {
            return { x: nx + 0.5, y: ny + 0.5 };
          }
        }
      }
      return { x: this.spawnX + 0.5, y: this.spawnY + 0.5 };
    };

    const addRim = (tx: number, ty: number, label: string): void => {
      const p = safeSnap(tx, ty);
      route.push({ x: p.x, y: p.y, label });
    };

    const addBridgeCrossing = (b: CanyonBridgeSpec, forward: boolean): void => {
      if (b.orientation === 'ew') {
        const aX = forward ? b.start - 2.5 : b.end + 2.5;
        const bX = forward ? b.end + 2.5 : b.start - 2.5;
        route.push({ x: aX, y: b.centerY + 0.5, overBridge: true, label: `Approaching ${b.name}` });
        route.push({ x: b.centerX, y: b.centerY + 0.5, overBridge: true, label: `Crossing ${b.name}` });
        route.push({ x: bX, y: b.centerY + 0.5, overBridge: true, label: `Over ${b.name}` });
      } else {
        const aY = forward ? b.start - 2.5 : b.end + 2.5;
        const bY = forward ? b.end + 2.5 : b.start - 2.5;
        route.push({ x: b.centerX + 0.5, y: aY, overBridge: true, label: `Approaching ${b.name}` });
        route.push({ x: b.centerX + 0.5, y: b.centerY, overBridge: true, label: `Crossing ${b.name}` });
        route.push({ x: b.centerX + 0.5, y: bY, overBridge: true, label: `Over ${b.name}` });
      }
    };

    const bMain = this.canyonBridges.find((b) => b.orientation === 'ew') ?? this.canyonBridges[0];
    const bNorth = this.canyonBridges.find((b) => b.orientation === 'ns' && b.centerY < this.spawnY);
    const bSouth = this.canyonBridges.find((b) => b.orientation === 'ns' && b.centerY > this.spawnY);

    // Leg 1: Spawn Rim Overlook -> Cross Grand Crimson Suspension Bridge Eastward
    addRim(this.spawnX + 4, this.spawnY, 'Rim Overlook');
    if (bMain) {
      addBridgeCrossing(bMain, true);
      // Scenic East Rim loop (staying south of the Secret Cave wall so you explore the mesas first!)
      addRim(bMain.end + 11, bMain.centerY + 9, 'Eastern Red Mesa');
      addRim(bMain.end + 15, bMain.centerY + 19, 'Painted Canyon Ledge');
      addRim(bMain.end + 6, bMain.centerY + 13, 'Crimson Overlook');
      // Cross back Westward over the Grand Crimson Bridge
      addBridgeCrossing(bMain, false);
    }

    // Leg 2: North Rim Trail -> Cross Northern Suspension Bridge Northward & Loop Back South
    if (bNorth) {
      addRim(bNorth.centerX + 6, bNorth.end + 10, 'Northern Rim Trail');
      addBridgeCrossing(bNorth, false); // South (end) -> North (start)
      addRim(bNorth.centerX - 11, bNorth.start - 9, 'Highland Hoodoo Vista');
      addRim(bNorth.centerX + 10, bNorth.start - 8, 'Sunlit Arch Rim');
      addBridgeCrossing(bNorth, true); // North (start) -> South (end)
    }

    // Leg 3: West Rim Promenade -> Cross Southern Suspension Bridge Southward & Loop Back North
    addRim(this.spawnX - 9, this.spawnY + 8, 'Western Canyon Rim');
    if (bSouth) {
      addRim(bSouth.centerX - 4, bSouth.start - 10, 'Southern Gorge Trail');
      addBridgeCrossing(bSouth, true); // North (start) -> South (end)
      addRim(bSouth.centerX + 11, bSouth.end + 9, 'Red Valley Overlook');
      addRim(bSouth.centerX - 10, bSouth.end + 8, 'Sunset Canyon Terrace');
      addBridgeCrossing(bSouth, false); // South (end) -> North (start)
    }

    // Leg 4: Sweep back through central rim & Grand Crimson Bridge toward the cliff-walled Secret Cave
    addRim(this.spawnX - 2, this.spawnY + 4, 'Central Rim Return');
    if (bMain) {
      addBridgeCrossing(bMain, true);
    }
    if (this.secretCave) {
      addRim(this.secretCave.x, this.secretCave.y + 4, 'Secret Cliff Cave Approach');
    }

    return route;
  }

  private generatePortalLocations(): PortalPoint[] {
    if (this.isCanyon) {
      // Single quiet return portal behind the spawn overlook so it doesn't clutter the canyon
      const def = REALMS['sakura-edo'];
      return [
        {
          id: 'portal-red-canyon-to-sakura-edo',
          name: `Return Portal · ${def.name}`,
          x: this.spawnX - 5,
          y: this.spawnY,
          targetRealm: 'sakura-edo',
          colorRgb: def.portalColorRgb,
        },
      ];
    }
    if (this.isSanctuary) {
      // Quiet flower-draped cave return portal back to Red Canyon Abyss
      const def = REALMS['red-canyon'];
      return [
        {
          id: 'portal-sanctuary-to-red-canyon',
          name: `Cave Return · ${def.name}`,
          x: this.spawnX - 5,
          y: this.spawnY,
          targetRealm: 'red-canyon',
          colorRgb: def.portalColorRgb,
        },
      ];
    }
    if (this.isFuji) {
      const defEdo = REALMS['sakura-edo'];
      const defAlpine = REALMS['himavat-peaks'];
      return [
        {
          id: 'portal-fuji-to-sakura-edo',
          name: `Return Portal · ${defEdo.name}`,
          x: this.spawnX - 7,
          y: this.spawnY + 5,
          targetRealm: 'sakura-edo',
          colorRgb: defEdo.portalColorRgb,
        },
        {
          id: 'portal-fuji-to-himavat-peaks',
          name: `Zen Portal · ${defAlpine.name}`,
          x: this.spawnX + 7,
          y: this.spawnY + 5,
          targetRealm: 'himavat-peaks',
          colorRgb: defAlpine.portalColorRgb,
        },
      ];
    }
    if (this.isMaze) {
      return [];
    }
    const nextRealm = getNextRealmId(this.realmId) ?? 'sakura-edo';
    const prevRealm = getPrevRealmId(this.realmId) ?? 'swarna-mandir';
    const targets: RealmId[] =
      prevRealm === nextRealm ? [nextRealm, 'sakura-edo'] : [nextRealm, prevRealm];
    const offsets: Array<[number, number]> = [
      [12, -8], // Northeastern sanctum approach (Next Campaign Realm)
      [12, 8], // Southeastern sanctum approach (Previous / Hub Realm)
    ];
    return targets.map((targetId, idx) => {
      const [ox, oy] = offsets[idx] ?? [12, -8];
      const def = REALMS[targetId];
      return {
        id: `portal-${this.realmId}-to-${targetId}`,
        name: `Portal to ${def.name}`,
        x: this.spawnX + ox,
        y: this.spawnY + oy,
        targetRealm: targetId,
        colorRgb: def.portalColorRgb,
      };
    });
  }

  private generateRelicAltars(): RelicAltarPoint[] {
    const realmQuests = HIDDEN_QUESTS.filter((q) => q.realm === this.realmId);
    const coordsByQuest: Record<string, [number, number]> = {
      'quest-flame-sword': [this.spawnX + 14, this.spawnY - 12],
      'quest-shogun-shield': [this.spawnX + 46, this.spawnY + 34],
      'quest-ice-sword': [this.spawnX + 17, this.spawnY - 13],
      'quest-haunted-seal': [this.spawnX - 18, this.spawnY - 14],
      'quest-ruins-aegis': [this.spawnX + 18, this.spawnY + 15],
      'quest-sea-compass': [this.spawnX + 20, this.spawnY - 11],
      'quest-mythic-sword': [this.spawnX + 19, this.spawnY + 12],
      'quest-surya-blade': [this.spawnX + 16, this.spawnY - 14],
      'quest-kailash-blessing': [this.spawnX - 17, this.spawnY + 14],
      'quest-armada-crown': [this.spawnX + 21, this.spawnY + 13],
      'quest-celestial-oath': [this.spawnX + 15, this.spawnY - 15],
      'quest-alpine-fang': [this.spawnX + 24, this.spawnY - 22],
    };
    return realmQuests.map((q) => {
      const [rx, ry] = coordsByQuest[q.id] ?? [this.spawnX + 16, this.spawnY - 12];
      const rgb: [number, number, number] =
        q.rewardSwordId
          ? SWORDS[q.rewardSwordId].coreRgb
          : q.rewardKind === 'shield'
            ? [245, 206, 116]
            : REALMS[this.realmId].portalColorRgb;
      return {
        id: q.id,
        title: q.title,
        x: Math.max(10, Math.min(WORLD_WIDTH - 11, rx)),
        y: Math.max(10, Math.min(WORLD_HEIGHT - 11, ry)),
        claimed: false,
        rewardKind: q.rewardKind,
        rewardSwordId: q.rewardSwordId,
        colorRgb: rgb,
      };
    });
  }

  private generateShrineLocations(): ShrinePoint[] {
    if (this.isCanyon) {
      // 7 Canyon Checkpoints: Rim Overlook, across the showcase Crimson Luxury Suspension Bridge,
      // and inside 5 diverse clustered climbable valleys (10..30 jumps)!
      const pick = (id: string, fallbackX: number, fallbackY: number) => {
        const v = this.canyonValleys.find((val) => val.id === id);
        return v ? { x: v.cx, y: v.cy, jumps: v.jumps, name: v.name } : { x: fallbackX, y: fallbackY, jumps: 15, name: 'Canyon Valley' };
      };
      const vHook = pick('valley-bryce-hook', 102, 126);
      const vCresc = pick('valley-scarlet-crescent', 79, 114);
      const vTitan = pick('valley-abyssal-30', 184, 56);
      const vHoodoo = pick('valley-hoodoo-spiral', 184, 126);
      const vRainbow = pick('valley-rainbow-serpent', 186, 194);
      const mainBridge = this.canyonBridges[0];
      const bridgeEastX = mainBridge && mainBridge.orientation === 'ew' ? Math.round(mainBridge.end) + 2 : this.spawnX + 26;
      const bridgeEastY = mainBridge && mainBridge.orientation === 'ew' ? Math.round(mainBridge.centerY) : this.spawnY;

      return [
        { id: 0, name: 'Rim Overlook Checkpoint', biome: 0, x: this.spawnX + 4, y: this.spawnY, attuned: false },
        { id: 1, name: 'Grand Crimson Bridgehead', biome: 2, x: bridgeEastX, y: bridgeEastY, attuned: false },
        { id: 2, name: `${vHook.name} (${vHook.jumps} Jumps)`, biome: 3, x: vHook.x, y: vHook.y, attuned: false },
        { id: 3, name: `${vCresc.name} (${vCresc.jumps} Jumps)`, biome: 1, x: vCresc.x, y: vCresc.y, attuned: false },
        { id: 4, name: `${vTitan.name} (${vTitan.jumps} Jumps)`, biome: 4, x: vTitan.x, y: vTitan.y, attuned: false },
        { id: 5, name: `${vHoodoo.name} (${vHoodoo.jumps} Jumps)`, biome: 1, x: vHoodoo.x, y: vHoodoo.y, attuned: false },
        { id: 6, name: `${vRainbow.name} (${vRainbow.jumps} Jumps)`, biome: 4, x: vRainbow.x, y: vRainbow.y, attuned: false },
      ];
    }

    if (this.isSanctuary) {
      const pickS = (id: string, fallbackX: number, fallbackY: number) => {
        const v = this.canyonValleys.find((val) => val.id === id);
        return v ? { x: v.cx, y: v.cy, jumps: v.jumps } : { x: fallbackX, y: fallbackY, jumps: 15 };
      };
      const v1 = pickS('valley-bryce-hook', 102, 126);
      const v2 = pickS('valley-scarlet-crescent', 79, 114);
      const v3 = pickS('valley-abyssal-30', 184, 56);
      const v4 = pickS('valley-hoodoo-spiral', 184, 126);
      const mainBridge = this.canyonBridges[0];
      const bridgeEastX = mainBridge && mainBridge.orientation === 'ew' ? Math.round(mainBridge.end) + 2 : this.spawnX + 26;
      const bridgeEastY = mainBridge && mainBridge.orientation === 'ew' ? Math.round(mainBridge.centerY) : this.spawnY;

      return [
        { id: 0, name: 'Blossom Rim Overlook', biome: 0, x: this.spawnX + 4, y: this.spawnY, attuned: false },
        { id: 1, name: 'Ten-Storey Falls Bridgehead', biome: 2, x: bridgeEastX, y: bridgeEastY, attuned: false },
        { id: 2, name: `Hibiscus Terrace Valley (${v1.jumps} Jumps)`, biome: 1, x: v1.x, y: v1.y, attuned: false },
        { id: 3, name: `Lotus Mist Hollow (${v2.jumps} Jumps)`, biome: 3, x: v2.x, y: v2.y, attuned: false },
        { id: 4, name: `Songbird Orchid Amphitheater (${v3.jumps} Jumps)`, biome: 4, x: v3.x, y: v3.y, attuned: false },
        { id: 5, name: `Emerald Cascade Spiral (${v4.jumps} Jumps)`, biome: 2, x: v4.x, y: v4.y, attuned: false },
      ];
    }

    if (this.isFuji) {
      return FUJI_STATION_PADS.map((pad, idx) => ({
        id: pad.id,
        name: pad.name,
        biome: (idx >= 4 ? 4 : idx >= 3 ? 3 : idx >= 2 ? 1 : 0) as BiomeId,
        x: pad.x,
        y: pad.y,
        attuned: false,
      }));
    }

    if (this.isMaze) {
      return [];
    }

    // Place 5 shrines in balanced cardinal/biome quadrants around the 256x256 world:
    // 1st shrine is close enough (~22 tiles east-northeast) for early discovery,
    // remaining 4 span the vast outer biomes.
    const placements: Array<{ angle: number; dist: number; biome: BiomeId }> = [
      { angle: -0.25, dist: 24, biome: 0 }, // Sakura Vale (early accessible)
      { angle: -2.25, dist: 64, biome: 1 }, // Bamboo Highlands (NW)
      { angle: 2.35, dist: 66, biome: 2 }, // Kamo Riverlands (SW)
      { angle: 0.72, dist: 72, biome: 3 }, // Crimson Shrine Terraces (SE)
      { angle: -1.15, dist: 92, biome: 4 }, // Ash Oni Caldera (far N/NE)
    ];

    return placements.map((p, idx) => {
      const jitterA = (hash2D(idx, 11, this.seed) - 0.5) * 0.22;
      const jitterD = (hash2D(idx, 23, this.seed) - 0.5) * 8;
      const a = p.angle + jitterA;
      const d = p.dist + jitterD;
      const x = Math.max(18, Math.min(WORLD_WIDTH - 19, Math.round(this.spawnX + Math.cos(a) * d)));
      const y = Math.max(18, Math.min(WORLD_HEIGHT - 19, Math.round(this.spawnY + Math.sin(a) * d)));
      const titles = REALMS[this.realmId].visualTheme === 'alpine' ? ALPINE_SHRINE_TITLES : SHRINE_TITLES;
      return {
        id: idx,
        name: titles[idx],
        biome: p.biome,
        x,
        y,
        attuned: false,
      };
    });
  }

  private generateChestLocations(): ChestPoint[] {
    if (this.isCanyon || this.isSanctuary || this.isFuji || this.isMaze) return [];
    const chests: ChestPoint[] = [];
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2 + hash2D(i, 71, this.seed) * 0.25;
      const dist = 16 + hash2D(i, 89, this.seed) * 92;
      const x = Math.max(12, Math.min(WORLD_WIDTH - 13, Math.round(this.spawnX + Math.cos(angle) * dist)));
      const y = Math.max(12, Math.min(WORLD_HEIGHT - 13, Math.round(this.spawnY + Math.sin(angle) * dist)));
      // Keep away from immediate spawn tile
      if (Math.hypot(x - this.spawnX, y - this.spawnY) < 10) continue;
      chests.push({
        id: i,
        x,
        y,
        opened: false,
        biome: this.computeBiomeAt(x, y),
      });
    }
    return chests;
  }

  public computeBiomeAt(wx: number, wy: number): BiomeId {
    const dx = wx - this.spawnX;
    const dy = wy - this.spawnY;
    const dist = Math.hypot(dx, dy);

    // Safe central Sakura Vale
    if (dist < 34) return 0;

    // Far North-East Ash Oni Caldera
    const calderaDx = wx - (this.spawnX + 42);
    const calderaDy = wy - (this.spawnY - 76);
    if (Math.hypot(calderaDx, calderaDy) < 42) return 4;

    const elev = fbm2D(wx * 0.018, wy * 0.018, this.seed + 101, 3);
    const moist = fbm2D(wx * 0.021, wy * 0.021, this.seed + 307, 3);

    if (dist > 96 && elev > 0.56) return 4; // Ash Caldera outer ridges
    if (moist > 0.62) return 2; // Riverlands
    if (dx < -14 && dy < 16) return 1; // Bamboo Highlands
    if (dx > 12 && dy > 8) return 3; // Crimson Shrine Terraces
    if (elev > 0.58) return 1;
    if (moist < 0.38) return 3;
    return 0;
  }

  private distanceToRoad(wx: number, wy: number): number {
    let minD = 999;
    // Gently meandering offset so roads look organic rather than ruler-straight
    const wobbleX = (fbm2D(wx * 0.05, wy * 0.05, this.seed + 909, 2) - 0.5) * 4.5;
    const wobbleY = (fbm2D(wx * 0.05 + 17, wy * 0.05 - 9, this.seed + 919, 2) - 0.5) * 4.5;
    const px = wx + wobbleX;
    const py = wy + wobbleY;

    for (let i = 0; i < this.roadSegments.length; i++) {
      const seg = this.roadSegments[i];
      const vx = seg.x2 - seg.x1;
      const vy = seg.y2 - seg.y1;
      const lenSq = vx * vx + vy * vy;
      let t = ((px - seg.x1) * vx + (py - seg.y1) * vy) / lenSq;
      if (t < 0) t = 0;
      else if (t > 1) t = 1;
      const projX = seg.x1 + t * vx;
      const projY = seg.y1 + t * vy;
      const d = Math.hypot(px - projX, py - projY);
      if (d < minD) minD = d;
    }
    return minD;
  }

  private isRiverAt(wx: number, wy: number): boolean {
    const dx = wx - this.spawnX;
    const dy = wy - this.spawnY;
    if (Math.hypot(dx, dy) < 12) return false;
    // Two winding river bands via ridge noise
    const n1 = fbm2D(wx * 0.016, wy * 0.016, this.seed + 557, 3);
    const riverBand = Math.abs(n1 - 0.5);
    return riverBand < 0.022;
  }

  public isHeightfieldRealm(): boolean {
    return this.isAlpine || this.isCanyon || this.isSanctuary || this.isFuji;
  }

  public isSanctuaryRealm(): boolean {
    return this.isSanctuary;
  }

  public isFujiRealm(): boolean {
    return this.isFuji;
  }

  public isValleyHeightfieldRealm(): boolean {
    return this.isCanyon || this.isSanctuary;
  }

  /**
   * Unified O(1) terrain elevation getter for Alpine Peaks, Red Canyon Abyss, Emerald Sanctuary, and Mount Fuji Ancient Forest.
   * Returns 0 for flat realms.
   */
  public getTerrainElevation(wx: number, wy: number): number {
    if (!this.isAlpine && !this.isCanyon && !this.isSanctuary && !this.isFuji) return 0;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix >= 0 && iy >= 0 && ix < WORLD_WIDTH && iy < WORLD_HEIGHT) {
      const chunk = this.chunkCache.get(getChunkKey(ix >> 4, iy >> 4));
      if (chunk && chunk.elevations.length > 0) {
        return chunk.elevations[((iy & 15) << 4) | (ix & 15)];
      }
    }
    if (this.isFuji) return computeFujiElevation(ix, iy);
    return this.isAlpine
      ? this.computeAlpineElevationRaw(ix, iy)
      : this.computeCanyonElevationRaw(ix, iy);
  }

  /**
   * O(1) non-loading terrain elevation lookup for fast 3D streaming rays.
   */
  public getTerrainElevationIfLoaded(ix: number, iy: number): number | null {
    if (!this.isAlpine && !this.isCanyon && !this.isSanctuary && !this.isFuji) return 0;
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return this.isCanyon || this.isSanctuary ? CANYON_RIM_Z : this.isFuji ? 0 : 3.72;
    }
    const chunk = this.chunkCache.get(getChunkKey(ix >> 4, iy >> 4));
    if (!chunk || chunk.elevations.length === 0) return null;
    return chunk.elevations[((iy & 15) << 4) | (ix & 15)];
  }

  /**
   * Computes continuous multi-tiered alpine mountain height (0.0 valley .. 3.72 snow peak)
   * for Himavat Alpine Peaks. Uses O(1) cached chunk elevations whenever the chunk is loaded.
   * Returns 0 for all other realms.
   */
  public getAlpineElevation(wx: number, wy: number): number {
    if (!this.isAlpine) return 0;
    return this.getTerrainElevation(wx, wy);
  }

  /**
   * O(1) non-loading alpine elevation lookup for fast 3D streaming rays.
   * Returns null when the chunk is outside the currently streamed local window.
   */
  public getAlpineElevationIfLoaded(ix: number, iy: number): number | null {
    if (!this.isAlpine) return 0;
    return this.getTerrainElevationIfLoaded(ix, iy);
  }

  /**
   * Evaluates signed normalized proximity to any of the 13 clustered curved valleys.
   * Returns { valley, normDist, alongT } where normDist <= 1.0 lies inside the carved valley.
   */
  private sampleClosestCanyonValley(
    ix: number,
    iy: number
  ): { valley: ClimbableValleySpec; normDist: number; alongT: number } | null {
    let best: { valley: ClimbableValleySpec; normDist: number; alongT: number } | null = null;
    for (let i = 0; i < this.canyonValleys.length; i++) {
      const v = this.canyonValleys[i];
      if (ix < v.minX || ix > v.maxX || iy < v.minY || iy > v.maxY) continue;
      let hit = distToValleySpine(ix, iy, v.spine);
      if (v.branchSpine) {
        const bHit = distToValleySpine(ix, iy, v.branchSpine);
        if (bHit.dist < hit.dist) hit = bHit;
      }
      const effHalfWidth = v.halfWidth * hit.widthScale;
      const normDist = hit.dist / Math.max(3.5, effHalfWidth);
      if (!best || normDist < best.normDist) {
        best = { valley: v, normDist, alongT: hit.alongT };
      }
    }
    return best;
  }

  /**
   * Computes center X of the sweeping North-South Great Crimson Rift at row `iy`.
   * Combines short straight stretches with bold organic curves so it is never a rigid line.
   */
  private getMainGorgeCenterX(iy: number): number {
    const phase = (this.seed % 97) * 0.04;
    const straightBand = iy >= 118 && iy <= 138 ? 0 : Math.sin((iy - 128) * 0.046 + phase) * 7.8;
    const macroBend = Math.cos((iy - 128) * 0.021 + phase * 0.7) * 5.2;
    return 143.5 + straightBand + macroBend;
  }

  /**
   * Computes center Y of the sweeping East-West Emerald Serpent Chasm at column `ix`.
   */
  private getCrossGorgeCenterY(ix: number): number {
    const phase = ((this.seed >>> 4) % 89) * 0.05;
    const straightBand = Math.abs(ix - 122) < 12 ? 0 : Math.sin((ix - 128) * 0.042 + phase) * 8.4;
    const macroCurve = Math.cos((ix - 128) * 0.019 - phase * 0.6) * 5.6;
    return 94.5 + straightBand + macroCurve;
  }

  /**
   * Computes center Y of the southern sweeping Crimson Serpent Rift at column `ix`.
   */
  private getSouthGorgeCenterY(ix: number): number {
    const phase = ((this.seed >>> 8) % 83) * 0.05;
    const bend = Math.sin((ix - 128) * 0.039 - phase) * 7.6 + Math.cos((ix - 128) * 0.024 + phase) * 4.8;
    return 172.0 + bend;
  }

  /**
   * Returns true if (ix, iy) lies inside one of the ultra-deep lethal red-rock abyss gorges
   * (ignoring bridges that span safely overhead).
   */
  public isCanyonGorgeChannel(ix: number, iy: number): boolean {
    if (!this.isCanyon && !this.isSanctuary) return false;

    // Never cut lethal abyss into the immediate spawn overlook pad
    if (Math.hypot(ix - this.spawnX, iy - this.spawnY) <= 8.5) return false;

    // Never cut lethal abyss into the Secret Cave mouth, cliff massif, or approach courtyard
    if (this.isCanyon && this.secretCave) {
      if (ix === this.secretCave.x && iy === this.secretCave.y) return false;
      if (this.isCanyonSecretCaveWallAt(ix, iy) || this.isCanyonSecretCaveCourtyardAt(ix, iy)) {
        return false;
      }
    }

    // Never cut lethal abyss into any of the 13 clustered explorable climbable valleys!
    const closestV = this.sampleClosestCanyonValley(ix, iy);
    if (closestV && closestV.normDist <= 1.12) return false;

    // 1) Great Crimson Rift (sweeping North-South curved chasm east of spawn)
    if (iy > 14 && iy < WORLD_HEIGHT - 15) {
      const gx = this.getMainGorgeCenterX(iy);
      const halfW = 4.6 + Math.sin(iy * 0.07) * 0.85;
      if (Math.abs(ix - gx) < halfW) return true;
    }

    // 2) Emerald Serpent Chasm (sweeping East-West curved chasm north of spawn)
    if (ix > 16 && ix < WORLD_WIDTH - 17) {
      const gy = this.getCrossGorgeCenterY(ix);
      const halfW = 4.4 + Math.cos(ix * 0.065) * 0.75;
      if (Math.abs(iy - gy) < halfW) return true;
    }

    // 3) Southern Abyssal Rift (sweeping East-West curved chasm south of spawn)
    if (ix > 16 && ix < WORLD_WIDTH - 17) {
      const sy = this.getSouthGorgeCenterY(ix);
      const halfW = 4.3 + Math.sin(ix * 0.06) * 0.7;
      if (Math.abs(iy - sy) < halfW) return true;
    }

    return false;
  }

  /**
   * Places strictly 3 or 4 luxury Crimson Suspension Bridges at varied/random gorge crossings,
   * using offset probing so every bridge has clean solid cliff abutments on both ends.
   */
  private generateCanyonBridges(): CanyonBridgeSpec[] {
    const targetCount = 3 + (this.seed & 1); // Strictly 3 or 4 bridges!
    const bridges: CanyonBridgeSpec[] = [];

    const buildEWBridge = (id: string, name: string, baseY: number): CanyonBridgeSpec | null => {
      const offsets = [0, 3, -3, 6, -6, 9, -9, 13, -13, 17, -17];
      for (const dy of offsets) {
        const cy = Math.max(22, Math.min(WORLD_HEIGHT - 23, Math.round(baseY + dy)));
        const gx = Math.round(this.getMainGorgeCenterX(cy));
        let left = gx;
        let right = gx;
        while (left > gx - 14 && this.isCanyonGorgeChannel(left, cy)) left--;
        while (right < gx + 14 && this.isCanyonGorgeChannel(right, cy)) right++;
        const span = right - left;
        if (span >= 5 && span <= 20 && !this.isCanyonGorgeChannel(left - 1, cy) && !this.isCanyonGorgeChannel(right + 1, cy)) {
          const start = left - 1;
          const end = right + 1;
          return {
            id,
            name,
            orientation: 'ew',
            centerX: (start + end) * 0.5,
            centerY: cy,
            start,
            end,
            halfWidth: 1.5,
            towerA: { x: start + 1.4, y: cy + 0.5 },
            towerB: { x: end - 1.4, y: cy + 0.5 },
            towerHeight: 7.4,
          };
        }
      }
      return null;
    };

    const buildNSBridge = (
      id: string,
      name: string,
      baseX: number,
      getCenterY: (x: number) => number
    ): CanyonBridgeSpec | null => {
      const offsets = [0, 3, -3, 6, -6, 10, -10, 14, -14, 18, -18];
      for (const dx of offsets) {
        const cx = Math.max(22, Math.min(WORLD_WIDTH - 23, Math.round(baseX + dx)));
        const gy = Math.round(getCenterY(cx));
        let top = gy;
        let bottom = gy;
        while (top > gy - 14 && this.isCanyonGorgeChannel(cx, top)) top--;
        while (bottom < gy + 14 && this.isCanyonGorgeChannel(cx, bottom)) bottom++;
        const span = bottom - top;
        if (span >= 5 && span <= 20 && !this.isCanyonGorgeChannel(cx, top - 1) && !this.isCanyonGorgeChannel(cx, bottom + 1)) {
          const start = top - 1;
          const end = bottom + 1;
          return {
            id,
            name,
            orientation: 'ns',
            centerX: cx,
            centerY: (start + end) * 0.5,
            start,
            end,
            halfWidth: 1.5,
            towerA: { x: cx + 0.5, y: start + 1.4 },
            towerB: { x: cx + 0.5, y: end - 1.4 },
            towerHeight: 7.4,
          };
        }
      }
      return null;
    };

    // 1) Showcase Grand Crimson Suspension Bridge straight east of spawn
    const b0 = buildEWBridge('bridge-crimson-grand', 'Grand Crimson Suspension Bridge', this.spawnY);
    if (b0) bridges.push(b0);

    // 2) Random Northern Emerald Serpent Chasm Crossing
    const rN = hash2D(11, 23, this.seed + 5519);
    const northX = Math.round(114 + (rN - 0.5) * 32);
    const b1 = buildNSBridge('bridge-emerald-span', 'Emerald Serpent Suspension Bridge', northX, (x) =>
      this.getCrossGorgeCenterY(x)
    );
    if (b1) bridges.push(b1);

    // 3) Random Southern Abyssal Rift Crossing
    const rS = hash2D(29, 41, this.seed + 8821);
    const southX = Math.round(126 + (rS - 0.5) * 36);
    const b2 = buildNSBridge('bridge-sunfire-arch', 'Sunfire Gorge Suspension Bridge', southX, (x) =>
      this.getSouthGorgeCenterY(x)
    );
    if (b2) bridges.push(b2);

    // 4) Optional 4th bridge (on odd seeds or fallback) at a random northern/southern Great Rift crossing
    if (bridges.length < targetCount) {
      const r4 = hash2D(53, 71, this.seed + 3191);
      const y4 = r4 > 0.5 ? Math.round(62 + (r4 - 0.5) * 28) : Math.round(196 + (r4 - 0.5) * 28);
      const b3 = buildEWBridge('bridge-vermilion-crown', 'Vermilion Crown Suspension Bridge', y4);
      if (b3) bridges.push(b3);
    }

    // Fallback guarantee so every seed has at least 3 luxury suspension bridges
    if (bridges.length < 3) {
      const fallback = buildEWBridge('bridge-canyon-fallback', 'Golden Gate Canyon Span', 208);
      if (fallback) bridges.push(fallback);
    }

    return bridges.slice(0, 4);
  }

  /**
   * Returns the luxury CanyonBridgeSpec covering tile (ix, iy), if any.
   */
  public getCanyonBridgeAt(ix: number, iy: number): CanyonBridgeSpec | null {
    if (!this.isCanyon && !this.isSanctuary) return null;
    for (let i = 0; i < this.canyonBridges.length; i++) {
      const b = this.canyonBridges[i];
      if (b.orientation === 'ew') {
        if (Math.abs(iy - b.centerY) <= b.halfWidth && ix >= b.start && ix <= b.end) {
          return b;
        }
      } else {
        if (Math.abs(ix - b.centerX) <= b.halfWidth && iy >= b.start && iy <= b.end) {
          return b;
        }
      }
    }
    return null;
  }

  /**
   * Returns true if (ix, iy) is a Crimson Suspension Bridge spanning over a deep canyon/sanctuary gorge.
   */
  public isCanyonBridgeAt(ix: number, iy: number): boolean {
    return this.getCanyonBridgeAt(ix, iy) !== null;
  }

  public isCanyonAbyssAt(wx: number, wy: number): boolean {
    if (!this.isCanyon) return false;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    return this.isCanyonGorgeChannel(ix, iy) && !this.isCanyonBridgeAt(ix, iy);
  }

  /**
   * Computes rainwater pool surface altitude in Red Canyon valley gaps & basins when it rains,
   * OR crystal turquoise perennial water pools inside Emerald Blossom Sanctuary valleys!
   */
  public getCanyonRainWaterLevel(ix: number, iy: number, rainFill: number): number | null {
    if (this.isSanctuary) {
      if (this.isCanyonBridgeAt(ix, iy)) return null;
      if (this.isCanyonGorgeChannel(ix, iy)) {
        // Deep emerald gorge river fed by colossal 10-storey waterfalls!
        return CANYON_ABYSS_Z + 3.8 + Math.max(0, Math.min(1, rainFill)) * 1.4;
      }
      const closestV = this.sampleClosestCanyonValley(ix, iy);
      if (!closestV || closestV.normDist > 0.78) return null;
      const v = closestV.valley;
      const poolDepth = 1.65 + Math.max(0, Math.min(1, rainFill)) * 1.8;
      const waterZ = Math.min(CANYON_RIM_Z - 2.4, v.floorZ + poolDepth);
      const groundZ = this.getTerrainElevationIfLoaded(ix, iy) ?? this.computeCanyonElevationRaw(ix, iy);
      return waterZ > groundZ + 0.04 ? waterZ : null;
    }

    if (!this.isCanyon || rainFill <= 0.015) return null;
    const fill = Math.max(0, Math.min(1, rainFill));

    // Bridges stay high and dry above the canyon
    if (this.isCanyonBridgeAt(ix, iy)) return null;

    // Deep lethal gorge fills gradually ONLY when rain falls (completely dry when rainFill === 0)
    if (this.isCanyonGorgeChannel(ix, iy)) {
      return CANYON_ABYSS_Z + fill * 4.5;
    }

    // Explorable curved valleys gradually fill up to HALF their depth (50%) with shimmering rainwater
    const closestV = this.sampleClosestCanyonValley(ix, iy);
    if (!closestV || closestV.normDist > 0.94) return null;

    const v = closestV.valley;
    const valleyDepth = CANYON_RIM_Z - v.floorZ;
    // Fill by half (50% of valley depth) when fully rained, strictly below the canyon rim!
    const maxWaterRise = Math.min(valleyDepth * 0.52, Math.max(2.6, valleyDepth * 0.5));
    const waterZ = Math.min(CANYON_RIM_Z - 1.8, v.floorZ + maxWaterRise * fill);
    const groundZ = this.getTerrainElevationIfLoaded(ix, iy) ?? this.computeCanyonElevationRaw(ix, iy);
    return waterZ > groundZ + 0.04 ? waterZ : null;
  }

  private makeWaterfallSite(
    id: string,
    x: number,
    y: number,
    facing: 'n' | 's' | 'e' | 'w',
    halfWidth: number,
    crestZ: number,
    baseZ: number,
    riverLength: number,
    giant: boolean
  ): WaterfallSite {
    const fx = facing === 'e' ? 1 : facing === 'w' ? -1 : 0;
    const fy = facing === 's' ? 1 : facing === 'n' ? -1 : 0;
    const latPad = halfWidth + 6;
    const backPad = 9;
    const fwdPad = riverLength + 2;
    const minX =
      fx === 0 ? x - latPad : fx > 0 ? x - backPad : x - fwdPad;
    const maxX =
      fx === 0 ? x + latPad : fx > 0 ? x + fwdPad : x + backPad;
    const minY =
      fy === 0 ? y - latPad : fy > 0 ? y - backPad : y - fwdPad;
    const maxY =
      fy === 0 ? y + latPad : fy > 0 ? y + fwdPad : y + backPad;
    return {
      id,
      x,
      y,
      facing,
      halfWidth,
      crestZ,
      baseZ,
      riverLength,
      giant,
      minX,
      maxX,
      minY,
      maxY,
      phase: hash2D(x, y, this.seed + 7129) * Math.PI * 2,
    };
  }

  /**
   * Generates fixed, architecturally structured Alpine waterfalls (cliff massif + elevated
   * headwaters basin + wide waterfall chute + plunge pool + meandering glacial outflow river).
   * Eliminates random floating/isolated waterfalls!
   */
  private generateAlpineWaterfalls(): WaterfallSite[] {
    const sx = this.spawnX; // 128
    const sy = this.spawnY; // 128
    // Align cascade axes on even coordinates so stride-2 queries and wide visuals stay crisp
    const rawSpecs: Array<{
      id: string;
      x: number;
      y: number;
      facing: 'n' | 's' | 'e' | 'w';
      halfWidth: number;
      crestZ: number;
      riverLength: number;
    }> = [
      // Twin dramatic showcase cascades flanking the glacial spawn basin
      { id: 'wf-alpine-spawn-north', x: sx + 8, y: sy - 10, facing: 's', halfWidth: 2, crestZ: 2.48, riverLength: 22 },
      { id: 'wf-alpine-spawn-west', x: sx - 12, y: sy + 6, facing: 'e', halfWidth: 2, crestZ: 2.48, riverLength: 20 },
      // 8 regional Himalayan cliff waterfalls pouring into glacial valley rivers
      { id: 'wf-alpine-nw', x: 64, y: 68, facing: 's', halfWidth: 3, crestZ: 3.1, riverLength: 30 },
      { id: 'wf-alpine-ne', x: 188, y: 66, facing: 's', halfWidth: 3, crestZ: 3.1, riverLength: 30 },
      { id: 'wf-alpine-north', x: 126, y: 48, facing: 's', halfWidth: 3, crestZ: 3.1, riverLength: 28 },
      { id: 'wf-alpine-west', x: 52, y: 126, facing: 'e', halfWidth: 3, crestZ: 2.48, riverLength: 28 },
      { id: 'wf-alpine-east', x: 198, y: 124, facing: 'w', halfWidth: 3, crestZ: 2.48, riverLength: 28 },
      { id: 'wf-alpine-sw', x: 70, y: 188, facing: 'n', halfWidth: 3, crestZ: 3.1, riverLength: 30 },
      { id: 'wf-alpine-se', x: 186, y: 184, facing: 'w', halfWidth: 3, crestZ: 3.1, riverLength: 28 },
      { id: 'wf-alpine-south', x: 130, y: 204, facing: 'n', halfWidth: 3, crestZ: 2.48, riverLength: 28 },
    ];

    const sites: WaterfallSite[] = [];
    for (const s of rawSpecs) {
      // Avoid overwriting any monument or shrine plaza
      let conflict = false;
      for (const sh of this.shrines) {
        if (Math.hypot(sh.x - s.x, sh.y - s.y) < 12) {
          conflict = true;
          break;
        }
      }
      for (const mon of this.monuments) {
        if (Math.hypot(mon.x - s.x, mon.y - s.y) < mon.footprintRadius + 10) {
          conflict = true;
          break;
        }
      }
      if (conflict) continue;
      sites.push(
        this.makeWaterfallSite(s.id, s.x, s.y, s.facing, s.halfWidth, s.crestZ, 0.0, s.riverLength, false)
      );
    }
    return sites;
  }

  /**
   * Generates fixed, colossal 10-storey structured waterfalls in Emerald Blossom Sanctuary:
   * each anchored cleanly at a sheer mossy gorge rim with solid flanking cliffs, an upper
   * headwaters stream feeding the lip, a 5-tile wide 10-storey cascade, plunge pool, & outflow river!
   */
  private generateSanctuaryWaterfalls(): WaterfallSite[] {
    const sites: WaterfallSite[] = [];
    const findGorgeEdgeX = (iy: number, side: 'west' | 'east'): number => {
      const gx = Math.round(this.getMainGorgeCenterX(iy));
      let cur = gx;
      if (side === 'west') {
        while (cur > gx - 12 && this.isCanyonGorgeChannel(cur, iy)) cur--;
        return cur;
      }
      while (cur < gx + 12 && this.isCanyonGorgeChannel(cur, iy)) cur++;
      return cur;
    };
    const findCrossGorgeEdgeY = (ix: number, southGorge: boolean, side: 'north' | 'south'): number => {
      const gy = Math.round(southGorge ? this.getSouthGorgeCenterY(ix) : this.getCrossGorgeCenterY(ix));
      let cur = gy;
      if (side === 'north') {
        while (cur > gy - 12 && this.isCanyonGorgeChannel(ix, cur)) cur--;
        return cur;
      }
      while (cur < gy + 12 && this.isCanyonGorgeChannel(ix, cur)) cur++;
      return cur;
    };

    const tryAdd = (
      id: string,
      x: number,
      y: number,
      facing: 'n' | 's' | 'e' | 'w',
      halfWidth: number,
      riverLength: number
    ): void => {
      // Snap cascade axis to even coord so stride-2 inspections always hit the cascade cleanly
      const sx = facing === 'e' || facing === 'w' ? (x & ~1) : x;
      const sy = facing === 'n' || facing === 's' ? (y & ~1) : y;
      // Keep spawn clearing and all suspension bridges unobstructed!
      if (Math.hypot(sx - this.spawnX, sy - this.spawnY) < 8) return;
      for (const b of this.canyonBridges) {
        if (Math.hypot(sx - b.centerX, sy - b.centerY) < 10) return;
      }
      for (const ex of sites) {
        if (Math.hypot(sx - ex.x, sy - ex.y) < 14) return;
      }
      sites.push(
        this.makeWaterfallSite(
          id,
          sx,
          sy,
          facing,
          halfWidth,
          CANYON_RIM_Z,
          CANYON_ABYSS_Z,
          riverLength,
          true
        )
      );
    };

    // 1-3: Dramatic showcase 10-storey waterfalls framing the Spawn Grand Bridge gorge vista!
    const yNorthVista = this.spawnY - 12;
    const ySouthVista = this.spawnY + 12;
    tryAdd('wf-sanc-vista-ne', findGorgeEdgeX(yNorthVista, 'east'), yNorthVista, 'w', 2, 24);
    tryAdd('wf-sanc-vista-nw', findGorgeEdgeX(yNorthVista - 2, 'west'), yNorthVista - 2, 'e', 2, 24);
    tryAdd('wf-sanc-vista-se', findGorgeEdgeX(ySouthVista, 'east'), ySouthVista, 'w', 2, 24);

    // 4-8: Regional 10-storey cascades feeding the Northern Serpent Chasm, Southern Rift & Great Rift!
    tryAdd('wf-sanc-north-west', 86, findCrossGorgeEdgeY(86, false, 'north'), 's', 3, 28);
    tryAdd('wf-sanc-north-east', 176, findCrossGorgeEdgeY(176, false, 'north'), 's', 3, 28);
    tryAdd('wf-sanc-south-west', 82, findCrossGorgeEdgeY(82, true, 'south'), 'n', 3, 28);
    tryAdd('wf-sanc-south-east', 180, findCrossGorgeEdgeY(180, true, 'north'), 's', 3, 28);
    tryAdd('wf-sanc-far-north', findGorgeEdgeX(64, 'east'), 64, 'w', 3, 28);
    tryAdd('wf-sanc-far-south', findGorgeEdgeX(198, 'west'), 198, 'e', 3, 28);

    return sites;
  }

  /**
   * Evaluates whether tile (ix, iy) belongs to a structured waterfall system:
   * - 'cascade': the falling waterfall curtain itself
   * - 'cliff-wall': solid flanking cliff buttresses & back amphitheater framing the waterfall height
   * - 'headwaters': elevated upper mountain spring / feeding stream pouring into the waterfall crest
   * - 'plunge-pool': foaming turquoise/glacial basin directly at the waterfall base
   * - 'outflow-river': continuous meandering water river flowing away from the plunge pool
   */
  public sampleWaterfallPart(
    ix: number,
    iy: number
  ): { site: WaterfallSite; kind: WaterfallPartKind } | null {
    if (this.waterfalls.length === 0) return null;
    for (let i = 0; i < this.waterfalls.length; i++) {
      const s = this.waterfalls[i];
      if (ix < s.minX || ix > s.maxX || iy < s.minY || iy > s.maxY) continue;
      const fx = s.facing === 'e' ? 1 : s.facing === 'w' ? -1 : 0;
      const fy = s.facing === 's' ? 1 : s.facing === 'n' ? -1 : 0;
      const rx = -fy;
      const ry = fx;
      const dx = ix - s.x;
      const dy = iy - s.y;
      const fwd = dx * fx + dy * fy;
      const lat = dx * rx + dy * ry;
      const absLat = Math.abs(lat);
      const hw = s.halfWidth;

      // 1. Waterfall cascade chute right on the cliff lip (fwd === 0)
      if (fwd === 0 && absLat <= hw) {
        return { site: s, kind: 'cascade' };
      }

      // 2. Elevated source headwaters / upper feeding mountain stream directly behind the crest!
      if (fwd >= -4 && fwd <= -1 && absLat <= hw) {
        return { site: s, kind: 'headwaters' };
      }
      if (fwd >= -8 && fwd <= -5 && absLat <= Math.max(1, hw - 1)) {
        return { site: s, kind: 'headwaters' };
      }

      // 3. Fixed surrounding cliff massif & cheek walls framing the waterfall height!
      if (fwd >= -6 && fwd <= 1 && absLat >= hw + 1 && absLat <= hw + 2) {
        return { site: s, kind: 'cliff-wall' };
      }
      if (fwd >= -8 && fwd <= -5 && absLat >= Math.max(1, hw - 1) + 1 && absLat <= hw + 2) {
        return { site: s, kind: 'cliff-wall' };
      }
      if (fwd === -9 && absLat <= hw + 2) {
        return { site: s, kind: 'cliff-wall' };
      }

      // 4. Foaming plunge pool directly where the waterfall ends!
      if (fwd >= 1 && fwd <= 3 && absLat <= hw + 1) {
        return { site: s, kind: 'plunge-pool' };
      }

      // 5. Continuous winding outflow water river flowing outward from the plunge pool!
      if (fwd >= 4 && fwd <= s.riverLength) {
        const meander = Math.sin((fwd - 3) * 0.24 + s.phase) * 2.1;
        const riverHalfW = s.giant ? 1.85 : 1.35;
        if (Math.abs(lat - meander) <= riverHalfW) {
          return { site: s, kind: 'outflow-river' };
        }
      }
    }
    return null;
  }

  /**
   * Returns the WaterfallSite at or immediately bordering tile (ix, iy), if any.
   * Used by 2.5D and 3D renderers to match flanking cliff wall height strictly to the waterfall crest.
   */
  public getWaterfallSiteAt(ix: number, iy: number): WaterfallSite | null {
    const hit = this.sampleWaterfallPart(ix, iy);
    return hit ? hit.site : null;
  }

  /**
   * Returns true if (ix, iy) is a structured colossal 10-storey waterfall cascade tile
   * in Emerald Blossom Sanctuary.
   */
  public isSanctuaryGiantWaterfallAt(ix: number, iy: number): boolean {
    if (!this.isSanctuary) return false;
    const hit = this.sampleWaterfallPart(ix, iy);
    return hit !== null && hit.kind === 'cascade';
  }

  /**
   * Pure O(1) analytical far-terrain sampler for 3D valley raymarching beyond the 3x3 loaded
   * chunk window. NEVER allocates or generates chunks, eliminating the empty grey horizon gap!
   */
  public sampleFarHeightfield(ix: number, iy: number): FarHeightfieldSample {
    if (this.isFuji) {
      if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
        return { elev: 1.5, kind: 'forest' };
      }
      if (isFujiBridgeAt(ix, iy, this.seed)) {
        return { elev: 0.15, kind: 'bridge' };
      }
      if (isFujiRiverAt(ix, iy, this.seed)) {
        return { elev: -0.1, kind: 'water' };
      }
      const elev = computeFujiElevation(ix, iy);
      const stair = sampleFujiStairway(ix + 0.5, iy + 0.5);
      if (stair.onStairs) {
        return { elev, kind: 'stairs' };
      }
      if (elev >= 36) {
        return { elev, kind: 'snow' };
      }
      if (elev > 0.4) {
        return { elev, kind: 'forest' };
      }
      return { elev: 0, kind: 'forest' };
    }
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return { elev: CANYON_RIM_Z + 1.8, kind: 'cliff' };
    }
    if (this.isCanyonBridgeAt(ix, iy)) {
      return { elev: CANYON_RIM_Z, kind: 'bridge' };
    }
    if (this.isSanctuary) {
      const wf = this.sampleWaterfallPart(ix, iy);
      if (wf) {
        if (wf.kind === 'cascade') return { elev: wf.site.crestZ, kind: 'waterfall' };
        if (wf.kind === 'cliff-wall') return { elev: wf.site.crestZ + 1.8, kind: 'cliff' };
        if (wf.kind === 'headwaters') return { elev: wf.site.crestZ, kind: 'water' };
        return { elev: wf.site.baseZ, kind: 'water' };
      }
    }
    if (this.isCanyon && this.isCanyonSecretCaveWallAt(ix, iy)) {
      return { elev: CANYON_RIM_Z + 1.4, kind: 'cliff' };
    }
    if (this.isCanyonGorgeChannel(ix, iy)) {
      return { elev: CANYON_ABYSS_Z, kind: this.isSanctuary ? 'water' : 'abyss' };
    }
    const closestV = this.sampleClosestCanyonValley(ix, iy);
    if (closestV && closestV.normDist <= 1.04) {
      const elev = this.computeCanyonElevationRaw(ix, iy);
      if (this.isSanctuary && closestV.normDist <= 0.24) {
        return { elev, kind: 'water' };
      }
      return { elev, kind: 'rim' };
    }
    return { elev: CANYON_RIM_Z, kind: 'rim' };
  }

  /**
   * Computes Red Canyon Abyss & Emerald Blossom Sanctuary elevation:
   * - Rim plateau & luxury bridges sit at CANYON_RIM_Z (19.2) with gentle Bryce mesas up to 20.4
   * - Secret Cave cliff massif rises behind the cave mouth at CANYON_RIM_Z + 1.2
   * - Structured Sanctuary 10-storey waterfalls carve exact cliff walls, upper headwaters,
   *   plunge pools & outflow rivers
   * - Deep curved gorges plunge straight down to CANYON_ABYSS_Z (-3.6) — 22.8 units deep!
   * - 13 clustered, non-straight curved valleys carve 10..30 guaranteed stepped jump tiers (0.60/step)
   */
  private computeCanyonElevationRaw(ix: number, iy: number): number {
    // Luxury bridges span smoothly at rim altitude
    if (this.isCanyonBridgeAt(ix, iy)) return CANYON_RIM_Z;

    // Red Canyon Secret Cave: solid sandstone cliff wall directly behind & flanking the cave mouth
    if (this.isCanyon && this.secretCave) {
      if (ix === this.secretCave.x && iy === this.secretCave.y) return CANYON_RIM_Z;
      if (this.isCanyonSecretCaveCourtyardAt(ix, iy)) return CANYON_RIM_Z;
      if (this.isCanyonSecretCaveWallAt(ix, iy)) return CANYON_RIM_Z + 1.2;
    }

    // Structured 10-Storey Sanctuary Waterfalls: exact cliff height, headwaters crest, plunge pool & outflow river
    if (this.isSanctuary) {
      const wf = this.sampleWaterfallPart(ix, iy);
      if (wf) {
        if (wf.kind === 'cliff-wall') return wf.site.crestZ + 1.2;
        if (wf.kind === 'cascade' || wf.kind === 'headwaters') return wf.site.crestZ;
        return wf.site.baseZ;
      }
    }

    // Ultra-deep lethal curved gorge abyss (or emerald turquoise gorge river on Sanctuary)
    if (this.isCanyonGorgeChannel(ix, iy)) return CANYON_ABYSS_Z;

    // Flat spawn rim overlook pad so player spawns calmly looking straight down the crimson bridge & abyss
    if (Math.hypot(ix - this.spawnX, iy - this.spawnY) <= 7.5) {
      return CANYON_RIM_Z;
    }

    // Check 13 clustered curved explorable valleys (10..30 jumps!)
    const closestV = this.sampleClosestCanyonValley(ix, iy);
    if (closestV && closestV.normDist <= 1.04) {
      const v = closestV.valley;
      const dx = ix - v.cx;
      const dy = iy - v.cy;
      const ang = Math.atan2(dy, dx);
      let warp = 0;
      if (v.pattern === 'switchback') {
        warp = Math.sin(closestV.alongT * Math.PI * 4 + ang * 2) * 0.055;
      } else if (v.pattern === 'spiral') {
        warp = ((ang + Math.PI) / (Math.PI * 2) - 0.5) * 0.07;
      } else if (v.pattern === 'pillars') {
        warp = Math.cos(ang * 4 + closestV.alongT * 6) * 0.06;
      } else if (v.pattern === 'amphitheater') {
        warp = Math.sin(ang * 5) * 0.045 + Math.cos(closestV.alongT * Math.PI * 3) * 0.04;
      } else {
        warp = Math.cos(ang * 2 + closestV.alongT * 4) * 0.055;
      }

      const effNorm = Math.max(0, closestV.normDist + warp);
      const floorBand = 0.22;
      if (effNorm <= floorBand) {
        return v.floorZ;
      }
      const t = Math.max(0, Math.min(1, (effNorm - floorBand) / (1.0 - floorBand)));
      const stepIndex = Math.round(t * v.jumps);
      const z = v.floorZ + stepIndex * CANYON_STEP_Z;
      return Math.round(z * 100) * 0.01;
    }

    // Outer Red Valley / Rainbow Mountain mesa undulations on the high canyon rim (19.2 .. 20.4)
    const rimNoise = fbm2D(ix * 0.032, iy * 0.032, this.seed + 601, 3);
    const extraSteps = rimNoise > 0.70 ? 2 : rimNoise > 0.60 ? 1 : 0;
    return Math.round((CANYON_RIM_Z + extraSteps * CANYON_STEP_Z) * 100) * 0.01;
  }

  private computeAlpineElevationRaw(ix: number, iy: number): number {
    // Flatten spawn valley basin so player starts in a scenic glacial clearing surrounded by rising slopes
    const sdx = ix - this.spawnX;
    const sdy = iy - this.spawnY;
    const spawnDist = Math.hypot(sdx, sdy);
    if (spawnDist <= 7.5) return 0;

    // Flatten monument sanctuaries onto a consistent alpine terrace so walk-in architecture stays level
    for (let m = 0; m < this.monuments.length; m++) {
      const mon = this.monuments[m];
      if (Math.abs(ix - mon.x) <= mon.footprintRadius + 2 && Math.abs(iy - mon.y) <= mon.footprintRadius + 2) {
        return this.sampleRawAlpineTier(mon.x, mon.y);
      }
    }

    // Flatten shrine sanctum pads so Torii plazas sit cleanly on their mountain ridge/valley tier
    for (let s = 0; s < this.shrines.length; s++) {
      const sh = this.shrines[s];
      if (Math.abs(ix - sh.x) <= 5 && Math.abs(iy - sh.y) <= 5) {
        return this.sampleRawAlpineTier(sh.x, sh.y);
      }
    }

    // Structured Alpine Waterfalls: fixed cliff massif height, elevated headwaters, & carved valley outflow river!
    const wf = this.sampleWaterfallPart(ix, iy);
    if (wf) {
      if (wf.kind === 'cliff-wall' || wf.kind === 'cascade' || wf.kind === 'headwaters') {
        return wf.site.crestZ;
      }
      return wf.site.baseZ;
    }

    // Dramatic showcase snow mountain ridge just north-east & west of spawn so tall climbable peaks are visible immediately
    const rawTier = this.sampleRawAlpineTier(ix, iy);
    // Smooth ramp away from spawn basin (7.5 -> 16 tiles) so spawn valley steps gently into mountain slopes
    if (spawnDist < 14) {
      const maxAllowedTier = Math.floor((spawnDist - 6.5) / 2.6);
      return Math.min(rawTier, Math.max(0, maxAllowedTier) * 0.62);
    }
    return rawTier;
  }

  private sampleRawAlpineTier(ix: number, iy: number): number {
    // Deep winding glacial valley trenches (carves dramatic valleys between high ridges)
    const valleyNoise = fbm2D(ix * 0.022, iy * 0.022, this.seed + 419, 3);
    const valleyRibbon = Math.abs(valleyNoise - 0.5);
    if (valleyRibbon < 0.052) {
      return 0; // Deep valley floor
    }

    // Broad towering mountain massifs + sharper ridge crests
    const macroMountain = fbm2D(ix * 0.028, iy * 0.028, this.seed + 131, 4);
    const ridgeNoise = 1 - Math.abs(fbm2D(ix * 0.048, iy * 0.048, this.seed + 733, 3) * 2 - 1);
    // Valley walls rise smoothly from the valley floor into steep alpine peaks
    const valleyBlend = Math.min(1, (valleyRibbon - 0.052) / 0.14);
    const combined = (macroMountain * 0.62 + ridgeNoise * 0.38) * valleyBlend;

    // Quantize into 7 crisp climbable mountain elevation tiers (0.0 -> 3.72, step = 0.62)
    // Player walk step-up threshold is 0.42..0.46, jump apex is ~1.1+ => Jump is REQUIRED to climb each tier!
    const tierFloat = Math.max(0, Math.min(6, Math.floor((combined - 0.14) * 9.2)));
    return Math.round(tierFloat * 62) * 0.01;
  }

  /**
   * Returns true if (wx, wy) in Himavat Alpine Peaks is a structured cascading waterfall cliff face.
   */
  public isAlpineWaterfallAt(wx: number, wy: number): boolean {
    if (!this.isAlpine) return false;
    const hit = this.sampleWaterfallPart(Math.floor(wx), Math.floor(wy));
    return hit !== null && hit.kind === 'cascade';
  }

  private generateChunk(cx: number, cy: number): WorldChunk {
    const tiles = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const lights: LightSource[] = [];

    const baseX = cx * CHUNK_SIZE;
    const baseY = cy * CHUNK_SIZE;

    if (this.isMaze && this.mazeLayout) {
      const m = this.mazeLayout;
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const wy = baseY + ly;
        const rowOff = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const wx = baseX + lx;
          const tile = sampleMazeBaseTile(m, wx, wy);
          tiles[rowOff + lx] = tile;
          const quad =
            wx < 128 ? (wy < 128 ? 2 : 0) : wy < 128 ? 4 : 3;
          const variant = (wx + wy) & 3;
          biomes[rowOff + lx] = (variant << 4) | quad;
          if (tile === TileType.MazeExitGate) {
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 11.5, r: 64, g: 245, b: 172, intensity: 1.45, flicker: 0.14 });
          } else if (tile === TileType.MazeBouncePad) {
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 4.5, r: 45, g: 212, b: 191, intensity: 0.85 });
          } else if (tile === TileType.MazeSwitch) {
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 4.0, r: 250, g: 204, b: 21, intensity: 0.8 });
          }
        }
      }
      // Attach quadrant-colored maze lanterns inside this chunk
      for (let i = 0; i < m.lanterns.length; i++) {
        const l = m.lanterns[i];
        if (l.x >= baseX && l.x < baseX + CHUNK_SIZE && l.y >= baseY && l.y < baseY + CHUNK_SIZE) {
          lights.push({
            x: l.x,
            y: l.y,
            radius: 7.5,
            r: l.r,
            g: l.g,
            b: l.b,
            intensity: 1.05,
            flicker: 0.18,
          });
        }
      }
      // Attach warm amber glow on uncollected flashbang pickups
      for (let i = 0; i < m.flashbangPickups.length; i++) {
        const p = m.flashbangPickups[i];
        if (!p.collected && p.x >= baseX && p.x < baseX + CHUNK_SIZE && p.y >= baseY && p.y < baseY + CHUNK_SIZE) {
          lights.push({
            x: p.x,
            y: p.y,
            radius: 5.5,
            r: 255,
            g: 244,
            b: 172,
            intensity: 1.15,
            flicker: 0.25,
          });
        }
      }
      return {
        cx,
        cy,
        key: getChunkKey(cx, cy),
        tiles,
        biomes,
        elevations: EMPTY_ELEVATIONS,
        lastAccessTick: this.accessTick++,
        lights,
      };
    }
    const theme = REALMS[this.realmId].visualTheme;
    const isSeaRealm = theme === 'sea' || theme === 'wreck';
    const isRuinsRealm = theme === 'ruins';
    const isHauntedRealm = theme === 'haunted';
    const isIndiaRealm = theme === 'india-temple' || theme === 'india-divine';
    const isAlpineRealm = this.isAlpine;
    const isCanyonRealm = this.isCanyon;
    const isSanctuaryRealm = this.isSanctuary;
    const isFujiRealm = this.isFuji;
    const isValleyRealm = isCanyonRealm || isSanctuaryRealm;
    const elevations =
      isAlpineRealm || isValleyRealm || isFujiRealm
        ? new Float32Array(CHUNK_SIZE * CHUNK_SIZE)
        : EMPTY_ELEVATIONS;

    if (isValleyRealm) {
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const wyC = baseY + ly;
        const rowOff = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          elevations[rowOff + lx] = this.computeCanyonElevationRaw(baseX + lx, wyC);
        }
      }
    }

    // Precompute alpine chunk elevations once for fast 3D/2.5D streaming
    if (isAlpineRealm) {
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const wyP = baseY + ly;
        const outRow = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          elevations[outRow + lx] = this.computeAlpineElevationRaw(baseX + lx, wyP);
        }
      }
    }

    if (isFujiRealm) {
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const wyF = baseY + ly;
        const outRow = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          elevations[outRow + lx] = computeFujiElevation(baseX + lx, wyF);
        }
      }
    }

    const lanternRgb: [number, number, number] = isHauntedRealm
      ? [116, 238, 212]
      : isAlpineRealm
        ? [168, 224, 255]
        : isCanyonRealm
          ? [255, 194, 96]
          : isIndiaRealm
            ? [255, 192, 72]
            : isSeaRealm
              ? [124, 212, 248]
              : [255, 196, 118];

    for (let ly = 0; ly < CHUNK_SIZE; ly++) {
      const wy = baseY + ly;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const idx = ly * CHUNK_SIZE + lx;
        const biome = this.computeBiomeAt(wx, wy);
        const variant = Math.floor(hash2D(wx, wy, this.seed + 77) * 16) & 0x0f;
        biomes[idx] = (variant << 4) | (biome & 0x0f);

        // World boundary mountain rim (or open ocean cliff)
        if (wx <= 2 || wy <= 2 || wx >= WORLD_WIDTH - 3 || wy >= WORLD_HEIGHT - 3) {
          tiles[idx] = TileType.RockWall;
          continue;
        }

        // Dimensional Portal tile (swirling realm gateway right beside spawn courtyard)
        const portal = this.portalLookup.get(wy * WORLD_WIDTH + wx);
        if (portal) {
          tiles[idx] = TileType.Portal;
          lights.push({
            x: wx + 0.5,
            y: wy + 0.5,
            radius: 11.5,
            r: portal.colorRgb[0],
            g: portal.colorRgb[1],
            b: portal.colorRgb[2],
            intensity: 1.35,
            flicker: 0.16,
          });
          continue;
        }

        // Hidden Quest Ancient Relic Altar (with small open clearing around it)
        const relic = this.relicLookup.get(wy * WORLD_WIDTH + wx);
        if (relic) {
          tiles[idx] = relic.claimed ? (isAlpineRealm ? TileType.SnowSlope : TileType.StoneFloor) : TileType.RelicAltar;
          if (!relic.claimed) {
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 10.5,
              r: relic.colorRgb[0],
              g: relic.colorRgb[1],
              b: relic.colorRgb[2],
              intensity: 1.3,
              flicker: 0.18,
            });
          }
          continue;
        }

        // Red Canyon Abyss: deep curved lethal gorges, 3-4 luxury crimson suspension bridges,
        // 13 clustered curved climbable valleys (10..30 jumps), Saguaro cacti, desert flora, checkpoints & Secret Cave!
        if (isCanyonRealm) {
          if (this.secretCave && wx === this.secretCave.x && wy === this.secretCave.y) {
            tiles[idx] = TileType.SecretCave;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 13.5,
              r: 108,
              g: 244,
              b: 184,
              intensity: 1.35,
              flicker: 0.14,
            });
            continue;
          }
          if (this.isCanyonSecretCaveWallAt(wx, wy)) {
            // Solid red sandstone cliff wall directly behind & flanking the Secret Cave mouth
            const dxC = wx - this.secretCave!.x;
            const dyC = wy - this.secretCave!.y;
            tiles[idx] = dyC === 1 && Math.abs(dxC) === 3 ? TileType.RedHoodoo : TileType.RockWall;
            continue;
          }
          if (this.isCanyonSecretCaveCourtyardAt(wx, wy)) {
            tiles[idx] = TileType.RedRockSlope;
            continue;
          }

          const checkpoint = this.shrineLookup.get(wy * WORLD_WIDTH + wx);
          if (checkpoint) {
            tiles[idx] = TileType.CanyonCheckpoint;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 12.0,
              r: checkpoint.attuned ? 94 : 255,
              g: checkpoint.attuned ? 234 : 188,
              b: checkpoint.attuned ? 212 : 76,
              intensity: 1.25,
              flicker: 0.14,
            });
            continue;
          }
          const bridgeHere = this.getCanyonBridgeAt(wx, wy);
          if (bridgeHere) {
            tiles[idx] = TileType.Bridge;
            // Emit warm brass luxury suspension tower beacons at both portal towers
            if (
              (Math.abs(wx + 0.5 - bridgeHere.towerA.x) < 0.75 && Math.abs(wy + 0.5 - bridgeHere.towerA.y) < 0.75) ||
              (Math.abs(wx + 0.5 - bridgeHere.towerB.x) < 0.75 && Math.abs(wy + 0.5 - bridgeHere.towerB.y) < 0.75)
            ) {
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 13.0,
                r: 255,
                g: 212,
                b: 124,
                intensity: 1.35,
                flicker: 0.08,
              });
            }
            continue;
          }
          if (this.isCanyonGorgeChannel(wx, wy)) {
            tiles[idx] = TileType.CanyonAbyss;
            continue;
          }

          // Showcase Bryce Hoodoos, tall Saguaro Cacti, and desert prickly pear/agave framing the spawn overlook
          const sdxC = wx - this.spawnX;
          const sdyC = wy - this.spawnY;
          if (
            (sdxC === 6 && (sdyC === -5 || sdyC === 5)) ||
            (sdxC === -4 && (sdyC === -5 || sdyC === 5))
          ) {
            tiles[idx] = TileType.RedHoodoo;
            continue;
          }
          if (
            (sdxC === 3 && (sdyC === -4 || sdyC === 4)) ||
            (sdxC === -2 && (sdyC === -6 || sdyC === 6)) ||
            (sdxC === 5 && sdyC === -3) ||
            (sdxC === -6 && sdyC === 3)
          ) {
            tiles[idx] = TileType.SaguaroCactus;
            continue;
          }
          if (
            (sdxC === 2 && (sdyC === -3 || sdyC === 3)) ||
            (sdxC === -3 && (sdyC === -2 || sdyC === 3)) ||
            (sdxC === 5 && sdyC === 3) ||
            (sdxC === -1 && sdyC === 5)
          ) {
            tiles[idx] = TileType.DesertFlora;
            continue;
          }
          if (Math.hypot(sdxC, sdyC) <= 8) {
            tiles[idx] = TileType.RedRockSlope;
            continue;
          }

          // Keep climbable valley interiors open for clean jumping; allow walkable low desert flora on upper ledges
          const closestValley = this.sampleClosestCanyonValley(wx, wy);
          if (closestValley && closestValley.normDist <= 1.06) {
            const floraRoll = hash2D(wx, wy, this.seed + 913);
            if (closestValley.normDist > 0.62 && floraRoll > 0.90) {
              tiles[idx] = TileType.DesertFlora;
            } else {
              tiles[idx] = TileType.RedRockSlope;
            }
            continue;
          }

          // Scatter Bryce Canyon hoodoo spires, Saguaro cacti, and Prickly Pear / Agave / Yucca across the red mesas
          const hoodooNoise = fbm2D(wx * 0.082, wy * 0.082, this.seed + 413, 2);
          const floraNoise = fbm2D(wx * 0.11, wy * 0.11, this.seed + 829, 2);
          const rollC = hash2D(wx, wy, this.seed + 719);
          const nearBridge =
            this.isCanyonBridgeAt(wx - 2, wy) ||
            this.isCanyonBridgeAt(wx + 2, wy) ||
            this.isCanyonBridgeAt(wx, wy - 2) ||
            this.isCanyonBridgeAt(wx, wy + 2);

          if (!nearBridge && hoodooNoise > 0.66 && rollC > 0.72) {
            tiles[idx] = TileType.RedHoodoo;
          } else if (!nearBridge && floraNoise > 0.52 && rollC > 0.87) {
            tiles[idx] = TileType.SaguaroCactus;
          } else if (!nearBridge && floraNoise > 0.44 && rollC < 0.11) {
            tiles[idx] = TileType.DesertFlora;
          } else {
            tiles[idx] = TileType.RedRockSlope;
          }
          continue;
        }

        // Secret Hidden Map: Emerald Blossom Sanctuary — deep Red-Canyon-scale valleys draped in
        // lush emerald grass, 5 vibrant wildflower species, emerald canopy trees, turquoise rivers,
        // and colossal 10-storey waterfalls cascading down sheer mossy cliffs!
        if (isSanctuaryRealm) {
          const checkpoint = this.shrineLookup.get(wy * WORLD_WIDTH + wx);
          if (checkpoint) {
            tiles[idx] = TileType.CanyonCheckpoint;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 12.5,
              r: checkpoint.attuned ? 110 : 125,
              g: checkpoint.attuned ? 245 : 235,
              b: checkpoint.attuned ? 210 : 165,
              intensity: 1.2,
              flicker: 0.1,
            });
            continue;
          }
          const bridgeHere = this.getCanyonBridgeAt(wx, wy);
          if (bridgeHere) {
            tiles[idx] = TileType.Bridge;
            if (
              (Math.abs(wx + 0.5 - bridgeHere.towerA.x) < 0.75 && Math.abs(wy + 0.5 - bridgeHere.towerA.y) < 0.75) ||
              (Math.abs(wx + 0.5 - bridgeHere.towerB.x) < 0.75 && Math.abs(wy + 0.5 - bridgeHere.towerB.y) < 0.75)
            ) {
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 13.5,
                r: 145,
                g: 255,
                b: 205,
                intensity: 1.25,
                flicker: 0.08,
              });
            }
            continue;
          }
          const wfSanctuary = this.sampleWaterfallPart(wx, wy);
          if (wfSanctuary) {
            if (wfSanctuary.kind === 'cascade') {
              tiles[idx] = TileType.GiantWaterfall;
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 13.5,
                r: 150,
                g: 245,
                b: 255,
                intensity: 1.18,
                flicker: 0.14,
              });
            } else if (wfSanctuary.kind === 'cliff-wall') {
              tiles[idx] = TileType.RockWall;
            } else {
              // Source headwaters above cliff crest, plunge pool at base, and meandering outflow river!
              tiles[idx] = TileType.Water;
            }
            continue;
          }
          if (this.isCanyonGorgeChannel(wx, wy)) {
            // Deep turquoise river gorges fed by 10-storey waterfalls!
            tiles[idx] = TileType.Water;
            continue;
          }

          // Spawn blossom overlook meadow: rich flowers, emerald canopy trees, crystal spring pool!
          const sdxS = wx - this.spawnX;
          const sdyS = wy - this.spawnY;
          if (
            (sdxS === 4 && (sdyS === -4 || sdyS === 4)) ||
            (sdxS === -4 && (sdyS === -4 || sdyS === 4)) ||
            (sdxS === 1 && sdyS === -6) ||
            (sdxS === -2 && sdyS === 6)
          ) {
            tiles[idx] = TileType.EmeraldCanopyTree;
            continue;
          }
          if (Math.hypot(sdxS, sdyS) <= 8) {
            const flowerRoll = hash2D(wx, wy, this.seed + 503);
            if (Math.hypot(sdxS, sdyS) > 1.8 && flowerRoll > 0.36) {
              tiles[idx] = TileType.WildflowerMeadow;
            } else {
              tiles[idx] = TileType.Grass;
            }
            continue;
          }

          // Deep curved explorable valleys (10..30 jumps) carpeted in flowers, lush grass & crystal valley pools!
          const closestValley = this.sampleClosestCanyonValley(wx, wy);
          if (closestValley && closestValley.normDist <= 1.06) {
            const vRoll = hash2D(wx, wy, this.seed + 971);
            if (closestValley.normDist <= 0.24) {
              tiles[idx] = TileType.Water;
            } else if (vRoll > 0.42) {
              tiles[idx] = TileType.WildflowerMeadow;
            } else if (vRoll < 0.16) {
              tiles[idx] = TileType.TallGrass;
            } else {
              tiles[idx] = TileType.Grass;
            }
            continue;
          }

          // Lush emerald blossom plateau: meadows of 5 wildflower species, flowering canopy trees & streams
          const groveNoise = fbm2D(wx * 0.085, wy * 0.085, this.seed + 617, 2);
          const meadowNoise = fbm2D(wx * 0.12, wy * 0.12, this.seed + 919, 2);
          const rollS = hash2D(wx, wy, this.seed + 331);
          const nearBridge =
            this.isCanyonBridgeAt(wx - 2, wy) ||
            this.isCanyonBridgeAt(wx + 2, wy) ||
            this.isCanyonBridgeAt(wx, wy - 2) ||
            this.isCanyonBridgeAt(wx, wy + 2);

          if (!nearBridge && groveNoise > 0.62 && rollS > 0.78) {
            tiles[idx] = TileType.EmeraldCanopyTree;
          } else if (meadowNoise > 0.34 && rollS > 0.32) {
            tiles[idx] = TileType.WildflowerMeadow;
          } else if (rollS < 0.18) {
            tiles[idx] = TileType.TallGrass;
          } else {
            tiles[idx] = TileType.Grass;
          }
          continue;
        }

        // Mount Fuji Ancient Forest: colossal 100-storey climbable Mt. Fuji with spiral steps,
        // dense multi-scale forest trees (small/medium/big/huge), walkable bushes & branching river!
        if (isFujiRealm) {
          const elevF = elevations[idx];
          const shrineF = this.shrineLookup.get(wy * WORLD_WIDTH + wx);
          if (shrineF) {
            tiles[idx] = TileType.ToriiCore;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 13.5,
              r: shrineF.attuned ? 94 : 255,
              g: shrineF.attuned ? 240 : 196,
              b: shrineF.attuned ? 212 : 112,
              intensity: 1.35,
              flicker: 0.12,
            });
            continue;
          }

          const stairF = sampleFujiStairway(wx + 0.5, wy + 0.5);
          if (stairF.onStationPad) {
            const dxP = wx - stairF.onStationPad.x;
            const dyP = wy - stairF.onStationPad.y;
            if (Math.abs(dxP) === 2 && Math.abs(dyP) === 2) {
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 11.5,
                r: 255,
                g: 210,
                b: 128,
                intensity: 1.25,
                flicker: 0.12,
              });
            }
            tiles[idx] = TileType.StoneFloor;
            continue;
          }

          if (stairF.onStairs) {
            // Periodic stone trail lanterns strictly on the outer stair edge so hikers never hit center obstacles in whiteout fog!
            const dFromCenter = Math.hypot(wx + 0.5 - FUJI_CENTER_X, wy + 0.5 - FUJI_CENTER_Y);
            const radialOffset = Math.abs(dFromCenter - fujiSpiralRadius(stairF.s));
            const stepSlot = Math.floor(stairF.s * 42);
            const isEdgeLantern =
              radialOffset >= 1.55 &&
              stepSlot > 1 &&
              Math.floor((stairF.s * 42 - stepSlot) * 10) === 0 &&
              ((wx + wy) & 7) === 0;
            if (isEdgeLantern) {
              tiles[idx] = TileType.Lantern;
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 9.5,
                r: 255,
                g: 204,
                b: 118,
                intensity: 1.15,
                flicker: 0.14,
              });
            } else {
              tiles[idx] = TileType.StoneRoad;
            }
            continue;
          }

          // Colossal 1,000-year-old Sacred Shinboku Cedar Shrines placed far inside the forest
          let inSacredGlade = false;
          for (let si = 0; si < FUJI_SACRED_TREE_SHRINES.length; si++) {
            const sh = FUJI_SACRED_TREE_SHRINES[si];
            const shDx = wx - sh.x;
            const shDy = wy - sh.y;
            const shDist = Math.hypot(shDx, shDy);
            if (shDist <= sh.radius) {
              inSacredGlade = true;
              if (wx === sh.x && wy === sh.y) {
                tiles[idx] = TileType.FujiTree;
                biomes[idx] = ((SACRED_TREE_VARIANT & 0x0f) << 4) | (biome & 0x0f);
                lights.push({
                  x: wx + 0.5,
                  y: wy + 0.5,
                  radius: 17,
                  r: 255,
                  g: 214,
                  b: 124,
                  intensity: 1.65,
                  flicker: 0.1,
                });
              } else if (wx === sh.x && wy === sh.y + 3) {
                tiles[idx] = TileType.Brazier;
                lights.push({
                  x: wx + 0.5,
                  y: wy + 0.5,
                  radius: 10.5,
                  r: 255,
                  g: 190,
                  b: 98,
                  intensity: 1.35,
                  flicker: 0.18,
                });
              } else if ((wx === sh.x - 2 || wx === sh.x + 2) && wy === sh.y + 3) {
                tiles[idx] = TileType.Lantern;
                lights.push({
                  x: wx + 0.5,
                  y: wy + 0.5,
                  radius: 9.5,
                  r: 255,
                  g: 218,
                  b: 138,
                  intensity: 1.25,
                  flicker: 0.12,
                });
              } else if (shDist <= 4.1) {
                if (Math.abs(shDx) <= 1 && shDy > 0 && shDy <= 4) {
                  tiles[idx] = TileType.StoneRoad;
                } else {
                  tiles[idx] =
                    shDist > 2.8 && hash2D(wx, wy, this.seed + 853) > 0.58
                      ? TileType.ForestBush
                      : TileType.Grass;
                }
              } else {
                // Lush framing ring of medium-thin bushes around the sacred glade
                tiles[idx] =
                  Math.abs(shDx) <= 1 && shDy > 0
                    ? TileType.StoneRoad
                    : hash2D(wx, wy, this.seed + 863) > 0.25
                      ? TileType.ForestBush
                      : TileType.TallGrass;
              }
              break;
            }
          }
          if (inSacredGlade) continue;

          if (isFujiBridgeAt(wx, wy, this.seed)) {
            tiles[idx] = TileType.Bridge;
            continue;
          }
          if (isFujiRiverAt(wx, wy, this.seed)) {
            tiles[idx] = TileType.Water;
            continue;
          }

          // Ceremonial Vermilion Torii Gates framing the Spawn Trailhead (y=178) & Fuji Base Ascent (y=139)
          const sdxF = wx - this.spawnX;
          const sdyF = wy - this.spawnY;
          if ((wy === 178 || wy === 139) && (wx === 125 || wx === 131)) {
            tiles[idx] = TileType.ToriiPillar;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 11.5,
              r: 255,
              g: 162,
              b: 108,
              intensity: 1.25,
              flicker: 0.1,
            });
            continue;
          }
          if ((wy === 179 || wy === 140) && (wx === 124 || wx === 132)) {
            tiles[idx] = TileType.Lantern;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 10.0,
              r: 255,
              g: 214,
              b: 136,
              intensity: 1.2,
              flicker: 0.12,
            });
            continue;
          }

          // Natural narrow stepping-stone approach path flanked by mossy undergrowth bushes
          const inVistaCorridor =
            Math.abs(sdxF) <= 4 && wy >= FUJI_CENTER_Y + FUJI_BASE_RADIUS - 1 && wy <= this.spawnY;
          if (inVistaCorridor) {
            if (Math.abs(sdxF) <= 1) {
              tiles[idx] = TileType.StoneRoad;
            } else if (Math.abs(sdxF) === 2) {
              tiles[idx] = hash2D(wx, wy, this.seed + 317) > 0.38 ? TileType.StoneRoad : TileType.TallGrass;
            } else if (Math.abs(sdxF) === 3) {
              tiles[idx] = hash2D(wx, wy, this.seed + 619) > 0.32 ? TileType.ForestBush : TileType.TallGrass;
            } else {
              // Lush framing tree edge flanking the vista avenue
              const treeVariant = pickFujiTreeVariant(wx, wy, this.seed);
              biomes[idx] = ((treeVariant & 0x0f) << 4) | (biome & 0x0f);
              tiles[idx] = hash2D(wx, wy, this.seed + 449) > 0.52 ? TileType.FujiTree : TileType.ForestBush;
            }
            continue;
          }

          if (isFujiApproachRoad(wx, wy)) {
            tiles[idx] = TileType.StoneRoad;
            continue;
          }

          const spawnDistF = Math.hypot(sdxF, sdyF);
          if (spawnDistF <= 6.2) {
            if ((Math.abs(sdxF) === 4 && sdyF === -4) || (Math.abs(sdxF) === 5 && sdyF === 3)) {
              tiles[idx] = TileType.Lantern;
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 10.5,
                r: 255,
                g: 208,
                b: 132,
                intensity: 1.15,
                flicker: 0.12,
              });
            } else if (spawnDistF > 4.2 && hash2D(wx, wy, this.seed + 511) > 0.48) {
              tiles[idx] = TileType.ForestBush;
            } else {
              tiles[idx] = TileType.Grass;
            }
            continue;
          }

          // Above the 36F timberline on Mt. Fuji -> windswept snow slope & caldera volcanic crags
          if (elevF >= 36) {
            const cragNoise = fbm2D(wx * 0.09, wy * 0.09, this.seed + 613, 2);
            const distPeak = Math.hypot(wx - FUJI_CENTER_X, wy - FUJI_CENTER_Y);
            if (distPeak > 11.5 && stairF.blendWeight < 0.05 && elevF < 92 && cragNoise > 0.72 && hash2D(wx, wy, this.seed + 193) > 0.65) {
              tiles[idx] = TileType.RockWall;
            } else {
              tiles[idx] = TileType.SnowSlope;
            }
            continue;
          }

          // Huge multi-scale ancient forest canopy + dense walkable ForestBush undergrowth!
          const treeVariant = pickFujiTreeVariant(wx, wy, this.seed);
          biomes[idx] = ((treeVariant & 0x0f) << 4) | (biome & 0x0f);
          const forestNoise = fbm2D(wx * 0.072, wy * 0.072, this.seed + 241, 3);
          const bushNoise = fbm2D(wx * 0.135, wy * 0.135, this.seed + 787, 2);
          const rollF = hash2D(wx, wy, this.seed + 917);
          const nearRiver =
            isFujiRiverAt(wx - 1, wy, this.seed) ||
            isFujiRiverAt(wx + 1, wy, this.seed) ||
            isFujiRiverAt(wx, wy - 1, this.seed) ||
            isFujiRiverAt(wx, wy + 1, this.seed);

          // Higher multi-scale tree density on flat forest floor & Fuji foothills, tapering gracefully into snowline
          const treeHeightFactor = Math.max(0.22, 1 - elevF / 35);
          const treeChance = (0.20 + forestNoise * 0.28) * treeHeightFactor;

          if (stairF.blendWeight < 0.25 && rollF < treeChance && (!nearRiver || rollF < treeChance * 0.45)) {
            tiles[idx] = TileType.FujiTree;
          } else if (nearRiver && rollF > 0.62) {
            tiles[idx] = rollF > 0.72 ? TileType.ForestBush : TileType.Reed;
          } else if (bushNoise > 0.24 && rollF > 0.36) {
            // Walkable lush undergrowth bush bunches — player parts & crushes right through them!
            tiles[idx] = TileType.ForestBush;
          } else if (rollF > 0.40 && elevF < 15) {
            tiles[idx] = TileType.ForestBush;
          } else if (rollF > 0.22) {
            tiles[idx] = TileType.TallGrass;
          } else {
            tiles[idx] = TileType.Grass;
          }
          continue;
        }

        // Guaranteed open Courtyard / Alpine Glacial Base Camp at spawn
        const sdxSpawn = wx - this.spawnX;
        const sdySpawn = wy - this.spawnY;
        const spawnDist = Math.hypot(sdxSpawn, sdySpawn);
        if (isAlpineRealm && Math.abs(sdxSpawn) <= 8 && Math.abs(sdySpawn) <= 8) {
          // Showcase alpine valley clearing: open snow, tall pines, warm campfires, & structured outflow stream!
          const wfSpawn = this.sampleWaterfallPart(wx, wy);
          if (wfSpawn) {
            if (wfSpawn.kind === 'cascade') {
              tiles[idx] = TileType.Waterfall;
              lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 9.5, r: 165, g: 230, b: 255, intensity: 0.98, flicker: 0.12 });
            } else if (wfSpawn.kind === 'cliff-wall') {
              tiles[idx] = TileType.RockWall;
            } else {
              tiles[idx] = TileType.Water;
            }
          } else if (
            (sdxSpawn === -4 && sdySpawn === -4) ||
            (sdxSpawn === 4 && sdySpawn === 4)
          ) {
            tiles[idx] = TileType.Brazier;
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 11.5, r: 255, g: 186, b: 104, intensity: 1.2, flicker: 0.18 });
          } else if (
            (sdxSpawn === -6 && sdySpawn === -5) ||
            (sdxSpawn === -7 && sdySpawn === 2) ||
            (sdxSpawn === 6 && sdySpawn === 6) ||
            (sdxSpawn === -5 && sdySpawn === 7)
          ) {
            tiles[idx] = TileType.TallPine;
          } else {
            tiles[idx] = TileType.SnowSlope;
          }
          continue;
        }

        if (Math.abs(sdxSpawn) <= 8 && Math.abs(sdySpawn) <= 8) {
          if (
            (Math.abs(sdxSpawn) === 8 || Math.abs(sdySpawn) === 8) &&
            Math.abs(sdxSpawn) > 2 &&
            Math.abs(sdySpawn) > 2
          ) {
            // Crumbled wall gaps in Abandoned Ruins & Wreck realms
            const crumbled = (isRuinsRealm || theme === 'wreck') && hash2D(wx, wy, this.seed + 991) > 0.68;
            tiles[idx] = crumbled ? TileType.StoneFloor : TileType.ShrineWall;
          } else if (
            (Math.abs(sdxSpawn) === 5 && Math.abs(sdySpawn) === 4) ||
            (sdxSpawn === 7 && Math.abs(sdySpawn) === 3)
          ) {
            tiles[idx] = TileType.Lantern;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 10.5,
              r: lanternRgb[0],
              g: lanternRgb[1],
              b: lanternRgb[2],
              intensity: 1.2,
              flicker: 0.14,
            });
          } else if (
            !isSeaRealm &&
            ((sdxSpawn === 4 && sdySpawn === -5) ||
              (sdxSpawn === 6 && sdySpawn === -5) ||
              (sdxSpawn === 5 && sdySpawn === 6) ||
              (sdxSpawn === -4 && sdySpawn === -5))
          ) {
            tiles[idx] = isIndiaRealm ? TileType.Brazier : TileType.Bamboo;
            if (isIndiaRealm) {
              lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 9.5, r: 255, g: 168, b: 64, intensity: 1.15, flicker: 0.2 });
            }
          } else if (
            !isSeaRealm &&
            ((sdxSpawn === 4 && sdySpawn === 5) ||
              (sdxSpawn === -5 && sdySpawn === 5) ||
              (sdxSpawn === 6 && sdySpawn === 6))
          ) {
            tiles[idx] = TileType.SakuraTree;
          } else if (spawnDist <= 4.5) {
            tiles[idx] = TileType.StoneFloor;
          } else {
            tiles[idx] = isSeaRealm ? TileType.Bridge : TileType.StoneRoad;
          }
          continue;
        }

        // Keep 3x3 clearing around each hidden Relic Altar and Realm Portal so it's never buried in walls/ocean
        let nearRelic = false;
        for (let r = 0; r < this.relicAltars.length; r++) {
          const al = this.relicAltars[r];
          if (Math.abs(wx - al.x) <= 2 && Math.abs(wy - al.y) <= 2) {
            tiles[idx] = isSeaRealm ? TileType.Bridge : TileType.StoneFloor;
            nearRelic = true;
            break;
          }
        }
        if (nearRelic) continue;

        let nearPortal = false;
        for (let p = 0; p < this.portals.length; p++) {
          const pt = this.portals[p];
          if (Math.abs(wx - pt.x) <= 2 && Math.abs(wy - pt.y) <= 2) {
            tiles[idx] = isSeaRealm ? TileType.Bridge : TileType.StoneFloor;
            nearPortal = true;
            break;
          }
        }
        if (nearPortal) continue;

        // Shrine courtyard / Docked Ghost Ship / Sanctum layout
        let nearShrine = false;
        for (let s = 0; s < this.shrines.length; s++) {
          const sh = this.shrines[s];
          const sdx = wx - sh.x;
          const sdy = wy - sh.y;
          if (Math.abs(sdx) <= 5 && Math.abs(sdy) <= 5) {
            nearShrine = true;
            if (sdx === 0 && sdy === 0) {
              tiles[idx] = TileType.ToriiCore;
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 13,
                r: sh.attuned ? 110 : isIndiaRealm ? 255 : 255,
                g: sh.attuned ? 240 : isIndiaRealm ? 196 : 120,
                b: sh.attuned ? 220 : isIndiaRealm ? 76 : 95,
                intensity: 1.25,
                flicker: 0.12,
              });
            } else if ((sdx === -2 || sdx === 2) && sdy === -1) {
              tiles[idx] = TileType.ToriiPillar;
            } else if ((sdx === -3 || sdx === 3) && sdy === 2) {
              tiles[idx] = TileType.Brazier;
              lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 9.5, r: 255, g: 158, b: 78, intensity: 1.05, flicker: 0.22 });
            } else if (
              (Math.abs(sdx) === 5 || Math.abs(sdy) === 5) &&
              Math.abs(sdx) > 1 &&
              Math.abs(sdy) > 1
            ) {
              const broken = (isRuinsRealm || theme === 'wreck') && hash2D(wx, wy, this.seed + 773) > 0.65;
              tiles[idx] = broken ? TileType.StoneFloor : TileType.ShrineWall;
            } else {
              tiles[idx] = isSeaRealm ? TileType.StoneFloor : TileType.StoneFloor;
            }
            break;
          }
        }
        if (nearShrine) continue;

        // Huge iconic country-matched tourist monument compounds (17x17 to 21x21 explorable landmarks)
        let inMonument = false;
        for (let m = 0; m < this.monuments.length; m++) {
          const mon = this.monuments[m];
          const sample = sampleMonumentCompoundTile(mon, wx, wy);
          if (sample) {
            tiles[idx] =
              isAlpineRealm && sample.tile === TileType.StoneRoad
                ? TileType.SnowSlope
                : sample.tile;
            if (sample.light) {
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: sample.light.radius,
                r: sample.light.r,
                g: sample.light.g,
                b: sample.light.b,
                intensity: sample.light.intensity,
                flicker: 0.14,
              });
            }
            inMonument = true;
            break;
          }
        }
        if (inMonument) continue;

        // Spirit Chest clearing
        const chest = this.chestLookup.get(wy * WORLD_WIDTH + wx);
        if (chest) {
          tiles[idx] = chest.opened ? TileType.StoneFloor : TileType.Chest;
          if (!chest.opened) {
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 6.5, r: 250, g: 215, b: 110, intensity: 0.85, flicker: 0.1 });
          }
          continue;
        }

        // Himavat Alpine Peaks: snow-only steep mountains, structured cliff waterfalls + outflow rivers, tall pines, & undefined paths!
        if (isAlpineRealm) {
          const wfAlpine = this.sampleWaterfallPart(wx, wy);
          if (wfAlpine) {
            if (wfAlpine.kind === 'cascade') {
              tiles[idx] = TileType.Waterfall;
              lights.push({
                x: wx + 0.5,
                y: wy + 0.5,
                radius: 9.5,
                r: 170,
                g: 232,
                b: 255,
                intensity: 0.95,
                flicker: 0.14,
              });
            } else if (wfAlpine.kind === 'cliff-wall') {
              tiles[idx] = TileType.RockWall;
            } else {
              // Upper mountain source spring, foaming plunge pool, & meandering glacial outflow river!
              tiles[idx] = TileType.Water;
            }
            continue;
          }

          const elev = elevations[idx];

          // Glacial river streams along deep valley floors
          if (elev <= 0.05) {
            const valleyStreamNoise = fbm2D(wx * 0.022, wy * 0.022, this.seed + 419, 3);
            if (Math.abs(valleyStreamNoise - 0.5) < 0.018) {
              tiles[idx] = TileType.Water;
              continue;
            }
          }

          const pineDensity = fbm2D(wx * 0.075, wy * 0.075, this.seed + 317, 2);
          const rollAlpine = hash2D(wx, wy, this.seed + 823);

          // Tall alpine pine forests thrive in valleys and lower/mid mountain slopes; highest peaks are windswept snow & crags
          if (elev <= 1.9 && pineDensity > 0.54 && rollAlpine > 0.58) {
            tiles[idx] = TileType.TallPine;
          } else if (elev >= 2.48 && pineDensity > 0.78 && rollAlpine > 0.72) {
            tiles[idx] = TileType.RockWall;
          } else if (elev <= 0.62 && rollAlpine > 0.992) {
            // Rare snow-cairn wayfinder lantern buried deep in the wilderness
            tiles[idx] = TileType.Lantern;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 9.5,
              r: 176,
              g: 228,
              b: 255,
              intensity: 1.0,
              flicker: 0.15,
            });
          } else {
            // Pure snow-covered mountain slope / valley floor (no defined stone roads!)
            tiles[idx] = TileType.SnowSlope;
          }
          continue;
        }

        const roadDist = this.distanceToRoad(wx, wy);

        // Sea & Ghost Ships / Sunken Armada: expansive ocean with timber warships & gangplank walkways!
        if (isSeaRealm) {
          if (roadDist < 2.2) {
            tiles[idx] = TileType.Bridge;
            continue;
          }
          if (roadDist >= 2.2 && roadDist < 3.0 && hash2D(wx, wy, this.seed + 404) > 0.955) {
            tiles[idx] = TileType.Lantern;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 9.0,
              r: lanternRgb[0],
              g: lanternRgb[1],
              b: lanternRgb[2],
              intensity: 1.0,
              flicker: 0.16,
            });
            continue;
          }
          // Procedural floating ghost warships & timber wreck decks scattered across the sea
          const shipNoise = fbm2D(wx * 0.055, wy * 0.055, this.seed + 313, 2);
          if (shipNoise > 0.72) {
            const edge = shipNoise < 0.755 && hash2D(wx, wy, this.seed + 521) > 0.48;
            tiles[idx] = edge ? TileType.ShrineWall : TileType.StoneFloor;
          } else if (shipNoise > 0.67) {
            tiles[idx] = TileType.Bridge;
          } else {
            tiles[idx] = TileType.Water;
          }
          continue;
        }

        const river = this.isRiverAt(wx, wy);

        if (river) {
          if (roadDist < 2.2) {
            tiles[idx] = TileType.Bridge;
          } else {
            tiles[idx] = TileType.Water;
          }
          continue;
        }

        if (roadDist < 1.85) {
          tiles[idx] = TileType.StoneRoad;
          continue;
        }

        // Occasional roadside lanterns for atmospheric pools of light
        const lanternThresh = isHauntedRealm || isIndiaRealm ? 0.955 : 0.968;
        if (roadDist >= 2.2 && roadDist < 3.1 && hash2D(wx, wy, this.seed + 404) > lanternThresh) {
          tiles[idx] = TileType.Lantern;
          lights.push({
            x: wx + 0.5,
            y: wy + 0.5,
            radius: 8.8,
            r: lanternRgb[0],
            g: lanternRgb[1],
            b: lanternRgb[2],
            intensity: 1.0,
            flicker: 0.16,
          });
          continue;
        }

        // Biome-specific procedural terrain & flora
        const density = fbm2D(wx * 0.085, wy * 0.085, this.seed + 211, 2);
        const roll = hash2D(wx, wy, this.seed + 613);

        if (biome === 0) {
          // Sakura Vale: cherry blossoms, scenic bamboo pockets, and weathered Edo garden walls
          if (density > 0.72 && roll > 0.62) tiles[idx] = TileType.ShrineWall;
          else if (density > 0.66 && roll > 0.40) tiles[idx] = TileType.SakuraTree;
          else if (density > 0.54 && density <= 0.63 && roll > 0.64) tiles[idx] = TileType.Bamboo;
          else if (density > 0.52 && roll > 0.72) tiles[idx] = TileType.TallGrass;
          else tiles[idx] = TileType.Grass;
        } else if (biome === 1) {
          // Bamboo Highlands
          if (density > 0.62 && roll > 0.35) tiles[idx] = TileType.Bamboo;
          else if (density > 0.74 && roll > 0.25) tiles[idx] = TileType.RockWall;
          else if (roll > 0.72) tiles[idx] = TileType.TallGrass;
          else tiles[idx] = TileType.Grass;
        } else if (biome === 2) {
          // Kamo Riverlands
          if (density > 0.72 && roll > 0.5) tiles[idx] = TileType.SakuraTree;
          else if (density < 0.36 && roll > 0.45) tiles[idx] = TileType.Reed;
          else if (roll > 0.8) tiles[idx] = TileType.TallGrass;
          else tiles[idx] = TileType.Grass;
        } else if (biome === 3) {
          // Crimson Shrine Terraces
          if (density > 0.73 && roll > 0.48) tiles[idx] = TileType.ShrineWall;
          else if (density > 0.65 && roll > 0.75) tiles[idx] = TileType.SakuraTree;
          else if (roll > 0.985) {
            tiles[idx] = TileType.Brazier;
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 9.0, r: 255, g: 142, b: 74, intensity: 1.0, flicker: 0.2 });
          } else if (density < 0.38) tiles[idx] = TileType.StoneFloor;
          else tiles[idx] = TileType.Grass;
        } else {
          // Ash Oni Caldera
          if (density > 0.74 && roll > 0.36) tiles[idx] = TileType.RockWall;
          else if (density < 0.26 && roll > 0.55) {
            tiles[idx] = TileType.LavaRift;
            if (roll > 0.82) {
              lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 7.5, r: 255, g: 92, b: 48, intensity: 0.9, flicker: 0.25 });
            }
          } else tiles[idx] = TileType.AshGround;
        }
      }
    }

    return {
      cx,
      cy,
      key: getChunkKey(cx, cy),
      tiles,
      biomes,
      elevations,
      lastAccessTick: ++this.accessTick,
      lights,
    };
  }

  public getChunk(cx: number, cy: number): WorldChunk | null {
    if (cx < 0 || cy < 0 || cx >= WORLD_CHUNKS_X || cy >= WORLD_CHUNKS_Y) return null;
    const key = getChunkKey(cx, cy);
    const cached = this.chunkCache.get(key);
    if (cached) {
      cached.lastAccessTick = ++this.accessTick;
      return cached;
    }

    const chunk = this.generateChunk(cx, cy);
    this.chunkCache.set(key, chunk);
    this.evictIfNeeded();
    return chunk;
  }

  private evictIfNeeded(): void {
    if (this.chunkCache.size <= MAX_CACHED_CHUNKS) return;
    let oldestKey = -1;
    let oldestTick = Infinity;
    for (const [k, c] of this.chunkCache) {
      if (c.lastAccessTick < oldestTick) {
        oldestTick = c.lastAccessTick;
        oldestKey = k;
      }
    }
    if (oldestKey !== -1) {
      this.chunkCache.delete(oldestKey);
    }
  }

  public ensureChunksAround(wx: number, wy: number, radiusChunks = 2): void {
    const centerCx = Math.floor(wx / CHUNK_SIZE);
    const centerCy = Math.floor(wy / CHUNK_SIZE);
    for (let dy = -radiusChunks; dy <= radiusChunks; dy++) {
      for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
        const cx = centerCx + dx;
        const cy = centerCy + dy;
        const chunk = this.getChunk(cx, cy);
        if (chunk && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
          this.exploredChunks.add(chunk.key);
        }
      }
    }
  }

  public getTile(wx: number, wy: number): TileType {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return TileType.RockWall;
    }
    const cx = ix >> 4;
    const cy = iy >> 4;
    const chunk = this.getChunk(cx, cy);
    if (!chunk) return TileType.RockWall;
    return chunk.tiles[((iy & 15) << 4) | (ix & 15)] as TileType;
  }

  /**
   * Non-loading O(1) tile lookup for lazy 3D streaming rays & distant prop scans.
   * Returns null if the chunk is outside the currently streamed window around the player.
   */
  public getTileIfLoaded(wx: number, wy: number): TileType | null {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return TileType.RockWall;
    }
    const chunk = this.chunkCache.get(getChunkKey(ix >> 4, iy >> 4));
    if (!chunk) return null;
    return chunk.tiles[((iy & 15) << 4) | (ix & 15)] as TileType;
  }

  public getBiomeAndVariant(wx: number, wy: number): { biome: BiomeId; variant: number } {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return { biome: 4, variant: 0 };
    }
    const chunk = this.getChunk(ix >> 4, iy >> 4);
    if (!chunk) return { biome: 0, variant: 0 };
    const packed = chunk.biomes[((iy & 15) << 4) | (ix & 15)];
    return {
      biome: (packed & 0x0f) as BiomeId,
      variant: (packed >> 4) & 0x0f,
    };
  }

  public setTileIfLoaded(wx: number, wy: number, tile: TileType): void {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) return;
    const chunk = this.chunkCache.get(getChunkKey(ix >> 4, iy >> 4));
    if (!chunk) return;
    chunk.tiles[((iy & 15) << 4) | (ix & 15)] = tile;
  }

  public markShrineAttuned(shrineId: number): ShrinePoint | null {
    const shrine = this.shrines.find((s) => s.id === shrineId);
    if (!shrine) return null;
    shrine.attuned = true;
    // Update light color if chunk is loaded
    const chunk = this.chunkCache.get(getChunkKey(shrine.x >> 4, shrine.y >> 4));
    if (chunk) {
      for (const l of chunk.lights) {
        if (Math.floor(l.x) === shrine.x && Math.floor(l.y) === shrine.y) {
          l.r = 110;
          l.g = 240;
          l.b = 220;
        }
      }
    }
    return shrine;
  }

  public markChestOpened(chestId: number): ChestPoint | null {
    const chest = this.chests.find((c) => c.id === chestId);
    if (!chest) return null;
    chest.opened = true;
    this.setTileIfLoaded(chest.x, chest.y, TileType.StoneFloor);
    const chunk = this.chunkCache.get(getChunkKey(chest.x >> 4, chest.y >> 4));
    if (chunk) {
      chunk.lights = chunk.lights.filter(
        (l) => !(Math.floor(l.x) === chest.x && Math.floor(l.y) === chest.y)
      );
    }
    return chest;
  }

  public isMazeRealm(): boolean {
    return this.isMaze;
  }

  public setMazeClock(elapsedSec: number): void {
    this.mazeClock = elapsedSec;
  }

  public getMazeGateOpen(gateId: number): boolean {
    if (!this.mazeLayout) return false;
    const gate = this.mazeLayout.gates[gateId];
    if (!gate) return false;
    return isMazeGateOpen(gate, this.mazeGateOpenState.get(gateId) ?? gate.initialOpen, this.mazeClock);
  }

  public toggleMazeGate(gateId: number): boolean {
    if (!this.mazeLayout) return false;
    const gate = this.mazeLayout.gates[gateId];
    if (!gate) return false;
    const next = !(this.mazeGateOpenState.get(gateId) ?? gate.initialOpen);
    this.mazeGateOpenState.set(gateId, next);
    return next;
  }

  public isMazeShiftWallOpenAt(wx: number, wy: number): boolean {
    if (!this.mazeLayout) return false;
    const gateId = getMazeGateIdAt(this.mazeLayout, Math.floor(wx), Math.floor(wy));
    if (gateId < 0) return false;
    return this.getMazeGateOpen(gateId);
  }

  public getMazeGateColorAt(wx: number, wy: number): [number, number, number] {
    if (!this.mazeLayout) return [245, 158, 11];
    const gateId = getMazeGateIdAt(this.mazeLayout, Math.floor(wx), Math.floor(wy));
    if (gateId < 0) return [245, 158, 11];
    return this.mazeLayout.gates[gateId]?.colorRgb ?? [245, 158, 11];
  }

  public isWalkable(wx: number, wy: number): boolean {
    const tile = this.getTile(wx, wy);
    if (tile === TileType.MazeShiftWall) {
      return this.isMazeShiftWallOpenAt(wx, wy);
    }
    return isTileWalkable(tile);
  }

  public isPlayerTraversable(wx: number, wy: number): boolean {
    const tile = this.getTile(wx, wy);
    if (tile === TileType.MazeShiftWall) {
      return this.isMazeShiftWallOpenAt(wx, wy);
    }
    return isTilePlayerTraversable(tile);
  }

  public isWaterAt(wx: number, wy: number): boolean {
    return this.getTile(wx, wy) === TileType.Water;
  }

  public isOpaque(wx: number, wy: number): boolean {
    const tile = this.getTile(wx, wy);
    if (tile === TileType.MazeShiftWall) {
      return !this.isMazeShiftWallOpenAt(wx, wy);
    }
    return isTileOpaque(tile);
  }

  public getLoadedChunkCount(): number {
    return this.chunkCache.size;
  }

  public collectVisibleLights(
    minX: number,
    minY: number,
    maxX: number,
    maxY: number,
    out: LightSource[]
  ): void {
    const startCx = Math.max(0, Math.floor((minX - 12) / CHUNK_SIZE));
    const endCx = Math.min(WORLD_CHUNKS_X - 1, Math.floor((maxX + 12) / CHUNK_SIZE));
    const startCy = Math.max(0, Math.floor((minY - 12) / CHUNK_SIZE));
    const endCy = Math.min(WORLD_CHUNKS_Y - 1, Math.floor((maxY + 12) / CHUNK_SIZE));

    for (let cy = startCy; cy <= endCy; cy++) {
      for (let cx = startCx; cx <= endCx; cx++) {
        // Only gather lights from already-loaded chunks so lighting never force-loads distant map regions!
        const chunk = this.chunkCache.get(getChunkKey(cx, cy));
        if (!chunk) continue;
        for (let i = 0; i < chunk.lights.length; i++) {
          const l = chunk.lights[i];
          if (l.x + l.radius >= minX && l.x - l.radius <= maxX && l.y + l.radius >= minY && l.y - l.radius <= maxY) {
            out.push(l);
          }
        }
      }
    }
  }

  public getNearestUnattunedShrine(px: number, py: number): {
    shrine: ShrinePoint | null;
    dist: number;
    dir: string;
  } {
    let best: ShrinePoint | null = null;
    let bestDist = Infinity;
    for (const s of this.shrines) {
      if (s.attuned) continue;
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    if (!best) return { shrine: null, dist: 0, dir: 'ALL PURIFIED' };
    const angle = Math.atan2(best.y - py, best.x - px);
    const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    const idx = Math.round(((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
    return { shrine: best, dist: Math.round(bestDist), dir: dirs[idx] };
  }

  public getBiomeNameAt(wx: number, wy: number): string {
    const { biome } = this.getBiomeAndVariant(wx, wy);
    return REALMS[this.realmId].biomeNames[biome];
  }

  public markRelicClaimed(questId: string): RelicAltarPoint | null {
    const altar = this.relicAltars.find((r) => r.id === questId);
    if (!altar) return null;
    altar.claimed = true;
    this.setTileIfLoaded(altar.x, altar.y, TileType.StoneFloor);
    return altar;
  }

  public markMonumentDiscovered(monumentId: string): MonumentPoint | null {
    const mon = this.monuments.find((m) => m.id === monumentId);
    if (!mon) return null;
    mon.discovered = true;
    return mon;
  }

  public getMonumentAt(wx: number, wy: number): MonumentPoint | null {
    return findMonumentContaining(wx, wy, this.monuments, 0.5);
  }

  public isInMonumentSanctuary(wx: number, wy: number, buffer = 3.5): boolean {
    return isPointInMonumentSanctuary(wx, wy, this.monuments, buffer);
  }

  /**
   * Produces a compact ASCII overview grid (64x32) of the 256x256 world
   * for the regional World Map modal.
   */
  public renderAsciiWorldMap(playerX: number, playerY: number): string[] {
    const mapW = 64;
    const mapH = 32;
    const stepX = WORLD_WIDTH / mapW; // 4
    const stepY = WORLD_HEIGHT / mapH; // 8

    const lines: string[] = [];
    const pCol = Math.floor(playerX / stepX);
    const pRow = Math.floor(playerY / stepY);

    for (let row = 0; row < mapH; row++) {
      let line = '';
      for (let col = 0; col < mapW; col++) {
        if (col === pCol && row === pRow) {
          line += '@';
          continue;
        }

        // Check if any shrine falls in this cell
        let shrineChar = '';
        for (const s of this.shrines) {
          if (Math.floor(s.x / stepX) === col && Math.floor(s.y / stepY) === row) {
            shrineChar = s.attuned ? 'T' : '!';
            break;
          }
        }
        if (shrineChar) {
          line += shrineChar;
          continue;
        }

        const wx = Math.floor((col + 0.5) * stepX);
        const wy = Math.floor((row + 0.5) * stepY);
        const cx = wx >> 4;
        const cy = wy >> 4;
        const explored = this.exploredChunks.has(getChunkKey(cx, cy));

        if (!explored) {
          line += '.';
          continue;
        }

        if (this.isRiverAt(wx, wy)) {
          line += '~';
        } else {
          const b = this.computeBiomeAt(wx, wy);
          if (b === 0) line += '*'; // Sakura
          else if (b === 1) line += '|'; // Bamboo
          else if (b === 2) line += ','; // Riverlands
          else if (b === 3) line += '+'; // Crimson Shrine
          else line += '^'; // Ash Caldera
        }
      }
      lines.push(line);
    }
    return lines;
  }

  private cachedAtlasTerrain: Uint8Array | null = null;

  /**
   * Builds a 128x128 (2x2 tiles/cell) cartographic overview of the 256x256 world
   * with roads, rivers, bridges, castle walls, groves, and explored chunk mask
   * for the readable Realm Atlas modal.
   */
  public buildWorldAtlasData(): WorldAtlasData {
    const size = ATLAS_SIZE;
    if (!this.cachedAtlasTerrain) {
      const terrain = new Uint8Array(size * size);
      const step = WORLD_WIDTH / size; // 2 tiles per cell

      for (let row = 0; row < size; row++) {
        const wy = row * step + 1;
        const rowOff = row * size;
        for (let col = 0; col < size; col++) {
          const wx = col * step + 1;

          // World mountain rim
          if (wx <= 3 || wy <= 3 || wx >= WORLD_WIDTH - 4 || wy >= WORLD_HEIGHT - 4) {
            terrain[rowOff + col] = AtlasTerrain.MountainRim;
            continue;
          }

          // Spawn Edo Courtyard walls & stone plaza
          const sdxSpawn = wx - this.spawnX;
          const sdySpawn = wy - this.spawnY;
          if (Math.abs(sdxSpawn) <= 8 && Math.abs(sdySpawn) <= 8) {
            if (
              (Math.abs(sdxSpawn) >= 7 || Math.abs(sdySpawn) >= 7) &&
              Math.abs(sdxSpawn) > 2 &&
              Math.abs(sdySpawn) > 2
            ) {
              terrain[rowOff + col] = AtlasTerrain.CastleWall;
            } else {
              terrain[rowOff + col] = AtlasTerrain.StoneRoad;
            }
            continue;
          }

          // Shrine sanctuaries
          let shrineCell: AtlasTerrain | null = null;
          for (let s = 0; s < this.shrines.length; s++) {
            const sh = this.shrines[s];
            const sdx = wx - sh.x;
            const sdy = wy - sh.y;
            if (Math.abs(sdx) <= 5 && Math.abs(sdy) <= 5) {
              if (
                (Math.abs(sdx) >= 4 || Math.abs(sdy) >= 4) &&
                Math.abs(sdx) > 1 &&
                Math.abs(sdy) > 1
              ) {
                shrineCell = AtlasTerrain.CastleWall;
              } else {
                shrineCell = AtlasTerrain.StoneRoad;
              }
              break;
            }
          }
          if (shrineCell !== null) {
            terrain[rowOff + col] = shrineCell;
            continue;
          }

          // Huge tourist monuments on atlas
          let monumentCell: AtlasTerrain | null = null;
          for (let m = 0; m < this.monuments.length; m++) {
            const mon = this.monuments[m];
            const sample = sampleMonumentCompoundTile(mon, wx, wy);
            if (sample) {
              if (sample.tile === TileType.Water) {
                monumentCell = AtlasTerrain.Water;
              } else if (sample.tile === TileType.Bridge) {
                monumentCell = AtlasTerrain.Bridge;
              } else if (
                sample.tile === TileType.ShrineWall ||
                sample.tile === TileType.MonumentWall ||
                sample.tile === TileType.ToriiPillar
              ) {
                monumentCell = AtlasTerrain.CastleWall;
              } else {
                monumentCell = AtlasTerrain.StoneRoad;
              }
              break;
            }
          }
          if (monumentCell !== null) {
            terrain[rowOff + col] = monumentCell;
            continue;
          }

          const roadDist = this.distanceToRoad(wx, wy);
          const visualTheme = REALMS[this.realmId].visualTheme;
          if (visualTheme === 'canyon') {
            if (this.isCanyonBridgeAt(wx, wy)) {
              terrain[rowOff + col] = AtlasTerrain.Bridge;
            } else if (this.isCanyonGorgeChannel(wx, wy)) {
              terrain[rowOff + col] = AtlasTerrain.Water; // Deep turquoise gorge river abyss
            } else {
              const elev = this.getTerrainElevation(wx, wy);
              terrain[rowOff + col] =
                elev < CANYON_RIM_Z - 3.0
                  ? AtlasTerrain.LavaRift
                  : elev < CANYON_RIM_Z - 0.3
                    ? AtlasTerrain.CrimsonGround
                    : AtlasTerrain.StoneRoad;
            }
            continue;
          }
          if (visualTheme === 'sanctuary') {
            if (this.isCanyonBridgeAt(wx, wy)) {
              terrain[rowOff + col] = AtlasTerrain.Bridge;
            } else if (this.isCanyonGorgeChannel(wx, wy)) {
              terrain[rowOff + col] = AtlasTerrain.Water; // Crystal turquoise sanctuary river
            } else {
              const elev = this.getTerrainElevation(wx, wy);
              const detail = hash2D(col, row, this.seed + 701);
              if (elev < CANYON_RIM_Z - 4.0) {
                terrain[rowOff + col] = detail > 0.65 ? AtlasTerrain.Water : AtlasTerrain.RiverGrass;
              } else if (elev < CANYON_RIM_Z - 0.3) {
                terrain[rowOff + col] = detail > 0.72 ? AtlasTerrain.SakuraGrove : AtlasTerrain.BambooGrass;
              } else {
                terrain[rowOff + col] = detail > 0.78 ? AtlasTerrain.BambooGrove : AtlasTerrain.SakuraGrass;
              }
            }
            continue;
          }
          if (visualTheme === 'alpine') {
            const elev = this.getAlpineElevation(wx, wy);
            if (elev <= 0.05) {
              const vs = fbm2D(wx * 0.022, wy * 0.022, this.seed + 419, 3);
              terrain[rowOff + col] =
                Math.abs(vs - 0.5) < 0.022 ? AtlasTerrain.Water : AtlasTerrain.RiverGrass;
            } else if (elev >= 2.45) {
              terrain[rowOff + col] = AtlasTerrain.MountainRim;
            } else {
              const pineD = fbm2D(wx * 0.075, wy * 0.075, this.seed + 317, 2);
              terrain[rowOff + col] =
                pineD > 0.62 ? AtlasTerrain.BambooGrove : AtlasTerrain.SakuraGrass;
            }
            continue;
          }
          if (visualTheme === 'fuji') {
            let sacredCell: AtlasTerrain | null = null;
            for (let si = 0; si < FUJI_SACRED_TREE_SHRINES.length; si++) {
              const sh = FUJI_SACRED_TREE_SHRINES[si];
              const sd = Math.hypot(wx - sh.x, wy - sh.y);
              if (sd <= 2.6) {
                sacredCell = AtlasTerrain.StoneRoad;
                break;
              } else if (sd <= 5.2) {
                sacredCell = AtlasTerrain.BambooGrove;
                break;
              }
            }
            if (sacredCell !== null) {
              terrain[rowOff + col] = sacredCell;
            } else if (isFujiBridgeAt(wx, wy, this.seed)) {
              terrain[rowOff + col] = AtlasTerrain.Bridge;
            } else if (isFujiRiverAt(wx, wy, this.seed)) {
              terrain[rowOff + col] = AtlasTerrain.Water;
            } else {
              const stair = sampleFujiStairway(wx + 0.5, wy + 0.5);
              if (stair.onStairs || isFujiApproachRoad(wx, wy)) {
                terrain[rowOff + col] = AtlasTerrain.StoneRoad;
              } else {
                const elev = computeFujiElevation(wx, wy);
                if (elev >= 56) {
                  terrain[rowOff + col] = AtlasTerrain.MountainRim;
                } else if (elev >= 20) {
                  terrain[rowOff + col] = AtlasTerrain.AshGround;
                } else {
                  const dense = fbm2D(wx * 0.072, wy * 0.072, this.seed + 241, 2);
                  terrain[rowOff + col] =
                    dense > 0.52 ? AtlasTerrain.BambooGrove : AtlasTerrain.BambooGrass;
                }
              }
            }
            continue;
          }
          if (visualTheme === 'sea' || visualTheme === 'wreck') {
            if (roadDist < 2.4) {
              terrain[rowOff + col] = AtlasTerrain.Bridge;
            } else {
              const shipNoise = fbm2D(wx * 0.055, wy * 0.055, this.seed + 313, 2);
              terrain[rowOff + col] =
                shipNoise > 0.72
                  ? AtlasTerrain.CastleWall
                  : shipNoise > 0.67
                    ? AtlasTerrain.Bridge
                    : AtlasTerrain.Water;
            }
            continue;
          }

          const river =
            this.isRiverAt(wx, wy) ||
            this.isRiverAt(wx - 1, wy) ||
            this.isRiverAt(wx, wy - 1);

          if (river) {
            terrain[rowOff + col] =
              roadDist < 2.8 ? AtlasTerrain.Bridge : AtlasTerrain.Water;
            continue;
          }

          if (roadDist < 2.2) {
            terrain[rowOff + col] = AtlasTerrain.StoneRoad;
            continue;
          }

          const biome = this.computeBiomeAt(wx, wy);
          const detail = hash2D(col, row, this.seed + 511);

          if (biome === 0) {
            terrain[rowOff + col] =
              detail > 0.84 ? AtlasTerrain.SakuraGrove : AtlasTerrain.SakuraGrass;
          } else if (biome === 1) {
            terrain[rowOff + col] =
              detail > 0.72 ? AtlasTerrain.BambooGrove : AtlasTerrain.BambooGrass;
          } else if (biome === 2) {
            terrain[rowOff + col] = AtlasTerrain.RiverGrass;
          } else if (biome === 3) {
            terrain[rowOff + col] = AtlasTerrain.CrimsonGround;
          } else {
            const lavaNoise = fbm2D(wx * 0.08, wy * 0.08, this.seed + 881, 2);
            terrain[rowOff + col] =
              lavaNoise > 0.67 ? AtlasTerrain.LavaRift : AtlasTerrain.AshGround;
          }
        }
      }
      this.cachedAtlasTerrain = terrain;
    }

    const exploredMask = new Uint8Array(WORLD_CHUNKS_X * WORLD_CHUNKS_Y);
    for (const key of this.exploredChunks) {
      if (key >= 0 && key < exploredMask.length) {
        exploredMask[key] = 1;
      }
    }

    return {
      size,
      chunksX: WORLD_CHUNKS_X,
      chunksY: WORLD_CHUNKS_Y,
      terrain: this.cachedAtlasTerrain,
      exploredMask,
      spawnX: this.spawnX,
      spawnY: this.spawnY,
      realmId: this.realmId,
      portals: this.portals,
      relicAltars: this.relicAltars,
      monuments: this.monuments,
    };
  }
}

export const ATLAS_SIZE = 128;

export enum AtlasTerrain {
  SakuraGrass = 0,
  BambooGrass = 1,
  RiverGrass = 2,
  CrimsonGround = 3,
  AshGround = 4,
  StoneRoad = 5,
  Water = 6,
  Bridge = 7,
  CastleWall = 8,
  MountainRim = 9,
  SakuraGrove = 10,
  BambooGrove = 11,
  LavaRift = 12,
}

export interface WorldAtlasData {
  size: number;
  chunksX: number;
  chunksY: number;
  terrain: Uint8Array;
  exploredMask: Uint8Array;
  spawnX: number;
  spawnY: number;
  realmId: RealmId;
  portals: PortalPoint[];
  relicAltars: RelicAltarPoint[];
  monuments: MonumentPoint[];
}
