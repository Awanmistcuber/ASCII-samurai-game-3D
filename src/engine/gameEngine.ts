import { DynamicAmbientAudioManager } from './ambientAudio';
import { SamuraiAudioSynth } from './audio';
import {
  BattleDecalSystem,
  PLAYER_BLOOD_RGB,
  generateEnemyDeathBurst,
  getDeathBurstStyle,
} from './battleEffects';
import {
  BestiaryId,
  CompendiumProgress,
  mergeCompendiumProgress,
} from './compendium';
import {
  computeAttackDamage,
  computeFightingSkillDamage,
  createEnemy,
  hasLineOfSight,
  resolveDefeatCause,
  resolveElementalReaction,
  resolvePerfectParry,
  stepEnemyBehavior,
  xpRequiredForLevel,
} from './combat';
import {
  CrocodileEntity,
  MAX_ACTIVE_CROCODILES,
  collectRiverSpawnCandidates,
  createCrocodile,
  stepCrocodileBehavior,
} from './crocodiles';
import {
  getTileElevationInfo,
  isometricDirectionalInputRad,
  isoYawStepsToRadians,
  normalizeIsoAngleRad,
  rotateIsoGrid,
  shortestIsoAngleDelta,
  unrotateIsoGrid,
} from './isometric25d';
import { IsometricHybridRenderer } from './isometricRenderer';
import {
  buildMonumentInteriorGlowLights,
  isPointInsideMonumentInterior,
  MonumentPoint,
  sampleMonumentInteriorGlowMote,
} from './monuments';
import {
  angleToCompassDegrees,
  compassDegreesToCardinal,
  computeShrineBearings,
  sampleMinimapSnapshot,
} from './navigation';
import {
  SKILL_ORDER,
  SPAWN_SAFE_RADIUS,
  SkillId,
  arePortalsOpen,
  buildInitialEncounterOffsets,
  isInsideSpawnSafeZone,
  resolveActiveObjective,
} from './progression';
import {
  WARMUP_STAGE_LABELS,
  warmupProceduralTextures,
  warmupTerminalBlit,
  warmupWorldTerrain,
} from './preloadWarmup';
import { WolfensteinAsciiRenderer } from './raycaster3d';
import {
  BushDisturbance,
  FUJI_CENTER_X,
  FUJI_CENTER_Y,
  FUJI_CRATER_RIM_R,
  FUJI_SACRED_TREE_SHRINES,
  FUJI_STATION_PADS,
  bushTileKey,
  getFujiAltitudeAtmosphere,
  isBushFragile,
} from './fujiWorld';
import {
  FLASHBANG_BLIND_SEC,
  FLASHBANG_RADIUS,
  FLASHBANG_REVEAL_SEC,
  MAX_FLASHBANG_CHARGES,
} from './mazeWorld';
import {
  ArmoryState,
  areAllMainRealmsCompleted,
  CANYON_BIRD_FOLLOW_TARGET_SEC,
  CampaignState,
  HIDDEN_QUESTS,
  HiddenQuestId,
  REALMS,
  REALM_ORDER,
  RealmId,
  SWORDS,
  SWORD_ORDER,
  SwordId,
  ZEN_REALM_IDS,
  applyShieldMitigation,
  createInitialArmory,
  createInitialCampaign,
  cycleEquippedSword,
  evaluateRealmCompletion,
  isRealmUnlocked,
  unlockQuestReward,
} from './realms';
import { hash2D } from './rng';
import {
  SAKURA_BLOSSOM_RADIUS,
  SeasonState,
  SeasonType,
  WeatherState,
  WeatherType,
  computeMovementSpeedMultiplier,
  computeSakuraTreeProximity,
  createSeasonState,
  createWeatherState,
  cycleNextSeason,
  cycleNextWeather,
  findNearbySakuraTrees,
  getSeasonConfig,
  getWeatherModifiers,
  stepSeasonState,
  stepWeatherState,
} from './weather';
import {
  JAPANESE_SOUNDSCAPES,
  JapaneseSoundscapeId,
  JapaneseSoundtrackGenerator,
  getNextSoundscapeId,
  resolveJapaneseSoundscape,
} from './soundtrack';
import { clampRotationSensitivity, sanitizeHudLayout } from './hudLayout';
import {
  SAVE_VERSION,
  loadBestScore,
  loadCompendiumProgress,
  loadDeviceProfile,
  loadFromSlot,
  loadSettings,
  saveBestScore,
  saveCompendiumProgress,
  saveDeviceProfile,
  saveSettings,
  saveToSlot,
} from './storage';
import { AsciiTerminalBuffer } from './terminalBuffer';
import {
  BIOME_NAMES,
  BiomeId,
  CameraViewMode,
  DefeatCause,
  ElementType,
  EnemyArchetype,
  EnemyEntity,
  GamePhase,
  GameSettings,
  HudSnapshot,
  LightSource,
  PerfMetricsSnapshot,
  Projectile,
  RunOutcomeSnapshot,
  STANCES,
  SaveGameData,
  TileType,
  ValleyDeathAnimState,
  ValleyDeathKind,
  WaterRipple,
  WildlifeEntity,
} from './types';
import {
  buildWorldSlashTrailGlyphs,
  pickTrailCharCode,
  resolveElementalTrailProfile,
  sampleTrailRgb,
} from './swordTrails';
import {
  createCanyonWildlife,
  createFujiWildlife,
  createSanctuaryWildlife,
  stepCanyonWildlife,
} from './wildlife';
import {
  CANYON_ABYSS_Z,
  CANYON_RIM_Z,
  ProceduralWorld,
  TOTAL_WORLD_TILES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './world';

const MAX_PARTICLES = 768;
const MAX_PROJECTILES = 36;
const MAX_ACTIVE_ENEMIES = 28;
const MAX_ACTIVE_ALPINE_ENEMIES = 5;
const MAX_ATTACK_TOKENS = 3;
const MAX_BUSH_DISTURBANCES = 256;
const MAX_WATER_RIPPLES = 24;

export class SamuraiGameEngine {
  private hostEl: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private readonly terminal = new AsciiTerminalBuffer();
  private readonly raycaster = new WolfensteinAsciiRenderer();
  private readonly isoRenderer = new IsometricHybridRenderer();
  private readonly battleDecals = new BattleDecalSystem();
  private readonly audio = new SamuraiAudioSynth();
  private readonly ambientAudio = new DynamicAmbientAudioManager();
  private readonly soundtrack = new JapaneseSoundtrackGenerator();

  private viewMode: CameraViewMode = 'first-person';
  private viewTransitionFlash = 0;
  private isoYaw = 0;
  private isoYawRad = 0;
  private isoYawVel = 0;
  private isoYawRingFade = 0;
  private isoYawCooldown = 0;
  private isoYawLocked = false;

  public world: ProceduralWorld;
  public settings: GameSettings;

  private phase: GamePhase = 'title';
  private worldMapOpen = false;
  private armoryOpen = false;
  private outcome: RunOutcomeSnapshot | null = null;
  private lastDamageSource: DefeatCause | null = null;

  // Dynamic Seasonal Weather Cycle, 10-Realm Unlock Campaign, Armory & New Fighting Skills
  private weatherState: WeatherState = createWeatherState('clear');
  private seasonState: SeasonState = createSeasonState('spring');
  private armory: ArmoryState = createInitialArmory();
  private campaign: CampaignState = createInitialCampaign();
  private unlockedSkills: SkillId[] = [...SKILL_ORDER];
  private shieldBlockFlash = 0;
  private portalWarpFlash = 0;
  private hitSparkTimer = 0;

  // New Samurai Fighting Skills: [R] Parry, [X] 360 Cyclone, [G] Blade Wave, [H] Sky Plunge
  private parryActiveTimer = 0;
  private parryCooldown = 0;
  private parryBufferTimer = 0;
  private parryFlash = 0;
  private riposteTimer = 0;
  private cycloneCooldown = 0;
  private cycloneFlash = 0;
  private bladeWaveCooldown = 0;
  private plungeCooldown = 0;
  private plungeAirTimer = 0;
  private plungeFlash = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private simAccumulator = 0;
  private elapsedSec = 0;
  private playTime = 0;
  private fpsSmoothed = 60;
  private hudEmitTimer = 0;

  // Hitstop & camera trauma
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private defeatDelayTimer = 0;
  private pendingDefeat = false;
  private valleyDeath: ValleyDeathAnimState | null = null;
  private autosaveTimer = 0;

  // Shared world-space samurai state (used seamlessly by both 1P Raycast and 2.5D Isometric modes)
  private playerX = 128.5;
  private playerY = 128.5;
  private playerZ = 0;
  private playerVz = 0;
  private isoCamZ = 0;
  private jumpBufferTimer = 0;
  private alpineClimbPromptTimer = 0;
  private playerAngle = -0.22; // Facing ENE through Edo courtyard gate toward Torii Shrine & Mt. Fuji
  private playerHp = 120;
  private playerMaxHp = 120;
  private playerTrailHp = 120;
  private playerStamina = 100;
  private playerMaxStamina = 100;
  private playerEnergy = 40;
  private readonly playerMaxEnergy = 100;
  private playerLevel = 1;
  private playerXp = 0;
  private playerXpToNext = xpRequiredForLevel(1);
  private playerAttackPower = 18;
  private stance: ElementType = 'kaze';

  private walkDistance = 0;
  private footstepAccum = 0;
  private playerHitFlash = 0;
  private invulnTimer = 0;

  // First-person combat & katana animation state
  private dashTimer = 0;
  private dashDirX = 1;
  private dashDirY = 0;
  private dashCooldown = 0;
  private attackCooldown = 0;
  private comboStep = 0;
  private comboResetTimer = 0;
  private slashAnimAge = 0;
  private slashAnimDuration = 0.22;
  private skillCooldown = 0;
  private skillMaxCooldown = STANCES.kaze.skillCooldown;
  private skillFlash = 0;
  private burstFlash = 0;

  // Input buffering, mouse look & mobile/tablet virtual controller state
  private readonly heldKeys = new Set<string>();
  private readonly justPressedKeys = new Set<string>();
  private attackBufferTimer = 0;
  private dashBufferTimer = 0;
  private skillBufferTimer = 0;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private pointerDownMoved = false;
  private lookPointerId: number | null = null;
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchTurnRate = 0;
  private orientationBlocked = false;
  private overlayPaused = false;
  private loadingBlocked = false;
  private warmupTerminal: AsciiTerminalBuffer | null = null;
  private lastWheelSwordAt = 0;
  private uiHandlers: {
    onRequestStart?: () => void;
    onToggleBestiary?: () => void;
    onDismissOverlay?: (reason: 'confirm' | 'cancel') => void;
  } = {};

  // Title camera tour state
  private titleCamX = 127.0;
  private titleCamY = 128.5;
  private titleCamAngle = -0.18;

  // World progression & stats
  private timeOfDay = 0.72; // Golden-crimson Edo sunset twilight
  private score = 0;
  private bestScore = 0;
  private enemiesDefeated = 0;
  private reactionsTriggered = 0;
  private compendium: CompendiumProgress = loadCompendiumProgress();
  private nextEnemyId = 1;
  private enemySpawnTimer = 1.2;
  private reactionBanner: { text: string; color: string; timer: number } | null = null;
  private interactPrompt: string | null = null;
  private activeMonumentId: string | null = null;
  private inspectedMonumentId: string | null = null;

  // Entities & zero-GC SoA particle ring buffer
  private enemies: EnemyEntity[] = [];
  private crocodiles: CrocodileEntity[] = [];
  private wildlife: WildlifeEntity[] = [];
  private activeCheckpoint: { x: number; y: number; z: number; angle: number; name: string } | null = null;
  private canyonAbyssFallTimer = 0;
  private canyonRainFill = 0;
  private playerOxygen = 100;
  private readonly playerMaxOxygen = 100;
  private isPlayerSubmerged = false;
  private submergedWaterZ: number | null = null;
  private lowOxygenWarned = false;
  private underwaterBubbleTimer = 0;
  private cactusDamageCooldown = 0;
  private cactusSpikeFlash = 0;
  private waterRipples: WaterRipple[] = [];
  private waterRippleTimer = 0;
  private birdFollowSec = 0;
  private birdFollowingActive = false;
  private secretCaveUnlocked = false;
  private birdMilestone30Shown = false;
  private birdMilestone90Shown = false;
  private birdCallTimer = 3.5;
  private birdTrailTimer = 0;
  private nextCrocId = 1;
  private crocSpawnTimer = 0.4;
  private crocLeapOverlayTimer = 0;
  private readonly crocLeapOverlayDuration = 0.72;
  private wasPlayerInWater = false;
  private fujiZoneLast: 'forest' | 'timberline' | 'whiteout' | 'summit' = 'forest';
  private curiousFishAnnounced = false;
  private summitViewpointActive = false;
  // Kuroi Shadow Labyrinth state (blind maze, flashbangs, wardens, interactive pads)
  private flashbangCharges = 0;
  private flashbangCooldown = 0;
  private flashbangScreenFlash = 0;
  private flashbangRevealTimer = 0;
  private wardenDangerLevel = 0;
  private mazeSwitchCooldown = 0;
  private mazeBounceCooldown = 0;
  private mazeLastSwitchKey = -1;
  private mazeCompleted = false;
  private fujiAttunedStations: Set<number> = new Set();
  private fujiWildlifeBonusClaimed = false;
  private sacredTreesVisited: Set<string> = new Set();
  private bushDisturbances: Map<number, BushDisturbance> = new Map();
  private readonly projectiles: Projectile[] = [];

  private readonly pActive = new Uint8Array(MAX_PARTICLES);
  private readonly pX = new Float32Array(MAX_PARTICLES);
  private readonly pY = new Float32Array(MAX_PARTICLES);
  private readonly pZ = new Float32Array(MAX_PARTICLES);
  private readonly pVx = new Float32Array(MAX_PARTICLES);
  private readonly pVy = new Float32Array(MAX_PARTICLES);
  private readonly pVz = new Float32Array(MAX_PARTICLES);
  private readonly pGravity = new Float32Array(MAX_PARTICLES);
  private readonly pDrag = new Float32Array(MAX_PARTICLES);
  private readonly pAge = new Float32Array(MAX_PARTICLES);
  private readonly pLife = new Float32Array(MAX_PARTICLES);
  private readonly pChar = new Uint8Array(MAX_PARTICLES);
  private readonly pR = new Uint8Array(MAX_PARTICLES);
  private readonly pG = new Uint8Array(MAX_PARTICLES);
  private readonly pB = new Uint8Array(MAX_PARTICLES);
  private readonly pGlow = new Uint8Array(MAX_PARTICLES);
  private particleCursor = 0;

  // Pre-allocated scratch buffers
  private dirtyScratch = new Uint32Array(272 * 128);
  private readonly visibleLightsScratch: LightSource[] = [];
  private ambientPetalTimer = 0;
  private monumentGlowTimer = 0;
  private canvasW = 1280;
  private canvasH = 720;
  private canvasDpr = 1;

  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;

  private readonly boundKeyDown: (e: KeyboardEvent) => void;
  private readonly boundKeyUp: (e: KeyboardEvent) => void;
  private readonly boundBlur: () => void;
  private readonly boundVisibility: () => void;
  private readonly boundMouseMove: (e: MouseEvent) => void;
  private readonly boundMouseUp: () => void;
  private readonly boundPointerMove: (e: PointerEvent) => void;
  private readonly boundPointerUp: (e: PointerEvent) => void;
  private readonly boundPagePersist: () => void;
  private readonly boundCanvasPointerDown: (e: PointerEvent) => void;
  private readonly boundCanvasContextMenu: (e: MouseEvent) => void;
  private readonly boundCanvasWheel: (e: WheelEvent) => void;
  private frameMsSmoothed = 16.6;
  private simMsSmoothed = 0;
  private renderMsSmoothed = 0;
  private cachedQuestRealmId: RealmId | null = null;
  private cachedRealmQuestIds: HiddenQuestId[] = [];

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    this.settings = loadSettings();
    const deviceProfile = loadDeviceProfile();
    this.bestScore = Math.max(loadBestScore(), deviceProfile.bestScore);
    this.applyDeviceProfileToSession(deviceProfile);
    this.audio.configure(this.settings.muted, this.settings.volume);
    this.ambientAudio.configure(this.settings.muted, this.settings.volume);
    this.soundtrack.configure(this.settings.muted, this.settings.volume, this.settings.soundscape);

    const initialSeed = 20260417;
    this.world = new ProceduralWorld(initialSeed);
    this.playerX = this.world.spawnX + 0.5;
    this.playerY = this.world.spawnY + 0.5;

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        fromPlayer: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        damage: 10,
        element: null,
        charCode: 42,
        r: 255,
        g: 255,
        b: 255,
      });
    }

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clearAllInputs.bind(this);
    this.boundVisibility = () => {
      if (document.hidden) {
        this.clearAllInputs();
        this.persistDeviceProgress(this.phase === 'playing' || this.phase === 'paused');
      }
    };
    this.boundPagePersist = () => {
      this.persistDeviceProgress(this.phase === 'playing' || this.phase === 'paused');
    };
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseUp = () => {
      this.isDraggingLook = false;
    };
    this.boundPointerMove = this.handleTouchLookMove.bind(this);
    this.boundPointerUp = this.handleTouchLookEnd.bind(this);
    this.boundCanvasPointerDown = (e: PointerEvent) => {
      this.unlockAllAudio();
      if (
        this.phase !== 'playing' ||
        this.worldMapOpen ||
        this.armoryOpen ||
        this.orientationBlocked ||
        this.overlayPaused
      ) {
        return;
      }

      if (e.pointerType === 'touch') {
        if (this.viewMode === 'isometric') {
          this.aimPlayerAtCanvasPoint(e.clientX, e.clientY);
          return;
        }
        if (this.lookPointerId === null) {
          this.lookPointerId = e.pointerId;
          this.lastPointerX = e.clientX;
        }
        return;
      }

      if (this.viewMode === 'isometric') {
        this.aimPlayerAtCanvasPoint(e.clientX, e.clientY);
        if (e.button === 0) {
          this.attackBufferTimer = 0.14;
        } else if (e.button === 2) {
          this.triggerPerfectParry();
        }
        return;
      }
      if (e.button === 0) {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.pointerDownMoved = false;
        this.attackBufferTimer = 0.14;
      } else if (e.button === 2) {
        this.isDraggingLook = true;
        this.lastPointerX = e.clientX;
        this.triggerPerfectParry();
      }
    };
    this.boundCanvasContextMenu = (e: MouseEvent) => e.preventDefault();
    this.boundCanvasWheel = (e: WheelEvent) => {
      if (
        this.phase !== 'playing' ||
        this.worldMapOpen ||
        this.armoryOpen ||
        this.orientationBlocked ||
        this.overlayPaused
      ) {
        return;
      }
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const now = performance.now();
      if (now - this.lastWheelSwordAt < 160) return;
      this.lastWheelSwordAt = now;
      this.cycleSword();
    };
  }

  private applyDeviceProfileToSession(profile = loadDeviceProfile()): void {
    this.armory = {
      unlockedSwords: [...profile.unlockedSwords],
      equippedSword: profile.equippedSword,
      shieldUnlocked: profile.shieldUnlocked,
      shieldActive: profile.shieldActive,
      completedQuests: [...profile.completedQuests],
    };
    this.campaign = {
      unlockedRealms: [...profile.unlockedRealms],
      completedRealms: [...profile.completedRealms],
      realmStats: Object.fromEntries(
        Object.entries(profile.realmStats).map(([k, v]) => [k, { ...v }])
      ),
    };
    this.bestScore = Math.max(this.bestScore, profile.bestScore);
    this.birdFollowSec = Math.max(this.birdFollowSec, profile.birdFollowSec);
    this.secretCaveUnlocked = Boolean(
      this.secretCaveUnlocked ||
        profile.secretCaveUnlocked ||
        this.campaign.unlockedRealms.includes('emerald-sanctuary')
    );
    this.birdMilestone30Shown = this.birdFollowSec >= 30;
    this.birdMilestone90Shown = this.birdFollowSec >= 90;
    this.fujiAttunedStations = new Set(profile.fujiAttunedStations ?? []);
    this.fujiWildlifeBonusClaimed = Boolean(
      this.fujiWildlifeBonusClaimed || profile.fujiWildlifeBonusClaimed
    );
  }

  private persistDeviceProgress(includeAutosave = false): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }
    saveDeviceProfile({
      unlockedRealms: [...this.campaign.unlockedRealms],
      completedRealms: [...this.campaign.completedRealms],
      realmStats: Object.fromEntries(
        Object.entries(this.campaign.realmStats).map(([k, v]) => [k, { ...v }])
      ),
      unlockedSwords: [...this.armory.unlockedSwords],
      equippedSword: this.armory.equippedSword,
      shieldUnlocked: this.armory.shieldUnlocked,
      shieldActive: this.armory.shieldActive,
      completedQuests: [...this.armory.completedQuests],
      bestScore: Math.max(this.bestScore, this.score),
      birdFollowSec: this.birdFollowSec,
      secretCaveUnlocked: this.secretCaveUnlocked,
      lastRealmId: this.world?.realmId ?? 'sakura-edo',
      fujiAttunedStations: Array.from(this.fujiAttunedStations).sort((a, b) => a - b),
      fujiWildlifeBonusClaimed: this.fujiWildlifeBonusClaimed,
    });
    saveCompendiumProgress(this.compendium);
    if (includeAutosave && this.world && !this.valleyDeath && this.playerHp > 0) {
      this.saveGameToSlot(0);
    }
  }

  private unlockAllAudio(): void {
    this.audio.unlock();
    const ctx = this.audio.getContext();
    this.ambientAudio.unlock(ctx);
    this.soundtrack.unlock(ctx);
  }

  public mount(hostEl: HTMLElement): void {
    this.hostEl = hostEl;
    const canvas = document.createElement('canvas');
    canvas.setAttribute('data-testid', 'ascii-terminal-canvas');
    canvas.className = 'block w-full h-full outline-none';
    canvas.tabIndex = 0;
    hostEl.innerHTML = '';
    hostEl.appendChild(canvas);

    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.terminal.setConfig(this.settings.theme, this.settings.scanlines);

    this.handleResize();

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(hostEl);

    canvas.addEventListener('pointerdown', this.boundCanvasPointerDown);
    canvas.addEventListener('contextmenu', this.boundCanvasContextMenu);
    canvas.addEventListener('wheel', this.boundCanvasWheel, { passive: false });

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('mousemove', this.boundMouseMove);
    window.addEventListener('mouseup', this.boundMouseUp);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    window.addEventListener('pagehide', this.boundPagePersist);
    window.addEventListener('beforeunload', this.boundPagePersist);
    document.addEventListener('visibilitychange', this.boundVisibility);

    const params = new URLSearchParams(window.location.search);
    const riverParam = params.get('river');
    const realmParam = params.get('realm') as RealmId | null;
    const weatherParam = params.get('weather') as WeatherType | null;
    const seasonParam = params.get('season') as SeasonType | null;
    const showcaseParam = params.get('showcase');
    const unlockAllParam = params.get('unlockall');
    const swordParam = params.get('sword') as SwordId | null;

    const viewParam = params.get('view');
    const monumentParam = params.get('monument');
    const initialRealm: RealmId =
      realmParam && REALMS[realmParam] ? realmParam : 'sakura-edo';

    if (riverParam === '1' || riverParam === 'leap') {
      this.startNewGame(this.world.baseSeed, initialRealm);
      this.positionPlayerAtSouthEastRiver(riverParam === 'leap');
    } else if (
      params.get('autostart') === '1' ||
      showcaseParam === '1' ||
      unlockAllParam === '1' ||
      monumentParam === '1' ||
      monumentParam === 'inside'
    ) {
      this.startNewGame(this.world.baseSeed, initialRealm);
      if (monumentParam === '1' || monumentParam === 'inside') {
        this.positionPlayerAtPrimaryMonument(monumentParam === 'inside');
      }
    } else {
      this.setPhase('title');
      this.seedTitleAmbientPetals();
    }

    if (viewParam === 'iso' || viewParam === 'isometric') {
      this.viewMode = 'isometric';
      this.terminal.invalidateAll();
      this.emitHud();
    }

    if (
      seasonParam &&
      (seasonParam === 'spring' ||
        seasonParam === 'summer' ||
        seasonParam === 'autumn' ||
        seasonParam === 'winter')
    ) {
      this.seasonState = createSeasonState(seasonParam);
      if (seasonParam === 'winter' && !weatherParam) {
        this.weatherState = createWeatherState('snow');
        this.weatherState.intensity = 0.92;
      }
      this.emitHud();
    }

    if (
      weatherParam &&
      (weatherParam === 'clear' ||
        weatherParam === 'rain' ||
        weatherParam === 'snow' ||
        weatherParam === 'fog')
    ) {
      const clampedWeather: WeatherType =
        this.isAlpineRealm() && weatherParam !== 'snow' && weatherParam !== 'rain'
          ? 'snow'
          : weatherParam;
      this.weatherState = createWeatherState(clampedWeather);
      this.weatherState.intensity = clampedWeather === 'clear' ? 0 : 1.0;
    }
    if (this.isAlpineRealm()) {
      this.seasonState = createSeasonState('winter', 90, 0.94);
    }

    if (unlockAllParam === '1' || showcaseParam === '1') {
      this.campaign.unlockedRealms = [...REALM_ORDER];
      this.unlockedSkills = [...SKILL_ORDER];
      this.armory = {
        unlockedSwords: [...SWORD_ORDER],
        equippedSword:
          swordParam && SWORDS[swordParam] ? swordParam : initialRealm === 'swarna-mandir' || initialRealm === 'kailash-dham' ? 'surya' : 'flame',
        shieldUnlocked: true,
        shieldActive: true,
        completedQuests: [
          'quest-flame-sword',
          'quest-shogun-shield',
          'quest-ice-sword',
          'quest-surya-blade',
        ],
      };
      this.world.relicAltars.forEach((r) => {
        if (this.armory.completedQuests.includes(r.id)) {
          this.world.markRelicClaimed(r.id);
        }
      });
      if (params.get('slash') === '1') {
        this.comboStep = 3;
        this.slashAnimDuration = 0.55;
        this.slashAnimAge = 0.30;
        this.hitSparkTimer = 0.14;
      }
      this.emitHud();
    }

    if (params.get('gameover') === '1') {
      if (this.phase === 'title') {
        this.startNewGame(this.world.baseSeed, initialRealm);
      }
      const causeParam = params.get('cause');
      this.enemiesDefeated = 14;
      this.reactionsTriggered = 5;
      this.playTime = 278;
      this.playerLevel = 4;
      this.score = 3420;
      this.world.shrines.slice(0, 3).forEach((s) => this.world.markShrineAttuned(s.id));
      if (causeParam === 'victory') {
        this.world.shrines.forEach((s) => this.world.markShrineAttuned(s.id));
        this.lastDamageSource = null;
        this.finalizeOutcome(true);
      } else if (causeParam === 'croc') {
        this.lastDamageSource = {
          kind: 'hazard',
          name: 'Kamo River Crocodile',
          detail: 'Leaping Ambush Jaws',
        };
        this.finalizeOutcome(false);
      } else if (causeParam === 'lava') {
        this.lastDamageSource = {
          kind: 'hazard',
          name: 'Volcanic Lava Rift',
          detail: 'Molten Caldera Burn',
        };
        this.finalizeOutcome(false);
      } else {
        this.lastDamageSource = {
          kind: 'enemy',
          name: 'Royal Bengal Tiger',
          detail: 'Lethal Strike',
          archetype: 'bengal-tiger',
        };
        this.finalizeOutcome(false);
      }
    }

    if (params.get('battle') === '1') {
      if (this.phase === 'title') {
        this.startNewGame(this.world.baseSeed, initialRealm);
      }
      // Seed realistic battle-worn ground & wall blood splatters plus two archetype death bursts near the player
      const getTile = (tx: number, ty: number) => this.world.getTile(tx, ty);
      const fwdX = Math.cos(this.playerAngle);
      const fwdY = Math.sin(this.playerAngle);
      this.battleDecals.spawnDamageSplatter(
        this.playerX + fwdX * 1.4,
        this.playerY + fwdY * 1.4,
        fwdX,
        fwdY,
        'kill',
        getTile,
        PLAYER_BLOOD_RGB
      );
      this.battleDecals.spawnDamageSplatter(
        this.playerX - 1.2,
        this.playerY - 1.8,
        -1,
        -1,
        'kill',
        getTile,
        getDeathBurstStyle('oni').bloodRgb
      );
      this.battleDecals.spawnDamageSplatter(
        this.playerX + 1.8,
        this.playerY - 2.6,
        0,
        -1,
        'kill',
        getTile,
        PLAYER_BLOOD_RGB
      );
      this.spawnEnemyDeathBurstEffects(
        'oni',
        this.playerX + 2.1,
        this.playerY + 0.6,
        fwdX,
        fwdY
      );
      this.spawnEnemyDeathBurstEffects(
        'yuki-onna',
        this.playerX - 2.2,
        this.playerY + 1.4,
        -fwdX,
        fwdY
      );
    }

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  public unmount(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this.boundCanvasPointerDown);
      this.canvas.removeEventListener('contextmenu', this.boundCanvasContextMenu);
      this.canvas.removeEventListener('wheel', this.boundCanvasWheel);
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);
    window.removeEventListener('pagehide', this.boundPagePersist);
    window.removeEventListener('beforeunload', this.boundPagePersist);
    document.removeEventListener('visibilitychange', this.boundVisibility);
    this.persistDeviceProgress(this.phase === 'playing' || this.phase === 'paused');
    if (document.pointerLockElement === this.canvas) {
      document.exitPointerLock?.();
    }
    if (this.hostEl) {
      this.hostEl.innerHTML = '';
    }
    this.ambientAudio.dispose();
    this.soundtrack.dispose();
    this.canvas = null;
    this.ctx = null;
  }

  private aimPlayerAtCanvasPoint(clientX: number, clientY: number): void {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    if (cx < 0 || cy < 0 || cx > rect.width || cy > rect.height) return;
    const worldPt = this.isoRenderer.screenToWorld(
      cx,
      cy,
      this.canvasW,
      this.canvasH,
      this.playerX,
      this.playerY,
      this.isoCamZ,
      this.playerZ
    );
    const dx = worldPt.worldX - this.playerX;
    const dy = worldPt.worldY - this.playerY;
    if (dx * dx + dy * dy > 0.04) {
      this.playerAngle = Math.atan2(dy, dx);
    }
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen) return;
    if (this.viewMode === 'isometric') {
      this.aimPlayerAtCanvasPoint(e.clientX, e.clientY);
      return;
    }
    const sens = clampRotationSensitivity(this.settings.rotationSensitivity3D);
    if (document.pointerLockElement === this.canvas) {
      this.playerAngle += e.movementX * 0.0032 * sens;
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      if (Math.abs(dx) > 1) this.pointerDownMoved = true;
      this.playerAngle += dx * 0.0055 * sens;
    }
  }

  private handleTouchLookMove(e: PointerEvent): void {
    if (e.pointerType !== 'touch' || e.pointerId !== this.lookPointerId) return;
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked) {
      this.lookPointerId = null;
      return;
    }
    if (this.viewMode === 'first-person') {
      const dx = e.clientX - this.lastPointerX;
      this.lastPointerX = e.clientX;
      const sens = clampRotationSensitivity(this.settings.rotationSensitivity3D);
      this.playerAngle += dx * 0.0068 * sens;
    }
  }

  private handleTouchLookEnd(e: PointerEvent): void {
    if (e.pointerId === this.lookPointerId) {
      this.lookPointerId = null;
    }
  }

  private handleResize(): void {
    if (!this.hostEl || !this.canvas || !this.ctx) return;
    const rect = this.hostEl.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    const dpr =
      typeof window !== 'undefined' ? Math.min(2, Math.max(1, window.devicePixelRatio || 1)) : 1;
    this.canvasW = w;
    this.canvasH = h;
    this.canvasDpr = dpr;
    // Scale backing buffer by clamped DPR so small HiDPI screens never downscale micro-ASCII glyphs
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { cols, rows } = this.terminal.resizeForViewport(w, h, this.settings.fontScale);
    const cellCount = cols * rows;
    if (this.dirtyScratch.length < cellCount) {
      this.dirtyScratch = new Uint32Array(cellCount);
    }
    this.terminal.invalidateAll();
  }

  private clearAllInputs(): void {
    this.heldKeys.clear();
    this.justPressedKeys.clear();
    this.isDraggingLook = false;
    this.lookPointerId = null;
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchTurnRate = 0;
  }

  // --- Mobile & Tablet Virtual Controller API ---

  public setOrientationBlocked(blocked: boolean): void {
    if (this.orientationBlocked === blocked) return;
    this.orientationBlocked = blocked;
    if (blocked) {
      this.clearAllInputs();
    }
  }

  public setOverlayPaused(paused: boolean): void {
    if (this.overlayPaused === paused) return;
    this.overlayPaused = paused;
    this.clearAllInputs();
    if (!paused && this.phase === 'playing') {
      this.canvas?.focus();
    }
  }

  public setLoadingBlocked(blocked: boolean): void {
    if (this.loadingBlocked === blocked) return;
    this.loadingBlocked = blocked;
    this.clearAllInputs();
    if (!blocked) {
      this.warmupTerminal = null;
      this.terminal.invalidateAll();
      this.lastTimestamp = performance.now();
    }
  }

  public readonly warmupStepCount = WARMUP_STAGE_LABELS.length;

  public runWarmupStep(stepIndex: number): void {
    const getWarmupTerminal = (): AsciiTerminalBuffer => {
      if (!this.warmupTerminal) {
        const wt = new AsciiTerminalBuffer();
        const targetW = Math.max(760, Math.min(1080, (this.terminal.cols || 140) * 6));
        const targetH = Math.max(380, Math.min(620, (this.terminal.rows || 64) * 8));
        wt.resizeForViewport(targetW, targetH, 'standard');
        this.warmupTerminal = wt;
      }
      return this.warmupTerminal;
    };

    switch (stepIndex) {
      case 1:
        warmupWorldTerrain(this.world, 'inner');
        break;
      case 2:
        warmupWorldTerrain(this.world, 'outer');
        break;
      case 3:
        warmupProceduralTextures();
        break;
      case 4: {
        // Warm 3D Wolfenstein raycaster hot loops (two angles + fast/standard lighting)
        const wt = getWarmupTerminal();
        this.visibleLightsScratch.length = 0;
        this.world.collectVisibleLights(
          this.world.spawnX - 22,
          this.world.spawnY - 22,
          this.world.spawnX + 22,
          this.world.spawnY + 22,
          this.visibleLightsScratch
        );
        const lights = this.visibleLightsScratch;
        const angles = [-0.22, 1.15];
        for (let ai = 0; ai < angles.length; ai++) {
          this.raycaster.render(
            wt,
            this.world,
            {
              camX: this.world.spawnX - 1.2,
              camY: this.world.spawnY + 0.5,
              camAngle: angles[ai],
              headBobOffset: 0,
              timeOfDay: 0.72,
              elapsedSec: 1.2 + ai * 0.4,
              stance: this.stance,
              slashProgress: 0,
              slashComboStep: 0,
              skillFlash: 0,
              burstFlash: 0,
              playerHitFlash: 0,
              showKatana: true,
              lightingFast: ai === 1,
              inWater: false,
              crocLeapOverlayProgress: 0,
              weather: 'clear',
              weatherIntensity: 0,
              lightningFlash: 0,
              season: this.seasonState.current,
              snowBuildup: 0,
              sakuraProximity: 0.4,
              equippedSword: this.armory.equippedSword,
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
              canyonRainFill: 0,
              waterRipples: this.waterRipples,
              cactusSpikeFlash: 0,
              submerged: false,
              oxygenRatio: 1,
              secretCaveUnlocked: false,
              unlockedRealms: this.campaign.unlockedRealms,
              portalsOpen: false,
              valleyDeath: null,
              summitViewpoint: false,
              flashbangScreenFlash: 0,
              flashbangRevealTimer: 0,
              guidewayTarget: null,
            },
            lights,
            [],
            this.projectiles,
            this.pActive,
            this.pX,
            this.pY,
            this.pAge,
            this.pLife,
            this.pChar,
            this.pR,
            this.pG,
            this.pB,
            0,
            [],
            this.pZ,
            this.battleDecals,
            this.pGlow,
            []
          );
        }
        break;
      }
      case 5: {
        // Warm 2.5D isometric environment + Sobel edge pass (cardinal + rotated angle)
        const wt = getWarmupTerminal();
        this.visibleLightsScratch.length = 0;
        this.world.collectVisibleLights(
          this.world.spawnX - 22,
          this.world.spawnY - 22,
          this.world.spawnX + 22,
          this.world.spawnY + 22,
          this.visibleLightsScratch
        );
        const lights = this.visibleLightsScratch;
        const yaws = [0, 0.55];
        for (let yi = 0; yi < yaws.length; yi++) {
          this.isoRenderer.renderAsciiEnvironment(
            wt,
            this.world,
            {
              camX: this.world.spawnX + 0.5,
              camY: this.world.spawnY + 0.5,
              camZ: 0,
              playerX: this.world.spawnX + 0.5,
              playerY: this.world.spawnY + 0.5,
              playerZ: 0,
              playerGroundZ: 0,
              playerAngle: -0.22,
              walkDistance: 0.4,
              timeOfDay: 0.72,
              elapsedSec: 1.0 + yi * 0.3,
              stance: this.stance,
              slashProgress: 0,
              slashComboStep: 0,
              skillFlash: 0,
              burstFlash: 0,
              playerHitFlash: 0,
              showHero: true,
              equippedSword: this.armory.equippedSword,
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
              season: this.seasonState.current,
              snowBuildup: 0,
              canyonRainFill: 0,
              waterRipples: this.waterRipples,
              cactusSpikeFlash: 0,
              submerged: false,
              oxygenRatio: 1,
              secretCaveUnlocked: false,
              sakuraProximity: 0.4,
              portalsOpen: false,
              valleyDeath: null,
              summitViewpoint: false,
              isoYaw: 0,
              isoYawRad: yaws[yi],
              isoRotating: 0,
              viewTransitionFlash: 0,
              flashbangScreenFlash: 0,
              flashbangRevealTimer: 0,
              guidewayTarget: null,
            },
            lights,
            this.battleDecals
          );
        }
        break;
      }
      case 6: {
        // Warm 2.5D crisp Canvas2D foreground hero & prop composite paths
        if (typeof document !== 'undefined') {
          const wt = getWarmupTerminal();
          const off = document.createElement('canvas');
          off.width = 640;
          off.height = 360;
          const offCtx = off.getContext('2d');
          if (offCtx) {
            this.isoRenderer.renderCrispForegroundHybrid(
              offCtx,
              off.width,
              off.height,
              wt,
              this.world,
              {
                camX: this.world.spawnX + 0.5,
                camY: this.world.spawnY + 0.5,
                camZ: 0,
                playerX: this.world.spawnX + 0.5,
                playerY: this.world.spawnY + 0.5,
                playerZ: 0,
                playerGroundZ: 0,
                playerAngle: -0.22,
                walkDistance: 0.4,
                timeOfDay: 0.72,
                elapsedSec: 1.0,
                stance: this.stance,
                slashProgress: 0,
                slashComboStep: 0,
                skillFlash: 0,
                burstFlash: 0,
                playerHitFlash: 0,
                showHero: true,
                equippedSword: this.armory.equippedSword,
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
                season: this.seasonState.current,
                snowBuildup: 0,
                canyonRainFill: 0,
                waterRipples: this.waterRipples,
                cactusSpikeFlash: 0,
                submerged: false,
                oxygenRatio: 1,
                secretCaveUnlocked: false,
                sakuraProximity: 0.4,
                portalsOpen: false,
                valleyDeath: null,
                summitViewpoint: false,
                isoYaw: 0,
                isoYawRad: 0,
                isoRotating: 0,
                viewTransitionFlash: 0,
                flashbangScreenFlash: 0,
                flashbangRevealTimer: 0,
                guidewayTarget: null,
              },
              [],
              this.projectiles,
              [],
              this.battleDecals,
              undefined,
              []
            );
          }
        }
        break;
      }
      case 7: {
        // Warm bitmap glyph-blit path and release temporary warmup buffer
        const wt = getWarmupTerminal();
        warmupTerminalBlit(wt);
        this.warmupTerminal = null;
        this.terminal.invalidateAll();
        break;
      }
      default:
        break;
    }
  }

  public setUiHandlers(handlers: {
    onRequestStart?: () => void;
    onToggleBestiary?: () => void;
    onDismissOverlay?: (reason: 'confirm' | 'cancel') => void;
  }): void {
    this.uiHandlers = handlers;
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  public setTouchTurnRate(rate: number): void {
    this.touchTurnRate = Math.max(-1.5, Math.min(1.5, rate));
  }

  public rotateCameraBy(deltaRad: number): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked) return;
    this.playerAngle += deltaRad;
  }

  public triggerAttack(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    this.attackBufferTimer = 0.16;
  }

  public triggerSkill(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    if (!this.isSkillUnlocked('skill')) return;
    this.skillBufferTimer = 0.16;
  }

  public triggerBurst(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    if (!this.isSkillUnlocked('stances-burst')) return;
    this.tryElementalBurst();
  }

  public triggerDashOrJump(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    const groundZNow = this.getGroundElevationAt(this.playerX, this.playerY);
    if (this.playerZ <= groundZNow + 0.14 && this.plungeAirTimer <= 0) {
      this.playerVz = this.isValleyRealm()
        ? 8.3
        : this.isAlpineRealm()
          ? 7.6
          : this.viewMode === 'first-person'
            ? 8.4
            : 7.4;
      this.audio.playDash();
      if (this.isAlpineRealm()) this.spawnSnowJumpPuff(this.playerX, this.playerY, groundZNow);
    } else {
      this.jumpBufferTimer = 0.16;
      this.dashBufferTimer = 0.14;
    }
  }

  public triggerDash(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    this.dashBufferTimer = 0.14;
  }

  public triggerInteract(): void {
    this.unlockAllAudio();
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.orientationBlocked || this.valleyDeath) return;
    this.tryInteract();
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next;
    if (next === 'playing') {
      this.ambientAudio.setDuckScale(1.0);
      this.soundtrack.setDuckScale(1.0);
      this.clearAllInputs();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      this.canvas?.focus();
    } else {
      this.ambientAudio.setDuckScale(next === 'title' ? 0.48 : 0.24);
      this.soundtrack.setDuckScale(next === 'title' ? 0.56 : 0.28);
      this.worldMapOpen = false;
      this.armoryOpen = false;
      this.clearAllInputs();
      if (next === 'paused' || next === 'gameover') {
        this.persistDeviceProgress(next === 'paused');
      }
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud();
  }

  public startNewGame(seed?: number, realmId: RealmId = 'sakura-edo'): void {
    const chosenSeed =
      seed !== undefined ? seed >>> 0 : ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
    this.world = new ProceduralWorld(chosenSeed, realmId);
    this.weatherState = createWeatherState(REALMS[realmId].defaultWeather);
    const isAlpine = REALMS[realmId].visualTheme === 'alpine';
    const isCanyon = REALMS[realmId].visualTheme === 'canyon';
    const isSanctuary = REALMS[realmId].visualTheme === 'sanctuary';
    const isFuji = REALMS[realmId].visualTheme === 'fuji';
    const isValley = isCanyon || isSanctuary;
    this.seasonState = createSeasonState(
      REALMS[realmId].visualTheme === 'frost' || isAlpine ? 'winter' : isCanyon ? 'summer' : 'spring',
      90,
      isAlpine ? 0.94 : isValley || isFuji ? 0 : undefined
    );
    if (isAlpine) {
      this.weatherState.intensity = 0.94;
    } else if (isValley || isFuji) {
      this.weatherState.current = 'clear';
      this.weatherState.intensity = 0;
    }
    // Hydrate durable on-device progress (unlocked realms, swords, shield, hidden quests, secret cave) so restarts never erase progress!
    const deviceProfile = loadDeviceProfile();
    this.armory = createInitialArmory();
    this.campaign = createInitialCampaign();
    this.birdFollowSec = 0;
    this.secretCaveUnlocked = false;
    this.applyDeviceProfileToSession(deviceProfile);
    if (!this.campaign.unlockedRealms.includes(realmId)) {
      this.campaign.unlockedRealms.push(realmId);
    }
    for (const qid of this.armory.completedQuests) {
      this.world.markRelicClaimed(qid);
    }
    this.armoryOpen = false;
    this.shieldBlockFlash = 0;
    this.portalWarpFlash = 0;
    this.hitSparkTimer = 0;
    this.parryActiveTimer = 0;
    this.parryCooldown = 0;
    this.parryBufferTimer = 0;
    this.parryFlash = 0;
    this.riposteTimer = 0;
    this.cycloneCooldown = 0;
    this.cycloneFlash = 0;
    this.bladeWaveCooldown = 0;
    this.plungeCooldown = 0;
    this.plungeAirTimer = 0;
    this.plungeFlash = 0;

    this.playerX = isValley || isFuji ? this.world.spawnX + 0.5 : this.world.spawnX - 2.0;
    this.playerY = this.world.spawnY + 0.5;
    this.playerZ = this.getGroundElevationAt(this.playerX, this.playerY);
    this.playerVz = 0;
    this.isoCamZ = isValley || isFuji ? this.playerZ : this.playerZ * 0.45;
    this.isoYaw = this.viewMode === 'isometric' ? this.computeOptimalIsoYaw(0, true) : 0;
    this.isoYawRad = isoYawStepsToRadians(this.isoYaw);
    this.isoYawVel = 0;
    this.isoYawRingFade = 0;
    this.isoYawCooldown = 0;
    this.isoYawLocked = false;
    const firstShrine = this.world.shrines[0];
    this.playerAngle = isFuji
      ? -Math.PI / 2
      : isValley
        ? 0.0
        : firstShrine
          ? Math.atan2(firstShrine.y - this.playerY, firstShrine.x - this.playerX)
          : -0.18;

    this.playerMaxHp = 120;
    this.playerHp = 120;
    this.playerTrailHp = 120;
    this.playerMaxStamina = 100;
    this.playerStamina = 100;
    this.playerEnergy = 45;
    this.playerLevel = 1;
    this.playerXp = 0;
    this.playerXpToNext = xpRequiredForLevel(1);
    this.playerAttackPower = 18;
    this.stance = 'kaze';
    this.skillCooldown = 0;
    this.skillMaxCooldown = STANCES.kaze.skillCooldown;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.slashAnimAge = 0;
    this.skillFlash = 0;
    this.burstFlash = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0.8;
    this.playerHitFlash = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.pendingDefeat = false;
    this.defeatDelayTimer = 0;
    this.valleyDeath = null;
    this.autosaveTimer = 0;
    this.outcome = null;
    this.lastDamageSource = null;

    this.timeOfDay = REALMS[realmId].defaultTimeOfDay;
    this.score = 0;
    this.enemiesDefeated = 0;
    this.reactionsTriggered = 0;
    this.playTime = 0;
    this.reactionBanner = isFuji
      ? {
          text: 'ZEN SANCTUARY · CLIMB 100F MOUNT FUJI & EXPLORE THE FOREST',
          color: '#4ade80',
          timer: 3.2,
        }
      : null;
    this.interactPrompt = null;

    this.clearPools();
    this.enemies = [];
    this.crocodiles = [];
    this.wildlife = isCanyon
      ? createCanyonWildlife(
          (x, y) => this.world.getTerrainElevationIfLoaded(Math.floor(x), Math.floor(y)) ?? CANYON_RIM_Z
        )
      : isSanctuary
        ? createSanctuaryWildlife(
            (x, y) => this.world.getTerrainElevationIfLoaded(Math.floor(x), Math.floor(y)) ?? CANYON_RIM_Z
          )
        : isFuji
          ? createFujiWildlife(
              (x, y) => this.world.getTerrainElevationIfLoaded(Math.floor(x), Math.floor(y)) ?? 0,
              (x, y) => this.world.isWaterAt(x, y)
            )
          : [];
    this.fujiZoneLast = 'forest';
    this.curiousFishAnnounced = false;
    this.summitViewpointActive = false;
    this.sacredTreesVisited.clear();
    this.bushDisturbances.clear();
    if (isFuji) {
      for (const sh of this.world.shrines) {
        if (this.fujiAttunedStations.has(sh.id) && !sh.attuned) {
          this.world.markShrineAttuned(sh.id);
        }
      }
    }
    this.activeCheckpoint = isValley
      ? {
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          angle: 0.0,
          name: isSanctuary ? 'Blossom Rim Overlook' : 'Rim Overlook',
        }
      : null;
    this.canyonAbyssFallTimer = 0;
    this.canyonRainFill = 0;
    this.birdFollowingActive = false;
    this.playerOxygen = this.playerMaxOxygen;
    this.isPlayerSubmerged = false;
    this.submergedWaterZ = null;
    this.lowOxygenWarned = false;
    this.underwaterBubbleTimer = 0;
    this.cactusDamageCooldown = 0;
    this.cactusSpikeFlash = 0;
    this.waterRipples = [];
    this.waterRippleTimer = 0;
    this.crocSpawnTimer = 0.2;
    this.crocLeapOverlayTimer = 0;
    this.wasPlayerInWater = false;
    this.enemySpawnTimer = 14.0;
    this.unlockedSkills = [...SKILL_ORDER];
    this.spawnInitialEncounters();
    this.seedTitleAmbientPetals();
    this.terminal.invalidateAll();
    this.setPhase('playing');
    this.persistDeviceProgress(true);
  }

  public loadGameData(data: SaveGameData): void {
    const realmId: RealmId =
      data.world.realmId && REALMS[data.world.realmId] ? data.world.realmId : 'sakura-edo';
    this.world = new ProceduralWorld(data.seed, realmId);
    for (const id of data.world.attunedShrineIds) {
      this.world.markShrineAttuned(id);
    }
    for (const id of data.world.openedChestIds) {
      this.world.markChestOpened(id);
    }
    if (data.world.discoveredMonumentIds) {
      for (const id of data.world.discoveredMonumentIds) {
        this.world.markMonumentDiscovered(id);
      }
    }
    for (const ck of data.world.exploredChunks) {
      this.world.exploredChunks.add(ck);
    }

    const isAlpine = REALMS[realmId].visualTheme === 'alpine';
    const isCanyonOrSanctuary =
      REALMS[realmId].visualTheme === 'canyon' || REALMS[realmId].visualTheme === 'sanctuary';
    const loadedWeather = data.world.weather ?? REALMS[realmId].defaultWeather;
    const sanitizedWeather: WeatherType = isAlpine
      ? loadedWeather !== 'snow' && loadedWeather !== 'rain'
        ? 'snow'
        : loadedWeather
      : isCanyonOrSanctuary
        ? loadedWeather === 'rain'
          ? 'rain'
          : 'clear'
        : loadedWeather;
    this.weatherState = createWeatherState(sanitizedWeather);
    this.seasonState = createSeasonState(
      isAlpine
        ? 'winter'
        : REALMS[realmId].visualTheme === 'canyon'
          ? 'summer'
          : REALMS[realmId].visualTheme === 'sanctuary'
            ? 'spring'
            : data.world.season ?? (REALMS[realmId].visualTheme === 'frost' ? 'winter' : 'spring'),
      90,
      isAlpine ? Math.max(0.92, data.world.snowBuildup ?? 0.94) : isCanyonOrSanctuary ? 0 : data.world.snowBuildup
    );
    this.birdFollowSec = Math.max(0, data.world.birdFollowSec ?? 0);
    this.secretCaveUnlocked = Boolean(
      data.world.secretCaveUnlocked || this.birdFollowSec >= CANYON_BIRD_FOLLOW_TARGET_SEC
    );
    this.birdMilestone30Shown = this.birdFollowSec >= 30;
    this.birdMilestone90Shown = this.birdFollowSec >= 90;
    this.birdFollowingActive = false;
    this.armory = data.armory
      ? {
          unlockedSwords: [...data.armory.unlockedSwords],
          equippedSword: data.armory.equippedSword,
          shieldUnlocked: data.armory.shieldUnlocked,
          shieldActive: data.armory.shieldActive,
          completedQuests: [...data.armory.completedQuests],
        }
      : createInitialArmory();
    for (const qid of this.armory.completedQuests) {
      this.world.markRelicClaimed(qid);
    }
    this.campaign = data.campaign
      ? {
          unlockedRealms: [...data.campaign.unlockedRealms],
          completedRealms: [...data.campaign.completedRealms],
          realmStats: Object.fromEntries(
            Object.entries(data.campaign.realmStats).map(([k, v]) => [k, { ...v }])
          ),
        }
      : createInitialCampaign();
    if (!this.campaign.unlockedRealms.includes(realmId)) {
      this.campaign.unlockedRealms.push(realmId);
    }
    this.armoryOpen = false;
    this.shieldBlockFlash = 0;
    this.portalWarpFlash = 0;
    this.hitSparkTimer = 0;
    this.parryActiveTimer = 0;
    this.parryCooldown = 0;
    this.parryBufferTimer = 0;
    this.parryFlash = 0;
    this.riposteTimer = 0;
    this.cycloneCooldown = 0;
    this.cycloneFlash = 0;
    this.bladeWaveCooldown = 0;
    this.plungeCooldown = 0;
    this.plungeAirTimer = 0;
    this.plungeFlash = 0;

    this.playerX = Math.max(4, Math.min(WORLD_WIDTH - 5, data.player.x));
    this.playerY = Math.max(4, Math.min(WORLD_HEIGHT - 5, data.player.y));
    if (!this.world.isPlayerTraversable(this.playerX, this.playerY)) {
      this.playerX = this.world.spawnX - 2.0;
      this.playerY = this.world.spawnY + 0.5;
    }
    this.playerAngle = -0.18;
    this.playerZ = this.getGroundElevationAt(this.playerX, this.playerY);
    this.playerVz = 0;
    const isCanyonLoaded = REALMS[realmId].visualTheme === 'canyon';
    const isSanctuaryLoaded = REALMS[realmId].visualTheme === 'sanctuary';
    const isFujiLoaded = REALMS[realmId].visualTheme === 'fuji';
    this.isoCamZ = isCanyonLoaded || isSanctuaryLoaded || isFujiLoaded ? this.playerZ : this.playerZ * 0.45;
    this.isoYaw = this.viewMode === 'isometric' ? this.computeOptimalIsoYaw(0, true) : 0;
    this.isoYawRad = isoYawStepsToRadians(this.isoYaw);
    this.isoYawVel = 0;
    this.isoYawRingFade = 0;
    this.isoYawCooldown = 0;
    this.isoYawLocked = false;
    this.crocodiles = [];
    this.crocLeapOverlayTimer = 0;
    this.canyonAbyssFallTimer = 0;
    this.canyonRainFill = 0;
    this.playerOxygen = this.playerMaxOxygen;
    this.isPlayerSubmerged = false;
    this.submergedWaterZ = null;
    this.lowOxygenWarned = false;
    this.underwaterBubbleTimer = 0;
    this.cactusDamageCooldown = 0;
    this.cactusSpikeFlash = 0;
    this.waterRipples = [];
    this.waterRippleTimer = 0;
    this.birdFollowSec = data.world.birdFollowSec ?? 0;
    this.secretCaveUnlocked =
      Boolean(data.world.secretCaveUnlocked) ||
      this.campaign.unlockedRealms.includes('emerald-sanctuary');
    this.birdFollowingActive = false;
    this.birdTrailTimer = 0;
    this.birdCallTimer = 3.0;
    this.wildlife = isCanyonLoaded
      ? createCanyonWildlife((x, y) => this.world.getTerrainElevation(x, y))
      : isSanctuaryLoaded
      ? createSanctuaryWildlife((x, y) => this.world.getTerrainElevation(x, y))
      : isFujiLoaded
      ? createFujiWildlife(
          (x, y) => this.world.getTerrainElevation(x, y),
          (x, y) => this.world.isWaterAt(x, y)
        )
      : [];
    this.fujiZoneLast = isFujiLoaded ? getFujiAltitudeAtmosphere(this.playerZ).zone : 'forest';
    this.curiousFishAnnounced = false;
    this.summitViewpointActive = false;
    this.sacredTreesVisited.clear();
    this.bushDisturbances.clear();
    if (isFujiLoaded) {
      for (const sh of this.world.shrines) {
        if (sh.attuned) {
          this.fujiAttunedStations.add(sh.id);
        } else if (this.fujiAttunedStations.has(sh.id)) {
          this.world.markShrineAttuned(sh.id);
        }
      }
    }
    this.activeCheckpoint = isCanyonLoaded || isSanctuaryLoaded
      ? {
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          angle: this.playerAngle,
          name: isSanctuaryLoaded ? 'Blossom Rim Overlook' : 'Rim Overlook',
        }
      : null;
    this.wasPlayerInWater = this.world.isWaterAt(this.playerX, this.playerY);
    this.world.ensureChunksAround(this.playerX, this.playerY, this.getActiveChunkRadius());

    this.playerHp = Math.min(data.player.maxHp, Math.max(10, data.player.hp));
    this.playerMaxHp = data.player.maxHp;
    this.playerTrailHp = this.playerHp;
    this.playerStamina = data.player.stamina;
    this.playerMaxStamina = data.player.maxStamina;
    this.playerEnergy = data.player.energy;
    this.playerLevel = data.player.level;
    this.playerXp = data.player.xp;
    this.playerXpToNext = data.player.xpToNext;
    this.playerAttackPower = data.player.attackPower;
    this.stance = data.player.stance;
    this.skillCooldown = 0;
    this.skillMaxCooldown = STANCES[this.stance].skillCooldown;

    this.timeOfDay = data.world.timeOfDay;
    this.score = data.stats.score;
    this.bestScore = Math.max(this.bestScore, data.stats.bestScore);
    this.enemiesDefeated = data.stats.enemiesDefeated;
    this.reactionsTriggered = data.stats.reactionsTriggered;
    this.playTime = data.stats.playTime;
    if (data.compendium) {
      this.compendium = mergeCompendiumProgress(this.compendium, data.compendium);
      saveCompendiumProgress(this.compendium);
    }
    this.recordBiomeDiscovered(this.world.getBiomeAndVariant(this.playerX, this.playerY).biome);

    this.pendingDefeat = false;
    this.outcome = null;
    this.lastDamageSource = null;
    this.pendingDefeat = false;
    this.defeatDelayTimer = 0;
    this.valleyDeath = null;
    this.autosaveTimer = 0;
    this.clearPools();
    this.enemies = [];
    this.enemySpawnTimer = 14.0;
    this.unlockedSkills = [...SKILL_ORDER];
    this.spawnInitialEncounters();
    this.terminal.invalidateAll();
    this.setPhase('playing');
    this.persistDeviceProgress(false);
  }

  public exportSaveData(): SaveGameData {
    return {
      version: SAVE_VERSION,
      savedAt: Date.now(),
      seed: this.world.baseSeed,
      player: {
        x: this.playerX,
        y: this.playerY,
        hp: Math.round(this.playerHp),
        maxHp: this.playerMaxHp,
        stamina: Math.round(this.playerStamina),
        maxStamina: this.playerMaxStamina,
        energy: Math.round(this.playerEnergy),
        level: this.playerLevel,
        xp: this.playerXp,
        xpToNext: this.playerXpToNext,
        stance: this.stance,
        attackPower: this.playerAttackPower,
      },
      world: {
        realmId: this.world.realmId,
        weather: this.weatherState.current,
        season: this.seasonState.current,
        snowBuildup: Number(this.seasonState.snowBuildup.toFixed(3)),
        timeOfDay: this.timeOfDay,
        attunedShrineIds: this.world.shrines.filter((s) => s.attuned).map((s) => s.id),
        openedChestIds: this.world.chests.filter((c) => c.opened).map((c) => c.id),
        discoveredMonumentIds: this.world.monuments.filter((m) => m.discovered).map((m) => m.id),
        exploredChunks: Array.from(this.world.exploredChunks),
        birdFollowSec: Number(this.birdFollowSec.toFixed(1)),
        secretCaveUnlocked: this.secretCaveUnlocked,
      },
      armory: {
        unlockedSwords: [...this.armory.unlockedSwords],
        equippedSword: this.armory.equippedSword,
        shieldUnlocked: this.armory.shieldUnlocked,
        shieldActive: this.armory.shieldActive,
        completedQuests: [...this.armory.completedQuests],
      },
      campaign: {
        unlockedRealms: [...this.campaign.unlockedRealms],
        completedRealms: [...this.campaign.completedRealms],
        realmStats: Object.fromEntries(
          Object.entries(this.campaign.realmStats).map(([k, v]) => [k, { ...v }])
        ),
      },
      stats: {
        score: this.score,
        bestScore: Math.max(this.bestScore, this.score),
        enemiesDefeated: this.enemiesDefeated,
        reactionsTriggered: this.reactionsTriggered,
        playTime: Math.round(this.playTime),
      },
      compendium: this.getCompendiumProgress(),
    };
  }

  public getCompendiumProgress(): CompendiumProgress {
    return {
      defeatedCounts: { ...this.compendium.defeatedCounts },
      discoveredBiomes: [...this.compendium.discoveredBiomes],
      shrinesPurified: this.compendium.shrinesPurified,
      reactionsTriggered: this.compendium.reactionsTriggered,
      monumentsDiscovered: [...this.compendium.monumentsDiscovered],
      relicsClaimed: this.compendium.relicsClaimed,
      realmsMastered: this.compendium.realmsMastered,
    };
  }

  private recordEnemyDefeat(id: BestiaryId): void {
    const prev = this.compendium.defeatedCounts[id] ?? 0;
    this.compendium.defeatedCounts = {
      ...this.compendium.defeatedCounts,
      [id]: prev + 1,
    };
    saveCompendiumProgress(this.compendium);
  }

  private recordBiomeDiscovered(biome: BiomeId): void {
    if (!this.compendium.discoveredBiomes.includes(biome)) {
      this.compendium.discoveredBiomes = [...this.compendium.discoveredBiomes, biome].sort(
        (a, b) => a - b
      );
      saveCompendiumProgress(this.compendium);
    }
  }

  private recordMonumentDiscoveredInCompendium(monId: string): void {
    if (!this.compendium.monumentsDiscovered.includes(monId)) {
      this.compendium.monumentsDiscovered = [...this.compendium.monumentsDiscovered, monId];
      saveCompendiumProgress(this.compendium);
    }
  }

  public saveGameToSlot(slot: number): boolean {
    return saveToSlot(slot, this.exportSaveData());
  }

  public loadGameFromSlot(slot: number): boolean {
    const data = loadFromSlot(slot);
    if (!data) return false;
    this.loadGameData(data);
    return true;
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const prev = this.settings;
    const fontChanged = partial.fontScale && partial.fontScale !== prev.fontScale;
    const merged: GameSettings = {
      ...prev,
      ...partial,
      rotationSensitivity3D:
        partial.rotationSensitivity3D !== undefined
          ? clampRotationSensitivity(partial.rotationSensitivity3D)
          : prev.rotationSensitivity3D,
      hudLayout:
        partial.hudLayout !== undefined ? sanitizeHudLayout(partial.hudLayout) : prev.hudLayout,
    };
    const renderVisualsChanged =
      merged.theme !== prev.theme ||
      merged.lightingQuality !== prev.lightingQuality ||
      merged.scanlines !== prev.scanlines ||
      merged.bloom !== prev.bloom ||
      merged.weatherEffects !== prev.weatherEffects;
    this.settings = merged;
    saveSettings(this.settings);
    this.audio.configure(this.settings.muted, this.settings.volume);
    this.ambientAudio.configure(this.settings.muted, this.settings.volume);
    this.soundtrack.configure(this.settings.muted, this.settings.volume, this.settings.soundscape);
    this.terminal.setConfig(this.settings.theme, this.settings.scanlines);
    if (fontChanged) {
      this.handleResize();
    } else if (renderVisualsChanged) {
      this.terminal.invalidateAll();
    }
    this.emitHud();
  }

  public setSoundscape(id: JapaneseSoundscapeId): void {
    this.unlockAllAudio();
    this.updateSettings({ soundscape: id });
    const def = JAPANESE_SOUNDSCAPES[id];
    this.reactionBanner = {
      text: `SOUNDSCAPE · ${def.label.toUpperCase()} (${def.japaneseName})`,
      color: '#fde68a',
      timer: 2.0,
    };
    this.emitHud();
  }

  public cycleSoundscape(): void {
    const next = getNextSoundscapeId(this.settings.soundscape);
    this.setSoundscape(next);
  }

  public toggleMute(): void {
    this.updateSettings({ muted: !this.settings.muted });
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public pauseGame(): void {
    if (this.phase === 'playing') {
      this.setPhase('paused');
    }
  }

  public toggleWorldMap(): void {
    if (this.phase !== 'playing') return;
    if (this.isMazeRealm()) {
      this.worldMapOpen = false;
      this.reactionBanner = {
        text: 'MAP SEALED INSIDE THE LABYRINTH — NAVIGATE BY SIGHT!',
        color: '#f59e0b',
        timer: 2.2,
      };
      this.emitHud();
      return;
    }
    this.armoryOpen = false;
    this.worldMapOpen = !this.worldMapOpen;
    this.clearAllInputs();
    if (this.worldMapOpen && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public toggleArmory(): void {
    if (this.phase !== 'playing') return;
    this.worldMapOpen = false;
    this.armoryOpen = !this.armoryOpen;
    this.clearAllInputs();
    if (this.armoryOpen && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public toggleSummitViewpoint(): void {
    if (this.phase !== 'playing' || !this.isFujiRealm()) return;
    const canView =
      this.playerZ >= 88 ||
      this.fujiAttunedStations.has(4) ||
      this.world.shrines.some((s) => s.id === 4 && s.attuned);
    if (!canView && !this.summitViewpointActive) {
      this.reactionBanner = {
        text: 'CLIMB TO 100F SUMMIT (OR UNLOCK 100F STATION) FOR SUNRISE VIEW',
        color: '#fde68a',
        timer: 2.6,
      };
      this.emitHud();
      return;
    }
    this.summitViewpointActive = !this.summitViewpointActive;
    if (this.summitViewpointActive) {
      this.worldMapOpen = false;
      this.armoryOpen = false;
      this.clearAllInputs();
      this.audio.playShrineChime();
    }
    this.emitHud();
  }

  public fastTravelFujiStation(stationId: number): void {
    if (this.phase !== 'playing' || !this.isFujiRealm()) return;
    const pad = FUJI_STATION_PADS.find((p) => p.id === stationId);
    if (!pad) return;
    const isUnlocked =
      pad.id === 0 ||
      this.fujiAttunedStations.has(pad.id) ||
      this.world.shrines.some((s) => s.id === pad.id && s.attuned);
    if (!isUnlocked) {
      this.reactionBanner = {
        text: `REACH ${pad.name.toUpperCase()} ON FOOT TO UNLOCK FAST TRAVEL`,
        color: '#fbbf24',
        timer: 2.4,
      };
      this.emitHud();
      return;
    }
    this.summitViewpointActive = false;
    this.worldMapOpen = false;
    this.armoryOpen = false;
    this.clearAllInputs();
    this.playerX = pad.x + 0.5;
    this.playerY = pad.y + 0.5;
    this.world.ensureChunksAround(this.playerX, this.playerY, this.getActiveChunkRadius());
    const groundZ = this.getGroundElevationAt(this.playerX, this.playerY);
    this.playerZ = Math.max(groundZ, pad.z);
    this.playerVz = 0;
    this.isoCamZ = this.playerZ;
    this.playerAngle = pad.id === 4 ? 0.32 : -Math.PI * 0.5;
    this.portalWarpFlash = 0.85;
    this.fujiZoneLast = getFujiAltitudeAtmosphere(this.playerZ).zone;
    this.audio.playPortalWarp();
    this.reactionBanner = {
      text: `ARRIVED · ${pad.name.toUpperCase()}`,
      color: pad.id === 4 ? '#fde047' : '#86efac',
      timer: 2.6,
    };
    this.emitHud();
  }

  public toggleViewMode(): void {
    if (this.phase !== 'playing') return;
    this.viewMode = this.viewMode === 'first-person' ? 'isometric' : 'first-person';
    this.viewTransitionFlash = 1.0;
    this.isDraggingLook = false;
    if (this.viewMode === 'isometric') {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      if (!this.isoYawLocked) {
        this.isoYaw = this.computeOptimalIsoYaw(this.isoYaw, true);
        this.isoYawRad = isoYawStepsToRadians(this.isoYaw);
        this.isoYawCooldown = 0.45;
      }
      this.isoYawVel = 0;
      this.isoYawRingFade = 0;
    }
    this.terminal.invalidateAll();
    this.reactionBanner = {
      text:
        this.viewMode === 'isometric'
          ? '2.5D ISOMETRIC HYBRID MODE [M]'
          : '1P RAYCAST 3D MODE [M]',
      color: this.viewMode === 'isometric' ? '#5eead4' : '#e5c896',
      timer: 1.5,
    };
    this.emitHud();
  }

  public toggleIsoOrbitLock(): void {
    if (this.phase !== 'playing' || this.viewMode !== 'isometric') return;
    this.isoYawLocked = !this.isoYawLocked;
    if (this.isoYawLocked) {
      this.isoYawVel = 0;
      this.isoYawRingFade = 0;
    } else {
      this.isoYawCooldown = 0;
    }
    this.reactionBanner = {
      text: this.isoYawLocked
        ? '2.5D ORBIT LOCKED [L]'
        : '2.5D ORBIT UNLOCKED [L]',
      color: this.isoYawLocked ? '#fbbf24' : '#5eead4',
      timer: 1.5,
    };
    this.emitHud();
  }

  private measureIsoOcclusion(yaw: number): number {
    const px = this.playerX;
    const py = this.playerY;
    const pz = this.playerZ;
    // Match exact isometric projection ratio (tileH / heightScale = 2.4 / 4.6 ≈ 0.52),
    // tightened slightly (0.44 / 0.55 base) so the smooth orbit begins right as a slope starts hiding the hero.
    const slopeRatio = 0.44;
    let score = 0;
    const samples: [number, number, number][] = [
      [1, 0, 0.9],
      [0, 1, 0.9],
      [1, 1, 1.55],
      [2, 1, 1.15],
      [1, 2, 1.15],
      [2, 2, 1.45],
      [3, 2, 1.0],
      [2, 3, 1.0],
      [3, 3, 1.25],
      [4, 3, 0.85],
      [3, 4, 0.85],
      [4, 4, 1.0],
    ];
    for (let i = 0; i < samples.length; i++) {
      const [rx, ry, weight] = samples[i];
      const off = unrotateIsoGrid(rx, ry, yaw);
      const tx = Math.floor(px) + off.dx;
      const ty = Math.floor(py) + off.dy;
      const tile = this.world.getTile(tx, ty);
      const elev = this.getGroundElevationAt(tx + 0.5, ty + 0.5);
      // True screen-space line-of-sight occlusion threshold at foreground depth (rx + ry)
      const occludeZ = pz + 0.55 + (rx + ry) * slopeRatio;
      if (elev > occludeZ) {
        score += (elev - occludeZ) * weight * 1.85;
      }
      // Solid tall walls/pillars directly between camera and hero
      if (
        (tile === TileType.MonumentWall ||
          tile === TileType.ShrineWall ||
          tile === TileType.RockWall ||
          tile === TileType.RedHoodoo) &&
        rx + ry <= 4
      ) {
        score += 2.6 * weight;
      }
    }
    return score;
  }

  private computeOptimalIsoYaw(currentYaw: number, forceImmediate = false): number {
    const normCur = ((currentYaw % 4) + 4) % 4;
    const curOcc = this.measureIsoOcclusion(normCur);

    // During live gameplay, stay steady while the hero is clearly visible!
    // Only initiate the smooth orbital transition once a mountain slope or tall wall
    // is actually starting to block the line of sight to the player.
    if (!forceImmediate && curOcc < 2.2) {
      return normCur;
    }

    const toCenterX = FUJI_CENTER_X - this.playerX;
    const toCenterY = FUJI_CENTER_Y - this.playerY;
    const useFujiTieBreak =
      this.isFujiRealm() && Math.hypot(toCenterX, toCenterY) > FUJI_CRATER_RIM_R + 2;

    if (forceImmediate && useFujiTieBreak && curOcc > 0.5) {
      let bestQ = normCur;
      let bestDepth = Infinity;
      for (let q = 0; q < 4; q++) {
        const rot = rotateIsoGrid(toCenterX, toCenterY, q);
        const d = rot.rx + rot.ry;
        if (d < bestDepth) {
          bestDepth = d;
          bestQ = q;
        }
      }
      return bestQ;
    }

    let bestQ = normCur;
    let bestOcc = curOcc;
    let bestFujiDepth = useFujiTieBreak
      ? rotateIsoGrid(toCenterX, toCenterY, normCur).rx +
        rotateIsoGrid(toCenterX, toCenterY, normCur).ry
      : 0;

    for (let q = 0; q < 4; q++) {
      if (q === normCur) continue;
      const occ = this.measureIsoOcclusion(q);
      const fujiDepth = useFujiTieBreak
        ? rotateIsoGrid(toCenterX, toCenterY, q).rx +
          rotateIsoGrid(toCenterX, toCenterY, q).ry
        : 0;

      const clearlyBetterOcc = occ + (forceImmediate ? 0.5 : 1.6) < bestOcc;
      const equalClearBetterView =
        useFujiTieBreak && Math.abs(occ - bestOcc) < 0.75 && occ < 1.2 && fujiDepth + 8 < bestFujiDepth;

      if (clearlyBetterOcc || equalClearBetterView) {
        bestOcc = occ;
        bestFujiDepth = fujiDepth;
        bestQ = q;
      }
    }
    return bestQ;
  }

  private updateIsometricCameraYaw(dt: number): void {
    if (this.isoYawCooldown > 0) {
      this.isoYawCooldown = Math.max(0, this.isoYawCooldown - dt);
    }
    if (this.viewMode !== 'isometric' || this.valleyDeath) return;
    if (this.isoYawLocked) {
      this.isoYawVel = 0;
      this.isoYawRingFade = Math.max(0, this.isoYawRingFade - dt * 2.2);
      return;
    }

    // 1. Select optimal cardinal quadrant only when cooldown elapsed, previous orbit settled,
    //    and foreground terrain/walls are actually starting to occlude the hero
    const prevTargetRad = isoYawStepsToRadians(this.isoYaw);
    const settled = Math.abs(shortestIsoAngleDelta(this.isoYawRad, prevTargetRad)) < 0.08;
    if (this.isoYawCooldown <= 0 && settled) {
      const nextYaw = this.computeOptimalIsoYaw(this.isoYaw, false);
      if (nextYaw !== this.isoYaw) {
        this.isoYaw = nextYaw;
        this.isoYawCooldown = 0.75;
      }
    }

    // 2. Critically damped smooth orbital glide (ease-in / ease-out, zero overshoot, zero screen flash)
    const targetRad = isoYawStepsToRadians(this.isoYaw);
    const delta = shortestIsoAngleDelta(this.isoYawRad, targetRad);
    if (Math.abs(delta) < 0.0025 && Math.abs(this.isoYawVel) < 0.01) {
      this.isoYawRad = targetRad;
      this.isoYawVel = 0;
      this.isoYawRingFade = Math.max(0, this.isoYawRingFade - dt * 2.2);
    } else {
      const omega = 5.0;
      const exp = Math.exp(-omega * dt);
      const err = -delta;
      const temp = (this.isoYawVel + omega * err) * dt;
      this.isoYawVel = (this.isoYawVel - omega * temp) * exp;
      this.isoYawRad = normalizeIsoAngleRad(targetRad + (err + temp) * exp);
      this.isoYawRingFade = Math.min(1, this.isoYawRingFade + dt * 5.0);
    }
  }

  private isAlpineRealm(): boolean {
    return REALMS[this.world.realmId].visualTheme === 'alpine';
  }

  private isCanyonRealm(): boolean {
    return REALMS[this.world.realmId].visualTheme === 'canyon';
  }

  private isSanctuaryRealm(): boolean {
    return REALMS[this.world.realmId].visualTheme === 'sanctuary';
  }

  private isValleyRealm(): boolean {
    return this.isCanyonRealm() || this.isSanctuaryRealm();
  }

  private isFujiRealm(): boolean {
    return REALMS[this.world.realmId].visualTheme === 'fuji';
  }

  private isMazeRealm(): boolean {
    return REALMS[this.world.realmId].visualTheme === 'labyrinth';
  }

  public triggerFlashbang(): boolean {
    if (this.phase !== 'playing' || !this.isMazeRealm()) return false;
    if (this.flashbangCooldown > 0) return false;
    if (this.flashbangCharges <= 0) {
      this.reactionBanner = {
        text: 'NO FLASHBANGS — FIND GLOWING ORBS IN THE MAZE!',
        color: '#f87171',
        timer: 1.8,
      };
      this.emitHud();
      return false;
    }

    this.flashbangCharges -= 1;
    this.flashbangCooldown = 1.25;
    this.flashbangScreenFlash = 1.0;
    this.flashbangRevealTimer = FLASHBANG_REVEAL_SEC;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
    this.audio.playFlashbang();

    let blindedCount = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (enemy.hp <= 0 || enemy.state === 'dying' || enemy.koTimer > 0) continue;
      const dist = Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY);
      if (dist <= FLASHBANG_RADIUS) {
        enemy.blindTimer = Math.max(enemy.blindTimer ?? 0, FLASHBANG_BLIND_SEC);
        enemy.hitFlash = 0.5;
        enemy.state = 'stagger';
        enemy.stateTimer = Math.max(enemy.stateTimer, 1.1);
        enemy.attackCooldown = Math.max(enemy.attackCooldown, 1.6);
        const dx = enemy.x - this.playerX;
        const dy = enemy.y - this.playerY;
        const len = Math.max(0.01, Math.hypot(dx, dy));
        enemy.vx = (dx / len) * 6.5;
        enemy.vy = (dy / len) * 6.5;
        blindedCount++;
      }
    }

    this.reactionBanner = {
      text:
        blindedCount > 0
          ? `FLASHBANG! ${blindedCount} WARDEN${blindedCount > 1 ? 'S' : ''} BLINDED · ILLUSIONS REVEALED!`
          : 'FLASHBANG! ILLUSION WALLS REVEALED (5.5s)',
      color: '#fef08a',
      timer: 2.4,
    };
    this.emitHud();
    return true;
  }

  private updateMazeMechanics(dt: number): void {
    const m = this.world.mazeLayout;
    if (!m) return;

    this.world.setMazeClock(this.playTime);

    if (this.flashbangCooldown > 0) {
      this.flashbangCooldown = Math.max(0, this.flashbangCooldown - dt);
    }
    if (this.flashbangScreenFlash > 0) {
      this.flashbangScreenFlash = Math.max(0, this.flashbangScreenFlash - dt * 1.9);
    }
    if (this.flashbangRevealTimer > 0) {
      this.flashbangRevealTimer = Math.max(0, this.flashbangRevealTimer - dt);
    }
    if (this.mazeSwitchCooldown > 0) {
      this.mazeSwitchCooldown = Math.max(0, this.mazeSwitchCooldown - dt);
    }
    if (this.mazeBounceCooldown > 0) {
      this.mazeBounceCooldown = Math.max(0, this.mazeBounceCooldown - dt);
    }

    // 1. Collect limited Flashbang orbs inside the maze
    for (let i = 0; i < m.flashbangPickups.length; i++) {
      const p = m.flashbangPickups[i];
      if (p.collected) continue;
      if (Math.hypot(p.x - this.playerX, p.y - this.playerY) <= 1.85) {
        if (this.flashbangCharges >= MAX_FLASHBANG_CHARGES) {
          this.reactionBanner = {
            text: `FLASHBANGS FULL (${MAX_FLASHBANG_CHARGES}/${MAX_FLASHBANG_CHARGES}) — PRESS [C] TO BLIND WARDENS`,
            color: '#fbbf24',
            timer: 1.5,
          };
          continue;
        }
        p.collected = true;
        this.flashbangCharges = Math.min(MAX_FLASHBANG_CHARGES, this.flashbangCharges + 1);
        this.score += p.secret ? 500 : 200;
        this.audio.playPickupOrb();
        this.reactionBanner = {
          text: p.secret
            ? `SECRET FLASHBANG! (${this.flashbangCharges}/${MAX_FLASHBANG_CHARGES}) · [C] TO BLIND`
            : `FLASHBANG ACQUIRED (${this.flashbangCharges}/${MAX_FLASHBANG_CHARGES}) · PRESS [C]`,
          color: '#fde047',
          timer: 2.3,
        };
        this.emitHud();
      }
    }

    // 2. Pressure-plate floor switches toggle paired Sliding Gate Walls
    let onSwitchKey = -1;
    for (let i = 0; i < m.switches.length; i++) {
      const sw = m.switches[i];
      if (Math.hypot(sw.x + 0.5 - this.playerX, sw.y + 0.5 - this.playerY) <= 1.25) {
        onSwitchKey = sw.id;
        if (this.mazeLastSwitchKey !== sw.id && this.mazeSwitchCooldown <= 0) {
          const nowOpen = this.world.toggleMazeGate(sw.gateId);
          this.mazeSwitchCooldown = 0.7;
          this.audio.playGateSlide();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.14);
          this.reactionBanner = {
            text: nowOpen ? 'FLOOR SWITCH: SLIDING GATE OPENED!' : 'FLOOR SWITCH: SLIDING GATE SEALED!',
            color: '#38bdf8',
            timer: 1.8,
          };
          this.emitHud();
        }
        break;
      }
    }
    this.mazeLastSwitchKey = onSwitchKey;

    // 3. Wind-spring Bounce Pads launch the player down corridors (great for escaping Wardens!)
    if (this.mazeBounceCooldown <= 0) {
      for (let i = 0; i < m.bouncePads.length; i++) {
        const bp = m.bouncePads[i];
        if (Math.hypot(bp.x + 0.5 - this.playerX, bp.y + 0.5 - this.playerY) <= 1.2) {
          this.mazeBounceCooldown = 0.85;
          this.dashDirX = bp.dirX;
          this.dashDirY = bp.dirY;
          this.dashTimer = Math.max(this.dashTimer, 0.34);
          this.playerVz = Math.max(this.playerVz, 5.2);
          this.audio.playBouncePad();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.18);
          this.reactionBanner = {
            text: 'WIND PAD BOOST!',
            color: '#2dd4bf',
            timer: 1.2,
          };
          break;
        }
      }
    }

    // 4. Warden proximity heartbeat / danger vignette pulse
    let closestWardenDist = 999;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.hp <= 0 || e.state === 'dying' || e.koTimer > 0 || (e.blindTimer ?? 0) > 0) continue;
      if (e.archetype !== 'labyrinth-warden') continue;
      const d = Math.hypot(e.x - this.playerX, e.y - this.playerY);
      if (d < closestWardenDist) closestWardenDist = d;
    }
    const targetDanger = closestWardenDist < 15 ? Math.max(0, Math.min(1, 1 - (closestWardenDist - 3.5) / 11.5)) : 0;
    this.wardenDangerLevel += (targetDanger - this.wardenDangerLevel) * Math.min(1, dt * 6);

    // 5. Reaching the luminous Exit Gate completes Kuroi Shadow Labyrinth!
    if (!this.mazeCompleted && Math.hypot(m.exitX - this.playerX, m.exitY - this.playerY) <= 2.3) {
      this.mazeCompleted = true;
      this.score += 3500;
      if (!this.campaign.completedRealms.includes(this.world.realmId)) {
        this.campaign.completedRealms.push(this.world.realmId);
      }
      this.audio.playShrineChime();
      this.reactionBanner = {
        text: 'LABYRINTH ESCAPED! +3,500',
        color: '#fde047',
        timer: 3.5,
      };
      this.finalizeOutcome(true);
    }
  }

  private isHeightfieldRealm(): boolean {
    return this.isAlpineRealm() || this.isCanyonRealm() || this.isSanctuaryRealm() || this.isFujiRealm();
  }

  private getGroundElevationAt(wx: number, wy: number): number {
    const tile = this.world.getTile(wx, wy);
    return getTileElevationInfo(
      tile,
      wx,
      wy,
      (x, y) => this.world.getTile(x, y),
      (x, y) => this.world.getTerrainElevation(x, y)
    ).groundZ;
  }

  public respawnAtCheckpoint(): void {
    const cp = this.activeCheckpoint ?? {
      x: this.world.spawnX + 0.5,
      y: this.world.spawnY + 0.5,
      z: this.isValleyRealm() ? CANYON_RIM_Z : 0,
      angle: 0.0,
      name: this.isSanctuaryRealm() ? 'Blossom Rim Overlook' : 'Rim Overlook',
    };
    this.playerX = cp.x;
    this.playerY = cp.y;
    this.playerZ = Math.max(cp.z, this.getGroundElevationAt(cp.x, cp.y));
    this.playerAngle = cp.angle;
    this.playerVz = 0;
    this.isoCamZ = this.isValleyRealm() ? this.playerZ : this.playerZ * 0.45;
    this.playerHp = this.playerMaxHp;
    this.playerTrailHp = this.playerMaxHp;
    this.playerStamina = this.playerMaxStamina;
    this.canyonAbyssFallTimer = 0;
    this.playerOxygen = this.playerMaxOxygen;
    this.isPlayerSubmerged = false;
    this.submergedWaterZ = null;
    this.lowOxygenWarned = false;
    this.pendingDefeat = false;
    this.defeatDelayTimer = 0;
    this.valleyDeath = null;
    this.outcome = null;
    this.lastDamageSource = null;
    this.invulnTimer = 1.2;
    this.playerHitFlash = 0;
    this.cameraTrauma = 0;
    this.world.ensureChunksAround(this.playerX, this.playerY, this.getActiveChunkRadius());
    this.audio.playShrineChime();
    this.reactionBanner = {
      text: `RESPAWNED · ${cp.name.toUpperCase()}`,
      color: '#fde68a',
      timer: 2.2,
    };
    this.terminal.invalidateAll();
    this.setPhase('playing');
  }

  public cycleWeather(): void {
    // Explicitly cycling weather always ensures weatherEffects is enabled so visuals & audio work immediately
    if (!this.settings.weatherEffects) {
      this.settings = { ...this.settings, weatherEffects: true };
      saveSettings(this.settings);
    }
    this.audio.unlock();
    this.ambientAudio.unlock(this.audio.getContext());

    // Himavat Alpine Peaks strictly supports Snow & Rain;
    // Red Canyon Abyss & Emerald Blossom Sanctuary strictly forbid Dense Fog & Snow (Clear <-> Rain only!)
    const next: WeatherType = this.isAlpineRealm()
      ? this.weatherState.current === 'snow'
        ? 'rain'
        : 'snow'
      : this.isValleyRealm()
        ? this.weatherState.current === 'clear'
          ? 'rain'
          : 'clear'
        : cycleNextWeather(this.weatherState.current);
    this.weatherState.current = next;
    this.weatherState.intensity = next === 'clear' ? 0 : 0.96;
    this.weatherState.timer = 45;
    if (next === 'rain') {
      // Immediate subtle storm arrival lightning pulse & thunder roll.
      // On Red Canyon, valleys begin filling GRADUALLY as the storm rains (NO instant water pool!).
      this.weatherState.lightningFlash = 0.78;
    } else {
      this.weatherState.lightningFlash = 0;
    }
    if (this.isAlpineRealm()) {
      // Mountains remain snow-covered regardless of Snow or Rain weather
      this.seasonState.current = 'winter';
      this.seasonState.snowBuildup = 0.94;
    } else if (this.isCanyonRealm()) {
      this.seasonState.current = 'summer';
      this.seasonState.snowBuildup = 0;
    } else if (this.isSanctuaryRealm()) {
      this.seasonState.current = 'spring';
      this.seasonState.snowBuildup = 0;
    } else if (next === 'snow') {
      // Immediate visible frost/snow dusting that deepens further as snowfall continues
      this.seasonState.snowBuildup = Math.max(this.seasonState.snowBuildup, 0.28);
    } else if (this.seasonState.current !== 'winter') {
      this.seasonState.snowBuildup = 0;
    }
    const wm = getWeatherModifiers(next, 1);
    this.reactionBanner = {
      text: this.isAlpineRealm()
        ? `ALPINE WEATHER: ${wm.label.toUpperCase()} (SNOW / RAIN)`
        : this.isCanyonRealm() && next === 'rain'
          ? 'CANYON STORM RAIN — VALLEYS GRADUALLY FILLING!'
          : `WEATHER: ${wm.label.toUpperCase()}`,
      color: next === 'snow' ? '#bae6fd' : next === 'rain' ? '#60a5fa' : next === 'fog' ? '#cbd5e1' : '#f5d27a',
      timer: 1.8,
    };
    this.terminal.invalidateAll();
    this.emitHud();
  }

  public cycleSeason(): void {
    if (!this.settings.weatherEffects) {
      this.settings = { ...this.settings, weatherEffects: true };
      saveSettings(this.settings);
    }
    this.audio.unlock();
    this.ambientAudio.unlock(this.audio.getContext());

    if (this.isAlpineRealm()) {
      // Snow-covered alpine peaks stay in permanent winter; cycling switches between snow and mountain rain
      this.seasonState.current = 'winter';
      this.seasonState.snowBuildup = 0.94;
      this.weatherState.current = this.weatherState.current === 'snow' ? 'rain' : 'snow';
      this.weatherState.intensity = 0.95;
      this.reactionBanner = {
        text: `ALPINE SUMMIT: SNOW-COVERED (${this.weatherState.current.toUpperCase()})`,
        color: '#bae6fd',
        timer: 1.8,
      };
      this.terminal.invalidateAll();
      this.emitHud();
      return;
    }

    const next = cycleNextSeason(this.seasonState.current);
    this.seasonState.current = next;
    this.seasonState.progress = 0;
    if (next === 'winter') {
      this.seasonState.snowBuildup = Math.max(this.seasonState.snowBuildup, 0.68);
      this.weatherState.current = 'snow';
      this.weatherState.intensity = 0.92;
      this.weatherState.lightningFlash = 0;
      this.weatherState.timer = 45;
    } else if (next === 'spring') {
      this.seasonState.snowBuildup = Math.min(this.seasonState.snowBuildup, 0.08);
      this.weatherState.current = 'clear';
      this.weatherState.intensity = 0;
      this.weatherState.lightningFlash = 0;
      this.weatherState.timer = 45;
    } else if (next === 'summer') {
      this.seasonState.snowBuildup = 0;
      this.weatherState.current = 'clear';
      this.weatherState.intensity = 0;
      this.weatherState.lightningFlash = 0;
      this.weatherState.timer = 45;
    } else if (next === 'autumn') {
      this.seasonState.snowBuildup = 0;
      this.weatherState.current = 'fog';
      this.weatherState.intensity = 0.85;
      this.weatherState.lightningFlash = 0;
      this.weatherState.timer = 45;
    }
    const sc = getSeasonConfig(next);
    this.reactionBanner = {
      text: `SEASON: ${sc.label.toUpperCase()}`,
      color: sc.accentHex,
      timer: 1.8,
    };
    this.terminal.invalidateAll();
    this.emitHud();
  }

  public selectSword(swordId: SwordId): void {
    if (!this.armory.unlockedSwords.includes(swordId)) return;
    this.armory.equippedSword = swordId;
    const sw = SWORDS[swordId];
    this.audio.playSlash(2, this.stance);
    this.reactionBanner = {
      text: `EQUIPPED ${sw.name.toUpperCase()}`,
      color: sw.colorHex,
      timer: 1.5,
    };
    this.emitHud();
  }

  public cycleSword(): void {
    if (this.armory.unlockedSwords.length <= 1) {
      this.reactionBanner = {
        text: 'FIND HIDDEN QUESTS TO UNLOCK BLADES [I]',
        color: '#e5c896',
        timer: 1.6,
      };
      this.emitHud();
      return;
    }
    const next = cycleEquippedSword(this.armory);
    this.selectSword(next);
  }

  public toggleShield(): void {
    if (!this.armory.shieldUnlocked) {
      this.reactionBanner = {
        text: 'WARD SHIELD LOCKED — SEEK HIDDEN QUEST [I]',
        color: '#e5c896',
        timer: 1.6,
      };
      this.emitHud();
      return;
    }
    this.armory.shieldActive = !this.armory.shieldActive;
    this.shieldBlockFlash = this.armory.shieldActive ? 0.32 : 0;
    this.audio.playShieldBlock();
    this.reactionBanner = {
      text: this.armory.shieldActive ? 'WARD SHIELD RAISED (-45% DMG)' : 'WARD SHIELD STOWED',
      color: '#e5c896',
      timer: 1.4,
    };
    this.emitHud();
  }

  public warpToRealm(targetRealm: RealmId, allowZenAccess = false, viaSecretCave = false): void {
    if (targetRealm === this.world.realmId) return;
    if (targetRealm === 'emerald-sanctuary' && !viaSecretCave) {
      this.reactionBanner = {
        text: 'ENTER EMERALD BLOSSOM SANCTUARY VIA THE SECRET CAVE IN RED CANYON ABYSS',
        color: '#34d399',
        timer: 2.6,
      };
      this.emitHud();
      return;
    }
    const canAccess =
      isRealmUnlocked(this.campaign, targetRealm) ||
      (allowZenAccess && ZEN_REALM_IDS.includes(targetRealm));
    if (!canAccess) {
      const def = REALMS[targetRealm];
      this.reactionBanner = {
        text: `LOCKED: COMPLETE CURRENT REALM QUEST TO ENTER ${def.name.toUpperCase()}`,
        color: '#f59e0b',
        timer: 2.2,
      };
      this.emitHud();
      return;
    }
    this.armoryOpen = false;
    this.worldMapOpen = false;
    this.world = new ProceduralWorld(this.world.baseSeed, targetRealm);
    for (const qid of this.armory.completedQuests) {
      this.world.markRelicClaimed(qid);
    }
    this.weatherState = createWeatherState(REALMS[targetRealm].defaultWeather);
    const isCanyonTarget = REALMS[targetRealm].visualTheme === 'canyon';
    const isSanctuaryTarget = REALMS[targetRealm].visualTheme === 'sanctuary';
    const isFujiTarget = REALMS[targetRealm].visualTheme === 'fuji';
    const isValleyTarget = isCanyonTarget || isSanctuaryTarget;
    if (REALMS[targetRealm].visualTheme === 'alpine') {
      this.seasonState = createSeasonState('winter', 90, 0.94);
      this.weatherState.intensity = 0.94;
    } else if (isCanyonTarget) {
      this.seasonState = createSeasonState('summer', 90, 0);
      this.weatherState.current = 'clear';
      this.weatherState.intensity = 0;
    } else if (isSanctuaryTarget || isFujiTarget) {
      this.seasonState = createSeasonState('spring', 90, 0);
      this.weatherState.current = 'clear';
      this.weatherState.intensity = 0;
    } else if (REALMS[targetRealm].visualTheme === 'frost') {
      this.seasonState = createSeasonState('winter');
    } else if (this.seasonState.current === 'winter' && REALMS[targetRealm].defaultWeather !== 'snow') {
      this.seasonState = createSeasonState('spring');
    }
    this.timeOfDay = REALMS[targetRealm].defaultTimeOfDay;
    this.playerX = isValleyTarget || isFujiTarget ? this.world.spawnX + 0.5 : this.world.spawnX - 2.0;
    this.playerY = this.world.spawnY + 0.5;
    this.playerZ = this.getGroundElevationAt(this.playerX, this.playerY);
    this.playerVz = 0;
    this.isoCamZ = isValleyTarget || isFujiTarget ? this.playerZ : this.playerZ * 0.45;
    if (!this.isoYawLocked) {
      this.isoYaw = this.viewMode === 'isometric' ? this.computeOptimalIsoYaw(0, true) : 0;
      this.isoYawRad = isoYawStepsToRadians(this.isoYaw);
      this.isoYawCooldown = 0;
    }
    this.isoYawVel = 0;
    this.isoYawRingFade = 0;
    const firstShrine = this.world.shrines[0];
    this.playerAngle = isFujiTarget
      ? -Math.PI / 2
      : isValleyTarget
        ? 0.0
        : firstShrine
          ? Math.atan2(firstShrine.y - this.playerY, firstShrine.x - this.playerX)
          : -0.18;
    this.portalWarpFlash = 1.0;
    this.invulnTimer = Math.max(this.invulnTimer, 1.0);
    this.enemies = [];
    this.crocodiles = [];
    this.wildlife = isCanyonTarget
      ? createCanyonWildlife((x, y) => this.world.getTerrainElevation(x, y))
      : isSanctuaryTarget
        ? createSanctuaryWildlife((x, y) => this.world.getTerrainElevation(x, y))
        : isFujiTarget
          ? createFujiWildlife(
              (x, y) => this.world.getTerrainElevation(x, y),
              (x, y) => this.world.isWaterAt(x, y)
            )
          : [];
    this.fujiZoneLast = 'forest';
    this.curiousFishAnnounced = false;
    this.summitViewpointActive = false;
    this.sacredTreesVisited.clear();
    this.bushDisturbances.clear();
    if (isFujiTarget) {
      for (const sh of this.world.shrines) {
        if (this.fujiAttunedStations.has(sh.id) && !sh.attuned) {
          this.world.markShrineAttuned(sh.id);
        }
      }
    }
    this.activeCheckpoint = isValleyTarget
      ? {
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          angle: 0.0,
          name: isSanctuaryTarget ? 'Blossom Rim Overlook' : 'Rim Overlook',
        }
      : null;
    this.canyonAbyssFallTimer = 0;
    this.canyonRainFill = 0;
    this.valleyDeath = null;
    this.playerOxygen = this.playerMaxOxygen;
    this.isPlayerSubmerged = false;
    this.submergedWaterZ = null;
    this.lowOxygenWarned = false;
    this.underwaterBubbleTimer = 0;
    this.cactusDamageCooldown = 0;
    this.cactusSpikeFlash = 0;
    this.waterRipples = [];
    this.waterRippleTimer = 0;
    this.crocLeapOverlayTimer = 0;
    this.wasPlayerInWater = false;
    this.flashbangCharges = 0;
    this.flashbangCooldown = 0;
    this.flashbangScreenFlash = 0;
    this.flashbangRevealTimer = 0;
    this.wardenDangerLevel = 0;
    this.mazeSwitchCooldown = 0;
    this.mazeBounceCooldown = 0;
    this.mazeLastSwitchKey = -1;
    this.mazeCompleted = false;
    this.clearPools();
    this.enemySpawnTimer = 14.0;
    this.spawnInitialEncounters();
    this.syncUnlockedSkills(false);
    this.audio.playPortalWarp();
    if (isSanctuaryTarget) {
      this.ambientAudio.playSweetBirdCall('songbird', 0.95);
    }
    this.reactionBanner = {
      text: isFujiTarget
        ? 'ZEN SANCTUARY · MOUNT FUJI ANCIENT FOREST (100F)'
        : isSanctuaryTarget
          ? `SECRET REALM · ${REALMS[targetRealm].name.toUpperCase()}`
          : `ENTERED ${REALMS[targetRealm].name.toUpperCase()} (${REALMS[targetRealm].index}/${REALM_ORDER.length})`,
      color: REALMS[targetRealm].accentHex,
      timer: 2.6,
    };
    this.terminal.invalidateAll();
    this.persistDeviceProgress(true);
    this.emitHud();
  }

  private checkRealmProgression(): void {
    const realmId = this.world.realmId;
    const attuned = this.world.shrines.filter((s) => s.attuned).length;
    const currentKills = this.campaign.realmStats[realmId]?.kills ?? 0;

    const res = evaluateRealmCompletion(this.campaign, this.armory, realmId, attuned, currentKills);
    if (res.newlyCompleted) {
      this.score += 1000;
      this.grantXp(140);
      this.audio.playRealmUnlock();
      if (res.unlockedNextRealm) {
        const nextDef = REALMS[res.unlockedNextRealm];
        this.reactionBanner = {
          text: `REALM MASTERED! UNLOCKED ${nextDef.index}/${REALM_ORDER.length}: ${nextDef.name.toUpperCase()}`,
          color: '#fde047',
          timer: 3.4,
        };
      } else if (areAllMainRealmsCompleted(this.campaign)) {
        this.reactionBanner = {
          text: `ALL ${REALM_ORDER.length} REALMS CONQUERED — CELESTIAL SHOGUN!`,
          color: '#fef08a',
          timer: 3.8,
        };
      } else if (realmId === 'emerald-sanctuary') {
        this.reactionBanner = {
          text: 'SANCTUARY MASTERED · CONTINUE EXPLORING THE VALLEY',
          color: '#6ee7b7',
          timer: 3.4,
        };
      } else {
        this.reactionBanner = {
          text: `REALM MASTERED · ${REALMS[realmId].name.toUpperCase()} PURIFIED`,
          color: '#fde047',
          timer: 3.4,
        };
      }
      this.compendium.realmsMastered = Math.max(
        this.compendium.realmsMastered,
        this.campaign.completedRealms.length
      );
      saveCompendiumProgress(this.compendium);
      this.saveGameToSlot(0);
      this.persistDeviceProgress(true);
    }
  }

  private isSkillUnlocked(_skill: SkillId): boolean {
    return true;
  }

  private isPortalsOpenNow(): boolean {
    return arePortalsOpen(this.world.realmId, this.armory, this.campaign);
  }

  private syncUnlockedSkills(_announce: boolean): void {
    this.unlockedSkills = [...SKILL_ORDER];
  }

  private claimHiddenQuest(questId: HiddenQuestId): void {
    const portalsWereOpen = this.isPortalsOpenNow();
    const res = unlockQuestReward(this.armory, questId);
    this.world.markRelicClaimed(questId);
    if (!res.newlyCompleted) return;
    if (res.bonusAttack) this.playerAttackPower += res.bonusAttack;
    if (res.bonusMaxHp) {
      this.playerMaxHp += res.bonusMaxHp;
      this.playerHp = Math.min(this.playerMaxHp, this.playerHp + res.bonusMaxHp);
      this.playerTrailHp = this.playerHp;
    }
    if (res.bonusMaxStamina) {
      this.playerMaxStamina += res.bonusMaxStamina;
      this.playerStamina = this.playerMaxStamina;
    }
    this.score += 650;
    this.grantXp(95);
    this.syncUnlockedSkills(false);
    this.audio.playQuestUnlock();
    const portalsOpenedNow = !portalsWereOpen && this.isPortalsOpenNow();
    this.reactionBanner = {
      text: portalsOpenedNow
        ? `RELIC UNLOCKED: ${res.rewardLabel.toUpperCase()} · PORTALS OPEN!`
        : `HIDDEN RELIC UNLOCKED: ${res.rewardLabel.toUpperCase()}`,
      color: res.colorHex,
      timer: 2.8,
    };
    this.compendium.relicsClaimed = Math.max(
      this.compendium.relicsClaimed,
      this.armory.completedQuests.length
    );
    saveCompendiumProgress(this.compendium);
    this.checkRealmProgression();
    this.persistDeviceProgress(true);
    this.emitHud();
  }

  public returnToTitle(): void {
    this.valleyDeath = null;
    this.persistDeviceProgress(false);
    this.setPhase('title');
    this.seedTitleAmbientPetals();
  }

  public continuePlaying(): void {
    if (this.phase !== 'gameover' || !this.outcome?.victory) return;
    this.outcome = null;
    this.invulnTimer = Math.max(this.invulnTimer, 1.0);
    this.setPhase('playing');
  }

  public switchStance(next: ElementType): void {
    if (next !== 'kaze' && !this.isSkillUnlocked('stances-burst')) return;
    if (this.stance === next) return;
    this.stance = next;
    this.skillMaxCooldown = STANCES[next].skillCooldown;
    this.skillFlash = 0.55;
    this.audio.playSlash(1, next);
    this.emitHud();
  }

  public getWorldMapLines(): string[] {
    return this.world.renderAsciiWorldMap(this.playerX, this.playerY);
  }

  public getWorldAtlasData() {
    return this.world.buildWorldAtlasData();
  }

  public getSacredTreeShrines() {
    if (!this.isFujiRealm()) return [];
    return FUJI_SACRED_TREE_SHRINES.map((st) => ({
      id: st.id,
      name: st.name,
      x: st.x,
      y: st.y,
      visited: this.sacredTreesVisited.has(st.id),
    }));
  }

  private clearPools(): void {
    this.pActive.fill(0);
    this.battleDecals.clear();
    this.waterRipples.length = 0;
    this.simAccumulator = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].active = false;
    }
  }

  private isCherryBlossomRealm(): boolean {
    const theme = REALMS[this.world.realmId].visualTheme;
    return (
      theme !== 'frost' &&
      theme !== 'alpine' &&
      theme !== 'haunted' &&
      theme !== 'india-temple' &&
      theme !== 'india-divine' &&
      theme !== 'sea' &&
      theme !== 'wreck'
    );
  }

  private getSakuraProximityAt(cx: number, cy: number): number {
    if (!this.isCherryBlossomRealm()) return 0;
    return computeSakuraTreeProximity(
      cx,
      cy,
      (wx, wy) => this.world.getTile(wx, wy),
      SAKURA_BLOSSOM_RADIUS
    );
  }

  private seedTitleAmbientPetals(): void {
    if (!this.isCherryBlossomRealm()) return;
    const trees = findNearbySakuraTrees(
      this.world.spawnX,
      this.world.spawnY,
      (wx, wy) => this.world.getTile(wx, wy),
      SAKURA_BLOSSOM_RADIUS + 4
    );
    if (trees.length === 0) return;
    for (let i = 0; i < 24; i++) {
      const tree = trees[i % trees.length];
      this.spawnParticle(
        tree.x + (Math.random() - 0.5) * 3.2,
        tree.y + (Math.random() - 0.5) * 3.2,
        -0.5 - Math.random() * 0.5,
        0.25 + Math.random() * 0.4,
        2.5 + Math.random() * 2.5,
        Math.random() > 0.5 ? 44 : 42,
        248,
        166,
        198
      );
    }
  }

  private findNearestWalkableSpot(targetX: number, targetY: number): [number, number] | null {
    if (this.world.isWalkable(targetX, targetY)) return [targetX, targetY];
    for (let r = 1; r <= 5; r++) {
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        const tx = targetX + Math.cos(ang) * r;
        const ty = targetY + Math.sin(ang) * r;
        if (this.world.isWalkable(tx, ty)) return [tx, ty];
      }
    }
    return null;
  }

  private spawnInitialEncounters(): void {
    if (this.isMazeRealm() && this.world.mazeLayout) {
      const spawns = this.world.mazeLayout.wardenSpawns;
      for (let i = 0; i < spawns.length; i++) {
        this.enemies.push(
          createEnemy(this.nextEnemyId++, 'labyrinth-warden', spawns[i].x, spawns[i].y, 1.0)
        );
      }
      return;
    }
    const realmDef = REALMS[this.world.realmId];
    const roster = realmDef.enemyRoster;
    if (this.isValleyRealm() || this.isFujiRealm() || roster.length === 0) return;
    const diff = realmDef.difficultyTier;
    const offsets = buildInitialEncounterOffsets(this.isAlpineRealm());

    for (let i = 0; i < offsets.length; i++) {
      const [dx, dy] = offsets[i];
      const archetype = roster[i % roster.length];
      const spot = this.findNearestWalkableSpot(this.world.spawnX + dx, this.world.spawnY + dy);
      if (
        spot &&
        !this.world.isInMonumentSanctuary(spot[0], spot[1], 3.5) &&
        !isInsideSpawnSafeZone(spot[0], spot[1], this.world.spawnX, this.world.spawnY)
      ) {
        this.enemies.push(createEnemy(this.nextEnemyId++, archetype, spot[0], spot[1], diff));
      }
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.loadingBlocked) {
      return;
    }
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    this.unlockAllAudio();
    const code = e.code;

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        if (this.uiHandlers.onRequestStart) {
          this.uiHandlers.onRequestStart();
        } else {
          this.startNewGame(this.world.seed);
        }
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        if (this.outcome?.victory) {
          this.continuePlaying();
        } else {
          // Play Again stays on the exact map AND seed the player was currently playing on!
          this.startNewGame(this.world.baseSeed, this.world.realmId);
        }
      }
      return;
    }

    if (code === 'Period') {
      e.preventDefault();
      this.toggleMute();
      return;
    }

    if (this.overlayPaused) {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.uiHandlers.onDismissOverlay?.('confirm');
        return;
      }
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        this.uiHandlers.onDismissOverlay?.('cancel');
        return;
      }
      if (code === 'Comma') {
        e.preventDefault();
        this.uiHandlers.onToggleBestiary?.();
        return;
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      if (this.armoryOpen) {
        this.armoryOpen = false;
        this.emitHud();
      } else if (this.worldMapOpen) {
        this.worldMapOpen = false;
        this.emitHud();
      } else if (this.summitViewpointActive) {
        this.summitViewpointActive = false;
        this.emitHud();
      } else {
        this.togglePause();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'Comma') {
      e.preventDefault();
      this.uiHandlers.onToggleBestiary?.();
      return;
    }

    if (code === 'Tab') {
      e.preventDefault();
      this.toggleWorldMap();
      return;
    }

    if (code === 'KeyI') {
      e.preventDefault();
      this.toggleArmory();
      return;
    }

    if (this.worldMapOpen || this.armoryOpen) return;

    if (code === 'KeyM') {
      e.preventDefault();
      this.toggleViewMode();
      return;
    }
    if (code === 'KeyL' && this.viewMode === 'isometric') {
      e.preventDefault();
      if (!e.repeat) {
        this.toggleIsoOrbitLock();
      }
      return;
    }
    if (code === 'BracketLeft') {
      e.preventDefault();
      this.cycleWeather();
      return;
    }
    if (code === 'BracketRight') {
      e.preventDefault();
      this.cycleSeason();
      return;
    }
    if (code === 'Digit4') {
      e.preventDefault();
      this.cycleSword();
      return;
    }
    if (code === 'KeyV') {
      e.preventDefault();
      this.toggleShield();
      return;
    }
    if (code === 'KeyO') {
      e.preventDefault();
      this.cycleSoundscape();
      return;
    }
    if (code === 'KeyG' && this.isFujiRealm()) {
      e.preventDefault();
      this.toggleSummitViewpoint();
      return;
    }

    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (!this.heldKeys.has(code)) {
      this.justPressedKeys.add(code);
    }
    this.heldKeys.add(code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

    if (rawDt > 0.0001) {
      const clampedMs = Math.min(rawDt * 1000, 250);
      this.frameMsSmoothed = this.frameMsSmoothed * 0.9 + clampedMs * 0.1;
      const instantFps = 1 / Math.max(0.001, rawDt);
      this.fpsSmoothed = this.fpsSmoothed * 0.9 + instantFps * 0.1;
    }

    this.elapsedSec += dt;

    if (this.loadingBlocked) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    const simStart = performance.now();
    if (this.phase === 'title') {
      this.updateTitleBackdrop(dt);
    } else if (
      this.phase === 'playing' &&
      !this.worldMapOpen &&
      !this.armoryOpen &&
      !this.orientationBlocked &&
      !this.overlayPaused
    ) {
      const FIXED_STEP = 1 / 60;
      this.simAccumulator = Math.min(this.simAccumulator + dt, 0.1);
      while (this.simAccumulator >= FIXED_STEP) {
        this.stepGame(FIXED_STEP);
        this.simAccumulator -= FIXED_STEP;
      }
    }
    const simElapsed = performance.now() - simStart;
    this.simMsSmoothed = this.simMsSmoothed * 0.9 + simElapsed * 0.1;

    const renderStart = performance.now();
    this.renderFrame();
    const renderElapsed = performance.now() - renderStart;
    this.renderMsSmoothed = this.renderMsSmoothed * 0.9 + renderElapsed * 0.1;

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateTitleBackdrop(dt: number): void {
    // Live 3D First-Person atmospheric camera pan standing inside the Edo courtyard
    // looking through the eastern archway at the 3D walls, bamboo, sakura, lanterns, Torii shrine, and Mt. Fuji!
    this.titleCamX = this.world.spawnX - 2.2 + Math.sin(this.elapsedSec * 0.22) * 1.1;
    this.titleCamY = this.world.spawnY + 0.5 + Math.cos(this.elapsedSec * 0.18) * 0.9;
    this.titleCamAngle = -0.18 + Math.sin(this.elapsedSec * 0.16) * 0.28;
    this.world.ensureChunksAround(this.titleCamX, this.titleCamY, this.getActiveChunkRadius());

    this.timeOfDay = 0.72 + Math.sin(this.elapsedSec * 0.06) * 0.03;
    this.updateParticles(dt);
    this.spawnAmbientWeather(dt, 0, this.titleCamX, this.titleCamY);
    this.spawnMonumentInteriorGlow(dt, this.titleCamX, this.titleCamY);
    this.ambientAudio.update(
      dt,
      this.settings.weatherEffects ? this.weatherState.current : 'clear',
      this.settings.weatherEffects ? this.weatherState.intensity : 0,
      0,
      this.timeOfDay,
      false,
      0
    );
    this.soundtrack.update(dt, this.world.realmId, 0);
  }

  private stepGame(dt: number): void {
    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.4);
    }
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
    }
    if (this.skillFlash > 0) {
      this.skillFlash = Math.max(0, this.skillFlash - dt * 2.6);
    }
    if (this.burstFlash > 0) {
      this.burstFlash = Math.max(0, this.burstFlash - dt * 1.9);
    }
    if (this.slashAnimAge > 0) {
      this.slashAnimAge = Math.max(0, this.slashAnimAge - dt);
    }
    if (this.shieldBlockFlash > 0) {
      this.shieldBlockFlash = Math.max(0, this.shieldBlockFlash - dt * 2.4);
    }
    if (this.portalWarpFlash > 0) {
      this.portalWarpFlash = Math.max(0, this.portalWarpFlash - dt * 1.9);
    }
    if (this.viewTransitionFlash > 0) {
      this.viewTransitionFlash = Math.max(0, this.viewTransitionFlash - dt * 4.2);
    }
    if (this.hitSparkTimer > 0) {
      this.hitSparkTimer = Math.max(0, this.hitSparkTimer - dt);
    }
    if (this.parryActiveTimer > 0) {
      this.parryActiveTimer = Math.max(0, this.parryActiveTimer - dt);
    }
    if (this.parryCooldown > 0) {
      this.parryCooldown = Math.max(0, this.parryCooldown - dt);
    }
    if (this.parryFlash > 0) {
      this.parryFlash = Math.max(0, this.parryFlash - dt * 2.4);
    }
    if (this.riposteTimer > 0) {
      this.riposteTimer = Math.max(0, this.riposteTimer - dt);
    }
    if (this.cycloneCooldown > 0) {
      this.cycloneCooldown = Math.max(0, this.cycloneCooldown - dt);
    }
    if (this.cycloneFlash > 0) {
      this.cycloneFlash = Math.max(0, this.cycloneFlash - dt * 2.1);
    }
    if (this.bladeWaveCooldown > 0) {
      this.bladeWaveCooldown = Math.max(0, this.bladeWaveCooldown - dt);
    }
    if (this.plungeCooldown > 0) {
      this.plungeCooldown = Math.max(0, this.plungeCooldown - dt);
    }
    if (this.plungeFlash > 0) {
      this.plungeFlash = Math.max(0, this.plungeFlash - dt * 2.0);
    }
    if (this.plungeAirTimer > 0) {
      this.plungeAirTimer -= dt;
      if (this.plungeAirTimer <= 0) {
        this.plungeAirTimer = 0;
        this.resolveSkyPlungeImpact();
      }
    }
    if (this.reactionBanner) {
      this.reactionBanner.timer -= dt;
      if (this.reactionBanner.timer <= 0) this.reactionBanner = null;
    }

    if (this.playerTrailHp > this.playerHp) {
      this.playerTrailHp = Math.max(this.playerHp, this.playerTrailHp - dt * 42);
    } else {
      this.playerTrailHp = this.playerHp;
    }

    this.updateParticles(dt);
    this.battleDecals.step(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.valleyDeath) {
      this.stepValleyDeath(dt);
      const { biome } = this.world.getBiomeAndVariant(this.playerX, this.playerY);
      this.soundtrack.update(dt, this.world.realmId, biome);
      return;
    }

    if (this.pendingDefeat) {
      this.defeatDelayTimer -= dt;
      if (this.defeatDelayTimer <= 0) {
        this.pendingDefeat = false;
        this.finalizeOutcome(false);
      }
      return;
    }

    this.playTime += dt;
    this.autosaveTimer += dt;
    if (this.autosaveTimer >= 12.0) {
      this.autosaveTimer = 0;
      this.persistDeviceProgress(true);
    }
    this.timeOfDay = (this.timeOfDay + dt / 240) % 1;
    stepWeatherState(
      this.weatherState,
      dt,
      REALMS[this.world.realmId].weatherPool,
      Math.random,
      this.seasonState.current
    );
    if (this.isAlpineRealm()) {
      // Strictly clamp Himavat Alpine Peaks to Snow & Rain ONLY with permanent mountain snow cover
      if (this.weatherState.current !== 'snow' && this.weatherState.current !== 'rain') {
        this.weatherState.current = 'snow';
      }
      this.weatherState.intensity = Math.max(0.86, this.weatherState.intensity);
      this.seasonState.current = 'winter';
      this.seasonState.snowBuildup = Math.max(0.92, this.seasonState.snowBuildup);
    } else if (this.isValleyRealm()) {
      // Red Canyon Abyss & Emerald Blossom Sanctuary forbid Dense Fog & Snow (strictly Clear or Rain!)
      this.seasonState.current = this.isSanctuaryRealm() ? 'spring' : 'summer';
      this.seasonState.snowBuildup = 0;
      if (this.weatherState.current !== 'clear' && this.weatherState.current !== 'rain') {
        this.weatherState.current = 'clear';
        this.weatherState.intensity = 0;
      }
      if (this.settings.weatherEffects && this.weatherState.current === 'rain') {
        // Gradually fill valley gaps over ~16s as storm rain falls (up to 50% of valley depth)
        this.canyonRainFill = Math.min(
          1,
          this.canyonRainFill + dt * 0.062 * Math.max(0.45, this.weatherState.intensity)
        );
      } else {
        this.canyonRainFill = Math.max(0, this.canyonRainFill - dt * 0.032);
      }
    } else {
      this.canyonRainFill = 0;
      const seasonAdvanced = stepSeasonState(this.seasonState, this.weatherState, dt);
      if (seasonAdvanced) {
        const sc = getSeasonConfig(this.seasonState.current);
        this.reactionBanner = {
          text: `SEASON SHIFT: ${sc.label.toUpperCase()}`,
          color: sc.accentHex,
          timer: 2.2,
        };
      }
    }

    if (this.cactusDamageCooldown > 0) {
      this.cactusDamageCooldown = Math.max(0, this.cactusDamageCooldown - dt);
    }
    if (this.cactusSpikeFlash > 0) {
      this.cactusSpikeFlash = Math.max(0, this.cactusSpikeFlash - dt * 2.4);
    }
    if (this.waterRipples.length > 0) {
      for (let i = this.waterRipples.length - 1; i >= 0; i--) {
        const rp = this.waterRipples[i];
        rp.age += dt;
        if (rp.age >= rp.maxAge) {
          const last = this.waterRipples.length - 1;
          if (i !== last) this.waterRipples[i] = this.waterRipples[last];
          this.waterRipples.pop();
        }
      }
    }

    if (this.crocLeapOverlayTimer > 0) {
      this.crocLeapOverlayTimer = Math.max(0, this.crocLeapOverlayTimer - dt);
    }

    this.processPlayerInput(dt);
    this.justPressedKeys.clear();
    if (this.phase !== 'playing') return;
    if (this.isMazeRealm()) {
      this.updateMazeMechanics(dt);
      if (this.phase !== 'playing') return;
    }
    this.updateProjectiles(dt);
    this.updateEnemies(dt);
    this.updateCrocodiles(dt);
    this.updateBushDisturbances(dt);
    if (this.wildlife.length > 0) {
      const birdFollowProgress = Math.min(1, this.birdFollowSec / CANYON_BIRD_FOLLOW_TARGET_SEC);
      const playerInWaterNow = this.world.isWaterAt(this.playerX, this.playerY);
      const spotted = stepCanyonWildlife(
        this.wildlife,
        this.playerX,
        this.playerY,
        dt,
        (x, y) => {
          const t = this.world.getTileIfLoaded(x, y);
          return (
            t !== null &&
            t !== TileType.CanyonAbyss &&
            t !== TileType.RedHoodoo &&
            t !== TileType.SaguaroCactus &&
            t !== TileType.EmeraldCanopyTree &&
            t !== TileType.GiantWaterfall &&
            t !== TileType.FujiTree &&
            t !== TileType.RockWall
          );
        },
        (x, y) => this.world.getTerrainElevationIfLoaded(Math.floor(x), Math.floor(y)) ?? CANYON_RIM_Z,
        this.isCanyonRealm()
          ? {
              secretCave: this.world.secretCave,
              birdFollowProgress,
              secretCaveUnlocked: this.secretCaveUnlocked,
              birdRoute: this.world.canyonBirdRoute,
              mainBridge: this.world.canyonBridges[0] ?? null,
              playerInWater: playerInWaterNow,
              isWaterTile: (x, y) => this.world.isWaterAt(x, y),
            }
          : this.isFujiRealm()
            ? {
                secretCave: null,
                birdFollowProgress: 0,
                secretCaveUnlocked: false,
                playerInWater: playerInWaterNow,
                isWaterTile: (x, y) => this.world.isWaterAt(x, y),
              }
            : undefined
      );
      if (spotted) {
        this.score += 350;
        this.audio.playShrineChime();
        const allFujiSpotted =
          this.isFujiRealm() &&
          this.wildlife.length > 0 &&
          this.wildlife.every((w) => w.discovered);
        if (allFujiSpotted && !this.fujiWildlifeBonusClaimed) {
          this.fujiWildlifeBonusClaimed = true;
          this.score += 5000;
          this.playerMaxHp += 20;
          this.playerHp = this.playerMaxHp;
          this.playerTrailHp = this.playerMaxHp;
          this.playerAttackPower += 10;
          this.audio.playPortalWarp();
          this.reactionBanner = {
            text: 'ALL FUJI WILDLIFE FOUND! +5,000 SCORE · +20 HP · +10 ATK',
            color: '#fde047',
            timer: 5.0,
          };
          this.persistDeviceProgress(true);
        } else {
          this.reactionBanner = {
            text: `${this.isSanctuaryRealm() ? 'SANCTUARY WILDLIFE' : this.isFujiRealm() ? 'FUJI FOREST WILDLIFE' : 'RARE WILDLIFE SPOTTED'} · ${spotted.name.toUpperCase()}`,
            color: this.isSanctuaryRealm() || this.isFujiRealm() ? '#6ee7b7' : '#fde68a',
            timer: 2.8,
          };
        }
        this.emitHud();
      }

      if (this.isFujiRealm() && playerInWaterNow && !this.curiousFishAnnounced) {
        const hasCuriousFish = this.wildlife.some(
          (w) =>
            w.kind === 'river-fish' &&
            w.state === 'curious' &&
            Math.hypot(w.x - this.playerX, w.y - this.playerY) <= 6.5
        );
        if (hasCuriousFish) {
          this.curiousFishAnnounced = true;
          this.reactionBanner = {
            text: 'CURIOUS RIVER FISH SWIMMING NEAR YOU!',
            color: '#67e8f9',
            timer: 2.5,
          };
          this.emitHud();
        }
      }

      if (this.isFujiRealm()) {
        const fujiAtmo = getFujiAltitudeAtmosphere(this.playerZ);
        if (fujiAtmo.zone !== this.fujiZoneLast) {
          this.fujiZoneLast = fujiAtmo.zone;
          if (fujiAtmo.zone === 'timberline') {
            this.reactionBanner = {
              text: 'TIMBERLINE SNOW RIDGE · FOLLOW SPIRAL STEPS UP MT. FUJI',
              color: '#bae6fd',
              timer: 2.6,
            };
          } else if (fujiAtmo.zone === 'whiteout') {
            this.reactionBanner = {
              text: 'HIGH-ALTITUDE WHITEOUT · ONLY FOG & SNOW VISIBLE (KEEP CLIMBING!)',
              color: '#e2e8f0',
              timer: 3.4,
            };
          } else if (fujiAtmo.zone === 'summit') {
            this.audio.playShrineChime();
            this.score += 1000;
            this.reactionBanner = {
              text: '100F MOUNT FUJI SUMMIT · SEA OF CLOUDS & GOLDEN GORAIKO DAWN!',
              color: '#fde047',
              timer: 4.5,
            };
          }
          this.emitHud();
        }
      }

      // Red Canyon Secret Task: Follow a Giant Canyon Condor for 2m 15s (135s) across bridges & rims to discover the Secret Cave!
      if (this.isCanyonRealm() && this.world.secretCave) {
        let closestBird: WildlifeEntity | null = null;
        let closestBirdDist = Infinity;
        for (let i = 0; i < this.wildlife.length; i++) {
          const w = this.wildlife[i];
          if (w.kind !== 'giant-bird') continue;
          const d = Math.hypot(w.x - this.playerX, w.y - this.playerY);
          if (d < closestBirdDist) {
            closestBirdDist = d;
            closestBird = w;
          }
        }
        const followingNow = closestBird !== null && closestBirdDist <= 30.0;
        this.birdFollowingActive = followingNow;

        if (followingNow && closestBird) {
          // Subtle golden-emerald guiding feather sparkles trailing behind the canyon bird
          this.birdTrailTimer -= dt;
          if (this.birdTrailTimer <= 0) {
            this.birdTrailTimer = 0.24;
            this.spawnParticle(
              closestBird.x + (Math.random() - 0.5) * 0.6,
              closestBird.y + (Math.random() - 0.5) * 0.6,
              (Math.random() - 0.5) * 0.3,
              (Math.random() - 0.5) * 0.3,
              0.9,
              42, // '*'
              this.secretCaveUnlocked ? 110 : 255,
              this.secretCaveUnlocked ? 245 : 224,
              this.secretCaveUnlocked ? 190 : 120,
              closestBird.z - 0.3,
              -0.35,
              0.25,
              1.1
            );
          }

          if (!this.secretCaveUnlocked) {
            this.birdFollowSec = Math.min(CANYON_BIRD_FOLLOW_TARGET_SEC, this.birdFollowSec + dt);
            this.birdCallTimer -= dt;
            if (this.birdCallTimer <= 0) {
              this.birdCallTimer = 9.5;
              this.ambientAudio.playSweetBirdCall('guide', 0.72);
            }
            if (!this.birdMilestone30Shown && this.birdFollowSec >= 30) {
              this.birdMilestone30Shown = true;
              this.reactionBanner = {
                text: 'THE CANYON CONDOR SENSES YOU — KEEP FOLLOWING ITS FLIGHT!',
                color: '#fde68a',
                timer: 3.0,
              };
            } else if (!this.birdMilestone90Shown && this.birdFollowSec >= 90) {
              this.birdMilestone90Shown = true;
              this.reactionBanner = {
                text: 'ALMOST THERE! THE BIRD IS GUIDING YOU TO A HIDDEN CLIFFSIDE...',
                color: '#6ee7b7',
                timer: 3.2,
              };
            }
            if (this.birdFollowSec >= CANYON_BIRD_FOLLOW_TARGET_SEC) {
              this.secretCaveUnlocked = true;
              this.audio.playRealmUnlock();
              this.ambientAudio.playSweetBirdCall('guide', 1.0);
              this.score += 1200;
              this.reactionBanner = {
                text: 'SECRET CAVE REVEALED! FOLLOW THE BIRD TO ENTER EMERALD SANCTUARY!',
                color: '#34d399',
                timer: 4.5,
              };
              this.persistDeviceProgress(true);
              this.emitHud();
            }
          }
        }
      } else {
        this.birdFollowingActive = false;
      }
    }
    this.updateDynamicSpawning(dt);
    this.checkInteractables();

    this.world.ensureChunksAround(this.playerX, this.playerY, this.getActiveChunkRadius());

    const { biome } = this.world.getBiomeAndVariant(this.playerX, this.playerY);
    this.spawnAmbientWeather(dt, biome, this.playerX, this.playerY);
    this.spawnMonumentInteriorGlow(dt, this.playerX, this.playerY);
    this.ambientAudio.update(
      dt,
      this.settings.weatherEffects ? this.weatherState.current : 'clear',
      this.settings.weatherEffects ? this.weatherState.intensity : 0,
      biome,
      this.timeOfDay,
      this.wasPlayerInWater,
      this.settings.weatherEffects ? this.weatherState.lightningFlash : 0,
      this.seasonState.current,
      this.settings.weatherEffects ? this.seasonState.snowBuildup : 0,
      this.isSanctuaryRealm()
    );
    this.soundtrack.update(dt, this.world.realmId, biome);
  }

  /**
   * Starts a cinematic animated valley death sequence (2.5D & 3D):
   * - 'canyon-rock-fall': Freefall down the Red Canyon gorge -> shattering impact against jagged bottom rocks.
   * - 'sanctuary-wave-drown': Plunge & drowning in violent surging water waves in the Emerald Blossom Sanctuary gorge.
   */
  public triggerValleyDeath(
    kind: ValleyDeathKind,
    x: number,
    y: number,
    startZ: number,
    floorZ: number,
    causeName: string,
    causeDetail: string,
    initialVz = 0
  ): void {
    if (this.valleyDeath || this.phase !== 'playing') return;
    const dropDist = Math.max(0, startZ - floorZ);
    const isFalling = dropDist > 0.35;
    const gravity = 22.0;
    const v0 = isFalling ? Math.max(2.6, Math.abs(initialVz)) : 0;
    // Compute exact analytic time when z(t) = startZ - v0*t - 0.5*g*t^2 reaches floorZ -> 100% synced fall & impact!
    const impactTime = isFalling
      ? Math.max(0.32, Math.min(1.15, (-v0 + Math.sqrt(v0 * v0 + 2 * gravity * dropDist)) / gravity))
      : 0.04;
    const postImpactHold = kind === 'canyon-rock-fall' ? 1.05 : 1.55;
    const duration = impactTime + postImpactHold;

    this.valleyDeath = {
      kind,
      age: 0,
      duration,
      impactTime,
      impacted: false,
      x,
      y,
      startZ,
      currentZ: startZ,
      floorZ,
      initialVz: -v0,
      gravity,
      causeName,
      causeDetail,
    };
    this.playerX = x;
    this.playerY = y;
    this.playerZ = startZ;
    this.playerVz = -v0;
    this.canyonAbyssFallTimer = 0;
    this.lastDamageSource = {
      kind: 'hazard',
      name: causeName,
      detail: causeDetail,
    };
    this.clearAllInputs();
    if (isFalling) {
      this.audio.playCanyonFallWhoosh();
    } else if (kind === 'sanctuary-wave-drown') {
      this.audio.playWaveCrashDrown();
    }
    this.emitHud();
  }

  private stepValleyDeath(dt: number): void {
    const vd = this.valleyDeath;
    if (!vd) return;
    vd.age += dt;

    if (vd.age < vd.impactTime) {
      const g = vd.gravity ?? 22.0;
      const v0 = Math.abs(vd.initialVz ?? 0);
      const t = vd.age;
      // Exact continuous kinematic trajectory inheriting pre-fall velocity so there is ZERO stutter or double fall
      const nextZ =
        vd.initialVz !== undefined
          ? Math.max(vd.floorZ, vd.startZ - v0 * t - 0.5 * g * t * t)
          : vd.startZ + (vd.floorZ - vd.startZ) * Math.pow(Math.max(0, Math.min(1, t / Math.max(0.05, vd.impactTime))), 2);
      vd.currentZ = nextZ;
      this.playerZ = nextZ;
      this.isoCamZ += (nextZ - this.isoCamZ) * Math.min(1, dt * 14);

      // Subtle vertical wind streaks while plummeting
      if (Math.random() < 0.55) {
        this.spawnParticle(
          vd.x + (Math.random() - 0.5) * 1.4,
          vd.y + (Math.random() - 0.5) * 1.4,
          0,
          0,
          0.38,
          124, // '|'
          255,
          vd.kind === 'canyon-rock-fall' ? 214 : 246,
          vd.kind === 'canyon-rock-fall' ? 172 : 255,
          vd.currentZ + 0.5,
          6.5,
          0,
          0.98
        );
      }
    } else if (!vd.impacted) {
      vd.impacted = true;
      vd.currentZ = vd.floorZ;
      this.playerZ = vd.floorZ;
      this.isoCamZ = vd.floorZ;
      this.playerHp = 0;
      this.playerTrailHp = 0;
      this.cameraTrauma = 1.0;
      this.emitHud();

      if (vd.kind === 'canyon-rock-fall') {
        this.audio.playRockImpact();
        this.playerHitFlash = 1.0;
        // Explosive jagged red sandstone shards & crimson impact dust!
        for (let i = 0; i < 36; i++) {
          const ang = (i / 36) * Math.PI * 2 + Math.random() * 0.25;
          const spd = 2.2 + Math.random() * 5.2;
          const isSpark = i % 3 === 0;
          this.spawnParticle(
            vd.x,
            vd.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            0.55 + Math.random() * 0.55,
            isSpark ? 42 : i % 2 === 0 ? 35 : 94, // '*' '#' '^'
            isSpark ? 255 : 226,
            isSpark ? 186 : 92,
            isSpark ? 114 : 52,
            vd.floorZ + 0.35,
            2.4 + Math.random() * 4.4,
            11.5,
            0.94
          );
        }
      } else {
        this.audio.playWaveCrashDrown();
        // Massive plunge water ripple & roaring turquoise spray burst!
        this.spawnWaterRipple(vd.x, vd.y, vd.floorZ + 0.12, true);
        for (let i = 0; i < 32; i++) {
          const ang = (i / 32) * Math.PI * 2 + Math.random() * 0.2;
          const spd = 1.8 + Math.random() * 4.5;
          this.spawnParticle(
            vd.x,
            vd.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            0.6 + Math.random() * 0.5,
            i % 2 === 0 ? 126 : 111, // '~' 'o'
            214,
            248,
            255,
            vd.floorZ + 0.3,
            3.2 + Math.random() * 4.2,
            9.5,
            0.92
          );
        }
      }
    } else if (vd.kind === 'sanctuary-wave-drown') {
      // Continuous surging waves, ripples & frantic bubbles while being pulled under
      const drownT = Math.min(1, (vd.age - vd.impactTime) / Math.max(0.1, vd.duration - vd.impactTime));
      vd.currentZ = vd.floorZ - drownT * 1.4;
      this.playerZ = vd.currentZ;
      this.isoCamZ += (vd.floorZ - this.isoCamZ) * Math.min(1, dt * 5);
      if (Math.random() < 0.22) {
        this.spawnWaterRipple(
          vd.x + (Math.random() - 0.5) * 1.2,
          vd.y + (Math.random() - 0.5) * 1.2,
          vd.floorZ + 0.1,
          true
        );
      }
    }

    if (vd.age >= vd.duration) {
      this.valleyDeath = null;
      this.finalizeOutcome(false);
    }
  }

  private getActiveChunkRadius(): number {
    // Stream only the immediate 3x3 chunk neighborhood in 3D Alpine & Red Canyon modes for lag-free FPS
    return this.isHeightfieldRealm() && this.viewMode === 'first-person' ? 1 : 2;
  }

  private getAlpine3DFootSupportElevation(): number {
    let supportZ = this.getGroundElevationAt(this.playerX, this.playerY);
    const footR = 0.26;
    const footOffsets: readonly [number, number][] = [
      [-footR, -footR],
      [footR, -footR],
      [-footR, footR],
      [footR, footR],
    ];
    for (let i = 0; i < footOffsets.length; i++) {
      const fx = this.playerX + footOffsets[i][0];
      const fy = this.playerY + footOffsets[i][1];
      if (!this.world.isPlayerTraversable(fx, fy)) continue;
      const fz = this.getGroundElevationAt(fx, fy);
      if (fz <= this.playerZ + 0.18 && fz > supportZ) {
        supportZ = fz;
      }
    }
    return supportZ;
  }

  private processPlayerInput(dt: number): void {
    // Stance hotkeys (1, 2, 3)
    if (this.justPressedKeys.has('Digit1')) this.switchStance('kaze');
    if (this.justPressedKeys.has('Digit2')) this.switchStance('hi');
    if (this.justPressedKeys.has('Digit3')) this.switchStance('rai');

    // Buffer one-shot actions (LMB / J Slash, RMB / K Parry, E / L Skill, Q / ; Burst)
    if (this.justPressedKeys.has('KeyJ')) {
      this.attackBufferTimer = 0.13;
    }
    const isHeightfieldFirstPerson = this.viewMode === 'first-person' && this.isHeightfieldRealm();
    const isCanyonClimbing = this.isValleyRealm() || this.isFujiRealm();
    const groundZNow =
      isHeightfieldFirstPerson || isCanyonClimbing
        ? this.getAlpine3DFootSupportElevation()
        : this.getGroundElevationAt(this.playerX, this.playerY);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.alpineClimbPromptTimer > 0) {
      this.alpineClimbPromptTimer = Math.max(0, this.alpineClimbPromptTimer - dt);
    }

    if (isHeightfieldFirstPerson || isCanyonClimbing) {
      // Buffer Space jumps cleanly so pressing Space while approaching or right before landing climbs ledges reliably
      if (this.justPressedKeys.has('Space')) {
        this.jumpBufferTimer = 0.16;
      }
      if (this.jumpBufferTimer > 0 && this.plungeAirTimer <= 0) {
        if (this.playerZ <= groundZNow + 0.14) {
          this.playerVz = 8.4;
          this.jumpBufferTimer = 0;
          this.alpineClimbPromptTimer = 0;
          this.audio.playDash();
          if (this.isAlpineRealm()) {
            this.spawnSnowJumpPuff(this.playerX, this.playerY, groundZNow);
          }
        } else if (this.isPlayerSubmerged) {
          // Buoyant swim kick upward while submerged in a flooded canyon valley
          this.playerVz = Math.max(this.playerVz, 6.2);
          this.jumpBufferTimer = 0;
          this.audio.playWaterSplash(false);
          if (this.submergedWaterZ !== null) {
            this.spawnWaterRipple(this.playerX, this.playerY, this.submergedWaterZ, false);
          }
        }
      }
      if (this.justPressedKeys.has('ShiftLeft') || this.justPressedKeys.has('ShiftRight')) {
        this.dashBufferTimer = 0.12;
      }
    } else if (this.viewMode === 'isometric') {
      // 2.5D Isometric jump behavior (including 2.5D Alpine) — kept 100% untouched
      if (this.justPressedKeys.has('Space')) {
        if (this.playerZ <= groundZNow + 0.08 && this.plungeAirTimer <= 0) {
          this.playerVz = this.isAlpineRealm() ? 7.6 : 7.4;
          this.audio.playDash();
          if (this.isAlpineRealm()) {
            this.spawnSnowJumpPuff(this.playerX, this.playerY, groundZNow);
          }
        }
      }
      if (this.justPressedKeys.has('ShiftLeft') || this.justPressedKeys.has('ShiftRight')) {
        this.dashBufferTimer = 0.12;
      }
    } else {
      // Standard 3D first-person mode: Space jumps across all maps, Shift dashes
      if (this.justPressedKeys.has('Space')) {
        this.jumpBufferTimer = 0.16;
      }
      if (this.jumpBufferTimer > 0 && this.plungeAirTimer <= 0 && this.playerZ <= groundZNow + 0.14) {
        this.playerVz = 8.4;
        this.jumpBufferTimer = 0;
        this.audio.playDash();
      }
      if (this.justPressedKeys.has('ShiftLeft') || this.justPressedKeys.has('ShiftRight')) {
        this.dashBufferTimer = 0.12;
      }
    }
    if (
      (this.justPressedKeys.has('KeyE') ||
        (this.justPressedKeys.has('KeyL') && this.viewMode !== 'isometric')) &&
      this.isSkillUnlocked('skill')
    ) {
      this.skillBufferTimer = 0.13;
    }
    if ((this.justPressedKeys.has('KeyQ') || this.justPressedKeys.has('Semicolon')) && this.isSkillUnlocked('stances-burst')) {
      this.tryElementalBurst();
    }
    if (this.justPressedKeys.has('KeyK')) {
      this.triggerPerfectParry();
    }
    if (this.justPressedKeys.has('KeyR') && this.isSkillUnlocked('blade-wave')) {
      this.triggerBladeWave();
    }
    if (this.justPressedKeys.has('KeyB') && this.isSkillUnlocked('sky-plunge')) {
      this.triggerSkyPlunge();
    }
    if (this.justPressedKeys.has('KeyN') && this.isSkillUnlocked('cyclone')) {
      this.triggerCycloneSlash();
    }
    if (this.justPressedKeys.has('KeyC') && this.isMazeRealm()) {
      this.triggerFlashbang();
    }
    if (this.justPressedKeys.has('KeyF')) {
      this.tryInteract();
    }

    if (this.attackBufferTimer > 0) this.attackBufferTimer -= dt;
    if (this.dashBufferTimer > 0) this.dashBufferTimer -= dt;
    if (this.skillBufferTimer > 0) this.skillBufferTimer -= dt;
    if (this.parryBufferTimer > 0) {
      this.parryBufferTimer -= dt;
      if (this.parryCooldown <= 0) {
        this.parryBufferTimer = 0;
        this.triggerPerfectParry();
      }
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }

    let ix = 0;
    let iy = 0;
    let iLen = 0;
    let fwdX = Math.cos(this.playerAngle);
    let fwdY = Math.sin(this.playerAngle);

    let inputMag = 1;
    if (this.viewMode === 'isometric') {
      // Screen-aligned isometric WASD / Arrow / Virtual Stick movement mapped onto orthogonal world axes
      let screenRight = this.touchMoveX;
      let screenDown = this.touchMoveY;
      if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) screenRight += 1;
      if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) screenRight -= 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) screenDown += 1;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) screenDown -= 1;

      const rawMag = Math.hypot(screenRight, screenDown);
      inputMag = Math.min(1, rawMag);
      const isoDir = isometricDirectionalInputRad(screenRight, screenDown, this.isoYawRad);
      ix = isoDir.dx;
      iy = isoDir.dy;
      iLen = Math.hypot(ix, iy);
      if (iLen > 0.001) {
        const targetAng = Math.atan2(iy, ix);
        let diff = targetAng - this.playerAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerAngle += diff * Math.min(1, dt * 14);
        fwdX = Math.cos(this.playerAngle);
        fwdY = Math.sin(this.playerAngle);
      }
    } else {
      // First-person Wolfenstein 3D Yaw Rotation (ArrowLeft / ArrowRight / Virtual Turn)
      const turnSpeed = 2.45 * clampRotationSensitivity(this.settings.rotationSensitivity3D);
      if (this.heldKeys.has('ArrowLeft')) this.playerAngle -= turnSpeed * dt;
      if (this.heldKeys.has('ArrowRight')) this.playerAngle += turnSpeed * dt;
      if (Math.abs(this.touchTurnRate) > 0.01) {
        this.playerAngle += this.touchTurnRate * turnSpeed * dt;
      }

      fwdX = Math.cos(this.playerAngle);
      fwdY = Math.sin(this.playerAngle);
      const rightX = -fwdY;
      const rightY = fwdX;

      // First-person movement (W/S or Up/Down or Left Stick Y forward-back, A/D or Left Stick X strafe)
      let moveFwd = -this.touchMoveY;
      let moveStrafe = this.touchMoveX;
      if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) moveFwd += 1;
      if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) moveFwd -= 1;
      if (this.heldKeys.has('KeyD')) moveStrafe += 1;
      if (this.heldKeys.has('KeyA')) moveStrafe -= 1;

      const rawMag = Math.hypot(moveFwd, moveStrafe);
      inputMag = Math.min(1, rawMag);
      ix = fwdX * moveFwd + rightX * moveStrafe;
      iy = fwdY * moveFwd + rightY * moveStrafe;
      iLen = Math.hypot(ix, iy);
      if (iLen > 0.001) {
        ix /= iLen;
        iy /= iLen;
      }
    }

    // Dash burst along movement direction (or straight ahead)
    if (this.dashBufferTimer > 0 && this.dashCooldown <= 0 && this.playerStamina >= 24) {
      this.dashBufferTimer = 0;
      this.playerStamina -= 24;
      this.dashTimer = 0.16;
      this.dashCooldown = 0.48;
      this.invulnTimer = Math.max(this.invulnTimer, 0.25);
      this.dashDirX = iLen > 0.001 ? ix : fwdX;
      this.dashDirY = iLen > 0.001 ? iy : fwdY;
      this.audio.playDash();
    }

    if (this.skillBufferTimer > 0 && this.skillCooldown <= 0) {
      this.skillBufferTimer = 0;
      this.executeElementalSkill();
    } else if (this.attackBufferTimer > 0 && this.attackCooldown <= 0) {
      this.attackBufferTimer = 0;
      this.executeKatanaSlash();
    }

    const canyonPoolWaterZ =
      (this.isSanctuaryRealm() || (this.isCanyonRealm() && this.canyonRainFill > 0.02)) &&
      !this.world.isCanyonAbyssAt(this.playerX, this.playerY)
        ? this.world.getCanyonRainWaterLevel(
            Math.floor(this.playerX),
            Math.floor(this.playerY),
            this.canyonRainFill
          )
        : null;
    const inCanyonRainPool = canyonPoolWaterZ !== null && this.playerZ <= canyonPoolWaterZ + 0.18;
    const inWater = this.world.isWaterAt(this.playerX, this.playerY) || inCanyonRainPool;
    const waterSurfaceZ = canyonPoolWaterZ ?? groundZNow + 0.05;
    if (inWater && !this.wasPlayerInWater) {
      this.audio.playWaterSplash(true);
      this.spawnWaterSplash(this.playerX, this.playerY, 12);
      // Multi-ring entry ripple burst when entering water pool!
      this.spawnWaterRipple(this.playerX, this.playerY, waterSurfaceZ, true);
      this.spawnWaterRipple(this.playerX, this.playerY, waterSurfaceZ, false, 0.14);
      this.waterRippleTimer = 0.22;
      this.reactionBanner = this.isSanctuaryRealm()
        ? {
            text: 'CRYSTAL SANCTUARY WATERS!',
            color: '#5eead4',
            timer: 1.7,
          }
        : this.isFujiRealm()
          ? {
              text: 'FUJI GLACIAL RIVER — CURIOUS FISH SWIM NEARBY!',
              color: '#67e8f9',
              timer: 2.0,
            }
          : this.isAlpineRealm()
            ? {
                text: 'GLACIAL WATERFALL STREAM!',
                color: '#7dd3fc',
                timer: 1.7,
              }
            : inCanyonRainPool
              ? {
                  text: 'CANYON RAINWATER POOL!',
                  color: '#38bdf8',
                  timer: 1.8,
                }
              : {
                  text: 'CROCODILE WATERS — DODGE!',
                  color: '#facc15',
                  timer: 1.9,
                };
    }
    this.wasPlayerInWater = inWater;

    const stanceCfg = STANCES[this.stance];
    const seasonalSpeed = computeMovementSpeedMultiplier(
      this.seasonState.current,
      this.settings.weatherEffects ? this.weatherState.current : 'clear',
      this.settings.weatherEffects ? this.weatherState.intensity : 0,
      this.settings.weatherEffects ? this.seasonState.snowBuildup : 0
    ).multiplier;
    // In 3D Alpine & Red Canyon modes, advance vertical jump velocity BEFORE horizontal ledge collision
    // so pressing [Space] + [W] against a +0.60/+0.62 step lifts cleanly onto the ledge on the same jump!
    if ((isHeightfieldFirstPerson || isCanyonClimbing) && this.plungeAirTimer <= 0) {
      const gravity = this.isPlayerSubmerged ? 11.5 : 21.0;
      this.playerVz -= gravity * dt;
      if (this.isPlayerSubmerged && this.playerVz < -3.6) {
        this.playerVz = -3.6;
      }
      this.playerZ += this.playerVz * dt;
    }

    let movedThisFrame = 0;
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      // Snow buildup & seasonal weather gently affect dash lunge reach as well
      const dashSeasonScale = 0.55 + seasonalSpeed * 0.45;
      const dashSpeed = (inWater ? 15.2 : 19.5) * dashSeasonScale;
      movedThisFrame = this.movePlayerWithCollision(this.dashDirX * dashSpeed * dt, this.dashDirY * dashSpeed * dt);
      if (inWater) {
        this.spawnWaterSplash(this.playerX, this.playerY, 2);
        this.spawnWaterRipple(this.playerX, this.playerY, waterSurfaceZ, false);
      }
    } else {
      this.playerStamina = Math.min(this.playerMaxStamina, this.playerStamina + dt * 26);
      if (iLen > 0.001) {
        // Wading through waist-deep river current + seasonal snowdrifts/weather affect movement speed
        const waterDrag = this.isPlayerSubmerged ? 0.52 : inWater ? 0.62 : 1.0;
        const moveSpeed = 6.8 * stanceCfg.speedBonus * waterDrag * seasonalSpeed * Math.max(0.25, inputMag);
        const moved = this.movePlayerWithCollision(ix * moveSpeed * dt, iy * moveSpeed * dt);
        movedThisFrame = moved;
        this.walkDistance += moved;
        this.footstepAccum += moved;
        if (this.footstepAccum >= (inWater ? 1.35 : 2.0)) {
          this.footstepAccum = 0;
          if (inWater) {
            this.audio.playWaterSplash(false);
            this.spawnWaterSplash(this.playerX, this.playerY, 4);
          } else {
            this.audio.playFootstep();
          }
        }
      }
    }

    // Continuous expanding water ripples while wading or standing in rainwater pool / river
    if (inWater) {
      this.waterRippleTimer -= dt;
      if (this.waterRippleTimer <= 0) {
        const movingInWater = movedThisFrame > 0.004;
        this.spawnWaterRipple(this.playerX, this.playerY, waterSurfaceZ, movingInWater);
        this.waterRippleTimer = movingInWater ? 0.24 : 0.72;
      }
    } else {
      this.waterRippleTimer = 0;
    }

    // Vertical Z-axis elevation & step/ledge physics (supports jumping onto stairs, Alpine slopes & Canyon valleys)
    const targetGroundZ =
      isHeightfieldFirstPerson || isCanyonClimbing
        ? this.getAlpine3DFootSupportElevation()
        : this.getGroundElevationAt(this.playerX, this.playerY);
    if (this.plungeAirTimer > 0) {
      this.playerZ = targetGroundZ + Math.sin((this.plungeAirTimer / 0.3) * Math.PI) * 1.95;
      this.playerVz = 0;
    } else if (isHeightfieldFirstPerson || isCanyonClimbing) {
      if (this.playerZ <= targetGroundZ) {
        this.playerZ = targetGroundZ;
        this.playerVz = 0;
      }
    } else {
      this.playerVz -= 22.0 * dt;
      this.playerZ += this.playerVz * dt;
      if (this.playerZ <= targetGroundZ) {
        this.playerZ = targetGroundZ;
        this.playerVz = 0;
      }
    }
    const desiredIsoCamZ =
      this.isValleyRealm() || this.isFujiRealm() ? targetGroundZ : targetGroundZ * 0.45;
    this.isoCamZ += (desiredIsoCamZ - this.isoCamZ) * Math.min(1, dt * 8);
    this.updateIsometricCameraYaw(dt);

    // Underwater Submersion Lung / Breath Meter & Drowning Check
    const postWaterZ =
      (this.isSanctuaryRealm() || (this.isCanyonRealm() && this.canyonRainFill > 0.02)) &&
      !this.world.isCanyonAbyssAt(this.playerX, this.playerY)
        ? this.world.getCanyonRainWaterLevel(
            Math.floor(this.playerX),
            Math.floor(this.playerY),
            this.canyonRainFill
          )
        : null;
    const playerHeadZ = this.playerZ + 0.88;
    const submergedNow = postWaterZ !== null && playerHeadZ < postWaterZ;
    this.isPlayerSubmerged = submergedNow;
    this.submergedWaterZ = submergedNow ? postWaterZ : null;
    if (submergedNow && postWaterZ !== null) {
      // ~11.8 seconds of breath while submerged in a flooded canyon basin
      this.playerOxygen = Math.max(0, this.playerOxygen - dt * 8.5);
      this.underwaterBubbleTimer -= dt;
      if (this.underwaterBubbleTimer <= 0) {
        this.underwaterBubbleTimer = 0.24;
        for (let b = 0; b < 2; b++) {
          this.spawnParticle(
            this.playerX + (Math.random() - 0.5) * 0.45,
            this.playerY + (Math.random() - 0.5) * 0.45,
            (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 0.25,
            0.75 + Math.random() * 0.4,
            b === 0 ? 111 : 46, // 'o' '.'
            178,
            238,
            255,
            this.playerZ + 0.85,
            1.6 + Math.random() * 0.8,
            -0.5,
            1.2
          );
        }
      }
      if (this.playerOxygen <= 32 && !this.lowOxygenWarned) {
        this.lowOxygenWarned = true;
        this.reactionBanner = {
          text: 'LOW OXYGEN — SURFACE FOR AIR!',
          color: '#f87171',
          timer: 2.0,
        };
      }
      if (this.playerOxygen <= 0) {
        this.triggerValleyDeath(
          'sanctuary-wave-drown',
          this.playerX,
          this.playerY,
          this.playerZ,
          postWaterZ - 0.6,
          this.isSanctuaryRealm() ? 'Sanctuary Deep Waters' : 'Canyon Floodwaters',
          'Drowned after staying submerged too long in the deep valley waters'
        );
        return;
      }
    } else {
      this.playerOxygen = Math.min(this.playerMaxOxygen, this.playerOxygen + dt * 34);
      if (this.playerOxygen > 45) {
        this.lowOxygenWarned = false;
      }
    }

    // Desert Cactus Contact Damage (-3 HP Prickly Pear / -4 HP Saguaro) & Spike Burst Effect
    if (this.cactusDamageCooldown <= 0 && this.invulnTimer <= 0) {
      let cactusHitX: number | null = null;
      let cactusHitY: number | null = null;
      let cactusDamage = 3;
      const pTileX = Math.floor(this.playerX);
      const pTileY = Math.floor(this.playerY);
      const underTile = this.world.getTileIfLoaded(pTileX, pTileY) ?? this.world.getTile(pTileX, pTileY);
      if (underTile === TileType.DesertFlora && this.playerZ <= targetGroundZ + 0.45) {
        cactusHitX = pTileX + 0.5;
        cactusHitY = pTileY + 0.5;
        cactusDamage = 3;
      } else {
        // Check adjacent Saguaro Cactus trunks within contact touch radius (0.86 tiles from tile center)
        outerCactus: for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const tx = pTileX + dx;
            const ty = pTileY + dy;
            const t = this.world.getTileIfLoaded(tx, ty);
            if (t === TileType.SaguaroCactus) {
              const cx = tx + 0.5;
              const cy = ty + 0.5;
              const cZ = this.world.getTerrainElevationIfLoaded(tx, ty) ?? targetGroundZ;
              if (Math.hypot(this.playerX - cx, this.playerY - cy) <= 0.86 && Math.abs(this.playerZ - cZ) <= 2.2) {
                cactusHitX = cx;
                cactusHitY = cy;
                cactusDamage = 4;
                break outerCactus;
              }
            }
          }
        }
      }

      if (cactusHitX !== null && cactusHitY !== null) {
        let kx = this.playerX - cactusHitX;
        let ky = this.playerY - cactusHitY;
        const kLen = Math.hypot(kx, ky);
        if (kLen > 0.001) {
          kx /= kLen;
          ky /= kLen;
        } else {
          kx = -Math.cos(this.playerAngle);
          ky = -Math.sin(this.playerAngle);
        }
        this.cactusDamageCooldown = 0.85;
        this.cactusSpikeFlash = 1.0;
        this.spawnCactusSpikeBurst(this.playerX, this.playerY, this.playerZ + 0.55, kx, ky);
        this.damagePlayer(cactusDamage, kx * 0.72, ky * 0.72, {
          kind: 'hazard',
          name: 'Desert Cactus Spines',
          detail: 'Pierced by razor-sharp canyon cactus needles',
        });
        if (this.playerHp > 0) {
          this.reactionBanner = {
            text: `CACTUS SPINES! -${cactusDamage} HP`,
            color: '#bef264',
            timer: 1.4,
          };
        }
      }
    }

    // Red Canyon Lethal Deep Abyss Fall Check -> Single Seamless Freefall & Jagged Rock Impact Death!
    if (this.isCanyonRealm()) {
      const overAbyss = this.world.isCanyonAbyssAt(this.playerX, this.playerY);
      if (overAbyss && this.playerZ < CANYON_RIM_Z - 0.18 && this.playerVz <= 0.1) {
        this.triggerValleyDeath(
          'canyon-rock-fall',
          this.playerX,
          this.playerY,
          this.playerZ,
          CANYON_ABYSS_Z,
          'Red Canyon Abyss Rocks',
          'Plunged down the sheer crimson gorge and struck the jagged rocks below',
          this.playerVz
        );
        return;
      } else if (!overAbyss) {
        this.canyonAbyssFallTimer = 0;
      }
    }

    // Emerald Blossom Sanctuary (Red Canyon Cave Map) Deep Gorge Water Fall -> Single Seamless Plunge & Strong Waves Drowning!
    if (this.isSanctuaryRealm()) {
      const ix = Math.floor(this.playerX);
      const iy = Math.floor(this.playerY);
      const overDeepGorgeWater =
        this.world.isCanyonGorgeChannel(ix, iy) && !this.world.isCanyonBridgeAt(ix, iy);
      if (overDeepGorgeWater && this.playerZ < CANYON_RIM_Z - 0.22 && this.playerVz <= 0.1) {
        this.triggerValleyDeath(
          'sanctuary-wave-drown',
          this.playerX,
          this.playerY,
          this.playerZ,
          CANYON_ABYSS_Z + 3.8,
          'Sanctuary Gorge Waves',
          'Swept under by violent water waves in the deep sanctuary valley',
          this.playerVz
        );
        return;
      }
    }

    if (
      this.world.getTile(this.playerX, this.playerY) === TileType.LavaRift &&
      this.invulnTimer <= 0 &&
      this.playerZ <= targetGroundZ + 0.26
    ) {
      this.damagePlayer(10, 0, 0, {
        kind: 'hazard',
        name: 'Volcanic Lava Rift',
        detail: 'Molten Caldera Burn',
      });
    }
  }

  private canPlayerStepOnto(wx: number, wy: number): boolean {
    if (!this.world.isPlayerTraversable(wx, wy)) return false;
    if (!this.isHeightfieldRealm()) return true;
    // Allow stepping off cliff edges into the Red Canyon lethal abyss OR Sanctuary deep turbulent gorge waters!
    if (this.isCanyonRealm() && this.world.isCanyonAbyssAt(wx, wy)) return true;
    if (
      this.isSanctuaryRealm() &&
      this.world.isCanyonGorgeChannel(Math.floor(wx), Math.floor(wy)) &&
      !this.world.isCanyonBridgeAt(Math.floor(wx), Math.floor(wy))
    ) {
      return true;
    }
    const nextGroundZ = this.getGroundElevationAt(wx, wy);
    if (this.viewMode === 'first-person' || this.isValleyRealm() || this.isFujiRealm()) {
      // Climbable ledges (+0.60 / +0.62) require Jump (Space); show crisp HUD prompt when bumping a jumpable step!
      if (nextGroundZ <= this.playerZ + 0.48) return true;
      if (nextGroundZ <= this.playerZ + 0.85) {
        this.alpineClimbPromptTimer = 0.55;
      }
      return false;
    }
    // 2.5D Alpine Isometric step-up rule — kept 100% untouched
    return nextGroundZ <= this.playerZ + 0.42;
  }

  private movePlayerWithCollision(dx: number, dy: number): number {
    const startX = this.playerX;
    const startY = this.playerY;
    const radius = 0.30;

    const nx = this.playerX + dx;
    if (
      this.canPlayerStepOnto(nx - radius, this.playerY - radius) &&
      this.canPlayerStepOnto(nx + radius, this.playerY - radius) &&
      this.canPlayerStepOnto(nx - radius, this.playerY + radius) &&
      this.canPlayerStepOnto(nx + radius, this.playerY + radius)
    ) {
      this.playerX = nx;
    }

    const ny = this.playerY + dy;
    if (
      this.canPlayerStepOnto(this.playerX - radius, ny - radius) &&
      this.canPlayerStepOnto(this.playerX + radius, ny - radius) &&
      this.canPlayerStepOnto(this.playerX - radius, ny + radius) &&
      this.canPlayerStepOnto(this.playerX + radius, ny + radius)
    ) {
      this.playerY = ny;
    }

    return Math.hypot(this.playerX - startX, this.playerY - startY);
  }

  private spawnWaterRipple(
    x: number,
    y: number,
    z: number,
    strong: boolean,
    initialAge = 0
  ): void {
    const maxAge = strong ? 1.35 : 1.05;
    const maxRadius = strong ? 2.65 : 1.75;
    if (this.waterRipples.length >= MAX_WATER_RIPPLES) {
      // Reuse the oldest ripple object in-place instead of allocating & shifting
      let oldestIdx = 0;
      let oldestAge = -1;
      for (let i = 0; i < this.waterRipples.length; i++) {
        if (this.waterRipples[i].age > oldestAge) {
          oldestAge = this.waterRipples[i].age;
          oldestIdx = i;
        }
      }
      const recycled = this.waterRipples[oldestIdx];
      recycled.x = x;
      recycled.y = y;
      recycled.z = z;
      recycled.age = initialAge;
      recycled.maxAge = maxAge;
      recycled.maxRadius = maxRadius;
      recycled.strong = strong;
      return;
    }
    this.waterRipples.push({
      x,
      y,
      z,
      age: initialAge,
      maxAge,
      maxRadius,
      strong,
    });
  }

  private spawnCactusSpikeBurst(
    x: number,
    y: number,
    z: number,
    pushX: number,
    pushY: number
  ): void {
    const spikeChars = [124, 47, 92, 94, 42, 43]; // '|' '/' '\' '^' '*' '+'
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const spd = 2.8 + Math.random() * 4.4;
      const isIvory = i % 3 === 0;
      this.spawnParticle(
        x + Math.cos(ang) * 0.22,
        y + Math.sin(ang) * 0.22,
        Math.cos(ang) * spd + pushX * 1.4,
        Math.sin(ang) * spd + pushY * 1.4,
        0.42 + Math.random() * 0.26,
        spikeChars[i % spikeChars.length],
        isIvory ? 248 : 163,
        isIvory ? 250 : 230,
        isIvory ? 202 : 76,
        z + (Math.random() - 0.3) * 0.35,
        2.2 + Math.random() * 2.1,
        7.8,
        1.4
      );
    }
  }

  private spawnSnowJumpPuff(x: number, y: number, z: number): void {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 1.2 + Math.random() * 1.8;
      this.spawnParticle(
        x + Math.cos(a) * 0.2,
        y + Math.sin(a) * 0.2,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.38 + Math.random() * 0.22,
        i % 2 === 0 ? 42 : 46, // '*' '.'
        232,
        246,
        255,
        z + 0.12,
        1.4 + Math.random() * 1.2,
        4.6,
        1.8
      );
    }
  }

  private spawnAlpineSmashBurst(x: number, y: number, archetype: EnemyArchetype): void {
    const z = this.getGroundElevationAt(x, y);
    const isYeti = archetype === 'yeti';
    const chars = isYeti ? [42, 35, 94, 43] : [35, 64, 94, 42]; // '*' '#' '^' '+' / '#' '@' '^' '*'
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const spd = 3.2 + Math.random() * 5.2;
      const r = isYeti ? (i % 3 === 0 ? 255 : 176) : i % 3 === 0 ? 228 : 162;
      const g = isYeti ? (i % 3 === 0 ? 255 : 232) : i % 3 === 0 ? 242 : 128;
      const b = isYeti ? 255 : i % 3 === 0 ? 255 : 96;
      this.spawnParticle(
        x + Math.cos(a) * 0.45,
        y + Math.sin(a) * 0.45,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.48 + Math.random() * 0.32,
        chars[i % chars.length],
        r,
        g,
        b,
        z + 0.2,
        2.6 + Math.random() * 2.8,
        8.2,
        1.5
      );
    }
  }

  private executeKatanaSlash(): void {
    const sword = SWORDS[this.armory.equippedSword];
    this.comboStep = (this.comboStep % 3) + 1;
    this.comboResetTimer = 1.15;
    this.attackCooldown = this.comboStep === 3 ? 0.30 : 0.21;
    this.slashAnimDuration = this.comboStep === 3 ? 0.36 : 0.26;
    this.slashAnimAge = this.slashAnimDuration;

    this.audio.playSlash(this.comboStep, this.stance);
    this.movePlayerWithCollision(Math.cos(this.playerAngle) * 0.38, Math.sin(this.playerAngle) * 0.38);

    const reach = (this.comboStep === 3 ? 4.5 : 3.7) + sword.reachBonus;
    const halfCone = this.comboStep === 3 ? 1.12 : 0.90;
    const baseDamage = computeAttackDamage(this.stance, this.playerAttackPower, this.comboStep, false, false);
    const riposteBoost = this.riposteTimer > 0 ? 1.85 : 1.0;
    const wasRiposte = this.riposteTimer > 0;
    if (wasRiposte) {
      this.riposteTimer = 0;
      this.reactionBanner = { text: 'CRITICAL RIPOSTE COUNTER!', color: '#fde047', timer: 1.2 };
    }
    const damage = Math.round(baseDamage * sword.damageMult * riposteBoost);
    const applyElem: ElementType | null =
      sword.id === 'flame' || sword.id === 'surya'
        ? 'hi'
        : sword.id === 'mythic'
          ? this.stance
          : this.comboStep === 3 || wasRiposte
            ? this.stance
            : null;
    this.hitEnemiesInArc(
      this.playerX,
      this.playerY,
      this.playerAngle,
      reach,
      halfCone,
      damage,
      applyElem,
      this.comboStep === 3 || sword.id === 'mythic' || sword.id === 'surya' || wasRiposte
    );

    // Emit vibrant lingering world-space elemental ASCII characters trailing behind the sword arc!
    const trailGlyphs = buildWorldSlashTrailGlyphs(
      this.playerX,
      this.playerY,
      this.playerZ,
      this.playerAngle,
      reach,
      halfCone,
      this.comboStep,
      this.stance,
      this.armory.equippedSword,
      this.elapsedSec
    );
    for (let i = 0; i < trailGlyphs.length; i++) {
      const g = trailGlyphs[i];
      this.spawnParticle(
        g.x,
        g.y,
        g.vx,
        g.vy,
        g.life,
        g.charCode,
        g.r,
        g.g,
        g.b,
        g.z,
        g.vz,
        0,
        3.4,
        true
      );
    }
  }

  public triggerPerfectParry(): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen || this.valleyDeath) return;
    if (this.parryCooldown > 0) {
      this.parryBufferTimer = 0.14;
      return;
    }
    this.parryBufferTimer = 0;
    // Allow responsive parry cancel out of late slash recovery
    this.attackCooldown = Math.min(this.attackCooldown, 0.06);
    this.attackBufferTimer = 0;
    this.parryActiveTimer = 0.46;
    this.parryCooldown = 0.78;
    this.audio.playShieldBlock();
    this.emitHud();
  }

  public triggerCycloneSlash(): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen) return;
    if (!this.isSkillUnlocked('cyclone')) return;
    if (this.cycloneCooldown > 0 || this.playerStamina < 28) return;
    const sword = SWORDS[this.armory.equippedSword];
    const trailProfile = resolveElementalTrailProfile(this.stance, this.armory.equippedSword);
    this.playerStamina -= 28;
    this.cycloneCooldown = 3.5;
    this.cycloneFlash = 1.0;
    this.attackCooldown = 0.28;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.34);
    this.audio.playCyclone();

    const dmg = computeFightingSkillDamage('cyclone', this.stance, this.playerAttackPower, sword.damageMult);
    this.hitEnemiesInRadius(this.playerX, this.playerY, 5.6 + sword.reachBonus, dmg, this.stance, true, 6.2);
    this.reactionBanner = { text: '360° CYCLONE SLASH!', color: trailProfile.primaryHex, timer: 1.35 };
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const ch = pickTrailCharCode(trailProfile, (i % 3) as 0 | 1 | 2, i * 3, this.elapsedSec);
      const [cr, cg, cb] = sampleTrailRgb(trailProfile, 0.35 + (i % 4) * 0.2, i);
      this.spawnParticle(
        this.playerX + Math.cos(a) * 1.8,
        this.playerY + Math.sin(a) * 1.8,
        Math.cos(a) * 6.8 - Math.sin(a) * 2.4,
        Math.sin(a) * 6.8 + Math.cos(a) * 2.4,
        0.46,
        ch,
        cr,
        cg,
        cb,
        this.playerZ + 0.68,
        -trailProfile.verticalDrift * 0.9,
        0,
        2.8,
        true
      );
    }
    this.emitHud();
  }

  public triggerBladeWave(): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen) return;
    if (!this.isSkillUnlocked('blade-wave')) return;
    if (this.bladeWaveCooldown > 0) return;
    const sword = SWORDS[this.armory.equippedSword];
    this.bladeWaveCooldown = 4.5;
    this.slashAnimDuration = 0.28;
    this.slashAnimAge = 0.28;
    this.comboStep = 3;
    this.audio.playBladeWave();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.24);

    const dmg = computeFightingSkillDamage('blade-wave', this.stance, this.playerAttackPower, sword.damageMult);
    const fwdX = Math.cos(this.playerAngle);
    const fwdY = Math.sin(this.playerAngle);
    this.spawnProjectile(
      true,
      this.playerX + fwdX * 0.9,
      this.playerY + fwdY * 0.9,
      fwdX * 17.5,
      fwdY * 17.5,
      1.25,
      dmg,
      this.stance,
      61,
      sword.coreRgb[0],
      sword.coreRgb[1],
      sword.coreRgb[2],
      true
    );
    this.reactionBanner = { text: 'IAIJUTSU BLADE WAVE!', color: sword.colorHex, timer: 1.25 };
    this.emitHud();
  }

  public triggerSkyPlunge(): void {
    if (this.phase !== 'playing' || this.worldMapOpen || this.armoryOpen) return;
    if (!this.isSkillUnlocked('sky-plunge')) return;
    if (this.plungeCooldown > 0 || this.plungeAirTimer > 0 || this.playerStamina < 32) return;
    this.playerStamina -= 32;
    this.plungeCooldown = 5.0;
    this.plungeAirTimer = 0.30;
    this.invulnTimer = Math.max(this.invulnTimer, 0.45);
    this.audio.playDash();
    this.movePlayerWithCollision(Math.cos(this.playerAngle) * 2.2, Math.sin(this.playerAngle) * 2.2);
    this.emitHud();
  }

  private resolveSkyPlungeImpact(): void {
    const sword = SWORDS[this.armory.equippedSword];
    const dmg = computeFightingSkillDamage('sky-plunge', this.stance, this.playerAttackPower, sword.damageMult);
    this.plungeFlash = 1.0;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
    this.hitstopTimer = 0.045;
    this.audio.playSkyPlunge();
    this.hitEnemiesInRadius(this.playerX, this.playerY, 6.4, dmg, this.stance, true, 9.5);
    this.reactionBanner = { text: 'SKY PLUNGE EARTH-SLAM!', color: '#fbbf24', timer: 1.4 };
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.spawnParticle(
        this.playerX + Math.cos(a) * 1.2,
        this.playerY + Math.sin(a) * 1.2,
        Math.cos(a) * 8.5,
        Math.sin(a) * 8.5,
        0.5,
        94,
        255,
        214,
        104
      );
    }
    this.emitHud();
  }

  private executeElementalSkill(): void {
    const cfg = STANCES[this.stance];
    this.skillCooldown = cfg.skillCooldown;
    this.skillMaxCooldown = cfg.skillCooldown;
    this.attackCooldown = 0.24;
    this.skillFlash = 1.0;
    this.slashAnimDuration = 0.24;
    this.slashAnimAge = 0.24;

    const damage = computeAttackDamage(this.stance, this.playerAttackPower, 3, true, false);
    this.audio.playSkill(this.stance);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);

    const fwdX = Math.cos(this.playerAngle);
    const fwdY = Math.sin(this.playerAngle);

    if (this.stance === 'kaze') {
      // Gale Cleave: 360 wind vortex pulling and slashing nearby foes
      this.hitEnemiesInRadius(this.playerX, this.playerY, 6.2, damage, 'kaze', true, -5.0);
    } else if (this.stance === 'hi') {
      // Crimson Arc: flaming cone + 3 forward fireballs in 3D space
      this.hitEnemiesInArc(this.playerX, this.playerY, this.playerAngle, 5.5, 1.1, damage, 'hi', true);
      for (let i = -1; i <= 1; i++) {
        const a = this.playerAngle + i * 0.22;
        this.spawnProjectile(
          true,
          this.playerX + Math.cos(a) * 0.6,
          this.playerY + Math.sin(a) * 0.6,
          Math.cos(a) * 14,
          Math.sin(a) * 14,
          0.95,
          Math.round(damage * 0.72),
          'hi',
          42,
          255,
          132,
          68
        );
      }
    } else {
      // Rai Bolt Step: rapid lightning blink forward + AoE shock
      for (let step = 0; step < 5; step++) {
        this.movePlayerWithCollision(fwdX * 0.85, fwdY * 0.85);
      }
      this.hitEnemiesInRadius(this.playerX, this.playerY, 5.2, damage, 'rai', true, 4.5);
    }

    this.emitHud();
  }

  private tryElementalBurst(): void {
    const cfg = STANCES[this.stance];
    if (this.playerEnergy < cfg.burstEnergyCost) return;

    this.playerEnergy = Math.max(0, this.playerEnergy - cfg.burstEnergyCost);
    this.invulnTimer = Math.max(this.invulnTimer, 0.7);
    this.hitstopTimer = 0.055;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.68);
    this.burstFlash = 1.0;
    this.audio.playBurst(this.stance);

    const damage = computeAttackDamage(this.stance, this.playerAttackPower, 3, false, true);
    this.hitEnemiesInRadius(this.playerX, this.playerY, 9.0, damage, this.stance, true, 8.5);
    this.reactionBanner = { text: cfg.burstName.toUpperCase(), color: cfg.colorHex, timer: 1.4 };

    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const spd = 5 + Math.random() * 7;
      this.spawnParticle(
        this.playerX + Math.cos(a) * 1.4,
        this.playerY + Math.sin(a) * 1.4,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.55 + Math.random() * 0.25,
        i % 2 === 0 ? 42 : 43,
        cfg.rgb[0],
        cfg.rgb[1],
        cfg.rgb[2]
      );
    }

    this.emitHud();
  }

  private hitEnemiesInArc(
    cx: number,
    cy: number,
    facingAngle: number,
    radius: number,
    halfSpan: number,
    damage: number,
    element: ElementType | null,
    heavy: boolean
  ): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (enemy.state === 'dying') continue;
      const dx = enemy.x - cx;
      const dy = enemy.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;

      const angleToEnemy = Math.atan2(dy, dx);
      let diff = angleToEnemy - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= halfSpan || dist < 1.35) {
        this.applyDamageToEnemy(enemy, damage, element, dx / (dist || 1), dy / (dist || 1), heavy ? 8.0 : 4.0, heavy);
      }
    }

    // Katana slashes can also fend off or slay lunging river crocodiles
    for (let i = this.crocodiles.length - 1; i >= 0; i--) {
      const croc = this.crocodiles[i];
      const dx = croc.x - cx;
      const dy = croc.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 0.6) continue;
      const angleToCroc = Math.atan2(dy, dx);
      let diff = angleToCroc - facingAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) <= halfSpan + 0.15 || dist < 1.6) {
        this.damageCrocodile(i, damage, dx / (dist || 1), dy / (dist || 1), heavy);
      }
    }
  }

  private hitEnemiesInRadius(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    element: ElementType | null,
    heavy: boolean,
    knockback: number
  ): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (enemy.state === 'dying') continue;
      const dx = enemy.x - cx;
      const dy = enemy.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      this.applyDamageToEnemy(enemy, damage, element, dx / (dist || 1), dy / (dist || 1), knockback, heavy);
    }

    for (let i = this.crocodiles.length - 1; i >= 0; i--) {
      const croc = this.crocodiles[i];
      const dx = croc.x - cx;
      const dy = croc.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + 0.5) continue;
      this.damageCrocodile(i, damage, dx / (dist || 1), dy / (dist || 1), heavy);
    }
  }

  private damageCrocodile(
    index: number,
    damage: number,
    dirX: number,
    dirY: number,
    heavy: boolean
  ): void {
    const croc = this.crocodiles[index];
    if (!croc) return;
    croc.hp -= damage;
    croc.hitFlash = 0.14;
    this.audio.playHit(heavy);
    this.spawnWaterSplash(croc.x, croc.y, 6);
    if (this.world.isWaterAt(croc.x + dirX * 0.9, croc.y + dirY * 0.9)) {
      croc.x += dirX * 0.9;
      croc.y += dirY * 0.9;
    }
    if (croc.hp <= 0) {
      this.spawnBloodDropletSpray(croc.x, croc.y, dirX, dirY, PLAYER_BLOOD_RGB, 14);
      this.battleDecals.spawnDamageSplatter(
        croc.x,
        croc.y,
        dirX,
        dirY,
        'kill',
        (tx, ty) => this.world.getTile(tx, ty),
        PLAYER_BLOOD_RGB
      );
      this.crocodiles.splice(index, 1);
      this.enemiesDefeated++;
      this.recordEnemyDefeat('crocodile');
      this.score += 160;
      this.grantXp(28);
      this.playerEnergy = Math.min(this.playerMaxEnergy, this.playerEnergy + 14);
    } else if (croc.state === 'submerge_telegraph') {
      // Interrupting a coiling croc delays its leap slightly
      croc.state = 'recover';
      croc.stateTimer = 0.5;
      croc.cooldown = 0.9;
    }
  }

  private applyDamageToEnemy(
    enemy: EnemyEntity,
    damage: number,
    element: ElementType | null,
    dirX: number,
    dirY: number,
    knockback: number,
    heavy: boolean
  ): void {
    if (enemy.state === 'dying') return;

    let totalDamage = damage;
    let triggeredReaction = false;

    if (element) {
      const reaction = resolveElementalReaction(enemy.appliedElement, element, this.playerAttackPower);
      if (reaction) {
        triggeredReaction = true;
        this.reactionsTriggered++;
        this.compendium.reactionsTriggered = Math.max(
          this.compendium.reactionsTriggered + 1,
          this.reactionsTriggered
        );
        saveCompendiumProgress(this.compendium);
        totalDamage += reaction.bonusDamage;
        enemy.appliedElement = null;
        enemy.elementTimer = 0;
        enemy.state = 'stagger';
        enemy.stateTimer = reaction.staggerDuration;
        enemy.hasAttackToken = false;

        this.reactionBanner = { text: reaction.name, color: reaction.colorHex, timer: 1.5 };
        this.audio.playReaction();
        this.score += 75;

        for (const other of this.enemies) {
          if (other.id === enemy.id || other.state === 'dying') continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= reaction.aoeRadius) {
            const adx = other.x - enemy.x;
            const ady = other.y - enemy.y;
            const ad = Math.hypot(adx, ady) || 1;
            other.hp -= Math.round(reaction.bonusDamage * 0.65);
            other.hitFlash = 0.12;
            const otherBlood = getDeathBurstStyle(other.archetype).bloodRgb;
            this.battleDecals.spawnDamageSplatter(
              other.x,
              other.y,
              adx / ad,
              ady / ad,
              'light',
              (tx, ty) => this.world.getTile(tx, ty),
              otherBlood
            );
            if (other.hp <= 0) this.beginEnemyKO(other, adx / ad, ady / ad);
          }
        }
      } else {
        enemy.appliedElement = element;
        enemy.elementTimer = 6.0;
      }
    }

    const isWarden = enemy.archetype === 'labyrinth-warden';
    const effectiveDamage = isWarden
      ? Math.max(2, Math.round(totalDamage * ((enemy.blindTimer ?? 0) > 0 ? 0.65 : 0.40)))
      : totalDamage;
    enemy.hp -= effectiveDamage;
    enemy.hitFlash = 0.11;
    this.hitSparkTimer = 0.18;
    const isAlpineTitan = enemy.archetype === 'yeti' || enemy.archetype === 'bigfoot';
    const poiseKbScale = isAlpineTitan || isWarden ? 0.25 : 1.0;
    enemy.vx = dirX * knockback * poiseKbScale;
    enemy.vy = dirY * knockback * poiseKbScale;
    const isIceBlade = this.armory.equippedSword === 'ice';
    // Interrupt enemy attack windup cleanly on heavy hits or elemental Ice stagger (Titans keep mountain poise)
    if (!isAlpineTitan && (heavy || isIceBlade || (enemy.state === 'windup' && triggeredReaction)) && enemy.state !== 'stagger') {
      enemy.state = 'stagger';
      enemy.stateTimer = isIceBlade ? 0.62 : 0.28;
      enemy.hasAttackToken = false;
    }

    this.playerEnergy = Math.min(
      this.playerMaxEnergy,
      this.playerEnergy + (heavy ? 12 : 7) + (this.armory.equippedSword === 'mythic' ? 6 : 0)
    );
    this.audio.playHit(heavy || triggeredReaction);

    const hitStop = triggeredReaction ? 0.055 : heavy ? 0.036 : 0.020;
    this.hitstopTimer = Math.max(this.hitstopTimer, hitStop);
    this.cameraTrauma = Math.min(
      1,
      this.cameraTrauma + (triggeredReaction ? 0.42 : heavy ? 0.24 : 0.10)
    );

    // ASCII Blood Splatters on ground & nearby walls + arcing blood droplets on hit
    const enemyDeathStyle = getDeathBurstStyle(enemy.archetype);
    this.battleDecals.spawnDamageSplatter(
      enemy.x,
      enemy.y,
      dirX,
      dirY,
      heavy || triggeredReaction ? 'heavy' : 'light',
      (tx, ty) => this.world.getTile(tx, ty),
      enemyDeathStyle.bloodRgb
    );
    this.spawnBloodDropletSpray(
      enemy.x,
      enemy.y,
      dirX,
      dirY,
      enemyDeathStyle.bloodRgb,
      heavy || triggeredReaction ? 9 : 5
    );

    const cfg = element ? STANCES[element] : null;
    const sparkCount = heavy || triggeredReaction ? 14 : 7;
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.atan2(dirY, dirX) + (Math.random() - 0.5) * 1.5;
      const spd = 2.8 + Math.random() * 5.2;
      this.spawnParticle(
        enemy.x,
        enemy.y,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.28 + Math.random() * 0.22,
        i % 2 === 0 ? 42 : 43,
        cfg ? cfg.rgb[0] : 255,
        cfg ? cfg.rgb[1] : 230,
        cfg ? cfg.rgb[2] : 155,
        0.55 + Math.random() * 0.35,
        1.4 + Math.random() * 2.2,
        5.5,
        2.0
      );
    }

    if (enemy.hp <= 0) {
      this.beginEnemyKO(enemy, dirX, dirY);
    }
  }

  private spawnBloodDropletSpray(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    rgb: readonly [number, number, number],
    count: number
  ): void {
    const baseZ = this.getGroundElevationAt(x, y);
    const baseAngle = Math.atan2(dirY, dirX);
    const chars = [42, 35, 58, 46, 44]; // '*' '#' ':' '.' ','
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (Math.random() - 0.5) * 1.85;
      const spd = 1.6 + Math.random() * 4.4;
      const tone = 0.72 + Math.random() * 0.32;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.25,
        y + (Math.random() - 0.5) * 0.25,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.34 + Math.random() * 0.3,
        chars[i % chars.length],
        Math.min(255, Math.round(rgb[0] * tone)),
        Math.min(255, Math.round(rgb[1] * tone)),
        Math.min(255, Math.round(rgb[2] * tone)),
        baseZ + 0.35 + Math.random() * 0.45,
        1.5 + Math.random() * 2.6,
        7.8,
        1.4
      );
    }
  }

  private spawnEnemyDeathBurstEffects(
    archetype: EnemyEntity['archetype'],
    x: number,
    y: number,
    hitDirX: number,
    hitDirY: number
  ): void {
    const baseZ = this.getGroundElevationAt(x, y);
    const style = getDeathBurstStyle(archetype);

    // 1. Expanding archetype-styled shockwave ring
    this.battleDecals.addBurstRing(x, y, baseZ, archetype);

    // 2. Heavy battle-worn ground & nearby wall blood/ichor splatter burst
    this.battleDecals.spawnDamageSplatter(
      x,
      y,
      hitDirX,
      hitDirY,
      'kill',
      (tx, ty) => this.world.getTile(tx, ty),
      style.bloodRgb
    );

    // 3. Full archetype-specific multi-wave 3D burst particle explosion
    const burst = generateEnemyDeathBurst(archetype, x, y, baseZ, hitDirX, hitDirY);
    for (let i = 0; i < burst.length; i++) {
      const p = burst[i];
      this.spawnParticle(
        p.x,
        p.y,
        p.vx,
        p.vy,
        p.life,
        p.charCode,
        p.r,
        p.g,
        p.b,
        p.z,
        p.vz,
        p.gravity,
        p.drag
      );
    }
  }

  private beginEnemyKO(enemy: EnemyEntity, hitDirX = 0, hitDirY = 0): void {
    if (enemy.state === 'dying') return;
    enemy.state = 'dying';
    enemy.koTimer = 0.26;
    enemy.hasAttackToken = false;
    this.enemiesDefeated++;
    this.recordEnemyDefeat(enemy.archetype);
    const realmId = this.world.realmId;
    const curStats = this.campaign.realmStats[realmId] ?? { shrinesPurified: 0, kills: 0, questClaimed: false };
    this.campaign.realmStats[realmId] = { ...curStats, kills: curStats.kills + 1 };
    this.score += enemy.scoreValue;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.36);
    this.grantXp(enemy.xpValue);
    this.checkRealmProgression();
    this.syncUnlockedSkills(true);

    const dirX = hitDirX !== 0 || hitDirY !== 0 ? hitDirX : Math.cos(this.playerAngle);
    const dirY = hitDirX !== 0 || hitDirY !== 0 ? hitDirY : Math.sin(this.playerAngle);
    this.spawnEnemyDeathBurstEffects(enemy.archetype, enemy.x, enemy.y, dirX, dirY);
  }

  private grantXp(amount: number): void {
    this.playerXp += amount;
    let leveledUp = false;
    while (this.playerXp >= this.playerXpToNext) {
      this.playerXp -= this.playerXpToNext;
      this.playerLevel++;
      leveledUp = true;
      this.playerXpToNext = xpRequiredForLevel(this.playerLevel);
      this.playerMaxHp += 18;
      this.playerHp = this.playerMaxHp;
      this.playerTrailHp = this.playerMaxHp;
      this.playerAttackPower += 4;
      this.audio.playShrineChime();
      this.reactionBanner = { text: `LEVEL ${this.playerLevel} REACHED`, color: '#f5d27a', timer: 1.6 };
    }
    if (leveledUp) {
      this.syncUnlockedSkills(true);
    }
  }

  private damagePlayer(
    amount: number,
    knockX: number,
    knockY: number,
    source?: DefeatCause
  ): void {
    if (this.invulnTimer > 0 || this.pendingDefeat) return;

    // Perfect Parry Deflection: negates 100% damage, grants Ki/Stamina, staggers nearby foes & primes Riposte!
    const parryRes = resolvePerfectParry(this.parryActiveTimer, amount);
    if (parryRes.parried) {
      this.parryActiveTimer = 0;
      this.parryCooldown = 0.25;
      this.parryFlash = 1.0;
      this.riposteTimer = parryRes.riposteDuration;
      this.invulnTimer = 0.45;
      this.hitstopTimer = 0.055;
      this.playerEnergy = Math.min(this.playerMaxEnergy, this.playerEnergy + parryRes.kiGain);
      this.playerStamina = Math.min(this.playerMaxStamina, this.playerStamina + parryRes.staminaGain);
      this.audio.playPerfectParry();
      this.reactionBanner = { text: 'PERFECT PARRY! RIPOSTE PRIMED (1.85x)', color: '#fde047', timer: 1.5 };
      // Stagger nearby attackers in melee range
      for (const e of this.enemies) {
        if (e.state !== 'dying' && Math.hypot(e.x - this.playerX, e.y - this.playerY) <= 4.5) {
          e.state = 'stagger';
          e.stateTimer = 1.1;
          e.hasAttackToken = false;
        }
      }
      this.emitHud();
      return;
    }

    if (source) {
      this.lastDamageSource = source;
    }

    const { finalDamage, blocked } = applyShieldMitigation(amount, this.armory);
    this.playerHp = Math.max(0, this.playerHp - finalDamage);
    this.invulnTimer = 0.58;
    this.playerHitFlash = blocked ? 0.08 : 0.18;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (blocked ? 0.26 : 0.52));
    this.hitstopTimer = 0.036;
    if (blocked) {
      this.shieldBlockFlash = 0.38;
      this.audio.playShieldBlock();
      this.reactionBanner = {
        text: `WARD SHIELD BLOCKED (-45%)`,
        color: '#f5d27a',
        timer: 1.15,
      };
    } else {
      this.audio.playPlayerHurt();
    }
    if (finalDamage > 0) {
      this.battleDecals.spawnDamageSplatter(
        this.playerX,
        this.playerY,
        knockX,
        knockY,
        this.playerHp <= 0 ? 'kill' : blocked ? 'light' : finalDamage >= 20 ? 'heavy' : 'light',
        (tx, ty) => this.world.getTile(tx, ty),
        PLAYER_BLOOD_RGB
      );
      this.spawnBloodDropletSpray(
        this.playerX,
        this.playerY,
        knockX,
        knockY,
        PLAYER_BLOOD_RGB,
        blocked ? 4 : 9
      );
    }
    this.movePlayerWithCollision(knockX * (blocked ? 0.45 : 0.9), knockY * (blocked ? 0.45 : 0.9));

    if (this.playerHp <= 0) {
      this.pendingDefeat = true;
      this.defeatDelayTimer = 0.55;
      this.audio.playDefeatSting();
    }
    this.emitHud();
  }

  private updateEnemies(dt: number): void {
    let activeTokens = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].hasAttackToken) activeTokens++;
    }

    const playerInSanctuary = this.world.isInMonumentSanctuary(this.playerX, this.playerY, 2.0);
    const playerInSpawnSafe = isInsideSpawnSafeZone(this.playerX, this.playerY, this.world.spawnX, this.world.spawnY);
    const playerSafe = playerInSanctuary || playerInSpawnSafe;
    const isWallBlocked = (tx: number, ty: number) => this.world.isOpaque(tx, ty);
    const isEnemyWalkable = (wx: number, wy: number) => {
      if (this.world.isInMonumentSanctuary(wx, wy, 3.0)) return false;
      if (isInsideSpawnSafeZone(wx, wy, this.world.spawnX, this.world.spawnY)) return false;
      const r = 0.22;
      return (
        this.world.isWalkable(wx - r, wy - r) &&
        this.world.isWalkable(wx + r, wy - r) &&
        this.world.isWalkable(wx - r, wy + r) &&
        this.world.isWalkable(wx + r, wy + r)
      );
    };

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const isRelentlessTitan =
        enemy.archetype === 'yeti' ||
        enemy.archetype === 'bigfoot' ||
        enemy.archetype === 'labyrinth-warden';
      const despawnDist = enemy.archetype === 'labyrinth-warden' ? 220 : isRelentlessTitan ? 64 : 52;
      if (
        Math.hypot(enemy.x - this.playerX, enemy.y - this.playerY) > despawnDist ||
        this.world.isInMonumentSanctuary(enemy.x, enemy.y, 1.5)
      ) {
        this.enemies.splice(i, 1);
        continue;
      }

      // Hold enemies outside both Monument Sanctuaries and the Spawn Sanctuary so new/idle players never get killed at spawn
      const targetX = playerSafe ? enemy.homeX : this.playerX;
      const targetY = playerSafe ? enemy.homeY : this.playerY;

      const wasToken = enemy.hasAttackToken;
      const realmMaxTokens = REALMS[this.world.realmId].difficultyTier <= 1.2 ? 2 : MAX_ATTACK_TOKENS;
      const ev = stepEnemyBehavior(
        enemy,
        targetX,
        targetY,
        dt,
        activeTokens,
        playerSafe ? 0 : realmMaxTokens,
        isEnemyWalkable,
        isWallBlocked,
        this.enemies
      );
      if (!wasToken && enemy.hasAttackToken) activeTokens++;
      if (wasToken && !enemy.hasAttackToken) activeTokens = Math.max(0, activeTokens - 1);

      if (ev.windupStarted && !playerSafe) {
        this.audio.playTelegraph();
      }
      if (ev.slamAoeRadius > 0 && !playerSafe) {
        if (isRelentlessTitan) {
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.62);
          this.spawnAlpineSmashBurst(enemy.x, enemy.y, enemy.archetype);
          this.audio.playSkyPlunge();
        } else {
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        }
      }
      if (
        !playerSafe &&
        ev.meleeHitDamage > 0 &&
        hasLineOfSight(enemy.x, enemy.y, this.playerX, this.playerY, isWallBlocked)
      ) {
        const dx = this.playerX - enemy.x;
        const dy = this.playerY - enemy.y;
        const d = Math.hypot(dx, dy) || 1;
        this.damagePlayer(ev.meleeHitDamage, dx / d, dy / d, {
          kind: 'enemy',
          name: enemy.name,
          detail: ev.slamAoeRadius > 0 ? 'Crushing Ground Slam' : 'Lethal Strike',
          archetype: enemy.archetype,
        });
      }
      if (
        !playerSafe &&
        ev.fireProjectile &&
        hasLineOfSight(enemy.x, enemy.y, this.playerX, this.playerY, isWallBlocked)
      ) {
        const dx = this.playerX - enemy.x;
        const dy = this.playerY - enemy.y;
        const d = Math.hypot(dx, dy) || 1;
        const prgb = ev.projectileRgb ?? [216, 116, 255];
        this.spawnProjectile(
          false,
          enemy.x,
          enemy.y,
          (dx / d) * 9.0,
          (dy / d) * 9.0,
          2.5,
          enemy.attackDamage,
          null,
          111,
          prgb[0],
          prgb[1],
          prgb[2],
          false,
          enemy.name,
          enemy.archetype
        );
      }

      if (enemy.state === 'dying' && enemy.koTimer <= 0) {
        this.enemies.splice(i, 1);
      }
    }
  }

  private spawnWaterSplash(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.8;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.6,
        Math.cos(a) * spd,
        Math.sin(a) * spd,
        0.35 + Math.random() * 0.35,
        Math.random() > 0.45 ? 42 : 126, // '*' '~'
        214,
        244,
        255
      );
    }
  }

  private updateCrocodiles(dt: number): void {
    // Freezing alpine mountain waterfalls & Red Canyon gorges have no crocodiles
    if (this.isAlpineRealm() || this.isValleyRealm() || this.isFujiRealm()) return;
    const playerInSanctuary = this.world.isInMonumentSanctuary(this.playerX, this.playerY, 2.0);
    const playerInWater = !playerInSanctuary && this.world.isWaterAt(this.playerX, this.playerY);
    const isWaterFn = (wx: number, wy: number) =>
      !this.world.isInMonumentSanctuary(wx, wy, 3.0) && this.world.isWaterAt(wx, wy);

    // 1. Keep nearby river stretches densely teeming with swimming crocodiles (NEVER inside monument reflecting pools/moats!)
    this.crocSpawnTimer -= dt;
    if (this.crocSpawnTimer <= 0 && this.crocodiles.length < MAX_ACTIVE_CROCODILES) {
      this.crocSpawnTimer = playerInWater ? 0.35 : 0.75;
      const candidates = collectRiverSpawnCandidates(
        this.playerX,
        this.playerY,
        3.5,
        23,
        (wx, wy) => this.world.getTile(wx, wy),
        this.crocodiles,
        2.3
      ).filter((pt) => !this.world.isInMonumentSanctuary(pt.x, pt.y, 3.5));
      const toSpawn = Math.min(4, MAX_ACTIVE_CROCODILES - this.crocodiles.length, candidates.length);
      for (let s = 0; s < toSpawn; s++) {
        const pickIdx = Math.floor(Math.random() * candidates.length);
        const pt = candidates.splice(pickIdx, 1)[0];
        if (!pt) break;
        const heading = Math.atan2(this.playerY - pt.y, this.playerX - pt.x) + (Math.random() - 0.5) * 1.4;
        this.crocodiles.push(createCrocodile(this.nextCrocId++, pt.x, pt.y, heading));
      }
    }

    // 2. Step each crocodile and handle ferocious open-mouth leaps
    for (let i = this.crocodiles.length - 1; i >= 0; i--) {
      const croc = this.crocodiles[i];
      if (
        Math.hypot(croc.x - this.playerX, croc.y - this.playerY) > 36 ||
        this.world.isInMonumentSanctuary(croc.x, croc.y, 2.0)
      ) {
        this.crocodiles.splice(i, 1);
        continue;
      }

      const isWallBlocked = (tx: number, ty: number) => this.world.isOpaque(tx, ty);
      const ev = stepCrocodileBehavior(
        croc,
        this.playerX,
        this.playerY,
        playerInWater,
        this.invulnTimer > 0 || playerInSanctuary,
        dt,
        isWaterFn,
        isWallBlocked
      );

      if (ev.splashAt) {
        this.spawnWaterSplash(ev.splashAt.x, ev.splashAt.y, ev.leapLaunched ? 12 : 6);
      }
      if (ev.telegraphStarted && !playerInSanctuary) {
        this.audio.playTelegraph();
      }
      if (ev.leapLaunched && !playerInSanctuary) {
        this.audio.playCrocLeapRoar();
      }
      if (
        !playerInSanctuary &&
        ev.biteDamage > 0 &&
        hasLineOfSight(croc.x, croc.y, this.playerX, this.playerY, (tx, ty) =>
          this.world.isOpaque(tx, ty)
        )
      ) {
        // Trigger the dramatic full-screen open-jaw crocodile vaulting over the user!
        this.crocLeapOverlayTimer = this.crocLeapOverlayDuration;
        this.audio.playCrocBite();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.72);
        this.reactionBanner = {
          text: 'CROCODILE JAWS!',
          color: '#fb7185',
          timer: 1.35,
        };
        this.damagePlayer(ev.biteDamage, ev.biteKnockX * 1.15, ev.biteKnockY * 1.15, {
          kind: 'hazard',
          name: 'Kamo River Crocodile',
          detail: 'Leaping Ambush Jaws',
        });
      }
    }
  }

  /**
   * Locates a scenic bridgeless south-east Kamo River crossing and places the samurai
   * directly beside or wading into the crocodile-infested channel (for ?river=1 / ?river=leap).
   */
  private positionPlayerAtSouthEastRiver(triggerImmediateLeap: boolean): void {
    // Search south-east quadrant for an unbridged Water tile bordering dry land
    let bankX = -1;
    let bankY = -1;
    let waterX = -1;
    let waterY = -1;

    for (let wy = 148; wy < 220 && bankX < 0; wy++) {
      for (let wx = 148; wx < 220 && bankX < 0; wx++) {
        if (this.world.getTile(wx, wy) !== TileType.Water) continue;
        // Look for a solid walkable bank 2 tiles west/north-west of this river tile
        if (
          this.world.isWalkable(wx - 2, wy) &&
          this.world.isWaterAt(wx + 1, wy) &&
          this.world.isWaterAt(wx + 2, wy)
        ) {
          bankX = wx - 1.4;
          bankY = wy + 0.5;
          waterX = wx + 1.5;
          waterY = wy + 0.5;
        }
      }
    }

    if (bankX > 0) {
      this.playerX = triggerImmediateLeap ? waterX - 0.8 : bankX;
      this.playerY = triggerImmediateLeap ? waterY : bankY;
      this.playerAngle = Math.atan2(waterY - this.playerY, waterX - this.playerX);
      this.world.ensureChunksAround(this.playerX, this.playerY, 2);
      this.wasPlayerInWater = this.world.isWaterAt(this.playerX, this.playerY);
      this.enemies = [];
      this.crocodiles = [];

      // Populate dense swarm of crocodiles in the river directly ahead of the samurai
      const candidates = collectRiverSpawnCandidates(
        waterX,
        waterY,
        1.0,
        18,
        (wx, wy) => this.world.getTile(wx, wy),
        this.crocodiles,
        2.1
      );
      for (let i = 0; i < Math.min(14, candidates.length); i++) {
        const pt = candidates[i];
        const heading = Math.atan2(this.playerY - pt.y, this.playerX - pt.x);
        this.crocodiles.push(createCrocodile(this.nextCrocId++, pt.x, pt.y, heading));
      }

      // Ensure at least two crocs are directly in front of the camera in the river
      const closeCroc = createCrocodile(
        this.nextCrocId++,
        this.playerX + Math.cos(this.playerAngle) * 3.4,
        this.playerY + Math.sin(this.playerAngle) * 3.4,
        this.playerAngle + Math.PI
      );
      if (triggerImmediateLeap) {
        closeCroc.state = 'leap';
        closeCroc.leapProgress = 0.42;
        closeCroc.leapStartX = closeCroc.x + 1.5;
        closeCroc.leapStartY = closeCroc.y;
        closeCroc.leapTargetX = this.playerX;
        closeCroc.leapTargetY = this.playerY;
        this.crocLeapOverlayTimer = this.crocLeapOverlayDuration * 0.62;
        this.reactionBanner = { text: 'CROCODILE JAWS!', color: '#fb7185', timer: 1.5 };
      }
      this.crocodiles.push(closeCroc);
      this.emitHud();
    }
  }

  private updateDynamicSpawning(dt: number): void {
    if (
      this.isValleyRealm() ||
      this.isFujiRealm() ||
      REALMS[this.world.realmId].enemyRoster.length === 0
    )
      return;
    const maxCap = this.isAlpineRealm() ? MAX_ACTIVE_ALPINE_ENEMIES : MAX_ACTIVE_ENEMIES;
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer > 0 || this.enemies.length >= maxCap) return;
    this.enemySpawnTimer = this.isAlpineRealm() ? 14.0 : 5.5;
    if (
      this.world.isInMonumentSanctuary(this.playerX, this.playerY, 2.0) ||
      isInsideSpawnSafeZone(this.playerX, this.playerY, this.world.spawnX, this.world.spawnY, SPAWN_SAFE_RADIUS + 2)
    ) {
      return;
    }

    const realmDef = REALMS[this.world.realmId];
    const distFromSpawn = Math.hypot(this.playerX - this.world.spawnX, this.playerY - this.world.spawnY);
    const attunedCount = this.world.shrines.filter((s) => s.attuned).length;
    const difficulty = realmDef.difficultyTier + attunedCount * 0.35 + Math.min(1.8, distFromSpawn / 45);

    const angle = Math.random() * Math.PI * 2;
    const dist =
      this.isAlpineRealm() && this.viewMode === 'first-person'
        ? 11 + Math.random() * 5
        : 16 + Math.random() * 11;
    const sx = Math.max(5, Math.min(WORLD_WIDTH - 6, this.playerX + Math.cos(angle) * dist));
    const sy = Math.max(5, Math.min(WORLD_HEIGHT - 6, this.playerY + Math.sin(angle) * dist));
    const spot = this.findNearestWalkableSpot(sx, sy);
    if (
      !spot ||
      this.world.isInMonumentSanctuary(spot[0], spot[1], 3.5) ||
      isInsideSpawnSafeZone(spot[0], spot[1], this.world.spawnX, this.world.spawnY)
    ) {
      return;
    }

    const roster = realmDef.enemyRoster;
    const archetype: EnemyArchetype = roster[Math.floor(Math.random() * roster.length)];
    this.enemies.push(createEnemy(this.nextEnemyId++, archetype, spot[0], spot[1], difficulty));
  }

  private positionPlayerAtPrimaryMonument(inside = false): void {
    const mon = this.world.monuments[0];
    if (!mon) return;
    // Exterior: stand along the grand southern approach looking directly at the monumental facade & open south arch.
    // Interior: step inside the vaulted hall facing the monument's ornate centerpiece!
    const approachX = inside
      ? mon.x + 0.5
      : mon.architecture === 'taj-mahal'
        ? mon.x + 1.5
        : mon.x + 0.5;
    const approachY = inside
      ? mon.y + Math.max(2.6, mon.interiorRadius - 1.4)
      : mon.y + mon.interiorRadius + 4.8;
    this.world.ensureChunksAround(approachX, approachY, 2);
    const spot = this.findNearestWalkableSpot(approachX, approachY);
    this.playerX = spot ? spot[0] : approachX;
    this.playerY = spot ? spot[1] : approachY;
    this.playerAngle = -Math.PI * 0.5; // Facing straight North toward the huge monument / centerpiece
    this.playerZ = this.getGroundElevationAt(this.playerX, this.playerY);
    // Clear any enemies/crocodiles inside the peaceful monument sanctuary
    this.enemies = this.enemies.filter((e) => !this.world.isInMonumentSanctuary(e.x, e.y, 3.0));
    this.crocodiles = this.crocodiles.filter((c) => !this.world.isInMonumentSanctuary(c.x, c.y, 3.0));
    this.seedMonumentInteriorGlow(mon, 22);
    this.checkInteractables();
    this.emitHud();
  }

  private checkInteractables(): void {
    this.interactPrompt = null;
    this.recordBiomeDiscovered(this.world.getBiomeAndVariant(this.playerX, this.playerY).biome);

    // Auto-discover huge iconic monuments when the player enters their grand compound
    const insideMon = this.world.getMonumentAt(this.playerX, this.playerY);
    const nextActiveId = insideMon ? insideMon.id : null;
    if (insideMon && !insideMon.discovered) {
      this.world.markMonumentDiscovered(insideMon.id);
      this.recordMonumentDiscoveredInCompendium(insideMon.id);
      this.score += 300;
      this.grantXp(50);
      this.audio.playShrineChime();
      this.reactionBanner = {
        text: `DISCOVERED: ${insideMon.name.toUpperCase()} (${insideMon.country.toUpperCase()})`,
        color: '#fde047',
        timer: 2.8,
      };
      this.activeMonumentId = insideMon.id;
      this.emitHud();
    } else if (nextActiveId !== this.activeMonumentId) {
      this.activeMonumentId = nextActiveId;
      if (!nextActiveId) this.inspectedMonumentId = null;
      this.emitHud();
    }

    // Sliding Gate Wall prompt inside Kuroi Shadow Labyrinth
    if (this.isMazeRealm() && this.world.mazeLayout) {
      const m = this.world.mazeLayout;
      let nearestGateId = -1;
      let nearestDist = 3.3;
      for (let i = 0; i < m.gates.length; i++) {
        const g = m.gates[i];
        const d = Math.hypot(g.cx - this.playerX, g.cy - this.playerY);
        if (d < nearestDist) {
          nearestDist = d;
          nearestGateId = g.id;
        }
      }
      if (nearestGateId >= 0) {
        const isOpen = this.world.getMazeGateOpen(nearestGateId);
        this.interactPrompt = isOpen
          ? '[F] Seal Sliding Wall (Blocks Wardens)'
          : '[F] Open Sliding Wall';
        return;
      }
    }

    // Secret Cave Entrance in Red Canyon Abyss (recessed into cliff wall; revealed after following the Canyon Bird!)
    if (this.isCanyonRealm() && this.world.secretCave && this.secretCaveUnlocked) {
      const dCave = Math.hypot(
        this.world.secretCave.x + 0.5 - this.playerX,
        this.world.secretCave.y + 0.5 - this.playerY
      );
      if (dCave <= 4.8) {
        this.interactPrompt = '[F] Enter Secret Cave -> Emerald Blossom Sanctuary';
        return;
      }
    }

    // In Emerald Blossom Sanctuary, if the player dove into a deep 10-storey waterfall gorge river, let them ascend back up!
    if (this.isSanctuaryRealm() && this.playerZ <= CANYON_ABYSS_Z + 4.8) {
      this.interactPrompt = '[F] Ride Waterfall Mist Up to Blossom Rim';
      return;
    }

    const portalsOpen = this.isPortalsOpenNow();
    for (const p of this.world.portals) {
      if (Math.hypot(p.x + 0.5 - this.playerX, p.y + 0.5 - this.playerY) <= 3.4) {
        if (portalsOpen) {
          this.interactPrompt = `[F] Enter Portal -> ${REALMS[p.targetRealm].name}`;
        } else {
          const questId = REALMS[this.world.realmId].realmQuestId;
          const questTitle =
            (questId ? HIDDEN_QUESTS.find((q) => q.id === questId)?.title : undefined) ?? 'First Quest';
          this.interactPrompt = `Dormant Gate — Claim ${questTitle} to Unseal Portals`;
        }
        return;
      }
    }
    for (const r of this.world.relicAltars) {
      if (!r.claimed && Math.hypot(r.x + 0.5 - this.playerX, r.y + 0.5 - this.playerY) <= 3.4) {
        this.interactPrompt = `[F] Claim Hidden Relic: ${r.title}`;
        return;
      }
    }
    for (const m of this.world.monuments) {
      if (Math.hypot(m.x + 0.5 - this.playerX, m.y + 0.5 - this.playerY) <= 4.8) {
        this.interactPrompt = `[F] Inspect Landmark: ${m.name} (${m.cityTag})`;
        return;
      }
    }
    if (this.isFujiRealm()) {
      for (const st of FUJI_SACRED_TREE_SHRINES) {
        const distToSt = Math.hypot(st.x + 0.5 - this.playerX, st.y + 0.5 - this.playerY);
        if (distToSt <= 5.2 && !this.sacredTreesVisited.has(st.id)) {
          this.sacredTreesVisited.add(st.id);
          this.playerHp = this.playerMaxHp;
          this.playerTrailHp = this.playerMaxHp;
          this.playerStamina = this.playerMaxStamina;
          this.playerEnergy = this.playerMaxEnergy;
          this.score += 1500;
          this.audio.playShrineChime();
          this.reactionBanner = {
            text: `SACRED 1,000-YEAR CEDAR · ${st.name.toUpperCase()} (+1,500)`,
            color: '#fde047',
            timer: 3.4,
          };
          this.emitHud();
        }
        if (distToSt <= 5.4) {
          this.interactPrompt = `[F] Pray at ${st.name}`;
          return;
        }
      }
    }
    for (const sh of this.world.shrines) {
      const distToSh = Math.hypot(sh.x + 0.5 - this.playerX, sh.y + 0.5 - this.playerY);
      if (this.isValleyRealm() || this.isFujiRealm()) {
        // Canyon, Sanctuary & Mount Fuji stations auto-activate as soon as you step onto them!
        if (!sh.attuned && distToSh <= 2.45) {
          this.world.markShrineAttuned(sh.id);
          if (this.isFujiRealm()) {
            this.fujiAttunedStations.add(sh.id);
          }
          const cpZ = this.getGroundElevationAt(sh.x + 0.5, sh.y + 0.5);
          if (this.isValleyRealm()) {
            this.activeCheckpoint = {
              x: sh.x + 0.5,
              y: sh.y + 0.5,
              z: cpZ,
              angle: this.playerAngle,
              name: sh.name,
            };
          }
          this.playerHp = this.playerMaxHp;
          this.playerTrailHp = this.playerMaxHp;
          this.playerStamina = this.playerMaxStamina;
          this.score += 400;
          this.audio.playShrineChime();
          this.reactionBanner = {
            text: this.isFujiRealm()
              ? `STATION UNLOCKED · ${sh.name.toUpperCase()} (FAST TRAVEL READY)`
              : `CHECKPOINT SAVED · ${sh.name.toUpperCase()}`,
            color: this.isFujiRealm() ? '#86efac' : '#6ee7b7',
            timer: 2.6,
          };
          this.persistDeviceProgress(true);
          this.checkRealmProgression();
          this.emitHud();
        }
        if (distToSh <= 3.6) {
          this.interactPrompt = this.isFujiRealm()
            ? `[F] Rest & Meditate · ${sh.name}`
            : `[F] Set Respawn Checkpoint · ${sh.name}`;
          return;
        }
      } else if (distToSh <= 3.6) {
        this.interactPrompt = sh.attuned
          ? `[F] Rest & Save at ${sh.name}`
          : `[F] Purify ${sh.name}`;
        return;
      }
    }
    for (const ch of this.world.chests) {
      if (!ch.opened && Math.hypot(ch.x + 0.5 - this.playerX, ch.y + 0.5 - this.playerY) <= 2.8) {
        this.interactPrompt = '[F] Open Spirit Chest';
        return;
      }
    }
    if (this.alpineClimbPromptTimer > 0) {
      if (this.isSanctuaryRealm()) {
        this.interactPrompt = '▲ Blossom Terrace — Press [SPACE] + [W] to Jump Up';
      } else if (this.isCanyonRealm()) {
        this.interactPrompt = '▲ Sandstone Ledge — Press [SPACE] + [W] to Jump Up';
      } else if (this.viewMode === 'first-person' && this.isAlpineRealm()) {
        this.interactPrompt = '▲ Snow Ledge — Press [SPACE] + [W] to Jump Up';
      }
    }
  }

  private tryInteract(): void {
    // Interactive Sliding Gate Walls inside Kuroi Shadow Labyrinth ([F] opens or slams shut to block Wardens!)
    if (this.isMazeRealm() && this.world.mazeLayout) {
      const m = this.world.mazeLayout;
      let nearestGateId = -1;
      let nearestDist = 3.3;
      for (let i = 0; i < m.gates.length; i++) {
        const g = m.gates[i];
        const d = Math.hypot(g.cx - this.playerX, g.cy - this.playerY);
        if (d < nearestDist) {
          nearestDist = d;
          nearestGateId = g.id;
        }
      }
      if (nearestGateId >= 0) {
        const nowOpen = this.world.toggleMazeGate(nearestGateId);
        this.audio.playGateSlide();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
        this.reactionBanner = {
          text: nowOpen ? 'SLIDING WALL OPENED!' : 'SLIDING WALL SEALED — BLOCKS WARDENS!',
          color: '#fde047',
          timer: 1.9,
        };
        this.emitHud();
        return;
      }
    }

    // Enter Secret Cave once the Canyon Bird has guided you for 2m 15s!
    if (this.isCanyonRealm() && this.world.secretCave && this.secretCaveUnlocked) {
      const dCave = Math.hypot(
        this.world.secretCave.x + 0.5 - this.playerX,
        this.world.secretCave.y + 0.5 - this.playerY
      );
      if (dCave <= 4.8) {
        const target = this.world.secretCave.targetRealm;
        if (!this.campaign.unlockedRealms.includes(target)) {
          this.campaign.unlockedRealms.push(target);
        }
        this.saveGameToSlot(0);
        this.warpToRealm(target, false, true);
        return;
      }
    }

    if (this.isSanctuaryRealm() && this.playerZ <= CANYON_ABYSS_Z + 4.8) {
      this.respawnAtCheckpoint();
      this.reactionBanner = {
        text: 'WATERFALL MIST LIFTED YOU TO BLOSSOM RIM!',
        color: '#5eead4',
        timer: 2.0,
      };
      return;
    }

    const portalsOpen = this.isPortalsOpenNow();
    for (const p of this.world.portals) {
      if (Math.hypot(p.x + 0.5 - this.playerX, p.y + 0.5 - this.playerY) <= 3.4) {
        if (portalsOpen) {
          this.warpToRealm(p.targetRealm);
        } else {
          this.reactionBanner = {
            text: 'PORTAL SEALED — CLAIM FIRST RELIC QUEST TO UNSEAL!',
            color: '#f59e0b',
            timer: 2.2,
          };
          this.emitHud();
        }
        return;
      }
    }

    for (const r of this.world.relicAltars) {
      if (!r.claimed && Math.hypot(r.x + 0.5 - this.playerX, r.y + 0.5 - this.playerY) <= 3.4) {
        this.claimHiddenQuest(r.id);
        return;
      }
    }

    for (const m of this.world.monuments) {
      if (Math.hypot(m.x + 0.5 - this.playerX, m.y + 0.5 - this.playerY) <= 4.8) {
        if (!m.discovered) {
          this.world.markMonumentDiscovered(m.id);
          this.recordMonumentDiscoveredInCompendium(m.id);
          this.score += 300;
          this.grantXp(50);
        }
        this.activeMonumentId = m.id;
        this.inspectedMonumentId = m.id;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 20);
        this.playerStamina = Math.min(this.playerMaxStamina, this.playerStamina + 35);
        this.audio.playShrineChime();
        this.reactionBanner = {
          text: `★ ${m.name.toUpperCase()} · ${m.cityTag.toUpperCase()}`,
          color: '#fde047',
          timer: 2.6,
        };
        this.emitHud();
        return;
      }
    }

    if (this.isFujiRealm()) {
      for (const st of FUJI_SACRED_TREE_SHRINES) {
        if (Math.hypot(st.x + 0.5 - this.playerX, st.y + 0.5 - this.playerY) <= 5.4) {
          const firstVisit = !this.sacredTreesVisited.has(st.id);
          if (firstVisit) {
            this.sacredTreesVisited.add(st.id);
            this.score += 1500;
          }
          this.playerHp = this.playerMaxHp;
          this.playerTrailHp = this.playerMaxHp;
          this.playerStamina = this.playerMaxStamina;
          this.playerEnergy = this.playerMaxEnergy;
          this.audio.playShrineChime();
          this.reactionBanner = {
            text: firstVisit
              ? `SACRED 1,000-YEAR CEDAR · ${st.name.toUpperCase()} (+1,500)`
              : `BLESSED BY ${st.name.toUpperCase()} · VITALITY RESTORED`,
            color: '#fde047',
            timer: 2.8,
          };
          this.emitHud();
          return;
        }
      }
    }

    for (const sh of this.world.shrines) {
      if (Math.hypot(sh.x + 0.5 - this.playerX, sh.y + 0.5 - this.playerY) <= 3.6) {
        const wasAttuned = sh.attuned;
        if (this.isValleyRealm()) {
          if (!wasAttuned) {
            this.world.markShrineAttuned(sh.id);
            this.score += 400;
          }
          const cpZ = this.getGroundElevationAt(sh.x + 0.5, sh.y + 0.5);
          this.activeCheckpoint = {
            x: sh.x + 0.5,
            y: sh.y + 0.5,
            z: cpZ,
            angle: this.playerAngle,
            name: sh.name,
          };
          this.playerHp = this.playerMaxHp;
          this.playerTrailHp = this.playerMaxHp;
          this.playerStamina = this.playerMaxStamina;
          this.audio.playShrineChime();
          this.reactionBanner = {
            text: `CHECKPOINT SET · ${sh.name.toUpperCase()}`,
            color: '#6ee7b7',
            timer: 2.0,
          };
          this.saveGameToSlot(0);
          this.checkRealmProgression();
          this.emitHud();
          return;
        }
        if (!wasAttuned) {
          this.world.markShrineAttuned(sh.id);
          this.compendium.shrinesPurified += 1;
          saveCompendiumProgress(this.compendium);
          this.score += 500;
          this.grantXp(80);
          this.reactionBanner = { text: `${sh.name.toUpperCase()} PURIFIED`, color: '#5eead4', timer: 2.0 };
        } else {
          this.reactionBanner = { text: 'VITALITY RESTORED · SAVED', color: '#86efac', timer: 1.5 };
        }
        this.playerHp = this.playerMaxHp;
        this.playerTrailHp = this.playerMaxHp;
        this.playerStamina = this.playerMaxStamina;
        this.playerEnergy = this.playerMaxEnergy;
        this.audio.playShrineChime();
        this.saveGameToSlot(0);

        // Alternate hidden trial: purifying 3 Torii Shrines unlocks the Heaven-Splitting Mythic Blade!
        const attunedTotal = this.world.shrines.filter((s) => s.attuned).length;
        if (attunedTotal >= 3 && !this.armory.completedQuests.includes('quest-mythic-sword')) {
          this.claimHiddenQuest('quest-mythic-sword');
        }

        this.checkRealmProgression();
        this.syncUnlockedSkills(true);
        this.emitHud();
        return;
      }
    }

    for (const ch of this.world.chests) {
      if (!ch.opened && Math.hypot(ch.x + 0.5 - this.playerX, ch.y + 0.5 - this.playerY) <= 2.8) {
        this.world.markChestOpened(ch.id);
        this.score += 250;
        this.playerHp = Math.min(this.playerMaxHp, this.playerHp + 35);
        this.playerEnergy = Math.min(this.playerMaxEnergy, this.playerEnergy + 45);
        this.grantXp(55);
        this.audio.playShrineChime();
        this.reactionBanner = { text: '+250 SPIRIT CHEST', color: '#f5d27a', timer: 1.4 };
        this.emitHud();
        return;
      }
    }
  }

  private finalizeOutcome(victory: boolean): void {
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      saveBestScore(this.bestScore);
    }
    const realmDef = REALMS[this.world.realmId];
    this.outcome = {
      victory,
      score: this.score,
      bestScore: this.bestScore,
      level: this.playerLevel,
      shrinesAttuned: this.world.shrines.filter((s) => s.attuned).length,
      totalShrines: this.world.shrines.length,
      enemiesDefeated: this.enemiesDefeated,
      reactionsTriggered: this.reactionsTriggered,
      playTime: Math.round(this.playTime),
      seed: this.world.seed,
      biomeName: this.world.getBiomeNameAt(this.playerX, this.playerY),
      realmName: realmDef.name,
      realmIndex: realmDef.index,
      defeatCause: resolveDefeatCause(victory, this.lastDamageSource),
      canRespawnAtCheckpoint: this.isValleyRealm() && this.activeCheckpoint !== null,
      activeCheckpointName: this.activeCheckpoint?.name ?? null,
    };
    this.setPhase('gameover');
  }

  private spawnProjectile(
    fromPlayer: boolean,
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    damage: number,
    element: ElementType | null,
    charCode: number,
    r: number,
    g: number,
    b: number,
    piercing = false,
    sourceName?: string,
    sourceArchetype?: EnemyArchetype
  ): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) {
        p.active = true;
        p.fromPlayer = fromPlayer;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = life;
        p.maxLife = life;
        p.damage = damage;
        p.element = element;
        p.charCode = charCode;
        p.r = r;
        p.g = g;
        p.b = b;
        p.piercing = piercing;
        p.sourceName = sourceName;
        p.sourceArchetype = sourceArchetype;
        return;
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const isWallBlocked = (tx: number, ty: number) => this.world.isOpaque(tx, ty);

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;

      const prevX = p.x;
      const prevY = p.y;
      const nextX = prevX + p.vx * dt;
      const nextY = prevY + p.vy * dt;
      p.life -= dt;

      // Exact segment wall check so fast projectiles never tunnel through wall corners
      if (
        p.life <= 0 ||
        !hasLineOfSight(prevX, prevY, nextX, nextY, isWallBlocked)
      ) {
        p.active = false;
        continue;
      }
      p.x = nextX;
      p.y = nextY;

      if (p.fromPlayer) {
        for (const enemy of this.enemies) {
          if (enemy.state === 'dying') continue;
          if (
            Math.hypot(enemy.x - p.x, enemy.y - p.y) <= (p.piercing ? 1.65 : 1.3) &&
            hasLineOfSight(p.x, p.y, enemy.x, enemy.y, isWallBlocked)
          ) {
            const d = Math.hypot(p.vx, p.vy) || 1;
            this.applyDamageToEnemy(enemy, p.damage, p.element, p.vx / d, p.vy / d, 4.5, Boolean(p.piercing));
            if (!p.piercing) {
              p.active = false;
              break;
            }
          }
        }
      } else {
        // Enemy projectiles can never bleed damage through a wall even if the player hugs the opposite wall face
        if (
          Math.hypot(this.playerX - p.x, this.playerY - p.y) <= 1.15 &&
          hasLineOfSight(p.x, p.y, this.playerX, this.playerY, isWallBlocked)
        ) {
          if (this.parryActiveTimer > 0) {
            // Perfect Parry reflects enemy projectile straight back at high speed!
            p.fromPlayer = true;
            p.vx = -p.vx * 1.65;
            p.vy = -p.vy * 1.65;
            p.damage = Math.round(p.damage * 2.1);
            p.life = 1.6;
            p.r = 255;
            p.g = 236;
            p.b = 112;
            this.parryActiveTimer = 0;
            this.parryFlash = 1.0;
            this.riposteTimer = 4.0;
            this.playerEnergy = Math.min(this.playerMaxEnergy, this.playerEnergy + 25);
            this.audio.playPerfectParry();
            this.reactionBanner = { text: 'PROJECTILE DEFLECTED!', color: '#fde047', timer: 1.3 };
            continue;
          }
          const d = Math.hypot(p.vx, p.vy) || 1;
          this.damagePlayer(p.damage, p.vx / d, p.vy / d, {
            kind: 'enemy',
            name: p.sourceName ?? 'Spirit Projectile',
            detail: 'Arcane Spirit Volley',
            archetype: p.sourceArchetype,
          });
          p.active = false;
        }
      }
    }
  }

  private updateBushDisturbances(dt: number): void {
    if (!this.isFujiRealm()) return;
    const ptx = Math.floor(this.playerX);
    const pty = Math.floor(this.playerY);
    const touchRadius = 1.24;

    // 1. Part & selectively crush nearby linear ForestBush tiles as the samurai pushes through
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = ptx + dx;
        const ty = pty + dy;
        if (this.world.getTileIfLoaded(tx, ty) !== TileType.ForestBush) continue;
        const cx = tx + 0.5;
        const cy = ty + 0.5;
        const d = Math.hypot(this.playerX - cx, this.playerY - cy);
        if (d > touchRadius) continue;
        const key = bushTileKey(tx, ty);
        let state = this.bushDisturbances.get(key);
        if (!state) {
          state = {
            tx,
            ty,
            openAmount: 0,
            crushed: 0,
            crushBurstPlayed: false,
            biasX: this.playerX < cx ? 1 : -1,
            lastTouchSec: this.elapsedSec,
          };
          this.bushDisturbances.set(key, state);
        }
        const push = Math.max(0, Math.min(1, 1 - d / touchRadius));
        state.openAmount = Math.max(state.openAmount, Math.min(1, push * 1.28));
        state.biasX = Math.max(-1, Math.min(1, (cx - this.playerX) * 1.6));
        state.lastTouchSec = this.elapsedSec;

        // Fragile stalks get crushed flat when stepped through squarely!
        if (d < 0.72 && isBushFragile(tx, ty)) {
          const prevCrushed = state.crushed;
          state.crushed = Math.min(1, state.crushed + dt * 3.8);
          if (!state.crushBurstPlayed && state.crushed >= 0.48 && prevCrushed < 0.48) {
            state.crushBurstPlayed = true;
            const gZ = this.getGroundElevationAt(cx, cy);
            for (let p = 0; p < 5; p++) {
              const ang = (p / 5) * Math.PI * 2 + this.elapsedSec * 3.1;
              const spd = 0.75 + (p % 3) * 0.42;
              this.spawnParticle(
                cx + (p - 2) * 0.08,
                cy,
                Math.cos(ang) * spd,
                Math.sin(ang) * spd,
                0.55 + (p % 2) * 0.2,
                p % 2 === 0 ? 47 : 44, // '/' ','
                72 + (p % 3) * 18,
                148 + (p % 2) * 28,
                68,
                gZ + 0.34,
                1.05 + (p % 2) * 0.4,
                3.4,
                1.6
              );
            }
          }
        }
      }
    }

    // 2. Smoothly spring back uncrushed stalks once the player passes; prune distant crushed records past cap
    for (const [key, state] of this.bushDisturbances) {
      const idleSec = this.elapsedSec - state.lastTouchSec;
      if (idleSec > 0.08) {
        if (state.crushed >= 0.55) {
          // Crushed bushes stay trampled low near the player, and prune far away to prevent unbounded growth
          state.openAmount = Math.max(0.28, state.openAmount - dt * 0.32);
          if (this.bushDisturbances.size > MAX_BUSH_DISTURBANCES) {
            const dx = state.tx - ptx;
            const dy = state.ty - pty;
            if (dx * dx + dy * dy > 42 * 42) {
              this.bushDisturbances.delete(key);
            }
          }
        } else {
          // Resilient linear stalks spring gracefully back upright
          state.openAmount = Math.max(0, state.openAmount - dt * 0.85);
          state.crushed = Math.max(0, state.crushed - dt * 0.14);
          if (state.openAmount <= 0.01 && state.crushed <= 0.01) {
            this.bushDisturbances.delete(key);
          }
        }
      }
    }
    // Hard cap safety net: evict oldest touched entry if still over cap
    if (this.bushDisturbances.size > MAX_BUSH_DISTURBANCES) {
      let oldestKey: number | null = null;
      let oldestTouch = Infinity;
      for (const [key, state] of this.bushDisturbances) {
        if (state.lastTouchSec < oldestTouch) {
          oldestTouch = state.lastTouchSec;
          oldestKey = key;
        }
      }
      if (oldestKey !== null) {
        this.bushDisturbances.delete(oldestKey);
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    charCode: number,
    r: number,
    g: number,
    b: number,
    z = 0.78,
    vz = -0.35,
    gravity = 0,
    drag = 0,
    isGlow = false,
    initialAge = 0
  ): void {
    const idx = this.particleCursor;
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    this.pActive[idx] = 1;
    this.pX[idx] = x;
    this.pY[idx] = y;
    this.pZ[idx] = z;
    this.pVx[idx] = vx;
    this.pVy[idx] = vy;
    this.pVz[idx] = vz;
    this.pGravity[idx] = gravity;
    this.pDrag[idx] = drag;
    this.pAge[idx] = initialAge;
    this.pLife[idx] = life;
    this.pChar[idx] = charCode;
    this.pR[idx] = r;
    this.pG[idx] = g;
    this.pB[idx] = b;
    this.pGlow[idx] = isGlow ? 1 : 0;
  }

  private seedMonumentInteriorGlow(monument: MonumentPoint, count = 18): void {
    for (let i = 0; i < count; i++) {
      const m = sampleMonumentInteriorGlowMote(monument);
      const preAge = Math.random() * m.life * 0.78;
      this.spawnParticle(
        m.x,
        m.y,
        m.vx,
        m.vy,
        m.life,
        m.charCode,
        m.r,
        m.g,
        m.b,
        Math.min(2.05, m.z + m.vz * preAge * 0.45),
        m.vz,
        0,
        0.15,
        true,
        preAge
      );
    }
  }

  private spawnMonumentInteriorGlow(dt: number, centerX: number, centerY: number): void {
    this.monumentGlowTimer += dt;
    if (this.monumentGlowTimer < 0.11) return;
    this.monumentGlowTimer = 0;

    for (let i = 0; i < this.world.monuments.length; i++) {
      const mon = this.world.monuments[i];
      const dist = Math.hypot(mon.x + 0.5 - centerX, mon.y + 0.5 - centerY);
      if (dist > 26) continue;
      const inside = isPointInsideMonumentInterior(centerX, centerY, mon);
      const count = inside ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const m = sampleMonumentInteriorGlowMote(mon);
        this.spawnParticle(
          m.x,
          m.y,
          m.vx,
          m.vy,
          m.life,
          m.charCode,
          m.r,
          m.g,
          m.b,
          m.z,
          m.vz,
          0,
          0.15,
          true
        );
      }
    }
  }

  private updateParticles(dt: number): void {
    const refX = this.phase === 'title' ? this.titleCamX : this.playerX;
    const refY = this.phase === 'title' ? this.titleCamY : this.playerY;
    const inSakuraRange = this.getSakuraProximityAt(refX, refY) > 0.01;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.pActive[i]) continue;
      this.pAge[i] += dt;
      if (this.pAge[i] >= this.pLife[i]) {
        this.pActive[i] = 0;
        this.pGlow[i] = 0;
        continue;
      }
      const drag = this.pDrag[i];
      if (drag > 0) {
        const damp = Math.max(0.1, 1 - drag * dt);
        this.pVx[i] *= damp;
        this.pVy[i] *= damp;
      }
      this.pVz[i] -= this.pGravity[i] * dt;
      this.pX[i] += this.pVx[i] * dt;
      this.pY[i] += this.pVy[i] * dt;
      this.pZ[i] += this.pVz[i] * dt;

      if (this.pGlow[i] === 1) {
        // Gentle floating shimmer drift for sacred monument interior dust motes
        this.pX[i] += Math.sin(this.elapsedSec * 1.35 + i * 1.7) * 0.14 * dt;
        this.pY[i] += Math.cos(this.elapsedSec * 1.15 + i * 2.3) * 0.14 * dt;
        if (this.pZ[i] > 2.15) {
          this.pZ[i] = 2.15;
          this.pVz[i] *= 0.4;
        }
      }

      // Soft ground bounce for falling burst shards & blood droplets
      if (this.pGravity[i] > 0 && this.pZ[i] < 0.05) {
        this.pZ[i] = 0.05;
        this.pVz[i] = Math.abs(this.pVz[i]) * 0.28;
        this.pVx[i] *= 0.65;
        this.pVy[i] *= 0.65;
      }

      // Immediately clear lingering cherry blossom petals when player steps outside sakura tree radius
      if (!inSakuraRange && this.pR[i] === 248 && this.pG[i] === 166 && this.pB[i] === 198) {
        this.pActive[i] = 0;
      }
    }
  }

  private spawnAmbientWeather(dt: number, biome: BiomeId, centerX: number, centerY: number): void {
    if (!this.settings.weatherEffects) return;
    this.ambientPetalTimer += dt;
    if (this.ambientPetalTimer < 0.08) return;
    this.ambientPetalTimer = 0;

    // Cherry blossoms ONLY spawn when player is inside a cherry blossom tree's radius
    if (this.isCherryBlossomRealm() && this.seasonState.current !== 'winter') {
      const nearbySakura = findNearbySakuraTrees(
        centerX,
        centerY,
        (wx, wy) => this.world.getTile(wx, wy),
        SAKURA_BLOSSOM_RADIUS
      );
      if (nearbySakura.length > 0) {
        const tree = nearbySakura[Math.floor(Math.random() * nearbySakura.length)];
        this.spawnParticle(
          tree.x + (Math.random() - 0.5) * 2.8,
          tree.y + (Math.random() - 0.5) * 2.8,
          -0.6 - Math.random() * 0.5,
          0.25 + Math.random() * 0.35,
          2.2 + Math.random() * 1.4,
          Math.random() > 0.5 ? 44 : 42,
          248,
          166,
          198
        );
        return;
      }
    }

    const wx = centerX + (Math.random() - 0.5) * 24;
    const wy = centerY + (Math.random() - 0.5) * 24;

    if (biome === 1) {
      this.spawnParticle(
        wx,
        wy,
        (Math.random() - 0.5) * 0.8,
        (Math.random() - 0.5) * 0.8,
        3.0,
        46,
        158,
        238,
        168
      );
    } else if (biome === 4) {
      this.spawnParticle(
        wx,
        wy,
        (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 1.2,
        2.4,
        94,
        255,
        128,
        74
      );
    } else if (biome === 2) {
      this.spawnParticle(wx, wy, -0.5, 0.2, 2.6, 46, 162, 218, 240);
    }
  }

  private renderFrame(): void {
    if (!this.ctx) return;
    this.ctx.setTransform(this.canvasDpr, 0, 0, this.canvasDpr, 0, 0);

    const camX = this.phase === 'title' ? this.titleCamX : this.playerX;
    const camY = this.phase === 'title' ? this.titleCamY : this.playerY;
    const camAngle = this.phase === 'title' ? this.titleCamAngle : this.playerAngle;

    const lightRange = this.isAlpineRealm() && this.viewMode === 'first-person' ? 14 : 24;
    this.visibleLightsScratch.length = 0;
    this.world.collectVisibleLights(
      camX - lightRange,
      camY - lightRange,
      camX + lightRange,
      camY + lightRange,
      this.visibleLightsScratch
    );

    // Subtle breathing sacred light emission inside nearby monument interiors (contrasts with darker outdoors)
    for (let mi = 0; mi < this.world.monuments.length; mi++) {
      const mon = this.world.monuments[mi];
      if (Math.hypot(mon.x + 0.5 - camX, mon.y + 0.5 - camY) > 28) continue;
      const monLights = buildMonumentInteriorGlowLights(mon, this.elapsedSec);
      for (let li = 0; li < monLights.length; li++) {
        this.visibleLightsScratch.push(monLights[li]);
      }
    }

    if (this.phase !== 'title') {
      const stCfg = STANCES[this.stance];
      this.visibleLightsScratch.push({
        x: this.playerX,
        y: this.playerY,
        radius: 12,
        r: Math.round(stCfg.glowRgb[0] * 0.4 + 255 * 0.6),
        g: Math.round(stCfg.glowRgb[1] * 0.4 + 225 * 0.6),
        b: Math.round(stCfg.glowRgb[2] * 0.4 + 185 * 0.6),
        intensity: 0.95,
      });
    }

    const headBob =
      this.phase === 'playing' ? Math.sin(this.walkDistance * 2.5) * 0.014 : 0;
    const slashProg =
      this.slashAnimAge > 0 ? 1 - this.slashAnimAge / Math.max(0.01, this.slashAnimDuration) : 0;

    const inWater = this.phase !== 'title' && this.world.isWaterAt(this.playerX, this.playerY);
    const crocOverlayProg =
      this.crocLeapOverlayTimer > 0
        ? 1 - this.crocLeapOverlayTimer / this.crocLeapOverlayDuration
        : 0;

    // GPU-composited decaying camera shake
    const shakeMag = this.cameraTrauma * this.cameraTrauma * 9;
    if (this.canvas) {
      if (shakeMag > 0.25) {
        const sx = Math.round((Math.random() * 2 - 1) * shakeMag);
        const sy = Math.round((Math.random() * 2 - 1) * shakeMag);
        this.canvas.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
      } else if (this.canvas.style.transform) {
        this.canvas.style.transform = '';
      }
    }

    const playerGroundZ = this.getGroundElevationAt(this.playerX, this.playerY);
    const sakuraProximity = this.settings.weatherEffects
      ? this.getSakuraProximityAt(camX, camY)
      : 0;
    const guidewayTarget =
      this.settings.showGuideway !== false && this.phase === 'playing' && !this.isMazeRealm()
        ? resolveActiveObjective({
            realmId: this.world.realmId,
            playerX: this.playerX,
            playerY: this.playerY,
            playerAngle: this.playerAngle,
            shrines: this.world.shrines,
            relicAltars: this.world.relicAltars,
            portals: this.world.portals,
            portalsOpen: this.isPortalsOpenNow(),
            realmKills: this.campaign.realmStats[this.world.realmId]?.kills ?? 0,
            secretCaveUnlocked: this.secretCaveUnlocked,
            secretCave: this.world.secretCave,
            wildlife: this.wildlife,
            birdFollowSec: this.birdFollowSec,
          }).nearestTarget
        : null;

    if (this.viewMode === 'isometric' && this.phase !== 'title') {
      const isoView = {
        camX: this.playerX,
        camY: this.playerY,
        camZ: this.isoCamZ,
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        playerGroundZ,
        playerAngle: this.playerAngle,
        walkDistance: this.walkDistance,
        timeOfDay: this.timeOfDay,
        elapsedSec: this.elapsedSec,
        stance: this.stance,
        slashProgress: slashProg,
        slashComboStep: this.comboStep,
        skillFlash: this.skillFlash,
        burstFlash: this.burstFlash,
        playerHitFlash: this.playerHitFlash,
        showHero: true,
        equippedSword: this.armory.equippedSword,
        shieldActive: this.armory.shieldUnlocked && this.armory.shieldActive,
        shieldBlockFlash: this.shieldBlockFlash,
        parryActive: this.parryActiveTimer > 0,
        parryFlash: this.parryFlash,
        riposteReady: this.riposteTimer > 0,
        cycloneFlash: this.cycloneFlash,
        plungeFlash: this.plungeFlash,
        dashTimer: this.dashTimer,
        weather: this.settings.weatherEffects ? this.weatherState.current : ('clear' as WeatherType),
        weatherIntensity: this.settings.weatherEffects ? this.weatherState.intensity : 0,
        lightningFlash: this.settings.weatherEffects ? this.weatherState.lightningFlash : 0,
        season: this.seasonState.current,
        snowBuildup: this.settings.weatherEffects ? this.seasonState.snowBuildup : 0,
        canyonRainFill: this.isValleyRealm() ? this.canyonRainFill : 0,
        waterRipples: this.waterRipples,
        cactusSpikeFlash: this.cactusSpikeFlash,
        submerged: this.isPlayerSubmerged,
        oxygenRatio: this.playerOxygen / this.playerMaxOxygen,
        secretCaveUnlocked: this.secretCaveUnlocked,
        sakuraProximity,
        portalsOpen: this.isPortalsOpenNow(),
        valleyDeath: this.valleyDeath,
        summitViewpoint: this.summitViewpointActive,
        bushDisturbances: this.isFujiRealm() ? this.bushDisturbances : undefined,
        isoYaw: this.isoYaw,
        isoYawRad: this.isoYawRad,
        isoRotating: this.isoYawRingFade,
        viewTransitionFlash: this.viewTransitionFlash,
        flashbangScreenFlash: this.flashbangScreenFlash,
        flashbangRevealTimer: this.flashbangRevealTimer,
        guidewayTarget,
      };

      // Pass 1: Luminance-mapped Sobel ASCII isometric environment sorted back-to-front
      this.isoRenderer.renderAsciiEnvironment(
        this.terminal,
        this.world,
        isoView,
        this.visibleLightsScratch,
        this.battleDecals
      );
      this.terminal.flushToCanvas(
        this.ctx,
        this.canvasW,
        this.canvasH,
        0,
        0,
        this.dirtyScratch
      );

      // Pass 2: Selective crisp high-detail Canvas2D foreground hero, weapons, projectiles, burst particles & wall occlusion
      this.isoRenderer.renderCrispForegroundHybrid(
        this.ctx,
        this.canvasW,
        this.canvasH,
        this.terminal,
        this.world,
        isoView,
        this.enemies,
        this.projectiles,
        this.crocodiles,
        this.battleDecals,
        {
          active: this.pActive,
          x: this.pX,
          y: this.pY,
          z: this.pZ,
          age: this.pAge,
          life: this.pLife,
          char: this.pChar,
          r: this.pR,
          g: this.pG,
          b: this.pB,
          glow: this.pGlow,
          count: MAX_PARTICLES,
        },
        this.wildlife
      );
    } else {
      const zLift = Math.max(0, this.playerZ - playerGroundZ) * 0.14;
      const climbLift = this.isAlpineRealm() ? Math.min(0.16, playerGroundZ * 0.042) : 0;
      const plungeLift =
        this.plungeAirTimer > 0 ? Math.sin((this.plungeAirTimer / 0.30) * Math.PI) * 0.14 : 0;

      this.raycaster.render(
        this.terminal,
        this.world,
        {
          camX,
          camY,
          camAngle,
          headBobOffset: headBob,
          timeOfDay: this.timeOfDay,
          elapsedSec: this.elapsedSec,
          stance: this.stance,
          slashProgress: slashProg,
          slashComboStep: this.comboStep,
          skillFlash: this.skillFlash,
          burstFlash: this.burstFlash,
          playerHitFlash: this.playerHitFlash,
          showKatana: this.phase !== 'title' && !this.summitViewpointActive,
          lightingFast: this.settings.lightingQuality === 'fast',
          inWater,
          crocLeapOverlayProgress: crocOverlayProg,
          weather: this.settings.weatherEffects ? this.weatherState.current : 'clear',
          weatherIntensity: this.settings.weatherEffects ? this.weatherState.intensity : 0,
          lightningFlash: this.settings.weatherEffects ? this.weatherState.lightningFlash : 0,
          season: this.seasonState.current,
          snowBuildup: this.settings.weatherEffects ? this.seasonState.snowBuildup : 0,
          sakuraProximity,
          equippedSword: this.armory.equippedSword,
          shieldActive: this.armory.shieldUnlocked && this.armory.shieldActive,
          shieldBlockFlash: this.shieldBlockFlash,
          portalWarpFlash: this.portalWarpFlash,
          hitSparkTimer: this.hitSparkTimer,
          parryActive: this.parryActiveTimer > 0,
          parryFlash: this.parryFlash,
          riposteReady: this.riposteTimer > 0,
          cycloneFlash: this.cycloneFlash,
          plungeFlash: this.plungeFlash,
          verticalLiftOffset: this.isHeightfieldRealm() ? plungeLift : Math.max(plungeLift, zLift) + climbLift,
          playerElevationZ: this.valleyDeath ? this.valleyDeath.currentZ : this.playerZ,
          canyonRainFill: this.isValleyRealm() ? this.canyonRainFill : 0,
          waterRipples: this.waterRipples,
          cactusSpikeFlash: this.cactusSpikeFlash,
          submerged: this.isPlayerSubmerged,
          submergedWaterZ: this.submergedWaterZ ?? undefined,
          oxygenRatio: this.playerOxygen / this.playerMaxOxygen,
          secretCaveUnlocked: this.secretCaveUnlocked,
          unlockedRealms: this.campaign.unlockedRealms,
          portalsOpen: this.isPortalsOpenNow(),
          valleyDeath: this.valleyDeath,
          summitViewpoint: this.summitViewpointActive,
          bushDisturbances: this.isFujiRealm() ? this.bushDisturbances : undefined,
          flashbangScreenFlash: this.flashbangScreenFlash,
          flashbangRevealTimer: this.flashbangRevealTimer,
          guidewayTarget,
        },
        this.visibleLightsScratch,
        this.phase === 'title' ? [] : this.enemies,
        this.projectiles,
        this.pActive,
        this.pX,
        this.pY,
        this.pAge,
        this.pLife,
        this.pChar,
        this.pR,
        this.pG,
        this.pB,
        MAX_PARTICLES,
        this.phase === 'title' ? [] : this.crocodiles,
        this.pZ,
        this.battleDecals,
        this.pGlow,
        this.phase === 'title' ? [] : this.wildlife
      );

      this.terminal.flushToCanvas(
        this.ctx,
        this.canvasW,
        this.canvasH,
        0,
        0,
        this.dirtyScratch
      );

      if (
        guidewayTarget &&
        this.phase !== 'title' &&
        !this.valleyDeath &&
        !this.summitViewpointActive
      ) {
        this.raycaster.renderGuidewayOverlay3D(
          this.ctx,
          this.canvasW,
          this.canvasH,
          this.world,
          this.elapsedSec,
          guidewayTarget
        );
      }

      if (this.viewTransitionFlash > 0.01) {
        this.ctx.save();
        this.ctx.fillStyle = `rgba(229, 200, 150, ${(this.viewTransitionFlash * 0.14).toFixed(3)})`;
        this.ctx.fillRect(0, 0, this.canvasW, this.canvasH);
        this.ctx.restore();
      }
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const { biome } = this.world.getBiomeAndVariant(this.playerX, this.playerY);
    const nearest = this.world.getNearestUnattunedShrine(this.playerX, this.playerY);
    const t = ((this.timeOfDay % 1) + 1) % 1;
    let timeOfDayLabel = 'Moonlight';
    if (t >= 0.23 && t < 0.38) timeOfDayLabel = 'Dawn';
    else if (t >= 0.38 && t < 0.66) timeOfDayLabel = 'Daylight';
    else if (t >= 0.66 && t < 0.82) timeOfDayLabel = 'Twilight';

    const compassDeg = angleToCompassDegrees(this.playerAngle);
    const compassCard = compassDegreesToCardinal(compassDeg);
    const shrineBearings = computeShrineBearings(
      this.playerX,
      this.playerY,
      this.playerAngle,
      this.world.shrines
    );
    if (this.isCanyonRealm() && this.world.secretCave && this.secretCaveUnlocked) {
      const worldAngle = Math.atan2(
        this.world.secretCave.y + 0.5 - this.playerY,
        this.world.secretCave.x + 0.5 - this.playerX
      );
      let rel = (worldAngle - this.playerAngle) % (Math.PI * 2);
      if (rel >= Math.PI) rel -= Math.PI * 2;
      if (rel < -Math.PI) rel += Math.PI * 2;
      shrineBearings.push({
        id: 999,
        label: 'C',
        attuned: false,
        relativeAngle: rel,
        dist: Math.round(
          Math.hypot(
            this.world.secretCave.x + 0.5 - this.playerX,
            this.world.secretCave.y + 0.5 - this.playerY
          )
        ),
      });
    }
    if (this.isFujiRealm()) {
      FUJI_SACRED_TREE_SHRINES.forEach((st, idx) => {
        const worldAngle = Math.atan2(st.y + 0.5 - this.playerY, st.x + 0.5 - this.playerX);
        let rel = (worldAngle - this.playerAngle) % (Math.PI * 2);
        if (rel >= Math.PI) rel -= Math.PI * 2;
        if (rel < -Math.PI) rel += Math.PI * 2;
        shrineBearings.push({
          id: 901 + idx,
          label: 'S',
          attuned: this.sacredTreesVisited.has(st.id),
          relativeAngle: rel,
          dist: Math.round(Math.hypot(st.x + 0.5 - this.playerX, st.y + 0.5 - this.playerY)),
        });
      });
    }
    const guidingBird = this.isCanyonRealm()
      ? (this.wildlife.find((w) => w.kind === 'giant-bird' && (w.state === 'guide' || w.id === 3)) ?? null)
      : null;
    const minimap =
      this.phase === 'playing' && !this.isMazeRealm()
        ? sampleMinimapSnapshot(
            this.playerX,
            this.playerY,
            this.playerAngle,
            (wx, wy) =>
              this.isHeightfieldRealm() && this.viewMode === 'first-person'
                ? (this.world.getTileIfLoaded(wx, wy) ??
                  (this.isSanctuaryRealm() || this.isFujiRealm()
                    ? TileType.Grass
                    : this.isCanyonRealm()
                      ? TileType.RedRockSlope
                      : TileType.SnowSlope))
                : this.world.getTile(wx, wy),
            this.world.shrines,
            this.enemies,
            this.crocodiles,
            this.isPortalsOpenNow() ? this.world.portals : [],
            this.world.relicAltars,
            this.world.monuments,
            this.isCanyonRealm() && this.secretCaveUnlocked ? this.world.secretCave : null,
            guidingBird,
            this.isFujiRealm() ? FUJI_SACRED_TREE_SHRINES : []
          )
        : null;

    const weatherMods = getWeatherModifiers(
      this.weatherState.current,
      this.weatherState.intensity,
      this.weatherState.lightningFlash
    );
    const seasonCfg = getSeasonConfig(this.seasonState.current);
    const speedImpact = computeMovementSpeedMultiplier(
      this.seasonState.current,
      this.settings.weatherEffects ? this.weatherState.current : 'clear',
      this.settings.weatherEffects ? this.weatherState.intensity : 0,
      this.settings.weatherEffects ? this.seasonState.snowBuildup : 0
    );
    const realmDef = REALMS[this.world.realmId];
    const realmStats = this.campaign.realmStats[this.world.realmId] ?? {
      shrines: 0,
      kills: 0,
      questClaimed: false,
    };
    if (this.cachedQuestRealmId !== this.world.realmId) {
      this.cachedQuestRealmId = this.world.realmId;
      this.cachedRealmQuestIds = HIDDEN_QUESTS.filter((q) => q.realm === this.world.realmId).map((q) => q.id);
    }
    const realmQuestIds = this.cachedRealmQuestIds;
    let realmQuestClaimed = false;
    for (let i = 0; i < realmQuestIds.length; i++) {
      if (this.armory.completedQuests.includes(realmQuestIds[i])) {
        realmQuestClaimed = true;
        break;
      }
    }
    let shrinesAttunedCount = 0;
    for (let i = 0; i < this.world.shrines.length; i++) {
      if (this.world.shrines[i].attuned) shrinesAttunedCount++;
    }
    let monumentsDiscoveredCount = 0;
    for (let i = 0; i < this.world.monuments.length; i++) {
      if (this.world.monuments[i].discovered) monumentsDiscoveredCount++;
    }
    let wildlifeSpottedCount = 0;
    for (let i = 0; i < this.wildlife.length; i++) {
      if (this.wildlife[i].discovered) wildlifeSpottedCount++;
    }

    return {
      phase: this.phase,
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      trailHp: Math.round(this.playerTrailHp),
      stamina: Math.round(this.playerStamina),
      maxStamina: this.playerMaxStamina,
      energy: Math.round(this.playerEnergy),
      maxEnergy: this.playerMaxEnergy,
      level: this.playerLevel,
      xp: this.playerXp,
      xpToNext: this.playerXpToNext,
      stance: this.stance,
      skillCooldown: Number(this.skillCooldown.toFixed(1)),
      skillMaxCooldown: this.skillMaxCooldown,
      comboCount: this.comboStep,
      score: this.score,
      bestScore: this.bestScore,
      realmId: this.world.realmId,
      realmName: realmDef.name,
      realmIndex: realmDef.index,
      totalRealms: REALM_ORDER.length,
      unlockedRealms: [...this.campaign.unlockedRealms],
      completedRealms: [...this.campaign.completedRealms],
      realmKills: realmStats.kills,
      realmRequiredKills: realmDef.requiredKills,
      realmRequiredShrines: realmDef.requiredShrines,
      realmQuestClaimed,
      weather: this.weatherState.current,
      weatherLabel: weatherMods.label,
      season: this.seasonState.current,
      seasonLabel: seasonCfg.shortLabel,
      seasonAccentHex: seasonCfg.accentHex,
      snowBuildup: Number(this.seasonState.snowBuildup.toFixed(2)),
      moveSpeedMultiplier: speedImpact.multiplier,
      footingLabel: speedImpact.label,
      equippedSword: this.armory.equippedSword,
      unlockedSwords: [...this.armory.unlockedSwords],
      shieldUnlocked: this.armory.shieldUnlocked,
      shieldActive: this.armory.shieldActive,
      completedQuests: [...this.armory.completedQuests],
      armoryOpen: this.armoryOpen,
      parryCooldown: Number(this.parryCooldown.toFixed(1)),
      parryActive: this.parryActiveTimer > 0,
      riposteReady: this.riposteTimer > 0,
      cycloneCooldown: Number(this.cycloneCooldown.toFixed(1)),
      bladeWaveCooldown: Number(this.bladeWaveCooldown.toFixed(1)),
      plungeCooldown: Number(this.plungeCooldown.toFixed(1)),
      biome,
      biomeName: realmDef.biomeNames[biome] ?? BIOME_NAMES[biome],
      timeOfDayLabel,
      playerX: Math.floor(this.playerX),
      playerY: Math.floor(this.playerY),
      playerZ: Number(this.playerZ.toFixed(2)),
      playerAngle: this.playerAngle,
      viewMode: this.viewMode,
      compassDegrees: Math.round(compassDeg),
      compassCardinal: compassCard,
      shrineBearings,
      minimap,
      shrinesAttuned: shrinesAttunedCount,
      totalShrines: this.world.shrines.length,
      monumentsDiscovered: monumentsDiscoveredCount,
      totalMonuments: this.world.monuments.length,
      activeMonument: (() => {
        const m = this.activeMonumentId
          ? this.world.monuments.find((item) => item.id === this.activeMonumentId) ?? null
          : null;
        if (!m) return null;
        return {
          id: m.id,
          name: m.name,
          localName: m.localName,
          country: m.country,
          cityTag: m.cityTag,
          tagline: m.tagline,
          touristFact: m.touristFact,
          inspected: this.inspectedMonumentId === m.id,
          isInsideInterior: isPointInsideMonumentInterior(this.playerX, this.playerY, m),
          inPeaceSanctuary: this.world.isInMonumentSanctuary(this.playerX, this.playerY),
        };
      })(),
      nearestShrineDir: nearest.dir,
      nearestShrineDist: nearest.dist,
      interactPrompt: this.interactPrompt,
      reactionBanner: this.reactionBanner
        ? { text: this.reactionBanner.text, color: this.reactionBanner.color }
        : null,
      fps: Math.round(this.fpsSmoothed),
      loadedChunks: this.world.getLoadedChunkCount(),
      totalWorldTiles: TOTAL_WORLD_TILES,
      muted: this.settings.muted,
      worldMapOpen: this.worldMapOpen,
      isoOrbitLocked: this.isoYawLocked,
      outcome: this.outcome,
      activeCheckpointName: this.activeCheckpoint?.name ?? null,
      wildlifeSpotted: wildlifeSpottedCount,
      totalWildlife: this.wildlife.length,
      oxygen: Math.round(this.playerOxygen),
      maxOxygen: this.playerMaxOxygen,
      submerged: this.isPlayerSubmerged,
      cactusSpikeFlash: Number(this.cactusSpikeFlash.toFixed(2)),
      canyonRainFill: Number(this.canyonRainFill.toFixed(2)),
      birdFollowSec: Math.floor(this.birdFollowSec),
      birdFollowTargetSec: CANYON_BIRD_FOLLOW_TARGET_SEC,
      birdFollowingActive: this.birdFollowingActive,
      secretCaveUnlocked: this.secretCaveUnlocked,
      secretRealmUnlocked: this.campaign.unlockedRealms.includes('emerald-sanctuary'),
      unlockedSkills: [...this.unlockedSkills],
      portalsOpen: this.isPortalsOpenNow(),
      ...resolveActiveObjective({
        realmId: this.world.realmId,
        playerX: this.playerX,
        playerY: this.playerY,
        playerAngle: this.playerAngle,
        shrines: this.world.shrines,
        relicAltars: this.world.relicAltars,
        portals: this.world.portals,
        portalsOpen: this.isPortalsOpenNow(),
        realmKills: realmStats.kills,
        secretCaveUnlocked: this.secretCaveUnlocked,
        secretCave: this.world.secretCave,
        wildlife: this.wildlife,
        birdFollowSec: this.birdFollowSec,
      }),
      fujiZone: this.isFujiRealm() ? getFujiAltitudeAtmosphere(this.playerZ).zone : undefined,
      fujiStoreys: this.isFujiRealm() ? getFujiAltitudeAtmosphere(this.playerZ).storeys : undefined,
      fujiStations: this.isFujiRealm()
        ? FUJI_STATION_PADS.map((pad) => ({
            id: pad.id,
            name: pad.name,
            storeys: Math.max(0, Math.min(100, Math.round(pad.z))),
            unlocked:
              pad.id === 0 ||
              this.fujiAttunedStations.has(pad.id) ||
              this.world.shrines.some((s) => s.id === pad.id && s.attuned),
          }))
        : undefined,
      fujiWildlifeBonusClaimed: this.fujiWildlifeBonusClaimed,
      summitViewpointActive: this.isFujiRealm() && this.summitViewpointActive,
      mazeActive: this.isMazeRealm(),
      flashbangCharges: this.flashbangCharges,
      maxFlashbangCharges: MAX_FLASHBANG_CHARGES,
      flashbangCooldown: Number(this.flashbangCooldown.toFixed(1)),
      flashbangScreenFlash: Number(this.flashbangScreenFlash.toFixed(2)),
      flashbangRevealTimer: Number(this.flashbangRevealTimer.toFixed(1)),
      wardenDangerLevel: Number(this.wardenDangerLevel.toFixed(2)),
      mazeCompleted: this.mazeCompleted,
      soundscape: this.settings.soundscape,
      soundscapeLabel: (() => {
        if (this.settings.soundscape === 'off') return 'Nature Only';
        const resolved = resolveJapaneseSoundscape(
          this.settings.soundscape,
          this.world.realmId,
          biome
        );
        return resolved ? JAPANESE_SOUNDSCAPES[resolved].label : 'Nature Only';
      })(),
    };
  }

  public getPerfMetrics(): PerfMetricsSnapshot {
    let activeParticles = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.pActive[i]) activeParticles++;
    }
    let activeProjectiles = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      if (this.projectiles[i].active) activeProjectiles++;
    }
    const perfWithMem =
      typeof performance !== 'undefined'
        ? (performance as Performance & {
            memory?: { usedJSHeapSize: number; totalJSHeapSize: number };
          })
        : null;
    const mem = perfWithMem?.memory;
    return {
      fps: Math.round(this.fpsSmoothed),
      frameMs: Number(this.frameMsSmoothed.toFixed(1)),
      simMs: Number(this.simMsSmoothed.toFixed(2)),
      renderMs: Number(this.renderMsSmoothed.toFixed(1)),
      enemies: this.enemies.length,
      crocodiles: this.crocodiles.length,
      wildlife: this.wildlife.length,
      particles: activeParticles,
      maxParticles: MAX_PARTICLES,
      projectiles: activeProjectiles,
      maxProjectiles: MAX_PROJECTILES,
      ripples: this.waterRipples.length,
      groundDecals: this.battleDecals.groundDecals.length,
      wallDecals: this.battleDecals.wallDecals.length,
      burstRings: this.battleDecals.burstRings.length,
      bushDisturbances: this.bushDisturbances.size,
      loadedChunks: this.world.getLoadedChunkCount(),
      viewMode: this.viewMode,
      heapUsedMb: mem ? Number((mem.usedJSHeapSize / 1048576).toFixed(1)) : null,
      heapTotalMb: mem ? Number((mem.totalJSHeapSize / 1048576).toFixed(1)) : null,
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  public static getBiomeForSeed(seed: number, x: number, y: number): BiomeId {
    const temp = new ProceduralWorld(seed);
    return temp.computeBiomeAt(x, y);
  }
}

export { hash2D };
