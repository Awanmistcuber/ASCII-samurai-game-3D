import React from 'react';
import { SaveSlotSummary } from '../engine/types';

interface TitleOverlayProps {
  hasContinue: boolean;
  latestSave: SaveSlotSummary | null;
  bestScore: number;
  onStartNew: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  hasContinue,
  latestSave,
  bestScore,
  onStartNew,
  onContinue,
  onOpenSettings,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-8 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(100deg, rgba(11, 10, 13, 0.90) 0%, rgba(11, 10, 13, 0.72) 42%, rgba(11, 10, 13, 0.20) 100%)',
      }}
    >
      {/* Top quiet metadata bar (no pills, no SaaS chrome) */}
      <div className="flex items-center justify-between text-xs tracking-wider text-[#b7aa96] hud-stroke">
        <span>First-Person 3D Micro-ASCII Samurai Action RPG</span>
        {bestScore > 0 && (
          <span className="font-terminal tabular-nums text-[#e3cba2]">
            Best Score {bestScore.toLocaleString()}
          </span>
        )}
      </div>

      {/* Asymmetric left-third Title Lockup over calm negative space */}
      <div className="max-w-lg pointer-events-auto my-auto">
        {/* Bespoke inline SVG crest & display lockup */}
        <svg
          viewBox="0 0 460 148"
          className="w-full max-w-[440px] h-auto mb-5"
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
            3D RAYCAST POV · 256x256 REALM · MICRO-ASCII
          </text>
        </svg>

        <p className="text-sm leading-relaxed text-[#cfc4b2] max-w-md mb-8 hud-stroke">
          Step into first-person 3D across five vast regions composed of thousands of micro-ASCII
          characters. Wield Wind, Flame, and Thunder stances to purify the five Torii Shrines.
        </p>

        {/* Primary CTA cluster (<= 3 actions) */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStartNew}
            className="px-6 py-3 bg-[#c84b44] hover:bg-[#dc5850] active:scale-[0.98] text-[#fdf8f0] font-semibold text-sm tracking-wide rounded-sm transition-transform duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
          >
            Start Game
          </button>

          {hasContinue && latestSave && (
            <button
              type="button"
              onClick={onContinue}
              className="px-5 py-3 bg-[#1d191e] hover:bg-[#29232b] border border-[#56493e] text-[#f0e6d5] font-medium text-sm rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5c896]"
            >
              Continue (Lv.{latestSave.level} · {latestSave.shrinesAttuned}/5)
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="px-5 py-3 bg-[#19151c] hover:bg-[#26212a] border border-[#5a4d42] text-[#e6dac6] font-medium text-sm rounded-sm transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5c896]"
          >
            Settings & Saves
          </button>
        </div>
      </div>

      {/* Single flat borderless control-hint line in bottom safe margin */}
      <div className="text-xs font-terminal text-[#c8baa6] tracking-wide hud-stroke">
        WASD Move/Strafe · Left/Right or Drag Look · Click / J Slash · E Skill · Q Burst · Space
        Dash · 1–3 Stance · F Interact · Tab Map · Esc Pause
      </div>
    </div>
  );
};
