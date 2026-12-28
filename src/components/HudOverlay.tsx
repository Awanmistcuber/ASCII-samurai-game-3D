import React from 'react';
import { buildRealmGuidePlan } from '../engine/guideway';
import { getHudElementStyle, HudLayoutConfig } from '../engine/hudLayout';
import { REALMS, SWORDS } from '../engine/realms';
import { ElementType, HudSnapshot, STANCES } from '../engine/types';
import { CompassBar } from './CompassBar';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  hud: HudSnapshot;
  touchControlsActive: boolean;
  isCompactLandscape: boolean;
  artsDrawerOpen: boolean;
  hudLayout?: HudLayoutConfig;
  layoutPreviewMode?: boolean;
  onToggleArtsDrawer: () => void;
  onSelectStance: (stance: ElementType) => void;
  onToggleMute: () => void;
  onToggleMap: () => void;
  onToggleArmory: () => void;
  onCycleWeather: () => void;
  onCycleSeason: () => void;
  onCycleSword: () => void;
  onToggleShield: () => void;
  onTriggerSkill: () => void;
  onTriggerBurst: () => void;
  onTriggerParry: () => void;
  onTriggerCyclone: () => void;
  onTriggerBladeWave: () => void;
  onTriggerPlunge: () => void;
  onTriggerFlashbang?: () => void;
  onToggleViewMode: () => void;
  onToggleIsoOrbitLock?: () => void;
  onTogglePause: () => void;
  onInteract: () => void;
  onToggleTouchControls: () => void;
  onCycleSoundscape?: () => void;
  onFastTravelFujiStation?: (stationId: number) => void;
  onToggleSummitViewpoint?: () => void;
  showFullscreenToggle?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  guidewayPanelOpen?: boolean;
  showGuidewayPath?: boolean;
  onToggleGuidewayPanel?: () => void;
  onToggleGuidewayPath?: () => void;
  onOpenFullGuide?: () => void;
}

const STANCE_ORDER: ElementType[] = ['kaze', 'hi', 'rai'];

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  touchControlsActive,
  isCompactLandscape,
  artsDrawerOpen,
  hudLayout,
  layoutPreviewMode = false,
  onToggleArtsDrawer,
  onSelectStance,
  onToggleMute,
  onToggleMap,
  onToggleArmory,
  onCycleWeather,
  onCycleSeason,
  onCycleSword,
  onToggleShield,
  onTriggerSkill,
  onTriggerBurst,
  onTriggerParry,
  onTriggerCyclone,
  onTriggerBladeWave,
  onTriggerPlunge,
  onTriggerFlashbang,
  onToggleViewMode,
  onToggleIsoOrbitLock,
  onTogglePause,
  onInteract,
  onToggleTouchControls,
  onCycleSoundscape,
  onFastTravelFujiStation,
  onToggleSummitViewpoint,
  showFullscreenToggle = false,
  isFullscreen = false,
  onToggleFullscreen,
  guidewayPanelOpen = false,
  showGuidewayPath = true,
  onToggleGuidewayPanel,
  onToggleGuidewayPath,
  onOpenFullGuide,
}) => {
  const [fujiStationsOpen, setFujiStationsOpen] = React.useState(false);
  React.useEffect(() => {
    if (hud.realmId !== 'fuji-forest' || hud.summitViewpointActive) {
      setFujiStationsOpen(false);
    }
  }, [hud.realmId, hud.summitViewpointActive]);
  const activeSword = SWORDS[hud.equippedSword];
  const activeRealm = REALMS[hud.realmId];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const trailPct = Math.max(hpPct, Math.min(100, (hud.trailHp / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100));
  const energyPct = Math.max(0, Math.min(100, (hud.energy / Math.max(1, hud.maxEnergy)) * 100));
  const activeCfg = STANCES[hud.stance];
  const burstReady = hud.energy >= activeCfg.burstEnergyCost;
  const lowHp = hpPct <= 30;
  const oxygenPct = Math.max(0, Math.min(100, (hud.oxygen / Math.max(1, hud.maxOxygen)) * 100));
  const lowOxygen = hud.submerged && oxygenPct <= 32;
  const showLungMeter = hud.submerged || hud.oxygen < hud.maxOxygen;
  const compactTop = isCompactLandscape || touchControlsActive;
  const hasMultipleSwords = hud.unlockedSwords.length > 1;
  const guidePlan = React.useMemo(
    () => buildRealmGuidePlan(hud),
    [
      hud.realmId,
      hud.realmName,
      hud.portalsOpen,
      hud.shrinesAttuned,
      hud.realmRequiredShrines,
      hud.totalShrines,
      hud.realmKills,
      hud.realmRequiredKills,
      hud.completedRealms,
      hud.nearestTarget,
      hud.secretCaveUnlocked,
      hud.birdFollowSec,
      hud.birdFollowTargetSec,
      hud.fujiStoreys,
      hud.flashbangCharges,
      hud.maxFlashbangCharges,
      hud.mazeCompleted,
    ]
  );

  if (hud.summitViewpointActive) {
    return (
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-end items-center p-5">
        <div
          data-testid="fuji-summit-viewpoint-bar"
          className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 bg-[#0f172a]/72 border border-[#fde68a]/45 text-[#fef3c7] font-terminal text-xs tracking-wide"
        >
          <span>100F Mount Fuji — Goraikō Sunrise over the Sea of Clouds</span>
          <button
            type="button"
            onClick={() => onToggleSummitViewpoint?.()}
            className="px-2.5 py-1 border border-[#fde68a]/60 bg-[#78350f]/55 hover:bg-[#92400e]/75 text-[#fef08a] transition-colors cursor-pointer"
          >
            Exit View [G / Esc]
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-10 pointer-events-none flex flex-col justify-between ${
        isCompactLandscape ? 'safe-inset-hud-compact' : 'safe-inset-hud'
      }`}
    >
      {/* Subtle critical low-HP peripheral vignette (no backdrop-filter) */}
      {lowHp && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px 18px rgba(190, 32, 42, 0.36)',
          }}
        />
      )}

      {/* Underwater Submersion Peripheral Immersion Vignette */}
      {hud.submerged && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: lowOxygen
              ? 'inset 0 0 120px 30px rgba(14, 116, 144, 0.52), inset 0 0 60px 14px rgba(220, 38, 38, 0.44)'
              : 'inset 0 0 110px 26px rgba(14, 116, 144, 0.44)',
          }}
        />
      )}

      {/* Cactus Spine Prick Edge Flash */}
      {hud.cactusSpikeFlash > 0.04 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: Math.min(1, hud.cactusSpikeFlash),
            boxShadow: 'inset 0 0 76px 16px rgba(163, 230, 53, 0.34), inset 0 0 36px 8px rgba(220, 38, 38, 0.38)',
          }}
        />
      )}

      {/* Kuroi Labyrinth Warden Proximity Crimson Heartbeat Vignette */}
      {hud.mazeActive && (hud.wardenDangerLevel ?? 0) > 0.05 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            opacity: Math.min(0.9, hud.wardenDangerLevel ?? 0),
            boxShadow: 'inset 0 0 110px 28px rgba(185, 28, 28, 0.56)',
          }}
        />
      )}

      {/* Kuroi Labyrinth Flashbang Detonation Screen Flash */}
      {hud.mazeActive && (hud.flashbangScreenFlash ?? 0) > 0.04 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            opacity: Math.min(0.75, (hud.flashbangScreenFlash ?? 0) * 0.75),
            backgroundColor: '#fef9c3',
          }}
        />
      )}

      {/* First-person 3D Center Reticle (hidden in 2.5D Isometric so crisp hero is unobstructed) */}
      {hud.viewMode === 'first-person' && (
        <div
          aria-hidden="true"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-80"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <line x1="12" y1="4" x2="12" y2="9" stroke={activeCfg.colorHex} strokeWidth="1.5" />
            <line x1="12" y1="15" x2="12" y2="20" stroke={activeCfg.colorHex} strokeWidth="1.5" />
            <line x1="4" y1="12" x2="9" y2="12" stroke={activeCfg.colorHex} strokeWidth="1.5" />
            <line x1="15" y1="12" x2="20" y2="12" stroke={activeCfg.colorHex} strokeWidth="1.5" />
            <circle cx="12" cy="12" r="1.2" fill="#f7efe0" />
          </svg>
        </div>
      )}

      {/* Top Perimeter Clusters */}
      <div className="flex items-start justify-between gap-2 md:gap-4">
        {/* Top-Left: Samurai Vitality, Stamina, Ki & Camera Perspective Mode Badge */}
        <div className="flex flex-col items-start gap-1">
          <div
            data-hud-edit-id="vitals"
            className={`border border-[#3d332d] ${
              isCompactLandscape
                ? 'px-2 py-1 min-w-[130px]'
                : compactTop
                  ? 'px-2.5 py-1.5 min-w-[154px] sm:min-w-[196px] lg:min-w-[238px]'
                  : 'px-3.5 py-2.5 min-w-[238px]'
            }`}
            style={{
              backgroundColor: 'rgba(13, 11, 15, 0.84)',
              ...getHudElementStyle(hudLayout, 'vitals'),
            }}
          >
          <div className="flex items-baseline justify-between mb-1">
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#1b1418" stroke="#c84b44" strokeWidth="2" />
                <path d="M6 17 L17 6 L19 8 L8 19 Z" fill="#f3e6cf" />
              </svg>
              <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-[#b7a994] whitespace-nowrap">
                LV.{hud.level}{compactTop ? '' : ' SAMURAI'}
              </span>
            </div>
            <span className="font-terminal text-xs sm:text-sm font-bold tabular-nums text-[#f5ece0] hud-stroke">
              {hud.hp}
              <span className="text-[10px] sm:text-xs font-normal text-[#9b8d79]">/{hud.maxHp}</span>
            </span>
          </div>

          {/* HP Bar with delayed trailing ghost damage bar */}
          <div className="relative h-2 sm:h-2.5 w-full bg-[#241c1e] overflow-hidden mb-1 sm:mb-1.5 border border-[#3a2a2d]">
            <div
              className="absolute inset-y-0 left-0 bg-[#e6a45c] transition-transform duration-150 origin-left"
              style={{ width: '100%', transform: `scaleX(${trailPct / 100})` }}
            />
            <div
              className="absolute inset-y-0 left-0 transition-transform duration-100 origin-left"
              style={{
                width: '100%',
                transform: `scaleX(${hpPct / 100})`,
                backgroundColor: lowHp ? '#ef4444' : '#c84b44',
              }}
            />
          </div>

          {/* Stamina & Ki Energy compact dual gauges */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <div className="flex justify-between text-[9px] sm:text-[10px] font-terminal text-[#9d9180] mb-0.5">
                <span>STAM</span>
                <span className="tabular-nums">{hud.stamina}</span>
              </div>
              <div className="h-1.5 bg-[#1e2321] overflow-hidden">
                <div
                  className="h-full bg-[#68c9a8] origin-left"
                  style={{ width: '100%', transform: `scaleX(${stamPct / 100})` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[9px] sm:text-[10px] font-terminal text-[#9d9180] mb-0.5">
                <span>KI{!compactTop && burstReady ? ' READY' : ''}</span>
                <span className="tabular-nums" style={{ color: burstReady ? activeCfg.colorHex : undefined }}>
                  {hud.energy}
                </span>
              </div>
              <div className="h-1.5 bg-[#221d2b] overflow-hidden">
                <div
                  className="h-full origin-left"
                  style={{
                    width: '100%',
                    transform: `scaleX(${energyPct / 100})`,
                    backgroundColor: activeCfg.colorHex,
                  }}
                />
              </div>
            </div>
          </div>
          </div>

          {/* Real-Time Perspective Mode Indicator & Clickable Toggle [M] + 2.5D Orbit Lock [L] */}
          <div
            data-hud-edit-id="modeBadges"
            className="flex items-center gap-1.5 flex-wrap"
            style={getHudElementStyle(hudLayout, 'modeBadges')}
          >
            <button
              type="button"
              tabIndex={-1}
              data-testid="camera-mode-badge"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleViewMode();
              }}
              title="Toggle First-Person 3D Raycast / Isometric 2.5D Hybrid [M]"
              className={`pointer-events-auto border font-terminal flex items-center gap-1 sm:gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                isCompactLandscape
                  ? 'min-h-[24px] px-1.5 py-0.5 text-[9px]'
                  : compactTop
                    ? 'min-h-[34px] px-2.5 py-1 text-[10px] sm:text-[11px]'
                    : 'px-3 py-1 text-[11px]'
              }`}
              style={{
                backgroundColor:
                  hud.viewMode === 'isometric'
                    ? 'rgba(10, 24, 30, 0.90)'
                    : 'rgba(13, 11, 15, 0.84)',
                borderColor: hud.viewMode === 'isometric' ? '#38bdf8' : '#4a3d34',
              }}
            >
              <span
                className="font-bold tracking-wider"
                style={{
                  color: hud.viewMode === 'isometric' ? '#5eead4' : '#e5c896',
                }}
              >
                {hud.viewMode === 'isometric'
                  ? compactTop
                    ? '2.5D ISO'
                    : '[2.5D ISOMETRIC]'
                  : compactTop
                    ? '1P 3D'
                    : '[1P RAYCAST]'}
              </span>
              {!compactTop && <span className="text-[#9e907d]">[M]</span>}
              {!compactTop &&
                (hud.viewMode === 'isometric' ||
                hud.realmId === 'himavat-peaks' ||
                hud.realmId === 'red-canyon' ||
                hud.realmId === 'emerald-sanctuary' ||
                hud.realmId === 'fuji-forest' ? (
                  <span className="text-[#93c5fd] tabular-nums">
                    {hud.realmId === 'fuji-forest'
                      ? `${hud.fujiStoreys ?? Math.round(hud.playerZ)}F/100F · Space Jump`
                      : `Z:${hud.playerZ.toFixed(1)} · Space Jump`}
                  </span>
                ) : (
                  <span className="text-[#8e8070]">2.5D Hybrid</span>
                ))}
              {compactTop && <span className="text-[#9e907d]">Switch</span>}
            </button>

            {hud.viewMode === 'isometric' && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="iso-orbit-lock-badge"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleIsoOrbitLock?.();
                }}
                title={
                  hud.isoOrbitLocked
                    ? 'Unlock 2.5D automatic orbital transition [L]'
                    : 'Lock 2.5D orbital transition at current angle [L]'
                }
                className={`pointer-events-auto border font-terminal flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  isCompactLandscape
                    ? 'min-h-[24px] px-1.5 py-0.5 text-[9px]'
                    : compactTop
                      ? 'min-h-[34px] px-2 py-1 text-[10px] sm:text-[11px]'
                      : 'px-2.5 py-1 text-[11px]'
                }`}
                style={{
                  backgroundColor: hud.isoOrbitLocked
                    ? 'rgba(38, 25, 8, 0.90)'
                    : 'rgba(10, 24, 30, 0.84)',
                  borderColor: hud.isoOrbitLocked ? '#f59e0b' : '#334155',
                  color: hud.isoOrbitLocked ? '#fcd34d' : '#94a3b8',
                }}
              >
                <span className="font-bold tracking-wider">
                  {hud.isoOrbitLocked
                    ? compactTop
                      ? 'LOCKED'
                      : 'ORBIT LOCKED'
                    : compactTop
                      ? 'AUTO'
                      : 'ORBIT AUTO'}
                </span>
                <span className={hud.isoOrbitLocked ? 'text-[#f59e0b]' : 'text-[#64748b]'}>
                  [L]
                </span>
              </button>
            )}

            {onToggleGuidewayPanel && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="guideway-toggle-btn"
                aria-expanded={guidewayPanelOpen}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleGuidewayPanel();
                }}
                title="Toggle Mission Guideway [H]"
                className={`pointer-events-auto border font-terminal flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  isCompactLandscape
                    ? 'min-h-[24px] px-1.5 py-0.5 text-[9px]'
                    : compactTop
                      ? 'min-h-[34px] px-2 py-1 text-[10px] sm:text-[11px]'
                      : 'px-2.5 py-1 text-[11px]'
                }`}
                style={{
                  backgroundColor: guidewayPanelOpen
                    ? 'rgba(42, 30, 10, 0.92)'
                    : 'rgba(13, 11, 15, 0.84)',
                  borderColor: guidewayPanelOpen ? '#facc15' : '#5e4b2c',
                  color: guidewayPanelOpen ? '#fef08a' : '#e5c896',
                }}
              >
                <span className="text-[#facc15]">◆</span>
                <span className="font-bold tracking-wider">GUIDE</span>
                {!compactTop && <span className="text-[#9e907d]">[H]</span>}
              </button>
            )}
          </div>

          {/* Live Collapsible Mission Guideway Card (New-Player Purpose & Step-by-Step Roadmap) */}
          {guidewayPanelOpen && !layoutPreviewMode && (
            <div
              data-testid="mission-guideway-panel"
              className={`pointer-events-auto border border-[#785a28] ${
                isCompactLandscape
                  ? 'px-2 py-1.5 max-w-[232px]'
                  : 'px-3 py-2 max-w-[266px] sm:max-w-[292px]'
              }`}
              style={{ backgroundColor: 'rgba(14, 11, 16, 0.91)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-terminal text-[10px] font-bold tracking-wider uppercase text-[#facc15] truncate">
                  ◆ {guidePlan.headline}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {guidePlan.showWayline && onToggleGuidewayPath && (
                    <button
                      type="button"
                      tabIndex={-1}
                      data-testid="guideway-path-toggle"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleGuidewayPath();
                      }}
                      title="Toggle golden in-world stepping stones"
                      className="px-1.5 py-0.5 border font-terminal text-[9px] font-bold cursor-pointer"
                      style={{
                        borderColor: showGuidewayPath ? '#b45309' : '#3a312c',
                        color: showGuidewayPath ? '#fde047' : '#8c7f70',
                        backgroundColor: showGuidewayPath ? 'rgba(66, 42, 8, 0.7)' : 'rgba(20, 17, 23, 0.8)',
                      }}
                    >
                      {showGuidewayPath ? 'PATH ON' : 'PATH OFF'}
                    </button>
                  )}
                  {onToggleGuidewayPanel && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onToggleGuidewayPanel();
                      }}
                      title="Hide Guideway [H]"
                      className="px-1.5 py-0.5 border border-[#3a312c] bg-[#18151b] font-terminal text-[9px] text-[#b8a995] hover:text-white cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {!isCompactLandscape && (
                <p className="text-[10.5px] font-terminal text-[#d6cab7] leading-snug mb-1.5">
                  {guidePlan.purpose}
                </p>
              )}

              {guidePlan.directionHint && (
                <div className="mb-1.5 px-2 py-0.5 border border-[#5f471e] bg-[#21190b]/90 font-terminal text-[10px] font-bold text-[#fef08a] truncate">
                  ➤ {guidePlan.directionHint}
                </div>
              )}

              <div className="space-y-1">
                {guidePlan.steps.map((step, idx) => {
                  const done = step.status === 'done';
                  const active = step.status === 'active';
                  return (
                    <div
                      key={step.id}
                      className="flex items-start justify-between gap-2 text-[10px] font-terminal leading-tight"
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <span
                          className="shrink-0 font-bold"
                          style={{
                            color: done ? '#34d399' : active ? '#facc15' : '#6f645a',
                          }}
                        >
                          {done ? '✓' : active ? '▸' : `${idx + 1}.`}
                        </span>
                        <span
                          className="truncate"
                          style={{
                            color: done ? '#86efac' : active ? '#fef3c7' : '#9c8e7b',
                            textDecoration: done ? 'line-through' : 'none',
                          }}
                        >
                          {step.title}
                        </span>
                      </div>
                      {step.progressText && (
                        <span
                          className="shrink-0 tabular-nums font-semibold"
                          style={{ color: done ? '#6ee7b7' : active ? '#fde047' : '#7a6f62' }}
                        >
                          {step.progressText}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {!isCompactLandscape && (
                <div className="mt-1.5 pt-1 border-t border-[#2f2720] flex items-center justify-between gap-2">
                  <span className="font-terminal text-[9.5px] text-[#9e907d] truncate">
                    {guidePlan.showWayline ? 'Follow gold chevrons in-world' : 'Blind Maze · Trust your eyes'}
                  </span>
                  {onOpenFullGuide && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onOpenFullGuide();
                      }}
                      className="font-terminal text-[9.5px] underline decoration-dotted text-[#fde68a] hover:text-white cursor-pointer shrink-0"
                    >
                      Legend &amp; Keys
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Active Monument Sightseeing Guide Plaque (compact on phone landscape so left joystick stays clear) */}
          {hud.activeMonument && (
            <div
              data-testid="monument-plaque-card"
              className={`border border-[#d6b26f] ${
                isCompactLandscape
                  ? 'px-2.5 py-1.5 max-w-[205px]'
                  : 'px-3.5 py-2.5 max-w-[260px] lg:max-w-[300px]'
              }`}
              style={{ backgroundColor: 'rgba(13, 11, 16, 0.90)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-[11px] sm:text-xs font-bold tracking-wide text-[#fef08a] truncate">
                  ★ {hud.activeMonument.name}
                </span>
                <span className="font-terminal text-[9.5px] sm:text-[10px] text-[#5eead4] shrink-0">
                  {hud.activeMonument.cityTag}
                </span>
              </div>
              {!isCompactLandscape && (
                <p className="text-[11px] font-terminal text-[#e5d8c5] mt-0.5">
                  {hud.activeMonument.tagline}
                </p>
              )}
              {hud.activeMonument.inPeaceSanctuary && (
                <div className="mt-1 px-1.5 py-0.5 border border-[#2d7a72] text-[9px] sm:text-[9.5px] font-terminal font-bold tracking-wider text-[#5eead4] bg-[#092124]/80 truncate">
                  {hud.activeMonument.isInsideInterior
                    ? 'SANCTUARY · INSIDE HALL'
                    : 'SANCTUARY · WALK INSIDE'}
                </div>
              )}
              {!isCompactLandscape && (
                <p className="text-[10.5px] leading-snug text-[#bfb2a0] mt-1.5 border-t border-[#322922] pt-1.5">
                  {hud.activeMonument.touristFact}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Top-Center: Live Horizon Compass Bar & transient Elemental Reaction banner (true viewport center) */}
        <div
          className="fixed left-1/2 -translate-x-1/2 pointer-events-none"
          style={{
            top: isCompactLandscape
              ? 'calc(10px + env(safe-area-inset-top, 0px))'
              : 'calc(20px + env(safe-area-inset-top, 0px))',
          }}
        >
          <div
            data-hud-edit-id="compass"
            className="flex flex-col items-center gap-1.5 pointer-events-none"
            style={getHudElementStyle(hudLayout, 'compass')}
          >
            <CompassBar
              degrees={hud.compassDegrees}
              cardinal={hud.compassCardinal}
              shrineBearings={hud.shrineBearings}
              nearestTarget={hud.nearestTarget}
              compact={compactTop}
            />

          {/* Single plain objective line pointing toward nearest goal (click to toggle full Guideway) */}
          {hud.objectiveText && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="objective-line"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleGuidewayPanel?.();
              }}
              title="Click to open/close Mission Guideway [H]"
              className={`pointer-events-auto px-2 py-0.5 border border-[#4a3d2b] hover:border-[#facc15] font-terminal font-medium text-[#f5e7cb] truncate hud-stroke cursor-pointer transition-colors ${
                isCompactLandscape ? 'max-w-[260px] text-[9px]' : 'max-w-[49vw] sm:max-w-[540px] text-[10px] sm:text-[11px]'
              }`}
              style={{ backgroundColor: 'rgba(13, 11, 15, 0.88)' }}
            >
              <span className="text-[#facc15] mr-1.5">◆</span>
              <span>{hud.objectiveText}</span>
            </button>
          )}

          {hud.reactionBanner && (
            <div
              className="px-3 sm:px-4 py-1 sm:py-1.5 border text-xs sm:text-sm font-display font-bold tracking-widest hud-stroke whitespace-nowrap"
              style={{
                backgroundColor: 'rgba(13, 11, 15, 0.88)',
                borderColor: hud.reactionBanner.color,
                color: hud.reactionBanner.color,
              }}
            >
              {hud.reactionBanner.text}
            </div>
          )}

          {/* Underwater Lung / Breath Meter (visible whenever submerged or recovering oxygen) */}
          {showLungMeter && (
            <div
              data-testid="lung-meter"
              className="px-3.5 py-2 border min-w-[232px] sm:min-w-[268px]"
              style={{
                backgroundColor: 'rgba(6, 20, 28, 0.90)',
                borderColor: lowOxygen ? '#ef4444' : '#38bdf8',
              }}
            >
              <div className="flex items-center justify-between gap-3 mb-1">
                <div className="flex items-center gap-1.5">
                  <svg
                    viewBox="0 0 24 24"
                    className="w-4 h-4 shrink-0"
                    fill="none"
                    stroke={lowOxygen ? '#f87171' : '#7dd3fc'}
                    strokeWidth="1.9"
                    aria-hidden="true"
                  >
                    <path d="M12 4v8M12 10c-2.8-1.5-6.5.2-7.2 4.3-.6 3.5 1.4 5.7 4 5.7 1.7 0 2.7-1.1 3.2-2.6M12 10c2.8-1.5 6.5.2 7.2 4.3.6 3.5-1.4 5.7-4 5.7-1.7 0-2.7-1.1-3.2-2.6" />
                  </svg>
                  <span
                    className="font-terminal text-[10.5px] sm:text-[11px] font-bold tracking-wider whitespace-nowrap"
                    style={{ color: lowOxygen ? '#fca5a5' : '#bae6fd' }}
                  >
                    {lowOxygen
                      ? 'LUNGS CRITICAL · SURFACE!'
                      : hud.submerged
                        ? 'LUNGS · SUBMERGED'
                        : 'LUNGS · RECOVERING'}
                  </span>
                </div>
                <span
                  className="font-terminal text-xs font-bold tabular-nums"
                  style={{ color: lowOxygen ? '#f87171' : '#e0f2fe' }}
                >
                  {Math.round(oxygenPct)}%
                </span>
              </div>
              <div className="relative h-2.5 w-full bg-[#09151c] border border-[#1d4d63] overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 origin-left transition-transform duration-100"
                  style={{
                    width: '100%',
                    transform: `scaleX(${oxygenPct / 100})`,
                    backgroundColor: lowOxygen ? '#ef4444' : oxygenPct <= 55 ? '#f59e0b' : '#38bdf8',
                  }}
                />
                {/* Crisp segmented breath ticks */}
                <div className="absolute inset-0 flex justify-between pointer-events-none px-[10%]">
                  <span className="w-px h-full bg-[#06141c]/65" />
                  <span className="w-px h-full bg-[#06141c]/65" />
                  <span className="w-px h-full bg-[#06141c]/65" />
                  <span className="w-px h-full bg-[#06141c]/65" />
                </div>
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Top-Right: Utility Buttons stacked cleanly above Realm/Weather Readout so centered Compass & Objective never collide at 1366x768 */}
        <div className="flex flex-col items-end gap-1.5">
          {/* Compact square utility controls (smaller on phone landscape so playfield stays open) */}
          <div
            data-hud-edit-id="utilityBar"
            className="flex flex-col items-end gap-1 pointer-events-auto"
            style={getHudElementStyle(hudLayout, 'utilityBar')}
          >
            <div className={`flex items-center ${isCompactLandscape ? 'gap-1' : 'gap-1 sm:gap-1.5'}`}>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Open Armory and Hidden Quests"
                title="Armory & Quests [I]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleArmory();
                }}
                className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border border-[#3d332d] hover:border-[#f5d27a] text-[#f5d27a] cursor-pointer`}
                style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
              >
                <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 3l7 4v5c0 5-3.5 8.5-7 9-3.5-.5-7-4-7-9V7l7-4z" />
                </svg>
              </button>

              {onCycleSoundscape && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={`Cycle Japanese Soundscape (${hud.soundscapeLabel ?? 'Auto'})`}
                  title={`Koto & Shakuhachi: ${hud.soundscapeLabel ?? 'Realm Auto'} [O]`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleSoundscape();
                  }}
                  className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border border-[#3d332d] hover:border-[#d6b26f] cursor-pointer`}
                  style={{
                    backgroundColor: 'rgba(13, 11, 15, 0.86)',
                    color: hud.soundscape === 'off' ? '#8c7f70' : '#f5d27a',
                  }}
                >
                  <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M9 18V5l12-2v13" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="6" cy="18" r="3" />
                    <circle cx="18" cy="16" r="3" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
                title="Mute [.]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border border-[#3d332d] hover:border-[#b99c72] text-[#e6dccb] cursor-pointer`}
                style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
              >
                <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  {hud.muted ? (
                    <path d="M22 9l-6 6M16 9l6 6" stroke="#ef4444" />
                  ) : (
                    <path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" />
                  )}
                </svg>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.mazeActive ? 'World Map Sealed in Labyrinth' : 'Open World Map'}
                title={hud.mazeActive ? 'Map Sealed inside Kuroi Labyrinth' : 'World Map [Tab]'}
                disabled={Boolean(hud.mazeActive)}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (!hud.mazeActive) onToggleMap();
                }}
                className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border cursor-pointer disabled:cursor-not-allowed`}
                style={{
                  backgroundColor: hud.mazeActive ? 'rgba(28, 13, 16, 0.86)' : 'rgba(13, 11, 15, 0.86)',
                  borderColor: hud.mazeActive ? '#7f1d1d' : '#3d332d',
                  color: hud.mazeActive ? '#fca5a5' : '#e6dccb',
                  opacity: hud.mazeActive ? 0.65 : 1,
                }}
              >
                {hud.mazeActive ? (
                  <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="5" y="11" width="14" height="10" rx="2" />
                    <path d="M8 11V7a4 4 0 018 0v4" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" />
                    <path d="M9 4v14M15 6v14" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={touchControlsActive ? 'Hide Touch Controller' : 'Show Touch Controller'}
                title={touchControlsActive ? 'Hide Touch Controller' : 'Show Touch Controller'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleTouchControls();
                }}
                className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border cursor-pointer`}
                style={{
                  backgroundColor: touchControlsActive
                    ? 'rgba(32, 26, 22, 0.92)'
                    : 'rgba(13, 11, 15, 0.86)',
                  borderColor: touchControlsActive ? '#e5c896' : '#3d332d',
                  color: touchControlsActive ? '#f5d27a' : '#c8baa6',
                }}
              >
                <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="1.9">
                  <rect x="2.5" y="7" width="19" height="10" rx="4" />
                  <path d="M7.5 10v4M5.5 12h4" strokeLinecap="round" />
                  <circle cx="15.5" cy="11" r="1" fill="currentColor" stroke="none" />
                  <circle cx="17.8" cy="13" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>

              {showFullscreenToggle && onToggleFullscreen && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="hud-btn-fullscreen"
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleFullscreen();
                  }}
                  className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border cursor-pointer`}
                  style={{
                    backgroundColor: isFullscreen
                      ? 'rgba(32, 26, 22, 0.92)'
                      : 'rgba(13, 11, 15, 0.86)',
                    borderColor: isFullscreen ? '#e5c896' : '#3d332d',
                    color: isFullscreen ? '#f5d27a' : '#e6dccb',
                  }}
                >
                  {isFullscreen ? (
                    <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                      <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                      <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                      <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8V5a2 2 0 0 1 2-2h3" />
                      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
                      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
                      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
                    </svg>
                  )}
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Game"
                title="Pause [Esc / P]"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className={`${isCompactLandscape ? 'w-7 h-7' : 'w-10 h-10 lg:w-9 lg:h-9'} flex items-center justify-center border border-[#3d332d] hover:border-[#b99c72] text-[#e6dccb] cursor-pointer`}
                style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
              >
                <svg viewBox="0 0 24 24" className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="currentColor">
                  <rect x="6" y="5" width="4" height="14" />
                  <rect x="14" y="5" width="4" height="14" />
                </svg>
              </button>
            </div>
          </div>

          {/* Realm, Season/Weather & Progress Card */}
          <div
            data-hud-edit-id="realmCard"
            className={`border border-[#3d332d] text-right pointer-events-auto ${
              isCompactLandscape
                ? 'px-1.5 py-0.5 max-w-[186px]'
                : 'px-2.5 py-1.5 max-w-[248px]'
            }`}
            style={{
              backgroundColor: 'rgba(13, 11, 15, 0.84)',
              ...getHudElementStyle(hudLayout, 'realmCard'),
            }}
          >
            <div className="flex items-center justify-end gap-1.5 leading-tight">
              <span className="font-terminal text-[9.5px] sm:text-[10px] text-[#9e907d] shrink-0">
                {hud.realmId === 'emerald-sanctuary'
                  ? 'SECRET'
                  : hud.realmId === 'fuji-forest'
                    ? 'ZEN'
                    : `${hud.realmIndex}/${hud.totalRealms}`}
              </span>
              <span
                className="text-[11px] sm:text-xs font-semibold tracking-wide truncate"
                style={{ color: activeRealm.accentHex }}
              >
                {hud.realmName}
              </span>
            </div>

            {isCompactLandscape ? (
              <div className="flex items-center justify-end gap-1.5 text-[9.5px] font-terminal tabular-nums mt-0.5 whitespace-nowrap">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleSeason();
                  }}
                  className="underline decoration-dotted underline-offset-2 cursor-pointer font-semibold"
                  style={{ color: hud.seasonAccentHex }}
                >
                  {hud.seasonLabel}
                </button>
                <span className="text-[#5a4e44]">·</span>
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleWeather();
                  }}
                  className="text-[#c6dff2] underline decoration-dotted underline-offset-2 cursor-pointer"
                >
                  {hud.weatherLabel}
                </button>
                <span className="text-[#5a4e44]">·</span>
                {hud.realmId === 'red-canyon' ||
                hud.realmId === 'emerald-sanctuary' ||
                hud.realmId === 'fuji-forest' ? (
                  <span className="text-[#6ee7b7]">
                    {hud.realmId === 'fuji-forest'
                      ? `${hud.fujiStoreys ?? 0}F · ${hud.shrinesAttuned}/${hud.totalShrines}`
                      : `${hud.realmId === 'emerald-sanctuary' ? 'OV' : 'CP'} ${hud.shrinesAttuned}/${hud.totalShrines}`}
                  </span>
                ) : (
                  <span className="text-[#fde047]">★{hud.monumentsDiscovered}/{hud.totalMonuments}</span>
                )}
                <span className="text-[#d9cfc0]">{hud.score.toLocaleString()}</span>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-end gap-1.5 text-[10px] font-terminal text-[#b8aa96] tabular-nums mt-0.5 flex-wrap">
                  <span className="text-[#f3eadc] truncate max-w-[115px]">{hud.biomeName}</span>
                  <span className="text-[#5a4e44]">·</span>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleSeason();
                    }}
                    title="Cycle Season ( ] ) (Spring / Summer / Autumn / Winter)"
                    className="hover:text-[#ffffff] underline decoration-dotted underline-offset-2 cursor-pointer shrink-0 font-semibold"
                    style={{ color: hud.seasonAccentHex }}
                  >
                    {hud.seasonLabel} · ]
                  </button>
                  <span className="text-[#5a4e44]">·</span>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleWeather();
                    }}
                    title="Cycle Weather ( [ )"
                    className="text-[#c6dff2] hover:text-[#ffffff] underline decoration-dotted underline-offset-2 cursor-pointer shrink-0"
                  >
                    {hud.weatherLabel} · [
                  </button>
                </div>
                {(hud.footingLabel !== 'Normal' || hud.snowBuildup >= 0.15) && (
                  <div className="flex items-center justify-end gap-2 text-[10px] font-terminal tabular-nums mt-0.5">
                    {hud.snowBuildup >= 0.15 && (
                      <span className="text-[#bae6fd]">
                        Snow {Math.round(hud.snowBuildup * 100)}%
                      </span>
                    )}
                    {hud.footingLabel !== 'Normal' && (
                      <span
                        style={{
                          color: hud.moveSpeedMultiplier >= 1 ? '#86efac' : '#fca5a5',
                        }}
                      >
                        {hud.footingLabel}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-end gap-2 mt-1 text-[10.5px] xl:text-[11px] font-terminal tabular-nums flex-wrap">
                  {hud.realmId === 'fuji-forest' ? (
                    <span className="text-[#6ee7b7]">
                      Stations {hud.shrinesAttuned}/{hud.totalShrines}
                      {(hud.totalWildlife ?? 0) > 0
                        ? ` · Wildlife ${hud.wildlifeSpotted ?? 0}/${hud.totalWildlife}`
                        : ''}
                    </span>
                  ) : hud.completedRealms.includes(hud.realmId) ? (
                    <span className="text-[#5eead4]">REALM MASTERED</span>
                  ) : hud.realmId === 'red-canyon' || hud.realmId === 'emerald-sanctuary' ? (
                    <span style={{ color: hud.realmId === 'emerald-sanctuary' ? '#6ee7b7' : '#f5b478' }}>
                      {hud.realmId === 'emerald-sanctuary' ? 'Overlooks' : 'Checkpoints'} {hud.shrinesAttuned}/
                      {hud.totalShrines}
                      {(hud.totalWildlife ?? 0) > 0
                        ? ` · Wildlife ${hud.wildlifeSpotted ?? 0}/${hud.totalWildlife}`
                        : ''}
                    </span>
                  ) : (
                    <span className="text-[#e8b878]">
                      Shrines {hud.shrinesAttuned}/{hud.realmRequiredShrines} · Foes {hud.realmKills}/{hud.realmRequiredKills}
                    </span>
                  )}
                  {hud.totalMonuments > 0 && (
                    <span className="text-[#fde047]">
                      ★ {hud.monumentsDiscovered}/{hud.totalMonuments}
                    </span>
                  )}
                  <span className="text-[#d9cfc0]">Score {hud.score.toLocaleString()}</span>
                </div>
                {hud.realmId === 'fuji-forest' && (
                  <div
                    data-testid="fuji-altitude-hud"
                    className="mt-1 pt-1 border-t border-[#243d30] text-[10px] font-terminal tabular-nums"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#a8c5b4]">Altitude</span>
                      <span
                        className="font-bold"
                        style={{
                          color:
                            hud.fujiZone === 'summit'
                              ? '#fde047'
                              : hud.fujiZone === 'whiteout'
                                ? '#e2e8f0'
                                : hud.fujiZone === 'timberline'
                                  ? '#bae6fd'
                                  : '#86efac',
                        }}
                      >
                        {hud.fujiZone === 'summit'
                          ? `${hud.fujiStoreys ?? 100}F SUMMIT VISTA`
                          : hud.fujiZone === 'whiteout'
                            ? `${hud.fujiStoreys ?? 56}F WHITEOUT`
                            : hud.fujiZone === 'timberline'
                              ? `${hud.fujiStoreys ?? 36}F SNOW RIDGE`
                              : `${hud.fujiStoreys ?? 0}F / 100F`}
                      </span>
                    </div>
                    {hud.fujiWildlifeBonusClaimed && (
                      <div className="mt-0.5 text-right text-[#fde047] font-bold">
                        All Wildlife ★ (+20 HP · +10 ATK)
                      </div>
                    )}
                    <div className="mt-1 flex items-center justify-end gap-1.5 relative pointer-events-auto">
                      {(hud.fujiZone === 'summit' ||
                        Boolean(hud.fujiStations?.find((s) => s.id === 4)?.unlocked)) && (
                        <button
                          type="button"
                          onClick={() => onToggleSummitViewpoint?.()}
                          className="px-1.5 py-0.5 border border-[#fde68a]/55 bg-[#451a03]/65 hover:bg-[#78350f]/80 text-[#fef08a] cursor-pointer"
                        >
                          Sunrise View [G]
                        </button>
                      )}
                      {hud.fujiStations && hud.fujiStations.length > 0 && (
                        <button
                          type="button"
                          data-testid="fuji-stations-toggle"
                          onClick={() => setFujiStationsOpen((prev) => !prev)}
                          className="px-1.5 py-0.5 border border-[#3f6b53] bg-[#0f2419]/85 hover:bg-[#193b29] text-[#a7f3d0] cursor-pointer"
                        >
                          Stations {fujiStationsOpen ? '▴' : '▾'}
                        </button>
                      )}
                      {fujiStationsOpen && hud.fujiStations && (
                        <div
                          data-testid="fuji-stations-menu"
                          className="absolute right-0 top-full mt-1 w-52 bg-[#0b1511]/95 border border-[#3f6b53] p-1 z-30 flex flex-col gap-0.5 text-left"
                        >
                          {hud.fujiStations.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              disabled={!st.unlocked}
                              onClick={() => {
                                setFujiStationsOpen(false);
                                onFastTravelFujiStation?.(st.id);
                              }}
                              className={`flex items-center justify-between gap-2 px-2 py-1 text-[10px] transition-colors ${
                                st.unlocked
                                  ? 'hover:bg-[#1f4432] text-[#ecfdf5] cursor-pointer'
                                  : 'text-[#64748b] cursor-not-allowed opacity-70'
                              }`}
                            >
                              <span className="truncate">{st.name}</span>
                              <span className={st.unlocked ? 'text-[#fde047] shrink-0' : 'shrink-0'}>
                                {st.unlocked ? `${st.storeys}F` : '🔒'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Live Secret Task Tracker on Red Canyon Abyss (Follow the Canyon Bird -> Secret Cave) */}
            {hud.realmId === 'red-canyon' && !isCompactLandscape && (() => {
              const followSec = Math.max(0, hud.birdFollowSec ?? 0);
              const targetSec = Math.max(1, hud.birdFollowTargetSec ?? 135);
              const pct = Math.max(0, Math.min(100, (followSec / targetSec) * 100));
              const fmt = (s: number) => {
                const whole = Math.floor(s);
                return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
              };
              const unlocked = Boolean(hud.secretCaveUnlocked);
              const tracking = Boolean(hud.birdFollowingActive);
              return (
                <div
                  data-testid="canyon-bird-task-hud"
                  className="mt-1.5 pt-1.5 border-t text-left"
                  style={{ borderColor: unlocked ? '#246b54' : '#4a2e22' }}
                >
                  <div className="flex items-center justify-between gap-2 font-terminal text-[10px]">
                    <span
                      className="font-bold tracking-wider truncate"
                      style={{ color: unlocked ? '#6ee7b7' : tracking ? '#fde047' : '#fbbf24' }}
                    >
                      {unlocked
                        ? 'TASK · Secret Cave [C]'
                        : tracking
                          ? 'TASK · Following Bird'
                          : 'TASK · Follow the Bird'}
                    </span>
                    <span
                      className="tabular-nums font-bold shrink-0"
                      style={{ color: unlocked ? '#34d399' : '#f5d27a' }}
                    >
                      {unlocked ? 'OPEN' : `${fmt(followSec)}/${fmt(targetSec)}`}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-[#1a1210] border border-[#3d2920] overflow-hidden">
                    <div
                      className="h-full origin-left transition-transform duration-150"
                      style={{
                        width: '100%',
                        transform: `scaleX(${(unlocked ? 100 : pct) / 100})`,
                        backgroundColor: unlocked ? '#34d399' : tracking ? '#fde047' : '#f59e0b',
                      }}
                    />
                  </div>
                  <div className="mt-0.5 font-terminal text-[9.5px] text-[#b7a592] leading-tight">
                    {unlocked
                      ? 'Follow compass [C] & press [F] at the glowing cave'
                      : tracking
                        ? 'Stay with the Giant Condor as it guides you...'
                        : 'Spot & follow a Giant Condor for 2m 15s'}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Bottom-Left: Live Local Minimap (hidden/sealed inside Kuroi Shadow Labyrinth!) */}
      {(!touchControlsActive || (layoutPreviewMode && !isCompactLandscape)) && (
        <div
          data-hud-edit-id="minimap"
          className="fixed pointer-events-auto"
          style={{
            bottom: 'calc(20px + env(safe-area-inset-bottom, 0px))',
            left: 'calc(24px + env(safe-area-inset-left, 0px))',
            ...getHudElementStyle(hudLayout, 'minimap'),
          }}
        >
          {hud.mazeActive ? (
            <div
              data-testid="maze-map-sealed-badge"
              className="px-3 py-2 border border-[#7f1d1d] font-terminal text-[10px] tracking-wider uppercase text-[#fca5a5] flex flex-col gap-0.5"
              style={{ backgroundColor: 'rgba(20, 10, 13, 0.90)' }}
            >
              <span className="font-bold text-[#fef08a]">MAP SEALED</span>
              <span className="text-[#fca5a5]/90">BLIND MAZE · {(hud.flashbangRevealTimer ?? 0) > 0 ? `ILLUSIONS ${(hud.flashbangRevealTimer ?? 0).toFixed(1)}s` : 'NO MINIMAP'}</span>
            </div>
          ) : (
            <Minimap
              minimap={hud.minimap}
              playerX={hud.playerX}
              playerY={hud.playerY}
              nearestTarget={hud.nearestTarget}
              onToggleMap={onToggleMap}
            />
          )}
        </div>
      )}

      {/* Bottom Perimeter: Desktop Core Action Strip + Expandable Samurai Arts Drawer (hidden when dual-thumb touch controller is active) */}
      {!touchControlsActive && (
        <div className="flex flex-col items-center gap-2 md:pl-[168px]">
          {hud.interactPrompt && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onInteract();
              }}
              className="pointer-events-auto px-4 py-1.5 border border-[#d6b26f] text-xs font-terminal font-semibold text-[#f9e9c4] hud-stroke cursor-pointer"
              style={{ backgroundColor: 'rgba(15, 13, 16, 0.90)' }}
            >
              {hud.interactPrompt}
            </button>
          )}

          {/* Expandable Arts Drawer (All Elemental Stances, Skills, Blade Wave, Plunge, Cyclone & Armory Toggles) */}
          {artsDrawerOpen && (
            <div
              data-testid="hud-arts-drawer"
              className="pointer-events-auto flex flex-col items-center gap-1.5 p-2 border border-[#4a3e34] shadow-xl max-w-[92vw]"
              style={{ backgroundColor: 'rgba(13, 11, 15, 0.92)' }}
            >
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {STANCE_ORDER.map((id) => {
                  const cfg = STANCES[id];
                  const active = hud.stance === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      tabIndex={-1}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectStance(id);
                      }}
                      className="px-2.5 py-1 border text-left transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      style={{
                        backgroundColor: active ? 'rgba(30, 25, 34, 0.96)' : 'rgba(18, 15, 20, 0.85)',
                        borderColor: active ? cfg.colorHex : '#3a312c',
                      }}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-terminal">
                        <span className="text-[#9e907d]">[{cfg.key}]</span>
                        <span
                          className="font-semibold"
                          style={{ color: active ? cfg.colorHex : '#dcd2c2' }}
                        >
                          {cfg.japaneseName}
                        </span>
                        <span className="text-[11px] text-[#9b8d7a]">· {cfg.name}</span>
                      </div>
                    </button>
                  );
                })}

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerSkill();
                  }}
                  title={`Stance Elemental Skill: ${activeCfg.skillName} [E]`}
                  className="px-2.5 py-1 border text-xs font-terminal tabular-nums cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'rgba(18, 15, 20, 0.88)',
                    borderColor: hud.skillCooldown > 0 ? '#3a312c' : activeCfg.colorHex,
                  }}
                >
                  <span className="text-[#9e907d]">[E]</span>{' '}
                  <span className={hud.skillCooldown > 0 ? 'text-[#8c7e6d]' : 'text-[#f2e8d6]'}>
                    {activeCfg.skillName}{' '}
                    {hud.skillCooldown > 0 ? `${hud.skillCooldown.toFixed(1)}s` : 'Ready'}
                  </span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerBurst();
                  }}
                  title={`Elemental Burst: ${activeCfg.burstName} [Q]`}
                  className="px-2.5 py-1 border text-xs font-terminal tabular-nums cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: burstReady ? 'rgba(34, 24, 38, 0.94)' : 'rgba(18, 15, 20, 0.88)',
                    borderColor: burstReady ? activeCfg.colorHex : '#3a312c',
                  }}
                >
                  <span className="text-[#9e907d]">[Q]</span>{' '}
                  <span style={{ color: burstReady ? activeCfg.colorHex : '#8c7e6d' }}>
                    {activeCfg.burstName} {burstReady ? 'Ready' : `${hud.energy}/${activeCfg.burstEnergyCost}`}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerBladeWave();
                  }}
                  title="Iaijutsu Piercing Blade Wave [R]"
                  className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap tabular-nums"
                  style={{
                    backgroundColor: 'rgba(16, 13, 18, 0.88)',
                    borderColor: hud.bladeWaveCooldown > 0 ? '#2e2724' : '#7c4128',
                  }}
                >
                  <span className="text-[#9e907d]">[R]</span>{' '}
                  <span style={{ color: hud.bladeWaveCooldown > 0 ? '#8c7e6d' : '#fb923c' }}>
                    {hud.bladeWaveCooldown > 0 ? `Wave ${hud.bladeWaveCooldown.toFixed(1)}s` : 'Blade Wave'}
                  </span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerPlunge();
                  }}
                  title="Sky Plunge Earth-Slam [B] (32 Stam)"
                  className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap tabular-nums"
                  style={{
                    backgroundColor: 'rgba(16, 13, 18, 0.88)',
                    borderColor: hud.plungeCooldown > 0 ? '#2e2724' : '#5e3c78',
                  }}
                >
                  <span className="text-[#9e907d]">[B]</span>{' '}
                  <span style={{ color: hud.plungeCooldown > 0 ? '#8c7e6d' : '#d8b4fe' }}>
                    {hud.plungeCooldown > 0 ? `Plunge ${hud.plungeCooldown.toFixed(1)}s` : 'Sky Plunge'}
                  </span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerCyclone();
                  }}
                  title="360° Cyclone Slash [N] (28 Stam)"
                  className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap tabular-nums"
                  style={{
                    backgroundColor: 'rgba(16, 13, 18, 0.88)',
                    borderColor: hud.cycloneCooldown > 0 ? '#2e2724' : '#3b6b64',
                  }}
                >
                  <span className="text-[#9e907d]">[N]</span>{' '}
                  <span style={{ color: hud.cycloneCooldown > 0 ? '#8c7e6d' : '#5eead4' }}>
                    {hud.cycloneCooldown > 0 ? `Cyclone ${hud.cycloneCooldown.toFixed(1)}s` : '360° Cyclone'}
                  </span>
                </button>

                {hasMultipleSwords && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleSword();
                    }}
                    title="Cycle Forged Swords [4 / Scroll] or Open Armory [I]"
                    className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: 'rgba(16, 13, 18, 0.90)',
                      borderColor: activeSword.colorHex,
                    }}
                  >
                    <span className="text-[#9e907d]">[4]</span>{' '}
                    <span className="font-semibold" style={{ color: activeSword.colorHex }}>
                      {activeSword.name}
                    </span>
                  </button>
                )}

                {hud.shieldUnlocked && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleShield();
                    }}
                    title="Toggle Samurai Ward Shield [V]"
                    className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: hud.shieldActive ? 'rgba(34, 28, 20, 0.94)' : 'rgba(16, 13, 18, 0.88)',
                      borderColor: hud.shieldActive ? '#e5c896' : '#3a312c',
                    }}
                  >
                    <span className="text-[#9e907d]">[V]</span>{' '}
                    <span
                      className="font-semibold"
                      style={{ color: hud.shieldActive ? '#f5d27a' : '#b5a795' }}
                    >
                      {hud.shieldActive ? 'Shield ON' : 'Shield OFF'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Clean Default Core Combat Bar: Move/Slash/Dash, Parry, and Arts Drawer Toggle [X] */}
          <div
            data-hud-edit-id="desktopActionBar"
            className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto"
            style={getHudElementStyle(hudLayout, 'desktopActionBar')}
          >
            <div
              className="px-2.5 py-1 border border-[#3a312c] text-[11px] font-terminal text-[#d6cab7] whitespace-nowrap"
              style={{ backgroundColor: 'rgba(13, 11, 15, 0.84)' }}
            >
              <span className="text-[#9e907d]">[LMB/J]</span> Slash
              <span className="text-[#4d423b] mx-1.5">·</span>
              <span className="text-[#9e907d]">[Space]</span> {hud.viewMode === 'isometric' ? 'Jump' : 'Dash'}
            </div>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTriggerParry();
              }}
              title="Perfect Parry & Riposte [Right-Click / K]"
              className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap tabular-nums"
              style={{
                backgroundColor: hud.riposteReady || hud.parryActive ? 'rgba(48, 38, 16, 0.94)' : 'rgba(13, 11, 15, 0.84)',
                borderColor: hud.riposteReady || hud.parryActive ? '#fde047' : '#3a312c',
              }}
            >
              <span className="text-[#9e907d]">[RMB/K]</span>{' '}
              <span style={{ color: hud.riposteReady ? '#fde047' : hud.parryCooldown > 0 ? '#8c7e6d' : '#f3e7d3' }}>
                {hud.riposteReady ? 'RIPOSTE 1.85x!' : hud.parryCooldown > 0 ? `Parry ${hud.parryCooldown.toFixed(1)}s` : 'Parry'}
              </span>
            </button>

            {hud.mazeActive && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-btn-flashbang"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerFlashbang?.();
                }}
                title="Throw Flashbang (Blinds Wardens & Reveals Illusion Walls) [C]"
                className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap tabular-nums"
                style={{
                  backgroundColor:
                    (hud.flashbangCharges ?? 0) > 0 && (hud.flashbangCooldown ?? 0) <= 0
                      ? 'rgba(66, 46, 12, 0.94)'
                      : 'rgba(13, 11, 15, 0.84)',
                  borderColor:
                    (hud.flashbangCharges ?? 0) > 0 && (hud.flashbangCooldown ?? 0) <= 0 ? '#fde047' : '#4a3d34',
                  color: (hud.flashbangCharges ?? 0) > 0 ? '#fef08a' : '#8c7e6d',
                }}
              >
                <span className="text-[#d6b26f]">[C]</span>{' '}
                {(hud.flashbangCooldown ?? 0) > 0
                  ? `Flash ${(hud.flashbangCooldown ?? 0).toFixed(1)}s`
                  : `Flashbang ${hud.flashbangCharges ?? 0}/${hud.maxFlashbangCharges ?? 5}`}
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-arts-drawer-toggle"
              aria-expanded={artsDrawerOpen}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleArtsDrawer();
              }}
              title="Toggle Samurai Arts Drawer (Stances, Elemental Skills & Weapons) [X]"
              className="px-2.5 py-1 border text-[11px] font-terminal cursor-pointer whitespace-nowrap flex items-center gap-1.5 transition-colors"
              style={{
                backgroundColor: artsDrawerOpen ? 'rgba(32, 26, 36, 0.94)' : 'rgba(13, 11, 15, 0.84)',
                borderColor: artsDrawerOpen ? activeCfg.colorHex : burstReady ? '#e5c896' : '#3a312c',
              }}
            >
              <span className="font-bold" style={{ color: activeCfg.colorHex }}>
                {activeCfg.japaneseName}
              </span>
              <span className="text-[#f3e7d3]">Arts</span>
              <span className="text-[#9e907d]">[X]</span>
              <span className="text-[9px] text-[#cbbca6]">{artsDrawerOpen ? '▼' : '▲'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
