import React, { useEffect, useState } from 'react';
import { SKILL_UNLOCK_LABELS, SkillId } from '../engine/progression';

type ControlPlatformTab = 'pc' | 'mobile';

interface ControlsGuideModalProps {
  defaultPlatform: ControlPlatformTab;
  mode: 'launch' | 'reference';
  isCompactLandscape: boolean;
  unlockedSkills?: SkillId[];
  shieldUnlocked?: boolean;
  swordsCount?: number;
  onContinue: () => void;
}

interface ControlBindingRow {
  key: string;
  action: string;
  detail: string;
}

const PC_STARTER_CONTROLS: ControlBindingRow[] = [
  { key: 'WASD / Arrows', action: 'Move & Look', detail: 'Navigate valleys, bridges & shrines' },
  { key: 'Left-Click / J', action: 'Katana Slash', detail: '3-hit flowing blade combo' },
  { key: 'Right-Click / K', action: 'Perfect Parry', detail: 'Negates incoming blow & empowers counter' },
  { key: 'Space / Shift', action: 'Dash / Jump', detail: 'Evade peril or leap across gaps' },
  { key: 'F', action: 'Interact', detail: 'Attune Shrines, claim Relics, enter Portals' },
];

const MOBILE_STARTER_CONTROLS: ControlBindingRow[] = [
  { key: 'Left Stick', action: 'Move', detail: '360° directional movement' },
  { key: 'Swipe Screen', action: 'Look / Aim', detail: 'Rotate camera (1P) or aim (2.5D)' },
  { key: 'SLASH (Hold)', action: 'Katana Slash', detail: 'Tap or hold for 3-hit combo' },
  { key: 'PARRY', action: 'Perfect Parry', detail: 'Block attacks & prime counter crit' },
  { key: 'DASH / JUMP', action: 'Evade / Leap', detail: 'Quick dodge or jump over drops' },
];

export const ControlsGuideModal: React.FC<ControlsGuideModalProps> = ({
  defaultPlatform,
  mode,
  isCompactLandscape,
  unlockedSkills = ['skill', 'stances-burst', 'blade-wave', 'cyclone', 'sky-plunge'],
  shieldUnlocked = false,
  swordsCount = 1,
  onContinue,
}) => {
  const [platform, setPlatform] = useState<ControlPlatformTab>(defaultPlatform);
  const [showExtraArts, setShowExtraArts] = useState(false);

  useEffect(() => {
    setPlatform(defaultPlatform);
  }, [defaultPlatform]);

  const starterRows = platform === 'pc' ? PC_STARTER_CONTROLS : MOBILE_STARTER_CONTROLS;

  const extraArtRows: ControlBindingRow[] = [];
  for (const id of unlockedSkills) {
    const info = SKILL_UNLOCK_LABELS[id];
    extraArtRows.push({
      key: platform === 'pc' ? info.key : info.title.split(' ')[0].toUpperCase(),
      action: info.title,
      detail: 'Available immediately via the HUD Arts Drawer or hotkey',
    });
  }
  if (platform === 'pc') {
    extraArtRows.push({
      key: 'X',
      action: 'Toggle Arts Drawer',
      detail: 'Show or collapse elemental stances & special skills',
    });
  } else {
    extraArtRows.push({
      key: 'ARTS',
      action: 'Toggle Arts Drawer',
      detail: 'Reveal stances, skill, burst, wave & 360° cyclone pads',
    });
  }
  if (swordsCount > 1) {
    extraArtRows.push({
      key: platform === 'pc' ? '4 / Scroll' : 'SWORD',
      action: 'Switch Forged Swords',
      detail: `${swordsCount} blades available in your armory`,
    });
  }
  if (shieldUnlocked) {
    extraArtRows.push({
      key: platform === 'pc' ? 'V' : 'WARD',
      action: 'Samurai Ward Shield',
      detail: 'Toggle protective ward barrier',
    });
  }

  return (
    <div
      data-testid="controls-guide-modal"
      className="fixed inset-0 z-40 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(7, 6, 10, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Samurai Controls Guide"
    >
      <div className="w-full max-w-2xl max-h-full flex flex-col border border-[#4a3e36] bg-[#131116] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header */}
        <div
          className={`shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-[#2e2724] bg-[#131116] ${
            isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3 sm:px-6 sm:py-4'
          }`}
        >
          <div className="min-w-0">
            <h2
              className={`font-display font-bold tracking-wide text-[#f6eee0] truncate ${
                isCompactLandscape ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
              }`}
            >
              {mode === 'launch' ? 'Samurai Basics' : 'Samurai Controls'}
            </h2>
            {!isCompactLandscape && (
              <p className="text-[11px] sm:text-xs font-terminal text-[#a89a86] mt-0.5 truncate">
                All samurai arts are unlocked — start with Move, Slash &amp; Parry, or expand Extra Arts anytime
              </p>
            )}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-[#0c0a0e] border border-[#2f2825] shrink-0"
            role="tablist"
            aria-label="Control Layout Platform"
          >
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'pc'}
              data-testid="controls-tab-pc"
              onClick={() => setPlatform('pc')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                platform === 'pc'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              Keyboard &amp; Mouse
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'mobile'}
              data-testid="controls-tab-mobile"
              onClick={() => setPlatform('mobile')}
              className={`min-h-[34px] px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                platform === 'mobile'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              Touchscreen
            </button>
          </div>
        </div>

        {/* Scrollable Clean Native Bindings List */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y bg-[#0e0c11] space-y-3 ${
            isCompactLandscape ? 'p-3' : 'p-4 sm:p-5'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div>
            <h3 className="font-terminal text-[11px] font-bold tracking-wider uppercase text-[#e5c896] mb-2">
              Core Combat &amp; Movement
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {starterRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-start gap-2.5 p-2.5 border border-[#2f2824] bg-[#16131a]"
                >
                  <span className="shrink-0 px-2 py-0.5 border border-[#5a493c] bg-[#211c24] font-terminal text-[11px] font-bold text-[#fef08a]">
                    {row.key}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[#f5ede0] leading-tight">
                      {row.action}
                    </div>
                    <div className="text-[11px] font-terminal text-[#9c8e7b] leading-snug mt-0.5">
                      {row.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Toggleable Extra Combat Arts Drawer */}
          <div className="border border-[#2b423e] bg-[#11191a]">
            <button
              type="button"
              data-testid="controls-extra-arts-toggle"
              aria-expanded={showExtraArts}
              onClick={() => setShowExtraArts((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer hover:bg-[#162122] transition-colors"
            >
              <span className="font-terminal text-[11px] font-bold tracking-wider uppercase text-[#5eead4]">
                Additional Combat Arts &amp; Shortcuts ({extraArtRows.length} Ready)
              </span>
              <span className="font-terminal text-xs text-[#99b8b2] shrink-0">
                {showExtraArts ? 'Hide ▲' : 'Show ▼'}
              </span>
            </button>

            {showExtraArts && (
              <div className="p-3 pt-1 border-t border-[#223533] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {extraArtRows.map((row) => (
                    <div
                      key={row.key}
                      className="flex items-start gap-2.5 p-2.5 border border-[#2c4f49] bg-[#122020]"
                    >
                      <span className="shrink-0 px-2 py-0.5 border border-[#3d7a70] bg-[#162926] font-terminal text-[11px] font-bold text-[#6ee7b7]">
                        {row.key}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[#ecfdf5] leading-tight">
                          {row.action}
                        </div>
                        <div className="text-[11px] font-terminal text-[#99b8b2] leading-snug mt-0.5">
                          {row.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {platform === 'pc' && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] font-terminal text-[#9c8e7b]">
                    <span>[M] Switch 1P 3D / 2.5D</span>
                    <span>[Tab] World Map</span>
                    <span>[I] Armory &amp; Realms</span>
                    <span>[O] Soundscape</span>
                    <span>[Esc] Pause</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Pinned Footer */}
        <div
          className={`shrink-0 flex items-center justify-between gap-3 border-t border-[#2e2724] bg-[#131116] ${
            isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3 sm:px-6 sm:py-3.5'
          }`}
        >
          <span className="text-[10.5px] sm:text-xs font-terminal text-[#9c8e7b] truncate">
            {mode === 'launch'
              ? platform === 'pc'
                ? 'Press Enter or Space to begin · View anytime in Pause Menu'
                : 'Tap Continue to enter the realm · Open ARTS anytime in HUD'
              : 'All arts unlocked & ready in your drawer'}
          </span>

          <button
            type="button"
            data-testid="controls-continue-btn"
            onClick={onContinue}
            className="min-h-[44px] px-5 sm:px-7 py-2 bg-[#c84b44] hover:bg-[#dc5850] active:scale-[0.98] text-[#fff8ef] font-semibold text-xs sm:text-sm tracking-wide rounded-sm transition-transform duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
          >
            {mode === 'launch' ? 'Continue to Game' : 'Back'}
          </button>
        </div>
      </div>
    </div>
  );
};
