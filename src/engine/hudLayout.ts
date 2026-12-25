import type { CSSProperties } from 'react';

export type HudElementId =
  | 'vitals'
  | 'modeBadges'
  | 'compass'
  | 'utilityBar'
  | 'realmCard'
  | 'minimap'
  | 'desktopActionBar'
  | 'joystick'
  | 'artsStrip'
  | 'turnButtons'
  | 'slash'
  | 'parry'
  | 'dash'
  | 'skill'
  | 'burst'
  | 'cyclone'
  | 'wave'
  | 'slam';

export interface HudElementTransform {
  offsetX: number; // Normalized fraction of viewport width (-0.85 .. 0.85)
  offsetY: number; // Normalized fraction of viewport height (-0.85 .. 0.85)
  scale: number; // 0.55 .. 1.65
  opacity?: number; // 0.30 .. 1.0
}

export type HudLayoutConfig = Partial<Record<HudElementId, HudElementTransform>>;

export interface HudElementMeta {
  id: HudElementId;
  label: string;
  shortLabel: string;
  group: 'hud' | 'controller';
  origin: string;
}

export const HUD_SCALE_MIN = 0.55;
export const HUD_SCALE_MAX = 1.65;
export const HUD_OPACITY_MIN = 0.3;
export const HUD_OPACITY_MAX = 1.0;
export const HUD_OFFSET_LIMIT = 0.85;

export const ROTATION_SENSITIVITY_MIN = 0.25;
export const ROTATION_SENSITIVITY_MAX = 3.0;
export const DEFAULT_ROTATION_SENSITIVITY_3D = 1.0;

export const DEFAULT_HUD_TRANSFORM: Readonly<Required<HudElementTransform>> = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  opacity: 1,
};

export const HUD_ELEMENT_META: Record<HudElementId, HudElementMeta> = {
  vitals: {
    id: 'vitals',
    label: 'Vitals (HP / STAM / KI)',
    shortLabel: 'Vitals',
    group: 'hud',
    origin: 'top left',
  },
  modeBadges: {
    id: 'modeBadges',
    label: 'View Mode & Orbit Badges',
    shortLabel: 'Mode Badges',
    group: 'hud',
    origin: 'top left',
  },
  compass: {
    id: 'compass',
    label: 'Compass & Objective',
    shortLabel: 'Compass',
    group: 'hud',
    origin: 'top center',
  },
  utilityBar: {
    id: 'utilityBar',
    label: 'Utility Buttons',
    shortLabel: 'Utility Bar',
    group: 'hud',
    origin: 'top right',
  },
  realmCard: {
    id: 'realmCard',
    label: 'Realm & Weather Card',
    shortLabel: 'Realm Card',
    group: 'hud',
    origin: 'top right',
  },
  minimap: {
    id: 'minimap',
    label: 'Minimap (Desktop)',
    shortLabel: 'Minimap',
    group: 'hud',
    origin: 'bottom left',
  },
  desktopActionBar: {
    id: 'desktopActionBar',
    label: 'Action Bar (Desktop)',
    shortLabel: 'Action Bar',
    group: 'hud',
    origin: 'bottom center',
  },
  joystick: {
    id: 'joystick',
    label: 'Movement Joystick',
    shortLabel: 'Joystick',
    group: 'controller',
    origin: 'bottom left',
  },
  artsStrip: {
    id: 'artsStrip',
    label: 'Arts & Interact Strip',
    shortLabel: 'Arts Strip',
    group: 'controller',
    origin: 'bottom center',
  },
  turnButtons: {
    id: 'turnButtons',
    label: '1P Turn Buttons',
    shortLabel: 'Turn L/R',
    group: 'controller',
    origin: 'bottom right',
  },
  slash: {
    id: 'slash',
    label: 'Slash Button',
    shortLabel: 'Slash',
    group: 'controller',
    origin: 'bottom right',
  },
  parry: {
    id: 'parry',
    label: 'Parry Button',
    shortLabel: 'Parry',
    group: 'controller',
    origin: 'bottom right',
  },
  dash: {
    id: 'dash',
    label: 'Jump / Dash Button',
    shortLabel: 'Jump / Dash',
    group: 'controller',
    origin: 'bottom right',
  },
  skill: {
    id: 'skill',
    label: 'Skill Button [E]',
    shortLabel: 'Skill',
    group: 'controller',
    origin: 'bottom right',
  },
  burst: {
    id: 'burst',
    label: 'Burst Button [Q]',
    shortLabel: 'Burst',
    group: 'controller',
    origin: 'bottom right',
  },
  cyclone: {
    id: 'cyclone',
    label: '360° Cyclone Button',
    shortLabel: '360°',
    group: 'controller',
    origin: 'bottom right',
  },
  wave: {
    id: 'wave',
    label: 'Wave Button',
    shortLabel: 'Wave',
    group: 'controller',
    origin: 'bottom right',
  },
  slam: {
    id: 'slam',
    label: 'Slam Button',
    shortLabel: 'Slam',
    group: 'controller',
    origin: 'bottom right',
  },
};

export const HUD_ELEMENT_IDS: HudElementId[] = Object.keys(HUD_ELEMENT_META) as HudElementId[];

export function clampRotationSensitivity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_ROTATION_SENSITIVITY_3D;
  }
  const clamped = Math.max(ROTATION_SENSITIVITY_MIN, Math.min(ROTATION_SENSITIVITY_MAX, value));
  return Math.round(clamped * 100) / 100;
}

export function clampElementTransform(
  input: Partial<HudElementTransform> | undefined | null
): Required<HudElementTransform> {
  if (!input || typeof input !== 'object') {
    return { ...DEFAULT_HUD_TRANSFORM };
  }
  const ox =
    typeof input.offsetX === 'number' && Number.isFinite(input.offsetX)
      ? Math.max(-HUD_OFFSET_LIMIT, Math.min(HUD_OFFSET_LIMIT, input.offsetX))
      : 0;
  const oy =
    typeof input.offsetY === 'number' && Number.isFinite(input.offsetY)
      ? Math.max(-HUD_OFFSET_LIMIT, Math.min(HUD_OFFSET_LIMIT, input.offsetY))
      : 0;
  const sc =
    typeof input.scale === 'number' && Number.isFinite(input.scale)
      ? Math.max(HUD_SCALE_MIN, Math.min(HUD_SCALE_MAX, input.scale))
      : 1;
  const op =
    typeof input.opacity === 'number' && Number.isFinite(input.opacity)
      ? Math.max(HUD_OPACITY_MIN, Math.min(HUD_OPACITY_MAX, input.opacity))
      : 1;

  return {
    offsetX: Math.round(ox * 10000) / 10000,
    offsetY: Math.round(oy * 10000) / 10000,
    scale: Math.round(sc * 1000) / 1000,
    opacity: Math.round(op * 100) / 100,
  };
}

export function isDefaultTransform(t: HudElementTransform | undefined | null): boolean {
  if (!t) return true;
  const r = clampElementTransform(t);
  return (
    Math.abs(r.offsetX) < 0.0005 &&
    Math.abs(r.offsetY) < 0.0005 &&
    Math.abs(r.scale - 1) < 0.005 &&
    Math.abs(r.opacity - 1) < 0.01
  );
}

export function resolveElementTransform(
  layout: HudLayoutConfig | undefined | null,
  id: HudElementId
): Required<HudElementTransform> {
  return clampElementTransform(layout?.[id]);
}

export function sanitizeHudLayout(raw: unknown): HudLayoutConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const source = raw as Record<string, unknown>;
  const clean: HudLayoutConfig = {};
  for (const id of HUD_ELEMENT_IDS) {
    const entry = source[id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const clamped = clampElementTransform(entry as Partial<HudElementTransform>);
    if (!isDefaultTransform(clamped)) {
      clean[id] = clamped;
    }
  }
  return clean;
}

export function getHudElementStyle(
  layout: HudLayoutConfig | undefined | null,
  id: HudElementId
): CSSProperties | undefined {
  const entry = layout?.[id];
  if (!entry || isDefaultTransform(entry)) return undefined;
  const t = clampElementTransform(entry);
  const meta = HUD_ELEMENT_META[id];
  const style: CSSProperties = {
    transform: `translate3d(${(t.offsetX * 100).toFixed(2)}vw, ${(t.offsetY * 100).toFixed(2)}dvh, 0) scale(${t.scale.toFixed(3)})`,
    transformOrigin: meta.origin,
  };
  if (t.opacity < 0.995) {
    style.opacity = t.opacity;
  }
  return style;
}

export function applyLayoutPreset(
  preset: 'default' | 'compact' | 'large',
  targetGroup: 'all' | 'controller' | 'hud' = 'all'
): HudLayoutConfig {
  if (preset === 'default') return {};
  const scale = preset === 'compact' ? 0.8 : 1.22;
  const next: HudLayoutConfig = {};
  for (const id of HUD_ELEMENT_IDS) {
    const meta = HUD_ELEMENT_META[id];
    if (targetGroup !== 'all' && meta.group !== targetGroup) continue;
    next[id] = { offsetX: 0, offsetY: 0, scale, opacity: 1 };
  }
  return next;
}

export function countCustomLayoutEntries(layout: HudLayoutConfig | undefined | null): number {
  if (!layout) return 0;
  let count = 0;
  for (const id of HUD_ELEMENT_IDS) {
    if (!isDefaultTransform(layout[id])) count += 1;
  }
  return count;
}
