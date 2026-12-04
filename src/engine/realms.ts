import { WeatherType } from './weather';

export type RealmId = 'sakura-edo' | 'frost-peaks' | 'shadow-citadel';
export type SwordId = 'iron' | 'flame' | 'ice' | 'mythic';
export type HiddenQuestId =
  | 'quest-flame-sword'
  | 'quest-ice-sword'
  | 'quest-shogun-shield'
  | 'quest-mythic-sword';

export interface RealmDefinition {
  id: RealmId;
  name: string;
  subtitle: string;
  seedOffset: number;
  defaultWeather: WeatherType;
  weatherPool: WeatherType[];
  biomeNames: Record<0 | 1 | 2 | 3 | 4, string>;
  skyTopRgb: [number, number, number];
  skyHorizRgb: [number, number, number];
  accentHex: string;
  portalColorRgb: [number, number, number];
}

export const REALM_ORDER: RealmId[] = ['sakura-edo', 'frost-peaks', 'shadow-citadel'];

export const REALMS: Record<RealmId, RealmDefinition> = {
  'sakura-edo': {
    id: 'sakura-edo',
    name: 'Sakura Edo Valley',
    subtitle: 'Heartland of Blossoms & Kamo Waters',
    seedOffset: 0,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'rain', 'fog', 'snow'],
    biomeNames: {
      0: 'Sakura Vale',
      1: 'Bamboo Highlands',
      2: 'Kamo Riverlands',
      3: 'Crimson Shrine Terraces',
      4: 'Ash Oni Caldera',
    },
    skyTopRgb: [34, 24, 52],
    skyHorizRgb: [148, 74, 78],
    accentHex: '#f4a4c0',
    portalColorRgb: [94, 234, 212],
  },
  'frost-peaks': {
    id: 'frost-peaks',
    name: 'Yukiguni Frost Peaks',
    subtitle: 'Frozen Sanctuaries & Blizzard Ridges',
    seedOffset: 771337,
    defaultWeather: 'snow',
    weatherPool: ['snow', 'fog', 'clear', 'snow'],
    biomeNames: {
      0: 'Frostpine Clearing',
      1: 'Glacial Cedar Woods',
      2: 'Frozen Mirror River',
      3: 'Ice Lantern Terraces',
      4: 'Blizzard Summit Spire',
    },
    skyTopRgb: [16, 28, 54],
    skyHorizRgb: [122, 162, 198],
    accentHex: '#7dd3fc',
    portalColorRgb: [125, 211, 252],
  },
  'shadow-citadel': {
    id: 'shadow-citadel',
    name: 'Kurogane Shadow Citadel',
    subtitle: 'Misty Obsidian Ruins & Demon Keep',
    seedOffset: 1994421,
    defaultWeather: 'fog',
    weatherPool: ['fog', 'rain', 'fog', 'clear'],
    biomeNames: {
      0: 'Misty Obsidian Yard',
      1: 'Cursed Bamboo Mire',
      2: 'Stygian Blood River',
      3: 'Demon Keep Ramparts',
      4: 'Abyssal Forge Core',
    },
    skyTopRgb: [22, 12, 30],
    skyHorizRgb: [112, 42, 62],
    accentHex: '#c084fc',
    portalColorRgb: [192, 132, 252],
  },
};

export interface SwordDefinition {
  id: SwordId;
  name: string;
  japaneseName: string;
  damageMult: number;
  reachBonus: number;
  colorHex: string;
  edgeRgb: [number, number, number];
  coreRgb: [number, number, number];
  glowRgb: [number, number, number];
  effectKind: 'steel' | 'flame' | 'ice' | 'mythic';
  summary: string;
}

export const SWORD_ORDER: SwordId[] = ['iron', 'flame', 'ice', 'mythic'];

export const SWORDS: Record<SwordId, SwordDefinition> = {
  iron: {
    id: 'iron',
    name: 'Iron Uchigatana',
    japaneseName: 'Tetsu',
    damageMult: 1.0,
    reachBonus: 0,
    colorHex: '#e2e8f0',
    edgeRgb: [248, 250, 255],
    coreRgb: [192, 198, 212],
    glowRgb: [148, 163, 184],
    effectKind: 'steel',
    summary: 'Balanced hand-forged samurai steel.',
  },
  flame: {
    id: 'flame',
    name: 'Flame Katana',
    japaneseName: 'Kagutsuchi',
    damageMult: 1.34,
    reachBonus: 0.45,
    colorHex: '#fb923c',
    edgeRgb: [255, 242, 178],
    coreRgb: [255, 118, 42],
    glowRgb: [239, 68, 68],
    effectKind: 'flame',
    summary: 'Blazing fire-wreathed blade that ignites foes.',
  },
  ice: {
    id: 'ice',
    name: 'Ice Sword',
    japaneseName: 'Hyorin-maru',
    damageMult: 1.28,
    reachBonus: 0.4,
    colorHex: '#38bdf8',
    edgeRgb: [240, 252, 255],
    coreRgb: [96, 214, 255],
    glowRgb: [56, 189, 248],
    effectKind: 'ice',
    summary: 'Glacial crystal blade that shatters & slows enemies.',
  },
  mythic: {
    id: 'mythic',
    name: 'Mythic Blade',
    japaneseName: 'Ame-no-Murakumo',
    damageMult: 1.65,
    reachBonus: 0.85,
    colorHex: '#facc15',
    edgeRgb: [255, 252, 214],
    coreRgb: [245, 196, 68],
    glowRgb: [192, 132, 252],
    effectKind: 'mythic',
    summary: 'Celestial dragon-forged sword with twin cosmic arcs.',
  },
};

export interface HiddenQuestDefinition {
  id: HiddenQuestId;
  title: string;
  realm: RealmId;
  rewardKind: 'sword' | 'shield';
  rewardSwordId?: SwordId;
  rewardLabel: string;
  clue: string;
}

export const HIDDEN_QUESTS: readonly HiddenQuestDefinition[] = [
  {
    id: 'quest-flame-sword',
    title: 'Ember of Kagutsuchi',
    realm: 'sakura-edo',
    rewardKind: 'sword',
    rewardSwordId: 'flame',
    rewardLabel: 'Flame Katana',
    clue: 'Seek the hidden Flame Forge Altar tucked northeast beyond the Edo courtyard walls.',
  },
  {
    id: 'quest-shogun-shield',
    title: 'Aegis of the Shogun',
    realm: 'sakura-edo',
    rewardKind: 'shield',
    rewardLabel: 'Ward Shield (-45% DMG)',
    clue: 'Brave the crocodile-infested south-east river or locate the hidden Shogun Bastion Altar.',
  },
  {
    id: 'quest-ice-sword',
    title: "Glacier's Whisper",
    realm: 'frost-peaks',
    rewardKind: 'sword',
    rewardSwordId: 'ice',
    rewardLabel: 'Ice Sword',
    clue: 'Enter the northern Portal to Yukiguni Frost Peaks and uncover the Frozen Relic Altar.',
  },
  {
    id: 'quest-mythic-sword',
    title: 'Heaven-Splitting Mythic',
    realm: 'shadow-citadel',
    rewardKind: 'sword',
    rewardSwordId: 'mythic',
    rewardLabel: 'Mythic Blade',
    clue: 'Cross into Kurogane Shadow Citadel and claim the Mythic Altar (or purify 3 Torii Shrines).',
  },
];

export interface PortalPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  targetRealm: RealmId;
  colorRgb: [number, number, number];
}

export interface RelicAltarPoint {
  id: HiddenQuestId;
  title: string;
  x: number;
  y: number;
  claimed: boolean;
  rewardKind: 'sword' | 'shield';
  rewardSwordId?: SwordId;
  colorRgb: [number, number, number];
}

export interface ArmoryState {
  unlockedSwords: SwordId[];
  equippedSword: SwordId;
  shieldUnlocked: boolean;
  shieldActive: boolean;
  completedQuests: HiddenQuestId[];
}

export function createInitialArmory(): ArmoryState {
  return {
    unlockedSwords: ['iron'],
    equippedSword: 'iron',
    shieldUnlocked: false,
    shieldActive: false,
    completedQuests: [],
  };
}

export function unlockQuestReward(
  armory: ArmoryState,
  questId: HiddenQuestId
): { newlyCompleted: boolean; rewardLabel: string; colorHex: string } {
  const def = HIDDEN_QUESTS.find((q) => q.id === questId);
  if (!def) return { newlyCompleted: false, rewardLabel: '', colorHex: '#f5d27a' };
  if (armory.completedQuests.includes(questId)) {
    return { newlyCompleted: false, rewardLabel: def.rewardLabel, colorHex: '#f5d27a' };
  }
  armory.completedQuests.push(questId);
  if (def.rewardKind === 'shield') {
    armory.shieldUnlocked = true;
    armory.shieldActive = true;
    return { newlyCompleted: true, rewardLabel: def.rewardLabel, colorHex: '#e5c896' };
  }
  if (def.rewardSwordId) {
    if (!armory.unlockedSwords.includes(def.rewardSwordId)) {
      armory.unlockedSwords.push(def.rewardSwordId);
    }
    armory.equippedSword = def.rewardSwordId;
    return {
      newlyCompleted: true,
      rewardLabel: def.rewardLabel,
      colorHex: SWORDS[def.rewardSwordId].colorHex,
    };
  }
  return { newlyCompleted: true, rewardLabel: def.rewardLabel, colorHex: '#f5d27a' };
}

export function cycleEquippedSword(armory: ArmoryState): SwordId {
  if (armory.unlockedSwords.length <= 1) return armory.equippedSword;
  const idx = armory.unlockedSwords.indexOf(armory.equippedSword);
  const next = armory.unlockedSwords[(idx + 1) % armory.unlockedSwords.length];
  armory.equippedSword = next;
  return next;
}

export function applyShieldMitigation(
  rawDamage: number,
  armory: ArmoryState
): { finalDamage: number; blocked: boolean } {
  if (!armory.shieldUnlocked || !armory.shieldActive) {
    return { finalDamage: rawDamage, blocked: false };
  }
  return {
    finalDamage: Math.max(1, Math.round(rawDamage * 0.55)),
    blocked: true,
  };
}
