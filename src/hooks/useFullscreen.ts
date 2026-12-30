import { useCallback, useEffect, useRef, useState } from 'react';

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitHTMLElement extends HTMLElement {
  webkitRequestFullscreen?: (options?: FullscreenOptions) => Promise<void> | void;
}

type LockableScreenOrientation = {
  lock?: (mode: 'landscape' | 'portrait' | 'natural' | 'any') => Promise<void>;
};

/** Checks whether the document is currently running in browser fullscreen (standard or WebKit). */
export function isFullscreenElementActive(doc?: Document): boolean {
  if (!doc) return false;
  const wDoc = doc as WebkitDocument;
  return Boolean(wDoc.fullscreenElement ?? wDoc.webkitFullscreenElement);
}

/** Checks whether the browser exposes a fullscreen API (standard or WebKit). */
export function isFullscreenApiSupported(doc?: Document): boolean {
  if (!doc) return false;
  const wDoc = doc as WebkitDocument;
  const el = doc.documentElement as WebkitHTMLElement | null;
  if (!el) return false;
  const hasMethod =
    typeof el.requestFullscreen === 'function' ||
    typeof el.webkitRequestFullscreen === 'function';
  if (!hasMethod) return false;
  if (typeof wDoc.fullscreenEnabled === 'boolean') return wDoc.fullscreenEnabled;
  if (typeof wDoc.webkitFullscreenEnabled === 'boolean') return wDoc.webkitFullscreenEnabled;
  return true;
}

/** Detects installed home-screen / standalone mode where browser chrome is already hidden. */
export function isStandaloneDisplayMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    );
  }
  return false;
}

/** Detects iPhone / iPod / iPad (including iPadOS reporting MacIntel with touch). */
export function isIosDeviceAgent(
  userAgent?: string,
  platform?: string,
  maxTouchPoints?: number
): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  const plat = platform ?? (typeof navigator !== 'undefined' ? navigator.platform || '' : '');
  const touches =
    maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);
  if (/iPhone|iPod|iPad/i.test(ua)) return true;
  return /Mac/i.test(plat) && touches > 1;
}

/** Gently collapses Safari's address bar on iPhone where HTML Fullscreen API is unavailable. */
export function nudgeIosAddressBar(): void {
  if (typeof window === 'undefined') return;
  try {
    window.scrollTo(0, 1);
  } catch {
    // Ignore restricted scroll contexts
  }
}

/**
 * Pure policy check: Android Chrome fires fullscreen exit on the first Back press.
 * Pause gameplay when fullscreen unexpectedly drops during active play.
 */
export function shouldPauseOnFullscreenExit(params: {
  wasFullscreen: boolean;
  isFullscreen: boolean;
  manualExit: boolean;
  phase: 'title' | 'playing' | 'paused' | 'gameover';
}): boolean {
  return (
    params.wasFullscreen &&
    !params.isFullscreen &&
    !params.manualExit &&
    params.phase === 'playing'
  );
}

/** Requests fullscreen on documentElement with mobile navigationUI: 'hide' and WebKit fallback. */
export async function requestFullscreenSafe(lockLandscape = false): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreenElementActive(document)) return true;

  const el = document.documentElement as WebkitHTMLElement | null;
  if (!el) return false;

  try {
    if (typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      } catch {
        // Older engines reject options dictionary — retry with no args
        await el.requestFullscreen();
      }
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
    } else {
      return false;
    }

    if (lockLandscape && typeof screen !== 'undefined') {
      const orientation = screen.orientation as LockableScreenOrientation | undefined;
      if (orientation?.lock) {
        try {
          await orientation.lock('landscape');
        } catch {
          // Orientation lock is unsupported or disallowed on some devices/iframes
        }
      }
    }
    return isFullscreenElementActive(document);
  } catch {
    return false;
  }
}

/** Exits fullscreen safely across standard and WebKit APIs. */
export async function exitFullscreenSafe(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (!isFullscreenElementActive(document)) return true;
  const wDoc = document as WebkitDocument;
  try {
    if (typeof wDoc.exitFullscreen === 'function') {
      await wDoc.exitFullscreen();
    } else if (typeof wDoc.webkitExitFullscreen === 'function') {
      await wDoc.webkitExitFullscreen();
    } else {
      return false;
    }
    return !isFullscreenElementActive(document);
  } catch {
    return false;
  }
}

export interface FullscreenController {
  isSupported: boolean;
  isStandalone: boolean;
  isFullscreen: boolean;
  isIosDevice: boolean;
  enterFullscreen: (lockLandscape?: boolean) => Promise<boolean>;
  exitFullscreen: () => Promise<boolean>;
  toggleFullscreen: (lockLandscape?: boolean) => Promise<boolean>;
}

interface UseFullscreenOptions {
  /** Called when fullscreen exits unexpectedly (e.g., Android hardware Back or Esc) */
  onUnexpectedExit?: () => void;
}

export function useFullscreen(options: UseFullscreenOptions = {}): FullscreenController {
  const { onUnexpectedExit } = options;
  const onUnexpectedExitRef = useRef(onUnexpectedExit);
  onUnexpectedExitRef.current = onUnexpectedExit;

  const [isSupported, setIsSupported] = useState<boolean>(() =>
    typeof document !== 'undefined' ? isFullscreenApiSupported(document) : false
  );
  const [isStandalone, setIsStandalone] = useState<boolean>(() => isStandaloneDisplayMode());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? isFullscreenElementActive(document) : false
  );
  const [isIosDevice] = useState<boolean>(() => isIosDeviceAgent());

  const prevFullscreenRef = useRef<boolean>(isFullscreen);
  const manualExitRef = useRef<boolean>(false);
  const manualExitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setIsSupported(isFullscreenApiSupported(document));
    setIsStandalone(isStandaloneDisplayMode());

    const sync = () => {
      const active = isFullscreenElementActive(document);
      const wasActive = prevFullscreenRef.current;
      prevFullscreenRef.current = active;
      setIsFullscreen(active);

      if (wasActive && !active && !manualExitRef.current) {
        onUnexpectedExitRef.current?.();
      }
      if (!active && manualExitRef.current) {
        manualExitRef.current = false;
        if (manualExitTimerRef.current !== null) {
          window.clearTimeout(manualExitTimerRef.current);
          manualExitTimerRef.current = null;
        }
      }
    };

    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      if (manualExitTimerRef.current !== null) {
        window.clearTimeout(manualExitTimerRef.current);
        manualExitTimerRef.current = null;
      }
    };
  }, []);

  const enterFullscreen = useCallback(async (lockLandscape = false): Promise<boolean> => {
    manualExitRef.current = false;
    const ok = await requestFullscreenSafe(lockLandscape);
    const active = isFullscreenElementActive(document);
    prevFullscreenRef.current = active;
    setIsFullscreen(active);
    return ok;
  }, []);

  const exitFullscreen = useCallback(async (): Promise<boolean> => {
    manualExitRef.current = true;
    if (manualExitTimerRef.current !== null) {
      window.clearTimeout(manualExitTimerRef.current);
    }
    manualExitTimerRef.current = window.setTimeout(() => {
      manualExitRef.current = false;
      manualExitTimerRef.current = null;
    }, 800);

    const ok = await exitFullscreenSafe();
    const active = isFullscreenElementActive(document);
    prevFullscreenRef.current = active;
    setIsFullscreen(active);
    return ok;
  }, []);

  const toggleFullscreen = useCallback(
    async (lockLandscape = false): Promise<boolean> => {
      if (isFullscreenElementActive(document)) {
        return exitFullscreen();
      }
      return enterFullscreen(lockLandscape);
    },
    [enterFullscreen, exitFullscreen]
  );

  return {
    isSupported,
    isStandalone,
    isFullscreen,
    isIosDevice,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
