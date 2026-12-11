import { WildlifeEntity, WildlifeKind } from './types';
import { CANYON_RIM_Z } from './world';

export interface WildlifeSpec {
  kind: WildlifeKind;
  name: string;
  hostile: false;
  heightScale3D: number;
  widthScale3D: number;
  accentHex: string;
}

export const WILDLIFE_SPECS: Record<WildlifeKind, WildlifeSpec> = {
  'wild-cat': {
    kind: 'wild-cat',
    name: 'Canyon Cougar',
    hostile: false,
    heightScale3D: 0.72,
    widthScale3D: 1.05,
    accentHex: '#f59e0b',
  },
  'giant-bird': {
    kind: 'giant-bird',
    name: 'Giant Canyon Condor',
    hostile: false,
    heightScale3D: 1.35,
    widthScale3D: 2.35,
    accentHex: '#fb923c',
  },
  'canyon-bat': {
    kind: 'canyon-bat',
    name: 'Shadow Gorge Bat',
    hostile: false,
    heightScale3D: 0.64,
    widthScale3D: 1.15,
    accentHex: '#c084fc',
  },
};

export interface WildlifeSpriteSample {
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

/**
 * Spawns strictly limited (5 total across the entire 256x256 Red Canyon)
 * non-attacking rare wild animals so discovering them takes genuine exploration.
 */
export function createCanyonWildlife(
  getElevation: (x: number, y: number) => number
): WildlifeEntity[] {
  const spawns: Array<{
    id: number;
    kind: WildlifeKind;
    x: number;
    y: number;
    orbitRadius: number;
    orbitSpeed: number;
    baseAltitude: number;
    state: WildlifeEntity['state'];
  }> = [
    // Two elusive Canyon Cougars stalking distant high red-rock rims
    {
      id: 1,
      kind: 'wild-cat',
      x: 72.5,
      y: 88.5,
      orbitRadius: 7,
      orbitSpeed: 0.4,
      baseAltitude: 0,
      state: 'roam',
    },
    {
      id: 2,
      kind: 'wild-cat',
      x: 186.5,
      y: 174.5,
      orbitRadius: 7,
      orbitSpeed: 0.35,
      baseAltitude: 0,
      state: 'pause',
    },
    // Two colossal Canyon Condors soaring slowly high above the deep abysses
    {
      id: 3,
      kind: 'giant-bird',
      x: 158.0,
      y: 96.0,
      orbitRadius: 19,
      orbitSpeed: 0.24,
      baseAltitude: 6.0,
      state: 'soar',
    },
    {
      id: 4,
      kind: 'giant-bird',
      x: 84.0,
      y: 168.0,
      orbitRadius: 22,
      orbitSpeed: -0.2,
      baseAltitude: 6.6,
      state: 'soar',
    },
    // One rare Shadow Gorge Bat fluttering inside the deep climbable amphitheater chasm
    {
      id: 5,
      kind: 'canyon-bat',
      x: 186.5,
      y: 56.5,
      orbitRadius: 8.5,
      orbitSpeed: 0.92,
      baseAltitude: 2.3,
      state: 'flutter',
    },
  ];

  return spawns.map((s) => {
    const ground = getElevation(s.x, s.y);
    return {
      id: s.id,
      kind: s.kind,
      name: WILDLIFE_SPECS[s.kind].name,
      x: s.x,
      y: s.y,
      z: s.kind === 'wild-cat' ? ground : Math.max(ground, CANYON_RIM_Z - 1.2) + s.baseAltitude,
      vx: 0,
      vy: 0,
      angle: s.id * 1.3,
      wingPhase: s.id * 1.7,
      state: s.state,
      stateTimer: 2.2 + (s.id % 3),
      homeX: s.x,
      homeY: s.y,
      orbitRadius: s.orbitRadius,
      orbitSpeed: s.orbitSpeed,
      baseAltitude: s.baseAltitude,
      discovered: false,
    };
  });
}

/**
 * Advances passive canyon wildlife. They NEVER attack the player.
 * Returns the first newly discovered animal if the player spots one up close.
 */
export function stepCanyonWildlife(
  animals: WildlifeEntity[],
  playerX: number,
  playerY: number,
  dt: number,
  isSafeGround: (x: number, y: number) => boolean,
  getElevation: (x: number, y: number) => number
): WildlifeEntity | null {
  let newlyDiscovered: WildlifeEntity | null = null;

  for (let i = 0; i < animals.length; i++) {
    const w = animals[i];
    const dxToPlayer = playerX - w.x;
    const dyToPlayer = playerY - w.y;
    const distToPlayer = Math.hypot(dxToPlayer, dyToPlayer);

    if (!w.discovered && distToPlayer < 16.5) {
      w.discovered = true;
      if (!newlyDiscovered) newlyDiscovered = w;
    }

    if (w.kind === 'giant-bird') {
      w.angle += w.orbitSpeed * dt;
      w.wingPhase += dt * 3.1;
      const targetX = w.homeX + Math.cos(w.angle) * w.orbitRadius;
      const targetY = w.homeY + Math.sin(w.angle) * (w.orbitRadius * 0.72);
      w.vx = (targetX - w.x) * 1.8;
      w.vy = (targetY - w.y) * 1.8;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z = CANYON_RIM_Z - 1.2 + w.baseAltitude + Math.sin(w.wingPhase * 0.65) * 0.85;
      continue;
    }

    if (w.kind === 'canyon-bat') {
      w.angle += w.orbitSpeed * dt;
      w.wingPhase += dt * 13.5;
      // Looping figure-8 swoop inside the shaded canyon valley
      const targetX = w.homeX + Math.sin(w.angle) * w.orbitRadius;
      const targetY = w.homeY + Math.sin(w.angle * 2) * (w.orbitRadius * 0.55);
      w.vx = (targetX - w.x) * 2.6;
      w.vy = (targetY - w.y) * 2.6;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      const ground = getElevation(w.x, w.y);
      w.z = Math.max(ground + 1.4, ground + w.baseAltitude + Math.sin(w.wingPhase * 0.5) * 0.65);
      continue;
    }

    // Wild Cat (Canyon Cougar): shy, passive stalker on high red-rock rims — flees gracefully if approached
    w.wingPhase += dt * (w.state === 'flee' ? 9.5 : w.state === 'roam' ? 4.8 : 1.5);
    w.stateTimer -= dt;

    if (distToPlayer < 7.5) {
      w.state = 'flee';
      w.stateTimer = 2.4;
      const awayAng = Math.atan2(-dyToPlayer, -dxToPlayer);
      w.angle = awayAng;
    } else if (w.stateTimer <= 0) {
      if (w.state === 'pause') {
        w.state = 'roam';
        w.stateTimer = 2.6 + ((w.id * 17 + Math.floor(w.wingPhase)) % 4);
        const homeDist = Math.hypot(w.x - w.homeX, w.y - w.homeY);
        if (homeDist > w.orbitRadius + 3) {
          w.angle = Math.atan2(w.homeY - w.y, w.homeX - w.x);
        } else {
          w.angle += (((w.id * 31 + Math.floor(w.wingPhase * 10)) % 9) - 4) * 0.35;
        }
      } else {
        w.state = 'pause';
        w.stateTimer = 1.8 + (w.id % 2) * 1.1;
      }
    }

    if (w.state === 'roam' || w.state === 'flee') {
      const spd = w.state === 'flee' ? 4.4 : 1.75;
      const nx = w.x + Math.cos(w.angle) * spd * dt;
      const ny = w.y + Math.sin(w.angle) * spd * dt;
      const curElev = getElevation(w.x, w.y);
      const nextElev = getElevation(nx, ny);
      if (isSafeGround(nx, ny) && Math.abs(nextElev - curElev) <= 0.72) {
        w.vx = (nx - w.x) / Math.max(0.001, dt);
        w.vy = (ny - w.y) / Math.max(0.001, dt);
        w.x = nx;
        w.y = ny;
        w.z = nextElev;
      } else {
        // Turn gently away from cliffs or hoodoo walls
        w.angle += 1.45;
        w.vx = 0;
        w.vy = 0;
      }
    } else {
      w.vx = 0;
      w.vy = 0;
      w.z = getElevation(w.x, w.y);
    }
  }

  return newlyDiscovered;
}

/**
 * High-clarity 3D ASCII sprite sampler for rare passive canyon wildlife.
 */
export function sample3DWildlifeCell(
  kind: WildlifeKind,
  u: number,
  v: number,
  tSec: number,
  wingPhase: number
): WildlifeSpriteSample {
  const miss: WildlifeSpriteSample = {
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
  if (u < 0 || u > 1 || v < 0 || v > 1) return miss;

  const dx = u - 0.5;
  const adx = Math.abs(dx);

  if (kind === 'giant-bird') {
    // Colossal Canyon Condor with wide flapping wings, golden-white ruff, dark charcoal primary feathers
    const flap = Math.sin(wingPhase) * 0.14;
    const wingY = 0.46 + adx * adx * 0.48 + flap * (adx * 2.1);
    const wingThickness = Math.max(0.04, 0.13 - adx * 0.16);
    const inWing = adx >= 0.08 && adx <= 0.49 && Math.abs(v - wingY) < wingThickness;
    const inBody = adx < 0.12 && v > 0.34 && v < 0.66;
    const inTail = adx < 0.16 && v >= 0.62 && v < 0.77 && adx < (v - 0.56) * 0.85;
    const inHead = adx < 0.075 && v > 0.24 && v <= 0.38;

    if (inHead) {
      const beak = adx < 0.028 && v > 0.31;
      return {
        hit: true,
        ch: beak ? 118 : 111, // 'v' 'o'
        fr: beak ? 255 : 238,
        fg: beak ? 196 : 108,
        fb: beak ? 74 : 88,
        br: 48,
        bg: 22,
        bb: 18,
        bold: 1,
      };
    }
    if (inBody) {
      const ruff = v < 0.43;
      return {
        hit: true,
        ch: ruff ? 61 : 87, // '=' 'W'
        fr: ruff ? 250 : 76,
        fg: ruff ? 236 : 58,
        fb: ruff ? 210 : 50,
        br: ruff ? 96 : 26,
        bg: ruff ? 82 : 18,
        bb: ruff ? 66 : 16,
        bold: 1,
      };
    }
    if (inWing) {
      const featherTip = adx > 0.36;
      const leadingEdge = v < wingY;
      return {
        hit: true,
        ch: featherTip ? (dx < 0 ? 47 : 92) : leadingEdge ? 61 : 126, // '/' '\' '=' '~'
        fr: featherTip ? 238 : leadingEdge ? 124 : 88,
        fg: featherTip ? 212 : leadingEdge ? 82 : 62,
        fb: featherTip ? 178 : leadingEdge ? 64 : 52,
        br: 32,
        bg: 20,
        bb: 18,
        bold: leadingEdge ? 1 : 0,
      };
    }
    if (inTail) {
      return {
        hit: true,
        ch: 86, // 'V'
        fr: 102,
        fg: 74,
        fb: 60,
        br: 26,
        bg: 18,
        bb: 16,
        bold: 0,
      };
    }
    return miss;
  }

  if (kind === 'canyon-bat') {
    // Fluttering Shadow Gorge Bat with scalloped membrane wings & glowing golden eyes
    const flap = Math.sin(wingPhase) * 0.18;
    const wingCenterY = 0.48 + flap * (adx * 2.2) - Math.sin(adx * Math.PI * 2.1) * 0.08;
    const scallop = Math.abs(Math.sin(adx * 16)) * 0.05;
    const inWing =
      adx >= 0.09 &&
      adx <= 0.48 &&
      v > wingCenterY - 0.11 &&
      v < wingCenterY + 0.14 - scallop;
    const inBody = adx < 0.11 && v > 0.34 && v < 0.66;
    const inEar = adx > 0.045 && adx < 0.095 && v > 0.22 && v <= 0.36;

    if (inEar) {
      return {
        hit: true,
        ch: 94, // '^'
        fr: 168,
        fg: 124,
        fb: 214,
        br: 28,
        bg: 16,
        bb: 38,
        bold: 1,
      };
    }
    if (inBody) {
      const eye = v > 0.40 && v < 0.46 && adx > 0.025 && adx < 0.07;
      return {
        hit: true,
        ch: eye ? 42 : 77, // '*' 'M'
        fr: eye ? 255 : 138,
        fg: eye ? 216 : 96,
        fb: eye ? 86 : 168,
        br: 24,
        bg: 14,
        bb: 34,
        bold: eye ? 1 : 0,
      };
    }
    if (inWing) {
      const rib = Math.abs((adx * 9) % 1 - 0.5) < 0.14;
      return {
        hit: true,
        ch: rib ? (dx < 0 ? 47 : 92) : 126,
        fr: rib ? 164 : 112,
        fg: rib ? 108 : 74,
        fb: rib ? 194 : 142,
        br: 22,
        bg: 12,
        bb: 30,
        bold: rib ? 1 : 0,
      };
    }
    return miss;
  }

  // Wild Cat (Canyon Cougar): sleek tawny-ochre mountain lion standing in profile/three-quarter
  const stride = Math.sin(wingPhase) * 0.045;
  const inTorso = u > 0.26 && u < 0.74 && v > 0.44 && v < 0.67;
  const inHead = u > 0.14 && u < 0.34 && v > 0.31 && v < 0.52;
  const inEar =
    ((u > 0.16 && u < 0.22) || (u > 0.26 && u < 0.32)) && v > 0.23 && v <= 0.33;
  const inFrontLeg =
    (Math.abs(u - (0.31 + stride)) < 0.05 || Math.abs(u - (0.41 - stride)) < 0.045) &&
    v >= 0.64 &&
    v < 0.92;
  const inBackLeg =
    (Math.abs(u - (0.61 - stride)) < 0.05 || Math.abs(u - (0.70 + stride)) < 0.045) &&
    v >= 0.64 &&
    v < 0.92;
  const tailY = 0.52 + Math.sin((u - 0.72) * 9 + tSec * 3.2) * 0.09 + (u - 0.72) * 0.55;
  const inTail = u >= 0.72 && u < 0.95 && Math.abs(v - tailY) < 0.045;

  if (inEar) {
    return {
      hit: true,
      ch: 94, // '^'
      fr: 238,
      fg: 168,
      fb: 88,
      br: 78,
      bg: 44,
      bb: 20,
      bold: 1,
    };
  }
  if (inHead) {
    const eye = v > 0.37 && v < 0.43 && Math.abs(u - 0.21) < 0.03;
    const muzzle = u < 0.20 && v > 0.43;
    return {
      hit: true,
      ch: eye ? 42 : muzzle ? 111 : 79,
      fr: eye ? 255 : muzzle ? 248 : 234,
      fg: eye ? 236 : muzzle ? 222 : 164,
      fb: eye ? 98 : muzzle ? 176 : 86,
      br: 84,
      bg: 48,
      bb: 22,
      bold: 1,
    };
  }
  if (inTorso) {
    const belly = v > 0.60;
    return {
      hit: true,
      ch: belly ? 61 : 35, // '=' '#'
      fr: belly ? 246 : 226,
      fg: belly ? 214 : 154,
      fb: belly ? 156 : 78,
      br: 76,
      bg: 44,
      bb: 20,
      bold: belly ? 0 : 1,
    };
  }
  if (inFrontLeg || inBackLeg) {
    const paw = v > 0.85;
    return {
      hit: true,
      ch: paw ? 111 : 124,
      fr: paw ? 246 : 210,
      fg: paw ? 218 : 142,
      fb: paw ? 168 : 72,
      br: 62,
      bg: 36,
      bb: 18,
      bold: 0,
    };
  }
  if (inTail) {
    const tip = u > 0.88;
    return {
      hit: true,
      ch: 126, // '~'
      fr: tip ? 72 : 216,
      fg: tip ? 46 : 146,
      fb: tip ? 32 : 74,
      br: 54,
      bg: 30,
      bb: 16,
      bold: 1,
    };
  }

  return miss;
}

/**
 * Crisp 2.5D Isometric drawing helper for passive canyon wildlife (with altitude shadow).
 */
export function drawCrispWildlife25D(
  ctx: CanvasRenderingContext2D,
  w: WildlifeEntity,
  sx: number,
  sy: number,
  groundSy: number,
  tSec: number,
  tileScale = 1
): void {
  const s = Math.max(0.75, tileScale);

  // Soft ground shadow projected directly beneath animal
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 6, 0.36)';
  ctx.beginPath();
  if (w.kind === 'giant-bird') {
    ctx.ellipse(sx, groundSy + 2, 18 * s, 7 * s, 0, 0, Math.PI * 2);
  } else if (w.kind === 'canyon-bat') {
    ctx.ellipse(sx, groundSy + 2, 8 * s, 4 * s, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(sx, sy + 3 * s, 11 * s, 5 * s, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  if (w.kind === 'giant-bird') {
    const flap = Math.sin(w.wingPhase) * 9 * s;
    const span = 24 * s;
    ctx.translate(sx, sy);
    // Colossal dark-brown & cream condor wings
    ctx.fillStyle = '#3b241d';
    ctx.strokeStyle = '#e7c9a6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -3 * s);
    ctx.quadraticCurveTo(-span * 0.55, -10 * s + flap, -span, -2 * s + flap * 1.25);
    ctx.lineTo(-span * 0.72, 4 * s + flap * 0.7);
    ctx.lineTo(0, 5 * s);
    ctx.lineTo(span * 0.72, 4 * s + flap * 0.7);
    ctx.lineTo(span, -2 * s + flap * 1.25);
    ctx.quadraticCurveTo(span * 0.55, -10 * s + flap, 0, -3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White collar ruff & crimson head + golden beak
    ctx.fillStyle = '#f5e6cf';
    ctx.beginPath();
    ctx.arc(0, -3 * s, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc5848';
    ctx.beginPath();
    ctx.arc(0, -7 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-1.5 * s, -9 * s);
    ctx.lineTo(1.5 * s, -9 * s);
    ctx.lineTo(0, -12 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (w.kind === 'canyon-bat') {
    const flap = Math.sin(w.wingPhase) * 6 * s;
    const span = 12 * s;
    ctx.translate(sx, sy);
    ctx.fillStyle = '#3b224f';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -2 * s);
    ctx.quadraticCurveTo(-span * 0.5, -7 * s + flap, -span, flap);
    ctx.lineTo(-span * 0.45, 3 * s + flap * 0.4);
    ctx.lineTo(0, 4 * s);
    ctx.lineTo(span * 0.45, 3 * s + flap * 0.4);
    ctx.lineTo(span, flap);
    ctx.quadraticCurveTo(span * 0.5, -7 * s + flap, 0, -2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing amber bat eyes
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-2 * s, -2 * s, 1.6 * s, 1.6 * s);
    ctx.fillRect(0.6 * s, -2 * s, 1.6 * s, 1.6 * s);
    ctx.restore();
    return;
  }

  // Canyon Cougar (wild-cat)
  const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
  const stride = Math.sin(w.wingPhase) * 2.5 * s;
  ctx.translate(sx, sy);
  ctx.scale(facing, 1);

  // Sweeping curved tail
  ctx.strokeStyle = '#c8803c';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(-9 * s, -6 * s);
  ctx.quadraticCurveTo(-15 * s, -9 * s + Math.sin(tSec * 3) * 2, -17 * s, -3 * s);
  ctx.stroke();

  // Legs
  ctx.strokeStyle = '#b97030';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-6 * s, -3 * s);
  ctx.lineTo(-7 * s - stride, 3 * s);
  ctx.moveTo(5 * s, -3 * s);
  ctx.lineTo(6 * s + stride, 3 * s);
  ctx.stroke();

  // Tawny body
  ctx.fillStyle = '#e09648';
  ctx.strokeStyle = '#6c3b16';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, -6 * s, 10 * s, 4.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Alert head & ears
  ctx.fillStyle = '#ebb066';
  ctx.beginPath();
  ctx.arc(10 * s, -10 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(8 * s, -13 * s);
  ctx.lineTo(9.5 * s, -16.5 * s);
  ctx.lineTo(11.5 * s, -13 * s);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(11.5 * s, -11 * s, 1.8 * s, 1.6 * s);

  ctx.restore();
}
