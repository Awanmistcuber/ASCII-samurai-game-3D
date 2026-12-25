import { CrocodileEntity } from './crocodiles';
import { EnemyArchetype, EnemyEntity, STANCES } from './types';

export interface IsoEntityBounds {
  minPxX: number;
  minPxY: number;
  maxPxX: number;
  maxPxY: number;
}

export interface EnemyVisualSpec {
  primary: string;
  secondary: string;
  accent: string;
  trim: string;
  scale: number;
  shadowRx: number;
  shadowRy: number;
  labelOffsetY: number;
}

export const ENEMY_VISUAL_SPECS: Record<EnemyArchetype, EnemyVisualSpec> = {
  ashigaru: {
    primary: '#ea580c',
    secondary: '#261714',
    accent: '#fed7aa',
    trim: '#dc2626',
    scale: 1.0,
    shadowRx: 12,
    shadowRy: 6,
    labelOffsetY: 42,
  },
  ronin: {
    primary: '#f43f5e',
    secondary: '#1e1924',
    accent: '#e6c589',
    trim: '#991b1b',
    scale: 1.04,
    shadowRx: 13,
    shadowRy: 6.5,
    labelOffsetY: 44,
  },
  onmyoji: {
    primary: '#a855f7',
    secondary: '#241038',
    accent: '#f0abfc',
    trim: '#f8fafc',
    scale: 1.02,
    shadowRx: 12,
    shadowRy: 6,
    labelOffsetY: 45,
  },
  oni: {
    primary: '#ef4444',
    secondary: '#7f1d1d',
    accent: '#fde047',
    trim: '#fef3c7',
    scale: 1.24,
    shadowRx: 17,
    shadowRy: 8.5,
    labelOffsetY: 49,
  },
  kitsune: {
    primary: '#fef3c7',
    secondary: '#d97706',
    accent: '#fbbf24',
    trim: '#dc2626',
    scale: 1.04,
    shadowRx: 15,
    shadowRy: 7,
    labelOffsetY: 40,
  },
  tengu: {
    primary: '#dc2626',
    secondary: '#181826',
    accent: '#facc15',
    trim: '#f8fafc',
    scale: 1.08,
    shadowRx: 15,
    shadowRy: 7,
    labelOffsetY: 46,
  },
  kappa: {
    primary: '#4ade80',
    secondary: '#14532d',
    accent: '#7dd3fc',
    trim: '#facc15',
    scale: 0.96,
    shadowRx: 13,
    shadowRy: 6.5,
    labelOffsetY: 36,
  },
  yurei: {
    primary: '#a7f3d0',
    secondary: '#0f4c4a',
    accent: '#5eead4',
    trim: '#f8fafc',
    scale: 1.04,
    shadowRx: 11,
    shadowRy: 5,
    labelOffsetY: 44,
  },
  'yuki-onna': {
    primary: '#bae6fd',
    secondary: '#0c4a6e',
    accent: '#ffffff',
    trim: '#38bdf8',
    scale: 1.04,
    shadowRx: 12,
    shadowRy: 5.5,
    labelOffsetY: 45,
  },
  jorogumo: {
    primary: '#e11d48',
    secondary: '#1c1722',
    accent: '#f472b6',
    trim: '#fda4af',
    scale: 1.12,
    shadowRx: 18,
    shadowRy: 9,
    labelOffsetY: 40,
  },
  karakasa: {
    primary: '#f43f5e',
    secondary: '#fef3c7',
    accent: '#fde047',
    trim: '#9f1239',
    scale: 1.0,
    shadowRx: 11,
    shadowRy: 5.5,
    labelOffsetY: 44,
  },
  gashadokuro: {
    primary: '#f1f5f9',
    secondary: '#334155',
    accent: '#ef4444',
    trim: '#cbd5e1',
    scale: 1.36,
    shadowRx: 18,
    shadowRy: 9,
    labelOffsetY: 50,
  },
  'umi-bozu': {
    primary: '#38bdf8',
    secondary: '#0c1629',
    accent: '#fde047',
    trim: '#7dd3fc',
    scale: 1.3,
    shadowRx: 19,
    shadowRy: 9.5,
    labelOffsetY: 48,
  },
  'bengal-tiger': {
    primary: '#fb923c',
    secondary: '#1c1512',
    accent: '#fde047',
    trim: '#fff7ed',
    scale: 1.12,
    shadowRx: 18,
    shadowRy: 8,
    labelOffsetY: 34,
  },
  'sacred-peacock': {
    primary: '#2dd4bf',
    secondary: '#1d4ed8',
    accent: '#facc15',
    trim: '#34d399',
    scale: 1.12,
    shadowRx: 15,
    shadowRy: 7.5,
    labelOffsetY: 44,
  },
  'sacred-elephant': {
    primary: '#cbd5e1',
    secondary: '#64748b',
    accent: '#facc15',
    trim: '#dc2626',
    scale: 1.34,
    shadowRx: 21,
    shadowRy: 10.5,
    labelOffsetY: 44,
  },
  'king-cobra': {
    primary: '#4ade80',
    secondary: '#14532d',
    accent: '#facc15',
    trim: '#ef4444',
    scale: 1.02,
    shadowRx: 15,
    shadowRy: 7.5,
    labelOffsetY: 40,
  },
  'sacred-bull': {
    primary: '#f8fafc',
    secondary: '#94a3b8',
    accent: '#fb923c',
    trim: '#cbd5e1',
    scale: 1.18,
    shadowRx: 19,
    shadowRy: 8.5,
    labelOffsetY: 38,
  },
  yeti: {
    primary: '#f1f8ff',
    secondary: '#94b8d8',
    accent: '#38bdf8',
    trim: '#bae6fd',
    scale: 1.38,
    shadowRx: 20,
    shadowRy: 9.5,
    labelOffsetY: 56,
  },
  bigfoot: {
    primary: '#8b5a3c',
    secondary: '#422818',
    accent: '#f59e0b',
    trim: '#e2e8f0',
    scale: 1.42,
    shadowRx: 21,
    shadowRy: 10,
    labelOffsetY: 58,
  },
  'labyrinth-warden': {
    primary: '#dc2626',
    secondary: '#1e1b2e',
    accent: '#f59e0b',
    trim: '#fde68a',
    scale: 1.32,
    shadowRx: 18,
    shadowRy: 8.5,
    labelOffsetY: 54,
  },
};

export type IsoProjectFn = (
  wx: number,
  wy: number,
  wz: number
) => { x: number; y: number; depth: number };

/** Converts a world-space direction vector into isometric screen-space direction + horizontal facing sign */
function worldDirToIsoScreen(dx: number, dy: number): {
  sx: number;
  sy: number;
  angle: number;
  face: 1 | -1;
} {
  const rawX = dx - dy;
  const rawY = (dx + dy) * 0.5;
  const len = Math.hypot(rawX, rawY) || 1;
  const sx = rawX / len;
  const sy = rawY / len;
  return {
    sx,
    sy,
    angle: Math.atan2(sy, sx),
    face: sx >= -0.05 ? 1 : -1,
  };
}

function drawAttackSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
  aimAngle: number,
  color: string,
  width: number,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(cx, cy, radiusX, radiusY, 0, aimAngle - 0.95, aimAngle + 0.95);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.2, width * 0.42);
  ctx.beginPath();
  ctx.ellipse(cx, cy, radiusX * 0.92, radiusY * 0.92, 0, aimAngle - 0.72, aimAngle + 0.72);
  ctx.stroke();
  ctx.restore();
}

function drawGroundShockwave(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  rx: number,
  ry: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.globalAlpha *= 0.2;
  ctx.fill();
  ctx.restore();
}

/**
 * Renders each of the 18 enemies in Isometric 2.5D with a bespoke anatomical silhouette,
 * palette, idle/walk/hover cycle, windup telegraph pose, and archetype-specific attack animation.
 */
export function drawCrispEnemy25D(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyEntity,
  proj: IsoProjectFn,
  groundZ: number,
  hoverZ: number,
  tileWPx: number,
  tSec: number
): IsoEntityBounds {
  const spec = ENEMY_VISUAL_SPECS[enemy.archetype];
  const groundPt = proj(enemy.x, enemy.y, groundZ);
  const bodyPt = proj(enemy.x, enemy.y, groundZ + hoverZ);
  const s = (tileWPx / 42) * spec.scale;

  const isDying = enemy.state === 'dying';
  const dyingProg = isDying ? Math.max(0, Math.min(1, 1 - enemy.koTimer / 0.26)) : 0;
  const dyingFade = isDying ? Math.max(0, 1 - dyingProg) : 1;
  const dyingScale = isDying ? 1 + dyingProg * 0.42 : 1;

  const isWindup = enemy.state === 'windup';
  const isAttack = enemy.state === 'attack';
  const isStagger = enemy.state === 'stagger';
  const hit = enemy.hitFlash > 0 || (isDying && dyingProg < 0.35);

  const dir = worldDirToIsoScreen(enemy.facingX || 1, enemy.facingY || 0);
  const f = dir.face;

  // Motion & combat pose factors
  const stride = isDying ? 0 : Math.sin(enemy.walkCycle * 6.5);
  const hopBob =
    isDying
      ? 0
      : enemy.archetype === 'karakasa'
        ? Math.abs(Math.sin(enemy.walkCycle * 5.2 + tSec * 3.2)) * 9.5 * s
        : Math.abs(Math.sin(enemy.walkCycle * 3.2)) * 2.8 * s;

  const windupPulse = isWindup ? 0.5 + 0.5 * Math.sin(tSec * 24) : 0;
  const lungeOffset = isAttack ? 7.5 * s : isWindup ? -3.2 * s : isStagger ? -4.5 * s : 0;
  const ex = bodyPt.x + dir.sx * lungeOffset;
  const ey = bodyPt.y - hopBob + dir.sy * lungeOffset * 0.45;

  const cPrim = hit ? '#ffffff' : spec.primary;
  const cSec = hit ? '#f8fafc' : spec.secondary;
  const cAcc = hit ? '#ffffff' : spec.accent;
  const cTrim = hit ? '#ffffff' : spec.trim;

  ctx.save();
  ctx.globalAlpha = dyingFade;

  // 1. Ground Contact Shadow
  ctx.fillStyle = 'rgba(4, 10, 14, 0.56)';
  ctx.beginPath();
  ctx.ellipse(
    groundPt.x,
    groundPt.y + 2 * s,
    spec.shadowRx * s * dyingScale,
    spec.shadowRy * s * dyingScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // 2. Elemental Aura Ring when afflicted by Kaze / Hi / Rai
  if (enemy.appliedElement && !isDying) {
    const elemHex = STANCES[enemy.appliedElement].colorHex;
    ctx.strokeStyle = elemHex;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.65 * dyingFade;
    ctx.beginPath();
    ctx.ellipse(groundPt.x, groundPt.y + 2 * s, (spec.shadowRx + 5) * s, (spec.shadowRy + 2.5) * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = dyingFade;
  }

  // 3. Windup Danger Telegraph Ring on ground
  if (isWindup) {
    ctx.strokeStyle = `rgba(244, 63, 94, ${(0.5 + 0.5 * windupPulse).toFixed(2)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(
      groundPt.x,
      groundPt.y + 2 * s,
      (spec.shadowRx + 8 + windupPulse * 3) * s,
      (spec.shadowRy + 4 + windupPulse * 1.5) * s,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  // Apply gentle death burst scale around enemy anchor
  ctx.save();
  ctx.translate(ex, ey);
  if (dyingScale !== 1) ctx.scale(dyingScale, dyingScale);
  if (isStagger) ctx.rotate(-f * 0.14);

  // 4. Archetype-Specific Bespoke 2.5D Anatomical Silhouette & Attack Animation
  switch (enemy.archetype) {
    case 'ashigaru': {
      // Striding armored legs
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 3 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.5 * s, -7 * s);
      ctx.lineTo(-4.5 * s + stride * 3 * s, 1 * s);
      ctx.moveTo(3.5 * s, -7 * s);
      ctx.lineTo(4.5 * s - stride * 3 * s, 1 * s);
      ctx.stroke();

      // Lacquered Do cuirass & kusazuri skirt
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7 * s, -22 * s);
      ctx.lineTo(7 * s, -22 * s);
      ctx.lineTo(9 * s, -6 * s);
      ctx.lineTo(-9 * s, -6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Chest armor plates
      ctx.fillStyle = cPrim;
      ctx.fillRect(-6 * s, -19 * s, 12 * s, 3 * s);
      ctx.fillRect(-6.5 * s, -14 * s, 13 * s, 2.6 * s);

      // Head + Conical Jingasa steel hat
      ctx.fillStyle = '#d6c3a5';
      ctx.beginPath();
      ctx.arc(0, -25.5 * s, 4.2 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -35 * s);
      ctx.lineTo(13 * s, -26.5 * s);
      ctx.quadraticCurveTo(0, -23.5 * s, -13 * s, -26.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson crest badge
      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.arc(f * 2.5 * s, -29.5 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();

      // Long Yari Spear (retracts on windup, thrusts forward on attack)
      const thrust = isAttack ? 12 * s : isWindup ? -6 * s : 0;
      const spearAng = dir.angle;
      const sx0 = -Math.cos(spearAng) * (12 * s - thrust);
      const sy0 = -15 * s - Math.sin(spearAng) * (7 * s - thrust * 0.5);
      const sx1 = Math.cos(spearAng) * (22 * s + thrust);
      const sy1 = -15 * s + Math.sin(spearAng) * (12 * s + thrust * 0.5);

      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(sx1, sy1);
      ctx.stroke();

      // Steel spearhead + crimson tassel
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(sx1 - Math.cos(spearAng) * 6 * s, sy1 - Math.sin(spearAng) * 3.5 * s);
      ctx.lineTo(sx1 + Math.cos(spearAng) * 4 * s, sy1 + Math.sin(spearAng) * 2.2 * s);
      ctx.stroke();

      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.arc(sx1 - Math.cos(spearAng) * 7 * s, sy1 - Math.sin(spearAng) * 4 * s, 2.5 * s, 0, Math.PI * 2);
      ctx.fill();

      if (isAttack) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3.2 * s;
        ctx.beginPath();
        ctx.moveTo(sx1 - Math.cos(spearAng) * 14 * s, sy1 - Math.sin(spearAng) * 8 * s);
        ctx.lineTo(sx1 + Math.cos(spearAng) * 10 * s, sy1 + Math.sin(spearAng) * 5.5 * s);
        ctx.stroke();
      }
      break;
    }

    case 'ronin': {
      // Wide hakama trousers
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -12 * s);
      ctx.lineTo(6 * s, -12 * s);
      ctx.lineTo(9 * s - stride * 2 * s, 1 * s);
      ctx.lineTo(1.5 * s, 1 * s);
      ctx.lineTo(0, -6 * s);
      ctx.lineTo(-1.5 * s, 1 * s);
      ctx.lineTo(-9 * s + stride * 2 * s, 1 * s);
      ctx.closePath();
      ctx.fill();

      // Flowing tattered haori cape
      const capeWave = Math.sin(tSec * 7 + enemy.id) * 3 * s;
      ctx.fillStyle = hit ? '#ffffff' : '#2a1d2a';
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-f * 5 * s, -22 * s);
      ctx.lineTo(-f * 15 * s, -9 * s + capeWave);
      ctx.lineTo(-f * 8 * s, -4 * s - capeWave * 0.5);
      ctx.lineTo(f * 5 * s, -10 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Torso + crimson obi sash
      ctx.fillStyle = cSec;
      ctx.fillRect(-6.5 * s, -24 * s, 13 * s, 13 * s);
      ctx.fillStyle = cPrim;
      ctx.fillRect(-7 * s, -15 * s, 14 * s, 3.2 * s);

      // Cursed Ronin glowing eyes under wide woven straw kasa
      ctx.fillStyle = '#0f0c12';
      ctx.beginPath();
      ctx.arc(0, -26 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(f * 1.2 * s - 2.2 * s, -26.5 * s, 2 * s, 1.8 * s);
      ctx.fillRect(f * 1.2 * s + 1.2 * s, -26.5 * s, 2 * s, 1.8 * s);

      // Wide conical straw kasa hat
      ctx.fillStyle = cAcc;
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -37 * s);
      ctx.lineTo(15.5 * s, -27 * s);
      ctx.quadraticCurveTo(0, -23.5 * s, -15.5 * s, -27 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cursed Katana (drawn low in iaijutsu stance on windup, sweeping crimson arc on attack)
      const bladeAng = isAttack ? dir.angle + 0.9 : isWindup ? dir.angle - 1.4 : dir.angle + 0.35;
      const hx = Math.cos(bladeAng) * 6 * s;
      const hy = -17 * s + Math.sin(bladeAng) * 3 * s;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 4 * s;
      ctx.globalAlpha = 0.4 * dyingFade;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(bladeAng) * 22 * s, hy + Math.sin(bladeAng) * 12 * s);
      ctx.stroke();
      ctx.globalAlpha = dyingFade;

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + Math.cos(bladeAng) * 21 * s, hy + Math.sin(bladeAng) * 11.5 * s);
      ctx.stroke();

      if (isAttack) {
        drawAttackSlashArc(ctx, 0, -16 * s, 28 * s, 15 * s, dir.angle, '#f43f5e', 5.2 * s, 0.92);
      }
      break;
    }

    case 'onmyoji': {
      // Ceremonial kariginu layered robe
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7 * s, -24 * s);
      ctx.lineTo(7 * s, -24 * s);
      ctx.lineTo(12 * s, 0);
      ctx.lineTo(-12 * s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White inner ceremonial lapel & wide sleeves
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.moveTo(0, -23 * s);
      ctx.lineTo(4 * s, -15 * s);
      ctx.lineTo(0, -10 * s);
      ctx.lineTo(-4 * s, -15 * s);
      ctx.closePath();
      ctx.fill();

      const sleeveLift = isWindup || isAttack ? -5 * s : Math.sin(tSec * 4) * 1.5 * s;
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.ellipse(-10 * s, -17 * s + sleeveLift, 4.5 * s, 7 * s, 0.25, 0, Math.PI * 2);
      ctx.ellipse(10 * s, -17 * s + sleeveLift, 4.5 * s, 7 * s, -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Head + Tall black Eboshi court hat
      ctx.fillStyle = '#e5d5c5';
      ctx.beginPath();
      ctx.arc(0, -27 * s, 4.4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#110b1c';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-4.5 * s, -29.5 * s);
      ctx.lineTo(-3 * s, -41 * s);
      ctx.lineTo(3.5 * s, -40 * s);
      ctx.lineTo(4.5 * s, -29.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Orbiting paper Ofuda talisman seals
      for (let t = 0; t < 3; t++) {
        const ang = tSec * 3.2 + (t * Math.PI * 2) / 3;
        const ox = Math.cos(ang) * 16 * s;
        const oy = -19 * s + Math.sin(ang) * 6 * s;
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = cPrim;
        ctx.lineWidth = 1;
        ctx.fillRect(ox - 2.2 * s, oy - 4 * s, 4.4 * s, 8 * s);
        ctx.strokeRect(ox - 2.2 * s, oy - 4 * s, 4.4 * s, 8 * s);
      }

      // Glowing magic seal on windup/attack
      if (isWindup || isAttack) {
        ctx.strokeStyle = cAcc;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dir.sx * 12 * s, -18 * s + dir.sy * 5 * s, (isAttack ? 11 : 7) * s, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'oni': {
      // Heavy stomping demon legs + tiger-pelt loincloth
      ctx.fillStyle = cSec;
      ctx.fillRect(-9 * s, -9 * s + stride * 2 * s, 6 * s, 10 * s);
      ctx.fillRect(3 * s, -9 * s - stride * 2 * s, 6 * s, 10 * s);

      // Massive broad crimson torso
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-12.5 * s, -30 * s, 25 * s, 21 * s, 6 * s);
      ctx.fill();
      ctx.stroke();

      // Tiger-pelt loincloth with black stripes
      ctx.fillStyle = cAcc;
      ctx.fillRect(-10.5 * s, -12 * s, 21 * s, 6.5 * s);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(-7 * s, -12 * s, 2 * s, 6.5 * s);
      ctx.fillRect(-1 * s, -12 * s, 2 * s, 6.5 * s);
      ctx.fillRect(5 * s, -12 * s, 2 * s, 6.5 * s);

      // Fanged Oni Head + wild white mane
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.arc(0, -33 * s, 9.5 * s, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.arc(0, -32 * s, 7.2 * s, 0, Math.PI * 2);
      ctx.fill();

      // Twin curved ivory/gold horns
      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.moveTo(-5.5 * s, -37 * s);
      ctx.lineTo(-10.5 * s, -46 * s);
      ctx.lineTo(-2 * s, -38.5 * s);
      ctx.moveTo(5.5 * s, -37 * s);
      ctx.lineTo(10.5 * s, -46 * s);
      ctx.lineTo(2 * s, -38.5 * s);
      ctx.fill();

      // Glowing yellow eyes & tusks
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-4 * s, -33.5 * s, 2.5 * s, 2 * s);
      ctx.fillRect(1.5 * s, -33.5 * s, 2.5 * s, 2 * s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3.5 * s, -29 * s, 1.8 * s, 2.2 * s);
      ctx.fillRect(1.8 * s, -29 * s, 1.8 * s, 2.2 * s);

      // Massive Iron-Studded Kanabo War Club (raises high on windup, slams ground on attack!)
      const clubAngle = isWindup ? -Math.PI * 0.72 : isAttack ? dir.angle : -f * 0.35;
      const cx0 = f * 10 * s;
      const cy0 = -22 * s;
      const cx1 = cx0 + Math.cos(clubAngle) * 23 * s;
      const cy1 = cy0 + Math.sin(clubAngle) * 18 * s;

      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx0, cy0);
      ctx.lineTo(cx1, cy1);
      ctx.stroke();

      // Iron studs along club head
      ctx.fillStyle = '#fef08a';
      for (let k = 0.45; k <= 0.95; k += 0.22) {
        const px = cx0 + (cx1 - cx0) * k;
        const py = cy0 + (cy1 - cy0) * k;
        ctx.beginPath();
        ctx.arc(px, py, 1.6 * s, 0, Math.PI * 2);
        ctx.fill();
      }

      if (isAttack) {
        drawGroundShockwave(ctx, dir.sx * 14 * s, dir.sy * 8 * s, 28 * s, 14 * s, '#fb7185', 0.9);
      }
      break;
    }

    case 'kitsune': {
      // Fan of 5 sinuous waving golden-tipped fox tails behind body
      for (let t = -2; t <= 2; t++) {
        const wave = Math.sin(tSec * 5.2 + t * 0.8 + enemy.id) * 4 * s;
        const baseX = -f * 6 * s;
        const baseY = -12 * s;
        const tipX = -f * (22 + Math.abs(t) * 2) * s + wave * 0.4;
        const tipY = -20 * s + t * 5.2 * s + wave;
        ctx.strokeStyle = cPrim;
        ctx.lineWidth = 4.2 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(baseX, baseY);
        ctx.quadraticCurveTo(-f * 15 * s, baseY + t * 3 * s - 5 * s, tipX, tipY);
        ctx.stroke();

        // Golden flame tip on each tail
        ctx.fillStyle = cAcc;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.4 * s, 0, Math.PI * 2);
        ctx.fill();
      }

      // Lithe fox legs
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 2.4 * s;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -7 * s);
      ctx.lineTo(-7 * s + stride * 3 * s, 1 * s);
      ctx.moveTo(6 * s, -7 * s);
      ctx.lineTo(7 * s - stride * 3 * s, 1 * s);
      ctx.stroke();

      // Sleek white-cream fox body & red shrine scarf
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -13 * s, 10.5 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = cTrim;
      ctx.fillRect(f * 3 * s - 4 * s, -17 * s, 8 * s, 3.5 * s);

      // Pointed fox head, snout & tall pointed ears
      const hx = f * 7 * s;
      const hy = -21 * s;
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.moveTo(hx - f * 5 * s, hy - 3 * s);
      ctx.lineTo(hx + f * 9 * s, hy + 1 * s);
      ctx.lineTo(hx - f * 3 * s, hy + 5 * s);
      ctx.closePath();
      ctx.fill();

      // Tall fox ears with red inner ear
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.moveTo(hx - f * 4 * s, hy - 3 * s);
      ctx.lineTo(hx - f * 7 * s, hy - 12 * s);
      ctx.lineTo(hx - f * 1 * s, hy - 4 * s);
      ctx.moveTo(hx, hy - 3 * s);
      ctx.lineTo(hx + f * 2 * s, hy - 12 * s);
      ctx.lineTo(hx + f * 4 * s, hy - 3 * s);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(hx + f * 1.5 * s, hy - 1 * s, 2.2 * s, 1.8 * s);

      // Orbiting Kitsunebi foxfire orbs
      for (let o = 0; o < 2; o++) {
        const a = tSec * 4.5 + o * Math.PI;
        const ox = Math.cos(a) * 16 * s;
        const oy = -24 * s + Math.sin(a) * 5 * s;
        ctx.fillStyle = isAttack || isWindup ? '#fef08a' : '#fb923c';
        ctx.beginPath();
        ctx.arc(ox, oy, (isAttack ? 4.2 : 2.8) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'tengu': {
      // Articulated flapping black raven wings
      const flap = Math.sin(tSec * 9.5 + enemy.id) * 9 * s;
      ctx.fillStyle = cSec;
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.4;
      // Left wing
      ctx.beginPath();
      ctx.moveTo(-4 * s, -22 * s);
      ctx.quadraticCurveTo(-18 * s, -34 * s + flap, -26 * s, -20 * s + flap * 1.2);
      ctx.lineTo(-16 * s, -15 * s + flap * 0.4);
      ctx.lineTo(-5 * s, -15 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Right wing
      ctx.beginPath();
      ctx.moveTo(4 * s, -22 * s);
      ctx.quadraticCurveTo(18 * s, -34 * s + flap, 26 * s, -20 * s + flap * 1.2);
      ctx.lineTo(16 * s, -15 * s + flap * 0.4);
      ctx.lineTo(5 * s, -15 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Yamabushi white robe + red sash
      ctx.fillStyle = cTrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-6.5 * s, -24 * s, 13 * s, 17 * s, 3 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cPrim;
      ctx.fillRect(-6.5 * s, -17 * s, 13 * s, 3 * s);

      // Crimson Tengu mask + sharp jutting beak/nose + Tokin pillbox cap
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.arc(0, -28 * s, 5.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.moveTo(f * 3 * s, -28.5 * s);
      ctx.lineTo(f * 11 * s, -27 * s);
      ctx.lineTo(f * 3 * s, -25.5 * s);
      ctx.closePath();
      ctx.fill();
      // Tokin cap
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-2.5 * s, -35.5 * s, 5 * s, 3.2 * s);
      // Glowing gold eyes
      ctx.fillStyle = cAcc;
      ctx.fillRect(f * 1.5 * s - 1 * s, -29.5 * s, 2.2 * s, 1.8 * s);

      // Feathered Gale Fan (Hauchiwa) sweeping wind arc on attack
      const fanX = f * 11 * s;
      const fanY = -17 * s;
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(fanX, fanY, 6 * s, -Math.PI * 0.75, Math.PI * 0.35);
      ctx.lineTo(fanX, fanY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (isAttack) {
        drawAttackSlashArc(ctx, 0, -18 * s, 26 * s, 14 * s, dir.angle, '#5eead4', 4.5 * s, 0.9);
      }
      break;
    }

    case 'kappa': {
      // Squat webbed amphibious feet
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.ellipse(-5 * s + stride * 2.5 * s, 0, 4 * s, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(5 * s - stride * 2.5 * s, 0, 4 * s, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ridged dark-emerald turtle shell on back
      ctx.fillStyle = cSec;
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-f * 4 * s, -13 * s, 9 * s, 10 * s, -f * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hunched bright-green torso
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.ellipse(f * 2 * s, -12 * s, 7.5 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head + Duck-like yellow beak + glowing aqua water dish (sara) on crown
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.arc(f * 3 * s, -22 * s, 6.2 * s, 0, Math.PI * 2);
      ctx.fill();

      // Glowing water dish on skull
      ctx.fillStyle = cAcc;
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(f * 3 * s, -27.2 * s, 5.2 * s, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Yellow beak
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.moveTo(f * 7 * s, -22 * s);
      ctx.lineTo(f * 13.5 * s, -20.5 * s);
      ctx.lineTo(f * 7 * s, -19 * s);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(f * 5.5 * s - 1 * s, -23.5 * s, 2 * s, 2 * s);

      if (isAttack) {
        drawAttackSlashArc(ctx, f * 5 * s, -14 * s, 18 * s, 10 * s, dir.angle, '#4ade80', 3.6 * s, 0.88);
      }
      break;
    }

    case 'yurei': {
      // Translucent swaying spectral mist tail (legless Edo ghost!)
      const sway = Math.sin(tSec * 4.5 + enemy.id) * 4 * s;
      ctx.fillStyle = cPrim;
      ctx.globalAlpha = 0.82 * dyingFade;
      ctx.beginPath();
      ctx.moveTo(-8 * s, -24 * s);
      ctx.lineTo(8 * s, -24 * s);
      ctx.quadraticCurveTo(10 * s, -10 * s, sway, 3 * s);
      ctx.quadraticCurveTo(-10 * s, -10 * s, -8 * s, -24 * s);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = dyingFade;

      // Dangling pale burial kimono sleeves
      ctx.strokeStyle = cTrim;
      ctx.lineWidth = 3.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6 * s, -20 * s);
      ctx.lineTo(-12 * s, -11 * s + sway * 0.3);
      ctx.moveTo(6 * s, -20 * s);
      ctx.lineTo(12 * s, -11 * s - sway * 0.3);
      ctx.stroke();

      // Long flowing jet-black hair + pale face + white triangular Hitaikakushi spirit headband
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.ellipse(0, -25 * s, 7 * s, 9.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.arc(f * 1 * s, -27 * s, 4.6 * s, 0, Math.PI * 2);
      ctx.fill();

      // Iconic white triangular forehead cloth
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -35.5 * s);
      ctx.lineTo(4.2 * s, -30 * s);
      ctx.lineTo(-4.2 * s, -30 * s);
      ctx.closePath();
      ctx.fill();

      // Eerie glowing jade eyes
      ctx.fillStyle = cAcc;
      ctx.fillRect(-2 * s, -27.5 * s, 1.8 * s, 1.8 * s);
      ctx.fillRect(1.5 * s, -27.5 * s, 1.8 * s, 1.8 * s);

      // Orbiting Hitodama jade ghost flames
      for (let k = -1; k <= 1; k += 2) {
        const wy = -22 * s + Math.sin(tSec * 5 + k) * 4 * s;
        ctx.fillStyle = cAcc;
        ctx.beginPath();
        ctx.arc(k * 15 * s, wy, (isAttack ? 4.2 : 2.8) * s, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'yuki-onna': {
      // Flowing frost-blue layered kimono skirt tapering to swirling snow mist
      const drift = Math.sin(tSec * 3.8 + enemy.id) * 3.5 * s;
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -25 * s);
      ctx.lineTo(6 * s, -25 * s);
      ctx.lineTo(13 * s + drift * 0.4, 0);
      ctx.quadraticCurveTo(0, 3 * s, -13 * s + drift * 0.4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Frost-white kimono sash & outer collar
      ctx.fillStyle = '#f0f9ff';
      ctx.fillRect(-6 * s, -16 * s, 12 * s, 3 * s);

      // Pale face, midnight hair, and crystalline ice crown
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -29 * s, 6.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0f9ff';
      ctx.beginPath();
      ctx.arc(f * 0.8 * s, -28 * s, 4.4 * s, 0, Math.PI * 2);
      ctx.fill();

      // Ice crystal crown spikes
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(-4 * s, -34 * s);
      ctx.lineTo(0, -41 * s);
      ctx.lineTo(4 * s, -34 * s);
      ctx.closePath();
      ctx.fill();

      // Orbiting 6-point frost crystals
      for (let i = 0; i < 3; i++) {
        const a = tSec * 2.8 + (i * Math.PI * 2) / 3;
        const cx = Math.cos(a) * 16 * s;
        const cy = -18 * s + Math.sin(a) * 6 * s;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - 3 * s, cy);
        ctx.lineTo(cx + 3 * s, cy);
        ctx.moveTo(cx, cy - 3 * s);
        ctx.lineTo(cx, cy + 3 * s);
        ctx.stroke();
      }

      if (isAttack) {
        drawGroundShockwave(ctx, 0, 0, 24 * s, 12 * s, '#7dd3fc', 0.85);
      }
      break;
    }

    case 'jorogumo': {
      // 6 articulated scuttling obsidian spider legs!
      ctx.strokeStyle = '#18131d';
      ctx.lineWidth = 2.4 * s;
      ctx.lineCap = 'round';
      for (let side = -1; side <= 1; side += 2) {
        for (let leg = 0; leg < 3; leg++) {
          const gait = Math.sin(enemy.walkCycle * 8 + leg * 1.8 + (side > 0 ? 0 : Math.PI)) * 3.5 * s;
          const baseX = side * 5 * s;
          const baseY = -10 * s + leg * 2.5 * s;
          const kneeX = side * (14 + leg * 2) * s;
          const kneeY = -16 * s + leg * 2 * s + gait * 0.4;
          const footX = side * (17 + leg * 1.5) * s + gait;
          const footY = -1 * s + leg * 1.5 * s;
          ctx.beginPath();
          ctx.moveTo(baseX, baseY);
          ctx.lineTo(kneeX, kneeY);
          ctx.lineTo(footX, footY);
          ctx.stroke();
          // Crimson joint highlight
          ctx.fillStyle = cPrim;
          ctx.beginPath();
          ctx.arc(kneeX, kneeY, 1.5 * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Bulbous glossy spider abdomen behind torso with crimson hourglass
      const abX = -f * 8 * s;
      const abY = -13 * s;
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(abX, abY, 10.5 * s, 8.5 * s, -f * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.moveTo(abX - 3 * s, abY - 3 * s);
      ctx.lineTo(abX + 3 * s, abY - 3 * s);
      ctx.lineTo(abX - 3 * s, abY + 3 * s);
      ctx.lineTo(abX + 3 * s, abY + 3 * s);
      ctx.closePath();
      ctx.fill();

      // Upper scarlet kimono torso & spider-queen head
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.roundRect(f * 3 * s - 5 * s, -24 * s, 10 * s, 12 * s, 3 * s);
      ctx.fill();
      ctx.fillStyle = '#fde8ef';
      ctx.beginPath();
      ctx.arc(f * 3 * s, -28 * s, 4.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cAcc;
      ctx.fillRect(f * 3 * s - 2 * s, -28.5 * s, 1.8 * s, 1.8 * s);
      ctx.fillRect(f * 3 * s + 1.2 * s, -28.5 * s, 1.8 * s, 1.8 * s);

      if (isAttack) {
        drawAttackSlashArc(ctx, f * 6 * s, -16 * s, 22 * s, 11 * s, dir.angle, '#f472b6', 3.8 * s, 0.9);
      }
      break;
    }

    case 'karakasa': {
      // Single hopping leg + wooden Geta sandal!
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.moveTo(0, -14 * s);
      ctx.lineTo(0, -1 * s);
      ctx.stroke();
      // Wooden geta sandal platform + twin teeth
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-5 * s, -2.5 * s, 10 * s, 2.8 * s);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-3.5 * s, 0, 2 * s, 2.5 * s);
      ctx.fillRect(1.5 * s, 0, 2 * s, 2.5 * s);

      // Ribbed Red & Cream Paper Umbrella Canopy (tilts playfully as it hops)
      const tilt = Math.sin(enemy.walkCycle * 5 + tSec * 3) * 0.14;
      ctx.save();
      ctx.translate(0, -15 * s);
      ctx.rotate(tilt);

      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -21 * s);
      ctx.quadraticCurveTo(15 * s, -15 * s, 16 * s, 0);
      ctx.quadraticCurveTo(0, 4 * s, -16 * s, 0);
      ctx.quadraticCurveTo(-15 * s, -15 * s, 0, -21 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cream alternating paper panels
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.moveTo(0, -20 * s);
      ctx.lineTo(-5 * s, 1.5 * s);
      ctx.lineTo(5 * s, 1.5 * s);
      ctx.closePath();
      ctx.fill();

      // ONE Giant Central Eye on the canopy
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -8 * s, 5.2 * s, 3.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(f * 1.4 * s, -8 * s, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();

      // Long Wagging Curled Crimson Tongue (whips out far on attack!)
      const tongueReach = isAttack ? 18 * s : 9 * s;
      const wag = Math.sin(tSec * 12) * 3.2 * s;
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.2 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f * 2 * s, -1 * s);
      ctx.quadraticCurveTo(f * (tongueReach * 0.55), 4 * s + wag, f * tongueReach, -2 * s - wag * 0.5);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'gashadokuro': {
      // Colossal Skeleton Spine, Pelvis & Ribcage!
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(0, -4 * s);
      ctx.lineTo(0, -28 * s);
      ctx.stroke();

      // Curved bone ribs
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 2.3 * s;
      for (let r = 0; r < 4; r++) {
        const ry = -24 * s + r * 4.2 * s;
        const rw = (11.5 - r * 1.2) * s;
        ctx.beginPath();
        ctx.ellipse(0, ry, rw, 2.4 * s, 0, Math.PI * 0.1, Math.PI * 0.9);
        ctx.stroke();
      }

      // Articulated giant skeletal arms & claws
      const armLift = isWindup ? -11 * s : isAttack ? 6 * s : Math.sin(tSec * 3.5) * 2.5 * s;
      ctx.strokeStyle = cTrim;
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.moveTo(-10 * s, -24 * s);
      ctx.lineTo(-17 * s, -16 * s + armLift);
      ctx.lineTo(-14 * s, -6 * s + armLift);
      ctx.moveTo(10 * s, -24 * s);
      ctx.lineTo(17 * s, -16 * s + armLift);
      ctx.lineTo(14 * s, -6 * s + armLift);
      ctx.stroke();

      // Giant Cracked Skull with Hinged Chattering Jaw
      const jawDrop = isWindup || isAttack ? 5 * s : Math.abs(Math.sin(tSec * 6)) * 2 * s;
      // Lower jaw
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.roundRect(-6 * s, -31 * s + jawDrop, 12 * s, 5 * s, 2 * s);
      ctx.fill();

      // Upper cranium
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, -37 * s, 9.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hollow dark eye sockets with blazing crimson embers
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(-3.6 * s, -37 * s, 2.7 * s, 0, Math.PI * 2);
      ctx.arc(3.6 * s, -37 * s, 2.7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.arc(-3.6 * s, -37 * s, 1.4 * s, 0, Math.PI * 2);
      ctx.arc(3.6 * s, -37 * s, 1.4 * s, 0, Math.PI * 2);
      ctx.fill();

      if (isAttack) {
        drawGroundShockwave(ctx, 0, 2 * s, 32 * s, 16 * s, '#f8fafc', 0.88);
      }
      break;
    }

    case 'umi-bozu': {
      // Swirling Abyssal Seafoam Base Ring
      const surge = Math.sin(tSec * 5 + enemy.id) * 2.5 * s;
      ctx.strokeStyle = cTrim;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 1 * s, 17 * s + surge, 8 * s + surge * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Towering Black-Ink Sea Column Body
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-15 * s, 1 * s);
      ctx.quadraticCurveTo(-13 * s, -16 * s, -10 * s, -32 * s);
      ctx.arc(0, -32 * s, 10 * s, Math.PI, 0);
      ctx.quadraticCurveTo(13 * s, -16 * s, 15 * s, 1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Writhing Abyssal Water Tentacles on either side
      for (let side = -1; side <= 1; side += 2) {
        const w = Math.sin(tSec * 5.5 + side * 2) * 4 * s;
        ctx.strokeStyle = cPrim;
        ctx.lineWidth = 3.2 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * 10 * s, -16 * s);
        ctx.quadraticCurveTo(side * 19 * s, -22 * s + w, side * 21 * s, -11 * s - w);
        ctx.stroke();
      }

      // Piercing Twin Golden Sea-Monk Eyes
      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.ellipse(-3.6 * s, -33 * s, 2.6 * s, 1.8 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(3.6 * s, -33 * s, 2.6 * s, 1.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isAttack) {
        drawGroundShockwave(ctx, 0, 2 * s, 30 * s, 15 * s, '#38bdf8', 0.92);
      }
      break;
    }

    case 'bengal-tiger': {
      // Quadruped Royal Bengal Tiger oriented along facing direction!
      const tailWave = Math.sin(tSec * 6.5 + enemy.id) * 5 * s;
      // Curling striped tail
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 3 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-f * 12 * s, -12 * s);
      ctx.quadraticCurveTo(-f * 20 * s, -19 * s + tailWave, -f * 23 * s, -12 * s + tailWave * 0.6);
      ctx.stroke();

      // 4 Articulated galloping paws
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(-f * 9 * s, -9 * s);
      ctx.lineTo(-f * 11 * s - stride * 4 * s, 1 * s);
      ctx.moveTo(-f * 5 * s, -9 * s);
      ctx.lineTo(-f * 5 * s + stride * 4 * s, 1 * s);
      ctx.moveTo(f * 6 * s, -9 * s);
      ctx.lineTo(f * 8 * s + stride * 4 * s, 1 * s);
      ctx.moveTo(f * 9 * s, -9 * s);
      ctx.lineTo(f * 12 * s - stride * 4 * s, 1 * s);
      ctx.stroke();

      // Elongated muscular orange feline torso
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, -12.5 * s, 13.5 * s, 6.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White underbelly + bold black Bengal tiger stripes
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.ellipse(0, -8.5 * s, 9.5 * s, 2.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = cSec;
      ctx.lineWidth = 2.1 * s;
      for (let st = -8; st <= 6; st += 4.5) {
        ctx.beginPath();
        ctx.moveTo(st * s, -18.5 * s);
        ctx.lineTo((st - f * 1.5) * s, -10.5 * s);
        ctx.stroke();
      }

      // Feline head, rounded ears, cheek ruff & glowing amber eyes
      const hx = f * 13 * s;
      const hy = -16.5 * s;
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.arc(hx, hy, 5.8 * s, 0, Math.PI * 2);
      ctx.fill();
      // Ears
      ctx.beginPath();
      ctx.arc(hx - f * 3.5 * s, hy - 5 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(hx + f * 1.5 * s, hy - 5 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
      // White muzzle + amber eyes
      ctx.fillStyle = cTrim;
      ctx.beginPath();
      ctx.ellipse(hx + f * 3.2 * s, hy + 1.5 * s, 3 * s, 2.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cAcc;
      ctx.fillRect(hx + f * 2 * s - 1 * s, hy - 1.5 * s, 2.2 * s, 1.8 * s);

      // Triple claw-rake slash arcs on attack!
      if (isAttack) {
        for (let k = -1; k <= 1; k++) {
          drawAttackSlashArc(
            ctx,
            f * 10 * s,
            (-14 + k * 3.5) * s,
            18 * s,
            9 * s,
            dir.angle,
            '#fde047',
            2.6 * s,
            0.9
          );
        }
      }
      break;
    }

    case 'sacred-peacock': {
      // Magnificent fanned celestial peacock tail with glowing eye spots (ocelli)!
      const fanSpread = isWindup || isAttack ? 1.24 : 1.0;
      const fanX = -f * 4 * s;
      const fanY = -16 * s;
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fanX, fanY);
      ctx.arc(fanX, fanY, 19 * s * fanSpread, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Radiant Sapphire & Gold Eye Spots along tail arc
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.12 + (i / 6) * 0.76);
        const r = 14.5 * s * fanSpread;
        const ox = fanX + Math.cos(a) * r;
        const oy = fanY + Math.sin(a) * r;
        ctx.fillStyle = cAcc;
        ctx.beginPath();
        ctx.arc(ox, oy, 2.4 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = cSec;
        ctx.beginPath();
        ctx.arc(ox, oy, 1.3 * s, 0, Math.PI * 2);
        ctx.fill();
      }

      // Slender avian legs
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2 * s;
      ctx.beginPath();
      ctx.moveTo(-2 * s, -8 * s);
      ctx.lineTo(-3 * s + stride * 2 * s, 1 * s);
      ctx.moveTo(2 * s, -8 * s);
      ctx.lineTo(3 * s - stride * 2 * s, 1 * s);
      ctx.stroke();

      // Iridescent royal-blue peacock body, graceful neck, crest & golden beak
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.ellipse(f * 2 * s, -12 * s, 7 * s, 5.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = cSec;
      ctx.lineWidth = 3.8 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f * 5 * s, -14 * s);
      ctx.quadraticCurveTo(f * 9 * s, -22 * s, f * 7 * s, -27 * s);
      ctx.stroke();

      // Head + Golden 3-plume crown + beak
      const hx = f * 7 * s;
      const hy = -28 * s;
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.arc(hx, hy, 3.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cAcc;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(hx, hy - 3 * s);
      ctx.lineTo(hx - 2.5 * s, hy - 8 * s);
      ctx.moveTo(hx, hy - 3 * s);
      ctx.lineTo(hx, hy - 9 * s);
      ctx.moveTo(hx, hy - 3 * s);
      ctx.lineTo(hx + 2.5 * s, hy - 8 * s);
      ctx.stroke();

      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.moveTo(hx + f * 3 * s, hy - 1 * s);
      ctx.lineTo(hx + f * 8 * s, hy + 0.5 * s);
      ctx.lineTo(hx + f * 3 * s, hy + 2 * s);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'sacred-elephant': {
      // 4 Thick Elephant Pillar Legs
      ctx.fillStyle = cSec;
      ctx.fillRect(-12 * s + stride * 2 * s, -10 * s, 5.2 * s, 11 * s);
      ctx.fillRect(-4 * s - stride * 2 * s, -10 * s, 5.2 * s, 11 * s);
      ctx.fillRect(4 * s + stride * 2 * s, -10 * s, 5.2 * s, 11 * s);
      ctx.fillRect(10 * s - stride * 2 * s, -10 * s, 4.8 * s, 11 * s);

      // Massive rounded elephant body
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-f * 2 * s, -17 * s, 16 * s, 11.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Vermilion & Gold Ceremonial Temple Silk Blanket
      ctx.fillStyle = cTrim;
      ctx.strokeStyle = cAcc;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-f * 2 * s - 9 * s, -27 * s, 18 * s, 13 * s, 3 * s);
      ctx.fill();
      ctx.stroke();

      // Elephant Head + Large Flapping Fan Ear + Gilded Forehead Tilak
      const hx = f * 12 * s;
      const hy = -20 * s;
      const earFlap = Math.sin(tSec * 4.5 + enemy.id) * 2.5 * s;
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.ellipse(hx - f * 5 * s, hy - 1 * s, 6.2 * s + earFlap * 0.2, 8.2 * s, -f * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.arc(hx, hy, 8.2 * s, 0, Math.PI * 2);
      ctx.fill();
      // Golden forehead crown
      ctx.fillStyle = cAcc;
      ctx.beginPath();
      ctx.moveTo(hx - 2 * s, hy - 6 * s);
      ctx.lineTo(hx + 2 * s, hy - 6 * s);
      ctx.lineTo(hx, hy - 1.5 * s);
      ctx.closePath();
      ctx.fill();

      // Twin Curved Ivory Tusks
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 2.6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + f * 4 * s, hy + 3 * s);
      ctx.quadraticCurveTo(hx + f * 11 * s, hy + 5 * s, hx + f * 13 * s, hy - 1 * s);
      ctx.stroke();

      // Animated Curving Trunk (raises high on windup, slams down on attack!)
      const trunkLift = isWindup ? -14 * s : isAttack ? 4 * s : Math.sin(tSec * 3.2) * 3 * s;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 4.4 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx + f * 5 * s, hy + 1 * s);
      ctx.quadraticCurveTo(
        hx + f * 14 * s,
        hy + 4 * s + trunkLift * 0.6,
        hx + f * 12 * s,
        hy + 12 * s + trunkLift
      );
      ctx.stroke();

      if (isAttack) {
        drawGroundShockwave(ctx, hx + f * 6 * s, 2 * s, 30 * s, 15 * s, '#facc15', 0.9);
      }
      break;
    }

    case 'king-cobra': {
      // Coiled sinuous emerald serpent body on the ground
      const slither = Math.sin(tSec * 6.5 + enemy.id) * 3 * s;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(0, -3 * s, 12 * s, 5.5 * s, 0, 0, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 3.6 * s;
      ctx.beginPath();
      ctx.ellipse(0, -3.5 * s, 11.5 * s, 5 * s, 0, 0.1, Math.PI * 1.75);
      ctx.stroke();

      // Tall raised cobra neck curving upward
      const neckX = f * 3 * s + slither * 0.5;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(0, -5 * s);
      ctx.quadraticCurveTo(-f * 3 * s, -16 * s, neckX, -26 * s);
      ctx.stroke();

      // Wide Flared Cobra Hood with Golden Spectacle Markings!
      const hoodScale = isWindup || isAttack ? 1.24 : 1.0;
      ctx.fillStyle = cSec;
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(neckX, -24 * s, 9.5 * s * hoodScale, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden spectacle loops on hood
      ctx.strokeStyle = cAcc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(neckX - 3.6 * s, -24 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.arc(neckX + 3.6 * s, -24 * s, 2.2 * s, 0, Math.PI * 2);
      ctx.stroke();

      // Cobra Head + Glowing Eyes + Flicking Forked Crimson Tongue
      ctx.fillStyle = cPrim;
      ctx.beginPath();
      ctx.ellipse(neckX + f * 2 * s, -29.5 * s, 4.8 * s, 3.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(neckX + f * 3.5 * s - 1 * s, -30.5 * s, 2 * s, 1.6 * s);

      if (Math.sin(tSec * 14 + enemy.id) > -0.2 || isAttack) {
        const tx = neckX + f * 7 * s;
        const ty = -29 * s;
        ctx.strokeStyle = cTrim;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(tx + f * 5 * s, ty + 1 * s);
        ctx.lineTo(tx + f * 7.5 * s, ty - 1.5 * s);
        ctx.moveTo(tx + f * 5 * s, ty + 1 * s);
        ctx.lineTo(tx + f * 7.5 * s, ty + 3 * s);
        ctx.stroke();
      }

      if (isAttack) {
        drawAttackSlashArc(ctx, neckX + f * 8 * s, -24 * s, 16 * s, 8 * s, dir.angle, '#a3e635', 3.4 * s, 0.9);
      }
      break;
    }

    case 'sacred-bull': {
      // Alabaster Nandi Sacred Bull with Shoulder Hump, Saffron Garland & Wide Sweeping Horns!
      const tailSwish = Math.sin(tSec * 6 + enemy.id) * 4 * s;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 2.2 * s;
      ctx.beginPath();
      ctx.moveTo(-f * 13 * s, -15 * s);
      ctx.quadraticCurveTo(-f * 19 * s, -11 * s + tailSwish, -f * 18 * s, -5 * s + tailSwish);
      ctx.stroke();

      // 4 Charging Bovine Legs with dark hooves
      ctx.strokeStyle = cPrim;
      ctx.lineWidth = 3.6 * s;
      ctx.beginPath();
      ctx.moveTo(-f * 10 * s, -10 * s);
      ctx.lineTo(-f * 11 * s - stride * 4 * s, 1 * s);
      ctx.moveTo(-f * 5 * s, -10 * s);
      ctx.lineTo(-f * 5 * s + stride * 4 * s, 1 * s);
      ctx.moveTo(f * 6 * s, -10 * s);
      ctx.lineTo(f * 8 * s + stride * 4 * s, 1 * s);
      ctx.moveTo(f * 10 * s, -10 * s);
      ctx.lineTo(f * 12 * s - stride * 4 * s, 1 * s);
      ctx.stroke();

      // Muscular alabaster torso + Nandi shoulder hump
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -14.5 * s, 14.5 * s, 8.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Shoulder hump
      ctx.beginPath();
      ctx.arc(f * 5 * s, -21 * s, 5.5 * s, Math.PI, 0);
      ctx.fill();

      // Saffron sacred garland draped around neck
      ctx.strokeStyle = cAcc;
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.arc(f * 9.5 * s, -15 * s, 5.5 * s, 0.3, Math.PI - 0.3);
      ctx.stroke();

      // Broad Bull Head (lowers aggressively on windup/attack!)
      const headDrop = isWindup || isAttack ? 4 * s : 0;
      const hx = f * 14 * s;
      const hy = -17 * s + headDrop;
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(hx, hy, 5.8 * s, 4.6 * s, f * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wide Sweeping Silver-Tipped Crescent Horns
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2.6 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx - f * 1 * s, hy - 3 * s);
      ctx.quadraticCurveTo(hx + f * 3 * s, hy - 12 * s, hx + f * 10 * s, hy - 9 * s);
      ctx.moveTo(hx - f * 3 * s, hy - 3 * s);
      ctx.quadraticCurveTo(hx - f * 5 * s, hy - 11 * s, hx - f * 1 * s, hy - 12 * s);
      ctx.stroke();

      ctx.fillStyle = '#fb923c';
      ctx.fillRect(hx + f * 2 * s - 1 * s, hy - 1 * s, 2 * s, 1.8 * s);

      if (isAttack) {
        drawAttackSlashArc(ctx, hx + f * 4 * s, hy, 18 * s, 9 * s, dir.angle, '#fde047', 4 * s, 0.92);
      }
      break;
    }

    case 'yeti':
    case 'bigfoot': {
      // Towering Himalayan Alpine Titans (Yeti & Bigfoot) with relentless stride,
      // huge overhead fist windup telegraph, and crushing seismic/glacial ground-smash!
      const isYeti = enemy.archetype === 'yeti';
      const crouchY = isAttack ? 5.5 * s : isWindup ? -3.5 * s : 0;

      // Giant stomping furred legs & massive feet
      ctx.fillStyle = cSec;
      ctx.beginPath();
      ctx.roundRect(-10.5 * s, -11 * s + stride * 2.4 * s, 7.5 * s, 12.5 * s, 3 * s);
      ctx.roundRect(3 * s, -11 * s - stride * 2.4 * s, 7.5 * s, 12.5 * s, 3 * s);
      ctx.fill();
      // Broad oversized footprints
      ctx.fillStyle = isYeti ? '#64748b' : '#2b180e';
      ctx.beginPath();
      ctx.ellipse(-6.8 * s, 1.5 * s + stride * 1.4 * s, 5.2 * s, 2.5 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(6.8 * s, 1.5 * s - stride * 1.4 * s, 5.2 * s, 2.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Massive hunched shaggy gorilla-like barrel torso
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -21 * s + crouchY, 15 * s, 13.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Shaggy fur tufts & snow-dusted shoulders (Bigfoot carries Alpine snow on shoulders!)
      ctx.fillStyle = isYeti ? cTrim : '#e2e8f0';
      ctx.beginPath();
      ctx.ellipse(0, -31 * s + crouchY, 13.5 * s, 4.4 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();

      // Broad furred chest patch
      ctx.fillStyle = cSec;
      ctx.globalAlpha = 0.55 * dyingFade;
      ctx.beginPath();
      ctx.ellipse(f * 1.5 * s, -20 * s + crouchY, 8 * s, 7.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = dyingFade;

      // Conical shaggy head + heavy brow + glowing eyes + roaring fanged mouth
      const headY = -36 * s + crouchY;
      ctx.fillStyle = cPrim;
      ctx.strokeStyle = cSec;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(f * 1 * s, headY, 8.2 * s, 7.6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Face mask
      ctx.fillStyle = isYeti ? '#7dd3fc' : '#573623';
      ctx.beginPath();
      ctx.ellipse(f * 2 * s, headY + 1.2 * s, 5.4 * s, 4.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fierce glowing eyes
      ctx.fillStyle = cAcc;
      ctx.fillRect(f * 2 * s - 3.6 * s, headY - 1.2 * s, 2.6 * s, 2 * s);
      ctx.fillRect(f * 2 * s + 1.2 * s, headY - 1.2 * s, 2.6 * s, 2 * s);

      // Roaring jaws & fangs during windup/smash
      if (isWindup || isAttack) {
        ctx.fillStyle = '#450a0a';
        ctx.beginPath();
        ctx.ellipse(f * 2 * s, headY + 3.8 * s, 3.6 * s, 2.4 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(f * 2 * s - 2.4 * s, headY + 2 * s, 1.4 * s, 2 * s);
        ctx.fillRect(f * 2 * s + 1.1 * s, headY + 2 * s, 1.4 * s, 2 * s);
      }

      // Colossal Smashing Arms & Boulder/Glacier Fists!
      for (let side = -1; side <= 1; side += 2) {
        const shX = side * 12 * s;
        const shY = -27 * s + crouchY;
        let elX: number;
        let elY: number;
        let fistX: number;
        let fistY: number;

        if (isWindup) {
          // Both massive fists hoisted high overhead ready to crush!
          const tremble = Math.sin(tSec * 28 + side) * 1.5 * s;
          elX = side * 18 * s + tremble;
          elY = -39 * s + crouchY;
          fistX = side * 11 * s + tremble;
          fistY = -49 * s + crouchY;
        } else if (isAttack) {
          // Both massive fists SLAMMED straight into the snow in front of the beast!
          elX = side * 16 * s + dir.sx * 6 * s;
          elY = -14 * s + crouchY;
          fistX = side * 9 * s + dir.sx * 14 * s;
          fistY = 2 * s + dir.sy * 6 * s;
        } else {
          // Heavy apelike chasing stride swing
          const swing = Math.sin(enemy.walkCycle * 6.5 + (side > 0 ? 0 : Math.PI)) * 5 * s;
          elX = side * 17 * s;
          elY = -17 * s + swing * 0.4;
          fistX = side * 15 * s + swing * 0.5;
          fistY = -5 * s + swing * 0.6;
        }

        ctx.strokeStyle = cPrim;
        ctx.lineWidth = 6.2 * s;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(elX, elY);
        ctx.lineTo(fistX, fistY);
        ctx.stroke();

        // Huge oversized fist knuckle + charge glow on windup/smash
        ctx.fillStyle = isWindup || isAttack ? cAcc : cSec;
        ctx.strokeStyle = cSec;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(fistX, fistY, (isWindup || isAttack ? 5.6 : 4.5) * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Dramatic Ground-Smash Double Shockwave + Flying Ice/Boulder Shards!
      if (isWindup) {
        const warnR = (24 + windupPulse * 9) * s;
        drawGroundShockwave(
          ctx,
          dir.sx * 10 * s,
          2 * s + dir.sy * 4 * s,
          warnR,
          warnR * 0.48,
          isYeti ? '#38bdf8' : '#f59e0b',
          0.65
        );
      } else if (isAttack) {
        const sx = dir.sx * 12 * s;
        const sy = 2 * s + dir.sy * 6 * s;
        drawGroundShockwave(ctx, sx, sy, 40 * s, 20 * s, isYeti ? '#7dd3fc' : '#fb923c', 0.96);
        drawGroundShockwave(ctx, sx, sy, 26 * s, 13 * s, '#ffffff', 0.92);
        // Radiating snow/rock smash spikes
        ctx.strokeStyle = isYeti ? '#e0f2fe' : '#fde68a';
        ctx.lineWidth = 2.6 * s;
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2 + 0.25;
          ctx.beginPath();
          ctx.moveTo(sx + Math.cos(ang) * 10 * s, sy + Math.sin(ang) * 5 * s);
          ctx.lineTo(sx + Math.cos(ang) * 34 * s, sy + Math.sin(ang) * 16 * s - 8 * s);
          ctx.stroke();
        }
      }
      break;
    }
    case 'labyrinth-warden': {
      // Towering armored Labyrinth Warden with crimson visor eyes & massive obsidian cleaver
      ctx.fillStyle = '#0f0c18';
      ctx.beginPath();
      ctx.roundRect(-8 * s, -11 * s + stride * 2.1 * s, 5.5 * s, 12 * s, 2 * s);
      ctx.roundRect(2.5 * s, -11 * s - stride * 2.1 * s, 5.5 * s, 12 * s, 2 * s);
      ctx.fill();
      ctx.fillStyle = cSec;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.roundRect(-11 * s, -29 * s, 22 * s, 20 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
      // Horned shadow kabuto helm
      ctx.fillStyle = '#09070f';
      ctx.beginPath();
      ctx.ellipse(0, -33 * s, 8.5 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -36 * s);
      ctx.lineTo(-12 * s, -45 * s);
      ctx.moveTo(6 * s, -36 * s);
      ctx.lineTo(12 * s, -45 * s);
      ctx.stroke();
      // Glowing crimson hunter eyes (dim golden dizzy X when flashbang blinded!)
      const isBlinded = (enemy.blindTimer ?? 0) > 0;
      ctx.fillStyle = isBlinded ? '#fde047' : '#ff2e4c';
      ctx.beginPath();
      ctx.arc(-3 * s, -33 * s, isBlinded ? 2.1 * s : 2.3 * s, 0, Math.PI * 2);
      ctx.arc(3 * s, -33 * s, isBlinded ? 2.1 * s : 2.3 * s, 0, Math.PI * 2);
      ctx.fill();
      // Heavy cleaver blade
      ctx.strokeStyle = isAttack ? '#ff4d6d' : '#94a3b8';
      ctx.lineWidth = 3.2 * s;
      ctx.beginPath();
      ctx.moveTo(f * 10 * s, -22 * s);
      ctx.lineTo(f * (isAttack ? 24 : 18) * s, (isWindup ? -39 : -14) * s);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();

  // 5. Overhead Crisp HP Bar & Species Label (with Flashbang Blinded stars!)
  if (!isDying) {
    const isBlinded = (enemy.blindTimer ?? 0) > 0;
    const barW = 30;
    const barX = ex - barW * 0.5;
    const barY = ey - spec.labelOffsetY * s;
    const pct = Math.max(0, Math.min(1, enemy.hp / Math.max(1, enemy.maxHp)));
    ctx.fillStyle = 'rgba(10, 12, 16, 0.86)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
    ctx.fillStyle = isBlinded ? '#fde047' : isWindup ? '#fde047' : isAttack ? '#fb923c' : '#ef4444';
    ctx.fillRect(barX, barY, Math.round(barW * pct), 3);

    const label = isBlinded
      ? '* BLINDED *'
      : isWindup
        ? `! ${enemy.archetype === 'yeti' || enemy.archetype === 'bigfoot' ? 'SMASH!' : 'STRIKE!'}`
        : enemy.name.toUpperCase().slice(0, 18);
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(6, 10, 14, 0.94)';
    ctx.strokeText(label, ex, barY - 4);
    ctx.fillStyle = isBlinded ? '#fef08a' : isWindup ? (windupPulse > 0.5 ? '#fde047' : '#fb7185') : spec.primary;
    ctx.fillText(label, ex, barY - 4);
  }

  ctx.restore();

  const padX = Math.max(30 * s, (spec.shadowRx + 16) * s);
  const padTop = Math.max(54 * s, (spec.labelOffsetY + 18) * s);
  return {
    minPxX: ex - padX,
    minPxY: ey - padTop,
    maxPxX: ex + padX,
    maxPxY: groundPt.y + 16 * s,
  };
}

/**
 * Renders a realistic, multi-segmented 2.5D Isometric River Crocodile with:
 * - Articulated swaying osteoderm tail with serrated ridge spines
 * - 4 sprawled paddling/leaping webbed reptilian legs
 * - Armored broad back with dorsal scute ridges
 * - Elongated snout with raised golden slit eyes & nostrils
 * - Dramatic animated attack states:
 *   - submerge_telegraph: churning foam/danger rings + jaws cracking open
 *   - leap: airborne parabolic pitch, wide-open toothed jaws, water eruption plume,
 *           kinetic splash droplets, and animated fang-snap crunch VFX on bite!
 */
export function drawCrispCrocodile25D(
  ctx: CanvasRenderingContext2D,
  croc: CrocodileEntity,
  proj: IsoProjectFn,
  leapZ: number,
  tileWPx: number,
  tSec: number
): IsoEntityBounds {
  const waterPt = proj(croc.x, croc.y, -0.22);
  const bodyPt = proj(croc.x, croc.y, -0.18 + leapZ);
  const s = tileWPx / 42;

  const isTelegraph = croc.state === 'submerge_telegraph';
  const isLeap = croc.state === 'leap';
  const isRecover = croc.state === 'recover';
  const hit = croc.hitFlash > 0;

  // Isometric screen-space orientation aligned to the crocodile's actual heading
  const wxDir = Math.cos(croc.angle);
  const wyDir = Math.sin(croc.angle);
  const isoDir = worldDirToIsoScreen(wxDir, wyDir);
  const headingAngle = isoDir.angle;

  // Parabolic airborne pitch during leap (nose pitches up on launch, dives down onto prey)
  const leapPitch = isLeap ? Math.cos(croc.leapProgress * Math.PI) * -0.45 * isoDir.face : 0;

  // Jaw opening angle (0 = closed, 1 = wide-open attack gape, snaps shut at 0.62..0.82)
  let jawOpen = 0.04;
  let biteSnapFlash = 0;
  if (isTelegraph) {
    jawOpen = 0.35 + Math.sin(tSec * 22) * 0.12;
  } else if (isLeap) {
    if (croc.leapProgress < 0.58) {
      // Wide open jaws lunging through the air!
      jawOpen = 0.55 + Math.min(1, croc.leapProgress / 0.35) * 0.45;
    } else if (croc.leapProgress < 0.80) {
      // Violent JAW SNAP bite crunch window!
      const snapT = (croc.leapProgress - 0.58) / 0.22;
      jawOpen = Math.max(0.05, 1 - snapT * 1.35);
      biteSnapFlash = Math.sin(snapT * Math.PI);
    } else {
      jawOpen = 0.1;
    }
  }

  ctx.save();

  // 1. Water Surface Wake, Telegraph Churn & Launch Eruption Splash
  if (isTelegraph) {
    const pulse = 0.5 + 0.5 * Math.sin(tSec * 26);
    // Expanding crimson-amber ambush warning ring
    ctx.strokeStyle = `rgba(251, 113, 133, ${(0.55 + 0.45 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(waterPt.x, waterPt.y, (22 + pulse * 6) * s, (10.5 + pulse * 3) * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Churning white water bubbles around coiled predator
    ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
    for (let b = 0; b < 6; b++) {
      const ba = tSec * 7 + b * 1.05;
      const br = (10 + (b % 3) * 4) * s;
      ctx.beginPath();
      ctx.arc(waterPt.x + Math.cos(ba) * br, waterPt.y + Math.sin(ba) * br * 0.46, 2.1 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isLeap) {
    // Ground/Water contact shadow directly beneath airborne crocodile
    const shadowScale = Math.max(0.55, 1 - leapZ * 0.25);
    ctx.fillStyle = 'rgba(3, 10, 16, 0.55)';
    ctx.beginPath();
    ctx.ellipse(waterPt.x, waterPt.y + 2 * s, 21 * s * shadowScale, 9 * s * shadowScale, headingAngle * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Launch eruption foam ring at leapStart
    if (croc.leapProgress < 0.65) {
      const launchPt = proj(croc.leapStartX, croc.leapStartY, -0.2);
      const fade = 1 - croc.leapProgress / 0.65;
      const r = (12 + croc.leapProgress * 28) * s;
      ctx.strokeStyle = `rgba(186, 230, 253, ${(fade * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(launchPt.x, launchPt.y, r, r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Vertical water-eruption spray arcs at launch point
      ctx.strokeStyle = `rgba(224, 242, 254, ${(fade * 0.78).toFixed(2)})`;
      ctx.lineWidth = 1.8;
      for (let sp = -2; sp <= 2; sp++) {
        const sx = launchPt.x + sp * 5.5 * s;
        ctx.beginPath();
        ctx.moveTo(sx, launchPt.y);
        ctx.lineTo(sx + sp * 3 * s, launchPt.y - (10 + (2 - Math.abs(sp)) * 6) * s * fade);
        ctx.stroke();
      }
    }
  } else {
    // Swimming V-wake & gentle water ripple rings
    const rip = (17 + Math.sin(tSec * 5 + croc.id) * 2.5) * s;
    ctx.strokeStyle = isRecover ? 'rgba(186, 230, 253, 0.78)' : 'rgba(125, 211, 252, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(waterPt.x, waterPt.y, rip, rip * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Transform into crocodile's local isometric body frame (positive X = snout forward!)
  ctx.save();
  ctx.translate(bodyPt.x, bodyPt.y - 3.5 * s);
  ctx.rotate(headingAngle + leapPitch);
  // Flip vertically if facing left so dorsal ridges & upper jaw always stay visually on top!
  if (Math.cos(headingAngle) < 0) {
    ctx.scale(1, -1);
  }

  const cScaleDark = hit ? '#ffffff' : '#1b4332';
  const cScaleMid = hit ? '#f8fafc' : '#2d6a4f';
  const cScaleLight = hit ? '#ffffff' : '#52b788';
  const cRidge = hit ? '#ffffff' : '#74c69d';
  const cBelly = hit ? '#ffffff' : '#b7e4c7';

  // --- A. Articulated Sinuous Tail (4 tapering segments with serrated dorsal spines) ---
  const tailSwayAmp = isTelegraph ? 5.5 : isLeap ? 3.2 : 4.2;
  const tailSegs = 4;
  let prevX = -10 * s;
  let prevY = 0;
  for (let i = 1; i <= tailSegs; i++) {
    const frac = i / tailSegs;
    const segX = -10 * s - i * 5.4 * s;
    const segY = Math.sin(croc.swimPhase - i * 0.95) * tailSwayAmp * frac * s;
    const segThick = (5.6 - i * 1.05) * s;

    ctx.strokeStyle = cScaleDark;
    ctx.lineWidth = segThick + 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(segX, segY);
    ctx.stroke();

    ctx.strokeStyle = cScaleMid;
    ctx.lineWidth = Math.max(1.5, segThick - 0.6);
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(segX, segY);
    ctx.stroke();

    // Serrated dorsal scute tooth on each tail joint
    ctx.fillStyle = cRidge;
    ctx.beginPath();
    ctx.moveTo((prevX + segX) * 0.5 - 1.5 * s, (prevY + segY) * 0.5 - segThick * 0.4);
    ctx.lineTo((prevX + segX) * 0.5, (prevY + segY) * 0.5 - segThick * 0.95);
    ctx.lineTo((prevX + segX) * 0.5 + 1.8 * s, (prevY + segY) * 0.5 - segThick * 0.4);
    ctx.closePath();
    ctx.fill();

    prevX = segX;
    prevY = segY;
  }

  // --- B. 4 Sprawled Webbed Reptilian Legs (paddle while swimming, splay during leap) ---
  const legPaddle = isLeap ? 2.8 * s : Math.sin(croc.swimPhase) * 3.2 * s;
  ctx.strokeStyle = cScaleDark;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  const legs: Array<[number, number, number, number]> = [
    [-7 * s, -4 * s, -10 * s - legPaddle, -9.5 * s],
    [-7 * s, 4 * s, -10 * s + legPaddle, 9.5 * s],
    [5 * s, -4 * s, 7.5 * s + legPaddle, -9.5 * s],
    [5 * s, 4 * s, 7.5 * s - legPaddle, 9.5 * s],
  ];
  for (let l = 0; l < legs.length; l++) {
    const [lx0, ly0, lx1, ly1] = legs[l];
    ctx.beginPath();
    ctx.moveTo(lx0, ly0);
    ctx.lineTo(lx1, ly1);
    ctx.stroke();
    // Webbed claw toes
    ctx.fillStyle = cScaleLight;
    ctx.beginPath();
    ctx.arc(lx1, ly1, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- C. Broad Armored Reptilian Torso & Dorsal Osteoderm Scutes ---
  ctx.fillStyle = cScaleMid;
  ctx.strokeStyle = cScaleDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-1 * s, 0, 12.5 * s, 6.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lighter lateral belly rim
  ctx.fillStyle = cBelly;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.ellipse(-1 * s, 3.2 * s, 9.5 * s, 2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Double row of armored dorsal scute ridges along spine
  ctx.fillStyle = cRidge;
  for (let sc = -9; sc <= 7; sc += 3.6) {
    ctx.beginPath();
    ctx.ellipse(sc * s, -2.2 * s, 1.8 * s, 1.1 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(sc * s, 0.8 * s, 1.8 * s, 1.0 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- D. Crocodile Skull + Hinged Upper & Lower Toothed Jaws ---
  const jawPivotX = 9.5 * s;
  const jawPivotY = -0.5 * s;
  const upperRot = -jawOpen * 0.56;
  const lowerRot = jawOpen * 0.42;

  // Crimson inner gullet visible when jaws gape open!
  if (jawOpen > 0.14) {
    ctx.fillStyle = '#9f1239';
    ctx.beginPath();
    ctx.moveTo(jawPivotX, jawPivotY);
    ctx.lineTo(jawPivotX + Math.cos(upperRot) * 12 * s, jawPivotY + Math.sin(upperRot) * 12 * s);
    ctx.lineTo(jawPivotX + Math.cos(lowerRot) * 11 * s, jawPivotY + Math.sin(lowerRot) * 11 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Lower Jaw + upward-pointing ivory teeth
  ctx.save();
  ctx.translate(jawPivotX, jawPivotY + 1.4 * s);
  ctx.rotate(lowerRot);
  ctx.fillStyle = cScaleDark;
  ctx.strokeStyle = cScaleLight;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-1 * s, -1.2 * s);
  ctx.lineTo(13.5 * s, -0.8 * s);
  ctx.quadraticCurveTo(15.2 * s, 1.2 * s, 12.5 * s, 2.4 * s);
  ctx.lineTo(-1 * s, 2.6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (jawOpen > 0.12) {
    ctx.fillStyle = '#fffbeb';
    for (let tx = 2.5; tx <= 12; tx += 2.6) {
      ctx.beginPath();
      ctx.moveTo(tx * s, -1 * s);
      ctx.lineTo((tx + 0.9) * s, -3.4 * s);
      ctx.lineTo((tx + 1.8) * s, -1 * s);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Upper Snout & Skull + downward-pointing ivory fangs + nostrils + raised golden eyes
  ctx.save();
  ctx.translate(jawPivotX, jawPivotY - 1 * s);
  ctx.rotate(upperRot);
  ctx.fillStyle = cScaleMid;
  ctx.strokeStyle = cScaleDark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2.5 * s, -3.8 * s);
  ctx.lineTo(4.5 * s, -3.5 * s);
  ctx.lineTo(14.5 * s, -2.0 * s);
  ctx.quadraticCurveTo(16.2 * s, -0.2 * s, 14.5 * s, 1.2 * s);
  ctx.lineTo(-2 * s, 1.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Raised nostril bumps at snout tip
  ctx.fillStyle = cRidge;
  ctx.beginPath();
  ctx.arc(13.5 * s, -1.6 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.fill();

  // Upper gleaming ivory fangs (visible when jaws open or snapping!)
  if (jawOpen > 0.12 || isLeap) {
    ctx.fillStyle = '#ffffff';
    for (let tx = 2; tx <= 12.5; tx += 2.7) {
      ctx.beginPath();
      ctx.moveTo(tx * s, 1.1 * s);
      ctx.lineTo((tx + 0.9) * s, 3.8 * s);
      ctx.lineTo((tx + 1.8) * s, 1.1 * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Raised reptilian eye brow ridge + piercing golden slit eye!
  ctx.fillStyle = cScaleDark;
  ctx.beginPath();
  ctx.arc(1.2 * s, -3.8 * s, 2.9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isTelegraph || isLeap ? '#facc15' : '#fde047';
  ctx.beginPath();
  ctx.arc(1.5 * s, -3.9 * s, 2.0 * s, 0, Math.PI * 2);
  ctx.fill();
  // Vertical predator pupil slit
  ctx.fillStyle = '#090d14';
  ctx.fillRect(1.2 * s, -5.4 * s, 0.8 * s, 3.0 * s);
  ctx.restore();

  // --- E. Animated Airborne Lunge Kinetic Streaks & Bite Snap Crunch VFX! ---
  if (isLeap) {
    // Water-spray & velocity streaks streaming past the leaping crocodile
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.lineWidth = 1.6;
    for (let st = -1; st <= 1; st++) {
      const sy = st * 6.5 * s;
      ctx.beginPath();
      ctx.moveTo(-4 * s, sy);
      ctx.lineTo(-22 * s - Math.abs(st) * 5 * s, sy + st * 2 * s);
      ctx.stroke();
    }

    // Animated Bite-Snap Fang-Clamp Impact Burst at snout during crunch window!
    if (biteSnapFlash > 0.08) {
      const bx = 22 * s;
      const by = 0;
      const alpha = Math.min(1, biteSnapFlash * 1.15);
      ctx.save();
      ctx.globalAlpha = alpha;
      // Twin opposing white-and-crimson jaw-clamp crescent arcs
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.8 * s;
      ctx.beginPath();
      ctx.arc(bx, by - 5 * s * (1 - biteSnapFlash), 10 * s, 0.25, Math.PI - 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by + 5 * s * (1 - biteSnapFlash), 10 * s, Math.PI + 0.25, Math.PI * 2 - 0.25);
      ctx.stroke();

      // White shock sparks radiating from bite snap
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.0 * s;
      for (let k = 0; k < 6; k++) {
        const ka = (k / 6) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ka) * 4 * s, by + Math.sin(ka) * 4 * s);
        ctx.lineTo(bx + Math.cos(ka) * (11 + biteSnapFlash * 6) * s, by + Math.sin(ka) * (11 + biteSnapFlash * 6) * s);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();

  // 3. Subtle overhead HP bar when crocodile is damaged or telegraphing/leaping
  if (croc.hp < croc.maxHp || isTelegraph || isLeap) {
    const barW = 28;
    const barX = bodyPt.x - barW * 0.5;
    const barY = bodyPt.y - (isLeap ? 24 : 18) * s;
    const pct = Math.max(0, Math.min(1, croc.hp / Math.max(1, croc.maxHp)));
    ctx.fillStyle = 'rgba(10, 12, 16, 0.84)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
    ctx.fillStyle = isLeap ? '#fb7185' : isTelegraph ? '#fde047' : '#4ade80';
    ctx.fillRect(barX, barY, Math.round(barW * pct), 3);

    if (isTelegraph || isLeap) {
      ctx.font = 'bold 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = 'rgba(6, 10, 14, 0.94)';
      const tag = isLeap ? 'CROC LUNGE!' : 'CROCODILE';
      ctx.strokeText(tag, bodyPt.x, barY - 4);
      ctx.fillStyle = isLeap ? '#fb7185' : '#fde047';
      ctx.fillText(tag, bodyPt.x, barY - 4);
    }
  }

  ctx.restore();

  return {
    minPxX: Math.min(bodyPt.x, waterPt.x) - 38 * s,
    minPxY: Math.min(bodyPt.y, waterPt.y) - 34 * s,
    maxPxX: Math.max(bodyPt.x, waterPt.x) + 38 * s,
    maxPxY: Math.max(bodyPt.y, waterPt.y) + 18 * s,
  };
}
