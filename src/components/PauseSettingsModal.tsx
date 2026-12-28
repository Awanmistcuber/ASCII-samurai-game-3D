import React, { useState } from 'react';
import {
  countCustomLayoutEntries,
  DEFAULT_ROTATION_SENSITIVITY_3D,
  ROTATION_SENSITIVITY_MAX,
  ROTATION_SENSITIVITY_MIN,
} from '../engine/hudLayout';
import { JAPANESE_SOUNDSCAPES, SOUNDSCAPE_ORDER } from '../engine/soundtrack';
import {
  FontScale,
  GameSettings,
  LightingQuality,
  SaveSlotSummary,
  TERMINAL_THEMES,
  TerminalThemeId,
  TouchControlsMode,
} from '../engine/types';

interface PauseSettingsModalProps {
  isFromTitle: boolean;
  settings: GameSettings;
  saveSlots: SaveSlotSummary[];
  currentSeed: number;
  loadedChunks: number;
  totalTiles: number;
  onClose: () => void;
  onRestartWithSeed: (seed?: number) => void;
  onReturnToTitle: () => void;
  onSaveSlot: (slot: number) => void;
  onLoadSlot: (slot: number) => void;
  onDeleteSlot: (slot: number) => void;
  onExportSave: () => string;
  onImportSave: (json: string) => boolean;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onOpenBestiary: () => void;
  onOpenControls: () => void;
  onOpenLayoutEditor: () => void;
  fullscreenSupported?: boolean;
  fullscreenStandalone?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  bestiarySummary?: {
    defeatedUnique: number;
    totalEnemies: number;
    biomes: number;
    legends: number;
  };
}

const THEME_IDS: TerminalThemeId[] = ['edo-ink', 'midnight', 'amber-crt', 'jade-crt'];

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  isFromTitle,
  settings,
  saveSlots,
  currentSeed,
  loadedChunks,
  totalTiles,
  onClose,
  onRestartWithSeed,
  onReturnToTitle,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onExportSave,
  onImportSave,
  onUpdateSettings,
  onOpenBestiary,
  onOpenControls,
  onOpenLayoutEditor,
  fullscreenSupported = false,
  fullscreenStandalone = false,
  isFullscreen = false,
  onToggleFullscreen,
  bestiarySummary,
}) => {
  const [tab, setTab] = useState<'saves' | 'settings'>(isFromTitle ? 'settings' : 'saves');
  const [seedInput, setSeedInput] = useState(String(currentSeed));
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmClearSlot, setConfirmClearSlot] = useState<number | null>(null);
  const [confirmNewWorld, setConfirmNewWorld] = useState(false);

  const handleExport = () => {
    const json = onExportSave();
    setImportText(json);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(json).catch(() => {});
    }
    setFeedback('Save JSON exported into the box below.');
  };

  const handleImport = () => {
    if (!importText.trim()) {
      setFeedback('Paste a valid save JSON string first.');
      return;
    }
    const ok = onImportSave(importText);
    if (ok) {
      setFeedback('Save imported and loaded.');
    } else {
      setFeedback('Invalid save data format.');
    }
  };

  const handleStartSeed = () => {
    const parsed = Number(seedInput.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFeedback('Enter a positive numeric seed.');
      return;
    }
    onRestartWithSeed(Math.floor(parsed));
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.80)' }}
      role="dialog"
      aria-modal="true"
      aria-label={isFromTitle ? 'Settings and Saves' : 'Game Paused'}
    >
      <div className="w-full max-w-2xl max-h-full flex flex-col border border-[#4a3e36] bg-[#131116] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 border-b border-[#2e2724] px-3.5 py-2.5 sm:px-6 sm:py-4 bg-[#131116]">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-wide text-[#f6eee0] truncate">
              {isFromTitle ? 'Configuration & Saves' : 'Paused'}
            </h2>
            <p className="text-[10px] sm:text-xs font-terminal text-[#9c8e7b] mt-0.5 tabular-nums truncate">
              World Seed {currentSeed} · {totalTiles.toLocaleString()} Tiles · {loadedChunks} Active Chunks
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isFromTitle && fullscreenSupported && !fullscreenStandalone && !isFullscreen && onToggleFullscreen && (
              <button
                type="button"
                data-testid="pause-btn-fullscreen"
                onClick={onToggleFullscreen}
                className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 sm:py-2 bg-[#1c1720] hover:bg-[#2a2230] border border-[#e5c896]/70 text-[#f5d27a] text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0"
              >
                Fullscreen
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] sm:min-h-[40px] px-3.5 sm:px-4 py-1.5 sm:py-2 bg-[#c84b44] hover:bg-[#dc5850] text-[#fff8ef] text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              {isFromTitle ? 'Back to Title' : 'Resume'}
            </button>
          </div>
        </div>

        {/* Navigation Tabs + Bestiary & Lore Compendium Access */}
        <div className="shrink-0 flex flex-wrap items-center gap-1.5 sm:gap-2 px-3.5 py-2.5 sm:px-6 sm:py-3 border-b border-[#2a2320] bg-[#131116]">
          <button
            type="button"
            onClick={() => {
              setTab('saves');
              setConfirmNewWorld(false);
            }}
            className={`min-h-[36px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 border ${
              tab === 'saves'
                ? 'bg-[#251f23] border-[#c84b44] text-[#f8f0e3]'
                : 'bg-[#17141a] border-[#312a27] text-[#a99c8a] hover:text-[#ece4d6]'
            }`}
          >
            Save &amp; Load
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('settings');
              setConfirmClearSlot(null);
            }}
            className={`min-h-[36px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 border ${
              tab === 'settings'
                ? 'bg-[#251f23] border-[#c84b44] text-[#f8f0e3]'
                : 'bg-[#17141a] border-[#312a27] text-[#a99c8a] hover:text-[#ece4d6]'
            }`}
          >
            Settings
          </button>
          <button
            type="button"
            onClick={onOpenControls}
            className="min-h-[36px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 border border-[#4a4158] bg-[#1b1722] hover:bg-[#262030] text-[#d8c8f5] sm:ml-auto"
          >
            Controls
          </button>
          <button
            type="button"
            onClick={onOpenBestiary}
            className="min-h-[36px] px-3 sm:px-4 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap shrink-0 border border-[#8c7040] bg-[#211b18] hover:bg-[#2d241e] text-[#f5d27a]"
          >
            Bestiary &amp; Lore
            {bestiarySummary ? (
              <span className="ml-1.5 font-terminal text-[10px] text-[#d8c49a] tabular-nums">
                ({bestiarySummary.defeatedUnique}/{bestiarySummary.totalEnemies})
              </span>
            ) : null}
          </button>
        </div>

        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-6"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >

        {feedback && (
          <div className="mb-4 px-3 py-2 bg-[#1e1a1c] border border-[#6e5a44] text-xs font-terminal text-[#f1d9a8]">
            {feedback}
          </div>
        )}

        {tab === 'saves' ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {saveSlots.map((slot) => (
                <div
                  key={slot.slot}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-[#19161c] border border-[#312a27]"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#f3eadc]">
                      Slot {slot.slot + 1} {slot.slot === 0 ? '(Auto-Save)' : ''}
                    </div>
                    {slot.exists ? (
                      <div className="text-xs font-terminal text-[#a89a86] tabular-nums mt-0.5">
                        Lv.{slot.level} · {slot.biomeName} · Shrines {slot.shrinesAttuned}/
                        {slot.totalShrines} · Score {slot.score.toLocaleString()}
                      </div>
                    ) : (
                      <div className="text-xs font-terminal text-[#7a6f62] mt-0.5">Empty Slot</div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {!isFromTitle && (
                      <button
                        type="button"
                        onClick={() => {
                          onSaveSlot(slot.slot);
                          setFeedback(`Saved progress to Slot ${slot.slot + 1}.`);
                        }}
                        className="px-3 py-1.5 bg-[#2a2428] hover:bg-[#3a3136] border border-[#56483e] text-xs font-medium text-[#f2e8d6] cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Save
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!slot.exists}
                      onClick={() => onLoadSlot(slot.slot)}
                      className="px-3 py-1.5 bg-[#1e2926] hover:bg-[#273934] disabled:opacity-40 disabled:cursor-not-allowed border border-[#3d5c53] text-xs font-medium text-[#c2f2e4] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Load
                    </button>
                    {slot.exists &&
                      (confirmClearSlot === slot.slot ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`confirm-clear-slot-${slot.slot}`}
                            onClick={() => {
                              onDeleteSlot(slot.slot);
                              setConfirmClearSlot(null);
                              setFeedback(`Cleared Slot ${slot.slot + 1}.`);
                            }}
                            className="px-2.5 py-1.5 bg-[#7f1d1d] hover:bg-[#991b1b] border border-[#ef4444] text-xs font-semibold text-[#fef2f2] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Confirm Clear
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearSlot(null)}
                            className="px-2.5 py-1.5 bg-[#1b171d] hover:bg-[#27222a] border border-[#453a34] text-xs text-[#d6cab7] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`clear-slot-${slot.slot}`}
                          onClick={() => setConfirmClearSlot(slot.slot)}
                          className="px-2.5 py-1.5 bg-[#26191a] hover:bg-[#3a2224] border border-[#593033] text-xs text-[#f0a8a8] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Clear
                        </button>
                      ))}
                  </div>
                </div>
              ))}
            </div>

            {/* JSON Save Export / Import */}
            <div className="pt-3 border-t border-[#2d2623]">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="save-json-field" className="text-xs font-semibold text-[#cfc2ae]">
                  Backup Save JSON
                </label>
                <div className="flex gap-2">
                  {!isFromTitle && (
                    <button
                      type="button"
                      onClick={handleExport}
                      className="px-3 py-1 bg-[#221d23] hover:bg-[#2f2830] border border-[#453a34] text-xs text-[#e8dcc8] cursor-pointer"
                    >
                      Export Current
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleImport}
                    className="px-3 py-1 bg-[#221d23] hover:bg-[#2f2830] border border-[#453a34] text-xs text-[#e8dcc8] cursor-pointer"
                  >
                    Import & Play
                  </button>
                </div>
              </div>
              <textarea
                id="save-json-field"
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                rows={2}
                placeholder="Paste exported save JSON here to restore across devices..."
                className="w-full p-2.5 bg-[#0e0c10] border border-[#352d29] font-terminal text-xs text-[#d6cab7] focus:outline-none focus:border-[#c84b44]"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Terminal Palette */}
            <div>
              <span className="block text-xs font-semibold text-[#cfc2ae] mb-2">
                Terminal Color Palette
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEME_IDS.map((tid) => {
                  const t = TERMINAL_THEMES[tid];
                  const active = settings.theme === tid;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onUpdateSettings({ theme: tid })}
                      className={`px-3 py-2 text-xs font-medium border text-left cursor-pointer ${
                        active
                          ? 'bg-[#261f23] border-[#c84b44] text-[#fff6ea]'
                          : 'bg-[#18151b] border-[#312a27] text-[#b4a796] hover:text-[#ece4d6]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lighting & Font Scale */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-[#cfc2ae] mb-2">
                  Dynamic Lighting Engine
                </span>
                <div className="flex gap-2">
                  {(['raycast', 'fast'] as LightingQuality[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings({ lightingQuality: mode })}
                      className={`flex-1 px-3 py-2 text-xs font-medium border cursor-pointer ${
                        settings.lightingQuality === mode
                          ? 'bg-[#261f23] border-[#c84b44] text-[#fff6ea]'
                          : 'bg-[#18151b] border-[#312a27] text-[#b4a796]'
                      }`}
                    >
                      {mode === 'raycast' ? 'Full Raycast Shadows' : 'Fast Radial'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#cfc2ae] mb-2">
                  ASCII Cell Size
                </span>
                <div className="flex gap-2">
                  {(['compact', 'standard', 'large'] as FontScale[]).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onUpdateSettings({ fontScale: sc })}
                      className={`flex-1 px-2.5 py-2 text-xs font-medium border capitalize cursor-pointer ${
                        settings.fontScale === sc
                          ? 'bg-[#261f23] border-[#c84b44] text-[#fff6ea]'
                          : 'bg-[#18151b] border-[#312a27] text-[#b4a796]'
                      }`}
                    >
                      {sc}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Toggles & Audio Volume */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ bloom: !settings.bloom })}
                className="px-3 py-2.5 bg-[#18151b] border border-[#312a27] flex items-center justify-between text-xs cursor-pointer"
              >
                <span>Bloom Halo</span>
                <span className="font-terminal text-[#e5c896]">
                  {settings.bloom ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ scanlines: !settings.scanlines })}
                className="px-3 py-2.5 bg-[#18151b] border border-[#312a27] flex items-center justify-between text-xs cursor-pointer"
              >
                <span>CRT Scanlines</span>
                <span className="font-terminal text-[#e5c896]">
                  {settings.scanlines ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ weatherEffects: !settings.weatherEffects })}
                className="px-3 py-2.5 bg-[#18151b] border border-[#312a27] flex items-center justify-between text-xs cursor-pointer"
              >
                <span>Weather & SFX</span>
                <span className="font-terminal text-[#e5c896]">
                  {settings.weatherEffects ? 'ON' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ muted: !settings.muted })}
                className="px-3 py-2.5 bg-[#18151b] border border-[#312a27] flex items-center justify-between text-xs cursor-pointer"
              >
                <span>Sound Audio</span>
                <span className="font-terminal text-[#e5c896]">
                  {settings.muted ? 'MUTED' : `${Math.round(settings.volume * 100)}%`}
                </span>
              </button>

              <button
                type="button"
                data-testid="settings-toggle-guideway"
                onClick={() =>
                  onUpdateSettings({ showGuideway: settings.showGuideway === false ? true : false })
                }
                className="px-3 py-2.5 bg-[#18151b] border border-[#312a27] flex items-center justify-between text-xs cursor-pointer sm:col-span-2"
              >
                <span>Golden Guideway Path (3D &amp; 2.5D)</span>
                <span
                  className="font-terminal font-bold"
                  style={{ color: settings.showGuideway !== false ? '#facc15' : '#8c7f70' }}
                >
                  {settings.showGuideway !== false ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            {/* Meditative Japanese Koto & Shakuhachi Ambient Soundscapes */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="block text-xs font-semibold text-[#cfc2ae]">
                  Koto &amp; Shakuhachi Soundscape
                </span>
                <span className="text-[10px] font-terminal text-[#9c8e7b]">
                  Cycle live with [O]
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {SOUNDSCAPE_ORDER.map((sid) => {
                  const sc = JAPANESE_SOUNDSCAPES[sid];
                  const active = settings.soundscape === sid;
                  return (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => onUpdateSettings({ soundscape: sid })}
                      className={`px-3 py-2 text-left border cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#261f23] border-[#d6b26f] text-[#fff6ea]'
                          : 'bg-[#18151b] border-[#312a27] text-[#b4a796] hover:text-[#ece4d6]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-semibold truncate">{sc.label}</span>
                        <span className="text-[10px] font-terminal text-[#e5c896] shrink-0">
                          {sc.japaneseName}
                        </span>
                      </div>
                      <div className="text-[10px] font-terminal text-[#8f8270] truncate mt-0.5">
                        {sc.scaleName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Virtual Touch Gamepad Mode */}
            <div>
              <span className="block text-xs font-semibold text-[#cfc2ae] mb-2">
                On-Screen Touch Controller
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'auto', label: 'Auto (Touch)' },
                    { id: 'on', label: 'Always On' },
                    { id: 'off', label: 'Off' },
                  ] as Array<{ id: TouchControlsMode; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ touchControls: opt.id })}
                    className={`min-h-[40px] px-2.5 py-2 text-xs font-medium border cursor-pointer whitespace-nowrap ${
                      settings.touchControls === opt.id
                        ? 'bg-[#261f23] border-[#c84b44] text-[#fff6ea]'
                        : 'bg-[#18151b] border-[#312a27] text-[#b4a796]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Fullscreen Display Mode (Mobile, Tablet & Desktop) */}
            {fullscreenSupported && !fullscreenStandalone && onToggleFullscreen && (
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-[#18151b] border border-[#3a312c]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#f3e7d3]">
                      Fullscreen Display
                    </span>
                    <span
                      className={`px-1.5 py-0.5 border font-terminal text-[9.5px] ${
                        isFullscreen
                          ? 'border-[#5eead4]/60 bg-[#0d2422] text-[#5eead4]'
                          : 'border-[#4a3e36] bg-[#141118] text-[#a89a86]'
                      }`}
                    >
                      {isFullscreen ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <p className="font-terminal text-[10px] text-[#9b8d79] mt-0.5">
                    Hide Chrome address bar &amp; tabs on mobile/tablet for maximum playfield
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="settings-btn-fullscreen"
                  onClick={onToggleFullscreen}
                  className="min-h-[36px] px-3.5 py-1.5 border border-[#e5c896] bg-[#241e27] hover:bg-[#322936] text-xs font-semibold text-[#f5d27a] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                </button>
              </div>
            )}

            {/* 3D Rotation Sensitivity & Custom HUD / Controller Layout */}
            <div className="pt-3 border-t border-[#2d2623] space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="rotation-sensitivity-slider"
                    className="text-xs font-semibold text-[#cfc2ae]"
                  >
                    3D Rotation Sensitivity
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      data-testid="rotation-sensitivity-value"
                      className="font-terminal text-xs font-bold text-[#f5d27a] tabular-nums"
                    >
                      {settings.rotationSensitivity3D.toFixed(2)}×
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ rotationSensitivity3D: DEFAULT_ROTATION_SENSITIVITY_3D })
                      }
                      className="px-1.5 py-0.5 border border-[#3d332d] bg-[#18151b] hover:border-[#d6b26f] font-terminal text-[10px] text-[#cbbca6] cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
                <input
                  id="rotation-sensitivity-slider"
                  data-testid="rotation-sensitivity-slider"
                  type="range"
                  min={ROTATION_SENSITIVITY_MIN}
                  max={ROTATION_SENSITIVITY_MAX}
                  step={0.05}
                  value={settings.rotationSensitivity3D}
                  onChange={(e) =>
                    onUpdateSettings({ rotationSensitivity3D: Number(e.target.value) })
                  }
                  className="w-full accent-[#c84b44] cursor-pointer"
                />
                <div className="flex items-center justify-between gap-2 mt-1.5">
                  <span className="font-terminal text-[10px] text-[#8f8270]">
                    Applies to mouse look, touch drag, arrows &amp; turn buttons in 1P 3D
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {[0.5, 1.0, 1.5, 2.0].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => onUpdateSettings({ rotationSensitivity3D: val })}
                        className={`px-1.5 py-0.5 border font-terminal text-[10px] cursor-pointer ${
                          Math.abs(settings.rotationSensitivity3D - val) < 0.01
                            ? 'bg-[#261f23] border-[#c84b44] text-[#fff6ea]'
                            : 'bg-[#18151b] border-[#312a27] text-[#a99b88] hover:text-[#ece4d6]'
                        }`}
                      >
                        {val.toFixed(1)}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 bg-[#18151b] border border-[#3a312c]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#f3e7d3]">
                      HUD &amp; Controller Layout
                    </span>
                    {countCustomLayoutEntries(settings.hudLayout) > 0 && (
                      <span className="px-1.5 py-0.5 border border-[#5eead4]/50 bg-[#0d2422] font-terminal text-[9.5px] text-[#5eead4]">
                        {countCustomLayoutEntries(settings.hudLayout)} custom
                      </span>
                    )}
                  </div>
                  <p className="font-terminal text-[10px] text-[#9b8d79] mt-0.5">
                    Drag to reposition, resize, and adjust opacity for buttons and HUD panels
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {countCustomLayoutEntries(settings.hudLayout) > 0 && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ hudLayout: {} })}
                      className="px-2.5 py-2 border border-[#523535] bg-[#211618] hover:bg-[#312023] text-xs font-medium text-[#f2b8b5] cursor-pointer whitespace-nowrap"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="open-layout-editor-btn"
                    onClick={onOpenLayoutEditor}
                    className="px-3.5 py-2 bg-[#c84b44] hover:bg-[#dc5850] border border-[#e5c896] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap"
                  >
                    Customize Layout
                  </button>
                </div>
              </div>
            </div>

            {/* Procedural World Seed Generator */}
            <div className="pt-3 border-t border-[#2d2623]">
              <label htmlFor="world-seed-input" className="block text-xs font-semibold text-[#cfc2ae] mb-2">
                Generate New Procedural Realm Seed
              </label>
              <div className="flex gap-2">
                <input
                  id="world-seed-input"
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  className="flex-1 px-3 py-2 bg-[#0e0c10] border border-[#352d29] font-terminal text-xs text-[#ece4d6] focus:outline-none focus:border-[#c84b44]"
                />
                <button
                  type="button"
                  onClick={() => setSeedInput(String(Math.floor(100000 + Math.random() * 8999999)))}
                  className="px-3 py-2 bg-[#221d23] hover:bg-[#2f2830] border border-[#453a34] text-xs text-[#e8dcc8] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Randomize
                </button>
                <button
                  type="button"
                  onClick={handleStartSeed}
                  className="px-4 py-2 bg-[#c84b44] hover:bg-[#dc5850] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Launch Realm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer actions */}
        {!isFromTitle && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#2e2724] pt-4 mt-6">
            <button
              type="button"
              onClick={onReturnToTitle}
              className="px-4 py-2 bg-[#1a161c] hover:bg-[#262029] border border-[#3b322e] text-xs text-[#cbbda8] cursor-pointer whitespace-nowrap shrink-0"
            >
              Title Screen
            </button>

            {confirmNewWorld ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-terminal text-[11px] text-[#fca5a5]">
                  Discard current run?
                </span>
                <button
                  type="button"
                  data-testid="confirm-new-world-btn"
                  onClick={() => {
                    setConfirmNewWorld(false);
                    onRestartWithSeed();
                  }}
                  className="px-3.5 py-2 bg-[#991b1b] hover:bg-[#b91c1c] border border-[#ef4444] text-xs font-semibold text-[#fef2f2] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Confirm New World
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmNewWorld(false)}
                  className="px-3 py-2 bg-[#1b171d] hover:bg-[#27222a] border border-[#453a34] text-xs text-[#d6cab7] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="new-world-btn"
                onClick={() => setConfirmNewWorld(true)}
                className="px-4 py-2 bg-[#261c1d] hover:bg-[#382627] border border-[#61393b] text-xs text-[#f2b8b5] cursor-pointer whitespace-nowrap shrink-0"
              >
                New Procedural World
              </button>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
