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
import { fbm2D, hash2D } from './rng';
import {
  BiomeId,
  ChestPoint,
  LightSource,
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

export const CANYON_RIM_Z = 12.6;
export const CANYON_STEP_Z = 0.6;
export const CANYON_ABYSS_Z = -3.6;

export interface ClimbableValleySpec {
  id: string;
  name: string;
  cx: number;
  cy: number;
  radius: number;
  jumps: number;
  pattern: 'switchback' | 'spiral' | 'pillars' | 'amphitheater' | 'arch-terrace';
  floorZ: number;
  rimZ: number;
}

export const RED_CANYON_VALLEYS: readonly ClimbableValleySpec[] = [
  {
    id: 'valley-switchback',
    name: 'Bryce Switchback Gorge',
    cx: 96,
    cy: 128,
    radius: 22,
    jumps: 15,
    pattern: 'switchback',
    floorZ: Math.round((CANYON_RIM_Z - 15 * CANYON_STEP_Z) * 100) / 100,
    rimZ: CANYON_RIM_Z,
  },
  {
    id: 'valley-spiral',
    name: 'Hoodoo Spiral Chasm',
    cx: 184,
    cy: 128,
    radius: 24,
    jumps: 17,
    pattern: 'spiral',
    floorZ: Math.round((CANYON_RIM_Z - 17 * CANYON_STEP_Z) * 100) / 100,
    rimZ: CANYON_RIM_Z,
  },
  {
    id: 'valley-pillars',
    name: 'Mesa Pillar Canyon',
    cx: 92,
    cy: 56,
    radius: 26,
    jumps: 19,
    pattern: 'pillars',
    floorZ: Math.round((CANYON_RIM_Z - 19 * CANYON_STEP_Z) * 100) / 100,
    rimZ: CANYON_RIM_Z,
  },
  {
    id: 'valley-amphitheater',
    name: 'Grand Crimson Amphitheater',
    cx: 186,
    cy: 56,
    radius: 28,
    jumps: 21,
    pattern: 'amphitheater',
    floorZ: Math.round((CANYON_RIM_Z - 21 * CANYON_STEP_Z) * 100) / 100,
    rimZ: CANYON_RIM_Z,
  },
  {
    id: 'valley-arch',
    name: 'Rainbow Arch Basin',
    cx: 96,
    cy: 198,
    radius: 23,
    jumps: 16,
    pattern: 'arch-terrace',
    floorZ: Math.round((CANYON_RIM_Z - 16 * CANYON_STEP_Z) * 100) / 100,
    rimZ: CANYON_RIM_Z,
  },
];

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
  public readonly exploredChunks: Set<number> = new Set();

  private readonly chunkCache: Map<number, WorldChunk> = new Map();
  private accessTick = 0;
  private readonly isAlpine: boolean;
  private readonly isCanyon: boolean;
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
    this.canyonValleys = this.isCanyon ? RED_CANYON_VALLEYS : [];
    this.seed = ((seed >>> 0) + REALMS[realmId].seedOffset) >>> 0;
    this.spawnX = Math.floor(WORLD_WIDTH * 0.5);
    this.spawnY = Math.floor(WORLD_HEIGHT * 0.5);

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

    const skipRoads = this.isAlpine || this.isCanyon;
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
    const nextRealm = getNextRealmId(this.realmId) ?? 'sakura-edo';
    const prevRealm = getPrevRealmId(this.realmId) ?? 'swarna-mandir';
    const targets: RealmId[] =
      prevRealm === nextRealm ? [nextRealm, 'sakura-edo'] : [nextRealm, prevRealm];
    const offsets: Array<[number, number]> = [
      [5, -3], // Northern courtyard flank (Next Campaign Realm)
      [5, 3], // Southern courtyard flank (Previous / Hub Realm)
    ];
    return targets.map((targetId, idx) => {
      const [ox, oy] = offsets[idx] ?? [5, -3];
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
      // 7 Canyon Checkpoints placed at the Rim Overlook, across the Crimson Gorge Bridge,
      // and at the hearts of all 5 deep climbable red-sandstone valleys!
      return [
        { id: 0, name: 'Rim Overlook Checkpoint', biome: 0, x: this.spawnX + 4, y: this.spawnY, attuned: false },
        { id: 1, name: 'Crimson Bridgehead Checkpoint', biome: 2, x: this.spawnX + 26, y: this.spawnY, attuned: false },
        { id: 2, name: 'Switchback Gorge Floor (15 Jumps)', biome: 3, x: 96, y: 128, attuned: false },
        { id: 3, name: 'Hoodoo Spiral Basin (17 Jumps)', biome: 1, x: 184, y: 128, attuned: false },
        { id: 4, name: 'Mesa Pillar Canyon (19 Jumps)', biome: 1, x: 92, y: 56, attuned: false },
        { id: 5, name: 'Grand Amphitheater (21 Jumps)', biome: 4, x: 186, y: 56, attuned: false },
        { id: 6, name: 'Rainbow Arch Basin (16 Jumps)', biome: 4, x: 96, y: 198, attuned: false },
      ];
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
    if (this.isCanyon) return [];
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
    return this.isAlpine || this.isCanyon;
  }

  /**
   * Unified O(1) terrain elevation getter for both Alpine Peaks and Red Canyon Abyss.
   * Returns 0 for flat realms.
   */
  public getTerrainElevation(wx: number, wy: number): number {
    if (!this.isAlpine && !this.isCanyon) return 0;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    if (ix >= 0 && iy >= 0 && ix < WORLD_WIDTH && iy < WORLD_HEIGHT) {
      const chunk = this.chunkCache.get(getChunkKey(ix >> 4, iy >> 4));
      if (chunk && chunk.elevations.length > 0) {
        return chunk.elevations[((iy & 15) << 4) | (ix & 15)];
      }
    }
    return this.isAlpine
      ? this.computeAlpineElevationRaw(ix, iy)
      : this.computeCanyonElevationRaw(ix, iy);
  }

  /**
   * O(1) non-loading terrain elevation lookup for fast 3D streaming rays.
   */
  public getTerrainElevationIfLoaded(ix: number, iy: number): number | null {
    if (!this.isAlpine && !this.isCanyon) return 0;
    if (ix < 0 || iy < 0 || ix >= WORLD_WIDTH || iy >= WORLD_HEIGHT) {
      return this.isCanyon ? CANYON_RIM_Z : 3.72;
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
   * Returns true if (ix, iy) lies inside one of the ultra-deep lethal red-rock abyss gorges
   * (ignoring bridges that span safely overhead).
   */
  public isCanyonGorgeChannel(ix: number, iy: number): boolean {
    if (!this.isCanyon) return false;

    // Never cut lethal abyss into any of the 5 explorable climbable valleys or immediate spawn pad
    if (Math.hypot(ix - this.spawnX, iy - this.spawnY) <= 8.5) return false;
    for (let i = 0; i < RED_CANYON_VALLEYS.length; i++) {
      const v = RED_CANYON_VALLEYS[i];
      if (Math.hypot(ix - v.cx, iy - v.cy) <= v.radius + 3) return false;
    }

    // 1) Main Great Gorge (North-South dramatic chasm directly east of spawn at x ~ 142!)
    const mainGorgeCenter =
      142.5 +
      Math.sin((iy - 128) * 0.048) * 4.5 +
      Math.cos((iy - 128) * 0.022) * 2.5;
    if (Math.abs(ix - mainGorgeCenter) < 5.4 && iy > 14 && iy < WORLD_HEIGHT - 15) {
      return true;
    }

    // 2) Northern Grand Chasm (East-West deep chasm around y ~ 95)
    const northGorgeCenter =
      95.5 + Math.sin((ix - 128) * 0.044) * 3.8;
    if (Math.abs(iy - northGorgeCenter) < 5.0 && ix > 16 && ix < WORLD_WIDTH - 17) {
      return true;
    }

    // 3) Southern Emerald River Gorge (East-West deep chasm around y ~ 163)
    const southGorgeCenter =
      163.5 + Math.cos((ix - 128) * 0.042) * 4.0;
    if (Math.abs(iy - southGorgeCenter) < 5.0 && ix > 16 && ix < WORLD_WIDTH - 17) {
      return true;
    }

    return false;
  }

  /**
   * Returns true if (ix, iy) is a Crimson Suspension Bridge spanning over a deep lethal canyon gorge.
   */
  public isCanyonBridgeAt(ix: number, iy: number): boolean {
    if (!this.isCanyon) return false;
    // Bridges are 3 tiles wide and extend 2 tiles onto each canyon rim for solid bridgeheads
    const overGorgeOrAbutment =
      this.isCanyonGorgeChannel(ix, iy) ||
      this.isCanyonGorgeChannel(ix - 2, iy) ||
      this.isCanyonGorgeChannel(ix + 2, iy) ||
      this.isCanyonGorgeChannel(ix, iy - 2) ||
      this.isCanyonGorgeChannel(ix, iy + 2);
    if (!overGorgeOrAbutment) return false;

    // 1) Showcase Crimson Suspension Bridge straight ahead of spawn (y = 127..129, spanning Main Gorge)
    if (iy >= 127 && iy <= 129 && ix >= 134 && ix <= 152) return true;
    // 2) Northern Main Gorge Bridge (y = 61..63)
    if (iy >= 61 && iy <= 63 && ix >= 131 && ix <= 155) return true;
    // 3) Southern Main Gorge Bridge (y = 195..197)
    if (iy >= 195 && iy <= 197 && ix >= 131 && ix <= 155) return true;

    // 4) North-West Suspension Bridge across Northern Grand Chasm (x = 122..124)
    if (ix >= 122 && ix <= 124 && iy >= 87 && iy <= 105) return true;
    // 5) North-East Suspension Bridge across Northern Grand Chasm (x = 173..175)
    if (ix >= 173 && ix <= 175 && iy >= 87 && iy <= 105) return true;

    // 6) South-West Suspension Bridge across Southern Emerald River Gorge (x = 118..120)
    if (ix >= 118 && ix <= 120 && iy >= 155 && iy <= 173) return true;
    // 7) South-East Suspension Bridge across Southern Emerald River Gorge (x = 174..176)
    if (ix >= 174 && ix <= 176 && iy >= 155 && iy <= 173) return true;

    return false;
  }

  public isCanyonAbyssAt(wx: number, wy: number): boolean {
    if (!this.isCanyon) return false;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    return this.isCanyonGorgeChannel(ix, iy) && !this.isCanyonBridgeAt(ix, iy);
  }

  /**
   * Computes Red Canyon Abyss elevation:
   * - Rim plateau & bridges sit at CANYON_RIM_Z (12.6) with gentle Bryce mesas up to 13.8
   * - Lethal deep canyon gorges plunge straight down to CANYON_ABYSS_Z (-3.6) — 16.2 units deep!
   * - 5 explorable climbable valleys carve 15..21 guaranteed stepped jump tiers (0.60/step),
   *   with distinct terrace geometries from valley to valley.
   */
  private computeCanyonElevationRaw(ix: number, iy: number): number {
    // Bridges span smoothly at rim altitude
    if (this.isCanyonBridgeAt(ix, iy)) return CANYON_RIM_Z;

    // Ultra-deep lethal gorge abyss
    if (this.isCanyonGorgeChannel(ix, iy)) return CANYON_ABYSS_Z;

    // Flat spawn rim overlook pad so player spawns calmly looking straight down the crimson bridge & abyss
    if (Math.hypot(ix - this.spawnX, iy - this.spawnY) <= 7.5) {
      return CANYON_RIM_Z;
    }

    // Check 5 explorable climbable terraced red-sandstone valleys (15, 17, 19, 21, 16 jumps!)
    for (let i = 0; i < RED_CANYON_VALLEYS.length; i++) {
      const v = RED_CANYON_VALLEYS[i];
      const dx = ix - v.cx;
      const dy = iy - v.cy;
      const rawDist = Math.hypot(dx, dy);
      if (rawDist <= v.radius + 1.5) {
        const ang = Math.atan2(dy, dx);
        let warp = 0;
        if (v.pattern === 'switchback') {
          warp = Math.sin(ang * 3 + rawDist * 0.28) * 0.85;
        } else if (v.pattern === 'spiral') {
          warp = ((ang + Math.PI) / (Math.PI * 2) - 0.5) * 1.1;
        } else if (v.pattern === 'pillars') {
          warp = Math.cos(ang * 4) * 0.9;
        } else if (v.pattern === 'amphitheater') {
          warp = Math.sin(ang * 5) * 0.75 + Math.cos(ang * 2) * 0.55;
        } else {
          // arch-terrace
          warp = Math.cos(ang * 2) * 0.95;
        }
        const effDist = Math.max(0, rawDist + warp);
        const floorPad = 2.6;
        if (effDist <= floorPad) {
          return v.floorZ;
        }
        const t = Math.max(0, Math.min(1, (effDist - floorPad) / (v.radius - floorPad)));
        const stepIndex = Math.round(t * v.jumps);
        const z = v.floorZ + stepIndex * CANYON_STEP_Z;
        return Math.round(z * 100) * 0.01;
      }
    }

    // Outer Red Valley / Rainbow Mountain mesa undulations on the high canyon rim (12.6 .. 14.4)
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
   * Returns true if (wx, wy) in Himavat Alpine Peaks is a scenic cascading waterfall cliff face.
   */
  public isAlpineWaterfallAt(wx: number, wy: number): boolean {
    if (!this.isAlpine) return false;
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const sdx = ix - this.spawnX;
    const sdy = iy - this.spawnY;

    // Guaranteed iconic showcase twin waterfall cliffs right beside the spawn glacial valley!
    if (sdy === -8 && (sdx === 7 || sdx === 8 || sdx === 9)) return true;
    if (sdx === 10 && (sdy === -3 || sdy === -2 || sdy === -1)) return true;
    if (sdx === -10 && (sdy === 5 || sdy === 6)) return true;

    const myElev = this.getAlpineElevation(ix, iy);
    if (myElev < 1.24) return false;

    // Procedural cliff waterfalls wherever high snow ledges drop steeply into a lower terrace or glacial valley
    const nElev = this.getAlpineElevation(ix, iy - 1);
    const sElev = this.getAlpineElevation(ix, iy + 1);
    const eElev = this.getAlpineElevation(ix + 1, iy);
    const wElev = this.getAlpineElevation(ix - 1, iy);
    const minNeighbor = Math.min(nElev, sElev, eElev, wElev);
    if (myElev - minNeighbor < 0.58) return false;

    const wfNoise = fbm2D(ix * 0.11, iy * 0.11, this.seed + 1907, 2);
    return wfNoise > 0.66;
  }

  private generateChunk(cx: number, cy: number): WorldChunk {
    const tiles = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const biomes = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE);
    const lights: LightSource[] = [];

    const baseX = cx * CHUNK_SIZE;
    const baseY = cy * CHUNK_SIZE;
    const theme = REALMS[this.realmId].visualTheme;
    const isSeaRealm = theme === 'sea' || theme === 'wreck';
    const isRuinsRealm = theme === 'ruins';
    const isHauntedRealm = theme === 'haunted';
    const isIndiaRealm = theme === 'india-temple' || theme === 'india-divine';
    const isAlpineRealm = this.isAlpine;
    const isCanyonRealm = this.isCanyon;
    const elevations =
      isAlpineRealm || isCanyonRealm ? new Float32Array(CHUNK_SIZE * CHUNK_SIZE) : EMPTY_ELEVATIONS;

    if (isCanyonRealm) {
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const wyC = baseY + ly;
        const rowOff = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          elevations[rowOff + lx] = this.computeCanyonElevationRaw(baseX + lx, wyC);
        }
      }
    }

    // Precompute 20x20 elevation pad & 18x18 waterfall mask ONCE for alpine chunks (18x faster chunk streaming!)
    let elevPad: Float32Array | null = null;
    let wfPad: Uint8Array | null = null;
    if (isAlpineRealm) {
      elevPad = new Float32Array(20 * 20);
      for (let py = 0; py < 20; py++) {
        const wyP = baseY + py - 2;
        const rowOff = py * 20;
        for (let px = 0; px < 20; px++) {
          elevPad[rowOff + px] = this.computeAlpineElevationRaw(baseX + px - 2, wyP);
        }
      }
      wfPad = new Uint8Array(18 * 18);
      for (let py = 0; py < 18; py++) {
        const wyP = baseY + py - 1;
        const sdy = wyP - this.spawnY;
        const epRow = (py + 1) * 20;
        const wfRow = py * 18;
        for (let px = 0; px < 18; px++) {
          const wxP = baseX + px - 1;
          const sdx = wxP - this.spawnX;
          if (
            (sdy === -8 && (sdx === 7 || sdx === 8 || sdx === 9)) ||
            (sdx === 10 && (sdy === -3 || sdy === -2 || sdy === -1)) ||
            (sdx === -10 && (sdy === 5 || sdy === 6))
          ) {
            wfPad[wfRow + px] = 1;
            continue;
          }
          const myE = elevPad[epRow + (px + 1)];
          if (myE < 1.24) continue;
          const minN = Math.min(
            elevPad[epRow - 20 + (px + 1)],
            elevPad[epRow + 20 + (px + 1)],
            elevPad[epRow + (px + 2)],
            elevPad[epRow + px]
          );
          if (myE - minN >= 0.58 && fbm2D(wxP * 0.11, wyP * 0.11, this.seed + 1907, 2) > 0.66) {
            wfPad[wfRow + px] = 1;
          }
        }
      }
      for (let ly = 0; ly < CHUNK_SIZE; ly++) {
        const epRow = (ly + 2) * 20 + 2;
        const outRow = ly * CHUNK_SIZE;
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          elevations[outRow + lx] = elevPad[epRow + lx];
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

        // Red Canyon Abyss: deep lethal gorges, crimson suspension bridges, 5 climbable valleys, Bryce hoodoos & checkpoints!
        if (isCanyonRealm) {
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
          if (this.isCanyonBridgeAt(wx, wy)) {
            tiles[idx] = TileType.Bridge;
            continue;
          }
          if (this.isCanyonGorgeChannel(wx, wy)) {
            tiles[idx] = TileType.CanyonAbyss;
            continue;
          }

          // Showcase Bryce Canyon Hoodoo spires framing the spawn overlook (never blocking the bridge or valley paths!)
          const sdxC = wx - this.spawnX;
          const sdyC = wy - this.spawnY;
          if (
            (sdxC === 6 && (sdyC === -5 || sdyC === 5)) ||
            (sdxC === 2 && (sdyC === -6 || sdyC === 6)) ||
            (sdxC === -4 && (sdyC === -5 || sdyC === 5))
          ) {
            tiles[idx] = TileType.RedHoodoo;
            continue;
          }
          if (Math.hypot(sdxC, sdyC) <= 8) {
            tiles[idx] = TileType.RedRockSlope;
            continue;
          }

          // Keep climbable valley interiors completely open so every 15..21 jump ascent is unobstructed!
          let insideClimbValley = false;
          for (let v = 0; v < RED_CANYON_VALLEYS.length; v++) {
            const val = RED_CANYON_VALLEYS[v];
            const vd = Math.hypot(wx - val.cx, wy - val.cy);
            if (vd <= val.radius + 1.5) {
              insideClimbValley = true;
              break;
            }
          }
          if (insideClimbValley) {
            tiles[idx] = TileType.RedRockSlope;
            continue;
          }

          // Scatter dramatic Bryce Canyon hoodoo spires along high canyon rims & mesa ridges
          const hoodooNoise = fbm2D(wx * 0.082, wy * 0.082, this.seed + 413, 2);
          const rollC = hash2D(wx, wy, this.seed + 719);
          // Avoid placing hoodoos directly on bridge approaches
          const nearBridge =
            this.isCanyonBridgeAt(wx - 2, wy) ||
            this.isCanyonBridgeAt(wx + 2, wy) ||
            this.isCanyonBridgeAt(wx, wy - 2) ||
            this.isCanyonBridgeAt(wx, wy + 2);
          if (!nearBridge && hoodooNoise > 0.65 && rollC > 0.68) {
            tiles[idx] = TileType.RedHoodoo;
          } else {
            tiles[idx] = TileType.RedRockSlope;
          }
          continue;
        }

        // Guaranteed open Courtyard / Alpine Glacial Base Camp at spawn
        const sdxSpawn = wx - this.spawnX;
        const sdySpawn = wy - this.spawnY;
        const spawnDist = Math.hypot(sdxSpawn, sdySpawn);
        if (isAlpineRealm && Math.abs(sdxSpawn) <= 8 && Math.abs(sdySpawn) <= 8) {
          // Showcase alpine valley clearing: NO walled courtyard or roads — open snow, tall pines, warm campfires, and nearby waterfall plunge pool!
          if (sdySpawn === -8 && (sdxSpawn === 7 || sdxSpawn === 8)) {
            tiles[idx] = TileType.Waterfall;
            lights.push({ x: wx + 0.5, y: wy + 0.5, radius: 9.0, r: 165, g: 230, b: 255, intensity: 0.95, flicker: 0.12 });
          } else if (
            (sdySpawn === -7 || sdySpawn === -6) &&
            sdxSpawn >= 6 &&
            sdxSpawn <= 8
          ) {
            tiles[idx] = TileType.Water;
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

        // Keep 3x3 clearing around each hidden Relic Altar so it's never buried in walls/ocean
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

        // Himavat Alpine Peaks: snow-only steep mountains, glacial valleys, tall pines, waterfalls, & NO roads (undefined paths!)
        if (isAlpineRealm && wfPad) {
          const wfIdx = (ly + 1) * 18 + (lx + 1);
          if (wfPad[wfIdx]) {
            tiles[idx] = TileType.Waterfall;
            lights.push({
              x: wx + 0.5,
              y: wy + 0.5,
              radius: 8.5,
              r: 170,
              g: 232,
              b: 255,
              intensity: 0.9,
              flicker: 0.14,
            });
            continue;
          }

          const elev = elevations[idx];
          const nearWaterfall =
            wfPad[wfIdx - 18] === 1 ||
            wfPad[wfIdx + 18] === 1 ||
            wfPad[wfIdx - 1] === 1 ||
            wfPad[wfIdx + 1] === 1;

          // Glacial river streams & waterfall plunge pools along deep valley floors
          if (elev <= 0.05) {
            const valleyStreamNoise = fbm2D(wx * 0.022, wy * 0.022, this.seed + 419, 3);
            const inStream = Math.abs(valleyStreamNoise - 0.5) < 0.018;
            if (nearWaterfall || inStream) {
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

  public isWalkable(wx: number, wy: number): boolean {
    return isTileWalkable(this.getTile(wx, wy));
  }

  public isPlayerTraversable(wx: number, wy: number): boolean {
    return isTilePlayerTraversable(this.getTile(wx, wy));
  }

  public isWaterAt(wx: number, wy: number): boolean {
    return this.getTile(wx, wy) === TileType.Water;
  }

  public isOpaque(wx: number, wy: number): boolean {
    return isTileOpaque(this.getTile(wx, wy));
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
