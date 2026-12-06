import { useCallback, useEffect, useRef, useState } from 'react';
import { ArmoryModal } from './components/ArmoryModal';
import { GameOverModal } from './components/GameOverModal';
import { HudOverlay } from './components/HudOverlay';
import { PauseSettingsModal } from './components/PauseSettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { WorldMapModal } from './components/WorldMapModal';
import { SamuraiGameEngine } from './engine/gameEngine';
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
  totalRealms: 10,
  unlockedRealms: ['sakura-edo'],
  completedRealms: [],
  realmKills: 0,
  realmRequiredKills: 4,
  realmRequiredShrines: 1,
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
};

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SamuraiGameEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [titleSettingsOpen, setTitleSettingsOpen] = useState(false);
  const [saveSlots, setSaveSlots] = useState<SaveSlotSummary[]>(() =>
    listSaveSlots(SamuraiGameEngine.getBiomeForSeed)
  );

  const refreshSlots = useCallback(() => {
    setSaveSlots(listSaveSlots(SamuraiGameEngine.getBiomeForSeed));
  }, []);

  // Mount the ASCII terminal engine once outside re-rendering React UI
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const engine = new SamuraiGameEngine((snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    engine.mount(host);
    setSettings(engine.settings);
    refreshSlots();

    return () => {
      engine.unmount();
      engineRef.current = null;
    };
  }, [refreshSlots]);

  const latestSave = saveSlots
    .filter((s) => s.exists)
    .sort((a, b) => b.savedAt - a.savedAt)[0] ?? null;

  const handleStartNew = useCallback((seed?: number) => {
    setTitleSettingsOpen(false);
    engineRef.current?.startNewGame(seed);
  }, []);

  const handleContinue = useCallback(() => {
    if (!latestSave) return;
    setTitleSettingsOpen(false);
    engineRef.current?.loadGameFromSlot(latestSave.slot);
  }, [latestSave]);

  const handleSaveSlot = useCallback(
    (slot: number) => {
      engineRef.current?.saveGameToSlot(slot);
      refreshSlots();
    },
    [refreshSlots]
  );

  const handleLoadSlot = useCallback((slot: number) => {
    setTitleSettingsOpen(false);
    engineRef.current?.loadGameFromSlot(slot);
  }, []);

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
      setTitleSettingsOpen(false);
      engineRef.current.loadGameData(parsed);
      engineRef.current.saveGameToSlot(0);
      refreshSlots();
      return true;
    },
    [refreshSlots]
  );

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.updateSettings(partial);
    setSettings({ ...engine.settings });
  }, []);

  const handleSelectStance = useCallback((stance: ElementType) => {
    engineRef.current?.switchStance(stance);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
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
  }, []);

  const handleCycleSeason = useCallback(() => {
    engineRef.current?.cycleSeason();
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

  const handleTogglePause = useCallback(() => {
    refreshSlots();
    engineRef.current?.togglePause();
  }, [refreshSlots]);

  const handleReturnToTitle = useCallback(() => {
    refreshSlots();
    engineRef.current?.returnToTitle();
  }, [refreshSlots]);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0a0d]">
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
      {hud.phase === 'title' && !titleSettingsOpen && (
        <TitleOverlay
          hasContinue={Boolean(latestSave)}
          latestSave={latestSave}
          bestScore={hud.bestScore}
          onStartNew={() => handleStartNew()}
          onContinue={handleContinue}
          onOpenSettings={() => {
            refreshSlots();
            setTitleSettingsOpen(true);
          }}
        />
      )}

      {/* Active Playing HUD */}
      {hud.phase === 'playing' && (
        <HudOverlay
          hud={hud}
          onSelectStance={handleSelectStance}
          onToggleMute={handleToggleMute}
          onToggleMap={handleToggleMap}
          onToggleArmory={handleToggleArmory}
          onCycleWeather={handleCycleWeather}
          onCycleSeason={handleCycleSeason}
          onCycleSword={handleCycleSword}
          onToggleShield={handleToggleShield}
          onTriggerParry={handleTriggerParry}
          onTriggerCyclone={handleTriggerCyclone}
          onTriggerBladeWave={handleTriggerBladeWave}
          onTriggerPlunge={handleTriggerPlunge}
          onToggleViewMode={handleToggleViewMode}
          onTogglePause={handleTogglePause}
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
          onSelectSword={handleSelectSword}
          onToggleShield={handleToggleShield}
          onWarpRealm={handleWarpRealm}
          onClose={handleToggleArmory}
        />
      )}

      {/* Readable Visual Realm Atlas */}
      {hud.phase === 'playing' && hud.worldMapOpen && engineRef.current && (
        <WorldMapModal
          atlasData={engineRef.current.getWorldAtlasData()}
          shrines={engineRef.current.world.shrines}
          playerX={hud.playerX}
          playerY={hud.playerY}
          playerAngle={hud.playerAngle}
          biomeName={hud.biomeName}
          exploredCount={engineRef.current.world.exploredChunks.size}
          onClose={handleToggleMap}
        />
      )}

      {/* Pause / Save / Configuration Modal */}
      {(hud.phase === 'paused' || (hud.phase === 'title' && titleSettingsOpen)) &&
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
          />
        )}

      {/* Victory / Defeat Outcome Modal */}
      {hud.phase === 'gameover' && hud.outcome && (
        <GameOverModal
          outcome={hud.outcome}
          onPlayAgain={() => handleStartNew()}
          onReturnToTitle={handleReturnToTitle}
        />
      )}
    </main>
  );
}
