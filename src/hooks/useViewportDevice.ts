import { useEffect, useState } from 'react';
import { TouchControlsMode } from '../engine/types';

export interface ViewportDeviceInfo {
  width: number;
  height: number;
  isPortrait: boolean;
  hasTouch: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isCompactLandscape: boolean;
  needsLandscapeRotation: boolean;
  autoTouchControls: boolean;
}

function detectTouchCapability(): boolean {
  if (typeof window === 'undefined') return false;
  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const maxTouch = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  return coarsePointer || maxTouch > 0 || 'ontouchstart' in window;
}

function readViewportDevice(): ViewportDeviceInfo {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      isPortrait: false,
      hasTouch: false,
      isPhone: false,
      isTablet: false,
      isCompactLandscape: false,
      needsLandscapeRotation: false,
      autoTouchControls: false,
    };
  }

  const width = window.innerWidth;
  const height = window.innerHeight;
  const minDim = Math.min(width, height);
  const maxDim = Math.max(width, height);
  const isPortrait = height > width;
  const hasTouch = detectTouchCapability();

  // Smartphones have a short edge <= 540px in both portrait and landscape
  const isPhone = minDim <= 540;
  // Tablets span ~600px–1024px short edge (iPad Mini / Air / Pro / Android tablets)
  const isTablet = !isPhone && minDim <= 1024 && (hasTouch || maxDim <= 1366);
  // Phone-height landscape viewport (e.g. 667x375, 844x390, 915x412)
  const isCompactLandscape = !isPortrait && height <= 560;
  // Portrait phones (< 700px wide & taller than wide) must rotate to landscape to play
  const needsLandscapeRotation = isPortrait && width < 700;
  // Automatically activate the on-screen controller on phones, tablets, or coarse-pointer screens
  const autoTouchControls = hasTouch || isPhone || isCompactLandscape || (isTablet && width <= 1180);

  return {
    width,
    height,
    isPortrait,
    hasTouch,
    isPhone,
    isTablet,
    isCompactLandscape,
    needsLandscapeRotation,
    autoTouchControls,
  };
}

export function resolveTouchControlsEnabled(
  mode: TouchControlsMode,
  device: ViewportDeviceInfo
): boolean {
  if (mode === 'on') return true;
  if (mode === 'off') return false;
  return device.autoTouchControls;
}

export function useViewportDevice(): ViewportDeviceInfo {
  const [info, setInfo] = useState<ViewportDeviceInfo>(() => readViewportDevice());

  useEffect(() => {
    const update = () => {
      setInfo(readViewportDevice());
    };

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mq =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    if (mq?.addEventListener) {
      mq.addEventListener('change', update);
    }
    const visualVp = window.visualViewport;
    if (visualVp) {
      visualVp.addEventListener('resize', update);
    }

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (mq?.removeEventListener) {
        mq.removeEventListener('change', update);
      }
      if (visualVp) {
        visualVp.removeEventListener('resize', update);
      }
    };
  }, []);

  return info;
}
