import { WeatherType } from './weather';
import type { EnemyArchetype } from './types';

export type RealmId =
  | 'sakura-edo'
  | 'frost-peaks'
  | 'haunted-village'
  | 'abandoned-ruins'
  | 'crimson-sea'
  | 'shadow-citadel'
  | 'swarna-mandir'
  | 'kailash-dham'
  | 'sunken-armada'
  | 'takamagahara'
  | 'himavat-peaks'
  | 'red-canyon'
  | 'emerald-sanctuary'
  | 'fuji-forest'
  | 'kuroi-labyrinth';

export type RealmVisualTheme =
  | 'edo'
  | 'frost'
  | 'haunted'
  | 'ruins'
  | 'sea'
  | 'shadow'
  | 'india-temple'
  | 'india-divine'
  | 'wreck'
  | 'celestial'
  | 'alpine'
  | 'canyon'
  | 'sanctuary'
  | 'fuji'
  | 'labyrinth';

export type SwordId = 'iron' | 'flame' | 'ice' | 'surya' | 'mythic';

export type HiddenQuestId =
  | 'quest-flame-sword'
  | 'quest-shogun-shield'
  | 'quest-ice-sword'
  | 'quest-haunted-lantern'
  | 'quest-ruins-seal'
  | 'quest-sea-compass'
  | 'quest-mythic-sword'
  | 'quest-surya-blade'
  | 'quest-kailash-trident'
  | 'quest-armada-heart'
  | 'quest-celestial-crown'
  | 'quest-alpine-fang';

export interface RealmDefinition {
  id: RealmId;
  index: number; // 1..10
  name: string;
  subtitle: string;
  regionTag: string;
  visualTheme: RealmVisualTheme;
  seedOffset: number;
  defaultWeather: WeatherType;
  weatherPool: WeatherType[];
  defaultTimeOfDay: number;
  biomeNames: Record<0 | 1 | 2 | 3 | 4, string>;
  skyTopRgb: [number, number, number];
  skyHorizRgb: [number, number, number];
  accentHex: string;
  portalColorRgb: [number, number, number];
  enemyRoster: EnemyArchetype[];
  difficultyTier: number;
  requiredShrines: number;
  requiredKills: number;
  realmQuestId?: HiddenQuestId;
  secret?: boolean;
  zen?: boolean;
}

export const REALM_ORDER: RealmId[] = [
  'sakura-edo',
  'frost-peaks',
  'haunted-village',
  'abandoned-ruins',
  'crimson-sea',
  'shadow-citadel',
  'swarna-mandir',
  'kailash-dham',
  'sunken-armada',
  'takamagahara',
  'himavat-peaks',
  'red-canyon',
];

export const SECRET_REALM_IDS: RealmId[] = ['emerald-sanctuary'];
export const ZEN_REALM_IDS: readonly RealmId[] = [
  'himavat-peaks',
  'red-canyon',
  'fuji-forest',
];
export const MAZE_REALM_IDS: readonly RealmId[] = ['kuroi-labyrinth'];
export const ALL_REALM_IDS: RealmId[] = [
  ...REALM_ORDER,
  ...SECRET_REALM_IDS,
  'fuji-forest',
  'kuroi-labyrinth',
];

/** Follow a canyon bird for 2m 15s (135s) to be guided to the Secret Cave. */
export const CANYON_BIRD_FOLLOW_TARGET_SEC = 135;

export interface SecretTaskDefinition {
  id: 'task-follow-canyon-bird';
  title: string;
  realm: RealmId;
  targetSec: number;
  rewardLabel: string;
  clue: string;
}

export const SECRET_TASKS: readonly SecretTaskDefinition[] = [
  {
    id: 'task-follow-canyon-bird',
    title: 'Follow the Canyon Bird',
    realm: 'red-canyon',
    targetSec: CANYON_BIRD_FOLLOW_TARGET_SEC,
    rewardLabel: 'Secret Cave & Hidden Map',
    clue: 'Track a soaring Canyon Condor across Red Canyon Abyss for 2m 15s until it reveals a hidden cliffside cave.',
  },
];

export const REALMS: Record<RealmId, RealmDefinition> = {
  'sakura-edo': {
    id: 'sakura-edo',
    index: 1,
    name: 'Sakura Edo Valley',
    subtitle: 'Heartland of Blossoms & Kamo Waters',
    regionTag: 'Edo Japan',
    visualTheme: 'edo',
    seedOffset: 0,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'rain', 'fog', 'clear'],
    defaultTimeOfDay: 0.72,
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
    enemyRoster: ['ashigaru', 'ronin', 'kappa', 'kitsune'],
    difficultyTier: 1,
    requiredShrines: 5,
    requiredKills: 4,
    realmQuestId: 'quest-flame-sword',
  },
  'frost-peaks': {
    id: 'frost-peaks',
    index: 2,
    name: 'Yukiguni Frost Peaks',
    subtitle: 'Frozen Sanctuaries & Blizzard Ridges',
    regionTag: 'Snowy North',
    visualTheme: 'frost',
    seedOffset: 771337,
    defaultWeather: 'snow',
    weatherPool: ['snow', 'fog', 'clear', 'snow'],
    defaultTimeOfDay: 0.48,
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
    enemyRoster: ['yuki-onna', 'tengu', 'ronin', 'oni'],
    difficultyTier: 1.3,
    requiredShrines: 2,
    requiredKills: 5,
    realmQuestId: 'quest-ice-sword',
  },
  'haunted-village': {
    id: 'haunted-village',
    index: 3,
    name: 'Yurei Haunted Village',
    subtitle: 'Cursed Paper Lanterns, Cemeteries & Phantom Mist',
    regionTag: 'Haunted',
    visualTheme: 'haunted',
    seedOffset: 1313666,
    defaultWeather: 'fog',
    weatherPool: ['fog', 'rain', 'fog', 'fog'],
    defaultTimeOfDay: 0.92,
    biomeNames: {
      0: 'Weeping Graveyard',
      1: 'Cursed Bamboo Thicket',
      2: 'Phantom Marsh',
      3: 'Tattered Shrine Lane',
      4: 'Soul-Wisp Hollow',
    },
    skyTopRgb: [10, 18, 24],
    skyHorizRgb: [48, 86, 82],
    accentHex: '#6ee7b7',
    portalColorRgb: [110, 231, 183],
    enemyRoster: ['yurei', 'karakasa', 'jorogumo', 'onmyoji'],
    difficultyTier: 1.55,
    requiredShrines: 2,
    requiredKills: 5,
    realmQuestId: 'quest-haunted-lantern',
  },
  'abandoned-ruins': {
    id: 'abandoned-ruins',
    index: 4,
    name: 'Shattered Castle Ruins',
    subtitle: 'Crumbled Ramparts, Broken Keeps & Overgrown Stone',
    regionTag: 'Abandoned Ruins',
    visualTheme: 'ruins',
    seedOffset: 2448911,
    defaultWeather: 'fog',
    weatherPool: ['fog', 'clear', 'rain', 'fog'],
    defaultTimeOfDay: 0.68,
    biomeNames: {
      0: 'Fallen Courtyard',
      1: 'Ivy-Choked Cloister',
      2: 'Sunken Moat',
      3: 'Broken Keep Terraces',
      4: 'Scorched Siege Wall',
    },
    skyTopRgb: [32, 28, 34],
    skyHorizRgb: [122, 102, 86],
    accentHex: '#d6b48c',
    portalColorRgb: [214, 180, 140],
    enemyRoster: ['gashadokuro', 'tengu', 'karakasa', 'ronin'],
    difficultyTier: 1.8,
    requiredShrines: 2,
    requiredKills: 6,
    realmQuestId: 'quest-ruins-seal',
  },
  'crimson-sea': {
    id: 'crimson-sea',
    index: 5,
    name: 'Seto Sea & Ghost Ships',
    subtitle: 'Endless Ocean Waves, Warship Decks & Timber Piers',
    regionTag: 'Sea & Ships',
    visualTheme: 'sea',
    seedOffset: 3882017,
    defaultWeather: 'rain',
    weatherPool: ['rain', 'clear', 'fog', 'rain'],
    defaultTimeOfDay: 0.56,
    biomeNames: {
      0: 'Flagship Main Deck',
      1: 'Rigging Boardwalk',
      2: 'Open Seto Waves',
      3: 'Cannon Pier Bastion',
      4: 'Maelstrom Reef',
    },
    skyTopRgb: [14, 34, 66],
    skyHorizRgb: [78, 134, 178],
    accentHex: '#38bdf8',
    portalColorRgb: [56, 189, 248],
    enemyRoster: ['umi-bozu', 'kappa', 'tengu', 'ronin'],
    difficultyTier: 2.05,
    requiredShrines: 2,
    requiredKills: 6,
    realmQuestId: 'quest-sea-compass',
  },
  'shadow-citadel': {
    id: 'shadow-citadel',
    index: 6,
    name: 'Kurogane Shadow Citadel',
    subtitle: 'Misty Obsidian Ruins & Demon Keep',
    regionTag: 'Demon Keep',
    visualTheme: 'shadow',
    seedOffset: 1994421,
    defaultWeather: 'fog',
    weatherPool: ['fog', 'rain', 'fog', 'clear'],
    defaultTimeOfDay: 0.86,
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
    enemyRoster: ['oni', 'kitsune', 'jorogumo', 'gashadokuro'],
    difficultyTier: 2.3,
    requiredShrines: 2,
    requiredKills: 6,
    realmQuestId: 'quest-mythic-sword',
  },
  'swarna-mandir': {
    id: 'swarna-mandir',
    index: 7,
    name: 'Swarna Mandir of Bharat',
    subtitle: 'Golden Gopuram Temples, Diya Lamps & Sacred Lotus Ghats',
    regionTag: 'Sacred India',
    visualTheme: 'india-temple',
    seedOffset: 5108108,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'clear', 'rain', 'fog'],
    defaultTimeOfDay: 0.70,
    biomeNames: {
      0: 'Golden Mandapa Plaza',
      1: 'Sandalwood Banyan Grove',
      2: 'Sacred Lotus Ghat',
      3: 'Saffron Gopuram Terraces',
      4: 'Surya Agni Sanctum',
    },
    skyTopRgb: [62, 22, 54],
    skyHorizRgb: [232, 134, 52],
    accentHex: '#fbbf24',
    portalColorRgb: [251, 191, 36],
    enemyRoster: ['bengal-tiger', 'sacred-peacock', 'sacred-elephant', 'king-cobra'],
    difficultyTier: 2.55,
    requiredShrines: 2,
    requiredKills: 6,
    realmQuestId: 'quest-surya-blade',
  },
  'kailash-dham': {
    id: 'kailash-dham',
    index: 8,
    name: 'Kailash Sacred Sanctum',
    subtitle: 'Godly Himalayan Peaks, Golden Pillars & Astral Ganges',
    regionTag: 'Divine India',
    visualTheme: 'india-divine',
    seedOffset: 7108108,
    defaultWeather: 'snow',
    weatherPool: ['clear', 'snow', 'fog', 'clear'],
    defaultTimeOfDay: 0.76,
    biomeNames: {
      0: 'Celestial Trident Courtyard',
      1: 'Deodar Incense Woods',
      2: 'Astral Ganges Stream',
      3: 'Divya Shikhar Terraces',
      4: 'Summit of Eternal Light',
    },
    skyTopRgb: [24, 18, 68],
    skyHorizRgb: [216, 148, 76],
    accentHex: '#f59e0b',
    portalColorRgb: [245, 158, 11],
    enemyRoster: ['sacred-bull', 'bengal-tiger', 'sacred-elephant', 'sacred-peacock'],
    difficultyTier: 2.85,
    requiredShrines: 2,
    requiredKills: 7,
    realmQuestId: 'quest-kailash-trident',
  },
  'sunken-armada': {
    id: 'sunken-armada',
    index: 9,
    name: 'Wreck of the Demon Fleet',
    subtitle: 'Shattered Ghost Galleons, Storm Reefs & Abyssal Fog',
    regionTag: 'Haunted Sea',
    visualTheme: 'wreck',
    seedOffset: 8449201,
    defaultWeather: 'rain',
    weatherPool: ['rain', 'fog', 'rain', 'fog'],
    defaultTimeOfDay: 0.90,
    biomeNames: {
      0: 'Split Galleon Quarterdeck',
      1: 'Broken Mast Shoals',
      2: 'Stormy Kraken Waters',
      3: 'Cursed Drydock Bastion',
      4: 'Leviathan Abyss',
    },
    skyTopRgb: [10, 16, 30],
    skyHorizRgb: [46, 78, 92],
    accentHex: '#2dd4bf',
    portalColorRgb: [45, 212, 191],
    enemyRoster: ['umi-bozu', 'yurei', 'gashadokuro', 'kappa'],
    difficultyTier: 3.1,
    requiredShrines: 2,
    requiredKills: 7,
    realmQuestId: 'quest-armada-heart',
  },
  takamagahara: {
    id: 'takamagahara',
    index: 10,
    name: 'Takamagahara Celestial Spire',
    subtitle: 'Golden Cloud Bridges & Grand Convergence of Legends',
    regionTag: 'Celestial Finale',
    visualTheme: 'celestial',
    seedOffset: 9999888,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'snow', 'clear', 'fog'],
    defaultTimeOfDay: 0.62,
    biomeNames: {
      0: 'Heavenly Cloud Plaza',
      1: 'Golden Bamboo Elysium',
      2: 'Starlight Mirror River',
      3: 'Imperial Sun Terraces',
      4: 'Throne of the Immortal',
    },
    skyTopRgb: [38, 28, 72],
    skyHorizRgb: [242, 198, 118],
    accentHex: '#fde047',
    portalColorRgb: [253, 224, 71],
    enemyRoster: ['gashadokuro', 'kitsune', 'oni', 'bengal-tiger', 'sacred-elephant', 'sacred-bull'],
    difficultyTier: 3.5,
    requiredShrines: 3,
    requiredKills: 8,
    realmQuestId: 'quest-celestial-crown',
  },
  'himavat-peaks': {
    id: 'himavat-peaks',
    index: 11,
    name: 'Himavat Alpine Peaks',
    subtitle: 'Snow-Capped Steep Mountains, Tall Pines, Glacial Valleys & Waterfalls',
    regionTag: 'Himalayan India',
    visualTheme: 'alpine',
    seedOffset: 11882409,
    defaultWeather: 'snow',
    weatherPool: ['snow', 'rain'],
    defaultTimeOfDay: 0.44,
    biomeNames: {
      0: 'Snowy Glacial Valley',
      1: 'Towering Pine Gorge',
      2: 'Cascade Waterfall Basin',
      3: 'Steep Snowswitch Ridges',
      4: 'Yeti Summit Crags',
    },
    skyTopRgb: [14, 26, 52],
    skyHorizRgb: [146, 184, 218],
    accentHex: '#bae6fd',
    portalColorRgb: [186, 230, 253],
    enemyRoster: ['yeti', 'bigfoot'],
    difficultyTier: 1.5,
    requiredShrines: 3,
    requiredKills: 4,
    realmQuestId: 'quest-alpine-fang',
  },
  'red-canyon': {
    id: 'red-canyon',
    index: 12,
    name: 'Red Canyon Abyss',
    subtitle: 'Bottomless Red Valleys, Crimson Gorge Bridges & Deep Climbable Chasms',
    regionTag: 'Crimson Valley USA',
    visualTheme: 'canyon',
    seedOffset: 12947311,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'rain'],
    defaultTimeOfDay: 0.64,
    biomeNames: {
      0: 'Red Rim',
      1: 'Hoodoo Spires',
      2: 'Gorge Bridge',
      3: 'Bryce Valley',
      4: 'Arch Basin',
    },
    skyTopRgb: [32, 98, 184],
    skyHorizRgb: [248, 174, 114],
    accentHex: '#f97316',
    portalColorRgb: [249, 115, 22],
    enemyRoster: [],
    difficultyTier: 1.0,
    requiredShrines: 6,
    requiredKills: 0,
  },
  'emerald-sanctuary': {
    id: 'emerald-sanctuary',
    index: 13,
    name: 'Emerald Blossom Sanctuary',
    subtitle: 'Secret Flower-Filled Deep Valleys, 10-Storey Waterfalls & Singing Birds',
    regionTag: 'Hidden Paradise',
    visualTheme: 'sanctuary',
    seedOffset: 14928173,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'rain'],
    defaultTimeOfDay: 0.54,
    biomeNames: {
      0: 'Blossom Rim',
      1: 'Orchid Valley',
      2: 'Ten-Storey Falls',
      3: 'Emerald Basin',
      4: 'Songbird Hollow',
    },
    skyTopRgb: [28, 134, 212],
    skyHorizRgb: [176, 236, 222],
    accentHex: '#34d399',
    portalColorRgb: [52, 211, 153],
    enemyRoster: [],
    difficultyTier: 1.0,
    requiredShrines: 5,
    requiredKills: 0,
    secret: true,
    zen: true,
  },
  'fuji-forest': {
    id: 'fuji-forest',
    index: 14,
    name: 'Mount Fuji Ancient Forest',
    subtitle: 'Colossal 100-Storey Climbable Mt. Fuji, Deep Forest, Walkable Bushes, River Fish & Woodland Wildlife',
    regionTag: 'Fuji Zen Sanctuary',
    visualTheme: 'fuji',
    seedOffset: 16204917,
    defaultWeather: 'clear',
    weatherPool: ['clear', 'fog', 'snow', 'rain'],
    defaultTimeOfDay: 0.52,
    biomeNames: {
      0: 'Ancient Woodland',
      1: 'Giant Cedar Grove',
      2: 'Fuji Riverlands',
      3: 'Whiteout Ascent',
      4: 'Fuji Crater Summit',
    },
    skyTopRgb: [36, 98, 174],
    skyHorizRgb: [174, 212, 238],
    accentHex: '#4ade80',
    portalColorRgb: [74, 222, 128],
    enemyRoster: [],
    difficultyTier: 1.0,
    requiredShrines: 5,
    requiredKills: 0,
    zen: true,
  },
  'kuroi-labyrinth': {
    id: 'kuroi-labyrinth',
    index: 15,
    name: 'Kuroi Shadow Labyrinth',
    subtitle: 'No-Map Trick-Wall Maze · Acquire Flashbangs & Evade Lethal Wardens',
    regionTag: 'Blind Maze',
    visualTheme: 'labyrinth',
    seedOffset: 17891231,
    defaultWeather: 'fog',
    weatherPool: ['fog', 'clear'],
    defaultTimeOfDay: 0.90,
    biomeNames: {
      0: 'Entrance Corridor',
      1: 'Shifting Gate Halls',
      2: 'Phantom Illusion Wing',
      3: 'Warden Patrol Vault',
      4: 'Exit Torii Sanctum',
    },
    skyTopRgb: [10, 8, 22],
    skyHorizRgb: [42, 24, 58],
    accentHex: '#f59e0b',
    portalColorRgb: [245, 158, 11],
    enemyRoster: ['labyrinth-warden'],
    difficultyTier: 1.0,
    requiredShrines: 0,
    requiredKills: 0,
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
  effectKind: 'steel' | 'flame' | 'ice' | 'surya' | 'mythic';
  summary: string;
}

export const SWORD_ORDER: SwordId[] = ['iron', 'flame', 'ice', 'surya', 'mythic'];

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
  surya: {
    id: 'surya',
    name: 'Surya Divine Blade',
    japaneseName: 'Surya-Tejas',
    damageMult: 1.54,
    reachBonus: 0.65,
    colorHex: '#fbbf24',
    edgeRgb: [255, 250, 205],
    coreRgb: [255, 184, 38],
    glowRgb: [234, 88, 12],
    effectKind: 'surya',
    summary: 'Godly solar temple blade radiating sacred golden fire & Ki surge.',
  },
  mythic: {
    id: 'mythic',
    name: 'Mythic Blade',
    japaneseName: 'Ame-no-Murakumo',
    damageMult: 1.68,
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
  rewardKind: 'sword' | 'shield' | 'blessing';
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
    clue: 'Claim the hidden Flame Forge Altar northeast of the Edo courtyard.',
  },
  {
    id: 'quest-shogun-shield',
    title: 'Aegis of the Shogun',
    realm: 'sakura-edo',
    rewardKind: 'shield',
    rewardLabel: 'Ward Shield (-45% DMG)',
    clue: 'Cross the crocodile river south-east to uncover the Shogun Bastion Altar.',
  },
  {
    id: 'quest-ice-sword',
    title: "Glacier's Whisper",
    realm: 'frost-peaks',
    rewardKind: 'sword',
    rewardSwordId: 'ice',
    rewardLabel: 'Ice Sword',
    clue: 'Claim the Frozen Relic Altar in Yukiguni Frost Peaks.',
  },
  {
    id: 'quest-haunted-lantern',
    title: 'Lantern of Lost Souls',
    realm: 'haunted-village',
    rewardKind: 'blessing',
    rewardLabel: '+8 Attack · Ghostfire',
    clue: 'Uncover the Spirit Altar hidden in Yurei Haunted Village.',
  },
  {
    id: 'quest-ruins-seal',
    title: "Broken Shogun's Seal",
    realm: 'abandoned-ruins',
    rewardKind: 'blessing',
    rewardLabel: '+30 Max HP · Iron Will',
    clue: 'Find the Broken Keep Relic Altar amid the Shattered Castle Ruins.',
  },
  {
    id: 'quest-sea-compass',
    title: "Admiral's Tidal Compass",
    realm: 'crimson-sea',
    rewardKind: 'blessing',
    rewardLabel: '+25 Max Stamina',
    clue: 'Board the Seto Flagship deck and claim the Tidal Compass Altar.',
  },
  {
    id: 'quest-mythic-sword',
    title: 'Heaven-Splitting Mythic',
    realm: 'shadow-citadel',
    rewardKind: 'sword',
    rewardSwordId: 'mythic',
    rewardLabel: 'Mythic Blade',
    clue: 'Claim the Mythic Altar inside Kurogane Shadow Citadel.',
  },
  {
    id: 'quest-surya-blade',
    title: 'Blessing of Surya',
    realm: 'swarna-mandir',
    rewardKind: 'sword',
    rewardSwordId: 'surya',
    rewardLabel: 'Surya Divine Blade',
    clue: 'Seek the Golden Sanctum Altar inside Swarna Mandir of Bharat.',
  },
  {
    id: 'quest-kailash-trident',
    title: 'Trident of Kailash',
    realm: 'kailash-dham',
    rewardKind: 'blessing',
    rewardLabel: '+12 Attack · +30 HP',
    clue: 'Claim the Celestial Trident Altar atop Kailash Sacred Sanctum.',
  },
  {
    id: 'quest-armada-heart',
    title: 'Heart of the Leviathan',
    realm: 'sunken-armada',
    rewardKind: 'blessing',
    rewardLabel: '+10 Attack · Storm Ward',
    clue: 'Claim the Abyssal Altar aboard the Wreck of the Demon Fleet.',
  },
  {
    id: 'quest-celestial-crown',
    title: 'Crown of the Immortal',
    realm: 'takamagahara',
    rewardKind: 'blessing',
    rewardLabel: 'Grand Legend Title',
    clue: 'Ascend Takamagahara Celestial Spire and claim the Immortal Relic.',
  },
  {
    id: 'quest-alpine-fang',
    title: 'Fang of the White Summit',
    realm: 'himavat-peaks',
    rewardKind: 'blessing',
    rewardLabel: '+12 Attack · +35 HP',
    clue: 'Scale the steep snow ridges of Himavat Alpine Peaks to find the hidden Summit Altar.',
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
  rewardKind: 'sword' | 'shield' | 'blessing';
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

export interface RealmProgressRecord {
  shrinesPurified: number;
  kills: number;
  questClaimed: boolean;
}

export interface CampaignState {
  unlockedRealms: RealmId[];
  completedRealms: RealmId[];
  realmStats: Partial<Record<RealmId, RealmProgressRecord>>;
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

export function createInitialCampaign(): CampaignState {
  return {
    unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon', 'fuji-forest', 'kuroi-labyrinth'],
    completedRealms: [],
    realmStats: {},
  };
}

export function getRealmProgress(campaign: CampaignState, realmId: RealmId): RealmProgressRecord {
  return (
    campaign.realmStats[realmId] ?? {
      shrinesPurified: 0,
      kills: 0,
      questClaimed: false,
    }
  );
}

export function isRealmUnlocked(campaign: CampaignState, realmId: RealmId): boolean {
  return campaign.unlockedRealms.includes(realmId);
}

export function isRealmCompleted(campaign: CampaignState, realmId: RealmId): boolean {
  return campaign.completedRealms.includes(realmId);
}

export function getNextRealmId(realmId: RealmId): RealmId | null {
  const idx = REALM_ORDER.indexOf(realmId);
  if (idx < 0 || idx + 1 >= REALM_ORDER.length) return null;
  return REALM_ORDER[idx + 1];
}

export function getPrevRealmId(realmId: RealmId): RealmId | null {
  const idx = REALM_ORDER.indexOf(realmId);
  if (idx <= 0) return null;
  return REALM_ORDER[idx - 1];
}

/**
 * Evaluates whether the active realm's map & quest objectives are satisfied
 * (required shrines purified AND either realm relic quest claimed or required kills met).
 * When satisfied, marks the realm complete and unlocks the next realm in the 10-map campaign!
 */
export function evaluateRealmCompletion(
  campaign: CampaignState,
  armory: ArmoryState,
  realmId: RealmId,
  shrinesPurified: number,
  realmKills: number
): { newlyCompleted: boolean; unlockedNextRealm: RealmId | null } {
  const def = REALMS[realmId];
  const questClaimed = def.realmQuestId
    ? armory.completedQuests.includes(def.realmQuestId)
    : true;

  campaign.realmStats[realmId] = {
    shrinesPurified: Math.max(getRealmProgress(campaign, realmId).shrinesPurified, shrinesPurified),
    kills: Math.max(getRealmProgress(campaign, realmId).kills, realmKills),
    questClaimed,
  };

  const stats = campaign.realmStats[realmId]!;
  const metObjectives =
    stats.shrinesPurified >= def.requiredShrines &&
    (stats.questClaimed || stats.kills >= def.requiredKills);

  if (!metObjectives) {
    return { newlyCompleted: false, unlockedNextRealm: null };
  }

  let newlyCompleted = false;
  if (!campaign.completedRealms.includes(realmId)) {
    campaign.completedRealms.push(realmId);
    newlyCompleted = true;
  }

  const nextId = getNextRealmId(realmId);
  let unlockedNextRealm: RealmId | null = null;
  if (nextId && !campaign.unlockedRealms.includes(nextId)) {
    campaign.unlockedRealms.push(nextId);
    unlockedNextRealm = nextId;
  }

  return { newlyCompleted, unlockedNextRealm };
}

export function areAllMainRealmsCompleted(campaign: CampaignState): boolean {
  return REALM_ORDER.every((id) => campaign.completedRealms.includes(id));
}

export function unlockQuestReward(
  armory: ArmoryState,
  questId: HiddenQuestId
): {
  newlyCompleted: boolean;
  rewardLabel: string;
  colorHex: string;
  bonusAttack: number;
  bonusMaxHp: number;
  bonusMaxStamina: number;
} {
  const def = HIDDEN_QUESTS.find((q) => q.id === questId);
  if (!def) {
    return {
      newlyCompleted: false,
      rewardLabel: '',
      colorHex: '#f5d27a',
      bonusAttack: 0,
      bonusMaxHp: 0,
      bonusMaxStamina: 0,
    };
  }
  if (armory.completedQuests.includes(questId)) {
    return {
      newlyCompleted: false,
      rewardLabel: def.rewardLabel,
      colorHex: '#f5d27a',
      bonusAttack: 0,
      bonusMaxHp: 0,
      bonusMaxStamina: 0,
    };
  }
  armory.completedQuests.push(questId);

  if (def.rewardKind === 'shield') {
    armory.shieldUnlocked = true;
    armory.shieldActive = true;
    return {
      newlyCompleted: true,
      rewardLabel: def.rewardLabel,
      colorHex: '#e5c896',
      bonusAttack: 0,
      bonusMaxHp: 0,
      bonusMaxStamina: 0,
    };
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
      bonusAttack: 0,
      bonusMaxHp: 0,
      bonusMaxStamina: 0,
    };
  }

  // Realm Relic Blessings
  const bonusAttack =
    questId === 'quest-haunted-lantern'
      ? 8
      : questId === 'quest-kailash-trident' || questId === 'quest-alpine-fang'
        ? 12
        : questId === 'quest-armada-heart'
          ? 10
          : questId === 'quest-celestial-crown'
            ? 15
            : 0;
  const bonusMaxHp =
    questId === 'quest-ruins-seal' || questId === 'quest-kailash-trident'
      ? 30
      : questId === 'quest-alpine-fang'
        ? 35
        : questId === 'quest-celestial-crown'
          ? 50
          : 0;
  const bonusMaxStamina = questId === 'quest-sea-compass' ? 25 : 0;

  return {
    newlyCompleted: true,
    rewardLabel: def.rewardLabel,
    colorHex: REALMS[def.realm].accentHex,
    bonusAttack,
    bonusMaxHp,
    bonusMaxStamina,
  };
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
