import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { BestiaryLoreModal } from './components/BestiaryLoreModal';
import { ControlsGuideModal } from './components/ControlsGuideModal';
import { buildRealmGuidePlan } from './engine/guideway';
import { GameOverModal } from './components/GameOverModal';
import { HudLayoutEditor } from './components/HudLayoutEditor';
import { HudOverlay } from './components/HudOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { PerfOverlay } from './components/PerfOverlay';
import { RotateDeviceOverlay } from './components/RotateDeviceOverlay';
import { TitleOverlay } from './components/TitleOverlay';
import { TouchControllerOverlay } from './components/TouchControllerOverlay';
import { WorldMapModal } from './components/WorldMapModal';
import { ZenMapsModal } from './components/ZenMapsModal';
import { BESTIARY_ORDER, countUnlockedLegends } from './engine/compendium';
import { SamuraiGameEngine } from './engine/gameEngine';
import { HudLayoutConfig } from './engine/hudLayout';
import { runGamePreloadWarmup, WARMUP_STAGE_LABELS } from './engine/preloadWarmup';
import { RealmId, SwordId } from './engine/realms';
import {
  deleteSlot,
  listSaveSlots,
  loadBestScore,
  loadSettings,
  parseSaveImport,
  serializeSaveExport,
} from './engine/storage';
import {
  ElementType,
  GameSettings,
  HudSnapshot,
  SaveSlotSummary,
} from './engine/types';
import { TOTAL_WORLD_TILES } from './engine/world';
import { nudgeIosAddressBar, useFullscreen } from './hooks/useFullscreen';
import {
  resolveTouchControlsEnabled,
  useViewportDevice,
} from './hooks/useViewportDevice';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  hp: 120,
  maxHp: 120,
  trailHp: 120,
  stamina: 100,
  maxStamina: 100,
  energy: 35,
  maxEnergy: 100,
  level: 1,
  xp: 0,
  xpToNext: 70,
  stance: 'kaze',
  skillCooldown: 0,
  skillMaxCooldown: 4.5,
  comboCount: 0,
  score: 0,
  bestScore: loadBestScore(),
  realmId: 'sakura-edo',
  realmName: 'Sakura Edo Valley',
  realmIndex: 1,
  totalRealms: 12,
  unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon', 'fuji-forest', 'kuroi-labyrinth'],
  completedRealms: [],
  realmKills: 0,
  realmRequiredKills: 4,
  realmRequiredShrines: 5,
  realmQuestClaimed: false,
  weather: 'clear',
  weatherLabel: 'Clear',
  season: 'spring',
  seasonLabel: 'Spring',
  seasonAccentHex: '#f9a8d4',
  snowBuildup: 0,
  moveSpeedMultiplier: 1.06,
  footingLabel: 'Spring Breeze (+6%)',
  equippedSword: 'iron',
  unlockedSwords: ['iron'],
  shieldUnlocked: false,
  shieldActive: false,
  completedQuests: [],
  armoryOpen: false,
  parryCooldown: 0,
  parryActive: false,
  riposteReady: false,
  cycloneCooldown: 0,
  bladeWaveCooldown: 0,
  plungeCooldown: 0,
  biome: 0,
  biomeName: 'Sakura Vale',
  timeOfDayLabel: 'Twilight',
  playerX: 128,
  playerY: 128,
  playerZ: 0,
  playerAngle: -0.22,
  viewMode: 'first-person',
  compassDegrees: 77,
  compassCardinal: 'E',
  shrineBearings: [],
  minimap: null,
  shrinesAttuned: 0,
  totalShrines: 5,
  monumentsDiscovered: 0,
  totalMonuments: 2,
  activeMonument: null,
  nearestShrineDir: 'E',
  nearestShrineDist: 24,
  interactPrompt: null,
  reactionBanner: null,
  fps: 60,
  loadedChunks: 25,
  totalWorldTiles: TOTAL_WORLD_TILES,
  muted: false,
  worldMapOpen: false,
  outcome: null,
  oxygen: 100,
  maxOxygen: 100,
  submerged: false,
  cactusSpikeFlash: 0,
  canyonRainFill: 0,
  birdFollowSec: 0,
  birdFollowTargetSec: 135,
  birdFollowingActive: false,
  secretCaveUnlocked: false,
  secretRealmUnlocked: false,
  unlockedSkills: ['skill', 'stances-burst', 'blade-wave', 'cyclone', 'sky-plunge'],
  portalsOpen: false,
  objectiveText: 'Claim Ember of Kagutsuchi (20m NE) to open Portals',
  nearestTarget: null,
  mazeActive: false,
  flashbangCharges: 0,
  maxFlashbangCharges: 5,
  flashbangCooldown: 0,
  flashbangScreenFlash: 0,
  flashbangRevealTimer: 0,
  wardenDangerLevel: 0,
  mazeCompleted: false,
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SamuraiGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);
  const [zenMapsOpen, setZenMapsOpen] = useState(false);
  const [bestiaryOpen, setBestiaryOpen] = useState(false);
  const [bestiaryDirectFromPlay, setBestiaryDirectFromPlay] = useState(false);
  const [controlsGuideMode, setControlsGuideMode] = useState<'launch' | 'reference' | null>(null);
  const [artsDrawerOpen, setArtsDrawerOpen] = useState(false);
  const [guidewayPanelOpen, setGuidewayPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerHeight > 500 : true
  );
  const [perfOpen, setPerfOpen] = useState(false);
  const [layoutEditorOpen, setLayoutEditorOpen] = useState(false);
  const [draftHudLayout, setDraftHudLayout] = useState<HudLayoutConfig>({});
  const [loadingState, setLoadingState] = useState<{
    active: boolean;
    started: boolean;
    progress: number;
    stage: string;
    ready: boolean;
  }>({
    active: true,
    started: false,
    progress: 0,
    stage: WARMUP_STAGE_LABELS[0],
    ready: false,
  });
  const [engineMounted, setEngineMounted] = useState(false);
  const [iosFullscreenTipOpen, setIosFullscreenTipOpen] = useState(false);
  const warmupStartedRef = useRef(false);

  useEffect(() => {
    if (hud.phase === 'gameover') {
      setBestiaryOpen(false);
      setBestiaryDirectFromPlay(false);
      setControlsGuideMode(null);
      setArtsDrawerOpen(false);
    } else if (hud.phase === 'paused') {
      setBestiaryDirectFromPlay(false);
      setControlsGuideMode((prev) => (prev === 'launch' ? null : prev));
    } else if (hud.phase === 'title') {
      setArtsDrawerOpen(false);
    }
  }, [hud.phase]);

  // Toggle Samurai Arts Drawer with [X] during active play
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'F3') {
        e.preventDefault();
        if (!e.repeat) setPerfOpen((prev) => !prev);
        return;
      }
      if (
        e.code === 'KeyX' &&
        hud.phase === 'playing' &&
        !hud.worldMapOpen &&
        !hud.armoryOpen &&
        controlsGuideMode === null &&
        !bestiaryOpen
      ) {
        e.preventDefault();
        setArtsDrawerOpen((prev) => !prev);
      } else if (
        e.code === 'KeyH' &&
        hud.phase === 'playing' &&
        !hud.worldMapOpen &&
        !hud.armoryOpen &&
        controlsGuideMode === null &&
        !bestiaryOpen
      ) {
        e.preventDefault();
        setGuidewayPanelOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, hud.worldMapOpen, hud.armoryOpen, controlsGuideMode, bestiaryOpen]);

  const handleGetPerfMetrics = useCallback(
    () => engineRef.current?.getPerfMetrics() ?? null,
    []
  );

  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() =>
    listSaveSlots(SamuraiGameEngine.getBiomeForSeed)
  );

  const device = useViewportDevice();
  const isMobileOrTablet = device.isMobileOrTablet;
  const touchControlsActive = resolveTouchControlsEnabled(settings.touchControls, device);

  const refreshSlots = useCallback(() => {
    setSaveSlots(listSaveSlots(SamuraiGameEngine.getBiomeForSeed));
  }, []);

  // Latest-state refs for popstate and fullscreenchange handlers
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const controlsGuideModeRef = useRef(controlsGuideMode);
  controlsGuideModeRef.current = controlsGuideMode;
  const bestiaryOpenRef = useRef(bestiaryOpen);
  bestiaryOpenRef.current = bestiaryOpen;
  const bestiaryDirectFromPlayRef = useRef(bestiaryDirectFromPlay);
  bestiaryDirectFromPlayRef.current = bestiaryDirectFromPlay;
  const layoutEditorOpenRef = useRef(layoutEditorOpen);
  layoutEditorOpenRef.current = layoutEditorOpen;
  const titleSettingsOpenRef = useRef(titleSettingsOpen);
  titleSettingsOpenRef.current = titleSettingsOpen;
  const zenMapsOpenRef = useRef(zenMapsOpen);
  zenMapsOpenRef.current = zenMapsOpen;
  const pausedByBackOrFsRef = useRef(false);
  const historyGuardPushedRef = useRef(false);

  const handleUnexpectedFullscreenExit = useCallback(() => {
    if (hudRef.current.phase === 'playing') {
      pausedByBackOrFsRef.current = true;
      refreshSlots();
      engineRef.current?.pauseGame();
    }
  }, [refreshSlots]);

  const fullscreen = useFullscreen({
    onUnexpectedExit: handleUnexpectedFullscreenExit,
  });

  const maybeEnterMobileFullscreen = useCallback(() => {
    if (!isMobileOrTablet || fullscreen.isStandalone) return;
    if (fullscreen.isSupported) {
      if (!fullscreen.isFullscreen) {
        void fullscreen.enterFullscreen(device.isPhone);
      }
    } else if (fullscreen.isIosDevice) {
      // iPhone Safari does not implement the HTML Fullscreen API for non-video elements
      nudgeIosAddressBar();
      setIosFullscreenTipOpen(true);
    }
  }, [isMobileOrTablet, fullscreen, device.isPhone]);

  const handleToggleFullscreen = useCallback(() => {
    pausedByBackOrFsRef.current = false;
    if (!fullscreen.isSupported && fullscreen.isIosDevice && !fullscreen.isStandalone) {
      nudgeIosAddressBar();
      setIosFullscreenTipOpen((prev) => !prev);
      return;
    }
    void fullscreen.toggleFullscreen(device.isPhone);
  }, [fullscreen, device.isPhone]);

  // Keep a single browser-history sentinel while actively playing so hitting Back pauses instead of leaving the page
  useEffect(() => {
    if (hud.phase === 'playing' && !historyGuardPushedRef.current) {
      try {
        window.history.pushState({ kazeNoKenGuard: 'playing' }, '');
        historyGuardPushedRef.current = true;
      } catch {
        // Ignore restricted history API contexts
      }
    }
  }, [hud.phase]);

  useEffect(() => {
    const onPopState = () => {
      historyGuardPushedRef.current = false;
      const curHud = hudRef.current;

      if (curHud.phase === 'title') {
        if (titleSettingsOpenRef.current) {
          setTitleSettingsOpen(false);
        } else if (zenMapsOpenRef.current) {
          setZenMapsOpen(false);
        }
        return;
      }

      if (curHud.phase === 'playing') {
        const rePushGuard = () => {
          try {
            window.history.pushState({ kazeNoKenGuard: 'playing' }, '');
            historyGuardPushedRef.current = true;
          } catch {
            // Ignore restricted history API contexts
          }
        };

        if (controlsGuideModeRef.current !== null) {
          setControlsGuideMode(null);
          rePushGuard();
          return;
        }
        if (layoutEditorOpenRef.current) {
          setLayoutEditorOpen(false);
          rePushGuard();
          return;
        }
        if (bestiaryOpenRef.current && bestiaryDirectFromPlayRef.current) {
          setBestiaryOpen(false);
          setBestiaryDirectFromPlay(false);
          rePushGuard();
          return;
        }
        if (curHud.worldMapOpen) {
          engineRef.current?.toggleWorldMap();
          rePushGuard();
          return;
        }
        if (curHud.armoryOpen) {
          engineRef.current?.toggleArmory();
          rePushGuard();
          return;
        }

        // Hitting Back during gameplay opens the Paused dialog box
        pausedByBackOrFsRef.current = true;
        refreshSlots();
        engineRef.current?.pauseGame();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [refreshSlots]);

  // Mount the ASCII terminal engine once outside re-rendering React UI
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new SamuraiGameEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.setLoadingBlocked(true);
    engine.mount(host);
    setSettings(engine.settings);
    refreshSlots();
    setEngineMounted(true);

    return () => {
      setEngineMounted(false);
      engine.unmount();
      engineRef.current = null;
    };
  }, [refreshSlots]);

  // Begin background warmup + Loading Screen ONLY once device is in landscape orientation
  useEffect(() => {
    if (!engineMounted || !engineRef.current) return;
    if (device.needsLandscapeRotation) return;
    if (warmupStartedRef.current) return;

    warmupStartedRef.current = true;
    setLoadingState((prev) => ({ ...prev, started: true }));

    const abortController = new AbortController();
    void runGamePreloadWarmup({
      host: engineRef.current,
      signal: abortController.signal,
      onProgress: (info) => {
        if (abortController.signal.aborted) return;
        setLoadingState((prev) => ({
          ...prev,
          started: true,
          progress: info.progress,
          stage: info.stage,
          ready: info.completed,
        }));
      },
    });

    return () => {
      abortController.abort();
    };
  }, [engineMounted, device.needsLandscapeRotation]);

  const handleLoadingComplete = useCallback(() => {
    engineRef.current?.setLoadingBlocked(false);
    setLoadingState((prev) => ({ ...prev, active: false, ready: true, progress: 1 }));
  }, []);

  // Freeze active combat simulation safely whenever a phone is held in portrait orientation
  useEffect(() => {
    engineRef.current?.setOrientationBlocked(device.needsLandscapeRotation);
  }, [device.needsLandscapeRotation]);

  // Pause live combat safely whenever the start-of-game Controls Briefing, direct [,] Bestiary, or Layout Editor is open
  useEffect(() => {
    const overlayActive =
      hud.phase === 'playing' &&
      (controlsGuideMode !== null || (bestiaryOpen && bestiaryDirectFromPlay) || layoutEditorOpen);
    engineRef.current?.setOverlayPaused(overlayActive);
  }, [hud.phase, controlsGuideMode, bestiaryOpen, bestiaryDirectFromPlay, layoutEditorOpen]);

  // Keep Title Screen "Continue" and Pause save slots synced with latest on-device autosaves
  useEffect(() => {
    refreshSlots();
  }, [hud.phase, refreshSlots]);

  const latestSave = saveSlots
    .filter((s) => s.exists)
    .sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;

  const handleStartNew = useCallback(
    (seed?: number, realmId?: RealmId) => {
      maybeEnterMobileFullscreen();
      setTitleSettingsOpen(false);
      setBestiaryOpen(false);
      setBestiaryDirectFromPlay(false);
      setArtsDrawerOpen(false);
      pausedByBackOrFsRef.current = false;
      engineRef.current?.startNewGame(seed, realmId);
      refreshSlots();
      setControlsGuideMode('launch');
    },
    [refreshSlots, maybeEnterMobileFullscreen]
  );

  const handleStartZenRealm = useCallback(
    (realmId: RealmId) => {
      maybeEnterMobileFullscreen();
      setTitleSettingsOpen(false);
      setZenMapsOpen(false);
      setBestiaryOpen(false);
      setBestiaryDirectFromPlay(false);
      setArtsDrawerOpen(false);
      pausedByBackOrFsRef.current = false;
      engineRef.current?.startNewGame(undefined, realmId);
      refreshSlots();
      setControlsGuideMode('launch');
    },
    [refreshSlots, maybeEnterMobileFullscreen]
  );

  const handleRespawnAtCheckpoint = useCallback(() => {
    engineRef.current?.respawnAtCheckpoint();
  }, []);

  const handleContinuePlaying = useCallback(() => {
    engineRef.current?.continuePlaying();
  }, []);

  const handleContinue = useCallback(() => {
    if (!latestSave) return;
    maybeEnterMobileFullscreen();
    setTitleSettingsOpen(false);
    setBestiaryOpen(false);
    setBestiaryDirectFromPlay(false);
    pausedByBackOrFsRef.current = false;
    engineRef.current?.loadGameFromSlot(latestSave.slot);
    setControlsGuideMode('launch');
  }, [latestSave, maybeEnterMobileFullscreen]);

  // Wire engine keyboard callbacks (Title Enter/Space -> Controls Briefing, [,] -> Bestiary, Enter/Esc -> Dismiss)
  useEffect(() => {
    engineRef.current?.setUiHandlers({
      onRequestStart: () => {
        setTitleSettingsOpen(false);
        setBestiaryOpen(false);
        setBestiaryDirectFromPlay(false);
        engineRef.current?.startNewGame();
        setControlsGuideMode('launch');
      },
      onToggleBestiary: () => {
        setControlsGuideMode(null);
        setBestiaryOpen((prev) => {
          const next = !prev;
          setBestiaryDirectFromPlay(next);
          return next;
        });
      },
      onDismissOverlay: () => {
        setControlsGuideMode(null);
        setBestiaryOpen(false);
        setBestiaryDirectFromPlay(false);
      },
    });
  }, []);

  const handleSaveSlot = useCallback(
    (slot: number) => {
      engineRef.current?.saveGameToSlot(slot);
      refreshSlots();
    },
    [refreshSlots]
  );

  const handleLoadSlot = useCallback((slot: number) => {
    maybeEnterMobileFullscreen();
    setTitleSettingsOpen(false);
    setBestiaryOpen(false);
    setBestiaryDirectFromPlay(false);
    pausedByBackOrFsRef.current = false;
    engineRef.current?.loadGameFromSlot(slot);
    setControlsGuideMode('launch');
  }, [maybeEnterMobileFullscreen]);

  const handleDeleteSlot = useCallback(
    (slot: number) => {
      deleteSlot(slot);
      refreshSlots();
    },
    [refreshSlots]
  );

  const handleExportSave = useCallback(() => {
    if (!engineRef.current) return '';
    return serializeSaveExport(engineRef.current.exportSaveData());
  }, []);

  const handleImportSave = useCallback(
    (json: string) => {
      const parsed = parseSaveImport(json);
      if (!parsed || !engineRef.current) return false;
      maybeEnterMobileFullscreen();
      setTitleSettingsOpen(false);
      setBestiaryOpen(false);
      setBestiaryDirectFromPlay(false);
      pausedByBackOrFsRef.current = false;
      engineRef.current.loadGameData(parsed);
      engineRef.current.saveGameToSlot(0);
      refreshSlots();
      setControlsGuideMode('launch');
      return true;
    },
    [refreshSlots, maybeEnterMobileFullscreen]
  );

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.updateSettings(partial);
    setSettings({ ...engine.settings });
  }, []);

  const handleOpenLayoutEditor = useCallback(() => {
    setDraftHudLayout({ ...(settings.hudLayout ?? {}) });
    setLayoutEditorOpen(true);
  }, [settings.hudLayout]);

  const handleSaveLayoutEditor = useCallback(
    (finalLayout: HudLayoutConfig) => {
      handleUpdateSettings({ hudLayout: finalLayout });
      setLayoutEditorOpen(false);
    },
    [handleUpdateSettings]
  );

  const handleCancelLayoutEditor = useCallback(() => {
    setLayoutEditorOpen(false);
  }, []);

  const handleSelectStance = useCallback((stance: ElementType) => {
    engineRef.current?.switchStance(stance);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
    if (engineRef.current) setSettings({ ...engineRef.current.settings });
  }, []);

  const handleCycleSoundscape = useCallback(() => {
    engineRef.current?.cycleSoundscape();
    if (engineRef.current) setSettings({ ...engineRef.current.settings });
  }, []);

  const handleToggleMap = useCallback(() => {
    engineRef.current?.toggleWorldMap();
  }, []);

  const handleToggleArmory = useCallback(() => {
    engineRef.current?.toggleArmory();
  }, []);

  const handleCycleWeather = useCallback(() => {
    engineRef.current?.cycleWeather();
    if (engineRef.current) setSettings({ ...engineRef.current.settings });
  }, []);

  const handleCycleSeason = useCallback(() => {
    engineRef.current?.cycleSeason();
    if (engineRef.current) setSettings({ ...engineRef.current.settings });
  }, []);

  const handleSelectSword = useCallback((swordId: SwordId) => {
    engineRef.current?.selectSword(swordId);
  }, []);

  const handleCycleSword = useCallback(() => {
    engineRef.current?.cycleSword();
  }, []);

  const handleToggleShield = useCallback(() => {
    engineRef.current?.toggleShield();
  }, []);

  const handleWarpRealm = useCallback((realmId: RealmId) => {
    engineRef.current?.warpToRealm(realmId);
  }, []);

  const handleWarpZenRealm = useCallback((realmId: RealmId) => {
    engineRef.current?.warpToRealm(realmId, true);
  }, []);

  const handleTriggerParry = useCallback(() => {
    engineRef.current?.triggerPerfectParry();
  }, []);

  const handleTriggerCyclone = useCallback(() => {
    engineRef.current?.triggerCycloneSlash();
  }, []);

  const handleTriggerBladeWave = useCallback(() => {
    engineRef.current?.triggerBladeWave();
  }, []);

  const handleTriggerPlunge = useCallback(() => {
    engineRef.current?.triggerSkyPlunge();
  }, []);

  const handleToggleViewMode = useCallback(() => {
    engineRef.current?.toggleViewMode();
  }, []);

  const handleToggleIsoOrbitLock = useCallback(() => {
    engineRef.current?.toggleIsoOrbitLock();
  }, []);

  const handleTogglePause = useCallback(() => {
    if (hudRef.current.phase === 'paused' && pausedByBackOrFsRef.current) {
      pausedByBackOrFsRef.current = false;
      maybeEnterMobileFullscreen();
    }
    refreshSlots();
    engineRef.current?.togglePause();
  }, [refreshSlots, maybeEnterMobileFullscreen]);

  const handleReturnToTitle = useCallback(() => {
    pausedByBackOrFsRef.current = false;
    refreshSlots();
    engineRef.current?.returnToTitle();
  }, [refreshSlots]);

  // Mobile & Tablet virtual controller callbacks
  const handleTouchMove = useCallback((x: number, y: number) => {
    engineRef.current?.setTouchMove(x, y);
  }, []);

  const handleTouchTurnRate = useCallback((rate: number) => {
    engineRef.current?.setTouchTurnRate(rate);
  }, []);

  const handleTouchAttack = useCallback(() => {
    engineRef.current?.triggerAttack();
  }, []);

  const handleTouchSkill = useCallback(() => {
    engineRef.current?.triggerSkill();
  }, []);

  const handleTouchBurst = useCallback(() => {
    engineRef.current?.triggerBurst();
  }, []);

  const handleTouchDashOrJump = useCallback(() => {
    engineRef.current?.triggerDashOrJump();
  }, []);

  const handleTouchInteract = useCallback(() => {
    engineRef.current?.triggerInteract();
  }, []);

  const handleToggleTouchControls = useCallback(() => {
    const nextMode = touchControlsActive ? 'off' : 'on';
    handleUpdateSettings({ touchControls: nextMode });
  }, [handleUpdateSettings, touchControlsActive]);

  return (
    <main className="relative w-screen h-dvh overflow-hidden bg-[#0b0a0d] touch-none">
      {/* Post-processing SVG Bloom Filter: extracts bright highlights via gamma threshold & screens dual-radius atmospheric halo over crisp ASCII */}
      <svg
        aria-hidden="true"
        className="fixed w-0 h-0 pointer-events-none overflow-hidden"
        focusable="false"
      >
        <defs>
          <filter
            id="ascii-bloom-filter"
            colorInterpolationFilters="sRGB"
            x="-6%"
            y="-6%"
            width="112%"
            height="112%"
          >
            {/* Isolate bright luminous highlights while keeping dark Edo ink shadows clean */}
            <feComponentTransfer in="SourceGraphic" result="highlights">
              <feFuncR type="gamma" amplitude="1.38" exponent="2.55" offset="0" />
              <feFuncG type="gamma" amplitude="1.38" exponent="2.55" offset="0" />
              <feFuncB type="gamma" amplitude="1.38" exponent="2.55" offset="0" />
            </feComponentTransfer>
            {/* Tight luminous core glow */}
            <feGaussianBlur in="highlights" stdDeviation="2.1" result="bloomTightRaw" />
            <feComponentTransfer in="bloomTightRaw" result="bloomTight">
              <feFuncR type="linear" slope="0.34" intercept="0" />
              <feFuncG type="linear" slope="0.34" intercept="0" />
              <feFuncB type="linear" slope="0.34" intercept="0" />
            </feComponentTransfer>
            {/* Wide dreamy atmospheric halo */}
            <feGaussianBlur in="highlights" stdDeviation="6.8" result="bloomWideRaw" />
            <feComponentTransfer in="bloomWideRaw" result="bloomWide">
              <feFuncR type="linear" slope="0.24" intercept="0" />
              <feFuncG type="linear" slope="0.24" intercept="0" />
              <feFuncB type="linear" slope="0.24" intercept="0" />
            </feComponentTransfer>
            {/* Combine tight + wide glow halos and screen onto crisp untouched ASCII source */}
            <feBlend in="bloomTight" in2="bloomWide" mode="screen" result="bloomCombined" />
            <feBlend in="SourceGraphic" in2="bloomCombined" mode="screen" />
          </filter>
        </defs>
      </svg>

      {/* Isolated full-viewport ASCII terminal surface (never torn down on React HUD updates) */}
      <div
        ref={canvasHostRef}
        data-bloom={settings.bloom ? 'on' : 'off'}
        className="fixed inset-0 w-full h-full"
        style={{
          filter: settings.bloom ? 'url(#ascii-bloom-filter)' : undefined,
          willChange: settings.bloom ? 'filter' : undefined,
        }}
      />

      {/* Optional CRT Scanline Overlay (zero per-cell Canvas2D draw cost) */}
      {settings.scanlines && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none z-[5]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0, 0, 0, 0.16) 2px, rgba(0, 0, 0, 0.16) 3px)',
          }}
        />
      )}

      {/* Title Screen */}
      {hud.phase === 'title' && !titleSettingsOpen && !zenMapsOpen && (
        <TitleOverlay
          hasContinue={Boolean(latestSave)}
          latestSave={latestSave}
          bestScore={hud.bestScore}
          touchControlsActive={touchControlsActive}
          isCompactLandscape={device.isCompactLandscape}
          onStartNew={() => handleStartNew()}
          onOpenZenMaps={() => setZenMapsOpen(true)}
          onContinue={handleContinue}
          onOpenSettings={() => {
            refreshSlots();
            setTitleSettingsOpen(true);
          }}
        />
      )}

      {/* Zen Maps Explorer Modal from Title Screen */}
      {hud.phase === 'title' && zenMapsOpen && (
        <ZenMapsModal
          onSelectZenRealm={handleStartZenRealm}
          onClose={() => setZenMapsOpen(false)}
        />
      )}

      {/* Active Playing HUD (also rendered live behind the Layout Editor from Title Settings) */}
      {(hud.phase === 'playing' || layoutEditorOpen) && (
        <HudOverlay
          hud={hud}
          touchControlsActive={touchControlsActive}
          isCompactLandscape={device.isCompactLandscape}
          artsDrawerOpen={artsDrawerOpen}
          hudLayout={layoutEditorOpen ? draftHudLayout : settings.hudLayout}
          layoutPreviewMode={layoutEditorOpen}
          onToggleArtsDrawer={() => setArtsDrawerOpen((prev) => !prev)}
          onSelectStance={handleSelectStance}
          onToggleMute={handleToggleMute}
          onToggleMap={handleToggleMap}
          onToggleArmory={handleToggleArmory}
          onCycleWeather={handleCycleWeather}
          onCycleSeason={handleCycleSeason}
          onCycleSword={handleCycleSword}
          onToggleShield={handleToggleShield}
          onTriggerSkill={handleTouchSkill}
          onTriggerBurst={handleTouchBurst}
          onTriggerParry={handleTriggerParry}
          onTriggerCyclone={handleTriggerCyclone}
          onTriggerBladeWave={handleTriggerBladeWave}
          onTriggerPlunge={handleTriggerPlunge}
          onTriggerFlashbang={() => engineRef.current?.triggerFlashbang()}
          onToggleViewMode={handleToggleViewMode}
          onToggleIsoOrbitLock={handleToggleIsoOrbitLock}
          onTogglePause={handleTogglePause}
          onInteract={handleTouchInteract}
          onToggleTouchControls={handleToggleTouchControls}
          onCycleSoundscape={handleCycleSoundscape}
          onFastTravelFujiStation={(stationId) => engineRef.current?.fastTravelFujiStation(stationId)}
          onToggleSummitViewpoint={() => engineRef.current?.toggleSummitViewpoint()}
          showFullscreenToggle={
            !fullscreen.isStandalone &&
            isMobileOrTablet &&
            (fullscreen.isSupported || fullscreen.isIosDevice)
          }
          isFullscreen={fullscreen.isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          guidewayPanelOpen={guidewayPanelOpen}
          showGuidewayPath={settings.showGuideway !== false}
          onToggleGuidewayPanel={() => setGuidewayPanelOpen((prev) => !prev)}
          onToggleGuidewayPath={() =>
            handleUpdateSettings({ showGuideway: settings.showGuideway === false ? true : false })
          }
          onOpenFullGuide={() => setControlsGuideMode('reference')}
        />
      )}

      {/* Dual-Thumb Virtual Controller Overlay (Mobile & Tablet Touch Gameplay + Live Layout Editor Preview) */}
      {((hud.phase === 'playing' &&
        touchControlsActive &&
        !hud.worldMapOpen &&
        !hud.armoryOpen &&
        controlsGuideMode === null &&
        !(bestiaryOpen && bestiaryDirectFromPlay)) ||
        layoutEditorOpen) &&
        !device.needsLandscapeRotation && (
          <TouchControllerOverlay
            hud={hud}
            isCompactLandscape={device.isCompactLandscape}
            artsDrawerOpen={artsDrawerOpen}
            hudLayout={layoutEditorOpen ? draftHudLayout : settings.hudLayout}
            layoutPreviewMode={layoutEditorOpen}
            onToggleArtsDrawer={() => setArtsDrawerOpen((prev) => !prev)}
            onMoveVector={handleTouchMove}
            onTurnRate={handleTouchTurnRate}
            onAttack={handleTouchAttack}
            onSkill={handleTouchSkill}
            onBurst={handleTouchBurst}
            onDashOrJump={handleTouchDashOrJump}
            onParry={handleTriggerParry}
            onCyclone={handleTriggerCyclone}
            onBladeWave={handleTriggerBladeWave}
            onPlunge={handleTriggerPlunge}
            onFlashbang={() => engineRef.current?.triggerFlashbang()}
            onInteract={handleTouchInteract}
            onSelectStance={handleSelectStance}
            onCycleSword={handleCycleSword}
            onToggleShield={handleToggleShield}
          />
        )}

      {/* Samurai Armory, 10 Realms Campaign & Hidden Quests Modal */}
      {hud.phase === 'playing' && hud.armoryOpen && (
        <ArmoryModal
          realmId={hud.realmId}
          unlockedRealms={hud.unlockedRealms}
          completedRealms={hud.completedRealms}
          realmKills={hud.realmKills}
          shrinesAttuned={hud.shrinesAttuned}
          equippedSword={hud.equippedSword}
          unlockedSwords={hud.unlockedSwords}
          shieldUnlocked={hud.shieldUnlocked}
          shieldActive={hud.shieldActive}
          completedQuests={hud.completedQuests}
          birdFollowSec={hud.birdFollowSec ?? 0}
          birdFollowTargetSec={hud.birdFollowTargetSec ?? 135}
          birdFollowingActive={Boolean(hud.birdFollowingActive)}
          secretCaveUnlocked={Boolean(hud.secretCaveUnlocked)}
          secretRealmUnlocked={Boolean(hud.secretRealmUnlocked)}
          onSelectSword={handleSelectSword}
          onToggleShield={handleToggleShield}
          onWarpRealm={handleWarpRealm}
          onWarpZenRealm={handleWarpZenRealm}
          onClose={handleToggleArmory}
        />
      )}

      {/* Readable Visual Realm Atlas (strictly sealed inside Kuroi Labyrinth!) */}
      {hud.phase === 'playing' && hud.worldMapOpen && !hud.mazeActive && engineRef.current && (
        <WorldMapModal
          atlasData={engineRef.current.getWorldAtlasData()}
          shrines={engineRef.current.world.shrines}
          sacredTreeShrines={engineRef.current.getSacredTreeShrines()}
          playerX={hud.playerX}
          playerY={hud.playerY}
          playerAngle={hud.playerAngle}
          biomeName={hud.biomeName}
          exploredCount={engineRef.current.world.exploredChunks.size}
          portalsOpen={hud.portalsOpen}
          onClose={handleToggleMap}
        />
      )}

      {/* Pause / Save / Configuration Modal */}
      {(hud.phase === 'paused' || (hud.phase === 'title' && titleSettingsOpen)) &&
        !bestiaryOpen &&
        !layoutEditorOpen &&
        controlsGuideMode === null &&
        engineRef.current && (
          <PauseSettingsModal
            isFromTitle={hud.phase === 'title'}
            settings={settings}
            saveSlots={saveSlots}
            currentSeed={engineRef.current.world.seed}
            loadedChunks={hud.loadedChunks}
            totalTiles={hud.totalWorldTiles}
            onClose={() => {
              if (hud.phase === 'title') setTitleSettingsOpen(false);
              else handleTogglePause();
            }}
            onRestartWithSeed={handleStartNew}
            onReturnToTitle={handleReturnToTitle}
            onSaveSlot={handleSaveSlot}
            onLoadSlot={handleLoadSlot}
            onDeleteSlot={handleDeleteSlot}
            onExportSave={handleExportSave}
            onImportSave={handleImportSave}
            onUpdateSettings={handleUpdateSettings}
            onOpenBestiary={() => {
              setBestiaryDirectFromPlay(false);
              setBestiaryOpen(true);
            }}
            onOpenControls={() => setControlsGuideMode('reference')}
            onOpenLayoutEditor={handleOpenLayoutEditor}
            fullscreenSupported={fullscreen.isSupported}
            fullscreenStandalone={fullscreen.isStandalone}
            isFullscreen={fullscreen.isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            bestiarySummary={(() => {
              const p = engineRef.current.getCompendiumProgress();
              return {
                defeatedUnique: BESTIARY_ORDER.filter((id) => (p.defeatedCounts[id] ?? 0) > 0).length,
                totalEnemies: BESTIARY_ORDER.length,
                biomes: p.discoveredBiomes.length,
                legends: countUnlockedLegends(p),
              };
            })()}
          />
        )}

      {/* Interactive Live HUD & Controller Layout Editor */}
      {layoutEditorOpen && !device.needsLandscapeRotation && (
        <HudLayoutEditor
          draftLayout={draftHudLayout}
          isCompactLandscape={device.isCompactLandscape}
          onChangeDraft={setDraftHudLayout}
          onSave={handleSaveLayoutEditor}
          onCancel={handleCancelLayoutEditor}
        />
      )}

      {/* ASCII Bestiary & Lore Compendium Modal (Pause Menu, Title Settings, or Direct [,] Shortcut) */}
      {(hud.phase === 'paused' ||
        (hud.phase === 'title' && titleSettingsOpen) ||
        (hud.phase === 'playing' && bestiaryDirectFromPlay)) &&
        bestiaryOpen &&
        controlsGuideMode === null &&
        engineRef.current && (
          <BestiaryLoreModal
            progress={engineRef.current.getCompendiumProgress()}
            fromTitle={hud.phase === 'title'}
            onBack={() => {
              setBestiaryOpen(false);
              setBestiaryDirectFromPlay(false);
            }}
            onCloseAll={() => {
              setBestiaryOpen(false);
              setBestiaryDirectFromPlay(false);
              if (hud.phase === 'title') setTitleSettingsOpen(false);
              else if (hud.phase === 'paused') handleTogglePause();
            }}
          />
        )}

      {/* PC & Mobile Controls Layout Guide (Shown on Game Start & Accessible Anytime from Pause) */}
      {controlsGuideMode !== null && !device.needsLandscapeRotation && (
        <ControlsGuideModal
          defaultPlatform={touchControlsActive ? 'mobile' : 'pc'}
          defaultTab={controlsGuideMode === 'reference' ? 'mission' : undefined}
          mode={controlsGuideMode}
          isCompactLandscape={device.isCompactLandscape}
          unlockedSkills={hud.unlockedSkills}
          shieldUnlocked={hud.shieldUnlocked}
          swordsCount={hud.unlockedSwords.length}
          realmPlan={buildRealmGuidePlan(hud)}
          onContinue={() => setControlsGuideMode(null)}
        />
      )}

      {/* Victory / Defeat Outcome Modal */}
      {hud.phase === 'gameover' && hud.outcome && (
        <GameOverModal
          outcome={hud.outcome}
          onPlayAgain={() => handleStartNew(engineRef.current?.world.baseSeed, hud.realmId)}
          onReturnToTitle={handleReturnToTitle}
          onContinuePlaying={handleContinuePlaying}
          onRespawnAtCheckpoint={handleRespawnAtCheckpoint}
        />
      )}

      {/* Toggleable Lightweight Performance Readout [F3, hidden by default] */}
      <PerfOverlay visible={perfOpen} getMetrics={handleGetPerfMetrics} />

      {/* Mandatory Landscape Orientation Gate on Portrait Mobile Devices (Shown BEFORE loading!) */}
      {device.needsLandscapeRotation && (
        <RotateDeviceOverlay
          phase={hud.phase}
          beforeLoading={loadingState.active && !loadingState.started}
          isIosDevice={fullscreen.isIosDevice}
        />
      )}

      {/* Full-Screen ASCII Bridge Loading Screen (Starts ONLY in landscape mode) */}
      {loadingState.active && !device.needsLandscapeRotation && (
        <LoadingScreen
          progress={loadingState.progress}
          stage={loadingState.stage}
          ready={loadingState.ready}
          onComplete={handleLoadingComplete}
        />
      )}

      {/* Lightweight iPhone Safari Fullscreen Tip (HTML Fullscreen API is unavailable on iPhone) */}
      {iosFullscreenTipOpen &&
        isMobileOrTablet &&
        fullscreen.isIosDevice &&
        !fullscreen.isStandalone &&
        !device.needsLandscapeRotation &&
        !loadingState.active && (
          <div
            role="status"
            className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2 w-[min(92vw,420px)] border border-[#5eead4]/40 bg-[#0b1016]/95 px-4 py-3 text-xs text-[#e2e8f0] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-[#f5d27a] mb-0.5">
                  Full Screen on iPhone
                </p>
                <p className="text-[11px] leading-relaxed text-[#cbd5e1]">
                  Safari blocks web full screen on iPhone. Tap{' '}
                  <span className="font-semibold text-[#f8fafc]">Share</span> →{' '}
                  <span className="font-semibold text-[#f8fafc]">Add to Home Screen</span> and
                  open the app from there for borderless full screen.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIosFullscreenTipOpen(false)}
                className="shrink-0 px-2 py-1 text-[11px] font-terminal text-[#94a3b8] hover:text-white cursor-pointer"
                aria-label="Dismiss iPhone full screen tip"
              >
                OK
              </button>
            </div>
          </div>
        )}
    </main>
  );
}
