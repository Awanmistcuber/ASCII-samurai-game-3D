import { RealmVisualTheme } from './realms';
import { TileType } from './types';

export interface WallTexelSample {
  ch: number;
  r: number;
  g: number;
  b: number;
  bgR: number;
  bgG: number;
  bgB: number;
  bold: number;
}

/**
 * Realm-themed procedural 3D architectural wall textures in dense micro-ASCII:
 * - edo / frost / shadow: Traditional Edo Shikkui castle plaster, vermilion eaves & stone ishigaki
 * - haunted: Weathered ghost-shrine timber, torn spectral shoji screens & glowing paper ofuda seals
 * - ruins: Crumbled broken fortress stone with jagged fractures, creeping moss & weathered brick
 * - sea / wreck: Heavy oak warship hull timbers, iron rivets, rope rigging & brass cannon portholes
 * - india-temple / india-divine: Carved golden sandstone Mandir gopuram arches, ornate lotus friezes,
 *   marigold garlands & saffron-gold temple reliefs
 * - celestial: Ivory-and-gold heavenly cloud sanctuary pillars with radiant trim
 */
export function sampleThemedWallTexture(
  tile: TileType,
  u: number,
  v: number,
  side: 0 | 1,
  theme: RealmVisualTheme = 'edo',
  tSec = 0
): WallTexelSample {
  const shade = side === 1 ? 0.78 : 1.0;

  // Interactive Kuroi Shadow Labyrinth walls (Stone, Sliding Gate, Phantom Illusion)
  if (tile === TileType.MazeWall) {
    const brickRow = Math.floor(v * 6);
    const uShift = (u + (brickRow & 1) * 0.5) % 1;
    const mortar = v < 0.06 || v > 0.94 || (v * 6) % 1 < 0.14 || (uShift * 4) % 1 < 0.10;
    const runeBand = v > 0.44 && v < 0.56 && Math.abs(u - 0.5) < 0.34 && (Math.floor(u * 14) % 2 === 0);
    const capTrim = v < 0.10 || v > 0.90;
    return {
      ch: runeBand ? 61 : mortar ? 45 : capTrim ? 35 : 88, // '=' '-' '#' 'X'
      r: (runeBand ? 148 : mortar ? 52 : capTrim ? 132 : 98) * shade,
      g: (runeBand ? 124 : mortar ? 46 : capTrim ? 114 : 88) * shade,
      b: (runeBand ? 198 : mortar ? 74 : capTrim ? 168 : 138) * shade,
      bgR: (mortar ? 16 : 28) * shade,
      bgG: (mortar ? 14 : 24) * shade,
      bgB: (mortar ? 28 : 48) * shade,
      bold: runeBand || capTrim ? 1 : 0,
    };
  }
  if (tile === TileType.MazeShiftWall) {
    // Heavy interactive sliding iron-and-bronze gate with glowing amber chevron
    const pulse = Math.sin(tSec * 4.2) * 0.5 + 0.5;
    const bar = Math.floor(u * 7) % 2 === 0;
    const rail = v < 0.14 || v > 0.86 || Math.abs(v - 0.5) < 0.09;
    const chevron = Math.abs(Math.abs(u - 0.5) - Math.abs(v - 0.5) * 0.7) < 0.06;
    if (chevron) {
      return {
        ch: 64, // '@'
        r: (220 + pulse * 35) * shade,
        g: (146 + pulse * 52) * shade,
        b: 38 * shade,
        bgR: 54 * shade,
        bgG: 32 * shade,
        bgB: 16 * shade,
        bold: 1,
      };
    }
    return {
      ch: rail ? 61 : bar ? 124 : 58, // '=' '|' ':'
      r: (rail ? 228 : bar ? 186 : 74) * shade,
      g: (rail ? 168 : bar ? 132 : 62) * shade,
      b: (rail ? 72 : bar ? 58 : 48) * shade,
      bgR: (rail ? 46 : 22) * shade,
      bgG: (rail ? 32 : 18) * shade,
      bgB: (rail ? 18 : 24) * shade,
      bold: rail || bar ? 1 : 0,
    };
  }
  if (tile === TileType.MazeIllusionWall) {
    // Nearly identical to MazeWall — subtle shimmering violet-cyan hairline gives observant players a clue!
    const brickRow = Math.floor(v * 6);
    const uShift = (u + (brickRow & 1) * 0.5) % 1;
    const mortar = v < 0.06 || v > 0.94 || (v * 6) % 1 < 0.14 || (uShift * 4) % 1 < 0.10;
    const shimmer = Math.sin(tSec * 5.2 + u * 12 + v * 9) > 0.84 && Math.abs(u - 0.5) < 0.36;
    return {
      ch: shimmer ? 126 : mortar ? 45 : 88, // '~' '-' 'X'
      r: (shimmer ? 132 : mortar ? 56 : 104) * shade,
      g: (shimmer ? 216 : mortar ? 48 : 88) * shade,
      b: (shimmer ? 255 : mortar ? 82 : 148) * shade,
      bgR: (shimmer ? 22 : mortar ? 16 : 30) * shade,
      bgG: (shimmer ? 38 : mortar ? 14 : 24) * shade,
      bgB: (shimmer ? 62 : mortar ? 30 : 52) * shade,
      bold: shimmer ? 1 : 0,
    };
  }

  // Animated Cascading Waterfall Wall (Alpine & Colossal 10-Storey Sanctuary GiantWaterfall!)
  if (tile === TileType.Waterfall || tile === TileType.GiantWaterfall) {
    const isGiant = tile === TileType.GiantWaterfall;
    const freqV = isGiant ? 8.5 : 3.8;
    const speed = isGiant ? 4.2 : 2.6;
    const flowV = (v * freqV - tSec * speed + Math.sin(u * 14) * 0.25) % 1;
    const fWrap = flowV < 0 ? flowV + 1 : flowV;
    const streamRibbon = Math.sin(u * (isGiant ? 34 : 26) + Math.sin(v * (isGiant ? 14 : 8) - tSec * 4.5) * 0.9);
    const isTopCrest = v < (isGiant ? 0.08 : 0.12) + Math.sin(u * 18 + tSec * 3.2) * 0.025;
    const isPlungeMist = v > (isGiant ? 0.84 : 0.80) + Math.sin(u * 22 - tSec * 5.2) * 0.035;
    if (isTopCrest || isPlungeMist) {
      const foam = ((Math.floor(u * 20 + tSec * 9) + Math.floor(v * 18)) % 3) === 0;
      return {
        ch: isPlungeMist ? (foam ? 42 : 126) : foam ? 126 : 61, // '*' '~' '='
        r: (foam ? 252 : isGiant ? 210 : 216) * shade,
        g: (foam ? 255 : isGiant ? 252 : 244) * shade,
        b: 255 * shade,
        bgR: (isPlungeMist ? (isGiant ? 124 : 116) : 86) * shade,
        bgG: (isPlungeMist ? (isGiant ? 224 : 196) : isGiant ? 204 : 174) * shade,
        bgB: (isPlungeMist ? 242 : 228) * shade,
        bold: 1,
      };
    }
    const brightStreak = streamRibbon > 0.28 || fWrap < 0.26;
    const rockPeek = !isGiant && streamRibbon < -0.78 && fWrap > 0.55;
    if (rockPeek) {
      return {
        ch: 35,
        r: 76 * shade,
        g: 112 * shade,
        b: 142 * shade,
        bgR: 28 * shade,
        bgG: 52 * shade,
        bgB: 78 * shade,
        bold: 0,
      };
    }
    return {
      ch: brightStreak ? (fWrap < 0.14 ? 33 : 124) : 58, // '!' '|' ':'
      r: (brightStreak ? 236 : isGiant ? 104 : 118) * shade,
      g: (brightStreak ? 252 : isGiant ? 232 : 214) * shade,
      b: (brightStreak ? 255 : 250) * shade,
      bgR: (brightStreak ? 58 : isGiant ? 22 : 26) * shade,
      bgG: (brightStreak ? (isGiant ? 186 : 156) : isGiant ? 142 : 112) * shade,
      bgB: (brightStreak ? 228 : isGiant ? 196 : 178) * shade,
      bold: brightStreak ? 1 : 0,
    };
  }

  if (tile === TileType.ShrineWall) {
    // 1. INDIAN SACRED TEMPLE (Swarna Mandir & Kailash Dham)
    if (theme === 'india-temple' || theme === 'india-divine') {
      const isDivine = theme === 'india-divine';
      // Tiered sculpted golden Gopuram crown cornice (v < 0.16)
      if (v < 0.16) {
        const pinnacle = Math.abs(((u * 5) % 1) - 0.5) < 0.24 - v * 0.6;
        return {
          ch: pinnacle ? 94 : 61, // '^' golden kalash spires or '=' carved lintel
          r: (pinnacle ? 255 : 232) * shade,
          g: (pinnacle ? 218 : 162) * shade,
          b: (pinnacle ? 92 : 62) * shade,
          bgR: (isDivine ? 88 : 122) * shade,
          bgG: (isDivine ? 54 : 52) * shade,
          bgB: (isDivine ? 44 : 26) * shade,
          bold: 1,
        };
      }
      // Marigold garland & saffron vermilion carved frieze (0.16..0.24)
      if (v < 0.24) {
        const garlandDip = Math.sin(u * Math.PI * 3) * 0.03;
        const onGarland = Math.abs(v - (0.19 + garlandDip)) < 0.028;
        return {
          ch: onGarland ? 42 : 45, // '*' marigold blossom or '-' carved sandstone
          r: (onGarland ? 255 : 216) * shade,
          g: (onGarland ? 168 : 88) * shade,
          b: (onGarland ? 34 : 42) * shade,
          bgR: (isDivine ? 94 : 118) * shade,
          bgG: (isDivine ? 36 : 38) * shade,
          bgB: (isDivine ? 56 : 24) * shade,
          bold: onGarland ? 1 : 0,
        };
      }
      // Carved sacred sandstone pillars on left/right borders
      if (u < 0.13 || u > 0.87) {
        const flute = ((u * 24) | 0) % 2 === 0;
        const ring = Math.abs(v - 0.32) < 0.03 || Math.abs(v - 0.72) < 0.03;
        return {
          ch: ring ? 61 : flute ? 124 : 35,
          r: (ring ? 252 : isDivine ? 228 : 236) * shade,
          g: (ring ? 208 : isDivine ? 214 : 178) * shade,
          b: (ring ? 96 : isDivine ? 186 : 112) * shade,
          bgR: (isDivine ? 78 : 104) * shade,
          bgG: (isDivine ? 66 : 64) * shade,
          bgB: (isDivine ? 58 : 38) * shade,
          bold: ring ? 1 : 0,
        };
      }
      // Ornate scalloped Indian temple arch niche with glowing golden Diya lamp / Om emblem
      const nx = (u - 0.5) * 2.4;
      const ny = (v - 0.50) * 2.2;
      const archDist = Math.hypot(nx, ny * 0.85);
      if (u > 0.26 && u < 0.74 && v > 0.28 && v < 0.74 && archDist < 0.68) {
        // Golden glowing inner sanctum diya flame & sacred wheel motif
        const flameDist = Math.hypot((u - 0.5) * 3.5, (v - 0.56) * 3.0);
        if (flameDist < 0.36) {
          return {
            ch: flameDist < 0.16 ? 64 : 42, // '@' '*' radiant diya
            r: 255 * shade,
            g: (flameDist < 0.16 ? 244 : 196) * shade,
            b: (flameDist < 0.16 ? 168 : 68) * shade,
            bgR: 148 * shade,
            bgG: 72 * shade,
            bgB: 22 * shade,
            bold: 1,
          };
        }
        const archRim = archDist > 0.54;
        return {
          ch: archRim ? 35 : 58,
          r: (archRim ? 250 : isDivine ? 164 : 184) * shade,
          g: (archRim ? 198 : isDivine ? 124 : 108) * shade,
          b: (archRim ? 76 : isDivine ? 214 : 68) * shade,
          bgR: (isDivine ? 44 : 58) * shade,
          bgG: (isDivine ? 26 : 30) * shade,
          bgB: (isDivine ? 68 : 24) * shade,
          bold: archRim ? 1 : 0,
        };
      }
      // Stepped carved sandstone temple plinth base (v > 0.78)
      if (v > 0.78) {
        const lotusCarve = ((Math.floor(u * 12) + Math.floor(v * 14)) % 2) === 0;
        return {
          ch: lotusCarve ? 37 : 61,
          r: (isDivine ? 204 : 212) * shade,
          g: (isDivine ? 186 : 154) * shade,
          b: (isDivine ? 164 : 98) * shade,
          bgR: (isDivine ? 68 : 86) * shade,
          bgG: (isDivine ? 58 : 54) * shade,
          bgB: (isDivine ? 54 : 32) * shade,
          bold: 0,
        };
      }
      // Warm carved gold-tinted sandstone masonry panel
      const brick = Math.floor(v * 12) % 2 === 0;
      return {
        ch: brick ? 58 : 46,
        r: (isDivine ? 234 : 238) * shade,
        g: (isDivine ? 218 : 186) * shade,
        b: (isDivine ? 196 : 122) * shade,
        bgR: (isDivine ? 96 : 126) * shade,
        bgG: (isDivine ? 82 : 84) * shade,
        bgB: (isDivine ? 72 : 48) * shade,
        bold: 0,
      };
    }

    // 2. SEA & GHOST SHIPS (Seto Warships & Sunken Armada)
    if (theme === 'sea' || theme === 'wreck') {
      const isWreck = theme === 'wreck';
      // Upper ship rail & rope rigging trim
      if (v < 0.16) {
        const rope = ((Math.floor(u * 14) + Math.floor(v * 16)) % 3) === 0;
        return {
          ch: rope ? 47 : 61, // '/' rope or '=' wooden rail
          r: (rope ? 196 : 148) * shade,
          g: (rope ? 172 : 108) * shade,
          b: (rope ? 128 : 76) * shade,
          bgR: 48 * shade,
          bgG: 34 * shade,
          bgB: 24 * shade,
          bold: 1,
        };
      }
      // Circular brass cannon porthole in center of hull wall
      const pDist = Math.hypot((u - 0.5) * 2.4, (v - 0.5) * 2.4);
      if (pDist < 0.42) {
        const rim = pDist > 0.28;
        if (rim) {
          return {
            ch: 79, // 'O' brass porthole ring
            r: (isWreck ? 112 : 226) * shade,
            g: (isWreck ? 198 : 184) * shade,
            b: (isWreck ? 166 : 92) * shade,
            bgR: 64 * shade,
            bgG: 48 * shade,
            bgB: 24 * shade,
            bold: 1,
          };
        }
        return {
          ch: isWreck ? 42 : 35,
          r: (isWreck ? 82 : 44) * shade,
          g: (isWreck ? 232 : 52) * shade,
          b: (isWreck ? 198 : 66) * shade,
          bgR: 12 * shade,
          bgG: 16 * shade,
          bgB: 24 * shade,
          bold: isWreck ? 1 : 0,
        };
      }
      // Horizontal weathered dark oak hull planks with iron bolt rivets & splintered cracks
      const plankSeam = (v * 7) % 1 < 0.13;
      const crack = isWreck && Math.abs(Math.sin(u * 15 + v * 9)) > 0.91;
      if (crack) {
        return {
          ch: 92, // '\' splintered timber gap
          r: 42 * shade,
          g: 68 * shade,
          b: 76 * shade,
          bgR: 12 * shade,
          bgG: 20 * shade,
          bgB: 26 * shade,
          bold: 0,
        };
      }
      const rivet = !plankSeam && (u < 0.12 || u > 0.88) && ((v * 7) % 1 > 0.4 && (v * 7) % 1 < 0.62);
      return {
        ch: rivet ? 111 : plankSeam ? 45 : 61, // 'o' '-' '='
        r: (rivet ? 176 : plankSeam ? 64 : isWreck ? 104 : 142) * shade,
        g: (rivet ? 182 : plankSeam ? 46 : isWreck ? 98 : 98) * shade,
        b: (rivet ? 192 : plankSeam ? 34 : isWreck ? 92 : 66) * shade,
        bgR: (isWreck ? 38 : 58) * shade,
        bgG: (isWreck ? 36 : 38) * shade,
        bgB: (isWreck ? 38 : 26) * shade,
        bold: rivet ? 1 : 0,
      };
    }

    // 3. HAUNTED VILLAGE (Tattered Shoji, Cursed Talismans & Spectral Timber)
    if (theme === 'haunted') {
      if (v < 0.15) {
        return {
          ch: 94,
          r: 58 * shade,
          g: 82 * shade,
          b: 88 * shade,
          bgR: 18 * shade,
          bgG: 26 * shade,
          bgB: 30 * shade,
          bold: 1,
        };
      }
      // Glowing cursed Ofuda paper seal hanging on haunted wall
      if (u > 0.43 && u < 0.57 && v > 0.25 && v < 0.55) {
        const rune = ((Math.floor(v * 20)) % 2) === 0;
        return {
          ch: rune ? 43 : 124, // '+' '|'
          r: 124 * shade,
          g: 248 * shade,
          b: 204 * shade,
          bgR: 32 * shade,
          bgG: 72 * shade,
          bgB: 62 * shade,
          bold: 1,
        };
      }
      // Torn crooked wood slats & misty pale-green decayed plaster
      const tear = Math.sin(u * 13 + v * 17) > 0.78;
      if (tear) {
        return {
          ch: 47,
          r: 44 * shade,
          g: 64 * shade,
          b: 66 * shade,
          bgR: 14 * shade,
          bgG: 20 * shade,
          bgB: 24 * shade,
          bold: 0,
        };
      }
      const pillar = u < 0.11 || u > 0.89 || Math.abs(v - 0.74) < 0.04;
      return {
        ch: pillar ? 124 : 58,
        r: (pillar ? 76 : 138) * shade,
        g: (pillar ? 88 : 158) * shade,
        b: (pillar ? 82 : 148) * shade,
        bgR: (pillar ? 24 : 46) * shade,
        bgG: (pillar ? 30 : 58) * shade,
        bgB: (pillar ? 30 : 54) * shade,
        bold: pillar ? 1 : 0,
      };
    }

    // 4. ABANDONED / BROKEN RUINS (Cracked Crumbling Stone & Creeping Ivy Vines)
    if (theme === 'ruins') {
      const vine = Math.sin(u * 11 + v * 5) > 0.55 && v < 0.65 && (u < 0.28 || u > 0.72 || v < 0.24);
      if (vine) {
        return {
          ch: 38, // '&' ivy foliage
          r: 86 * shade,
          g: 158 * shade,
          b: 82 * shade,
          bgR: 28 * shade,
          bgG: 54 * shade,
          bgB: 28 * shade,
          bold: 0,
        };
      }
      // Jagged crumbling cracks & missing mortar
      const fracture = Math.abs(Math.sin(u * 9.5 + v * 14.0)) > 0.91 || (v < 0.14 && ((u * 8) | 0) % 2 === 0);
      if (fracture) {
        return {
          ch: 47,
          r: 48 * shade,
          g: 44 * shade,
          b: 42 * shade,
          bgR: 18 * shade,
          bgG: 16 * shade,
          bgB: 16 * shade,
          bold: 0,
        };
      }
      const brickRow = Math.floor(v * 9);
      const offsetU = (u * 3 + (brickRow % 2) * 0.5) % 1;
      const mortar = (v * 9) % 1 < 0.14 || offsetU < 0.08;
      return {
        ch: mortar ? 58 : brickRow % 2 === 0 ? 35 : 37,
        r: (mortar ? 74 : 158) * shade,
        g: (mortar ? 68 : 146) * shade,
        b: (mortar ? 60 : 128) * shade,
        bgR: (mortar ? 30 : 66) * shade,
        bgG: (mortar ? 28 : 60) * shade,
        bgB: (mortar ? 24 : 52) * shade,
        bold: 0,
      };
    }

    // 5. CELESTIAL TAKAMAGAHARA (Luminous Ivory & Imperial Gold Sanctuary Walls)
    if (theme === 'celestial') {
      if (v < 0.16 || Math.abs(v - 0.75) < 0.04) {
        return {
          ch: 61,
          r: 255 * shade,
          g: 224 * shade,
          b: 112 * shade,
          bgR: 122 * shade,
          bgG: 92 * shade,
          bgB: 32 * shade,
          bold: 1,
        };
      }
      if (u < 0.12 || u > 0.88) {
        return {
          ch: 124,
          r: 248 * shade,
          g: 214 * shade,
          b: 124 * shade,
          bgR: 108 * shade,
          bgG: 84 * shade,
          bgB: 38 * shade,
          bold: 1,
        };
      }
      const motif = Math.hypot((u - 0.5) * 2.5, (v - 0.45) * 2.5) < 0.36;
      return {
        ch: motif ? 42 : 58,
        r: (motif ? 255 : 244) * shade,
        g: (motif ? 236 : 238) * shade,
        b: (motif ? 158 : 226) * shade,
        bgR: (motif ? 128 : 146) * shade,
        bgG: (motif ? 104 : 140) * shade,
        bgB: (motif ? 44 : 132) * shade,
        bold: motif ? 1 : 0,
      };
    }

    // 6. CLASSIC EDO / FROST / SHADOW CASTLE SHIKKUI WALL
    if (v < 0.13) {
      const tileRib = ((u * 10) | 0) % 2 === 0;
      return {
        ch: tileRib ? 94 : 61,
        r: (tileRib ? 92 : 66) * shade,
        g: (tileRib ? 96 : 70) * shade,
        b: (tileRib ? 114 : 86) * shade,
        bgR: 28 * shade,
        bgG: 30 * shade,
        bgB: 38 * shade,
        bold: 1,
      };
    }
    if (v < 0.21) {
      const stud = Math.abs((u * 4) % 1 - 0.5) < 0.12 && v > 0.15 && v < 0.19;
      return {
        ch: stud ? 42 : 61,
        r: (stud ? 245 : 212) * shade,
        g: (stud ? 202 : 64) * shade,
        b: (stud ? 102 : 56) * shade,
        bgR: 92 * shade,
        bgG: 22 * shade,
        bgB: 20 * shade,
        bold: 1,
      };
    }
    if (v > 0.76) {
      const brickRow = Math.floor((v - 0.76) * 16);
      const offsetU = (u * 3 + (brickRow % 2) * 0.5) % 1;
      const mortarV = ((v - 0.76) * 16) % 1 < 0.16;
      const mortarU = offsetU < 0.09;
      if (mortarU || mortarV) {
        return {
          ch: 58,
          r: 68 * shade,
          g: 66 * shade,
          b: 72 * shade,
          bgR: 26 * shade,
          bgG: 25 * shade,
          bgB: 29 * shade,
          bold: 0,
        };
      }
      const grain = (Math.floor(u * 18) + brickRow * 7) % 3 === 0 ? 35 : 37;
      return {
        ch: grain,
        r: 146 * shade,
        g: 140 * shade,
        b: 136 * shade,
        bgR: 62 * shade,
        bgG: 59 * shade,
        bgB: 58 * shade,
        bold: 0,
      };
    }
    if (u < 0.11 || u > 0.89 || (v > 0.71 && v <= 0.76)) {
      return {
        ch: 124,
        r: 108 * shade,
        g: 74 * shade,
        b: 54 * shade,
        bgR: 44 * shade,
        bgG: 28 * shade,
        bgB: 21 * shade,
        bold: 1,
      };
    }
    if (u > 0.30 && u < 0.70 && v > 0.31 && v < 0.57) {
      const barX = ((u - 0.30) * 16) % 1 < 0.24;
      const barY = ((v - 0.31) * 8) % 1 < 0.22;
      if (barX || barY) {
        return {
          ch: barX && barY ? 43 : barX ? 124 : 45,
          r: 128 * shade,
          g: 84 * shade,
          b: 58 * shade,
          bgR: 48 * shade,
          bgG: 31 * shade,
          bgB: 22 * shade,
          bold: 0,
        };
      }
      return {
        ch: 58,
        r: 238 * shade,
        g: 196 * shade,
        b: 132 * shade,
        bgR: 124 * shade,
        bgG: 86 * shade,
        bgB: 48 * shade,
        bold: 0,
      };
    }
    const speck = (Math.floor(u * 20) * 13 + Math.floor(v * 20) * 7) % 11 === 0;
    return {
      ch: speck ? 46 : 58,
      r: (speck ? 196 : 226) * shade,
      g: (speck ? 188 : 216) * shade,
      b: (speck ? 174 : 198) * shade,
      bgR: 132 * shade,
      bgG: 124 * shade,
      bgB: 112 * shade,
      bold: 0,
    };
  }

  // RockWall: Realm-specific cliff / iceberg / sandstone cliff / sea reef rock
  const strata = Math.sin(v * 18 + Math.sin(u * 9) * 1.4);
  const mossTop = v < 0.16 + Math.sin(u * 12) * 0.05;
  if (theme === 'india-temple' || theme === 'india-divine') {
    const ridge = strata > 0.3;
    return {
      ch: ridge ? 35 : 37,
      r: (ridge ? 204 : 172) * shade,
      g: (ridge ? 148 : 118) * shade,
      b: (ridge ? 92 : 76) * shade,
      bgR: (ridge ? 88 : 66) * shade,
      bgG: (ridge ? 58 : 44) * shade,
      bgB: (ridge ? 34 : 28) * shade,
      bold: ridge ? 1 : 0,
    };
  }
  if (theme === 'alpine') {
    // High-altitude snow-covered Himalayan mountain cliff: deep snowpack cornice + snow-draped glacier crags
    const snowCornice = v < 0.36 + Math.sin(u * 10) * 0.07;
    if (snowCornice) {
      const sparkle = ((Math.floor(u * 22) + Math.floor(v * 16)) % 5) === 0;
      return {
        ch: sparkle ? 42 : v < 0.12 ? 94 : 126, // '*' '^' '~'
        r: (sparkle ? 252 : 234) * shade,
        g: (sparkle ? 255 : 244) * shade,
        b: 255 * shade,
        bgR: 146 * shade,
        bgG: 174 * shade,
        bgB: 204 * shade,
        bold: sparkle ? 1 : 0,
      };
    }
    const snowLedge = strata > 0.18;
    return {
      ch: snowLedge ? 47 : 35,
      r: (snowLedge ? 218 : 138) * shade,
      g: (snowLedge ? 236 : 168) * shade,
      b: (snowLedge ? 252 : 202) * shade,
      bgR: (snowLedge ? 104 : 58) * shade,
      bgG: (snowLedge ? 134 : 78) * shade,
      bgB: (snowLedge ? 168 : 108) * shade,
      bold: snowLedge ? 1 : 0,
    };
  }
  if (theme === 'fuji') {
    // Dark volcanic Mount Fuji basalt rock with gleaming snow-draped crest
    const snowDrift = v < 0.28 + Math.sin(u * 11) * 0.06;
    if (snowDrift) {
      return {
        ch: v < 0.10 ? 94 : 126,
        r: 244 * shade,
        g: 250 * shade,
        b: 255 * shade,
        bgR: 158 * shade,
        bgG: 184 * shade,
        bgB: 214 * shade,
        bold: 1,
      };
    }
    const ridge = strata > 0.2;
    return {
      ch: ridge ? 35 : 58,
      r: (ridge ? 128 : 94) * shade,
      g: (ridge ? 116 : 86) * shade,
      b: (ridge ? 124 : 96) * shade,
      bgR: 46 * shade,
      bgG: 42 * shade,
      bgB: 50 * shade,
      bold: ridge ? 1 : 0,
    };
  }
  if (theme === 'canyon') {
    // Stratified Bryce/Grand Canyon terracotta, crimson, ochre, and cream-peach sandstone cliffs
    const band = Math.floor((v * 9.5 + Math.sin(u * 8.0) * 0.45)) % 4;
    const sunlitCap = v < 0.14 + Math.sin(u * 10) * 0.03;
    if (sunlitCap) {
      return {
        ch: 61, // '=' sunlit rim cap
        r: 252 * shade,
        g: 178 * shade,
        b: 112 * shade,
        bgR: 162 * shade,
        bgG: 86 * shade,
        bgB: 48 * shade,
        bold: 1,
      };
    }
    const rBand = band === 0 ? 228 : band === 1 ? 186 : band === 2 ? 238 : 154;
    const gBand = band === 0 ? 114 : band === 1 ? 74 : band === 2 ? 156 : 58;
    const bBand = band === 0 ? 64 : band === 1 ? 52 : band === 2 ? 96 : 48;
    const flute = Math.sin(u * 26.0) > 0.35;
    return {
      ch: flute ? 124 : strata > 0.25 ? 61 : 35, // '|' '=' '#'
      r: rBand * shade,
      g: gBand * shade,
      b: bBand * shade,
      bgR: rBand * 0.46 * shade,
      bgG: gBand * 0.44 * shade,
      bgB: bBand * 0.46 * shade,
      bold: band === 2 || flute ? 1 : 0,
    };
  }
  if (theme === 'sanctuary') {
    // Lush emerald moss-draped limestone sanctuary cliffs with hanging floral vines!
    const vine = Math.sin(u * 22.0 + Math.sin(v * 6.0) * 0.7) > 0.45 && v < 0.75;
    const mossCap = v < 0.18 + Math.sin(u * 12) * 0.04;
    if (mossCap || vine) {
      return {
        ch: vine ? 124 : 34, // '|' '"'
        r: (mossCap ? 104 : 74) * shade,
        g: (mossCap ? 216 : 196) * shade,
        b: (mossCap ? 118 : 104) * shade,
        bgR: 26 * shade,
        bgG: 86 * shade,
        bgB: 52 * shade,
        bold: mossCap ? 1 : 0,
      };
    }
    const band = Math.floor(v * 7.5) % 3;
    const rB = band === 0 ? 116 : band === 1 ? 94 : 138;
    const gB = band === 0 ? 156 : band === 1 ? 136 : 172;
    const bB = band === 0 ? 124 : band === 1 ? 114 : 132;
    return {
      ch: strata > 0.2 ? 61 : 35,
      r: rB * shade,
      g: gB * shade,
      b: bB * shade,
      bgR: rB * 0.44 * shade,
      bgG: gB * 0.48 * shade,
      bgB: bB * 0.46 * shade,
      bold: 0,
    };
  }
  if (theme === 'frost') {
    const ridge = strata > 0.25;
    return {
      ch: ridge ? 47 : 35,
      r: (ridge ? 204 : 148) * shade,
      g: (ridge ? 232 : 192) * shade,
      b: (ridge ? 252 : 232) * shade,
      bgR: (ridge ? 72 : 52) * shade,
      bgG: (ridge ? 104 : 78) * shade,
      bgB: (ridge ? 136 : 108) * shade,
      bold: ridge ? 1 : 0,
    };
  }
  if (mossTop) {
    return {
      ch: strata > 0 ? 34 : 39,
      r: (theme === 'haunted' ? 76 : 118) * shade,
      g: (theme === 'haunted' ? 144 : 168) * shade,
      b: (theme === 'haunted' ? 124 : 98) * shade,
      bgR: 32 * shade,
      bgG: 56 * shade,
      bgB: 36 * shade,
      bold: 0,
    };
  }
  const ridge = strata > 0.35;
  const crack = Math.abs(Math.sin(u * 14 + v * 6)) > 0.94;
  if (crack) {
    return {
      ch: 47,
      r: 58 * shade,
      g: 56 * shade,
      b: 64 * shade,
      bgR: 22 * shade,
      bgG: 21 * shade,
      bgB: 26 * shade,
      bold: 0,
    };
  }
  return {
    ch: ridge ? 35 : 37,
    r: (ridge ? 138 : 108) * shade,
    g: (ridge ? 134 : 104) * shade,
    b: (ridge ? 144 : 114) * shade,
    bgR: (ridge ? 56 : 42) * shade,
    bgG: (ridge ? 54 : 40) * shade,
    bgB: (ridge ? 60 : 46) * shade,
    bold: ridge ? 1 : 0,
  };
}
