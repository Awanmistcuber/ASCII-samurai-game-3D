import React from 'react';
import { SaveSlotSummary } from '../engine/types';

interface TitleOverlayProps {
  hasContinue: boolean;
  latestSave: SaveSlotSummary | null;
  bestScore: number;
  touchControlsActive: boolean;
  isCompactLandscape: boolean;
  onStartNew: () => void;
  onStartAlpine: () => void;
  onStartCanyon: () => void;
  onOpenZenMaps: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasContinue,
  latestSave,
  bestScore,
  touchControlsActive,
  isCompactLandscape,
  onStartNew,
  onStartAlpine,
  onStartCanyon,
  onOpenZenMaps,
  onContinue,
  onOpenSettings,
}) => {
  return (
    <div
      className={`fixed inset-0 z-20 flex flex-col justify-between pointer-events-none ${
        isCompactLandscape ? 'safe-inset-title-compact' : 'safe-inset-title'
      }`}
      style={{
        background:
          'linear-gradient(100deg, rgba(11, 10, 13, 0.92) 0%, rgba(11, 10, 13, 0.74) 48%, rgba(11, 10, 13, 0.22) 100%)',
      }}
    >
      {/* Top quiet metadata bar (no pills, no SaaS chrome) */}
      <div className="flex items-center justify-between gap-3 text-[11px] sm:text-xs tracking-wider text-[#b7aa96] hud-stroke">
        <span className="truncate">First-Person 3D &amp; 2.5D Micro-ASCII Samurai Action RPG</span>
        {bestScore > 0 && (
          <span className="font-terminal tabular-nums text-[#e3cba2] whitespace-nowrap shrink-0">
            Best Score {bestScore.toLocaleString()}
          </span>
        )}
      </div>

      {/* Asymmetric left-third Title Lockup over calm negative space */}
      <div className="max-w-lg pointer-events-auto my-auto">
        {/* Bespoke inline SVG crest & display lockup */}
        <svg
          viewBox="0 0 460 148"
          className={`w-full h-auto ${
            isCompactLandscape
              ? 'max-w-[270px] sm:max-w-[330px] mb-2'
              : 'max-w-[340px] sm:max-w-[400px] md:max-w-[440px] mb-4 md:mb-5'
          }`}
          role="img"
          aria-label="Kaze no Ken"
        >
          {/* Traditional Japanese Kamon crest + Torii geometry */}
          <g transform="translate(8, 12)">
            <circle
              cx="44"
              cy="44"
              r="38"
              fill="rgba(22, 16, 20, 0.85)"
              stroke="#c84b44"
              strokeWidth="2.5"
            />
            <circle
              cx="44"
              cy="44"
              r="31"
              fill="none"
              stroke="#e5c896"
              strokeWidth="1"
              strokeDasharray="3 4"
            />
            {/* Torii silhouette */}
            <path
              d="M18 28 Q44 22 70 28 L68 33 Q44 28 20 33 Z"
              fill="#dc5850"
            />
            <rect x="24" y="36" width="40" height="3.5" fill="#dc5850" />
            <rect x="29" y="31" width="4.5" height="32" fill="#e6d9c2" />
            <rect x="54.5" y="31" width="4.5" height="32" fill="#e6d9c2" />
            {/* Diagonal katana slash through crest */}
            <path
              d="M14 70 L72 16 L76 19 L20 73 Z"
              fill="#f7eedb"
              stroke="#0b0a0d"
              strokeWidth="1"
            />
          </g>

          {/* Display Title Typography */}
          <text
            x="112"
            y="64"
            fill="#f5ede0"
            stroke="#0b0a0d"
            strokeWidth="4"
            paintOrder="stroke fill"
            style={{
              fontFamily: "'Cinzel', Georgia, serif",
              fontSize: '42px',
              fontWeight: 700,
              letterSpacing: '0.06em',
            }}
          >
            KAZE NO KEN
          </text>
          <line x1="114" y1="80" x2="438" y2="80" stroke="#c84b44" strokeWidth="1.5" />
          <text
            x="114"
            y="104"
            fill="#d4c4aa"
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '13px',
              letterSpacing: '0.18em',
            }}
          >
            BLADE OF THE FIVE SHRINES
          </text>
          <text
            x="114"
            y="126"
            fill="#9b8d7a"
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              letterSpacing: '0.08em',
            }}
          >
            3D RAYCAST · 2.5D ISOMETRIC · MICRO-ASCII
          </text>
        </svg>

        <p
          className={`leading-relaxed text-[#cfc4b2] max-w-md hud-stroke ${
            isCompactLandscape ? 'text-xs mb-3.5 line-clamp-2' : 'text-sm mb-6 md:mb-8'
          }`}
        >
          Explore twelve realms rendered in dynamic-lit micro-ASCII. Wield Wind, Flame, and Thunder
          stances, climb 100-storey Mount Fuji, scale Alpine Peaks, or explore Red Canyon.
        </p>

        {/* Primary CTA cluster (>= 44px touch targets) */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartNew}
            className="min-h-[44px] px-6 py-2.5 bg-[#c84b44] hover:bg-[#dc5850] active:scale-[0.98] text-[#fdf8f0] font-semibold text-sm tracking-wide rounded-sm transition-transform duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
          >
            Start Game
          </button>

          <button
            type="button"
            data-zen-maps="true"
            onClick={onOpenZenMaps}
            className="min-h-[44px] px-5 py-2.5 bg-[#0f291c] hover:bg-[#143a27] active:scale-[0.98] border border-[#4ade80] text-[#dcfce7] font-semibold text-sm tracking-wide rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#86efac]"
          >
            Zen Maps (4)
          </button>

          <button
            type="button"
            data-start-alpine="true"
            onClick={onStartAlpine}
            className="min-h-[44px] px-5 py-2.5 bg-[#11212e] hover:bg-[#193042] active:scale-[0.98] border border-[#38bdf8] text-[#e0f2fe] font-semibold text-sm tracking-wide rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7dd3fc]"
          >
            Alpine Peaks
          </button>

          <button
            type="button"
            data-start-canyon="true"
            onClick={onStartCanyon}
            className="min-h-[44px] px-5 py-2.5 bg-[#2a140d] hover:bg-[#3d1c12] active:scale-[0.98] border border-[#f97316] text-[#ffedd5] font-semibold text-sm tracking-wide rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fdba74]"
          >
            Red Canyon
          </button>

          {hasContinue && latestSave && (
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[44px] px-5 py-2.5 bg-[#1d191e] hover:bg-[#29232b] border border-[#56493e] text-[#f0e6d5] font-medium text-sm rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5c896]"
            >
              Continue (Lv.{latestSave.level} · {latestSave.shrinesAttuned}/5)
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] px-5 py-2.5 bg-[#19151c] hover:bg-[#26212a] border border-[#5a4d42] text-[#e6dac6] font-medium text-sm rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5c896]"
          >
            Settings &amp; Saves
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="text-[11px] sm:text-xs font-terminal text-[#c8baa6] tracking-wide hud-stroke truncate">
        {touchControlsActive
          ? 'Left Stick Move · Swipe Look · Right Pad Slash / Parry / Dash · Open ARTS Drawer for Skills'
          : 'WASD / Arrows Move · LMB Slash · RMB Parry · Space Dash/Jump · X Arts Drawer · Tab Map'}
      </div>
    </div>
  );
};
