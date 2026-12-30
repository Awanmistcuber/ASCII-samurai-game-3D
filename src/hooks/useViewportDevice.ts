import { useEffect, useState } from 'react';
import { TouchControlsMode } from '../engine/types';

export interface ViewportDeviceInfo {
  width: number;
  height: number;
  isPortrait: boolean;
  hasTouch: boolean;
  isPhone: boolean;
  isTablet: boolean;
  isMobileOrTablet: boolean;
  isCompactLandscape: boolean;
  needsLandscapeRotation: boolean;
  autoTouchControls: boolean;
}

export interface DeviceClassificationInput {
  width: number;
  height: number;
  hasTouch: boolean;
  coarsePointer: boolean;
  canHover: boolean;
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

/**
 * Pure mobile/tablet vs laptop/desktop classification.
 * Ensures laptops/desktops (including 1366x768 screens and touchscreen laptops
 * with a fine pointer/hover) are never treated as tablets or forced fullscreen.
 */
export function classifyViewportDevice(input: DeviceClassificationInput): ViewportDeviceInfo {
  const { width, height, hasTouch, coarsePointer, canHover, userAgent, platform, maxTouchPoints } =
    input;
  const minDim = Math.min(width, height);
  const isPortrait = height > width;

  const isIphoneOrIpod = /iPhone|iPod/i.test(userAgent);
  const isAndroidMobile = /Android/i.test(userAgent) && /Mobile/i.test(userAgent);
  const isAndroidTablet = /Android/i.test(userAgent) && !/Mobile/i.test(userAgent);
  const isIpad =
    /iPad/i.test(userAgent) || (/Mac/i.test(platform) && maxTouchPoints > 1);
  const isExplicitMobileUa =
    isIphoneOrIpod || isAndroidMobile || /webOS|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
  const isExplicitTabletUa = isIpad || isAndroidTablet || /Tablet|PlayBook|Silk/i.test(userAgent);

  // Primary touch-first pointer (phones & tablets report coarse pointer without mouse hover)
  const isTouchFirstDevice = coarsePointer && !canHover;

  const isPhone =
    isExplicitMobileUa || (!isExplicitTabletUa && minDim <= 540 && (isTouchFirstDevice || hasTouch));
  const isTablet =
    !isPhone && (isExplicitTabletUa || (isTouchFirstDevice && minDim > 540 && minDim <= 1024));
  const isMobileOrTablet = isPhone || isTablet;

  // Phone-height landscape viewport (e.g. 667x375, 844x390, 915x412)
  const isCompactLandscape = !isPortrait && height <= 560 && (isMobileOrTablet || minDim <= 540);
  // Portrait phones (< 700px wide & taller than wide) must rotate to landscape before loading/playing
  const needsLandscapeRotation = isPortrait && (isPhone || width < 700);
  // Activate on-screen touch controller on real mobile/tablet devices or narrow touch screens
  const autoTouchControls = isMobileOrTablet || isCompactLandscape || (isTouchFirstDevice && width <= 1180);

  return {
    width,
    height,
    isPortrait,
    hasTouch,
    isPhone,
    isTablet,
    isMobileOrTablet,
    isCompactLandscape,
    needsLandscapeRotation,
    autoTouchControls,
  };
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
      isMobileOrTablet: false,
      isCompactLandscape: false,
      needsLandscapeRotation: false,
      autoTouchControls: false,
    };
  }

  const vp = window.visualViewport;
  const width = Math.round(vp?.width || window.innerWidth);
  const height = Math.round(vp?.height || window.innerHeight);

  const coarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const canHover =
    typeof window.matchMedia === 'function' && window.matchMedia('(hover: hover)').matches;
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const hasTouch = coarsePointer || maxTouchPoints > 0 || 'ontouchstart' in window;
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';

  return classifyViewportDevice({
    width,
    height,
    hasTouch,
    coarsePointer,
    canHover,
    userAgent,
    platform,
    maxTouchPoints,
  });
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
    const mqHover =
      typeof window.matchMedia === 'function' ? window.matchMedia('(hover: hover)') : null;
    if (mqHover?.addEventListener) {
      mqHover.addEventListener('change', update);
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
      if (mqHover?.removeEventListener) {
        mqHover.removeEventListener('change', update);
      }
      if (visualVp) {
        visualVp.removeEventListener('resize', update);
      }
    };
  }, []);

  return info;
}
