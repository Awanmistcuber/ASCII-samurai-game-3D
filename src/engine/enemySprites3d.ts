import { EnemyArchetype, EnemyState } from './types';

export interface SpriteCellSample {
  hit: boolean;
  ch: number;
  fr: number;
  fg: number;
  fb: number;
  br: number;
  bg: number;
  bb: number;
  bold: number;
}

const MISS: SpriteCellSample = {
  hit: false,
  ch: 32,
  fr: 0,
  fg: 0,
  fb: 0,
  br: 0,
  bg: 0,
  bb: 0,
  bold: 0,
};

export function getEnemySpriteScale(archetype: EnemyArchetype): {
  heightScale: number;
  widthScale: number;
} {
  switch (archetype) {
    case 'bigfoot':
      return { heightScale: 1.62, widthScale: 1.56 };
    case 'labyrinth-warden':
      return { heightScale: 1.48, widthScale: 1.24 };
    case 'yeti':
      return { heightScale: 1.56, widthScale: 1.52 };
    case 'gashadokuro':
      return { heightScale: 1.52, widthScale: 1.24 };
    case 'sacred-elephant':
      return { heightScale: 1.46, widthScale: 1.38 };
    case 'umi-bozu':
      return { heightScale: 1.44, widthScale: 1.15 };
    case 'oni':
      return { heightScale: 1.28, widthScale: 1.02 };
    case 'sacred-peacock':
      return { heightScale: 1.12, widthScale: 1.22 };
    case 'bengal-tiger':
    case 'sacred-bull':
      return { heightScale: 0.96, widthScale: 1.14 };
    case 'kitsune':
    case 'tengu':
    case 'jorogumo':
      return { heightScale: 1.06, widthScale: 0.96 };
    case 'yurei':
    case 'yuki-onna':
      return { heightScale: 1.04, widthScale: 0.78 };
    case 'king-cobra':
      return { heightScale: 0.92, widthScale: 0.84 };
    case 'kappa':
    case 'karakasa':
      return { heightScale: 0.86, widthScale: 0.76 };
    default:
      return { heightScale: 0.96, widthScale: 0.74 };
  }
}

/**
 * Procedural 3D micro-ASCII sprite sampler for all 20 Japanese folklore Yokai,
 * Indian National & Sacred Animal Guardians, and Himalayan Alpine Titans (Yeti & Bigfoot).
 */
export function sampleEnemySpriteCell(
  archetype: EnemyArchetype,
  u: number,
  v: number,
  tSec: number,
  state?: EnemyState
): SpriteCellSample {
  const dx = Math.abs(u - 0.5);

  // ---------------- LABYRINTH WARDEN (ARMORED BLIND-MAZE STALKER) ----------------
  if (archetype === 'labyrinth-warden') {
    const isWindup = state === 'windup';
    const isStagger = state === 'stagger';
    const horns = v >= 0.04 && v < 0.22 && Math.abs(dx - (0.12 + (0.22 - v) * 0.65)) < 0.045;
    if (horns) {
      return { hit: true, ch: 47, fr: 251, fg: 191, fb: 36, br: 32, bg: 18, bb: 24, bold: 1 };
    }
    const helm = v >= 0.14 && v < 0.34 && dx < 0.20;
    if (helm) {
      const eye = v >= 0.22 && v < 0.27 && Math.abs(dx - 0.075) < 0.036;
      if (eye) {
        return {
          hit: true,
          ch: isStagger ? 42 : 64, // '*' when blinded, '@' crimson glow normally
          fr: isStagger ? 254 : 255,
          fg: isStagger ? 240 : 42,
          fb: isStagger ? 138 : 68,
          br: 28,
          bg: 10,
          bb: 18,
          bold: 1,
        };
      }
      return { hit: true, ch: 35, fr: 72, fg: 64, fb: 102, br: 16, bg: 12, bb: 26, bold: 1 };
    }
    // Massive dark iron shoulder pauldrons & cleaver
    const torso = v >= 0.32 && v < 0.78 && dx < (0.30 - (v - 0.32) * 0.14);
    if (torso) {
      const crimsonTrim = Math.abs(dx - 0.24) < 0.04 || (v >= 0.44 && v < 0.50 && dx < 0.18);
      return {
        hit: true,
        ch: crimsonTrim ? 61 : 88,
        fr: crimsonTrim ? 239 : 92,
        fg: crimsonTrim ? 68 : 82,
        fb: crimsonTrim ? 68 : 126,
        br: 20,
        bg: 14,
        bb: 30,
        bold: 1,
      };
    }
    // Raised cleaver blade
    if (u > 0.72 && u < 0.88 && (isWindup ? v > 0.10 && v < 0.58 : v > 0.26 && v < 0.76)) {
      return {
        hit: true,
        ch: 124,
        fr: state === 'attack' ? 255 : 196,
        fg: state === 'attack' ? 88 : 206,
        fb: state === 'attack' ? 96 : 224,
        br: 32,
        bg: 18,
        bb: 24,
        bold: 1,
      };
    }
    // Heavy iron greaves
    if (v >= 0.76 && v < 0.98 && Math.abs(dx - 0.13) < 0.08) {
      return { hit: true, ch: 72, fr: 68, fg: 60, fb: 94, br: 12, bg: 10, bb: 20, bold: 0 };
    }
    return MISS;
  }

  // ---------------- HIMALAYAN ALPINE TITANS (YETI & BIGFOOT) ----------------
  if (archetype === 'yeti' || archetype === 'bigfoot') {
    const isYeti = archetype === 'yeti';
    const isWindup = state === 'windup';
    const isSmash = state === 'attack';
    // Fur & face palettes
    const furR = isYeti ? 236 : 126;
    const furG = isYeti ? 245 : 86;
    const furB = isYeti ? 255 : 58;
    const furBgR = isYeti ? 132 : 56;
    const furBgG = isYeti ? 166 : 36;
    const furBgB = isYeti ? 196 : 24;
    const faceR = isYeti ? 156 : 92;
    const faceG = isYeti ? 204 : 62;
    const faceB = isYeti ? 238 : 44;
    const eyeR = isYeti ? 110 : 255;
    const eyeG = isYeti ? 245 : 196;
    const eyeB = isYeti ? 255 : 52;
    const smashR = isYeti ? 125 : 251;
    const smashG = isYeti ? 232 : 168;
    const smashB = isYeti ? 255 : 64;

    const crouchV = isSmash ? v - 0.08 : isWindup ? v + 0.04 : v;
    const furNoise = ((Math.floor(u * 22) * 13 + Math.floor(v * 20) * 7) % 5);

    // 1. Explosive Ground-Smash Shockwave at feet during 'attack'
    if (isSmash && v >= 0.78 && v <= 0.99) {
      const waveRipple = Math.sin(u * 24 + tSec * 22);
      if (dx > 0.14 && dx < 0.49 && (v > 0.86 || waveRipple > 0.15)) {
        const outer = dx > 0.34;
        return {
          hit: true,
          ch: outer ? (u < 0.5 ? 47 : 92) : v > 0.90 ? 61 : 42, // '/' '\' '=' '*'
          fr: outer ? 255 : smashR,
          fg: outer ? 252 : smashG,
          fb: outer ? 245 : smashB,
          br: isYeti ? 54 : 118,
          bg: isYeti ? 134 : 62,
          bb: isYeti ? 176 : 24,
          bold: 1,
        };
      }
    }

    // 2. Massive Smashing Arms & Fists (Raised high overhead in 'windup', slammed straight to ground in 'attack'!)
    if (isWindup) {
      // Arms hoisted high overhead preparing to smash!
      if (v >= 0.02 && v < 0.44 && dx >= 0.20 && dx < 0.47) {
        const fist = v < 0.19;
        const energyPulse = fist && ((Math.floor(tSec * 16 + u * 12) % 2) === 0);
        return {
          hit: true,
          ch: fist ? (energyPulse ? 42 : 64) : 35, // '*' '@' '#'
          fr: energyPulse ? 255 : fist ? smashR : furR,
          fg: energyPulse ? 252 : fist ? smashG : furG,
          fb: energyPulse ? 240 : fist ? smashB : furB,
          br: fist ? (isYeti ? 64 : 128) : furBgR,
          bg: fist ? (isYeti ? 148 : 68) : furBgG,
          bb: fist ? (isYeti ? 188 : 26) : furBgB,
          bold: 1,
        };
      }
    } else if (isSmash) {
      // Both colossal fists slammed straight downward onto the snow/ground!
      if (v >= 0.42 && v < 0.90 && dx >= 0.18 && dx < 0.45) {
        const fist = v > 0.68;
        return {
          hit: true,
          ch: fist ? 64 : 77, // '@' or 'M'
          fr: fist ? 255 : furR,
          fg: fist ? smashG : furG,
          fb: fist ? smashB : furB,
          br: fist ? (isYeti ? 74 : 138) : furBgR,
          bg: fist ? (isYeti ? 156 : 74) : furBgG,
          bb: fist ? (isYeti ? 196 : 28) : furBgB,
          bold: 1,
        };
      }
    } else {
      // Heavy swinging apelike arms at sides while relentlessly chasing
      const armSwing = Math.sin(tSec * 7.5 + (u < 0.5 ? 0 : Math.PI)) * 0.06;
      const armV = crouchV + armSwing;
      if (armV >= 0.28 && armV < 0.78 && dx >= 0.27 && dx < 0.46) {
        const knuckle = armV > 0.66;
        return {
          hit: true,
          ch: knuckle ? 87 : furNoise === 0 ? 77 : 35, // 'W' 'M' '#'
          fr: knuckle ? faceR : furR,
          fg: knuckle ? faceG : furG,
          fb: knuckle ? faceB : furB,
          br: furBgR,
          bg: furBgG,
          bb: furBgB,
          bold: 1,
        };
      }
    }

    // 3. Crown & Shaggy Conical Head + Heavy Brow + Glowing Eyes + Fanged Roar
    if (crouchV >= 0.08 && crouchV < 0.34 && dx < 0.21 + (crouchV - 0.08) * 0.32) {
      const snowCap = !isYeti && crouchV < 0.15 && furNoise < 3;
      const inFace = crouchV >= 0.16 && crouchV < 0.31 && dx < 0.15;
      const isEye = inFace && Math.abs(dx - 0.075) < 0.036 && crouchV >= 0.19 && crouchV < 0.24;
      const isMouth = inFace && dx < 0.095 && crouchV >= 0.25 && crouchV < 0.30;
      const isFang = isMouth && (Math.abs(dx - 0.065) < 0.025 || (isWindup || isSmash));
      if (isEye) {
        return { hit: true, ch: 64, fr: eyeR, fg: eyeG, fb: eyeB, br: 18, bg: 28, bb: 44, bold: 1 };
      }
      if (isMouth) {
        return {
          hit: true,
          ch: isFang ? 86 : 61, // 'V' fangs or '=' roar
          fr: isFang ? 255 : 220,
          fg: isFang ? 250 : 62,
          fb: isFang ? 240 : 62,
          br: 62,
          bg: 18,
          bb: 22,
          bold: 1,
        };
      }
      if (snowCap) {
        return { hit: true, ch: 94, fr: 238, fg: 248, fb: 255, br: 138, bg: 164, bb: 192, bold: 1 };
      }
      return {
        hit: true,
        ch: inFace ? 79 : furNoise < 2 ? 77 : 35,
        fr: inFace ? faceR : furR,
        fg: inFace ? faceG : furG,
        fb: inFace ? faceB : furB,
        br: inFace ? faceR * 0.45 : furBgR,
        bg: inFace ? faceG * 0.45 : furBgG,
        bb: inFace ? faceB * 0.45 : furBgB,
        bold: 1,
      };
    }

    // 4. Hulking Broad Shaggy Shoulders & Barrel Chest
    if (crouchV >= 0.30 && crouchV < 0.72 && dx < 0.33 - Math.max(0, crouchV - 0.52) * 0.26) {
      const snowShoulder = !isYeti && crouchV < 0.37 && dx > 0.14;
      const chestMark = crouchV >= 0.38 && crouchV < 0.58 && dx < 0.16;
      if (snowShoulder) {
        return { hit: true, ch: 42, fr: 238, fg: 248, fb: 255, br: 132, bg: 158, bb: 186, bold: 1 };
      }
      return {
        hit: true,
        ch: chestMark ? 87 : furNoise === 0 ? 77 : furNoise === 1 ? 37 : 35,
        fr: chestMark ? Math.min(255, furR * 0.88 + 18) : furR,
        fg: chestMark ? Math.min(255, furG * 0.86 + 14) : furG,
        fb: chestMark ? Math.min(255, furB * 0.86 + 10) : furB,
        br: furBgR,
        bg: furBgG,
        bb: furBgB,
        bold: chestMark ? 1 : 0,
      };
    }

    // 5. Heavy Pillar Legs & Giant Footprints
    if (crouchV >= 0.72 && crouchV < 0.97 && Math.abs(dx - 0.16) < 0.115) {
      const foot = crouchV > 0.89;
      return {
        hit: true,
        ch: foot ? 61 : 72, // '=' giant foot or 'H' leg
        fr: foot ? faceR : furR * 0.92,
        fg: foot ? faceG : furG * 0.92,
        fb: foot ? faceB : furB * 0.92,
        br: furBgR,
        bg: furBgG,
        bb: furBgB,
        bold: 1,
      };
    }
    return MISS;
  }

  // ---------------- JAPANESE FOLKLORE YOKAI ----------------
  if (archetype === 'kitsune') {
    // Glowing Nine-Tailed Fox Spirit: white-gold fox ears, mask, shrine robes, fanning golden tails
    const tailFan = v > 0.24 && v < 0.76 && dx > 0.22 && dx < 0.49;
    if (tailFan) {
      const wave = Math.sin(u * 26 + v * 10 + tSec * 6);
      if (wave > -0.15) {
        const tip = dx > 0.39;
        return {
          hit: true,
          ch: tip ? 42 : 47, // '*' '/'
          fr: 255,
          fg: tip ? 246 : 196,
          fb: tip ? 210 : 88,
          br: 126,
          bg: 78,
          bb: 24,
          bold: 1,
        };
      }
    }
    if (v >= 0.04 && v < 0.18 && Math.abs(dx - 0.12) < 0.06 && v > 0.04 + Math.abs(dx - 0.12)) {
      return { hit: true, ch: 94, fr: 255, fg: 246, fb: 235, br: 168, bg: 52, bb: 48, bold: 1 };
    }
    if (v >= 0.16 && v < 0.32 && dx < 0.17) {
      const eye = Math.abs(dx - 0.07) < 0.04 && v > 0.21 && v < 0.26;
      return {
        hit: true,
        ch: eye ? 64 : 86,
        fr: eye ? 255 : 252,
        fg: eye ? 196 : 244,
        fb: eye ? 48 : 238,
        br: 158,
        bg: 48,
        bb: 52,
        bold: 1,
      };
    }
    if (v >= 0.32 && v < 0.90 && dx < 0.22 + (v - 0.32) * 0.18) {
      const trim = Math.abs(v - 0.56) < 0.05 || dx > 0.20;
      return {
        hit: true,
        ch: trim ? 61 : 77,
        fr: trim ? 252 : 245,
        fg: trim ? 198 : 82,
        fb: trim ? 82 : 76,
        br: 112,
        bg: 28,
        bb: 32,
        bold: 1,
      };
    }
    return MISS;
  }

  if (archetype === 'tengu') {
    // Karasu Tengu: Fierce red mask, feathered black raven wings, yamabushi white robes
    const wingY = 0.28 + Math.sin(tSec * 8) * 0.05;
    if (dx > 0.20 && dx < 0.49 && v > wingY - 0.16 && v < wingY + 0.32 - dx * 0.3) {
      const feather = ((Math.floor(u * 18) + Math.floor(v * 14)) % 2) === 0;
      return {
        hit: true,
        ch: feather ? 92 : 47,
        fr: 92,
        fg: 88,
        fb: 116,
        br: 24,
        bg: 22,
        bb: 34,
        bold: 1,
      };
    }
    if (v >= 0.06 && v < 0.16 && dx < 0.10) {
      return { hit: true, ch: 94, fr: 222, fg: 184, fb: 72, br: 78, bg: 54, bb: 24, bold: 1 };
    }
    if (v >= 0.15 && v < 0.34 && dx < 0.17) {
      const nose = dx < 0.045 && v > 0.23 && v < 0.30;
      const eye = Math.abs(dx - 0.08) < 0.04 && v > 0.19 && v < 0.24;
      return {
        hit: true,
        ch: eye ? 64 : nose ? 62 : 35,
        fr: eye ? 255 : 238,
        fg: eye ? 236 : 56,
        fb: eye ? 84 : 48,
        br: 118,
        bg: 24,
        bb: 20,
        bold: 1,
      };
    }
    if (v >= 0.34 && v < 0.80 && dx < 0.23) {
      const sash = Math.abs(u - 0.5) < 0.06;
      return {
        hit: true,
        ch: sash ? 42 : 72,
        fr: sash ? 252 : 232,
        fg: sash ? 198 : 226,
        fb: sash ? 72 : 218,
        br: 86,
        bg: 78,
        bb: 74,
        bold: 1,
      };
    }
    if (v >= 0.80 && Math.abs(dx - 0.11) < 0.07) {
      return { hit: true, ch: 124, fr: 176, fg: 52, fb: 48, br: 62, bg: 18, bb: 18, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'kappa') {
    // Kamo Kappa: Green amphibious yokai with glowing water dish on crown & turtle shell
    if (v >= 0.10 && v < 0.18 && dx < 0.16) {
      // Glowing water saucer on top of head
      return { hit: true, ch: 126, fr: 138, fg: 238, fb: 255, br: 36, bg: 118, bb: 146, bold: 1 };
    }
    if (v >= 0.18 && v < 0.36 && dx < 0.20) {
      const eye = Math.abs(dx - 0.09) < 0.04 && v > 0.22 && v < 0.28;
      const beak = dx < 0.06 && v >= 0.28;
      return {
        hit: true,
        ch: eye ? 64 : beak ? 86 : 79,
        fr: eye ? 255 : beak ? 242 : 98,
        fg: eye ? 226 : beak ? 202 : 212,
        fb: eye ? 64 : beak ? 78 : 112,
        br: 28,
        bg: 88,
        bb: 42,
        bold: 1,
      };
    }
    if (v >= 0.36 && v < 0.78 && dx < 0.30) {
      const shell = dx > 0.17;
      return {
        hit: true,
        ch: shell ? 35 : 37,
        fr: shell ? 124 : 88,
        fg: shell ? 156 : 198,
        fb: shell ? 72 : 104,
        br: shell ? 48 : 26,
        bg: shell ? 64 : 78,
        bb: shell ? 28 : 38,
        bold: 1,
      };
    }
    if (v >= 0.78 && Math.abs(dx - 0.14) < 0.09) {
      return { hit: true, ch: 72, fr: 84, fg: 182, fb: 96, br: 24, bg: 66, bb: 32, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'yurei') {
    // Vengeful Japanese Ghost: Floating pale kimono, hitaikakushi triangle brow cloth, long black hair, blue wisps
    const floatV = v + Math.sin(tSec * 4.2) * 0.04;
    if (floatV >= 0.06 && floatV < 0.15 && dx < 0.14 - Math.abs(floatV - 0.12) * 1.4) {
      // White triangular spirit headband
      return { hit: true, ch: 94, fr: 250, fg: 255, fb: 255, br: 120, bg: 168, bb: 172, bold: 1 };
    }
    if (floatV >= 0.13 && floatV < 0.35 && dx < 0.21) {
      const hair = dx > 0.12;
      const eye = !hair && Math.abs(dx - 0.06) < 0.035 && floatV > 0.21 && floatV < 0.27;
      return {
        hit: true,
        ch: hair ? 124 : eye ? 64 : 79,
        fr: hair ? 36 : eye ? 112 : 216,
        fg: hair ? 46 : eye ? 255 : 238,
        fb: hair ? 58 : eye ? 228 : 236,
        br: hair ? 12 : 52,
        bg: hair ? 18 : 74,
        bb: hair ? 24 : 78,
        bold: 1,
      };
    }
    const taper = Math.max(0.05, 0.25 - Math.max(0, floatV - 0.65) * 0.7);
    const waveX = Math.sin(floatV * 14 + tSec * 5) * 0.04;
    if (floatV >= 0.35 && floatV < 0.94 && Math.abs(u - 0.5 - waveX) < taper) {
      return {
        hit: true,
        ch: floatV > 0.72 ? 126 : 37,
        fr: 186,
        fg: 242,
        fb: 238,
        br: 48,
        bg: 96,
        bb: 98,
        bold: 0,
      };
    }
    // Floating spectral hitodama willow-wisp orb beside ghost
    if (Math.hypot(u - 0.83, floatV - 0.36) < 0.11) {
      return { hit: true, ch: 42, fr: 118, fg: 255, fb: 214, br: 32, bg: 112, bb: 92, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'yuki-onna') {
    // Snow Woman: Glacial cyan-white kimono, frost crown, swirling ice halo
    if (v >= 0.06 && v < 0.18 && dx < 0.18) {
      return { hit: true, ch: 42, fr: 212, fg: 244, fb: 255, br: 54, bg: 112, bb: 158, bold: 1 };
    }
    if (v >= 0.18 && v < 0.34 && dx < 0.16) {
      const eye = Math.abs(dx - 0.06) < 0.035 && v > 0.23 && v < 0.28;
      return {
        hit: true,
        ch: eye ? 64 : 79,
        fr: eye ? 110 : 232,
        fg: eye ? 236 : 244,
        fb: 255,
        br: 62,
        bg: 94,
        bb: 132,
        bold: 1,
      };
    }
    if (v >= 0.34 && v < 0.95 && dx < 0.22 + (v - 0.34) * 0.26) {
      const obi = Math.abs(v - 0.54) < 0.05;
      return {
        hit: true,
        ch: obi ? 61 : 37,
        fr: obi ? 124 : 210,
        fg: obi ? 214 : 238,
        fb: 255,
        br: obi ? 36 : 64,
        bg: obi ? 88 : 114,
        bb: obi ? 148 : 158,
        bold: obi ? 1 : 0,
      };
    }
    return MISS;
  }

  if (archetype === 'jorogumo') {
    // Spider Demoness: Upper crimson kimono torso + 6 splayed obsidian arachnid legs
    if (v >= 0.10 && v < 0.28 && dx < 0.14) {
      const eye = Math.abs(dx - 0.05) < 0.035 && v > 0.17 && v < 0.23;
      return {
        hit: true,
        ch: eye ? 42 : 79,
        fr: eye ? 255 : 236,
        fg: eye ? 62 : 212,
        fb: eye ? 92 : 218,
        br: 54,
        bg: 22,
        bb: 38,
        bold: 1,
      };
    }
    if (v >= 0.28 && v < 0.56 && dx < 0.22) {
      return { hit: true, ch: 77, fr: 224, fg: 54, fb: 92, br: 82, bg: 18, bb: 34, bold: 1 };
    }
    // Spider abdomen & splayed legs
    if (v >= 0.52 && v < 0.86 && dx < 0.28) {
      const mark = dx < 0.08 && v > 0.62 && v < 0.74;
      return {
        hit: true,
        ch: mark ? 88 : 35,
        fr: mark ? 255 : 78,
        fg: mark ? 58 : 66,
        fb: mark ? 68 : 92,
        br: 24,
        bg: 18,
        bb: 30,
        bold: 1,
      };
    }
    // Splayed arachnid legs on sides
    if (v >= 0.44 && v < 0.94 && dx >= 0.24 && dx < 0.48) {
      const legWave = Math.abs(((v * 9 + dx * 4 + Math.sin(tSec * 7) * 0.25) % 1) - 0.5);
      if (legWave < 0.14) {
        return {
          hit: true,
          ch: u < 0.5 ? 47 : 92,
          fr: 108,
          fg: 82,
          fb: 124,
          br: 28,
          bg: 20,
          bb: 36,
          bold: 1,
        };
      }
    }
    return MISS;
  }

  if (archetype === 'karakasa') {
    // Karakasa-Obake: One-eyed paper umbrella yokai with huge eye, pink tongue & single sandal leg!
    const hopV = v + Math.abs(Math.sin(tSec * 6.5)) * 0.07;
    if (hopV >= 0.08 && hopV < 0.54 && dx < (hopV - 0.04) * 1.1) {
      const isEye = dx < 0.14 && hopV > 0.24 && hopV < 0.39;
      if (isEye) {
        const pupil = dx < 0.06 && hopV > 0.28 && hopV < 0.35;
        return {
          hit: true,
          ch: pupil ? 64 : 79,
          fr: pupil ? 30 : 255,
          fg: pupil ? 24 : 252,
          fb: pupil ? 34 : 235,
          br: 220,
          bg: 214,
          bb: 196,
          bold: 1,
        };
      }
      const rib = Math.floor(u * 12) % 2 === 0;
      return {
        hit: true,
        ch: rib ? 47 : 92,
        fr: rib ? 236 : 196,
        fg: rib ? 72 : 52,
        fb: rib ? 68 : 48,
        br: 96,
        bg: 24,
        bb: 24,
        bold: 1,
      };
    }
    // Wiggling pink tongue
    if (hopV >= 0.50 && hopV < 0.72 && Math.abs(u - 0.54 - Math.sin(tSec * 9) * 0.04) < 0.08) {
      return { hit: true, ch: 85, fr: 255, fg: 128, fb: 168, br: 148, bg: 44, bb: 76, bold: 1 };
    }
    // Single wooden handle leg + geta sandal
    if (hopV >= 0.54 && hopV < 0.94 && dx < (hopV > 0.84 ? 0.16 : 0.055)) {
      return {
        hit: true,
        ch: hopV > 0.84 ? 61 : 124,
        fr: 216,
        fg: 174,
        fb: 108,
        br: 84,
        bg: 58,
        bb: 32,
        bold: 1,
      };
    }
    return MISS;
  }

  if (archetype === 'gashadokuro') {
    // Gashadokuro: Towering Starving Giant Skeleton Yokai with glowing crimson eye sockets & ribcage
    if (v >= 0.04 && v < 0.34 && dx < 0.28) {
      const socket = Math.abs(dx - 0.11) < 0.06 && v > 0.14 && v < 0.24;
      const teeth = v > 0.27 && ((Math.floor(u * 16)) % 2 === 0);
      return {
        hit: true,
        ch: socket ? 64 : teeth ? 124 : 35,
        fr: socket ? 255 : 244,
        fg: socket ? 58 : 238,
        fb: socket ? 64 : 220,
        br: socket ? 124 : 98,
        bg: socket ? 18 : 94,
        bb: socket ? 22 : 84,
        bold: 1,
      };
    }
    // Ribcage & spine
    if (v >= 0.34 && v < 0.76 && dx < 0.34) {
      const spine = dx < 0.06;
      const rib = ((Math.floor(v * 14)) % 2) === 0;
      if (spine || rib) {
        return { hit: true, ch: spine ? 72 : 61, fr: 236, fg: 228, fb: 210, br: 78, bg: 74, bb: 68, bold: 1 };
      }
      return MISS;
    }
    // Skeletal femur legs
    if (v >= 0.76 && Math.abs(dx - 0.16) < 0.07) {
      return { hit: true, ch: 124, fr: 228, fg: 222, fb: 204, br: 74, bg: 70, bb: 64, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'umi-bozu') {
    // Umi-Bozu: Colossal ink-black Sea Monk with piercing golden eyes & foaming wave mantle
    const domeDist = Math.hypot((u - 0.5) * 2.1, (v - 0.24) * 2.4);
    if (domeDist < 0.56) {
      const eye = Math.abs(dx - 0.11) < 0.055 && v > 0.18 && v < 0.26;
      return {
        hit: true,
        ch: eye ? 64 : 35,
        fr: eye ? 255 : 54,
        fg: eye ? 232 : 76,
        fb: eye ? 82 : 108,
        br: eye ? 168 : 16,
        bg: eye ? 124 : 24,
        bb: eye ? 22 : 38,
        bold: 1,
      };
    }
    const waveEdge = 0.34 + Math.sin(v * 12 + tSec * 5) * 0.06;
    if (v >= 0.28 && dx < waveEdge) {
      const foam = v > 0.80 || dx > waveEdge - 0.07;
      return {
        hit: true,
        ch: foam ? 126 : 37,
        fr: foam ? 128 : 42,
        fg: foam ? 216 : 64,
        fb: foam ? 242 : 96,
        br: foam ? 28 : 12,
        bg: foam ? 66 : 20,
        bb: foam ? 96 : 34,
        bold: foam ? 1 : 0,
      };
    }
    return MISS;
  }

  // ---------------- INDIAN NATIONAL & SACRED ANIMAL GUARDIANS ----------------
  if (archetype === 'bengal-tiger') {
    // Royal Bengal Tiger: Amber-orange & black striped feline, golden eyes, white fangs, tufted ears
    if (v >= 0.12 && v < 0.24 && Math.abs(dx - 0.20) < 0.07) {
      // Rounded tiger ears
      return { hit: true, ch: 94, fr: 252, fg: 146, fb: 38, br: 128, bg: 54, bb: 14, bold: 1 };
    }
    if (v >= 0.20 && v < 0.46 && dx < 0.28) {
      const eye = Math.abs(dx - 0.11) < 0.045 && v > 0.27 && v < 0.33;
      const muzzle = dx < 0.12 && v >= 0.35;
      const stripe = !eye && !muzzle && ((Math.floor(u * 16) + Math.floor(v * 12)) % 3 === 0);
      return {
        hit: true,
        ch: eye ? 64 : muzzle ? 87 : stripe ? 35 : 77,
        fr: eye ? 255 : muzzle ? 252 : stripe ? 34 : 255,
        fg: eye ? 236 : muzzle ? 242 : stripe ? 26 : 148,
        fb: eye ? 72 : muzzle ? 228 : stripe ? 22 : 34,
        br: stripe ? 16 : 138,
        bg: stripe ? 12 : 64,
        bb: stripe ? 10 : 14,
        bold: 1,
      };
    }
    if (v >= 0.46 && v < 0.80 && dx < 0.38) {
      const belly = dx < 0.14;
      const stripe = !belly && ((Math.floor(v * 16) + Math.floor(u * 10)) % 2 === 0);
      return {
        hit: true,
        ch: stripe ? 61 : 35,
        fr: belly ? 248 : stripe ? 32 : 252,
        fg: belly ? 234 : stripe ? 24 : 138,
        fb: belly ? 210 : stripe ? 20 : 28,
        br: belly ? 116 : stripe ? 18 : 132,
        bg: belly ? 102 : stripe ? 14 : 58,
        bb: belly ? 88 : stripe ? 12 : 14,
        bold: 1,
      };
    }
    if (v >= 0.80 && (Math.abs(dx - 0.22) < 0.09 || Math.abs(dx - 0.08) < 0.06)) {
      return { hit: true, ch: 72, fr: 245, fg: 136, fb: 36, br: 112, bg: 52, bb: 14, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'sacred-peacock') {
    // Mayura Divine Peacock: Grand shimmering emerald-gold fanned plume with ocelli eyes + royal blue neck
    const fanDist = Math.hypot((u - 0.5) * 2.05, (v - 0.42) * 2.25);
    const inBody = dx < 0.14 && v >= 0.26 && v < 0.82;
    const inHead = dx < 0.09 && v >= 0.12 && v < 0.28;
    const inCrown = dx < 0.11 && v >= 0.04 && v < 0.13 && ((Math.floor(u * 18)) % 2 === 0);

    if (inCrown) {
      return { hit: true, ch: 42, fr: 255, fg: 224, fb: 84, br: 32, bg: 96, bb: 148, bold: 1 };
    }
    if (inHead) {
      const eye = Math.abs(dx - 0.04) < 0.025 && v > 0.17 && v < 0.22;
      return {
        hit: true,
        ch: eye ? 64 : 79,
        fr: eye ? 255 : 56,
        fg: eye ? 242 : 132,
        fb: eye ? 124 : 255,
        br: 20,
        bg: 52,
        bb: 146,
        bold: 1,
      };
    }
    if (inBody) {
      return { hit: true, ch: 77, fr: 52, fg: 158, fb: 255, br: 18, bg: 66, bb: 156, bold: 1 };
    }
    if (fanDist < 0.96 && v < 0.72) {
      // Shimmering fanned peacock feathers with golden-blue eye spots
      const angle = Math.atan2(v - 0.46, u - 0.5);
      const ray = Math.sin(angle * 16 + tSec * 2.5);
      const ocellus = fanDist > 0.58 && fanDist < 0.84 && ray > 0.55;
      if (ocellus) {
        return { hit: true, ch: 64, fr: 255, fg: 214, fb: 64, br: 24, bg: 112, bb: 156, bold: 1 };
      }
      return {
        hit: true,
        ch: ray > 0 ? 42 : 47,
        fr: ray > 0 ? 52 : 38,
        fg: ray > 0 ? 236 : 196,
        fb: ray > 0 ? 176 : 158,
        br: 14,
        bg: 88,
        bb: 76,
        bold: 1,
      };
    }
    if (v >= 0.82 && Math.abs(dx - 0.08) < 0.05) {
      return { hit: true, ch: 124, fr: 224, fg: 182, fb: 96, br: 78, bg: 56, bb: 24, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'sacred-elephant') {
    // Airavata Sacred Temple Elephant: Towering white-silver body, crimson-gold silk forehead caparison,
    // sweeping ears, curved ivory tusks, raised trunk!
    // Broad flapping ears
    if (v >= 0.14 && v < 0.52 && dx >= 0.24 && dx < 0.48) {
      const earRim = dx > 0.41;
      return {
        hit: true,
        ch: earRim ? 40 : 35,
        fr: earRim ? 250 : 212,
        fg: earRim ? 198 : 206,
        fb: earRim ? 82 : 218,
        br: 84,
        bg: 82,
        bb: 92,
        bold: 1,
      };
    }
    // Crowned head + ornate gold-vermilion ceremonial forehead cloth (Nettipattam)
    if (v >= 0.08 && v < 0.48 && dx < 0.26) {
      const goldCloth = dx < 0.14 && v > 0.12 && v < 0.36;
      const eye = Math.abs(dx - 0.16) < 0.04 && v > 0.24 && v < 0.30;
      if (goldCloth) {
        const jewel = ((Math.floor(v * 18)) % 2) === 0;
        return {
          hit: true,
          ch: jewel ? 42 : 61,
          fr: 255,
          fg: jewel ? 222 : 164,
          fb: jewel ? 86 : 42,
          br: 148,
          bg: 34,
          bb: 28,
          bold: 1,
        };
      }
      return {
        hit: true,
        ch: eye ? 64 : 35,
        fr: eye ? 255 : 228,
        fg: eye ? 216 : 224,
        fb: eye ? 92 : 232,
        br: 92,
        bg: 90,
        bb: 98,
        bold: 1,
      };
    }
    // Curved gleaming ivory tusks
    if (v >= 0.42 && v < 0.64 && Math.abs(dx - 0.19) < 0.055) {
      return {
        hit: true,
        ch: u < 0.5 ? 92 : 47,
        fr: 255,
        fg: 252,
        fb: 232,
        br: 158,
        bg: 146,
        bb: 118,
        bold: 1,
      };
    }
    // Swaying trunk down center
    const trunkShift = Math.sin(tSec * 3.8) * 0.04 * (v - 0.4);
    if (v >= 0.42 && v < 0.80 && Math.abs(u - 0.5 - trunkShift) < 0.085) {
      return { hit: true, ch: 72, fr: 218, fg: 214, fb: 224, br: 88, bg: 86, bb: 94, bold: 1 };
    }
    // Massive temple elephant torso & pillar legs
    if (v >= 0.48 && v < 0.78 && dx < 0.38) {
      const blanket = v < 0.64 && dx > 0.10;
      return {
        hit: true,
        ch: blanket ? 37 : 35,
        fr: blanket ? 245 : 212,
        fg: blanket ? 104 : 208,
        fb: blanket ? 48 : 218,
        br: blanket ? 122 : 84,
        bg: blanket ? 36 : 82,
        bb: blanket ? 24 : 90,
        bold: 1,
      };
    }
    if (v >= 0.78 && (Math.abs(dx - 0.24) < 0.11 || Math.abs(dx - 0.07) < 0.06)) {
      return { hit: true, ch: 72, fr: 204, fg: 200, fb: 212, br: 78, bg: 76, bb: 84, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'king-cobra') {
    // Sacred Naga King Cobra: Flared golden-emerald hood with sacred markings + coiled tail
    const sway = Math.sin(tSec * 5.2 + v * 6) * 0.05;
    const cx = 0.5 + sway;
    const dcx = Math.abs(u - cx);
    if (v >= 0.08 && v < 0.44 && dcx < 0.28 * Math.sin(((v - 0.06) / 0.40) * Math.PI)) {
      const bindi = dcx < 0.06 && v > 0.16 && v < 0.28;
      const eye = Math.abs(dcx - 0.09) < 0.035 && v > 0.18 && v < 0.24;
      return {
        hit: true,
        ch: eye ? 64 : bindi ? 86 : 37,
        fr: eye ? 255 : bindi ? 255 : 232,
        fg: eye ? 92 : bindi ? 222 : 186,
        fb: eye ? 42 : bindi ? 72 : 52,
        br: 42,
        bg: 96,
        bb: 52,
        bold: 1,
      };
    }
    if (v >= 0.44 && v < 0.78 && dcx < 0.11) {
      return { hit: true, ch: 83, fr: 84, fg: 214, fb: 122, br: 24, bg: 82, bb: 44, bold: 1 };
    }
    // Coiled base
    if (v >= 0.74 && v < 0.96 && dx < 0.34) {
      const ring = ((Math.floor(v * 16)) % 2) === 0;
      return {
        hit: true,
        ch: ring ? 61 : 126,
        fr: ring ? 236 : 84,
        fg: ring ? 196 : 206,
        fb: ring ? 68 : 112,
        br: 28,
        bg: 76,
        bb: 42,
        bold: 1,
      };
    }
    return MISS;
  }

  if (archetype === 'sacred-bull') {
    // Nandi Celestial Bull: Radiant pure-white sacred bull with crescent golden horns & marigold garland
    if (v >= 0.06 && v < 0.24 && Math.abs(dx - (0.22 + (0.24 - v) * 0.6)) < 0.06) {
      // Sweeping golden crescent horns
      return {
        hit: true,
        ch: u < 0.5 ? 92 : 47,
        fr: 255,
        fg: 218,
        fb: 82,
        br: 146,
        bg: 98,
        bb: 24,
        bold: 1,
      };
    }
    if (v >= 0.18 && v < 0.44 && dx < 0.22) {
      const tilak = dx < 0.045 && v > 0.22 && v < 0.30;
      const eye = Math.abs(dx - 0.10) < 0.04 && v > 0.25 && v < 0.31;
      return {
        hit: true,
        ch: tilak ? 124 : eye ? 64 : 35,
        fr: tilak ? 255 : eye ? 255 : 248,
        fg: tilak ? 108 : eye ? 214 : 248,
        fb: tilak ? 42 : eye ? 72 : 252,
        br: 118,
        bg: 122,
        bb: 132,
        bold: 1,
      };
    }
    if (v >= 0.44 && v < 0.80 && dx < 0.36) {
      const garland = v < 0.55 && dx < 0.24;
      return {
        hit: true,
        ch: garland ? 42 : 77,
        fr: garland ? 255 : 244,
        fg: garland ? 168 : 244,
        fb: garland ? 38 : 250,
        br: garland ? 148 : 112,
        bg: garland ? 64 : 114,
        bb: garland ? 18 : 126,
        bold: 1,
      };
    }
    if (v >= 0.80 && Math.abs(dx - 0.18) < 0.09) {
      return { hit: true, ch: 72, fr: 232, fg: 232, fb: 240, br: 98, bg: 98, bb: 108, bold: 1 };
    }
    return MISS;
  }

  // ---------------- CLASSIC EDO SAMURAI & ONI ----------------
  if (archetype === 'ronin') {
    if (v >= 0.08 && v < 0.24 && dx < (v - 0.06) * 2.8) {
      return { hit: true, ch: 61, fr: 216, fg: 178, fb: 112, br: 96, bg: 74, bb: 42, bold: 1 };
    }
    if (v >= 0.24 && v < 0.35 && dx < 0.16) {
      const eye = Math.abs(dx - 0.07) < 0.04 && v > 0.27 && v < 0.32;
      return {
        hit: true,
        ch: eye ? 42 : 35,
        fr: eye ? 255 : 52,
        fg: eye ? 90 : 44,
        fb: eye ? 86 : 48,
        br: 22,
        bg: 18,
        bb: 24,
        bold: 1,
      };
    }
    if (v >= 0.35 && v < 0.78 && dx < 0.28 + (v - 0.35) * 0.25) {
      const sash = Math.abs(v - 0.58) < 0.05;
      return {
        hit: true,
        ch: sash ? 61 : 77,
        fr: sash ? 235 : 212,
        fg: sash ? 196 : 62,
        fb: sash ? 112 : 84,
        br: 72,
        bg: 22,
        bb: 32,
        bold: 1,
      };
    }
    if (v >= 0.78 && Math.abs(dx - 0.14) < 0.09) {
      return { hit: true, ch: 124, fr: 94, fg: 82, fb: 96, br: 32, bg: 28, bb: 36, bold: 1 };
    }
    if (u > 0.74 && u < 0.88 && v > 0.18 && v < 0.65) {
      return { hit: true, ch: 47, fr: 245, fg: 248, fb: 255, br: 88, bg: 96, bb: 112, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'onmyoji') {
    if (v >= 0.02 && v < 0.22 && dx < 0.12 + v * 0.2) {
      return { hit: true, ch: 94, fr: 92, fg: 74, fb: 128, br: 34, bg: 24, bb: 54, bold: 1 };
    }
    if (v >= 0.22 && v < 0.34 && dx < 0.15) {
      return { hit: true, ch: 79, fr: 226, fg: 208, fb: 222, br: 72, bg: 58, bb: 82, bold: 1 };
    }
    if (v >= 0.34 && v < 0.94 && dx < 0.24 + (v - 0.34) * 0.28) {
      const rune = Math.abs(u - 0.5) < 0.06;
      return {
        hit: true,
        ch: rune ? 43 : 37,
        fr: rune ? 228 : 178,
        fg: rune ? 168 : 96,
        fb: 255,
        br: 58,
        bg: 28,
        bb: 98,
        bold: 1,
      };
    }
    if (Math.hypot(u - 0.82, v - 0.44) < 0.12) {
      return { hit: true, ch: 42, fr: 236, fg: 152, fb: 255, br: 126, bg: 42, bb: 164, bold: 1 };
    }
    return MISS;
  }

  if (archetype === 'oni') {
    if (v < 0.18 && Math.abs(dx - 0.19) < 0.07) {
      return {
        hit: true,
        ch: u < 0.5 ? 92 : 47,
        fr: 246,
        fg: 232,
        fb: 196,
        br: 110,
        bg: 98,
        bb: 78,
        bold: 1,
      };
    }
    if (v >= 0.14 && v < 0.34 && dx < 0.24) {
      const eye = Math.abs(dx - 0.10) < 0.05 && v > 0.20 && v < 0.26;
      return {
        hit: true,
        ch: eye ? 64 : 87,
        fr: eye ? 255 : 238,
        fg: eye ? 232 : 66,
        fb: eye ? 86 : 56,
        br: 104,
        bg: 22,
        bb: 18,
        bold: 1,
      };
    }
    if (v >= 0.34 && v < 0.78 && dx < 0.38) {
      const pelt = v > 0.62;
      return {
        hit: true,
        ch: pelt ? 37 : 35,
        fr: pelt ? 238 : 226,
        fg: pelt ? 176 : 62,
        fb: pelt ? 64 : 52,
        br: pelt ? 96 : 102,
        bg: pelt ? 62 : 20,
        bb: pelt ? 22 : 18,
        bold: 1,
      };
    }
    if (v >= 0.78 && Math.abs(dx - 0.18) < 0.12) {
      return { hit: true, ch: 72, fr: 204, fg: 58, fb: 48, br: 76, bg: 20, bb: 18, bold: 1 };
    }
    if (u > 0.80 && v > 0.15 && v < 0.75) {
      return { hit: true, ch: 35, fr: 148, fg: 144, fb: 156, br: 54, bg: 52, bb: 60, bold: 1 };
    }
    return MISS;
  }

  // Default: Ashigaru Spearman
  if (v >= 0.08 && v < 0.23 && dx < (v - 0.06) * 2.2) {
    return { hit: true, ch: 94, fr: 186, fg: 66, fb: 56, br: 78, bg: 24, bb: 22, bold: 1 };
  }
  if (v >= 0.23 && v < 0.35 && dx < 0.14) {
    return { hit: true, ch: 111, fr: 216, fg: 178, fb: 152, br: 76, bg: 56, bb: 48, bold: 1 };
  }
  if (v >= 0.35 && v < 0.76 && dx < 0.26) {
    return { hit: true, ch: 61, fr: 224, fg: 108, fb: 76, br: 86, bg: 36, bb: 28, bold: 1 };
  }
  if (v >= 0.76 && Math.abs(dx - 0.12) < 0.08) {
    return { hit: true, ch: 124, fr: 102, fg: 92, fb: 88, br: 36, bg: 32, bb: 32, bold: 1 };
  }
  if (Math.abs(u - 0.82) < 0.06 && v > 0.04 && v < 0.86) {
    return {
      hit: true,
      ch: v < 0.18 ? 94 : 124,
      fr: v < 0.18 ? 245 : 172,
      fg: v < 0.18 ? 245 : 124,
      fb: v < 0.18 ? 255 : 82,
      br: 52,
      bg: 38,
      bb: 28,
      bold: 1,
    };
  }
  return MISS;
}
