import { ElementType, STANCES } from './types';
import { SWORDS, SwordId } from './realms';

export type ElementalTrailKind = 'wind' | 'flame' | 'thunder' | 'ice' | 'surya' | 'mythic';

export interface ElementalTrailProfile {
  kind: ElementalTrailKind;
  /** High-energy leading-edge ASCII character codes */
  leadChars: readonly number[];
  /** Mid-ribbon dense elemental ASCII character codes */
  bodyChars: readonly number[];
  /** Dissipating outer wake & spark ASCII character codes */
  wakeChars: readonly number[];
  /** Hot core foreground RGB */
  hotRgb: readonly [number, number, number];
  /** Primary vibrant elemental RGB */
  primaryRgb: readonly [number, number, number];
  /** Secondary trailing gradient RGB */
  secondaryRgb: readonly [number, number, number];
  /** Deep glow/shadow RGB */
  glowRgb: readonly [number, number, number];
  /** CSS hex strings for crisp 2.5D Canvas ASCII rendering */
  hotHex: string;
  primaryHex: string;
  secondaryHex: string;
  /** Vertical drift tendency in screen/world space (negative = rises up like fire) */
  verticalDrift: number;
  /** Jagged perpendicular crackle factor (high for thunder) */
  crackleAmp: number;
}

function codes(str: string): readonly number[] {
  const out: number[] = [];
  for (let i = 0; i < str.length; i++) {
    out.push(str.charCodeAt(i));
  }
  return out;
}

export const ELEMENTAL_TRAIL_PROFILES: Record<ElementalTrailKind, ElementalTrailProfile> = {
  wind: {
    kind: 'wind',
    leadChars: codes('/\\=~>'),
    bodyChars: codes('~=-)><'),
    wakeChars: codes('~-,`.\''),
    hotRgb: [232, 255, 250],
    primaryRgb: [94, 248, 224],
    secondaryRgb: [20, 212, 186],
    glowRgb: [13, 148, 136],
    hotHex: '#e8fffa',
    primaryHex: '#5ef8e0',
    secondaryHex: '#14d4ba',
    verticalDrift: -0.25,
    crackleAmp: 0.18,
  },
  flame: {
    kind: 'flame',
    leadChars: codes('^*/\\&'),
    bodyChars: codes('^&*%$~'),
    wakeChars: codes('^*+\'`.'),
    hotRgb: [255, 248, 206],
    primaryRgb: [255, 134, 48],
    secondaryRgb: [251, 78, 108],
    glowRgb: [220, 38, 38],
    hotHex: '#fff8ce',
    primaryHex: '#ff8630',
    secondaryHex: '#fb4e6c',
    verticalDrift: -1.45,
    crackleAmp: 0.35,
  },
  thunder: {
    kind: 'thunder',
    leadChars: codes('ZN/\\!'),
    bodyChars: codes('Z/\\*+!'),
    wakeChars: codes('z+*:`.'),
    hotRgb: [248, 244, 255],
    primaryRgb: [224, 132, 255],
    secondaryRgb: [139, 92, 246],
    glowRgb: [109, 40, 217],
    hotHex: '#f8f4ff',
    primaryHex: '#e084ff',
    secondaryHex: '#8b5cf6',
    verticalDrift: 0.0,
    crackleAmp: 1.35,
  },
  ice: {
    kind: 'ice',
    leadChars: codes('*+X/\\'),
    bodyChars: codes('*+x#='),
    wakeChars: codes('*+:;,.'),
    hotRgb: [242, 253, 255],
    primaryRgb: [103, 232, 249],
    secondaryRgb: [56, 189, 248],
    glowRgb: [2, 132, 199],
    hotHex: '#f2fdff',
    primaryHex: '#67e8f9',
    secondaryHex: '#38bdf8',
    verticalDrift: 0.72,
    crackleAmp: 0.28,
  },
  surya: {
    kind: 'surya',
    leadChars: codes('@*+O^'),
    bodyChars: codes('@*+o^='),
    wakeChars: codes('*+:`\'.'),
    hotRgb: [255, 253, 224],
    primaryRgb: [253, 224, 71],
    secondaryRgb: [249, 115, 22],
    glowRgb: [217, 119, 6],
    hotHex: '#fffde0',
    primaryHex: '#fde047',
    secondaryHex: '#f97316',
    verticalDrift: -0.95,
    crackleAmp: 0.25,
  },
  mythic: {
    kind: 'mythic',
    leadChars: codes('*+@%='),
    bodyChars: codes('*+@~^#'),
    wakeChars: codes('*+~:`.'),
    hotRgb: [255, 252, 216],
    primaryRgb: [250, 204, 21],
    secondaryRgb: [216, 132, 255],
    glowRgb: [147, 51, 234],
    hotHex: '#fffcd8',
    primaryHex: '#facc15',
    secondaryHex: '#d884ff',
    verticalDrift: -0.55,
    crackleAmp: 0.52,
  },
};

/**
 * Resolves the active elemental sword trail profile from the equipped sword & active samurai stance.
 * Special forged swords (Flame, Ice, Surya, Mythic) lead with their elemental forge identity,
 * while the Iron Uchigatana channels the active stance (Wind / Flame / Thunder) with full vibrancy.
 */
export function resolveElementalTrailProfile(
  stance: ElementType,
  equippedSword: SwordId = 'iron'
): ElementalTrailProfile {
  const sword = SWORDS[equippedSword];
  if (sword) {
    if (sword.effectKind === 'flame') return ELEMENTAL_TRAIL_PROFILES.flame;
    if (sword.effectKind === 'ice') return ELEMENTAL_TRAIL_PROFILES.ice;
    if (sword.effectKind === 'surya') return ELEMENTAL_TRAIL_PROFILES.surya;
    if (sword.effectKind === 'mythic') return ELEMENTAL_TRAIL_PROFILES.mythic;
  }
  if (stance === 'hi') return ELEMENTAL_TRAIL_PROFILES.flame;
  if (stance === 'rai') return ELEMENTAL_TRAIL_PROFILES.thunder;
  return ELEMENTAL_TRAIL_PROFILES.wind;
}

/**
 * Picks a deterministic animated printable ASCII glyph code for a specific trail tier
 * (0 = leading hot edge, 1 = vibrant elemental body, 2 = dissipating outer wake).
 */
export function pickTrailCharCode(
  profile: ElementalTrailProfile,
  tier: 0 | 1 | 2,
  seedIdx: number,
  tSec: number
): number {
  const pool =
    tier === 0
      ? profile.leadChars
      : tier === 1
        ? profile.bodyChars
        : profile.wakeChars;
  const animTick = Math.floor(tSec * 22);
  const idx = Math.abs(seedIdx * 3 + animTick) % pool.length;
  const ch = pool[idx];
  // Guarantee printable non-space ASCII (33..126)
  return ch >= 33 && ch <= 126 ? ch : 42;
}

/**
 * Computes interpolated vibrant foreground RGB along a slash wake fade factor `fade` in [0..1]
 * (1.0 = incandescent blade edge, 0.5 = primary element, 0.0 = rich secondary glow).
 */
export function sampleTrailRgb(
  profile: ElementalTrailProfile,
  fade: number,
  shimmerSeed = 0
): [number, number, number] {
  const f = Math.max(0, Math.min(1, fade));
  // Mythic blade alternates celestial gold & cosmic violet shimmer along its wake!
  const swapDual = profile.kind === 'mythic' && (shimmerSeed & 1) === 1;
  const pri = swapDual ? profile.secondaryRgb : profile.primaryRgb;
  const sec = swapDual ? profile.primaryRgb : profile.secondaryRgb;

  if (f >= 0.65) {
    const k = (f - 0.65) / 0.35;
    return [
      Math.round(pri[0] + (profile.hotRgb[0] - pri[0]) * k),
      Math.round(pri[1] + (profile.hotRgb[1] - pri[1]) * k),
      Math.round(pri[2] + (profile.hotRgb[2] - pri[2]) * k),
    ];
  }
  const k = f / 0.65;
  return [
    Math.round(sec[0] + (pri[0] - sec[0]) * k),
    Math.round(sec[1] + (pri[1] - sec[1]) * k),
    Math.round(sec[2] + (pri[2] - sec[2]) * k),
  ];
}

/**
 * Generates an ordered arc of lingering world-space trailing ASCII particles
 * swept immediately behind a katana slash in combat.
 */
export interface WorldSlashTrailGlyph {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  charCode: number;
  r: number;
  g: number;
  b: number;
  scale: number;
}

export function buildWorldSlashTrailGlyphs(
  playerX: number,
  playerY: number,
  playerZ: number,
  playerAngle: number,
  reach: number,
  halfCone: number,
  comboStep: number,
  stance: ElementType,
  equippedSword: SwordId,
  tSec: number
): WorldSlashTrailGlyph[] {
  const profile = resolveElementalTrailProfile(stance, equippedSword);
  const stCfg = STANCES[stance];
  const count = comboStep === 3 ? 16 : 11;
  // Sweep direction matches combo choreography (1: right->left, 2: left->right, 3: twin wide X-cross)
  const dirSign = comboStep === 2 ? -1 : 1;
  const glyphs: WorldSlashTrailGlyph[] = [];

  for (let i = 0; i < count; i++) {
    const frac = i / Math.max(1, count - 1); // 0 = trail start -> 1 = cutting tip
    const crossBranch = comboStep === 3 && i % 2 === 1 ? -1 : 1;
    const sweepAng = playerAngle + dirSign * crossBranch * (-halfCone + frac * halfCone * 2);
    const radius = Math.min(reach * 0.82, 1.35 + Math.sin(frac * Math.PI) * (reach * 0.44));
    const crackle =
      profile.crackleAmp > 0.4
        ? Math.sin(i * 11.7 + tSec * 34) * 0.24 * profile.crackleAmp
        : 0;
    const radialDist = radius + crackle;
    const cosA = Math.cos(sweepAng);
    const sinA = Math.sin(sweepAng);
    // Tangent velocity sweeps glyphs gracefully along the blade follow-through
    const tanX = -sinA * dirSign * crossBranch;
    const tanY = cosA * dirSign * crossBranch;

    const baseZOffset =
      comboStep === 1
        ? 0.92 - frac * 0.48
        : comboStep === 2
          ? 0.44 + frac * 0.48
          : 0.68 + (crossBranch > 0 ? 0.26 - frac * 0.52 : -0.26 + frac * 0.52);

    const tier: 0 | 1 | 2 = frac > 0.72 ? 0 : frac > 0.34 ? 1 : 2;
    const ch = pickTrailCharCode(profile, tier, i + comboStep * 7, tSec);
    const [r, g, b] = sampleTrailRgb(profile, 0.28 + frac * 0.72, i);

    // Subtle stance tint blend when wielding forged swords so stance choice still glints through
    const blendR = Math.min(255, Math.round(r * 0.88 + stCfg.rgb[0] * 0.12));
    const blendG = Math.min(255, Math.round(g * 0.88 + stCfg.rgb[1] * 0.12));
    const blendB = Math.min(255, Math.round(b * 0.88 + stCfg.rgb[2] * 0.12));

    glyphs.push({
      x: playerX + cosA * radialDist,
      y: playerY + sinA * radialDist,
      z: playerZ + baseZOffset,
      vx: cosA * (1.2 + frac * 1.4) + tanX * (1.6 + frac * 1.8),
      vy: sinA * (1.2 + frac * 1.4) + tanY * (1.6 + frac * 1.8),
      vz: -profile.verticalDrift * 1.1 + (frac - 0.5) * 0.45,
      life: 0.26 + frac * 0.22 + (comboStep === 3 ? 0.08 : 0),
      charCode: ch,
      r: blendR,
      g: blendG,
      b: blendB,
      scale: frac > 0.7 ? 1.25 : 1.0,
    });
  }
  return glyphs;
}
