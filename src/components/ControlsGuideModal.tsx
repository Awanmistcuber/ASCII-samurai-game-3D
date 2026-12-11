import React, { useEffect, useState } from 'react';
import pcLayoutImg from '../assets/images/keybind_layout_final_1796810084042.jpg';
import mobileLayoutImg from '../assets/images/mobile_touch_layout_final_1796810216948.jpg';

type ControlPlatformTab = 'pc' | 'mobile';

interface ControlsGuideModalProps {
  defaultPlatform: ControlPlatformTab;
  mode: 'launch' | 'reference';
  isCompactLandscape: boolean;
  onContinue: () => void;
}

export const ControlsGuideModal: React.FC<ControlsGuideModalProps> = ({
  defaultPlatform,
  mode,
  isCompactLandscape,
  onContinue,
}) => {
  const [platform, setPlatform] = useState<ControlPlatformTab>(defaultPlatform);
  const [imgFailed, setImgFailed] = useState<{ pc: boolean; mobile: boolean }>({
    pc: false,
    mobile: false,
  });

  useEffect(() => {
    setPlatform(defaultPlatform);
  }, [defaultPlatform]);

  const activeImg = platform === 'pc' ? pcLayoutImg : mobileLayoutImg;
  const activeFailed = imgFailed[platform];

  return (
    <div
      data-testid="controls-guide-modal"
      className="fixed inset-0 z-40 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(7, 6, 10, 0.88)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Samurai Controls Guide"
    >
      <div className="w-full max-w-5xl max-h-full flex flex-col border border-[#4a3e36] bg-[#131116] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header with PC / Mobile Layout Switcher */}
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
              {mode === 'launch' ? 'Samurai Controls Briefing' : 'Controls Layout'}
            </h2>
            {!isCompactLandscape && (
              <p className="text-[11px] sm:text-xs font-terminal text-[#a89a86] mt-0.5 truncate">
                {platform === 'pc'
                  ? 'WASD & Arrows move · Mouse & ergonomic ring for combat · Reopen anytime from Pause'
                  : 'Left stick moves · Swipe screen to look (1P) or tap to aim (2.5D) · Right arc for combat'}
              </p>
            )}
          </div>

          {/* Interactive Platform Switcher */}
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
              className={`min-h-[34px] sm:min-h-[36px] px-3 sm:px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                platform === 'pc'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              PC Keyboard &amp; Mouse
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={platform === 'mobile'}
              data-testid="controls-tab-mobile"
              onClick={() => setPlatform('mobile')}
              className={`min-h-[34px] sm:min-h-[36px] px-3 sm:px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                platform === 'mobile'
                  ? 'bg-[#c84b44] text-[#fff8ef]'
                  : 'text-[#b5a795] hover:text-[#f3eadc]'
              }`}
            >
              Mobile Touch
            </button>
          </div>
        </div>

        {/* Smooth Touch-Scrollable Infographic Viewport */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y flex flex-col items-center justify-center bg-[#0b0a0d] ${
            isCompactLandscape ? 'p-2' : 'p-3 sm:p-5'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {!activeFailed ? (
            <div className="w-full max-w-4xl flex items-center justify-center">
              <img
                key={platform}
                src={activeImg}
                alt={
                  platform === 'pc'
                    ? 'Kaze no Ken ergonomic PC keyboard and mouse keybinding layout'
                    : 'Kaze no Ken mobile and tablet landscape touch controller layout'
                }
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgFailed((prev) => ({
                    ...prev,
                    [platform]: true,
                  }))
                }
                className={`w-full h-auto object-contain border border-[#2c2522] shadow-xl ${
                  isCompactLandscape ? 'max-h-[58dvh]' : 'max-h-[64dvh]'
                }`}
              />
            </div>
          ) : (
            <div className="w-full max-w-3xl border border-[#3a312c] bg-[#16131a] p-5 text-left space-y-3">
              <h3 className="font-display text-base font-bold text-[#f5d27a]">
                {platform === 'pc' ? 'PC Keyboard & Mouse Controls' : 'Mobile Touch Controls'}
              </h3>
              {platform === 'pc' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-terminal text-[#d6cab7]">
                  <div>W A S D / Arrows — Move &amp; Turn</div>
                  <div>Shift / Space — Dash / Jump (2.5D)</div>
                  <div>Left-Click / J — Katana 3-Hit Slash</div>
                  <div>Right-Click / K — Perfect Parry (1.85×)</div>
                  <div>1 / 2 / 3 — Kaze, Hi, Rai Stances</div>
                  <div>4 / Scroll — Cycle Forged Swords</div>
                  <div>E / L — Elemental Skill · Q / ; — Burst</div>
                  <div>R — Blade Wave · B — Plunge · N — Cyclone</div>
                  <div>V — Ward Shield · F — Interact</div>
                  <div>M — 1P/2.5D · Tab — Map · I — Armory · , — Bestiary · . — Mute</div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-terminal text-[#d6cab7]">
                  <div>Left Stick — 360° Move &amp; Strafe</div>
                  <div>Swipe Screen — Look (1P) / Tap Aim (2.5D)</div>
                  <div>SLASH (Hold) — 3-Hit Katana Combo</div>
                  <div>BURST / SKILL / PARRY / DASH — Right Arc</div>
                  <div>360° / WAVE / SLAM / ↺↻ — Top Art Row</div>
                  <div>Bottom Strip — Stances, Sword, Ward &amp; Interact</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Footer with Primary Continue CTA */}
        <div
          className={`shrink-0 flex items-center justify-between gap-3 border-t border-[#2e2724] bg-[#131116] ${
            isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3 sm:px-6 sm:py-3.5'
          }`}
        >
          <span className="text-[10.5px] sm:text-xs font-terminal text-[#9c8e7b] truncate">
            {mode === 'launch'
              ? platform === 'pc'
                ? 'Press Enter or Space to begin · View anytime in Pause Menu'
                : 'Tap Continue to enter the realm · View anytime in Pause Menu'
              : 'All bindings are active immediately upon closing'}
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
