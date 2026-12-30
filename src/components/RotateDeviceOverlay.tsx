import React, { useState } from 'react';
import { GamePhase } from '../engine/types';
import {
  isFullscreenApiSupported,
  nudgeIosAddressBar,
  requestFullscreenSafe,
} from '../hooks/useFullscreen';

interface RotateDeviceOverlayProps {
  phase: GamePhase;
  beforeLoading?: boolean;
  isIosDevice?: boolean;
}

export const RotateDeviceOverlay: React.FC<RotateDeviceOverlayProps> = ({
  phase,
  beforeLoading = false,
  isIosDevice = false,
}) => {
  const [hintText, setHintText] = useState<string | null>(null);
  const canRequestApi =
    typeof document !== 'undefined' && isFullscreenApiSupported(document);

  const handleTryLandscapeLock = async () => {
    if (isIosDevice && !canRequestApi) {
      nudgeIosAddressBar();
      setHintText(
        'Turn your iPhone sideways (turn off Portrait Orientation Lock in Control Center). For true full screen, tap Share → Add to Home Screen.'
      );
      return;
    }

    try {
      await requestFullscreenSafe(true);
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (mode: 'landscape') => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape');
        setHintText(null);
        return;
      }
      setHintText('Turn your phone sideways and ensure rotation lock is off.');
    } catch {
      setHintText('Please physically rotate your phone sideways (check OS rotation lock).');
    }
  };

  return (
    <div
      data-testid="rotate-device-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rotate-device-title"
      className="fixed inset-0 z-[60] flex h-[100dvh] flex-col items-center justify-center text-center select-none safe-inset-modal"
      style={{
        background:
          'radial-gradient(circle at 50% 35%, rgba(44, 21, 24, 0.94) 0%, rgba(11, 10, 13, 0.98) 68%)',
      }}
    >
      {/* Subtle Edo framing rule */}
      <div className="w-full max-w-[340px] border border-[#4a3b34] bg-[#120f15]/95 px-6 py-7 shadow-2xl">
        {/* Animated Phone-to-Landscape SVG Illustration */}
        <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="h-28 w-28 overflow-visible"
            aria-hidden="true"
          >
            {/* Outer subtle Edo compass ring */}
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#3b2f2a"
              strokeWidth="1.2"
              strokeDasharray="3 5"
            />
            {/* Curved rotation directional arrow */}
            <path
              d="M 90 36 A 38 38 0 0 0 36 28"
              fill="none"
              stroke="#e5c896"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="32,26 42,23 39,33" fill="#e5c896" />

            {/* Rotating smartphone body */}
            <g className="animate-phone-rotate" style={{ transformOrigin: '60px 60px' }}>
              <rect
                x="41"
                y="26"
                width="38"
                height="68"
                rx="6"
                fill="#19141d"
                stroke="#c84b44"
                strokeWidth="2.5"
              />
              {/* Inner ASCII screen preview */}
              <rect
                x="46"
                y="34"
                width="28"
                height="50"
                rx="2"
                fill="#0b0a0d"
                stroke="#4a3b34"
                strokeWidth="1"
              />
              {/* Tiny Torii mark inside phone */}
              <path d="M52 50 Q60 47 68 50 L67 52 Q60 50 53 52 Z" fill="#dc5850" />
              <rect x="54" y="54" width="12" height="1.5" fill="#dc5850" />
              <rect x="55.5" y="52" width="1.8" height="12" fill="#e5c896" />
              <rect x="62.7" y="52" width="1.8" height="12" fill="#e5c896" />
              {/* Home bar */}
              <line
                x1="54"
                y1="88"
                x2="66"
                y2="88"
                stroke="#8e7f6e"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        <p className="font-terminal text-[11px] tracking-[0.18em] text-[#e5c896] mb-1.5">
          KAZE NO KEN
        </p>

        <h1
          id="rotate-device-title"
          className="font-display text-2xl font-bold tracking-wide text-[#f6eee0] text-balance"
        >
          Rotate to Landscape
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#cfc3b0]">
          {beforeLoading
            ? 'Turn your phone sideways first to start loading the valley and view the bridge in landscape.'
            : 'Turn your phone sideways to play with full battlefield visibility and dual-thumb touch controls.'}
        </p>

        {phase === 'playing' && (
          <p className="mt-3 border-t border-[#2e2623] pt-3 font-terminal text-xs text-[#5eead4]">
            Battle paused safely · Rotate back to resume
          </p>
        )}

        <button
          type="button"
          onClick={handleTryLandscapeLock}
          className="mt-5 w-full min-h-[46px] px-4 py-2.5 bg-[#c84b44] hover:bg-[#dc5850] active:scale-[0.98] text-[#fdf8f0] text-sm font-semibold tracking-wide rounded-sm transition-transform cursor-pointer"
        >
          {isIosDevice && !canRequestApi
            ? 'How to Rotate & Full Screen'
            : 'Switch to Fullscreen Landscape'}
        </button>

        {hintText && (
          <p className="mt-2.5 font-terminal text-[11px] leading-snug text-[#c8baa6]">
            {hintText}
          </p>
        )}
      </div>
    </div>
  );
};
