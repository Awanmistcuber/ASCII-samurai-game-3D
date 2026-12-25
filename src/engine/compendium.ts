import { ENEMY_SPECS, EnemyPolicy } from './combat';
import { BiomeId, EnemyArchetype } from './types';

export type BestiaryId = EnemyArchetype | 'crocodile';

export type BestiaryCategory = 'edo' | 'yokai' | 'india' | 'beast';

export interface BestiaryEntry {
  id: BestiaryId;
  name: string;
  japaneseTitle: string;
  category: BestiaryCategory;
  categoryLabel: string;
  threatRank: 'I' | 'II' | 'III' | 'IV' | 'V';
  accentHex: string;
  hp: number;
  damage: number;
  speed: number;
  policyLabel: string;
  xp: number;
  score: number;
  habitat: string;
  lore: string;
  tactic: string;
  unlockHint: string;
}

export interface BiomeLoreEntry {
  id: BiomeId;
  name: string;
  japaneseName: string;
  accentHex: string;
  climate: string;
  hazards: string;
  inhabitants: string;
  description: string;
  fieldNote: string;
  asciiArt: string[];
  artColorHex: string;
}

export interface LegendUnlockContext {
  totalDefeated: number;
  uniqueEnemiesDefeated: number;
  discoveredBiomesCount: number;
  shrinesPurified: number;
  reactionsTriggered: number;
  monumentsDiscovered: number;
  relicsClaimed: number;
  realmsMastered: number;
}

export interface SamuraiLegendEntry {
  id: string;
  chapter: string;
  title: string;
  subtitle: string;
  accentHex: string;
  asciiEmblem: string[];
  paragraphs: string[];
  unlockRequirementText: string;
  isUnlocked: (ctx: LegendUnlockContext) => boolean;
}

export interface CompendiumProgress {
  defeatedCounts: Partial<Record<BestiaryId, number>>;
  discoveredBiomes: BiomeId[];
  shrinesPurified: number;
  reactionsTriggered: number;
  monumentsDiscovered: string[];
  relicsClaimed: number;
  realmsMastered: number;
}

export function createInitialCompendiumProgress(): CompendiumProgress {
  return {
    defeatedCounts: {},
    discoveredBiomes: [0], // Spawn courtyard sits in Sakura Vale
    shrinesPurified: 0,
    reactionsTriggered: 0,
    monumentsDiscovered: [],
    relicsClaimed: 0,
    realmsMastered: 0,
  };
}

export function mergeCompendiumProgress(
  base: CompendiumProgress,
  incoming: Partial<CompendiumProgress>
): CompendiumProgress {
  const defeatedCounts: Partial<Record<BestiaryId, number>> = { ...base.defeatedCounts };
  if (incoming.defeatedCounts) {
    for (const [key, val] of Object.entries(incoming.defeatedCounts)) {
      const k = key as BestiaryId;
      const num = Math.max(0, Math.floor(Number(val) || 0));
      if (num > 0) {
        defeatedCounts[k] = Math.max(defeatedCounts[k] ?? 0, num);
      }
    }
  }
  const biomeSet = new Set<BiomeId>([...base.discoveredBiomes, ...(incoming.discoveredBiomes ?? [])]);
  const monSet = new Set<string>([...base.monumentsDiscovered, ...(incoming.monumentsDiscovered ?? [])]);
  return {
    defeatedCounts,
    discoveredBiomes: Array.from(biomeSet).sort((a, b) => a - b),
    shrinesPurified: Math.max(base.shrinesPurified, incoming.shrinesPurified ?? 0),
    reactionsTriggered: Math.max(base.reactionsTriggered, incoming.reactionsTriggered ?? 0),
    monumentsDiscovered: Array.from(monSet),
    relicsClaimed: Math.max(base.relicsClaimed, incoming.relicsClaimed ?? 0),
    realmsMastered: Math.max(base.realmsMastered, incoming.realmsMastered ?? 0),
  };
}

function formatPolicy(policy: EnemyPolicy): string {
  switch (policy) {
    case 'chaser':
      return 'Vanguard Stalker';
    case 'charger':
      return 'Lunging Striker';
    case 'kiter':
      return 'Arcane Marksman';
    case 'heavy':
      return 'Siege Juggernaut';
  }
}

export const BESTIARY_ORDER: BestiaryId[] = [
  'ashigaru',
  'ronin',
  'onmyoji',
  'oni',
  'kitsune',
  'tengu',
  'kappa',
  'yurei',
  'yuki-onna',
  'jorogumo',
  'karakasa',
  'gashadokuro',
  'umi-bozu',
  'bengal-tiger',
  'sacred-peacock',
  'sacred-elephant',
  'king-cobra',
  'sacred-bull',
  'yeti',
  'bigfoot',
  'labyrinth-warden',
  'crocodile',
];

function buildArchetypeEntry(
  id: EnemyArchetype,
  meta: Omit<BestiaryEntry, 'id' | 'name' | 'hp' | 'damage' | 'speed' | 'policyLabel' | 'xp' | 'score'>
): BestiaryEntry {
  const spec = ENEMY_SPECS[id];
  return {
    id,
    name: spec.name,
    hp: spec.hp,
    damage: spec.damage,
    speed: spec.speed,
    policyLabel: formatPolicy(spec.policy),
    xp: spec.xp,
    score: spec.score,
    ...meta,
  };
}

export const BESTIARY_ENTRIES: Record<BestiaryId, BestiaryEntry> = {
  ashigaru: buildArchetypeEntry('ashigaru', {
    japaneseTitle: 'Yari Ashigaru',
    category: 'edo',
    categoryLabel: 'Edo Vanguard',
    threatRank: 'I',
    accentHex: '#e07a5f',
    habitat: 'Sakura Edo Valley, Castles & Stone Roads',
    lore: 'Conscripted foot soldiers bound to a fallen warlord by crimson seal-scrolls. Even in undeath they march in tight lacquered ranks, thrusting bamboo-shafted yari spears toward any living blade.',
    tactic: 'Punish their brief spear windup with a Wind (Kaze) combo or Perfect Parry [RMB/K] to shatter their stance instantly.',
    unlockHint: 'Defeat an Ashigaru Spearman patrolling Edo courtyards and roads.',
  }),
  ronin: buildArchetypeEntry('ronin', {
    japaneseTitle: 'Noroi Ronin',
    category: 'edo',
    categoryLabel: 'Edo Duelist',
    threatRank: 'II',
    accentHex: '#f43f5e',
    habitat: 'Sakura Edo Valley, Frost Peaks & Castle Ruins',
    lore: 'Masterless swordsmen whose katanas drank cursed smoke from the shattered shrines. They coil low beneath woven sedge hats before exploding forward in a blinding iaijutsu lunge.',
    tactic: 'Watch for their crouched telegraph; sidestep with Dash [Shift/Space] or meet the lunge with Perfect Parry [RMB/K] for a 1.85x Riposte.',
    unlockHint: 'Defeat a Cursed Ronin along the outer valleys or bamboo paths.',
  }),
  onmyoji: buildArchetypeEntry('onmyoji', {
    japaneseTitle: 'Yami Onmyoji',
    category: 'edo',
    categoryLabel: 'Edo Sorcerer',
    threatRank: 'II',
    accentHex: '#c084fc',
    habitat: 'Crimson Shrine Terraces & Celestial Citadel',
    lore: 'Rogue diviners who inverted the Five Elements into violet shikigami talismans. Keeping their distance behind shrine walls, they weave rapid spirit bolts that punish static footwork.',
    tactic: 'Close distance with Thunder Bolt Step [E] or reflect their talisman orb back using Perfect Parry [RMB/K].',
    unlockHint: 'Defeat a Dark Onmyoji guarding cursed shrine terraces.',
  }),
  oni: buildArchetypeEntry('oni', {
    japaneseTitle: 'Aka Oni',
    category: 'edo',
    categoryLabel: 'Edo Demon',
    threatRank: 'IV',
    accentHex: '#fb7185',
    habitat: 'Ash Oni Caldera & Crimson Shrine Terraces',
    lore: 'Towering iron-horned ogres forged in volcanic ash. Wielding studded kanabo war clubs heavier than temple bells, a single slam fractures stone pavements in a fiery shockwave.',
    tactic: 'Trigger Overload (Flame + Thunder) to stagger them out of their slam windup, or leap over the shockwave with Sky Plunge [B].',
    unlockHint: 'Defeat a Crimson Oni near the Ash Caldera or higher shrines.',
  }),
  kitsune: buildArchetypeEntry('kitsune', {
    japaneseTitle: 'Kyubi no Kitsune',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'III',
    accentHex: '#fbbf24',
    habitat: 'Sakura Edo Valley & Celestial Citadel',
    lore: 'Ancient nine-tailed fox spirits whose golden tails shimmer with foxfire (kitsunebi). Neither purely cruel nor kind, they test wandering blades with illusions and arcing ember orbs.',
    tactic: 'Weave diagonally through foxfire volleys and slice through them with Iaijutsu Blade Wave [R].',
    unlockHint: 'Defeat a Kyubi Kitsune beneath the sakura groves.',
  }),
  tengu: buildArchetypeEntry('tengu', {
    japaneseTitle: 'Karasu Tengu',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'III',
    accentHex: '#f97316',
    habitat: 'Bamboo Highlands, Frost Peaks & Castle Ruins',
    lore: 'Raven-winged mountain ascetics rumored to have taught the first swordmasters their wind arts. They dive at gale velocity with feathered fans and obsidian blades.',
    tactic: 'Bait their high-speed charge into an open clearing, then counter with 360° Cyclone Slash [N].',
    unlockHint: 'Defeat a Karasu Tengu across the mountain highlands.',
  }),
  kappa: buildArchetypeEntry('kappa', {
    japaneseTitle: 'Kamo Kappa',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'II',
    accentHex: '#34d399',
    habitat: 'Kamo Riverlands & Coral Sea Atolls',
    lore: 'Amphibious river tricksters crowned with a water-filled dish upon their skulls. Nimble and relentless near bridges and reeds, they swarm unwary travelers who wade off the stone roads.',
    tactic: 'Keep moving to avoid encirclement; Wind Gale Cleave [E] scatters multiple Kappas in one arc.',
    unlockHint: 'Defeat a Kamo Kappa along the riverbanks and bridges.',
  }),
  yurei: buildArchetypeEntry('yurei', {
    japaneseTitle: 'Onryo Yurei',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'III',
    accentHex: '#5eead4',
    habitat: 'Yurei Haunted Village & Midnight Lantern Paths',
    lore: 'Restless Edo spirits drifting in pale burial kimonos beneath flickering paper lanterns. Their mournful spectral orbs chill the air and drain the resolve of careless swordsmen.',
    tactic: 'Flame (Hi) strikes burn away their mist swiftly; parry their jade wisp bolts for free Ki.',
    unlockHint: 'Defeat a Vengeful Yurei in haunted or mist-veiled realms.',
  }),
  'yuki-onna': buildArchetypeEntry('yuki-onna', {
    japaneseTitle: 'Yuki-Onna',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'III',
    accentHex: '#7dd3fc',
    habitat: 'Yukiguni Frost Peaks & Winter Snowstorms',
    lore: 'The Snow Maiden of northern blizzards, gliding weightlessly over deep drifts without leaving a single footprint. Her frost-breath lances crystallize mist into razor shards.',
    tactic: 'Switch to Flame (Hi) stance for heavy Swirl Blaze reactions and sprint sideways during her ice casts.',
    unlockHint: 'Defeat a Yuki-Onna amidst the Yukiguni Frost Peaks.',
  }),
  jorogumo: buildArchetypeEntry('jorogumo', {
    japaneseTitle: 'Jorogumo',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'III',
    accentHex: '#e879f9',
    habitat: 'Yurei Haunted Village & Bamboo Deepwoods',
    lore: 'A shapeshifting silk-weaver clad in scarlet kimono patterns, skittering on obsidian arachnid limbs. She lunges from shadowy corners with venomous silk fangs.',
    tactic: 'Listen for her lunge windup and interrupt her rush with Flame + Thunder Overload stagger.',
    unlockHint: 'Defeat a Jorogumo Spider in shadowed village paths.',
  }),
  karakasa: buildArchetypeEntry('karakasa', {
    japaneseTitle: 'Karakasa-Obake',
    category: 'yokai',
    categoryLabel: 'Folklore Yokai',
    threatRank: 'II',
    accentHex: '#fb923c',
    habitat: 'Yurei Haunted Village & Rainy Courtyards',
    lore: 'Centuries-old oiled paper umbrellas awakened as one-eyed, single-sandaled tsukumogami spirits. They hop with surprising agility, lunging with long crimson tongues.',
    tactic: 'Fast melee combos keep them staggered before they can bounce past your guard.',
    unlockHint: 'Defeat a Karakasa-Obake hopping through haunted districts.',
  }),
  gashadokuro: buildArchetypeEntry('gashadokuro', {
    japaneseTitle: 'Gashadokuro',
    category: 'yokai',
    categoryLabel: 'Colossal Yokai',
    threatRank: 'V',
    accentHex: '#e2e8f0',
    habitat: 'Shattered Castle Ruins & Ash Oni Caldera',
    lore: 'A towering skeletal colossus assembled from the unburied bones of forgotten siege battles. Its hollow teeth clatter like distant thunder before its massive fists pulverize the earth.',
    tactic: 'Respect its wide slam radius—use Sky Plunge [B] for airborne invulnerability and punish during recovery.',
    unlockHint: 'Defeat a Gashadokuro Titan amidst castle ruins.',
  }),
  'umi-bozu': buildArchetypeEntry('umi-bozu', {
    japaneseTitle: 'Umi-Bozu',
    category: 'yokai',
    categoryLabel: 'Colossal Yokai',
    threatRank: 'V',
    accentHex: '#38bdf8',
    habitat: 'Coral Sea Atolls & Sunken Armada Wreck',
    lore: 'An abyssal black-ink sea monk rising from calm moonlit tides to capsize whole armadas. Twin glowing eyes pierce the salt spray just before crushing tidal slams erupt.',
    tactic: 'Electrify the mist with Thunder (Rai) stance and kite around pillars while charging Tempest Vortex [Q].',
    unlockHint: 'Defeat an Umi-Bozu Sea Monk along sea realms.',
  }),
  'bengal-tiger': buildArchetypeEntry('bengal-tiger', {
    japaneseTitle: 'Vyaghra · Royal Tiger',
    category: 'india',
    categoryLabel: 'Sacred Guardian',
    threatRank: 'IV',
    accentHex: '#f59e0b',
    habitat: 'Swarna Temple Lands & Sunlit Jungles',
    lore: 'Sovereign striped guardian of India’s ancient temple forests, radiating golden solar vigor. Faster than any earthly blade, it stalks low before pouncing with thunderous claws.',
    tactic: 'Its pounce is lightning-fast—keep Ward Shield [V] raised or time Perfect Parry [RMB/K] the instant it springs.',
    unlockHint: 'Defeat a Royal Bengal Tiger in the Indian temple realms.',
  }),
  'sacred-peacock': buildArchetypeEntry('sacred-peacock', {
    japaneseTitle: 'Mayura · Celestial Peacock',
    category: 'india',
    categoryLabel: 'Sacred Guardian',
    threatRank: 'III',
    accentHex: '#2dd4bf',
    habitat: 'Swarna Temple Lands & Divine Sanctuaries',
    lore: 'Emerald-plumed celestial bird whose fanned tail shimmers with a hundred watchful sapphire eyes. It sweeps iridescent feather bolts across temple courtyards like falling starlight.',
    tactic: 'Deflect its emerald projectiles with Perfect Parry [RMB/K] and press in using Wind (Kaze) speed bonus.',
    unlockHint: 'Defeat a Mayura Divine Peacock in sacred Indian courtyards.',
  }),
  'sacred-elephant': buildArchetypeEntry('sacred-elephant', {
    japaneseTitle: 'Airavata · Temple Titan',
    category: 'india',
    categoryLabel: 'Sacred Guardian',
    threatRank: 'V',
    accentHex: '#fcd34d',
    habitat: 'Swarna Temple Lands & Grand Sanctuary Gates',
    lore: 'Crowned in gilded ceremonial silk and vermilion tilak markings, this colossal guardian mirrors mythic Airavata, bearer of storm clouds. Its earth-shaking stomp commands absolute respect.',
    tactic: 'Chip with ranged Blade Waves [R] and chain elemental reactions; avoid standing directly ahead during its trunk-raise windup.',
    unlockHint: 'Defeat an Airavata Temple Elephant in the Indian realms.',
  }),
  'king-cobra': buildArchetypeEntry('king-cobra', {
    japaneseTitle: 'Nagaraja · King Cobra',
    category: 'india',
    categoryLabel: 'Sacred Guardian',
    threatRank: 'III',
    accentHex: '#a3e635',
    habitat: 'Swarna Temple Lands & Ancient Stepwells',
    lore: 'Hooded serpent guardian of subterranean temple treasuries, adorned with golden spectacle markings. It coils silently before spitting venomous jade arcs or striking in a blur.',
    tactic: 'Strafe continuously to evade spit volleys and cleave cleanly with Cyclone Slash [N].',
    unlockHint: 'Defeat a Sacred Naga Cobra near Indian temple sanctuaries.',
  }),
  'sacred-bull': buildArchetypeEntry('sacred-bull', {
    japaneseTitle: 'Nandi · Sacred Bull',
    category: 'india',
    categoryLabel: 'Sacred Guardian',
    threatRank: 'IV',
    accentHex: '#f8fafc',
    habitat: 'Divine India Sanctuaries & Mountain Shrines',
    lore: 'Snow-white temple guardian draped in saffron garlands and bronze bells. Unyielding as granite, it lowers curved horns and charges like an avalanche across sacred flagstone.',
    tactic: 'Sidestep its straight-line bull rush with Dash [Shift/Space], then unleash a full Flame combo into its flank.',
    unlockHint: 'Defeat a Sacred Nandi Bull guarding Indian sanctuaries.',
  }),
  yeti: buildArchetypeEntry('yeti', {
    japaneseTitle: 'Yukiotoko · Himavat Yeti',
    category: 'beast',
    categoryLabel: 'Alpine Colossus',
    threatRank: 'V',
    accentHex: '#bae6fd',
    habitat: 'Himavat Alpine Peaks & Snow-Capped Ridges',
    lore: 'A towering snow-furred apex colossus stalking the steepest Himalayan passes. Rare in number yet terrifyingly relentless, it tracks trespassers across ridges and valleys before slamming twin glacial fists into the snowpack.',
    tactic: 'Cannot be felled in a single clash—land 4+ strikes or chain Flame + Thunder Overload reactions, and Jump [Space] or Dash [Shift] clear of its seismic double-fist smash.',
    unlockHint: 'Defeat a Himalayan Yeti in Himavat Alpine Peaks.',
  }),
  bigfoot: buildArchetypeEntry('bigfoot', {
    japaneseTitle: 'Satori · Alpine Bigfoot',
    category: 'beast',
    categoryLabel: 'Alpine Colossus',
    threatRank: 'V',
    accentHex: '#d97706',
    habitat: 'Himavat Alpine Peaks, Pine Gorges & Waterfall Valleys',
    lore: 'An ancient shaggy mountain giant striding silently through towering snow-laden pines and misty waterfall basins. Once alerted, it pursues relentlessly across steep slopes and pulverizes stone with earth-shaking overhead smashes.',
    tactic: 'Endures heavy punishment with iron poise—parry its smashing impact with Perfect Parry [RMB/K] or leap upward with Sky Plunge [B] to break its guard.',
    unlockHint: 'Defeat an Alpine Bigfoot in Himavat Alpine Peaks.',
  }),
  'labyrinth-warden': buildArchetypeEntry('labyrinth-warden', {
    japaneseTitle: 'Kuroi Banin · Blind Maze Stalker',
    category: 'yokai',
    categoryLabel: 'Labyrinth Guardian',
    threatRank: 'V',
    accentHex: '#ef4444',
    habitat: 'Kuroi Shadow Labyrinth (Blind Maze)',
    lore: 'An iron-armored shadow sentinel bound to patrol the shifting stone corridors of the Kuroi Labyrinth. Its strikes shatter ribs in moments and blades glance off its obsidian plate.',
    tactic: 'Avoid prolonged duels—acquire limited Flashbang orbs inside the maze, press [C] to blind & stagger nearby Wardens, sprint across wind pads, or slam sliding gates [F] shut behind you.',
    unlockHint: 'Encounter or blind a Labyrinth Warden inside Kuroi Shadow Labyrinth.',
  }),
  crocodile: {
    id: 'crocodile',
    name: 'Kamo River Crocodile',
    japaneseTitle: 'Kawa Wani',
    category: 'beast',
    categoryLabel: 'River Predator',
    threatRank: 'II',
    accentHex: '#4ade80',
    hp: 48,
    damage: 16,
    speed: 3.4,
    policyLabel: 'Submerged Ambusher',
    xp: 28,
    score: 160,
    habitat: 'Kamo Riverlands & Deep Water Crossings',
    lore: 'Armored emerald-scaled apex hunters lurking beneath ripples and reeds. When a samurai wades into the current, ripples tighten before the beast erupts upward in a snapping lunge.',
    tactic: 'Watch for bubbling telegraph ripples and Dash [Shift/Space] sideways, or strike first with Blade Wave [R] from the bank.',
    unlockHint: 'Slay a Kamo River Crocodile while crossing river waters.',
  },
};

export const CROCODILE_ASCII_PORTRAIT: string[] = [
  '        ~~~~~~~           ',
  '     ~~/^^^^^^\\~~         ',
  '   ~/  (o)  (o)  \\~       ',
  '  /====\\________/====\\    ',
  ' <  \\/\\/\\/\\/\\/\\/\\/\\/  >   ',
  '  \\==/\\==========/\\==/    ',
  '    /##\\########/##\\      ',
  '   /####\\######/####\\     ',
  '  ~~\\####\\####/####/~~    ',
  ' ~~~~~\\###\\##/###/~~~~~   ',
  '   ~~~~\\########/~~~~     ',
  '     ~~~\\######/~~~       ',
  '       ~~\\####/~~         ',
  '         ~\\##/~           ',
];

export const BIOME_LORE_ENTRIES: BiomeLoreEntry[] = [
  {
    id: 0,
    name: 'Sakura Vale',
    japaneseName: 'Sakura no Tani',
    accentHex: '#f472b6',
    climate: 'Mild Spring Breezes · Drifting Petals',
    hazards: 'Patrolling Ashigaru & Kitsune Illusions',
    inhabitants: 'Ashigaru Spearman, Cursed Ronin, Kyubi Kitsune',
    description:
      'Sun-dappled Edo courtyards and cobbled lantern avenues framed by ancient cherry groves. Beneath the drifting pink canopy, the old shogunate roads radiate outward toward the realm’s five sacred Torii shrines.',
    fieldNote:
      'Blossom petals gather thick within the radius of living sakura trees, softening visibility yet marking tranquil landmarks and safe bearings back to the central courtyard.',
    artColorHex: '#f9a8d4',
    asciiArt: [
      '         *   .   *    .    *        ',
      '      .(***).  .   .(***).          ',
      '     (*******)    (*******)  _||_   ',
      '      \\**||*/      \\**||*/  [====]  ',
      '   *    ||    .      ||      |  |   ',
      '  ......||...........||......|..|.. ',
      '  :::::====::::::/====\\::::::====:: ',
      '  ~~~~~~..~~~~~~/......\\~~~~~~~~~~~ ',
    ],
  },
  {
    id: 1,
    name: 'Bamboo Highlands',
    japaneseName: 'Take no Kogen',
    accentHex: '#4ade80',
    climate: 'Whispering Mountain Gale · Jade Shade',
    hazards: 'Narrow Sightlines & Diving Tengu Strikes',
    inhabitants: 'Karasu Tengu, Cursed Ronin, Jorogumo Spider',
    description:
      'Towering emerald culms sway like wind-chimes across terraced hillsides. Sunbeams slice vertically through the canopy while unseen mountain spirits ride the upper gusts between stone lookout walls.',
    fieldNote:
      'Use the dense bamboo trunks to break line-of-sight against ranged Onmyoji and Kitsune; enemies cannot initiate or land strikes through solid stone or timber.',
    artColorHex: '#86efac',
    asciiArt: [
      '   ||  /  ||  \\  ||  /  ||   ||  \\  ',
      '   ||-/   ||   \\-||-/   ||   ||   \\ ',
      '   ||     ||     ||     ||   ||     ',
      '   ||  \\  ||  /  ||     ||\\  ||  /  ',
      '   ||   \\-||-/   ||     || \\-||-/   ',
      '   ||     ||     ||  /\\ ||   ||     ',
      '  /..\\.../..\\.../..\\/__\\..\\./..\\..  ',
      '  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ ',
    ],
  },
  {
    id: 2,
    name: 'Kamo Riverlands',
    japaneseName: 'Kamo-gawa',
    accentHex: '#38bdf8',
    climate: 'Cool River Mist · Swift Current',
    hazards: 'Lurking Kamo Crocodiles & Flooded Fords',
    inhabitants: 'Kamo Kappa, River Crocodiles, Umi-Bozu',
    description:
      'Clear cobalt waterways split the valley floor, spanned by weathered timber bridges and fringed with swaying reeds. Legend holds that ancient shogunate relics were hidden beyond the eastern crocodile bend.',
    fieldNote:
      'Wading is always possible when bridges lie distant, yet watch the surface closely: concentric ripples betray a submerged crocodile coiling to leap.',
    artColorHex: '#7dd3fc',
    asciiArt: [
      '          .---.      .---.          ',
      '   ,,    /     \\____/     \\    ,,   ',
      '  ||||==[==================]==||||  ',
      '  ~~~~  |  ~~~  ~~~~  ~~~  |  ~~~~  ',
      '  ~~ ~~ ~~~~~  ~(o)(o)~  ~~~~~ ~~   ',
      '  ~~~~ ~~~~  ~~~~\\==/~~~~  ~~~~ ~~  ',
      '  ~~~~~~~~~ ~~~~~~~~~~~~~~~~ ~~~~~  ',
      '  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ ',
    ],
  },
  {
    id: 3,
    name: 'Crimson Shrine Terraces',
    japaneseName: 'Akai Jinja Dan',
    accentHex: '#fb7185',
    climate: 'Incense Smoke · Amber Lantern Glow',
    hazards: 'Arcane Talismans & Heavy Oni Patrols',
    inhabitants: 'Dark Onmyoji, Crimson Oni, Vengeful Yurei',
    description:
      'Stepped vermilion stone plazas lined with flickering iron braziers and sacred shimenawa pillars. Once sanctuaries of prayer, these high terraces now pulse with restless spirit fire awaiting purification.',
    fieldNote:
      'Stand near an unattuned Torii Core and press Interact [F] to purify it, banishing the crimson miasma and restoring vital spirit across the realm.',
    artColorHex: '#fda4af',
    asciiArt: [
      '      _________________________     ',
      '     \\=========================/    ',
      '       ||  _______________  ||      ',
      '       || [===============] ||      ',
      '     * ||     ||  *  ||     || *    ',
      '    [|]||     || / \\ ||     ||[|]   ',
      '  =====||=====||=====||=====||===== ',
      '  :::::::::::=========::::::::::::: ',
    ],
  },
  {
    id: 4,
    name: 'Ash Oni Caldera',
    japaneseName: 'Hai no Oni Kako',
    accentHex: '#fb923c',
    climate: 'Scorching Embers · Volcanic Haze',
    hazards: 'Molten Lava Rifts & Siege Juggernauts',
    inhabitants: 'Crimson Oni, Gashadokuro Titan, Dark Onmyoji',
    description:
      'Charred obsidian slopes fractured by glowing magma fissures where the oldest yokai forge their war-iron. Cinders drift upward into darkened skies while earth-shaking titans patrol the caldera rim.',
    fieldNote:
      'Never step across glowing lava rifts—use Dash [Space] or 2.5D jumps to clear narrow cracks, and trigger Overload reactions to stagger towering demons.',
    artColorHex: '#fdba74',
    asciiArt: [
      '            *     .    *            ',
      '          .   /\\  *  /\\   .         ',
      '            _/  \\___/  \\_           ',
      '          _/   /~~~~~\\   \\_         ',
      '        _/  __/~~~~~~~\\__  \\_       ',
      '   *  _/___/  ~~#####~~  \\___\\_  *  ',
      '  ###/~~~~~###~~~~~~~~~###~~~~~\\### ',
      '  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ ',
    ],
  },
];

export const SAMURAI_LEGENDS: SamuraiLegendEntry[] = [
  {
    id: 'five-torii',
    chapter: 'Scroll I',
    title: 'Chronicle of the Five Torii',
    subtitle: 'How the Seal of Edo Fractured Across Ten Realms',
    accentHex: '#f5d27a',
    asciiEmblem: [
      '     _____________________     ',
      '    \\=====================/    ',
      '      ||  ___________  ||      ',
      '      || [===========] ||      ',
      '      ||      |||      ||      ',
    ],
    paragraphs: [
      'When the last eclipse lingered three nights over Kyoto, the Five Great Torii anchoring the spirit barrier cracked from crown to stone. Ancient yokai slipped from mountain mist, and forgotten warlords rose beneath tattered standards.',
      'Only a blade tempered in the three breath-arts—Wind, Flame, and Thunder—can re-attune the shattered gates. Yet as each shrine clears, distant dimensional portals hum awake, linking Edo’s valleys to frozen peaks, sunken armadas, and the golden temple realms of India.',
    ],
    unlockRequirementText: 'Inscribed at the start of your journey.',
    isUnlocked: () => true,
  },
  {
    id: 'three-stances',
    chapter: 'Scroll II',
    title: 'Way of the Three Breaths',
    subtitle: 'Kaze (Wind) · Hi (Flame) · Rai (Thunder)',
    accentHex: '#5eead4',
    asciiEmblem: [
      '         /\\    *    /\\         ',
      '    ~~~~/  \\~~(+)~~/  \\~~~~    ',
      '   ====(  KAZE | HI | RAI  )===',
      '        \\  /   |   \\  /        ',
      '         \\/    v    \\/         ',
    ],
    paragraphs: [
      'The swordmasters of the Five Shrines taught that no single element conquers every storm. Kaze grants swift footwork and wide gale sweeps; Hi ignites decisive crimson arcs; Rai strikes with sudden forked velocity.',
      'True mastery lies in weaving two elements upon one foe: Wind fanning Flame erupts into Swirl Blaze; Wind carrying Thunder unleashes Electro Swirl; and Flame colliding with Thunder detonates a bone-rattling Overload.',
    ],
    unlockRequirementText: 'Inscribed at the start of your journey.',
    isUnlocked: () => true,
  },
  {
    id: 'blood-steel',
    chapter: 'Scroll III',
    title: 'Oath of the Iron Uchigatana',
    subtitle: 'First Trial of Steel and Blood',
    accentHex: '#fb7185',
    asciiEmblem: [
      '                  /\\           ',
      '                 /  \\          ',
      '    [===|=======|====>         ',
      '                 \\  /          ',
      '                  \\/           ',
    ],
    paragraphs: [
      'Every wandering samurai begins with humble folded iron—no divine blessing, no ancestral crest, only balance, edge, and discipline. In the courtyard dust, the first strike separates legend from memory.',
      'Veterans say a blade remembers the battles it survives: every deflected spear, every shattered curse, and every narrow step taken at the brink of defeat tempers the wielder far more than the forge.',
    ],
    unlockRequirementText: 'Defeat your first enemy in battle.',
    isUnlocked: (ctx) => ctx.totalDefeated >= 1,
  },
  {
    id: 'elemental-resonance',
    chapter: 'Scroll IV',
    title: 'The Alchemical Spark',
    subtitle: 'Resonance Between Stances',
    accentHex: '#c084fc',
    asciiEmblem: [
      '          \\   |   /            ',
      '         -- ( * ) --           ',
      '        /  /  |  \\  \\          ',
      '       *  /   *   \\  *         ',
    ],
    paragraphs: [
      'During the Siege of Crimson Terrace, a lone ronin fought twelve Oni without a shield by changing breath mid-swing. His first cut painted embers across their armor; his second summoned lightning down the ridge.',
      'The resulting detonation split the courtyard basalt in two—giving birth to the resonance arts practiced by the Order of Kaze no Ken.',
    ],
    unlockRequirementText: 'Trigger an Elemental Reaction in combat.',
    isUnlocked: (ctx) => ctx.reactionsTriggered >= 1,
  },
  {
    id: 'purified-gate',
    chapter: 'Scroll V',
    title: 'Song of the Purified Shrine',
    subtitle: 'Restoring Light to the Torii',
    accentHex: '#2dd4bf',
    asciiEmblem: [
      '            . * .              ',
      '          * ( + ) *            ',
      '        ===||===||===          ',
      '           ||   ||             ',
      '        ___||___||___          ',
    ],
    paragraphs: [
      'When a Torii Core is cleansed, its crimson rot dissolves into pale jade lanterns and wind-chimes audible across half a league. Local kami return to shelter weary travelers and calm the surrounding mists.',
      'Purifying the required shrines alongside each realm’s battle trial breaks the seal to the next map on the ten-realm pilgrimage.',
    ],
    unlockRequirementText: 'Purify at least 1 Sacred Torii Shrine.',
    isUnlocked: (ctx) => ctx.shrinesPurified >= 1,
  },
  {
    id: 'sacred-monuments',
    chapter: 'Scroll VI',
    title: 'Sanctuaries of Peace',
    subtitle: 'Great Monuments of Japan & India',
    accentHex: '#fde047',
    asciiEmblem: [
      '             /\\                ',
      '           _/==\\_              ',
      '         _/======\\_            ',
      '        |  [ || ]  |           ',
      '       ==============          ',
    ],
    paragraphs: [
      'Scattered far from the warring shrines stand timeless wonders of stone, cedar, and marble—Himeji’s White Heron Keep, Fushimi Inari’s vermilion halls, the Taj Mahal, Konark’s Sun Temple, and more.',
      'No hostile blade or yokai may cross their sacred thresholds. Inside, warm lantern motes rise softly toward vaulted ceilings, inviting travelers to pause, breathe, and admire the craft of ages.',
    ],
    unlockRequirementText: 'Discover an Iconic Monument on your travels.',
    isUnlocked: (ctx) => ctx.monumentsDiscovered >= 1,
  },
  {
    id: 'forgotten-relics',
    chapter: 'Scroll VII',
    title: 'Vault of the Legendary Blades',
    subtitle: 'Kagutsuchi, Hyorin-maru, Raijin, Muramasa & Surya',
    accentHex: '#fb923c',
    asciiEmblem: [
      '       *    /\\    *            ',
      '          <[==]>               ',
      '       ====[||]====            ',
      '            ||                 ',
      '           /__\\                ',
    ],
    paragraphs: [
      'Five mythic blades and the Shogun’s Ward Shield were hidden upon secluded relic altars so no tyrant could claim them all. Each altar tests the explorer’s courage—some lie across crocodile-haunted bends, others atop volcanic ridges.',
      'Those who claim the Solar Chakra Blade Surya in India’s golden sanctuaries wield light said to rival the dawn itself.',
    ],
    unlockRequirementText: 'Claim a Hidden Relic Altar or legendary blade.',
    isUnlocked: (ctx) => ctx.relicsClaimed >= 1,
  },
  {
    id: 'ten-realms-pilgrim',
    chapter: 'Scroll VIII',
    title: 'Pilgrim of the Ten Realms',
    subtitle: 'Master of Edo and the Golden Sanctuaries',
    accentHex: '#a78bfa',
    asciiEmblem: [
      '       .  *  /\\  *  .          ',
      '     *  ____/  \\____  *        ',
      '        \\  / () \\  /           ',
      '         \\/______\\/            ',
      '        ============           ',
    ],
    paragraphs: [
      'Few blades survive long enough to walk all five biomes—from petal-strewn Sakura Vale to the burning Ash Oni Caldera—let alone master a realm’s full trial and step through the swirling portal beyond.',
      'Whoever chronicles every spirit in this Bestiary and walks every horizon earns the silent bow of the Five Shrines: a true Kaze no Ken, Sword of the Wind.',
    ],
    unlockRequirementText: 'Master a Realm or discover 3 distinct Biomes.',
    isUnlocked: (ctx) => ctx.realmsMastered >= 1 || ctx.discoveredBiomesCount >= 3,
  },
];

export function computeLegendContext(progress: CompendiumProgress): LegendUnlockContext {
  let totalDefeated = 0;
  let uniqueEnemiesDefeated = 0;
  for (const val of Object.values(progress.defeatedCounts)) {
    const n = val ?? 0;
    if (n > 0) {
      totalDefeated += n;
      uniqueEnemiesDefeated++;
    }
  }
  return {
    totalDefeated,
    uniqueEnemiesDefeated,
    discoveredBiomesCount: progress.discoveredBiomes.length,
    shrinesPurified: progress.shrinesPurified,
    reactionsTriggered: progress.reactionsTriggered,
    monumentsDiscovered: progress.monumentsDiscovered.length,
    relicsClaimed: progress.relicsClaimed,
    realmsMastered: progress.realmsMastered,
  };
}

export function countUnlockedLegends(progress: CompendiumProgress): number {
  const ctx = computeLegendContext(progress);
  return SAMURAI_LEGENDS.filter((l) => l.isUnlocked(ctx)).length;
}
