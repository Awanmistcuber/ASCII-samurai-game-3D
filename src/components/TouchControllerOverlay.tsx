import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getHudElementStyle, HudLayoutConfig, resolveElementTransform } from '../engine/hudLayout';
import { SWORDS } from '../engine/realms';
import { ElementType, HudSnapshot, STANCES } from '../engine/types';

interface TouchControllerOverlayProps {
  hud: HudSnapshot;
  isCompactLandscape: boolean;
  artsDrawerOpen: boolean;
  hudLayout?: HudLayoutConfig;
  layoutPreviewMode?: boolean;
  onToggleArtsDrawer: () => void;
  onMoveVector: (x: number, y: number) => void;
  onTurnRate: (rate: number) => void;
  onAttack: () => void;
  onSkill: () => void;
  onBurst: () => void;
  onDashOrJump: () => void;
  onParry: () => void;
  onCyclone: () => void;
  onBladeWave: () => void;
  onPlunge: () => void;
  onFlashbang?: () => void;
  onInteract: () => void;
  onSelectStance: (stance: ElementType) => void;
  onCycleSword: () => void;
  onToggleShield: () => void;
}

const STANCE_ORDER: ElementType[] = ['kaze', 'hi', 'rai'];
const DEADZONE = 0.12;

export const TouchControllerOverlay: React.FC<TouchControllerOverlayProps> = ({
  hud,
  isCompactLandscape,
  artsDrawerOpen,
  hudLayout,
  layoutPreviewMode = false,
  onToggleArtsDrawer,
  onMoveVector,
  onTurnRate,
  onAttack,
  onSkill,
  onBurst,
  onDashOrJump,
  onParry,
  onCyclone,
  onBladeWave,
  onPlunge,
  onFlashbang,
  onInteract,
  onSelectStance,
  onCycleSword,
  onToggleShield,
}) => {
  // --- Analog Left Virtual Joystick State ---
  const stickZoneRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const [stickOffset, setStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);

  // --- Attack Hold-to-Combo Repeat ---
  const attackHoldTimerRef = useRef<number | null>(null);
  const attackPointerIdRef = useRef<number | null>(null);
  const [attackPressed, setAttackPressed] = useState(false);

  // --- Optional 1P Tap/Hold Yaw Turn Buttons ---
  const turnPointerRef = useRef<{ id: number; dir: -1 | 1 } | null>(null);
  const [turnDirActive, setTurnDirActive] = useState<0 | -1 | 1>(0);

  const stickScale = resolveElementTransform(hudLayout, 'joystick').scale;
  const stickDiameter = isCompactLandscape ? 86 : 134;
  const knobDiameter = isCompactLandscape ? 36 : 54;
  const maxTravel = (stickDiameter - knobDiameter) * 0.52;

  const stopAttackHold = useCallback(() => {
    if (attackHoldTimerRef.current !== null) {
      window.clearInterval(attackHoldTimerRef.current);
      attackHoldTimerRef.current = null;
    }
    attackPointerIdRef.current = null;
    setAttackPressed(false);
  }, []);

  const releaseStick = useCallback(() => {
    stickPointerIdRef.current = null;
    setStickActive(false);
    setStickOffset({ x: 0, y: 0 });
    onMoveVector(0, 0);
  }, [onMoveVector]);

  const releaseTurn = useCallback(() => {
    turnPointerRef.current = null;
    setTurnDirActive(0);
    onTurnRate(0);
  }, [onTurnRate]);

  // Clean up continuous holds on unmount or when modals open
  useEffect(() => {
    return () => {
      if (attackHoldTimerRef.current !== null) {
        window.clearInterval(attackHoldTimerRef.current);
      }
      onMoveVector(0, 0);
      onTurnRate(0);
    };
  }, [onMoveVector, onTurnRate]);

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const zone = stickZoneRef.current;
      if (!zone) return;
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      // Convert viewport delta into local CSS px so scaled joysticks track 1:1 under the thumb
      const invScale = 1 / Math.max(0.25, stickScale);
      const dx = (clientX - cx) * invScale;
      const dy = (clientY - cy) * invScale;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, maxTravel);
      const angle = Math.atan2(dy, dx);
      const ox = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
      const oy = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

      setStickOffset({ x: ox, y: oy });

      const normMag = clampedDist / Math.max(1, maxTravel);
      if (normMag < DEADZONE) {
        onMoveVector(0, 0);
      } else {
        const rescaled = (normMag - DEADZONE) / (1 - DEADZONE);
        onMoveVector(Math.cos(angle) * rescaled, Math.sin(angle) * rescaled);
      }
    },
    [maxTravel, onMoveVector, stickScale]
  );

  const safeSetCapture = (el: Element, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic or already-cancelled pointer IDs
    }
  };

  const safeReleaseCapture = (el: Element, pointerId: number) => {
    try {
      if (el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore synthetic or already-released pointer IDs
    }
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickPointerIdRef.current !== null) return;
    stickPointerIdRef.current = e.pointerId;
    safeSetCapture(e.currentTarget, e.pointerId);
    setStickActive(true);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== stickPointerIdRef.current) return;
    e.stopPropagation();
    safeReleaseCapture(e.currentTarget, e.pointerId);
    releaseStick();
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (attackPointerIdRef.current !== null) return;
    attackPointerIdRef.current = e.pointerId;
    safeSetCapture(e.currentTarget, e.pointerId);
    setAttackPressed(true);
    onAttack();
    attackHoldTimerRef.current = window.setInterval(() => {
      onAttack();
    }, 220);
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId !== attackPointerIdRef.current) return;
    e.stopPropagation();
    safeReleaseCapture(e.currentTarget, e.pointerId);
    stopAttackHold();
  };

  const handleTurnDown = (dir: -1 | 1) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    turnPointerRef.current = { id: e.pointerId, dir };
    safeSetCapture(e.currentTarget, e.pointerId);
    setTurnDirActive(dir);
    onTurnRate(dir * 0.92);
  };

  const handleTurnUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!turnPointerRef.current || e.pointerId !== turnPointerRef.current.id) return;
    e.stopPropagation();
    safeReleaseCapture(e.currentTarget, e.pointerId);
    releaseTurn();
  };

  const activeCfg = STANCES[hud.stance];
  const activeSword = SWORDS[hud.equippedSword];
  const burstReady = hud.energy >= activeCfg.burstEnergyCost;
  const burstRatio = Math.min(1, hud.energy / Math.max(1, activeCfg.burstEnergyCost));
  const ringCircumference = 2 * Math.PI * 22;

  const primarySize = isCompactLandscape ? 50 : 78;
  const orbSize = isCompactLandscape ? 36 : 54;
  const miniArtSize = isCompactLandscape ? 30 : 44;

  const hasMultipleSwords = hud.unlockedSwords.length > 1;
  const showArtsControls = artsDrawerOpen || layoutPreviewMode;

  return (
    <div
      data-testid="touch-controller-overlay"
      className="fixed inset-0 z-20 pointer-events-none select-none"
    >
      {/* LEFT THUMB ZONE: Analog Movement Joystick */}
      <div
        data-hud-edit-id="joystick"
        className="absolute pointer-events-none flex flex-col items-start gap-2"
        style={{
          bottom: isCompactLandscape
            ? 'calc(10px + env(safe-area-inset-bottom, 0px))'
            : 'calc(24px + env(safe-area-inset-bottom, 0px))',
          left: isCompactLandscape
            ? 'calc(12px + env(safe-area-inset-left, 0px))'
            : 'calc(26px + env(safe-area-inset-left, 0px))',
          ...getHudElementStyle(hudLayout, 'joystick'),
        }}
      >
        <div
          ref={stickZoneRef}
          data-testid="virtual-joystick"
          role="application"
          aria-label="Movement Joystick"
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="relative pointer-events-auto touch-none rounded-full flex items-center justify-center transition-colors duration-150"
          style={{
            width: `${stickDiameter}px`,
            height: `${stickDiameter}px`,
            backgroundColor: stickActive ? 'rgba(20, 17, 24, 0.72)' : 'rgba(13, 11, 15, 0.56)',
            border: `1.5px solid ${stickActive ? '#e5c896' : 'rgba(165, 142, 118, 0.42)'}`,
            boxShadow: stickActive
              ? 'inset 0 0 18px rgba(229, 200, 150, 0.14), 0 4px 18px rgba(0,0,0,0.45)'
              : 'inset 0 0 12px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Subtle inner guide ring */}
          <div
            aria-hidden="true"
            className="absolute rounded-full border border-dashed border-[#6b5c4e]/45 pointer-events-none"
            style={{
              width: `${Math.round(stickDiameter * 0.56)}px`,
              height: `${Math.round(stickDiameter * 0.56)}px`,
            }}
          />

          {/* Cardinal direction chevrons */}
          <span
            aria-hidden="true"
            className="absolute top-1.5 left-1/2 -translate-x-1/2 font-terminal text-[9px] text-[#b9aa95]/75 pointer-events-none"
          >
            ▲
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-1.5 left-1/2 -translate-x-1/2 font-terminal text-[9px] text-[#b9aa95]/75 pointer-events-none"
          >
            ▼
          </span>
          <span
            aria-hidden="true"
            className="absolute left-2 top-1/2 -translate-y-1/2 font-terminal text-[9px] text-[#b9aa95]/75 pointer-events-none"
          >
            ◀
          </span>
          <span
            aria-hidden="true"
            className="absolute right-2 top-1/2 -translate-y-1/2 font-terminal text-[9px] text-[#b9aa95]/75 pointer-events-none"
          >
            ▶
          </span>

          {/* Movable tactile thumbstick puck */}
          <div
            aria-hidden="true"
            className="rounded-full pointer-events-none flex items-center justify-center"
            style={{
              width: `${knobDiameter}px`,
              height: `${knobDiameter}px`,
              transform: `translate3d(${stickOffset.x.toFixed(1)}px, ${stickOffset.y.toFixed(1)}px, 0)`,
              background: stickActive
                ? 'radial-gradient(circle at 38% 35%, #5c2a29 0%, #24171c 70%)'
                : 'radial-gradient(circle at 38% 35%, #312932 0%, #17131a 75%)',
              border: `2px solid ${stickActive ? '#f3d9a8' : '#7a6859'}`,
              boxShadow: '0 3px 10px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: stickActive ? '#dc5850' : '#9c8c78' }}
            />
          </div>
        </div>
      </div>

      {/* BOTTOM-CENTER COMPACT STANCE & GEAR STRIP (clear between thumbs) */}
      <div
        className="absolute left-1/2 -translate-x-1/2 pointer-events-none"
        style={{
          bottom: isCompactLandscape
            ? 'calc(8px + env(safe-area-inset-bottom, 0px))'
            : 'calc(20px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div
          data-hud-edit-id="artsStrip"
          className="flex flex-col items-center gap-1 pointer-events-none"
          style={getHudElementStyle(hudLayout, 'artsStrip')}
        >
        {/* Directly Tappable Interact Banner when near Shrine, Chest, Monument, Portal, Relic */}
        {hud.interactPrompt && (
          <button
            type="button"
            data-testid="touch-btn-interact"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onInteract();
            }}
            className={`pointer-events-auto touch-none border border-[#fde047] bg-[#1b1610]/92 font-terminal font-bold text-[#fef08a] active:scale-95 transition-transform shadow-lg whitespace-nowrap ${
              isCompactLandscape ? 'min-h-[30px] px-2.5 py-1 text-[10px]' : 'min-h-[40px] px-3.5 py-1.5 text-xs'
            }`}
          >
            TAP · {hud.interactPrompt.replace(/^\[F\]\s*/i, '')}
          </button>
        )}

        {/* Kuroi Labyrinth Mobile Flashbang Orb Button */}
        {hud.mazeActive && onFlashbang && (
          <button
            type="button"
            data-testid="touch-btn-flashbang"
            aria-label={`Throw Flashbang (${hud.flashbangCharges ?? 0} of ${hud.maxFlashbangCharges ?? 5} charges)`}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onFlashbang();
            }}
            className={`pointer-events-auto touch-none border font-terminal font-bold active:scale-95 transition-transform whitespace-nowrap tabular-nums ${
              isCompactLandscape ? 'min-h-[28px] px-2.5 py-0.5 text-[9px]' : 'min-h-[36px] px-3 py-1 text-[11px]'
            }`}
            style={{
              backgroundColor:
                (hud.flashbangCharges ?? 0) > 0 && (hud.flashbangCooldown ?? 0) <= 0
                  ? 'rgba(66, 46, 12, 0.94)'
                  : 'rgba(13, 11, 15, 0.80)',
              borderColor:
                (hud.flashbangCharges ?? 0) > 0 && (hud.flashbangCooldown ?? 0) <= 0 ? '#fde047' : '#4a3d34',
              color: (hud.flashbangCharges ?? 0) > 0 ? '#fef08a' : '#8c7e6d',
            }}
          >
            {(hud.flashbangCooldown ?? 0) > 0
              ? `FLASH ${(hud.flashbangCooldown ?? 0).toFixed(1)}s`
              : `FLASH ${hud.flashbangCharges ?? 0}/${hud.maxFlashbangCharges ?? 5}`}
          </button>
        )}

        {/* Compact Stance/Sword/Ward Strip + ARTS Drawer Toggle */}
        <div className="flex items-center gap-1 pointer-events-auto touch-none">
          {artsDrawerOpen && (
            <>
              {STANCE_ORDER.map((id) => {
                const cfg = STANCES[id];
                const active = hud.stance === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Switch to ${cfg.japaneseName} ${cfg.name} stance`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      onSelectStance(id);
                    }}
                    className={`border font-terminal font-bold active:scale-95 transition-transform whitespace-nowrap ${
                      isCompactLandscape ? 'min-h-[28px] px-1.5 text-[9px]' : 'min-h-[36px] sm:min-h-[40px] px-2 sm:px-2.5 text-[10px] sm:text-[11px]'
                    }`}
                    style={{
                      backgroundColor: active ? 'rgba(30, 25, 34, 0.94)' : 'rgba(13, 11, 15, 0.72)',
                      borderColor: active ? cfg.colorHex : '#3a312c',
                      color: active ? cfg.colorHex : '#b8aa96',
                    }}
                  >
                    {cfg.japaneseName}
                  </button>
                );
              })}

              {hasMultipleSwords && (
                <button
                  type="button"
                  aria-label="Cycle Forged Katana Blade"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onCycleSword();
                  }}
                  className={`border font-terminal font-semibold active:scale-95 transition-transform whitespace-nowrap ${
                    isCompactLandscape ? 'min-h-[28px] px-1.5 text-[9px]' : 'min-h-[36px] sm:min-h-[40px] px-2 text-[10px]'
                  }`}
                  style={{
                    backgroundColor: 'rgba(15, 13, 18, 0.80)',
                    borderColor: activeSword.colorHex,
                    color: activeSword.colorHex,
                  }}
                >
                  {activeSword.name.split(' ')[0]}
                </button>
              )}

              {hud.shieldUnlocked && (
                <button
                  type="button"
                  aria-label="Toggle Ward Shield"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onToggleShield();
                  }}
                  className={`border font-terminal font-semibold active:scale-95 transition-transform whitespace-nowrap ${
                    isCompactLandscape ? 'min-h-[28px] px-1.5 text-[9px]' : 'min-h-[36px] sm:min-h-[40px] px-2 text-[10px]'
                  }`}
                  style={{
                    backgroundColor: hud.shieldActive ? 'rgba(38, 30, 18, 0.92)' : 'rgba(13, 11, 15, 0.75)',
                    borderColor: hud.shieldActive ? '#e5c896' : '#52463c',
                    color: hud.shieldActive ? '#f5d27a' : '#9c8e7b',
                  }}
                >
                  WARD
                </button>
              )}
            </>
          )}

          <button
            type="button"
            data-testid="touch-arts-drawer-toggle"
            aria-expanded={artsDrawerOpen}
            aria-label={artsDrawerOpen ? 'Hide Extra Samurai Arts' : 'Show Extra Samurai Arts'}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onToggleArtsDrawer();
            }}
            className={`border font-terminal font-bold active:scale-95 transition-transform whitespace-nowrap flex items-center gap-1 ${
              isCompactLandscape ? 'min-h-[28px] px-2 text-[9px]' : 'min-h-[36px] sm:min-h-[40px] px-2.5 text-[10px]'
            }`}
            style={{
              backgroundColor: artsDrawerOpen ? 'rgba(34, 28, 38, 0.92)' : 'rgba(13, 11, 15, 0.78)',
              borderColor: artsDrawerOpen ? activeCfg.colorHex : burstReady ? '#e5c896' : '#4a3d34',
              color: artsDrawerOpen ? activeCfg.colorHex : '#f3e7d3',
            }}
          >
            <span>{activeCfg.japaneseName}</span>
            <span>{artsDrawerOpen ? 'ARTS ▼' : 'ARTS ▲'}</span>
          </button>
        </div>
        </div>
      </div>

      {/* RIGHT THUMB ZONE: Ergonomic Combat Arc + Fighting Arts + Optional 1P Turn Helpers */}
      <div
        className="absolute pointer-events-none flex flex-col items-end gap-1"
        style={{
          bottom: isCompactLandscape
            ? 'calc(10px + env(safe-area-inset-bottom, 0px))'
            : 'calc(24px + env(safe-area-inset-bottom, 0px))',
          right: isCompactLandscape
            ? 'calc(12px + env(safe-area-inset-right, 0px))'
            : 'calc(26px + env(safe-area-inset-right, 0px))',
        }}
      >
        {/* Top micro-row: Fighting Arts (360 Cyclone, Wave, Plunge) + 1P Quick Turn Left/Right */}
        <div className="flex items-center gap-1.5 pointer-events-none">
          {(hud.viewMode === 'first-person' || layoutPreviewMode) && (
            <div
              data-hud-edit-id="turnButtons"
              className="flex items-center gap-1 mr-0.5 pointer-events-auto touch-none"
              style={getHudElementStyle(hudLayout, 'turnButtons')}
            >
              <button
                type="button"
                aria-label="Turn Camera Left"
                onPointerDown={handleTurnDown(-1)}
                onPointerUp={handleTurnUp}
                onPointerCancel={handleTurnUp}
                className="flex items-center justify-center rounded-full border font-terminal text-xs font-bold active:scale-95 transition-transform"
                style={{
                  width: `${miniArtSize}px`,
                  height: `${miniArtSize}px`,
                  backgroundColor:
                    turnDirActive === -1 ? 'rgba(42, 34, 30, 0.92)' : 'rgba(13, 11, 15, 0.66)',
                  borderColor: turnDirActive === -1 ? '#e5c896' : '#433830',
                  color: '#e5d8c5',
                }}
              >
                ↺
              </button>
              <button
                type="button"
                aria-label="Turn Camera Right"
                onPointerDown={handleTurnDown(1)}
                onPointerUp={handleTurnUp}
                onPointerCancel={handleTurnUp}
                className="flex items-center justify-center rounded-full border font-terminal text-xs font-bold active:scale-95 transition-transform"
                style={{
                  width: `${miniArtSize}px`,
                  height: `${miniArtSize}px`,
                  backgroundColor:
                    turnDirActive === 1 ? 'rgba(42, 34, 30, 0.92)' : 'rgba(13, 11, 15, 0.66)',
                  borderColor: turnDirActive === 1 ? '#e5c896' : '#433830',
                  color: '#e5d8c5',
                }}
              >
                ↻
              </button>
            </div>
          )}

          {/* Extra Fighting Arts Drawer Buttons (360 Cyclone, Wave, Plunge) */}
          {showArtsControls && (
            <>
              <div
                data-hud-edit-id="cyclone"
                className="pointer-events-none"
                style={{
                  width: `${miniArtSize}px`,
                  height: `${miniArtSize}px`,
                  ...getHudElementStyle(hudLayout, 'cyclone'),
                }}
              >
                <button
                  type="button"
                  data-testid="touch-btn-cyclone"
                  aria-label="360 Cyclone Slash"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onCyclone();
                  }}
                  className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center font-terminal text-[9px] font-bold leading-none active:scale-95 transition-transform tabular-nums"
                  style={{
                    backgroundColor: 'rgba(13, 15, 19, 0.76)',
                    borderColor: hud.cycloneCooldown > 0 ? '#2f2926' : '#3b8c80',
                    color: hud.cycloneCooldown > 0 ? '#8c7e6d' : '#5eead4',
                  }}
                >
                  <span>{hud.cycloneCooldown > 0 ? `${hud.cycloneCooldown.toFixed(0)}s` : '360°'}</span>
                </button>
              </div>

              <div
                data-hud-edit-id="wave"
                className="pointer-events-none"
                style={{
                  width: `${miniArtSize}px`,
                  height: `${miniArtSize}px`,
                  ...getHudElementStyle(hudLayout, 'wave'),
                }}
              >
                <button
                  type="button"
                  data-testid="touch-btn-wave"
                  aria-label="Iaijutsu Blade Wave"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onBladeWave();
                  }}
                  className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center font-terminal text-[9px] font-bold leading-none active:scale-95 transition-transform tabular-nums"
                  style={{
                    backgroundColor: 'rgba(18, 13, 13, 0.76)',
                    borderColor: hud.bladeWaveCooldown > 0 ? '#2f2926' : '#9c4e2c',
                    color: hud.bladeWaveCooldown > 0 ? '#8c7e6d' : '#fb923c',
                  }}
                >
                  <span>{hud.bladeWaveCooldown > 0 ? `${hud.bladeWaveCooldown.toFixed(0)}s` : 'WAVE'}</span>
                </button>
              </div>

              <div
                data-hud-edit-id="slam"
                className="pointer-events-none"
                style={{
                  width: `${miniArtSize}px`,
                  height: `${miniArtSize}px`,
                  ...getHudElementStyle(hudLayout, 'slam'),
                }}
              >
                <button
                  type="button"
                  data-testid="touch-btn-slam"
                  aria-label="Sky Plunge Slam"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    onPlunge();
                  }}
                  className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center font-terminal text-[9px] font-bold leading-none active:scale-95 transition-transform tabular-nums"
                  style={{
                    backgroundColor: 'rgba(16, 12, 22, 0.76)',
                    borderColor: hud.plungeCooldown > 0 ? '#2f2926' : '#7a4d9e',
                    color: hud.plungeCooldown > 0 ? '#8c7e6d' : '#d8b4fe',
                  }}
                >
                  <span>{hud.plungeCooldown > 0 ? `${hud.plungeCooldown.toFixed(0)}s` : 'SLAM'}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Main Right Thumb Arc: Primary Slash, Parry, Dash/Jump upfront + Burst & Skill inside ARTS drawer */}
        <div
          className="relative pointer-events-none"
          style={{
            width: isCompactLandscape ? '138px' : '206px',
            height: showArtsControls
              ? isCompactLandscape ? '104px' : '156px'
              : isCompactLandscape ? '74px' : '114px',
          }}
        >
          {/* BURST [Q] — inside ARTS drawer */}
          {showArtsControls && (
            <div
              data-hud-edit-id="burst"
              className="absolute top-0 right-1.5 pointer-events-none"
              style={{
                width: `${orbSize}px`,
                height: `${orbSize}px`,
                ...getHudElementStyle(hudLayout, 'burst'),
              }}
            >
              <button
                type="button"
                data-testid="touch-btn-burst"
                aria-label={`Elemental Burst ${activeCfg.burstName}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onBurst();
                }}
                className="relative w-full h-full pointer-events-auto touch-none rounded-full flex flex-col items-center justify-center active:scale-95 transition-transform"
                style={{
                  backgroundColor: burstReady ? 'rgba(34, 24, 38, 0.90)' : 'rgba(13, 11, 15, 0.72)',
                  boxShadow: burstReady ? `0 0 14px ${activeCfg.colorHex}55` : undefined,
                }}
              >
                <svg
                  viewBox="0 0 50 50"
                  className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                  aria-hidden="true"
                >
                  <circle
                    cx="25"
                    cy="25"
                    r="22"
                    fill="none"
                    stroke="#3a312c"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="25"
                    cy="25"
                    r="22"
                    fill="none"
                    stroke={burstReady ? activeCfg.colorHex : '#9c8c78'}
                    strokeWidth="2.8"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - burstRatio)}
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className="font-terminal text-[9.5px] font-bold leading-none"
                  style={{ color: burstReady ? activeCfg.colorHex : '#b7aa96' }}
                >
                  BURST
                </span>
                <span className="font-terminal text-[8.5px] tabular-nums text-[#d6cab7] mt-0.5 leading-none">
                  {burstReady ? 'MAX' : `${hud.energy}`}
                </span>
              </button>
            </div>
          )}

          {/* SKILL [E] — inside ARTS drawer */}
          {showArtsControls && (
            <div
              data-hud-edit-id="skill"
              className="absolute pointer-events-none"
              style={{
                width: `${orbSize}px`,
                height: `${orbSize}px`,
                top: isCompactLandscape ? '12px' : '22px',
                right: isCompactLandscape ? '48px' : '78px',
                ...getHudElementStyle(hudLayout, 'skill'),
              }}
            >
              <button
                type="button"
                data-testid="touch-btn-skill"
                aria-label={`Stance Skill ${activeCfg.skillName}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onSkill();
                }}
                className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center active:scale-95 transition-transform tabular-nums"
                style={{
                  backgroundColor: 'rgba(14, 13, 18, 0.80)',
                  borderColor: hud.skillCooldown > 0 ? '#3a312c' : activeCfg.colorHex,
                }}
              >
                <span
                  className={`font-terminal font-bold leading-none ${isCompactLandscape ? 'text-[8px]' : 'text-[9.5px]'}`}
                  style={{ color: hud.skillCooldown > 0 ? '#8c7e6d' : activeCfg.colorHex }}
                >
                  SKILL
                </span>
                <span className={`font-terminal text-[#d6cab7] mt-0.5 leading-none ${isCompactLandscape ? 'text-[7.5px]' : 'text-[8.5px]'}`}>
                  {hud.skillCooldown > 0 ? `${hud.skillCooldown.toFixed(1)}s` : activeCfg.japaneseName}
                </span>
              </button>
            </div>
          )}

          {/* PARRY [R] — left of Primary Slash */}
          <div
            data-hud-edit-id="parry"
            className="absolute pointer-events-none"
            style={{
              width: `${orbSize}px`,
              height: `${orbSize}px`,
              bottom: isCompactLandscape ? '28px' : '44px',
              left: isCompactLandscape ? '2px' : '6px',
              ...getHudElementStyle(hudLayout, 'parry'),
            }}
          >
            <button
              type="button"
              data-testid="touch-btn-parry"
              aria-label="Perfect Parry Guard"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onParry();
              }}
              className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center active:scale-95 transition-transform tabular-nums"
              style={{
                backgroundColor:
                  hud.riposteReady || hud.parryActive
                    ? 'rgba(54, 42, 16, 0.92)'
                    : 'rgba(14, 12, 16, 0.78)',
                borderColor:
                  hud.riposteReady || hud.parryActive
                    ? '#fde047'
                    : hud.parryCooldown > 0
                      ? '#352e29'
                      : '#b59c72',
              }}
            >
            <span
              className={`font-terminal font-bold leading-none ${isCompactLandscape ? 'text-[7.5px]' : 'text-[9px]'}`}
              style={{
                color: hud.riposteReady
                  ? '#fde047'
                  : hud.parryCooldown > 0
                    ? '#8c7e6d'
                    : '#f3e7d3',
              }}
            >
              {hud.riposteReady ? 'CRIT!' : 'PARRY'}
            </span>
            {hud.parryCooldown > 0 && (
              <span className="font-terminal text-[7.5px] text-[#9e907d] mt-0.5 leading-none">
                {hud.parryCooldown.toFixed(1)}s
              </span>
            )}
          </button>
          </div>

          {/* DASH / JUMP [Space] — lower-left of Primary Slash */}
          <div
            data-hud-edit-id="dash"
            className="absolute bottom-0 pointer-events-none"
            style={{
              width: `${orbSize}px`,
              height: `${orbSize}px`,
              right: isCompactLandscape ? '56px' : '90px',
              ...getHudElementStyle(hudLayout, 'dash'),
            }}
          >
            <button
              type="button"
              data-testid="touch-btn-dash"
              aria-label={hud.viewMode === 'isometric' ? 'Jump' : 'Dash Dodge'}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onDashOrJump();
              }}
              className="w-full h-full pointer-events-auto touch-none rounded-full border flex flex-col items-center justify-center active:scale-95 transition-transform"
              style={{
                backgroundColor: 'rgba(13, 18, 20, 0.80)',
                borderColor: hud.stamina >= 24 || hud.viewMode === 'isometric' ? '#68c9a8' : '#3a312c',
              }}
            >
              <span
                className={`font-terminal font-bold leading-none ${isCompactLandscape ? 'text-[8px]' : 'text-[9.5px]'}`}
                style={{
                  color: hud.stamina >= 24 || hud.viewMode === 'isometric' ? '#8de4c5' : '#8c7e6d',
                }}
              >
                {hud.viewMode === 'isometric' ? 'JUMP' : 'DASH'}
              </span>
            </button>
          </div>

          {/* PRIMARY SLASH [LMB / J] — Anchor bottom-right button (supports hold-to-combo) */}
          <div
            data-hud-edit-id="slash"
            className="absolute bottom-0 right-0 pointer-events-none"
            style={{
              width: `${primarySize}px`,
              height: `${primarySize}px`,
              ...getHudElementStyle(hudLayout, 'slash'),
            }}
          >
            <button
              type="button"
              data-testid="touch-btn-attack"
              aria-label="Katana Slash Attack"
              onPointerDown={handleAttackDown}
              onPointerUp={handleAttackUp}
              onPointerCancel={handleAttackUp}
              className="w-full h-full pointer-events-auto touch-none rounded-full border-2 flex flex-col items-center justify-center transition-transform duration-100"
              style={{
                transform: attackPressed ? 'scale(0.93)' : 'scale(1)',
                background: attackPressed
                  ? 'radial-gradient(circle at 40% 35%, #e56258 0%, #922825 78%)'
                  : 'radial-gradient(circle at 40% 35%, rgba(208, 76, 68, 0.90) 0%, rgba(112, 30, 32, 0.88) 78%)',
                borderColor: hud.riposteReady ? '#fde047' : '#f4c6bc',
                boxShadow: attackPressed
                  ? '0 0 22px rgba(220, 88, 80, 0.65)'
                  : '0 4px 16px rgba(0, 0, 0, 0.55)',
              }}
            >
              <svg
                viewBox="0 0 28 28"
                className={isCompactLandscape ? 'w-4 h-4' : 'w-7 h-7'}
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 22 L21 6 L23.5 8.5 L8 23.5 Z"
                  fill="#fdf5e6"
                  stroke="#290f11"
                  strokeWidth="1"
                />
                <path d="M7 18 L11 22" stroke="#f5d27a" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span className={`font-terminal font-bold tracking-wider text-[#fff7eb] leading-none mt-0.5 ${isCompactLandscape ? 'text-[8px]' : 'text-[9.5px]'}`}>
                SLASH
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
