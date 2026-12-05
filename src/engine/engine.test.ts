import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATLAS_SIZE,
  AtlasTerrain,
  MAX_CACHED_CHUNKS,
  ProceduralWorld,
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
import { DynamicLightingEngine, getAmbientLight } from './lighting';
import {
  ENEMY_SPECS,
  computeAttackDamage,
  computeFightingSkillDamage,
  createEnemy,
  formatRunDuration,
  resolveDefeatCause,
  resolveElementalReaction,
  resolvePerfectParry,
  stepEnemyBehavior,
} from './combat';
import {
  KeyValueStore,
  loadFromSlot,
  loadSettings,
  parseSaveImport,
  saveSettings,
  saveToSlot,
  serializeSaveExport,
} from './storage';
import { castWallRayDDA, sampleWallTexture } from './raycaster3d';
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
  HIDDEN_QUESTS,
  REALMS,
  REALM_ORDER,
  SWORD_ORDER,
  applyShieldMitigation,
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
  createWeatherState,
  cycleNextWeather,
  getWeatherModifiers,
  stepWeatherState,
} from './weather';
import {
  LUMINANCE_ASCII_RAMP,
  applySobelEdgePass,
  computeAtmosphericIsoColor,
  getTileElevationInfo,
  isometricDirectionalInput,
  mapLuminanceToAscii,
  projectIsometric,
  selectSobelEdgeGlyph,
  unprojectIsometricToWorld,
} from './isometric25d';
import {
  ZERO_AMBIENT_MIX,
  computeTargetAmbientMix,
  stepAmbientCrossfade,
} from './ambientAudio';
import { DEFAULT_SETTINGS, EnemyArchetype, SaveGameData, TileType } from './types';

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

test('10-realm campaign unlocks sequentially upon completing map shrines and quests/kills, with Surya blade & save persistence', () => {
  assert.equal(REALM_ORDER.length, 10, 'campaign must include at least 10 distinct realms');
  assert.equal(SWORD_ORDER.length, 5, 'arsenal must include 5 toggleable swords including Surya');
  assert.equal(HIDDEN_QUESTS.length, 11, 'all 11 realm hidden quests must be defined');

  // Verify required thematic realms exist
  assert.equal(REALMS['haunted-village'].visualTheme, 'haunted');
  assert.equal(REALMS['abandoned-ruins'].visualTheme, 'ruins');
  assert.equal(REALMS['crimson-sea'].visualTheme, 'sea');
  assert.equal(REALMS['swarna-mandir'].visualTheme, 'india-temple');
  assert.equal(REALMS['kailash-dham'].visualTheme, 'india-divine');
  assert.equal(getNextRealmId('sakura-edo'), 'frost-peaks');
  assert.equal(getPrevRealmId('sakura-edo'), null);
  assert.equal(getNextRealmId('takamagahara'), null);

  const campaign = createInitialCampaign();
  const armory = createInitialArmory();

  assert.equal(isRealmUnlocked(campaign, 'sakura-edo'), true);
  assert.equal(isRealmUnlocked(campaign, 'frost-peaks'), false);
  assert.equal(isRealmUnlocked(campaign, 'swarna-mandir'), false);

  // Insufficient shrines must not unlock next realm
  const partial = evaluateRealmCompletion(campaign, armory, 'sakura-edo', 1, 10);
  assert.equal(partial.newlyCompleted, false);
  assert.equal(partial.unlockedNextRealm, null);
  assert.equal(isRealmUnlocked(campaign, 'frost-peaks'), false);

  // Meeting required shrines + claiming the realm quest completes Realm 1 & unlocks Realm 2
  unlockQuestReward(armory, REALMS['sakura-edo'].realmQuestId);
  const completed1 = evaluateRealmCompletion(campaign, armory, 'sakura-edo', 2, 0);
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
  assert.deepEqual(parsed.campaign?.unlockedRealms, ['sakura-edo', 'frost-peaks', 'haunted-village']);
  assert.deepEqual(parsed.campaign?.completedRealms, ['sakura-edo', 'frost-peaks']);
});

test('all 18 Japanese folklore yokai & Indian sacred animals simulate cleanly and render 3D ASCII sprites', () => {
  const archetypes = Object.keys(ENEMY_SPECS) as EnemyArchetype[];
  assert.equal(archetypes.length, 18, 'expected 18 enemy archetypes (13 Japanese folklore + 5 Indian sacred animals)');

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


