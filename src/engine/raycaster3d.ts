import { BattleDecalSystem } from './battleEffects';
import { CrocodileEntity } from './crocodiles';
import { getEnemySpriteScale, sampleEnemySpriteCell } from './enemySprites3d';
import { getAmbientLight } from './lighting';
import {
  MonumentPoint,
  computeMonumentSacredGlowColor,
  findMonumentContaining,
  isPointInsideMonumentInterior,
  sample3DMonumentCell,
  sample3DMonumentInteriorCenterpiece,
  sampleMonumentCeilingCell,
  sampleMonumentFloorCell,
  sampleMonumentWallTexture,
} from './monuments';
import {
  BushDisturbance,
  FUJI_TREE_SPECS,
  FujiTreeWeatherStyle,
  bushTileKey,
  getFujiAltitudeAtmosphere,
  getFujiTreeSizeTier,
  getFujiTreeWeatherStyle,
} from './fujiWorld';
import { computeGuidewayPathPoints } from './guideway';
import { TargetMarkerSnapshot } from './progression';
import { PortalPoint, REALMS, RealmId, RealmVisualTheme, RelicAltarPoint, SWORDS, SwordId } from './realms';
import {
  ElementalTrailProfile,
  pickTrailCharCode,
  resolveElementalTrailProfile,
  sampleTrailRgb,
} from './swordTrails';
import { AsciiTerminalBuffer } from './terminalBuffer';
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
import { sampleThemedWallTexture } from './wallTextures3d';
import { SeasonType, WeatherType, getWeatherModifiers, hasNearbySakuraTree } from './weather';
import { WILDLIFE_SPECS, sample3DWildlifeCell } from './wildlife';
import { CANYON_RIM_Z, ProceduralWorld } from './world';

export const RAY_MAX_DIST = 26;
export const FOV_RAD = 1.12; // ~64 degrees classic Wolfenstein 3D perspective

export interface RayHitResult {
  hit: boolean;
  perpDist: number;
  wallX: number; // [0, 1) horizontal texture coordinate along wall face
  side: 0 | 1; // 0 = X-axis (East/West face), 1 = Y-axis (North/South face)
  tile: TileType;
  mapX: number;
  mapY: number;
}

export function isRaycastWallTile(tile: TileType): boolean {
  return (
    tile === TileType.ShrineWall ||
    tile === TileType.RockWall ||
    tile === TileType.MonumentWall ||
    tile === TileType.Waterfall ||
    tile === TileType.GiantWaterfall ||
    tile === TileType.MazeWall ||
    tile === TileType.MazeShiftWall ||
    tile === TileType.MazeIllusionWall
  );
}

export function is3DPropTile(tile: TileType): boolean {
  return (
    tile === TileType.Bamboo ||
    tile === TileType.SakuraTree ||
    tile === TileType.TallPine ||
    tile === TileType.ToriiPillar ||
    tile === TileType.ToriiCore ||
    tile === TileType.Lantern ||
    tile === TileType.Brazier ||
    tile === TileType.Chest ||
    tile === TileType.Portal ||
    tile === TileType.RelicAltar ||
    tile === TileType.MonumentArch ||
    tile === TileType.RedHoodoo ||
    tile === TileType.CanyonCheckpoint ||
    tile === TileType.SaguaroCactus ||
    tile === TileType.DesertFlora ||
    tile === TileType.WildflowerMeadow ||
    tile === TileType.EmeraldCanopyTree ||
    tile === TileType.ForestBush ||
    tile === TileType.FujiTree ||
    tile === TileType.SecretCave ||
    tile === TileType.MazeExitGate
  );
}

/**
 * Pure Wolfenstein 3D DDA (Digital Differential Analyzer) raycaster.
 * Returns exact perpendicular distance (preventing fisheye distortion),
 * wall face orientation (side 0 vs 1), and normalized UV hit coordinate.
 */
export function castWallRayDDA(
  originX: number,
  originY: number,
  rayDirX: number,
  rayDirY: number,
  getTile: (wx: number, wy: number) => TileType,
  maxDist = RAY_MAX_DIST
): RayHitResult {
  let mapX = Math.floor(originX);
  let mapY = Math.floor(originY);

  const deltaDistX = Math.abs(rayDirX) < 1e-6 ? 1e30 : Math.abs(1 / rayDirX);
  const deltaDistY = Math.abs(rayDirY) < 1e-6 ? 1e30 : Math.abs(1 / rayDirY);

  let stepX = 1;
  let stepY = 1;
  let sideDistX = 0;
  let sideDistY = 0;

  if (rayDirX < 0) {
    stepX = -1;
    sideDistX = (originX - mapX) * deltaDistX;
  } else {
    stepX = 1;
    sideDistX = (mapX + 1.0 - originX) * deltaDistX;
  }

  if (rayDirY < 0) {
    stepY = -1;
    sideDistY = (originY - mapY) * deltaDistY;
  } else {
    stepY = 1;
    sideDistY = (mapY + 1.0 - originY) * deltaDistY;
  }

  let side: 0 | 1 = 0;
  let perpDist = maxDist;
  let tile = TileType.Grass;

  for (let steps = 0; steps < 64; steps++) {
    if (sideDistX < sideDistY) {
      sideDistX += deltaDistX;
      mapX += stepX;
      side = 0;
    } else {
      sideDistY += deltaDistY;
      mapY += stepY;
      side = 1;
    }

    perpDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
    if (perpDist > maxDist) {
      return { hit: false, perpDist: maxDist, wallX: 0, side, tile: TileType.Grass, mapX, mapY };
    }

    tile = getTile(mapX, mapY);
    if (isRaycastWallTile(tile)) {
      let wallX = side === 0 ? originY + perpDist * rayDirY : originX + perpDist * rayDirX;
      wallX -= Math.floor(wallX);
      return {
        hit: true,
        perpDist: Math.max(0.08, perpDist),
        wallX,
        side,
        tile,
        mapX,
        mapY,
      };
    }
  }

  return { hit: false, perpDist: maxDist, wallX: 0, side, tile: TileType.Grass, mapX, mapY };
}

export interface TexelSample {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  bold: number;
}

/**
 * Procedural 3D Architectural Wall Textures delegated across all 10 realm themes
 * (Edo Shikkui, Indian Sandstone Gopuram, Warship Timber Hulls, Haunted Shoji, Ruins, Celestial).
 */
export function sampleWallTexture(
  tile: TileType,
  u: number,
  v: number,
  side: 0 | 1,
  theme: RealmVisualTheme = 'edo',
  tSec = 0
): TexelSample {
  return sampleThemedWallTexture(tile, u, v, side, theme, tSec);
}

interface Renderable3DObject {
  kind: 'prop' | 'enemy' | 'projectile' | 'crocodile' | 'monument' | 'wildlife';
  x: number;
  y: number;
  distSq: number;
  tile?: TileType;
  shrineAttuned?: boolean;
  portal?: PortalPoint;
  relic?: RelicAltarPoint;
  monument?: MonumentPoint;
  enemy?: EnemyEntity;
  crocodile?: CrocodileEntity;
  wildlife?: WildlifeEntity;
  projectile?: Projectile;
  variant: number;
}

export interface FirstPersonViewState {
  camX: number;
  camY: number;
  camAngle: number;
  headBobOffset: number; // in fraction of viewport height
  timeOfDay: number;
  elapsedSec: number;
  stance: ElementType;
  slashProgress: number; // 0 = idle, (0..1] = active katana slash animation
  slashComboStep: number;
  skillFlash: number; // (0..1] elemental screen-space energy burst
  burstFlash: number;
  playerHitFlash: number;
  showKatana: boolean;
  lightingFast: boolean;
  inWater?: boolean;
  /** 0 = inactive, (0..1] = full-screen open-mouth crocodile vaulting over player */
  crocLeapOverlayProgress?: number;
  /** Dynamic weather & seasonal cycle state */
  weather?: WeatherType;
  weatherIntensity?: number;
  lightningFlash?: number;
  season?: SeasonType;
  snowBuildup?: number;
  /** [0..1] proximity intensity to nearby cherry blossom trees (0 = outside radius, no blossoms) */
  sakuraProximity?: number;
  /** Armory gear visuals */
  equippedSword?: SwordId;
  shieldActive?: boolean;
  shieldBlockFlash?: number;
  portalWarpFlash?: number;
  hitSparkTimer?: number;
  /** New Samurai Fighting Skills */
  parryActive?: boolean;
  parryFlash?: number;
  riposteReady?: boolean;
  cycloneFlash?: number;
  plungeFlash?: number;
  verticalLiftOffset?: number;
  playerElevationZ?: number;
  canyonRainFill?: number;
  waterRipples?: readonly WaterRipple[];
  cactusSpikeFlash?: number;
  submerged?: boolean;
  submergedWaterZ?: number;
  oxygenRatio?: number;
  unlockedRealms?: readonly RealmId[];
  portalsOpen?: boolean;
  secretCaveUnlocked?: boolean;
  valleyDeath?: ValleyDeathAnimState | null;
  summitViewpoint?: boolean;
  bushDisturbances?: ReadonlyMap<number, BushDisturbance>;
  flashbangScreenFlash?: number;
  flashbangRevealTimer?: number;
  /** Active mission target for in-world golden guideway trail (null in blind maze or when disabled) */
  guidewayTarget?: TargetMarkerSnapshot | null;
}

/**
 * Full Wolfenstein 3D First-Person Micro-ASCII Renderer.
 * Renders:
 * 1) Rotating 3D skybox with Mt. Fuji silhouette, moon/sun, clouds, and starfield
 * 2) Perspective-correct textured floor & rippling water
 * 3) DDA raycasted Edo castle walls & basalt cliff walls with dynamic lights & distance fog
 * 4) Z-buffered 3D structural Japanese objects (multi-stalk bamboo, sakura trees, torii gates,
 *    stone lanterns, fire braziers, chests), 4 samurai enemy archetypes, and leaping river crocodiles
 * 5) Z-buffered 3D weather petals, sparks, water spray, and floating effects
 * 6) Animated 1st-person Samurai Katana viewmodel, slash arcs, and open-jaw crocodile lunge overlay
 */
export class WolfensteinAsciiRenderer {
  private zBuffer = new Float32Array(320);
  private wallTopBuffer = new Int16Array(320);
  private alpineCellZBuffer = new Float32Array(0);
  private useAlpineCellZ = false;
  private readonly objectsScratch: Renderable3DObject[] = [];
  private lastGuidewayState: {
    camX: number;
    camY: number;
    dirX: number;
    dirY: number;
    planeX: number;
    planeY: number;
    horizonNorm: number;
    isHeightfield3D: boolean;
    alpineEyeZ: number;
    alpineElevScaleNorm: number;
    cols: number;
  } | null = null;
  private readonly activeRipplesScratch: Array<{ x: number; y: number; r1: number; r2: number; alpha: number }> =
    Array.from({ length: 8 }, () => ({ x: 0, y: 0, r1: 0, r2: 0, alpha: 0 }));

  public render(
    terminal: AsciiTerminalBuffer,
    world: ProceduralWorld,
    view: FirstPersonViewState,
    lights: readonly LightSource[],
    enemies: readonly EnemyEntity[],
    projectiles: readonly Projectile[],
    pActive: Uint8Array,
    pX: Float32Array,
    pY: Float32Array,
    pAge: Float32Array,
    pLife: Float32Array,
    pChar: Uint8Array,
    pR: Uint8Array,
    pG: Uint8Array,
    pB: Uint8Array,
    particleCount: number,
    crocodiles: readonly CrocodileEntity[] = [],
    pZ?: Float32Array,
    battleDecals?: BattleDecalSystem,
    pGlow?: Uint8Array,
    wildlife: readonly WildlifeEntity[] = []
  ): void {
    const cols = terminal.cols;
    const rows = terminal.rows;
    if (this.zBuffer.length < cols) {
      this.zBuffer = new Float32Array(cols);
    }
    if (this.wallTopBuffer.length < cols) {
      this.wallTopBuffer = new Int16Array(cols);
    }
    this.wallTopBuffer.fill(rows);
    this.zBuffer.fill(999);

    const dirX = Math.cos(view.camAngle);
    const dirY = Math.sin(view.camAngle);
    // Camera plane perpendicular to dir, length = tan(FOV / 2)
    const planeLen = Math.tan(FOV_RAD * 0.5);
    const planeX = -dirY * planeLen;
    const planeY = dirX * planeLen;

    const waterDip = view.inWater ? 0.042 : 0;
    const jumpLift = view.verticalLiftOffset ?? 0;
    let deathPitchShift = 0;
    if (view.valleyDeath) {
      const vd = view.valleyDeath;
      if (vd.kind === 'canyon-rock-fall') {
        const dropSpan = Math.max(0.5, vd.startZ - vd.floorZ);
        const fallProgress = Math.max(0, Math.min(1, (vd.startZ - vd.currentZ) / dropSpan));
        // Pitch camera smoothly downward in exact sync with currentZ falling into the deep rocky gorge
        deathPitchShift = -0.28 * Math.pow(fallProgress, 1.15);
        if (vd.age >= vd.impactTime) {
          const post = Math.min(1, (vd.age - vd.impactTime) / Math.max(0.1, vd.duration - vd.impactTime));
          const jolt = Math.exp(-post * 6.5) * Math.sin(post * 48) * 0.14;
          deathPitchShift = -0.26 + jolt;
        }
      } else {
        // Sanctuary deep valley violent water waves tossing & dragging the camera underwater
        const waveT = Math.min(1, vd.age / Math.max(0.1, vd.duration));
        deathPitchShift =
          Math.sin(vd.age * 11.5) * 0.095 * (1 - waveT * 0.35) +
          waveT * 0.16;
      }
    }
    const horizon = Math.max(
      4,
      Math.min(
        rows - 4,
        Math.floor(rows * (0.48 + waterDip + jumpLift + deathPitchShift) + view.headBobOffset * rows)
      )
    );
    const weather: WeatherType = view.weather ?? 'clear';
    const weatherIntensity = view.weatherIntensity ?? 0;
    const lightningFlash = view.lightningFlash ?? 0;
    const season: SeasonType = view.season ?? 'spring';
    const snowBuildup = Math.max(0, Math.min(1, view.snowBuildup ?? 0));
    const sakuraProximity = Math.max(0, Math.min(1, view.sakuraProximity ?? 0));
    const wm = getWeatherModifiers(weather, weatherIntensity, lightningFlash);
    const ambient = getAmbientLight(view.timeOfDay, weather, weatherIntensity, lightningFlash, season);
    const realmId = world.realmId;
    const realmDef = REALMS[realmId];
    const visualTheme: RealmVisualTheme = realmDef.visualTheme;
    const isAlpine3D = visualTheme === 'alpine';
    const isCanyon3D = visualTheme === 'canyon';
    const isSanctuary3D = visualTheme === 'sanctuary';
    const isFuji3D = visualTheme === 'fuji';
    const isValley3D = isCanyon3D || isSanctuary3D;
    const isHeightfield3D = isAlpine3D || isValley3D || isFuji3D;
    const alpinePlayerZ = isHeightfield3D ? (view.playerElevationZ ?? (isValley3D ? CANYON_RIM_Z : 0)) : 0;
    const fujiAtmo = isFuji3D ? getFujiAltitudeAtmosphere(alpinePlayerZ) : null;
    const isFujiWhiteout = !view.summitViewpoint && fujiAtmo?.zone === 'whiteout';
    const isFujiSummit = fujiAtmo?.zone === 'summit' || Boolean(view.summitViewpoint);
    const fujiTreeStyle = isFuji3D
      ? getFujiTreeWeatherStyle(weather, weatherIntensity, snowBuildup, season)
      : undefined;
    const isDenseFog3D = isFujiWhiteout || (weather === 'fog' && weatherIntensity > 0.04);
    const fogK3D = isFujiWhiteout
      ? Math.max(0.78, fujiAtmo?.fogIntensity ?? 0.88)
      : isDenseFog3D
        ? Math.max(0, Math.min(1, weatherIntensity))
        : 0;
    const alpineEyeZ = alpinePlayerZ + (isValley3D ? 0.82 : 0.72);
    const alpineElevScale = rows * (isValley3D ? 0.72 : 0.76);
    this.useAlpineCellZ = isHeightfield3D;
    if (isHeightfield3D) {
      const neededCells = cols * rows;
      if (this.alpineCellZBuffer.length < neededCells) {
        this.alpineCellZBuffer = new Float32Array(neededCells);
      }
      this.alpineCellZBuffer.fill(999, 0, neededCells);
    }
    const baseMaxDist = isDenseFog3D
      ? Math.max(13.8, RAY_MAX_DIST * (1 - 0.38 * fogK3D))
      : Math.max(9.5, RAY_MAX_DIST * wm.visibilityScale);
    // Cap 3D heightfield ray distance to the lazily streamed local chunk neighborhood so distant chunks are never force-generated
    const effectiveMaxDist = isFuji3D
      ? Math.min(24.0, fujiAtmo?.visibilityMaxDist ?? 22.0)
      : isAlpine3D
        ? Math.min(baseMaxDist, 16.5)
        : isValley3D
          ? Math.min(baseMaxDist, 20.5)
          : baseMaxDist;
    const compute3DFogFactor = (dist: number, maxDist: number, minFactor: number): number => {
      if (isFujiWhiteout) {
        const nearClear = 1.6;
        if (dist <= nearClear) return 1;
        const t = (dist - nearClear) / Math.max(1, maxDist * 0.56);
        return Math.max(0.02, Math.min(1, Math.exp(-t * t * 1.45)));
      }
      if (isDenseFog3D) {
        // Smooth volumetric mist falloff: keeps close foreground (0..2.2 tiles) crystal clear
        // while melting mid-to-far geometry gracefully into horizon haze without harsh cutoffs.
        const nearClear = 2.2;
        if (dist <= nearClear) return 1;
        const t = (dist - nearClear) / Math.max(1, maxDist * 0.68);
        const expAtten = Math.exp(-Math.pow(t, 1.48) * (0.65 + 0.72 * fogK3D));
        const linearCap = Math.max(0, 1 - dist / (maxDist * 1.12));
        return Math.max(minFactor, Math.min(1, expAtten * (0.35 + 0.65 * linearCap)));
      }
      return Math.max(minFactor, Math.min(1, 1 - dist / maxDist));
    };
    const tSec = view.elapsedSec;

    // Sky & fog colors derived smoothly from time of day + realm atmosphere + active weather
    const isNight = !isFujiSummit && (view.timeOfDay < 0.24 || view.timeOfDay > 0.83);
    const isDuskOrDawn = isFujiSummit || (view.timeOfDay >= 0.65 && view.timeOfDay <= 0.83) || (view.timeOfDay >= 0.24 && view.timeOfDay <= 0.37);

    let skyTopR = isNight ? 12 : isDuskOrDawn ? 34 : 52;
    let skyTopG = isNight ? 16 : isDuskOrDawn ? 24 : 98;
    let skyTopB = isNight ? 34 : isDuskOrDawn ? 52 : 158;

    let skyHorizR = isNight ? 28 : isDuskOrDawn ? 148 : 152;
    let skyHorizG = isNight ? 34 : isDuskOrDawn ? 74 : 186;
    let skyHorizB = isNight ? 58 : isDuskOrDawn ? 78 : 212;

    if (isFujiSummit) {
      // Crystal clear Mount Fuji 100F Summit Goraiko Golden Dawn panorama!
      skyTopR = 26;
      skyTopG = 42;
      skyTopB = 98;
      skyHorizR = 252;
      skyHorizG = 192;
      skyHorizB = 128;
    } else if (realmId !== 'sakura-edo') {
      const blend =
        visualTheme === 'india-temple' || visualTheme === 'india-divine' || visualTheme === 'celestial'
          ? 0.78
          : visualTheme === 'haunted' || visualTheme === 'shadow' || visualTheme === 'wreck'
            ? 0.76
            : 0.62;
      skyTopR = Math.round(skyTopR * (1 - blend) + realmDef.skyTopRgb[0] * blend);
      skyTopG = Math.round(skyTopG * (1 - blend) + realmDef.skyTopRgb[1] * blend);
      skyTopB = Math.round(skyTopB * (1 - blend) + realmDef.skyTopRgb[2] * blend);
      skyHorizR = Math.round(skyHorizR * (1 - blend) + realmDef.skyHorizRgb[0] * blend);
      skyHorizG = Math.round(skyHorizG * (1 - blend) + realmDef.skyHorizRgb[1] * blend);
      skyHorizB = Math.round(skyHorizB * (1 - blend) + realmDef.skyHorizRgb[2] * blend);
    }

    // Weather modifies sky dome tone & horizon atmospheric fog
    const wb = wm.fogBlend;
    let fogR: number;
    let fogG: number;
    let fogB: number;
    if (isFujiWhiteout) {
      // Blinding bright high-altitude mountain fog & snow whiteout!
      skyTopR = 204;
      skyTopG = 218;
      skyTopB = 234;
      skyHorizR = 228;
      skyHorizG = 238;
      skyHorizB = 248;
      fogR = 226;
      fogG = 236;
      fogB = 246;
    } else if (isDenseFog3D) {
      // Serene cool-slate Japanese mountain mist palette harmonized with the realm's time of day
      const mistTopR = isNight ? 34 : isDuskOrDawn ? 58 : 74;
      const mistTopG = isNight ? 46 : isDuskOrDawn ? 68 : 92;
      const mistTopB = isNight ? 60 : isDuskOrDawn ? 82 : 108;
      const mistHorizR = isNight ? 56 : isDuskOrDawn ? 96 : 112;
      const mistHorizG = isNight ? 70 : isDuskOrDawn ? 108 : 128;
      const mistHorizB = isNight ? 84 : isDuskOrDawn ? 120 : 142;

      skyTopR = skyTopR * (1 - fogK3D * 0.68) + mistTopR * (fogK3D * 0.68);
      skyTopG = skyTopG * (1 - fogK3D * 0.68) + mistTopG * (fogK3D * 0.68);
      skyTopB = skyTopB * (1 - fogK3D * 0.68) + mistTopB * (fogK3D * 0.68);
      skyHorizR = skyHorizR * (1 - fogK3D * 0.82) + mistHorizR * (fogK3D * 0.82);
      skyHorizG = skyHorizG * (1 - fogK3D * 0.82) + mistHorizG * (fogK3D * 0.82);
      skyHorizB = skyHorizB * (1 - fogK3D * 0.82) + mistHorizB * (fogK3D * 0.82);

      // Anchor 3D distance fog directly to skyHoriz so walls, floor, and sky melt seamlessly together
      fogR = Math.min(230, skyHorizR);
      fogG = Math.min(234, skyHorizG);
      fogB = Math.min(242, skyHorizB);
    } else {
      skyTopR = skyTopR * (1 - wb * 0.55) + wm.fogTintR * (wb * 0.55) + lightningFlash * 72;
      skyTopG = skyTopG * (1 - wb * 0.55) + wm.fogTintG * (wb * 0.55) + lightningFlash * 78;
      skyTopB = skyTopB * (1 - wb * 0.55) + wm.fogTintB * (wb * 0.55) + lightningFlash * 92;
      skyHorizR = skyHorizR * (1 - wb * 0.72) + wm.fogTintR * (wb * 0.72) + lightningFlash * 60;
      skyHorizG = skyHorizG * (1 - wb * 0.72) + wm.fogTintG * (wb * 0.72) + lightningFlash * 66;
      skyHorizB = skyHorizB * (1 - wb * 0.72) + wm.fogTintB * (wb * 0.72) + lightningFlash * 78;

      const baseFogR = skyHorizR * 0.65;
      const baseFogG = skyHorizG * 0.62;
      const baseFogB = skyHorizB * 0.68;
      fogR = Math.min(245, baseFogR * (1 - wb) + wm.fogTintR * wb + lightningFlash * 45);
      fogG = Math.min(245, baseFogG * (1 - wb) + wm.fogTintG * wb + lightningFlash * 50);
      fogB = Math.min(252, baseFogB * (1 - wb) + wm.fogTintB * wb + lightningFlash * 62);
    }

    // ------------------------------------------------------------------
    // PASS 1: 3D Rotating Skybox (Mt. Fuji / Indian Temple Shikhara / Ghost Warships / Celestial Spire)
    // ------------------------------------------------------------------
    const fujiAngle = -0.35;
    const sunAngle = isFujiSummit ? 0.32 : -0.15;
    const isIndiaSky = visualTheme === 'india-temple' || visualTheme === 'india-divine';
    const isSeaSky = visualTheme === 'sea' || visualTheme === 'wreck';
    const isHauntedSky = visualTheme === 'haunted' || visualTheme === 'shadow';
    const isCelestialSky = visualTheme === 'celestial';
    const isAlpineSky = visualTheme === 'alpine';
    const isCanyonSky = visualTheme === 'canyon';
    const isSanctuarySky = visualTheme === 'sanctuary';
    const isFujiSky = visualTheme === 'fuji';

    for (let col = 0; col < cols; col++) {
      const camNorm = (2 * col) / cols - 1;
      const rayAngle = Math.atan2(dirY + planeY * camNorm, dirX + planeX * camNorm);

      let dFuji = rayAngle - fujiAngle;
      while (dFuji > Math.PI) dFuji -= Math.PI * 2;
      while (dFuji < -Math.PI) dFuji += Math.PI * 2;

      let dSun = rayAngle - sunAngle;
      while (dSun > Math.PI) dSun -= Math.PI * 2;
      while (dSun < -Math.PI) dSun += Math.PI * 2;

      // Realm-specific distant monument / mountain range silhouette!
      let fujiHeight = 0;
      let canyonArchHoleTop = -1;
      let canyonArchHoleBot = -1;
      if (isFujiSky) {
        // Real climbable 100-storey Mount Fuji is rendered by the heightfield; never paint a fake 2D mountain backdrop
        fujiHeight = 0;
      } else if (isAlpineSky) {
        // Towering snow-covered Himalayan mountain peaks encircling the valley
        const p1 = Math.pow(Math.max(0, Math.cos(rayAngle * 2.0 + 0.35)), 1.45);
        const p2 = Math.pow(Math.max(0, Math.sin(rayAngle * 3.5 - 0.7)), 1.6) * 0.78;
        const p3 = Math.max(0, Math.cos(rayAngle * 7.0 + 1.1)) * 0.24;
        fujiHeight = Math.min(0.40, (p1 * 0.32 + p2 * 0.24 + p3 * 0.14)) * rows;
      } else if (isSanctuarySky) {
        // Lush Emerald Blossom Sanctuary towering jade mountain cliffs with distant sunlit waterfall ribbons!
        const p1 = Math.pow(Math.max(0, Math.cos(rayAngle * 2.5 + 0.6)), 1.35);
        const p2 = Math.pow(Math.max(0, Math.sin(rayAngle * 4.0 - 0.5)), 1.5) * 0.76;
        const p3 = Math.max(0, Math.cos(rayAngle * 8.5 + 1.4)) * 0.22;
        fujiHeight = Math.min(0.36, p1 * 0.26 + p2 * 0.22 + p3 * 0.14) * rows;
      } else if (isCanyonSky) {
        // Dramatic USA Red Valley flat-topped mesas, Bryce hoodoo buttes & distant Rainbow Bridge arch!
        const mesaWave = Math.sin(rayAngle * 3.0 + 0.4) * 0.5 + Math.cos(rayAngle * 5.0 - 0.8) * 0.35;
        const flatMesa = Math.max(0, Math.min(1, Math.floor((mesaWave + 0.65) * 4) / 4));
        const butteSpire = Math.pow(Math.max(0, Math.sin(rayAngle * 9.0 + 1.2)), 4) * 0.32;
        fujiHeight = Math.min(0.32, flatMesa * 0.22 + butteSpire * 0.16) * rows;
        // Iconic Rainbow Bridge sandstone arch silhouette on the distant north-east horizon
        const archDelta = Math.abs(dFuji);
        if (archDelta < 0.26) {
          const archCurve = Math.cos((archDelta / 0.26) * Math.PI * 0.5);
          fujiHeight = Math.max(fujiHeight, archCurve * rows * 0.27);
          if (archDelta < 0.17) {
            const innerCurve = Math.cos((archDelta / 0.17) * Math.PI * 0.5);
            canyonArchHoleTop = horizon - Math.floor(innerCurve * rows * 0.19);
            canyonArchHoleBot = horizon - 1;
          }
        }
      } else if (isIndiaSky) {
        // Stepped Sacred Temple Shikhara / Kailash Himalayan Spire!
        const shikharaCore = Math.max(0, 1 - Math.abs(dFuji) * 2.8);
        const tiered = Math.floor(Math.pow(shikharaCore, 1.35) * 6) / 6;
        fujiHeight = tiered * rows * 0.28;
      } else if (isSeaSky) {
        // Distant Ghost Warship Galleon sails on the horizon!
        const shipA = Math.abs(Math.sin(rayAngle * 2.5 + 0.6));
        const sailPeak = shipA > 0.84 ? (shipA - 0.84) * 5.2 : 0;
        fujiHeight = sailPeak * rows * 0.19;
      } else {
        const fujiPeak = Math.max(0, 1 - Math.abs(dFuji) * 2.15);
        fujiHeight = Math.pow(fujiPeak, 1.55) * rows * 0.24;
      }

      const ridgeHeight = isFujiSky
        ? 0
        : isAlpineSky
        ? (Math.abs(Math.sin(rayAngle * 4.2 + 0.5)) * 0.55 +
            Math.abs(Math.cos(rayAngle * 9.5 - 0.4)) * 0.32 +
            0.35) *
          rows *
          0.16
        : isSanctuarySky
          ? (Math.abs(Math.sin(rayAngle * 3.8 + 0.4)) * 0.48 +
              Math.abs(Math.cos(rayAngle * 8.2 - 0.6)) * 0.28 +
              0.34) *
            rows *
            0.14
          : isCanyonSky
            ? (Math.abs(Math.sin(rayAngle * 4.8 + 0.3)) * 0.42 +
                Math.floor(Math.abs(Math.cos(rayAngle * 8.2)) * 3) * 0.16 +
                0.28) *
              rows *
              0.13
            : isSeaSky
              ? (Math.sin(rayAngle * 8 + tSec * 0.5) * 0.2 + 0.35) * rows * 0.03
              : (Math.sin(rayAngle * 5.0) * 0.45 +
                  Math.sin(rayAngle * 11.3 + 1.2) * 0.28 +
                  Math.cos(rayAngle * 19.0) * 0.12 +
                  0.95) *
                rows *
                0.075;

      const fujiTopRow = horizon - Math.floor(fujiHeight);
      const ridgeTopRow = horizon - Math.floor(ridgeHeight);
      const fujiSnowLine = isAlpineSky
        ? horizon - 1
        : fujiTopRow + Math.floor(fujiHeight * 0.34);

      for (let row = 0; row < horizon; row++) {
        const skyT = row / Math.max(1, horizon);

        // Distant ridge / sea swell line (veiled softly in 3D dense fog for true aerial perspective)
        const inArchWindow =
          isCanyonSky && canyonArchHoleTop >= 0 && row >= canyonArchHoleTop && row <= canyonArchHoleBot;
        if (!inArchWindow && row >= ridgeTopRow && row < horizon) {
          const depthT = (row - ridgeTopRow) / Math.max(1, horizon - ridgeTopRow);
          let rr = (isNight ? 20 : isDuskOrDawn ? 48 : 44) * (1 - depthT * 0.25);
          let rg = (isNight ? 24 : isDuskOrDawn ? 36 : 62) * (1 - depthT * 0.25);
          let rb = (isNight ? 42 : isDuskOrDawn ? 52 : 76) * (1 - depthT * 0.25);
          if (isAlpineSky) {
            // Steep snow-blanketed Himalayan foothills & glacier valleys
            const snowCrest = depthT < 0.48;
            rr = (snowCrest ? 188 : 112) * (1 - depthT * 0.18);
            rg = (snowCrest ? 208 : 138) * (1 - depthT * 0.18);
            rb = (snowCrest ? 228 : 168) * (1 - depthT * 0.18);
          } else if (isSanctuarySky) {
            // Sunlit emerald-jade foothills & misty blossom valleys (never dark charcoal!)
            const distantFall = Math.abs(Math.sin(rayAngle * 7.5 + 0.85)) > 0.945 && depthT > 0.12;
            if (distantFall) {
              rr = 112;
              rg = 212;
              rb = 224;
            } else {
              const mistFade = depthT * 0.32;
              rr = 48 * (1 - mistFade) + 84 * mistFade;
              rg = 134 * (1 - mistFade) + 174 * mistFade;
              rb = 92 * (1 - mistFade) + 148 * mistFade;
            }
          } else if (isCanyonSky) {
            // Stratified Red Valley & Bryce Canyon crimson/terracotta/ochre distant ridges!
            const band = Math.floor(depthT * 4);
            rr = band === 0 ? 196 : band === 1 ? 156 : band === 2 ? 178 : 132;
            rg = band === 0 ? 96 : band === 1 ? 56 : band === 2 ? 108 : 54;
            rb = band === 0 ? 62 : band === 1 ? 52 : band === 2 ? 78 : 44;
          } else if (isIndiaSky) {
            rr = 112 * (1 - depthT * 0.25);
            rg = 64 * (1 - depthT * 0.25);
            rb = 38 * (1 - depthT * 0.25);
          } else if (isSeaSky) {
            rr = 18; rg = 46; rb = 72;
          } else if (isHauntedSky) {
            rr = 18; rg = 32; rb = 36;
          } else if (isCelestialSky) {
            rr = 136; rg = 128; rb = 164;
          }
          let rFr = isSanctuarySky ? Math.min(248, rr + 48) : rr + 24;
          let rFg = isSanctuarySky ? Math.min(252, rg + 52) : rg + 26;
          let rFb = isSanctuarySky ? Math.min(255, rb + 36) : rb + 32;
          let ch = isSeaSky
            ? 126
            : isSanctuarySky
              ? Math.abs(Math.sin(rayAngle * 7.5 + 0.85)) > 0.945 && depthT > 0.12
                ? 124
                : depthT < 0.24
                  ? 94
                  : depthT < 0.62
                    ? 34
                    : 58
              : isCanyonSky
                ? depthT < 0.24
                  ? 61
                  : depthT < 0.62
                    ? 58
                    : 46
                : isAlpineSky
                  ? depthT < 0.22
                    ? 94
                    : depthT < 0.55
                      ? 47
                      : 58
                  : depthT < 0.25
                    ? 94
                    : depthT < 0.65
                      ? 58
                      : 46;
          if (isDenseFog3D) {
            const veil = (0.62 + depthT * 0.28) * fogK3D;
            rr = rr * (1 - veil) + fogR * veil;
            rg = rg * (1 - veil) + fogG * veil;
            rb = rb * (1 - veil) + fogB * veil;
            rFr = rFr * (1 - veil) + (fogR + 10) * veil;
            rFg = rFg * (1 - veil) + (fogG + 12) * veil;
            rFb = rFb * (1 - veil) + (fogB + 14) * veil;
            if (depthT > 0.45 && fogK3D > 0.4) ch = 46;
          }
          terminal.setCell(col, row, ch, rFr, rFg, rFb, rr, rg, rb, 0);
          continue;
        }

        // Distant Landmark Silhouette (Mt. Fuji / Indian Shikhara / Ghost Galleon / Red Canyon Mesas & Arch / Sanctuary Emerald Peaks)
        if (!inArchWindow && fujiHeight > 2 && row >= fujiTopRow && row < horizon) {
          const fujiVertT = (row - fujiTopRow) / Math.max(1, horizon - fujiTopRow);
          let fCh = 58;
          let fFr = 0;
          let fFg = 0;
          let fFb = 0;
          let fBr = 0;
          let fBg = 0;
          let fBb = 0;
          let fBold = 0;
          if (isSanctuarySky) {
            // Sunlit distant emerald peaks draped in hanging foliage & pale-cyan 10-storey waterfalls!
            const farWf = Math.abs(Math.sin(rayAngle * 7.5 + 0.85)) > 0.945 && fujiVertT > 0.16;
            const sunlitCrest = row <= fujiTopRow + 2;
            if (farWf) {
              const flow = ((row - Math.floor(tSec * 8)) & 1) === 0;
              fCh = flow ? 124 : 58; // '|' ':'
              fFr = 216;
              fFg = 250;
              fFb = 255;
              fBr = 74;
              fBg = 182;
              fBb = 198;
              fBold = 1;
            } else {
              fCh = sunlitCrest ? 94 : fujiVertT < 0.55 ? 34 : 58; // '^' '"' ':'
              fFr = sunlitCrest ? 156 : 112;
              fFg = sunlitCrest ? 228 : 196;
              fFb = sunlitCrest ? 164 : 138;
              fBr = sunlitCrest ? 68 : 54;
              fBg = sunlitCrest ? 156 : 138;
              fBb = sunlitCrest ? 112 : 104;
              fBold = sunlitCrest ? 1 : 0;
            }
          } else if (isCanyonSky) {
            const strata = Math.floor(fujiVertT * 5);
            const sunlitTop = row <= fujiTopRow + 1;
            fCh = sunlitTop ? 61 : strata % 2 === 0 ? 35 : 58;
            fFr = sunlitTop ? 250 : strata === 1 ? 228 : strata === 3 ? 236 : 196;
            fFg = sunlitTop ? 156 : strata === 1 ? 102 : strata === 3 ? 172 : 76;
            fFb = sunlitTop ? 92 : strata === 1 ? 66 : strata === 3 ? 128 : 58;
            fBr = sunlitTop ? 176 : strata === 1 ? 132 : strata === 3 ? 152 : 108;
            fBg = sunlitTop ? 88 : strata === 1 ? 52 : strata === 3 ? 96 : 44;
            fBb = sunlitTop ? 48 : strata === 1 ? 38 : strata === 3 ? 72 : 38;
            fBold = sunlitTop ? 1 : 0;
          } else if (isIndiaSky) {
            const topGold = row <= fujiTopRow + 2;
            fCh = topGold ? 42 : row % 2 === 0 ? 61 : 35;
            fFr = topGold ? 255 : 228;
            fFg = topGold ? 236 : 162;
            fFb = topGold ? 112 : 78;
            fBr = topGold ? 182 : 118;
            fBg = topGold ? 126 : 68;
            fBb = topGold ? 34 : 32;
            fBold = topGold ? 1 : 0;
          } else if (isSeaSky) {
            const hull = row > horizon - 3;
            fCh = hull ? 61 : 47;
            fFr = hull ? 78 : 172;
            fFg = hull ? 56 : 196;
            fFb = hull ? 48 : 212;
            fBr = hull ? 34 : 42;
            fBg = hull ? 24 : 62;
            fBb = hull ? 22 : 78;
          } else if (row <= fujiSnowLine) {
            const snowGlow = isCelestialSky ? 1.15 : isDuskOrDawn ? 1.0 : isNight ? 0.68 : 1.05;
            fCh = row === fujiTopRow ? 94 : 47;
            fFr = 235 * snowGlow;
            fFg = (isDuskOrDawn ? 205 : 235) * snowGlow;
            fFb = (isDuskOrDawn ? 208 : 248) * snowGlow;
            fBr = 152 * snowGlow;
            fBg = (isDuskOrDawn ? 128 : 158) * snowGlow;
            fBb = 168 * snowGlow;
          } else {
            fCh = 58;
            fFr = isDuskOrDawn ? 92 : 68;
            fFg = isDuskOrDawn ? 68 : 82;
            fFb = isDuskOrDawn ? 96 : 112;
            fBr = isDuskOrDawn ? 54 : 38;
            fBg = isDuskOrDawn ? 42 : 48;
            fBb = isDuskOrDawn ? 64 : 72;
          }
          if (isDenseFog3D) {
            // Dreamy sumi-e ink-wash aerial perspective so Mt. Fuji dissolves gracefully into mist
            const veil = (0.64 + fujiVertT * 0.28) * fogK3D;
            fFr = fFr * (1 - veil) + (fogR + 12) * veil;
            fFg = fFg * (1 - veil) + (fogG + 14) * veil;
            fFb = fFb * (1 - veil) + (fogB + 16) * veil;
            fBr = fBr * (1 - veil) + fogR * veil;
            fBg = fBg * (1 - veil) + fogG * veil;
            fBb = fBb * (1 - veil) + fogB * veil;
            fBold = 0;
            if (fujiVertT > 0.55 && fogK3D > 0.45) fCh = 46;
          }
          terminal.setCell(col, row, fCh, fFr, fFg, fFb, fBr, fBg, fBb, fBold);
          continue;
        }

        // Sun / Sacred Surya Solar Halo / Spectral Moon (veiled/hidden behind heavy storm, snow, or dense fog clouds)
        const overcastCover = isFujiWhiteout
          ? 0.95
          : isFujiSummit
            ? 0
            : weather !== 'clear'
              ? Math.min(1, weatherIntensity * 1.15)
              : 0;
        const sunRow = Math.floor(horizon * (isFujiSummit ? 0.58 : isIndiaSky ? 0.30 : 0.34));
        const sunDist = Math.hypot(dSun * (cols / FOV_RAD) * 0.55, (row - sunRow) * 1.15);
        const sunRad = isFujiSummit ? 8.8 : isIndiaSky || isCelestialSky ? 7.6 : 5.2;
        if (sunDist < sunRad && overcastCover < 0.52) {
          const sunFade = 1 - overcastCover * 1.3;
          const core = sunDist < (isFujiSummit ? 4.6 : isIndiaSky ? 4.2 : 3.4);
          const sr = (isHauntedSky ? 132 : isIndiaSky || isFujiSummit ? 255 : isNight ? 240 : 255) * sunFade;
          const sg = (isHauntedSky ? 236 : isIndiaSky || isFujiSummit ? (core ? 242 : 178) : isNight ? 236 : isDuskOrDawn ? 148 : 246) * sunFade;
          const sb = (isHauntedSky ? 214 : isIndiaSky || isFujiSummit ? (core ? 132 : 52) : isNight ? 214 : isDuskOrDawn ? 98 : 196) * sunFade;
          terminal.setCell(
            col,
            row,
            core ? 64 : 42,
            sr,
            sg,
            sb,
            core ? sr * 0.82 : sr * 0.42,
            core ? sg * 0.82 : sg * 0.42,
            core ? sb * 0.82 : sb * 0.42,
            1
          );
          continue;
        }

        // Summit Goraiko Unkai Sea-of-Clouds belt floating along lower horizon below peak!
        if (isFujiSummit && row >= horizon - Math.floor(rows * 0.14)) {
          const cloudRoll = Math.sin(rayAngle * 6.5 + tSec * 0.12) * 0.5 + Math.cos(rayAngle * 13.0 - row * 0.4) * 0.5;
          const warm = 0.5 + 0.5 * cloudRoll;
          terminal.setCell(
            col,
            row,
            cloudRoll > 0.2 ? 126 : 61,
            255,
            Math.round(216 + warm * 28),
            Math.round(182 + warm * 46),
            Math.round(214 + warm * 26),
            Math.round(168 + warm * 42),
            Math.round(164 + warm * 38),
            cloudRoll > 0.35 ? 1 : 0
          );
          continue;
        }

        // Gradient micro-ASCII sky with drifting clouds, storm decks & stars
        let r = skyTopR + (skyHorizR - skyTopR) * skyT * skyT;
        let g = skyTopG + (skyHorizG - skyTopG) * skyT * skyT;
        let b = skyTopB + (skyHorizB - skyTopB) * skyT * skyT;
        let ch = 32;
        let fr = r + 18;
        let fg = g + 18;
        let fb = b + 22;

        // Soft animated cloud wisps (expand into rolling dark storm / snow / silky fog overcast decks)
        const cloudSpeed = weather === 'rain' ? 0.24 : weather === 'snow' ? 0.14 : 0.045;
        const cloudNoise =
          Math.sin(rayAngle * 4.5 + tSec * cloudSpeed + row * 0.22) *
          Math.cos(rayAngle * 9.2 - tSec * cloudSpeed * 0.7 + row * 0.14);
        const cloudThreshold = 0.52 - overcastCover * 0.78;
        if (weather === 'fog' && overcastCover > 0.25) {
          // Silky, low-contrast mist canopy without harsh '=' stripe bands
          const mistDrift =
            Math.sin(rayAngle * 2.8 + tSec * 0.055 + row * 0.09) * 0.5 +
            Math.cos(rayAngle * 5.6 - tSec * 0.038 + row * 0.15) * 0.5;
          const lift = mistDrift * 9 * fogK3D;
          r = Math.max(0, Math.min(240, r + lift));
          g = Math.max(0, Math.min(242, g + lift * 1.05));
          b = Math.max(0, Math.min(248, b + lift * 1.1));
          fr = Math.min(245, r + 15);
          fg = Math.min(247, g + 17);
          fb = Math.min(252, b + 19);
          // Delicate sparse mist texture only along gentle wave crests
          if (mistDrift > 0.52 && (col + row * 3) % 5 === 0) {
            ch = 126; // '~'
          } else if (mistDrift > 0.18 && (col * 3 + row) % 7 === 0) {
            ch = 46; // '.'
          } else {
            ch = 32; // clean smooth mist fill
          }
        } else if (skyT > (overcastCover > 0.35 ? 0.02 : 0.18) && skyT < (overcastCover > 0.35 ? 0.96 : 0.72) && cloudNoise > cloudThreshold) {
          const denseCloud = cloudNoise > cloudThreshold + 0.28;
          ch = denseCloud ? (weather === 'rain' ? 35 : 61) : 126; // '#' '=' or '~'
          if (weather === 'rain' && overcastCover > 0.25) {
            // Brooding slate-indigo storm clouds illuminated by lightning flashes
            r = Math.min(255, r * 0.65 + 24 + lightningFlash * 95);
            g = Math.min(255, g * 0.68 + 32 + lightningFlash * 102);
            b = Math.min(255, b * 0.76 + 46 + lightningFlash * 118);
            fr = Math.min(255, r + 34 + lightningFlash * 60);
            fg = Math.min(255, g + 42 + lightningFlash * 65);
            fb = Math.min(255, b + 58 + lightningFlash * 72);
          } else if (weather === 'snow' && overcastCover > 0.25) {
            r = Math.min(255, r * 0.55 + 88);
            g = Math.min(255, g * 0.55 + 102);
            b = Math.min(255, b * 0.55 + 122);
            fr = Math.min(255, r + 52);
            fg = Math.min(255, g + 56);
            fb = Math.min(255, b + 64);
          } else {
            fr = Math.min(255, r + (isDuskOrDawn ? 85 : 58));
            fg = Math.min(255, g + (isDuskOrDawn ? 48 : 54));
            fb = Math.min(255, b + (isDuskOrDawn ? 46 : 62));
            r += 16;
            g += 12;
            b += 16;
          }
        } else if (overcastCover < 0.35 && (isNight || isDuskOrDawn) && skyT < 0.55) {
          // Crisp starfield twinkling (hidden under storm/fog overcast)
          const starHash = ((Math.floor((rayAngle + 4) * 58) * 73856093) ^ (row * 19349663)) >>> 0;
          if ((starHash & 255) === 17) {
            ch = (starHash & 512) ? 42 : 46; // '*' or '.'
            fr = 242;
            fg = 236;
            fb = 220;
          }
        } else if ((col + row) % 4 === 0 && skyT > 0.65) {
          ch = 46; // '.' fine horizon atmospheric grain
        }

        terminal.setCell(col, row, ch, fr, fg, fb, r, g, b, 0);
      }
    }

    // ------------------------------------------------------------------
    // PASS 2 & PASS 3: Either Fast 3D Alpine Multi-Tier Step-Cliff DDA
    // OR Standard Perspective Floor + Vaulted Ceiling + Raycasted Walls
    // ------------------------------------------------------------------
    const rayDirX0 = dirX - planeX;
    const rayDirY0 = dirY - planeY;
    const rayDirX1 = dirX + planeX;
    const rayDirY1 = dirY + planeY;
    const posZ = rows * 0.52;

    if (isHeightfield3D) {
      // Unified front-to-back 3D Heightfield DDA for BOTH Himavat Alpine Peaks AND Red Canyon Abyss:
      // - Zero per-cell fbm2D calls (reads O(1) cached chunk elevations)
      // - Never loads distant chunks (uses getTileIfLoaded / getTerrainElevationIfLoaded)
      // - Renders crisp vertical step faces, overhanging rims, deep red-rock abyss gorges with
      //   turquoise canyon rivers far below, crimson suspension bridges, and glowing '^' jump-point markers!
      const startMapX = Math.floor(view.camX);
      const startMapY = Math.floor(view.camY);
      const startTile =
        world.getTileIfLoaded(startMapX, startMapY) ??
        (isCanyon3D
          ? TileType.RedRockSlope
          : isSanctuary3D || isFuji3D
            ? TileType.Grass
            : TileType.SnowSlope);
      const startElev = world.getTerrainElevationIfLoaded(startMapX, startMapY) ?? alpinePlayerZ;
      const canyonRainFill = isValley3D ? (view.canyonRainFill ?? 0) : 0;
      const camWaterZ =
        isValley3D && canyonRainFill > 0.015
          ? world.getCanyonRainWaterLevel(startMapX, startMapY, canyonRainFill)
          : null;
      const effectiveWaterCeilingZ = camWaterZ ?? view.submergedWaterZ ?? null;
      const cameraUnderwater =
        isValley3D &&
        effectiveWaterCeilingZ !== null &&
        (Boolean(view.submerged) || alpineEyeZ < effectiveWaterCeilingZ - 0.02);

      // Filter nearby active player water ripples once per frame into pooled scratch buffer
      const activeRipples = this.activeRipplesScratch;
      let activeRippleCount = 0;
      if (isValley3D && !cameraUnderwater && view.waterRipples && view.waterRipples.length > 0) {
        const wRipples = view.waterRipples;
        for (let ri = 0; ri < wRipples.length && activeRippleCount < 8; ri++) {
          const rp = wRipples[ri];
          const rdx = rp.x - view.camX;
          const rdy = rp.y - view.camY;
          if (rdx * rdx + rdy * rdy > 400) continue;
          const prog = Math.max(0, Math.min(1, rp.age / Math.max(0.01, rp.maxAge)));
          const alpha = (1 - prog) * (rp.strong ? 1.0 : 0.78);
          if (alpha <= 0.06) continue;
          const r1 = 0.25 + Math.pow(prog, 0.68) * rp.maxRadius;
          const dst = activeRipples[activeRippleCount++];
          dst.x = rp.x;
          dst.y = rp.y;
          dst.r1 = r1;
          dst.r2 = r1 * 0.62;
          dst.alpha = alpha;
        }
      }

      // If camera is submerged underwater, replace the upper desert sky with a clean sunlit underwater dome
      // and switch distance haze to tranquil cerulean-teal water fog so navigation stays crystal-clear!
      const hfFogR = cameraUnderwater ? 14 : fogR;
      const hfFogG = cameraUnderwater ? 78 : fogG;
      const hfFogB = cameraUnderwater ? 104 : fogB;
      const hfMaxDist = cameraUnderwater ? Math.min(effectiveMaxDist, 16) : effectiveMaxDist;

      if (cameraUnderwater) {
        for (let row = 0; row < rows; row++) {
          const depthT = row / Math.max(1, rows - 1);
          const upBright = Math.max(0, 1 - depthT * 1.45);
          const baseBr = Math.round(12 + upBright * 26);
          const baseBg = Math.round(64 + upBright * 88);
          const baseBb = Math.round(88 + upBright * 96);
          for (let col = 0; col < cols; col++) {
            const caustic =
              Math.sin(col * 0.14 + tSec * 2.4 + Math.sin(row * 0.18 - tSec * 1.3)) * 0.5 + 0.5;
            const isSunBand = row < horizon && caustic > 0.76;
            const ch = isSunBand ? (caustic > 0.88 ? 126 : 45) : (col + row) % 7 === 0 ? 46 : 32; // '~' '-' '.' ' '
            const fr = isSunBand ? 146 + upBright * 76 : 64 + upBright * 54;
            const fg = isSunBand ? 228 + upBright * 24 : 168 + upBright * 52;
            const fb = isSunBand ? 248 : 204 + upBright * 42;
            terminal.setCell(col, row, ch, fr, fg, fb, baseBr, baseBg, baseBb, 0);
          }
        }
      }

      const pulse = 0.84 + 0.16 * Math.sin(tSec * 4.8);
      const ambR = isCanyon3D ? Math.max(0.84, ambient.r) : isSanctuary3D ? Math.max(0.78, ambient.r) : Math.max(0.68, ambient.r);
      const ambG = isCanyon3D ? Math.max(0.76, ambient.g) : isSanctuary3D ? Math.max(0.88, ambient.g) : Math.max(0.72, ambient.g);
      const ambB = isCanyon3D ? Math.max(0.72, ambient.b) : isSanctuary3D ? Math.max(0.82, ambient.b) : Math.max(0.78, ambient.b);

      for (let col = 0; col < cols; col++) {
        const camXNorm = (2 * col) / cols - 1;
        const rayDirX = dirX + planeX * camXNorm;
        const rayDirY = dirY + planeY * camXNorm;

        let mapX = startMapX;
        let mapY = startMapY;
        const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
        const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

        let stepX: number;
        let sideDistX: number;
        if (rayDirX < 0) {
          stepX = -1;
          sideDistX = (view.camX - mapX) * deltaDistX;
        } else {
          stepX = 1;
          sideDistX = (mapX + 1.0 - view.camX) * deltaDistX;
        }

        let stepY: number;
        let sideDistY: number;
        if (rayDirY < 0) {
          stepY = -1;
          sideDistY = (view.camY - mapY) * deltaDistY;
        } else {
          stepY = 1;
          sideDistY = (mapY + 1.0 - view.camY) * deltaDistY;
        }

        let prevTile = startTile;
        let prevElev = startElev;
        let prevMapX = startMapX;
        let prevMapY = startMapY;
        let prevDist = 0.14;
        let topDrawnRow = rows;
        let side: 0 | 1 = 0;
        const maxSteps = isFuji3D ? 40 : isValley3D ? 36 : 28;

        for (let step = 0; step < maxSteps; step++) {
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }

          const rawDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
          const reachedMax = rawDist >= hfMaxDist;
          const currDist = Math.max(prevDist + 0.01, Math.min(hfMaxDist, rawDist));

          // Peek next tile/elevation (non-loading O(1) lookup) so we can highlight drop-off lips cleanly
          const nextTile = reachedMax ? null : world.getTileIfLoaded(mapX, mapY);
          const nextElev =
            nextTile !== null ? (world.getTerrainElevationIfLoaded(mapX, mapY) ?? prevElev) : prevElev;

          // Rainwater pooling surface altitude inside valley gaps & gorges (strictly dry unless raining!)
          const isCanyonAbyssPlat = isCanyon3D && prevTile === TileType.CanyonAbyss;
          const abyssRainWaterZ =
            isCanyonAbyssPlat && canyonRainFill > 0.015
              ? world.getCanyonRainWaterLevel(prevMapX, prevMapY, canyonRainFill)
              : null;
          const rainWaterZ =
            isValley3D && canyonRainFill > 0.015 && !isCanyonAbyssPlat && prevTile !== TileType.Water
              ? world.getCanyonRainWaterLevel(prevMapX, prevMapY, canyonRainFill)
              : null;
          // When camera is submerged underwater, ALWAYS render the true submerged valley floor below us
          // instead of skipping it! Only paint top-down water surface when camera eye is above water.
          const isCanyonRainPool = !cameraUnderwater && rainWaterZ !== null && rainWaterZ < alpineEyeZ - 0.04;
          const isSubmergedFloor = cameraUnderwater && (rainWaterZ !== null || (effectiveWaterCeilingZ !== null && prevElev < effectiveWaterCeilingZ));
          const surfaceElev =
            abyssRainWaterZ !== null
              ? Math.max(prevElev, abyssRainWaterZ)
              : isCanyonRainPool && rainWaterZ !== null
                ? Math.max(prevElev, rainWaterZ)
                : prevElev;

          // 1) Paint horizontal snow/water/sandstone/sanctuary-meadow/rain-pool plateau surface across [prevDist..currDist]
          if (surfaceElev < alpineEyeZ - 0.02 && topDrawnRow > 0) {
            // Clamp dzEye gently near waterline when wading so perspective projection never stretches into messy bands
            const dzEye = isCanyonRainPool
              ? Math.max(0.16, alpineEyeZ - surfaceElev)
              : alpineEyeZ - surfaceElev;
            const platNearRaw = Math.floor(horizon + (dzEye * alpineElevScale) / prevDist);
            const platFarRaw = Math.floor(horizon + (dzEye * alpineElevScale) / currDist);
            const platNear = Math.min(topDrawnRow - 1, platNearRaw);
            const platFar = Math.max(0, platFarRaw);

            if (platNear >= platFar) {
              const altLift = Math.min(28, surfaceElev * 8.5);
              const isDropEdge = nextTile !== null && !isRaycastWallTile(nextTile) && nextElev < prevElev - 0.25;
              const isAbyssDropEdge = isCanyon3D && nextTile === TileType.CanyonAbyss;
              const isWaterPlat = prevTile === TileType.Water;
              const isCanyonBridgePlat = isValley3D && prevTile === TileType.Bridge;
              const isRoadPlat =
                prevTile === TileType.StoneRoad ||
                prevTile === TileType.StoneFloor ||
                prevTile === TileType.MonumentFloor ||
                prevTile === TileType.MonumentCore ||
                prevTile === TileType.MonumentArch;
              const waterDepth = isCanyonRainPool && rainWaterZ !== null ? Math.max(0.05, rainWaterZ - prevElev) : 0;
              const nextIsDryBank =
                isCanyonRainPool &&
                rainWaterZ !== null &&
                nextTile !== null &&
                nextElev >= rainWaterZ - 0.06;

              for (let row = platFar; row <= platNear; row++) {
                const denom = Math.max(0.35, row - horizon + 0.5);
                const rowDist = Math.min(currDist, Math.max(prevDist, (dzEye * alpineElevScale) / denom));
                const fogFactor = compute3DFogFactor(
                  rowDist,
                  hfMaxDist,
                  cameraUnderwater ? 0.14 : isCanyonAbyssPlat ? 0.14 : 0.06
                );

                const wxF = view.camX + rayDirX * rowDist;
                const wyF = view.camY + rayDirY * rowDist;
                const wxI = Math.floor(wxF);
                const wyI = Math.floor(wyF);
                const fx = wxF - wxI;
                const fy = wyF - wyI;

                let ch = 46; // '.'
                let fr = 224 + altLift;
                let fg = 238 + altLift;
                let fb = 255;
                let br = 128 + altLift * 1.45;
                let bg = 152 + altLift * 1.45;
                let bb = 186 + altLift * 1.3;
                let bold = 0;

                if (isCanyonAbyssPlat) {
                  // Deep Red Canyon gorge floor: 100% DRY cracked sandstone bedrock & boulders by default;
                  // shimmering rainwater pools in the bottom ONLY when raining (canyonRainFill > 0.015)!
                  const cellHash = (Math.imul(wxI, 374761393) ^ Math.imul(wyI, 668265263)) >>> 0;
                  const subHash = ((Math.floor(fx * 4) * 17 + Math.floor(fy * 4) * 31 + cellHash) >>> 0) % 19;
                  const hasRainInGorge = canyonRainFill > 0.015;
                  const ripple = hasRainInGorge
                    ? Math.sin(wxF * 3.8 + tSec * (3.2 + canyonRainFill * 2.4) + Math.cos(wyF * 2.9))
                    : 0;
                  const rainPoolSpan = hasRainInGorge ? Math.min(0.95, 0.24 + canyonRainFill * 0.72) : 0;
                  const inRainPool = hasRainInGorge && Math.abs(Math.sin((wxF + wyF) * 0.25)) < rainPoolSpan;

                  if (inRainPool) {
                    const foam = canyonRainFill > 0.18 && ripple > 0.58;
                    ch = foam ? 42 : ripple > 0.34 ? 126 : ripple < -0.34 ? 61 : 45; // '*' '~' '=' '-'
                    fr = foam ? 215 : ripple > 0.34 ? 118 : 54;
                    fg = foam ? 248 : ripple > 0.34 ? 236 : 188;
                    fb = foam ? 255 : ripple > 0.34 ? 232 : 204;
                    br = 14 + canyonRainFill * 14;
                    bg = 56 + canyonRainFill * 32;
                    bb = 72 + canyonRainFill * 38;
                    bold = ripple > 0.44 ? 1 : 0;
                  } else if (subHash === 0 || subHash === 1) {
                    // Jagged red canyon boulder outcrop on the dry valley floor
                    ch = subHash === 0 ? 94 : 35; // '^' '#'
                    fr = 214;
                    fg = 104;
                    fb = 62;
                    br = 74;
                    bg = 28;
                    bb = 20;
                    bold = 1;
                  } else if (subHash === 2) {
                    // Sun-bleached canyon pebble / bone fragment
                    ch = 111; // 'o'
                    fr = 224;
                    fg = 198;
                    fb = 166;
                    br = 54;
                    bg = 22;
                    bb = 18;
                    bold = 0;
                  } else if (subHash === 3 || subHash === 4) {
                    // Cracked dry terracotta canyon bed & rubble
                    ch = subHash === 3 ? 61 : 44; // '=' ','
                    fr = 168;
                    fg = 76;
                    fb = 48;
                    br = 56;
                    bg = 22;
                    bb = 16;
                    bold = 0;
                  } else {
                    // Shadowed deep ochre-rust canyon floor stone
                    ch = (subHash & 1) === 0 ? 58 : 46; // ':' '.'
                    fr = 128;
                    fg = 58;
                    fb = 38;
                    br = 42;
                    bg = 18;
                    bb = 14;
                    bold = 0;
                  }
                } else if (isCanyonRainPool) {
                  // Clean depth-shaded canyon rainwater surface with shoreline foam, smooth caustics & player entry ripples!
                  const depthNorm = Math.min(1, waterDepth / 3.4);
                  const waveA = Math.sin(wxF * 2.9 + tSec * 3.1 + Math.cos(wyF * 2.4 - tSec * 1.5));
                  const waveB = Math.sin((wxF - wyF) * 2.1 - tSec * 2.3);
                  const wave = (waveA + waveB) * 0.5;
                  const isShoreFoam =
                    (nextIsDryBank && row <= platFar + 1) ||
                    (waterDepth < 0.36 && wave > 0.15);

                  // Check expanding concentric player water ripples right on the 3D surface!
                  let playerRippleStrength = 0;
                  for (let ri = 0; ri < activeRippleCount; ri++) {
                    const rp = activeRipples[ri];
                    const dRip = Math.hypot(wxF - rp.x, wyF - rp.y);
                    const ringDiff1 = Math.abs(dRip - rp.r1);
                    const ringDiff2 = Math.abs(dRip - rp.r2);
                    if (ringDiff1 < 0.24) {
                      playerRippleStrength = Math.max(
                        playerRippleStrength,
                        rp.alpha * (1 - ringDiff1 / 0.24)
                      );
                    } else if (ringDiff2 < 0.17) {
                      playerRippleStrength = Math.max(
                        playerRippleStrength,
                        rp.alpha * 0.65 * (1 - ringDiff2 / 0.17)
                      );
                    }
                  }

                  const specular = wave > 0.62 && ((wxI * 7 + wyI * 13 + Math.floor(tSec * 2)) & 3) === 0;
                  if (playerRippleStrength > 0.24) {
                    // Bright crisp expanding concentric wave crest around player entry/movement!
                    ch = playerRippleStrength > 0.55 ? 126 : 45; // '~' '-'
                    fr = 216 + playerRippleStrength * 38;
                    fg = 246 + playerRippleStrength * 9;
                    fb = 255;
                    br = 34 + playerRippleStrength * 36;
                    bg = 128 + playerRippleStrength * 48;
                    bb = 166 + playerRippleStrength * 46;
                    bold = 1;
                  } else if (isShoreFoam) {
                    // Crisp soft shoreline foam meeting the warm red sandstone banks
                    ch = wave > 0.1 ? 126 : 45; // '~' '-'
                    fr = 204;
                    fg = 244;
                    fb = 252;
                    br = 46;
                    bg = 136;
                    bb = 158;
                    bold = 1;
                  } else {
                    // Rich cerulean-turquoise depth gradient with smooth caustic glints
                    ch = specular ? 126 : wave > 0.32 ? 126 : wave < -0.34 ? 61 : 45; // '~' '=' '-'
                    const shallow = 1 - depthNorm;
                    fr = (specular ? 210 : 88) + shallow * 44;
                    fg = (specular ? 244 : 186) + shallow * 34;
                    fb = (specular ? 255 : 222) + shallow * 22;
                    br = 16 + shallow * 28 + Math.max(0, wave * 12);
                    bg = 74 + shallow * 46 + Math.max(0, wave * 18);
                    bb = 108 + shallow * 38 + Math.max(0, wave * 20);
                    bold = specular ? 1 : 0;
                  }
                } else if (isCanyonBridgePlat) {
                  // Luxury Crimson & Gold Suspension Bridge deck planks, golden centerline inlay & gilded balustrades!
                  const railEdge = fx < 0.12 || fx > 0.88 || fy < 0.12 || fy > 0.88;
                  const goldInlay = Math.abs(fx - 0.5) < 0.08 || Math.abs(fy - 0.5) < 0.08;
                  const plankSeam = ((Math.floor(fx * 6) + Math.floor(fy * 6)) & 1) === 0;
                  if (railEdge && isAbyssDropEdge) {
                    ch = 124; // '|' gilded crimson balustrade post
                    fr = 254;
                    fg = 215;
                    fb = 112;
                    br = 152;
                    bg = 24;
                    bb = 24;
                    bold = 1;
                  } else if (goldInlay && plankSeam) {
                    ch = 61; // '=' brass centerline inlay
                    fr = 254;
                    fg = 214;
                    fb = 108;
                    br = 132;
                    bg = 36;
                    bb = 26;
                    bold = 1;
                  } else {
                    ch = plankSeam ? 61 : 35; // '=' '#'
                    fr = plankSeam ? 246 : 206;
                    fg = plankSeam ? 104 : 62;
                    fb = plankSeam ? 86 : 56;
                    br = plankSeam ? 118 : 88;
                    bg = plankSeam ? 24 : 18;
                    bb = plankSeam ? 24 : 20;
                    bold = plankSeam ? 1 : 0;
                  }
                } else if (isCanyon3D) {
                  // Bryce Canyon & Red Valley stratified terracotta/crimson/ochre sandstone plateau!
                  const tierBand = Math.abs(Math.round(prevElev / 0.6)) % 5;
                  const grain = ((Math.floor(fx * 4) * 11 + Math.floor(fy * 4) * 17 + wxI + wyI) % 13) === 0;
                  if (isAbyssDropEdge && row === platFar) {
                    // Warning bright sandstone rim lip overhanging the lethal deep chasm!
                    ch = 61; // '='
                    fr = 255;
                    fg = 216;
                    fb = 138;
                    br = 168;
                    bg = 62;
                    bb = 36;
                    bold = 1;
                  } else if (isDropEdge && row === platFar) {
                    ch = 126; // '~' sunlit sandstone terrace lip
                    fr = 252;
                    fg = 212;
                    fb = 148;
                    br = 164;
                    bg = 74;
                    bb = 42;
                    bold = 1;
                  } else {
                    ch = grain ? 58 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 46 : 44;
                    if (tierBand === 0) {
                      fr = 244; fg = 132; fb = 76; br = 142; bg = 58; bb = 32;
                    } else if (tierBand === 1) {
                      fr = 212; fg = 76; fb = 64; br = 114; bg = 34; bb = 30;
                    } else if (tierBand === 2) {
                      fr = 242; fg = 166; fb = 88; br = 148; bg = 76; bb = 36;
                    } else if (tierBand === 3) {
                      fr = 242; fg = 204; fb = 160; br = 152; bg = 104; bb = 72;
                    } else {
                      fr = 224; fg = 98; fb = 78; br = 126; bg = 46; bb = 36;
                    }
                  }
                  if (isSubmergedFloor) {
                    // Clean underwater caustic refraction over submerged canyon floor steps!
                    const uCaustic = Math.sin(wxF * 3.1 + tSec * 2.7 + Math.cos(wyF * 2.8)) * 0.5 + 0.5;
                    const cLift = uCaustic > 0.72 ? 26 : 0;
                    fr = fr * 0.42 + 28 + cLift;
                    fg = fg * 0.55 + 88 + cLift;
                    fb = fb * 0.65 + 114 + cLift;
                    br = br * 0.36 + 14;
                    bg = bg * 0.52 + 58 + cLift * 0.5;
                    bb = bb * 0.62 + 82 + cLift * 0.5;
                  }
                } else if (isSanctuary3D && isWaterPlat) {
                  // Crystal turquoise-aquamarine Sanctuary gorge river & valley spring pools!
                  const ripple = Math.sin(wxF * 3.9 + tSec * 3.2 + Math.cos(wyF * 3.1));
                  const sparkle = ripple > 0.68;
                  ch = sparkle ? 42 : ripple > 0.25 ? 126 : ripple < -0.35 ? 61 : 45;
                  fr = sparkle ? 236 : ripple > 0.25 ? 116 : 48;
                  fg = sparkle ? 255 : ripple > 0.25 ? 246 : 212;
                  fb = sparkle ? 255 : ripple > 0.25 ? 240 : 224;
                  br = 14;
                  bg = 86 + Math.max(0, ripple * 24);
                  bb = 104 + Math.max(0, ripple * 22);
                  bold = sparkle ? 1 : 0;
                } else if (isSanctuary3D) {
                  // Lush Emerald Blossom Sanctuary: vibrant multi-tone grass valleys & wildflower carpets!
                  const tierBand = Math.abs(Math.round(prevElev / 0.65)) % 4;
                  const petalSeed = ((wxI * 31 + wyI * 17 + Math.floor(fx * 3) * 7 + Math.floor(fy * 3) * 11) >>> 0);
                  const isBlossomSpot =
                    (prevTile === TileType.WildflowerMeadow || petalSeed % 11 === 0) &&
                    petalSeed % 4 === 0;
                  if (isDropEdge && row === platFar) {
                    ch = 126; // '~' sunlit mossy valley terrace rim
                    fr = 178; fg = 252; fb = 164;
                    br = 34; bg = 104; bb = 58;
                    bold = 1;
                  } else if (isBlossomSpot) {
                    const sp = petalSeed % 5;
                    ch = sp % 2 === 0 ? 42 : 111; // '*' 'o'
                    if (sp === 0) { fr = 255; fg = 122; fb = 146; }
                    else if (sp === 1) { fr = 254; fg = 224; fb = 72; }
                    else if (sp === 2) { fr = 216; fg = 152; fb = 255; }
                    else if (sp === 3) { fr = 96; fg = 214; fb = 255; }
                    else { fr = 255; fg = 164; fb = 214; }
                    br = 26; bg = 92; bb = 48;
                    bold = 1;
                  } else {
                    ch = ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 44 : 34; // ',' '"' grass tufts
                    if (tierBand === 0) {
                      fr = 98; fg = 214; fb = 112; br = 28; bg = 96; bb = 52;
                    } else if (tierBand === 1) {
                      fr = 76; fg = 196; fb = 104; br = 22; bg = 82; bb = 48;
                    } else if (tierBand === 2) {
                      fr = 124; fg = 224; fb = 102; br = 34; bg = 102; bb = 48;
                    } else {
                      fr = 84; fg = 204; fb = 126; br = 24; bg = 88; bb = 58;
                    }
                  }
                } else if (isFuji3D) {
                  // Mount Fuji Ancient Forest: glacial rivers, carved basalt stairways, mossy cedar floor, high alpine snowpack!
                  const stairEdge = prevTile === TileType.StoneRoad || prevTile === TileType.MonumentFloor;
                  if (isWaterPlat) {
                    const ripple = Math.sin(wxF * 4.1 + tSec * 3.4 + Math.cos(wyF * 2.9));
                    const sparkle = ripple > 0.65;
                    ch = sparkle ? 42 : ripple > 0.25 ? 126 : 45;
                    fr = sparkle ? 234 : 96;
                    fg = sparkle ? 255 : 226;
                    fb = 255;
                    br = 18;
                    bg = 86 + Math.max(0, ripple * 22);
                    bb = 118 + Math.max(0, ripple * 24);
                    bold = sparkle ? 1 : 0;
                  } else if (prevTile === TileType.Bridge) {
                    const plank = (Math.floor(fx * 5) + Math.floor(fy * 5)) & 1;
                    ch = plank ? 61 : 45;
                    fr = 224; fg = 176; fb = 118;
                    br = 112; bg = 74; bb = 42;
                  } else if (stairEdge) {
                    const cellHash = ((wxI * 37 + wyI * 19 + Math.floor(fx * 3) * 11 + Math.floor(fy * 3) * 7) >>> 0);
                    const mossEdge = (fx < 0.09 || fx > 0.91 || fy < 0.09 || fy > 0.91) && (cellHash % 3 === 0);
                    const flagstone = (cellHash % 5) === 0;
                    ch = mossEdge ? 44 : flagstone ? 45 : 46;
                    fr = mossEdge ? 82 : flagstone ? 156 : 138;
                    fg = mossEdge ? 142 : flagstone ? 160 : 144;
                    fb = mossEdge ? 92 : flagstone ? 164 : 148;
                    br = mossEdge ? 34 : 68;
                    bg = mossEdge ? 66 : 72;
                    bb = mossEdge ? 42 : 76;
                  } else if (prevTile === TileType.SnowSlope || prevElev >= 34) {
                    const sparkle = ((Math.floor(fx * 4) * 13 + Math.floor(fy * 4) * 19 + wxI + wyI) % 15) === 0;
                    ch = sparkle ? 42 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 126 : 46;
                    fr = sparkle ? 255 : 226;
                    fg = sparkle ? 255 : 238;
                    fb = 255;
                    br = 148;
                    bg = 176;
                    bb = 208;
                  } else {
                    // Lush ancient cedar forest mossy carpet & organic winter snow-dust patches
                    const cellH = ((wxI * 31 + wyI * 17 + Math.floor(fx * 4) * 13 + Math.floor(fy * 4) * 7) >>> 0);
                    const snowMix = Math.min(1, snowBuildup + (weather === 'snow' ? weatherIntensity * 0.65 : 0));
                    const isSnowPatch = snowMix > 0.14 && (cellH % 100) < snowMix * 78;
                    if (isSnowPatch) {
                      const glint = (cellH % 11) === 0;
                      ch = glint ? 42 : (cellH & 1) === 0 ? 46 : 44; // '*' '.' ','
                      fr = glint ? 250 : 216;
                      fg = glint ? 252 : 228;
                      fb = 244;
                      br = Math.round(22 + snowMix * 96);
                      bg = Math.round(68 + snowMix * 72);
                      bb = Math.round(36 + snowMix * 124);
                    } else {
                      const fern = (cellH % 7) === 0;
                      ch = fern ? 34 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 44 : 46;
                      fr = fern ? 112 : 72;
                      fg = fern ? 204 : 168;
                      fb = fern ? 94 : 84;
                      br = 22;
                      bg = 72;
                      bb = 36;
                    }
                  }
                } else if (isWaterPlat) {
                  const ripple = Math.sin(wxF * 4.5 + tSec * 3.8 + Math.sin(wyF * 3.2));
                  ch = ripple > 0.42 ? 126 : ripple < -0.42 ? 61 : 45;
                  fr = ripple > 0.42 ? 178 : 96;
                  fg = ripple > 0.42 ? 228 : 162;
                  fb = ripple > 0.42 ? 255 : 222;
                  br = 22;
                  bg = 52;
                  bb = 92;
                } else if (isRoadPlat) {
                  const seam = fx < 0.1 || fy < 0.1;
                  ch = seam ? 58 : ((wxI + wyI) & 1) === 0 ? 43 : 46;
                  fr = seam ? 116 : 196;
                  fg = seam ? 142 : 218;
                  fb = seam ? 172 : 242;
                  br = seam ? 54 : 94;
                  bg = seam ? 70 : 116;
                  bb = seam ? 94 : 146;
                } else if (isDropEdge && row === platFar) {
                  // Crisp bright sunlit snow cornice along plateau drop-off edges
                  ch = 126; // '~'
                  fr = 252;
                  fg = 254;
                  fb = 255;
                  br = 166;
                  bg = 196;
                  bb = 226;
                  bold = 1;
                } else {
                  // Altitude-tiered snow plateau: valley floor stays cool glacier blue-white while higher peaks gleam bright white!
                  const sparkle = ((Math.floor(fx * 4) * 13 + Math.floor(fy * 4) * 19 + wxI + wyI) % 15) === 0;
                  ch = sparkle ? 42 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 126 : 46;
                  fr = Math.min(255, (sparkle ? 255 : 212) + altLift * 1.35);
                  fg = Math.min(255, (sparkle ? 255 : 228) + altLift * 1.15);
                  fb = 255;
                  br = Math.min(228, 98 + altLift * 2.4);
                  bg = Math.min(240, 126 + altLift * 2.2);
                  bb = Math.min(252, 166 + altLift * 1.8);
                }

                const outFr = fr * ambR * fogFactor + hfFogR * (1 - fogFactor);
                const outFg = fg * ambG * fogFactor + hfFogG * (1 - fogFactor);
                const outFb = fb * ambB * fogFactor + hfFogB * (1 - fogFactor);
                const outBr = br * ambR * fogFactor + hfFogR * 0.78 * (1 - fogFactor);
                const outBg = bg * ambG * fogFactor + hfFogG * 0.78 * (1 - fogFactor);
                const outBb = bb * ambB * fogFactor + hfFogB * 0.78 * (1 - fogFactor);

                terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, bold);
                this.alpineCellZBuffer[row * cols + col] = rowDist;
              }
              topDrawnRow = Math.min(topDrawnRow, platFar);
            }
          }

          if (reachedMax || nextTile === null) {
            break;
          }

          // Compute exact horizontal wall coordinate u in [0..1]
          let wallX = side === 0 ? view.camY + currDist * rayDirY : view.camX + currDist * rayDirX;
          wallX -= Math.floor(wallX);

          // 2) Full-height walls (Structured 10-Storey GiantWaterfalls, Alpine Waterfalls, Flanking Cliff Walls, Secret Cave Cliff Face, Monuments)
          if (isRaycastWallTile(nextTile)) {
            const isMonWall = nextTile === TileType.MonumentWall;
            const isGiantWaterfall = nextTile === TileType.GiantWaterfall;
            const isWaterfallWall = nextTile === TileType.Waterfall || isGiantWaterfall;
            const wfSite =
              isWaterfallWall || nextTile === TileType.RockWall
                ? world.getWaterfallSiteAt(mapX, mapY)
                : null;
            const isCaveCliff =
              nextTile === TileType.RockWall &&
              isCanyon3D &&
              world.isCanyonSecretCaveWallAt(mapX, mapY);

            let wallBaseZ: number;
            let wallTopZ: number;
            if (wfSite) {
              if (isWaterfallWall) {
                wallBaseZ = wfSite.baseZ;
                wallTopZ = wfSite.crestZ;
              } else {
                // Solid flanking cliff cheeks rise slightly above the waterfall crest so water pours out of a real gorge!
                wallBaseZ = Math.min(prevElev, wfSite.baseZ);
                wallTopZ = wfSite.crestZ + (isSanctuary3D ? 1.45 : 1.15);
              }
            } else if (isCaveCliff) {
              // Monumental stratified sandstone cliff face framing the recessed Secret Cave entrance
              wallBaseZ = Math.min(prevElev, CANYON_RIM_Z - 0.5);
              wallTopZ = CANYON_RIM_Z + 4.4;
            } else {
              const wallHeightZ = isMonWall
                ? 2.35
                : isGiantWaterfall
                  ? 9.5
                  : isWaterfallWall
                    ? 2.05
                    : nextTile === TileType.RockWall
                      ? 1.78
                      : 1.18;
              wallBaseZ = isGiantWaterfall ? Math.min(prevElev, 0.2) : Math.min(prevElev, nextElev);
              wallTopZ = isGiantWaterfall
                ? Math.max(nextElev + 4.8, CANYON_RIM_Z + 2.8)
                : Math.max(prevElev, nextElev) + wallHeightZ;
            }
            const drawStartRaw = Math.floor(horizon - ((wallTopZ - alpineEyeZ) * alpineElevScale) / currDist);
            const drawEndRaw = Math.floor(horizon - ((wallBaseZ - alpineEyeZ) * alpineElevScale) / currDist);
            const drawStart = Math.max(0, drawStartRaw);
            const drawEnd = Math.min(topDrawnRow - 1, drawEndRaw);
            const lineHeight = Math.max(1, drawEndRaw - drawStartRaw);

            this.zBuffer[col] = Math.min(this.zBuffer[col], currDist);
            this.wallTopBuffer[col] = Math.min(this.wallTopBuffer[col], drawStart);

            if (drawStart <= drawEnd) {
              const fogFactor = compute3DFogFactor(currDist, effectiveMaxDist, isWaterfallWall ? 0.22 : 0.1);
              const wallMon = isMonWall
                ? findMonumentContaining(mapX + 0.5, mapY + 0.5, world.monuments, 3)
                : null;

              for (let row = drawStart; row <= drawEnd; row++) {
                const v = (row - drawStartRaw) / lineHeight;
                let wCh: number;
                let wR: number;
                let wG: number;
                let wB: number;
                let wBgR: number;
                let wBgG: number;
                let wBgB: number;
                let wBold: number;
                let wEmissive = isWaterfallWall;

                if (isMonWall && wallMon) {
                  const mTex = sampleMonumentWallTexture(
                    wallMon.architecture,
                    wallX,
                    v,
                    side,
                    wallMon.primaryRgb,
                    wallMon.accentRgb,
                    tSec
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
                } else {
                  const tex = sampleWallTexture(nextTile, wallX, v, side, visualTheme, tSec);
                  wCh = tex.ch;
                  wR = tex.r;
                  wG = tex.g;
                  wB = tex.b;
                  wBgR = tex.bgR;
                  wBgG = tex.bgG;
                  wBgB = tex.bgB;
                  wBold = tex.bold;
                }

                const ao = v > 0.88 ? 0.82 + (1 - v) * 1.4 : 1.0;
                const eLr = wEmissive ? Math.max(1.06, ambR) : ambR;
                const eLg = wEmissive ? Math.max(1.06, ambG) : ambG;
                const eLb = wEmissive ? Math.max(1.06, ambB) : ambB;

                const outFr = wR * eLr * ao * fogFactor + fogR * (1 - fogFactor);
                const outFg = wG * eLg * ao * fogFactor + fogG * (1 - fogFactor);
                const outFb = wB * eLb * ao * fogFactor + fogB * (1 - fogFactor);
                const outBr = wBgR * eLr * ao * fogFactor + fogR * 0.74 * (1 - fogFactor);
                const outBg = wBgG * eLg * ao * fogFactor + fogG * 0.74 * (1 - fogFactor);
                const outBb = wBgB * eLb * ao * fogFactor + fogB * 0.74 * (1 - fogFactor);

                terminal.setCell(col, row, wCh, outFr, outFg, outFb, outBr, outBg, outBb, wBold);
                this.alpineCellZBuffer[row * cols + col] = currDist;
              }
              topDrawnRow = Math.min(topDrawnRow, drawStart);
            }
            // If standing high above a lower waterfall/cliff wall, keep marching so the headwaters & valley behind remain visible!
            if (topDrawnRow <= horizon || (!wfSite && !isCaveCliff && !isWaterfallWall)) {
              break;
            }
            prevTile = nextTile;
            prevElev = Math.max(nextElev, wallTopZ);
            prevMapX = mapX;
            prevMapY = mapY;
            prevDist = currDist;
            continue;
          }

          // 3) Rising 3D Snow Step Ledge or Sheer Mountain Cliff Face!
          // When above water looking at a flooded step, clip submerged risers cleanly to the waterline so nothing z-fights!
          const riserBaseZ =
            isCanyonRainPool && rainWaterZ !== null ? Math.max(prevElev, rainWaterZ) : prevElev;
          if (nextElev > riserBaseZ + 0.05 && topDrawnRow > 0) {
            const riserTopRaw = Math.floor(horizon - ((nextElev - alpineEyeZ) * alpineElevScale) / currDist);
            const riserBotRaw = Math.floor(horizon - ((riserBaseZ - alpineEyeZ) * alpineElevScale) / currDist);
            const drawTop = Math.max(0, riserTopRaw);
            const drawBot = Math.min(topDrawnRow - 1, riserBotRaw);

            if (drawTop <= drawBot) {
              const riserH = Math.max(1, riserBotRaw - riserTopRaw);
              const stepDelta = nextElev - riserBaseZ;
              const playerClimbGap = nextElev - alpinePlayerZ;
              // Single-tier ledge right in jump reach of the player!
              const isClimbableJumpPoint =
                stepDelta <= 0.74 && playerClimbGap > 0.14 && playerClimbGap <= 0.86;
              const isSheerCliff = nextElev - prevElev > 0.74;
              const fogFactor = compute3DFogFactor(currDist, hfMaxDist, cameraUnderwater ? 0.16 : 0.12);
              const faceLight = side === 0 ? 1.0 : 0.76;
              const nearJumpMarker = isClimbableJumpPoint && currDist < 11.5;

              // Subtle light boost from nearby torches/shrines on snow ledges
              let lr = ambR;
              let lg = ambG;
              let lb = ambB;
              if (lights.length > 0 && currDist < 12) {
                const hx = view.camX + rayDirX * currDist;
                const hy = view.camY + rayDirY * currDist;
                for (let li = 0; li < lights.length; li++) {
                  const l = lights[li];
                  const ldx = hx - l.x;
                  const ldy = hy - l.y;
                  const dSq = ldx * ldx + ldy * ldy;
                  const rSq = l.radius * l.radius;
                  if (dSq < rSq) {
                    const att = 1 - Math.sqrt(dSq) / l.radius;
                    const a2 = att * att * l.intensity;
                    lr += (l.r / 255) * a2;
                    lg += (l.g / 255) * a2;
                    lb += (l.b / 255) * a2;
                  }
                }
                lr = Math.min(1.55, lr);
                lg = Math.min(1.55, lg);
                lb = Math.min(1.55, lb);
              }

              const chevronBand =
                nearJumpMarker &&
                (Math.abs(wallX - 0.5) < 0.18 || Math.abs(wallX - 0.18) < 0.08 || Math.abs(wallX - 0.82) < 0.08);
              const uCell = Math.floor(wallX * 8);

              for (let row = drawTop; row <= drawBot; row++) {
                const v = (row - riserTopRaw) / riserH;
                let ch: number;
                let fr: number;
                let fg: number;
                let fb: number;
                let br: number;
                let bg: number;
                let bb: number;
                let bold = 0;
                let emissive = false;

                if (isCanyon3D) {
                  // Red Canyon Abyss & Climbable Valley Stratified Sandstone Cliff Faces!
                  const worldZAtRow = nextElev - v * stepDelta;
                  const strataIdx = Math.abs(Math.floor(worldZAtRow * 1.45)) % 5;
                  const isBridgeSide = nextTile === TileType.Bridge && v < 0.14;
                  if (isBridgeSide) {
                    // Crimson suspension bridge girder & railing silhouette seen across the chasm!
                    ch = 61; // '='
                    fr = 255;
                    fg = 96;
                    fb = 84;
                    br = 148;
                    bg = 24;
                    bb = 24;
                    bold = 1;
                    emissive = true;
                  } else if (v < 0.24 && !isSheerCliff) {
                    if (chevronBand) {
                      ch = 94; // '^' radiant turquoise-gold jump-point indicator on climbable valley steps!
                      fr = 255;
                      fg = 236 * pulse;
                      fb = 112 * pulse;
                      br = 156;
                      bg = 56;
                      bb = 24;
                      bold = 1;
                      emissive = true;
                    } else if (isClimbableJumpPoint && currDist < 13.5) {
                      ch = 61; // '=' bright sunlit sandstone rim cap
                      fr = 255;
                      fg = 224;
                      fb = 154;
                      br = 176;
                      bg = 78;
                      bb = 36;
                      bold = 1;
                      emissive = true;
                    } else {
                      ch = 61;
                      fr = 246 * faceLight;
                      fg = 176 * faceLight;
                      fb = 116 * faceLight;
                      br = 154 * faceLight;
                      bg = 72 * faceLight;
                      bb = 40 * faceLight;
                      bold = 1;
                    }
                  } else if (v >= 0.86 && !isSheerCliff) {
                    // Deep sandstone shadow crease separating terraced canyon steps
                    ch = 95; // '_'
                    fr = 98 * faceLight;
                    fg = 38 * faceLight;
                    fb = 28 * faceLight;
                    br = 34 * faceLight;
                    bg = 12 * faceLight;
                    bb = 10 * faceLight;
                  } else if (
                    chevronBand &&
                    !isSheerCliff &&
                    v >= 0.34 &&
                    v <= 0.72 &&
                    Math.abs(wallX - 0.5) < 0.16
                  ) {
                    ch = 94; // '^' mid-face climb chevron
                    fr = 255;
                    fg = 238 * pulse;
                    fb = 118 * pulse;
                    br = 132;
                    bg = 44;
                    bb = 22;
                    bold = 1;
                    emissive = true;
                  } else {
                    // Grand Canyon / Bryce Canyon geological sandstone stratification!
                    const depthShadow = isSheerCliff ? Math.max(0.32, 1.05 - v * 0.65) : 1.0 - v * 0.24;
                    const pat = (uCell + Math.floor(worldZAtRow * 3) + mapX + mapY) % 4;
                    ch = pat === 0 ? 61 : pat === 1 ? 35 : pat === 2 ? 124 : 58; // '=' '#' '|' ':'
                    let sr = 228;
                    let sg = 104;
                    let sb = 58;
                    let sbr = 124;
                    let sbg = 46;
                    let sbb = 28;
                    if (strataIdx === 1) {
                      sr = 188; sg = 54; sb = 46; sbr = 92; sbg = 24; sbb = 24;
                    } else if (strataIdx === 2) {
                      sr = 236; sg = 148; sb = 74; sbr = 136; sbg = 68; sbb = 32;
                    } else if (strataIdx === 3) {
                      sr = 240; sg = 198; sb = 152; sbr = 142; sbg = 96; sbb = 66;
                    } else if (strataIdx === 4) {
                      sr = 204; sg = 74; sb = 66; sbr = 108; sbg = 34; sbb = 30;
                    }
                    fr = sr * faceLight * depthShadow;
                    fg = sg * faceLight * depthShadow;
                    fb = sb * faceLight * depthShadow;
                    br = sbr * faceLight * depthShadow;
                    bg = sbg * faceLight * depthShadow;
                    bb = sbb * faceLight * depthShadow;
                    bold = isSheerCliff && strataIdx === 3 ? 1 : 0;
                  }
                  // Clean wet-sandstone waterline & underwater teal tinting on canyon step faces!
                  if (cameraUnderwater && effectiveWaterCeilingZ !== null && worldZAtRow < effectiveWaterCeilingZ) {
                    if (!emissive) {
                      fr = fr * 0.45 + 24;
                      fg = fg * 0.60 + 82;
                      fb = fb * 0.72 + 114;
                      br = br * 0.36 + 12;
                      bg = bg * 0.52 + 54;
                      bb = bb * 0.66 + 82;
                    }
                  } else if (isCanyonRainPool && rainWaterZ !== null && worldZAtRow - rainWaterZ < 0.15) {
                    // Crisp dark wet sandstone band right where the water meets the cliff bank
                    fr *= 0.68;
                    fg *= 0.74;
                    fb = Math.min(255, fb * 0.85 + 24);
                    br *= 0.56;
                    bg *= 0.66;
                    bb = Math.min(255, bb * 0.82 + 22);
                  }
                } else if (isSanctuary3D) {
                  // Emerald Blossom Sanctuary: lush moss-draped limestone valley steps, hanging vines & golden-emerald jump chevrons!
                  const worldZAtRow = nextElev - v * stepDelta;
                  const isBridgeSide = nextTile === TileType.Bridge && v < 0.14;
                  if (isBridgeSide) {
                    ch = 61;
                    fr = 236; fg = 250; fb = 224;
                    br = 46; bg = 122; bb = 92;
                    bold = 1;
                    emissive = true;
                  } else if (v < 0.24 && !isSheerCliff) {
                    if (chevronBand) {
                      ch = 94; // '^' radiant emerald-gold jump-point chevron
                      fr = 254; fg = 244 * pulse; fb = 128 * pulse;
                      br = 22; bg = 112; bb = 72;
                      bold = 1;
                      emissive = true;
                    } else {
                      ch = 61; // '=' sunlit grassy terrace lip
                      fr = 152 * faceLight; fg = 242 * faceLight; fb = 148 * faceLight;
                      br = 34 * faceLight; bg = 112 * faceLight; bb = 62 * faceLight;
                      bold = 1;
                    }
                  } else if (
                    chevronBand &&
                    !isSheerCliff &&
                    v >= 0.34 &&
                    v <= 0.72 &&
                    Math.abs(wallX - 0.5) < 0.16
                  ) {
                    ch = 94;
                    fr = 254; fg = 244 * pulse; fb = 132 * pulse;
                    br = 20; bg = 98; bb = 64;
                    bold = 1;
                    emissive = true;
                  } else {
                    const depthShadow = isSheerCliff ? Math.max(0.36, 1.05 - v * 0.58) : 1.0 - v * 0.22;
                    const vineStrand = Math.sin(wallX * 19 + mapX * 3 + mapY * 5) > 0.42 && v < 0.72;
                    if (vineStrand) {
                      ch = 124; // '|' hanging emerald vine
                      fr = 94 * faceLight * depthShadow;
                      fg = 216 * faceLight * depthShadow;
                      fb = 116 * faceLight * depthShadow;
                      br = 22 * faceLight * depthShadow;
                      bg = 78 * faceLight * depthShadow;
                      bb = 48 * faceLight * depthShadow;
                    } else {
                      const pat = (uCell + Math.floor(worldZAtRow * 3) + mapX + mapY) % 3;
                      ch = pat === 0 ? 61 : pat === 1 ? 35 : 58;
                      fr = (pat === 0 ? 128 : 104) * faceLight * depthShadow;
                      fg = (pat === 0 ? 174 : 152) * faceLight * depthShadow;
                      fb = (pat === 0 ? 132 : 118) * faceLight * depthShadow;
                      br = 38 * faceLight * depthShadow;
                      bg = 72 * faceLight * depthShadow;
                      bb = 54 * faceLight * depthShadow;
                    }
                  }
                } else if (isFuji3D) {
                  // Mount Fuji Spiral Stone Stairs & Volcanic Basalt/Snow Slopes!
                  const isStairFace = nextTile === TileType.StoneRoad;
                  if (isStairFace) {
                    const topStepRim = v < 0.28;
                    ch = topStepRim ? 61 : 35; // '=' '#'
                    fr = (topStepRim ? 236 : 162) * faceLight;
                    fg = (topStepRim ? 222 : 148) * faceLight;
                    fb = (topStepRim ? 196 : 142) * faceLight;
                    br = (topStepRim ? 134 : 74) * faceLight;
                    bg = (topStepRim ? 118 : 68) * faceLight;
                    bb = (topStepRim ? 102 : 66) * faceLight;
                    bold = topStepRim ? 1 : 0;
                  } else if (nextTile === TileType.SnowSlope || nextElev >= 34) {
                    const crest = v < 0.26;
                    ch = crest ? 61 : ((uCell + mapX + mapY) & 1) === 0 ? 47 : 35;
                    fr = (crest ? 252 : 212) * faceLight;
                    fg = (crest ? 254 : 228) * faceLight;
                    fb = 255 * faceLight;
                    br = (crest ? 168 : 106) * faceLight;
                    bg = (crest ? 196 : 128) * faceLight;
                    bb = (crest ? 228 : 162) * faceLight;
                    bold = crest ? 1 : 0;
                  } else {
                    const mossy = v < 0.25;
                    ch = mossy ? 34 : 35;
                    fr = (mossy ? 96 : 114) * faceLight;
                    fg = (mossy ? 176 : 104) * faceLight;
                    fb = (mossy ? 94 : 112) * faceLight;
                    br = 38 * faceLight;
                    bg = (mossy ? 68 : 36) * faceLight;
                    bb = 42 * faceLight;
                  }
                } else if (v < 0.24) {
                  // Crisp overhanging sunlit snow cornice lip + unmistakable radiant '^' jump-point chevrons on climbable steps!
                  if (chevronBand) {
                    ch = 94; // '^' radiant gold-cyan climbable jump-point indicator!
                    fr = 255;
                    fg = 232 * pulse;
                    fb = 112 * pulse;
                    br = 34;
                    bg = 112;
                    bb = 166;
                    bold = 1;
                    emissive = true;
                  } else if (isClimbableJumpPoint && currDist < 12.5) {
                    ch = 61; // '=' unmistakable gleaming sunlit climbable snow step lip
                    fr = 248;
                    fg = 254;
                    fb = 255;
                    br = 104;
                    bg = 186;
                    bb = 236;
                    bold = 1;
                    emissive = true;
                  } else {
                    ch = 61; // '=' crisp pure-white overhanging snow cornice cap
                    fr = 252 * faceLight;
                    fg = 254 * faceLight;
                    fb = 255;
                    br = 172 * faceLight;
                    bg = 204 * faceLight;
                    bb = 234 * faceLight;
                    bold = 1;
                  }
                } else if (v >= 0.84) {
                  // Deep high-contrast glacial shadow crease separating the vertical step from the snow floor below
                  ch = 95; // '_'
                  fr = 54 * faceLight;
                  fg = 86 * faceLight;
                  fb = 132 * faceLight;
                  br = 14 * faceLight;
                  bg = 28 * faceLight;
                  bb = 54 * faceLight;
                } else if (isSheerCliff) {
                  // High steep unclimbable Himalayan dark slate-granite cliff face with vertical ice fractures
                  const iceStreak = ((uCell * 7 + mapX * 3 + mapY * 5) % 9) === 0;
                  if (iceStreak) {
                    ch = 124; // '|'
                    fr = 172 * faceLight;
                    fg = 214 * faceLight;
                    fb = 246 * faceLight;
                    br = 46 * faceLight;
                    bg = 72 * faceLight;
                    bb = 108 * faceLight;
                  } else {
                    const rockPat = (uCell + Math.floor(v * 6) + mapX + mapY) % 4;
                    ch = rockPat === 0 ? 35 : rockPat === 1 ? 37 : rockPat === 2 ? 124 : 47; // '#' '%' '|' '/'
                    fr = 98 * faceLight;
                    fg = 110 * faceLight;
                    fb = 134 * faceLight;
                    br = 22 * faceLight;
                    bg = 30 * faceLight;
                    bb = 48 * faceLight;
                  }
                } else {
                  // Deep-contrast packed-snow & blue glacier ice step riser face (unmistakably distinct from flat snow!)
                  const isJumpArrowMid =
                    chevronBand && v >= 0.34 && v <= 0.72 && Math.abs(wallX - 0.5) < 0.16;
                  if (isJumpArrowMid) {
                    ch = 94; // '^' glowing center climb marker on step face
                    fr = 255;
                    fg = 236 * pulse;
                    fb = 122 * pulse;
                    br = 24;
                    bg = 78;
                    bb = 132;
                    bold = 1;
                    emissive = true;
                  } else {
                    const strata = (uCell + Math.floor(v * 5) + mapX + mapY) % 4;
                    ch = strata === 0 ? 47 : strata === 1 ? 124 : strata === 2 ? 35 : 58; // '/' '|' '#' ':'
                    const grad = 1.08 - v * 0.32;
                    fr = (isClimbableJumpPoint ? 148 : 132) * faceLight * grad;
                    fg = (isClimbableJumpPoint ? 210 : 182) * faceLight * grad;
                    fb = 248 * faceLight * grad;
                    br = (isClimbableJumpPoint ? 26 : 22) * faceLight * grad;
                    bg = (isClimbableJumpPoint ? 62 : 48) * faceLight * grad;
                    bb = (isClimbableJumpPoint ? 112 : 92) * faceLight * grad;
                  }
                }

                const eLr = emissive ? Math.max(1.08, lr) : lr;
                const eLg = emissive ? Math.max(1.08, lg) : lg;
                const eLb = emissive ? Math.max(1.08, lb) : lb;
                const outFr = fr * eLr * fogFactor + hfFogR * (1 - fogFactor);
                const outFg = fg * eLg * fogFactor + hfFogG * (1 - fogFactor);
                const outFb = fb * eLb * fogFactor + hfFogB * (1 - fogFactor);
                const outBr = br * eLr * fogFactor + hfFogR * 0.78 * (1 - fogFactor);
                const outBg = bg * eLg * fogFactor + hfFogG * 0.78 * (1 - fogFactor);
                const outBb = bb * eLb * fogFactor + hfFogB * 0.78 * (1 - fogFactor);

                terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, bold);
                this.alpineCellZBuffer[row * cols + col] = currDist;
              }

              topDrawnRow = Math.min(topDrawnRow, drawTop);
              if (topDrawnRow <= 0) break;
            }
          }

          prevTile = nextTile;
          prevElev = nextElev;
          prevMapX = mapX;
          prevMapY = mapY;
          prevDist = currDist;
        }

        // Fast O(1) non-chunk-loading analytical far-horizon terrain march:
        // On Mount Fuji, renders the colossal 100-storey cone, snow cap, & spiraling stone stairway soaring HIGH above the horizon!
        if ((isValley3D || isFuji3D) && topDrawnRow > (isFuji3D ? 0 : horizon) && !cameraUnderwater) {
          let farDist = Math.max(prevDist + 0.85, 13.0);
          let farPrevElev = prevElev;
          const farMaxSteps = isFuji3D ? 64 : 16;
          const farDistLimit = isFuji3D ? 215 : 68;
          const farHorizonCutoff = isFuji3D ? 0 : horizon;
          for (let step = 0; step < farMaxSteps && topDrawnRow > farHorizonCutoff && farDist < farDistLimit; step++) {
            const fx = Math.floor(view.camX + rayDirX * farDist);
            const fy = Math.floor(view.camY + rayDirY * farDist);
            const far = world.sampleFarHeightfield(fx, fy);
            const isFarWaterfall = far.kind === 'waterfall';
            const isFarWater = far.kind === 'water' || far.kind === 'abyss';
            const isFarBridge = far.kind === 'bridge';
            const farElev = isFarWaterfall ? Math.max(far.elev, CANYON_RIM_Z + 1.5) : far.elev;
            const farRowRaw = Math.floor(horizon - ((farElev - alpineEyeZ) * alpineElevScale) / farDist);
            const drawTop = Math.max(0, farRowRaw);
            const drawBot = Math.min(rows - 1, topDrawnRow - 1);

            if (drawTop <= drawBot) {
              const aerial = isFujiWhiteout
                ? Math.max(0.04, 1 - (farDist - 2) / 14)
                : isFuji3D
                  ? Math.max(0.30, 1 - (farDist - 18) / 210)
                  : Math.max(0.24, 1 - (farDist - 14) / 76);
              const hazR = isFujiWhiteout ? fogR : isFuji3D ? skyHorizR : isSanctuary3D ? 82 : 168;
              const hazG = isFujiWhiteout ? fogG : isFuji3D ? skyHorizG : isSanctuary3D ? 168 : 104;
              const hazB = isFujiWhiteout ? fogB : isFuji3D ? skyHorizB : isSanctuary3D ? 158 : 78;
              const isRisingCliff = far.kind === 'cliff' || farElev > farPrevElev + 0.55;

              for (let row = drawTop; row <= drawBot; row++) {
                let ch: number;
                let fr: number;
                let fg: number;
                let fb: number;
                let br: number;
                let bg: number;
                let bb: number;
                let bold = 0;

                if (isFuji3D) {
                  // Smooth directional sunlight from the eastern Goraiko dawn + organic radial snow fingers
                  const fdx = fx - 128;
                  const fdy = fy - 86;
                  const coneLen = Math.max(1, Math.hypot(fdx, fdy));
                  const sunDot = Math.max(-1, Math.min(1, (fdx * 0.78 + fdy * 0.62) / coneLen));
                  const shade = 0.74 + 0.28 * (sunDot * 0.5 + 0.5);
                  const ridgeAngle = Math.atan2(fdy, fdx);
                  const snowLineElev =
                    33 +
                    Math.sin(ridgeAngle * 7.0) * 5.5 +
                    Math.cos(ridgeAngle * 13.0 + 0.8) * 3.0 +
                    Math.sin(ridgeAngle * 3.0 - 0.5) * 2.5;
                  const isSnowZone = far.kind === 'snow' || far.elev >= snowLineElev;
                  if (isFujiSummit && far.elev >= 44 && far.elev <= 76 && !view.summitViewpoint) {
                    // Sea of Clouds (Unkai) shimmering below the peak view!
                    const cloudW = Math.sin(col * 0.14 + row * 0.35 + tSec * 0.5) > 0;
                    ch = cloudW ? 126 : 61;
                    fr = 255; fg = 236; fb = 216;
                    br = 212; bg = 186; bb = 182;
                    bold = cloudW ? 1 : 0;
                  } else if (far.kind === 'stairs') {
                    // Subtle pilgrim footpath blended naturally into volcanic slope / snowcone
                    const stepDot = ((fx + fy + row) % 3) === 0;
                    ch = stepDot ? 46 : 58;
                    if (isSnowZone) {
                      fr = Math.round(218 * shade); fg = Math.round(226 * shade); fb = Math.round(238 * shade);
                      br = Math.round(142 * shade); bg = Math.round(156 * shade); bb = Math.round(182 * shade);
                    } else {
                      fr = Math.round(166 * shade); fg = Math.round(154 * shade); fb = Math.round(148 * shade);
                      br = Math.round(78 * shade); bg = Math.round(72 * shade); bb = Math.round(80 * shade);
                    }
                  } else if (isSnowZone) {
                    const crest = row === drawTop;
                    const sparkle = ((col * 17 + row * 31) & 15) === 0;
                    ch = crest ? 94 : sparkle ? 42 : ((col + row) & 1) === 0 ? 46 : 47;
                    const warmTint = isFujiSummit ? 1.0 : Math.max(0, sunDot) * 0.32;
                    fr = Math.min(255, Math.round((244 + warmTint * 11) * (0.86 + 0.14 * shade)));
                    fg = Math.min(255, Math.round((248 - warmTint * 8) * (0.84 + 0.16 * shade)));
                    fb = Math.min(255, Math.round((255 - warmTint * 24) * (0.82 + 0.18 * shade)));
                    br = Math.round((isFujiSummit ? 210 : 148 + warmTint * 26) * shade);
                    bg = Math.round((isFujiSummit ? 196 : 168 + warmTint * 6) * shade);
                    bb = Math.round((isFujiSummit ? 218 : 204 - warmTint * 14) * shade);
                    bold = crest ? 1 : 0;
                  } else if (far.kind === 'water') {
                    ch = 126;
                    fr = 128; fg = 232; fb = 255;
                    br = 28; bg = 112; bb = 148;
                  } else if (far.kind === 'forest' || far.elev < 15) {
                    const h = (fx * 19 + fy * 37 + row * 7) & 3;
                    ch = h === 0 ? 94 : h === 1 ? 65 : h === 2 ? 35 : 44;
                    const canopyLight = 0.78 + 0.24 * (far.elev / 16) + 0.12 * (sunDot * 0.5 + 0.5);
                    fr = Math.min(255, Math.round(48 * canopyLight));
                    fg = Math.min(255, Math.round((h === 0 ? 156 : 134) * canopyLight));
                    fb = Math.min(255, Math.round(72 * canopyLight));
                    br = Math.round(16 * canopyLight);
                    bg = Math.round(52 * canopyLight);
                    bb = Math.round(28 * canopyLight);
                  } else {
                    const strata = (row + Math.floor(ridgeAngle * 8)) % 3 === 0;
                    ch = strata ? 47 : 35;
                    fr = Math.round(114 * shade);
                    fg = Math.round(108 * shade);
                    fb = Math.round(126 * shade);
                    br = Math.round(46 * shade);
                    bg = Math.round(44 * shade);
                    bb = Math.round(62 * shade);
                  }
                } else if (isFarWaterfall) {
                  const flow = ((row - Math.floor(tSec * 9)) & 1) === 0;
                  ch = flow ? 124 : 58; // '|' ':'
                  fr = 212;
                  fg = 250;
                  fb = 255;
                  br = 68;
                  bg = 186;
                  bb = 204;
                  bold = 1;
                } else if (isFarBridge) {
                  ch = 61; // '=' distant suspension bridge span
                  fr = 248;
                  fg = isSanctuary3D ? 214 : 112;
                  fb = isSanctuary3D ? 132 : 84;
                  br = 152;
                  bg = isSanctuary3D ? 114 : 38;
                  bb = isSanctuary3D ? 62 : 34;
                  bold = 1;
                } else if (isSanctuary3D) {
                  if (isFarWater) {
                    const wave = Math.sin(col * 0.25 + row * 0.5 + tSec * 2.2) > 0.2;
                    ch = wave ? 126 : 61; // '~' '='
                    fr = 112;
                    fg = 222;
                    fb = 224;
                    br = 26;
                    bg = 118;
                    bb = 132;
                  } else if (isRisingCliff) {
                    const strata = (row + fx) % 3 === 0;
                    ch = strata ? 61 : 35; // '=' '#'
                    fr = 94;
                    fg = 192;
                    fb = 124;
                    br = 34;
                    bg = 104;
                    bb = 68;
                  } else {
                    const bloomHash = (((fx * 73856093) ^ (fy * 19349663)) >>> 0) & 31;
                    if (bloomHash === 3 || bloomHash === 11) {
                      ch = 42; // '*' distant meadow wildflower sparkle
                      fr = bloomHash === 3 ? 248 : 252;
                      fg = bloomHash === 3 ? 162 : 226;
                      fb = bloomHash === 3 ? 214 : 118;
                    } else {
                      ch = (col + row) % 3 === 0 ? 34 : 58; // '"' ':'
                      fr = 116;
                      fg = 206;
                      fb = 134;
                    }
                    br = 42;
                    bg = 126;
                    bb = 82;
                  }
                } else {
                  // Red Canyon Abyss far-horizon mesas & turquoise gorge river
                  if (isFarWater) {
                    ch = (col + row) % 2 === 0 ? 126 : 61; // '~' '='
                    fr = 96;
                    fg = 196;
                    fb = 214;
                    br = 24;
                    bg = 86;
                    bb = 108;
                  } else if (isRisingCliff) {
                    const band = (row + Math.floor(farElev)) % 3;
                    ch = band === 0 ? 61 : 35; // '=' '#'
                    fr = band === 2 ? 236 : 206;
                    fg = band === 2 ? 142 : 98;
                    fb = band === 2 ? 88 : 64;
                    br = 134;
                    bg = 60;
                    bb = 42;
                  } else {
                    ch = (col + row) % 3 === 0 ? 58 : 46; // ':' '.'
                    fr = 214;
                    fg = 122;
                    fb = 82;
                    br = 148;
                    bg = 72;
                    bb = 48;
                  }
                }

                const outFr = fr * ambR * aerial + hazR * (1 - aerial);
                const outFg = fg * ambG * aerial + hazG * (1 - aerial);
                const outFb = fb * ambB * aerial + hazB * (1 - aerial);
                const outBr = br * ambR * aerial + hazR * 0.78 * (1 - aerial);
                const outBg = bg * ambG * aerial + hazG * 0.78 * (1 - aerial);
                const outBb = bb * ambB * aerial + hazB * 0.78 * (1 - aerial);

                terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, bold);
              }
              topDrawnRow = Math.min(topDrawnRow, drawTop);
            }
            farPrevElev = farElev;
            farDist *= isFuji3D ? 1.045 : 1.13;
          }
        }

        // Smooth atmospheric valley-to-horizon gradient for any remaining 1-3 rows (never a flat grey band!)
        if (topDrawnRow > horizon) {
          const mistStart = Math.max(0, horizon);
          const mistEnd = Math.min(rows - 1, topDrawnRow - 1);
          const span = Math.max(1, mistEnd - mistStart + 1);
          const baseNearR = cameraUnderwater ? 14 : isSanctuary3D ? 42 : isCanyon3D ? 136 : 118;
          const baseNearG = cameraUnderwater ? 82 : isSanctuary3D ? 138 : isCanyon3D ? 74 : 148;
          const baseNearB = cameraUnderwater ? 108 : isSanctuary3D ? 128 : isCanyon3D ? 56 : 176;
          const baseFarR = cameraUnderwater ? 22 : isSanctuary3D ? 92 : isCanyon3D ? 178 : 164;
          const baseFarG = cameraUnderwater ? 96 : isSanctuary3D ? 174 : isCanyon3D ? 114 : 188;
          const baseFarB = cameraUnderwater ? 122 : isSanctuary3D ? 168 : isCanyon3D ? 92 : 212;
          for (let row = mistStart; row <= mistEnd; row++) {
            const tGrad = (row - mistStart) / span; // 0 at horizon -> 1 near foreground
            const bgR = baseFarR * (1 - tGrad) + baseNearR * tGrad;
            const bgG = baseFarG * (1 - tGrad) + baseNearG * tGrad;
            const bgB = baseFarB * (1 - tGrad) + baseNearB * tGrad;
            const ripple = isSanctuary3D && (col + row * 3) % 5 === 0 ? 126 : (col + row * 3) % 7 === 0 ? 58 : 46;
            terminal.setCell(
              col,
              row,
              ripple,
              Math.min(248, bgR + 42),
              Math.min(252, bgG + 46),
              Math.min(255, bgB + 42),
              bgR,
              bgG,
              bgB,
              0
            );
          }
        }
      }
    } else {
    for (let row = Math.max(0, horizon); row < rows; row++) {
      const p = row - horizon + 0.5;
      const rowDist = posZ / p;
      const fogFactor = compute3DFogFactor(rowDist, effectiveMaxDist * 0.92, 0);

      const floorStepX = (rowDist * (rayDirX1 - rayDirX0)) / cols;
      const floorStepY = (rowDist * (rayDirY1 - rayDirY0)) / cols;
      let floorX = view.camX + rowDist * rayDirX0;
      let floorY = view.camY + rowDist * rayDirY0;

      for (let col = 0; col < cols; col++) {
        const wx = Math.floor(floorX);
        const wy = Math.floor(floorY);
        const fx = floorX - wx;
        const fy = floorY - wy;
        floorX += floorStepX;
        floorY += floorStepY;

        if (fogFactor <= 0.04) {
          if (isDenseFog3D) {
            // Smooth horizon mist fill matching skyHoriz seamlessly (no grainy dotted bar)
            const subtleDot = (col * 5 + row * 3) % 11 === 0 ? 46 : 32;
            terminal.setCell(
              col,
              row,
              subtleDot,
              Math.min(245, fogR + 10),
              Math.min(247, fogG + 12),
              Math.min(252, fogB + 14),
              fogR * 0.96,
              fogG * 0.96,
              fogB * 0.96,
              0
            );
          } else {
            terminal.setCell(col, row, 46, fogR, fogG, fogB, fogR * 0.7, fogG * 0.7, fogB * 0.7, 0);
          }
          continue;
        }

        const tile = world.getTile(wx, wy);
        const { biome } = world.getBiomeAndVariant(wx, wy);

        let ch = 46;
        let fr = 96;
        let fg = 136;
        let fb = 86;
        let br = 30;
        let bg = 46;
        let bb = 28;

        const isMonumentInteriorTile =
          tile === TileType.MonumentFloor ||
          tile === TileType.MonumentCore ||
          tile === TileType.MonumentArch;
        let floorEmissive = false;
        let floorBoldInit = 0;
        let floorMon: MonumentPoint | null = null;

        if (isMonumentInteriorTile) {
          const mon = findMonumentContaining(wx + 0.5, wy + 0.5, world.monuments, 2);
          floorMon = mon;
          if (mon) {
            const mf = sampleMonumentFloorCell(
              mon.architecture,
              fx,
              fy,
              wx,
              wy,
              mon.x,
              mon.y,
              mon.primaryRgb,
              mon.accentRgb
            );
            ch = mf.ch;
            fr = mf.r;
            fg = mf.g;
            fb = mf.b;
            br = mf.bgR;
            bg = mf.bgG;
            bb = mf.bgB;
            floorBoldInit = mf.bold ?? 0;
            floorEmissive = Boolean(mf.emissive);
          } else {
            ch = 46;
            fr = 214; fg = 204; fb = 188;
            br = 74; bg = 68; bb = 60;
          }
        } else if (tile === TileType.MazeBouncePad) {
          const pulse = Math.sin(tSec * 7.5 + fx * 6 + fy * 6) > 0;
          ch = pulse ? 94 : 126; // '^' '~'
          fr = 148; fg = 255; fb = 236;
          br = 18; bg = 104; bb = 96;
          floorEmissive = true;
        } else if (tile === TileType.MazeSwitch) {
          const pulse = Math.sin(tSec * 5.0) > 0;
          ch = pulse ? 64 : 43; // '@' '+'
          fr = 255; fg = 228; fb = 110;
          br = 108; bg = 78; bb = 18;
          floorEmissive = true;
        } else if (tile === TileType.MazeExitGate) {
          ch = 42;
          fr = 196; fg = 255; fb = 224;
          br = 22; bg = 128; bb = 88;
          floorEmissive = true;
        } else if (tile === TileType.StoneRoad || tile === TileType.StoneFloor) {
          const seam = fx < 0.08 || fy < 0.08 || (Math.abs(fx - 0.5) < 0.05 && fy > 0.5);
          ch = seam ? 58 : ((wx + wy) & 1) === 0 ? 43 : 46;
          if (visualTheme === 'india-temple' || visualTheme === 'india-divine') {
            // Warm carved sandstone / marble temple floor with marigold & rangoli accents
            const marigold = ((Math.floor(fx * 4) * 13 + Math.floor(fy * 4) * 17 + wx + wy) % 19 === 0);
            ch = marigold ? 42 : seam ? 61 : 46;
            fr = marigold ? 255 : seam ? 168 : 232;
            fg = marigold ? 162 : seam ? 114 : 188;
            fb = marigold ? 42 : seam ? 58 : 118;
            br = seam ? 72 : 116;
            bg = seam ? 48 : 82;
            bb = seam ? 26 : 44;
          } else if (visualTheme === 'sea' || visualTheme === 'wreck') {
            // Weathered oak warship deck planks!
            const plankSeam = (fy * 5) % 1 < 0.14;
            ch = plankSeam ? 45 : 61;
            fr = plankSeam ? 66 : visualTheme === 'wreck' ? 112 : 148;
            fg = plankSeam ? 48 : visualTheme === 'wreck' ? 88 : 108;
            fb = plankSeam ? 38 : visualTheme === 'wreck' ? 76 : 74;
            br = plankSeam ? 28 : 62;
            bg = plankSeam ? 22 : 44;
            bb = plankSeam ? 18 : 30;
          } else if (visualTheme === 'haunted') {
            fr = seam ? 48 : 94;
            fg = seam ? 72 : 126;
            fb = seam ? 76 : 122;
            br = seam ? 18 : 32;
            bg = seam ? 28 : 48;
            bb = seam ? 32 : 52;
          } else if (visualTheme === 'ruins') {
            fr = seam ? 68 : 126;
            fg = seam ? 76 : 132;
            fb = seam ? 64 : 114;
            br = seam ? 28 : 52;
            bg = seam ? 34 : 56;
            bb = seam ? 26 : 48;
          } else if (visualTheme === 'celestial') {
            fr = seam ? 196 : 244;
            fg = seam ? 176 : 234;
            fb = seam ? 128 : 212;
            br = seam ? 96 : 134;
            bg = seam ? 86 : 122;
            bb = seam ? 68 : 108;
          } else if (visualTheme === 'frost') {
            fr = seam ? 116 : 196;
            fg = seam ? 142 : 218;
            fb = seam ? 172 : 240;
            br = seam ? 52 : 94;
            bg = seam ? 68 : 114;
            bb = seam ? 92 : 142;
          } else if (visualTheme === 'shadow') {
            fr = seam ? 72 : 124;
            fg = seam ? 52 : 96;
            fb = seam ? 86 : 138;
            br = seam ? 24 : 46;
            bg = seam ? 18 : 34;
            bb = seam ? 32 : 56;
          } else {
            fr = seam ? 92 : 168;
            fg = seam ? 86 : 158;
            fb = seam ? 80 : 144;
            br = seam ? 42 : 76;
            bg = seam ? 39 : 70;
            bb = seam ? 37 : 65;
          }
        } else if (tile === TileType.Water) {
          const ripple = Math.sin(floorX * 4.5 + tSec * 3.8 + Math.sin(floorY * 3.2));
          ch = ripple > 0.45 ? 126 : ripple < -0.45 ? 61 : 45;
          if (visualTheme === 'india-temple' || visualTheme === 'india-divine') {
            // Sacred lotus pond water with floating pink lotus petals
            const lotus = ((Math.floor(fx * 4) * 7 + Math.floor(fy * 4) * 11 + wx + wy) % 23 === 0);
            ch = lotus ? 42 : ch;
            fr = lotus ? 255 : ripple > 0.45 ? 132 : 74;
            fg = lotus ? 142 : ripple > 0.45 ? 218 : 158;
            fb = lotus ? 196 : ripple > 0.45 ? 226 : 192;
            br = 18; bg = 56; bb = 78;
          } else if (visualTheme === 'wreck' || visualTheme === 'haunted') {
            fr = ripple > 0.45 ? 112 : 58;
            fg = ripple > 0.45 ? 192 : 122;
            fb = ripple > 0.45 ? 178 : 128;
            br = 14; bg = 36; bb = 44;
          } else {
            fr = ripple > 0.45 ? 174 : 96;
            fg = ripple > 0.45 ? 222 : 154;
            fb = ripple > 0.45 ? 250 : 212;
            br = 22; bg = 48; bb = 82;
          }
        } else if (tile === TileType.Bridge) {
          const plank = (fy * 6) % 1 < 0.16;
          ch = plank ? 45 : 61;
          fr = plank ? 88 : 178;
          fg = plank ? 60 : 126;
          fb = plank ? 42 : 78;
          br = plank ? 42 : 84;
          bg = plank ? 28 : 56;
          bb = plank ? 20 : 34;
        } else if (tile === TileType.LavaRift) {
          const glow = Math.sin(floorX * 5 + floorY * 5 + tSec * 4.5) > 0;
          ch = glow ? 126 : 37;
          fr = 255;
          fg = glow ? 168 : 92;
          fb = 44;
          br = 138;
          bg = 36;
          bb = 14;
        } else if (tile === TileType.AshGround) {
          ch = ((Math.floor(fx * 4) + Math.floor(fy * 4)) % 3 === 0) ? 44 : 46;
          fr = 104; fg = 96; fb = 102; br = 42; bg = 38; bb = 42;
        } else if (tile === TileType.TallGrass || tile === TileType.Reed) {
          const sway = Math.sin(tSec * 2.8 + wx * 0.8 + wy * 0.5) > 0;
          ch = sway ? 47 : 34;
          fr = visualTheme === 'haunted' ? 76 : visualTheme === 'india-temple' ? 148 : 116;
          fg = visualTheme === 'haunted' ? 142 : visualTheme === 'india-temple' ? 196 : 186;
          fb = visualTheme === 'haunted' ? 128 : visualTheme === 'india-temple' ? 88 : 104;
          br = 34; bg = 58; bb = 30;
        } else if (visualTheme === 'india-temple' || visualTheme === 'india-divine') {
          const flower = ((Math.floor(fx * 5) * 11 + Math.floor(fy * 5) * 19 + wx + wy) % 17 === 0);
          ch = flower ? 42 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 39 : 46;
          fr = flower ? 255 : 138;
          fg = flower ? 172 : 168;
          fb = flower ? 44 : 84;
          br = 46; bg = 64; bb = 28;
        } else if (visualTheme === 'haunted') {
          const wisp = ((Math.floor(fx * 5) * 13 + Math.floor(fy * 5) * 7 + wx + wy) % 21 === 0);
          ch = wisp ? 126 : 46;
          fr = wisp ? 96 : 64;
          fg = wisp ? 214 : 96;
          fb = wisp ? 188 : 92;
          br = 18; bg = 30; bb = 32;
        } else if (visualTheme === 'ruins') {
          const rubble = ((Math.floor(fx * 4) + Math.floor(fy * 4) + wx) % 5 === 0);
          ch = rubble ? 44 : 46;
          fr = rubble ? 132 : 96;
          fg = rubble ? 126 : 122;
          fb = rubble ? 114 : 86;
          br = 36; bg = 44; bb = 34;
        } else if (visualTheme === 'celestial') {
          const star = ((Math.floor(fx * 5) * 7 + Math.floor(fy * 5) * 13 + wx + wy) % 19 === 0);
          ch = star ? 42 : 58;
          fr = star ? 255 : 212;
          fg = star ? 238 : 204;
          fb = star ? 148 : 232;
          br = 96; bg = 92; bb = 118;
        } else if (tile === TileType.SnowSlope) {
          // Pure snow-covered Himalayan slopes with crisp glacial-blue climbable step-edge contours!
          const elev = world.getAlpineElevation(wx, wy);
          const nearEdgeX = fx < 0.11 || fx > 0.89;
          const nearEdgeY = fy < 0.11 || fy > 0.89;
          let isStepContour = false;
          if (nearEdgeX) {
            const nx = fx < 0.5 ? wx - 1 : wx + 1;
            if (Math.abs(world.getAlpineElevation(nx, wy) - elev) > 0.25) isStepContour = true;
          }
          if (!isStepContour && nearEdgeY) {
            const ny = fy < 0.5 ? wy - 1 : wy + 1;
            if (Math.abs(world.getAlpineElevation(wx, ny) - elev) > 0.25) isStepContour = true;
          }
          const altLift = Math.min(28, elev * 8);
          const sparkle = ((Math.floor(fx * 5) * 13 + Math.floor(fy * 5) * 19 + wx + wy) % 15 === 0);
          if (isStepContour) {
            ch = 61; // '=' visible steep climbable snow ledge rim!
            fr = 148;
            fg = 204;
            fb = 248;
            br = 72;
            bg = 114;
            bb = 156;
          } else {
            ch = sparkle ? 42 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 126 : 46;
            fr = Math.min(255, (sparkle ? 255 : 226) + altLift);
            fg = Math.min(255, (sparkle ? 255 : 238) + altLift);
            fb = 255;
            br = Math.min(220, 128 + altLift * 1.4);
            bg = Math.min(232, 152 + altLift * 1.4);
            bb = Math.min(248, 184 + altLift * 1.3);
          }
        } else if (visualTheme === 'frost') {
          const sparkle = ((Math.floor(fx * 5) * 13 + Math.floor(fy * 5) * 19 + wx + wy) % 17 === 0);
          ch = sparkle ? 42 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 46 : 58;
          fr = sparkle ? 248 : 196;
          fg = sparkle ? 252 : 216;
          fb = 242;
          br = 88; bg = 108; bb = 136;
        } else if (visualTheme === 'shadow') {
          const ember = ((Math.floor(fx * 5) * 11 + Math.floor(fy * 5) * 17 + wx + wy) % 23 === 0);
          ch = ember ? 44 : ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0 ? 58 : 46;
          fr = ember ? 198 : 88;
          fg = ember ? 72 : 66;
          fb = ember ? 128 : 96;
          br = 28; bg = 20; bb = 34;
        } else {
          const checker = ((Math.floor(fx * 3) + Math.floor(fy * 3)) & 1) === 0;
          const petalCandidate =
            biome === 0 && ((Math.floor(fx * 5) * 11 + Math.floor(fy * 5) * 17 + wx + wy) % 19 === 0);
          if (petalCandidate && hasNearbySakuraTree(wx, wy, (tx, ty) => world.getTile(tx, ty), 2)) {
            ch = 44;
            fr = 246; fg = 166; fb = 198; br = 36; bg = 52; bb = 34;
          } else if (biome === 1) {
            ch = checker ? 39 : 46;
            fr = 88; fg = 152; fb = 96; br = 24; bg = 46; bb = 28;
          } else if (biome === 3) {
            ch = checker ? 44 : 46;
            fr = 136; fg = 112; fb = 92; br = 44; bg = 36; bb = 32;
          } else {
            ch = checker ? 39 : 46;
            fr = 102; fg = 154; fb = 92; br = 28; bg = 48; bb = 28;
          }
        }

        // Seasonal ground updates: fallen spring blossoms (only near Sakura trees), autumn maple leaves, & winter snow buildup
        // Keep enclosed walk-in monument interiors clean, warm, and sheltered from outdoor snow/leaves!
        if (tile !== TileType.Water && tile !== TileType.LavaRift && !isMonumentInteriorTile) {
          const cellHash =
            (((wx * 73856093) ^ (wy * 19349663) ^ (Math.floor(fx * 5) * 83492791) ^ (Math.floor(fy * 5) * 2971215073)) >>> 0) %
            100;
          if (snowBuildup > 0.04) {
            // Snowdrifts accumulate smoothly across grass, roads, and bridges as snowBuildup rises
            const isWalkStone = tile === TileType.StoneRoad || tile === TileType.StoneFloor || tile === TileType.Bridge;
            const effectiveSnow = isWalkStone ? snowBuildup * 0.78 : snowBuildup;
            const threshold = effectiveSnow * 100;
            if (cellHash < threshold) {
              const driftBlend = Math.min(0.95, 0.45 + effectiveSnow * 0.55);
              ch = cellHash % 7 === 0 ? 42 : cellHash % 3 === 0 ? 126 : 46; // '*' '~' '.'
              fr = fr * (1 - driftBlend) + 236 * driftBlend;
              fg = fg * (1 - driftBlend) + 246 * driftBlend;
              fb = fb * (1 - driftBlend) + 255 * driftBlend;
              br = br * (1 - driftBlend) + 124 * driftBlend;
              bg = bg * (1 - driftBlend) + 148 * driftBlend;
              bb = bb * (1 - driftBlend) + 178 * driftBlend;
            } else if (effectiveSnow > 0.25) {
              // Frost-dusted rim on remaining exposed patches
              const frost = effectiveSnow * 0.35;
              fr = fr * (1 - frost) + 195 * frost;
              fg = fg * (1 - frost) + 216 * frost;
              fb = fb * (1 - frost) + 236 * frost;
            }
          } else if (season === 'spring') {
            if (
              cellHash < 11 &&
              visualTheme !== 'frost' &&
              visualTheme !== 'haunted' &&
              visualTheme !== 'india-temple' &&
              visualTheme !== 'india-divine' &&
              visualTheme !== 'sea' &&
              visualTheme !== 'wreck' &&
              hasNearbySakuraTree(wx, wy, (tx, ty) => world.getTile(tx, ty), 2)
            ) {
              // Scattered fallen cherry blossom petals ONLY beneath/around actual Sakura trees
              ch = cellHash < 4 ? 42 : 44; // '*' or ','
              fr = 252;
              fg = 176;
              fb = 208;
            }
          } else if (season === 'autumn') {
            if (tile === TileType.Grass || tile === TileType.TallGrass || tile === TileType.Reed) {
              // Golden-russet autumn meadow shift
              fr = Math.min(255, fr * 1.28 + 26);
              fg = fg * 0.84 + 10;
              fb = fb * 0.68;
              br = Math.min(255, br * 1.25 + 14);
              bg = bg * 0.82;
              bb = bb * 0.7;
            }
            if (cellHash < 12) {
              // Fallen crimson & amber momiji maple leaves
              ch = cellHash < 5 ? 42 : 44;
              fr = cellHash % 2 === 0 ? 242 : 252;
              fg = cellHash % 2 === 0 ? 96 : 168;
              fb = 44;
            }
          } else if (season === 'summer') {
            if (tile === TileType.Grass || tile === TileType.TallGrass) {
              fg = Math.min(255, fg * 1.12);
              fr = Math.min(255, fr * 1.04);
            }
          }
        }

        // Battle-worn ASCII blood splatters on walkable floor surfaces (slowly drying & fading over time)
        let floorBold = floorBoldInit;
        if (battleDecals && battleDecals.hasGroundDecalsOnTile(wx, wy)) {
          const splat = battleDecals.sampleGroundDecal(wx, wy, fx, fy);
          if (splat) {
            const a = splat.alpha;
            if (a > 0.22) {
              ch = splat.ch;
              floorBold = splat.bold;
            }
            fr = fr * (1 - a) + splat.r * a;
            fg = fg * (1 - a) + splat.g * a;
            fb = fb * (1 - a) + splat.b * a;
            br = br * (1 - a * 0.85) + splat.bgR * a * 0.85;
            bg = bg * (1 - a * 0.85) + splat.bgG * a * 0.85;
            bb = bb * (1 - a * 0.85) + splat.bgB * a * 0.85;
          }
        }

        // Dynamic light accumulation on floor tile (warm interior sanctuary illumination inside monument halls)
        let lr = isMonumentInteriorTile ? Math.max(0.74, ambient.r) : ambient.r;
        let lg = isMonumentInteriorTile ? Math.max(0.72, ambient.g) : ambient.g;
        let lb = isMonumentInteriorTile ? Math.max(0.68, ambient.b) : ambient.b;
        for (let li = 0; li < lights.length; li++) {
          const l = lights[li];
          const ldx = floorX - l.x;
          const ldy = floorY - l.y;
          const dSq = ldx * ldx + ldy * ldy;
          const rSq = l.radius * l.radius;
          if (dSq < rSq) {
            const att = 1 - Math.sqrt(dSq) / l.radius;
            const a2 = att * att * l.intensity;
            lr += (l.r / 255) * a2;
            lg += (l.g / 255) * a2;
            lb += (l.b / 255) * a2;
          }
        }
        if (floorEmissive) {
          lr = Math.max(1.05, lr);
          lg = Math.max(1.05, lg);
          lb = Math.max(1.05, lb);
        }

        // Subtle warm ancient sanctuary floor radiance contrasting with darker outdoors
        if (isMonumentInteriorTile && floorMon) {
          const dMon = Math.hypot(wx + fx - (floorMon.x + 0.5), wy + fy - (floorMon.y + 0.5));
          const radGlow = Math.max(0, 1 - dMon / (floorMon.interiorRadius + 1.6));
          const breath = 0.90 + 0.10 * Math.sin(tSec * 1.65 + floorMon.x * 0.4);
          const [gr, gg, gb] = computeMonumentSacredGlowColor(floorMon);
          const strength = (0.16 + radGlow * radGlow * 0.36) * breath;
          lr = Math.min(1.65, lr + (gr / 255) * strength);
          lg = Math.min(1.65, lg + (gg / 255) * strength);
          lb = Math.min(1.55, lb + (gb / 255) * strength * 0.86);
        }

        const fogBgScale = isDenseFog3D ? 0.96 : 0.72;
        const outFr = fr * lr * fogFactor + fogR * (1 - fogFactor);
        const outFg = fg * lg * fogFactor + fogG * (1 - fogFactor);
        const outFb = fb * lb * fogFactor + fogB * (1 - fogFactor);
        const outBr = br * lr * fogFactor + fogR * fogBgScale * (1 - fogFactor);
        const outBg = bg * lg * fogFactor + fogG * fogBgScale * (1 - fogFactor);
        const outBb = bb * lb * fogFactor + fogB * fogBgScale * (1 - fogFactor);

        terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, floorBold);
      }
    }

    // ------------------------------------------------------------------
    // PASS 2.5: Vaulted 3D Monument Interior Ceiling / Dome / Timber Rafters
    // Cast above the horizon before Pass 3 walls so towering MonumentWalls cleanly occlude exterior sky
    // ------------------------------------------------------------------
    const nearCeilingMon = findMonumentContaining(view.camX, view.camY, world.monuments, 6);
    if (nearCeilingMon) {
      // Exact ceiling height matches 2.35x MonumentWall height anchored at floorEdge = horizon + baseH * 0.52 (2.35 - 0.52 = 1.83)
      const ceilPosZ = rows * 1.83;
      const ceilMaxRow = Math.min(rows - 1, horizon - 1);
      for (let row = 0; row <= ceilMaxRow; row++) {
        const p = horizon - row + 0.5;
        const rowDist = ceilPosZ / p;
        if (rowDist > effectiveMaxDist * 0.92) continue;
        const fogFactor = Math.max(0.18, Math.min(1, 1 - rowDist / (effectiveMaxDist * 0.95)));

        const ceilStepX = (rowDist * (rayDirX1 - rayDirX0)) / cols;
        const ceilStepY = (rowDist * (rayDirY1 - rayDirY0)) / cols;
        let ceilX = view.camX + rowDist * rayDirX0;
        let ceilY = view.camY + rowDist * rayDirY0;

        for (let col = 0; col < cols; col++) {
          const wx = Math.floor(ceilX);
          const wy = Math.floor(ceilY);
          const fx = ceilX - wx;
          const fy = ceilY - wy;
          ceilX += ceilStepX;
          ceilY += ceilStepY;

          // Only roof cells directly above the monument's enclosed walk-in interior hall
          if (
            Math.abs(wx - nearCeilingMon.x) > nearCeilingMon.interiorRadius ||
            Math.abs(wy - nearCeilingMon.y) > nearCeilingMon.interiorRadius
          ) {
            continue;
          }
          const tile = world.getTile(wx, wy);
          if (
            tile !== TileType.MonumentFloor &&
            tile !== TileType.MonumentCore &&
            tile !== TileType.MonumentArch
          ) {
            continue;
          }

          const cs = sampleMonumentCeilingCell(
            nearCeilingMon.architecture,
            fx,
            fy,
            wx,
            wy,
            nearCeilingMon.x,
            nearCeilingMon.y,
            nearCeilingMon.interiorRadius,
            nearCeilingMon.primaryRgb,
            nearCeilingMon.accentRgb,
            tSec
          );
          const [cGr, cGg, cGb] = computeMonumentSacredGlowColor(nearCeilingMon);
          const ceilDistCenter = Math.hypot(
            wx + fx - (nearCeilingMon.x + 0.5),
            wy + fy - (nearCeilingMon.y + 0.5)
          );
          const oculusGlow =
            Math.max(0, 1 - ceilDistCenter / (nearCeilingMon.interiorRadius + 0.8)) *
            (0.90 + 0.10 * Math.sin(tSec * 1.65 + nearCeilingMon.x * 0.4));
          const vaultBoost = 0.14 + oculusGlow * oculusGlow * 0.42;

          const litR = (cs.emissive ? 1.18 : Math.max(0.76, ambient.r + 0.24)) + (cGr / 255) * vaultBoost;
          const litG = (cs.emissive ? 1.15 : Math.max(0.74, ambient.g + 0.22)) + (cGg / 255) * vaultBoost;
          const litB = (cs.emissive ? 1.08 : Math.max(0.70, ambient.b + 0.20)) + (cGb / 255) * vaultBoost * 0.88;

          const outFr = cs.r * litR * fogFactor + fogR * (1 - fogFactor);
          const outFg = cs.g * litG * fogFactor + fogG * (1 - fogFactor);
          const outFb = cs.b * litB * fogFactor + fogB * (1 - fogFactor);
          const outBr = cs.bgR * litR * fogFactor + fogR * 0.65 * (1 - fogFactor);
          const outBg = cs.bgG * litG * fogFactor + fogG * 0.65 * (1 - fogFactor);
          const outBb = cs.bgB * litB * fogFactor + fogB * 0.65 * (1 - fogFactor);

          terminal.setCell(col, row, cs.ch, outFr, outFg, outFb, outBr, outBg, outBb, cs.bold ?? 0);
        }
      }
    }

    // ------------------------------------------------------------------
    // PASS 3: Wolfenstein 3D Raycasted Architectural Walls (DDA + Z-Buffer)
    // ------------------------------------------------------------------
    for (let col = 0; col < cols; col++) {
      const camXNorm = (2 * col) / cols - 1;
      const rayDirX = dirX + planeX * camXNorm;
      const rayDirY = dirY + planeY * camXNorm;

      const hit = castWallRayDDA(
        view.camX,
        view.camY,
        rayDirX,
        rayDirY,
        (wx, wy) => {
          const t = world.getTile(wx, wy);
          if (t === TileType.MazeShiftWall && world.isMazeShiftWallOpenAt(wx, wy)) {
            return TileType.StoneFloor;
          }
          return t;
        },
        effectiveMaxDist
      );

      this.zBuffer[col] = hit.perpDist;
      if (!hit.hit) continue;

      const isMonWall = hit.tile === TileType.MonumentWall;
      const isWaterfallWall = hit.tile === TileType.Waterfall;
      const wallScale = isMonWall
        ? 2.35
        : isWaterfallWall
          ? 1.92
          : hit.tile === TileType.RockWall
            ? 1.35
            : 1.18;
      const baseUnitH = rows / hit.perpDist;
      const lineHeight = Math.max(2, Math.floor(baseUnitH * wallScale));
      const drawEndRaw = isMonWall
        ? Math.floor(horizon + baseUnitH * 0.52)
        : Math.floor(horizon - lineHeight * 0.56) + lineHeight;
      const drawStartRaw = isMonWall ? drawEndRaw - lineHeight : Math.floor(horizon - lineHeight * 0.56);
      const drawStart = Math.max(0, drawStartRaw);
      const drawEnd = Math.min(rows - 1, drawEndRaw);
      this.wallTopBuffer[col] = drawStart;

      const fogFactor = compute3DFogFactor(hit.perpDist, effectiveMaxDist, isMonWall ? 0.14 : 0.08);

      // Compute dynamic light at the exact 3D wall surface hit point
      const hitWorldX = view.camX + rayDirX * hit.perpDist;
      const hitWorldY = view.camY + rayDirY * hit.perpDist;
      let lr = isMonWall ? Math.max(0.76, ambient.r) : ambient.r;
      let lg = isMonWall ? Math.max(0.74, ambient.g) : ambient.g;
      let lb = isMonWall ? Math.max(0.72, ambient.b) : ambient.b;
      for (let li = 0; li < lights.length; li++) {
        const l = lights[li];
        const ldx = hitWorldX - l.x;
        const ldy = hitWorldY - l.y;
        const dSq = ldx * ldx + ldy * ldy;
        const rSq = l.radius * l.radius;
        if (dSq < rSq) {
          const att = 1 - Math.sqrt(dSq) / l.radius;
          const a2 = att * att * l.intensity;
          lr += (l.r / 255) * a2;
          lg += (l.g / 255) * a2;
          lb += (l.b / 255) * a2;
        }
      }
      lr = Math.min(1.65, lr);
      lg = Math.min(1.65, lg);
      lb = Math.min(1.65, lb);

      const wallMon = isMonWall
        ? findMonumentContaining(hit.mapX + 0.5, hit.mapY + 0.5, world.monuments, 3)
        : null;
      if (isMonWall && wallMon && isPointInsideMonumentInterior(view.camX, view.camY, wallMon)) {
        // Warm bounced sanctuary light along interior monument walls
        const [wGr, wGg, wGb] = computeMonumentSacredGlowColor(wallMon);
        const wallBreath = 0.90 + 0.10 * Math.sin(tSec * 1.65 + wallMon.x * 0.4);
        lr = Math.min(1.68, lr + (wGr / 255) * 0.26 * wallBreath);
        lg = Math.min(1.65, lg + (wGg / 255) * 0.24 * wallBreath);
        lb = Math.min(1.55, lb + (wGb / 255) * 0.18 * wallBreath);
      }
      const hasWallBlood =
        !isMonWall &&
        battleDecals !== undefined &&
        battleDecals.hasWallDecalsOnTile(hit.mapX, hit.mapY);

      for (let row = drawStart; row <= drawEnd; row++) {
        const v = (row - drawStartRaw) / Math.max(1, lineHeight);
        let wCh: number;
        let wR: number;
        let wG: number;
        let wB: number;
        let wBgR: number;
        let wBgG: number;
        let wBgB: number;
        let wBold: number;
        let wEmissive = false;

        if (isMonWall && wallMon) {
          const mTex = sampleMonumentWallTexture(
            wallMon.architecture,
            hit.wallX,
            v,
            hit.side,
            wallMon.primaryRgb,
            wallMon.accentRgb,
            tSec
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
        } else {
          const tex = sampleWallTexture(hit.tile, hit.wallX, v, hit.side, visualTheme, tSec);
          wCh = tex.ch;
          wR = tex.r;
          wG = tex.g;
          wB = tex.b;
          wBgR = tex.bgR;
          wBgG = tex.bgG;
          wBgB = tex.bgB;
          wBold = tex.bold;
          wEmissive = isWaterfallWall;
          if (hit.tile === TileType.MazeShiftWall) {
            const [gr, gg, gb] = world.getMazeGateColorAt(hit.mapX, hit.mapY);
            if (wCh === 64 || wCh === 61) {
              wR = gr;
              wG = gg;
              wB = gb;
              wEmissive = true;
            }
          } else if (hit.tile === TileType.MazeIllusionWall && (view.flashbangRevealTimer ?? 0) > 0) {
            // Flashbang reveals hidden phantom walls with shimmering cyan glyphs!
            wCh = 126;
            wR = 112;
            wG = 236;
            wB = 255;
            wBgR = 24;
            wBgG = 78;
            wBgB = 118;
            wBold = 1;
            wEmissive = true;
          }
        }

        if (hasWallBlood && battleDecals) {
          const splat = battleDecals.sampleWallDecal(hit.mapX, hit.mapY, hit.wallX, v, hit.side);
          if (splat) {
            const a = splat.alpha;
            if (a > 0.2) {
              wCh = splat.ch;
              wBold = splat.bold;
            }
            wR = wR * (1 - a) + splat.r * a;
            wG = wG * (1 - a) + splat.g * a;
            wB = wB * (1 - a) + splat.b * a;
            wBgR = wBgR * (1 - a * 0.85) + splat.bgR * a * 0.85;
            wBgG = wBgG * (1 - a * 0.85) + splat.bgG * a * 0.85;
            wBgB = wBgB * (1 - a * 0.85) + splat.bgB * a * 0.85;
          }
        }

        // Subtle vertical ambient occlusion near bottom of wall where it meets ground
        const ao = v > 0.88 ? 0.82 + (1 - v) * 1.4 : 1.0;
        const eLr = wEmissive ? Math.max(1.05, lr) : lr;
        const eLg = wEmissive ? Math.max(1.05, lg) : lg;
        const eLb = wEmissive ? Math.max(1.05, lb) : lb;

        const wallFogBgScale = isDenseFog3D ? 0.94 : 0.72;
        const outFr = wR * eLr * ao * fogFactor + fogR * (1 - fogFactor);
        const outFg = wG * eLg * ao * fogFactor + fogG * (1 - fogFactor);
        const outFb = wB * eLb * ao * fogFactor + fogB * (1 - fogFactor);
        const outBr = wBgR * eLr * ao * fogFactor + fogR * wallFogBgScale * (1 - fogFactor);
        const outBg = wBgG * eLg * ao * fogFactor + fogG * wallFogBgScale * (1 - fogFactor);
        const outBb = wBgB * eLb * ao * fogFactor + fogB * wallFogBgScale * (1 - fogFactor);

        terminal.setCell(col, row, wCh, outFr, outFg, outFb, outBr, outBg, outBb, wBold);
      }
    }
    } // end non-alpine standard PASS 2 + PASS 2.5 + PASS 3

    // ------------------------------------------------------------------
    // PASS 4: Collect & Depth-Sort 3D Structured World Props, Enemies & Projectiles
    // ------------------------------------------------------------------
    this.objectsScratch.length = 0;

    // Scan local frustum grid around camera for 3D props (bamboo, sakura, tall pines, hoodoos, wildflowers, canopy trees, secret cave)
    const propRadius = isAlpine3D ? 13 : isValley3D ? 16 : 18;
    const minTileX = Math.floor(view.camX - propRadius);
    const maxTileX = Math.floor(view.camX + propRadius);
    const minTileY = Math.floor(view.camY - propRadius);
    const maxTileY = Math.floor(view.camY + propRadius);

    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        const tile = isHeightfield3D ? world.getTileIfLoaded(tx, ty) : world.getTile(tx, ty);
        const isCanyonFloorDebris =
          isCanyon3D &&
          tile === TileType.CanyonAbyss &&
          (((Math.imul(tx, 73856093) ^ Math.imul(ty, 19349663)) >>> 0) % 100) < 28;
        if (tile === null || (!is3DPropTile(tile) && !isCanyonFloorDebris)) continue;
        const ox = tx + 0.5;
        const oy = ty + 0.5;
        const dx = ox - view.camX;
        const dy = oy - view.camY;
        const distSq = dx * dx + dy * dy;
        if (distSq > propRadius * propRadius || distSq < 0.12) continue;
        // Quick front-hemisphere frustum cull
        const forwardDot = dx * dirX + dy * dirY;
        if (forwardDot < 0.2) continue;

        let shrineAttuned = false;
        let portal: PortalPoint | undefined;
        let relic: RelicAltarPoint | undefined;
        let archMon: MonumentPoint | undefined;
        if (tile === TileType.ToriiCore || tile === TileType.CanyonCheckpoint) {
          const sh = world.shrines.find((s) => s.x === tx && s.y === ty);
          shrineAttuned = Boolean(sh?.attuned);
        } else if (tile === TileType.Portal) {
          portal = world.portals.find((p) => p.x === tx && p.y === ty);
        } else if (tile === TileType.RelicAltar) {
          relic = world.relicAltars.find((r) => r.x === tx && r.y === ty);
        } else if (tile === TileType.MonumentArch) {
          archMon = findMonumentContaining(ox, oy, world.monuments, 2) ?? undefined;
        }
        const { variant } = world.getBiomeAndVariant(tx, ty);
        this.objectsScratch.push({
          kind: 'prop',
          x: ox,
          y: oy,
          distSq,
          tile,
          shrineAttuned,
          portal,
          relic,
          monument: archMon,
          variant,
        });
      }
    }

    // Add Huge Iconic Monuments with extended 44-tile sightline so they tower over the horizon!
    for (let i = 0; i < world.monuments.length; i++) {
      const m = world.monuments[i];
      const ox = m.x + 0.5;
      const oy = m.y + 0.5;
      const dx = ox - view.camX;
      const dy = oy - view.camY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 44 * 44 || distSq < 0.8) continue;
      const forwardDot = dx * dirX + dy * dirY;
      if (forwardDot < 0.35) continue;
      this.objectsScratch.push({
        kind: 'monument',
        x: ox,
        y: oy,
        distSq,
        monument: m,
        variant: i,
      });
    }

    // Add Enemies
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const dx = e.x - view.camX;
      const dy = e.y - view.camY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 22 * 22 || distSq < 0.15) continue;
      if (dx * dirX + dy * dirY < 0.25) continue;
      this.objectsScratch.push({
        kind: 'enemy',
        x: e.x,
        y: e.y,
        distSq,
        enemy: e,
        variant: e.id & 15,
      });
    }

    // Add River Crocodiles
    for (let i = 0; i < crocodiles.length; i++) {
      const c = crocodiles[i];
      const dx = c.x - view.camX;
      const dy = c.y - view.camY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 24 * 24 || distSq < 0.08) continue;
      if (dx * dirX + dy * dirY < 0.15) continue;
      this.objectsScratch.push({
        kind: 'crocodile',
        x: c.x,
        y: c.y,
        distSq,
        crocodile: c,
        variant: c.id & 15,
      });
    }

    // Add Rare Passive Canyon Wildlife (soaring giant birds, wild cats, canyon bats)
    for (let i = 0; i < wildlife.length; i++) {
      const w = wildlife[i];
      const dx = w.x - view.camX;
      const dy = w.y - view.camY;
      const distSq = dx * dx + dy * dy;
      const maxRange = w.kind === 'giant-bird' ? 38 : 26;
      if (distSq > maxRange * maxRange || distSq < 0.15) continue;
      if (dx * dirX + dy * dirY < 0.15) continue;
      this.objectsScratch.push({
        kind: 'wildlife',
        x: w.x,
        y: w.y,
        distSq,
        wildlife: w,
        variant: w.id & 15,
      });
    }

    // Add Projectiles
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.active) continue;
      const dx = p.x - view.camX;
      const dy = p.y - view.camY;
      const distSq = dx * dx + dy * dy;
      if (distSq > 22 * 22 || distSq < 0.1) continue;
      if (dx * dirX + dy * dirY < 0.2) continue;
      this.objectsScratch.push({
        kind: 'projectile',
        x: p.x,
        y: p.y,
        distSq,
        projectile: p,
        variant: i,
      });
    }

    // Back-to-front painter's sort
    this.objectsScratch.sort((a, b) => b.distSq - a.distSq);

    const invDet = 1.0 / (planeX * dirY - dirX * planeY);

    for (let i = 0; i < this.objectsScratch.length; i++) {
      const obj = this.objectsScratch[i];
      const relX = obj.x - view.camX;
      const relY = obj.y - view.camY;

      const transformX = invDet * (dirY * relX - dirX * relY);
      const transformY = invDet * (-planeY * relX + planeX * relY); // Depth Z
      const objMaxDist =
        obj.kind === 'monument' ||
        (obj.kind === 'prop' &&
          obj.tile === TileType.FujiTree &&
          getFujiTreeSizeTier(obj.variant) === 'sacred')
          ? Math.max(effectiveMaxDist, 48)
          : obj.kind === 'wildlife' && obj.wildlife?.kind === 'giant-bird'
            ? Math.max(effectiveMaxDist, 36)
            : effectiveMaxDist;
      if (transformY <= 0.28 || transformY > objMaxDist) continue;

      const screenX = Math.floor((cols * 0.5) * (1 + transformX / transformY));
      const fogFactor = compute3DFogFactor(
        transformY,
        objMaxDist,
        obj.kind === 'monument' || obj.kind === 'wildlife' ? 0.28 : obj.kind === 'enemy' ? 0.22 : 0.10
      );

      // Compute dynamic light at object world position
      let lr = ambient.r;
      let lg = ambient.g;
      let lb = ambient.b;
      for (let li = 0; li < lights.length; li++) {
        const l = lights[li];
        const dSq = (obj.x - l.x) * (obj.x - l.x) + (obj.y - l.y) * (obj.y - l.y);
        const rSq = l.radius * l.radius;
        if (dSq < rSq) {
          const att = 1 - Math.sqrt(dSq) / l.radius;
          const a2 = att * att * l.intensity;
          lr += (l.r / 255) * a2;
          lg += (l.g / 255) * a2;
          lb += (l.b / 255) * a2;
        }
      }
      lr = Math.min(1.65, lr);
      lg = Math.min(1.65, lg);
      lb = Math.min(1.65, lb);

      // Anchor every object on Alpine Peaks & Red Canyon directly onto its true 3D elevation (or flight altitude)!
      let objHorizon = horizon;
      if (isHeightfield3D) {
        const objElev =
          obj.kind === 'wildlife' && obj.wildlife
            ? obj.wildlife.z
            : world.getTerrainElevation(obj.x, obj.y);
        objHorizon = horizon - Math.round(((objElev - alpinePlayerZ) * alpineElevScale) / transformY);
      }

      if (obj.kind === 'prop' && obj.tile !== undefined) {
        const objBushState =
          obj.tile === TileType.ForestBush && view.bushDisturbances
            ? view.bushDisturbances.get(bushTileKey(Math.floor(obj.x), Math.floor(obj.y)))
            : undefined;
        this.draw3DProp(
          terminal,
          obj.tile,
          screenX,
          objHorizon,
          transformY,
          rows,
          cols,
          tSec,
          obj.variant,
          Boolean(obj.shrineAttuned),
          lr,
          lg,
          lb,
          fogFactor,
          fogR,
          fogG,
          fogB,
          obj.portal,
          obj.relic,
          view.unlockedRealms,
          obj.monument,
          Boolean(view.secretCaveUnlocked),
          view.portalsOpen !== false,
          fujiTreeStyle,
          objBushState
        );
      } else if (obj.kind === 'monument' && obj.monument) {
        const insideInterior = isPointInsideMonumentInterior(view.camX, view.camY, obj.monument);
        this.draw3DMonument(
          terminal,
          obj.monument,
          screenX,
          objHorizon,
          transformY,
          rows,
          cols,
          tSec,
          lr,
          lg,
          lb,
          fogFactor,
          fogR,
          fogG,
          fogB,
          insideInterior
        );
      } else if (obj.kind === 'enemy' && obj.enemy) {
        this.draw3DEnemy(
          terminal,
          obj.enemy,
          screenX,
          objHorizon,
          transformY,
          rows,
          cols,
          tSec,
          lr,
          lg,
          lb,
          fogFactor,
          fogR,
          fogG,
          fogB
        );
      } else if (obj.kind === 'crocodile' && obj.crocodile) {
        this.draw3DCrocodile(
          terminal,
          obj.crocodile,
          screenX,
          objHorizon,
          transformY,
          rows,
          cols,
          tSec,
          lr,
          lg,
          lb,
          fogFactor,
          fogR,
          fogG,
          fogB
        );
      } else if (obj.kind === 'wildlife' && obj.wildlife) {
        this.draw3DWildlife(
          terminal,
          obj.wildlife,
          screenX,
          objHorizon,
          transformY,
          rows,
          cols,
          tSec,
          lr,
          lg,
          lb,
          fogFactor,
          fogR,
          fogG,
          fogB
        );
      } else if (obj.kind === 'projectile' && obj.projectile) {
        this.draw3DProjectile(terminal, obj.projectile, screenX, objHorizon, transformY, rows, cols);
      }
    }

    // ------------------------------------------------------------------
    // PASS 5: Z-Buffered 3D World Particles & Enemy Death Shockwave Rings
    // ------------------------------------------------------------------
    if (battleDecals && battleDecals.burstRings.length > 0) {
      for (let ri = 0; ri < battleDecals.burstRings.length; ri++) {
        const ring = battleDecals.burstRings[ri];
        const prog = ring.age / Math.max(0.01, ring.maxAge);
        const rad = ring.maxRadius * (0.18 + Math.pow(prog, 0.72) * 0.92);
        const fade = Math.max(0, 1 - prog);
        const segs = 22;
        for (let s = 0; s < segs; s++) {
          const a = (s / segs) * Math.PI * 2 + prog * 1.4;
          const rx = ring.x + Math.cos(a) * rad;
          const ry = ring.y + Math.sin(a) * rad;
          const relX = rx - view.camX;
          const relY = ry - view.camY;
          const transformX = invDet * (dirY * relX - dirX * relY);
          const transformY = invDet * (-planeY * relX + planeX * relY);
          if (transformY <= 0.35 || transformY > 20) continue;
          const col = Math.floor((cols * 0.5) * (1 + transformX / transformY));
          if (col < 0 || col >= cols || transformY >= this.zBuffer[col]) continue;
          const worldHeight = -0.36 + Math.sin(prog * Math.PI) * 0.25;
          const row = Math.floor(horizon - (worldHeight * rows) / transformY);
          if (row < 0 || row >= rows) continue;
          const idx = row * cols + col;
          const rgb = s % 2 === 0 ? ring.primaryRgb : ring.accentRgb;
          const ch = prog < 0.35 ? 42 : prog < 0.7 ? 43 : 46; // '*' '+' '.'
          terminal.setCell(
            col,
            row,
            ch,
            rgb[0] * fade,
            rgb[1] * fade,
            rgb[2] * fade,
            terminal.back.bgR[idx],
            terminal.back.bgG[idx],
            terminal.back.bgB[idx],
            prog < 0.55 ? 1 : 0
          );
        }
      }
    }

    for (let i = 0; i < particleCount; i++) {
      if (!pActive[i]) continue;
      const relX = pX[i] - view.camX;
      const relY = pY[i] - view.camY;
      const transformX = invDet * (dirY * relX - dirX * relY);
      const transformY = invDet * (-planeY * relX + planeX * relY);
      if (transformY <= 0.32 || transformY > 22) continue;

      const col = Math.floor((cols * 0.5) * (1 + transformX / transformY));
      if (col < 0 || col >= cols || transformY >= this.zBuffer[col]) continue;

      const lifeFrac = pAge[i] / Math.max(0.01, pLife[i]);
      // Use true simulated 3D particle height pZ when available, mapped cleanly around eye-line
      const worldHeight = pZ
        ? pZ[i] - 0.52
        : 0.72 - lifeFrac * 0.95 + Math.sin(tSec * 3.5 + i) * 0.08;
      const row = Math.floor(horizon - (worldHeight * rows) / transformY);
      if (row < 0 || row >= rows) continue;

      const isGlowMote = pGlow !== undefined && pGlow[i] === 1;
      const clampedFrac = Math.max(0, Math.min(1, lifeFrac));
      const fade = isGlowMote
        ? Math.sin(clampedFrac * Math.PI) * (0.76 + 0.24 * Math.sin(tSec * 3.8 + i * 1.9))
        : Math.max(0.12, 1 - clampedFrac * clampedFrac * 0.85);
      if (fade <= 0.04) continue;

      const idx = row * cols + col;
      const baseBgR = terminal.back.bgR[idx];
      const baseBgG = terminal.back.bgG[idx];
      const baseBgB = terminal.back.bgB[idx];

      if (isGlowMote) {
        // Subtle luminous ASCII halo on the mote cell and soft 1-cell radiant spillover
        const haloR = pR[i] * fade;
        const haloG = pG[i] * fade;
        const haloB = pB[i] * fade;
        terminal.setCell(
          col,
          row,
          pChar[i],
          Math.min(255, haloR * 1.15 + 24 * fade),
          Math.min(255, haloG * 1.12 + 20 * fade),
          Math.min(255, haloB * 1.08 + 12 * fade),
          Math.min(255, baseBgR + haloR * 0.30),
          Math.min(255, baseBgG + haloG * 0.28),
          Math.min(255, baseBgB + haloB * 0.22),
          1
        );
        const spill = 0.11 * fade;
        const nOffsets: ReadonlyArray<[number, number]> = [
          [col - 1, row],
          [col + 1, row],
          [col, row - 1],
          [col, row + 1],
        ];
        for (let n = 0; n < 4; n++) {
          const nc = nOffsets[n][0];
          const nr = nOffsets[n][1];
          if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
          const nIdx = nr * cols + nc;
          terminal.setCell(
            nc,
            nr,
            terminal.back.chars[nIdx],
            Math.min(255, terminal.back.fgR[nIdx] + pR[i] * spill),
            Math.min(255, terminal.back.fgG[nIdx] + pG[i] * spill),
            Math.min(255, terminal.back.fgB[nIdx] + pB[i] * spill),
            Math.min(255, terminal.back.bgR[nIdx] + pR[i] * spill * 0.9),
            Math.min(255, terminal.back.bgG[nIdx] + pG[i] * spill * 0.85),
            Math.min(255, terminal.back.bgB[nIdx] + pB[i] * spill * 0.72),
            terminal.back.bold[nIdx]
          );
        }
      } else {
        terminal.setCell(
          col,
          row,
          pChar[i],
          pR[i] * fade,
          pG[i] * fade,
          pB[i] * fade,
          baseBgR,
          baseBgG,
          baseBgB,
          1
        );
      }
    }

    // ------------------------------------------------------------------
    // PASS 5.3: 3D Luxury Art-Deco Crimson Suspension Bridges (towers, catenary cables, hangers & beacons)
    // ------------------------------------------------------------------
    if (isValley3D && world.canyonBridges.length > 0) {
      this.draw3DCanyonSuspensionBridges(
        terminal,
        world,
        view,
        cols,
        rows,
        horizon,
        alpineEyeZ,
        alpineElevScale,
        dirX,
        dirY,
        planeX,
        planeY,
        invDet,
        effectiveMaxDist,
        fogR,
        fogG,
        fogB,
        tSec
      );
    }

    // Z-buffered 3D Flashbang Pickup Orbs inside Kuroi Labyrinth
    if (world.mazeLayout) {
      const m = world.mazeLayout;
      const orbPulse = Math.sin(tSec * 6.0) * 0.5 + 0.5;
      for (let i = 0; i < m.flashbangPickups.length; i++) {
        const p = m.flashbangPickups[i];
        if (p.collected) continue;
        const relX = p.x - view.camX;
        const relY = p.y - view.camY;
        const transformX = invDet * (dirY * relX - dirX * relY);
        const transformY = invDet * (-planeY * relX + planeX * relY);
        if (transformY <= 0.3 || transformY > effectiveMaxDist) continue;
        const scX = Math.floor((cols * 0.5) * (1 + transformX / transformY));
        if (scX < 1 || scX >= cols - 1 || transformY >= this.zBuffer[scX]) continue;
        const scY = Math.floor(horizon + ((0.18 - orbPulse * 0.14) * rows) / transformY);
        if (scY < 1 || scY >= rows - 1) continue;
        terminal.setCell(scX, scY, 64, 255, 252, 214, 198, 156, 36, 1);
        if (transformY < 10) {
          terminal.setCell(scX - 1, scY, 42, 255, 224, 96, 0, 0, 0, 1);
          terminal.setCell(scX + 1, scY, 42, 255, 224, 96, 0, 0, 0, 1);
          terminal.setCell(scX, scY - 1, 43, 255, 250, 200, 0, 0, 0, 1);
        }
      }
    }

    // ------------------------------------------------------------------
    // PASS 5.5: Dynamic Pure-ASCII Seasonal & Weather Overlays (skip raw rain streaks while submerged!)
    // ------------------------------------------------------------------
    const isSubmerged3D = Boolean(view.submerged);
    if (!isSubmerged3D) {
      if (isFujiWhiteout) {
        // Above timberline mid-slope whiteout zone: fog & heavy snow ONLY!
        this.drawWeatherOverlay(
          terminal,
          'fog',
          Math.max(0.88, fogK3D),
          0,
          cols,
          rows,
          tSec,
          horizon,
          fogR,
          fogG,
          fogB
        );
        this.drawWeatherOverlay(
          terminal,
          'snow',
          0.98,
          0,
          cols,
          rows,
          tSec,
          horizon,
          fogR,
          fogG,
          fogB
        );
      } else {
        this.drawSeasonalOverlay(terminal, season, snowBuildup, sakuraProximity, cols, rows, tSec);
        if (weather !== 'clear' && weatherIntensity > 0.04) {
          this.drawWeatherOverlay(
            terminal,
            weather,
            weatherIntensity,
            lightningFlash,
            cols,
            rows,
            tSec,
            horizon,
            fogR,
            fogG,
            fogB
          );
        }
      }
    }

    // ------------------------------------------------------------------
    // PASS 6: First-Person Elemental Energy Wave, Katana, Shield, Water/Underwater & Cactus Spike Overlays
    // ------------------------------------------------------------------
    if (isSubmerged3D) {
      this.drawUnderwaterOverlay(terminal, cols, rows, tSec, view.oxygenRatio ?? 1);
    } else if (view.inWater && view.showKatana) {
      this.drawWadingWaterRim(terminal, cols, rows, tSec);
    }

    // Cache exact camera projection state so renderGuidewayOverlay3D draws crisp Canvas2D chevrons
    this.lastGuidewayState = {
      camX: view.camX,
      camY: view.camY,
      dirX,
      dirY,
      planeX,
      planeY,
      horizonNorm: horizon / Math.max(1, rows),
      isHeightfield3D,
      alpineEyeZ,
      alpineElevScaleNorm: alpineElevScale / Math.max(1, rows),
      cols,
    };

    if (view.showKatana && !view.valleyDeath) {
      this.drawFirstPersonEffectsAndKatana(terminal, view, cols, rows, tSec);
    }

    if (view.cactusSpikeFlash && view.cactusSpikeFlash > 0.04) {
      this.drawCactusSpikeOverlay(terminal, view.cactusSpikeFlash, cols, rows);
    }

    // Brief golden-white Flashbang blind detonation flash
    if (view.flashbangScreenFlash && view.flashbangScreenFlash > 0.04) {
      const a = Math.min(0.86, view.flashbangScreenFlash * 0.86);
      for (let r = 0; r < rows; r++) {
        const rowOff = r * cols;
        for (let c = 0; c < cols; c++) {
          const idx = rowOff + c;
          terminal.back.bgR[idx] = Math.min(255, terminal.back.bgR[idx] * (1 - a) + 255 * a);
          terminal.back.bgG[idx] = Math.min(255, terminal.back.bgG[idx] * (1 - a) + 250 * a);
          terminal.back.bgB[idx] = Math.min(255, terminal.back.bgB[idx] * (1 - a) + 220 * a);
        }
      }
    }

    if (view.portalWarpFlash && view.portalWarpFlash > 0.02) {
      this.drawPortalWarpOverlay(terminal, view.portalWarpFlash, cols, rows, tSec);
    }

    if (view.crocLeapOverlayProgress && view.crocLeapOverlayProgress > 0) {
      this.drawCrocodileLeapOverlay(terminal, view.crocLeapOverlayProgress, cols, rows, tSec);
    }

    if (view.valleyDeath) {
      this.drawValleyDeathOverlay(terminal, view.valleyDeath, cols, rows, tSec);
    }
  }

  /**
   * Renders rich multi-part 3D Japanese architectural & natural objects:
   * - Bamboo: 3 staggered cylindrical stalks with horizontal culm nodes, 3D curved lighting, and swaying leaf fronds
   * - SakuraTree: Gnarled bark trunk + volumetric pink/white layered blossom canopy with highlights & depth shadow
   * - ToriiCore / ToriiPillar: Vermilion double-lintel Torii Gate with glowing spirit seal
   * - Lantern (Toro): Sculpted stone pedestal, warm flickering firebox, and curved pagoda roof
   * - Brazier: Iron tripod with roaring multi-color animated ASCII fire
   * - Chest: Lacquered wooden chest with gleaming gold trim
   */
  private draw3DProp(
    terminal: AsciiTerminalBuffer,
    tile: TileType,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number,
    tSec: number,
    variant: number,
    shrineAttuned: boolean,
    lr: number,
    lg: number,
    lb: number,
    fog: number,
    fogR: number,
    fogG: number,
    fogB: number,
    portal?: PortalPoint,
    relic?: RelicAltarPoint,
    unlockedRealms?: readonly RealmId[],
    monument?: MonumentPoint,
    secretCaveUnlocked = false,
    portalsOpen = true,
    fujiTreeStyle?: FujiTreeWeatherStyle,
    bushState?: BushDisturbance
  ): void {
    const baseH = rows / depth;
    const baseW = (cols * 0.56) / depth; // Account for micro-ASCII cell aspect ratio (~5:9)

    let heightScale = 1.2;
    let widthScale = 0.95;
    let bottomLift = 0.0;

    if (tile === TileType.Bamboo) {
      heightScale = 1.68;
      widthScale = 1.36;
    } else if (tile === TileType.SakuraTree) {
      heightScale = 1.72;
      widthScale = 1.55;
    } else if (tile === TileType.TallPine) {
      heightScale = 2.48;
      widthScale = 1.44;
    } else if (tile === TileType.ToriiCore) {
      heightScale = 1.68;
      widthScale = 1.75;
    } else if (tile === TileType.ToriiPillar) {
      heightScale = 1.55;
      widthScale = 0.52;
    } else if (tile === TileType.Lantern) {
      heightScale = 0.92;
      widthScale = 0.52;
    } else if (tile === TileType.Brazier) {
      heightScale = 0.72;
      widthScale = 0.58;
    } else if (tile === TileType.Chest) {
      heightScale = 0.48;
      widthScale = 0.68;
      bottomLift = 0.02;
    } else if (tile === TileType.Portal) {
      heightScale = 1.64;
      widthScale = 1.48;
    } else if (tile === TileType.RelicAltar) {
      heightScale = 1.08;
      widthScale = 0.95;
    } else if (tile === TileType.MonumentArch) {
      heightScale = 2.35;
      widthScale = 1.08;
    } else if (tile === TileType.RedHoodoo) {
      heightScale = 2.55;
      widthScale = 1.18;
    } else if (tile === TileType.CanyonCheckpoint) {
      heightScale = 1.62;
      widthScale = 1.05;
    } else if (tile === TileType.SaguaroCactus) {
      heightScale = 2.18;
      widthScale = 1.18;
    } else if (tile === TileType.DesertFlora) {
      heightScale = 0.72;
      widthScale = 0.96;
      bottomLift = 0.01;
    } else if (tile === TileType.WildflowerMeadow) {
      heightScale = 0.62;
      widthScale = 1.08;
      bottomLift = 0.01;
    } else if (tile === TileType.EmeraldCanopyTree) {
      heightScale = 2.42;
      widthScale = 1.65;
    } else if (tile === TileType.ForestBush) {
      heightScale = 0.68;
      widthScale = 1.66;
      bottomLift = 0.01;
    } else if (tile === TileType.FujiTree) {
      const fSpec = FUJI_TREE_SPECS[getFujiTreeSizeTier(variant)];
      heightScale = fSpec.heightScale3D;
      widthScale = fSpec.widthScale3D;
    } else if (tile === TileType.SecretCave || tile === TileType.MazeExitGate) {
      heightScale = 2.15;
      widthScale = 1.85;
    } else if (tile === TileType.CanyonAbyss) {
      // 3D deep canyon floor rocks, jagged boulder crags, gnarled dry scrub & bleached desert bones!
      const kind = variant % 4;
      if (kind === 0) {
        heightScale = 1.55;
        widthScale = 1.32;
      } else if (kind === 1) {
        heightScale = 0.82;
        widthScale = 1.38;
      } else if (kind === 2) {
        heightScale = 0.95;
        widthScale = 1.12;
      } else {
        heightScale = 0.56;
        widthScale = 0.92;
      }
    }

    const sprH = Math.max(3, Math.floor(baseH * heightScale));
    const sprW = Math.max(3, Math.floor(baseW * widthScale));
    const floorRow = Math.floor(horizon + baseH * (0.52 - bottomLift));
    const startY = floorRow - sprH;
    const endY = floorRow;
    const startX = screenX - Math.floor(sprW * 0.5);
    const endX = startX + sprW;

    const minCol = Math.max(0, startX);
    const maxCol = Math.min(cols - 1, endX);
    const minRow = Math.max(0, startY);
    const maxRow = Math.min(rows - 1, endY);

    const sway = Math.sin(tSec * 2.1 + variant * 1.7) * 0.035;

    for (let col = minCol; col <= maxCol; col++) {
      if (depth >= this.zBuffer[col]) continue;
      const u = (col - startX) / Math.max(1, sprW); // [0..1]

      for (let row = minRow; row <= maxRow; row++) {
        if (this.useAlpineCellZ && depth >= this.alpineCellZBuffer[row * cols + col]) continue;
        const v = (row - startY) / Math.max(1, sprH); // 0 top -> 1 base
        let hit = false;
        let ch = 35;
        let fr = 120;
        let fg = 120;
        let fb = 120;
        let br = 30;
        let bg = 30;
        let bb = 30;
        let bold = 0;
        let emissive = false;
        let keepBg = false;

        if (tile === TileType.Bamboo) {
          // 3 staggered cylindrical bamboo culms with horizontal rings, twigs & drooping leaf sprays
          const uSway = u + sway * (1 - v);
          const stalks: readonly [number, number, number][] = [
            [0.27, 0.068, 0.94],
            [0.50, 0.076, 1.06],
            [0.73, 0.064, 0.86],
          ];
          for (let s = 0; s < 3; s++) {
            const [cx, baseR, bright] = stalks[s];
            // Natural slight upward taper on bamboo culms
            const halfR = baseR * (0.80 + v * 0.24);
            const distFromCenter = (uSway - cx) / halfR; // -1..1 across cylinder
            if (Math.abs(distFromCenter) <= 1.0 && v > 0.05) {
              hit = true;
              // 3D Cylindrical normal lighting (left lit, right shaded)
              const cylShade = (0.55 + Math.cos((distFromCenter + 0.25) * 1.35) * 0.55) * bright;
              const isNode = ((v * 6.5 + s * 0.35) % 1) < 0.085;
              if (isNode) {
                ch = 61; // '=' bamboo joint ring
                fr = 186 * cylShade;
                fg = 228 * cylShade;
                fb = 136 * cylShade;
                br = 46 * cylShade;
                bg = 86 * cylShade;
                bb = 40 * cylShade;
                bold = 1;
              } else {
                ch = distFromCenter < -0.2 ? 124 : distFromCenter > 0.35 ? 58 : 35; // '|' '#' ':'
                fr = 94 * cylShade;
                fg = 204 * cylShade;
                fb = 112 * cylShade;
                br = 26 * cylShade;
                bg = 78 * cylShade;
                bb = 36 * cylShade;
                bold = distFromCenter < 0 ? 1 : 0;
              }
              break;
            }
          }

          // Anchored arching bamboo twigs & tapered drooping lanceolate leaf blades (never floating stripes!)
          if (!hit && v < 0.58) {
            const nodes: readonly [number, number, number, number][] = [
              // [culmX, nodeY, side (-1 left / +1 right), lengthScale]
              [0.27, 0.14, -1, 1.0],
              [0.27, 0.30, 1, 0.85],
              [0.27, 0.42, -1, 0.88],
              [0.50, 0.09, -1, 1.05],
              [0.50, 0.12, 1, 1.05],
              [0.50, 0.26, -1, 0.92],
              [0.50, 0.36, 1, 0.92],
              [0.73, 0.18, 1, 0.98],
              [0.73, 0.32, -1, 0.82],
              [0.73, 0.44, 1, 0.86],
            ];
            for (let n = 0; n < nodes.length && !hit; n++) {
              const [nx, ny, dir, lenScale] = nodes[n];
              const tipX = nx + dir * 0.115 * lenScale;
              const tipY = ny - 0.032;

              // Slender twig stem connecting culm node to leaf spray
              const txSpan = tipX - nx;
              const tySpan = tipY - ny;
              const tTwig =
                ((uSway - nx) * txSpan + (v - ny) * tySpan) /
                Math.max(1e-5, txSpan * txSpan + tySpan * tySpan);
              if (tTwig >= 0 && tTwig <= 1) {
                const px = nx + txSpan * tTwig;
                const py = ny + tySpan * tTwig - Math.sin(tTwig * Math.PI) * 0.014;
                if (Math.hypot((uSway - px) * 1.1, v - py) < 0.016) {
                  hit = true;
                  ch = dir > 0 ? 47 : 92; // '/' or '\'
                  fr = 128;
                  fg = 198;
                  fb = 96;
                  br = 20;
                  bg = 56;
                  bb = 24;
                  keepBg = true;
                  break;
                }
              }

              // Fan of 3 slender tapered drooping leaf blades per twig tip
              for (let l = 0; l < 3; l++) {
                const spread = l - 1; // -1 upper, 0 mid, +1 lower drooping
                const leafLenU = (0.125 + (l === 1 ? 0.035 : 0)) * lenScale;
                const endX = tipX + dir * leafLenU;
                const endY = tipY + 0.068 + spread * 0.048;
                const dx = endX - tipX;
                const dy = endY - tipY;
                const denom = dx * dx + dy * dy;
                if (denom < 1e-5) continue;
                const t = ((uSway - tipX) * dx + (v - tipY) * dy) / denom;
                if (t < 0 || t > 1) continue;

                // Natural graceful downward arch along blade length
                const bx = tipX + dx * t;
                const by = tipY + dy * t - Math.sin(t * Math.PI) * 0.022;
                const dPerp = Math.hypot((uSway - bx) * 0.92, (v - by) * 1.15);
                // Tapered lanceolate width: narrow stem -> fuller mid-blade -> sharp pointed tip
                const halfW = 0.031 * Math.sin(t * Math.PI) * (1.0 - t * 0.18);
                if (dPerp <= halfW) {
                  hit = true;
                  const shade = 0.72 + (1 - v) * 0.32 + t * 0.22;
                  fr = Math.min(255, (64 + t * 92) * shade);
                  fg = Math.min(255, (168 + t * 62) * shade);
                  fb = Math.min(255, (68 + t * 38) * shade);
                  br = Math.min(255, 18 * shade);
                  bg = Math.min(255, (62 + t * 24) * shade);
                  bb = Math.min(255, 22 * shade);
                  bold = t > 0.52 ? 1 : 0;
                  // Natural delicate leaf glyphs following blade contour
                  if (t > 0.78) {
                    ch = 39; // '\'' pointed leaf tip
                  } else if (t < 0.18) {
                    ch = 45; // '-' stem attachment
                  } else if (spread > 0) {
                    ch = dir > 0 ? 92 : 47; // drooping '\\' or '/'
                  } else if (spread < 0) {
                    ch = 126; // '~' arching upper blade
                  } else {
                    ch = dir > 0 ? 44 : 46; // ',' / '.' soft leafy center
                  }
                  break;
                }
              }
            }
          }
        } else if (tile === TileType.SakuraTree) {
          // Volumetric layered cherry blossom canopy (upper 60%) + gnarled wooden trunk (lower 52%)
          const uSway = u + sway * (1 - v) * 0.8;
          // 3 overlapping spherical blossom clusters
          const c1 = Math.hypot((uSway - 0.50) * 1.15, (v - 0.28) * 1.55);
          const c2 = Math.hypot((uSway - 0.27) * 1.35, (v - 0.38) * 1.75);
          const c3 = Math.hypot((uSway - 0.73) * 1.35, (v - 0.36) * 1.75);
          const minBlob = Math.min(c1, c2, c3);
          const edgeRuff = Math.sin(uSway * 24 + v * 19 + variant) * 0.055;

          if (minBlob < 0.44 + edgeRuff) {
            hit = true;
            // Spherical 3D top-left sunlit shading on blossom canopy
            const shade3d = Math.max(0.42, 1.12 - v * 0.85 - Math.abs(uSway - 0.42) * 0.45);
            const isHighlight = minBlob < 0.24 && v < 0.32;
            const petalNoise = ((Math.floor(uSway * 24) * 7 + Math.floor(v * 20) * 13) % 4);
            ch = isHighlight ? 42 : petalNoise === 0 ? 64 : petalNoise === 1 ? 38 : 37; // '*' '@' '&' '%'
            fr = (isHighlight ? 255 : 248) * shade3d;
            fg = (isHighlight ? 214 : 148) * shade3d;
            fb = (isHighlight ? 228 : 188) * shade3d;
            br = 132 * shade3d;
            bg = 52 * shade3d;
            bb = 82 * shade3d;
            bold = isHighlight ? 1 : 0;
          } else if (v >= 0.42) {
            // Tapered gnarled trunk with flared roots
            const trunkCenter = 0.5 + Math.sin(v * 6 + variant) * 0.03;
            const trunkHalfW = 0.065 + Math.max(0, v - 0.75) * 0.24;
            const td = (u - trunkCenter) / trunkHalfW;
            if (Math.abs(td) <= 1.0) {
              hit = true;
              const cyl = 0.55 + Math.cos((td + 0.25) * 1.3) * 0.45;
              ch = Math.abs(td) > 0.65 ? 124 : 35; // '|' '#'
              fr = 122 * cyl;
              fg = 86 * cyl;
              fb = 68 * cyl;
              br = 48 * cyl;
              bg = 32 * cyl;
              bb = 26 * cyl;
            }
          }
        } else if (tile === TileType.TallPine) {
          // Towering snow-draped Himalayan Alpine Pine Conifer (4 tiered evergreen boughs + thick white snow caps!)
          const uSway = u + sway * (1 - v) * 0.55;
          const dxPine = Math.abs(uSway - 0.5);
          if (v < 0.84) {
            // 4 stepped triangular conifer bough tiers widening downward
            const tierIdx = Math.min(3, Math.floor(v / 0.21));
            const tierLocalV = (v - tierIdx * 0.21) / 0.21;
            const tierMaxW = 0.06 + tierIdx * 0.085 + tierLocalV * (0.14 + tierIdx * 0.045);
            const boughNotch = Math.sin(uSway * 22 + tierIdx * 3.1 + variant) * 0.028;
            if (dxPine < tierMaxW + boughNotch) {
              hit = true;
              const isSnowCap = tierLocalV < 0.36 || v < 0.10;
              const needleShade = Math.max(0.45, 1.06 - dxPine * 1.05 - tierLocalV * 0.22);
              if (isSnowCap) {
                ch = v < 0.08 ? 94 : ((Math.floor(uSway * 20) + Math.floor(v * 20)) % 3 === 0 ? 42 : 47);
                fr = 242 * needleShade;
                fg = 250 * needleShade;
                fb = 255 * needleShade;
                br = 136 * needleShade;
                bg = 166 * needleShade;
                bb = 198 * needleShade;
                bold = 1;
              } else {
                ch = uSway < 0.5 ? 47 : 92; // '/' '\' conifer pine boughs
                fr = 54 * needleShade;
                fg = 152 * needleShade;
                fb = 96 * needleShade;
                br = 18 * needleShade;
                bg = 56 * needleShade;
                bb = 38 * needleShade;
                bold = 0;
              }
            }
          }
          if (!hit && v >= 0.72) {
            // Tall sturdy alpine timber trunk
            const trunkHalfW = 0.068 + Math.max(0, v - 0.88) * 0.22;
            const td = (u - 0.5) / trunkHalfW;
            if (Math.abs(td) <= 1.0) {
              hit = true;
              const cyl = 0.55 + Math.cos((td + 0.25) * 1.3) * 0.45;
              ch = Math.abs(td) > 0.6 ? 124 : 35;
              fr = 104 * cyl;
              fg = 74 * cyl;
              fb = 54 * cyl;
              br = 38 * cyl;
              bg = 26 * cyl;
              bb = 20 * cyl;
            }
          }
        } else if (tile === TileType.RedHoodoo) {
          // Iconic Bryce Canyon sculpted terracotta sandstone hoodoo spire (wide caprock, eroded waist, stratified base!)
          const dxH = Math.abs(u - 0.5);
          const waistWave =
            v < 0.22
              ? 0.28 + Math.sin(v * 14) * 0.05 // mushroom caprock crown
              : v < 0.42
                ? 0.14 + Math.sin(v * 20 + variant) * 0.03 // narrow eroded neck
                : 0.20 + (v - 0.42) * 0.34 + Math.sin(v * 18 + variant) * 0.035; // terraced sandstone pedestal
          if (dxH <= waistWave && v > 0.05) {
            hit = true;
            const cyl = 0.54 + Math.cos(((u - 0.5) / Math.max(0.08, waistWave) + 0.24) * 1.35) * 0.52;
            const band = Math.floor(v * 7 + variant) % 4;
            const capHighlight = v < 0.14;
            ch = capHighlight ? 61 : band === 0 ? 35 : band === 1 ? 61 : band === 2 ? 124 : 58;
            if (capHighlight) {
              fr = 250 * cyl; fg = 196 * cyl; fb = 142 * cyl;
              br = 152 * cyl; bg = 82 * cyl; bb = 46 * cyl;
              bold = 1;
            } else if (band === 0) {
              fr = 238 * cyl; fg = 114 * cyl; fb = 62 * cyl;
              br = 132 * cyl; bg = 48 * cyl; bb = 26 * cyl;
            } else if (band === 1) {
              fr = 196 * cyl; fg = 64 * cyl; fb = 54 * cyl;
              br = 98 * cyl; bg = 28 * cyl; bb = 26 * cyl;
            } else if (band === 2) {
              fr = 242 * cyl; fg = 186 * cyl; fb = 136 * cyl;
              br = 136 * cyl; bg = 86 * cyl; bb = 56 * cyl;
            } else {
              fr = 224 * cyl; fg = 92 * cyl; fb = 58 * cyl;
              br = 118 * cyl; bg = 42 * cyl; bb = 28 * cyl;
            }
          }
        } else if (tile === TileType.CanyonCheckpoint) {
          // Glowing Red-Rock Cairn Pedestal + Tall Pole + Waving Crimson-Gold Checkpoint Banner Flag!
          const pole = Math.abs(u - 0.38) < 0.045 && v > 0.14 && v < 0.86;
          const orb = Math.hypot((u - 0.38) * 1.5, (v - 0.12) * 2.0) < 0.14;
          const flagWave = Math.sin(u * 12 - tSec * 6.0) * 0.04;
          const inFlag =
            u >= 0.42 &&
            u <= 0.88 &&
            v >= 0.16 + flagWave &&
            v <= 0.44 + flagWave - (u - 0.42) * 0.18;
          const inCairn =
            v >= 0.72 && Math.abs(u - 0.42) < 0.16 + (v - 0.72) * 0.95;

          if (orb) {
            hit = true;
            emissive = true;
            bold = 1;
            ch = 42; // '*'
            fr = shrineAttuned ? 128 : 255;
            fg = shrineAttuned ? 255 : 224;
            fb = shrineAttuned ? 228 : 104;
            br = shrineAttuned ? 24 : 152;
            bg = shrineAttuned ? 118 : 96;
            bb = shrineAttuned ? 104 : 24;
          } else if (inFlag) {
            hit = true;
            emissive = true;
            bold = 1;
            ch = (Math.floor(u * 10 + tSec * 4) & 1) === 0 ? 61 : 126; // '=' '~'
            fr = shrineAttuned ? 94 : 255;
            fg = shrineAttuned ? 242 : 138;
            fb = shrineAttuned ? 216 : 64;
            br = shrineAttuned ? 18 : 164;
            bg = shrineAttuned ? 98 : 44;
            bb = shrineAttuned ? 88 : 24;
          } else if (pole) {
            hit = true;
            ch = 124; // '|'
            fr = 242; fg = 218; fb = 176;
            br = 96; bg = 64; bb = 42;
            bold = 1;
          } else if (inCairn) {
            hit = true;
            const rim = v < 0.78;
            ch = rim ? 61 : 35;
            fr = rim ? 248 : 208;
            fg = rim ? 174 : 104;
            fb = rim ? 112 : 64;
            br = 112; bg = 48; bb = 28;
          }
        } else if (tile === TileType.SaguaroCactus) {
          // Iconic 3D Saguaro Cactus: ribbed emerald trunk, curved arms & delicate desert crown blooms
          const hasLeft = (variant & 3) !== 0;
          const hasRight = ((variant >> 1) & 3) !== 0;
          const inTrunk = Math.abs(u - 0.5) < 0.125 && v > 0.08;
          const inLeftVert = hasLeft && Math.abs(u - 0.24) < 0.085 && v >= 0.24 && v <= 0.56;
          const inLeftElbow = hasLeft && u >= 0.24 && u <= 0.44 && Math.abs(v - 0.55) < 0.07;
          const inRightVert = hasRight && Math.abs(u - 0.76) < 0.085 && v >= 0.30 && v <= 0.62;
          const inRightElbow = hasRight && u >= 0.56 && u <= 0.76 && Math.abs(v - 0.61) < 0.07;
          const isCrownFlower =
            (Math.abs(u - 0.5) < 0.09 && v >= 0.03 && v <= 0.09) ||
            (hasLeft && Math.abs(u - 0.24) < 0.06 && v >= 0.19 && v <= 0.25) ||
            (hasRight && Math.abs(u - 0.76) < 0.06 && v >= 0.25 && v <= 0.31);

          if (isCrownFlower) {
            hit = true;
            emissive = true;
            ch = 42; // '*'
            fr = 254; fg = 240; fb = 148;
            br = 104; bg = 98; bb = 26;
            bold = 1;
          } else if (inTrunk || inLeftVert || inLeftElbow || inRightVert || inRightElbow) {
            hit = true;
            const rib = Math.sin(u * 38) > 0.1;
            const sunlit = u < 0.52 ? 1.08 : 0.74;
            ch = rib ? 124 : 35; // '|' '#' fluted cactus ribs
            fr = (rib ? 116 : 62) * sunlit;
            fg = (rib ? 222 : 162) * sunlit;
            fb = (rib ? 122 : 84) * sunlit;
            br = 20 * sunlit;
            bg = 72 * sunlit;
            bb = 34 * sunlit;
            bold = rib ? 1 : 0;
          }
        } else if (tile === TileType.DesertFlora) {
          // 3 Desert Flora species: Prickly Pear with magenta blooms, Blue-Green Agave, Flowering Yucca
          const species = variant % 3;
          if (species === 0) {
            const p1 = Math.hypot((u - 0.36) * 2.4, (v - 0.72) * 1.9) < 0.44;
            const p2 = Math.hypot((u - 0.64) * 2.5, (v - 0.74) * 2.0) < 0.42;
            const p3 = Math.hypot((u - 0.50) * 2.4, (v - 0.48) * 2.0) < 0.42;
            const bloom = Math.hypot((u - 0.50) * 3.0, (v - 0.28) * 3.0) < 0.26;
            if (bloom) {
              hit = true;
              emissive = true;
              ch = 42;
              fr = 255; fg = 112; fb = 162;
              br = 128; bg = 24; bb = 58;
              bold = 1;
            } else if (p1 || p2 || p3) {
              hit = true;
              const spine = ((Math.floor(u * 14) + Math.floor(v * 14)) % 5) === 0;
              ch = spine ? 43 : 79; // '+' 'O'
              fr = spine ? 236 : 74;
              fg = spine ? 228 : 186;
              fb = spine ? 156 : 92;
              br = 24; bg = 78; bb = 38;
              bold = spine ? 1 : 0;
            }
          } else if (species === 1) {
            // Spiky Blue-Green Desert Agave rosette
            const dxA = u - 0.5;
            const dyA = 0.96 - v;
            const ang = Math.atan2(dyA, dxA);
            const dist = Math.hypot(dxA * 1.15, dyA);
            const blade = Math.abs(Math.sin(ang * 5.5)) > 0.42 && dist < 0.68 && v > 0.22;
            if (blade) {
              hit = true;
              ch = dxA < -0.1 ? 92 : dxA > 0.1 ? 47 : 124; // '\' '/' '|'
              fr = 84; fg = 216; fb = 198;
              br = 18; bg = 82; bb = 78;
              bold = dist > 0.52 ? 1 : 0;
            }
          } else {
            // Flowering Desert Yucca with golden-cream flower spire
            const inStalk = Math.abs(u - 0.5) < 0.045 && v > 0.14 && v < 0.85;
            const inCrown = Math.hypot((u - 0.5) * 2.2, (v - 0.18) * 2.4) < 0.34;
            const inBase = v > 0.60 && Math.abs(u - 0.5) < (v - 0.54) * 1.1;
            if (inCrown) {
              hit = true;
              emissive = true;
              ch = 42;
              fr = 254; fg = 248; fb = 196;
              br = 128; bg = 104; bb = 32;
              bold = 1;
            } else if (inStalk) {
              hit = true;
              ch = 124;
              fr = 216; fg = 178; fb = 76;
              br = 72; bg = 54; bb = 22;
            } else if (inBase) {
              hit = true;
              ch = u < 0.5 ? 92 : 47;
              fr = 152; fg = 214; fb = 84;
              br = 42; bg = 76; bb = 24;
            }
          }
        } else if (tile === TileType.CanyonAbyss) {
          // 3D Deep Red Canyon Valley Floor Props: Jagged Crags, Sandstone Slabs, Dry Scrub & Bleached Skulls!
          const kind = variant % 4;
          if (kind === 0) {
            // Jagged Red Canyon Rock Spire & Twin Sharp Boulders
            const mainPeak = Math.abs(u - 0.45) < (v - 0.08) * 0.52 && v > 0.10;
            const sidePeak = Math.abs(u - 0.72) < (v - 0.34) * 0.45 && v > 0.36;
            if (mainPeak || sidePeak) {
              hit = true;
              const isLit = mainPeak ? u < 0.48 : u < 0.72;
              const isCrest = (mainPeak && v < 0.24) || (sidePeak && v < 0.46);
              ch = isCrest ? 94 : isLit ? 35 : 47; // '^' '#' '/'
              fr = isLit ? 226 : 138;
              fg = isLit ? 108 : 54;
              fb = isLit ? 64 : 38;
              br = isLit ? 96 : 52;
              bg = isLit ? 38 : 20;
              bb = isLit ? 24 : 16;
              bold = isCrest ? 1 : 0;
            }
          } else if (kind === 1) {
            // Stratified Fallen Sandstone Slab & Rubble Rocks
            const slab = v > 0.44 && Math.abs(u - 0.5) < 0.42 - Math.abs(v - 0.74) * 0.35;
            const pebble =
              v > 0.78 &&
              (Math.hypot(u - 0.18, (v - 0.86) * 1.4) < 0.14 ||
                Math.hypot(u - 0.84, (v - 0.88) * 1.4) < 0.12);
            if (slab || pebble) {
              hit = true;
              const band = Math.floor(v * 8) % 2 === 0;
              ch = pebble ? 111 : band ? 61 : 35; // 'o' '=' '#'
              fr = band ? 234 : 186;
              fg = band ? 132 : 82;
              fb = band ? 76 : 48;
              br = 84; bg = 34; bb = 22;
              bold = band && v < 0.56 ? 1 : 0;
            }
          } else if (kind === 2) {
            // Parched Gnarled Dead Desert Scrub / Canyon Driftwood
            const trunk = Math.abs(u - 0.5 + (1 - v) * 0.12) < 0.055 && v > 0.44;
            const leftBranch = v > 0.20 && v < 0.62 && Math.abs((u - 0.44) + (0.62 - v) * 0.72) < 0.05;
            const rightBranch = v > 0.16 && v < 0.58 && Math.abs((u - 0.52) - (0.58 - v) * 0.68) < 0.05;
            if (trunk || leftBranch || rightBranch) {
              hit = true;
              ch = leftBranch ? 92 : rightBranch ? 47 : 89; // '\' '/' 'Y'
              fr = 178; fg = 114; fb = 64;
              br = 54; bg = 28; bb = 18;
            }
          } else {
            // Sun-Bleached Desert Skull & Rib Bones
            const cranium = Math.hypot((u - 0.5) * 2.2, (v - 0.66) * 2.4) < 0.42;
            const leftHorn = v > 0.24 && v < 0.58 && Math.abs((u - 0.34) + (0.58 - v) * 0.55) < 0.06;
            const rightHorn = v > 0.24 && v < 0.58 && Math.abs((u - 0.66) - (0.58 - v) * 0.55) < 0.06;
            const eye = cranium && v > 0.58 && v < 0.72 && (Math.abs(u - 0.42) < 0.05 || Math.abs(u - 0.58) < 0.05);
            if (eye) {
              hit = true;
              ch = 111;
              fr = 38; fg = 18; fb = 14;
              br = 22; bg = 10; bb = 8;
            } else if (cranium || leftHorn || rightHorn) {
              hit = true;
              ch = cranium ? 79 : leftHorn ? 40 : 41; // 'O' '(' ')'
              fr = 244; fg = 236; fb = 212;
              br = 96; bg = 82; bb = 68;
              bold = cranium ? 1 : 0;
            }
          }
        } else if (tile === TileType.WildflowerMeadow) {
          // 5 Vibrant Botanical Wildflower Species swaying in Emerald Blossom Sanctuary!
          const sp = variant % 5;
          const uS = u + sway * (1 - v) * 0.9;
          const stems = [0.22, 0.42, 0.62, 0.80];
          const heights = [0.46, 0.28, 0.36, 0.52];
          for (let si = 0; si < stems.length; si++) {
            const sx = stems[si];
            const topV = heights[si];
            const distBloom = Math.hypot((uS - sx) * 2.5, (v - topV) * 2.2);
            if (distBloom < 0.26) {
              hit = true;
              emissive = true;
              bold = 1;
              ch = distBloom < 0.11 ? 111 : 42; // 'o' '*'
              if (distBloom < 0.11) {
                fr = 254; fg = 246; fb = 168;
                br = 126; bg = 104; bb = 22;
              } else if (sp === 0) {
                fr = 255; fg = 114; fb = 142; br = 136; bg = 28; bb = 56;
              } else if (sp === 1) {
                fr = 254; fg = 214; fb = 64; br = 132; bg = 88; bb = 18;
              } else if (sp === 2) {
                fr = 214; fg = 146; fb = 255; br = 96; bg = 36; bb = 136;
              } else if (sp === 3) {
                fr = 94; fg = 212; fb = 255; br = 24; bg = 94; bb = 138;
              } else {
                fr = 255; fg = 162; fb = 214; br = 136; bg = 48; bb = 96;
              }
              break;
            } else if (v > topV && Math.abs(uS - sx) < 0.036) {
              hit = true;
              ch = 124; // '|' green flower stem
              fr = 86; fg = 212; fb = 104;
              br = 20; bg = 76; bb = 38;
              break;
            }
          }
        } else if (tile === TileType.EmeraldCanopyTree) {
          // Towering lush Emerald Sanctuary flowering canopy tree!
          const uSway = u + sway * (1 - v) * 0.7;
          const c1 = Math.hypot((uSway - 0.50) * 1.08, (v - 0.24) * 1.5);
          const c2 = Math.hypot((uSway - 0.26) * 1.25, (v - 0.36) * 1.65);
          const c3 = Math.hypot((uSway - 0.74) * 1.25, (v - 0.34) * 1.65);
          const minBlob = Math.min(c1, c2, c3);
          const ruff = Math.sin(uSway * 22 + v * 17 + variant) * 0.05;
          if (minBlob < 0.45 + ruff) {
            hit = true;
            const shade3d = Math.max(0.45, 1.15 - v * 0.78 - Math.abs(uSway - 0.42) * 0.42);
            const blossomCell = ((Math.floor(uSway * 19) * 11 + Math.floor(v * 17) * 13 + variant) % 9) === 0;
            if (blossomCell) {
              emissive = true;
              bold = 1;
              ch = 42; // '*' canopy blossom
              const bSp = variant % 3;
              fr = bSp === 0 ? 255 : bSp === 1 ? 254 : 226;
              fg = bSp === 0 ? 156 : bSp === 1 ? 228 : 158;
              fb = bSp === 0 ? 214 : bSp === 1 ? 92 : 255;
              br = 34; bg = 98; bb = 54;
            } else {
              const leafN = (Math.floor(uSway * 24) + Math.floor(v * 20)) % 3;
              ch = leafN === 0 ? 64 : leafN === 1 ? 38 : 37;
              fr = 76 * shade3d;
              fg = 224 * shade3d;
              fb = 114 * shade3d;
              br = 18 * shade3d;
              bg = 86 * shade3d;
              bb = 44 * shade3d;
              bold = minBlob < 0.22 && v < 0.30 ? 1 : 0;
            }
          } else if (v >= 0.44) {
            const trunkHalfW = 0.072 + Math.max(0, v - 0.78) * 0.24;
            const td = (u - 0.5) / trunkHalfW;
            if (Math.abs(td) <= 1.0) {
              hit = true;
              const cyl = 0.55 + Math.cos((td + 0.25) * 1.3) * 0.45;
              ch = Math.abs(td) > 0.62 ? 124 : 35;
              fr = 128 * cyl; fg = 92 * cyl; fb = 64 * cyl;
              br = 52 * cyl; bg = 34 * cyl; bb = 24 * cyl;
            }
          }
        } else if (tile === TileType.ForestBush) {
          // Lush medium-thin woodland blade bunches (22 curved stems, sturdy 2-col lower base tapering to crisp 1-col tip)
          const openAmt = bushState?.openAmount ?? 0;
          const crushAmt = bushState?.crushed ?? 0;
          const baseRgb = fujiTreeStyle?.bushBaseRgb ?? [28, 128, 56];
          const tipRgb = fujiTreeStyle?.bushTipRgb ?? [92, 206, 108];
          const trampledMix = crushAmt * 0.65;
          const snowAmt = fujiTreeStyle?.snowCapAlpha ?? 0;
          const bladeCount = 22;
          const localCol = col - startX;

          // Iterate front layer first so closer sunlit blades naturally overlap deeper shadow blades
          for (let bIdx = bladeCount - 1; bIdx >= 0; bIdx--) {
            const isFrontLayer = (bIdx & 1) === 1;
            const hSeed = ((bIdx * 37 + variant * 19 + 7) >>> 0) % 23;
            const baseU = 0.04 + (bIdx / (bladeCount - 1)) * 0.92 + ((hSeed % 5) - 2) * 0.008;
            const side = baseU < 0.5 ? -1 : 1;
            const distFromCenter = Math.abs(baseU - 0.5);
            const baseHeight = (isFrontLayer ? 0.92 : 0.72) * (0.76 + (hSeed / 23) * 0.30);
            const stalkH = Math.max(0.14, baseHeight * (1 - crushAmt * 0.72));
            const topV = 1.0 - stalkH;
            if (v < topV) continue;

            const hFrac = (1.0 - v) / Math.max(0.06, stalkH); // 0 root -> 1 tapered tip
            // Graceful natural outward arch + dynamic parting corridor + trampled collapse
            const naturalCurve = side * (0.04 + distFromCenter * 0.16) * hFrac * hFrac;
            const partPush = side * openAmt * (0.16 + (0.5 - distFromCenter) * 0.42) * hFrac * hFrac;
            const crushLean = side * crushAmt * (0.28 + (hSeed % 3) * 0.08) * hFrac;
            const breeze = sway * (isFrontLayer ? 0.65 : 0.42) * hFrac;
            const bladeU = baseU + naturalCurve + partPush + crushLean + breeze;
            const targetCol = Math.round(bladeU * sprW);

            // Medium-thin taper: lower 62% forms a rich 2-column blade, upper 38% tapers to a feathered 1-column tip
            const isLowerStem = hFrac < 0.62 && crushAmt < 0.55;
            const hitBlade = isLowerStem
              ? Math.abs(u - bladeU) <= 0.022 || localCol === targetCol
              : localCol === targetCol;

            if (hitBlade) {
              hit = true;
              const isInnerCore = isLowerStem && localCol === targetCol;
              // Solid shaded emerald core on lower blades gives real tactile volume while tips stay airy over the scene
              keepBg = !isInnerCore;
              const rgbBaseR = baseRgb[0] * (1 - trampledMix) + 86 * trampledMix;
              const rgbBaseG = baseRgb[1] * (1 - trampledMix) + 74 * trampledMix;
              const rgbBaseB = baseRgb[2] * (1 - trampledMix) + 42 * trampledMix;
              const rgbTipR = tipRgb[0] * (1 - trampledMix) + 128 * trampledMix;
              const rgbTipG = tipRgb[1] * (1 - trampledMix) + 106 * trampledMix;
              const rgbTipB = tipRgb[2] * (1 - trampledMix) + 56 * trampledMix;
              const depthShade = (isFrontLayer ? 1.04 : 0.78) * (0.58 + hFrac * 0.48);
              const tipDust = snowAmt > 0.25 && crushAmt < 0.5 && hFrac > 0.85 && (hSeed % 3 !== 0);

              if (tipDust) {
                ch = hSeed % 2 === 0 ? 46 : 39; // '.' ''' frost tip
                fr = 236; fg = 244; fb = 254;
                bold = 0;
              } else if (crushAmt > 0.55) {
                ch = hFrac > 0.55 ? 95 : side < 0 ? 44 : 47; // '_' ',' '/'
                fr = rgbTipR * 0.78; fg = rgbTipG * 0.74; fb = rgbTipB * 0.68;
                bold = 0;
              } else {
                const leanMag = naturalCurve + partPush + crushLean;
                if (hFrac > 0.84) {
                  ch = side < 0 ? 96 : 39; // '`' ''' feathery tip
                } else if (Math.abs(leanMag) > 0.10) {
                  ch = leanMag < 0 ? 92 : 47; // '\' '/'
                } else if (isInnerCore && hFrac < 0.36) {
                  ch = 73; // 'I' fuller lower reed core
                } else if (hFrac < 0.35) {
                  ch = 124; // '|'
                } else {
                  ch = side < 0 ? 40 : 41; // '(' ')' softly bowed blade
                }
                fr = (rgbBaseR * (1 - hFrac) + rgbTipR * hFrac) * depthShade;
                fg = (rgbBaseG * (1 - hFrac) + rgbTipG * hFrac) * depthShade;
                fb = (rgbBaseB * (1 - hFrac) + rgbTipB * hFrac) * depthShade;
                br = rgbBaseR * depthShade * 0.38;
                bg = rgbBaseG * depthShade * 0.42;
                bb = rgbBaseB * depthShade * 0.36;
                bold = isFrontLayer && hFrac > 0.55 && openAmt > 0.2 ? 1 : 0;
              }
              break;
            }
          }
        } else if (tile === TileType.FujiTree) {
          // 5-Scale Mount Fuji Ancient Cedar Trees including colossal 1,000-year-old Sacred Shinboku Shrines!
          const tier = getFujiTreeSizeTier(variant);
          const isSacred = tier === 'sacred';
          const fStyle = fujiTreeStyle ?? getFujiTreeWeatherStyle('clear', 0, 0, 'spring');
          const uSway = u + sway * (1 - v) * (isSacred ? 0.14 : tier === 'huge' ? 0.26 : 0.45);
          const dxSigned = uSway - 0.5;
          const dxTree = Math.abs(dxSigned);
          const tierCount = isSacred ? 6 : tier === 'small' ? 3 : tier === 'medium' ? 4 : 5;
          const foliageBot = isSacred ? 0.72 : tier === 'small' ? 0.80 : tier === 'huge' ? 0.87 : 0.83;
          const trunkHalf = isSacred ? 0.165 : tier === 'huge' ? 0.105 : tier === 'big' ? 0.085 : 0.062;
          const snowAmt = fStyle.snowCapAlpha;

          // Subtle fine-grain needle fringe modulation (NO coarse 4x4 checkerboard blocks!)
          const fineFringe =
            Math.sin(uSway * 54 + v * 28 + variant * 1.9) * (isSacred ? 0.028 : 0.022) +
            Math.cos(uSway * 33 - variant * 3.1) * 0.016;

          if (v < foliageBot + 0.04) {
            for (let tIdx = tierCount - 1; tIdx >= 0; tIdx--) {
              const tFrac = tIdx / Math.max(1, tierCount - 1);
              const tTop = tIdx * (foliageBot / tierCount) * (isSacred ? 0.82 : 0.86);
              const tHeight = (foliageBot / tierCount) * (isSacred ? 1.52 : 1.38);
              const maxSpan = (isSacred ? 0.20 : 0.16) + tFrac * (isSacred ? 0.30 : 0.30);
              if (dxTree > maxSpan + Math.max(0, fineFringe)) continue;

              const spanRatio = dxTree / Math.max(0.05, maxSpan); // 0 center spine -> 1 drooping bough tip
              // Graceful parabolic drooping cedar curve!
              const upperEdge = tTop + spanRatio * spanRatio * tHeight * 0.62 + fineFringe * 0.35;
              const lowerEdge =
                tTop + tHeight * (0.58 + spanRatio * 0.36) + fineFringe * 0.85;

              if (v >= upperEdge && v <= lowerEdge) {
                const depthInBough = (v - upperEdge) / Math.max(0.04, lowerEdge - upperEdge); // 0 crest -> 1 lower fringe
                const fringeGap =
                  (1 - fStyle.foliageDensity) * 0.65 * Math.pow(spanRatio, 1.3) *
                  (0.5 + 0.5 * Math.sin(uSway * 72 + tIdx * 5.7 + v * 41));
                if (depthInBough > 0.72 && fringeGap > 0.24) continue;

                hit = true;
                const sunSide = dxSigned >= 0 ? 1.06 : 0.86;
                const fineTex = ((Math.round(uSway * 96) * 13 + Math.round(v * 96) * 29 + variant) >>> 0) % 7;

                // Twinkling sacred golden spirit motes drifting through the 1,000-year-old Shinboku crown
                const spiritWave =
                  isSacred &&
                  Math.sin(uSway * 37 + v * 29 + tSec * 2.4 + tIdx * 2.1) > 0.94 &&
                  Math.cos(uSway * 23 - tSec * 1.7 + v * 41) > 0.62;

                if (spiritWave) {
                  ch = fineTex % 2 === 0 ? 42 : 46; // '*' '.' sacred golden mote
                  fr = 255; fg = 228; fb = 128;
                  br = fStyle.leafBgRgb[0]; bg = fStyle.leafBgRgb[1]; bb = fStyle.leafBgRgb[2];
                  bold = 1;
                  emissive = true;
                  keepBg = true;
                  break;
                }

                // Continuous smooth snow pillow hugging the top sloped curve of each drooping cedar bough!
                const snowThickness = snowAmt > 0.15 ? (0.16 + 0.28 * snowAmt) * (0.85 + 0.25 * Math.sin(uSway * 19 + tIdx * 2.3)) : 0;
                if (snowAmt > 0.15 && depthInBough < snowThickness) {
                  const sNorm = depthInBough / Math.max(0.04, snowThickness);
                  if (sNorm < 0.36) {
                    keepBg = true;
                    ch = fineTex % 3 === 0 ? 126 : fineTex % 2 === 0 ? 94 : 46;
                    fr = Math.min(255, 246 * sunSide);
                    fg = Math.min(255, 250 * sunSide);
                    fb = 255;
                    bold = 1;
                  } else if (sNorm < 0.78) {
                    ch = fineTex % 2 === 0 ? 126 : 45;
                    fr = 228 * sunSide;
                    fg = 238 * sunSide;
                    fb = 252;
                    br = 152 * sunSide;
                    bg = 176 * sunSide;
                    bb = 204;
                    bold = 0;
                  } else {
                    ch = 44;
                    fr = 174 * sunSide;
                    fg = 198 * sunSide;
                    fb = 222;
                    br = fStyle.leafShadowRgb[0] * 1.15;
                    bg = fStyle.leafShadowRgb[1] * 1.25;
                    bb = fStyle.leafShadowRgb[2] * 1.35;
                    bold = 0;
                  }
                } else {
                  const isEdge = depthInBough > 0.84 || spanRatio > 0.88;
                  if (isEdge) keepBg = true;
                  const sacredGlow = isSacred ? 1.12 : 1.0;
                  const shade = Math.max(0.46, (1.04 - spanRatio * 0.24 - depthInBough * 0.34) * sunSide * sacredGlow);
                  const srcRgb =
                    depthInBough < 0.26
                      ? fStyle.leafHighlightRgb
                      : depthInBough > 0.68
                        ? fStyle.leafShadowRgb
                        : fStyle.leafPrimaryRgb;
                  if (isEdge) {
                    ch = dxSigned < 0 ? 47 : 92;
                  } else {
                    ch = fineTex === 0 ? 42 : fineTex < 3 ? (dxSigned < 0 ? 47 : 92) : 34;
                  }
                  fr = srcRgb[0] * shade + (isSacred && depthInBough < 0.22 ? 18 : 0);
                  fg = srcRgb[1] * shade + (isSacred && depthInBough < 0.22 ? 14 : 0);
                  fb = srcRgb[2] * shade;
                  br = fStyle.leafBgRgb[0] * shade;
                  bg = fStyle.leafBgRgb[1] * shade;
                  bb = fStyle.leafBgRgb[2] * shade;
                  bold = !isEdge && depthInBough < 0.24 && (isSacred || tier === 'big' || tier === 'huge') ? 1 : 0;
                }
                break;
              }
            }
          }

          // Smooth tapering ancient cedar trunk (colossal gnarled buttressed trunk + sacred shimenawa rope & shide zigzags!)
          const trunkTopV = isSacred ? 0.56 : fStyle.foliageDensity < 0.68 ? 0.34 : 0.68;
          if (!hit && v >= trunkTopV) {
            const rootFlare = isSacred
              ? 1.0 + Math.max(0, v - 0.80) * 3.6 + Math.sin(u * 26 + v * 12) * 0.05
              : 1.0 + Math.max(0, v - 0.88) * 1.6;
            const taper = v < 0.68 ? 0.54 + ((v - 0.34) / 0.34) * 0.46 : rootFlare;
            const td = (u - 0.5) / (trunkHalf * taper);
            if (Math.abs(td) <= 1.0) {
              hit = true;
              const cyl = 0.58 + Math.cos((td + 0.25) * 1.3) * 0.42;

              if (isSacred && v >= 0.72 && v <= 0.768) {
                // Braided golden sacred shimenawa rope wrapped majestically around the colossal trunk!
                const ropeWave = Math.sin(td * 9.5 + v * 160);
                ch = ropeWave > 0.25 ? 61 : ropeWave < -0.25 ? 126 : 35; // '=' '~' '#'
                fr = 246 * cyl + 14;
                fg = 204 * cyl + 10;
                fb = 96 * cyl;
                br = 122 * cyl;
                bg = 86 * cyl;
                bb = 26 * cyl;
                bold = 1;
                emissive = true;
              } else if (
                isSacred &&
                v > 0.768 &&
                v <= 0.845 &&
                (Math.abs(td - -0.62) < 0.095 ||
                  Math.abs(td - -0.22) < 0.095 ||
                  Math.abs(td - 0.22) < 0.095 ||
                  Math.abs(td - 0.62) < 0.095)
              ) {
                // Crisp hanging white shide paper zigzags swaying beneath the shimenawa rope!
                const zigRow = Math.floor((v - 0.768) * 75);
                ch = zigRow % 2 === 0 ? 92 : 47; // '\' '/'
                fr = 250; fg = 248; fb = 240;
                br = 192; bg = 188; bb = 176;
                bold = 1;
                emissive = true;
              } else {
                const barkRib = isSacred && Math.abs(Math.sin(td * 11 + v * 8)) > 0.82;
                ch = barkRib ? 124 : Math.abs(td) > 0.62 ? 124 : isSacred && v > 0.89 ? 34 : 35;
                // Aged deep reddish-brown mossy cedar bark on 1,000-year-old Shinboku
                const mossLift = isSacred && v > 0.90 ? 1 : 0;
                fr = (mossLift ? 78 : fStyle.barkRgb[0] * (isSacred ? 1.18 : 1.08)) * cyl;
                fg = (mossLift ? 116 : fStyle.barkRgb[1] * (isSacred ? 1.02 : 1.08)) * cyl;
                fb = (mossLift ? 62 : fStyle.barkRgb[2] * (isSacred ? 0.92 : 1.08)) * cyl;
                br = fStyle.barkRgb[0] * 0.36 * cyl;
                bg = fStyle.barkRgb[1] * 0.36 * cyl;
                bb = fStyle.barkRgb[2] * 0.36 * cyl;
              }
            }
          }
        } else if (tile === TileType.SecretCave || tile === TileType.MazeExitGate) {
          const isMazeExit = tile === TileType.MazeExitGate;
          // Red Canyon Hidden Secret Cave / Kuroi Labyrinth Luminous Exit Gate Archway
          const dxC = (u - 0.5) * 1.15;
          const archDist = v < 0.55 ? Math.hypot(dxC, (0.55 - v) * 1.1) : Math.abs(dxC);
          if (isMazeExit && archDist <= 0.56 && v > 0.04) {
            hit = true;
            const insideExit = archDist < 0.36 && v > 0.2;
            if (insideExit) {
              emissive = true;
              bold = 1;
              const swirl = Math.sin(archDist * 20 - tSec * 5.0 + Math.atan2(v - 0.55, dxC) * 3);
              ch = swirl > 0.35 ? 42 : swirl > -0.2 ? 64 : 126;
              fr = 216; fg = 255; fb = 232;
              br = 18; bg = 132; bb = 88;
            } else {
              emissive = true;
              bold = 1;
              ch = 61;
              fr = 252; fg = 216; fb = 92;
              br = 42; bg = 104; bb = 68;
            }
          } else if (archDist <= 0.54 && v > 0.06) {
            hit = true;
            const insideMouth = archDist < 0.34 && v > 0.22;
            const hangingVine = v < 0.42 && Math.sin(u * 28 + tSec * 1.5) > 0.52 && archDist >= 0.26;
            if (hangingVine) {
              ch = 124; // '|' emerald vine
              fr = secretCaveUnlocked ? 112 : 64;
              fg = secretCaveUnlocked ? 248 : 158;
              fb = secretCaveUnlocked ? 168 : 92;
              br = 16; bg = 64; bb = 42;
              bold = secretCaveUnlocked ? 1 : 0;
            } else if (insideMouth) {
              if (secretCaveUnlocked) {
                emissive = true;
                bold = 1;
                const swirl = Math.sin(archDist * 18 - tSec * 4.5 + Math.atan2(v - 0.55, dxC) * 3);
                ch = swirl > 0.35 ? 42 : swirl > -0.25 ? 126 : 64; // '*' '~' '@'
                fr = swirl > 0.35 ? 236 : 74;
                fg = swirl > 0.35 ? 255 : 246;
                fb = swirl > 0.35 ? 242 : 196;
                br = 12; bg = 104; bb = 82;
              } else {
                ch = 32;
                fr = 42; fg = 28; fb = 28;
                br = 18; bg = 10; bb = 10;
              }
            } else {
              // Carved terracotta sandstone cavern arch
              const strataC = Math.floor(v * 8) % 2 === 0;
              ch = strataC ? 61 : 35;
              fr = strataC ? 228 : 186;
              fg = strataC ? 114 : 78;
              fb = strataC ? 66 : 52;
              br = 96; bg = 36; bb = 24;
              bold = secretCaveUnlocked && archDist < 0.40 ? 1 : 0;
            }
          }
        } else if (tile === TileType.ToriiCore) {
          // Iconic 3D Japanese Vermilion Torii Gate with curved kasagi top beam & glowing spirit seal
          const topCurve = 0.09 + Math.abs(u - 0.5) * Math.abs(u - 0.5) * 0.14;
          const inKasagi = v >= topCurve - 0.06 && v <= topCurve + 0.04 && u >= 0.04 && u <= 0.96;
          const inNuki = v >= 0.24 && v <= 0.31 && u >= 0.12 && u <= 0.88;
          const inLeftPillar = Math.abs(u - 0.24) < 0.065 && v >= topCurve;
          const inRightPillar = Math.abs(u - 0.76) < 0.065 && v >= topCurve;
          const inCenterPlaque = Math.abs(u - 0.5) < 0.06 && v >= topCurve && v <= 0.31;

          if (inKasagi || inNuki || inLeftPillar || inRightPillar) {
            hit = true;
            const isBase = (inLeftPillar || inRightPillar) && v > 0.86;
            const isRoofCap = inKasagi && v < topCurve - 0.025;
            if (isBase || isRoofCap) {
              ch = 35; // '#' dark granite / black cap
              fr = 88; fg = 84; fb = 92; br = 32; bg = 30; bb = 36;
            } else {
              ch = inKasagi || inNuki ? 61 : 72; // '=' or 'H'
              fr = 242; fg = 76; fb = 64; br = 128; bg = 28; bb = 24;
              bold = 1;
            }
          } else if (inCenterPlaque) {
            hit = true;
            ch = 35;
            fr = 246; fg = 212; fb = 124; br = 54; bg = 36; bb = 24;
            bold = 1;
          } else {
            // Floating animated Shrine Spirit Orb in center of Torii archway
            const orbY = 0.56 + Math.sin(tSec * 3.4) * 0.04;
            const orbDist = Math.hypot((u - 0.5) * 1.8, (v - orbY) * 1.4);
            if (orbDist < 0.19) {
              hit = true;
              emissive = true;
              const core = orbDist < 0.1;
              ch = core ? 64 : 42; // '@' or '*'
              if (shrineAttuned) {
                fr = core ? 220 : 108; fg = 255; fb = 242; br = 34; bg = 128; bb = 118;
              } else {
                fr = 255; fg = core ? 215 : 108; fb = core ? 160 : 88; br = 142; bg = 36; bb = 28;
              }
              bold = 1;
            }
          }
        } else if (tile === TileType.ToriiPillar) {
          const distC = (u - 0.5) * 2.2;
          if (Math.abs(distC) <= 0.72) {
            hit = true;
            const cyl = 0.6 + Math.cos((distC + 0.2) * 1.3) * 0.4;
            const isBase = v > 0.85;
            ch = isBase ? 35 : 72;
            fr = (isBase ? 92 : 238) * cyl;
            fg = (isBase ? 88 : 74) * cyl;
            fb = (isBase ? 94 : 62) * cyl;
            br = (isBase ? 36 : 122) * cyl;
            bg = (isBase ? 34 : 26) * cyl;
            bb = (isBase ? 38 : 22) * cyl;
            bold = 1;
          }
        } else if (tile === TileType.MonumentArch) {
          // Walk-through grand architectural portal archway: sculpted top lintel & spandrel + hanging sanctuary lantern!
          // Completely open in the center so the player sees straight into the interior hall and walks right through.
          const [pr, pg, pb] = monument ? monument.primaryRgb : [235, 224, 206];
          const [ar, ag, ab] = monument ? monument.accentRgb : [250, 208, 102];
          const dx = Math.abs(u - 0.5);
          // Pointed / cusped arch curve across upper 26% of doorway height
          const archCurve = 0.14 + dx * dx * 0.58;
          const inCornice = v < 0.08;
          const inSpandrel = v >= 0.08 && v < archCurve;
          const inJamb = dx > 0.41 && v >= archCurve;
          const inKeystoneLantern = dx < 0.08 && v >= 0.14 && v <= 0.25;
          if (inKeystoneLantern) {
            hit = true;
            emissive = true;
            const flick = Math.sin(tSec * 7 + variant) > 0;
            ch = v < 0.17 ? 124 : flick ? 42 : 79; // '|' '*' 'O'
            fr = 255; fg = 228; fb = 136;
            br = 152; bg = 98; bb = 32;
            bold = 1;
          } else if (inCornice || inSpandrel || inJamb) {
            hit = true;
            const isTrim = inCornice || Math.abs(v - archCurve) < 0.035;
            ch = isTrim ? 61 : inJamb ? 72 : 35; // '=' 'H' '#'
            fr = isTrim ? ar : pr;
            fg = isTrim ? ag : pg;
            fb = isTrim ? ab : pb;
            br = (isTrim ? ar : pr) * 0.34;
            bg = (isTrim ? ag : pg) * 0.32;
            bb = (isTrim ? ab : pb) * 0.30;
            bold = isTrim ? 1 : 0;
          }
        } else if (tile === TileType.Lantern) {
          // Traditional Japanese Stone Toro Lantern
          const dx = Math.abs(u - 0.5);
          if (v < 0.22 && dx < v * 2.1 + 0.06) {
            // Pagoda stone cap
            hit = true;
            ch = 94; // '^'
            fr = 158; fg = 154; fb = 150; br = 62; bg = 60; bb = 62;
          } else if (v >= 0.22 && v < 0.44 && dx < 0.26) {
            // Warm glowing firebox chamber
            hit = true;
            const frame = dx > 0.18 || v < 0.26 || v > 0.40;
            if (frame) {
              ch = 35;
              fr = 142; fg = 136; fb = 132; br = 54; bg = 50; bb = 52;
            } else {
              emissive = true;
              const flick = Math.sin(tSec * 11 + variant) > 0;
              ch = flick ? 42 : 64; // '*' '@'
              fr = 255; fg = 228; fb = 138; br = 192; bg = 122; bb = 44;
              bold = 1;
            }
          } else if (v >= 0.44 && dx < (v > 0.82 ? 0.34 : 0.15)) {
            // Stone pillar & base
            hit = true;
            ch = v > 0.82 ? 61 : 124; // '=' '|'
            fr = 146; fg = 142; fb = 138; br = 54; bg = 52; bb = 54;
          }
        } else if (tile === TileType.Brazier) {
          const dx = Math.abs(u - 0.5);
          if (v < 0.54) {
            // Animated roaring flame tongues
            const flameW = (v / 0.54) * 0.34 + Math.sin(tSec * 14 + v * 12 + variant) * 0.06;
            if (dx < flameW) {
              hit = true;
              emissive = true;
              const hotCore = dx < flameW * 0.45 && v > 0.22;
              ch = hotCore ? 64 : v < 0.25 ? 94 : 42; // '@' '^' '*'
              fr = 255;
              fg = hotCore ? 242 : v < 0.25 ? 112 : 178;
              fb = hotCore ? 156 : 44;
              br = 178;
              bg = hotCore ? 110 : 54;
              bb = 18;
              bold = 1;
            }
          } else if (v < 0.72 && dx < 0.38 - (v - 0.54) * 0.6) {
            // Iron fire bowl
            hit = true;
            ch = 61;
            fr = 96; fg = 88; fb = 92; br = 36; bg = 32; bb = 36;
          } else if (v >= 0.72 && (Math.abs(dx - 0.16) < 0.08 || dx < 0.07)) {
            // Iron tripod legs
            hit = true;
            ch = 124;
            fr = 82; fg = 78; fb = 84; br = 28; bg = 26; bb = 30;
          }
        } else if (tile === TileType.Chest) {
          const dx = Math.abs(u - 0.5);
          if (v > 0.15 && dx < 0.44) {
            hit = true;
            const trim = Math.abs(v - 0.42) < 0.08 || dx > 0.36 || Math.abs(u - 0.5) < 0.07;
            ch = trim ? 43 : 61; // '+' '='
            fr = trim ? 255 : 178;
            fg = trim ? 222 : 112;
            fb = trim ? 112 : 66;
            br = trim ? 128 : 76;
            bg = trim ? 96 : 44;
            bb = trim ? 32 : 26;
            bold = trim ? 1 : 0;
          }
        } else if (tile === TileType.Portal) {
          // 3D Swirling Dimensional Realm Portal framed in carved obsidian pillars
          const pCol = portal?.colorRgb ?? [125, 211, 252];
          const nx = (u - 0.5) * 2.15;
          const ny = (v - 0.50) * 2.08;
          const ellDist = Math.hypot(nx, ny);
          const inArchStone =
            (ellDist >= 0.78 && ellDist <= 0.99 && v <= 0.96) ||
            (v > 0.88 && Math.abs(u - 0.5) < 0.48);

          if (inArchStone) {
            hit = true;
            const rune = portalsOpen && Math.sin(u * 20 + v * 16 + tSec * 4) > 0.72;
            if (rune) {
              emissive = true;
              ch = 42; // '*' glowing carved portal glyph
              fr = pCol[0];
              fg = pCol[1];
              fb = pCol[2];
              br = 38;
              bg = 34;
              bb = 48;
              bold = 1;
            } else {
              ch = v > 0.88 ? 61 : 35; // '=' '#' dark obsidian gate
              fr = portalsOpen ? 112 : 76;
              fg = portalsOpen ? 108 : 74;
              fb = portalsOpen ? 132 : 88;
              br = 34;
              bg = 30;
              bb = 44;
              bold = portalsOpen ? 1 : 0;
            }
          } else if (portalsOpen && ellDist < 0.78) {
            // Animated swirling multi-ring dimensional vortex
            hit = true;
            emissive = true;
            const angle = Math.atan2(ny, nx);
            const swirl = Math.sin(ellDist * 14 - tSec * 7.2 + angle * 3);
            const core = ellDist < 0.24;
            const mid = ellDist < 0.52;
            ch = core ? 64 : swirl > 0.25 ? 79 : swirl < -0.25 ? 42 : 126; // '@' 'O' '*' '~'
            const pulse = 0.82 + 0.18 * Math.sin(tSec * 5.2 + ellDist * 6);
            fr = core ? 250 : Math.min(255, (mid ? pCol[0] * 1.1 : pCol[0] * 0.78) * pulse);
            fg = core ? 252 : Math.min(255, (mid ? pCol[1] * 1.1 : pCol[1] * 0.78) * pulse);
            fb = core ? 255 : Math.min(255, (mid ? pCol[2] * 1.1 : pCol[2] * 0.78) * pulse);
            br = core ? pCol[0] * 0.72 : pCol[0] * 0.34;
            bg = core ? pCol[1] * 0.72 : pCol[1] * 0.34;
            bb = core ? pCol[2] * 0.72 : pCol[2] * 0.34;
            bold = 1;
          }
        } else if (tile === TileType.RelicAltar) {
          // Hidden Quest Relic Pedestal + Levitating Glowing Sword / Shield Emblem
          const rCol = relic?.colorRgb ?? [250, 204, 21];
          const claimed = Boolean(relic?.claimed);
          const dx = Math.abs(u - 0.5);

          if (v >= 0.64 && dx < (v > 0.86 ? 0.44 : 0.32)) {
            // Stepped obsidian & gold shrine pedestal
            hit = true;
            const goldBand = Math.abs(v - 0.68) < 0.05 || Math.abs(v - 0.86) < 0.04;
            ch = goldBand ? 61 : 35; // '=' '#'
            fr = goldBand ? 245 : 138;
            fg = goldBand ? 204 : 132;
            fb = goldBand ? 104 : 144;
            br = goldBand ? 108 : 42;
            bg = goldBand ? 78 : 40;
            bb = goldBand ? 28 : 48;
            bold = goldBand ? 1 : 0;
          } else if (!claimed && v < 0.64) {
            // Levitating rotating Relic Icon (Sword or Shield) + shimmering halo
            const bobV = v + Math.sin(tSec * 3.8) * 0.04;
            const haloDist = Math.hypot((u - 0.5) * 1.65, (bobV - 0.34) * 1.45);
            const isShield = relic?.rewardKind === 'shield';
            const inEmblem = isShield
              ? dx < 0.22 && bobV > 0.18 && bobV < 0.52 && (bobV < 0.38 || dx < (0.54 - bobV) * 1.4)
              : (dx < 0.055 && bobV > 0.08 && bobV < 0.56) ||
                (dx < 0.19 && Math.abs(bobV - 0.43) < 0.045);

            if (inEmblem) {
              hit = true;
              emissive = true;
              ch = isShield ? 35 : bobV < 0.16 ? 94 : 124; // '#' '^' '|'
              fr = 255;
              fg = 250;
              fb = 232;
              br = rCol[0] * 0.85;
              bg = rCol[1] * 0.85;
              bb = rCol[2] * 0.85;
              bold = 1;
            } else if (haloDist < 0.38 && Math.sin(haloDist * 18 - tSec * 6) > 0.2) {
              hit = true;
              emissive = true;
              ch = haloDist < 0.22 ? 42 : 43; // '*' '+'
              fr = rCol[0];
              fg = rCol[1];
              fb = rCol[2];
              br = rCol[0] * 0.3;
              bg = rCol[1] * 0.3;
              bb = rCol[2] * 0.3;
              bold = 1;
            }
          }
        }

        if (!hit) continue;

        const outFr = emissive ? fr * fog + fogR * (1 - fog) : fr * lr * fog + fogR * (1 - fog);
        const outFg = emissive ? fg * fog + fogG * (1 - fog) : fg * lg * fog + fogG * (1 - fog);
        const outFb = emissive ? fb * fog + fogB * (1 - fog) : fb * lb * fog + fogB * (1 - fog);
        const cellIdx = row * cols + col;
        const outBr = keepBg
          ? terminal.back.bgR[cellIdx]
          : emissive
            ? br * fog + fogR * 0.7 * (1 - fog)
            : br * lr * fog + fogR * 0.7 * (1 - fog);
        const outBg = keepBg
          ? terminal.back.bgG[cellIdx]
          : emissive
            ? bg * fog + fogG * 0.7 * (1 - fog)
            : bg * lg * fog + fogG * 0.7 * (1 - fog);
        const outBb = keepBg
          ? terminal.back.bgB[cellIdx]
          : emissive
            ? bb * fog + fogB * 0.7 * (1 - fog)
            : bb * lb * fog + fogB * 0.7 * (1 - fog);

        terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, bold);
      }
    }

    // Crisp floating overhead beacon labels for active 3D Portals & Unclaimed Hidden Relic Altars
    if (
      ((tile === TileType.Portal && portalsOpen) || (tile === TileType.RelicAltar && !relic?.claimed)) &&
      startY > 2 &&
      screenX >= 8 &&
      screenX < cols - 8 &&
      depth < this.zBuffer[screenX] &&
      depth < 14
    ) {
      const targetId = portal?.targetRealm ?? 'frost-peaks';
      const isUnlocked = !unlockedRealms || unlockedRealms.includes(targetId);
      const shortName = REALMS[targetId].name.split(' ').slice(0, 2).join(' ').toUpperCase();
      const tag =
        tile === TileType.Portal
          ? isUnlocked
            ? `[PORTAL: ${shortName}]`
            : `[SEALED: ${shortName}]`
          : `[RELIC: ${(relic?.title ?? 'HIDDEN').split(' ').slice(0, 2).join(' ').toUpperCase()}]`;
      const tc: [number, number, number] =
        tile === TileType.Portal
          ? isUnlocked
            ? (portal?.colorRgb ?? [125, 211, 252])
            : [215, 162, 108]
          : (relic?.colorRgb ?? [250, 204, 21]);
      terminal.drawText(
        Math.max(1, screenX - Math.floor(tag.length / 2)),
        Math.max(1, startY - 1),
        tag,
        tc[0],
        tc[1],
        tc[2],
        1
      );
    }
  }

  /**
   * Renders huge iconic country-matched tourist monuments (Taj Mahal, Himeji Castle,
   * Golden Temple, Hawa Mahal, India Gate, Kinkaku-ji, Floating Torii, Five-Story Pagodas, etc.)
   * towering up to 3.8x standard wall height so players can spot them across the horizon
   * and walk right into their grand compounds.
   */
  private draw3DMonument(
    terminal: AsciiTerminalBuffer,
    monument: MonumentPoint,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number,
    tSec: number,
    lr: number,
    lg: number,
    lb: number,
    fog: number,
    fogR: number,
    fogG: number,
    fogB: number,
    insideInterior = false
  ): void {
    const safeDepth = Math.max(insideInterior ? 1.15 : 2.2, depth);
    const baseH = rows / safeDepth;
    const baseW = (cols * 0.58) / safeDepth;

    const hScale = insideInterior ? 1.98 : monument.heightScale3D;
    const wScale = insideInterior ? 1.85 : monument.widthScale3D;
    const sprH = Math.max(8, Math.min(Math.floor(rows * 0.96), Math.floor(baseH * hScale)));
    const sprW = Math.max(10, Math.min(Math.floor(cols * 0.90), Math.floor(baseW * wScale)));
    const floorRow = Math.floor(horizon + baseH * 0.52);
    const startY = floorRow - sprH;
    const endY = floorRow;
    const startX = screenX - Math.floor(sprW * 0.5);
    const endX = startX + sprW;

    const minCol = Math.max(0, startX);
    const maxCol = Math.min(cols - 1, endX);
    const minRow = Math.max(0, startY);
    const maxRow = Math.min(rows - 1, endY);

    const litR = Math.max(insideInterior ? 0.92 : 0.78, lr);
    const litG = Math.max(insideInterior ? 0.90 : 0.78, lg);
    const litB = Math.max(insideInterior ? 0.85 : 0.76, lb);

    // Soft sacred radiant aura behind the interior centerpiece in 3D view
    if (insideInterior) {
      const [gR, gG, gB] = computeMonumentSacredGlowColor(monument);
      const auraPulse = 0.86 + 0.14 * Math.sin(tSec * 2.1 + monument.x * 0.5);
      const auraCenterX = screenX;
      const auraCenterY = startY + sprH * 0.54;
      const auraRx = Math.max(6, sprW * 0.72);
      const auraRy = Math.max(6, sprH * 0.66);
      const aMinC = Math.max(0, Math.floor(auraCenterX - auraRx));
      const aMaxC = Math.min(cols - 1, Math.ceil(auraCenterX + auraRx));
      const aMinR = Math.max(0, Math.floor(auraCenterY - auraRy));
      const aMaxR = Math.min(rows - 1, Math.ceil(auraCenterY + auraRy));

      for (let col = aMinC; col <= aMaxC; col++) {
        if (depth >= this.zBuffer[col]) continue;
        const dxN = (col - auraCenterX) / auraRx;
        for (let row = aMinR; row <= aMaxR; row++) {
          const dyN = (row - auraCenterY) / auraRy;
          const dSq = dxN * dxN + dyN * dyN;
          if (dSq >= 1) continue;
          const falloff = (1 - dSq) * (1 - dSq) * 0.24 * auraPulse * fog;
          const idx = row * cols + col;
          terminal.setCell(
            col,
            row,
            terminal.back.chars[idx],
            Math.min(255, terminal.back.fgR[idx] + gR * falloff * 0.9),
            Math.min(255, terminal.back.fgG[idx] + gG * falloff * 0.86),
            Math.min(255, terminal.back.fgB[idx] + gB * falloff * 0.72),
            Math.min(255, terminal.back.bgR[idx] + gR * falloff),
            Math.min(255, terminal.back.bgG[idx] + gG * falloff * 0.92),
            Math.min(255, terminal.back.bgB[idx] + gB * falloff * 0.76),
            terminal.back.bold[idx]
          );
        }
      }
    }

    for (let col = minCol; col <= maxCol; col++) {
      const zCol = this.zBuffer[col];
      const u = (col - startX) / Math.max(1, sprW);
      const blockedBase = depth >= zCol;
      if (insideInterior && blockedBase) continue;
      // Outside: real 3D MonumentWalls occlude the lower facade accurately via wallTopBuffer,
      // while the towering domes, castle keep roofs, pagoda spires, and minarets soar majestically above!
      const wallTopRow = this.wallTopBuffer[col];

      for (let row = minRow; row <= maxRow; row++) {
        if (blockedBase && row >= wallTopRow) continue;
        if (this.useAlpineCellZ && depth >= this.alpineCellZBuffer[row * cols + col]) continue;
        const v = (row - startY) / Math.max(1, sprH);
        const cell = insideInterior
          ? sample3DMonumentInteriorCenterpiece(
              monument.architecture,
              u,
              v,
              monument.primaryRgb,
              monument.accentRgb,
              tSec
            )
          : sample3DMonumentCell(
              monument.architecture,
              u,
              v,
              monument.primaryRgb,
              monument.accentRgb,
              tSec
            );
        if (!cell) continue;

        const outFr = cell.emissive
          ? cell.fr * fog + fogR * (1 - fog)
          : cell.fr * litR * fog + fogR * (1 - fog);
        const outFg = cell.emissive
          ? cell.fg * fog + fogG * (1 - fog)
          : cell.fg * litG * fog + fogG * (1 - fog);
        const outFb = cell.emissive
          ? cell.fb * fog + fogB * (1 - fog)
          : cell.fb * litB * fog + fogB * (1 - fog);
        const outBr = cell.emissive
          ? cell.br * fog + fogR * 0.65 * (1 - fog)
          : cell.br * litR * fog + fogR * 0.65 * (1 - fog);
        const outBg = cell.emissive
          ? cell.bg * fog + fogG * 0.65 * (1 - fog)
          : cell.bg * litG * fog + fogG * 0.65 * (1 - fog);
        const outBb = cell.emissive
          ? cell.bb * fog + fogB * 0.65 * (1 - fog)
          : cell.bb * litB * fog + fogB * 0.65 * (1 - fog);

        terminal.setCell(col, row, cell.ch, outFr, outFg, outFb, outBr, outBg, outBb, cell.bold);
      }
    }

    // Crisp overhead landmark banner (pure 7-bit printable ASCII, kept clear of top HUD compass)
    if (screenX >= 8 && screenX < cols - 8 && depth < 38 && startY >= 12) {
      const tag = insideInterior
        ? `[* INTERIOR SANCTUM - ${monument.name.toUpperCase()} *]`
        : `[* ${monument.name.toUpperCase()} - ${monument.country.toUpperCase()} *]`;
      const bannerRow = Math.max(11, Math.min(rows - 3, startY - 1));
      const tx = Math.max(1, Math.min(cols - tag.length - 1, screenX - Math.floor(tag.length / 2)));
      terminal.drawText(
        tx,
        bannerRow,
        tag,
        monument.accentRgb[0],
        monument.accentRgb[1],
        monument.accentRgb[2],
        1
      );
    }
  }

  /**
   * Renders all 18 Japanese Folklore Yokai & Indian National/Sacred Animal 3D ASCII sprites
   * with walk bob, attack telegraphs, overhead HP bar, and species nameplate.
   */
  private draw3DEnemy(
    terminal: AsciiTerminalBuffer,
    enemy: EnemyEntity,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number,
    tSec: number,
    lr: number,
    lg: number,
    lb: number,
    fog: number,
    fogR: number,
    fogG: number,
    fogB: number
  ): void {
    const baseH = rows / depth;
    const baseW = (cols * 0.56) / depth;
    const { heightScale, widthScale } = getEnemySpriteScale(enemy.archetype);

    const sprH = Math.max(4, Math.floor(baseH * heightScale));
    const sprW = Math.max(4, Math.floor(baseW * widthScale));
    const isFloating = enemy.archetype === 'yurei' || enemy.archetype === 'tengu' || enemy.archetype === 'yuki-onna';
    const dyingProg = enemy.state === 'dying' ? Math.max(0, Math.min(1, 1 - enemy.koTimer / 0.26)) : 0;
    const walkBob = enemy.state === 'dying'
      ? Math.floor(dyingProg * sprH * 0.14)
      : isFloating
        ? Math.floor(Math.sin(tSec * 3.4 + enemy.id) * Math.max(1, sprH * 0.08) - sprH * 0.1)
        : Math.floor(Math.abs(Math.sin(enemy.walkCycle * 1.8)) * Math.max(1, sprH * 0.05));

    const floorRow = Math.floor(horizon + baseH * 0.52) + walkBob;
    const startY = floorRow - sprH;
    const endY = floorRow;
    const startX = screenX - Math.floor(sprW * 0.5);
    const endX = startX + sprW;

    const minCol = Math.max(0, startX);
    const maxCol = Math.min(cols - 1, endX);
    const minRow = Math.max(0, startY);
    const maxRow = Math.min(rows - 1, endY);

    const flashWhite = enemy.hitFlash > 0 || (enemy.state === 'dying' && dyingProg < 0.28);
    const windupBlink = enemy.state === 'windup' && Math.floor(tSec * 16) % 2 === 0;
    const dyingFade = enemy.state === 'dying' ? Math.max(0.05, 1 - dyingProg) : 1.0;

    for (let col = minCol; col <= maxCol; col++) {
      if (depth >= this.zBuffer[col]) continue;
      const u = (col - startX) / Math.max(1, sprW);

      for (let row = minRow; row <= maxRow; row++) {
        if (this.useAlpineCellZ && depth >= this.alpineCellZBuffer[row * cols + col]) continue;
        const v = (row - startY) / Math.max(1, sprH);
        // Explosive shatter dissolve: progressively break apart sprite cells outward as enemy bursts!
        if (enemy.state === 'dying') {
          const cellNoise = (((col * 374761393) ^ (row * 668265263) ^ (enemy.id * 1442695041)) >>> 0) % 100;
          if (cellNoise < dyingProg * 115) continue;
        }
        const cell = sampleEnemySpriteCell(enemy.archetype, u, v, tSec, enemy.state);
        if (!cell.hit) continue;

        let fr = cell.fr;
        let fg = cell.fg;
        let fb = cell.fb;
        let br = cell.br;
        let bg = cell.bg;
        let bb = cell.bb;

        if (flashWhite) {
          fr = 255; fg = 255; fb = 255; br = 210; bg = 210; bb = 210;
        } else if (windupBlink) {
          fr = 255; fg = 128; fb = 92; br = 175; bg = 32; bb = 24;
        }

        const outFr = fr * lr * dyingFade * fog + fogR * (1 - fog);
        const outFg = fg * lg * dyingFade * fog + fogG * (1 - fog);
        const outFb = fb * lb * dyingFade * fog + fogB * (1 - fog);
        const outBr = br * lr * dyingFade * fog + fogR * 0.7 * (1 - fog);
        const outBg = bg * lg * dyingFade * fog + fogG * 0.7 * (1 - fog);
        const outBb = bb * lb * dyingFade * fog + fogB * 0.7 * (1 - fog);

        const burstCol = enemy.state === 'dying'
          ? Math.max(0, Math.min(cols - 1, col + Math.round((u - 0.5) * dyingProg * 6)))
          : col;
        const burstRow = enemy.state === 'dying'
          ? Math.max(0, Math.min(rows - 1, row + Math.round((v - 0.5) * dyingProg * 4)))
          : row;
        terminal.setCell(burstCol, burstRow, cell.ch, outFr, outFg, outFb, outBr, outBg, outBb, cell.bold);
      }
    }

    // Overhead 3D Enemy Nameplate, Health Bar, Windup '!!!' / 'SMASH!!' Warning & Applied Element Aura
    if (enemy.state !== 'dying' && startY > 2 && screenX >= 4 && screenX < cols - 4 && depth < this.zBuffer[screenX]) {
      const barW = Math.max(6, Math.min(16, Math.floor(sprW * 0.85)));
      const barX = screenX - Math.floor(barW * 0.5);
      const barY = Math.max(1, startY - 2);
      const filled = Math.ceil((enemy.hp / Math.max(1, enemy.maxHp)) * barW);
      for (let bx = 0; bx < barW; bx++) {
        const cx = barX + bx;
        if (cx < 0 || cx >= cols) continue;
        const isFill = bx < filled;
        terminal.setCell(
          cx,
          barY,
          isFill ? 61 : 45,
          isFill ? 248 : 88,
          isFill ? 82 : 76,
          isFill ? 76 : 78,
          28,
          16,
          18,
          1
        );
      }
      const isAlpineTitan = enemy.archetype === 'yeti' || enemy.archetype === 'bigfoot';
      if (enemy.state === 'windup') {
        const warnText = isAlpineTitan ? '!! SMASH !!' : '[ ! PARRY ! ]';
        terminal.drawText(
          Math.max(1, screenX - Math.floor(warnText.length / 2)),
          Math.max(0, barY - 1),
          warnText,
          255,
          windupBlink ? 245 : 96,
          windupBlink ? 92 : 68,
          1
        );
      } else if (isAlpineTitan && enemy.state === 'attack') {
        const isYeti = enemy.archetype === 'yeti';
        terminal.drawText(
          Math.max(1, screenX - 3),
          Math.max(0, barY - 1),
          'CRASH!!',
          isYeti ? 148 : 255,
          isYeti ? 240 : 196,
          isYeti ? 255 : 76,
          1
        );
      } else if (enemy.appliedElement) {
        const el = STANCES[enemy.appliedElement];
        terminal.drawText(
          screenX - 2,
          Math.max(0, barY - 1),
          el.japaneseName.toUpperCase(),
          el.rgb[0],
          el.rgb[1],
          el.rgb[2],
          1
        );
      } else if (depth < 14 && barY > 2) {
        const label = enemy.name.toUpperCase().slice(0, 18);
        terminal.drawText(
          Math.max(1, screenX - Math.floor(label.length / 2)),
          barY - 1,
          label,
          244,
          228,
          192,
          0
        );
      }
    }
  }

  private draw3DProjectile(
    terminal: AsciiTerminalBuffer,
    proj: Projectile,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number
  ): void {
    const rPx = Math.max(1, Math.min(6, Math.floor((rows * 0.14) / depth)));
    const centerY = horizon;
    for (let dy = -rPx; dy <= rPx; dy++) {
      const row = centerY + dy;
      if (row < 0 || row >= rows) continue;
      for (let dx = -rPx; dx <= rPx; dx++) {
        const col = screenX + dx;
        if (col < 0 || col >= cols || depth >= this.zBuffer[col]) continue;
        const d = Math.hypot(dx, dy * 1.4);
        if (d > rPx) continue;
        const core = d < rPx * 0.55;
        terminal.setCell(
          col,
          row,
          core ? 64 : 42, // '@' '*'
          core ? 255 : proj.r,
          core ? 248 : proj.g,
          core ? 235 : proj.b,
          proj.r * 0.55,
          proj.g * 0.55,
          proj.b * 0.55,
          1
        );
      }
    }
  }

  /**
   * Pure micro-ASCII Dynamic Weather Overlay (Rain streaks + splashes, drifting Snowflakes, rolling Fog).
   */
  private drawWeatherOverlay(
    terminal: AsciiTerminalBuffer,
    weather: WeatherType,
    intensity: number,
    lightningFlash: number,
    cols: number,
    rows: number,
    tSec: number,
    horizon = Math.floor(rows * 0.48),
    fogR = 112,
    fogG = 128,
    fogB = 142
  ): void {
    const k = Math.max(0, Math.min(1, intensity));

    if (weather === 'rain') {
      // Dramatic lightning bolt crack across the upper sky on active storm flashes
      if (lightningFlash > 0.42) {
        const boltSeed = Math.floor(tSec * 2.5);
        let bCol = Math.floor(cols * (0.22 + ((boltSeed * 37) % 56) / 100));
        const boltEnd = Math.floor(rows * 0.46);
        for (let r = 1; r < boltEnd; r++) {
          bCol = Math.max(2, Math.min(cols - 3, bCol + (((r + boltSeed) % 3) - 1)));
          const bIdx = r * cols + bCol;
          terminal.setCell(
            bCol,
            r,
            r % 2 === 0 ? 47 : 92,
            255,
            255,
            255,
            Math.min(255, terminal.back.bgR[bIdx] + 120 * lightningFlash),
            Math.min(255, terminal.back.bgG[bIdx] + 135 * lightningFlash),
            Math.min(255, terminal.back.bgB[bIdx] + 165 * lightningFlash),
            1
          );
        }
      }

      // Two rich parallax depth layers of fast slanted rain streaks + lower puddle splashes
      const nearDrops = Math.floor(cols * rows * 0.022 * k);
      const farDrops = Math.floor(cols * rows * 0.015 * k);

      for (let i = 0; i < farDrops; i++) {
        const seed = (i * 2654435761) >>> 0;
        const speed = 38 + (seed % 18);
        const row = Math.floor(((seed % rows) + tSec * speed) % rows);
        const col = Math.floor((((seed >>> 8) % cols) - tSec * speed * 0.28 + cols * 64) % cols);
        const idx = row * cols + col;
        terminal.setCell(
          col,
          row,
          39, // '\'' fine distant rain streak
          Math.min(255, 148 + lightningFlash * 95),
          Math.min(255, 188 + lightningFlash * 66),
          Math.min(255, 234 + lightningFlash * 21),
          terminal.back.bgR[idx] * 0.9 + 6,
          terminal.back.bgG[idx] * 0.9 + 12,
          terminal.back.bgB[idx] * 0.9 + 22,
          0
        );
      }

      for (let i = 0; i < nearDrops; i++) {
        const seed = ((i + 911) * 1597334677) >>> 0;
        const speed = 62 + (seed % 26);
        const row = Math.floor(((seed % rows) + tSec * speed) % rows);
        const col = Math.floor((((seed >>> 9) % cols) - tSec * speed * 0.34 + cols * 64) % cols);
        const isSlash = (seed & 3) !== 0;
        const ch = isSlash ? 47 : 124; // '/' or '|'
        const idx = row * cols + col;
        terminal.setCell(
          col,
          row,
          ch,
          Math.min(255, 198 + lightningFlash * 56),
          Math.min(255, 230 + lightningFlash * 25),
          255,
          Math.min(255, terminal.back.bgR[idx] * 0.82 + 16),
          Math.min(255, terminal.back.bgG[idx] * 0.82 + 28),
          Math.min(255, terminal.back.bgB[idx] * 0.82 + 46),
          1
        );
        // Two-cell trailing drop streak above-right for vivid rainfall motion
        if (row > 0 && col + 1 < cols) {
          const idx2 = (row - 1) * cols + (col + 1);
          terminal.setCell(
            col + 1,
            row - 1,
            47,
            Math.min(255, 154 + lightningFlash * 80),
            Math.min(255, 196 + lightningFlash * 55),
            242,
            terminal.back.bgR[idx2],
            terminal.back.bgG[idx2],
            terminal.back.bgB[idx2],
            0
          );
        }
        if (row > 1 && col + 2 < cols && (seed & 1) === 0) {
          const idx3 = (row - 2) * cols + (col + 2);
          terminal.setCell(
            col + 2,
            row - 2,
            39,
            122,
            168,
            218,
            terminal.back.bgR[idx3],
            terminal.back.bgG[idx3],
            terminal.back.bgB[idx3],
            0
          );
        }
        // Ground raindrop splashes near bottom 28% of screen
        if (row > rows * 0.72 && (seed & 3) === 0 && col > 1 && col < cols - 2) {
          const splashIdx = row * cols + col;
          terminal.setCell(
            col,
            row,
            111, // 'o' splash ripple
            218,
            244,
            255,
            terminal.back.bgR[splashIdx],
            terminal.back.bgG[splashIdx],
            terminal.back.bgB[splashIdx],
            1
          );
        }
      }
    } else if (weather === 'snow') {
      // Rich multi-depth wind-drifting snowflakes ('*' '+' '.' ',')
      const flakeCount = Math.floor(cols * rows * 0.028 * k);
      for (let i = 0; i < flakeCount; i++) {
        const seed = (i * 2246822519) >>> 0;
        const near = (seed & 3) === 0;
        const fallSpeed = near ? 14 + (seed % 8) : 7 + (seed % 6);
        const sway = Math.sin(tSec * (near ? 2.1 : 1.3) + (seed & 255)) * (near ? 4.6 : 2.4);
        const row = Math.floor(((seed % rows) + tSec * fallSpeed) % rows);
        const col = Math.floor((((seed >>> 8) % cols) + sway - tSec * (near ? 4.8 : 2.4) + cols * 64) % cols);
        const idx = row * cols + col;
        const ch = near ? ((seed & 4) ? 42 : 43) : ((seed & 4) ? 46 : 44); // '*' '+' '.' ','
        terminal.setCell(
          col,
          row,
          ch,
          near ? 252 : 216,
          near ? 254 : 234,
          255,
          Math.min(255, terminal.back.bgR[idx] * 0.85 + (near ? 28 : 14)),
          Math.min(255, terminal.back.bgG[idx] * 0.85 + (near ? 34 : 18)),
          Math.min(255, terminal.back.bgB[idx] * 0.85 + (near ? 44 : 24)),
          near ? 1 : 0
        );
      }
    } else if (weather === 'fog') {
      // Smooth, depth-aware drifting valley mist across the mid-horizon band.
      // Preserves near-field foreground clarity, enemy nameplates/HP bars, and eliminates checkerboard noise.
      const mistStart = Math.max(0, horizon - Math.floor(rows * 0.14));
      const mistEnd = Math.min(rows - 1, horizon + Math.floor(rows * 0.26));
      const mistSpan = Math.max(1, mistEnd - mistStart);
      const posZ = rows * 0.52;
      const mistTintR = Math.min(238, fogR + 18);
      const mistTintG = Math.min(242, fogG + 20);
      const mistTintB = Math.min(248, fogB + 22);

      for (let row = mistStart; row <= mistEnd; row += 1) {
        const vNorm = (row - mistStart) / mistSpan;
        // Smooth bell curve peaking right around the horizon & lower valley wall bases
        const vertEnv = Math.pow(Math.sin(vNorm * Math.PI), 1.45);
        if (vertEnv < 0.04) continue;

        const floorDist = row >= horizon ? posZ / Math.max(0.5, row - horizon + 0.5) : 99;
        const driftA = tSec * 0.26 + row * 0.13;
        const driftB = -tSec * 0.17 + row * 0.08;

        for (let col = 0; col < cols; col += 1) {
          const zWall = this.zBuffer[col] || 99;
          const cellDist =
            row >= horizon
              ? Math.min(zWall, floorDist)
              : row >= this.wallTopBuffer[col]
                ? zWall
                : 99;

          // Keep close foreground (within ~3.4 tiles) crisp and completely unobstructed
          const depthMask = Math.max(0, Math.min(1, (cellDist - 3.4) / 7.2));
          if (depthMask <= 0.02) continue;

          const idx = row * cols + col;
          const existingCh = terminal.back.chars[idx];
          const existingBold = terminal.back.bold[idx];

          // Never overwrite crisp enemy nameplates, letters, digits, or bold combat UI accents
          const isLabelChar =
            existingBold === 1 ||
            (existingCh >= 48 && existingCh <= 57) ||
            (existingCh >= 65 && existingCh <= 90) ||
            (existingCh >= 97 && existingCh <= 122);
          if (isLabelChar) continue;

          // Continuous slow-rolling horizontal mist plumes (zero checkerboard stepping)
          const wave =
            Math.sin(col * 0.036 + driftA) * 0.55 +
            Math.cos(col * 0.021 + driftB) * 0.45;
          const plume = 0.5 + 0.5 * wave; // 0..1 smooth silk ribbon
          const alpha = Math.min(0.42, (0.12 + 0.34 * plume) * vertEnv * depthMask * k);
          if (alpha < 0.03) continue;

          const outFr = terminal.back.fgR[idx] * (1 - alpha) + mistTintR * alpha;
          const outFg = terminal.back.fgG[idx] * (1 - alpha) + mistTintG * alpha;
          const outFb = terminal.back.fgB[idx] * (1 - alpha) + mistTintB * alpha;
          const outBr = terminal.back.bgR[idx] * (1 - alpha) + fogR * alpha;
          const outBg = terminal.back.bgG[idx] * (1 - alpha) + fogG * alpha;
          const outBb = terminal.back.bgB[idx] * (1 - alpha) + fogB * alpha;

          // Preserve scene geometry characters; only place subtle '~' wisps on open empty sky/far haze
          let outCh = existingCh;
          if (existingCh === 32 && cellDist > 12 && plume > 0.72 && vertEnv > 0.45 && (col + row * 2) % 4 === 0) {
            outCh = 126; // delicate '~' mist wisp
          }

          terminal.setCell(col, row, outCh, outFr, outFg, outFb, outBr, outBg, outBb, 0);
        }
      }
    }
  }

  /**
   * Seasonal Atmospheric ASCII Overlay:
   * - Spring: drifting cherry blossom petals ('*', ',', '\'', 'o' in sakura pinks)
   * - Summer: warm floating golden sun-motes / fireflies
   * - Autumn: swirling crimson & amber momiji maple leaves
   * - Winter: crisp wind-blown ice spindrift crystals
   */
  private drawSeasonalOverlay(
    terminal: AsciiTerminalBuffer,
    season: SeasonType,
    snowBuildup: number,
    sakuraProximity: number,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    if (season === 'spring') {
      // Only show falling cherry blossoms when inside a cherry blossom tree's radius
      if (sakuraProximity <= 0.01) return;
      const petalCount = Math.floor(cols * rows * 0.0095 * sakuraProximity);
      for (let i = 0; i < petalCount; i++) {
        const seed = ((i + 37) * 2654435761) >>> 0;
        const near = (seed & 3) === 0;
        const fallSpeed = near ? 8.5 + (seed % 5) : 4.5 + (seed % 4);
        const sway = Math.sin(tSec * (near ? 2.4 : 1.5) + (seed & 255)) * (near ? 5.2 : 2.8);
        const row = Math.floor(((seed % rows) + tSec * fallSpeed) % rows);
        const col = Math.floor((((seed >>> 8) % cols) + sway + tSec * (near ? 6.2 : 3.1) + cols * 64) % cols);
        const idx = row * cols + col;
        const ch = near ? ((seed & 4) ? 42 : 111) : ((seed & 4) ? 44 : 39); // '*' 'o' ',' '\''
        const bright = (seed & 8) !== 0;
        terminal.setCell(
          col,
          row,
          ch,
          255,
          bright ? 206 : 162,
          bright ? 226 : 196,
          terminal.back.bgR[idx] * 0.9 + 14,
          terminal.back.bgG[idx] * 0.9 + 7,
          terminal.back.bgB[idx] * 0.9 + 11,
          near ? 1 : 0
        );
      }
    } else if (season === 'summer') {
      const moteCount = Math.floor(cols * rows * 0.0048);
      for (let i = 0; i < moteCount; i++) {
        const seed = ((i + 131) * 1597334677) >>> 0;
        const pulse = Math.sin(tSec * (2.6 + (seed % 5) * 0.4) + (seed & 127)) * 0.5 + 0.5;
        if (pulse < 0.35) continue;
        const driftX = Math.sin(tSec * 0.9 + (seed & 63)) * 3.8;
        const driftY = Math.cos(tSec * 0.75 + (seed & 31)) * 2.2;
        const row = Math.floor((((seed % rows) + driftY) % rows + rows) % rows);
        const col = Math.floor(((((seed >>> 8) % cols) + driftX) % cols + cols) % cols);
        const idx = row * cols + col;
        const ch = pulse > 0.78 ? 42 : 46; // '*' or '.'
        terminal.setCell(
          col,
          row,
          ch,
          252,
          224 + pulse * 28,
          118 + pulse * 62,
          terminal.back.bgR[idx],
          terminal.back.bgG[idx],
          terminal.back.bgB[idx],
          pulse > 0.75 ? 1 : 0
        );
      }
    } else if (season === 'autumn') {
      const leafCount = Math.floor(cols * rows * 0.0085);
      for (let i = 0; i < leafCount; i++) {
        const seed = ((i + 71) * 2246822519) >>> 0;
        const near = (seed & 3) === 0;
        const fallSpeed = near ? 10.5 + (seed % 5) : 5.5 + (seed % 4);
        const gust = Math.sin(tSec * 1.9 + (seed & 255)) * 4.5;
        const row = Math.floor(((seed % rows) + tSec * fallSpeed) % rows);
        const col = Math.floor((((seed >>> 8) % cols) + gust - tSec * (near ? 8.4 : 4.2) + cols * 64) % cols);
        const idx = row * cols + col;
        const ch = near ? ((seed & 4) ? 126 : 42) : ((seed & 4) ? 44 : 39); // '~' '*' ',' '\''
        const crimson = (seed & 8) !== 0;
        terminal.setCell(
          col,
          row,
          ch,
          crimson ? 245 : 252,
          crimson ? 88 : 168,
          crimson ? 54 : 42,
          terminal.back.bgR[idx] * 0.92 + 12,
          terminal.back.bgG[idx] * 0.92 + 5,
          terminal.back.bgB[idx] * 0.92 + 2,
          near ? 1 : 0
        );
      }
    } else if (season === 'winter') {
      // Crisp blowing winter spindrift crystals (scales up with snow buildup)
      const driftCount = Math.floor(cols * rows * (0.0055 + snowBuildup * 0.0065));
      for (let i = 0; i < driftCount; i++) {
        const seed = ((i + 211) * 3266489917) >>> 0;
        const near = (seed & 3) === 0;
        const fallSpeed = near ? 11 + (seed % 6) : 6 + (seed % 5);
        const row = Math.floor(((seed % rows) + tSec * fallSpeed) % rows);
        const col = Math.floor((((seed >>> 8) % cols) - tSec * (near ? 9.5 : 5.2) + cols * 64) % cols);
        const idx = row * cols + col;
        const ch = near ? 42 : 46; // '*' '.'
        terminal.setCell(
          col,
          row,
          ch,
          232,
          246,
          255,
          terminal.back.bgR[idx] * 0.9 + 10,
          terminal.back.bgG[idx] * 0.9 + 14,
          terminal.back.bgB[idx] * 0.9 + 20,
          near ? 1 : 0
        );
      }
    }
  }

  /**
   * Brief swirling dimensional vortex border flash when stepping through a Realm Portal.
   */
  private drawPortalWarpOverlay(
    terminal: AsciiTerminalBuffer,
    flash: number,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    const cx = cols * 0.5;
    const cy = rows * 0.5;
    const rings = 4;
    for (let r = 0; r < rings; r++) {
      const rad = (0.18 + r * 0.16 + (1 - flash) * 0.25) * cols * 0.55;
      const segs = 48;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2 + tSec * (r % 2 === 0 ? 5 : -5);
        const col = Math.round(cx + Math.cos(a) * rad);
        const row = Math.round(cy + Math.sin(a) * rad * 0.52);
        if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
        terminal.setCell(
          col,
          row,
          r % 2 === 0 ? 64 : 42, // '@' '*'
          185 + flash * 70,
          215 + flash * 40,
          255,
          64,
          44,
          126,
          1
        );
      }
    }
  }

  /**
   * Helper: paints a thick tapered micro-ASCII samurai slash crescent ribbon with a vibrant
   * multi-layered elemental trailing ASCII character wake & weapon/stance-specific drift!
   */
  private drawSlashRibbon(
    terminal: AsciiTerminalBuffer,
    cols: number,
    rows: number,
    progress: number,
    x0: number,
    y0: number,
    ctrlX: number,
    ctrlY: number,
    x1: number,
    y1: number,
    maxHalfThick: number,
    edgeRgb: [number, number, number],
    coreRgb: [number, number, number],
    glowRgb: [number, number, number],
    effectKind: 'steel' | 'flame' | 'ice' | 'mythic' | 'surya',
    tSec: number,
    trailProfile: ElementalTrailProfile
  ): void {
    const head = Math.min(1.0, progress * 1.68);
    const coreTail = Math.max(0.0, progress * 1.48 - 0.56);
    // Extended trailing wake of drifting elemental ASCII characters lingering behind the slash!
    const wakeTail = Math.max(0.0, progress * 1.18 - 0.90);
    if (head <= wakeTail + 0.02) return;

    const samples = 64;
    for (let i = 0; i < samples; i++) {
      const f = i / (samples - 1);
      if (f > head || f < wakeTail) continue;

      const inv = 1 - f;
      const px = inv * inv * x0 + 2 * inv * f * ctrlX + f * f * x1;
      const py = inv * inv * y0 + 2 * inv * f * ctrlY + f * f * y1;

      const tx = 2 * inv * (ctrlX - x0) + 2 * f * (x1 - ctrlX);
      const ty = 2 * inv * (ctrlY - y0) + 2 * f * (y1 - ctrlY);
      const tLen = Math.hypot(tx, ty) || 1;
      const nx = -ty / tLen;
      const ny = tx / tLen;

      // 1) Extended trailing elemental ASCII character plume behind the core ribbon
      if (f < coreTail) {
        const wakeFrac = (f - wakeTail) / Math.max(0.05, coreTail - wakeTail); // 0 = faint tip -> 1 = near core
        const wakeAge = 1 - wakeFrac;
        const plumeCount = wakeFrac > 0.45 ? 3 : 2;
        for (let k = 0; k < plumeCount; k++) {
          const seed = i * 7 + k * 13;
          const lateral =
            ((k - (plumeCount - 1) * 0.5) * (maxHalfThick * 1.05 + wakeAge * 3.8)) +
            Math.sin(seed * 1.7 + tSec * 24) * (1.2 + trailProfile.crackleAmp * 2.2);
          const crackleJitter =
            trailProfile.crackleAmp > 0.5
              ? Math.sin(seed * 5.3 + tSec * 42) * trailProfile.crackleAmp * 2.4
              : 0;
          const driftY = trailProfile.verticalDrift * wakeAge * 4.4;
          const col = Math.round(px + nx * (lateral + crackleJitter) * 1.25 - (tx / tLen) * wakeAge * 2.5);
          const row = Math.round(py + ny * (lateral + crackleJitter) * 0.72 + driftY);
          if (col < 0 || row < 0 || col >= cols || row >= rows) continue;

          const tier: 0 | 1 | 2 = wakeFrac > 0.72 ? 1 : 2;
          const ch = pickTrailCharCode(trailProfile, tier, seed, tSec);
          const [tr, tg, tb] = sampleTrailRgb(trailProfile, 0.2 + wakeFrac * 0.65, seed);
          const idx = row * cols + col;
          const bgBlend = 0.16 + wakeFrac * 0.28;
          const br = Math.round(terminal.back.bgR[idx] * (1 - bgBlend) + trailProfile.glowRgb[0] * bgBlend);
          const bg = Math.round(terminal.back.bgG[idx] * (1 - bgBlend) + trailProfile.glowRgb[1] * bgBlend);
          const bb = Math.round(terminal.back.bgB[idx] * (1 - bgBlend) + trailProfile.glowRgb[2] * bgBlend);
          terminal.setCell(col, row, ch, tr, tg, tb, br, bg, bb, wakeFrac > 0.42 ? 1 : 0);
        }
        continue;
      }

      // 2) Main blazing crescent slash ribbon with elemental ASCII body & trailing wake rim
      const localFrac = (f - coreTail) / Math.max(0.05, head - coreTail);
      const taper = Math.sin(localFrac * Math.PI) * (0.68 + 0.32 * localFrac);
      const halfThick = Math.max(1, Math.round(maxHalfThick * taper));

      const leadChar =
        trailProfile.kind === 'thunder' && (i % 3 === 0)
          ? 90 // 'Z'
          : Math.abs(tx) > Math.abs(ty) * 1.6
            ? 61
            : tx * ty < 0
              ? 47
              : 92;

      for (let d = -halfThick; d <= halfThick; d++) {
        const crackleShift =
          trailProfile.crackleAmp > 0.5 && Math.abs(d) >= halfThick - 1
            ? Math.sin(i * 4.7 + d * 3.1 + tSec * 38) * trailProfile.crackleAmp * 1.4
            : 0;
        const col = Math.round(px + nx * (d + crackleShift) * 1.15);
        const row = Math.round(py + ny * (d + crackleShift) * 0.72);
        if (col < 0 || row < 0 || col >= cols || row >= rows) continue;

        const absD = Math.abs(d);
        const isLeadingCore = absD <= Math.max(0, Math.floor(halfThick * 0.34)) && localFrac > 0.35;
        const isMidBody = absD <= Math.floor(halfThick * 0.72);

        if (isLeadingCore) {
          terminal.setCell(
            col,
            row,
            leadChar,
            trailProfile.hotRgb[0],
            trailProfile.hotRgb[1],
            trailProfile.hotRgb[2],
            Math.round(edgeRgb[0] * 0.72),
            Math.round(edgeRgb[1] * 0.72),
            Math.round(edgeRgb[2] * 0.72),
            1
          );
        } else if (isMidBody) {
          const bodyChar = pickTrailCharCode(trailProfile, 1, i + d * 5, tSec);
          const [mr, mg, mb] = sampleTrailRgb(trailProfile, 0.52 + localFrac * 0.42, i + d);
          terminal.setCell(
            col,
            row,
            bodyChar,
            Math.round(mr * 0.65 + coreRgb[0] * 0.35),
            Math.round(mg * 0.65 + coreRgb[1] * 0.35),
            Math.round(mb * 0.65 + coreRgb[2] * 0.35),
            Math.round(glowRgb[0] * 0.56),
            Math.round(glowRgb[1] * 0.56),
            Math.round(glowRgb[2] * 0.56),
            1
          );
        } else {
          // Outer vibrant trailing elemental ASCII rim
          const rimChar = pickTrailCharCode(trailProfile, 2, i * 2 + d, tSec);
          const [rr, rg, rb] = sampleTrailRgb(trailProfile, 0.25 + localFrac * 0.45, i + d);
          const idx = row * cols + col;
          terminal.setCell(
            col,
            row,
            rimChar,
            rr,
            rg,
            rb,
            Math.round(terminal.back.bgR[idx] * 0.62 + trailProfile.glowRgb[0] * 0.38),
            Math.round(terminal.back.bgG[idx] * 0.62 + trailProfile.glowRgb[1] * 0.38),
            Math.round(terminal.back.bgB[idx] * 0.62 + trailProfile.glowRgb[2] * 0.38),
            1
          );
        }
      }

      // 3) Emit vibrant elemental trailing ASCII sparks peeling off behind the cutting edge
      if (i % 2 === 0 && localFrac > 0.16) {
        const sparkSide = (i & 2) === 0 ? 1 : -1;
        const jitter =
          sparkSide * (maxHalfThick + 1.4 + Math.abs(Math.sin(i * 17.3 + tSec * 28)) * 3.8);
        const sc = Math.round(px + nx * jitter * 1.28 - (tx / tLen) * 1.4);
        const sr = Math.round(
          py + ny * jitter * 0.82 + trailProfile.verticalDrift * 1.45
        );
        if (sc >= 0 && sr >= 0 && sc < cols && sr < rows) {
          const sparkChar = pickTrailCharCode(
            trailProfile,
            localFrac > 0.65 ? 0 : 2,
            i * 3 + (effectKind === 'flame' ? 1 : 0),
            tSec
          );
          const [srR, srG, srB] = sampleTrailRgb(trailProfile, 0.45 + localFrac * 0.55, i);
          const idx = sr * cols + sc;
          terminal.setCell(
            sc,
            sr,
            sparkChar,
            srR,
            srG,
            srB,
            Math.round(terminal.back.bgR[idx] * 0.72 + trailProfile.glowRgb[0] * 0.28),
            Math.round(terminal.back.bgG[idx] * 0.72 + trailProfile.glowRgb[1] * 0.28),
            Math.round(terminal.back.bgB[idx] * 0.72 + trailProfile.glowRgb[2] * 0.28),
            1
          );
        }
      }
    }
  }

  /**
   * Upgraded First-Person Samurai Katana + 3-Hit Choreography + Elemental Blade Effects + 3D Ward Shield Viewmodel!
   */
  /**
   * Renders a crisp, glowing Canvas2D hovering golden chevron guideway directly over
   * the flushed 3D ASCII canvas — mirroring the exact visual language of 2.5D mode.
   */
  public renderGuidewayOverlay3D(
    ctx: CanvasRenderingContext2D,
    canvasW: number,
    canvasH: number,
    world: ProceduralWorld,
    tSec: number,
    target: TargetMarkerSnapshot
  ): void {
    const cam = this.lastGuidewayState;
    if (!cam || canvasW <= 0 || canvasH <= 0) return;

    const invDet = 1.0 / (cam.planeX * cam.dirY - cam.dirX * cam.planeY);
    const horizonY = cam.horizonNorm * canvasH;
    const isFuji = REALMS[world.realmId].visualTheme === 'fuji';
    const isValley =
      REALMS[world.realmId].visualTheme === 'canyon' ||
      REALMS[world.realmId].visualTheme === 'sanctuary';
    const getTerrainZ = (wx: number, wy: number) =>
      isFuji || isValley ? world.getTerrainElevation(wx, wy) : world.getAlpineElevation(wx, wy);

    const projectWorld = (
      wx: number,
      wy: number,
      flatHoverFrac: number,
      heightOffset: number
    ): { x: number; y: number; depth: number } | null => {
      const rx = wx - cam.camX;
      const ry = wy - cam.camY;
      const tx = invDet * (cam.dirY * rx - cam.dirX * ry);
      const ty = invDet * (-cam.planeY * rx + cam.planeX * ry);
      if (ty <= 0.42) return null;
      const px = (canvasW * 0.5) * (1 + tx / ty);
      let py: number;
      if (cam.isHeightfield3D) {
        const gz = getTerrainZ(wx, wy) + heightOffset;
        py = horizonY + ((cam.alpineEyeZ - gz) * (cam.alpineElevScaleNorm * canvasH)) / ty;
      } else {
        py = horizonY + (canvasH * flatHoverFrac) / ty;
      }
      return { x: px, y: py, depth: ty };
    };

    const isOccludedAt = (px: number, depth: number): boolean => {
      const col = Math.max(0, Math.min(cam.cols - 1, Math.floor((px / canvasW) * cam.cols)));
      return depth > this.zBuffer[col] + 0.35;
    };

    const totalDx = target.worldX - cam.camX;
    const totalDy = target.worldY - cam.camY;
    const totalDist = Math.hypot(totalDx, totalDy);
    if (totalDist < 0.01) return;
    const ux = totalDx / totalDist;
    const uy = totalDy / totalDist;
    const rightX = -uy;
    const rightY = ux;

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

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Smooth 3D perspective hovering golden chevrons matching 2.5D mode
    const pts = computeGuidewayPathPoints(
      cam.camX,
      cam.camY,
      target.worldX,
      target.worldY,
      16.0,
      1.75,
      tSec,
      1.55
    );

    const baseHalfW = 0.24;
    const baseTipLen = 0.42;
    const uiScale = Math.max(0.75, Math.min(1.35, canvasH / 640));

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const bob = Math.sin(tSec * 3.8 - i * 0.85) * 0.02;
      const flatHover = 0.32 + bob;
      const heightOff = 0.24 + bob * 1.4;

      const center = projectWorld(p.x, p.y, flatHover, heightOff);
      if (!center) continue;
      if (center.x < -80 || center.x > canvasW + 80 || center.y < -40 || center.y > canvasH + 40) {
        continue;
      }

      const left = projectWorld(
        p.x - ux * baseTipLen * 0.45 - rightX * baseHalfW,
        p.y - uy * baseTipLen * 0.45 - rightY * baseHalfW,
        flatHover + 0.015,
        heightOff - 0.02
      );
      const tip = projectWorld(
        p.x + ux * baseTipLen * 0.78,
        p.y + uy * baseTipLen * 0.78,
        flatHover - 0.028,
        heightOff + 0.055
      );
      const right = projectWorld(
        p.x - ux * baseTipLen * 0.45 + rightX * baseHalfW,
        p.y - uy * baseTipLen * 0.45 + rightY * baseHalfW,
        flatHover + 0.015,
        heightOff - 0.02
      );
      if (!left || !tip || !right) continue;

      const blocked = isOccludedAt(center.x, center.depth);
      const wave = 0.62 + 0.38 * Math.sin(tSec * 5.6 - i * 0.98);
      const distFade = Math.max(0.42, 1 - p.t * 0.42);
      const alpha = distFade * wave * (blocked ? 0.34 : 0.95);
      const perspScale = Math.max(0.55, Math.min(2.1, 6.2 / center.depth)) * uiScale;

      ctx.globalAlpha = alpha;

      // Soft warm elliptical glow hovering beneath each unblocked chevron
      if (!blocked && center.depth < 13) {
        const gw = Math.max(8, 22 * perspScale);
        const gh = Math.max(3, 6 * perspScale);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.14)';
        ctx.beginPath();
        ctx.ellipse(center.x, center.y + 4 * perspScale, gw, gh, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft golden outer chevron glow (exact 2.5D styling)
      ctx.strokeStyle = blocked ? 'rgba(250, 204, 21, 0.32)' : 'rgba(250, 204, 21, 0.56)';
      ctx.lineWidth = Math.max(2.6, (blocked ? 3.2 : 5.4) * perspScale);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();

      // Crisp bright ivory-gold inner chevron
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.2, (blocked ? 1.4 : 2.3) * perspScale);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }

    // 2. Target pulsing ground ring & clean outlined beacon label
    const targetGround = projectWorld(target.worldX, target.worldY, 0.45, 0.08);
    const targetBeacon = projectWorld(target.worldX, target.worldY, -0.14, 1.05);
    const pulse = 0.8 + 0.2 * Math.sin(tSec * 4.5);

    if (
      targetBeacon &&
      targetBeacon.x >= 26 &&
      targetBeacon.x <= canvasW - 26 &&
      targetBeacon.depth > 0.6
    ) {
      if (targetGround && targetGround.depth <= 24 && !isOccludedAt(targetGround.x, targetGround.depth)) {
        const ringScale = Math.max(0.45, Math.min(2.0, 8 / targetGround.depth)) * uiScale;
        const rx = (22 + Math.sin(tSec * 4.5) * 4.5) * ringScale;
        const ry = rx * 0.32;
        ctx.globalAlpha = 0.72;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.6, 2.4 * ringScale);
        ctx.beginPath();
        ctx.ellipse(targetGround.x, targetGround.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const bobPx = Math.sin(tSec * 4.0) * 3.5 * uiScale;
      const lx = Math.max(58, Math.min(canvasW - 58, targetBeacon.x));
      const ly = Math.max(36, Math.min(canvasH - 56, targetBeacon.y + bobPx));
      const fontPx = Math.round(Math.max(11, 13 * uiScale));
      const label = `◆ ${kindWord} ${target.dist}m`;

      ctx.globalAlpha = 0.96 * pulse;
      ctx.font = `bold ${fontPx}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = 'rgba(8, 7, 10, 0.92)';
      ctx.strokeText(label, lx, ly);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(label, lx, ly);

      // Small glowing downward chevron right beneath the label
      const tipY = ly + Math.round(fontPx * 0.95);
      ctx.globalAlpha = 0.9 * pulse;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 3.6 * uiScale;
      ctx.beginPath();
      ctx.moveTo(lx - 5 * uiScale, tipY - 3 * uiScale);
      ctx.lineTo(lx, tipY + 3 * uiScale);
      ctx.lineTo(lx + 5 * uiScale, tipY - 3 * uiScale);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.7 * uiScale;
      ctx.beginPath();
      ctx.moveTo(lx - 5 * uiScale, tipY - 3 * uiScale);
      ctx.lineTo(lx, tipY + 3 * uiScale);
      ctx.lineTo(lx + 5 * uiScale, tipY - 3 * uiScale);
      ctx.stroke();

      ctx.restore();
      return;
    }

    // 3. Off-screen / behind-camera sleek glowing Canvas2D turn chevrons
    const edgeY = Math.max(72, Math.min(canvasH - 72, horizonY));
    const isLeft = target.relativeAngle < 0;
    const dir = isLeft ? -1 : 1;
    const baseEdgeX = isLeft ? 22 * uiScale : canvasW - 22 * uiScale;
    const fontPx = Math.round(Math.max(11, 13 * uiScale));
    const cue = `${kindWord} ${target.dist}m`;

    for (let k = 0; k < 3; k++) {
      const cx = baseEdgeX - dir * (k * 10 * uiScale);
      const wave = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 6.4 - k * 1.1));
      ctx.globalAlpha = wave;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 4.4 * uiScale;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 5.5 * uiScale, edgeY - 7 * uiScale);
      ctx.lineTo(cx + dir * 4 * uiScale, edgeY);
      ctx.lineTo(cx - dir * 5.5 * uiScale, edgeY + 7 * uiScale);
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.0 * uiScale;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 5.5 * uiScale, edgeY - 7 * uiScale);
      ctx.lineTo(cx + dir * 4 * uiScale, edgeY);
      ctx.lineTo(cx - dir * 5.5 * uiScale, edgeY + 7 * uiScale);
      ctx.stroke();
    }

    const textX = isLeft ? baseEdgeX + 18 * uiScale : baseEdgeX - 18 * uiScale;
    ctx.globalAlpha = 0.96 * pulse;
    ctx.font = `bold ${fontPx}px "JetBrains Mono", monospace`;
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = 'rgba(8, 7, 10, 0.92)';
    ctx.strokeText(cue, textX, edgeY);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(cue, textX, edgeY);

    ctx.restore();
  }

  private drawFirstPersonEffectsAndKatana(
    terminal: AsciiTerminalBuffer,
    view: FirstPersonViewState,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    const stCfg = STANCES[view.stance];
    const swordId: SwordId = view.equippedSword ?? 'iron';
    const sword = SWORDS[swordId];
    const trailProfile = resolveElementalTrailProfile(view.stance, swordId);

    // Blend weapon elemental colors with stance colors (special swords dominate visually!)
    const useSwordPalette = swordId !== 'iron';
    const edgeRgb: [number, number, number] = useSwordPalette ? sword.edgeRgb : [255, 252, 245];
    const coreRgb: [number, number, number] = useSwordPalette ? sword.coreRgb : stCfg.rgb;
    const glowRgb: [number, number, number] = useSwordPalette ? sword.glowRgb : stCfg.glowRgb;

    // 1. Expanding Elemental Skill / Burst ASCII shockwave overlay in 3D view
    if (view.skillFlash > 0 || view.burstFlash > 0) {
      const activeT = view.burstFlash > 0 ? 1 - view.burstFlash : 1 - view.skillFlash;
      const maxR = view.burstFlash > 0 ? cols * 0.54 : cols * 0.38;
      const ringR = Math.max(4, maxR * activeT);
      const cx = cols * 0.5;
      const cy = rows * 0.48;
      const segments = 64;
      const ch = view.stance === 'kaze' ? 126 : view.stance === 'hi' ? 94 : 42;
      for (let s = 0; s < segments; s++) {
        const a = (s / segments) * Math.PI * 2;
        for (let band = 0; band < 2; band++) {
          const rCur = ringR - band * 2.2;
          const col = Math.round(cx + Math.cos(a) * rCur);
          const row = Math.round(cy + Math.sin(a) * rCur * 0.55);
          if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
          terminal.setCell(
            col,
            row,
            band === 0 ? ch : 42,
            band === 0 ? 255 : stCfg.rgb[0],
            band === 0 ? 250 : stCfg.rgb[1],
            band === 0 ? 235 : stCfg.rgb[2],
            stCfg.glowRgb[0] * 0.48,
            stCfg.glowRgb[1] * 0.48,
            stCfg.glowRgb[2] * 0.48,
            1
          );
        }
      }
    }

    // 1.5 NEW FIGHTING SKILLS VFX: 360° Cyclone Ribbon, Sky Plunge Shockwave, and Perfect Parry Deflect Burst
    if (view.cycloneFlash && view.cycloneFlash > 0.02) {
      const cp = 1 - view.cycloneFlash;
      for (let band = 0; band < 3; band++) {
        const yOff = rows * (0.38 + band * 0.10);
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          Math.min(1, cp * 1.25),
          cols * (band % 2 === 0 ? 0.04 : 0.96),
          yOff - 3,
          cols * 0.5,
          yOff + (band % 2 === 0 ? 7 : -7),
          cols * (band % 2 === 0 ? 0.96 : 0.04),
          yOff + 3,
          3.4,
          edgeRgb,
          coreRgb,
          glowRgb,
          sword.effectKind,
          tSec,
          trailProfile
        );
      }
    }

    if (view.plungeFlash && view.plungeFlash > 0.02) {
      const pp = 1 - view.plungeFlash;
      const slamY = Math.floor(rows * 0.72);
      const waveW = cols * (0.18 + pp * 0.48);
      for (let s = 0; s < 48; s++) {
        const a = (s / 48) * Math.PI * 2;
        const sc = Math.round(cols * 0.5 + Math.cos(a) * waveW);
        const sr = Math.round(slamY + Math.sin(a) * waveW * 0.24);
        if (sc >= 0 && sr >= 0 && sc < cols && sr < rows) {
          terminal.setCell(sc, sr, s % 2 === 0 ? 94 : 35, 255, 224, 112, 168, 72, 22, 1);
        }
      }
    }

    if (view.parryFlash && view.parryFlash > 0.02) {
      const pf = view.parryFlash;
      const cx = cols * 0.5;
      const cy = rows * 0.50;
      const rad = cols * (0.12 + (1 - pf) * 0.26);
      for (let i = 0; i < 32; i++) {
        const ang = (i / 32) * Math.PI * 2 + tSec * 6;
        const pc = Math.round(cx + Math.cos(ang) * rad);
        const pr = Math.round(cy + Math.sin(ang) * rad * 0.55);
        if (pc >= 0 && pr >= 0 && pc < cols && pr < rows) {
          terminal.setCell(pc, pr, 42, 255, 248, 164, 212, 164, 42, 1);
        }
      }
    }

    // 2. DRAMATICALLY UPGRADED 3-HIT SAMURAI SWORD ATTACK CHOREOGRAPHY
    if (view.slashProgress > 0 && view.slashProgress <= 1) {
      const p = view.slashProgress;
      const step = view.slashComboStep || 1;

      if (step === 1) {
        // Hit 1: KESAGIRI — fierce high-right to low-left diagonal downward cleave!
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          p,
          cols * 0.84,
          rows * 0.16,
          cols * 0.56,
          rows * 0.34,
          cols * 0.14,
          rows * 0.78,
          3.4,
          edgeRgb,
          coreRgb,
          glowRgb,
          sword.effectKind,
          tSec,
          trailProfile
        );
      } else if (step === 2) {
        // Hit 2: GYAKUGESA — lightning-fast low-left to high-right rising backhand uppercut!
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          p,
          cols * 0.16,
          rows * 0.76,
          cols * 0.46,
          rows * 0.58,
          cols * 0.86,
          rows * 0.18,
          3.6,
          edgeRgb,
          coreRgb,
          glowRgb,
          sword.effectKind,
          tSec,
          trailProfile
        );
      } else {
        // Hit 3: IAIJUTSU TWIN X-CROSS FINISHER — massive double intersecting crescents + center burst!
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          p,
          cols * 0.88,
          rows * 0.14,
          cols * 0.52,
          rows * 0.42,
          cols * 0.12,
          rows * 0.82,
          4.2,
          edgeRgb,
          coreRgb,
          glowRgb,
          sword.effectKind,
          tSec,
          trailProfile
        );
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          Math.max(0, p * 1.08 - 0.08),
          cols * 0.12,
          rows * 0.16,
          cols * 0.48,
          rows * 0.44,
          cols * 0.88,
          rows * 0.80,
          4.0,
          edgeRgb,
          swordId === 'mythic' ? [192, 132, 252] : coreRgb,
          glowRgb,
          sword.effectKind,
          tSec,
          trailProfile
        );

        // Expanding star-burst shockwave ring at X-intersection center
        const cx = cols * 0.5;
        const cy = rows * 0.48;
        const burstR = Math.max(3, cols * 0.22 * p);
        for (let aIdx = 0; aIdx < 24; aIdx++) {
          const ang = (aIdx / 24) * Math.PI * 2 + p * 1.2;
          const bc = Math.round(cx + Math.cos(ang) * burstR);
          const br = Math.round(cy + Math.sin(ang) * burstR * 0.55);
          if (bc >= 0 && br >= 0 && bc < cols && br < rows) {
            const bChar = pickTrailCharCode(trailProfile, aIdx % 2 === 0 ? 0 : 1, aIdx, tSec);
            const [brR, brG, brB] = sampleTrailRgb(trailProfile, 0.72, aIdx);
            terminal.setCell(
              bc,
              br,
              bChar,
              brR,
              brG,
              brB,
              Math.round(glowRgb[0] * 0.5),
              Math.round(glowRgb[1] * 0.5),
              Math.round(glowRgb[2] * 0.5),
              1
            );
          }
        }
      }

      // Mythic Blade bonus twin celestial echo arc on every strike!
      if (swordId === 'mythic' && step !== 3) {
        this.drawSlashRibbon(
          terminal,
          cols,
          rows,
          Math.max(0, p * 1.1 - 0.12),
          cols * 0.18,
          rows * 0.30,
          cols * 0.50,
          rows * 0.46,
          cols * 0.82,
          rows * 0.66,
          2.2,
          [255, 252, 224],
          [192, 132, 252],
          [245, 196, 68],
          'mythic',
          tSec,
          trailProfile
        );
      }
    }

    // 2.5 Radial Hit-Impact Spark Flare right at center reticle when striking enemies!
    if (view.hitSparkTimer && view.hitSparkTimer > 0) {
      const hProg = 1 - Math.min(1, view.hitSparkTimer / 0.18);
      const cx = cols * 0.5;
      const cy = rows * 0.48;
      const rayLen = 4 + hProg * 11;
      for (let r = 0; r < 8; r++) {
        const ang = (r / 8) * Math.PI * 2 + 0.35;
        for (let step = 2; step <= rayLen; step += 2) {
          const sc = Math.round(cx + Math.cos(ang) * step * 1.3);
          const sr = Math.round(cy + Math.sin(ang) * step * 0.65);
          if (sc >= 0 && sr >= 0 && sc < cols && sr < rows) {
            terminal.setCell(
              sc,
              sr,
              step > rayLen - 2.5 ? 42 : 43,
              255,
              248,
              220,
              coreRgb[0] * 0.45,
              coreRgb[1] * 0.45,
              coreRgb[2] * 0.45,
              1
            );
          }
        }
      }
    }

    // 3. 3D LOWER-LEFT SAMURAI WARD SHIELD VIEWMODEL (when Shield is unlocked & toggled ON)
    if (view.shieldActive) {
      this.drawFirstPersonShield(terminal, view, cols, rows, tSec);
    }

    // 4. First-Person Samurai Katana Blade & Tsuba Guard (dynamic swing motion + Flame/Ice/Mythic VFX!)
    const bobX = Math.round(Math.sin(tSec * 2.4) * 1.5);
    const bobY = Math.round(Math.cos(tSec * 4.8) * 1.0 + view.headBobOffset * rows * 0.6);

    // Dynamic weapon-swing trajectory matched to combo step (or Horizontal Parry Guard Stance!)
    let swingShiftX = 0;
    let swingShiftY = 0;
    let bladeAngleTilt = -0.62;
    if (view.parryActive) {
      swingShiftX = Math.round(-cols * 0.22);
      swingShiftY = Math.round(-rows * 0.14);
      bladeAngleTilt = -1.65;
      // Glowing defensive deflect arc in front of raised katana
      const arcCx = Math.floor(cols * 0.5);
      const arcCy = Math.floor(rows * 0.56);
      for (let a = -12; a <= 12; a++) {
        const col = arcCx + a * 2;
        const row = arcCy + Math.round((a * a) * 0.045);
        if (col >= 0 && row >= 0 && col < cols && row < rows) {
          terminal.setCell(col, row, 61, 255, 236, 142, 128, 92, 28, 1);
        }
      }
    } else if (view.slashProgress > 0) {
      const p = view.slashProgress;
      const snap = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const step = view.slashComboStep || 1;
      if (step === 1) {
        swingShiftX = Math.round((0.12 - p * 0.56) * cols * snap);
        swingShiftY = Math.round((-0.12 + p * 0.24) * rows * snap);
        bladeAngleTilt = -0.62 - snap * 0.72;
      } else if (step === 2) {
        swingShiftX = Math.round((-0.44 + p * 0.52) * cols * snap);
        swingShiftY = Math.round((0.14 - p * 0.24) * rows * snap);
        bladeAngleTilt = -0.22 + snap * 0.75;
      } else {
        swingShiftX = Math.round(-cols * 0.30 * snap);
        swingShiftY = Math.round(-rows * 0.08 * snap);
        bladeAngleTilt = -0.95 * snap - 0.35;
      }
    }

    const hiltX = Math.floor(cols * 0.79) + bobX + swingShiftX;
    const hiltY = Math.floor(rows * 0.87) + bobY + swingShiftY;
    const bladeLen = Math.floor(rows * (swordId === 'mythic' || swordId === 'surya' ? 0.50 : 0.46));

    // 4a. Vibrant Elemental ASCII Ghost-Blade Afterimages trailing directly behind the swinging katana!
    if (!view.parryActive && view.slashProgress > 0.04 && view.slashProgress <= 1) {
      const step = view.slashComboStep || 1;
      for (let g = 3; g >= 1; g--) {
        const gp = view.slashProgress - g * 0.072;
        if (gp <= 0.01) continue;
        const gSnap = Math.sin(Math.min(1, gp * 1.15) * Math.PI);
        let gShiftX = 0;
        let gShiftY = 0;
        let gTilt = -0.62;
        if (step === 1) {
          gShiftX = Math.round((0.12 - gp * 0.56) * cols * gSnap);
          gShiftY = Math.round((-0.12 + gp * 0.24) * rows * gSnap);
          gTilt = -0.62 - gSnap * 0.72;
        } else if (step === 2) {
          gShiftX = Math.round((-0.44 + gp * 0.52) * cols * gSnap);
          gShiftY = Math.round((0.14 - gp * 0.24) * rows * gSnap);
          gTilt = -0.22 + gSnap * 0.75;
        } else {
          gShiftX = Math.round(-cols * 0.30 * gSnap);
          gShiftY = Math.round(-rows * 0.08 * gSnap);
          gTilt = -0.95 * gSnap - 0.35;
        }
        const gHiltX = Math.floor(cols * 0.79) + bobX + gShiftX;
        const gHiltY = Math.floor(rows * 0.87) + bobY + gShiftY;
        const fade = 1 - g * 0.26;
        const tier: 0 | 1 | 2 = g === 1 ? 0 : g === 2 ? 1 : 2;
        const stride = g === 3 ? 2 : 1;

        for (let s = 3; s < bladeLen; s += stride) {
          const f = s / Math.max(1, bladeLen);
          const curve = f * f * 5.2;
          const crackle =
            trailProfile.crackleAmp > 0.5 ? Math.round(Math.sin(s * 0.9 + g * 3 + tSec * 36) * trailProfile.crackleAmp) : 0;
          const col = Math.round(gHiltX + s * gTilt - curve) + crackle;
          const row = Math.round(gHiltY - s + trailProfile.verticalDrift * g * 0.95);
          if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
          const ch = pickTrailCharCode(trailProfile, tier, s + g * 11, tSec);
          const [gr, gg, gb] = sampleTrailRgb(trailProfile, fade * (0.45 + f * 0.55), s + g);
          const idx = row * cols + col;
          const bgK = 0.22 * fade;
          terminal.setCell(
            col,
            row,
            ch,
            gr,
            gg,
            gb,
            Math.round(terminal.back.bgR[idx] * (1 - bgK) + trailProfile.glowRgb[0] * bgK),
            Math.round(terminal.back.bgG[idx] * (1 - bgK) + trailProfile.glowRgb[1] * bgK),
            Math.round(terminal.back.bgB[idx] * (1 - bgK) + trailProfile.glowRgb[2] * bgK),
            g <= 2 ? 1 : 0
          );
        }
      }
    }

    // Draw gleaming curved katana blade with Iron / Flame / Ice / Surya / Mythic forge styling
    for (let s = 0; s < bladeLen; s++) {
      const f = s / Math.max(1, bladeLen);
      const curve = f * f * 5.2;
      const bx = Math.round(hiltX + s * bladeAngleTilt - curve);
      const by = Math.round(hiltY - s);

      for (let w = -2; w <= 2; w++) {
        const col = bx + w;
        if (col < 0 || by < 0 || col >= cols || by >= rows) continue;

        if (w === -2) {
          if (swordId === 'flame' && (s + Math.floor(tSec * 18)) % 2 === 0 && f > 0.12) {
            const flickRow = Math.max(0, by - ((s + Math.floor(tSec * 22)) % 2));
            terminal.setCell(col, flickRow, 94, 255, 192, 68, 178, 42, 16, 1);
          } else if (swordId === 'ice' && (s + Math.floor(tSec * 10)) % 3 === 0 && f > 0.1) {
            terminal.setCell(col, by, 42, 210, 248, 255, 36, 98, 138, 1);
          } else if (swordId === 'surya' && (s + Math.floor(tSec * 16)) % 2 === 0 && f > 0.08) {
            terminal.setCell(col, by, 42, 255, 236, 122, 186, 108, 24, 1);
          } else if (swordId === 'mythic' && (s + Math.floor(tSec * 14)) % 2 === 0 && f > 0.08) {
            const alt = ((s + Math.floor(tSec * 12)) & 1) === 0;
            terminal.setCell(col, by, alt ? 43 : 42, alt ? 255 : 216, alt ? 236 : 162, alt ? 128 : 255, 82, 42, 128, 1);
          }
        } else if (w === -1) {
          const showAura = swordId !== 'iron' || view.riposteReady || (s + Math.floor(tSec * 12)) % 3 === 0;
          if (showAura) {
            const auraCh = swordId === 'flame' ? 126 : swordId === 'ice' ? 43 : swordId === 'surya' ? 64 : swordId === 'mythic' ? 42 : 47;
            terminal.setCell(
              col,
              by,
              auraCh,
              coreRgb[0],
              coreRgb[1],
              coreRgb[2],
              Math.round(glowRgb[0] * 0.36),
              Math.round(glowRgb[1] * 0.36),
              Math.round(glowRgb[2] * 0.36),
              1
            );
          }
        } else if (w === 0) {
          // Razor hamon edge
          terminal.setCell(
            col,
            by,
            47,
            edgeRgb[0],
            edgeRgb[1],
            edgeRgb[2],
            Math.round(coreRgb[0] * 0.72),
            Math.round(coreRgb[1] * 0.72),
            Math.round(coreRgb[2] * 0.72),
            1
          );
        } else if (w === 1) {
          // Tempered blade body
          const bodyCh = swordId === 'flame' ? 37 : swordId === 'ice' ? 61 : swordId === 'mythic' ? 64 : 35;
          terminal.setCell(
            col,
            by,
            bodyCh,
            swordId === 'iron' ? 192 : coreRgb[0],
            swordId === 'iron' ? 198 : coreRgb[1],
            swordId === 'iron' ? 210 : coreRgb[2],
            swordId === 'iron' ? 108 : Math.round(glowRgb[0] * 0.45),
            swordId === 'iron' ? 114 : Math.round(glowRgb[1] * 0.45),
            swordId === 'iron' ? 128 : Math.round(glowRgb[2] * 0.45),
            swordId !== 'iron' ? 1 : 0
          );
        } else if (f < 0.86) {
          // Dark tempered spine (mune)
          terminal.setCell(col, by, 92, 112, 116, 128, 48, 50, 60, 0);
        }
      }
    }

    // Ornate golden/elemental Tsuba (hand guard)
    const tsubaR = swordId === 'ice' ? 156 : 248;
    const tsubaG = swordId === 'ice' ? 232 : swordId === 'flame' ? 162 : 210;
    const tsubaB = swordId === 'ice' ? 255 : swordId === 'flame' ? 68 : 112;
    for (let gx = -5; gx <= 5; gx++) {
      const col = hiltX + gx;
      const row = hiltY + Math.round(gx * 0.32);
      if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
      terminal.setCell(col, row, 61, tsubaR, tsubaG, tsubaB, Math.round(tsubaR * 0.5), Math.round(tsubaG * 0.45), Math.round(tsubaB * 0.35), 1);
    }

    // Diamond-wrapped Tsuka (hilt) & samurai gauntlet below tsuba
    for (let h = 1; h <= 10; h++) {
      const hx = hiltX + Math.round(h * 0.55);
      const hy = hiltY + h;
      for (let w = -2; w <= 2; w++) {
        const col = hx + w;
        if (col < 0 || hy < 0 || col >= cols || hy >= rows) continue;
        const isWrap = (h + w) % 2 === 0;
        terminal.setCell(
          col,
          hy,
          isWrap ? 88 : 35, // 'X' diamond ito wrap
          isWrap ? 196 : 64,
          isWrap ? 56 : 52,
          isWrap ? 54 : 58,
          isWrap ? 86 : 28,
          isWrap ? 22 : 22,
          isWrap ? 22 : 28,
          1
        );
      }
    }
  }

  /**
   * 3D First-Person Samurai Ward Shield (O-Yoroi lacquer & gold-trimmed war shield)
   * Positioned cleanly in the lower-left foreground (clear of the corner minimap) and flashes on block!
   */
  private drawFirstPersonShield(
    terminal: AsciiTerminalBuffer,
    view: FirstPersonViewState,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    const blockFlash = view.shieldBlockFlash ?? 0;
    const thrustX = Math.round(blockFlash * cols * 0.08);
    const thrustY = Math.round(-blockFlash * rows * 0.09);
    const bobX = Math.round(Math.sin(tSec * 2.4 + 0.8) * 1.2);
    const bobY = Math.round(Math.cos(tSec * 4.8 + 0.5) * 0.9 + view.headBobOffset * rows * 0.55);

    const shieldW = Math.max(16, Math.floor(cols * 0.135));
    const shieldH = Math.max(15, Math.floor(rows * 0.29));
    // Anchor at ~24% from left so it sits boldly beside (never behind) the corner minimap!
    const centerX = Math.floor(cols * 0.25) + bobX + thrustX;
    const topY = Math.floor(rows * 0.67) + bobY + thrustY;

    for (let dy = 0; dy < shieldH; dy++) {
      const row = topY + dy;
      if (row < 0 || row >= rows) continue;
      const v = dy / Math.max(1, shieldH - 1);
      // Curved samurai kite/pavise shield silhouette
      const halfW = Math.floor(shieldW * 0.5 * (1 - Math.max(0, v - 0.62) * 0.55));

      for (let dx = -halfW; dx <= halfW; dx++) {
        const col = centerX + dx;
        if (col < 0 || col >= cols) continue;
        const u = (dx + halfW) / Math.max(1, halfW * 2);
        const rim = Math.abs(dx) >= halfW - 1 || dy <= 1 || dy >= shieldH - 2;
        const crestDist = Math.hypot((u - 0.5) * 2.1, (v - 0.42) * 2.2);
        const inCrest = crestDist < 0.42;
        const inCrestRing = crestDist >= 0.34 && crestDist < 0.48;
        const plateBand = (dy % 4) === 0;

        if (blockFlash > 0.15 && (rim || inCrestRing)) {
          // Blazing golden ward barrier flash on damage mitigation!
          terminal.setCell(col, row, 42, 255, 246, 178, 212, 162, 54, 1);
        } else if (rim) {
          // Forged gold & bronze trim
          terminal.setCell(col, row, 61, 246, 204, 114, 128, 92, 34, 1);
        } else if (inCrestRing) {
          terminal.setCell(col, row, 79, 246, 206, 116, 86, 26, 28, 1);
        } else if (inCrest) {
          // Vermilion Shogun Mon emblem at shield center
          terminal.setCell(col, row, crestDist < 0.18 ? 42 : 35, 248, 92, 82, 126, 28, 28, 1);
        } else {
          // Curved black-lacquer iron lamellae with subtle 3D shading
          const cyl = 0.72 + Math.cos((u - 0.4) * 2.4) * 0.32;
          terminal.setCell(
            col,
            row,
            plateBand ? 61 : 35,
            Math.round((plateBand ? 124 : 76) * cyl),
            Math.round((plateBand ? 116 : 72) * cyl),
            Math.round((plateBand ? 132 : 88) * cyl),
            Math.round(32 * cyl),
            Math.round(28 * cyl),
            Math.round(38 * cyl),
            plateBand ? 1 : 0
          );
        }
      }
    }

    // Expanding golden ward barrier ripple arc when actively blocking a hit!
    if (blockFlash > 0.08) {
      const arcR = shieldW * (0.65 + (1 - blockFlash) * 0.65);
      for (let s = 0; s < 28; s++) {
        const a = (s / 28) * Math.PI * 2;
        const rc = Math.round(centerX + Math.cos(a) * arcR);
        const rr = Math.round(topY + shieldH * 0.44 + Math.sin(a) * arcR * 0.65);
        if (rc >= 0 && rr >= 0 && rc < cols && rr < rows) {
          terminal.setCell(rc, rr, 42, 255, 238, 152, 138, 102, 32, 1);
        }
      }
    }
  }

  /**
   * Renders a 3D micro-ASCII river crocodile:
   * - Swimming/stalking: armored olive-emerald ridged back, gleaming amber eyes, foaming water wake
   * - Submerge telegraph: rears up with jaws parting & crimson '!!!' warning
   * - Parabolic airborne leap: vaults high above the horizon with its ENTIRE MOUTH WIDE OPEN,
   *   gleaming white triangular upper/lower fangs, gaping red throat, and flying water spray!
   */
  private draw3DCrocodile(
    terminal: AsciiTerminalBuffer,
    croc: CrocodileEntity,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number,
    tSec: number,
    lr: number,
    lg: number,
    lb: number,
    fog: number,
    fogR: number,
    fogG: number,
    fogB: number
  ): void {
    const baseH = rows / depth;
    const baseW = (cols * 0.56) / depth;

    const isLeaping = croc.state === 'leap';
    const isTelegraph = croc.state === 'submerge_telegraph';
    const jumpArc = isLeaping ? Math.sin(croc.leapProgress * Math.PI) : 0;

    // Swimming crocs sit low & wide on the river; leaping crocs vault high with huge gaping jaws!
    const heightScale = isLeaping ? 0.85 + jumpArc * 0.62 : isTelegraph ? 0.62 : 0.44;
    const widthScale = isLeaping ? 1.32 + jumpArc * 0.42 : 1.55;

    const sprH = Math.max(5, Math.min(rows * 1.45, Math.floor(baseH * heightScale)));
    const sprW = Math.max(7, Math.min(cols * 1.15, Math.floor(baseW * widthScale)));

    const groundY = horizon + Math.floor(baseH * 0.50);
    // Parabolic airborne lift raises the leaping crocodile high overhead!
    const jumpLiftPx = isLeaping
      ? Math.floor(jumpArc * baseH * 0.88)
      : isTelegraph
        ? Math.floor(baseH * 0.14)
        : 0;

    const endY = groundY - jumpLiftPx;
    const startY = endY - sprH;
    const startX = screenX - Math.floor(sprW * 0.5);
    const endX = startX + sprW;

    const clampStartX = Math.max(0, startX);
    const clampEndX = Math.min(cols - 1, endX);
    const clampStartY = Math.max(0, startY);
    const clampEndY = Math.min(rows - 1, endY);

    const flashWhite = croc.hitFlash > 0;
    const warnBlink = isTelegraph && Math.floor(tSec * 18) % 2 === 0;
    const swish = Math.sin(croc.swimPhase) * 0.08;

    for (let col = clampStartX; col <= clampEndX; col++) {
      if (depth >= this.zBuffer[col]) continue;
      const u = (col - startX) / Math.max(1, sprW);
      const dx = Math.abs(u - 0.5);

      for (let row = clampStartY; row <= clampEndY; row++) {
        const v = (row - startY) / Math.max(1, sprH);

        let hit = false;
        let ch = 35;
        let fr = 98;
        let fg = 152;
        let fb = 76;
        let br = 32;
        let bg = 56;
        let bb = 28;
        let bold = 1;

        if (isLeaping) {
          // AIRBORNE OPEN-MOUTH LEAPING CROCODILE (whole jaws splayed wide open!)
          const arch = dx * dx * 0.72;
          const upperJawOuter = 0.06 + arch * 0.55;
          const upperJawRim = 0.30 + arch * 0.42;
          const lowerJawRim = 0.72 - arch * 0.32;
          const lowerJawOuter = 0.94 - arch * 0.28;

          const bodyHalfW = 0.46 - Math.abs(v - 0.50) * 0.18;
          if (dx <= bodyHalfW) {
            if (v >= upperJawOuter && v < upperJawRim) {
              // Armored scaly upper snout + twin burning amber reptilian eyes
              hit = true;
              const isEye = Math.abs(dx - 0.21) < 0.065 && v > 0.11 && v < 0.21;
              const isNostril = Math.abs(dx - 0.09) < 0.035 && v > 0.20 && v < 0.26;
              const ridge = Math.sin(u * 26 + v * 12) > 0.25;
              if (isEye) {
                ch = 64; // '@' gleaming golden slit eye
                fr = 255; fg = 224; fb = 56;
                br = 164; bg = 88; bb = 14;
              } else if (isNostril) {
                ch = 111;
                fr = 38; fg = 54; fb = 30;
                br = 18; bg = 28; bb = 16;
              } else {
                ch = ridge ? 77 : 35; // 'M' '#' armored scales
                fr = ridge ? 128 : 88;
                fg = ridge ? 186 : 138;
                fb = ridge ? 82 : 66;
                br = 34; bg = 62; bb = 30;
              }
            } else if (v >= upperJawRim && v < upperJawRim + 0.11 && dx < 0.40) {
              // Razor-sharp gleaming white UPPER FANGS ('V') hanging down
              const toothPhase = ((u * 9.0) % 1 + 1) % 1;
              const toothDepth = (v - upperJawRim) / 0.11;
              const inTooth = Math.abs(toothPhase - 0.5) < 0.36 * (1 - toothDepth * 0.85);
              hit = true;
              if (inTooth) {
                ch = 86; // 'V' sharp downward fang
                fr = 255; fg = 252; fb = 240;
                br = 185; bg = 176; bb = 160;
              } else {
                // Dark crimson mouth roof behind teeth
                ch = 37;
                fr = 168; fg = 34; fb = 42;
                br = 78; bg = 14; bb = 20;
              }
            } else if (v >= upperJawRim + 0.11 && v < lowerJawRim - 0.10 && dx < 0.39) {
              // HUGE GAPING OPEN MOUTH & CRIMSON THROAT
              hit = true;
              const throatDist = Math.hypot((u - 0.5) * 1.4, (v - 0.52) * 1.8);
              const deepThroat = throatDist < 0.24;
              const tongue = v > 0.53 && dx < 0.22;
              if (deepThroat) {
                ch = 58; // ':' dark gullet
                fr = 88; fg = 16; fb = 24;
                br = 34; bg = 8; bb = 12;
                bold = 0;
              } else if (tongue) {
                ch = 61; // '=' pink-crimson tongue
                fr = 242; fg = 104; fb = 114;
                br = 148; bg = 42; bb = 52;
              } else {
                ch = 37; // '%' open mouth flesh
                fr = 206; fg = 48; fb = 58;
                br = 112; bg = 20; bb = 28;
              }
            } else if (v >= lowerJawRim - 0.10 && v < lowerJawRim && dx < 0.38) {
              // Razor-sharp gleaming white LOWER FANGS ('^' / 'A') pointing up
              const toothPhase = (((u * 9.0) + 0.5) % 1 + 1) % 1;
              const toothRise = (lowerJawRim - v) / 0.10;
              const inTooth = Math.abs(toothPhase - 0.5) < 0.36 * (1 - toothRise * 0.85);
              hit = true;
              if (inTooth) {
                ch = 94; // '^' sharp upward fang
                fr = 255; fg = 252; fb = 242;
                br = 185; bg = 176; bb = 160;
              } else {
                ch = 37;
                fr = 172; fg = 38; fb = 48;
                br = 84; bg = 16; bb = 22;
              }
            } else if (v >= lowerJawRim && v <= lowerJawOuter) {
              // Armored olive-cream lower jaw & splayed claws
              hit = true;
              const belly = dx < 0.24;
              ch = belly ? 61 : 35;
              fr = belly ? 196 : 104;
              fg = belly ? 202 : 158;
              fb = belly ? 132 : 76;
              br = belly ? 86 : 36;
              bg = belly ? 94 : 62;
              bb = belly ? 52 : 30;
            }
          } else if (dx < 0.50 && v > 0.52 && v < 0.92 && Math.sin(u * 28 + v * 19 + tSec * 14) > 0.45) {
            // Flying white water splash spray around leaping croc
            hit = true;
            ch = 42; // '*'
            fr = 216; fg = 244; fb = 255;
            br = 58; bg = 104; bb = 138;
            bold = 0;
          }
        } else {
          // SWIMMING / STALKING / TELEGRAPHING CROCODILE ON RIVER SURFACE
          const bodyCurve = Math.abs(u - 0.5 + swish * (v - 0.5));
          const wakeZone = v > 0.78;
          if (wakeZone && bodyCurve < 0.49) {
            // White foaming river wake slicing under body
            const foam = Math.sin(u * 22 + tSec * 9.5) > -0.15;
            if (foam) {
              hit = true;
              ch = Math.sin(u * 35 + tSec * 11) > 0.3 ? 126 : 42; // '~' '*'
              fr = 198; fg = 238; fb = 255;
              br = 32; bg = 76; bb = 114;
              bold = 0;
            }
          } else if (v >= 0.22 && v <= 0.80 && bodyCurve < 0.44 - (0.5 - v) * 0.22) {
            // Armored scaly back + snout + raised glowing eyes
            hit = true;
            const isEye = Math.abs(dx - 0.16) < 0.055 && v >= 0.26 && v <= 0.44;
            const isTeethLine = v >= 0.58 && v <= 0.70 && dx < 0.28;
            const scute = ((Math.floor(u * 14) + Math.floor(v * 6)) & 1) === 0;

            if (isEye) {
              ch = 64; // '@' burning golden-amber croc eye
              fr = warnBlink ? 255 : 255;
              fg = warnBlink ? 82 : 216;
              fb = 48;
              br = 148; bg = 64; bb = 14;
            } else if (isTeethLine && (isTelegraph || Math.floor(u * 18) % 2 === 0)) {
              // Parting jagged white teeth along snout
              ch = isTelegraph ? 86 : 118; // 'V' or 'v'
              fr = 252; fg = 248; fb = 235;
              br = isTelegraph ? 158 : 42;
              bg = isTelegraph ? 26 : 58;
              bb = isTelegraph ? 34 : 30;
            } else {
              ch = scute ? 77 : 35; // 'M' '#' armored reptilian scales
              fr = scute ? 114 : 76;
              fg = scute ? 172 : 124;
              fb = scute ? 74 : 58;
              br = 28; bg = 54; bb = 26;
            }
          }
        }

        if (!hit) continue;

        if (flashWhite) {
          fr = 255; fg = 255; fb = 255; br = 215; bg = 215; bb = 215;
        } else if (warnBlink) {
          fr = Math.min(255, fr + 90);
          fg = Math.max(40, fg - 35);
          br = Math.min(255, br + 80);
        }

        const outFr = fr * lr * fog + fogR * (1 - fog);
        const outFg = fg * lg * fog + fogG * (1 - fog);
        const outFb = fb * lb * fog + fogB * (1 - fog);
        const outBr = br * lr * fog + fogR * 0.7 * (1 - fog);
        const outBg = bg * lg * fog + fogG * 0.7 * (1 - fog);
        const outBb = bb * lb * fog + fogB * 0.7 * (1 - fog);

        terminal.setCell(col, row, ch, outFr, outFg, outFb, outBr, outBg, outBb, bold);
      }
    }

    // Crisp danger alert above telegraphing or leaping crocodile
    if ((isTelegraph || isLeaping) && startY > 1 && screenX >= 5 && screenX < cols - 5 && depth < this.zBuffer[screenX]) {
      const label = isLeaping ? '! JAWS !' : '!!!';
      terminal.drawText(
        screenX - Math.floor(label.length / 2),
        Math.max(1, startY - 1),
        label,
        255,
        isLeaping ? 92 : 235,
        72,
        1
      );
    }
  }

  /**
   * Renders rare, passive Red Canyon wildlife (Canyon Cougar, Giant Canyon Condor,
   * Shadow Gorge Bat) in 3D with full column + heightfield cell Z-buffer occlusion.
   */
  private draw3DWildlife(
    terminal: AsciiTerminalBuffer,
    w: WildlifeEntity,
    screenX: number,
    horizon: number,
    depth: number,
    rows: number,
    cols: number,
    tSec: number,
    lr: number,
    lg: number,
    lb: number,
    fog: number,
    fogR: number,
    fogG: number,
    fogB: number
  ): void {
    const spec = WILDLIFE_SPECS[w.kind];
    const baseH = rows / depth;
    const baseW = (cols * 0.56) / depth;

    const sprH = Math.max(4, Math.min(rows * 1.15, Math.floor(baseH * spec.heightScale3D)));
    const sprW = Math.max(6, Math.min(cols * 1.15, Math.floor(baseW * spec.widthScale3D)));

    const groundY = horizon + Math.floor(baseH * 0.50);
    const airborne =
      w.kind === 'giant-bird' ||
      w.kind === 'canyon-bat' ||
      w.kind === 'white-crane' ||
      w.kind === 'songbird' ||
      w.kind === 'butterfly' ||
      w.kind === 'small-bird';
    const isFish = w.kind === 'river-fish';
    const endY = airborne
      ? horizon + Math.floor(sprH * 0.5)
      : isFish
        ? horizon + Math.floor(baseH * 0.48)
        : groundY;
    const startY = endY - sprH;
    const startX = screenX - Math.floor(sprW * 0.5);
    const endX = startX + sprW;

    const clampStartX = Math.max(0, startX);
    const clampEndX = Math.min(cols - 1, endX);
    const clampStartY = Math.max(0, startY);
    const clampEndY = Math.min(rows - 1, endY);

    for (let col = clampStartX; col <= clampEndX; col++) {
      if (depth >= this.zBuffer[col]) continue;
      const u = (col - startX) / Math.max(1, sprW);

      for (let row = clampStartY; row <= clampEndY; row++) {
        if (this.useAlpineCellZ && depth >= this.alpineCellZBuffer[row * cols + col]) continue;
        const v = (row - startY) / Math.max(1, sprH);

        const cell = sample3DWildlifeCell(w.kind, u, v, tSec, w.wingPhase);
        if (!cell.hit) continue;

        const outFr = cell.fr * lr * fog + fogR * (1 - fog);
        const outFg = cell.fg * lg * fog + fogG * (1 - fog);
        const outFb = cell.fb * lb * fog + fogB * (1 - fog);
        const outBr = cell.br * lr * fog + fogR * 0.65 * (1 - fog);
        const outBg = cell.bg * lg * fog + fogG * 0.65 * (1 - fog);
        const outBb = cell.bb * lb * fog + fogB * 0.65 * (1 - fog);

        terminal.setCell(col, row, cell.ch, outFr, outFg, outFb, outBr, outBg, outBb, cell.bold);
      }
    }

    // Subtle naturalist sighting tag when nearby and unobstructed
    if (depth < 14 && startY > 2 && screenX >= 8 && screenX < cols - 8 && depth < this.zBuffer[screenX]) {
      const label =
        isFish && w.state === 'curious'
          ? 'Curious River Fish'
          : w.discovered
            ? spec.name
            : spec.name;
      const labelRow = Math.max(1, startY - 1);
      if (!this.useAlpineCellZ || depth < this.alpineCellZBuffer[labelRow * cols + screenX]) {
        terminal.drawText(
          screenX - Math.floor(label.length / 2),
          labelRow,
          label,
          255,
          224,
          156,
          1
        );
      }
    }
  }

  /**
   * Subtle animated foaming water surface right along the bottom edge of the viewport
   * whenever the samurai is wading waist-deep across a river.
   */
  private drawWadingWaterRim(
    terminal: AsciiTerminalBuffer,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    const startRow = Math.max(0, rows - 3);
    for (let row = startRow; row < rows; row++) {
      const depthF = (row - startRow) / 2;
      for (let col = 0; col < cols; col++) {
        const wave = Math.sin(col * 0.19 + tSec * 5.2 + row * 1.3);
        if (row === startRow && wave < 0.35) continue;
        const foam = wave > 0.62;
        terminal.setCell(
          col,
          row,
          foam ? 126 : 61, // '~' '='
          foam ? 218 : 102,
          foam ? 246 : 186,
          foam ? 255 : 234,
          Math.round(16 + depthF * 12),
          Math.round(62 + depthF * 22),
          Math.round(98 + depthF * 30),
          foam ? 1 : 0
        );
      }
    }
  }

  /**
   * Clean underwater atmosphere overlay when the samurai's head is submerged in a flooded canyon valley:
   * gentle rising air bubbles, top water-surface shimmer band, and low-oxygen perimeter pulse.
   */
  private drawUnderwaterOverlay(
    terminal: AsciiTerminalBuffer,
    cols: number,
    rows: number,
    tSec: number,
    oxygenRatio: number
  ): void {
    // Top 2 rows shimmer like the rippling underside of the sunlit water surface above
    for (let row = 0; row < Math.min(2, rows); row++) {
      for (let col = 0; col < cols; col++) {
        const wave = Math.sin(col * 0.24 + tSec * 4.4 + row * 1.9);
        if (row === 1 && wave < 0.25) continue;
        terminal.setCell(
          col,
          row,
          wave > 0.4 ? 126 : 45, // '~' '-'
          192,
          244,
          255,
          18,
          104,
          136,
          wave > 0.55 ? 1 : 0
        );
      }
    }

    // Gently rising translucent underwater air bubbles (keeps center sightline clean!)
    const bubbleCount = oxygenRatio <= 0.32 ? 22 : 14;
    for (let i = 0; i < bubbleCount; i++) {
      const seed = ((i + 37) * 2654435761) >>> 0;
      const sideBias = i % 2 === 0 ? 0.04 + ((seed % 26) / 100) : 0.70 + ((seed % 26) / 100);
      const col = Math.floor(sideBias * cols + Math.sin(tSec * 2.6 + i * 1.7) * 2.2);
      const speed = 7 + (seed % 9);
      const row = rows - 1 - (Math.floor(tSec * speed + (seed % rows)) % Math.max(1, rows));
      if (col < 0 || col >= cols || row < 2 || row >= rows) continue;
      const big = (seed & 3) === 0;
      terminal.setCell(
        col,
        row,
        big ? 111 : 46, // 'o' '.'
        214,
        248,
        255,
        14,
        82,
        112,
        big ? 1 : 0
      );
    }

    // Pulsing crimson border ticks when lungs drop below 32%
    if (oxygenRatio <= 0.32) {
      const pulse = 0.55 + 0.45 * Math.sin(tSec * 9.0);
      const rCol = Math.round(220 * pulse);
      for (let col = 0; col < cols; col += 3) {
        terminal.setCell(col, rows - 1, 33, 255, 130, 130, rCol, 22, 30, 1);
      }
    }
  }

  /**
   * Razor-sharp 3D first-person cactus spine impact effect jabbing inward from viewport edges.
   */
  private drawCactusSpikeOverlay(
    terminal: AsciiTerminalBuffer,
    flash: number,
    cols: number,
    rows: number
  ): void {
    const k = Math.min(1, flash);
    const spineDepth = Math.max(2, Math.round(6 * k));
    const leftRightStep = Math.max(2, Math.floor(rows / 10));
    for (let r = 2; r < rows - 2; r += leftRightStep) {
      for (let d = 0; d < spineDepth; d++) {
        const chL = d === spineDepth - 1 ? 62 : 45; // '>' '-'
        const chR = d === spineDepth - 1 ? 60 : 45; // '<' '-'
        const isTip = d === spineDepth - 1;
        const fr = isTip ? 254 : 186;
        const fg = isTip ? 248 : 238;
        const fb = isTip ? 190 : 94;
        terminal.setCell(d, r, chL, fr, fg, fb, 54, 72, 24, 1);
        terminal.setCell(cols - 1 - d, r, chR, fr, fg, fb, 54, 72, 24, 1);
      }
    }
    const topBotStep = Math.max(5, Math.floor(cols / 14));
    for (let c = 4; c < cols - 4; c += topBotStep) {
      for (let d = 0; d < Math.min(3, spineDepth); d++) {
        terminal.setCell(c, d, d === Math.min(3, spineDepth) - 1 ? 118 : 124, 217, 249, 157, 48, 66, 22, 1);
        terminal.setCell(c, rows - 1 - d, d === Math.min(3, spineDepth) - 1 ? 94 : 124, 217, 249, 157, 48, 66, 22, 1);
      }
    }
  }

  /**
   * Dramatic First-Person 3D Valley Death Animations:
   * 1) Red Canyon ('canyon-rock-fall'): plunging freefall wind streaks + jagged canyon boulders rushing up -> violent stone impact shatter & crimson fracture!
   * 2) Emerald Blossom Sanctuary ('sanctuary-wave-drown'): plunge spray + violent surging water waves rolling across the screen, churning foam, rising bubbles & abyssal drowning undertow!
   */
  private drawValleyDeathOverlay(
    terminal: AsciiTerminalBuffer,
    vd: ValleyDeathAnimState,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    const cx = Math.floor(cols * 0.5);
    const cy = Math.floor(rows * 0.5);
    const totalProg = Math.max(0, Math.min(1, vd.age / Math.max(0.05, vd.duration)));

    if (vd.kind === 'canyon-rock-fall') {
      const fallT = Math.max(0, Math.min(1, vd.age / Math.max(0.05, vd.impactTime)));
      const impacted = vd.age >= vd.impactTime;
      const postT = impacted
        ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.08, vd.duration - vd.impactTime)))
        : 0;

      // 1. Rapid upward-rushing wind speed streaks along the viewport perimeter during freefall
      if (!impacted || postT < 0.25) {
        const streakStrength = impacted ? 1 - postT * 4 : Math.min(1, 0.28 + fallT * 0.9);
        const streakCount = Math.floor(28 * streakStrength);
        for (let i = 0; i < streakCount; i++) {
          const seed = ((i + 19) * 2654435761) >>> 0;
          const leftSide = (i & 1) === 0;
          const edgeBand = leftSide
            ? Math.floor((seed % 26) * 0.01 * cols)
            : cols - 1 - Math.floor((seed % 26) * 0.01 * cols);
          const speed = 34 + (seed % 26);
          const headRow = rows - 1 - (Math.floor(tSec * speed + (seed % rows)) % Math.max(1, rows));
          const len = 3 + Math.floor(fallT * 5);
          for (let s = 0; s < len; s++) {
            const rr = headRow + s;
            if (rr < 0 || rr >= rows || edgeBand < 0 || edgeBand >= cols) continue;
            const ch = s === 0 ? 124 : s < len - 1 ? 58 : 46; // '|' ':' '.'
            const fade = 1 - s / len;
            terminal.setCell(
              edgeBand,
              rr,
              ch,
              Math.round(255 * fade),
              Math.round((196 - fallT * 52) * fade),
              Math.round((152 - fallT * 64) * fade),
              56,
              22,
              18,
              s === 0 ? 1 : 0
            );
          }
        }
      }

      // 2. Synced Impact Rocks: during freefall the real 3D canyon floor & 3D rocks rush up naturally;
      //    only in the final 22% before collision do foreground impact crags loom into the lens to meet the exact impact frame!
      const closeRockT = impacted ? 1.0 : Math.max(0, (fallT - 0.78) / 0.22);
      if (closeRockT > 0.01) {
        const rockRise = impacted ? 0.56 + Math.min(0.14, postT * 0.16) : closeRockT * closeRockT * 0.54;
        const baseRockTop = Math.floor(rows * (1 - rockRise));
        for (let col = 0; col < cols; col++) {
          const nx = (col - cx) / Math.max(1, cols * 0.5);
          // Sculpted jagged spire peaks across the canyon bottom
          const jag =
            Math.abs(Math.sin(col * 0.19 + 0.6)) * 5.2 +
            Math.abs(Math.cos(col * 0.41 - 1.2)) * 3.4 +
            (1 - Math.min(1, Math.abs(nx))) * 3.5;
          const peakRow = Math.max(2, Math.floor(baseRockTop - jag * (0.4 + rockRise * 1.15)));
          for (let row = peakRow; row < rows; row++) {
            const depthR = (row - peakRow) / Math.max(1, rows - peakRow);
            const isCrest = row <= peakRow + 1;
            const isFacet = ((col + row * 2) & 3) === 0;
            const ch = isCrest ? (col % 2 === 0 ? 94 : 47) : isFacet ? 35 : depthR > 0.55 ? 64 : 37; // '^' '/' '#' '@' '%'
            const flashBoost = impacted && postT < 0.28 ? (1 - postT / 0.28) * 110 : 0;
            const fr = Math.min(255, Math.round((isCrest ? 248 : 196 - depthR * 64) + flashBoost));
            const fg = Math.min(255, Math.round((isCrest ? 132 : 84 - depthR * 38) + flashBoost * 0.45));
            const fb = Math.min(255, Math.round((isCrest ? 86 : 58 - depthR * 26) + flashBoost * 0.3));
            const br = Math.round(88 - depthR * 44 + (impacted ? 22 : 0));
            const bg = Math.round(32 - depthR * 18);
            const bb = Math.round(24 - depthR * 12);
            terminal.setCell(col, row, ch, fr, fg, fb, br, bg, bb, isCrest ? 1 : 0);
          }
        }
      }

      // 3. Impact Shatter Shockwave, Flying Rock Shards & Cracked Crimson Death Flash!
      if (impacted) {
        // Initial blinding warm stone-impact flash
        if (postT < 0.18) {
          const flashK = 1 - postT / 0.18;
          for (let r = 0; r < rows; r += 2) {
            for (let c = (r & 2) ? 1 : 0; c < cols; c += 2) {
              const idx = r * cols + c;
              terminal.setCell(
                c,
                r,
                terminal.back.chars[idx] || 42,
                Math.min(255, terminal.back.fgR[idx] + flashK * 190),
                Math.min(255, terminal.back.fgG[idx] + flashK * 120),
                Math.min(255, terminal.back.fgB[idx] + flashK * 80),
                Math.min(255, terminal.back.bgR[idx] + flashK * 175),
                Math.min(255, terminal.back.bgG[idx] + flashK * 62),
                Math.min(255, terminal.back.bgB[idx] + flashK * 42),
                1
              );
            }
          }
        }

        // Radial shattered rock & crimson impact fracture cracks radiating from center-bottom
        const impactY = Math.floor(rows * 0.62);
        const rays = 14;
        const maxLen = Math.hypot(cols * 0.55, rows * 0.6) * Math.min(1, 0.25 + postT * 1.45);
        for (let i = 0; i < rays; i++) {
          const ang = (i / rays) * Math.PI * 2 + 0.17;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang) * 0.56;
          const steps = Math.floor(maxLen * (0.55 + ((i * 37) % 10) * 0.045));
          for (let s = 2; s < steps; s += 2) {
            const jitter = Math.sin(s * 0.7 + i * 2.1) * 0.8;
            const c = Math.round(cx + dx * s + jitter);
            const r = Math.round(impactY + dy * s);
            if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
            const frac = s / Math.max(1, steps);
            const ch = frac < 0.35 ? 42 : Math.abs(dx) > Math.abs(dy) ? 45 : dx * dy > 0 ? 92 : 47; // '*' '-' '\' '/'
            terminal.setCell(
              c,
              r,
              ch,
              255,
              Math.round(218 - frac * 145),
              Math.round(146 - frac * 115),
              Math.round(126 * (1 - frac * 0.55)),
              18,
              18,
              1
            );
          }
        }

        // Flying shattered sandstone rock debris & dust plumes
        for (let i = 0; i < 34; i++) {
          const seed = ((i + 71) * 1597334677) >>> 0;
          const ang = ((seed % 628) / 100);
          const spd = 12 + (seed % 26);
          const dist = postT * spd;
          const dc = Math.round(cx + Math.cos(ang) * dist * 1.45);
          const dr = Math.round(impactY + Math.sin(ang) * dist * 0.72 + postT * postT * 12);
          if (dc < 0 || dc >= cols || dr < 0 || dr >= rows) continue;
          const ch = (seed & 3) === 0 ? 35 : (seed & 3) === 1 ? 42 : (seed & 3) === 2 ? 94 : 111; // '#' '*' '^' 'o'
          terminal.setCell(dc, dr, ch, 252, 168, 108, 72, 24, 18, 1);
        }

        // Darkening blood-crimson death vignette closing in before GameOverModal
        const vig = Math.min(0.88, postT * 0.92);
        for (let r = 0; r < rows; r++) {
          const ny = (r - cy) / Math.max(1, cy);
          for (let c = 0; c < cols; c++) {
            const nx = (c - cx) / Math.max(1, cx);
            const dist = Math.hypot(nx, ny);
            if (dist < 1.05 - vig * 0.65) continue;
            const idx = r * cols + c;
            const k = Math.min(1, (dist - (1.05 - vig * 0.65)) * 1.65) * vig;
            terminal.setCell(
              c,
              r,
              terminal.back.chars[idx],
              terminal.back.fgR[idx] * (1 - k * 0.75) + 190 * k * 0.45,
              terminal.back.fgG[idx] * (1 - k * 0.88),
              terminal.back.fgB[idx] * (1 - k * 0.88),
              terminal.back.bgR[idx] * (1 - k * 0.7) + 92 * k * 0.5,
              terminal.back.bgG[idx] * (1 - k * 0.9),
              terminal.back.bgB[idx] * (1 - k * 0.9),
              terminal.back.bold[idx]
            );
          }
        }
      }

      // Dramatic impact banner
      const label = impacted ? 'SHATTERED ON THE CANYON ROCKS' : 'FALLING INTO THE RED CANYON ABYSS';
      const labelRow = Math.max(2, Math.floor(rows * 0.22));
      const startCol = Math.max(1, Math.floor((cols - label.length) * 0.5));
      for (let i = 0; i < label.length; i++) {
        const c = startCol + i;
        if (c >= 0 && c < cols) {
          terminal.setCell(
            c,
            labelRow,
            label.charCodeAt(i),
            255,
            impacted ? 120 : 226,
            impacted ? 110 : 148,
            48,
            10,
            10,
            1
          );
        }
      }
      return;
    }

    // ------------------------------------------------------------------
    // SANCTUARY STRONG WATER WAVES & DROWNING ANIMATION ('sanctuary-wave-drown')
    // ------------------------------------------------------------------
    const splashT = Math.max(0, Math.min(1, vd.age / Math.max(0.08, vd.impactTime)));
    const submergedT = vd.age >= vd.impactTime
      ? Math.max(0, Math.min(1, (vd.age - vd.impactTime) / Math.max(0.1, vd.duration - vd.impactTime)))
      : 0;

    // 1. Multi-layer violent surging gorge water waves rolling rapidly across the 3D viewport!
    // Wave height rises steadily from bottom until engulfing the entire viewport!
    const fillLevel = vd.age < vd.impactTime
      ? 0.28 + splashT * 0.44
      : Math.min(1.06, 0.72 + submergedT * 0.36);

    for (let col = 0; col < cols; col++) {
      const waveA = Math.sin(col * 0.14 - tSec * 10.5) * 3.8;
      const waveB = Math.cos(col * 0.27 + tSec * 7.8) * 2.4;
      const waveC = Math.sin(col * 0.08 - tSec * 14.2 + 1.4) * 2.8;
      const crestRow = Math.floor(rows * (1 - fillLevel) + waveA + waveB + waveC);

      for (let row = Math.max(0, crestRow); row < rows; row++) {
        const depthBelowCrest = row - crestRow;
        const depthFrac = Math.min(1, depthBelowCrest / Math.max(1, rows * 0.65));
        const isFoamCrest = depthBelowCrest <= 2;
        const swirl = Math.sin(col * 0.22 - tSec * 12.0 + row * 0.55) + Math.cos(col * 0.11 + row * 0.32 + tSec * 8.4);

        let ch = 126; // '~'
        if (isFoamCrest) {
          ch = swirl > 0.4 ? 94 : 126; // '^' '~'
        } else if (swirl > 0.85) {
          ch = 126; // '~' roaring whitecap surge inside the current
        } else if (swirl > 0.1) {
          ch = 61; // '=' strong lateral current
        } else {
          ch = 45; // '-' deep undertow
        }

        // Darken into crushing deep emerald-indigo abyss as drowning completes
        const abyssDark = 1 - submergedT * 0.58;
        const fr = isFoamCrest
          ? Math.round(235 * (0.7 + abyssDark * 0.3))
          : swirl > 0.85
            ? Math.round(186 * abyssDark)
            : Math.round((46 + (1 - depthFrac) * 68) * abyssDark);
        const fg = isFoamCrest
          ? Math.round(252 * (0.72 + abyssDark * 0.28))
          : swirl > 0.85
            ? Math.round(244 * abyssDark)
            : Math.round((152 + (1 - depthFrac) * 86) * abyssDark);
        const fb = isFoamCrest
          ? 255
          : swirl > 0.85
            ? Math.round(252 * abyssDark)
            : Math.round((184 + (1 - depthFrac) * 66) * abyssDark);

        const br = Math.round((isFoamCrest ? 34 : 10 + (1 - depthFrac) * 14) * abyssDark);
        const bg = Math.round((isFoamCrest ? 128 : 54 + (1 - depthFrac) * 62) * abyssDark);
        const bb = Math.round((isFoamCrest ? 156 : 82 + (1 - depthFrac) * 74) * abyssDark);

        terminal.setCell(col, row, ch, fr, fg, fb, br, bg, bb, isFoamCrest || swirl > 0.85 ? 1 : 0);
      }
    }

    // 2. Violent white plunge spray & churning vortex foam streaks flying above the wave crest
    const sprayCount = Math.floor(38 * (1 - submergedT * 0.45));
    for (let i = 0; i < sprayCount; i++) {
      const seed = ((i + 53) * 2654435761) >>> 0;
      const c = Math.floor(((seed % cols) + tSec * (24 + (seed % 18))) % Math.max(1, cols));
      const r = Math.floor(
        rows * (1 - fillLevel) + Math.sin(tSec * 9.5 + i * 1.3) * 5 - (seed % 7)
      );
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      const ch = (seed & 1) === 0 ? 42 : 46; // '*' '.'
      terminal.setCell(c, r, ch, 232, 252, 255, 16, 86, 114, 1);
    }

    // 3. Frantic rising underwater air bubbles escaping as lungs fail
    const bubbleCount = 34;
    for (let i = 0; i < bubbleCount; i++) {
      const seed = ((i + 101) * 1597334677) >>> 0;
      const baseC = (seed % Math.max(1, cols));
      const c = Math.max(0, Math.min(cols - 1, Math.round(baseC + Math.sin(tSec * 6.4 + i * 1.9) * 3.2)));
      const speed = 13 + (seed % 15);
      const r = rows - 1 - (Math.floor(tSec * speed + (seed % rows)) % Math.max(1, rows));
      if (r < 0 || r >= rows) continue;
      const big = (seed & 3) === 0;
      terminal.setCell(c, r, big ? 79 : 111, 224, 252, 255, 8, 56, 84, big ? 1 : 0);
    }

    // 4. Crushing deep-water vignette closing inward as the samurai drowns
    if (totalProg > 0.35) {
      const vig = Math.min(0.92, (totalProg - 0.35) / 0.65);
      for (let r = 0; r < rows; r++) {
        const ny = (r - cy) / Math.max(1, cy);
        for (let c = 0; c < cols; c++) {
          const nx = (c - cx) / Math.max(1, cx);
          const dist = Math.hypot(nx, ny);
          if (dist < 1.0 - vig * 0.72) continue;
          const idx = r * cols + c;
          const k = Math.min(1, (dist - (1.0 - vig * 0.72)) * 1.55) * vig;
          terminal.setCell(
            c,
            r,
            terminal.back.chars[idx],
            terminal.back.fgR[idx] * (1 - k * 0.82),
            terminal.back.fgG[idx] * (1 - k * 0.78),
            terminal.back.fgB[idx] * (1 - k * 0.72),
            terminal.back.bgR[idx] * (1 - k * 0.85) + 4 * k,
            terminal.back.bgG[idx] * (1 - k * 0.82) + 22 * k,
            terminal.back.bgB[idx] * (1 - k * 0.78) + 38 * k,
            terminal.back.bold[idx]
          );
        }
      }
    }

    const waveLabel =
      vd.causeName.toLowerCase().includes('wave') || vd.causeName.toLowerCase().includes('gorge')
        ? 'ENGULFED BY STRONG VALLEY WAVES'
        : 'DROWNED IN THE DEEP VALLEY WATERS';
    const labelRow = Math.max(2, Math.floor(rows * 0.22));
    const startCol = Math.max(1, Math.floor((cols - waveLabel.length) * 0.5));
    for (let i = 0; i < waveLabel.length; i++) {
      const c = startCol + i;
      if (c >= 0 && c < cols) {
        terminal.setCell(c, labelRow, waveLabel.charCodeAt(i), 186, 246, 255, 8, 42, 66, 1);
      }
    }
  }

  /**
   * Dramatic First-Person "Crocodile Jumping Over You With Whole Mouth Open" Attack Effect!
   * Renders giant scaly upper & lower jaws with serrated white fangs, burning amber eyes,
   * crimson gaping maw, and flying water spray sweeping across the screen as the croc leaps over you
   * and snaps its jaws shut!
   */
  private drawCrocodileLeapOverlay(
    terminal: AsciiTerminalBuffer,
    progress: number,
    cols: number,
    rows: number,
    tSec: number
  ): void {
    // Phase 0.0 -> 0.52: Jaws surge wide open over the player's entire field of view
    // Phase 0.52 -> 0.78: Violent CHOMP snap shut across center
    // Phase 0.78 -> 1.00: Recoil & water spray fade out
    let openAmount = 1.0;
    let screenCover = 1.0;
    let chompFlash = 0;

    if (progress < 0.22) {
      const t = progress / 0.22;
      screenCover = 0.45 + t * 0.55;
      openAmount = 0.85 + t * 0.15;
    } else if (progress < 0.54) {
      // Peak wide-open mouth vaulting directly overhead!
      screenCover = 1.0;
      openAmount = 1.0;
    } else if (progress < 0.78) {
      // Jaws slam sharply shut!
      const snapT = (progress - 0.54) / 0.24;
      openAmount = Math.max(0.08, 1.0 - snapT * snapT * 0.92);
      screenCover = 1.0;
      chompFlash = snapT > 0.55 ? 1 - Math.abs(snapT - 0.78) * 3.5 : 0;
    } else {
      const fadeT = (progress - 0.78) / 0.22;
      openAmount = 0.15 + fadeT * 0.55;
      screenCover = Math.max(0, 1 - fadeT);
    }

    if (screenCover <= 0.04) return;

    // Upper jaw hangs down from top; lower jaw surges up from bottom
    // At peak openAmount = 1.0, upper snout reaches ~30% down & lower jaw reaches ~72% down,
    // leaving a terrifying wide-open gaping red-rimmed maw with huge white fangs framing the viewport!
    const upperJawEdgeBase = rows * (0.48 - openAmount * 0.22) * screenCover;
    const lowerJawEdgeBase = rows - rows * (0.48 - openAmount * 0.22) * screenCover;
    const toothLen = Math.max(4, Math.floor(rows * 0.125 * screenCover));
    const numTeeth = 9;

    for (let col = 0; col < cols; col++) {
      const u = col / Math.max(1, cols - 1);
      const dx = Math.abs(u - 0.5) * 2; // 0 at center -> 1 at left/right edges

      // Curved reptilian snout profile: arches slightly higher in center, sweeps down at jaw hinges
      const archOffset = (dx * dx) * rows * 0.16 * screenCover;
      const upperJawY = Math.floor(upperJawEdgeBase + archOffset);
      const lowerJawY = Math.floor(lowerJawEdgeBase - archOffset * 0.85);

      // Serrated triangular tooth profile across width
      const toothCell = ((u * numTeeth) % 1 + 1) % 1;
      const upperToothHeight = Math.floor(toothLen * Math.max(0, 1 - Math.abs(toothCell - 0.5) * 2.55));
      const lowerToothCell = (((u * numTeeth) + 0.5) % 1 + 1) % 1;
      const lowerToothHeight = Math.floor(toothLen * Math.max(0, 1 - Math.abs(lowerToothCell - 0.5) * 2.55));

      for (let row = 0; row < rows; row++) {
        const v = row / Math.max(1, rows - 1);

        // 1. UPPER SCALY JAW & GLOWING EYES LOOMING OVERHEAD
        if (row < upperJawY) {
          const isEye =
            Math.abs(Math.abs(u - 0.5) - 0.24) < 0.048 &&
            Math.abs(v - 0.11) < 0.055;
          const isPupil =
            Math.abs(Math.abs(u - 0.5) - 0.24) < 0.012 &&
            Math.abs(v - 0.11) < 0.046;
          const isGum = row >= upperJawY - 3;

          if (isPupil) {
            terminal.setCell(col, row, 124, 18, 12, 8, 12, 8, 6, 1); // Vertical slit pupil
          } else if (isEye) {
            terminal.setCell(col, row, 64, 255, 224, 52, 212, 128, 18, 1); // Burning amber reptilian eye
          } else if (isGum) {
            terminal.setCell(col, row, 37, 215, 58, 68, 126, 22, 32, 1); // Crimson upper gum rim
          } else {
            const scute = ((Math.floor(col * 0.22) + Math.floor(row * 0.35)) & 1) === 0;
            const ridge = Math.sin(u * 26 + v * 18) > 0.2;
            terminal.setCell(
              col,
              row,
              ridge ? 77 : 35, // 'M' '#' heavy crocodile armor scales
              scute ? 118 : 78,
              scute ? 174 : 126,
              scute ? 74 : 58,
              scute ? 38 : 24,
              scute ? 68 : 46,
              scute ? 32 : 22,
              1
            );
          }
          continue;
        }

        // 2. GIANT RAZOR-WHITE UPPER FANGS HANGING DOWN
        if (row < upperJawY + upperToothHeight && dx < 0.90) {
          const tip = row >= upperJawY + upperToothHeight - 2;
          terminal.setCell(
            col,
            row,
            tip ? 86 : 35, // 'V' razor fang tip
            255,
            252,
            242,
            tip ? 210 : 186,
            tip ? 204 : 176,
            tip ? 188 : 158,
            1
          );
          continue;
        }

        // 3. LOWER SCALY JAW SURGING UP FROM BELOW
        if (row > lowerJawY) {
          const isGum = row <= lowerJawY + 3;
          if (isGum) {
            terminal.setCell(col, row, 37, 218, 62, 72, 128, 24, 34, 1);
          } else {
            const scute = ((Math.floor(col * 0.22) + Math.floor(row * 0.35)) & 1) === 0;
            terminal.setCell(
              col,
              row,
              scute ? 61 : 35,
              scute ? 132 : 84,
              scute ? 182 : 132,
              scute ? 82 : 62,
              scute ? 42 : 26,
              scute ? 72 : 48,
              scute ? 34 : 24,
              1
            );
          }
          continue;
        }

        // 4. GIANT RAZOR-WHITE LOWER FANGS POINTING UPWARD
        if (row > lowerJawY - lowerToothHeight && dx < 0.90) {
          const tip = row <= lowerJawY - lowerToothHeight + 2;
          terminal.setCell(
            col,
            row,
            tip ? 94 : 35, // '^' razor fang tip
            255,
            252,
            242,
            tip ? 210 : 186,
            tip ? 204 : 176,
            tip ? 188 : 158,
            1
          );
          continue;
        }

        // 5. GAPING CRIMSON MAW CORNER HINGES & FLYING RIVER SPRAY AT SCREEN EDGES
        if (dx > 0.72) {
          const hinge = dx > 0.84;
          if (hinge) {
            terminal.setCell(col, row, 37, 198, 42, 52, 108, 18, 26, 1);
          } else if (Math.sin(col * 0.9 + row * 1.1 + tSec * 22) > 0.45) {
            terminal.setCell(col, row, 42, 224, 246, 255, 62, 112, 148, 1);
          }
        } else if (chompFlash > 0.15 && Math.abs(row - rows * 0.5) < 4) {
          // Ferocious crimson-white CHOMP snap shockwave across center
          terminal.setCell(col, row, 42, 255, 220, 210, 215, 38, 42, 1);
        }
      }
    }
  }

  /**
   * Projects luxury Art-Deco Crimson Suspension Bridges in full 3D perspective:
   * twin crimson-and-gold suspension towers with portal arches & glowing beacon spires,
   * sweeping parabolic catenary main suspension cables + cliff backstays,
   * vertical steel suspender hanger cables, and warm brass deck lamps.
   */
  private draw3DCanyonSuspensionBridges(
    terminal: AsciiTerminalBuffer,
    world: ProceduralWorld,
    view: FirstPersonViewState,
    cols: number,
    rows: number,
    horizon: number,
    eyeZ: number,
    elevScale: number,
    dirX: number,
    dirY: number,
    planeX: number,
    planeY: number,
    invDet: number,
    maxDist: number,
    fogR: number,
    fogG: number,
    fogB: number,
    tSec: number
  ): void {
    const projectPoint = (
      wx: number,
      wy: number,
      wz: number
    ): { col: number; row: number; depth: number; fog: number } | null => {
      const rx = wx - view.camX;
      const ry = wy - view.camY;
      const tX = invDet * (dirY * rx - dirX * ry);
      const tY = invDet * (-planeY * rx + planeX * ry);
      if (tY <= 0.35 || tY > maxDist + 8) return null;
      const col = Math.floor(cols * 0.5 * (1 + tX / tY));
      const row = Math.floor(horizon - ((wz - eyeZ) * elevScale) / tY);
      const fog = Math.max(0.08, Math.min(1, 1 - (tY / Math.max(1, maxDist + 6)) * 0.92));
      return { col, row, depth: tY, fog };
    };

    const plot3DCell = (
      col: number,
      row: number,
      depth: number,
      fog: number,
      ch: number,
      fr: number,
      fg: number,
      fb: number,
      br: number,
      bg: number,
      bb: number,
      bold = 1,
      emissive = false
    ) => {
      if (col < 0 || col >= cols || row < 0 || row >= rows) return;
      const idx = row * cols + col;
      if (this.useAlpineCellZ && depth >= this.alpineCellZBuffer[idx] + 0.15) return;
      const f = emissive ? Math.max(0.5, fog) : fog;
      const oFr = fr * f + fogR * (1 - f);
      const oFg = fg * f + fogG * (1 - f);
      const oFb = fb * f + fogB * (1 - f);
      const oBr = br * f + fogR * 0.72 * (1 - f);
      const oBg = bg * f + fogG * 0.72 * (1 - f);
      const oBb = bb * f + fogB * 0.72 * (1 - f);
      terminal.setCell(col, row, ch, oFr, oFg, oFb, oBr, oBg, oBb, bold);
      if (this.useAlpineCellZ && depth < this.alpineCellZBuffer[idx]) {
        this.alpineCellZBuffer[idx] = depth;
      }
    };

    const draw3DSegment = (
      ax: number,
      ay: number,
      az: number,
      bx: number,
      by: number,
      bz: number,
      steps: number,
      ch: number,
      fr: number,
      fg: number,
      fb: number,
      br: number,
      bg: number,
      bb: number,
      thickX = 0,
      emissive = false
    ) => {
      for (let i = 0; i <= steps; i++) {
        const u = i / Math.max(1, steps);
        const pt = projectPoint(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
        if (!pt) continue;
        for (let dx = -thickX; dx <= thickX; dx++) {
          plot3DCell(pt.col + dx, pt.row, pt.depth, pt.fog, ch, fr, fg, fb, br, bg, bb, 1, emissive);
        }
      }
    };

    for (let bi = 0; bi < world.canyonBridges.length; bi++) {
      const b = world.canyonBridges[bi];
      if (Math.hypot(b.centerX - view.camX, b.centerY - view.camY) > maxDist + 14) continue;

      const isEW = b.orientation === 'ew';
      const deckZ = CANYON_RIM_Z;
      const towerH = b.towerHeight;
      const hw = b.halfWidth;
      const pulse = 0.8 + 0.2 * Math.sin(tSec * 3.2 + bi * 1.7);

      // 1. Twin Art-Deco Crimson & Gold Suspension Towers at both bridgeheads
      const towers = [b.towerA, b.towerB];
      for (let ti = 0; ti < towers.length; ti++) {
        const tw = towers[ti];
        const lx = isEW ? tw.x : tw.x - hw;
        const ly = isEW ? tw.y - hw : tw.y;
        const rx = isEW ? tw.x : tw.x + hw;
        const ry = isEW ? tw.y + hw : tw.y;

        // Twin vertical crimson steel piers (thick near, sleek far)
        const distT = Math.hypot(tw.x - view.camX, tw.y - view.camY);
        const pierThick = distT < 11 ? 1 : 0;
        draw3DSegment(lx, ly, deckZ, lx, ly, deckZ + towerH, 28, 72, 238, 74, 62, 118, 22, 22, pierThick);
        draw3DSegment(rx, ry, deckZ, rx, ry, deckZ + towerH, 28, 72, 238, 74, 62, 118, 22, 22, pierThick);

        // Gilded Art-Deco portal arch crossbeam (mid & crown)
        draw3DSegment(lx, ly, deckZ + towerH * 0.56, rx, ry, deckZ + towerH * 0.56, 14, 61, 254, 212, 110, 142, 34, 26);
        draw3DSegment(lx, ly, deckZ + towerH * 0.86, rx, ry, deckZ + towerH * 0.86, 14, 61, 254, 212, 110, 142, 34, 26);

        // Diagonal steel X-truss bracing between upper portal beams
        draw3DSegment(lx, ly, deckZ + towerH * 0.56, rx, ry, deckZ + towerH * 0.86, 12, 47, 224, 96, 78, 92, 22, 20);
        draw3DSegment(rx, ry, deckZ + towerH * 0.56, lx, ly, deckZ + towerH * 0.86, 12, 92, 224, 96, 78, 92, 22, 20);

        // Finial spires & glowing warm brass beacon orbs atop each pier
        for (const [px, py] of [
          [lx, ly],
          [rx, ry],
        ]) {
          draw3DSegment(px, py, deckZ + towerH, px, py, deckZ + towerH + 0.9, 4, 124, 252, 210, 96, 122, 74, 22, 0, true);
          const orbPt = projectPoint(px, py, deckZ + towerH + 1.05);
          if (orbPt) {
            plot3DCell(
              orbPt.col,
              orbPt.row,
              orbPt.depth,
              orbPt.fog,
              42, // '*'
              255,
              Math.round(244 * pulse),
              Math.round(168 * pulse),
              184,
              124,
              28,
              1,
              true
            );
          }
        }
      }

      // 2. Parabolic Catenary Main Suspension Cables, Cliff Backstays, Vertical Suspender Hangers & Brass Lamps
      for (const sideSign of [-1, 1]) {
        const lat = sideSign * hw;
        const aX = isEW ? b.towerA.x : b.towerA.x + lat;
        const aY = isEW ? b.towerA.y + lat : b.towerA.y;
        const bX = isEW ? b.towerB.x : b.towerB.x + lat;
        const bY = isEW ? b.towerB.y + lat : b.towerB.y;
        const ancAX = isEW ? b.start - 1.1 : b.towerA.x + lat;
        const ancAY = isEW ? b.towerA.y + lat : b.start - 1.1;
        const ancBX = isEW ? b.end + 1.1 : b.towerB.x + lat;
        const ancBY = isEW ? b.towerB.y + lat : b.end + 1.1;

        // Cliff anchor backstays sloping from tower tops down to sandstone cliff anchors
        draw3DSegment(ancAX, ancAY, deckZ + 0.25, aX, aY, deckZ + towerH, 12, 47, 248, 122, 92, 114, 24, 22);
        draw3DSegment(bX, bY, deckZ + towerH, ancBX, ancBY, deckZ + 0.25, 12, 92, 248, 122, 92, 114, 24, 22);

        // Parabolic main suspension cable curve between the twin towers
        const cableSegs = 22;
        for (let k = 0; k <= cableSegs; k++) {
          const u = k / cableSegs;
          const wxC = aX + (bX - aX) * u;
          const wyC = aY + (bY - aY) * u;
          const sag = 4 * u * (1 - u);
          const cableZ = deckZ + towerH - sag * (towerH - 1.25);
          const pt = projectPoint(wxC, wyC, cableZ);
          if (pt) {
            plot3DCell(pt.col, pt.row, pt.depth, pt.fog, 61, 255, 192, 108, 148, 30, 26, 1, false);
          }

          // Vertical steel suspender hanger cables dropping to the crimson balustrade + brass deck lamps
          if (k > 0 && k < cableSegs && k % 2 === 0) {
            draw3DSegment(wxC, wyC, deckZ + 0.45, wxC, wyC, cableZ, 8, 124, 248, 212, 152, 74, 26, 22);
            if (k % 4 === 0) {
              const lampPt = projectPoint(wxC, wyC, deckZ + 1.15);
              if (lampPt) {
                plot3DCell(lampPt.col, lampPt.row, lampPt.depth, lampPt.fog, 111, 255, 238, 154, 152, 92, 24, 1, true);
              }
            }
          }
        }
      }
    }
  }
}
