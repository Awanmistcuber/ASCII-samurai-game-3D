import { EnemyArchetype, TileType } from './types';

export type RgbTuple = readonly [number, number, number];

export type DeathBurstPattern =
  | 'crimson-slash-burst'
  | 'vortex-spiral'
  | 'ember-eruption'
  | 'feather-scatter'
  | 'ice-shatter'
  | 'spectral-dissolve'
  | 'bone-collapse'
  | 'water-geyser'
  | 'venom-burst'
  | 'divine-radiance';

export interface DeathBurstStyle {
  archetype: EnemyArchetype;
  pattern: DeathBurstPattern;
  primaryRgb: RgbTuple;
  secondaryRgb: RgbTuple;
  accentRgb: RgbTuple;
  /** Blood / ichor splatter tint left on ground & walls when this enemy takes damage or dies */
  bloodRgb: RgbTuple;
  /** ASCII character codes spawned in the burst */
  glyphs: readonly number[];
  /** Number of burst particles spawned on kill */
  particleCount: number;
  /** Base horizontal burst speed (world tiles/sec) */
  burstSpeed: number;
  /** Initial upward vertical velocity (world Z units/sec) */
  upwardVel: number;
  /** Gravity applied to Z velocity (negative = floats upward like spectral wisps) */
  gravity: number;
  /** Velocity drag factor per second */
  drag: number;
  /** [minLife, maxLife] in seconds */
  lifeRange: readonly [number, number];
  /** Expanding death shockwave ring radius */
  ringRadius: number;
}

export interface DeathBurstParticleSpec {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  drag: number;
  life: number;
  charCode: number;
  r: number;
  g: number;
  b: number;
}

export interface DeathBurstRing {
  x: number;
  y: number;
  z: number;
  age: number;
  maxAge: number;
  maxRadius: number;
  primaryRgb: RgbTuple;
  accentRgb: RgbTuple;
  pattern: DeathBurstPattern;
}

export interface GroundBloodDecal {
  x: number;
  y: number;
  radius: number;
  age: number;
  maxAge: number;
  seed: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export interface WallBloodDecal {
  tileX: number;
  tileY: number;
  /** 0 = X-axis / SW face, 1 = Y-axis / SE face, 2 = omni/corner splash visible on either face */
  side: 0 | 1 | 2;
  uCenter: number;
  vCenter: number;
  radiusU: number;
  radiusV: number;
  dripSpeed: number;
  age: number;
  maxAge: number;
  seed: number;
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export interface BloodSampleResult {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  alpha: number;
  bold: number;
}

const codes = (str: string): readonly number[] =>
  Array.from(str).map((c) => c.charCodeAt(0));

export const PLAYER_BLOOD_RGB: RgbTuple = [208, 20, 34];

/**
 * Distinct burst particle death style for every single one of the 18 enemy archetypes,
 * matched to their visual sprite palette, folklore identity, and elemental material.
 */
export const ARCHETYPE_DEATH_STYLES: Record<EnemyArchetype, DeathBurstStyle> = {
  ashigaru: {
    archetype: 'ashigaru',
    pattern: 'crimson-slash-burst',
    primaryRgb: [251, 146, 60], // Lacquered orange armor shards
    secondaryRgb: [220, 38, 48], // Crimson blood spray
    accentRgb: [248, 250, 252], // Glinting spear steel
    bloodRgb: [198, 22, 34],
    glyphs: codes('#/\\*=+:'),
    particleCount: 30,
    burstSpeed: 5.4,
    upwardVel: 2.8,
    gravity: 6.4,
    drag: 2.2,
    lifeRange: [0.45, 0.92],
    ringRadius: 1.5,
  },
  ronin: {
    archetype: 'ronin',
    pattern: 'crimson-slash-burst',
    primaryRgb: [244, 63, 94], // Cursed crimson kimono & slash arcs
    secondaryRgb: [185, 28, 44], // Deep arterial slash spray
    accentRgb: [253, 224, 71], // Gilded blade sparks
    bloodRgb: [196, 18, 34],
    glyphs: codes('/\\X*!@#'),
    particleCount: 36,
    burstSpeed: 6.2,
    upwardVel: 3.1,
    gravity: 6.0,
    drag: 2.0,
    lifeRange: [0.48, 0.96],
    ringRadius: 1.8,
  },
  onmyoji: {
    archetype: 'onmyoji',
    pattern: 'vortex-spiral',
    primaryRgb: [192, 132, 252], // Arcane violet robes
    secondaryRgb: [232, 121, 249], // Magenta talisman glow
    accentRgb: [245, 208, 254], // Spirit parchment slips
    bloodRgb: [158, 34, 96], // Cursed violet-crimson ichor
    glyphs: codes('[]%*~+^'),
    particleCount: 38,
    burstSpeed: 4.8,
    upwardVel: 2.9,
    gravity: 1.8,
    drag: 1.6,
    lifeRange: [0.65, 1.2],
    ringRadius: 1.9,
  },
  oni: {
    archetype: 'oni',
    pattern: 'ember-eruption',
    primaryRgb: [239, 68, 68], // Fiery crimson demon hide
    secondaryRgb: [249, 115, 22], // Magma ember plume
    accentRgb: [253, 224, 71], // Horned gold thunder-sparks
    bloodRgb: [184, 16, 26], // Heavy dark crimson Oni blood
    glyphs: codes('@#^!*+%'),
    particleCount: 48,
    burstSpeed: 6.8,
    upwardVel: 4.2,
    gravity: 6.8,
    drag: 1.8,
    lifeRange: [0.55, 1.15],
    ringRadius: 2.4,
  },
  kitsune: {
    archetype: 'kitsune',
    pattern: 'vortex-spiral',
    primaryRgb: [251, 191, 36], // Foxfire gold
    secondaryRgb: [255, 247, 237], // Nine-tailed fur wisps
    accentRgb: [239, 68, 68], // Shrine scarlet flame
    bloodRgb: [204, 34, 42],
    glyphs: codes('~*^+%o'),
    particleCount: 40,
    burstSpeed: 5.4,
    upwardVel: 3.3,
    gravity: 1.5,
    drag: 1.5,
    lifeRange: [0.65, 1.25],
    ringRadius: 2.0,
  },
  tengu: {
    archetype: 'tengu',
    pattern: 'feather-scatter',
    primaryRgb: [248, 113, 113], // Scarlet Tengu mask & plumage
    secondaryRgb: [71, 85, 105], // Obsidian crow feathers
    accentRgb: [253, 224, 71], // Wind-fan gold glints
    bloodRgb: [192, 24, 36],
    glyphs: codes('vw^/\\*,'),
    particleCount: 42,
    burstSpeed: 6.0,
    upwardVel: 3.6,
    gravity: 2.4,
    drag: 2.6,
    lifeRange: [0.7, 1.35],
    ringRadius: 2.0,
  },
  kappa: {
    archetype: 'kappa',
    pattern: 'water-geyser',
    primaryRgb: [74, 222, 128], // Jade river shell
    secondaryRgb: [56, 189, 248], // Aqua river splash
    accentRgb: [186, 230, 253], // Foaming droplets
    bloodRgb: [132, 46, 52], // River-ichor crimson
    glyphs: codes('o~*.,\''),
    particleCount: 36,
    burstSpeed: 5.2,
    upwardVel: 4.1,
    gravity: 7.4,
    drag: 1.7,
    lifeRange: [0.5, 1.05],
    ringRadius: 1.7,
  },
  yurei: {
    archetype: 'yurei',
    pattern: 'spectral-dissolve',
    primaryRgb: [153, 246, 228], // Ghostly pale mint shroud
    secondaryRgb: [45, 212, 191], // Haunted ectoplasm teal
    accentRgb: [236, 254, 255], // Soul wisp core
    bloodRgb: [72, 168, 166], // Spectral ectoplasm residue
    glyphs: codes('~:.%*o'),
    particleCount: 38,
    burstSpeed: 3.6,
    upwardVel: 2.1,
    gravity: -1.1, // Floats eerily upward into the night air
    drag: 2.3,
    lifeRange: [0.78, 1.45],
    ringRadius: 1.8,
  },
  'yuki-onna': {
    archetype: 'yuki-onna',
    pattern: 'ice-shatter',
    primaryRgb: [186, 230, 253], // Glacier ice shards
    secondaryRgb: [56, 189, 248], // Deep frost crystal
    accentRgb: [255, 255, 255], // Diamond snow glint
    bloodRgb: [96, 174, 228], // Frozen frost-ichor crystal stain
    glyphs: codes('*+^/\\x.'),
    particleCount: 44,
    burstSpeed: 6.4,
    upwardVel: 3.2,
    gravity: 4.5,
    drag: 1.9,
    lifeRange: [0.55, 1.15],
    ringRadius: 2.1,
  },
  jorogumo: {
    archetype: 'jorogumo',
    pattern: 'venom-burst',
    primaryRgb: [232, 121, 249], // Venomous silk-magenta
    secondaryRgb: [225, 29, 72], // Crimson widow markings
    accentRgb: [253, 224, 71], // Spider eye flash
    bloodRgb: [176, 22, 68], // Dark crimson-violet spider ichor
    glyphs: codes('X#%~*+:'),
    particleCount: 40,
    burstSpeed: 5.8,
    upwardVel: 3.0,
    gravity: 5.2,
    drag: 2.1,
    lifeRange: [0.55, 1.1],
    ringRadius: 1.9,
  },
  karakasa: {
    archetype: 'karakasa',
    pattern: 'feather-scatter',
    primaryRgb: [249, 115, 22], // Vermilion oiled-paper umbrella
    secondaryRgb: [254, 243, 199], // Torn washi parchment scraps
    accentRgb: [239, 68, 68], // Lacquer red eye-flash
    bloodRgb: [194, 34, 34],
    glyphs: codes('/\\-=*,~'),
    particleCount: 34,
    burstSpeed: 5.4,
    upwardVel: 3.5,
    gravity: 3.0,
    drag: 2.7,
    lifeRange: [0.65, 1.25],
    ringRadius: 1.6,
  },
  gashadokuro: {
    archetype: 'gashadokuro',
    pattern: 'bone-collapse',
    primaryRgb: [241, 245, 249], // Giant bleached skull & ribs
    secondaryRgb: [148, 163, 184], // Ancient slate bone dust
    accentRgb: [239, 68, 68], // Cursed blood-red eye embers
    bloodRgb: [168, 22, 32], // Ancient crimson curse stain
    glyphs: codes('X/\\#O='),
    particleCount: 54,
    burstSpeed: 6.6,
    upwardVel: 4.5,
    gravity: 8.6,
    drag: 1.4,
    lifeRange: [0.6, 1.25],
    ringRadius: 2.6,
  },
  'umi-bozu': {
    archetype: 'umi-bozu',
    pattern: 'water-geyser',
    primaryRgb: [56, 189, 248], // Seafoam abyssal surge
    secondaryRgb: [30, 64, 175], // Midnight ocean brine
    accentRgb: [253, 224, 71], // Glowing sea-monk eyes
    bloodRgb: [44, 116, 152], // Abyssal dark sea-ichor
    glyphs: codes('~Oo#*.,'),
    particleCount: 50,
    burstSpeed: 6.4,
    upwardVel: 4.6,
    gravity: 7.2,
    drag: 1.6,
    lifeRange: [0.58, 1.22],
    ringRadius: 2.5,
  },
  'bengal-tiger': {
    archetype: 'bengal-tiger',
    pattern: 'ember-eruption',
    primaryRgb: [251, 146, 60], // Fiery royal tiger coat
    secondaryRgb: [220, 38, 38], // Crimson claw & blood spray
    accentRgb: [254, 240, 138], // Fang & stripe gold
    bloodRgb: [204, 18, 30], // Vivid crimson beast blood
    glyphs: codes('X/\\*@!#'),
    particleCount: 44,
    burstSpeed: 6.6,
    upwardVel: 3.6,
    gravity: 6.2,
    drag: 1.9,
    lifeRange: [0.52, 1.08],
    ringRadius: 2.1,
  },
  'sacred-peacock': {
    archetype: 'sacred-peacock',
    pattern: 'feather-scatter',
    primaryRgb: [45, 212, 191], // Iridescent emerald-teal feathers
    secondaryRgb: [59, 130, 246], // Royal sapphire tail fan
    accentRgb: [250, 204, 21], // Golden ocellus feather eyes
    bloodRgb: [188, 28, 52],
    glyphs: codes('Oo*v~+'),
    particleCount: 46,
    burstSpeed: 5.8,
    upwardVel: 3.8,
    gravity: 2.2,
    drag: 2.5,
    lifeRange: [0.72, 1.4],
    ringRadius: 2.2,
  },
  'sacred-elephant': {
    archetype: 'sacred-elephant',
    pattern: 'divine-radiance',
    primaryRgb: [254, 243, 199], // Airavata ivory & cloud mist
    secondaryRgb: [249, 115, 22], // Sacred sindoor vermilion
    accentRgb: [250, 204, 21], // Temple gold ornaments
    bloodRgb: [196, 22, 34],
    glyphs: codes('@#*+=^'),
    particleCount: 54,
    burstSpeed: 7.0,
    upwardVel: 4.4,
    gravity: 6.4,
    drag: 1.7,
    lifeRange: [0.6, 1.28],
    ringRadius: 2.7,
  },
  'king-cobra': {
    archetype: 'king-cobra',
    pattern: 'venom-burst',
    primaryRgb: [74, 222, 128], // Emerald venom spray
    secondaryRgb: [22, 163, 74], // Naga hood scales
    accentRgb: [250, 204, 21], // Golden crown markings
    bloodRgb: [164, 34, 46], // Dark venomous crimson
    glyphs: codes('~%:*o^'),
    particleCount: 38,
    burstSpeed: 5.8,
    upwardVel: 3.2,
    gravity: 4.4,
    drag: 2.0,
    lifeRange: [0.55, 1.15],
    ringRadius: 1.9,
  },
  'sacred-bull': {
    archetype: 'sacred-bull',
    pattern: 'divine-radiance',
    primaryRgb: [248, 250, 252], // Celestial Nandi white
    secondaryRgb: [251, 146, 60], // Sacred saffron aura
    accentRgb: [253, 224, 71], // Divine gold starburst
    bloodRgb: [198, 24, 36],
    glyphs: codes('+*^X#@'),
    particleCount: 46,
    burstSpeed: 6.5,
    upwardVel: 4.0,
    gravity: 4.8,
    drag: 1.8,
    lifeRange: [0.58, 1.22],
    ringRadius: 2.3,
  },
  yeti: {
    archetype: 'yeti',
    pattern: 'ice-shatter',
    primaryRgb: [232, 246, 255], // Glacial snow-fur burst
    secondaryRgb: [125, 211, 252], // Ice boulder shards
    accentRgb: [255, 255, 255], // Avalanche frost flash
    bloodRgb: [110, 178, 224],
    glyphs: codes('*#^/\\+X'),
    particleCount: 54,
    burstSpeed: 7.2,
    upwardVel: 4.5,
    gravity: 6.2,
    drag: 1.7,
    lifeRange: [0.6, 1.3],
    ringRadius: 2.8,
  },
  bigfoot: {
    archetype: 'bigfoot',
    pattern: 'bone-collapse',
    primaryRgb: [146, 98, 64], // Shaggy umber-brown fur & timber
    secondaryRgb: [108, 122, 134], // Shattered alpine boulder dust
    accentRgb: [232, 244, 255], // Snow kickup debris
    bloodRgb: [176, 26, 36],
    glyphs: codes('#@X/\\*='),
    particleCount: 56,
    burstSpeed: 7.0,
    upwardVel: 4.8,
    gravity: 7.8,
    drag: 1.5,
    lifeRange: [0.62, 1.32],
    ringRadius: 2.9,
  },
  'labyrinth-warden': {
    archetype: 'labyrinth-warden',
    pattern: 'spectral-dissolve',
    primaryRgb: [46, 32, 68],
    secondaryRgb: [220, 38, 38],
    accentRgb: [251, 191, 36],
    bloodRgb: [153, 27, 27],
    glyphs: codes('#X@*!?'),
    particleCount: 64,
    burstSpeed: 7.4,
    upwardVel: 4.5,
    gravity: 5.5,
    drag: 1.8,
    lifeRange: [0.7, 1.4],
    ringRadius: 3.1,
  },
};

export function getDeathBurstStyle(archetype: EnemyArchetype): DeathBurstStyle {
  return ARCHETYPE_DEATH_STYLES[archetype];
}

/**
 * Pure generator for multi-wave archetype-specific enemy death burst particles.
 * Produces an energetic primary radial burst + archetype-shaped secondary wave
 * (e.g., spiral helix for Kitsune/Onmyoji, vertical geyser for Kappa/Umi-Bozu,
 * diamond shards for Yuki-Onna, fluttering arcs for Tengu/Peacock, bone scatter
 * for Gashadokuro, divine halo for Airavata/Nandi).
 */
export function generateEnemyDeathBurst(
  archetype: EnemyArchetype,
  x: number,
  y: number,
  baseZ: number,
  hitDirX: number,
  hitDirY: number,
  rng: () => number = Math.random
): DeathBurstParticleSpec[] {
  const style = ARCHETYPE_DEATH_STYLES[archetype];
  const out: DeathBurstParticleSpec[] = [];
  const count = style.particleCount;
  const hitAngle = Math.atan2(hitDirY, hitDirX);
  const [minLife, maxLife] = style.lifeRange;
  const lifeSpan = maxLife - minLife;

  const pickColor = (idx: number): RgbTuple => {
    const mod = idx % 6;
    if (mod === 0 || mod === 1 || mod === 2) return style.primaryRgb;
    if (mod === 3 || mod === 4) return style.secondaryRgb;
    return style.accentRgb;
  };

  for (let i = 0; i < count; i++) {
    const t = i / count;
    const isOuterWave = i < Math.floor(count * 0.55);
    let angle = t * Math.PI * 2 + (rng() - 0.5) * 0.32;
    let spd = style.burstSpeed * (isOuterWave ? 0.65 + rng() * 0.65 : 0.25 + rng() * 0.55);
    let vz = style.upwardVel * (0.45 + rng() * 0.9);
    let zOff = 0.25 + rng() * 0.55;
    let gravity = style.gravity;
    let drag = style.drag;
    let spawnOffR = 0.08 + rng() * 0.26;

    switch (style.pattern) {
      case 'crimson-slash-burst': {
        // Directional crescent spray biased along the fatal sword strike + full radial ring
        if (!isOuterWave) {
          angle = hitAngle + (rng() - 0.5) * 1.35;
          spd *= 1.35;
          vz *= 0.85;
        }
        break;
      }
      case 'vortex-spiral': {
        // Twin helical arms sweeping outward and upward
        const arm = i % 2;
        angle = arm * Math.PI + t * Math.PI * 4.5 + (rng() - 0.5) * 0.25;
        spd = style.burstSpeed * (0.35 + t * 0.85);
        vz = style.upwardVel * (0.65 + t * 0.85);
        zOff = 0.2 + t * 0.85;
        break;
      }
      case 'ember-eruption': {
        // Heavy core detonation + high rising molten embers
        if (!isOuterWave) {
          spd *= 0.55;
          vz = style.upwardVel * (1.05 + rng() * 0.85);
          gravity = style.gravity * 0.45;
        } else {
          spd *= 1.18;
        }
        break;
      }
      case 'feather-scatter': {
        // Wide fluttering fan that hangs in the air slowly
        angle = t * Math.PI * 2 + Math.sin(i * 1.9) * 0.4;
        spd = style.burstSpeed * (0.45 + rng() * 0.85);
        vz = style.upwardVel * (0.7 + rng() * 0.95);
        zOff = 0.35 + rng() * 0.7;
        drag = style.drag * (0.9 + rng() * 0.4);
        break;
      }
      case 'ice-shatter': {
        // 6-pointed crystalline snowflake fracture jets + fast glinting micro-shards
        const ray = i % 6;
        angle = (ray / 6) * Math.PI * 2 + (rng() - 0.5) * 0.22;
        spd = style.burstSpeed * (0.45 + rng() * 0.95);
        vz = style.upwardVel * (0.4 + rng() * 0.9);
        break;
      }
      case 'spectral-dissolve': {
        // Gentle buoyant wisps rising off the body silhouette
        spd = style.burstSpeed * (0.25 + rng() * 0.7);
        vz = style.upwardVel * (0.55 + rng() * 0.85);
        zOff = 0.15 + rng() * 0.95;
        spawnOffR = 0.12 + rng() * 0.42;
        break;
      }
      case 'bone-collapse': {
        // Heavy tumbling bones arcing high then dropping sharply onto the ground
        spd = style.burstSpeed * (0.35 + rng() * 0.85);
        vz = style.upwardVel * (0.75 + rng() * 0.95);
        zOff = 0.4 + rng() * 0.9;
        break;
      }
      case 'water-geyser': {
        // Tall central fountain jet + low splashing perimeter ring
        if (!isOuterWave) {
          spd *= 0.42;
          vz = style.upwardVel * (1.2 + rng() * 0.75);
        } else {
          spd *= 1.12;
          vz = style.upwardVel * (0.45 + rng() * 0.55);
        }
        break;
      }
      case 'venom-burst': {
        // Pressurized mist cloud + stinging radial droplets
        if (!isOuterWave) {
          spd *= 0.48;
          vz = style.upwardVel * (0.5 + rng() * 0.6);
          gravity = style.gravity * 0.35;
        } else {
          spd *= 1.15;
        }
        break;
      }
      case 'divine-radiance': {
        // 8-ray sacred mandala starburst + ascending golden sparks
        const spoke = i % 8;
        angle = (spoke / 8) * Math.PI * 2 + (rng() - 0.5) * 0.16;
        spd = style.burstSpeed * (isOuterWave ? 0.85 + rng() * 0.45 : 0.3 + rng() * 0.45);
        vz = style.upwardVel * (isOuterWave ? 0.45 + rng() * 0.45 : 1.05 + rng() * 0.7);
        if (!isOuterWave) gravity = style.gravity * 0.3;
        break;
      }
    }

    const rgb = pickColor(i);
    const ch = style.glyphs[i % style.glyphs.length];
    const life = minLife + rng() * lifeSpan;

    out.push({
      x: x + Math.cos(angle) * spawnOffR,
      y: y + Math.sin(angle) * spawnOffR,
      z: baseZ + zOff,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      vz,
      gravity,
      drag,
      life,
      charCode: ch,
      r: rgb[0],
      g: rgb[1],
      b: rgb[2],
    });
  }

  return out;
}

const MAX_GROUND_DECALS = 260;
const MAX_WALL_DECALS = 180;
const MAX_BURST_RINGS = 24;

function tileKey(tx: number, ty: number): number {
  return ((tx & 0xffff) << 16) | (ty & 0xffff);
}

function isSplatterWallTile(tile: TileType): boolean {
  return tile === TileType.ShrineWall || tile === TileType.RockWall;
}

function isGroundSplatterAllowed(tile: TileType): boolean {
  return tile !== TileType.Water && tile !== TileType.LavaRift && !isSplatterWallTile(tile);
}

function hash2D(a: number, b: number, seed: number): number {
  let h = (Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Spatial-hashed ASCII surface decal manager for ground blood splatters,
 * wall blood splatters with slow vertical drips, and active enemy death burst rings.
 * Decals darken and fade slowly over 30–48 seconds to leave a persistent battle-worn trail.
 */
export class BattleDecalSystem {
  public readonly groundDecals: GroundBloodDecal[] = [];
  public readonly wallDecals: WallBloodDecal[] = [];
  public readonly burstRings: DeathBurstRing[] = [];

  private readonly groundByTile = new Map<number, GroundBloodDecal[]>();
  private readonly wallByTile = new Map<number, WallBloodDecal[]>();

  public clear(): void {
    this.groundDecals.length = 0;
    this.wallDecals.length = 0;
    this.burstRings.length = 0;
    this.groundByTile.clear();
    this.wallByTile.clear();
  }

  public addBurstRing(
    x: number,
    y: number,
    z: number,
    archetype: EnemyArchetype
  ): void {
    const style = ARCHETYPE_DEATH_STYLES[archetype];
    if (this.burstRings.length >= MAX_BURST_RINGS) {
      const oldest = this.burstRings.shift()!;
      oldest.x = x;
      oldest.y = y;
      oldest.z = z;
      oldest.age = 0;
      oldest.maxAge = 0.48;
      oldest.maxRadius = style.ringRadius;
      oldest.primaryRgb = style.primaryRgb;
      oldest.accentRgb = style.accentRgb;
      oldest.pattern = style.pattern;
      this.burstRings.push(oldest);
      return;
    }
    this.burstRings.push({
      x,
      y,
      z,
      age: 0,
      maxAge: 0.48,
      maxRadius: style.ringRadius,
      primaryRgb: style.primaryRgb,
      accentRgb: style.accentRgb,
      pattern: style.pattern,
    });
  }

  public addGroundDecal(decal: GroundBloodDecal): void {
    if (this.groundDecals.length >= MAX_GROUND_DECALS) {
      const evicted = this.groundDecals.shift();
      if (evicted) this.unindexGroundDecal(evicted);
    }
    this.groundDecals.push(decal);
    this.indexGroundDecal(decal);
  }

  public addWallDecal(decal: WallBloodDecal): void {
    if (this.wallDecals.length >= MAX_WALL_DECALS) {
      const evicted = this.wallDecals.shift();
      if (evicted) this.unindexWallDecal(evicted);
    }
    this.wallDecals.push(decal);
    this.indexWallDecal(decal);
  }

  private indexGroundDecal(decal: GroundBloodDecal): void {
    const pad = decal.radius * 1.25;
    const minTx = Math.floor(decal.x - pad);
    const maxTx = Math.floor(decal.x + pad);
    const minTy = Math.floor(decal.y - pad);
    const maxTy = Math.floor(decal.y + pad);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const key = tileKey(tx, ty);
        let list = this.groundByTile.get(key);
        if (!list) {
          list = [];
          this.groundByTile.set(key, list);
        }
        list.push(decal);
      }
    }
  }

  private unindexGroundDecal(decal: GroundBloodDecal): void {
    const pad = decal.radius * 1.25;
    const minTx = Math.floor(decal.x - pad);
    const maxTx = Math.floor(decal.x + pad);
    const minTy = Math.floor(decal.y - pad);
    const maxTy = Math.floor(decal.y + pad);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const key = tileKey(tx, ty);
        const list = this.groundByTile.get(key);
        if (!list) continue;
        const idx = list.indexOf(decal);
        if (idx !== -1) {
          const last = list.length - 1;
          if (idx !== last) list[idx] = list[last];
          list.pop();
          if (list.length === 0) {
            this.groundByTile.delete(key);
          }
        }
      }
    }
  }

  private indexWallDecal(decal: WallBloodDecal): void {
    const key = tileKey(decal.tileX, decal.tileY);
    let list = this.wallByTile.get(key);
    if (!list) {
      list = [];
      this.wallByTile.set(key, list);
    }
    list.push(decal);
  }

  private unindexWallDecal(decal: WallBloodDecal): void {
    const key = tileKey(decal.tileX, decal.tileY);
    const list = this.wallByTile.get(key);
    if (!list) return;
    const idx = list.indexOf(decal);
    if (idx !== -1) {
      const last = list.length - 1;
      if (idx !== last) list[idx] = list[last];
      list.pop();
      if (list.length === 0) {
        this.wallByTile.delete(key);
      }
    }
  }

  /**
   * Spawns organic ASCII blood splatters onto nearby walkable ground tiles AND
   * adjacent/impact-direction solid wall surfaces when an enemy or the player takes damage.
   */
  public spawnDamageSplatter(
    worldX: number,
    worldY: number,
    dirX: number,
    dirY: number,
    severity: 'light' | 'heavy' | 'kill',
    getTile: (tx: number, ty: number) => TileType,
    bloodRgb: RgbTuple = PLAYER_BLOOD_RGB,
    rng: () => number = Math.random
  ): void {
    const len = Math.hypot(dirX, dirY);
    const nx = len > 0.001 ? dirX / len : Math.cos(rng() * Math.PI * 2);
    const ny = len > 0.001 ? dirY / len : Math.sin(rng() * Math.PI * 2);

    // 1. Ground blood pools & directional spray droplets
    const groundCount = severity === 'kill' ? 4 : severity === 'heavy' ? 3 : 2;
    for (let i = 0; i < groundCount; i++) {
      const dist = i === 0 ? rng() * 0.28 : 0.25 + rng() * (severity === 'kill' ? 1.15 : 0.78);
      const spread = (rng() - 0.5) * (severity === 'kill' ? Math.PI * 1.8 : 1.2);
      const baseAngle = Math.atan2(ny, nx) + spread;
      const gx = worldX + Math.cos(baseAngle) * dist;
      const gy = worldY + Math.sin(baseAngle) * dist;
      const tile = getTile(Math.floor(gx), Math.floor(gy));
      if (!isGroundSplatterAllowed(tile)) continue;

      const radius =
        severity === 'kill'
          ? 0.42 + rng() * 0.42
          : severity === 'heavy'
            ? 0.34 + rng() * 0.32
            : 0.26 + rng() * 0.24;
      const maxAge =
        severity === 'kill'
          ? 38 + rng() * 14
          : severity === 'heavy'
            ? 32 + rng() * 12
            : 26 + rng() * 10;

      this.addGroundDecal({
        x: gx,
        y: gy,
        radius,
        age: 0,
        maxAge,
        seed: (Math.floor(rng() * 0x7fffffff) ^ (i * 2654435761)) >>> 0,
        r: bloodRgb[0],
        g: bloodRgb[1],
        b: bloodRgb[2],
        intensity: severity === 'kill' ? 1.0 : severity === 'heavy' ? 0.92 : 0.8,
      });
    }

    // 2. Project blood splatters onto nearby solid walls along knockback rays & adjacent faces
    const rayAngles: number[] = [];
    const baseAngle = Math.atan2(ny, nx);
    rayAngles.push(baseAngle);
    rayAngles.push(baseAngle + 0.42);
    rayAngles.push(baseAngle - 0.42);
    if (severity === 'kill' || severity === 'heavy') {
      rayAngles.push(baseAngle + 1.15, baseAngle - 1.15, baseAngle + Math.PI);
    }

    const maxWallDist = severity === 'kill' ? 3.2 : severity === 'heavy' ? 2.6 : 2.1;
    const hitWallKeys = new Set<number>();

    for (let r = 0; r < rayAngles.length; r++) {
      const rx = Math.cos(rayAngles[r]);
      const ry = Math.sin(rayAngles[r]);
      let prevTx = Math.floor(worldX);
      let prevTy = Math.floor(worldY);
      const stepSize = 0.22;
      const maxSteps = Math.ceil(maxWallDist / stepSize);

      for (let s = 1; s <= maxSteps; s++) {
        const sx = worldX + rx * s * stepSize;
        const sy = worldY + ry * s * stepSize;
        const tx = Math.floor(sx);
        const ty = Math.floor(sy);
        if (isSplatterWallTile(getTile(tx, ty))) {
          const wk = tileKey(tx, ty);
          if (!hitWallKeys.has(wk)) {
            hitWallKeys.add(wk);
            const dxTile = tx - prevTx;
            const dyTile = ty - prevTy;
            const side: 0 | 1 | 2 =
              dxTile !== 0 && dyTile === 0 ? 0 : dyTile !== 0 && dxTile === 0 ? 1 : 2;
            const uCenter =
              side === 0
                ? Math.max(0.14, Math.min(0.86, sy - Math.floor(sy)))
                : Math.max(0.14, Math.min(0.86, sx - Math.floor(sx)));
            const vCenter = 0.42 + rng() * 0.34;
            const radiusU =
              severity === 'kill' ? 0.24 + rng() * 0.16 : 0.16 + rng() * 0.13;
            const radiusV =
              severity === 'kill' ? 0.22 + rng() * 0.14 : 0.15 + rng() * 0.12;
            this.addWallDecal({
              tileX: tx,
              tileY: ty,
              side,
              uCenter,
              vCenter,
              radiusU,
              radiusV,
              dripSpeed: 0.018 + rng() * 0.022,
              age: 0,
              maxAge: severity === 'kill' ? 42 + rng() * 14 : 30 + rng() * 12,
              seed: (Math.floor(rng() * 0x7fffffff) ^ (r * 1597334677)) >>> 0,
              r: bloodRgb[0],
              g: bloodRgb[1],
              b: bloodRgb[2],
              intensity: severity === 'kill' ? 1.0 : severity === 'heavy' ? 0.9 : 0.78,
            });
          }
          break;
        }
        prevTx = tx;
        prevTy = ty;
      }
    }

    // Also splash immediately adjacent cardinal walls within close quarters (< 1.45 tiles)
    const cx = Math.floor(worldX);
    const cy = Math.floor(worldY);
    const cardinals: readonly [number, number, 0 | 1][] = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 1],
      [0, -1, 1],
    ];
    for (let i = 0; i < cardinals.length; i++) {
      const [ox, oy, side] = cardinals[i];
      const wx = cx + ox;
      const wy = cy + oy;
      if (!isSplatterWallTile(getTile(wx, wy))) continue;
      const wk = tileKey(wx, wy);
      if (hitWallKeys.has(wk)) continue;
      const dist = Math.hypot(wx + 0.5 - worldX, wy + 0.5 - worldY);
      if (dist <= 1.45) {
        hitWallKeys.add(wk);
        const uCenter = side === 0 ? worldY - Math.floor(worldY) : worldX - Math.floor(worldX);
        this.addWallDecal({
          tileX: wx,
          tileY: wy,
          side: 2,
          uCenter: Math.max(0.15, Math.min(0.85, uCenter)),
          vCenter: 0.46 + rng() * 0.28,
          radiusU: severity === 'kill' ? 0.24 : 0.17,
          radiusV: severity === 'kill' ? 0.22 : 0.16,
          dripSpeed: 0.02 + rng() * 0.018,
          age: 0,
          maxAge: severity === 'kill' ? 42 : 32,
          seed: (Math.floor(rng() * 0x7fffffff) ^ (i * 2246822519)) >>> 0,
          r: bloodRgb[0],
          g: bloodRgb[1],
          b: bloodRgb[2],
          intensity: severity === 'kill' ? 0.96 : 0.82,
        });
      }
    }
  }

  public step(dt: number): void {
    for (let i = this.groundDecals.length - 1; i >= 0; i--) {
      const d = this.groundDecals[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        this.unindexGroundDecal(d);
        const last = this.groundDecals.length - 1;
        if (i !== last) this.groundDecals[i] = this.groundDecals[last];
        this.groundDecals.pop();
      }
    }

    for (let i = this.wallDecals.length - 1; i >= 0; i--) {
      const d = this.wallDecals[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        this.unindexWallDecal(d);
        const last = this.wallDecals.length - 1;
        if (i !== last) this.wallDecals[i] = this.wallDecals[last];
        this.wallDecals.pop();
      }
    }

    for (let i = this.burstRings.length - 1; i >= 0; i--) {
      const ring = this.burstRings[i];
      ring.age += dt;
      if (ring.age >= ring.maxAge) {
        const last = this.burstRings.length - 1;
        if (i !== last) this.burstRings[i] = this.burstRings[last];
        this.burstRings.pop();
      }
    }
  }

  public hasGroundDecalsOnTile(tx: number, ty: number): boolean {
    const list = this.groundByTile.get(tileKey(tx, ty));
    return list !== undefined && list.length > 0;
  }

  public hasWallDecalsOnTile(tx: number, ty: number): boolean {
    const list = this.wallByTile.get(tileKey(tx, ty));
    return list !== undefined && list.length > 0;
  }

  /**
   * Samples ASCII blood splatter on ground at integer tile (tx, ty) and fractional offset (fx, fy) in [0, 1).
   * Returns null quickly when no splatter covers this sub-cell.
   */
  public sampleGroundDecal(
    tx: number,
    ty: number,
    fx: number,
    fy: number
  ): BloodSampleResult | null {
    const list = this.groundByTile.get(tileKey(tx, ty));
    if (!list || list.length === 0) return null;

    const wx = tx + fx;
    const wy = ty + fy;
    let bestCoverage = 0;
    let bestDecal: GroundBloodDecal | null = null;
    let bestFreshness = 0;

    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const dx = wx - d.x;
      const dy = wy - d.y;
      const distSq = dx * dx + dy * dy;
      const maxR = d.radius * 1.22;
      if (distSq > maxR * maxR) continue;

      const dist = Math.sqrt(distSq);
      const angle = Math.atan2(dy, dx);
      // Organic irregular splatter outline (3 asymmetric lobes from seed)
      const lobe =
        1.0 +
        0.22 * Math.sin(angle * 3 + (d.seed & 15)) +
        0.14 * Math.cos(angle * 5 - ((d.seed >>> 4) & 15));
      const normDist = dist / Math.max(0.05, d.radius * lobe);

      let localCov = 0;
      if (normDist < 0.96) {
        localCov = (1 - normDist * 0.72) * d.intensity;
      } else if (normDist < 1.24) {
        // Satellite splatter droplets around the main pool
        const subH = hash2D(Math.floor(wx * 8), Math.floor(wy * 8), d.seed) % 100;
        if (subH < 32) {
          localCov = 0.42 * d.intensity;
        }
      }

      if (localCov <= 0) continue;
      const ageFrac = Math.min(1, d.age / Math.max(0.01, d.maxAge));
      // Smooth non-linear fade: stays visible as a drying battle-worn stain, then dissolves cleanly
      const freshness = Math.pow(1 - ageFrac, 1.35);
      const weighted = localCov * freshness;
      if (weighted > bestCoverage) {
        bestCoverage = weighted;
        bestDecal = d;
        bestFreshness = freshness;
      }
    }

    if (!bestDecal || bestCoverage < 0.06) return null;

    // Fresh blood is bright crimson; drying battle-worn blood darkens to deep rust-burgundy
    const dryScale = 0.42 + bestFreshness * 0.58;
    const r = Math.min(255, bestDecal.r * dryScale + (bestFreshness > 0.7 ? 24 : 0));
    const g = Math.min(255, bestDecal.g * (0.34 + bestFreshness * 0.66));
    const b = Math.min(255, bestDecal.b * (0.38 + bestFreshness * 0.62));
    const bgR = r * 0.36;
    const bgG = g * 0.24;
    const bgB = b * 0.26;

    const h = hash2D(Math.floor(wx * 10), Math.floor(wy * 10), bestDecal.seed) % 4;
    let ch = 46; // '.'
    if (bestCoverage > 0.68) {
      ch = h === 0 ? 64 : h === 1 ? 35 : h === 2 ? 37 : 42; // '@' '#' '%' '*'
    } else if (bestCoverage > 0.42) {
      ch = h === 0 ? 42 : h === 1 ? 37 : h === 2 ? 59 : 58; // '*' '%' ';' ':'
    } else if (bestCoverage > 0.2) {
      ch = h === 0 ? 58 : h === 1 ? 59 : h === 2 ? 44 : 46; // ':' ';' ',' '.'
    } else {
      ch = h % 2 === 0 ? 46 : 39; // '.' '''
    }

    return {
      ch,
      r,
      g,
      b,
      bgR,
      bgG,
      bgB,
      alpha: Math.min(0.95, bestCoverage * 1.18),
      bold: bestCoverage > 0.55 ? 1 : 0,
    };
  }

  /**
   * Samples ASCII blood splatter & vertical gravity drips on a solid wall tile at UV (u, v) in [0, 1].
   */
  public sampleWallDecal(
    tileX: number,
    tileY: number,
    u: number,
    v: number,
    side: 0 | 1
  ): BloodSampleResult | null {
    const list = this.wallByTile.get(tileKey(tileX, tileY));
    if (!list || list.length === 0) return null;

    let bestCoverage = 0;
    let bestDecal: WallBloodDecal | null = null;
    let bestFreshness = 0;
    let isDripStreak = false;

    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      if (d.side !== 2 && d.side !== side) continue;

      const du = (u - d.uCenter) / Math.max(0.05, d.radiusU);
      const dv = (v - d.vCenter) / Math.max(0.05, d.radiusV);
      const radialDist = Math.hypot(du, dv);
      const angle = Math.atan2(dv, du);
      const lobe = 1.0 + 0.24 * Math.sin(angle * 3 + (d.seed & 15));

      let localCov = 0;
      let dripHere = false;

      if (radialDist < 0.98 * lobe) {
        localCov = (1 - (radialDist / (1.05 * lobe)) * 0.68) * d.intensity;
      } else if (radialDist < 1.35 * lobe) {
        const subH = hash2D(Math.floor(u * 14), Math.floor(v * 14), d.seed) % 100;
        if (subH < 28) {
          localCov = 0.44 * d.intensity;
        }
      }

      // Gravity blood drip streak trailing downward beneath the splatter core
      if (localCov <= 0.15 && v > d.vCenter && Math.abs(u - d.uCenter) < d.radiusU * 0.82) {
        const dripLen = Math.min(0.32, d.radiusV * 0.85 + d.age * d.dripSpeed);
        const distDown = v - d.vCenter;
        if (distDown <= dripLen) {
          const dripColHash = hash2D(Math.floor(u * 16), 7, d.seed) % 100;
          if (dripColHash < 34) {
            const dripTaper = 1 - distDown / Math.max(0.05, dripLen);
            const dripCov = (0.34 + dripTaper * 0.42) * d.intensity;
            if (dripCov > localCov) {
              localCov = dripCov;
              dripHere = true;
            }
          }
        }
      }

      if (localCov <= 0) continue;
      const ageFrac = Math.min(1, d.age / Math.max(0.01, d.maxAge));
      const freshness = Math.pow(1 - ageFrac, 1.3);
      const weighted = localCov * freshness;
      if (weighted > bestCoverage) {
        bestCoverage = weighted;
        bestDecal = d;
        bestFreshness = freshness;
        isDripStreak = dripHere;
      }
    }

    if (!bestDecal || bestCoverage < 0.06) return null;

    const dryScale = 0.44 + bestFreshness * 0.56;
    const r = Math.min(255, bestDecal.r * dryScale + (bestFreshness > 0.7 ? 26 : 0));
    const g = Math.min(255, bestDecal.g * (0.32 + bestFreshness * 0.68));
    const b = Math.min(255, bestDecal.b * (0.36 + bestFreshness * 0.64));
    const bgR = r * 0.34;
    const bgG = g * 0.22;
    const bgB = b * 0.24;

    const h = hash2D(Math.floor(u * 18), Math.floor(v * 18), bestDecal.seed) % 4;
    let ch = 46;
    if (isDripStreak) {
      ch = bestCoverage > 0.42 ? 124 : h % 2 === 0 ? 58 : 59; // '|' ':' ';'
    } else if (bestCoverage > 0.66) {
      ch = h === 0 ? 64 : h === 1 ? 35 : h === 2 ? 37 : 42; // '@' '#' '%' '*'
    } else if (bestCoverage > 0.38) {
      ch = h === 0 ? 42 : h === 1 ? 37 : h === 2 ? 59 : 58;
    } else {
      ch = h % 2 === 0 ? 58 : 46;
    }

    return {
      ch,
      r,
      g,
      b,
      bgR,
      bgG,
      bgB,
      alpha: Math.min(0.95, bestCoverage * 1.2),
      bold: bestCoverage > 0.52 ? 1 : 0,
    };
  }
}
