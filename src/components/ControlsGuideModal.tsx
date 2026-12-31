import React, { useEffect, useState } from 'react';
import { RealmGuidePlan } from '../engine/guideway';
import { SKILL_UNLOCK_LABELS, SkillId } from '../engine/progression';

type ControlPlatformTab = 'pc' | 'mobile';
type GuideTab = 'mission' | 'pc' | 'mobile';

interface ControlsGuideModalProps {
  defaultPlatform: ControlPlatformTab;
  defaultTab?: GuideTab;
  mode: 'launch' | 'reference';
  isCompactLandscape: boolean;
  unlockedSkills?: SkillId[];
  shieldUnlocked?: boolean;
  swordsCount?: number;
  realmPlan?: RealmGuidePlan;
  onContinue: () => void;
}

interface ControlBindingRow {
  key: string;
  action: string;
  detail: string;
}

const SYMBOL_LEGEND: Array<{ icon: string; color: string; label: string; desc: string }> = [
  { icon: '◆', color: '#facc15', label: 'Golden Guideway', desc: 'Ground chevrons & compass diamond pointing to your next goal' },
  { icon: '!', color: '#fb7185', label: 'Unpurified Shrine', desc: 'Approach Torii gate and press [F] to purify' },
  { icon: 'T', color: '#5eead4', label: 'Attuned Shrine', desc: 'Completed shrine or trail station checkpoint' },
  { icon: '★', color: '#fde047', label: 'Monument Landmark', desc: 'Walk inside sacred halls for sanctuary & lore' },
  { icon: 'C', color: '#34d399', label: 'Secret Cave', desc: 'Hidden passage revealed in Red Canyon Abyss' },
  { icon: '◉', color: '#c084fc', label: 'Realm Portal', desc: 'Opens after claiming the relic — travel onward' },
];

const PC_STARTER_CONTROLS: ControlBindingRow[] = [
  { key: 'WASD / Arrows', action: 'Move & Look', detail: 'Navigate valleys, bridges & shrines' },
  { key: 'Left-Click / J', action: 'Katana Slash', detail: '3-hit flowing blade combo' },
  { key: 'Right-Click / K', action: 'Perfect Parry', detail: 'Negates incoming blow & empowers counter' },
  { key: 'Space / Shift', action: 'Jump / Dash', detail: 'Space jumps in all modes; Shift dashes to evade' },
  { key: 'F', action: 'Interact', detail: 'Attune Shrines, claim Relics, enter Portals' },
  { key: 'H', action: 'Mission Guide', detail: 'Show or hide your step-by-step Guideway card' },
];

const MOBILE_STARTER_CONTROLS: ControlBindingRow[] = [
  { key: 'Left Stick', action: 'Move', detail: '360° directional movement' },
  { key: 'Swipe Screen', action: 'Look / Aim', detail: 'Rotate camera (1P) or aim (2.5D)' },
  { key: 'SLASH (Hold)', action: 'Katana Slash', detail: 'Tap or hold for 3-hit combo' },
  { key: 'PARRY', action: 'Perfect Parry', detail: 'Block attacks & prime counter crit' },
  { key: 'DASH / JUMP', action: 'Evade / Leap', detail: 'Quick dodge or jump over drops' },
  { key: 'GUIDE', action: 'Mission Guide', detail: 'Tap ◆ Guide to review steps anytime' },
];

export const ControlsGuideModal: React.FC<ControlsGuideModalProps> = ({
  defaultPlatform,
  defaultTab,
  mode,
  isCompactLandscape,
  unlockedSkills = ['skill', 'stances-burst', 'blade-wave', 'cyclone', 'sky-plunge'],
  shieldUnlocked = false,
  swordsCount = 1,
  realmPlan,
  onContinue,
}) => {
  const [activeTab, setActiveTab] = useState<GuideTab>(defaultTab ?? defaultPlatform);
  const [showExtraArts, setShowExtraArts] = useState(false);

  useEffect(() => {
    setActiveTab(defaultTab ?? defaultPlatform);
  }, [defaultPlatform, defaultTab]);

  const platform: ControlPlatformTab = activeTab === 'mobile' ? 'mobile' : 'pc';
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
      aria-label="Samurai Guideway and Controls"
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
              {mode === 'launch' ? 'Samurai Guideway' : 'Guide & Controls'}
            </h2>
            {!isCompactLandscape && (
              <p className="text-[11px] sm:text-xs font-terminal text-[#a89a86] mt-0.5 truncate">
                {realmPlan ? realmPlan.purpose : 'Follow the golden path, purify shrines, defeat foes, and enter portals.'}
              </p>
            )}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-[#0c0a0e] border border-[#2f2825] shrink-0"
            role="tablist"
            aria-label="Guideway Tabs"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mission'}
              data-testid="controls-tab-mission"
              onClick={() => setActiveTab('mission')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'mission'
                  ? 'bg-[#b45309] text-[#fffbeb]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              Mission
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pc'}
              data-testid="controls-tab-pc"
              onClick={() => setActiveTab('pc')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'pc'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              PC Keys
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'mobile'}
              data-testid="controls-tab-mobile"
              onClick={() => setActiveTab('mobile')}
              className={`min-h-[34px] px-2.5 sm:px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'mobile'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              Touch
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y bg-[#0e0c11] space-y-3 ${
            isCompactLandscape ? 'p-3' : 'p-4 sm:p-5'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* Compact Mission Preview Banner shown right away on game launch when viewing controls */}
          {mode === 'launch' && activeTab !== 'mission' && realmPlan && (
            <div
              data-testid="launch-mission-banner"
              className="border border-[#785a28] bg-[#1a150e] px-3 py-2.5"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-terminal text-[10.5px] font-bold tracking-wider uppercase text-[#facc15]">
                  ◆ Your First Mission · {realmPlan.headline}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('mission')}
                  className="font-terminal text-[10px] underline decoration-dotted text-[#fde68a] hover:text-white cursor-pointer shrink-0"
                >
                  Full Guide →
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] font-terminal text-[#ede0c8]">
                {realmPlan.steps.slice(0, 3).map((step, idx) => (
                  <div key={step.id} className="flex items-start gap-1.5">
                    <span className="text-[#facc15] font-bold shrink-0">{idx + 1}.</span>
                    <span className="leading-tight">{step.title}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'mission' ? (
            <div className="space-y-3">
              {/* Active Realm Mission Checklist */}
              {realmPlan && (
                <div>
                  <h3 className="font-terminal text-[11px] font-bold tracking-wider uppercase text-[#facc15] mb-2">
                    ◆ {realmPlan.headline} — Step-by-Step
                  </h3>
                  <div className="space-y-1.5">
                    {realmPlan.steps.map((step, idx) => {
                      const done = step.status === 'done';
                      const active = step.status === 'active';
                      return (
                        <div
                          key={step.id}
                          className="flex items-start gap-2.5 p-2.5 border"
                          style={{
                            borderColor: done ? '#285e52' : active ? '#8c6b27' : '#2a2422',
                            backgroundColor: done
                              ? 'rgba(13, 33, 28, 0.85)'
                              : active
                                ? 'rgba(32, 24, 12, 0.90)'
                                : 'rgba(20, 17, 23, 0.85)',
                          }}
                        >
                          <span
                            className="shrink-0 w-5 h-5 flex items-center justify-center border font-terminal text-[11px] font-bold"
                            style={{
                              borderColor: done ? '#34d399' : active ? '#facc15' : '#4a403a',
                              color: done ? '#6ee7b7' : active ? '#fef08a' : '#8c7f70',
                            }}
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="text-xs sm:text-sm font-semibold leading-tight"
                                style={{ color: done ? '#a7f3d0' : active ? '#fef3c7' : '#d6cab7' }}
                              >
                                {step.title}
                              </span>
                              {step.progressText && (
                                <span
                                  className="font-terminal text-[10px] font-bold tabular-nums shrink-0"
                                  style={{ color: done ? '#6ee7b7' : active ? '#facc15' : '#8c7f70' }}
                                >
                                  {step.progressText}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-terminal text-[#b8a995] leading-snug mt-0.5">
                              {step.detail}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2 px-2.5 py-1.5 border border-[#2f2824] bg-[#16131a] font-terminal text-[11px] text-[#e5c896]">
                    Tip: {realmPlan.tip}
                  </p>
                </div>
              )}

              {/* Compass & World Symbol Legend */}
              <div>
                <h3 className="font-terminal text-[11px] font-bold tracking-wider uppercase text-[#5eead4] mb-2">
                  Compass &amp; Map Symbols
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SYMBOL_LEGEND.map((sym) => (
                    <div
                      key={sym.label}
                      className="flex items-start gap-2.5 p-2 border border-[#2f2824] bg-[#16131a]"
                    >
                      <span
                        className="shrink-0 w-6 h-6 flex items-center justify-center border border-[#3e352f] bg-[#0e0c11] font-terminal text-xs font-bold"
                        style={{ color: sym.color }}
                      >
                        {sym.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f5ede0] leading-tight">
                          {sym.label}
                        </div>
                        <div className="text-[10.5px] font-terminal text-[#9c8e7b] leading-snug mt-0.5">
                          {sym.desc}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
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
                        <span>[H] Guideway Card</span>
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
            </>
          )}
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
                ? 'Follow the glowing golden chevrons in-world · Toggle guide with [H]'
                : 'Follow the golden chevrons · Tap ◆ Guide anytime in HUD'
              : 'Press [H] during play to toggle the Mission Guideway card'}
          </span>

          <button
            type="button"
            data-testid="controls-continue-btn"
            onClick={onContinue}
            className="min-h-[44px] px-5 sm:px-7 py-2 bg-[#c84b44] hover:bg-[#dc5850] active:scale-[0.98] text-[#fff8ef] font-semibold text-xs sm:text-sm tracking-wide rounded-sm transition-transform duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
          >
            {mode === 'launch' ? 'Begin Journey' : 'Back'}
          </button>
        </div>
      </div>
    </div>
  );
};

