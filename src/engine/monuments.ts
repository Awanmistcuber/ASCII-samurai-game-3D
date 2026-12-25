import { REALMS, RealmId } from './realms';
import { LightSource, TileType } from './types';

export type MonumentCountry = 'Japan' | 'India';

export type MonumentArchitecture =
  | 'himeji-castle'
  | 'fushimi-inari'
  | 'kinkaku-ji'
  | 'pagoda'
  | 'kaminarimon'
  | 'matsumoto-castle'
  | 'todai-ji'
  | 'itsukushima-torii'
  | 'osaka-castle'
  | 'tokyo-tower'
  | 'taj-mahal'
  | 'golden-temple'
  | 'hawa-mahal'
  | 'india-gate';

export interface MonumentSpec {
  id: string;
  realmId: RealmId;
  country: MonumentCountry;
  name: string;
  localName: string;
  cityTag: string;
  tagline: string;
  touristFact: string;
  architecture: MonumentArchitecture;
  offsetX: number;
  offsetY: number;
  footprintRadius: number;
  interiorRadius: number;
  primaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  heightScale3D: number;
  widthScale3D: number;
}

export interface MonumentPoint extends MonumentSpec {
  x: number;
  y: number;
  discovered: boolean;
}

export interface MonumentAsciiCell {
  ch: number;
  fr: number;
  fg: number;
  fb: number;
  br: number;
  bg: number;
  bb: number;
  bold: number;
  emissive: boolean;
}

export interface MonumentSurfaceSample {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  bold?: number;
  emissive?: boolean;
}

// Primary monuments sit at (-2, -48) and secondary monuments at (-66, +6)
// relative to spawn (128, 128), placing every huge 23x23..27x27 sanctuary
// well away from the spawn courtyard, all 5 temple shrines, portals, and relic altars.
export const MONUMENT_CATALOG: Record<RealmId, readonly MonumentSpec[]> = {
  'sakura-edo': [
    {
      id: 'mon-himeji-castle',
      realmId: 'sakura-edo',
      country: 'Japan',
      name: 'Himeji Castle',
      localName: 'Himeji-jo (White Heron)',
      cityTag: 'Hyogo · Japan',
      tagline: 'UNESCO White Heron Feudal Keep',
      touristFact:
        'Built in 1609, Himeji Castle is Japan’s most visited feudal fortress, celebrated for its brilliant white plaster walls, grand tatami halls, and graceful heron-wing eaves.',
      architecture: 'himeji-castle',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [244, 240, 232],
      accentRgb: [224, 92, 82],
      heightScale3D: 4.1,
      widthScale3D: 4.0,
    },
    {
      id: 'mon-fushimi-inari',
      realmId: 'sakura-edo',
      country: 'Japan',
      name: 'Fushimi Inari Taisha',
      localName: 'Senbon Torii Avenue',
      cityTag: 'Kyoto · Japan',
      tagline: 'Thousand Vermilion Torii Gates',
      touristFact:
        'Kyoto’s iconic Fushimi Inari Shrine winds through thousands of glowing vermilion torii gates into a tranquil timber inner sanctuary dedicated to prosperity.',
      architecture: 'fushimi-inari',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [234, 68, 52],
      accentRgb: [252, 206, 98],
      heightScale3D: 3.7,
      widthScale3D: 3.7,
    },
  ],
  'frost-peaks': [
    {
      id: 'mon-kinkaku-ji',
      realmId: 'frost-peaks',
      country: 'Japan',
      name: 'Kinkaku-ji Pavilion',
      localName: 'Rokuon-ji Golden Pavilion',
      cityTag: 'Kyoto · Japan',
      tagline: 'Gold-Leaf Zen Pavilion over Mirror Pond',
      touristFact:
        'Covered in pure gold leaf and crowned with a bronze phoenix, Kinkaku-ji shelters a serene gilded zen hall hovering above Kyoto’s snow-rimmed Mirror Pond.',
      architecture: 'kinkaku-ji',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [250, 208, 92],
      accentRgb: [168, 224, 248],
      heightScale3D: 4.0,
      widthScale3D: 3.9,
    },
    {
      id: 'mon-shirakawa-pagoda',
      realmId: 'frost-peaks',
      country: 'Japan',
      name: 'Shirakawa-go Sanctuary',
      localName: 'Gassho Alpine Pagoda',
      cityTag: 'Gifu · Japan',
      tagline: 'Snow Country Heritage Timber Landmark',
      touristFact:
        'Nestled in the Japanese Alps, Shirakawa-go is beloved worldwide for its steep snow-shedding roofs and warm hearth-lit wooden interiors.',
      architecture: 'pagoda',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [224, 238, 248],
      accentRgb: [248, 186, 88],
      heightScale3D: 4.1,
      widthScale3D: 3.6,
    },
  ],
  'haunted-village': [
    {
      id: 'mon-kaminarimon',
      realmId: 'haunted-village',
      country: 'Japan',
      name: 'Senso-ji Kaminarimon',
      localName: 'Asakusa Thunder Gate',
      cityTag: 'Tokyo · Japan',
      tagline: 'Colossal Crimson Lantern Gate & Hall',
      touristFact:
        'Standing at the entrance to Tokyo’s oldest Buddhist temple, Kaminarimon’s giant 700-kilogram red lantern welcomes visitors into a grand incense-scented hall.',
      architecture: 'kaminarimon',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [226, 62, 54],
      accentRgb: [252, 208, 102],
      heightScale3D: 3.9,
      widthScale3D: 4.0,
    },
    {
      id: 'mon-kofuku-pagoda',
      realmId: 'haunted-village',
      country: 'Japan',
      name: 'Kofuku-ji Five-Story Pagoda',
      localName: 'Nara Gojunoto Spire',
      cityTag: 'Nara · Japan',
      tagline: 'Soaring Five-Tier Timber Pagoda',
      touristFact:
        'At 50 meters tall, Nara’s ancient five-story pagoda is Japan’s second-tallest wooden tower, sheltering a calm four-directional Buddha chamber within.',
      architecture: 'pagoda',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [198, 224, 214],
      accentRgb: [94, 234, 212],
      heightScale3D: 4.2,
      widthScale3D: 3.6,
    },
  ],
  'abandoned-ruins': [
    {
      id: 'mon-matsumoto-castle',
      realmId: 'abandoned-ruins',
      country: 'Japan',
      name: 'Matsumoto Castle',
      localName: 'Karasu-jo (Black Crow Keep)',
      cityTag: 'Nagano · Japan',
      tagline: 'Historic Black-Wainscoted Moat Fortress',
      touristFact:
        'Nicknamed Crow Castle for its striking black exterior, Matsumoto-jo is Japan’s oldest surviving five-tier wooden keep with grand polished-cypress halls inside.',
      architecture: 'matsumoto-castle',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [196, 194, 206],
      accentRgb: [232, 178, 86],
      heightScale3D: 4.1,
      widthScale3D: 4.0,
    },
    {
      id: 'mon-todai-ji',
      realmId: 'abandoned-ruins',
      country: 'Japan',
      name: 'Todai-ji Great Buddha Hall',
      localName: 'Daibutsuden Grand Temple',
      cityTag: 'Nara · Japan',
      tagline: 'Monumental Ancient Timber Sanctuary',
      touristFact:
        'Nara’s Todai-ji Daibutsuden was the largest wooden building on Earth for centuries, sheltering the serene Great Bronze Buddha inside its soaring pillar hall.',
      architecture: 'todai-ji',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 6,
      primaryRgb: [224, 206, 176],
      accentRgb: [248, 198, 88],
      heightScale3D: 4.0,
      widthScale3D: 4.2,
    },
  ],
  'crimson-sea': [
    {
      id: 'mon-itsukushima-torii',
      realmId: 'crimson-sea',
      country: 'Japan',
      name: 'Itsukushima Floating Shrine',
      localName: 'Miyajima O-Torii & Sea Hall',
      cityTag: 'Hiroshima · Japan',
      tagline: 'World-Famous Sea-Rising Vermilion Sanctuary',
      touristFact:
        'Ranked one of Japan’s Three Most Scenic Views, Miyajima’s floating vermilion corridors and sea-rising Great Torii glide over the tranquil Seto Inland Sea.',
      architecture: 'itsukushima-torii',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [238, 66, 52],
      accentRgb: [252, 214, 118],
      heightScale3D: 4.0,
      widthScale3D: 4.0,
    },
    {
      id: 'mon-nagasaki-arch',
      realmId: 'crimson-sea',
      country: 'Japan',
      name: 'Nagasaki Harbor Citadel',
      localName: 'Dejima Seafront Hall',
      cityTag: 'Nagasaki · Japan',
      tagline: 'Historic Lantern-Lit Maritime Pavilion',
      touristFact:
        'Once Japan’s historic gateway to maritime trade across the open seas, Nagasaki’s lantern-lined waterfront hall welcomes peaceful travelers from every horizon.',
      architecture: 'kaminarimon',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [236, 124, 78],
      accentRgb: [125, 211, 252],
      heightScale3D: 3.8,
      widthScale3D: 3.8,
    },
  ],
  'shadow-citadel': [
    {
      id: 'mon-osaka-castle',
      realmId: 'shadow-citadel',
      country: 'Japan',
      name: 'Osaka Castle',
      localName: 'Osaka-jo Tenshukaku',
      cityTag: 'Osaka · Japan',
      tagline: 'Gilded Imperial Shogun Fortress Keep',
      touristFact:
        'Founded by Toyotomi Hideyoshi in 1583, Osaka Castle dazzles visitors with its towering stone ramparts, gold-leaf screens inside, and copper-green eaves.',
      architecture: 'osaka-castle',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [234, 224, 206],
      accentRgb: [250, 204, 72],
      heightScale3D: 4.2,
      widthScale3D: 4.0,
    },
    {
      id: 'mon-tokyo-tower',
      realmId: 'shadow-citadel',
      country: 'Japan',
      name: 'Tokyo Tower',
      localName: 'Crimson Lattice Observation Spire',
      cityTag: 'Tokyo · Japan',
      tagline: 'Iconic 333-Meter Crimson Sky Spire',
      touristFact:
        'Soaring 333 meters above central Tokyo in international orange and white, Tokyo Tower invites explorers inside its luminous glass-and-steel base atrium.',
      architecture: 'tokyo-tower',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [244, 82, 62],
      accentRgb: [248, 244, 238],
      heightScale3D: 4.4,
      widthScale3D: 3.5,
    },
  ],
  'swarna-mandir': [
    {
      id: 'mon-taj-mahal',
      realmId: 'swarna-mandir',
      country: 'India',
      name: 'Taj Mahal',
      localName: 'Crown of the Palace · Agra',
      cityTag: 'Agra · India',
      tagline: 'Ivory-White Marble Wonder of the World',
      touristFact:
        'One of the New Seven Wonders of the World, the Taj Mahal rises in luminous Makrana marble with a vaulted domed interior chamber, inlaid cenotaph screen, four minarets, and a mirrored Charbagh pool.',
      architecture: 'taj-mahal',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 13,
      interiorRadius: 6,
      primaryRgb: [252, 248, 238],
      accentRgb: [248, 202, 92],
      heightScale3D: 4.3,
      widthScale3D: 4.4,
    },
    {
      id: 'mon-golden-temple',
      realmId: 'swarna-mandir',
      country: 'India',
      name: 'Harmandir Sahib',
      localName: 'Sri Golden Temple · Amritsar',
      cityTag: 'Amritsar · India',
      tagline: 'Gilded Sanctum upon Sacred Amrit Sarovar',
      touristFact:
        'Amritsar’s revered Golden Temple gleams in pure gold leaf across the sacred Amrit Sarovar pool, welcoming peaceful visitors through all four cardinal doorways into its luminous sanctum.',
      architecture: 'golden-temple',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [252, 206, 74],
      accentRgb: [255, 246, 214],
      heightScale3D: 4.1,
      widthScale3D: 4.1,
    },
  ],
  'kailash-dham': [
    {
      id: 'mon-hawa-mahal',
      realmId: 'kailash-dham',
      country: 'India',
      name: 'Hawa Mahal',
      localName: 'Palace of Winds · Jaipur',
      cityTag: 'Jaipur · India',
      tagline: 'Five-Story Pink Sandstone Crown Palace',
      touristFact:
        'Built in 1799 in Jaipur’s Pink City, Hawa Mahal’s 953 carved jharokha lattice windows channel cool royal breezes through its serene pink-sandstone interior galleries.',
      architecture: 'hawa-mahal',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [244, 146, 124],
      accentRgb: [252, 224, 168],
      heightScale3D: 4.1,
      widthScale3D: 4.2,
    },
    {
      id: 'mon-india-gate',
      realmId: 'kailash-dham',
      country: 'India',
      name: 'India Gate',
      localName: 'Kartavya Triumphal Arch · Delhi',
      cityTag: 'New Delhi · India',
      tagline: 'Colossal 42-Meter Sandstone Arch & Flame',
      touristFact:
        'Standing 42 meters tall along New Delhi’s ceremonial Kartavya Path, India Gate’s cavernous vaulted sandstone arch shelters the glowing Amar Jawan Jyoti eternal flame.',
      architecture: 'india-gate',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [236, 186, 122],
      accentRgb: [255, 166, 74],
      heightScale3D: 4.2,
      widthScale3D: 4.0,
    },
  ],
  'sunken-armada': [
    {
      id: 'mon-enoshima-candle',
      realmId: 'sunken-armada',
      country: 'Japan',
      name: 'Enoshima Sea Candle',
      localName: 'Sagami Bay Lighthouse Spire',
      cityTag: 'Kanagawa · Japan',
      tagline: 'Glowing Coastal Observatory Lighthouse',
      touristFact:
        'Perched above Sagami Bay, the Enoshima Sea Candle’s illuminated glass atrium offers peaceful travelers panoramic ocean vistas toward Mount Fuji.',
      architecture: 'tokyo-tower',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 11,
      interiorRadius: 5,
      primaryRgb: [138, 224, 242],
      accentRgb: [250, 212, 114],
      heightScale3D: 4.2,
      widthScale3D: 3.5,
    },
    {
      id: 'mon-odawara-castle',
      realmId: 'sunken-armada',
      country: 'Japan',
      name: 'Odawara Harbor Castle',
      localName: 'Sagami Coastal Keep',
      cityTag: 'Kanagawa · Japan',
      tagline: 'Historic Seaside Samurai Citadel',
      touristFact:
        'Guarding the coastal approaches to Edo for centuries, Odawara Castle’s gleaming three-tier keep shelters a peaceful samurai museum hall within.',
      architecture: 'himeji-castle',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [226, 234, 238],
      accentRgb: [94, 234, 212],
      heightScale3D: 4.0,
      widthScale3D: 3.9,
    },
  ],
  takamagahara: [
    {
      id: 'mon-chureito-pagoda',
      realmId: 'takamagahara',
      country: 'Japan',
      name: 'Chureito Pagoda',
      localName: 'Mount Fuji Five-Story Pagoda',
      cityTag: 'Yamanashi · Japan',
      tagline: 'Japan’s Most Photographed Mountain Pagoda',
      touristFact:
        'Perched on Arakurayama hillside overlooking Mount Fuji, the five-story vermilion Chureito Pagoda houses a quiet gilded meditation sanctum.',
      architecture: 'pagoda',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [236, 76, 66],
      accentRgb: [252, 218, 124],
      heightScale3D: 4.3,
      widthScale3D: 3.8,
    },
    {
      id: 'mon-kiyomizu-dera',
      realmId: 'takamagahara',
      country: 'Japan',
      name: 'Kiyomizu-dera Stage',
      localName: 'Pure Water Grand Temple',
      cityTag: 'Kyoto · Japan',
      tagline: 'Legendary Hillside Timber Veranda',
      touristFact:
        'Founded in 778 CE without a single nail in its towering cedar pillars, Kiyomizu-dera’s sweeping wooden hall welcomes travelers above Kyoto’s cherry canopies.',
      architecture: 'todai-ji',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 6,
      primaryRgb: [234, 198, 138],
      accentRgb: [248, 146, 178],
      heightScale3D: 4.0,
      widthScale3D: 4.2,
    },
  ],
  'himavat-peaks': [
    {
      id: 'mon-kedarnath-peak',
      realmId: 'himavat-peaks',
      country: 'India',
      name: 'Kedarnath Glacier Sanctum',
      localName: 'Himavat Snow Ridge Shrine',
      cityTag: 'Uttarakhand · India',
      tagline: 'High-Altitude Snow-Crowned Himalayan Sanctuary',
      touristFact:
        'Perched amid towering snow-clad Himalayan peaks at 3,583 meters, this ancient stone sanctuary shelters pilgrims from blizzards and glacial winds.',
      architecture: 'pagoda',
      offsetX: -2,
      offsetY: -48,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [232, 242, 252],
      accentRgb: [125, 211, 252],
      heightScale3D: 4.2,
      widthScale3D: 3.8,
    },
    {
      id: 'mon-hemkund-sanctum',
      realmId: 'himavat-peaks',
      country: 'India',
      name: 'Hemkund Glacial Temple',
      localName: 'Lake of Snow Sanctuary',
      cityTag: 'Garhwal · India',
      tagline: 'Star-Crowned Alpine Mirror Lake Sanctum',
      touristFact:
        'Surrounded by seven snow-draped peaks and glacial waterfalls, Hemkund stands in serene silence above the towering pine valleys.',
      architecture: 'golden-temple',
      offsetX: -66,
      offsetY: 6,
      footprintRadius: 12,
      interiorRadius: 5,
      primaryRgb: [242, 248, 255],
      accentRgb: [250, 204, 72],
      heightScale3D: 4.1,
      widthScale3D: 4.0,
    },
  ],
  'red-canyon': [],
  'emerald-sanctuary': [],
  'fuji-forest': [],
  'kuroi-labyrinth': [],
};

export function createRealmMonuments(
  realmId: RealmId,
  spawnX: number,
  spawnY: number,
  worldWidth = 256,
  worldHeight = 256
): MonumentPoint[] {
  const specs = MONUMENT_CATALOG[realmId];
  return specs.map((spec) => ({
    ...spec,
    x: Math.max(20, Math.min(worldWidth - 21, spawnX + spec.offsetX)),
    y: Math.max(20, Math.min(worldHeight - 21, spawnY + spec.offsetY)),
    discovered: false,
  }));
}

export function getRealmCountry(realmId: RealmId): MonumentCountry {
  const tag = REALMS[realmId].regionTag.toLowerCase();
  return tag.includes('india') ? 'India' : 'Japan';
}

/**
 * Returns true if world position (wx, wy) lies inside any monument's peaceful sanctuary
 * compound (including a configurable protective buffer so enemies & crocodiles never enter).
 */
export function isPointInMonumentSanctuary(
  wx: number,
  wy: number,
  monuments: readonly MonumentPoint[],
  buffer = 3.5
): boolean {
  for (let i = 0; i < monuments.length; i++) {
    const m = monuments[i];
    const r = m.footprintRadius + buffer;
    if (Math.abs(wx - (m.x + 0.5)) <= r && Math.abs(wy - (m.y + 0.5)) <= r) {
      return true;
    }
  }
  return false;
}

/**
 * Returns true when world position (wx, wy) is inside the monument's enclosed walk-in building
 * (including its grand threshold archways so 1P vaulted ceilings & 2.5D roof cutaways engage smoothly).
 */
export function isPointInsideMonumentInterior(
  wx: number,
  wy: number,
  monument: MonumentPoint
): boolean {
  const r = monument.interiorRadius + 0.35;
  return (
    Math.abs(wx - (monument.x + 0.5)) <= r &&
    Math.abs(wy - (monument.y + 0.5)) <= r
  );
}

/**
 * Finds the monument whose footprint (plus optional margin) contains (wx, wy).
 */
export function findMonumentContaining(
  wx: number,
  wy: number,
  monuments: readonly MonumentPoint[],
  extraMargin = 0
): MonumentPoint | null {
  for (let i = 0; i < monuments.length; i++) {
    const m = monuments[i];
    const r = m.footprintRadius + extraMargin;
    if (Math.abs(wx - (m.x + 0.5)) <= r && Math.abs(wy - (m.y + 0.5)) <= r) {
      return m;
    }
  }
  return null;
}

export interface MonumentCompoundSample {
  tile: TileType;
  light?: { r: number; g: number; b: number; radius: number; intensity: number };
}

/**
 * Pure deterministic floorplan generator for HUGE, walk-inside 3D architectural monuments
 * (23x23 to 27x27 total compound with an 11x11 to 13x13 enclosed walk-in building hall!).
 *
 * Every monument features:
 *  - Scenic outer grounds (reflecting pools, sacred sarovars, moats, torii avenues, minarets)
 *  - Towering 3D MonumentWall perimeter shell with wide 3-tile walk-through MonumentArch portals
 *  - Spacious MonumentFloor interior hall with symmetrical colonnades, warm lanterns, and
 *    a grand central MonumentCore sanctum centerpiece.
 */
export function sampleMonumentCompoundTile(
  monument: MonumentPoint,
  wx: number,
  wy: number
): MonumentCompoundSample | null {
  const dx = wx - monument.x;
  const dy = wy - monument.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const R = monument.footprintRadius;
  const IR = monument.interiorRadius;

  if (ax > R || ay > R) return null;

  const [pr, pg, pb] = monument.primaryRgb;
  const [ar, ag, ab] = monument.accentRgb;

  // =========================================================================
  // ZONE A: SPACIOUS WALK-INSIDE MONUMENT INTERIOR HALL (ax < IR && ay < IR)
  // =========================================================================
  if (dx === 0 && dy === 0) {
    return {
      tile: TileType.MonumentCore,
      light: {
        r: Math.min(255, ar + 14),
        g: Math.min(255, ag + 14),
        b: Math.min(255, ab + 14),
        radius: 15,
        intensity: 1.35,
      },
    };
  }

  if (ax < IR && ay < IR) {
    // Keep 5x5 open central sanctum around MonumentCore for unobstructed interior exploration
    if (ax <= 2 && ay <= 2) {
      return { tile: TileType.MonumentFloor };
    }
    // Four grand symmetrical interior colonnade pillars
    if (ax === 3 && ay === 3) {
      return {
        tile: TileType.ToriiPillar,
        light: {
          r: Math.min(255, ar + 12),
          g: Math.min(255, ag + 10),
          b: Math.min(255, Math.max(96, ab)),
          radius: 10.5,
          intensity: 1.1,
        },
      };
    }
    // Warm interior hall braziers/lanterns flanking the cardinal aisles
    if (
      (ax === IR - 1 && ay === 2) ||
      (ay === IR - 1 && ax === 2)
    ) {
      return {
        tile: TileType.Lantern,
        light: {
          r: 255,
          g: 214,
          b: 124,
          radius: 9.5,
          intensity: 1.05,
        },
      };
    }
    // Extra inner corner alcoves for 13x13 halls (Taj Mahal / Todai-ji)
    if (IR >= 6 && ax === 5 && ay === 5) {
      return {
        tile: TileType.Brazier,
        light: {
          r: 255,
          g: 204,
          b: 108,
          radius: 10,
          intensity: 1.08,
        },
      };
    }
    return { tile: TileType.MonumentFloor };
  }

  // =========================================================================
  // ZONE B: TOWERING 3D MONUMENT BUILDING SHELL (max(ax, ay) === IR)
  // =========================================================================
  if (ax === IR || ay === IR) {
    // Wide 3-tile grand walkable archways on all 4 cardinal facades!
    const isCardinalArch =
      (ay === IR && ax <= 1) ||
      (ax === IR && ay <= 1);
    if (isCardinalArch) {
      return {
        tile: TileType.MonumentArch,
        light:
          dx === 0 || dy === 0
            ? {
                r: Math.min(255, ar + 15),
                g: Math.min(255, ag + 12),
                b: Math.min(255, Math.max(108, ab)),
                radius: 9.5,
                intensity: 1.0,
              }
            : undefined,
      };
    }
    return { tile: TileType.MonumentWall };
  }

  // =========================================================================
  // ZONE C: SCENIC ARCHITECTURAL EXTERIOR GROUNDS (IR + 1 .. R)
  // =========================================================================
  const inWideApproach = ax <= 2 || ay <= 2;

  // Glowing portal-flanking lanterns just outside the main building arches
  if (
    ((ay === IR + 1 && ax === 2) || (ax === IR + 1 && ay === 2)) &&
    monument.architecture !== 'itsukushima-torii'
  ) {
    return {
      tile: TileType.Lantern,
      light: {
        r: 255,
        g: 212,
        b: 118,
        radius: 9.5,
        intensity: 1.0,
      },
    };
  }

  // ------------------------------------------------------------------
  // 1. TAJ MAHAL (Agra, India): 4 massive corner Minaret towers,
  //    grand turquoise Charbagh reflecting pool, cypress gardens & ivory terrace
  // ------------------------------------------------------------------
  if (monument.architecture === 'taj-mahal') {
    // Four massive 3D corner Minaret towers on the raised plinth
    if (ax === 10 && ay === 10) {
      return {
        tile: TileType.MonumentWall,
        light: { r: 255, g: 224, b: 146, radius: 11, intensity: 1.15 },
      };
    }
    if ((ax === 10 && ay === 9) || (ax === 9 && ay === 10)) {
      return { tile: TileType.MonumentWall };
    }
    if (ax === 9 && ay === 9) {
      return {
        tile: TileType.Brazier,
        light: { r: 255, g: 212, b: 120, radius: 10, intensity: 1.05 },
      };
    }
    // Outer Charbagh sandstone boundary with wide cardinal gates
    if (ax === R || ay === R) {
      if (ax <= 3 || ay <= 3) return { tile: TileType.StoneRoad };
      if ((ax === 4 && ay === R) || (ay === 4 && ax === R)) {
        return {
          tile: TileType.Lantern,
          light: { r: 255, g: 214, b: 122, radius: 9.5, intensity: 1.0 },
        };
      }
      return { tile: TileType.ShrineWall };
    }
    // Grand turquoise Charbagh reflecting pool stretching south (dy = 8..R-1) flanked by marble walks
    if (dy >= IR + 2 && dy <= R - 1 && ax === 0) {
      return { tile: TileType.Water };
    }
    if (dy >= IR + 2 && dy <= R - 1 && (ax === 1 || ax === 2)) {
      return { tile: TileType.StoneRoad };
    }
    if (dy >= IR + 2 && dy <= R - 1 && ax === 3 && dy % 2 === 0) {
      return {
        tile: TileType.Lantern,
        light: { r: 255, g: 204, b: 108, radius: 8.5, intensity: 0.9 },
      };
    }
    // Symmetrical Charbagh garden blossoms in quadrants
    if (ax >= 8 && ax <= 11 && ay >= 8 && ay <= 11 && (ax + ay) % 3 === 0) {
      return { tile: TileType.SakuraTree };
    }
    return { tile: TileType.StoneFloor };
  }

  // ------------------------------------------------------------------
  // 2. HARMANDIR SAHIB GOLDEN TEMPLE (Amritsar, India):
  //    Outer white-marble Parikrama, sacred Amrit Sarovar pool & 4 gilded bridges
  // ------------------------------------------------------------------
  if (monument.architecture === 'golden-temple') {
    if (ax === R || ay === R) {
      if (ax <= 2 || ay <= 2) return { tile: TileType.StoneRoad };
      if (ax === R && ay === R) {
        return {
          tile: TileType.Brazier,
          light: { r: 255, g: 210, b: 88, radius: 11, intensity: 1.15 },
        };
      }
      return { tile: TileType.ShrineWall };
    }
    // Walkable outer marble Parikrama ring
    if (ax === R - 1 || ay === R - 1) {
      if ((ax === 3 && ay === R - 1) || (ay === 3 && ax === R - 1)) {
        return {
          tile: TileType.Lantern,
          light: { r: 255, g: 218, b: 98, radius: 9.5, intensity: 1.0 },
        };
      }
      return { tile: TileType.StoneFloor };
    }
    // Narrow golden veranda immediately around the Sanctum walls
    if (ax === IR + 1 || ay === IR + 1) {
      return { tile: TileType.StoneFloor };
    }
    // Sacred Amrit Sarovar water pool crossed by wide 3-tile cardinal bridges
    if (ax <= 1 || ay <= 1) return { tile: TileType.Bridge };
    return { tile: TileType.Water };
  }

  // ------------------------------------------------------------------
  // 3. ITSUKUSHIMA FLOATING SHRINE (Miyajima, Japan):
  //    Expansive coastal bay + wooden boardwalk piers + colossal sea torii pillars
  // ------------------------------------------------------------------
  if (monument.architecture === 'itsukushima-torii') {
    // Colossal offshore vermilion Torii pillars framing the southern approach
    if (dy === R - 2 && ax === 3) {
      return {
        tile: TileType.MonumentWall,
        light: { r: 255, g: 132, b: 78, radius: 11, intensity: 1.15 },
      };
    }
    // Wide walkable wooden shrine piers along all cardinal axes & veranda around pavilion
    if (ax <= 1 || ay <= 1 || ax === IR + 1 || ay === IR + 1) {
      return { tile: TileType.Bridge };
    }
    // Coastal viewing promenade on the outer south edge
    if (dy === R && ax <= 6) {
      if (ax === 5) {
        return {
          tile: TileType.Lantern,
          light: { r: 255, g: 186, b: 96, radius: 9, intensity: 1.0 },
        };
      }
      return { tile: TileType.StoneFloor };
    }
    if (ax === IR + 2 && ay === IR + 2) {
      return {
        tile: TileType.Lantern,
        light: { r: 255, g: 178, b: 88, radius: 9, intensity: 0.95 },
      };
    }
    return { tile: TileType.Water };
  }

  // ------------------------------------------------------------------
  // 4. FUSHIMI INARI THOUSAND TORII (Kyoto, Japan):
  //    Colonnade avenues of vermilion Torii gates leading straight into the sanctuary
  // ------------------------------------------------------------------
  if (monument.architecture === 'fushimi-inari') {
    if (ax <= 1 || ay <= 1) {
      return { tile: TileType.StoneRoad };
    }
    if (ax === 2 && ay >= IR + 1 && ay % 2 === 0) {
      return {
        tile: TileType.ToriiPillar,
        light:
          ay === IR + 2 || ay === R - 1
            ? { r: 255, g: 126, b: 74, radius: 9, intensity: 0.95 }
            : undefined,
      };
    }
    if (ay === 2 && ax >= IR + 1 && ax % 2 === 0) {
      return { tile: TileType.ToriiPillar };
    }
    if (ax === R - 2 && ay === R - 2) {
      return {
        tile: TileType.Brazier,
        light: { r: 255, g: 148, b: 72, radius: 10, intensity: 1.05 },
      };
    }
    if (ax === R || ay === R) {
      return (ax + ay) % 3 === 0 ? { tile: TileType.SakuraTree } : { tile: TileType.StoneFloor };
    }
    return { tile: TileType.StoneFloor };
  }

  // ------------------------------------------------------------------
  // 5. KINKAKU-JI GOLDEN PAVILION (Kyoto, Japan):
  //    Serene Mirror Pond surrounding the gilded pavilion + sakura garden rim
  // ------------------------------------------------------------------
  if (monument.architecture === 'kinkaku-ji') {
    if (ax === R || ay === R) {
      if (ax <= 2 || ay <= 2) return { tile: TileType.StoneRoad };
      if ((ax + ay) % 4 === 0) return { tile: TileType.SakuraTree };
      return { tile: TileType.StoneFloor };
    }
    if (ax === R - 1 || ay === R - 1 || ax === IR + 1 || ay === IR + 1) {
      return { tile: TileType.StoneFloor };
    }
    if (ax <= 1 || ay <= 1) return { tile: TileType.Bridge };
    if (ax === IR + 2 && ay === IR + 2) {
      return {
        tile: TileType.Lantern,
        light: { r: 255, g: 216, b: 98, radius: 10, intensity: 1.1 },
      };
    }
    return { tile: TileType.Water };
  }

  // ------------------------------------------------------------------
  // 6. FEUDAL JAPANESE CASTLES (Himeji, Matsumoto, Osaka):
  //    Outer stone moat + drawbridges, fortified bailey curtain wall & watchtowers
  // ------------------------------------------------------------------
  if (
    monument.architecture === 'himeji-castle' ||
    monument.architecture === 'matsumoto-castle' ||
    monument.architecture === 'osaka-castle'
  ) {
    // Outer defensive castle moat with cardinal wooden drawbridges
    if (ax === R || ay === R) {
      if (ax <= 2 || ay <= 2) return { tile: TileType.Bridge };
      return { tile: TileType.Water };
    }
    // Outer bailey stone rampart wall with corner watchtower braziers
    if (ax === R - 2 || ay === R - 2) {
      if (ax <= 2 || ay <= 2) return { tile: TileType.StoneRoad };
      if (ax === R - 2 && ay === R - 2) {
        return {
          tile: TileType.Brazier,
          light: {
            r: Math.min(255, pr),
            g: Math.min(255, ag + 40),
            b: 112,
            radius: 11,
            intensity: 1.12,
          },
        };
      }
      return { tile: TileType.ShrineWall };
    }
    // Inner courtyard sakura trees in corners
    if (ax === R - 4 && ay === R - 4) {
      return { tile: TileType.SakuraTree };
    }
    return inWideApproach ? { tile: TileType.StoneRoad } : { tile: TileType.StoneFloor };
  }

  // ------------------------------------------------------------------
  // 7. INDIA GATE / HAWA MAHAL / KAMINARIMON / TODAI-JI / PAGODAS / TOKYO TOWER:
  //    Grand ceremonial colonnade plaza, twin approach piers & illuminated corners
  // ------------------------------------------------------------------
  if (ax === R || ay === R) {
    if (ax <= 2 || ay <= 2) return { tile: TileType.StoneRoad };
    if (ax === R && ay === R) {
      return {
        tile: TileType.Brazier,
        light: {
          r: Math.min(255, ar + 10),
          g: Math.min(255, ag + 10),
          b: Math.min(255, ab),
          radius: 11,
          intensity: 1.12,
        },
      };
    }
    if ((ax === 3 && ay === R) || (ay === 3 && ax === R)) {
      return {
        tile: TileType.ToriiPillar,
        light: { r: 255, g: 204, b: 108, radius: 9, intensity: 0.95 },
      };
    }
    return { tile: TileType.ShrineWall };
  }

  if (ax === R - 3 && ay === R - 3) {
    return {
      tile: TileType.ToriiPillar,
      light: {
        r: Math.min(255, pr),
        g: Math.min(255, ag + 20),
        b: Math.min(255, ab + 20),
        radius: 9.5,
        intensity: 1.0,
      },
    };
  }
  if ((ax === 2 && ay === R - 2) || (ay === 2 && ax === R - 2)) {
    return {
      tile: TileType.Lantern,
      light: { r: 255, g: 200, b: 108, radius: 9, intensity: 0.95 },
    };
  }
  return inWideApproach ? { tile: TileType.StoneRoad } : { tile: TileType.StoneFloor };
}

/**
 * Custom per-architecture 3D raycaster wall texture sampler for towering MonumentWall blocks.
 * u in [0, 1] horizontally across each wall tile, v in [0, 1] vertically (0 = roofline, 1 = ground base).
 */
export function sampleMonumentWallTexture(
  architecture: MonumentArchitecture,
  u: number,
  v: number,
  side: 0 | 1,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number],
  tSec: number
): MonumentSurfaceSample {
  const [pr, pg, pb] = primaryRgb;
  const [ar, ag, ab] = accentRgb;
  const sideMul = side === 1 ? 0.80 : 1.0;
  const shimmer = 0.92 + 0.08 * Math.sin(tSec * 2.1 + u * 6 + v * 4);
  const dx = Math.abs(u - 0.5);

  // Taj Mahal: Luminous Makrana ivory marble with carved double-tier pointed niches & gold calligraphic frieze
  if (architecture === 'taj-mahal') {
    const isCornice = v < 0.09 || (v > 0.48 && v < 0.53);
    const isPlinth = v > 0.88;
    const inNiche =
      dx < 0.28 &&
      ((v > 0.16 && v < 0.44) || (v > 0.58 && v < 0.84)) &&
      (v > 0.22 || dx < 0.20);
    if (isCornice) {
      return {
        ch: 61, // '='
        r: Math.min(255, ar * sideMul),
        g: Math.min(255, ag * sideMul),
        b: Math.min(255, ab * sideMul),
        bgR: ar * 0.28 * sideMul,
        bgG: ag * 0.24 * sideMul,
        bgB: ab * 0.16 * sideMul,
        bold: 1,
      };
    }
    if (inNiche) {
      const archCrown = v < 0.22 || (v > 0.58 && v < 0.64);
      return {
        ch: archCrown ? 94 : 110, // '^' 'n'
        r: 138 * sideMul,
        g: 152 * sideMul,
        b: 168 * sideMul,
        bgR: 38 * sideMul,
        bgG: 46 * sideMul,
        bgB: 58 * sideMul,
      };
    }
    if (isPlinth) {
      return {
        ch: 72, // 'H'
        r: pr * 0.82 * sideMul,
        g: pg * 0.80 * sideMul,
        b: pb * 0.78 * sideMul,
        bgR: 72 * sideMul,
        bgG: 70 * sideMul,
        bgB: 68 * sideMul,
      };
    }
    const marbleSeam = Math.abs((v * 8) % 1) < 0.08 || dx > 0.44;
    return {
      ch: marbleSeam ? 124 : 35, // '|' '#'
      r: pr * (marbleSeam ? 0.86 : 0.98) * sideMul,
      g: pg * (marbleSeam ? 0.86 : 0.98) * sideMul,
      b: pb * (marbleSeam ? 0.88 : 0.98) * sideMul,
      bgR: pr * 0.36 * sideMul,
      bgG: pg * 0.36 * sideMul,
      bgB: pb * 0.38 * sideMul,
    };
  }

  // Golden Temple: Gleaming gold-leaf upper reliefs & white marble lower floral inlay arches
  if (architecture === 'golden-temple') {
    const upperGold = v < 0.58;
    const isFrieze = Math.abs(v - 0.58) < 0.04 || v < 0.08;
    const inArch = !upperGold && v > 0.64 && v < 0.90 && dx < 0.28;
    if (isFrieze) {
      return {
        ch: 61,
        r: 255 * sideMul,
        g: 232 * sideMul,
        b: 124 * sideMul,
        bgR: 118 * sideMul,
        bgG: 86 * sideMul,
        bgB: 22 * sideMul,
        bold: 1,
        emissive: true,
      };
    }
    if (upperGold) {
      const relief = Math.floor(u * 6 + v * 6) % 2 === 0;
      return {
        ch: relief ? 87 : 35, // 'W' '#'
        r: Math.min(255, pr * shimmer * sideMul),
        g: Math.min(255, pg * shimmer * sideMul),
        b: Math.min(255, pb * sideMul),
        bgR: 112 * sideMul,
        bgG: 78 * sideMul,
        bgB: 18 * sideMul,
        bold: relief ? 1 : 0,
        emissive: true,
      };
    }
    if (inArch) {
      return {
        ch: 58, // ':'
        r: 255 * sideMul,
        g: 218 * sideMul,
        b: 122 * sideMul,
        bgR: 72 * sideMul,
        bgG: 50 * sideMul,
        bgB: 22 * sideMul,
        emissive: true,
      };
    }
    return {
      ch: 72,
      r: ar * sideMul,
      g: ag * sideMul,
      b: ab * sideMul,
      bgR: 84 * sideMul,
      bgG: 80 * sideMul,
      bgB: 72 * sideMul,
    };
  }

  // Hawa Mahal: Jaipur rose-pink sandstone with rows of carved jharokha lattice windows
  if (architecture === 'hawa-mahal') {
    const tierV = (v * 3) % 1;
    const isEave = tierV < 0.16;
    const isWindow = !isEave && tierV > 0.24 && tierV < 0.80 && (Math.abs(u - 0.28) < 0.13 || Math.abs(u - 0.72) < 0.13);
    if (isWindow) {
      return {
        ch: 110, // 'n'
        r: ar * shimmer * sideMul,
        g: ag * shimmer * sideMul,
        b: ab * sideMul,
        bgR: 96 * sideMul,
        bgG: 44 * sideMul,
        bgB: 38 * sideMul,
        bold: 1,
        emissive: true,
      };
    }
    return {
      ch: isEave ? 61 : 35,
      r: (isEave ? ar : pr) * sideMul,
      g: (isEave ? ag : pg) * sideMul,
      b: (isEave ? ab : pb) * sideMul,
      bgR: pr * 0.36 * sideMul,
      bgG: pg * 0.28 * sideMul,
      bgB: pb * 0.26 * sideMul,
      bold: isEave ? 1 : 0,
    };
  }

  // India Gate: Warm carved sandstone ashlar with monumental inscribed cornice
  if (architecture === 'india-gate') {
    const isCornice = v < 0.16;
    const isInscribed = v >= 0.16 && v < 0.28 && dx < 0.36;
    const course = Math.floor(v * 10);
    const mortar = Math.abs((v * 10) % 1) < 0.08 || Math.abs(((u * 3 + (course % 2) * 0.5) % 1)) < 0.06;
    if (isCornice) {
      return {
        ch: 61,
        r: pr * 1.05 * sideMul,
        g: pg * 1.02 * sideMul,
        b: pb * 0.96 * sideMul,
        bgR: pr * 0.4 * sideMul,
        bgG: pg * 0.32 * sideMul,
        bgB: pb * 0.24 * sideMul,
        bold: 1,
      };
    }
    if (isInscribed) {
      return {
        ch: 45, // '-'
        r: 255 * sideMul,
        g: 232 * sideMul,
        b: 174 * sideMul,
        bgR: 92 * sideMul,
        bgG: 68 * sideMul,
        bgB: 42 * sideMul,
        bold: 1,
      };
    }
    return {
      ch: mortar ? 43 : 35, // '+' '#'
      r: pr * (mortar ? 0.72 : 0.96) * sideMul,
      g: pg * (mortar ? 0.68 : 0.92) * sideMul,
      b: pb * (mortar ? 0.62 : 0.86) * sideMul,
      bgR: pr * 0.34 * sideMul,
      bgG: pg * 0.28 * sideMul,
      bgB: pb * 0.22 * sideMul,
    };
  }

  // Tokyo Tower / Sea Candle: Crimson & ivory lattice steel atrium walls with observation glazing
  if (architecture === 'tokyo-tower') {
    const isGlass = v > 0.24 && v < 0.76 && dx < 0.34;
    const diag =
      Math.abs(((u * 4 + v * 6) % 1) - 0.5) < 0.12 ||
      Math.abs(((u * 4 - v * 6 + 10) % 1) - 0.5) < 0.12;
    const whiteBand = Math.floor(v * 5) % 2 === 1;
    if (isGlass && !diag) {
      return {
        ch: 58,
        r: 184 * sideMul,
        g: 238 * sideMul,
        b: 255 * sideMul,
        bgR: 32 * sideMul,
        bgG: 62 * sideMul,
        bgB: 84 * sideMul,
        emissive: true,
      };
    }
    return {
      ch: diag ? 88 : 61, // 'X' '='
      r: (whiteBand ? ar : pr) * sideMul,
      g: (whiteBand ? ag : pg) * sideMul,
      b: (whiteBand ? ab : pb) * sideMul,
      bgR: (whiteBand ? 72 : pr * 0.32) * sideMul,
      bgG: (whiteBand ? 74 : pg * 0.24) * sideMul,
      bgB: (whiteBand ? 82 : pb * 0.24) * sideMul,
      bold: 1,
    };
  }

  // Japanese Castles (Himeji, Matsumoto, Osaka) & Kinkaku-ji:
  // Battered Ishigaki stone foundation + white/obsidian/gold keep walls + glowing shoji lattice + sweeping eaves
  if (
    architecture === 'himeji-castle' ||
    architecture === 'matsumoto-castle' ||
    architecture === 'osaka-castle' ||
    architecture === 'kinkaku-ji'
  ) {
    const isBlack = architecture === 'matsumoto-castle';
    const isGold = architecture === 'kinkaku-ji';
    if (v < 0.14 || (v > 0.48 && v < 0.55)) {
      // Sweeping dark slate / gold roof eaves
      return {
        ch: 61,
        r: (isGold ? pr * shimmer : 112) * sideMul,
        g: (isGold ? pg * shimmer : 148) * sideMul,
        b: (isGold ? pb : 164) * sideMul,
        bgR: (isGold ? 96 : 30) * sideMul,
        bgG: (isGold ? 72 : 42) * sideMul,
        bgB: (isGold ? 18 : 54) * sideMul,
        bold: 1,
        emissive: isGold,
      };
    }
    if (v > 0.78) {
      // Battered Ishigaki polygonal stone base
      const block = (Math.floor(u * 6) + Math.floor(v * 14)) % 2 === 0;
      return {
        ch: block ? 35 : 61,
        r: 146 * sideMul,
        g: 142 * sideMul,
        b: 138 * sideMul,
        bgR: 52 * sideMul,
        bgG: 50 * sideMul,
        bgB: 54 * sideMul,
      };
    }
    // Glowing shoji castle windows
    const inShoji =
      dx < 0.22 &&
      ((v > 0.22 && v < 0.40) || (v > 0.60 && v < 0.72));
    if (inShoji) {
      const mullion = dx < 0.035 || Math.abs(v - 0.31) < 0.025 || Math.abs(v - 0.66) < 0.02;
      return {
        ch: mullion ? 43 : 111, // '+' 'o'
        r: (mullion ? 92 : 255) * sideMul,
        g: (mullion ? 66 : 224) * sideMul,
        b: (mullion ? 44 : 138) * sideMul,
        bgR: 118 * sideMul,
        bgG: 82 * sideMul,
        bgB: 32 * sideMul,
        bold: mullion ? 0 : 1,
        emissive: !mullion,
      };
    }
    const timberPost = dx > 0.42;
    return {
      ch: timberPost ? 124 : 35,
      r: (timberPost ? (isGold ? 255 : 94) : isBlack ? 114 : pr) * sideMul,
      g: (timberPost ? (isGold ? 214 : 74) : isBlack ? 116 : pg) * sideMul,
      b: (timberPost ? (isGold ? 96 : 64) : isBlack ? 128 : pb) * sideMul,
      bgR: (isBlack ? 28 : isGold ? 104 : pr * 0.36) * sideMul,
      bgG: (isBlack ? 30 : isGold ? 74 : pg * 0.36) * sideMul,
      bgB: (isBlack ? 38 : isGold ? 20 : pb * 0.38) * sideMul,
      emissive: isGold,
    };
  }

  // Vermilion Japanese Sanctuaries (Todai-ji, Pagodas, Kaminarimon, Fushimi Inari, Itsukushima)
  const isEave = v < 0.14 || (v > 0.46 && v < 0.53);
  const isPillar = dx > 0.38;
  const isLattice = !isEave && !isPillar && v > 0.22 && v < 0.74 && dx < 0.22;
  if (isEave) {
    return {
      ch: 61,
      r: ar * sideMul,
      g: ag * sideMul,
      b: ab * sideMul,
      bgR: 48 * sideMul,
      bgG: 34 * sideMul,
      bgB: 32 * sideMul,
      bold: 1,
    };
  }
  if (isLattice) {
    return {
      ch: 35,
      r: 255 * sideMul,
      g: 214 * sideMul,
      b: 122 * sideMul,
      bgR: 98 * sideMul,
      bgG: 52 * sideMul,
      bgB: 26 * sideMul,
      emissive: true,
    };
  }
  return {
    ch: isPillar ? 72 : 124, // 'H' '|'
    r: (isPillar ? pr : pr * 0.86) * sideMul,
    g: (isPillar ? pg : pg * 0.84) * sideMul,
    b: (isPillar ? pb : pb * 0.82) * sideMul,
    bgR: pr * 0.32 * sideMul,
    bgG: pg * 0.22 * sideMul,
    bgB: pb * 0.22 * sideMul,
    bold: isPillar ? 1 : 0,
  };
}

/**
 * Ornate interior floor texture sampler for MonumentFloor / MonumentCore / MonumentArch tiles.
 */
export function sampleMonumentFloorCell(
  architecture: MonumentArchitecture,
  fx: number,
  fy: number,
  wx: number,
  wy: number,
  monX: number,
  monY: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number]
): MonumentSurfaceSample {
  const [pr, pg, pb] = primaryRgb;
  const [ar, ag, ab] = accentRgb;
  const dx = wx - monX;
  const dy = wy - monY;
  const distFromCenter = Math.hypot(dx + fx - 0.5, dy + fy - 0.5);
  const checker = (wx + wy) % 2 === 0;
  const border = fx < 0.08 || fx > 0.92 || fy < 0.08 || fy > 0.92;

  // Center sanctum medallion ring around (0,0)
  if (distFromCenter < 1.65) {
    const ring = Math.abs(distFromCenter - 1.35) < 0.22 || distFromCenter < 0.55;
    return {
      ch: ring ? 42 : 43, // '*' '+'
      r: ring ? Math.min(255, ar + 15) : pr,
      g: ring ? Math.min(255, ag + 12) : pg,
      b: ring ? Math.min(255, ab + 12) : pb,
      bgR: ring ? ar * 0.34 : pr * 0.24,
      bgG: ring ? ag * 0.28 : pg * 0.24,
      bgB: ring ? ab * 0.22 : pb * 0.26,
      bold: ring ? 1 : 0,
      emissive: ring,
    };
  }

  // Taj Mahal: Geometric inlaid Makrana ivory & slate marble octagon mosaic
  if (architecture === 'taj-mahal') {
    const diamond = Math.abs(fx - 0.5) + Math.abs(fy - 0.5) < 0.34;
    if (diamond) {
      return {
        ch: 43, // '+'
        r: ar,
        g: ag,
        b: ab,
        bgR: 78,
        bgG: 72,
        bgB: 62,
      };
    }
    return {
      ch: border ? 46 : checker ? 58 : 44, // '.' ':' ','
      r: checker ? 236 : 196,
      g: checker ? 232 : 204,
      b: checker ? 224 : 212,
      bgR: checker ? 74 : 52,
      bgG: checker ? 72 : 58,
      bgB: checker ? 70 : 66,
    };
  }

  // Golden Temple: Luminous white-marble & saffron-gold ceremonial carpet path
  if (architecture === 'golden-temple') {
    const onCarpet = Math.abs(dx) <= 1 || Math.abs(dy) <= 1;
    if (onCarpet) {
      return {
        ch: border ? 61 : 58,
        r: 255,
        g: 214,
        b: 102,
        bgR: 112,
        bgG: 74,
        bgB: 24,
      };
    }
    return {
      ch: checker ? 46 : 44,
      r: 232,
      g: 224,
      b: 204,
      bgR: 68,
      bgG: 64,
      bgB: 58,
    };
  }

  // Hawa Mahal & India Gate: Warm Rajasthani pink/amber sandstone courtyard inlay
  if (architecture === 'hawa-mahal' || architecture === 'india-gate') {
    return {
      ch: border ? 43 : checker ? 58 : 46,
      r: checker ? pr * 0.94 : ar * 0.88,
      g: checker ? pg * 0.86 : ag * 0.84,
      b: checker ? pb * 0.82 : ab * 0.78,
      bgR: checker ? pr * 0.30 : ar * 0.24,
      bgG: checker ? pg * 0.24 : ag * 0.20,
      bgB: checker ? pb * 0.22 : ab * 0.16,
    };
  }

  // Tokyo Tower / Sea Candle: Sleek glass & illuminated sky-deck grid
  if (architecture === 'tokyo-tower') {
    return {
      ch: border ? 43 : 46,
      r: border ? ar : 142,
      g: border ? ag : 218,
      b: border ? ab : 242,
      bgR: 22,
      bgG: 40,
      bgB: 54,
      emissive: border,
    };
  }

  // Japanese Castles, Pagodas & Great Halls: Woven tatami mats & dark polished hinoki timber beams
  const onAisle = Math.abs(dx) <= 1 || Math.abs(dy) <= 1;
  if (onAisle) {
    // Polished dark red-lacquer / cypress timber aisle
    const plank = Math.floor(fy * 4) % 2 === 0;
    return {
      ch: plank ? 61 : 45,
      r: 196,
      g: 146,
      b: 98,
      bgR: 54,
      bgG: 34,
      bgB: 22,
    };
  }
  // Woven green-gold tatami mats with dark brocade borders
  return {
    ch: border ? 61 : 58,
    r: border ? 94 : 186,
    g: border ? 72 : 196,
    b: border ? 58 : 132,
    bgR: border ? 32 : 52,
    bgG: border ? 26 : 58,
    bgB: border ? 24 : 38,
  };
}

/**
 * Vaulted 3D interior ceiling / dome / coffered timber rafter sampler for 1P 3D ceiling-casting.
 */
export function sampleMonumentCeilingCell(
  architecture: MonumentArchitecture,
  fx: number,
  fy: number,
  wx: number,
  wy: number,
  monX: number,
  monY: number,
  interiorRadius: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number],
  tSec: number
): MonumentSurfaceSample {
  const [pr, pg, pb] = primaryRgb;
  const [ar, ag, ab] = accentRgb;
  const dx = wx + fx - (monX + 0.5);
  const dy = wy + fy - (monY + 0.5);
  const rDist = Math.hypot(dx, dy);
  const normR = rDist / Math.max(1, interiorRadius);
  const angle = Math.atan2(dy, dx);
  const shimmer = 0.88 + 0.12 * Math.sin(tSec * 2.5 + rDist * 1.4);

  // Central glowing vaulted skylight oculus / gilded chandelier directly overhead!
  if (rDist < 1.25) {
    const core = rDist < 0.65;
    return {
      ch: core ? 42 : 79, // '*' 'O'
      r: 255,
      g: Math.min(255, (core ? 244 : 216) * shimmer),
      b: core ? 186 : 122,
      bgR: core ? 138 : 92,
      bgG: core ? 108 : 68,
      bgB: core ? 44 : 28,
      bold: 1,
      emissive: true,
    };
  }

  // Indian Domes (Taj Mahal, Golden Temple, Hawa Mahal, India Gate): Radial ribbed dome coffers!
  if (
    architecture === 'taj-mahal' ||
    architecture === 'golden-temple' ||
    architecture === 'hawa-mahal' ||
    architecture === 'india-gate'
  ) {
    const rib = Math.abs(Math.sin(angle * 8)) < 0.14;
    const ring = Math.abs((normR * 5) % 1 - 0.5) < 0.08;
    const isGoldTemple = architecture === 'golden-temple';
    if (rib || ring) {
      return {
        ch: ring ? 61 : 47, // '=' '/'
        r: Math.min(255, ar * 0.96),
        g: Math.min(255, ag * 0.94),
        b: Math.min(255, ab * 0.92),
        bgR: ar * 0.26,
        bgG: ag * 0.22,
        bgB: ab * 0.14,
        bold: 1,
        emissive: isGoldTemple,
      };
    }
    const domeShade = 0.55 + (1 - Math.min(1, normR)) * 0.42;
    return {
      ch: 58, // ':'
      r: pr * domeShade,
      g: pg * domeShade,
      b: pb * domeShade,
      bgR: pr * domeShade * 0.28,
      bgG: pg * domeShade * 0.28,
      bgB: pb * domeShade * 0.32,
      emissive: isGoldTemple,
    };
  }

  // Tokyo Tower / Sea Candle: Luminous geodesic steel sky-dome
  if (architecture === 'tokyo-tower') {
    const strut = Math.abs(Math.sin(angle * 6)) < 0.16 || Math.abs((normR * 4) % 1) < 0.12;
    return {
      ch: strut ? 88 : 46,
      r: strut ? pr : 124,
      g: strut ? pg : 212,
      b: strut ? pb : 244,
      bgR: strut ? 56 : 16,
      bgG: strut ? 26 : 32,
      bgB: strut ? 28 : 48,
      bold: strut ? 1 : 0,
      emissive: strut,
    };
  }

  // Japanese Castles, Pagodas & Great Halls: Coffered dark cedar rafters & painted gold ceiling panels
  const beamX = fx < 0.14 || fx > 0.86;
  const beamY = fy < 0.14 || fy > 0.86;
  if (beamX || beamY) {
    return {
      ch: beamX && beamY ? 43 : 61, // '+' '='
      r: 162,
      g: 112,
      b: 72,
      bgR: 42,
      bgG: 26,
      bgB: 18,
      bold: 1,
    };
  }
  const panelAccent = (wx + wy) % 2 === 0;
  return {
    ch: panelAccent ? 58 : 46,
    r: panelAccent ? ar * 0.85 : pr * 0.65,
    g: panelAccent ? ag * 0.82 : pg * 0.65,
    b: panelAccent ? ab * 0.78 : pb * 0.68,
    bgR: 32,
    bgG: 26,
    bgB: 24,
  };
}

/**
 * 3D Interior Centerpiece sampler rendered at MonumentCore when the player walks INSIDE
 * a monument's grand hall! Gives every monument a memorable, unique interior landmark.
 */
export function sample3DMonumentInteriorCenterpiece(
  architecture: MonumentArchitecture,
  u: number,
  v: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number],
  tSec: number
): MonumentAsciiCell | null {
  const dx = Math.abs(u - 0.5);
  const [pr, pg, pb] = primaryRgb;
  const [ar, ag, ab] = accentRgb;
  const pulse = 0.88 + 0.12 * Math.sin(tSec * 2.8 + u * 8);

  // 1. TAJ MAHAL: Octagonal carved Marble Jali Screen & Twin Inlaid Cenotaphs under a hanging brass lamp
  if (architecture === 'taj-mahal') {
    // Hanging Agra brass sanctuary lamp from the dome
    if (v >= 0.04 && v < 0.34 && dx < 0.06) {
      const chain = v < 0.22;
      if (chain && dx > 0.015) return null;
      return {
        ch: chain ? 124 : 42,
        fr: 255,
        fg: Math.min(255, 224 * pulse),
        fb: 112,
        br: 118,
        bg: 82,
        bb: 24,
        bold: 1,
        emissive: true,
      };
    }
    // Carved translucent Makrana marble Jali screen surrounding the inlaid cenotaphs
    if (v >= 0.44 && v <= 0.90 && dx <= 0.36) {
      const topFinial = v < 0.50;
      const inCenotaph = v >= 0.62 && v <= 0.86 && dx < 0.16;
      if (inCenotaph) {
        const inlay = Math.floor(u * 16 + v * 16) % 2 === 0;
        return {
          ch: inlay ? 42 : 35,
          fr: inlay ? ar : pr,
          fg: inlay ? ag : pg,
          fb: inlay ? ab : pb,
          br: 92,
          bg: 86,
          bb: 76,
          bold: 1,
          emissive: inlay,
        };
      }
      const lattice = (Math.floor(u * 22) + Math.floor(v * 20)) % 2 === 0;
      return {
        ch: topFinial ? 94 : lattice ? 35 : 58,
        fr: topFinial ? ar : pr,
        fg: topFinial ? ag : pg,
        fb: topFinial ? ab : pb,
        br: 64,
        bg: 66,
        bb: 72,
        bold: topFinial ? 1 : 0,
        emissive: false,
      };
    }
    if (v > 0.90 && dx <= 0.42) {
      return { ch: 61, fr: pr, fg: pg, fb: pb, br: 76, bg: 72, bb: 68, bold: 1, emissive: false };
    }
    return null;
  }

  // 2. GOLDEN TEMPLE: Luminous Palki Sahib Golden Canopy & Sacred Scripture Dais
  if (architecture === 'golden-temple') {
    if (v >= 0.14 && v <= 0.92 && dx <= 0.36) {
      if (v < 0.34) {
        const domeW = 0.08 + ((v - 0.14) / 0.20) * 0.26;
        if (dx > domeW) return null;
        return {
          ch: 87,
          fr: 255,
          fg: Math.min(255, 224 * pulse),
          fb: 88,
          br: 132,
          bg: 92,
          bb: 20,
          bold: 1,
          emissive: true,
        };
      }
      const pillar = Math.abs(dx - 0.28) < 0.04;
      const dais = v > 0.68 && dx <= 0.24;
      if (pillar || dais) {
        return {
          ch: dais ? 61 : 72,
          fr: dais ? 255 : pr,
          fg: dais ? 236 : pg,
          fb: dais ? 156 : pb,
          br: 124,
          bg: 84,
          bb: 22,
          bold: 1,
          emissive: true,
        };
      }
      if (v > 0.46 && v <= 0.68 && dx < 0.14) {
        return {
          ch: 42,
          fr: 255,
          fg: 244,
          fb: 196,
          br: 152,
          bg: 98,
          bb: 28,
          bold: 1,
          emissive: true,
        };
      }
    }
    return null;
  }

  // 3. INDIA GATE: Amar Jawan Jyoti Eternal Flame & Inverted Rifle Memorial Plinth
  if (architecture === 'india-gate') {
    if (v >= 0.22 && v < 0.56 && dx < 0.14 * (1 - (0.56 - v) * 1.8)) {
      return {
        ch: v < 0.36 ? 42 : 77,
        fr: 255,
        fg: Math.min(255, 198 * pulse),
        fb: 72,
        br: 158,
        bg: 62,
        bb: 16,
        bold: 1,
        emissive: true,
      };
    }
    if (v >= 0.56 && v <= 0.94 && dx <= 0.34) {
      const stepW = 0.20 + ((v - 0.56) / 0.38) * 0.14;
      if (dx > stepW) return null;
      return {
        ch: v < 0.64 ? 61 : 35,
        fr: v < 0.64 ? ar : 96,
        fg: v < 0.64 ? ag : 92,
        fb: v < 0.64 ? ab : 98,
        br: 44,
        bg: 40,
        bb: 42,
        bold: v < 0.64 ? 1 : 0,
        emissive: false,
      };
    }
    return null;
  }

  // 4. HAWA MAHAL: Royal Pink-Sandstone Breeze Fountain & Carved Jharokha Canopy
  if (architecture === 'hawa-mahal') {
    if (v >= 0.18 && v <= 0.92 && dx <= 0.34) {
      const inCanopy = v < 0.38 && dx <= 0.10 + (v - 0.18) * 1.2;
      const inPillar = v >= 0.38 && Math.abs(dx - 0.24) < 0.04;
      const inFountain = v >= 0.54 && dx <= 0.16;
      if (inCanopy || inPillar) {
        return {
          ch: inCanopy ? 94 : 124,
          fr: pr,
          fg: pg,
          fb: pb,
          br: 92,
          bg: 46,
          bb: 42,
          bold: 1,
          emissive: false,
        };
      }
      if (inFountain) {
        const water = v < 0.74;
        return {
          ch: water ? 126 : 61,
          fr: water ? 132 : ar,
          fg: water ? 228 : ag,
          fb: water ? 255 : ab,
          br: water ? 28 : 82,
          bg: water ? 72 : 52,
          bb: water ? 98 : 42,
          bold: 1,
          emissive: water,
        };
      }
    }
    return null;
  }

  // 5. TODAI-JI / PAGODAS / KINKAKU-JI: Serene Great Golden Buddha Statue on Lotus Pedestal
  if (
    architecture === 'todai-ji' ||
    architecture === 'pagoda' ||
    architecture === 'kinkaku-ji'
  ) {
    // Golden Halo Mandorla behind statue
    const haloDist = Math.hypot((u - 0.5) * 2.1, (v - 0.42) * 2.0);
    if (haloDist < 0.58 && haloDist > 0.44 && v < 0.68) {
      return {
        ch: 42,
        fr: 255,
        fg: Math.min(255, 218 * pulse),
        fb: 102,
        br: 112,
        bg: 76,
        bb: 20,
        bold: 1,
        emissive: true,
      };
    }
    // Head + shoulders + seated meditation silhouette
    const inHead = v >= 0.18 && v <= 0.34 && dx <= 0.085;
    const inTorso = v > 0.34 && v <= 0.72 && dx <= 0.11 + (v - 0.34) * 0.52;
    const inLotus = v > 0.72 && v <= 0.94 && dx <= 0.36;
    if (inHead || inTorso || inLotus) {
      return {
        ch: inLotus ? 87 : inHead ? 79 : 35,
        fr: inLotus ? ar : 252,
        fg: inLotus ? ag : 206,
        fb: inLotus ? ab : 88,
        br: 98,
        bg: 68,
        bb: 22,
        bold: 1,
        emissive: true,
      };
    }
    return null;
  }

  // 6. TOKYO TOWER / ENOSHIMA SEA CANDLE: Illuminated Sky-Core Spire & Holo Compass
  if (architecture === 'tokyo-tower') {
    if (v >= 0.06 && v <= 0.94 && dx <= 0.28) {
      const core = dx < 0.07;
      const ring = Math.abs(v - 0.38) < 0.04 || Math.abs(v - 0.64) < 0.04;
      if (core || ring) {
        return {
          ch: ring ? 61 : 124,
          fr: core ? 168 : pr,
          fg: core ? 242 : pg,
          fb: core ? 255 : pb,
          br: 32,
          bg: 62,
          bb: 84,
          bold: 1,
          emissive: true,
        };
      }
    }
    return null;
  }

  // 7. JAPANESE CASTLES (Himeji, Matsumoto, Osaka) & KAMINARIMON / TORII SHRINES:
  //    Grand Gold-Leaf Byobu Folding Screen + Shogun Samurai Armor Display / Sacred Altar
  if (v >= 0.24 && v <= 0.90 && dx <= 0.38) {
    // Golden folding screen backdrop
    const isArmor = v >= 0.34 && v <= 0.84 && dx <= 0.12;
    if (isArmor) {
      const crest = v < 0.44;
      return {
        ch: crest ? 86 : 72, // 'V' horned kabuto helmet, 'H' armor plates
        fr: crest ? 255 : pr,
        fg: crest ? 224 : pg,
        fb: crest ? 92 : pb,
        br: 72,
        bg: 28,
        bb: 24,
        bold: 1,
        emissive: crest,
      };
    }
    const screenFold = Math.abs((u * 8) % 1) < 0.08 || v < 0.28 || v > 0.86;
    return {
      ch: screenFold ? 124 : 35,
      fr: screenFold ? 94 : 252,
      fg: screenFold ? 62 : 206,
      fb: screenFold ? 32 : 84,
      br: 108,
      bg: 76,
      bb: 22,
      bold: screenFold ? 0 : 1,
      emissive: !screenFold,
    };
  }
  return null;
}

/**
 * Pure 3D ASCII architectural silhouette sampler used by the First-Person 3D Raycaster
 * for the towering exterior monument crown & facades rising majestically above the walls.
 * Maps normalized billboard coordinates u in [0,1], v in [0,1] (0 = spire tip, 1 = ground base)
 * into multi-tiered, color-rich, instantly recognizable real-world landmark silhouettes.
 */
export function sample3DMonumentCell(
  architecture: MonumentArchitecture,
  u: number,
  v: number,
  primaryRgb: [number, number, number],
  accentRgb: [number, number, number],
  tSec: number
): MonumentAsciiCell | null {
  const dx = Math.abs(u - 0.5);
  const [pr, pg, pb] = primaryRgb;
  const [ar, ag, ab] = accentRgb;
  const shimmer = 0.88 + 0.12 * Math.sin(tSec * 2.4 + u * 9 + v * 6);

  // ------------------------------------------------------------------
  // TAJ MAHAL: Iconic central onion dome + spire + twin side chhatris +
  // grand arched marble facade + 4 slender corner minarets
  // ------------------------------------------------------------------
  if (architecture === 'taj-mahal') {
    if (v >= 0.03 && v < 0.13 && dx < 0.016) {
      return {
        ch: v < 0.06 ? 42 : 124,
        fr: 255,
        fg: 226,
        fb: 118,
        br: 96,
        bg: 72,
        bb: 24,
        bold: 1,
        emissive: true,
      };
    }
    if (v >= 0.12 && v <= 0.42) {
      const domeT = (v - 0.12) / 0.30;
      const domeHalfW =
        Math.sin(Math.pow(domeT, 0.72) * Math.PI * 0.88) * 0.195 +
        (domeT < 0.18 ? 0.02 : 0.04);
      if (dx <= domeHalfW) {
        const edge = domeHalfW - dx < 0.025;
        const shade = 0.82 + (1 - dx / Math.max(0.01, domeHalfW)) * 0.24;
        return {
          ch: edge ? (u < 0.5 ? 47 : 92) : domeT > 0.86 ? 61 : 79,
          fr: Math.min(255, pr * shade),
          fg: Math.min(255, pg * shade),
          fb: Math.min(255, pb * shade),
          br: pr * 0.44,
          bg: pg * 0.45,
          bb: pb * 0.48,
          bold: edge || domeT > 0.86 ? 1 : 0,
          emissive: false,
        };
      }
    }
    const chhatriDx = Math.abs(dx - 0.24);
    if (v >= 0.27 && v <= 0.44 && chhatriDx < 0.068) {
      const ct = (v - 0.27) / 0.17;
      const cw = Math.sin(ct * Math.PI * 0.85) * 0.064 + 0.014;
      if (chhatriDx <= cw) {
        return {
          ch: ct < 0.22 ? 94 : 64,
          fr: pr * 0.96,
          fg: pg * 0.95,
          fb: pb * 0.94,
          br: pr * 0.38,
          bg: pg * 0.38,
          bb: pb * 0.42,
          bold: 0,
          emissive: false,
        };
      }
    }
    const inOuterMinaret = Math.abs(dx - 0.44) < 0.028 && v >= 0.20 && v <= 0.94;
    const inInnerMinaret = Math.abs(dx - 0.355) < 0.022 && v >= 0.30 && v <= 0.88;
    if (inOuterMinaret || inInnerMinaret) {
      const balcony =
        Math.abs(v - 0.38) < 0.025 ||
        Math.abs(v - 0.56) < 0.025 ||
        Math.abs(v - 0.74) < 0.025;
      const cap = (inOuterMinaret && v < 0.25) || (inInnerMinaret && v < 0.35);
      return {
        ch: cap ? 94 : balcony ? 61 : 124,
        fr: cap || balcony ? ar : pr * 0.92,
        fg: cap || balcony ? ag : pg * 0.92,
        fb: cap || balcony ? ab : pb * 0.92,
        br: pr * 0.32,
        bg: pg * 0.34,
        bb: pb * 0.38,
        bold: balcony || cap ? 1 : 0,
        emissive: cap,
      };
    }
    if (v >= 0.42 && v <= 0.90 && dx <= 0.32) {
      const inMainArch = v >= 0.52 && dx < 0.115 * (1 - Math.max(0, 0.62 - v) * 2.2);
      const sideArchDx = Math.abs(dx - 0.215);
      const inSideArch =
        sideArchDx < 0.042 &&
        ((v >= 0.52 && v <= 0.67) || (v >= 0.73 && v <= 0.88));
      if (inMainArch) {
        const innerGlow = v > 0.76 && dx < 0.055;
        return {
          ch: innerGlow ? 42 : 58,
          fr: innerGlow ? 255 * shimmer : 78,
          fg: innerGlow ? 212 * shimmer : 96,
          fb: innerGlow ? 124 : 114,
          br: innerGlow ? 124 : 26,
          bg: innerGlow ? 82 : 34,
          bb: innerGlow ? 34 : 46,
          bold: innerGlow ? 1 : 0,
          emissive: innerGlow,
        };
      }
      if (inSideArch) {
        return {
          ch: 110,
          fr: 118,
          fg: 126,
          fb: 142,
          br: 32,
          bg: 38,
          bb: 48,
          bold: 0,
          emissive: false,
        };
      }
      const frieze = v < 0.46 || Math.abs(v - 0.70) < 0.02;
      return {
        ch: frieze ? 61 : 35,
        fr: frieze ? ar : pr,
        fg: frieze ? ag : pg,
        fb: frieze ? ab : pb,
        br: pr * 0.42,
        bg: pg * 0.42,
        bb: pb * 0.44,
        bold: frieze ? 1 : 0,
        emissive: false,
      };
    }
    if (v > 0.90 && dx <= 0.48) {
      return {
        ch: v < 0.94 ? 61 : 72,
        fr: pr * 0.88,
        fg: pg * 0.86,
        fb: pb * 0.84,
        br: 68,
        bg: 66,
        bb: 68,
        bold: 0,
        emissive: false,
      };
    }
    return null;
  }

  // ------------------------------------------------------------------
  // HARMANDIR SAHIB GOLDEN TEMPLE (Amritsar, India)
  // ------------------------------------------------------------------
  if (architecture === 'golden-temple') {
    if (v >= 0.08 && v < 0.17 && dx < 0.018) {
      return { ch: 42, fr: 255, fg: 238, fb: 148, br: 112, bg: 82, bb: 18, bold: 1, emissive: true };
    }
    if (v >= 0.16 && v <= 0.44) {
      const dt = (v - 0.16) / 0.28;
      const dw = Math.sin(Math.pow(dt, 0.75) * Math.PI * 0.88) * 0.19 + 0.03;
      if (dx <= dw) {
        return {
          ch: dt > 0.82 ? 61 : 87,
          fr: Math.min(255, pr * shimmer),
          fg: Math.min(255, pg * shimmer),
          fb: pb,
          br: 122,
          bg: 88,
          bb: 20,
          bold: 1,
          emissive: true,
        };
      }
    }
    if (v >= 0.32 && v <= 0.46 && Math.abs(dx - 0.30) < 0.07) {
      return { ch: 94, fr: 255, fg: 218, fb: 94, br: 118, bg: 82, bb: 18, bold: 1, emissive: true };
    }
    if (v >= 0.45 && v <= 0.88 && dx <= 0.39) {
      const upperGold = v < 0.68;
      const inArch =
        v >= 0.68 &&
        (dx < 0.08 || Math.abs(dx - 0.20) < 0.048 || Math.abs(dx - 0.32) < 0.038);
      if (inArch) {
        return { ch: 58, fr: 255, fg: 224, fb: 132, br: 68, bg: 48, bb: 18, bold: 0, emissive: true };
      }
      return {
        ch: upperGold ? 35 : 72,
        fr: upperGold ? pr : ar,
        fg: upperGold ? pg : ag,
        fb: upperGold ? pb : ab,
        br: upperGold ? 114 : 78,
        bg: upperGold ? 80 : 74,
        bb: upperGold ? 20 : 62,
        bold: upperGold ? 1 : 0,
        emissive: upperGold,
      };
    }
    if (v > 0.88 && dx <= 0.48) {
      return { ch: 126, fr: 116, fg: 216, fb: 248, br: 22, bg: 68, bb: 96, bold: 0, emissive: false };
    }
    return null;
  }

  // ------------------------------------------------------------------
  // HAWA MAHAL PALACE OF WINDS (Jaipur, India)
  // ------------------------------------------------------------------
  if (architecture === 'hawa-mahal') {
    if (v >= 0.08 && v <= 0.94) {
      const tier = Math.floor(((v - 0.08) / 0.86) * 5);
      const tierHalfW = 0.14 + tier * 0.082;
      if (dx <= tierHalfW) {
        const tierLocalV = (((v - 0.08) / 0.86) * 5) % 1;
        const isEave = tierLocalV < 0.18;
        const isJharokhaWindow =
          !isEave &&
          tierLocalV > 0.28 &&
          tierLocalV < 0.82 &&
          Math.floor((u * 18) % 2) === 0;
        if (isJharokhaWindow) {
          return {
            ch: 110,
            fr: ar * shimmer,
            fg: ag * shimmer,
            fb: ab,
            br: 92,
            bg: 42,
            bb: 38,
            bold: 1,
            emissive: true,
          };
        }
        return {
          ch: isEave ? 61 : 35,
          fr: isEave ? ar : pr,
          fg: isEave ? ag : pg,
          fb: isEave ? ab : pb,
          br: pr * 0.42,
          bg: pg * 0.34,
          bb: pb * 0.34,
          bold: isEave ? 1 : 0,
          emissive: false,
        };
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // INDIA GATE TRIUMPHAL ARCH (New Delhi, India)
  // ------------------------------------------------------------------
  if (architecture === 'india-gate') {
    if (v >= 0.12 && v <= 0.96 && dx <= 0.38) {
      if (v < 0.24) {
        const crownW = v < 0.17 ? 0.26 : 0.34;
        if (dx > crownW) return null;
        return {
          ch: 61,
          fr: pr,
          fg: pg,
          fb: pb,
          br: pr * 0.44,
          bg: pg * 0.38,
          bb: pb * 0.32,
          bold: 1,
          emissive: false,
        };
      }
      if (v < 0.40) {
        const inscribed = v > 0.28 && v < 0.35 && dx < 0.24;
        return {
          ch: inscribed ? 45 : 35,
          fr: inscribed ? 255 : pr,
          fg: inscribed ? 236 : pg,
          fb: inscribed ? 186 : pb,
          br: pr * 0.44,
          bg: pg * 0.36,
          bb: pb * 0.28,
          bold: inscribed ? 1 : 0,
          emissive: false,
        };
      }
      const archRad = 0.165;
      const inArchOpening =
        v >= 0.56
          ? dx < archRad
          : v >= 0.42 && Math.hypot(dx, (0.56 - v) * 1.15) < archRad;
      if (inArchOpening) {
        if (v >= 0.78 && v <= 0.94 && dx < 0.045) {
          return {
            ch: v < 0.86 ? 42 : 77,
            fr: 255,
            fg: Math.min(255, 194 * shimmer),
            fb: 76,
            br: 142,
            bg: 56,
            bb: 16,
            bold: 1,
            emissive: true,
          };
        }
        return null;
      }
      return {
        ch: dx > 0.33 ? 124 : 35,
        fr: pr * 0.95,
        fg: pg * 0.92,
        fb: pb * 0.88,
        br: pr * 0.4,
        bg: pg * 0.34,
        bb: pb * 0.26,
        bold: 0,
        emissive: false,
      };
    }
    return null;
  }

  // ------------------------------------------------------------------
  // TOKYO TOWER / ENOSHIMA SEA CANDLE
  // ------------------------------------------------------------------
  if (architecture === 'tokyo-tower') {
    if (v >= 0.02 && v < 0.14 && dx < 0.014) {
      return { ch: v < 0.05 ? 42 : 124, fr: 255, fg: 230, fb: 140, br: 120, bg: 40, bb: 32, bold: 1, emissive: true };
    }
    if (v >= 0.14 && v <= 0.96) {
      const t = (v - 0.14) / 0.82;
      const halfW = 0.025 + Math.pow(t, 1.55) * 0.34;
      if (dx <= halfW) {
        const inDeck = Math.abs(v - 0.36) < 0.032 || Math.abs(v - 0.58) < 0.04;
        if (inDeck) {
          return {
            ch: 61,
            fr: 255,
            fg: 244,
            fb: 204,
            br: pr * 0.65,
            bg: pg * 0.55,
            bb: pb * 0.55,
            bold: 1,
            emissive: true,
          };
        }
        if (v > 0.78 && dx < (v - 0.78) * 0.72) return null;
        const whiteBand = Math.floor(v * 9) % 2 === 1;
        const lattice =
          dx > halfW - 0.035 ||
          Math.abs(((u * 14 + v * 16) % 2) - 1) < 0.28 ||
          Math.abs(((u * 14 - v * 16 + 20) % 2) - 1) < 0.28;
        if (!lattice) return null;
        return {
          ch: dx > halfW - 0.035 ? (u < 0.5 ? 47 : 92) : 88,
          fr: whiteBand ? ar : pr,
          fg: whiteBand ? ag : pg,
          fb: whiteBand ? ab : pb,
          br: whiteBand ? 86 : pr * 0.36,
          bg: whiteBand ? 84 : pg * 0.28,
          bb: whiteBand ? 88 : pb * 0.28,
          bold: 1,
          emissive: false,
        };
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // ITSUKUSHIMA FLOATING TORII / FUSHIMI INARI / KAMINARIMON GATE
  // ------------------------------------------------------------------
  if (
    architecture === 'itsukushima-torii' ||
    architecture === 'fushimi-inari' ||
    architecture === 'kaminarimon'
  ) {
    const isKaminarimon = architecture === 'kaminarimon';
    const lintelCurve = Math.pow(dx * 2.2, 2) * 0.075;
    if (v >= 0.14 - lintelCurve && v <= 0.26 - lintelCurve * 0.5 && dx <= 0.48) {
      const cap = v < 0.19 - lintelCurve;
      return {
        ch: cap ? 95 : 61,
        fr: cap ? 38 : pr,
        fg: cap ? 36 : pg,
        fb: cap ? 44 : pb,
        br: cap ? 24 : pr * 0.48,
        bg: cap ? 22 : pg * 0.22,
        bb: cap ? 28 : pb * 0.22,
        bold: 1,
        emissive: false,
      };
    }
    if (v >= 0.32 && v <= 0.39 && dx <= 0.40) {
      return {
        ch: 61,
        fr: pr,
        fg: pg,
        fb: pb,
        br: pr * 0.44,
        bg: pg * 0.2,
        bb: pb * 0.2,
        bold: 1,
        emissive: false,
      };
    }
    if (isKaminarimon && v >= 0.36 && v <= 0.72) {
      const lDist = Math.hypot((u - 0.5) * 2.3, (v - 0.54) * 2.9);
      if (lDist < 0.48) {
        const rib = Math.floor(v * 24) % 2 === 0;
        return {
          ch: rib ? 61 : 79,
          fr: 255,
          fg: rib ? 214 : 112,
          fb: rib ? 104 : 84,
          br: 162,
          bg: 32,
          bb: 24,
          bold: 1,
          emissive: true,
        };
      }
    } else if (!isKaminarimon && v >= 0.25 && v <= 0.38 && dx < 0.065) {
      return {
        ch: 35,
        fr: ar,
        fg: ag,
        fb: ab,
        br: 72,
        bg: 48,
        bb: 22,
        bold: 1,
        emissive: true,
      };
    }
    const inMainPillar = Math.abs(dx - 0.28) < 0.055 && v >= 0.24 && v <= 0.96;
    const inSideBrace =
      architecture === 'itsukushima-torii' &&
      Math.abs(dx - 0.38) < 0.028 &&
      v >= 0.54 &&
      v <= 0.96;
    if (inMainPillar || inSideBrace) {
      const darkBase = v > 0.84;
      return {
        ch: darkBase ? 35 : 72,
        fr: darkBase ? 78 : pr,
        fg: darkBase ? 76 : pg,
        fb: darkBase ? 82 : pb,
        br: darkBase ? 28 : pr * 0.42,
        bg: darkBase ? 28 : pg * 0.2,
        bb: darkBase ? 32 : pb * 0.2,
        bold: 1,
        emissive: false,
      };
    }
    return null;
  }

  // ------------------------------------------------------------------
  // FIVE-STORY PAGODA
  // ------------------------------------------------------------------
  if (architecture === 'pagoda') {
    if (v >= 0.03 && v < 0.20 && dx < 0.018) {
      return { ch: v < 0.08 ? 42 : 124, fr: ar, fg: ag, fb: ab, br: 92, bg: 66, bb: 24, bold: 1, emissive: true };
    }
    if (v >= 0.20 && v <= 0.95) {
      const tier = Math.floor(((v - 0.20) / 0.75) * 5);
      const localV = (((v - 0.20) / 0.75) * 5) % 1;
      const eaveMaxW = 0.18 + tier * 0.068;
      const wallW = eaveMaxW * 0.58;
      if (localV < 0.52) {
        const roofW = wallW * 0.65 + (localV / 0.52) * (eaveMaxW - wallW * 0.65);
        if (dx <= roofW) {
          const tip = roofW - dx < 0.032;
          return {
            ch: tip ? (u < 0.5 ? 47 : 92) : 95,
            fr: tip ? ar : pr,
            fg: tip ? ag : pg,
            fb: tip ? ab : pb,
            br: pr * 0.36,
            bg: pg * 0.32,
            bb: pb * 0.34,
            bold: tip ? 1 : 0,
            emissive: false,
          };
        }
      } else if (dx <= wallW) {
        const winGlow = dx < 0.045;
        return {
          ch: winGlow ? 79 : 72,
          fr: winGlow ? 255 : pr * 0.88,
          fg: winGlow ? 218 : pg * 0.86,
          fb: winGlow ? 124 : pb * 0.84,
          br: winGlow ? 108 : 42,
          bg: winGlow ? 74 : 36,
          bb: winGlow ? 28 : 40,
          bold: winGlow ? 1 : 0,
          emissive: winGlow,
        };
      }
    }
    return null;
  }

  // ------------------------------------------------------------------
  // JAPANESE FEUDAL CASTLES (Himeji, Matsumoto, Osaka) & KINKAKU-JI & TODAI-JI
  // ------------------------------------------------------------------
  const isBlackCastle = architecture === 'matsumoto-castle';
  const isGoldenPavilion = architecture === 'kinkaku-ji';
  const isGrandHall = architecture === 'todai-ji';

  if (v >= 0.07 && v < 0.16 && (isGoldenPavilion ? dx < 0.03 : Math.abs(dx - 0.11) < 0.032)) {
    return {
      ch: 42,
      fr: 255,
      fg: 224,
      fb: 98,
      br: 118,
      bg: 78,
      bb: 18,
      bold: 1,
      emissive: true,
    };
  }

  const tiers = isGrandHall ? 2 : isGoldenPavilion ? 3 : 4;
  if (v >= 0.15 && v <= 0.78) {
    const tierF = ((v - 0.15) / 0.63) * tiers;
    const tier = Math.min(tiers - 1, Math.floor(tierF));
    const localV = tierF - tier;
    const roofW = (isGrandHall ? 0.34 : 0.21) + tier * (isGrandHall ? 0.12 : 0.075);
    const bodyW = roofW * 0.68;

    if (localV < 0.48) {
      const span = bodyW * 0.55 + (localV / 0.48) * (roofW - bodyW * 0.55);
      if (dx <= span) {
        const eaveEdge = span - dx < 0.032;
        return {
          ch: eaveEdge ? (u < 0.5 ? 47 : 92) : 61,
          fr: isGoldenPavilion ? pr * shimmer : eaveEdge ? ar : isBlackCastle ? 124 : 112,
          fg: isGoldenPavilion ? pg * shimmer : eaveEdge ? ag : isBlackCastle ? 132 : 148,
          fb: isGoldenPavilion ? pb : eaveEdge ? ab : isBlackCastle ? 148 : 162,
          br: isGoldenPavilion ? 112 : 34,
          bg: isGoldenPavilion ? 82 : 42,
          bb: isGoldenPavilion ? 22 : 52,
          bold: eaveEdge || isGoldenPavilion ? 1 : 0,
          emissive: isGoldenPavilion,
        };
      }
    } else if (dx <= bodyW) {
      const windowGlow = Math.floor((u * 14) % 2) === 0 && localV > 0.6 && localV < 0.88;
      return {
        ch: windowGlow ? 111 : 35,
        fr: windowGlow ? 255 : isBlackCastle ? 118 : pr,
        fg: windowGlow ? 216 : isBlackCastle ? 120 : pg,
        fb: windowGlow ? 122 : isBlackCastle ? 132 : pb,
        br: windowGlow ? 104 : isBlackCastle ? 32 : pr * 0.38,
        bg: windowGlow ? 72 : isBlackCastle ? 34 : pg * 0.38,
        bb: windowGlow ? 24 : isBlackCastle ? 42 : pb * 0.4,
        bold: windowGlow ? 1 : 0,
        emissive: windowGlow || isGoldenPavilion,
      };
    }
  }

  if (v > 0.78 && v <= 0.98) {
    const baseW = 0.36 + ((v - 0.78) / 0.20) * 0.11;
    if (dx <= baseW) {
      if (dx < 0.075 && v > 0.84) {
        return {
          ch: 58,
          fr: 255,
          fg: 204,
          fb: 112,
          br: 54,
          bg: 36,
          bb: 22,
          bold: 0,
          emissive: true,
        };
      }
      return {
        ch: (Math.floor(u * 20) + Math.floor(v * 20)) % 2 === 0 ? 35 : 61,
        fr: 148,
        fg: 144,
        fb: 138,
        br: 54,
        bg: 52,
        bb: 54,
        bold: 0,
        emissive: false,
      };
    }
  }

  return null;
}

/**
 * Computes each monument's signature warm sacred interior glow color by blending
 * ancient golden sanctum radiance with the monument's architectural accent tint.
 */
export function computeMonumentSacredGlowColor(monument: MonumentPoint): [number, number, number] {
  const [ar, ag, ab] = monument.accentRgb;
  const r = Math.min(255, Math.round(255 * 0.56 + ar * 0.44));
  const g = Math.min(255, Math.round(224 * 0.56 + ag * 0.44));
  const b = Math.min(255, Math.round(146 * 0.56 + ab * 0.44));
  return [r, g, b];
}

/**
 * Emits subtle breathing sacred point lights inside a monument's interior hall
 * (central sanctum core, 4 inner colonnade alcoves, and 4 cardinal archway thresholds)
 * so both 3D First-Person and 2.5D Isometric interiors glow warmly against darker outdoors.
 */
export function buildMonumentInteriorGlowLights(
  monument: MonumentPoint,
  elapsedSec: number
): LightSource[] {
  const [gr, gg, gb] = computeMonumentSacredGlowColor(monument);
  const cx = monument.x + 0.5;
  const cy = monument.y + 0.5;
  const rIn = monument.interiorRadius;
  const phaseOffset = (monument.x * 0.37 + monument.y * 0.61) % (Math.PI * 2);
  const coreBreath = 0.90 + 0.12 * Math.sin(elapsedSec * 1.65 + phaseOffset);
  const alcoveBreath = 0.88 + 0.10 * Math.sin(elapsedSec * 2.1 + phaseOffset + 1.4);

  const lights: LightSource[] = [
    // Radiant central sanctum light (warm ancient shrine glow)
    {
      x: cx,
      y: cy,
      radius: rIn + 5.8,
      r: gr,
      g: gg,
      b: gb,
      intensity: 1.48 * coreBreath,
      flicker: 0.06,
    },
  ];

  // Four inner colonnade sanctuary glow pools
  const alcoveOffset = Math.max(2.2, rIn - 2.1);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      lights.push({
        x: cx + sx * alcoveOffset,
        y: cy + sy * alcoveOffset,
        radius: 6.4,
        r: Math.min(255, Math.round(gr * 0.96 + 10)),
        g: Math.min(255, Math.round(gg * 0.92 + 8)),
        b: Math.min(255, Math.round(gb * 0.88)),
        intensity: 0.72 * alcoveBreath,
        flicker: 0.08,
      });
    }
  }

  // Subtle warm light spilling gently through the 4 cardinal entrance archways
  const archOffsets: ReadonlyArray<[number, number]> = [
    [0, -rIn],
    [0, rIn],
    [-rIn, 0],
    [rIn, 0],
  ];
  for (const [ox, oy] of archOffsets) {
    lights.push({
      x: cx + ox,
      y: cy + oy,
      radius: 4.8,
      r: gr,
      g: gg,
      b: gb,
      intensity: 0.54 * coreBreath,
      flicker: 0.05,
    });
  }

  return lights;
}

export interface MonumentGlowMoteSample {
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
}

const SACRED_GLOW_GLYPHS = [42, 43, 46, 111, 58] as const; // '*', '+', '.', 'o', ':'

/**
 * Samples a gently rising luminous sacred dust/incense glow mote strictly inside
 * a monument's enclosed interior hall for both 3D and 2.5D renderers.
 */
export function sampleMonumentInteriorGlowMote(
  monument: MonumentPoint,
  rng: () => number = Math.random
): MonumentGlowMoteSample {
  const span = Math.max(1.4, monument.interiorRadius - 0.85);
  // Softly concentrate motes toward the sacred centerpiece while filling the entire hall
  const radialBias = rng() < 0.45 ? 0.58 : 1.0;
  const rx = (rng() * 2 - 1) * span * radialBias;
  const ry = (rng() * 2 - 1) * span * radialBias;
  const [gr, gg, gb] = computeMonumentSacredGlowColor(monument);
  const brightMix = 0.78 + rng() * 0.22;

  return {
    x: monument.x + 0.5 + rx,
    y: monument.y + 0.5 + ry,
    z: 0.16 + rng() * 1.15,
    vx: (rng() - 0.5) * 0.14,
    vy: (rng() - 0.5) * 0.14,
    vz: 0.16 + rng() * 0.18,
    life: 2.8 + rng() * 2.0,
    charCode: SACRED_GLOW_GLYPHS[Math.floor(rng() * SACRED_GLOW_GLYPHS.length)],
    r: Math.min(255, Math.round(gr * brightMix + 28 * (1 - brightMix))),
    g: Math.min(255, Math.round(gg * brightMix + 24 * (1 - brightMix))),
    b: Math.min(255, Math.round(gb * brightMix + 20 * (1 - brightMix))),
  };
}

