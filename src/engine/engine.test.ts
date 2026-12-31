import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRealmGuidePlan,
  computeGuidewayPathPoints,
  computeRelativeDirectionHint,
} from './guideway';
import {
  WARMUP_STAGE_LABELS,
  computeBridgeDeckY,
  computeBridgeSlope,
  runGamePreloadWarmup,
  sampleCanyonBridgePoint,
  sampleCanyonRiverCenterX,
  warmupProceduralTextures,
  warmupWorldTerrain,
} from './preloadWarmup';
import { isIosDeviceAgent } from '../hooks/useFullscreen';
import { classifyViewportDevice } from '../hooks/useViewportDevice';
import {
  ARCHETYPE_DEATH_STYLES,
  BattleDecalSystem,
  PLAYER_BLOOD_RGB,
  generateEnemyDeathBurst,
  getDeathBurstStyle,
} from './battleEffects';
import {
  ENEMY_VISUAL_SPECS,
  drawCrispCrocodile25D,
  drawCrispEnemy25D,
} from './isometricEntities25d';
import {
  BESTIARY_ENTRIES,
  BESTIARY_ORDER,
  BIOME_LORE_ENTRIES,
  SAMURAI_LEGENDS,
  countUnlockedLegends,
  createInitialCompendiumProgress,
  mergeCompendiumProgress,
} from './compendium';
import {
  MONUMENT_CATALOG,
  MonumentArchitecture,
  buildMonumentInteriorGlowLights,
  computeMonumentSacredGlowColor,
  getRealmCountry,
  isPointInMonumentSanctuary,
  isPointInsideMonumentInterior,
  sample3DMonumentCell,
  sample3DMonumentInteriorCenterpiece,
  sampleMonumentCeilingCell,
  sampleMonumentCompoundTile,
  sampleMonumentFloorCell,
  sampleMonumentInteriorGlowMote,
  sampleMonumentWallTexture,
} from './monuments';
import {
  ATLAS_SIZE,
  AtlasTerrain,
  CANYON_ABYSS_Z,
  CANYON_RIM_Z,
  CANYON_STEP_Z,
  MAX_CACHED_CHUNKS,
  ProceduralWorld,
  RED_CANYON_VALLEYS,
  TOTAL_WORLD_TILES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  isTilePlayerTraversable,
  isTileWalkable,
} from './world';
import {
  CROC_LEAP_DAMAGE,
  collectRiverSpawnCandidates,
  createCrocodile,
  stepCrocodileBehavior,
} from './crocodiles';
import { AsciiTerminalBuffer, sanitizeAsciiCode } from './terminalBuffer';
import { IsometricHybridRenderer } from './isometricRenderer';
import { SamuraiGameEngine } from './gameEngine';
import {
  ELEMENTAL_TRAIL_PROFILES,
  buildWorldSlashTrailGlyphs,
  pickTrailCharCode,
  resolveElementalTrailProfile,
  sampleTrailRgb,
} from './swordTrails';
import { DynamicLightingEngine, getAmbientLight } from './lighting';
import {
  ENEMY_SPECS,
  computeAttackDamage,
  computeEnemyCrowdSeparation,
  computeFightingSkillDamage,
  createEnemy,
  formatRunDuration,
  hasLineOfSight,
  resolveDefeatCause,
  resolveElementalReaction,
  resolvePerfectParry,
  stepEnemyBehavior,
} from './combat';
import {
  JAPANESE_SOUNDSCAPES,
  SOUNDSCAPE_ORDER,
  getNextSoundscapeId,
  resolveJapaneseSoundscape,
} from './soundtrack';
import {
  KeyValueStore,
  loadCompendiumProgress,
  loadDeviceProfile,
  loadFromSlot,
  loadSettings,
  saveCompendiumProgress,
  saveDeviceProfile,
  parseSaveImport,
  saveSettings,
  saveToSlot,
  serializeSaveExport,
} from './storage';
import {
  WolfensteinAsciiRenderer,
  castWallRayDDA,
  is3DPropTile,
  isRaycastWallTile,
  sampleWallTexture,
} from './raycaster3d';
import { getEnemySpriteScale, sampleEnemySpriteCell } from './enemySprites3d';
import { GLYPH_H, GLYPH_TABLE } from './asciiFont';
import {
  MINIMAP_GRID_SIZE,
  angleToCompassDegrees,
  compassDegreesToCardinal,
  computeShrineBearings,
  sampleMinimapSnapshot,
  wrapAngleRad,
} from './navigation';
import {
  FUJI_CENTER_X,
  FUJI_CENTER_Y,
  FUJI_CRATER_RIM_R,
  FUJI_SACRED_TREE_SHRINES,
  FUJI_SPAWN_X,
  FUJI_SPAWN_Y,
  FUJI_STATION_PADS,
  FUJI_SUMMIT_Z,
  SACRED_TREE_VARIANT,
  bushTileKey,
  computeFujiElevation,
  fujiSpiralPoint,
  getFujiAltitudeAtmosphere,
  getFujiTreeSizeTier,
  getFujiTreeWeatherStyle,
  isBushFragile,
  isFujiBridgeAt,
  isFujiRiverAt,
  pickFujiTreeVariant,
  sampleFujiStairway,
} from './fujiWorld';
import {
  CANYON_BIRD_FOLLOW_TARGET_SEC,
  HIDDEN_QUESTS,
  MAZE_REALM_IDS,
  REALMS,
  REALM_ORDER,
  SECRET_REALM_IDS,
  SECRET_TASKS,
  SWORD_ORDER,
  ZEN_REALM_IDS,
  applyShieldMitigation,
  areAllMainRealmsCompleted,
  createInitialArmory,
  createInitialCampaign,
  cycleEquippedSword,
  evaluateRealmCompletion,
  getNextRealmId,
  getPrevRealmId,
  isRealmCompleted,
  isRealmUnlocked,
  unlockQuestReward,
} from './realms';
import {
  FLASHBANG_BLIND_SEC,
  MAZE_PIXEL_H,
  MAZE_PIXEL_W,
  generateMazeLayout,
  isMazeGateOpen,
} from './mazeWorld';
import {
  SKILL_ORDER,
  SPAWN_SAFE_RADIUS,
  arePortalsOpen,
  buildInitialEncounterOffsets,
  isInsideSpawnSafeZone,
  resolveActiveObjective,
  resolveUnlockedSkills,
} from './progression';
import {
  SAKURA_BLOSSOM_RADIUS,
  computeMovementSpeedMultiplier,
  computeSakuraTreeProximity,
  createSeasonState,
  createWeatherState,
  cycleNextSeason,
  cycleNextWeather,
  findNearbySakuraTrees,
  getSeasonConfig,
  getWeatherModifiers,
  hasNearbySakuraTree,
  pickRealmWeather,
  stepSeasonState,
  stepWeatherState,
} from './weather';
import {
  LUMINANCE_ASCII_RAMP,
  applySobelEdgePass,
  computeAtmosphericIsoColor,
  getTileElevationInfo,
  isoDepth,
  isoDepthRad,
  isometricDirectionalInput,
  isometricDirectionalInputRad,
  mapLuminanceToAscii,
  projectIsometric,
  projectIsometricRad,
  projectIsometricRadInto,
  rotateIsoGrid,
  selectSobelEdgeGlyph,
  shortestIsoAngleDelta,
  unprojectIsometricToWorld,
  unprojectIsometricToWorldRad,
  unrotateIsoGrid,
} from './isometric25d';
import {
  ZERO_AMBIENT_MIX,
  computeTargetAmbientMix,
  stepAmbientCrossfade,
} from './ambientAudio';
import {
  applyLayoutPreset,
  clampElementTransform,
  clampRotationSensitivity,
  countCustomLayoutEntries,
  getHudElementStyle,
  sanitizeHudLayout,
} from './hudLayout';
import {
  isFullscreenApiSupported,
  isFullscreenElementActive,
  shouldPauseOnFullscreenExit,
} from '../hooks/useFullscreen';
import { DEFAULT_SETTINGS, EnemyArchetype, SaveGameData, TileType } from './types';
import {
  createCanyonWildlife,
  createFujiWildlife,
  createSanctuaryWildlife,
  sample3DWildlifeCell,
  stepCanyonWildlife,
} from './wildlife';

function createMemoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('procedural world spans 65,536 tiles with open spawn clearing, 5 shrines, and bounded LRU chunk cache', () => {
  assert.equal(TOTAL_WORLD_TILES, 65536);
  assert.equal(WORLD_WIDTH, 256);
  assert.equal(WORLD_HEIGHT, 256);

  const world = new ProceduralWorld(123456);
  assert.equal(world.shrines.length, 5);

  // Verify open 5x5 clearing around spawn so player never spawns trapped in a wall
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      assert.equal(
        world.isWalkable(world.spawnX + dx, world.spawnY + dy),
        true,
        `spawn offset (${dx},${dy}) must be walkable`
      );
    }
  }

  // Stream across entire 256x256 map and confirm LRU chunk cache respects memory cap
  for (let wy = 8; wy < WORLD_HEIGHT; wy += 16) {
    for (let wx = 8; wx < WORLD_WIDTH; wx += 16) {
      world.getTile(wx, wy);
    }
  }
  assert.ok(
    world.getLoadedChunkCount() <= MAX_CACHED_CHUNKS,
    `loaded chunks (${world.getLoadedChunkCount()}) must stay <= ${MAX_CACHED_CHUNKS}`
  );

  // Verify readable 128x128 world atlas generation includes mountain rim, stone roads, and explored mask
  const atlas = world.buildWorldAtlasData();
  assert.equal(atlas.size, ATLAS_SIZE);
  assert.equal(atlas.terrain.length, ATLAS_SIZE * ATLAS_SIZE);
  assert.equal(atlas.terrain[0], AtlasTerrain.MountainRim);
  const spawnAtlasIdx = Math.floor(world.spawnY / 2) * ATLAS_SIZE + Math.floor(world.spawnX / 2);
  assert.equal(atlas.terrain[spawnAtlasIdx], AtlasTerrain.StoneRoad);
  assert.ok(atlas.exploredMask.some((v) => v === 1), 'atlas should reflect explored chunks');
});

test('double-buffered micro-ASCII terminal diffs dirty cells accurately and enforces 7-bit printable ASCII', () => {
  const buf = new AsciiTerminalBuffer();
  buf.resizeForViewport(1440, 900, 'standard');
  assert.ok(buf.cols >= 180 && buf.rows >= 80, 'micro-ASCII grid should pack high character density');
  const scratch = new Uint32Array(buf.cols * buf.rows);

  // First frame invalidates all cells
  buf.clearBack(10, 10, 12);
  buf.setCell(5, 5, 64, 255, 255, 255, 10, 10, 12, 1); // '@'
  const firstDirty = buf.diffAndSwap(scratch);
  assert.equal(firstDirty, buf.cols * buf.rows);

  // Identical second frame produces 0 dirty cells
  const secondDirty = buf.diffAndSwap(scratch);
  assert.equal(secondDirty, 0);

  // Updating 2 cells produces exactly 2 dirty cells
  buf.setCell(6, 5, 47, 100, 240, 210, 10, 10, 12, 1);
  buf.setCell(7, 5, 45, 100, 240, 210, 10, 10, 12, 1);
  const thirdDirty = buf.diffAndSwap(scratch);
  assert.equal(thirdDirty, 2);

  // Non-ASCII character codes are sanitized to space (32)
  assert.equal(sanitizeAsciiCode(64), 64);
  assert.equal(sanitizeAsciiCode(0x3042), 32);
  assert.equal(sanitizeAsciiCode(10), 32);

  // Embedded 5x7 ASCII bitmap font has non-zero glyph pixels for '#' (35) and '@' (64)
  let hashBits = 0;
  for (let r = 0; r < GLYPH_H; r++) hashBits |= GLYPH_TABLE[35 * GLYPH_H + r];
  assert.ok(hashBits > 0, 'bitmap font must contain pixel rows for printable ASCII');
});

test('Wolfenstein 3D DDA raycaster hits walls at exact perpendicular distance and samples layered Edo wall textures', () => {
  // Wall at x = 15 across all y
  const getTile = (wx: number) => (wx === 15 ? TileType.ShrineWall : TileType.Grass);
  const hit = castWallRayDDA(10.5, 10.5, 1, 0, getTile, 24);
  assert.equal(hit.hit, true);
  assert.equal(hit.mapX, 15);
  assert.equal(hit.side, 0);
  assert.ok(Math.abs(hit.perpDist - 4.5) < 0.01, `expected perpDist ~4.5, got ${hit.perpDist}`);

  // Sample Edo castle wall layers (eaves, vermilion beam, shikkui plaster, ishigaki stone base)
  const eaves = sampleWallTexture(TileType.ShrineWall, 0.5, 0.05, 0);
  const beam = sampleWallTexture(TileType.ShrineWall, 0.5, 0.17, 0);
  const plaster = sampleWallTexture(TileType.ShrineWall, 0.2, 0.45, 0);
  const base = sampleWallTexture(TileType.ShrineWall, 0.5, 0.90, 1);
  assert.ok(beam.r > beam.g + 80, 'vermilion beam should be crimson-red');
  assert.ok(plaster.r > 180 && plaster.g > 180, 'shikkui plaster should be bright warm white');
  assert.ok(eaves.ch >= 32 && base.ch >= 32, 'wall texels must output printable ASCII');
});

test('dynamic lighting computes point falloff, day/night tinting, and raycast shadows', () => {
  const noon = getAmbientLight(0.5);
  const midnight = getAmbientLight(0.0);
  assert.ok(noon.r > midnight.r + 0.5, 'midday should be brighter than midnight');

  const engine = new DynamicLightingEngine();
  engine.resize(21, 21);

  const isOpaque = (wx: number, wy: number) => wy === 10 && (wx === 12 || wx === 13);
  engine.compute(
    10.5,
    10.5,
    0.0,
    0,
    [{ x: 10.5, y: 10.5, radius: 10, r: 255, g: 200, b: 150, intensity: 1.2 }],
    'raycast',
    isOpaque
  );

  const centerIdx = 10 * 21 + 10;
  const leftLitIdx = 10 * 21 + 5;
  const rightShadowIdx = 10 * 21 + 15;

  assert.ok(engine.lightR[centerIdx] > 1.0, 'light origin should be strongly illuminated');
  assert.ok(
    engine.lightR[leftLitIdx] > engine.lightR[rightShadowIdx] + 0.15,
    'occluded tile behind double wall should be darker than unobstructed symmetric tile'
  );
});

test('elemental reactions and 4 distinct enemy archetypes behave according to policy', () => {
  const swirl = resolveElementalReaction('hi', 'kaze', 20);
  assert.ok(swirl && swirl.name === 'SWIRL BLAZE');
  const overload = resolveElementalReaction('hi', 'rai', 20);
  assert.ok(overload && overload.name === 'OVERLOAD' && overload.bonusDamage > swirl!.bonusDamage);
  assert.equal(resolveElementalReaction('kaze', 'kaze', 20), null);

  const c1 = computeAttackDamage('kaze', 16, 1, false, false);
  const c3 = computeAttackDamage('kaze', 16, 3, false, false);
  const burst = computeAttackDamage('kaze', 16, 3, false, true);
  assert.ok(c3 > c1 && burst > c3);

  const onmyoji = createEnemy(1, 'onmyoji', 10, 10, 1);
  const ashigaru = createEnemy(2, 'ashigaru', 10, 10, 1);
  const alwaysWalk = () => true;

  stepEnemyBehavior(onmyoji, 13, 10, 0.2, 3, 3, alwaysWalk);
  stepEnemyBehavior(ashigaru, 13, 10, 0.2, 3, 3, alwaysWalk);

  assert.ok(onmyoji.x < 10, 'Onmyoji should retreat/kite away from nearby player');
  assert.ok(ashigaru.x > 10, 'Ashigaru should chase toward player');

  const ronin = createEnemy(3, 'ronin', 10, 10, 1);
  ronin.attackCooldown = 0;
  const blocked = stepEnemyBehavior(ronin, 14, 10, 0.05, 3, 3, alwaysWalk);
  assert.equal(blocked.windupStarted, false);
  const allowed = stepEnemyBehavior(ronin, 14, 10, 0.05, 1, 3, alwaysWalk);
  assert.equal(allowed.windupStarted, true);
  assert.equal(ronin.state, 'windup');
});

test('save slots, settings persistence, and JSON export/import round-trip safely', () => {
  const store = createMemoryStore();
  const customSettings = {
    ...DEFAULT_SETTINGS,
    theme: 'amber-crt' as const,
    lightingQuality: 'fast' as const,
    scanlines: false,
  };
  saveSettings(customSettings, store);
  const loadedSettings = loadSettings(store);
  assert.equal(loadedSettings.theme, 'amber-crt');
  assert.equal(loadedSettings.lightingQuality, 'fast');
  assert.equal(loadedSettings.scanlines, false);

  const sampleSave: SaveGameData = {
    version: 1,
    savedAt: 1700000000000,
    seed: 98765,
    player: {
      x: 132.5,
      y: 120.5,
      hp: 110,
      maxHp: 138,
      stamina: 85,
      maxStamina: 100,
      energy: 60,
      level: 2,
      xp: 35,
      xpToNext: 133,
      stance: 'hi',
      attackPower: 20,
    },
    world: {
      timeOfDay: 0.45,
      attunedShrineIds: [0, 1],
      openedChestIds: [2, 5],
      exploredChunks: [135, 136],
    },
    stats: {
      score: 1450,
      bestScore: 1450,
      enemiesDefeated: 8,
      reactionsTriggered: 3,
      playTime: 94,
    },
  };

  assert.equal(saveToSlot(1, sampleSave, store), true);
  const loaded = loadFromSlot(1, store);
  assert.ok(loaded);
  assert.equal(loaded.seed, 98765);
  assert.equal(loaded.player.stance, 'hi');
  assert.deepEqual(loaded.world.attunedShrineIds, [0, 1]);

  const exported = serializeSaveExport(loaded);
  const imported = parseSaveImport(exported);
  assert.ok(imported);
  assert.equal(imported.stats.score, 1450);
  assert.equal(parseSaveImport('{"invalid":true}'), null);
});

test('compass headings, shrine bearings, and local minimap snapshots compute accurately', () => {
  // Engine yaw: -PI/2 = North (0°), 0 = East (90°), +PI/2 = South (180°), PI = West (270°)
  assert.equal(Math.round(angleToCompassDegrees(-Math.PI / 2)), 0);
  assert.equal(compassDegreesToCardinal(angleToCompassDegrees(-Math.PI / 2)), 'N');
  assert.equal(Math.round(angleToCompassDegrees(0)), 90);
  assert.equal(compassDegreesToCardinal(angleToCompassDegrees(0)), 'E');
  assert.equal(Math.round(angleToCompassDegrees(Math.PI / 2)), 180);
  assert.equal(compassDegreesToCardinal(angleToCompassDegrees(Math.PI / 2)), 'S');
  assert.equal(Math.round(angleToCompassDegrees(Math.PI)), 270);
  assert.equal(compassDegreesToCardinal(angleToCompassDegrees(Math.PI)), 'W');

  assert.ok(Math.abs(wrapAngleRad(Math.PI * 3) + Math.PI) < 1e-6);

  const shrines = [
    { id: 0, x: 10, y: 0, biome: 0 as const, name: 'North Shrine', attuned: false },
    { id: 1, x: 20, y: 10, biome: 1 as const, name: 'East Shrine', attuned: true },
  ];
  // Player at (10.5, 10.5) facing North (-PI/2): North Shrine should be dead ahead (0 rad), East Shrine +90° right (+PI/2)
  const bearings = computeShrineBearings(10.5, 10.5, -Math.PI / 2, shrines);
  assert.equal(bearings.length, 2);
  assert.ok(Math.abs(bearings[0].relativeAngle) < 0.01);
  assert.equal(bearings[0].label, '!');
  assert.ok(Math.abs(bearings[1].relativeAngle - Math.PI / 2) < 0.01);
  assert.equal(bearings[1].label, 'T');

  // Minimap samples 23x23 tiles around player plus nearby shrines and active enemies
  const enemy = createEnemy(1, 'ashigaru', 13.5, 10.5, 1);
  const deadEnemy = createEnemy(2, 'ronin', 11.5, 10.5, 1);
  deadEnemy.state = 'dying';
  const getTile = (wx: number, wy: number) =>
    wx === 12 && wy === 10 ? TileType.ShrineWall : TileType.Grass;

  const snap = sampleMinimapSnapshot(10.25, 10.75, 0, getTile, shrines, [enemy, deadEnemy]);
  assert.equal(snap.size, MINIMAP_GRID_SIZE);
  assert.equal(snap.tiles.length, MINIMAP_GRID_SIZE * MINIMAP_GRID_SIZE);
  assert.equal(snap.subX, 0.25);
  assert.equal(snap.subY, 0.75);
  // Tile (12, 10) is at col = 11 + 2 = 13, row = 11
  assert.equal(snap.tiles[11 * MINIMAP_GRID_SIZE + 13], TileType.ShrineWall);
  // Active enemy + 2 shrines within radius 11 should be included; dying enemy excluded
  assert.equal(snap.blips.filter((b) => b.kind === 'enemy').length, 1);
  assert.equal(snap.blips.filter((b) => b.kind === 'shrine-unattuned').length, 1);
  assert.equal(snap.blips.filter((b) => b.kind === 'shrine-attuned').length, 1);
});

test('rivers are traversable by the player and teeming crocodiles telegraph, leap, bite, and can be dodged', () => {
  // Players can wade into Water while land enemies stay out of rivers
  assert.equal(isTilePlayerTraversable(TileType.Water), true);
  assert.equal(isTileWalkable(TileType.Water), false);

  // River spawn scanner populates dense water tiles with spacing
  const isRiverBand = (wx: number) => wx >= 18 && wx <= 24;
  const getTile = (wx: number) => (isRiverBand(wx) ? TileType.Water : TileType.Grass);
  const candidates = collectRiverSpawnCandidates(20, 20, 2, 12, getTile, [], 2.3);
  assert.ok(candidates.length >= 6, 'river stretch should yield many crocodile spawn points');

  // Crocodile stalks, telegraphs, launches an airborne leap, and bites an un-dodging player in water
  const croc = createCrocodile(1, 20.0, 20.0, 0);
  croc.cooldown = 0;
  const isWater = (wx: number) => isRiverBand(Math.floor(wx));

  const ev1 = stepCrocodileBehavior(croc, 23.0, 20.0, true, false, 0.05, isWater);
  assert.equal(ev1.telegraphStarted, true);
  assert.equal(croc.state, 'submerge_telegraph');

  let launched = false;
  let totalBite = 0;
  for (let i = 0; i < 30; i++) {
    const ev = stepCrocodileBehavior(croc, 23.0, 20.0, true, false, 0.05, isWater);
    if (ev.leapLaunched) launched = true;
    totalBite += ev.biteDamage;
  }
  assert.equal(launched, true, 'crocodile must launch airborne leap after telegraph');
  assert.equal(totalBite, CROC_LEAP_DAMAGE, 'stationary player in water should take heavy bite damage');

  // Sidestepping/dashing out of the lunge trajectory dodges the leap completely (0 damage)
  const croc2 = createCrocodile(2, 20.0, 20.0, 0);
  croc2.cooldown = 0;
  stepCrocodileBehavior(croc2, 23.0, 20.0, true, false, 0.05, isWater);
  let dodgedBite = 0;
  for (let i = 0; i < 30; i++) {
    // Player dashes sideways to y = 24.5 as soon as leap triggers
    const py = croc2.state === 'leap' ? 24.5 : 20.0;
    const ev = stepCrocodileBehavior(croc2, 23.0, py, true, false, 0.05, isWater);
    dodgedBite += ev.biteDamage;
  }
  assert.equal(dodgedBite, 0, 'sidestepping out of crocodile leap trajectory should avoid bite damage');
});

test('dynamic weather system modifies ambient lighting, visibility range, and cycles weather cleanly', () => {
  const clearMods = getWeatherModifiers('clear', 1);
  const rainMods = getWeatherModifiers('rain', 1);
  const snowMods = getWeatherModifiers('snow', 1);
  const fogMods = getWeatherModifiers('fog', 1);

  assert.equal(clearMods.visibilityScale, 1);
  assert.ok(rainMods.visibilityScale < clearMods.visibilityScale, 'rain should reduce visibility');
  assert.ok(snowMods.visibilityScale < clearMods.visibilityScale, 'snow should reduce visibility');
  assert.ok(fogMods.visibilityScale < rainMods.visibilityScale, 'dense fog should reduce visibility the most');

  const clearNoon = getAmbientLight(0.5, 'clear', 0, 0);
  const rainNoon = getAmbientLight(0.5, 'rain', 1, 0);
  const lightningNoon = getAmbientLight(0.5, 'rain', 1, 0.9);
  assert.ok(rainNoon.r < clearNoon.r - 0.15, 'storm rain should darken ambient lighting');
  assert.ok(lightningNoon.b > rainNoon.b + 0.3, 'lightning flash should spike ambient light');

  assert.equal(cycleNextWeather('clear'), 'rain');
  assert.equal(cycleNextWeather('rain'), 'snow');
  assert.equal(cycleNextWeather('snow'), 'fog');
  assert.equal(cycleNextWeather('fog'), 'clear');

  const ws = createWeatherState('clear');
  ws.timer = 0.05;
  stepWeatherState(ws, 0.1, ['rain', 'snow'], () => 0.1);
  assert.equal(ws.current, 'rain');
});

test('multi-realm maps spawn 2 dimensional portals, hidden relic altars, toggleable swords, and Ward Shield mitigation', () => {
  for (const realmId of REALM_ORDER) {
    const w = new ProceduralWorld(20260417, realmId);
    assert.equal(w.realmId, realmId);
    if (realmId === 'red-canyon') {
      // Red Canyon has no special places/relics and keeps a single quiet return portal + 7 checkpoints
      assert.equal(w.portals.length, 1, 'red-canyon must expose 1 quiet return portal');
      assert.equal(w.relicAltars.length, 0, 'red-canyon must have 0 relic altars / special places');
      assert.equal(w.monuments.length, 0, 'red-canyon must have 0 monuments / special places');
      assert.ok(w.shrines.length >= 6, 'red-canyon must include canyon checkpoints');
      continue;
    }
    assert.equal(w.portals.length, 2, `${realmId} must expose 2 portals to the other realms`);
    for (const p of w.portals) {
      assert.notEqual(p.targetRealm, realmId);
      assert.equal(w.getTile(p.x, p.y), TileType.Portal);
    }
    assert.ok(w.relicAltars.length >= 1, `${realmId} must contain at least 1 hidden quest relic altar`);
    for (const r of w.relicAltars) {
      assert.equal(w.getTile(r.x, r.y), TileType.RelicAltar);
    }
  }

  // Hidden quest unlocks, sword toggling, and Ward Shield -45% damage mitigation
  const armory = createInitialArmory();
  assert.deepEqual(armory.unlockedSwords, ['iron']);
  assert.equal(applyShieldMitigation(40, armory).finalDamage, 40);

  const flameUnlock = unlockQuestReward(armory, 'quest-flame-sword');
  assert.equal(flameUnlock.newlyCompleted, true);
  assert.equal(armory.equippedSword, 'flame');

  unlockQuestReward(armory, 'quest-ice-sword');
  unlockQuestReward(armory, 'quest-mythic-sword');
  assert.equal(armory.equippedSword, 'mythic');
  assert.equal(cycleEquippedSword(armory), 'iron');
  assert.equal(cycleEquippedSword(armory), 'flame');
  assert.equal(cycleEquippedSword(armory), 'ice');
  assert.equal(cycleEquippedSword(armory), 'mythic');

  const shieldUnlock = unlockQuestReward(armory, 'quest-shogun-shield');
  assert.equal(shieldUnlock.newlyCompleted, true);
  assert.equal(armory.shieldUnlocked, true);
  assert.equal(armory.shieldActive, true);

  const mitigated = applyShieldMitigation(40, armory);
  assert.equal(mitigated.blocked, true);
  assert.equal(mitigated.finalDamage, 22);

  // Toggling shield OFF disables mitigation cleanly
  armory.shieldActive = false;
  assert.equal(applyShieldMitigation(40, armory).blocked, false);
  assert.equal(applyShieldMitigation(40, armory).finalDamage, 40);
});

test('12-realm campaign unlocks sequentially upon completing map shrines and quests/kills, with Surya blade & save persistence', () => {
  assert.equal(REALM_ORDER.length, 12, 'campaign must include 12 distinct realms including Himavat Alpine Peaks & Red Canyon Abyss');
  assert.equal(SWORD_ORDER.length, 5, 'arsenal must include 5 toggleable swords including Surya');
  assert.equal(HIDDEN_QUESTS.length, 12, 'all 12 realm hidden quests must be defined');

  // Verify required thematic realms exist
  assert.equal(REALMS['haunted-village'].visualTheme, 'haunted');
  assert.equal(REALMS['abandoned-ruins'].visualTheme, 'ruins');
  assert.equal(REALMS['crimson-sea'].visualTheme, 'sea');
  assert.equal(REALMS['swarna-mandir'].visualTheme, 'india-temple');
  assert.equal(REALMS['kailash-dham'].visualTheme, 'india-divine');
  assert.equal(REALMS['himavat-peaks'].visualTheme, 'alpine');
  assert.equal(REALMS['red-canyon'].visualTheme, 'canyon');
  assert.equal(getNextRealmId('sakura-edo'), 'frost-peaks');
  assert.equal(getPrevRealmId('sakura-edo'), null);
  assert.equal(getNextRealmId('takamagahara'), 'himavat-peaks');
  assert.equal(getNextRealmId('himavat-peaks'), 'red-canyon');
  assert.equal(getNextRealmId('red-canyon'), null);

  const campaign = createInitialCampaign();
  const armory = createInitialArmory();

  assert.equal(isRealmUnlocked(campaign, 'sakura-edo'), true);
  assert.equal(isRealmUnlocked(campaign, 'himavat-peaks'), true);
  assert.equal(isRealmUnlocked(campaign, 'red-canyon'), true);
  assert.equal(isRealmUnlocked(campaign, 'frost-peaks'), false);
  assert.equal(isRealmUnlocked(campaign, 'swarna-mandir'), false);

  // Insufficient shrines must not unlock next realm
  const partial = evaluateRealmCompletion(campaign, armory, 'sakura-edo', 1, 10);
  assert.equal(partial.newlyCompleted, false);
  assert.equal(partial.unlockedNextRealm, null);
  assert.equal(isRealmUnlocked(campaign, 'frost-peaks'), false);

  // Attuning only 2 shrines on Sakura Edo Valley is no longer enough (all 5 shrines required)
  unlockQuestReward(armory, REALMS['sakura-edo'].realmQuestId!);
  const stillOpen = evaluateRealmCompletion(campaign, armory, 'sakura-edo', 2, 0);
  assert.equal(stillOpen.newlyCompleted, false);

  // Meeting all 5 required shrines + claiming the realm quest completes Realm 1 & unlocks Realm 2
  const completed1 = evaluateRealmCompletion(campaign, armory, 'sakura-edo', 5, 0);
  assert.equal(completed1.newlyCompleted, true);
  assert.equal(completed1.unlockedNextRealm, 'frost-peaks');
  assert.equal(isRealmCompleted(campaign, 'sakura-edo'), true);
  assert.equal(isRealmUnlocked(campaign, 'frost-peaks'), true);
  assert.equal(isRealmUnlocked(campaign, 'haunted-village'), false);

  // Completing Realm 2 by shrines + kills unlocks Realm 3
  const completed2 = evaluateRealmCompletion(campaign, armory, 'frost-peaks', 2, 5);
  assert.equal(completed2.newlyCompleted, true);
  assert.equal(completed2.unlockedNextRealm, 'haunted-village');
  assert.equal(isRealmUnlocked(campaign, 'haunted-village'), true);

  // Unlocking Surya Divine Blade in Swarna Mandir adds it to sword cycle
  const suryaRes = unlockQuestReward(armory, 'quest-surya-blade');
  assert.equal(suryaRes.newlyCompleted, true);
  assert.equal(armory.equippedSword, 'surya');
  assert.ok(armory.unlockedSwords.includes('surya'));

  // Campaign + 5-sword armory round-trip cleanly through save export/import
  const save: SaveGameData = {
    version: 1,
    savedAt: 1700000001000,
    seed: 555111,
    armory,
    campaign,
    player: {
      x: 128.5,
      y: 128.5,
      hp: 120,
      maxHp: 140,
      stamina: 95,
      maxStamina: 100,
      energy: 50,
      level: 4,
      xp: 12,
      xpToNext: 250,
      stance: 'hi',
      attackPower: 28,
    },
    world: {
      timeOfDay: 0.7,
      attunedShrineIds: [0, 1],
      openedChestIds: [1],
      exploredChunks: [136],
      realmId: 'swarna-mandir',
      weather: 'clear',
    },
    stats: {
      score: 4200,
      bestScore: 4200,
      enemiesDefeated: 19,
      reactionsTriggered: 6,
      playTime: 240,
    },
  };
  const parsed = parseSaveImport(serializeSaveExport(save));
  assert.ok(parsed);
  assert.equal(parsed.world.realmId, 'swarna-mandir');
  assert.equal(parsed.armory?.equippedSword, 'surya');
  assert.deepEqual(parsed.campaign?.unlockedRealms, ['sakura-edo', 'himavat-peaks', 'red-canyon', 'fuji-forest', 'kuroi-labyrinth', 'frost-peaks', 'haunted-village']);
  assert.deepEqual(parsed.campaign?.completedRealms, ['sakura-edo', 'frost-peaks']);
});

test('all 20 Japanese folklore yokai, Indian sacred animals & Alpine titans simulate cleanly and render 3D ASCII sprites', () => {
  const archetypes = Object.keys(ENEMY_SPECS) as EnemyArchetype[];
  assert.equal(archetypes.length, 21, 'expected 21 enemy archetypes (13 Japanese folklore + 5 Indian sacred animals + Yeti, Bigfoot & Labyrinth Warden)');

  const alwaysWalk = () => true;
  for (let i = 0; i < archetypes.length; i++) {
    const kind = archetypes[i];
    const enemy = createEnemy(i + 1, kind, 20, 20, 1.5);
    assert.ok(enemy.maxHp > 0 && enemy.attackDamage > 0, `${kind} must have valid stats`);

    // Step behavior across idle/pursue/windup without throwing
    enemy.attackCooldown = 0;
    stepEnemyBehavior(enemy, 24, 20, 0.1, 0, 3, alwaysWalk);
    assert.ok(Number.isFinite(enemy.x) && Number.isFinite(enemy.y), `${kind} coordinates must remain finite`);

    // Verify 3D sprite sampler produces visible ASCII cells and valid scale
    const scale = getEnemySpriteScale(kind);
    assert.ok(scale.heightScale >= 0.8 && scale.widthScale >= 0.7, `${kind} sprite scale must be valid`);
    let hitCells = 0;
    for (let vy = 0; vy < 20; vy++) {
      for (let ux = 0; ux < 20; ux++) {
        const cell = sampleEnemySpriteCell(kind, (ux + 0.5) / 20, (vy + 0.5) / 20, 1.25);
        if (cell.hit) {
          hitCells++;
          assert.ok(cell.ch >= 32 && cell.ch <= 126, `${kind} sprite cell must be printable 7-bit ASCII`);
        }
      }
    }
    assert.ok(hitCells >= 25, `${kind} 3D sprite must have substantial silhouette density (got ${hitCells})`);
  }

  // Verify Indian temple & sea wall themes output distinct printable ASCII wall texels
  const indiaWall = sampleWallTexture(TileType.ShrineWall, 0.5, 0.45, 0, 'india-temple');
  const seaWall = sampleWallTexture(TileType.ShrineWall, 0.5, 0.45, 0, 'sea');
  assert.ok(indiaWall.r > 180 && indiaWall.g > 120, 'Indian temple sandstone should be warm golden-ochre');
  assert.ok(seaWall.ch >= 32 && indiaWall.ch >= 32, 'themed wall texels must output printable ASCII');
});

test('new samurai fighting skills compute damage scaling and Perfect Parry negates damage & primes Riposte', () => {
  const cyclone = computeFightingSkillDamage('cyclone', 'kaze', 22, 1.54);
  const wave = computeFightingSkillDamage('blade-wave', 'hi', 22, 1.54);
  const plunge = computeFightingSkillDamage('sky-plunge', 'rai', 22, 1.54);
  const riposte = computeFightingSkillDamage('riposte', 'kaze', 22, 1.54);

  assert.ok(cyclone > 50, '360° Cyclone damage should scale with sword & attack power');
  assert.ok(wave > cyclone, 'Iaijutsu Blade Wave should hit harder than Cyclone');
  assert.ok(plunge > cyclone, 'Sky Plunge Slam should hit harder than Cyclone');
  assert.ok(riposte > cyclone, 'Riposte counter-slash should exceed Cyclone multiplier');

  const parried = resolvePerfectParry(0.32, 42);
  assert.equal(parried.parried, true);
  assert.equal(parried.finalDamage, 0);
  assert.equal(parried.kiGain, 25);
  assert.equal(parried.staminaGain, 22);
  assert.ok(parried.riposteDuration >= 3.0);

  const missed = resolvePerfectParry(0, 42);
  assert.equal(missed.parried, false);
  assert.equal(missed.finalDamage, 42);
  assert.equal(missed.kiGain, 0);
  assert.equal(missed.riposteDuration, 0);
});

test('Final Stats run duration formatting and defeat cause attribution work for enemies, hazards, and victories', () => {
  assert.equal(formatRunDuration(0), '0:00');
  assert.equal(formatRunDuration(65), '1:05');
  assert.equal(formatRunDuration(278), '4:38');
  assert.equal(formatRunDuration(3725), '1:02:05');
  assert.equal(formatRunDuration(-12), '0:00');

  const enemyCause = resolveDefeatCause(false, {
    kind: 'enemy',
    name: 'Royal Bengal Tiger',
    detail: 'Lethal Strike',
    archetype: 'bengal-tiger',
  });
  assert.deepEqual(enemyCause, {
    kind: 'enemy',
    name: 'Royal Bengal Tiger',
    detail: 'Lethal Strike',
    archetype: 'bengal-tiger',
  });

  const hazardCause = resolveDefeatCause(false, {
    kind: 'hazard',
    name: 'Kamo River Crocodile',
    detail: 'Leaping Ambush Jaws',
  });
  assert.equal(hazardCause?.kind, 'hazard');
  assert.equal(hazardCause?.name, 'Kamo River Crocodile');

  const fallback = resolveDefeatCause(false, null);
  assert.equal(fallback?.kind, 'unknown');
  assert.equal(fallback?.name, 'Cursed Forces');

  // Victory clears defeat cause
  assert.equal(
    resolveDefeatCause(true, {
      kind: 'hazard',
      name: 'Volcanic Lava Rift',
      detail: 'Molten Caldera Burn',
    }),
    null
  );
});

test('isometric 2.5D projection, inverse unprojection, and screen-aligned directional input are exact', () => {
  // Exact axonometric projection: iso_x = (dx - dy) * tileW + cx, iso_y = (dx + dy) * tileH - dz * hScale + cy
  const proj = projectIsometric(13, 9, 1.5, 10, 10, 0.5, 32, 16, 24, 640, 360);
  // dx = 3, dy = -1, dz = 1.0 -> iso_x = 4 * 32 + 640 = 768, iso_y = 2 * 16 - 1 * 24 + 360 = 368
  assert.equal(proj.x, 768);
  assert.equal(proj.y, 368);
  assert.equal(proj.depth, 22);

  // Round-trip unprojection recovers exact world (x, y) at given elevation planeZ
  const unproj = unprojectIsometricToWorld(proj.x, proj.y, 1.5, 10, 10, 0.5, 32, 16, 24, 640, 360);
  assert.ok(Math.abs(unproj.worldX - 13) < 1e-6);
  assert.ok(Math.abs(unproj.worldY - 9) < 1e-6);

  // Screen-aligned directional movement maps Up -> (-1,-1), Down -> (+1,+1), Right -> (+1,-1), Left -> (-1,+1)
  const up = isometricDirectionalInput(0, -1);
  assert.ok(up.dx < -0.7 && up.dy < -0.7, 'screen Up should move along (-x, -y) diagonal');
  const right = isometricDirectionalInput(1, 0);
  assert.ok(right.dx > 0.7 && right.dy < -0.7, 'screen Right should move along (+x, -y) diagonal');
  const idle = isometricDirectionalInput(0, 0);
  assert.deepEqual(idle, { dx: 0, dy: 0 });
});

test('isometric multi-tiered elevation, luminance ASCII ramp, atmospheric shading, and 3x3 Sobel edge pass work accurately', () => {
  // Multi-tiered elevation hierarchy: Water < Grass < StoneRoad < Stairs (perimeter StoneFloor) < Interior StoneFloor < ShrineWall
  const courtyardTile = (x: number, y: number) =>
    x >= 10 && x <= 14 && y >= 10 && y <= 14 ? TileType.StoneFloor : TileType.Grass;

  const waterE = getTileElevationInfo(TileType.Water, 5, 5, courtyardTile);
  const grassE = getTileElevationInfo(TileType.Grass, 5, 5, courtyardTile);
  const roadE = getTileElevationInfo(TileType.StoneRoad, 5, 5, courtyardTile);
  const stairE = getTileElevationInfo(TileType.StoneFloor, 10, 12, courtyardTile);
  const ledgeE = getTileElevationInfo(TileType.StoneFloor, 12, 12, courtyardTile);
  const wallE = getTileElevationInfo(TileType.ShrineWall, 5, 5, courtyardTile);

  assert.ok(waterE.groundZ < grassE.groundZ, 'water should be recessed below ground');
  assert.ok(roadE.groundZ > grassE.groundZ, 'stone road should be slightly raised above grass');
  assert.equal(stairE.isStair, true, 'perimeter StoneFloor adjacent to lower ground should form steps');
  assert.ok(stairE.groundZ > roadE.groundZ && stairE.groundZ < ledgeE.groundZ, 'stairs sit between ground and raised ledge');
  assert.ok(wallE.topZ > ledgeE.topZ + 1.0 && wallE.isWall, 'full-height walls rise well above raised ledges');

  // 70-char luminance ramp maps 0 -> ' ' and 1 -> '$'
  assert.equal(LUMINANCE_ASCII_RAMP.length, 70);
  assert.equal(mapLuminanceToAscii(0), 32); // ' '
  assert.equal(mapLuminanceToAscii(1), 36); // '$'
  const mid = mapLuminanceToAscii(0.5);
  assert.ok(mid >= 33 && mid <= 126, 'mid luminance should map to printable ASCII');

  // Atmospheric deep teal shadows vs ice-blue/amber highlights
  const shadowCol = computeAtmosphericIsoColor(140, 150, 160, 0.25, 0.35, 0, 0, 0, 0.75);
  const litCol = computeAtmosphericIsoColor(140, 150, 160, 1.1, 1.0, 0.65, 0.48, 0.18, 1.0);
  assert.ok(shadowCol.fb >= shadowCol.fr, 'deep shadow should retain cool teal/cyan cast');
  assert.ok(litCol.fr + litCol.fg + litCol.fb > shadowCol.fr + shadowCol.fg + shadowCol.fb + 120);

  // Sobel edge glyph classifier selects architectural line glyphs (|, /, \, _, =)
  assert.equal(selectSobelEdgeGlyph(0.8, 0.0, 0.25), 124); // '|'
  assert.equal(selectSobelEdgeGlyph(0.0, 0.4, 0.25), 95); // '_'
  assert.equal(selectSobelEdgeGlyph(0.0, 0.8, 0.25), 61); // '='
  assert.equal(selectSobelEdgeGlyph(0.6, 0.6, 0.25), 47); // '/'
  assert.equal(selectSobelEdgeGlyph(0.6, -0.6, 0.25), 92); // '\'
  assert.equal(selectSobelEdgeGlyph(0.05, 0.05, 0.25), 0);

  // Full 3x3 Sobel pass detects wall edge discontinuity inside AsciiTerminalBuffer
  const term = new AsciiTerminalBuffer();
  term.resizeForViewport(320, 240, 'standard');
  const cols = term.cols;
  const rows = term.rows;
  const hBuf = new Float32Array(cols * rows);
  const fBuf = new Uint8Array(cols * rows);
  term.clearBack(8, 18, 24);
  for (let r = 4; r < 14; r++) {
    for (let c = 4; c < 14; c++) {
      term.setCell(c, r, 46, 90, 140, 160, 8, 18, 24, 0);
      if (c >= 9) {
        hBuf[r * cols + c] = 2.0;
        fBuf[r * cols + c] = 2;
      }
    }
  }
  applySobelEdgePass(term, hBuf, fBuf, cols, rows);
  const boundaryChar = term.back.chars[9 * cols + 9];
  assert.equal(boundaryChar, 124, 'vertical height step should receive "|" architectural edge glyph');
});

test('dynamic ambient audio computes weather & biome soundscape mixes and cross-fades smoothly on transitions', () => {
  // Clear twilight in Bamboo Highlands: rich forest crickets, gentle mountain breeze, zero rain
  const clearBamboo = computeTargetAmbientMix('clear', 0, 1, 0.78, false);
  assert.equal(clearBamboo.rain, 0);
  assert.ok(clearBamboo.crickets >= 0.65, 'twilight bamboo forest should have active cricket chorus');
  assert.ok(clearBamboo.wind >= 0.3, 'highlands should have noticeable breeze');

  // Volcanic Ash Oni Caldera: zero crickets, stronger wind
  const ashCaldera = computeTargetAmbientMix('clear', 0, 4, 0.78, false);
  assert.equal(ashCaldera.crickets, 0, 'volcanic caldera should have no forest crickets');
  assert.ok(ashCaldera.wind > clearBamboo.wind, 'volcanic caldera should have stronger wind');

  // Heavy rain storm: high rain channel, boosted wind, strongly dampened crickets
  const rainStorm = computeTargetAmbientMix('rain', 1.0, 1, 0.78, false);
  assert.ok(rainStorm.rain >= 0.9, 'full rain intensity should drive rain channel near max');
  assert.ok(rainStorm.wind > clearBamboo.wind + 0.25, 'rain storm should strengthen wind');
  assert.ok(rainStorm.crickets < clearBamboo.crickets * 0.25, 'rain should dampen forest crickets');

  // Blizzard snow: zero rain, strongest howling wind, crickets silenced
  const snowStorm = computeTargetAmbientMix('snow', 1.0, 1, 0.78, false);
  assert.equal(snowStorm.rain, 0);
  assert.ok(snowStorm.wind > rainStorm.wind, 'blizzard should have stronger wind than rain');
  assert.ok(snowStorm.crickets < 0.08, 'blizzard should silence crickets');

  // Cross-fade transitions smoothly over multiple steps without sudden jumps
  let mix = { ...ZERO_AMBIENT_MIX };
  mix = stepAmbientCrossfade(mix, clearBamboo, 0.25, 2.0);
  assert.ok(mix.crickets > 0 && mix.crickets < clearBamboo.crickets, 'first cross-fade step should move partway');

  // Transition from clearBamboo -> rainStorm
  let transitioning = { ...clearBamboo };
  const mid = stepAmbientCrossfade(transitioning, rainStorm, 0.5, 2.0);
  assert.ok(mid.rain > 0.25 && mid.rain < 0.85, 'rain should fade in smoothly during transition');
  assert.ok(mid.crickets < clearBamboo.crickets && mid.crickets > rainStorm.crickets, 'crickets should fade out smoothly');

  // After sufficient duration, cross-fade converges cleanly to target
  for (let i = 0; i < 40; i++) {
    transitioning = stepAmbientCrossfade(transitioning, rainStorm, 0.2, 2.0);
  }
  assert.equal(transitioning.rain, rainStorm.rain);
  assert.equal(transitioning.wind, rainStorm.wind);
  assert.equal(transitioning.crickets, rainStorm.crickets);

  // Bloom setting defaults to true and round-trips through settings storage
  const store = createMemoryStore();
  assert.equal(loadSettings(store).bloom, true);
  saveSettings({ ...DEFAULT_SETTINGS, bloom: false }, store);
  assert.equal(loadSettings(store).bloom, false);
});

test('enemies cannot start or land melee, AoE slam, charge, or ranged attacks through walls even when player hugs the wall', () => {
  // Solid vertical wall along tile column x = 10
  const wallAt10 = (tx: number) => tx === 10;
  const walkableOutside10 = (wx: number) => Math.floor(wx) !== 10;

  // Player pressed right against east face of wall (x = 11.01), enemy pressed against west face (x = 9.99)
  assert.equal(hasLineOfSight(9.99, 10.5, 11.01, 10.5, wallAt10), false);
  assert.equal(hasLineOfSight(9.5, 10.5, 9.9, 10.5, wallAt10), true);

  // Diagonal corner pinch between two adjacent walls at (10, 9) and (9, 10) must also block LoS
  const cornerWalls = (tx: number, ty: number) => (tx === 10 && ty === 9) || (tx === 9 && ty === 10);
  assert.equal(hasLineOfSight(9.5, 9.5, 10.5, 10.5, cornerWalls), false);

  // 1. Melee chaser cannot initiate windup through wall even at 1.02 tile distance
  const spearman = createEnemy(1, 'ashigaru', 9.75, 10.5, 1);
  spearman.attackCooldown = 0;
  const evMeleeBlocked = stepEnemyBehavior(spearman, 11.01, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evMeleeBlocked.windupStarted, false);
  assert.equal(evMeleeBlocked.meleeHitDamage, 0);

  // 2. Heavy brute (Crimson Oni, slamRadius 3.3) cannot hit player hugging opposite wall even if already mid-windup
  const oni = createEnemy(2, 'oni', 9.7, 10.5, 1);
  oni.state = 'windup';
  oni.stateTimer = 0.02;
  const evSlamBlocked = stepEnemyBehavior(oni, 11.02, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evSlamBlocked.meleeHitDamage, 0, 'Heavy AoE slam must not damage player behind a wall');

  // 3. Dash-charger (Royal Bengal Tiger) cannot deal contact damage through wall
  const tiger = createEnemy(3, 'bengal-tiger', 9.75, 10.5, 1);
  tiger.state = 'attack';
  tiger.stateTimer = 0.2;
  tiger.vx = 20;
  tiger.vy = 0;
  const evChargeBlocked = stepEnemyBehavior(tiger, 11.02, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evChargeBlocked.meleeHitDamage, 0, 'Charger dash must not hit player across a wall');

  // 4. Ranged kiter (Dark Onmyoji) cannot start windup or fire projectile through wall
  const onmyoji = createEnemy(4, 'onmyoji', 6.5, 10.5, 1);
  onmyoji.attackCooldown = 0;
  const evKiterBlocked = stepEnemyBehavior(onmyoji, 11.3, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evKiterBlocked.windupStarted, false);
  onmyoji.state = 'windup';
  onmyoji.stateTimer = 0.02;
  const evKiterFireBlocked = stepEnemyBehavior(onmyoji, 11.3, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evKiterFireBlocked.fireProjectile, false, 'Kiter must cancel projectile when target ducks behind wall');

  // 5. Same enemies attack normally when line of sight is unobstructed (same side of wall)
  const openSpearman = createEnemy(5, 'ashigaru', 12.2, 10.5, 1);
  openSpearman.attackCooldown = 0;
  const evOpenStart = stepEnemyBehavior(openSpearman, 11.3, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.equal(evOpenStart.windupStarted, true);
  openSpearman.stateTimer = 0.02;
  const evOpenHit = stepEnemyBehavior(openSpearman, 11.3, 10.5, 0.05, 0, 3, walkableOutside10, wallAt10);
  assert.ok(evOpenHit.meleeHitDamage > 0, 'Unobstructed melee attack should land normally');
});

test('seasonal weather cycle updates seasons, snow buildup, movement speed, and ambient audio mix', () => {
  // Cycle order spring -> summer -> autumn -> winter -> spring
  assert.equal(cycleNextSeason('spring'), 'summer');
  assert.equal(cycleNextSeason('summer'), 'autumn');
  assert.equal(cycleNextSeason('autumn'), 'winter');
  assert.equal(cycleNextSeason('winter'), 'spring');

  // Auto-progression transitions cleanly and accumulates snow in winter
  const season = createSeasonState('autumn', 10, 0);
  const weather = createWeatherState('clear');
  const changed = stepSeasonState(season, weather, 10.2, () => 0.1);
  assert.equal(changed, true, 'advancing full season duration should trigger season shift');
  assert.equal(season.current, 'winter', 'autumn should advance into winter');

  const snowBefore = season.snowBuildup;
  weather.current = 'snow';
  weather.intensity = 1.0;
  stepSeasonState(season, weather, 5.0, () => 0.5);
  assert.ok(season.snowBuildup > snowBefore + 0.3, 'winter snowfall should build up snow blanket');

  // Movement speed impact: spring tailwind faster than deep winter snow, and active rain/fog slow footing even in spring
  const springMove = computeMovementSpeedMultiplier('spring', 'clear', 0, 0);
  const springRainMove = computeMovementSpeedMultiplier('spring', 'rain', 1.0, 0);
  const springFogMove = computeMovementSpeedMultiplier('spring', 'fog', 1.0, 0);
  const winterDeepSnowMove = computeMovementSpeedMultiplier('winter', 'snow', 1.0, 0.9);
  assert.ok(springMove.multiplier > 1.0, 'spring clear weather should give subtle tailwind boost');
  assert.ok(springMove.label.includes('+'), 'positive tailwind should format with + sign');
  assert.ok(springRainMove.multiplier < 0.96, 'storm rain should visibly slow footing even in spring');
  assert.ok(springRainMove.label.includes('Slick Rain') && springRainMove.label.includes('-'));
  assert.ok(springFogMove.multiplier < 0.98, 'dense fog should slow footing even in spring');
  assert.ok(springFogMove.label.includes('Dense Mist') && springFogMove.label.includes('-'));
  assert.ok(
    winterDeepSnowMove.multiplier < 0.82,
    'winter snowfall + deep snow buildup should noticeably slow movement speed'
  );
  assert.ok(winterDeepSnowMove.label.includes('Deep Snow'));

  // Snow melts smoothly when spring arrives and snowfall clears
  season.current = 'spring';
  weather.current = 'clear';
  weather.intensity = 0;
  const peakSnow = season.snowBuildup;
  stepSeasonState(season, weather, 4.0, () => 0.5);
  assert.ok(season.snowBuildup < peakSnow, 'snow buildup should thaw during clear spring');

  // Ambient audio reflects seasons: summer amplifies cicada/crickets, winter boosts wind & silences crickets
  const summerMix = computeTargetAmbientMix('clear', 0, 0, 0.78, false, 'summer', 0);
  const winterMix = computeTargetAmbientMix('clear', 0, 0, 0.78, false, 'winter', 0.85);
  assert.ok(summerMix.crickets > winterMix.crickets + 0.5, 'summer should have rich crickets vs hushed winter');
  assert.ok(winterMix.wind > summerMix.wind + 0.25, 'winter with snow buildup should carry stronger wind');

  // Ambient light shifts color temperature by season (autumn warmer red, winter cooler blue)
  const autumnLight = getAmbientLight(0.5, 'clear', 0, 0, 'autumn');
  const winterLight = getAmbientLight(0.5, 'clear', 0, 0, 'winter');
  assert.ok(autumnLight.r > winterLight.r);
  assert.ok(winterLight.b > autumnLight.b);
  assert.equal(getSeasonConfig('spring').shortLabel, 'Spring');
});

test('river crocodiles cannot detect, stalk, telegraph, or leap at a player separated by a wall', () => {
  // Wall runs vertically along x = 10; river water on both sides (or player standing right beside wall)
  const wallAt10 = (tx: number) => tx === 10;
  const isWaterEverywhereExceptWall = (wx: number) => Math.floor(wx) !== 10;

  // Crocodile in river at x = 8.5, player wading in water just behind the wall at x = 11.2 (dist = 2.7 <= leapRange 5.2!)
  const croc = createCrocodile(1, 8.5, 10.5, 0);
  croc.cooldown = 0;

  for (let i = 0; i < 20; i++) {
    const ev = stepCrocodileBehavior(
      croc,
      11.2,
      10.5,
      true,
      false,
      0.05,
      isWaterEverywhereExceptWall,
      wallAt10
    );
    assert.equal(ev.telegraphStarted, false, 'crocodile must not telegraph through a wall');
    assert.equal(ev.leapLaunched, false, 'crocodile must not launch leap through a wall');
    assert.equal(ev.biteDamage, 0, 'crocodile must not bite through a wall');
    assert.equal(croc.state, 'patrol', 'crocodile must remain unaware in patrol behind a wall');
  }

  // If a crocodile was mid-telegraph and player ducks behind wall, telegraph aborts back to patrol
  croc.x = 8.5;
  croc.y = 10.5;
  croc.state = 'submerge_telegraph';
  croc.stateTimer = 0.05;
  const evAbort = stepCrocodileBehavior(
    croc,
    11.2,
    10.5,
    true,
    false,
    0.05,
    isWaterEverywhereExceptWall,
    wallAt10
  );
  assert.equal(evAbort.leapLaunched, false);
  assert.equal(croc.state, 'patrol');

  // Unobstructed player on the same side of the wall (x = 6.0) IS immediately detected and stalked/telegraphed!
  const openCroc = createCrocodile(2, 8.5, 10.5, 0);
  openCroc.cooldown = 0;
  const evOpen = stepCrocodileBehavior(
    openCroc,
    6.0,
    10.5,
    true,
    false,
    0.05,
    isWaterEverywhereExceptWall,
    wallAt10
  );
  assert.equal(evOpen.telegraphStarted, true, 'unobstructed close player should be detected and trigger leap telegraph');
  assert.equal(openCroc.state, 'submerge_telegraph');
});

test('cherry blossoms only appear within cherry blossom tree radius and stop completely outside it', () => {
  // Single SakuraTree at tile (20, 20) (center 20.5, 20.5) and a Bamboo tile at (40, 20)
  const getTile = (tx: number, ty: number): TileType => {
    if (tx === 20 && ty === 20) return TileType.SakuraTree;
    if (tx === 40 && ty === 20) return TileType.Bamboo;
    return TileType.Grass;
  };

  // Standing right next to the Sakura tree: strong proximity > 0.8
  const rightBeside = computeSakuraTreeProximity(21.5, 20.5, getTile, SAKURA_BLOSSOM_RADIUS);
  assert.ok(rightBeside > 0.8, 'standing beside a cherry blossom tree should yield strong blossom intensity');

  // Standing near edge of radius (5.5 tiles away): weaker but still active
  const nearEdge = computeSakuraTreeProximity(26.0, 20.5, getTile, SAKURA_BLOSSOM_RADIUS);
  assert.ok(nearEdge > 0 && nearEdge < rightBeside, 'blossom intensity should taper smoothly near tree radius edge');

  // Stepping outside SAKURA_BLOSSOM_RADIUS (e.g. 8 tiles away): blossoms stop completely (0)
  const outside = computeSakuraTreeProximity(28.6, 20.5, getTile, SAKURA_BLOSSOM_RADIUS);
  assert.equal(outside, 0, 'cherry blossoms must stop completely outside cherry blossom tree radius');
  assert.equal(findNearbySakuraTrees(28.6, 20.5, getTile, SAKURA_BLOSSOM_RADIUS).length, 0);

  // Standing beside a Bamboo tree (non-cherry blossom tree): zero cherry blossoms
  assert.equal(computeSakuraTreeProximity(40.5, 21.0, getTile, SAKURA_BLOSSOM_RADIUS), 0);

  // Fallen ground petals only appear within 2 tiles of a SakuraTree, not across distant grass
  assert.equal(hasNearbySakuraTree(21, 20, getTile, 2), true);
  assert.equal(hasNearbySakuraTree(25, 20, getTile, 2), false);
});

test('ASCII blood splatter decals stain ground and nearby walls, skip water/lava, and fade slowly into a battle-worn trail', () => {
  const decals = new BattleDecalSystem();
  // Walkable stone floor with a ShrineWall at x=12, y=10 and Water at x=8, y=10
  const getTile = (tx: number, ty: number): TileType => {
    if (tx === 12 && ty === 10) return TileType.ShrineWall;
    if (tx === 8 && ty === 10) return TileType.Water;
    return TileType.StoneFloor;
  };

  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };

  decals.spawnDamageSplatter(11.3, 10.5, 1, 0, 'heavy', getTile, PLAYER_BLOOD_RGB, rng);
  assert.ok(decals.groundDecals.length >= 2, 'damage should spawn ASCII ground blood splatters');
  assert.ok(decals.wallDecals.length >= 1, 'damage near a wall should splatter ASCII blood onto the wall');
  assert.equal(decals.hasGroundDecalsOnTile(11, 10), true);
  assert.equal(decals.hasWallDecalsOnTile(12, 10), true);

  // Sample fresh blood right at the first ground splatter center
  const gd = decals.groundDecals[0];
  const freshGround = decals.sampleGroundDecal(
    Math.floor(gd.x),
    Math.floor(gd.y),
    gd.x - Math.floor(gd.x),
    gd.y - Math.floor(gd.y)
  );
  assert.ok(freshGround !== null, 'sampling center of ground splatter must return a blood sample');
  assert.ok(freshGround.ch >= 33 && freshGround.ch <= 126, 'blood splatter glyph must be printable ASCII');
  assert.ok(freshGround.r > freshGround.g * 2, 'player blood splatter must be crimson-dominant');

  // Sample wall blood right at wall splatter center
  const wd = decals.wallDecals[0];
  const freshWall = decals.sampleWallDecal(
    wd.tileX,
    wd.tileY,
    wd.uCenter,
    wd.vCenter,
    wd.side === 1 ? 1 : 0
  );
  assert.ok(freshWall !== null, 'sampling wall splatter center must return a wall blood sample');
  assert.ok(freshWall.alpha > 0.45);

  // Distant clean tile has no blood
  assert.equal(decals.sampleGroundDecal(25, 25, 0.5, 0.5), null);

  // Water tile refuses ground blood placement
  const waterOnly = new BattleDecalSystem();
  waterOnly.spawnDamageSplatter(8.5, 10.5, -1, 0, 'light', () => TileType.Water, PLAYER_BLOOD_RGB, rng);
  assert.equal(waterOnly.groundDecals.length, 0, 'ground blood decals should not sit statically on water');

  // Slowly fades and dries over time, then cleans up after maxAge
  decals.step(18);
  const agedGround = decals.sampleGroundDecal(
    Math.floor(gd.x),
    Math.floor(gd.y),
    gd.x - Math.floor(gd.x),
    gd.y - Math.floor(gd.y)
  );
  assert.ok(agedGround !== null, 'battle-worn blood trail should still be visible mid-lifetime');
  assert.ok(agedGround.alpha < freshGround.alpha, 'blood splatter alpha should slowly fade over time');
  assert.ok(agedGround.r < freshGround.r, 'blood splatter should darken as it dries');

  decals.step(60);
  assert.equal(decals.groundDecals.length, 0, 'expired ground blood decals should be purged cleanly');
  assert.equal(decals.wallDecals.length, 0, 'expired wall blood decals should be purged cleanly');
});

test('all 20 enemy archetypes have distinct look-and-color matched burst particle death styles', () => {
  const allArchetypes = Object.keys(ENEMY_SPECS) as (keyof typeof ENEMY_SPECS)[];
  assert.equal(allArchetypes.length, 21, 'should cover all 21 enemy archetypes');

  const uniqueSignatures = new Set<string>();
  for (const arch of allArchetypes) {
    const style = getDeathBurstStyle(arch);
    assert.ok(style, `missing death burst style for ${arch}`);
    assert.equal(style.archetype, arch);
    assert.ok(style.particleCount >= 30, `${arch} should spawn at least 30 burst particles`);
    assert.ok(style.glyphs.length >= 5, `${arch} should have a rich ASCII glyph set`);
    assert.ok(ARCHETYPE_DEATH_STYLES[arch] === style);

    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const burst = generateEnemyDeathBurst(arch, 10, 10, 0.1, 1, 0, rng);
    assert.equal(burst.length, style.particleCount);
    for (const p of burst) {
      assert.ok(p.life > 0.3 && p.life <= 1.6);
      assert.ok(p.charCode >= 33 && p.charCode <= 126);
      assert.ok(Number.isFinite(p.vx) && Number.isFinite(p.vy) && Number.isFinite(p.vz));
    }

    uniqueSignatures.add(`${style.pattern}|${style.primaryRgb.join(',')}|${style.secondaryRgb.join(',')}`);
  }

  // Every single enemy archetype should have a distinct visual burst signature
  assert.equal(uniqueSignatures.size, 21, 'every enemy archetype should have a unique death burst color/pattern signature');

  // Thematic spot checks
  assert.ok(getDeathBurstStyle('yurei').gravity < 0, 'Yurei spectral dissolve wisps should float upward');
  assert.equal(getDeathBurstStyle('yuki-onna').pattern, 'ice-shatter');
  assert.ok(getDeathBurstStyle('yuki-onna').primaryRgb[2] > 200, 'Yuki-Onna burst should be icy blue/white');
  assert.equal(getDeathBurstStyle('gashadokuro').pattern, 'bone-collapse');
  assert.equal(getDeathBurstStyle('sacred-peacock').pattern, 'feather-scatter');
  assert.equal(getDeathBurstStyle('sacred-elephant').pattern, 'divine-radiance');
});

test('all 11 monument realms include huge country-matched iconic tourist monuments while Red Canyon remains monument-free', () => {
  assert.equal(REALM_ORDER.length, 12);

  for (const realmId of REALM_ORDER) {
    if (realmId === 'red-canyon') {
      assert.equal(MONUMENT_CATALOG['red-canyon'].length, 0, 'red-canyon must have zero special monuments');
      const cw = new ProceduralWorld(77777, 'red-canyon');
      assert.equal(cw.monuments.length, 0);
      continue;
    }
    const expectedCountry = getRealmCountry(realmId);
    const specs = MONUMENT_CATALOG[realmId];
    assert.equal(specs.length, 2, `${realmId} must have 2 iconic tourist monuments`);

    const world = new ProceduralWorld(77777, realmId);
    assert.equal(world.monuments.length, 2);

    for (const mon of world.monuments) {
      assert.equal(mon.country, expectedCountry, `${mon.name} must match ${realmId} country (${expectedCountry})`);
      assert.ok(mon.footprintRadius >= 8, `${mon.name} compound must be huge (>= 17x17 tiles)`);
      assert.ok(mon.heightScale3D >= 3.0, `${mon.name} 3D height scale must be towering`);
      assert.ok(mon.touristFact.length > 40, `${mon.name} must include a rich tourist fact`);

      // Monument center must be a walkable MonumentCore tile and surrounded by walkable floor
      const centerTile = world.getTile(mon.x, mon.y);
      assert.equal(centerTile, TileType.MonumentCore, `${mon.name} center must stamp MonumentCore`);
      assert.equal(isTileWalkable(centerTile), true, 'MonumentCore must be walkable');

      // Cardinal southern entrance (approach) must remain walkable so player can enter and explore freely
      const southInner = world.getTile(mon.x, mon.y + 1);
      const southMid = world.getTile(mon.x + (mon.architecture === 'taj-mahal' ? 1 : 0), mon.y + 6);
      assert.equal(isTileWalkable(southInner), true, `${mon.name} inner sanctuary must be walkable`);
      assert.equal(isTileWalkable(southMid), true, `${mon.name} southern approach must be walkable`);

      // Direct compound sampler agrees with world grid
      const direct = sampleMonumentCompoundTile(mon, mon.x, mon.y);
      assert.ok(direct && direct.tile === TileType.MonumentCore);
    }

    // Atlas and discovery integration
    const atlas = world.buildWorldAtlasData();
    assert.equal(atlas.monuments.length, 2, `${realmId} atlas must include both monuments`);
    const primary = world.monuments[0];
    assert.equal(primary.discovered, false);
    world.markMonumentDiscovered(primary.id);
    assert.equal(primary.discovered, true);
    assert.equal(world.getMonumentAt(primary.x + 0.5, primary.y + 0.5)?.id, primary.id);

    // Corner minimap captures monument blip when player is near
    const mini = sampleMinimapSnapshot(
      primary.x + 0.5,
      primary.y + 4.5,
      -Math.PI / 2,
      (wx, wy) => world.getTile(wx, wy),
      world.shrines,
      [],
      [],
      world.portals,
      world.relicAltars,
      world.monuments
    );
    assert.ok(
      mini.blips.some((b) => b.kind === 'monument'),
      `${realmId} minimap must display monument star blip when nearby`
    );
  }

  // Country-specific iconic landmark spot checks
  assert.equal(MONUMENT_CATALOG['sakura-edo'][0].name, 'Himeji Castle');
  assert.equal(MONUMENT_CATALOG['sakura-edo'][0].country, 'Japan');
  assert.equal(MONUMENT_CATALOG['swarna-mandir'][0].name, 'Taj Mahal');
  assert.equal(MONUMENT_CATALOG['swarna-mandir'][0].country, 'India');
  assert.equal(MONUMENT_CATALOG['swarna-mandir'][1].name, 'Harmandir Sahib');
  assert.equal(MONUMENT_CATALOG['kailash-dham'][0].name, 'Hawa Mahal');
  assert.equal(MONUMENT_CATALOG['kailash-dham'][1].name, 'India Gate');
});

test('all 14 monument architectures render valid printable 3D ASCII silhouettes', () => {
  const architectures: MonumentArchitecture[] = [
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

  for (const arch of architectures) {
    let hits = 0;
    for (let row = 0; row < 28; row++) {
      for (let col = 0; col < 28; col++) {
        const cell = sample3DMonumentCell(
          arch,
          (col + 0.5) / 28,
          (row + 0.5) / 28,
          [240, 220, 190],
          [250, 204, 88],
          1.25
        );
        if (cell) {
          hits++;
          assert.ok(cell.ch >= 33 && cell.ch <= 126, `${arch} must emit printable ASCII`);
        }
      }
    }
    assert.ok(hits >= 90, `${arch} silhouette must have substantial visual coverage (got ${hits})`);
  }
});

test('all monuments have huge walk-inside 3D buildings with walls, arches, floors, interior ceilings, and strict temple clearance', () => {
  const architectures: MonumentArchitecture[] = [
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

  // Verify every architecture renders valid printable ASCII for interior walls, floors, vaulted ceilings, and 3D centerpieces
  for (const arch of architectures) {
    const wallCell = sampleMonumentWallTexture(arch, 0.35, 0.45, 0, [242, 232, 214], [250, 204, 88], 1);
    assert.ok(wallCell.ch >= 33 && wallCell.ch <= 126, `${arch} wall texture must emit printable ASCII`);

    const floorCell = sampleMonumentFloorCell(arch, 0.4, 0.6, 100, 100, 100, 100, [242, 232, 214], [250, 204, 88]);
    assert.ok(floorCell.ch >= 33 && floorCell.ch <= 126, `${arch} interior floor must emit printable ASCII`);

    const ceilCell = sampleMonumentCeilingCell(arch, 0.3, 0.4, 100, 100, 100, 100, 6, [242, 232, 214], [250, 204, 88], 1.2);
    assert.ok(ceilCell.ch >= 33 && ceilCell.ch <= 126, `${arch} interior ceiling must emit printable ASCII`);

    let interiorHits = 0;
    for (let row = 0; row < 20; row++) {
      for (let col = 0; col < 20; col++) {
        const c = sample3DMonumentInteriorCenterpiece(
          arch,
          (col + 0.5) / 20,
          (row + 0.5) / 20,
          [242, 232, 214],
          [250, 204, 88],
          1.25
        );
        if (c) {
          interiorHits++;
          assert.ok(c.ch >= 33 && c.ch <= 126, `${arch} interior centerpiece must emit printable ASCII`);
        }
      }
    }
    assert.ok(interiorHits >= 28, `${arch} interior centerpiece must have visible ASCII structure (got ${interiorHits})`);
  }

  // Verify tile classification & walkability for new monument building tiles
  assert.equal(isRaycastWallTile(TileType.MonumentWall), true);
  assert.equal(isTileWalkable(TileType.MonumentWall), false);
  assert.equal(is3DPropTile(TileType.MonumentArch), true);
  assert.equal(isTileWalkable(TileType.MonumentArch), true);
  assert.equal(isTileWalkable(TileType.MonumentFloor), true);

  // Across all 10 realms: verify walk-in architecture, peaceful sanctuary coverage, and strict separation from spawn/shrines/portals/relics
  for (const realmId of REALM_ORDER) {
    const world = new ProceduralWorld(77777, realmId);
    const spawnX = world.spawnX;
    const spawnY = world.spawnY;

    for (const mon of world.monuments) {
      const rIn = mon.interiorRadius;
      assert.ok(mon.footprintRadius >= 11, `${mon.name} compound must be huge (>= 23x23 tiles)`);
      assert.ok(rIn >= 5, `${mon.name} walk-in hall must be spacious (interiorRadius >= 5)`);

      // Check solid perimeter walls, walkable cardinal archways, and walkable interior floor
      const cornerWall = world.getTile(mon.x + rIn, mon.y + rIn);
      const southArch = world.getTile(mon.x, mon.y + rIn);
      const northArch = world.getTile(mon.x, mon.y - rIn);
      const eastArch = world.getTile(mon.x + rIn, mon.y);
      const westArch = world.getTile(mon.x - rIn, mon.y);
      const innerHall = world.getTile(mon.x + 1, mon.y + 1);

      assert.equal(cornerWall, TileType.MonumentWall, `${mon.name} corners must stamp towering MonumentWall`);
      assert.equal(southArch, TileType.MonumentArch, `${mon.name} south portal must stamp walkable MonumentArch`);
      assert.equal(northArch, TileType.MonumentArch, `${mon.name} north portal must stamp walkable MonumentArch`);
      assert.equal(eastArch, TileType.MonumentArch, `${mon.name} east portal must stamp walkable MonumentArch`);
      assert.equal(westArch, TileType.MonumentArch, `${mon.name} west portal must stamp walkable MonumentArch`);
      assert.equal(innerHall, TileType.MonumentFloor, `${mon.name} interior hall must stamp ornate MonumentFloor`);

      // Peaceful sanctuary checks: inside hall, on grounds, and safely outside
      assert.equal(isPointInsideMonumentInterior(mon.x + 0.5, mon.y + 0.5, mon), true);
      assert.equal(isPointInsideMonumentInterior(mon.x + rIn + 3.5, mon.y + 0.5, mon), false);
      assert.equal(isPointInMonumentSanctuary(mon.x + 0.5, mon.y + 0.5, world.monuments), true);
      assert.equal(isPointInMonumentSanctuary(mon.x + mon.footprintRadius, mon.y + 0.5, world.monuments), true);
      assert.equal(world.isInMonumentSanctuary(mon.x + 0.5, mon.y + 0.5), true);
      assert.equal(world.isInMonumentSanctuary(spawnX, spawnY), false, `${realmId} spawn must be outside monument sanctuary`);

      // Strict temple/shrine/spawn/portal/relic clearance
      const spawnDist = Math.hypot(mon.x - spawnX, mon.y - spawnY);
      assert.ok(
        spawnDist > mon.footprintRadius + 14,
        `${realmId} ${mon.name} must stay clear of spawn courtyard (dist=${spawnDist.toFixed(1)})`
      );

      for (const shrine of world.shrines) {
        const d = Math.hypot(mon.x - shrine.x, mon.y - shrine.y);
        assert.ok(
          d > mon.footprintRadius + 10,
          `${realmId} ${mon.name} must stay clear of shrine ${shrine.name} (dist=${d.toFixed(1)})`
        );
      }
      for (const portal of world.portals) {
        const d = Math.hypot(mon.x - portal.x, mon.y - portal.y);
        assert.ok(
          d > mon.footprintRadius + 8,
          `${realmId} ${mon.name} must stay clear of portal ${portal.id} (dist=${d.toFixed(1)})`
        );
      }
      for (const relic of world.relicAltars) {
        const d = Math.hypot(mon.x - relic.x, mon.y - relic.y);
        assert.ok(
          d > mon.footprintRadius + 8,
          `${realmId} ${mon.name} must stay clear of relic altar ${relic.id} (dist=${d.toFixed(1)})`
        );
      }
    }
  }
});

test('monument interiors emit warm breathing sacred light sources and gently rising interior-only glow motes', () => {
  const world = new ProceduralWorld(777888, 'swarna-mandir');
  const mon = world.monuments[0];
  assert.ok(mon, 'realm must have a primary monument');

  const [gr, gg, gb] = computeMonumentSacredGlowColor(mon);
  assert.ok(gr >= 180 && gg >= 150 && gb >= 80, 'sacred glow color must be warm and luminous');

  const lightsT0 = buildMonumentInteriorGlowLights(mon, 0);
  const lightsT1 = buildMonumentInteriorGlowLights(mon, 1.0);
  assert.equal(lightsT0.length, 9, 'expected 1 central sanctum light + 4 alcove lights + 4 archway spill lights');
  assert.ok(lightsT0[0].intensity > 1.0, 'central sanctum light should softly radiate strong interior warmth');
  assert.notEqual(
    lightsT0[0].intensity,
    lightsT1[0].intensity,
    'sacred interior light intensity should breathe gently over time'
  );

  for (let i = 0; i < 40; i++) {
    const mote = sampleMonumentInteriorGlowMote(mon);
    assert.equal(
      isPointInsideMonumentInterior(mote.x, mote.y, mon),
      true,
      'sacred glow motes must stay strictly inside the monument interior hall'
    );
    assert.ok(mote.vz > 0, 'sacred glow motes must gently float upward');
    assert.ok(mote.life >= 2.5, 'sacred glow motes should linger softly');
    assert.ok(mote.charCode >= 33 && mote.charCode <= 126, 'glow mote glyph must be printable ASCII');
  }
});

test('ASCII Bestiary, Biome Lore, and Samurai Legends track discoveries and persist cleanly', () => {
  assert.equal(BESTIARY_ORDER.length, 22, 'all 21 enemy archetypes plus river crocodile should be cataloged');
  for (const id of BESTIARY_ORDER) {
    const entry = BESTIARY_ENTRIES[id];
    assert.ok(entry && entry.name.length > 0 && entry.lore.length > 20 && entry.tactic.length > 10);
    assert.ok(entry.hp > 0 && entry.damage > 0);
  }

  assert.equal(BIOME_LORE_ENTRIES.length, 5, 'all 5 core biomes should have lore & ASCII panoramas');
  for (const biome of BIOME_LORE_ENTRIES) {
    assert.ok(biome.asciiArt.length >= 6, `${biome.name} should include multi-line ASCII art`);
  }

  // Starting state has 2 intro legends unlocked and Sakura Vale discovered
  const initial = createInitialCompendiumProgress();
  assert.deepEqual(initial.discoveredBiomes, [0]);
  assert.equal(countUnlockedLegends(initial), 2);

  // Recording milestones unlocks all 8 samurai legends and persists via KeyValueStore
  const mem = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => mem.set(k, v),
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  const progressed = mergeCompendiumProgress(initial, {
    defeatedCounts: { ashigaru: 3, kitsune: 1, crocodile: 2 },
    discoveredBiomes: [0, 1, 2],
    shrinesPurified: 2,
    reactionsTriggered: 4,
    monumentsDiscovered: ['himeji-castle'],
    relicsClaimed: 1,
    realmsMastered: 1,
  });
  assert.equal(countUnlockedLegends(progressed), SAMURAI_LEGENDS.length, 'all 8 legends should unlock once milestones are met');

  saveCompendiumProgress(progressed, store);
  const loaded = loadCompendiumProgress(store);
  assert.equal(loaded.defeatedCounts.ashigaru, 3);
  assert.equal(loaded.defeatedCounts.crocodile, 2);
  assert.deepEqual(loaded.discoveredBiomes, [0, 1, 2]);
  assert.equal(loaded.shrinesPurified, 2);
  assert.equal(loaded.monumentsDiscovered[0], 'himeji-castle');
});

test('2.5D isometric enemies render bespoke silhouettes across all 18 archetypes and crocodiles animate articulated leaps & bite attacks', () => {
  const createRecordingCtx = () => {
    let drawCalls = 0;
    let arcOrEllipseCalls = 0;
    let strokeCalls = 0;
    let fillCalls = 0;
    let saveDepth = 0;
    const noop = () => undefined;
    const target: Record<string, unknown> = {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      globalAlpha: 1,
      font: '10px monospace',
      textAlign: 'left',
      textBaseline: 'alphabetic',
      save: () => {
        saveDepth++;
      },
      restore: () => {
        saveDepth--;
      },
      fill: () => {
        drawCalls++;
        fillCalls++;
      },
      stroke: () => {
        drawCalls++;
        strokeCalls++;
      },
      fillRect: () => {
        drawCalls++;
        fillCalls++;
      },
      strokeRect: () => {
        drawCalls++;
        strokeCalls++;
      },
      fillText: () => {
        drawCalls++;
      },
      strokeText: () => {
        drawCalls++;
      },
      arc: () => {
        arcOrEllipseCalls++;
      },
      ellipse: () => {
        arcOrEllipseCalls++;
      },
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
    };

    const proxy = new Proxy(target, {
      get(obj, prop: string) {
        if (prop in obj) return obj[prop];
        return noop;
      },
      set(obj, prop: string, val) {
        obj[prop] = val;
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;

    return {
      ctx: proxy,
      getStats: () => ({ drawCalls, arcOrEllipseCalls, strokeCalls, fillCalls, saveDepth }),
      reset: () => {
        drawCalls = 0;
        arcOrEllipseCalls = 0;
        strokeCalls = 0;
        fillCalls = 0;
        saveDepth = 0;
      },
    };
  };

  const proj = (wx: number, wy: number, wz: number) =>
    projectIsometric(wx, wy, wz, 20, 20, 0, 42, 21, 30, 640, 360);

  const archetypes = Object.keys(ENEMY_SPECS) as EnemyArchetype[];
  assert.equal(archetypes.length, 21);
  assert.equal(Object.keys(ENEMY_VISUAL_SPECS).length, 21);

  const states: Array<'patrol' | 'windup' | 'attack' | 'stagger' | 'dying'> = [
    'patrol',
    'windup',
    'attack',
    'stagger',
    'dying',
  ];

  for (let i = 0; i < archetypes.length; i++) {
    const kind = archetypes[i];
    const enemy = createEnemy(i + 1, kind, 20, 20, 1.2);
    enemy.vx = 1.6;
    enemy.vy = -0.8;
    enemy.walkCycle = 2.4;

    for (const st of states) {
      enemy.state = st;
      enemy.stateTimer = st === 'attack' ? 0.16 : 0.35;
      enemy.koTimer = st === 'dying' ? 0.14 : 0;

      const rec = createRecordingCtx();
      const bounds = drawCrispEnemy25D(rec.ctx, enemy, proj, 0, kind === 'tengu' ? 0.25 : 0, 42, 4.2);
      const stats = rec.getStats();

      assert.equal(stats.saveDepth, 0, `${kind} (${st}) must keep canvas save/restore stack balanced`);
      assert.ok(
        Number.isFinite(bounds.minPxX) &&
          Number.isFinite(bounds.minPxY) &&
          bounds.maxPxX > bounds.minPxX &&
          bounds.maxPxY > bounds.minPxY,
        `${kind} (${st}) must return valid finite screen bounds`
      );
      const minCalls = st === 'dying' ? 6 : 10;
      assert.ok(
        stats.drawCalls >= minCalls,
        `${kind} (${st}) should render rich multi-part 2.5D structure (got ${stats.drawCalls} draw calls)`
      );
    }
  }

  // Crocodile: verify patrol, stalk, submerge_telegraph, leap (ascent + snap crunch), and recover
  const croc = createCrocodile(7, 20.5, 20.5, 0.35);
  croc.leapStartX = 19.2;
  croc.leapStartY = 20.0;
  croc.leapTargetX = 21.8;
  croc.leapTargetY = 20.8;

  const crocStateCalls: Record<string, number> = {};
  const crocTests: Array<{
    key: string;
    state: typeof croc.state;
    leapProgress: number;
    leapZ: number;
  }> = [
    { key: 'patrol', state: 'patrol', leapProgress: 0, leapZ: 0 },
    { key: 'stalk', state: 'stalk', leapProgress: 0, leapZ: 0 },
    { key: 'submerge_telegraph', state: 'submerge_telegraph', leapProgress: 0, leapZ: 0 },
    { key: 'leap_ascent', state: 'leap', leapProgress: 0.32, leapZ: Math.sin(0.32 * Math.PI) * 1.45 },
    { key: 'leap_snap', state: 'leap', leapProgress: 0.68, leapZ: Math.sin(0.68 * Math.PI) * 1.45 },
    { key: 'recover', state: 'recover', leapProgress: 0, leapZ: 0 },
  ];

  for (const ct of crocTests) {
    croc.state = ct.state;
    croc.leapProgress = ct.leapProgress;
    croc.swimPhase = 3.1;
    croc.stateTimer = 0.25;

    const rec = createRecordingCtx();
    const bounds = drawCrispCrocodile25D(rec.ctx, croc, proj, ct.leapZ, 42, 6.4);
    const stats = rec.getStats();

    assert.equal(stats.saveDepth, 0, `crocodile (${ct.key}) must keep canvas save/restore stack balanced`);
    assert.ok(
      Number.isFinite(bounds.minPxX) &&
        Number.isFinite(bounds.minPxY) &&
        bounds.maxPxX > bounds.minPxX &&
        bounds.maxPxY > bounds.minPxY,
      `crocodile (${ct.key}) must return valid finite bounds`
    );
    assert.ok(
      stats.drawCalls >= 28,
      `crocodile (${ct.key}) should render detailed multi-segment anatomy (got ${stats.drawCalls} draw calls)`
    );
    crocStateCalls[ct.key] = stats.drawCalls;
  }

  assert.ok(
    crocStateCalls.submerge_telegraph > crocStateCalls.patrol,
    'crocodile submerge telegraph should draw bubbling warning & ambush VFX'
  );
  assert.ok(
    crocStateCalls.leap_snap > crocStateCalls.patrol + 10,
    'crocodile leaping bite snap should draw water eruption, splash arcs, and fang-crunch VFX'
  );
});

test('Himavat Alpine Peaks has snow mountains, jump-required elevation tiers, waterfalls, tall pines, undefined paths, snow/rain-only weather, and relentless smashing Yeti & Bigfoot', () => {
  const realm = REALMS['himavat-peaks'];
  assert.equal(realm.visualTheme, 'alpine');
  assert.deepEqual(realm.weatherPool, ['snow', 'rain'], 'Alpine Peaks must strictly allow only snow and rain');
  assert.deepEqual(realm.enemyRoster, ['yeti', 'bigfoot'], 'Alpine Peaks must feature limited Yeti and Bigfoot titans');

  const world = new ProceduralWorld(77777, 'himavat-peaks');
  let snowSlopeCount = 0;
  let tallPineCount = 0;
  let waterfallCount = 0;
  let stoneRoadCount = 0;
  let maxElev = 0;
  const distinctElevationTiers = new Set<number>();

  for (let y = 8; y < WORLD_HEIGHT - 8; y += 2) {
    for (let x = 8; x < WORLD_WIDTH - 8; x += 2) {
      const tile = world.getTile(x, y);
      if (tile === TileType.SnowSlope) snowSlopeCount++;
      else if (tile === TileType.TallPine) tallPineCount++;
      else if (tile === TileType.Waterfall) waterfallCount++;
      else if (tile === TileType.StoneRoad) stoneRoadCount++;
      const elev = world.getAlpineElevation(x, y);
      if (elev > maxElev) maxElev = elev;
      distinctElevationTiers.add(Math.round(elev * 100));
    }
  }

  assert.equal(stoneRoadCount, 0, 'Alpine Peaks must have undefined wild paths with zero StoneRoad highways');
  assert.ok(snowSlopeCount > 800, `Alpine Peaks mountains must be covered in snow slopes (got ${snowSlopeCount})`);
  assert.ok(tallPineCount > 120, `Alpine Peaks must include towering alpine pine trees (got ${tallPineCount})`);
  assert.ok(waterfallCount > 20, `Alpine Peaks must include cascading waterfalls (got ${waterfallCount})`);
  assert.ok(maxElev >= 1.86, `Alpine Peaks must reach towering climbable mountain heights (got ${maxElev})`);
  assert.ok(distinctElevationTiers.size >= 4, `Alpine Peaks must have multi-tiered climbable elevation steps (got ${distinctElevationTiers.size})`);

  // Verify waterfalls and tall pines integrate into 3D & 2.5D tile rules
  assert.equal(isRaycastWallTile(TileType.Waterfall), true, 'Waterfalls must render as cascading 3D cliffs');
  assert.equal(is3DPropTile(TileType.TallPine), true, 'TallPine must render as towering 3D conifer props');
  const wfTex = sampleWallTexture(TileType.Waterfall, 0.5, 0.5, 0, 'alpine', 1.25);
  assert.ok(wfTex.ch >= 33 && wfTex.ch <= 126 && wfTex.b > wfTex.r, 'Waterfall texture must emit bright icy-blue ASCII');

  // Verify Yeti & Bigfoot stats: require 3-4+ hits from a Level-1 samurai, relentless aggro range, and ground-smash AoE
  for (const kind of ['yeti', 'bigfoot'] as const) {
    const spec = ENEMY_SPECS[kind];
    assert.ok(spec.aggroRange >= 35, `${kind} must relentlessly detect & chase the player across long distances`);
    assert.ok((spec.slamRadius ?? 0) >= 3.6, `${kind} must execute wide ground-smash shockwaves`);

    const enemy = createEnemy(100, kind, 20, 20, realm.difficultyTier);
    const basicLevel1Hit = 22 * 1.0 * 1.1; // ~24 dmg
    assert.ok(
      enemy.maxHp >= basicLevel1Hit * 4,
      `${kind} HP (${enemy.maxHp}) must take at least 4 basic strikes to fell`
    );

    // Trigger windup -> smash attack pose
    enemy.attackCooldown = 0;
    const evWindup = stepEnemyBehavior(enemy, 21.8, 20, 0.05, 0, 3, () => true);
    assert.equal(evWindup.windupStarted, true);
    assert.equal(enemy.state, 'windup');

    enemy.stateTimer = 0.02;
    const evSmash = stepEnemyBehavior(enemy, 21.8, 20, 0.05, 0, 3, () => true);
    assert.ok(evSmash.meleeHitDamage > 0, `${kind} smash must deal heavy impact damage`);
    assert.equal(enemy.state, 'attack', `${kind} must hold smashing ground-impact animation pose`);

    // 3D sprite renders distinct windup (fists raised) vs smash attack (fists slammed + shockwave) frames
    let diffCells = 0;
    for (let vy = 0; vy < 18; vy++) {
      for (let ux = 0; ux < 18; ux++) {
        const u = (ux + 0.5) / 18;
        const v = (vy + 0.5) / 18;
        const wCell = sampleEnemySpriteCell(kind, u, v, 0.5, 'windup');
        const aCell = sampleEnemySpriteCell(kind, u, v, 0.5, 'attack');
        if (wCell.hit !== aCell.hit || wCell.ch !== aCell.ch) diffCells++;
      }
    }
    assert.ok(diffCells >= 12, `${kind} 3D sprite must visually animate between windup and ground-smash (diff=${diffCells})`);
  }
});

test('3D Alpine mode streams only local 3x3 chunks lazily, renders fast, and draws visible vertical snow step-cliffs & jump-point chevrons', () => {
  const world = new ProceduralWorld(77777, 'himavat-peaks');
  const initialChunks = world.getLoadedChunkCount();
  assert.ok(
    initialChunks <= 9,
    `Himavat Alpine Peaks must stream only the immediate 3x3 chunk region on spawn (got ${initialChunks} chunks)`
  );

  // Non-loading lookups outside the loaded 3x3 neighborhood must return null without force-generating distant chunks
  assert.equal(world.getTileIfLoaded(12, 12), null);
  assert.equal(world.getAlpineElevationIfLoaded(12, 12), null);
  assert.equal(
    world.getLoadedChunkCount(),
    initialChunks,
    'Non-loading lookups must never trigger distant chunk generation'
  );

  // Locate a climbable +0.62 snow step adjacent to a loaded 0.0 valley tile near spawn
  let standX = world.spawnX;
  let standY = world.spawnY;
  let faceAngle = 0;
  let foundStep = false;
  const sx0 = Math.floor(world.spawnX);
  const sy0 = Math.floor(world.spawnY);
  for (let dy = -14; dy <= 14 && !foundStep; dy++) {
    for (let dx = -14; dx <= 14 && !foundStep; dx++) {
      const tx = sx0 + dx;
      const ty = sy0 + dy;
      const t = world.getTileIfLoaded(tx, ty);
      const e = world.getAlpineElevationIfLoaded(tx, ty);
      if (t !== TileType.SnowSlope || e === null || e > 0.05) continue;
      for (const [ox, oy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nt = world.getTileIfLoaded(tx + ox, ty + oy);
        const ne = world.getAlpineElevationIfLoaded(tx + ox, ty + oy);
        if (nt === TileType.SnowSlope && ne !== null && ne - e >= 0.55 && ne - e <= 0.7) {
          standX = tx + 0.5 - ox * 0.8;
          standY = ty + 0.5 - oy * 0.8;
          faceAngle = Math.atan2(oy, ox);
          foundStep = true;
          break;
        }
      }
    }
  }
  assert.equal(foundStep, true, 'Must locate a climbable +0.62 snow step inside the initial 3x3 loaded alpine chunks');

  const terminal = new AsciiTerminalBuffer();
  terminal.resizeForViewport(960, 540, 'large');
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(1);
  const emptyF32 = new Float32Array(1);

  const t0 = performance.now();
  renderer.render(
    terminal,
    world,
    {
      camX: standX,
      camY: standY,
      camAngle: faceAngle,
      headBobOffset: 0,
      timeOfDay: 0.48,
      elapsedSec: 1.2,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: false,
      lightingFast: false,
      weather: 'snow',
      weatherIntensity: 0.9,
      season: 'winter',
      snowBuildup: 0.94,
      playerElevationZ: 0,
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0
  );
  const renderMs = performance.now() - t0;

  assert.equal(
    world.getLoadedChunkCount(),
    initialChunks,
    '3D Alpine rendering must NOT load any distant chunks outside the active 3x3 neighborhood'
  );
  assert.ok(renderMs < 60, `3D Alpine frame render must be fast without lag spikes (took ${renderMs.toFixed(1)}ms)`);

  // Verify glowing '^' jump-point chevrons and '=' climbable snow cornice lips are drawn right in front of the player!
  let jumpChevronCells = 0;
  let corniceLipCells = 0;
  const chars = terminal.back.chars;
  for (let row = 18; row < 50; row++) {
    for (let col = 40; col < 120; col++) {
      const ch = chars[row * terminal.cols + col];
      if (ch === 94) jumpChevronCells++; // '^'
      else if (ch === 61) corniceLipCells++; // '='
    }
  }
  assert.ok(
    jumpChevronCells >= 3,
    `3D Alpine renderer must draw unmistakable '^' jump-point chevrons on climbable snow ledges (got ${jumpChevronCells})`
  );
  assert.ok(
    corniceLipCells >= 8,
    `3D Alpine renderer must draw crisp '=' overhanging snow cornice lips on rising ledges (got ${corniceLipCells})`
  );
});

test('Red Canyon Abyss has curved lethal gorges, 3-4 luxury suspension bridges, 13 clustered curved 10-30 jump valleys, desert flora, rainwater pooling, 0 enemies/special places, checkpoints, rare passive wildlife, and lazy 3x3 chunk streaming', () => {
  const realm = REALMS['red-canyon'];
  assert.equal(realm.visualTheme, 'canyon');
  assert.equal(realm.enemyRoster.length, 0, 'Red Canyon must have ZERO enemies');
  assert.equal(realm.requiredKills, 0, 'Red Canyon must require ZERO kills');
  assert.equal(realm.weatherPool.includes('rain'), true, 'Red Canyon must support desert rain');

  const world = new ProceduralWorld(88888, 'red-canyon');
  const oddWorld = new ProceduralWorld(88889, 'red-canyon');
  const initialChunks = world.getLoadedChunkCount();
  assert.ok(
    initialChunks <= 9,
    `Red Canyon must stream only the local 3x3 chunk neighborhood on spawn (got ${initialChunks} chunks)`
  );
  assert.equal(world.monuments.length, 0, 'Red Canyon must have ZERO special monuments');
  assert.equal(world.relicAltars.length, 0, 'Red Canyon must have ZERO relic altars');
  assert.equal(world.chests.length, 0, 'Red Canyon must have ZERO chests');
  assert.ok(world.shrines.length >= 6, `Red Canyon must place expedition checkpoints (got ${world.shrines.length})`);

  // Verify strictly 3-4 luxury crimson suspension bridges across BOTH even and odd seeds
  assert.ok(
    world.canyonBridges.length >= 3 && world.canyonBridges.length <= 4,
    `Even-seed Red Canyon must place 3-4 luxury suspension bridges (got ${world.canyonBridges.length})`
  );
  assert.ok(
    oddWorld.canyonBridges.length >= 3 && oddWorld.canyonBridges.length <= 4,
    `Odd-seed Red Canyon must place 3-4 luxury suspension bridges (got ${oddWorld.canyonBridges.length})`
  );
  for (const b of world.canyonBridges) {
    assert.ok(b.towerHeight >= 6.0, `${b.name} must feature tall Art-Deco suspension towers`);
    const zCenter = world.getTerrainElevation(Math.round(b.centerX), Math.round(b.centerY));
    assert.ok(
      Math.abs(zCenter - CANYON_RIM_Z) < 0.05,
      `${b.name} deck must sit cleanly at rim height ${CANYON_RIM_Z} (got ${zCenter})`
    );
  }

  // Verify deep lethal curved gorge + luxury suspension bridge + desert cacti/flora near spawn
  let abyssTiles = 0;
  let bridgeOverAbyssTiles = 0;
  let cactusTiles = 0;
  let desertFloraTiles = 0;
  for (let y = 116; y <= 140; y++) {
    for (let x = 118; x <= 160; x++) {
      const t = world.getTile(x, y);
      const z = world.getTerrainElevation(x, y);
      if (t === TileType.CanyonAbyss) {
        abyssTiles++;
        assert.ok(
          CANYON_RIM_Z - z >= 20.0,
          `CanyonAbyss must plunge >= 20 units below rim (got drop ${(CANYON_RIM_Z - z).toFixed(2)})`
        );
      } else if (t === TileType.Bridge) {
        bridgeOverAbyssTiles++;
        assert.ok(
          Math.abs(z - CANYON_RIM_Z) < 0.05,
          `Luxury suspension bridge must sit at rim height ${CANYON_RIM_Z} (got ${z})`
        );
      } else if (t === TileType.SaguaroCactus) {
        cactusTiles++;
      } else if (t === TileType.DesertFlora) {
        desertFloraTiles++;
      }
    }
  }
  assert.ok(abyssTiles >= 40, `Expected deep lethal curved abyss gorge near spawn (got ${abyssTiles} tiles)`);
  assert.ok(bridgeOverAbyssTiles >= 18, `Expected luxury crimson suspension bridge spanning the gorge (got ${bridgeOverAbyssTiles} tiles)`);
  assert.ok(cactusTiles >= 4, `Expected Saguaro cacti around Red Canyon rim (got ${cactusTiles})`);
  assert.ok(desertFloraTiles >= 4, `Expected desert plants/prickly pear/agave around Red Canyon (got ${desertFloraTiles})`);

  // Verify 13 clustered, non-straight, organically curved valleys spanning 10..30 jumps!
  assert.ok(world.canyonValleys.length >= 11, `Expected >= 11 clustered valleys (got ${world.canyonValleys.length})`);
  const jumpCounts = new Set<number>();
  const shapes = new Set<string>();
  let minJumps = Infinity;
  let maxJumps = 0;
  let hasMidValley = false;
  let curvedValleys = 0;
  let rainwaterPooledValleys = 0;

  for (const valley of world.canyonValleys) {
    assert.ok(
      valley.jumps >= 10 && valley.jumps <= 30,
      `${valley.name} must require 10-30 jumps (got ${valley.jumps})`
    );
    jumpCounts.add(valley.jumps);
    shapes.add(valley.shape);
    minJumps = Math.min(minJumps, valley.jumps);
    maxJumps = Math.max(maxJumps, valley.jumps);
    if (valley.jumps >= 14 && valley.jumps <= 16) hasMidValley = true;

    // Verify spine is non-straight (at least one interior node deviates from chord between endpoints)
    const first = valley.spine[0];
    const last = valley.spine[valley.spine.length - 1];
    const chordLen = Math.max(0.01, Math.hypot(last.x - first.x, last.y - first.y));
    let maxDev = 0;
    for (let k = 1; k < valley.spine.length - 1; k++) {
      const nd = valley.spine[k];
      const dev = Math.abs((last.y - first.y) * nd.x - (last.x - first.x) * nd.y + last.x * first.y - last.y * first.x) / chordLen;
      if (dev > maxDev) maxDev = dev;
    }
    if (maxDev >= 1.2) curvedValleys++;

    // Sample deepest point along valley spine and verify rainwater fills visibly (NEVER up to the brim!)
    const midNode = valley.spine[Math.floor(valley.spine.length / 2)];
    const mx = Math.round(midNode.x);
    const my = Math.round(midNode.y);
    const floorZ = world.getTerrainElevation(mx, my);
    assert.ok(
      floorZ <= valley.floorZ + 1.25,
      `${valley.name} floor elevation ${floorZ.toFixed(2)} must dip near ${valley.floorZ.toFixed(2)}`
    );
    assert.equal(world.getCanyonRainWaterLevel(mx, my, 0), null, 'Dry valley must have no rainwater pool');
    const wetZ = world.getCanyonRainWaterLevel(mx, my, 0.9);
    if (wetZ !== null) {
      rainwaterPooledValleys++;
      assert.ok(wetZ > floorZ + 0.4, `${valley.name} rainwater must visibly fill above valley floor`);
      assert.ok(
        wetZ <= CANYON_RIM_Z - 2.2,
        `${valley.name} rainwater (${wetZ.toFixed(2)}) must NEVER fill up to the brim (${CANYON_RIM_Z})`
      );
    }
  }

  assert.ok(minJumps <= 10, `Expected quick ~10-step valley (min was ${minJumps})`);
  assert.ok(hasMidValley, 'Expected ~15-step mid valley');
  assert.ok(maxJumps >= 30, `Expected epic 30-step mega-valley (max was ${maxJumps})`);
  assert.ok(shapes.size >= 5, `Expected varied organic valley shapes (got ${shapes.size})`);
  assert.ok(curvedValleys >= 9, `Expected curved non-straight valleys (got ${curvedValleys})`);
  assert.ok(rainwaterPooledValleys >= 10, `Expected rainwater pooling across valleys during rain (got ${rainwaterPooledValleys})`);

  // Verify valleys are clustered right next to each other (multiple close neighbor pairs)
  let neighborPairs = 0;
  for (let i = 0; i < world.canyonValleys.length; i++) {
    for (let j = i + 1; j < world.canyonValleys.length; j++) {
      const a = world.canyonValleys[i];
      const b = world.canyonValleys[j];
      if (Math.hypot(a.cx - b.cx, a.cy - b.cy) <= 38) {
        neighborPairs++;
      }
    }
  }
  assert.ok(neighborPairs >= 6, `Expected clustered valleys placed right next to each other (got ${neighborPairs} adjacent pairs)`);

  // Verify strictly limited, rare, non-attacking wildlife (wild-cat, giant-bird, canyon-bat)
  const wildlife = createCanyonWildlife((x, y) => world.getTerrainElevation(x, y));
  assert.ok(wildlife.length >= 3 && wildlife.length <= 5, `Wildlife must be strictly limited & rare (got ${wildlife.length})`);
  const kinds = new Set(wildlife.map((w) => w.kind));
  assert.equal(kinds.has('wild-cat'), true);
  assert.equal(kinds.has('giant-bird'), true);
  assert.equal(kinds.has('canyon-bat'), true);
  for (const kind of ['wild-cat', 'giant-bird', 'canyon-bat'] as const) {
    let drawnCells = 0;
    for (let u = 0.05; u <= 0.95; u += 0.08) {
      for (let v = 0.05; v <= 0.95; v += 0.08) {
        if (sample3DWildlifeCell(kind, u, v, 1.5, 0.8)) drawnCells++;
      }
    }
    assert.ok(drawnCells >= 12, `${kind} 3D ASCII silhouette must produce crisp visible cells (got ${drawnCells})`);
  }

  // Verify fast 3D rendering on Red Canyon (with luxury suspension bridge & rainwater active) without loading distant chunks
  const freshWorld = new ProceduralWorld(88888, 'red-canyon');
  const startChunkCount = freshWorld.getLoadedChunkCount();
  const terminal = new AsciiTerminalBuffer();
  terminal.resizeForViewport(960, 540, 'large');
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(1);
  const emptyF32 = new Float32Array(1);
  const t0 = performance.now();
  renderer.render(
    terminal,
    freshWorld,
    {
      camX: freshWorld.spawnX + 0.5,
      camY: freshWorld.spawnY + 0.5,
      camAngle: 0,
      headBobOffset: 0,
      timeOfDay: 0.64,
      elapsedSec: 1.0,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: false,
      lightingFast: false,
      inWater: false,
      crocLeapOverlayProgress: 0,
      weather: 'rain',
      weatherIntensity: 0.95,
      lightningFlash: 0,
      season: 'summer',
      snowBuildup: 0,
      canyonRainFill: 0.78,
      sakuraProximity: 0,
      equippedSword: 'iron',
      shieldActive: false,
      shieldBlockFlash: 0,
      portalWarpFlash: 0,
      hitSparkTimer: 0,
      parryActive: false,
      parryFlash: 0,
      riposteReady: false,
      cycloneFlash: 0,
      plungeFlash: 0,
      verticalLiftOffset: 0,
      playerElevationZ: CANYON_RIM_Z,
      unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon'],
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32,
    undefined,
    undefined,
    wildlife
  );
  const renderMs = performance.now() - t0;
  assert.equal(
    freshWorld.getLoadedChunkCount(),
    startChunkCount,
    '3D Red Canyon rendering must NOT trigger distant chunk generation outside 3x3 neighborhood'
  );
  assert.ok(renderMs < 60, `3D Red Canyon frame render must stay fast (took ${renderMs.toFixed(1)}ms)`);

  // Verify gradual rainwater rise fills valley gaps monotonically up to ~50% depth (never instant, never to brim)
  const testValley = world.canyonValleys[0];
  const testNode = testValley.spine[Math.floor(testValley.spine.length / 2)];
  const vx = Math.round(testNode.x);
  const vy = Math.round(testNode.y);
  const vFloor = world.getTerrainElevation(vx, vy);
  const vDepth = CANYON_RIM_Z - testValley.floorZ;
  const w0 = world.getCanyonRainWaterLevel(vx, vy, 0);
  const wQuarter = world.getCanyonRainWaterLevel(vx, vy, 0.25);
  const wHalf = world.getCanyonRainWaterLevel(vx, vy, 0.5);
  const wFull = world.getCanyonRainWaterLevel(vx, vy, 1.0);
  assert.equal(w0, null, 'Valley must start dry when rain begins at fill=0');
  assert.ok(wQuarter !== null && wHalf !== null && wFull !== null, 'Rainwater must rise monotonically as storm continues');
  assert.ok(wQuarter < wHalf && wHalf < wFull, 'Rainwater must fill gradually (quarter < half < full)');
  const fullRise = wFull - testValley.floorZ;
  assert.ok(
    fullRise >= vDepth * 0.45 && fullRise <= vDepth * 0.55,
    `Full storm rain must fill valley gap by ~half (got ${(fullRise / vDepth * 100).toFixed(1)}%)`
  );

  // Verify clean 3D submerged underwater rendering + water ripples + cactus spike overlay
  const subStart = performance.now();
  renderer.render(
    terminal,
    world,
    {
      camX: vx + 0.5,
      camY: vy + 0.5,
      camAngle: 0.4,
      headBobOffset: 0,
      timeOfDay: 0.64,
      elapsedSec: 2.5,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: true,
      lightingFast: false,
      inWater: true,
      crocLeapOverlayProgress: 0,
      weather: 'rain',
      weatherIntensity: 0.96,
      lightningFlash: 0,
      season: 'summer',
      snowBuildup: 0,
      canyonRainFill: 1.0,
      waterRipples: [{ x: vx + 0.5, y: vy + 0.5, z: wFull, age: 0.35, maxAge: 1.35, maxRadius: 2.6, strong: true }],
      cactusSpikeFlash: 0.85,
      submerged: true,
      submergedWaterZ: wFull,
      oxygenRatio: 0.25,
      sakuraProximity: 0,
      equippedSword: 'iron',
      shieldActive: false,
      shieldBlockFlash: 0,
      portalWarpFlash: 0,
      hitSparkTimer: 0,
      parryActive: false,
      parryFlash: 0,
      riposteReady: false,
      cycloneFlash: 0,
      plungeFlash: 0,
      verticalLiftOffset: 0,
      playerElevationZ: vFloor,
      unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon'],
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32,
    undefined,
    undefined,
    wildlife
  );
  const subMs = performance.now() - subStart;
  assert.ok(subMs < 60, `3D submerged underwater frame render must stay fast (took ${subMs.toFixed(1)}ms)`);
});

test('Red Canyon bans fog, bird-following unlocks Secret Cave, and Emerald Blossom Sanctuary generates lush valleys, 10-storey waterfalls, rich wildlife & sweet birdsong', () => {
  // 1. Red Canyon weather strictly forbids dense fog (Clear & Rain only)
  const canyonCfg = REALMS['red-canyon'];
  assert.deepEqual(canyonCfg.weatherPool, ['clear', 'rain']);
  assert.ok(!canyonCfg.weatherPool.includes('fog'), 'Red Canyon must not allow dense fog');
  assert.ok(!canyonCfg.weatherPool.includes('snow'), 'Red Canyon must not allow snow');

  // 2. Follow-the-bird task & secret realm metadata preserve main 12-realm invariants
  assert.equal(REALM_ORDER.length, 12);
  assert.equal(HIDDEN_QUESTS.length, 12);
  assert.ok(
    CANYON_BIRD_FOLLOW_TARGET_SEC >= 120 && CANYON_BIRD_FOLLOW_TARGET_SEC <= 180,
    `Bird follow target should be 2-3 minutes (got ${CANYON_BIRD_FOLLOW_TARGET_SEC}s)`
  );
  assert.ok(
    SECRET_TASKS.some((t) => t.id === 'task-follow-canyon-bird' && t.realm === 'red-canyon'),
    'Task list must include Follow the Bird secret task for Red Canyon'
  );
  assert.ok(SECRET_REALM_IDS.includes('emerald-sanctuary'));
  const sanctuaryCfg = REALMS['emerald-sanctuary'];
  assert.equal(sanctuaryCfg.visualTheme, 'sanctuary');
  assert.equal(sanctuaryCfg.secret, true);
  assert.deepEqual(sanctuaryCfg.weatherPool, ['clear', 'rain']);
  assert.equal(sanctuaryCfg.enemyRoster.length, 0);

  // 3. Red Canyon generates a reachable Secret Cave and nearby Giant Condor enters Guiding Flight
  const canyonWorld = new ProceduralWorld(77742, 'red-canyon');
  assert.ok(canyonWorld.secretCave !== null, 'Red Canyon must generate a Secret Cave entrance');
  const cave = canyonWorld.secretCave!;
  assert.equal(canyonWorld.getTile(cave.x, cave.y), TileType.SecretCave);
  assert.ok(isTileWalkable(TileType.SecretCave), 'SecretCave entrance must be walkable so player can enter it');

  const canyonWildlife = createCanyonWildlife((x, y) => canyonWorld.getTerrainElevation(x, y));
  const leadBird = canyonWildlife.find((w) => w.kind === 'giant-bird' && w.id === 3);
  assert.ok(leadBird, 'Lead Giant Canyon Condor (id=3) must exist near spawn');
  stepCanyonWildlife(
    canyonWildlife,
    leadBird!.x + 4,
    leadBird!.y + 3,
    0.25,
    (x, y) => canyonWorld.isWalkable(x, y),
    (x, y) => canyonWorld.getTerrainElevation(x, y),
    { secretCave: cave, birdFollowProgress: 0.85, secretCaveUnlocked: false }
  );
  assert.equal(leadBird!.state, 'guide', 'Giant Condor must enter Guiding Flight when player follows closely');

  // 4. Emerald Blossom Sanctuary generates deep lush flower/grass valleys, colossal 10-storey waterfalls, & zero lethal abyss
  const sanctuaryWorld = new ProceduralWorld(88899, 'emerald-sanctuary');
  assert.ok(sanctuaryWorld.isSanctuaryRealm(), 'Sanctuary flag must be true');
  assert.equal(sanctuaryWorld.canyonValleys.length, RED_CANYON_VALLEYS.length);
  assert.ok(sanctuaryWorld.isCanyonAbyssAt(130, 128) === false, 'Sanctuary valleys are lush water gorges, never lethal abyss');

  let wildflowerCount = 0;
  let canopyTreeCount = 0;
  let giantWaterfallCount = 0;
  let valleyWaterCount = 0;
  for (let y = 24; y < WORLD_HEIGHT - 24; y += 2) {
    for (let x = 24; x < WORLD_WIDTH - 24; x += 2) {
      const t = sanctuaryWorld.getTile(x, y);
      if (t === TileType.WildflowerMeadow) wildflowerCount++;
      else if (t === TileType.EmeraldCanopyTree) canopyTreeCount++;
      else if (t === TileType.GiantWaterfall) giantWaterfallCount++;
      else if (t === TileType.Water) valleyWaterCount++;
    }
  }
  assert.ok(wildflowerCount >= 40, `Sanctuary must be rich with wildflowers (found ${wildflowerCount})`);
  assert.ok(canopyTreeCount >= 20, `Sanctuary must have flowering canopy trees (found ${canopyTreeCount})`);
  assert.ok(giantWaterfallCount >= 12, `Sanctuary must feature towering 10-storey waterfalls (found ${giantWaterfallCount})`);
  assert.ok(valleyWaterCount >= 60, `Sanctuary deep valleys must hold crystal water rivers/pools (found ${valleyWaterCount})`);

  // Verify elevation & raycaster rules for new sanctuary tiles
  assert.ok(isRaycastWallTile(TileType.GiantWaterfall), 'GiantWaterfall must be a towering 3D wall tile');
  assert.ok(is3DPropTile(TileType.WildflowerMeadow), 'WildflowerMeadow must render as a 3D prop');
  assert.ok(is3DPropTile(TileType.EmeraldCanopyTree), 'EmeraldCanopyTree must render as a 3D prop');
  assert.ok(is3DPropTile(TileType.SecretCave), 'SecretCave must render as a 3D prop');
  const gwElev = getTileElevationInfo(
    TileType.GiantWaterfall,
    130,
    128,
    (x, y) => sanctuaryWorld.getTile(x, y),
    (x, y) => sanctuaryWorld.getTerrainElevation(x, y)
  );
  assert.ok(gwElev.topZ >= 19.5, `GiantWaterfall must have towering 10-storey elevation (got ${gwElev.topZ})`);

  // 5. Rich peaceful sanctuary wildlife across all paradise species + 3D ASCII sprites
  const sanctuaryWildlife = createSanctuaryWildlife((x, y) => sanctuaryWorld.getTerrainElevation(x, y));
  assert.ok(sanctuaryWildlife.length >= 15, `Sanctuary should host rich wildlife (found ${sanctuaryWildlife.length})`);
  const kinds = new Set(sanctuaryWildlife.map((w) => w.kind));
  for (const required of ['songbird', 'butterfly', 'white-crane', 'forest-deer', 'wild-cat'] as const) {
    assert.ok(kinds.has(required), `Sanctuary wildlife must include ${required}`);
    const cell = sample3DWildlifeCell(required, 0.5, 0.45, 1.2, 0.5);
    assert.ok(cell !== null || sample3DWildlifeCell(required, 0.5, 0.5, 1.2, 0.5) !== null, `3D sprite must render for ${required}`);
  }

  // 6. Sweet birdsong channel activates strongly in Emerald Blossom Sanctuary
  const clearSanctuaryMix = computeTargetAmbientMix('clear', 0, 0, 0.48, false, 'spring', 0, true);
  assert.ok(clearSanctuaryMix.birds > 0.8, `Sanctuary birdsong mix should be strong (got ${clearSanctuaryMix.birds})`);
  const normalMix = computeTargetAmbientMix('clear', 0, 0, 0.48, false, 'spring', 0, false);
  assert.equal(normalMix.birds, 0, 'Non-sanctuary realms should not activate sanctuary birdsong channel');

  // 7. 3D raycaster renders Emerald Blossom Sanctuary fast and cleanly
  const terminal = new AsciiTerminalBuffer();
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(0);
  const emptyF32 = new Float32Array(0);
  const renderStart = performance.now();
  renderer.render(
    terminal,
    sanctuaryWorld,
    {
      camX: sanctuaryWorld.spawnX,
      camY: sanctuaryWorld.spawnY,
      camAngle: 0.25,
      headBobOffset: 0,
      timeOfDay: 0.48,
      elapsedSec: 4.0,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: true,
      lightingFast: false,
      inWater: false,
      crocLeapOverlayProgress: 0,
      weather: 'clear',
      weatherIntensity: 0,
      lightningFlash: 0,
      season: 'spring',
      snowBuildup: 0,
      sakuraProximity: 0,
      equippedSword: 'iron',
      shieldActive: false,
      shieldBlockFlash: 0,
      portalWarpFlash: 0,
      hitSparkTimer: 0,
      parryActive: false,
      parryFlash: 0,
      riposteReady: false,
      cycloneFlash: 0,
      plungeFlash: 0,
      verticalLiftOffset: 0,
      playerElevationZ: sanctuaryWorld.getTerrainElevation(sanctuaryWorld.spawnX, sanctuaryWorld.spawnY),
      unlockedRealms: ['sakura-edo', 'red-canyon', 'emerald-sanctuary'],
      secretCaveUnlocked: true,
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32,
    undefined,
    undefined,
    sanctuaryWildlife
  );
  const renderMs = performance.now() - renderStart;
  assert.ok(renderMs < 60, `3D Emerald Sanctuary render must stay fast (took ${renderMs.toFixed(1)}ms)`);
});

test('Structured waterfalls have cliff walls, headwaters & outflow rivers, Secret Cave sits in front of a cliff wall, Bird roams bridges, and 3D Sanctuary has zero grey horizon void', () => {
  // 1. Structured Alpine & Sanctuary Waterfalls: every site must have flanking RockWall cliffs,
  //    source headwaters Water behind the crest, cascade tiles, plunge pool, and continuous outflow river!
  for (const realmId of ['himavat-peaks', 'emerald-sanctuary'] as const) {
    const world = new ProceduralWorld(20260417, realmId);
    assert.ok(world.waterfalls.length >= 6, `${realmId} must define structured WaterfallSites (got ${world.waterfalls.length})`);
    const expectedCascade = realmId === 'emerald-sanctuary' ? TileType.GiantWaterfall : TileType.Waterfall;

    for (const site of world.waterfalls) {
      assert.ok(site.crestZ > site.baseZ + 2.0, `${site.id} must drop cleanly from crestZ (${site.crestZ}) to baseZ (${site.baseZ})`);
      assert.ok(site.riverLength >= 10, `${site.id} must have a real outflow river (len=${site.riverLength})`);

      assert.equal(
        world.getTile(site.x, site.y),
        expectedCascade,
        `${site.id} center (${site.x},${site.y}) must be cascade`
      );
      const dirX = site.facing === 'e' ? 1 : site.facing === 'w' ? -1 : 0;
      const dirY = site.facing === 's' ? 1 : site.facing === 'n' ? -1 : 0;
      const px = -dirY;
      const py = dirX;
      const cheekX = site.x + px * (site.halfWidth + 1);
      const cheekY = site.y + py * (site.halfWidth + 1);
      assert.equal(
        world.getTile(cheekX, cheekY),
        TileType.RockWall,
        `${site.id} must have a fixed flanking cliff RockWall beside cascade at (${cheekX},${cheekY})`
      );
      const srcX = site.x - dirX * 3;
      const srcY = site.y - dirY * 3;
      assert.equal(
        world.getTile(srcX, srcY),
        TileType.Water,
        `${site.id} must have a visible source headwaters Water behind crest at (${srcX},${srcY})`
      );
      const poolX = site.x + dirX * 2;
      const poolY = site.y + dirY * 2;
      assert.equal(
        world.getTile(poolX, poolY),
        TileType.Water,
        `${site.id} must end in a Water plunge pool at (${poolX},${poolY})`
      );
      // Outflow river meanders gently as it flows away from the waterfall base — verify it exists at f=8 downstream
      let foundRiver = false;
      for (let lat = -4; lat <= 4; lat++) {
        const rx = site.x + dirX * 8 + px * lat;
        const ry = site.y + dirY * 8 + py * lat;
        const sample = world.sampleWaterfallPart(rx, ry);
        if (
          sample !== null &&
          (sample.kind === 'outflow-river' || sample.kind === 'plunge-pool') &&
          world.getTile(rx, ry) === TileType.Water
        ) {
          foundRiver = true;
          break;
        }
      }
      assert.ok(foundRiver, `${site.id} must generate a flowing Water outflow river downstream from its plunge pool`);
    }
  }

  // 2. Red Canyon Secret Cave sits directly recessed in front of a solid sandstone cliff wall with walkable courtyard in front
  const canyon = new ProceduralWorld(20260417, 'red-canyon');
  assert.ok(canyon.secretCave !== null, 'Red Canyon must place a Secret Cave');
  const cave = canyon.secretCave!;
  assert.equal(canyon.getTile(cave.x, cave.y), TileType.SecretCave);
  assert.equal(
    canyon.getTile(cave.x, cave.y - 1),
    TileType.RockWall,
    'Secret Cave must sit directly in front of a solid cliff RockWall behind it'
  );
  assert.equal(
    canyon.getTile(cave.x - 1, cave.y - 1),
    TileType.RockWall,
    'Secret Cave cliff massif must extend behind left flank'
  );
  assert.equal(
    canyon.getTile(cave.x + 1, cave.y - 1),
    TileType.RockWall,
    'Secret Cave cliff massif must extend behind right flank'
  );
  assert.ok(
    isTileWalkable(canyon.getTile(cave.x, cave.y + 1)) && isTileWalkable(canyon.getTile(cave.x, cave.y + 2)),
    'Secret Cave must have a clear walkable approach courtyard directly in front'
  );

  // 3. Multi-bridge bird-following route roams safely across suspension bridges and paces for the player
  assert.ok(canyon.canyonBirdRoute.length >= 12, `Expected >= 12 bird route waypoints, got ${canyon.canyonBirdRoute.length}`);
  const bridgeWaypoints = canyon.canyonBirdRoute.filter((wp) => wp.overBridge);
  assert.ok(bridgeWaypoints.length >= 3, `Bird route must cross multiple bridges (found ${bridgeWaypoints.length})`);
  for (const wp of canyon.canyonBirdRoute) {
    const t = canyon.getTile(Math.floor(wp.x), Math.floor(wp.y));
    assert.notEqual(
      t,
      TileType.CanyonAbyss,
      `Bird waypoint (${wp.x},${wp.y}) '${wp.label ?? ''}' must never float over unwalkable CanyonAbyss`
    );
  }
  const wildlife = createCanyonWildlife((x, y) => canyon.getTerrainElevation(x, y));
  const condor = wildlife.find((w) => w.id === 3 && w.kind === 'giant-bird')!;
  assert.ok(condor, 'Lead Canyon Condor must exist');
  const startX = condor.x;
  for (let i = 0; i < 12; i++) {
    stepCanyonWildlife(
      wildlife,
      condor.x - 4,
      condor.y,
      0.2,
      (x, y) => canyon.isWalkable(x, y),
      (x, y) => canyon.getTerrainElevation(x, y),
      {
        secretCave: cave,
        birdFollowProgress: 0.35,
        secretCaveUnlocked: false,
        birdRoute: canyon.canyonBirdRoute,
        mainBridge: canyon.canyonBridges[0] ?? null,
      }
    );
  }
  assert.equal(condor.state, 'guide');
  assert.ok(Math.hypot(condor.x - startX, 0) > 1.5, 'Condor should steadily advance along the multi-bridge route when player follows closely');

  // 4. 3D Emerald Blossom Sanctuary at exact screenshot coordinates (171.5, 123.5) facing 112° at Z=7.2:
  //    Zero blank grey mist void below horizon, zero dark charcoal bar above horizon, lazy chunk streaming preserved!
  const sanctuary = new ProceduralWorld(20260417, 'emerald-sanctuary');
  sanctuary.ensureChunksAround(171.5, 123.5, 1);
  const terminal = new AsciiTerminalBuffer();
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(0);
  const emptyF32 = new Float32Array(0);
  const t0 = performance.now();
  renderer.render(
    terminal,
    sanctuary,
    {
      camX: 171.5,
      camY: 123.5,
      camAngle: (112 * Math.PI) / 180,
      headBobOffset: 0,
      timeOfDay: 0.45,
      elapsedSec: 5.0,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: true,
      lightingFast: false,
      inWater: false,
      crocLeapOverlayProgress: 0,
      weather: 'clear',
      weatherIntensity: 0,
      lightningFlash: 0,
      season: 'spring',
      snowBuildup: 0,
      sakuraProximity: 0,
      equippedSword: 'iron',
      shieldActive: false,
      shieldBlockFlash: 0,
      portalWarpFlash: 0,
      hitSparkTimer: 0,
      parryActive: false,
      parryFlash: 0,
      riposteReady: false,
      cycloneFlash: 0,
      plungeFlash: 0,
      verticalLiftOffset: 0,
      playerElevationZ: 7.2,
      unlockedRealms: ['sakura-edo', 'red-canyon', 'emerald-sanctuary'],
      secretCaveUnlocked: true,
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32
  );
  const elapsed = performance.now() - t0;
  assert.ok(elapsed < 60, `3D Sanctuary far-horizon render must stay fast (took ${elapsed.toFixed(1)}ms)`);
  assert.ok(
    sanctuary.getLoadedChunkCount() <= 16,
    `3D far-horizon march must never load distant chunks (loaded ${sanctuary.getLoadedChunkCount()})`
  );

  // Verify center-left horizon rows (rows 40..58 across cols 35..85) have zero blank grey void & zero dark charcoal slab!
  const back = (terminal as unknown as {
    back: { chars: Uint16Array; bgR: Uint8Array; bgG: Uint8Array; bgB: Uint8Array };
  }).back;
  let blankGreyCells = 0;
  let darkCharcoalRidgeCells = 0;
  for (let row = 40; row <= 58; row++) {
    for (let col = 35; col <= 85; col++) {
      const idx = row * terminal.cols + col;
      const ch = back.chars[idx];
      const br = back.bgR[idx];
      const bg = back.bgG[idx];
      const bb = back.bgB[idx];
      if (row >= 48 && ch === 32 && Math.abs(br - bg) < 28 && bg < 122) {
        blankGreyCells++;
      }
      if (row < 48 && br < 42 && bg < 62 && bb < 72) {
        darkCharcoalRidgeCells++;
      }
    }
  }
  assert.equal(blankGreyCells, 0, `Expected 0 blank grey void cells below horizon (found ${blankGreyCells})`);
  assert.equal(
    darkCharcoalRidgeCells,
    0,
    `Expected 0 dark charcoal ridge slab cells above horizon (found ${darkCharcoalRidgeCells})`
  );
});

test('Elemental trailing ASCII characters render vibrantly behind sword swings across stances, forged blades, 3D view, and world-space arcs', () => {
  // 1. All 6 elemental profiles resolve properly from stance & equipped sword
  assert.equal(resolveElementalTrailProfile('kaze', 'iron').kind, 'wind');
  assert.equal(resolveElementalTrailProfile('hi', 'iron').kind, 'flame');
  assert.equal(resolveElementalTrailProfile('rai', 'iron').kind, 'thunder');
  assert.equal(resolveElementalTrailProfile('kaze', 'flame').kind, 'flame');
  assert.equal(resolveElementalTrailProfile('hi', 'ice').kind, 'ice');
  assert.equal(resolveElementalTrailProfile('kaze', 'surya').kind, 'surya');
  assert.equal(resolveElementalTrailProfile('rai', 'mythic').kind, 'mythic');

  // 2. Every profile produces strictly printable non-space ASCII glyphs & vibrant RGB gradients
  for (const profile of Object.values(ELEMENTAL_TRAIL_PROFILES)) {
    for (const tier of [0, 1, 2] as const) {
      for (let i = 0; i < 8; i++) {
        const ch = pickTrailCharCode(profile, tier, i, 2.4 + i * 0.13);
        assert.ok(ch >= 33 && ch <= 126, `${profile.kind} tier ${tier} must produce printable non-space ASCII (got ${ch})`);
      }
    }
    const [hr, hg, hb] = sampleTrailRgb(profile, 1.0, 0);
    const [lr, lg, lb] = sampleTrailRgb(profile, 0.25, 1);
    assert.ok(Math.max(hr, hg, hb) >= 220, `${profile.kind} hot edge must be luminous`);
    assert.ok(Math.max(lr, lg, lb) >= 160, `${profile.kind} trailing wake must stay vibrant`);
  }

  // 3. World-space lingering slash trail glyphs sweep along the combat arc with element-matched physics
  const windArc = buildWorldSlashTrailGlyphs(128, 128, 0, 0, 3.7, 0.9, 1, 'kaze', 'iron', 3.5);
  const flameFinisher = buildWorldSlashTrailGlyphs(128, 128, 0, 0, 4.5, 1.12, 3, 'hi', 'flame', 3.5);
  assert.ok(windArc.length >= 10, `Combo hit 1 should spawn >= 10 world trail glyphs (got ${windArc.length})`);
  assert.ok(flameFinisher.length >= 15, `Combo hit 3 finisher should spawn >= 15 world trail glyphs (got ${flameFinisher.length})`);
  for (const g of [...windArc, ...flameFinisher]) {
    assert.ok(g.charCode >= 33 && g.charCode <= 126, 'World trail glyph must be printable ASCII');
    assert.ok(g.life >= 0.24, 'World trail glyph must linger visibly after the swing');
  }
  assert.ok(flameFinisher[0].vz > 0.5, 'Flame trail glyphs should rise upward like embers');

  // 4. First-person 3D renderer paints vibrant elemental trailing ASCII cells during active sword swings
  const world = new ProceduralWorld(20260417, 'sakura-edo');
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(0);
  const emptyF32 = new Float32Array(0);

  const renderFrame = (slashProgress: number, slashComboStep: number, stance: 'kaze' | 'hi' | 'rai') => {
    const term = new AsciiTerminalBuffer();
    renderer.render(
      term,
      world,
      {
        camX: world.spawnX,
        camY: world.spawnY,
        camAngle: 0,
        headBobOffset: 0,
        timeOfDay: 0.48,
        elapsedSec: 4.2,
        stance,
        slashProgress,
        slashComboStep,
        skillFlash: 0,
        burstFlash: 0,
        playerHitFlash: 0,
        showKatana: true,
        lightingFast: false,
        inWater: false,
        crocLeapOverlayProgress: 0,
        weather: 'clear',
        weatherIntensity: 0,
        lightningFlash: 0,
        season: 'spring',
        snowBuildup: 0,
        sakuraProximity: 0,
        equippedSword: 'iron',
        shieldActive: false,
        shieldBlockFlash: 0,
        portalWarpFlash: 0,
        hitSparkTimer: 0,
        parryActive: false,
        parryFlash: 0,
        riposteReady: false,
        cycloneFlash: 0,
        plungeFlash: 0,
        verticalLiftOffset: 0,
        playerElevationZ: 0,
        unlockedRealms: ['sakura-edo'],
        secretCaveUnlocked: false,
      },
      [],
      [],
      [],
      emptyU8,
      emptyF32,
      emptyF32,
      emptyF32,
      emptyF32,
      emptyU8,
      emptyU8,
      emptyU8,
      emptyU8,
      0,
      [],
      emptyF32
    );
    return term;
  };

  const idleTerm = renderFrame(0, 0, 'hi');
  const idleBack = (idleTerm as unknown as { back: { chars: Uint16Array; fgR: Uint8Array; fgG: Uint8Array; fgB: Uint8Array } }).back;

  for (const stance of ['kaze', 'hi', 'rai'] as const) {
    const swingTerm = renderFrame(0.48, 3, stance);
    const swingBack = (swingTerm as unknown as {
      back: { chars: Uint16Array; fgR: Uint8Array; fgG: Uint8Array; fgB: Uint8Array; bold: Uint8Array };
    }).back;
    let vibrantTrailCells = 0;
    for (let i = 0; i < swingBack.chars.length; i++) {
      if (swingBack.chars[i] !== idleBack.chars[i] && swingBack.chars[i] >= 33 && swingBack.bold[i] === 1) {
        const maxCh = Math.max(swingBack.fgR[i], swingBack.fgG[i], swingBack.fgB[i]);
        if (maxCh >= 200) vibrantTrailCells++;
      }
    }
    assert.ok(
      vibrantTrailCells >= 120,
      `${stance} 3D sword swing must paint substantial vibrant trailing ASCII characters (got ${vibrantTrailCells})`
    );
  }
});

test('traditional Japanese koto & shakuhachi soundscapes resolve cleanly across realms and persist in settings', () => {
  assert.ok(SOUNDSCAPE_ORDER.includes('auto'));
  assert.ok(SOUNDSCAPE_ORDER.includes('kyoto-zen'));
  assert.ok(SOUNDSCAPE_ORDER.includes('bamboo-mist'));
  assert.ok(SOUNDSCAPE_ORDER.includes('crimson-shrine'));
  assert.ok(SOUNDSCAPE_ORDER.includes('mountain-stream'));
  assert.ok(SOUNDSCAPE_ORDER.includes('off'));

  // Auto mode selects fitting traditional scales for different realms
  assert.equal(resolveJapaneseSoundscape('auto', 'emerald-sanctuary', 0), 'mountain-stream');
  assert.equal(resolveJapaneseSoundscape('auto', 'red-canyon', 0), 'crimson-shrine');
  assert.equal(resolveJapaneseSoundscape('auto', 'himavat-peaks', 0), 'bamboo-mist');
  assert.equal(resolveJapaneseSoundscape('auto', 'sakura-edo', 0), 'kyoto-zen');
  assert.equal(resolveJapaneseSoundscape('off', 'sakura-edo', 0), null);

  // Explicit presets override auto cleanly & cycling visits all options
  assert.equal(resolveJapaneseSoundscape('bamboo-mist', 'red-canyon', 0), 'bamboo-mist');
  let cur = SOUNDSCAPE_ORDER[0];
  const visited = new Set<string>([cur]);
  for (let i = 0; i < SOUNDSCAPE_ORDER.length; i++) {
    cur = getNextSoundscapeId(cur);
    visited.add(cur);
  }
  assert.equal(visited.size, SOUNDSCAPE_ORDER.length);
  for (const id of SOUNDSCAPE_ORDER) {
    assert.ok(JAPANESE_SOUNDSCAPES[id].japaneseName.length > 0);
  }

  // Persists in localStorage settings
  const map = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
  const base = loadSettings(store);
  assert.equal(base.soundscape, 'auto');
  saveSettings({ ...base, soundscape: 'mountain-stream' }, store);
  assert.equal(loadSettings(store).soundscape, 'mountain-stream');
});

test('on-device profile persistence retains unlocked realms, secret cave, swords, shield, quests, and best score', () => {
  const map = new Map<string, string>();
  const store: KeyValueStore = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };

  saveDeviceProfile(
    {
      unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon', 'swarna-mandir'],
      completedRealms: ['sakura-edo'],
      unlockedSwords: ['iron', 'surya'],
      equippedSword: 'surya',
      shieldUnlocked: true,
      shieldActive: true,
      completedQuests: ['quest-surya-blade'],
      bestScore: 14250,
      birdFollowSec: 135,
      secretCaveUnlocked: true,
      lastRealmId: 'emerald-sanctuary',
    },
    store
  );

  // Merging a subsequent partial save never deletes previously unlocked realms, swords, or secret cave!
  saveDeviceProfile(
    {
      bestScore: 4200,
      unlockedSwords: ['iron'],
      lastRealmId: 'red-canyon',
    },
    store
  );

  const restored = loadDeviceProfile(store);
  assert.ok(restored.unlockedRealms.includes('swarna-mandir'));
  assert.ok(restored.unlockedRealms.includes('emerald-sanctuary'));
  assert.ok(restored.completedRealms.includes('sakura-edo'));
  assert.ok(restored.unlockedSwords.includes('surya'));
  assert.equal(restored.shieldUnlocked, true);
  assert.ok(restored.completedQuests.includes('quest-surya-blade'));
  assert.equal(restored.bestScore, 14250);
  assert.equal(restored.secretCaveUnlocked, true);
  assert.equal(restored.lastRealmId, 'red-canyon');
});

test('3D renderer animates both Red Canyon rock-impact fall death and Sanctuary strong-wave drowning death', () => {
  const canyonWorld = new ProceduralWorld(20260417, 'red-canyon');
  const sanctuaryWorld = new ProceduralWorld(20260417, 'emerald-sanctuary');
  const renderer = new WolfensteinAsciiRenderer();
  const emptyU8 = new Uint8Array(0);
  const emptyF32 = new Float32Array(0);

  const renderWithDeath = (
    world: ProceduralWorld,
    valleyDeath: {
      kind: 'canyon-rock-fall' | 'sanctuary-wave-drown';
      age: number;
      duration: number;
      impactTime: number;
      impacted: boolean;
      x: number;
      y: number;
      startZ: number;
      currentZ: number;
      floorZ: number;
      causeName: string;
      causeDetail: string;
    }
  ) => {
    const term = new AsciiTerminalBuffer();
    renderer.render(
      term,
      world,
      {
        camX: world.spawnX,
        camY: world.spawnY,
        camAngle: 0,
        headBobOffset: 0,
        timeOfDay: 0.55,
        elapsedSec: 5.5,
        stance: 'kaze',
        slashProgress: 0,
        slashComboStep: 0,
        skillFlash: 0,
        burstFlash: 0,
        playerHitFlash: 0,
        showKatana: true,
        lightingFast: false,
        inWater: false,
        weather: 'clear',
        weatherIntensity: 0,
        lightningFlash: 0,
        season: 'summer',
        snowBuildup: 0,
        playerElevationZ: valleyDeath.currentZ,
        valleyDeath,
      },
      [],
      [],
      [],
      emptyU8,
      emptyF32,
      emptyF32,
      emptyF32,
      emptyF32,
      emptyU8,
      emptyU8,
      emptyU8,
      emptyU8,
      0,
      [],
      emptyF32
    );
    return term;
  };

  // 1. Red Canyon rock impact phase paints jagged red rocks & shatter banner
  const canyonImpactTerm = renderWithDeath(canyonWorld, {
    kind: 'canyon-rock-fall',
    age: 1.15,
    duration: 1.95,
    impactTime: 0.88,
    impacted: true,
    x: canyonWorld.spawnX,
    y: canyonWorld.spawnY,
    startZ: CANYON_RIM_Z,
    currentZ: CANYON_ABYSS_Z,
    floorZ: CANYON_ABYSS_Z,
    causeName: 'Red Canyon Abyss Rocks',
    causeDetail: 'Struck jagged rocks below',
  });
  const canyonText = Array.from(canyonImpactTerm.back.chars, (c) => String.fromCharCode(c)).join('');
  assert.ok(
    canyonText.includes('SHATTERED ON THE CANYON ROCKS'),
    'Red Canyon fall rock impact should render dramatic 3D impact overlay'
  );

  // 2. Sanctuary strong water waves drowning phase paints surging wave glyphs & banner
  const sanctuaryWaveTerm = renderWithDeath(sanctuaryWorld, {
    kind: 'sanctuary-wave-drown',
    age: 1.2,
    duration: 2.15,
    impactTime: 0.52,
    impacted: true,
    x: sanctuaryWorld.spawnX,
    y: sanctuaryWorld.spawnY,
    startZ: CANYON_RIM_Z,
    currentZ: CANYON_ABYSS_Z + 3.0,
    floorZ: CANYON_ABYSS_Z + 3.8,
    causeName: 'Sanctuary Gorge Waves',
    causeDetail: 'Swept under by violent water waves',
  });
  const sanctuaryText = Array.from(sanctuaryWaveTerm.back.chars, (c) => String.fromCharCode(c)).join('');
  assert.ok(
    sanctuaryText.includes('ENGULFED BY STRONG VALLEY WAVES'),
    'Sanctuary wave drowning should render dramatic 3D surging waves overlay'
  );
  let waveCharCount = 0;
  for (let i = 0; i < sanctuaryWaveTerm.back.chars.length; i++) {
    const ch = sanctuaryWaveTerm.back.chars[i];
    if (ch === 126 || ch === 61) waveCharCount++; // '~' or '='
  }
  assert.ok(waveCharCount >= 400, `Sanctuary wave drown should fill viewport with turbulent wave glyphs (got ${waveCharCount})`);
});

test('Red Canyon deep valleys stay completely dry with rocks unless raining, and rainwater rises smoothly during rain', () => {
  const canyonWorld = new ProceduralWorld(20260417, 'red-canyon');
  let abyssX = -1;
  let abyssY = -1;
  for (let r = 2; r < 30 && abyssX < 0; r++) {
    for (let dy = -r; dy <= r && abyssX < 0; dy++) {
      for (let dx = -r; dx <= r && abyssX < 0; dx++) {
        const tx = Math.floor(canyonWorld.spawnX) + dx;
        const ty = Math.floor(canyonWorld.spawnY) + dy;
        if (canyonWorld.getTile(tx, ty) === TileType.CanyonAbyss) {
          abyssX = tx;
          abyssY = ty;
        }
      }
    }
  }
  assert.ok(abyssX >= 0, 'Red Canyon must contain deep CanyonAbyss gorge tiles near spawn');

  assert.equal(
    canyonWorld.getCanyonRainWaterLevel(abyssX, abyssY, 0),
    null,
    'Deep canyon gorge must be 100% dry when not raining'
  );
  const rLow = canyonWorld.getCanyonRainWaterLevel(abyssX, abyssY, 0.1);
  const rMid = canyonWorld.getCanyonRainWaterLevel(abyssX, abyssY, 0.5);
  const rHigh = canyonWorld.getCanyonRainWaterLevel(abyssX, abyssY, 1.0);
  assert.ok(rLow !== null && rMid !== null && rHigh !== null, 'Deep gorge must fill when raining');
  assert.ok(
    rLow > CANYON_ABYSS_Z && rLow < rMid && rMid < rHigh && rHigh < CANYON_RIM_Z,
    'Deep gorge rainwater must rise smoothly from floor without reaching rim'
  );

  const renderer = new WolfensteinAsciiRenderer();
  const term = new AsciiTerminalBuffer();
  term.resizeForViewport(960, 540, 'large');
  const emptyU8 = new Uint8Array(0);
  const emptyF32 = new Float32Array(0);
  renderer.render(
    term,
    canyonWorld,
    {
      camX: abyssX + 0.5,
      camY: abyssY + 0.5,
      camAngle: 0,
      headBobOffset: 0,
      timeOfDay: 0.55,
      elapsedSec: 3.0,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: false,
      lightingFast: false,
      inWater: false,
      weather: 'clear',
      weatherIntensity: 0,
      lightningFlash: 0,
      season: 'summer',
      snowBuildup: 0,
      canyonRainFill: 0,
      playerElevationZ: CANYON_ABYSS_Z + 4.0,
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32
  );

  let warmRockCells = 0;
  let blueWaterCells = 0;
  const startRow = Math.floor(term.rows * 0.70);
  for (let r = startRow; r < term.rows; r++) {
    for (let c = 0; c < term.cols; c++) {
      const idx = r * term.cols + c;
      const ch = term.back.chars[idx];
      const fgR = term.back.fgR[idx];
      const fgB = term.back.fgB[idx];
      const bgR = term.back.bgR[idx];
      const bgG = term.back.bgG[idx];
      const bgB = term.back.bgB[idx];
      if (fgR > fgB + 25 && fgR > 60) warmRockCells++;
      if ((ch === 126 || ch === 61 || ch === 45) && bgB > bgR + 20 && bgG > bgR + 15) blueWaterCells++;
    }
  }
  assert.ok(warmRockCells > 120, `Dry Red Canyon gorge must show warm rocky canyon floor (got ${warmRockCells})`);
  assert.equal(blueWaterCells, 0, `Dry Red Canyon gorge must have zero water cells when not raining (got ${blueWaterCells})`);

  // Now enable rain (canyonRainFill = 0.85) and verify rainwater visibly fills the deep canyon valley!
  renderer.render(
    term,
    canyonWorld,
    {
      camX: abyssX + 0.5,
      camY: abyssY + 0.5,
      camAngle: 0,
      headBobOffset: 0,
      timeOfDay: 0.55,
      elapsedSec: 3.0,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showKatana: false,
      lightingFast: false,
      inWater: false,
      weather: 'rain',
      weatherIntensity: 0.9,
      lightningFlash: 0,
      season: 'summer',
      snowBuildup: 0,
      canyonRainFill: 0.85,
      playerElevationZ: CANYON_ABYSS_Z + 4.5,
    },
    [],
    [],
    [],
    emptyU8,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyF32,
    emptyU8,
    emptyU8,
    emptyU8,
    emptyU8,
    0,
    [],
    emptyF32
  );
  let rainWaterCells = 0;
  for (let r = startRow; r < term.rows; r++) {
    for (let c = 0; c < term.cols; c++) {
      const idx = r * term.cols + c;
      const bgR = term.back.bgR[idx];
      const bgG = term.back.bgG[idx];
      const bgB = term.back.bgB[idx];
      if (bgB > bgR + 18 && bgG > bgR + 14) rainWaterCells++;
    }
  }
  assert.ok(rainWaterCells > 80, `Raining Red Canyon gorge must visibly pool rainwater (got ${rainWaterCells})`);
});

test('areAllMainRealmsCompleted and shrine completion allow continuing in Himavat and every realm', () => {
  const campaign = createInitialCampaign();
  const armory = createInitialArmory();

  assert.equal(areAllMainRealmsCompleted(campaign), false);

  // Completing required shrines in Himavat Alpine Peaks (unlocked initially alongside red-canyon)
  // marks Himavat completed without claiming all 12 realms are conquered
  const himavatDef = REALMS['himavat-peaks'];
  const himavatResult = evaluateRealmCompletion(
    campaign,
    armory,
    'himavat-peaks',
    himavatDef.requiredShrines,
    himavatDef.requiredKills
  );
  assert.equal(himavatResult.newlyCompleted, true);
  assert.equal(himavatResult.unlockedNextRealm, null);
  assert.equal(isRealmCompleted(campaign, 'himavat-peaks'), true);
  assert.equal(areAllMainRealmsCompleted(campaign), false);

  // Completing shrines in Takamagahara (final ordered realm) also preserves ongoing exploration
  // until all 12 realms are completed
  campaign.unlockedRealms.push('takamagahara');
  const takaDef = REALMS.takamagahara;
  const takaResult = evaluateRealmCompletion(
    campaign,
    armory,
    'takamagahara',
    takaDef.requiredShrines,
    takaDef.requiredKills
  );
  assert.equal(takaResult.newlyCompleted, true);
  assert.equal(takaResult.unlockedNextRealm, null);
  assert.equal(isRealmCompleted(campaign, 'takamagahara'), true);
  assert.equal(areAllMainRealmsCompleted(campaign), false);

  // Completing secret Emerald Blossom Sanctuary still leaves remaining main realms incomplete
  campaign.unlockedRealms.push('emerald-sanctuary');
  const sanctDef = REALMS['emerald-sanctuary'];
  const sanctResult = evaluateRealmCompletion(
    campaign,
    armory,
    'emerald-sanctuary',
    sanctDef.requiredShrines,
    sanctDef.requiredKills
  );
  assert.equal(sanctResult.newlyCompleted, true);
  assert.equal(areAllMainRealmsCompleted(campaign), false);

  // Once every main realm in REALM_ORDER is completed, areAllMainRealmsCompleted becomes true
  for (const id of REALM_ORDER) {
    if (!campaign.unlockedRealms.includes(id)) {
      campaign.unlockedRealms.push(id);
    }
    const def = REALMS[id];
    evaluateRealmCompletion(campaign, armory, id, def.requiredShrines, def.requiredKills);
  }
  assert.equal(areAllMainRealmsCompleted(campaign), true);
});

test('spawn safe zone, solo first enemy pacing, progressive skill unlocks, portal gating, and objective targeting', () => {
  // 1. Spawn safe radius & solo first encounter spacing
  const offsets = buildInitialEncounterOffsets(false);
  assert.ok(offsets.length >= 2);
  const firstDist = Math.hypot(offsets[0][0], offsets[0][1]);
  assert.ok(firstDist > SPAWN_SAFE_RADIUS && firstDist < 24, 'first enemy sits alone just beyond safe zone');
  for (let i = 1; i < offsets.length; i++) {
    const d = Math.hypot(offsets[i][0], offsets[i][1]);
    assert.ok(d >= 28, `pack enemy ${i} must start >= 28 tiles away (got ${d.toFixed(1)})`);
  }
  assert.equal(isInsideSpawnSafeZone(128.5, 128.5, 128.5, 128.5), true);
  assert.equal(isInsideSpawnSafeZone(128.5 + 10, 128.5 + 10, 128.5, 128.5), true);
  assert.equal(isInsideSpawnSafeZone(128.5 + 18, 128.5, 128.5, 128.5), false);

  // 2. All 5 skill groups unlock immediately from frame 1 (revealed via toggleable Arts Drawer)
  assert.deepEqual(
    resolveUnlockedSkills({
      enemiesDefeated: 0,
      shrinesAttuned: 0,
      level: 1,
      completedQuests: [],
      completedRealms: [],
    }),
    SKILL_ORDER
  );
  assert.equal(SKILL_ORDER.length, 5);

  // 3. Portals stay sealed on Sakura Edo until first quest is claimed, then open; shrine count = 5
  assert.equal(REALMS['sakura-edo'].requiredShrines, 5);
  const world = new ProceduralWorld(9001, 'sakura-edo');
  assert.equal(world.shrines.length, 5);
  const armory = createInitialArmory();
  const campaign = createInitialCampaign();
  assert.equal(arePortalsOpen('sakura-edo', armory, campaign), false);
  for (const p of world.portals) {
    assert.ok(Math.hypot(p.x - world.spawnX, p.y - world.spawnY) >= 12, 'portals set away from immediate spawn');
  }

  // Initial objective guides toward Ember of Kagutsuchi relic altar to open portals
  const initialObj = resolveActiveObjective({
    realmId: 'sakura-edo',
    playerX: world.spawnX,
    playerY: world.spawnY,
    playerAngle: 0,
    shrines: world.shrines,
    relicAltars: world.relicAltars,
    portals: world.portals,
    portalsOpen: false,
    realmKills: 0,
    secretCaveUnlocked: false,
    secretCave: null,
    wildlife: [],
    birdFollowSec: 0,
  });
  assert.equal(initialObj.nearestTarget?.kind, 'relic');
  assert.ok(initialObj.objectiveText.includes('open Portals'));

  // After claiming first quest, portals open & objective shifts to purifying all 5 Torii Shrines
  unlockQuestReward(armory, 'quest-flame-sword');
  assert.equal(arePortalsOpen('sakura-edo', armory, campaign), true);
  const shrineObj = resolveActiveObjective({
    realmId: 'sakura-edo',
    playerX: world.spawnX,
    playerY: world.spawnY,
    playerAngle: 0,
    shrines: world.shrines,
    relicAltars: world.relicAltars,
    portals: world.portals,
    portalsOpen: true,
    realmKills: 0,
    secretCaveUnlocked: false,
    secretCave: null,
    wildlife: [],
    birdFollowSec: 0,
  });
  assert.equal(shrineObj.nearestTarget?.kind, 'shrine');
  assert.ok(shrineObj.objectiveText.includes('(0/5)'));
});

test('enemy crowd separation prevents bunching and starter AI timings leave clear parry/punish windows', () => {
  // Starter enemy specs give readable windup windows (>= 0.46s)
  assert.ok(ENEMY_SPECS.ashigaru.windupSec >= 0.48);
  assert.ok(ENEMY_SPECS.ronin.windupSec >= 0.58);
  assert.ok(ENEMY_SPECS.kappa.windupSec >= 0.46);

  // Close neighbors repel away from each other
  const a = createEnemy(1, 'ashigaru', 20, 20, 1.0);
  const b = createEnemy(2, 'ashigaru', 20.4, 20.1, 1.0);
  const sep = computeEnemyCrowdSeparation(a, [a, b], 1.65);
  assert.ok(sep.sx < -0.5, `expected negative sx separation push, got ${sep.sx}`);

  // Two adjacent enemies chasing the player separate rather than overlapping on the same tile
  const openGrid = (_x: number, _y: number) => true;
  const noWalls = (_tx: number, _ty: number) => false;
  const startDist = Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < 20; i++) {
    stepEnemyBehavior(a, 30, 20, 0.05, 0, 2, openGrid, noWalls, [a, b]);
    stepEnemyBehavior(b, 30, 20, 0.05, 0, 2, openGrid, noWalls, [a, b]);
  }
  const endDist = Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(endDist > startDist + 0.4, `enemies should spread apart (${startDist.toFixed(2)} -> ${endDist.toFixed(2)})`);

  // Completed windup transitions into a fair punish recover window (>= 0.5s)
  const striker = createEnemy(3, 'ashigaru', 28.6, 20, 1.0);
  striker.state = 'windup';
  striker.stateTimer = 0.02;
  striker.hasAttackToken = true;
  const result = stepEnemyBehavior(striker, 29.8, 20, 0.05, 1, 2, openGrid, noWalls);
  assert.equal(striker.state, 'recover');
  assert.ok(striker.stateTimer >= 0.5, `recover window should be >= 0.5s (got ${striker.stateTimer})`);
  assert.ok(result.meleeHitDamage > 0);
});

test('Zen Maps registry, Mount Fuji 100-storey spiral climb, multi-scale forest trees, walkable bushes, branching rivers, and altitude whiteout', () => {
  assert.deepEqual([...ZEN_REALM_IDS], [
    'himavat-peaks',
    'red-canyon',
    'fuji-forest',
  ]);
  assert.equal(REALMS['fuji-forest'].zen, true);
  assert.equal(REALMS['fuji-forest'].enemyRoster.length, 0);
  const campaign = createInitialCampaign();
  assert.equal(isRealmUnlocked(campaign, 'fuji-forest'), true);

  // Tile walkability: ForestBush is walkable so player can roam through bushes; FujiTree is solid trunk/canopy
  assert.equal(isTileWalkable(TileType.ForestBush), true);
  assert.equal(isTilePlayerTraversable(TileType.ForestBush), true);
  assert.equal(isTileWalkable(TileType.FujiTree), false);

  const world = new ProceduralWorld(774123, 'fuji-forest');
  assert.equal(world.shrines.length, 5);

  // Scan forest floor to confirm bushes + all 4 tree size tiers (small, medium, big, huge) + river spread
  const seenTreeTiers = new Set<string>();
  let bushCount = 0;
  let westWater = 0;
  let centerWater = 0;
  let eastWater = 0;
  let bridgeTiles = 0;
  for (let wy = 24; wy < 232; wy += 2) {
    for (let wx = 20; wx < 236; wx += 2) {
      const tile = world.getTile(wx, wy);
      if (tile === TileType.ForestBush) bushCount++;
      if (tile === TileType.FujiTree) {
        seenTreeTiers.add(getFujiTreeSizeTier(world.getBiomeAndVariant(wx, wy).variant));
      }
      if (tile === TileType.Water) {
        if (wx < 90) westWater++;
        else if (wx > 165) eastWater++;
        else centerWater++;
      }
      if (tile === TileType.Bridge) bridgeTiles++;
    }
  }
  assert.ok(bushCount >= 40, `expected abundant walkable forest bushes, got ${bushCount}`);
  assert.deepEqual([...seenTreeTiers].sort(), ['big', 'huge', 'medium', 'sacred', 'small']);
  assert.ok(westWater > 0 && centerWater > 0 && eastWater > 0, 'river branches should spread West, Center, and East');
  assert.ok(bridgeTiles > 0, 'forest trails should bridge river branches');

  // Mount Fuji peak reaches ~100 storeys & continuous spiral stairway climbs cleanly without vertical walls
  assert.equal(FUJI_SUMMIT_Z, 100.0);
  const rimZ = computeFujiElevation(Math.floor(FUJI_CENTER_X + FUJI_CRATER_RIM_R), FUJI_CENTER_Y);
  assert.ok(rimZ >= 99.0, `crater rim should soar to ~100 storeys (got ${rimZ})`);
  assert.equal(FUJI_STATION_PADS.length, 5);

  let prevZ = 0;
  let maxStepJump = 0;
  for (let step = 0; step <= 600; step++) {
    const s = step / 600;
    const pt = fujiSpiralPoint(s);
    const stair = sampleFujiStairway(pt.x, pt.y);
    assert.equal(stair.onStairs, true, `spiral sample s=${s.toFixed(3)} should sit on spiral stairway`);
    const tile = world.getTile(pt.x, pt.y);
    assert.equal(isTilePlayerTraversable(tile), true, `spiral tile at s=${s.toFixed(3)} must be traversable (tile=${tile})`);
    const gz = world.getTerrainElevation(pt.x, pt.y);
    if (step > 0) {
      maxStepJump = Math.max(maxStepJump, Math.abs(gz - prevZ));
    }
    prevZ = gz;
  }
  assert.ok(maxStepJump <= 0.45, `spiral stairs step delta must stay climbable (got ${maxStepJump.toFixed(2)})`);
  assert.ok(prevZ >= 98.5, `top of spiral stairs must reach ~100F summit (got ${prevZ})`);

  // Altitude atmosphere transitions: Forest -> Whiteout (fog + snow only) -> Summit best view
  const forestAtmo = getFujiAltitudeAtmosphere(8);
  assert.equal(forestAtmo.zone, 'forest');
  assert.equal(forestAtmo.isWhiteout, false);
  const whiteoutAtmo = getFujiAltitudeAtmosphere(72);
  assert.equal(whiteoutAtmo.zone, 'whiteout');
  assert.equal(whiteoutAtmo.isWhiteout, true);
  assert.ok(whiteoutAtmo.fogIntensity >= 0.85 && whiteoutAtmo.snowIntensity >= 0.85);
  assert.ok(whiteoutAtmo.visibilityMaxDist <= 10);
  const summitAtmo = getFujiAltitudeAtmosphere(99);
  assert.equal(summitAtmo.zone, 'summit');
  assert.equal(summitAtmo.isWhiteout, false);
  assert.equal(summitAtmo.isSummitPanorama, true);
  assert.ok(summitAtmo.visibilityMaxDist >= 180);
});

test('Mount Fuji spawns peaceful forest critters and curious river fish swim toward wading players', () => {
  const world = new ProceduralWorld(774123, 'fuji-forest');
  const animals = createFujiWildlife(
    (x, y) => world.getTerrainElevation(x, y),
    (x, y) => world.isWaterAt(x, y)
  );
  const kinds = new Set(animals.map((a) => a.kind));
  assert.equal(kinds.has('rabbit'), true);
  assert.equal(kinds.has('raccoon'), true);
  assert.equal(kinds.has('squirrel'), true);
  assert.equal(kinds.has('small-bird'), true);
  assert.equal(kinds.has('river-fish'), true);

  // Pick a river fish sitting in river water and wade near it inside the river
  const fish = animals.find((a) => a.kind === 'river-fish');
  assert.ok(fish, 'must spawn river-fish in fuji-forest');
  assert.equal(isFujiRiverAt(Math.floor(fish.x), Math.floor(fish.y)) || world.isWaterAt(fish.x, fish.y), true);

  // Place wading player inside river water 7 tiles east/west along stream from fish
  let wadeX = fish.x;
  let wadeY = fish.y;
  for (let r = 4; r <= 10; r++) {
    if (world.isWaterAt(fish.x + r, fish.y)) {
      wadeX = fish.x + r;
      wadeY = fish.y;
      break;
    }
    if (world.isWaterAt(fish.x - r, fish.y)) {
      wadeX = fish.x - r;
      wadeY = fish.y;
      break;
    }
  }
  const initialDist = Math.hypot(wadeX - fish.x, wadeY - fish.y);
  for (let step = 0; step < 30; step++) {
    stepCanyonWildlife(
      animals,
      wadeX,
      wadeY,
      0.05,
      (x, y) => world.isPlayerTraversable(x, y),
      (x, y) => world.getTerrainElevation(x, y),
      {
        secretCave: null,
        birdFollowProgress: 0,
        secretCaveUnlocked: false,
        playerInWater: true,
        isWaterTile: (x, y) => world.isWaterAt(x, y),
      }
    );
  }
  const afterDist = Math.hypot(wadeX - fish.x, wadeY - fish.y);
  assert.equal(fish.state, 'curious');
  assert.ok(
    afterDist < initialDist || afterDist <= 2.4,
    `curious fish should swim near wading player (${initialDist.toFixed(2)} -> ${afterDist.toFixed(2)})`
  );
  assert.equal(isFujiBridgeAt(128, 159), true);
});

test('Mount Fuji Torii trailhead gates keep center corridor clear and device profile persists station/wildlife progress', () => {
  const world = new ProceduralWorld(774123, 'fuji-forest');
  // Ensure center approach corridor from spawn (y=178) to spiral start (y=136) stays clear & walkable
  for (let y = 136; y <= 178; y++) {
    assert.equal(
      world.isPlayerTraversable(128, y),
      true,
      `Fuji center approach (128, ${y}) must remain unobstructed`
    );
  }
  // Flanking ceremonial Torii pillars at Spawn Trailhead (y=178) and Fuji Base (y=139)
  assert.equal(world.getTile(125, 178), TileType.ToriiPillar);
  assert.equal(world.getTile(131, 178), TileType.ToriiPillar);
  assert.equal(world.getTile(125, 139), TileType.ToriiPillar);
  assert.equal(world.getTile(131, 139), TileType.ToriiPillar);

  // Device profile merges and persists attuned Fuji stations + wildlife bonus flag cleanly
  const mem = new Map<string, string>();
  const store = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
    removeItem: (k: string) => {
      mem.delete(k);
    },
  };
  saveDeviceProfile({ fujiAttunedStations: [1, 3], fujiWildlifeBonusClaimed: false }, store);
  saveDeviceProfile({ fujiAttunedStations: [2, 3, 4], fujiWildlifeBonusClaimed: true }, store);
  const loaded = loadDeviceProfile(store);
  assert.deepEqual(loaded.fujiAttunedStations, [1, 2, 3, 4]);
  assert.equal(loaded.fujiWildlifeBonusClaimed, true);
});

test('Mount Fuji trees change leaf color, density, branches & snow caps with weather, and linear bushes mix fragile & resilient tiles', () => {
  const clearStyle = getFujiTreeWeatherStyle('clear', 0, 0, 'spring');
  const rainStyle = getFujiTreeWeatherStyle('rain', 0.9, 0, 'spring');
  const fogStyle = getFujiTreeWeatherStyle('fog', 0.9, 0, 'spring');
  const snowStyle = getFujiTreeWeatherStyle('snow', 0.95, 0.85, 'spring');

  // Clear canopy is strictly fullest; rain/snow/fog progressively thin outer needle fringes
  assert.ok(clearStyle.foliageDensity > rainStyle.foliageDensity);
  assert.ok(rainStyle.foliageDensity > snowStyle.foliageDensity);
  assert.ok(rainStyle.foliageDensity > fogStyle.foliageDensity);

  // Leaf colors are distinct across every weather state
  const colors = new Set([
    clearStyle.leafPrimaryHex,
    rainStyle.leafPrimaryHex,
    fogStyle.leafPrimaryHex,
    snowStyle.leafPrimaryHex,
  ]);
  assert.equal(colors.size, 4);

  // Sparse weather exposes branches; snow adds crisp snow caps
  assert.ok(snowStyle.branchVisibility > clearStyle.branchVisibility);
  assert.ok(snowStyle.snowCapAlpha > 0.7);
  assert.equal(clearStyle.snowCapAlpha, 0);

  // Linear bushes yield a balanced mix of fragile (crushable) and resilient (spring-back) tiles
  let fragileCount = 0;
  const total = 120;
  for (let i = 0; i < total; i++) {
    if (isBushFragile(110 + (i % 12), 145 + Math.floor(i / 12))) fragileCount++;
  }
  assert.ok(fragileCount > 25 && fragileCount < 95, `expected mixed fragile/resilient bushes, got ${fragileCount}/${total}`);
  assert.notEqual(bushTileKey(120, 150), bushTileKey(121, 150));
  assert.notEqual(bushTileKey(120, 150), bushTileKey(120, 151));
});

test('Mount Fuji places colossal 1,000-year-old Sacred Shinboku Cedar Shrines far from spawn with walkable worship glades', () => {
  assert.equal(getFujiTreeSizeTier(SACRED_TREE_VARIANT), 'sacred');
  for (let i = 0; i < 400; i++) {
    assert.notEqual(
      pickFujiTreeVariant(i * 7, i * 13, 98765),
      SACRED_TREE_VARIANT,
      'regular forest trees must never randomly receive sacred variant 15'
    );
  }

  const world = new ProceduralWorld(774123, 'fuji-forest');
  assert.equal(FUJI_SACRED_TREE_SHRINES.length, 2);
  for (const sh of FUJI_SACRED_TREE_SHRINES) {
    const distFromSpawn = Math.hypot(sh.x - FUJI_SPAWN_X, sh.y - FUJI_SPAWN_Y);
    assert.ok(distFromSpawn >= 50, `${sh.name} should sit far from spawn (got ${distFromSpawn.toFixed(1)})`);
    assert.equal(world.getTile(sh.x, sh.y), TileType.FujiTree);
    assert.equal(world.getBiomeAndVariant(sh.x, sh.y).variant, SACRED_TREE_VARIANT);
    assert.equal(world.getTile(sh.x, sh.y + 3), TileType.Brazier);
    assert.equal(world.getTile(sh.x - 2, sh.y + 3), TileType.Lantern);
    assert.equal(world.getTile(sh.x + 2, sh.y + 3), TileType.Lantern);
    // Worship clearing immediately around altar & sides must remain walkable
    assert.equal(isTilePlayerTraversable(world.getTile(sh.x - 1, sh.y + 2)), true);
    assert.equal(isTilePlayerTraversable(world.getTile(sh.x + 1, sh.y + 2)), true);
    assert.equal(isTilePlayerTraversable(world.getTile(sh.x, sh.y + 4)), true);
  }

  // World Atlas explicitly marks both sacred cedar tree shrine clearings
  const atlas = world.buildWorldAtlasData();
  for (const sh of FUJI_SACRED_TREE_SHRINES) {
    const atlasIdx = Math.floor(sh.y / 2) * atlas.size + Math.floor(sh.x / 2);
    assert.equal(atlas.terrain[atlasIdx], AtlasTerrain.StoneRoad);
  }
});

test('Mount Fuji 2.5D isometric mode extrudes continuous slope terrain with zero empty void gaps', () => {
  const world = new ProceduralWorld(774123, 'fuji-forest');
  const term = new AsciiTerminalBuffer();
  const iso = new IsometricHybridRenderer();
  for (const [px, py] of [
    [172.5, 95.5],
    [128.5, 118.5],
    [176.5, 104.5],
    [152.5, 82.5],
  ] as const) {
    const camZ = world.getTerrainElevation(Math.floor(px), Math.floor(py));
    iso.renderAsciiEnvironment(
      term,
      world,
      {
        camX: px,
        camY: py,
        camZ,
        playerX: px,
        playerY: py,
        playerZ: camZ,
        playerGroundZ: camZ,
        playerAngle: 2.3,
        walkDistance: 0,
        timeOfDay: 0.52,
        elapsedSec: 12,
        stance: 'kaze',
        slashProgress: 0,
        slashComboStep: 0,
        skillFlash: 0,
        burstFlash: 0,
        playerHitFlash: 0,
        showHero: true,
        equippedSword: SWORD_ORDER[0],
        shieldActive: false,
        shieldBlockFlash: 0,
        parryActive: false,
        parryFlash: 0,
        riposteReady: false,
        cycloneFlash: 0,
        plungeFlash: 0,
        dashTimer: 0,
        weather: 'rain',
        weatherIntensity: 0.85,
        lightningFlash: 0,
        season: 'autumn',
        snowBuildup: 0,
        viewTransitionFlash: 0,
      },
      []
    );
    const db = (iso as unknown as { depthBuf: Float32Array }).depthBuf;
    let unfilled = 0;
    const total = term.cols * term.rows;
    for (let i = 0; i < total; i++) {
      if (db[i] < -999) unfilled++;
    }
    assert.equal(unfilled, 0, `2.5D Fuji slope at (${px}, ${py}) must have zero empty void gaps (got ${unfilled})`);
  }
});

test('2.5D isometric 4-way camera rotation keeps round-trip aiming, WASD direction, and Mount Fuji back slope (106, 26) unobstructed', () => {
  const camX = 106.5;
  const camY = 26.5;
  const camZ = 13.0;
  const wx = 112.25;
  const wy = 31.75;
  const wz = 14.5;

  for (let yaw = 0; yaw < 4; yaw++) {
    const rot = rotateIsoGrid(wx - camX, wy - camY, yaw);
    const inv = unrotateIsoGrid(rot.rx, rot.ry, yaw);
    assert.ok(Math.abs(inv.dx - (wx - camX)) < 1e-9, `yaw ${yaw} rotate/unrotate dx mismatch`);
    assert.ok(Math.abs(inv.dy - (wy - camY)) < 1e-9, `yaw ${yaw} rotate/unrotate dy mismatch`);

    const proj = projectIsometric(wx, wy, wz, camX, camY, camZ, 6.4, 2.4, 4.6, 110, 54, yaw);
    const unproj = unprojectIsometricToWorld(
      proj.x,
      proj.y,
      wz,
      camX,
      camY,
      camZ,
      6.4,
      2.4,
      4.6,
      110,
      54,
      yaw
    );
    assert.ok(Math.abs(unproj.worldX - wx) < 1e-6, `yaw ${yaw} unproject worldX mismatch`);
    assert.ok(Math.abs(unproj.worldY - wy) < 1e-6, `yaw ${yaw} unproject worldY mismatch`);

    // Pressing Right must move strictly +screenX; pressing Up must move strictly -screenY
    const rightDir = isometricDirectionalInput(1, 0, yaw);
    const rightPt = projectIsometric(
      camX + rightDir.dx,
      camY + rightDir.dy,
      camZ,
      camX,
      camY,
      camZ,
      6.4,
      2.4,
      4.6,
      110,
      54,
      yaw
    );
    assert.ok(rightPt.x > 110 + 0.5 && Math.abs(rightPt.y - 54) < 1e-6, `yaw ${yaw} Right must move strictly +X on screen`);

    const upDir = isometricDirectionalInput(0, -1, yaw);
    const upPt = projectIsometric(
      camX + upDir.dx,
      camY + upDir.dy,
      camZ,
      camX,
      camY,
      camZ,
      6.4,
      2.4,
      4.6,
      110,
      54,
      yaw
    );
    assert.ok(upPt.y < 54 - 0.5 && Math.abs(upPt.x - 110) < 1e-6, `yaw ${yaw} Up must move strictly -Y on screen`);
  }

  // On Mount Fuji back slope (106, 26), camera yaw 2 (NW looking SE) places peak behind the player and downhill tiles in front
  const world = new ProceduralWorld(774123, 'fuji-forest');
  const px = 106.5;
  const py = 26.5;
  const playerZ = world.getTerrainElevation(Math.floor(px), Math.floor(py));
  const peakDepthYaw0 = isoDepth(128, 74, 0) - isoDepth(px, py, 0);
  const peakDepthYaw2 = isoDepth(128, 74, 2) - isoDepth(px, py, 2);
  assert.ok(peakDepthYaw0 > 50, 'default yaw 0 places Mount Fuji peak far in front of player at (106, 26)');
  assert.ok(peakDepthYaw2 < -50, 'rotated yaw 2 places Mount Fuji peak far behind player at (106, 26)');

  // Check foreground line-of-sight tiles immediately toward camera in yaw 2 are NOT uphill of the player
  for (let step = 1; step <= 4; step++) {
    const off = unrotateIsoGrid(step, step, 2);
    const fgZ = world.getTerrainElevation(Math.floor(px) + off.dx, Math.floor(py) + off.dy);
    assert.ok(
      fgZ <= playerZ + 0.5,
      `yaw 2 foreground tile step ${step} at (${Math.floor(px) + off.dx}, ${Math.floor(py) + off.dy}) must not rise above player (${fgZ.toFixed(2)} vs ${playerZ.toFixed(2)})`
    );
  }

  // Verify rendering back slope with yaw 2 has zero empty void gaps
  const term = new AsciiTerminalBuffer();
  const iso = new IsometricHybridRenderer();
  iso.renderAsciiEnvironment(
    term,
    world,
    {
      camX: px,
      camY: py,
      camZ: playerZ,
      playerX: px,
      playerY: py,
      playerZ,
      playerGroundZ: playerZ,
      playerAngle: 1.1,
      walkDistance: 0,
      timeOfDay: 0.5,
      elapsedSec: 5,
      stance: 'kaze',
      slashProgress: 0,
      slashComboStep: 0,
      skillFlash: 0,
      burstFlash: 0,
      playerHitFlash: 0,
      showHero: true,
      equippedSword: SWORD_ORDER[0],
      shieldActive: false,
      shieldBlockFlash: 0,
      parryActive: false,
      parryFlash: 0,
      riposteReady: false,
      cycloneFlash: 0,
      plungeFlash: 0,
      dashTimer: 0,
      weather: 'clear',
      weatherIntensity: 0,
      lightningFlash: 0,
      season: 'winter',
      snowBuildup: 0.67,
      isoYaw: 2,
      viewTransitionFlash: 0,
    },
    []
  );
  const db = (iso as unknown as { depthBuf: Float32Array }).depthBuf;
  let unfilled = 0;
  for (let i = 0; i < term.cols * term.rows; i++) {
    if (db[i] < -999) unfilled++;
  }
  assert.equal(unfilled, 0, `2.5D Fuji back slope (yaw 2) must have zero empty void gaps (got ${unfilled})`);
});

test('2.5D continuous smooth isometric orbit keeps exact aiming, shortest-arc wrap, and zero void gaps across intermediate angles', () => {
  const camX = 106.5;
  const camY = 26.5;
  const camZ = 13.0;
  const wx = 110.4;
  const wy = 31.2;
  const wz = 14.1;

  // Shortest-arc wrap across 0 / 2*PI boundary
  assert.ok(Math.abs(shortestIsoAngleDelta(0.1, Math.PI * 2 - 0.1) + 0.2) < 1e-6);
  assert.ok(Math.abs(shortestIsoAngleDelta(Math.PI * 2 - 0.1, 0.1) - 0.2) < 1e-6);

  const testAngles = [0.27, Math.PI * 0.25, 1.31, Math.PI * 0.75, 3.92, 5.1];
  for (const yawRad of testAngles) {
    const p = projectIsometricRad(wx, wy, wz, camX, camY, camZ, 6.4, 2.4, 4.6, 110, 54, yawRad);
    const u = unprojectIsometricToWorldRad(p.x, p.y, wz, camX, camY, camZ, 6.4, 2.4, 4.6, 110, 54, yawRad);
    assert.ok(Math.abs(u.worldX - wx) < 1e-6, `yawRad ${yawRad} unproject worldX mismatch`);
    assert.ok(Math.abs(u.worldY - wy) < 1e-6, `yawRad ${yawRad} unproject worldY mismatch`);
    assert.ok(Number.isFinite(isoDepthRad(wx, wy, yawRad)));

    const rightDir = isometricDirectionalInputRad(1, 0, yawRad);
    const rightPt = projectIsometricRad(camX + rightDir.dx, camY + rightDir.dy, camZ, camX, camY, camZ, 6.4, 2.4, 4.6, 110, 54, yawRad);
    assert.ok(rightPt.x > 110 + 0.5 && Math.abs(rightPt.y - 54) < 1e-6, `yawRad ${yawRad} Right must move strictly +X`);

    const upDir = isometricDirectionalInputRad(0, -1, yawRad);
    const upPt = projectIsometricRad(camX + upDir.dx, camY + upDir.dy, camZ, camX, camY, camZ, 6.4, 2.4, 4.6, 110, 54, yawRad);
    assert.ok(upPt.y < 54 - 0.5 && Math.abs(upPt.x - 110) < 1e-6, `yawRad ${yawRad} Up must move strictly -Y`);
  }

  // Verify Mount Fuji renders seamlessly with zero internal seam holes throughout the entire animated orbit
  // and zero total unfilled cells along the entire unobstructed downhill arc (150..255 deg).
  const world = new ProceduralWorld(774123, 'fuji-forest');
  const term = new AsciiTerminalBuffer();
  const iso = new IsometricHybridRenderer();
  const playerZ = world.getTerrainElevation(Math.floor(camX), Math.floor(camY));
  for (const deg of [0, 22.5, 45, 67.5, 90, 135, 150, 165, 180, 195, 210, 225, 240, 255]) {
    const yawRad = (deg * Math.PI) / 180;
    iso.renderAsciiEnvironment(
      term,
      world,
      {
        camX,
        camY,
        camZ: playerZ,
        playerX: camX,
        playerY: camY,
        playerZ,
        playerGroundZ: playerZ,
        playerAngle: 1.1,
        walkDistance: 0,
        timeOfDay: 0.5,
        elapsedSec: 6,
        stance: 'kaze',
        slashProgress: 0,
        slashComboStep: 0,
        skillFlash: 0,
        burstFlash: 0,
        playerHitFlash: 0,
        showHero: true,
        equippedSword: SWORD_ORDER[0],
        shieldActive: false,
        shieldBlockFlash: 0,
        parryActive: false,
        parryFlash: 0,
        riposteReady: false,
        cycloneFlash: 0,
        plungeFlash: 0,
        dashTimer: 0,
        weather: 'clear',
        weatherIntensity: 0,
        lightningFlash: 0,
        season: 'winter',
        snowBuildup: 0.67,
        isoYawRad: yawRad,
        isoRotating: deg % 90 === 0 ? 0 : 1,
        viewTransitionFlash: 0,
      },
      []
    );
    const db = (iso as unknown as { depthBuf: Float32Array }).depthBuf;
    let unfilled = 0;
    let internalHoles = 0;
    for (let r = 0; r < term.rows; r++) {
      for (let c = 0; c < term.cols; c++) {
        const i = r * term.cols + c;
        if (db[i] < -999) {
          unfilled++;
          if (r > 0 && r < term.rows - 1 && c > 0 && c < term.cols - 1) {
            if (
              db[i - 1] > -999 &&
              db[i + 1] > -999 &&
              db[i - term.cols] > -999 &&
              db[i + term.cols] > -999
            ) {
              internalHoles++;
            }
          }
        }
      }
    }
    assert.equal(internalHoles, 0, `2.5D Fuji smooth orbit at ${deg} deg must have zero internal seam holes`);
    if (deg >= 150 && deg <= 255) {
      assert.equal(unfilled, 0, `2.5D Fuji downhill orbit at ${deg} deg must have zero empty void gaps (got ${unfilled})`);
    }
  }
});

test('Red Canyon Abyss and Emerald Blossom Sanctuary render void-free in 2.5D mode and restrict sanctuary to Secret Cave access', () => {
  assert.equal(ZEN_REALM_IDS.includes('emerald-sanctuary'), false);
  assert.equal(SECRET_REALM_IDS.includes('emerald-sanctuary'), true);

  const iso = new IsometricHybridRenderer();
  const term = new AsciiTerminalBuffer();
  const cases: { realmId: 'emerald-sanctuary' | 'red-canyon'; x: number; y: number; season: 'spring' | 'summer' }[] = [
    { realmId: 'emerald-sanctuary', x: 97.5, y: 129.5, season: 'spring' },
    { realmId: 'red-canyon', x: 66.5, y: 127.5, season: 'summer' },
  ];

  for (const tc of cases) {
    const world = new ProceduralWorld(20260417, tc.realmId);
    const pz = world.getTerrainElevation(tc.x, tc.y);
    for (const deg of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const yawRad = (deg * Math.PI) / 180;
      const yawStep = ((((Math.round(deg / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3);
      iso.renderAsciiEnvironment(
        term,
        world,
        {
          camX: tc.x,
          camY: tc.y,
          camZ: pz,
          playerX: tc.x,
          playerY: tc.y,
          playerZ: pz,
          playerGroundZ: pz,
          playerAngle: 0,
          walkDistance: 0,
          timeOfDay: 0.5,
          elapsedSec: 1.0,
          stance: 'kaze',
          slashProgress: 0,
          slashComboStep: 0,
          skillFlash: 0,
          burstFlash: 0,
          playerHitFlash: 0,
          showHero: true,
          equippedSword: SWORD_ORDER[0],
          shieldActive: false,
          shieldBlockFlash: 0,
          parryActive: false,
          parryFlash: 0,
          riposteReady: false,
          cycloneFlash: 0,
          plungeFlash: 0,
          dashTimer: 0,
          weather: 'clear',
          weatherIntensity: 0,
          lightningFlash: 0,
          season: tc.season,
          snowBuildup: 0,
          canyonRainFill: 0,
          isoYaw: yawStep,
          isoYawRad: yawRad,
          isoRotating: deg % 90 === 0 ? 0 : 1,
          viewTransitionFlash: 0,
        },
        []
      );
      const db = (iso as unknown as { depthBuf: Float32Array }).depthBuf;
      let internalHoles = 0;
      for (let r = 1; r < term.rows - 1; r++) {
        for (let c = 1; c < term.cols - 1; c++) {
          const i = r * term.cols + c;
          if (
            db[i] < -999 &&
            db[i - 1] > -999 &&
            db[i + 1] > -999 &&
            db[i - term.cols] > -999 &&
            db[i + term.cols] > -999
          ) {
            internalHoles++;
          }
        }
      }
      assert.equal(
        internalHoles,
        0,
        `${tc.realmId} 2.5D at (${tc.x}, ${tc.y}) yaw=${deg} must have zero internal seam holes`
      );
    }
  }
});

test('Pressing L in 2.5D mode locks and unlocks orbital transition without triggering Skill', () => {
  const world = new ProceduralWorld(20260417, 'fuji-forest');
  const engine = Object.create(SamuraiGameEngine.prototype) as any;
  let emitCount = 0;
  engine.phase = 'playing';
  engine.viewMode = 'isometric';
  engine.valleyDeath = null;
  engine.worldMapOpen = false;
  engine.armoryOpen = false;
  engine.world = world;
  engine.playerX = 106.5;
  engine.playerY = 26.5;
  engine.playerZ = world.getTerrainElevation(106.5, 26.5);
  engine.isoYaw = 0;
  engine.isoYawRad = 0.25;
  engine.isoYawVel = 1.4;
  engine.isoYawRingFade = 0.8;
  engine.isoYawCooldown = 0;
  engine.isoYawLocked = false;
  engine.reactionBanner = null;
  engine.justPressedKeys = new Set<string>();
  engine.unlockAllAudio = () => {};
  engine.emitHud = () => { emitCount++; };
  engine.getGroundElevationAt = (x: number, y: number) => world.getTerrainElevation(x, y);
  engine.isFujiRealm = () => true;

  const g = globalThis as Record<string, unknown>;
  const prevInput = g.HTMLInputElement;
  const prevTextarea = g.HTMLTextAreaElement;
  const prevSelect = g.HTMLSelectElement;
  g.HTMLInputElement = class {};
  g.HTMLTextAreaElement = class {};
  g.HTMLSelectElement = class {};
  try {
    // Press L to lock mid-transition
    let prevented = false;
    engine.handleKeyDown({
      code: 'KeyL',
      repeat: false,
      target: null,
      preventDefault() { prevented = true; },
    });
    assert.equal(prevented, true);
    assert.equal(engine.isoYawLocked, true);
    assert.equal(engine.isoYawVel, 0);
    assert.equal(engine.isoYawRingFade, 0);
    assert.equal(engine.reactionBanner?.text, '2.5D ORBIT LOCKED [L]');
    assert.equal(emitCount, 1);

    // Held key repeat must not flip lock off
    engine.handleKeyDown({
      code: 'KeyL',
      repeat: true,
      target: null,
      preventDefault() {},
    });
    assert.equal(engine.isoYawLocked, true);
    assert.equal(emitCount, 1);

    // While locked, occluded Fuji back slope must not rotate or drift camera yaw
    const lockedYaw = engine.isoYaw;
    const lockedRad = engine.isoYawRad;
    for (let i = 0; i < 120; i++) {
      engine.updateIsometricCameraYaw(1 / 60);
    }
    assert.equal(engine.isoYaw, lockedYaw);
    assert.equal(engine.isoYawRad, lockedRad);

    // Press L again to unlock and resume smooth orbital transition
    engine.handleKeyDown({
      code: 'KeyL',
      repeat: false,
      target: null,
      preventDefault() {},
    });
    assert.equal(engine.isoYawLocked, false);
    assert.equal(engine.isoYawCooldown, 0);
    assert.equal(engine.reactionBanner?.text, '2.5D ORBIT UNLOCKED [L]');
    assert.equal(emitCount, 2);

    for (let i = 0; i < 120; i++) {
      engine.updateIsometricCameraYaw(1 / 60);
    }
    assert.notEqual(engine.isoYawRad, lockedRad, 'Unlocked 2.5D orbit should resume rotating');
  } finally {
    if (prevInput === undefined) delete g.HTMLInputElement; else g.HTMLInputElement = prevInput;
    if (prevTextarea === undefined) delete g.HTMLTextAreaElement; else g.HTMLTextAreaElement = prevTextarea;
    if (prevSelect === undefined) delete g.HTMLSelectElement; else g.HTMLSelectElement = prevSelect;
  }
});

test('Perf fixes: BattleDecalSystem incremental eviction & expiry leave zero stale tile buckets', () => {
  const decals = new BattleDecalSystem();
  for (let i = 0; i < 160; i++) {
    decals.addGroundDecal({
      x: 10 + (i % 40) * 3,
      y: 20 + Math.floor(i / 40) * 3,
      radius: 0.9,
      age: 0,
      maxAge: 2,
      seed: i + 1,
      r: 180,
      g: 24,
      b: 32,
      intensity: 0.9,
    });
    decals.addWallDecal({
      tileX: 50 + i,
      tileY: 60,
      side: 0,
      uCenter: 0.5,
      vCenter: 0.5,
      radiusU: 0.4,
      radiusV: 0.4,
      dripSpeed: 0.08,
      age: 0,
      maxAge: 2,
      seed: i + 100,
      r: 180,
      g: 24,
      b: 32,
      intensity: 0.8,
    });
  }
  assert.ok(decals.groundDecals.length > 0 && decals.groundDecals.length <= 160);
  assert.ok(decals.wallDecals.length > 0 && decals.wallDecals.length <= 160);
  // Step past maxAge and verify zero leaked tile index buckets remain
  decals.step(5);
  assert.equal(decals.groundDecals.length, 0);
  assert.equal(decals.wallDecals.length, 0);
  const internals = decals as unknown as {
    groundByTile: Map<number, unknown[]>;
    wallByTile: Map<number, unknown[]>;
  };
  assert.equal(internals.groundByTile.size, 0, 'Expired ground decals must delete empty Map buckets');
  assert.equal(internals.wallByTile.size, 0, 'Expired wall decals must delete empty Map buckets');
});

test('Perf fixes: projectIsometricRadInto matches projectIsometricRad and pickRealmWeather avoids repeat', () => {
  const scratch = { x: 0, y: 0, depth: 0 };
  for (const deg of [0, 37, 90, 143, 180, 225, 270, 319]) {
    const yawRad = (deg * Math.PI) / 180;
    const expected = projectIsometricRad(42.3, 19.7, 3.2, 30, 18, 1.5, 6.4, 2.4, 4.6, 110, 54, yawRad);
    const actual = projectIsometricRadInto(scratch, 42.3, 19.7, 3.2, 30, 18, 1.5, 6.4, 2.4, 4.6, 110, 54, yawRad);
    assert.equal(actual, scratch);
    assert.ok(Math.abs(actual.x - expected.x) < 1e-9);
    assert.ok(Math.abs(actual.y - expected.y) < 1e-9);
    assert.ok(Math.abs(actual.depth - expected.depth) < 1e-9);
  }
  assert.equal(pickRealmWeather(['clear', 'rain', 'snow'], 'rain', 0.1), 'clear');
  assert.equal(pickRealmWeather(['clear', 'rain', 'snow'], 'rain', 0.9), 'snow');
  assert.equal(pickRealmWeather(['fog'], 'fog', 0.5), 'fog');
  assert.equal(pickRealmWeather([], 'rain', 0.5), 'clear');
});

test('Perf fixes: waterRipples pool reuses objects in-place and getPerfMetrics reports accurate counts', () => {
  const world = new ProceduralWorld(20260417, 'sakura-edo');
  const engine = Object.create(SamuraiGameEngine.prototype) as any;
  engine.waterRipples = [];
  engine.pActive = new Uint8Array(768);
  engine.pActive[0] = 1;
  engine.pActive[5] = 1;
  engine.projectiles = [{ active: true }, { active: false }];
  engine.enemies = [{}, {}];
  engine.crocodiles = [{}];
  engine.wildlife = [{}, {}, {}];
  engine.battleDecals = new BattleDecalSystem();
  engine.bushDisturbances = new Map();
  engine.world = world;
  engine.viewMode = 'isometric';
  engine.fpsSmoothed = 120.2;
  engine.frameMsSmoothed = 8.32;
  engine.simMsSmoothed = 1.14;
  engine.renderMsSmoothed = 4.67;
  engine.simAccumulator = 0.04;

  // Fill beyond cap (24) and confirm references are recycled without growing past 24
  for (let i = 0; i < 35; i++) {
    engine.spawnWaterRipple(i, i, 0, i % 2 === 0, i * 0.01);
  }
  assert.equal(engine.waterRipples.length, 24);
  const metrics = engine.getPerfMetrics();
  assert.equal(metrics.fps, 120);
  assert.equal(metrics.frameMs, 8.3);
  assert.equal(metrics.simMs, 1.14);
  assert.equal(metrics.renderMs, 4.7);
  assert.equal(metrics.enemies, 2);
  assert.equal(metrics.crocodiles, 1);
  assert.equal(metrics.wildlife, 3);
  assert.equal(metrics.particles, 2);
  assert.equal(metrics.projectiles, 1);
  assert.equal(metrics.ripples, 24);
  assert.equal(metrics.viewMode, 'isometric');

  engine.clearPools();
  assert.equal(engine.waterRipples.length, 0);
  assert.equal(engine.simAccumulator, 0);
  assert.equal(engine.projectiles[0].active, false);
});

test('HUD layout & 3D rotation sensitivity sanitize, clamp, persist, and preserve zero-override defaults', () => {
  // Rotation sensitivity clamping
  assert.equal(clampRotationSensitivity(undefined), 1.0);
  assert.equal(clampRotationSensitivity(NaN), 1.0);
  assert.equal(clampRotationSensitivity(0.01), 0.25);
  assert.equal(clampRotationSensitivity(9.5), 3.0);
  assert.equal(clampRotationSensitivity(1.75), 1.75);

  // Transform clamping
  const clamped = clampElementTransform({
    offsetX: 5,
    offsetY: -5,
    scale: 9,
    opacity: 0.05,
  });
  assert.equal(clamped.offsetX, 0.85);
  assert.equal(clamped.offsetY, -0.85);
  assert.equal(clamped.scale, 1.65);
  assert.equal(clamped.opacity, 0.3);

  // Default layout emits undefined inline style so baseline layout is untouched
  assert.equal(getHudElementStyle({}, 'joystick'), undefined);
  assert.equal(
    getHudElementStyle({ joystick: { offsetX: 0, offsetY: 0, scale: 1, opacity: 1 } }, 'joystick'),
    undefined
  );

  // Non-default element emits GPU translate3d + scale + corner transformOrigin
  const style = getHudElementStyle(
    { slash: { offsetX: -0.1, offsetY: -0.05, scale: 1.25, opacity: 0.8 } },
    'slash'
  );
  assert.ok(style);
  assert.equal(style!.transformOrigin, 'bottom right');
  assert.equal(style!.opacity, 0.8);
  assert.ok(String(style!.transform).includes('-10.00vw'));
  assert.ok(String(style!.transform).includes('-5.00dvh'));
  assert.ok(String(style!.transform).includes('scale(1.250)'));

  // Presets & sanitization drop default/invalid keys
  const sanitized = sanitizeHudLayout({
    joystick: { offsetX: 0, offsetY: 0, scale: 1, opacity: 1 },
    parry: { offsetX: 0.12, offsetY: -0.08, scale: 1.2 },
    bogusKey: { offsetX: 0.5, offsetY: 0.5, scale: 1.5 },
  });
  assert.equal(countCustomLayoutEntries(sanitized), 1);
  assert.ok(sanitized.parry);
  assert.equal(sanitized.joystick, undefined);
  assert.equal((sanitized as Record<string, unknown>).bogusKey, undefined);

  const compactControllers = applyLayoutPreset('compact', 'controller');
  assert.equal(compactControllers.joystick?.scale, 0.8);
  assert.equal(compactControllers.slash?.scale, 0.8);
  assert.equal(compactControllers.vitals, undefined);
  assert.equal(countCustomLayoutEntries(applyLayoutPreset('default')), 0);

  // Persistence round-trip via storage (including Arts buttons)
  const store = createMemoryStore();
  saveSettings(
    {
      ...DEFAULT_SETTINGS,
      rotationSensitivity3D: 2.35,
      hudLayout: {
        joystick: { offsetX: 0.08, offsetY: -0.04, scale: 1.15, opacity: 0.9 },
        vitals: { offsetX: 0.02, offsetY: 0.02, scale: 0.85, opacity: 1 },
        cyclone: { offsetX: -0.06, offsetY: -0.02, scale: 1.1, opacity: 0.95 },
        wave: { offsetX: -0.04, offsetY: 0.02, scale: 1.05, opacity: 1 },
        slam: { offsetX: -0.02, offsetY: -0.06, scale: 0.9, opacity: 0.85 },
        skill: { offsetX: -0.08, offsetY: -0.04, scale: 1.2, opacity: 1 },
        burst: { offsetX: -0.04, offsetY: -0.1, scale: 1.3, opacity: 0.9 },
      },
    },
    store
  );
  const loaded = loadSettings(store);
  assert.equal(loaded.rotationSensitivity3D, 2.35);
  assert.equal(countCustomLayoutEntries(loaded.hudLayout), 7);
  assert.equal(loaded.hudLayout.joystick?.scale, 1.15);
  assert.equal(loaded.hudLayout.vitals?.scale, 0.85);
  assert.equal(loaded.hudLayout.cyclone?.scale, 1.1);
  assert.equal(loaded.hudLayout.wave?.scale, 1.05);
  assert.equal(loaded.hudLayout.slam?.scale, 0.9);
  assert.equal(loaded.hudLayout.skill?.scale, 1.2);
  assert.equal(loaded.hudLayout.burst?.scale, 1.3);
});

test('Red Canyon Secret Cave never overlaps lethal gorge abyss and same-baseSeed retry preserves canyon & sanctuary layout', () => {
  const testSeeds = [
    115838,
    ...Array.from({ length: 24 }, (_, i) => (100000 + i * 7919) >>> 0),
  ];
  for (const seed of testSeeds) {
    const world = new ProceduralWorld(seed, 'red-canyon');
    const cave = world.secretCave;
    assert.ok(cave, `Seed ${seed} must place a Secret Cave`);
    const caveX: number = cave.x;
    const caveY: number = cave.y;
    assert.equal(world.isCanyonAbyssAt(caveX + 0.5, caveY + 0.5), false);
    for (let dy = -2; dy <= 5; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const tx = caveX + dx;
        const ty = caveY + dy;
        assert.equal(
          world.isCanyonAbyssAt(tx + 0.5, ty + 0.5),
          false,
          `Seed ${seed} cave footprint (${tx},${ty}) must never be lethal abyss`
        );
        assert.equal(
          world.isCanyonGorgeChannel(tx, ty),
          false,
          `Seed ${seed} cave footprint (${tx},${ty}) must never be gorge channel`
        );
      }
    }
  }

  // Verify exact deterministic match when replaying with world.baseSeed (both Red Canyon & Emerald Sanctuary cave map)
  const baseSeed = 115838;
  const canyonA = new ProceduralWorld(baseSeed, 'red-canyon');
  const canyonB = new ProceduralWorld(canyonA.baseSeed, 'red-canyon');
  assert.deepEqual(canyonB.secretCave, canyonA.secretCave);
  assert.deepEqual(canyonB.canyonBridges, canyonA.canyonBridges);
  assert.deepEqual(canyonB.canyonValleys, canyonA.canyonValleys);

  const sanctA = new ProceduralWorld(baseSeed, 'emerald-sanctuary');
  const sanctB = new ProceduralWorld(sanctA.baseSeed, 'emerald-sanctuary');
  assert.deepEqual(sanctB.canyonBridges, sanctA.canyonBridges);
  assert.deepEqual(sanctB.canyonValleys, sanctA.canyonValleys);
  assert.deepEqual(sanctB.waterfalls, sanctA.waterfalls);
});

test('Kuroi Shadow Labyrinth: deterministic solvable maze, interactive walls, illusion walls, bounce pads & flashbang pickups', () => {
  assert.ok(MAZE_REALM_IDS.includes('kuroi-labyrinth'));
  assert.equal(REALM_ORDER.length, 12, 'Campaign REALM_ORDER length must remain 12');
  assert.deepEqual(ZEN_REALM_IDS, ['himavat-peaks', 'red-canyon', 'fuji-forest']);
  assert.equal(REALMS['kuroi-labyrinth'].visualTheme, 'labyrinth');

  const layoutA = generateMazeLayout(424242);
  const layoutB = generateMazeLayout(424242);
  assert.equal(layoutA.width, MAZE_PIXEL_W);
  assert.equal(layoutA.height, MAZE_PIXEL_H);
  assert.equal(layoutA.solutionPathLength > 10, true, 'Maze must have a non-trivial solvable main path');
  assert.equal(layoutA.gates.length >= 4, true, 'Maze must include interactive sliding gate walls');
  assert.equal(layoutA.switches.length >= 2, true, 'Maze must include paired floor switches');
  assert.equal(layoutA.bouncePads.length >= 2, true, 'Maze must include wind bounce pads');
  assert.equal(layoutA.illusionTiles.length > 0, true, 'Maze must include walk-through illusion walls');
  assert.equal(layoutA.flashbangPickups.length >= 8, true, 'Maze must scatter limited flashbang orbs');
  assert.equal(layoutA.wardenSpawns.length >= 4, true, 'Maze must spawn multiple lethal Wardens');
  assert.deepEqual(layoutB.exitX, layoutA.exitX);
  assert.deepEqual(layoutB.exitY, layoutA.exitY);
  assert.deepEqual(layoutB.gates, layoutA.gates);

  // Verify BFS reachability from spawn to exit ignoring closed sliding gates (gates are toggleable!)
  const world = new ProceduralWorld(424242, 'kuroi-labyrinth');
  assert.equal(world.isMazeRealm(), true);
  assert.ok(world.mazeLayout);

  const visited = new Set<number>();
  const startX = Math.floor(world.spawnX);
  const startY = Math.floor(world.spawnY);
  const exitX = Math.floor(world.mazeLayout!.exitX);
  const exitY = Math.floor(world.mazeLayout!.exitY);
  const queue: Array<[number, number]> = [[startX, startY]];
  visited.add(startY * WORLD_WIDTH + startX);
  let reachedExit = false;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    if (Math.abs(cx - exitX) <= 2 && Math.abs(cy - exitY) <= 2) {
      reachedExit = true;
      break;
    }
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= WORLD_WIDTH || ny >= WORLD_HEIGHT) continue;
      const key = ny * WORLD_WIDTH + nx;
      if (visited.has(key)) continue;
      const tile = world.getTile(nx, ny);
      const passable = isTileWalkable(tile) || tile === TileType.MazeShiftWall;
      if (!passable) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  assert.equal(reachedExit, true, 'Exit gate must be reachable from spawn inside Kuroi Labyrinth');

  // Illusion walls must look opaque while remaining walkable!
  assert.equal(isTileWalkable(TileType.MazeIllusionWall), true);
  assert.equal(world.isOpaque(world.mazeLayout!.illusionTiles[0].x, world.mazeLayout!.illusionTiles[0].y), true);

  // Sliding gate toggle dynamically changes walkability & opacity
  const gate = world.mazeLayout!.gates[0];
  const gx = gate.tiles[0].x;
  const gy = gate.tiles[0].y;
  const initialOpen = world.getMazeGateOpen(gate.id);
  assert.equal(world.isWalkable(gx, gy), initialOpen);
  const toggled = world.toggleMazeGate(gate.id);
  assert.equal(toggled, !initialOpen);
  assert.equal(world.isWalkable(gx, gy), !initialOpen);

  // Auto-cycling gate flips over time (compare opposite halves of cycle period)
  const autoGate = world.mazeLayout!.gates.find((g) => g.autoCycleSec > 0);
  if (autoGate) {
    const tBase = autoGate.autoCycleSec - ((autoGate.id * 1.1) % autoGate.autoCycleSec) + 0.1;
    assert.notEqual(
      isMazeGateOpen(autoGate, autoGate.initialOpen, tBase + autoGate.autoCycleSec * 0.55),
      isMazeGateOpen(autoGate, autoGate.initialOpen, tBase)
    );
  }
});

test('Kuroi Shadow Labyrinth: lethal Warden stats, blind stun prevents attacks, and map is sealed', () => {
  const wardenSpec = ENEMY_SPECS['labyrinth-warden'];
  assert.ok(wardenSpec, 'labyrinth-warden must exist in ENEMY_SPECS');
  assert.ok(wardenSpec.hp >= 700, 'Warden must be very hard to kill');
  assert.ok(wardenSpec.damage >= 40, 'Warden must deal huge health loss');

  const world = new ProceduralWorld(77777, 'kuroi-labyrinth');
  const warden = createEnemy(1, 'labyrinth-warden', world.spawnX + 1.4, world.spawnY, 1.0);
  warden.blindTimer = FLASHBANG_BLIND_SEC;
  const res = stepEnemyBehavior(
    warden,
    world.spawnX,
    world.spawnY,
    0.016,
    0,
    2,
    (x, y) => world.isWalkable(x, y)
  );
  assert.equal(res.meleeHitDamage, 0, 'Blinded Warden must never damage the player');
  assert.equal(res.slamAoeRadius, 0, 'Blinded Warden must never slam the player');
  assert.ok((warden.blindTimer ?? 0) < FLASHBANG_BLIND_SEC, 'blindTimer must count down');

  // Objective inside maze must not spoil exit bearing
  const obj = resolveActiveObjective({
    realmId: 'kuroi-labyrinth',
    shrines: [],
    relicAltars: [],
    portals: [],
    portalsOpen: false,
    playerX: world.spawnX,
    playerY: world.spawnY,
    playerAngle: 0,
    realmKills: 0,
    secretCaveUnlocked: false,
    secretCave: null,
    wildlife: [],
    birdFollowSec: 0,
  });
  assert.equal(obj.nearestTarget, null, 'Maze objective must never leak an exit compass/arrow bearing');

  // Engine seals both minimap and Atlas modal while inside Kuroi Shadow Labyrinth (headless harness)
  const engine = Object.create(SamuraiGameEngine.prototype) as any;
  engine.phase = 'playing';
  engine.world = world;
  engine.worldMapOpen = false;
  engine.armoryOpen = false;
  engine.flashbangCharges = 0;
  engine.flashbangCooldown = 0;
  engine.reactionBanner = null;
  engine.emitHud = () => {};
  assert.equal(engine.isMazeRealm(), true);
  assert.equal(engine.flashbangCharges, 0, 'Player must start with 0 flashbangs and acquire them inside the maze');
  engine.toggleWorldMap();
  assert.equal(engine.worldMapOpen, false, 'World Map modal must stay sealed inside Kuroi Labyrinth');
  assert.match(engine.reactionBanner?.text ?? '', /MAP SEALED/i);
  assert.equal(engine.triggerFlashbang(), false, 'Flashbang must fail when player has 0 charges');
  assert.match(engine.reactionBanner?.text ?? '', /NO FLASHBANGS/i);
});

test('Mobile/tablet fullscreen helpers detect WebKit prefixes and pause cleanly on back / unexpected fullscreen exit', () => {
  // Policy: unexpected exit while actively playing MUST trigger pause dialog
  assert.equal(
    shouldPauseOnFullscreenExit({
      wasFullscreen: true,
      isFullscreen: false,
      manualExit: false,
      phase: 'playing',
    }),
    true
  );
  // Manual exit via button, non-playing phase, or staying in fullscreen MUST NOT pause
  assert.equal(
    shouldPauseOnFullscreenExit({
      wasFullscreen: true,
      isFullscreen: false,
      manualExit: true,
      phase: 'playing',
    }),
    false
  );
  assert.equal(
    shouldPauseOnFullscreenExit({
      wasFullscreen: true,
      isFullscreen: false,
      manualExit: false,
      phase: 'title',
    }),
    false
  );
  assert.equal(
    shouldPauseOnFullscreenExit({
      wasFullscreen: true,
      isFullscreen: false,
      manualExit: false,
      phase: 'paused',
    }),
    false
  );
  assert.equal(
    shouldPauseOnFullscreenExit({
      wasFullscreen: false,
      isFullscreen: false,
      manualExit: false,
      phase: 'playing',
    }),
    false
  );

  // Standard and WebKit API detection
  const stdDoc = {
    fullscreenElement: {} as Element,
    fullscreenEnabled: true,
    documentElement: { requestFullscreen: () => Promise.resolve() },
  } as unknown as Document;
  assert.equal(isFullscreenElementActive(stdDoc), true);
  assert.equal(isFullscreenApiSupported(stdDoc), true);

  const webkitDoc = {
    webkitFullscreenElement: {} as Element,
    webkitFullscreenEnabled: true,
    documentElement: { webkitRequestFullscreen: () => Promise.resolve() },
  } as unknown as Document;
  assert.equal(isFullscreenElementActive(webkitDoc), true);
  assert.equal(isFullscreenApiSupported(webkitDoc), true);

  const unsupportedDoc = {
    documentElement: {},
  } as unknown as Document;
  assert.equal(isFullscreenElementActive(unsupportedDoc), false);
  assert.equal(isFullscreenApiSupported(unsupportedDoc), false);

  // pauseGame() pauses from 'playing' without ever unpausing from 'paused' or affecting 'title'
  const engine = Object.create(SamuraiGameEngine.prototype) as any;
  const phases: string[] = [];
  engine.phase = 'playing';
  engine.setPhase = (next: string) => {
    engine.phase = next;
    phases.push(next);
  };
  engine.pauseGame();
  assert.equal(engine.phase, 'paused');
  engine.pauseGame();
  assert.equal(engine.phase, 'paused');
  assert.deepEqual(phases, ['paused']);

  engine.phase = 'title';
  engine.pauseGame();
  assert.equal(engine.phase, 'title');
  assert.deepEqual(phases, ['paused']);
});

test('New-player Guideway builds realm steps, directional cues, golden path points, and respects blind maze', () => {
  assert.equal(computeRelativeDirectionHint(0), 'Straight ahead');
  assert.equal(computeRelativeDirectionHint(0.65), 'Slightly right');
  assert.equal(computeRelativeDirectionHint(1.8), 'Turn right');
  assert.equal(computeRelativeDirectionHint(-1.8), 'Turn left');
  assert.equal(computeRelativeDirectionHint(Math.PI), 'Behind you — turn around');

  const pathPts = computeGuidewayPathPoints(10, 10, 26, 10, 12, 2, 0, 1.5);
  assert.ok(pathPts.length >= 4);
  for (let i = 1; i < pathPts.length; i++) {
    assert.ok(pathPts[i].dist > pathPts[i - 1].dist);
    assert.ok(pathPts[i].x > pathPts[i - 1].x);
    assert.equal(pathPts[i].y, 10);
  }
  // Never emit path points if already standing at target
  assert.deepEqual(computeGuidewayPathPoints(10, 10, 10.6, 10), []);

  const baseHud = {
    realmId: 'sakura-edo' as const,
    realmName: 'Sakura Edo',
    portalsOpen: false,
    shrinesAttuned: 0,
    realmRequiredShrines: 5,
    totalShrines: 5,
    realmKills: 0,
    realmRequiredKills: 4,
    completedRealms: [] as any[],
    nearestTarget: {
      kind: 'relic' as const,
      label: 'Ember',
      dist: 20,
      dir: 'NE',
      relativeAngle: 0.1,
      worldX: 25,
      worldY: 25,
    },
    secretCaveUnlocked: false,
    birdFollowSec: 0,
    birdFollowTargetSec: 135,
  };
  const startPlan = buildRealmGuidePlan(baseHud);
  assert.equal(startPlan.showWayline, true);
  assert.equal(startPlan.directionHint, 'Straight ahead · 20m NE');
  assert.equal(startPlan.steps[0].status, 'active');
  assert.equal(startPlan.steps[1].status, 'pending');

  const midPlan = buildRealmGuidePlan({ ...baseHud, portalsOpen: true, shrinesAttuned: 2 });
  assert.equal(midPlan.steps[0].status, 'done');
  assert.equal(midPlan.steps[1].status, 'active');
  assert.equal(midPlan.steps[1].progressText, '2/5');

  const mazePlan = buildRealmGuidePlan({ ...baseHud, realmId: 'kuroi-labyrinth', flashbangCharges: 2, maxFlashbangCharges: 5 });
  assert.equal(mazePlan.showWayline, false);
  assert.equal(mazePlan.directionHint, null);

  const fujiPlan = buildRealmGuidePlan({ ...baseHud, realmId: 'fuji-forest', fujiStoreys: 42, shrinesAttuned: 2 });
  assert.equal(fujiPlan.headline, 'Climb 100F Mount Fuji');
  assert.equal(fujiPlan.steps[1].progressText, '42F/100F');
});

test('ASCII loading bridge arch curve and cooperative preload warmup report monotonic progress', async () => {
  // 1. Symmetric arched taiko-bashi deck profile
  const edgeY = 42;
  const rise = 16;
  assert.equal(computeBridgeDeckY(0, edgeY, rise), edgeY);
  assert.equal(computeBridgeDeckY(1, edgeY, rise), edgeY);
  assert.ok(Math.abs(computeBridgeDeckY(0.5, edgeY, rise) - (edgeY - rise)) < 0.001);
  assert.ok(Math.abs(computeBridgeDeckY(0.25, edgeY, rise) - computeBridgeDeckY(0.75, edgeY, rise)) < 0.001);
  assert.ok(computeBridgeSlope(0.2, edgeY, rise) < 0, 'Left half of arch must climb upward');
  assert.ok(computeBridgeSlope(0.8, edgeY, rise) > 0, 'Right half of arch must descend downward');

  // High-angle 3/4 diagonal canyon arch bridge + river underflow checks
  const bStart = sampleCanyonBridgePoint(0);
  const bMid = sampleCanyonBridgePoint(0.42);
  const bStair = sampleCanyonBridgePoint(0.78);
  const bEnd = sampleCanyonBridgePoint(1);
  assert.ok(bStart.nx < 0 && bEnd.nx > 1, 'Canyon bridge must span edge-to-edge');
  assert.ok(bMid.ny < bEnd.ny, 'Arch must sit above lower-right stair landing');
  assert.equal(bMid.isStair, false, 'Central arched span uses smooth planks');
  assert.equal(bStair.isStair, true, 'Lower-right flight uses descending wooden stairs');
  assert.ok(
    sampleCanyonRiverCenterX(0.1) > sampleCanyonRiverCenterX(0.9),
    'Canyon river must flow diagonally from upper-right to lower-left under the bridge'
  );

  // 2. Real procedural texture & spawn terrain warmups run cleanly with non-zero output
  const texChecksum = warmupProceduralTextures();
  assert.ok(texChecksum > 0, 'Texture warmup must sample realm and monument wall shaders');
  const world = new ProceduralWorld(20260417, 'sakura-edo');
  const innerCount = warmupWorldTerrain(world, 'inner');
  const outerCount = warmupWorldTerrain(world, 'outer');
  assert.ok(innerCount >= 0 && outerCount >= 0);
  assert.ok(world.getLoadedChunkCount() >= 9, 'Terrain warmup must populate spawn chunks');

  // 3. Cooperative async warmup runner executes every step and reaches progress=1
  const executedSteps: number[] = [];
  const updates: number[] = [];
  const stageLabels: string[] = [];
  const finalInfo = await runGamePreloadWarmup({
    host: {
      warmupStepCount: WARMUP_STAGE_LABELS.length,
      runWarmupStep: (idx) => {
        executedSteps.push(idx);
      },
    },
    onProgress: (info) => {
      updates.push(info.progress);
      stageLabels.push(info.stage);
    },
  });

  assert.equal(finalInfo.completed, true);
  assert.equal(finalInfo.progress, 1);
  assert.ok(updates.length >= WARMUP_STAGE_LABELS.length);
  for (let i = 1; i < updates.length; i++) {
    assert.ok(updates[i] >= updates[i - 1], 'Warmup progress must never decrease');
  }
  assert.deepEqual(executedSteps, [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(stageLabels.every((s) => s.trim().length > 0), 'Every stage label must be readable text');
});

test('Device classification keeps laptops out of mobile fullscreen and gates portrait phones before loading', () => {
  // 1366x768 laptop (non-touch)
  const laptop = classifyViewportDevice({
    width: 1366,
    height: 768,
    hasTouch: false,
    coarsePointer: false,
    canHover: true,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 0,
  });
  assert.equal(laptop.isMobileOrTablet, false);
  assert.equal(laptop.isPhone, false);
  assert.equal(laptop.isTablet, false);

  // Touchscreen Windows laptop (hasTouch=true, fine pointer + hover)
  const touchLaptop = classifyViewportDevice({
    width: 1280,
    height: 720,
    hasTouch: true,
    coarsePointer: false,
    canHover: true,
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    platform: 'Win32',
    maxTouchPoints: 10,
  });
  assert.equal(touchLaptop.isMobileOrTablet, false);

  // iPhone portrait -> must rotate to landscape BEFORE loading screen starts
  const iphonePortrait = classifyViewportDevice({
    width: 390,
    height: 844,
    hasTouch: true,
    coarsePointer: true,
    canHover: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
    platform: 'iPhone',
    maxTouchPoints: 5,
  });
  assert.equal(iphonePortrait.isPhone, true);
  assert.equal(iphonePortrait.isMobileOrTablet, true);
  assert.equal(iphonePortrait.needsLandscapeRotation, true);

  // iPad landscape -> tablet fullscreen eligible
  const ipad = classifyViewportDevice({
    width: 1024,
    height: 768,
    hasTouch: true,
    coarsePointer: true,
    canHover: false,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    platform: 'MacIntel',
    maxTouchPoints: 5,
  });
  assert.equal(ipad.isTablet, true);
  assert.equal(ipad.isMobileOrTablet, true);

  // iOS helper detection
  assert.equal(isIosDeviceAgent('iPhone OS 17', 'iPhone', 5), true);
  assert.equal(isIosDeviceAgent('Macintosh', 'MacIntel', 5), true);
  assert.equal(isIosDeviceAgent('Macintosh', 'MacIntel', 0), false);
});

test('Spacebar triggers jump in 3D mode across both flat and heightfield maps while Shift dashes', () => {
  const makeTestEngine = (realmId: 'sakura-edo' | 'himavat-peaks') => {
    const world = new ProceduralWorld(12345, realmId);
    const e = Object.create(SamuraiGameEngine.prototype) as any;
    e.phase = 'playing';
    e.viewMode = 'first-person';
    e.world = world;
    e.playerX = world.spawnX;
    e.playerY = world.spawnY;
    e.playerZ = world.getTerrainElevation(world.spawnX, world.spawnY);
    e.playerVz = 0;
    e.playerAngle = 0;
    e.playerStamina = 100;
    e.playerMaxStamina = 100;
    e.plungeAirTimer = 0;
    e.jumpBufferTimer = 0;
    e.dashBufferTimer = 0;
    e.dashTimer = 0;
    e.dashCooldown = 0;
    e.dashDirX = 0;
    e.dashDirY = 0;
    e.attackBufferTimer = 0;
    e.skillBufferTimer = 0;
    e.parryBufferTimer = 0;
    e.attackCooldown = 0;
    e.skillCooldown = 0;
    e.invulnTimer = 0;
    e.comboResetTimer = 0;
    e.comboStep = 0;
    e.alpineClimbPromptTimer = 0;
    e.isPlayerSubmerged = false;
    e.submergedWaterZ = null;
    e.wasPlayerInWater = false;
    e.waterRippleTimer = 0;
    e.walkDistance = 0;
    e.footstepAccum = 0;
    e.isoCamZ = 0;
    e.isoYawRad = 0;
    e.stance = 'kaze';
    e.settings = { weatherEffects: false, rotationSensitivity3D: 1 };
    e.seasonState = { current: 'spring', snowBuildup: 0 };
    e.weatherState = { current: 'clear', intensity: 0 };
    e.justPressedKeys = new Set<string>();
    e.heldKeys = new Set<string>();
    e.touchMoveX = 0;
    e.touchMoveY = 0;
    e.touchTurnRate = 0;
    e.canyonRainFill = 0;
    e.playerOxygen = 10;
    e.playerMaxOxygen = 10;
    e.audio = { playDash: () => {}, playWaterSplash: () => {}, playFootstep: () => {} };
    e.isSkillUnlocked = () => false;
    e.getGroundElevationAt = (x: number, y: number) => world.getTerrainElevation(x, y);
    e.getAlpine3DFootSupportElevation = () => world.getTerrainElevation(e.playerX, e.playerY);
    e.movePlayerWithCollision = () => 0;
    e.updateIsometricCameraYaw = () => {};
    e.spawnSnowJumpPuff = () => {};
    e.spawnWaterSplash = () => {};
    e.spawnWaterRipple = () => {};
    return e;
  };

  // Flat 3D map (sakura-edo): Space jumps, Shift dashes
  const flatAny = makeTestEngine('sakura-edo');
  const startFlatZ = flatAny.playerZ;
  flatAny.justPressedKeys.add('Space');
  flatAny.processPlayerInput(0.016);
  assert.ok(flatAny.playerVz > 5, 'Spacebar must apply upward jump velocity in flat 3D mode');
  assert.ok(flatAny.playerZ > startFlatZ, 'Spacebar jump must lift player elevation Z in flat 3D mode');
  assert.equal(flatAny.dashBufferTimer, 0, 'Spacebar must not trigger horizontal dash on flat 3D maps');

  // Shift continues to dash cleanly on flat 3D maps
  flatAny.justPressedKeys.clear();
  flatAny.justPressedKeys.add('ShiftLeft');
  flatAny.processPlayerInput(0.016);
  assert.ok(flatAny.dashTimer > 0, 'Shift must still trigger dash in 3D mode');

  // Heightfield realm 3D jump continues working
  const alpAny = makeTestEngine('himavat-peaks');
  const startAlpZ = alpAny.playerZ;
  alpAny.justPressedKeys.add('Space');
  alpAny.processPlayerInput(0.016);
  assert.ok(alpAny.playerVz > 5, 'Spacebar must jump in heightfield 3D mode');
  assert.ok(alpAny.playerZ > startAlpZ, 'Spacebar jump must lift player Z in heightfield 3D mode');
});
