export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraViewMode = 'first-person' | 'isometric';

export type ElementType = 'kaze' | 'hi' | 'rai';

export type BiomeId = 0 | 1 | 2 | 3 | 4;

export const BIOME_NAMES: Record<BiomeId, string> = {
  0: 'Sakura Vale',
  1: 'Bamboo Highlands',
  2: 'Kamo Riverlands',
  3: 'Crimson Shrine Terraces',
  4: 'Ash Oni Caldera',
};

export enum TileType {
  Grass = 0,
  StoneRoad = 1,
  Water = 2,
  Bridge = 3,
  SakuraTree = 4,
  Bamboo = 5,
  RockWall = 6,
  ShrineWall = 7,
  Brazier = 8,
  ToriiPillar = 9,
  ToriiCore = 10,
  TallGrass = 11,
  AshGround = 12,
  LavaRift = 13,
  StoneFloor = 14,
  Chest = 15,
  Lantern = 16,
  Reed = 17,
  Portal = 18,
  RelicAltar = 19,
  MonumentCore = 20,
  MonumentWall = 21,
  MonumentArch = 22,
  MonumentFloor = 23,
  SnowSlope = 24,
  TallPine = 25,
  Waterfall = 26,
  CanyonAbyss = 27,
  RedRockSlope = 28,
  RedHoodoo = 29,
  CanyonCheckpoint = 30,
  SaguaroCactus = 31,
  DesertFlora = 32,
  WildflowerMeadow = 33,
  EmeraldCanopyTree = 34,
  GiantWaterfall = 35,
  SecretCave = 36,
  ForestBush = 37,
  FujiTree = 38,
  MazeWall = 39,
  MazeShiftWall = 40,
  MazeIllusionWall = 41,
  MazeBouncePad = 42,
  MazeSwitch = 43,
  MazeExitGate = 44,
}

export type WildlifeKind =
  | 'wild-cat'
  | 'giant-bird'
  | 'canyon-bat'
  | 'songbird'
  | 'forest-deer'
  | 'butterfly'
  | 'white-crane'
  | 'rabbit'
  | 'raccoon'
  | 'squirrel'
  | 'small-bird'
  | 'river-fish';

export interface WildlifeEntity {
  id: number;
  kind: WildlifeKind;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  angle: number;
  wingPhase: number;
  state: 'roam' | 'pause' | 'flee' | 'soar' | 'flutter' | 'guide' | 'curious';
  stateTimer: number;
  homeX: number;
  homeY: number;
  orbitRadius: number;
  orbitSpeed: number;
  baseAltitude: number;
  discovered: boolean;
  guideWaypointIndex?: number;
  curiousCooldown?: number;
}

export interface SecretCavePoint {
  x: number;
  y: number;
  name: string;
  targetRealm: import('./realms').RealmId;
}

export interface StanceConfig {
  id: ElementType;
  key: '1' | '2' | '3';
  name: string;
  japaneseName: string;
  role: string;
  skillName: string;
  burstName: string;
  skillCooldown: number;
  burstEnergyCost: number;
  baseDamage: number;
  speedBonus: number;
  colorHex: string;
  rgb: [number, number, number];
  glowRgb: [number, number, number];
}

export const STANCES: Record<ElementType, StanceConfig> = {
  kaze: {
    id: 'kaze',
    key: '1',
    name: 'Wind',
    japaneseName: 'Kaze',
    role: 'Swift Gale',
    skillName: 'Gale Cleave',
    burstName: 'Tempest Vortex',
    skillCooldown: 4.5,
    burstEnergyCost: 60,
    baseDamage: 18,
    speedBonus: 1.12,
    colorHex: '#5eead4',
    rgb: [94, 234, 212],
    glowRgb: [45, 212, 191],
  },
  hi: {
    id: 'hi',
    key: '2',
    name: 'Flame',
    japaneseName: 'Hi',
    role: 'Ember Strike',
    skillName: 'Crimson Arc',
    burstName: 'Blazing Lotus',
    skillCooldown: 5.5,
    burstEnergyCost: 70,
    baseDamage: 24,
    speedBonus: 1.0,
    colorHex: '#fb7185',
    rgb: [251, 113, 133],
    glowRgb: [244, 63, 94],
  },
  rai: {
    id: 'rai',
    key: '3',
    name: 'Thunder',
    japaneseName: 'Rai',
    role: 'Storm Flash',
    skillName: 'Bolt Step',
    burstName: 'Storm Judgment',
    skillCooldown: 5.0,
    burstEnergyCost: 65,
    baseDamage: 21,
    speedBonus: 1.06,
    colorHex: '#c084fc',
    rgb: [192, 132, 252],
    glowRgb: [168, 85, 247],
  },
};

export type TerminalThemeId = 'edo-ink' | 'midnight' | 'amber-crt' | 'jade-crt';

export interface TerminalTheme {
  id: TerminalThemeId;
  label: string;
  bgHex: string;
  bgRgb: [number, number, number];
  tintRgb: [number, number, number];
  saturation: number;
}

export const TERMINAL_THEMES: Record<TerminalThemeId, TerminalTheme> = {
  'edo-ink': {
    id: 'edo-ink',
    label: 'Edo Ink',
    bgHex: '#0b0a0d',
    bgRgb: [11, 10, 13],
    tintRgb: [255, 246, 232],
    saturation: 1.0,
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight Terminal',
    bgHex: '#070c14',
    bgRgb: [7, 12, 20],
    tintRgb: [224, 238, 255],
    saturation: 1.05,
  },
  'amber-crt': {
    id: 'amber-crt',
    label: 'Amber Phosphor',
    bgHex: '#100b04',
    bgRgb: [16, 11, 4],
    tintRgb: [255, 196, 92],
    saturation: 0.22,
  },
  'jade-crt': {
    id: 'jade-crt',
    label: 'Jade Phosphor',
    bgHex: '#05100c',
    bgRgb: [5, 16, 12],
    tintRgb: [120, 255, 195],
    saturation: 0.25,
  },
};

export type LightingQuality = 'raycast' | 'fast';
export type FontScale = 'compact' | 'standard' | 'large';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  theme: TerminalThemeId;
  lightingQuality: LightingQuality;
  scanlines: boolean;
  bloom: boolean;
  weatherEffects: boolean;
  fontScale: FontScale;
  touchControls: TouchControlsMode;
  soundscape: import('./soundtrack').JapaneseSoundscapeId;
  muted: boolean;
  volume: number;
  rotationSensitivity3D: number;
  hudLayout: import('./hudLayout').HudLayoutConfig;
  showGuideway: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  theme: 'edo-ink',
  lightingQuality: 'raycast',
  scanlines: true,
  bloom: true,
  weatherEffects: true,
  fontScale: 'standard',
  touchControls: 'auto',
  soundscape: 'auto',
  muted: false,
  volume: 0.55,
  rotationSensitivity3D: 1.0,
  hudLayout: {},
  showGuideway: true,
};

export type EnemyArchetype =
  | 'ashigaru'
  | 'ronin'
  | 'onmyoji'
  | 'oni'
  | 'kitsune'
  | 'tengu'
  | 'kappa'
  | 'yurei'
  | 'yuki-onna'
  | 'jorogumo'
  | 'karakasa'
  | 'gashadokuro'
  | 'umi-bozu'
  | 'bengal-tiger'
  | 'sacred-peacock'
  | 'sacred-elephant'
  | 'king-cobra'
  | 'sacred-bull'
  | 'yeti'
  | 'bigfoot'
  | 'labyrinth-warden';

export type EnemyState =
  | 'idle'
  | 'patrol'
  | 'pursue'
  | 'kite'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'stagger'
  | 'dying';

export interface EnemyEntity {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  aggroRange: number;
  state: EnemyState;
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  appliedElement: ElementType | null;
  elementTimer: number;
  walkCycle: number;
  hasAttackToken: boolean;
  targetX: number;
  targetY: number;
  koTimer: number;
  xpValue: number;
  scoreValue: number;
  blindTimer?: number;
}

export interface Projectile {
  active: boolean;
  fromPlayer: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  damage: number;
  element: ElementType | null;
  charCode: number;
  r: number;
  g: number;
  b: number;
  piercing?: boolean;
  sourceName?: string;
  sourceArchetype?: EnemyArchetype;
}

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
  flicker?: number;
}

export interface ShrinePoint {
  id: number;
  name: string;
  biome: BiomeId;
  x: number;
  y: number;
  attuned: boolean;
}

export interface ChestPoint {
  id: number;
  x: number;
  y: number;
  opened: boolean;
  biome: BiomeId;
}

export interface SaveSlotSummary {
  slot: number;
  exists: boolean;
  savedAt: number;
  level: number;
  biomeName: string;
  shrinesAttuned: number;
  totalShrines: number;
  score: number;
  playTime: number;
  seed: number;
}

export interface SaveGameData {
  version: number;
  savedAt: number;
  seed: number;
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    stamina: number;
    maxStamina: number;
    energy: number;
    level: number;
    xp: number;
    xpToNext: number;
    stance: ElementType;
    attackPower: number;
  };
  world: {
    timeOfDay: number;
    attunedShrineIds: number[];
    openedChestIds: number[];
    exploredChunks: number[];
    realmId?: import('./realms').RealmId;
    weather?: 'clear' | 'rain' | 'snow' | 'fog';
    season?: 'spring' | 'summer' | 'autumn' | 'winter';
    snowBuildup?: number;
    discoveredMonumentIds?: string[];
    birdFollowSec?: number;
    secretCaveUnlocked?: boolean;
  };
  armory?: {
    unlockedSwords: Array<import('./realms').SwordId>;
    equippedSword: import('./realms').SwordId;
    shieldUnlocked: boolean;
    shieldActive: boolean;
    completedQuests: Array<import('./realms').HiddenQuestId>;
  };
  campaign?: {
    unlockedRealms: Array<import('./realms').RealmId>;
    completedRealms: Array<import('./realms').RealmId>;
    realmStats: Partial<
      Record<
        import('./realms').RealmId,
        { shrinesPurified: number; kills: number; questClaimed: boolean }
      >
    >;
  };
  stats: {
    score: number;
    bestScore: number;
    enemiesDefeated: number;
    reactionsTriggered: number;
    playTime: number;
  };
  compendium?: import('./compendium').CompendiumProgress;
}

export interface DefeatCause {
  kind: 'enemy' | 'hazard' | 'unknown';
  name: string;
  detail: string;
  archetype?: EnemyArchetype;
}

export interface RunOutcomeSnapshot {
  victory: boolean;
  score: number;
  bestScore: number;
  level: number;
  shrinesAttuned: number;
  totalShrines: number;
  enemiesDefeated: number;
  reactionsTriggered: number;
  playTime: number;
  seed: number;
  biomeName: string;
  realmName: string;
  realmIndex: number;
  defeatCause: DefeatCause | null;
  canRespawnAtCheckpoint?: boolean;
  activeCheckpointName?: string | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  hp: number;
  maxHp: number;
  trailHp: number;
  stamina: number;
  maxStamina: number;
  energy: number;
  maxEnergy: number;
  level: number;
  xp: number;
  xpToNext: number;
  stance: ElementType;
  skillCooldown: number;
  skillMaxCooldown: number;
  // New samurai fighting skills live state
  parryCooldown: number;
  parryActive: boolean;
  riposteReady: boolean;
  cycloneCooldown: number;
  bladeWaveCooldown: number;
  plungeCooldown: number;
  comboCount: number;
  score: number;
  bestScore: number;
  biome: BiomeId;
  biomeName: string;
  realmId: import('./realms').RealmId;
  realmName: string;
  realmIndex: number;
  totalRealms: number;
  unlockedRealms: Array<import('./realms').RealmId>;
  completedRealms: Array<import('./realms').RealmId>;
  realmKills: number;
  realmRequiredKills: number;
  realmRequiredShrines: number;
  realmQuestClaimed: boolean;
  weather: 'clear' | 'rain' | 'snow' | 'fog';
  weatherLabel: string;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  seasonLabel: string;
  seasonAccentHex: string;
  snowBuildup: number;
  moveSpeedMultiplier: number;
  footingLabel: string;
  equippedSword: import('./realms').SwordId;
  unlockedSwords: Array<import('./realms').SwordId>;
  shieldUnlocked: boolean;
  shieldActive: boolean;
  completedQuests: Array<import('./realms').HiddenQuestId>;
  armoryOpen: boolean;
  timeOfDayLabel: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerAngle: number;
  viewMode: CameraViewMode;
  isoOrbitLocked?: boolean;
  compassDegrees: number;
  compassCardinal: string;
  shrineBearings: Array<{
    id: number;
    label: string;
    attuned: boolean;
    relativeAngle: number;
    dist: number;
  }>;
  minimap: {
    size: number;
    tiles: number[];
    blips: Array<{
      dx: number;
      dy: number;
      kind:
        | 'enemy'
        | 'shrine-unattuned'
        | 'shrine-attuned'
        | 'chest'
        | 'crocodile'
        | 'crocodile-leap'
        | 'portal'
        | 'relic'
        | 'monument'
        | 'secret-cave'
        | 'bird-guide';
    }>;
    playerAngle: number;
    subX: number;
    subY: number;
  } | null;
  shrinesAttuned: number;
  totalShrines: number;
  monumentsDiscovered: number;
  totalMonuments: number;
  activeMonument: {
    id: string;
    name: string;
    localName: string;
    country: 'Japan' | 'India';
    cityTag: string;
    tagline: string;
    touristFact: string;
    inspected: boolean;
    isInsideInterior: boolean;
    inPeaceSanctuary: boolean;
  } | null;
  nearestShrineDir: string;
  nearestShrineDist: number;
  interactPrompt: string | null;
  reactionBanner: { text: string; color: string } | null;
  fps: number;
  loadedChunks: number;
  totalWorldTiles: number;
  muted: boolean;
  worldMapOpen: boolean;
  outcome: RunOutcomeSnapshot | null;
  activeCheckpointName?: string | null;
  wildlifeSpotted?: number;
  totalWildlife?: number;
  oxygen: number;
  maxOxygen: number;
  submerged: boolean;
  cactusSpikeFlash: number;
  canyonRainFill: number;
  birdFollowSec: number;
  birdFollowTargetSec: number;
  birdFollowingActive: boolean;
  secretCaveUnlocked: boolean;
  secretRealmUnlocked: boolean;
  unlockedSkills: Array<import('./progression').SkillId>;
  portalsOpen: boolean;
  objectiveText: string;
  nearestTarget: import('./progression').TargetMarkerSnapshot | null;
  soundscape?: import('./soundtrack').JapaneseSoundscapeId;
  soundscapeLabel?: string;
  fujiZone?: 'forest' | 'timberline' | 'whiteout' | 'summit';
  fujiStoreys?: number;
  fujiStations?: Array<{ id: number; name: string; storeys: number; unlocked: boolean }>;
  fujiWildlifeBonusClaimed?: boolean;
  summitViewpointActive?: boolean;
  mazeActive?: boolean;
  flashbangCharges?: number;
  maxFlashbangCharges?: number;
  flashbangCooldown?: number;
  flashbangScreenFlash?: number;
  flashbangRevealTimer?: number;
  wardenDangerLevel?: number;
  mazeCompleted?: boolean;
}

export type ValleyDeathKind = 'canyon-rock-fall' | 'sanctuary-wave-drown';

export interface ValleyDeathAnimState {
  kind: ValleyDeathKind;
  age: number;
  duration: number;
  impactTime: number;
  impacted: boolean;
  startZ: number;
  floorZ: number;
  currentZ: number;
  initialVz?: number;
  gravity?: number;
  x: number;
  y: number;
  causeName: string;
  causeDetail: string;
}

export interface WaterRipple {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  strong: boolean;
}

export interface PerfMetricsSnapshot {
  fps: number;
  frameMs: number;
  simMs: number;
  renderMs: number;
  enemies: number;
  crocodiles: number;
  wildlife: number;
  particles: number;
  maxParticles: number;
  projectiles: number;
  maxProjectiles: number;
  ripples: number;
  groundDecals: number;
  wallDecals: number;
  burstRings: number;
  bushDisturbances: number;
  loadedChunks: number;
  viewMode: CameraViewMode;
  heapUsedMb: number | null;
  heapTotalMb: number | null;
}


