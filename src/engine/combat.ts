import {
  DefeatCause,
  ElementType,
  EnemyArchetype,
  EnemyEntity,
  STANCES,
} from './types';

export interface ElementalReactionResult {
  name: string;
  bonusDamage: number;
  aoeRadius: number;
  colorHex: string;
  rgb: [number, number, number];
  staggerDuration: number;
}

/**
 * Genshin-inspired Samurai Elemental Reactions:
 * - Kaze (Wind) + Hi (Flame)  -> SWIRL BLAZE (high AoE firestorm)
 * - Kaze (Wind) + Rai (Thunder) -> ELECTRO SWIRL (wide chain shockwave)
 * - Hi (Flame) + Rai (Thunder) -> OVERLOAD (heavy explosive stagger)
 */
export function resolveElementalReaction(
  existing: ElementType | null,
  incoming: ElementType,
  attackPower: number
): ElementalReactionResult | null {
  if (!existing || existing === incoming) return null;

  const pair = [existing, incoming].sort().join('+');
  if (pair === 'hi+kaze') {
    return {
      name: 'SWIRL BLAZE',
      bonusDamage: Math.round(attackPower * 1.45),
      aoeRadius: 4.5,
      colorHex: '#fb923c',
      rgb: [255, 148, 72],
      staggerDuration: 0.45,
    };
  }
  if (pair === 'kaze+rai') {
    return {
      name: 'ELECTRO SWIRL',
      bonusDamage: Math.round(attackPower * 1.35),
      aoeRadius: 5.2,
      colorHex: '#a78bfa',
      rgb: [176, 134, 255],
      staggerDuration: 0.55,
    };
  }
  if (pair === 'hi+rai') {
    return {
      name: 'OVERLOAD',
      bonusDamage: Math.round(attackPower * 1.8),
      aoeRadius: 4.0,
      colorHex: '#f43f5e',
      rgb: [255, 86, 128],
      staggerDuration: 0.85,
    };
  }
  return null;
}

export function computeAttackDamage(
  stance: ElementType,
  attackPower: number,
  comboStep: number,
  isSkill: boolean,
  isBurst: boolean
): number {
  const cfg = STANCES[stance];
  const base = cfg.baseDamage + attackPower;
  if (isBurst) return Math.round(base * 2.6);
  if (isSkill) return Math.round(base * 1.65);
  const comboMult = comboStep === 3 ? 1.45 : comboStep === 2 ? 1.15 : 1.0;
  return Math.round(base * comboMult);
}

export type FightingSkillKind = 'cyclone' | 'blade-wave' | 'sky-plunge' | 'riposte';

export function computeFightingSkillDamage(
  skill: FightingSkillKind,
  stance: ElementType,
  attackPower: number,
  swordMult: number
): number {
  const base = (STANCES[stance].baseDamage + attackPower) * swordMult;
  switch (skill) {
    case 'cyclone':
      return Math.round(base * 1.55);
    case 'blade-wave':
      return Math.round(base * 2.05);
    case 'sky-plunge':
      return Math.round(base * 1.9);
    case 'riposte':
      return Math.round(base * 1.85);
  }
}

export function resolvePerfectParry(
  parryWindowRemaining: number,
  rawDamage: number
): {
  parried: boolean;
  finalDamage: number;
  kiGain: number;
  staminaGain: number;
  riposteDuration: number;
} {
  if (parryWindowRemaining > 0) {
    return {
      parried: true,
      finalDamage: 0,
      kiGain: 25,
      staminaGain: 22,
      riposteDuration: 3.5,
    };
  }
  return {
    parried: false,
    finalDamage: rawDamage,
    kiGain: 0,
    staminaGain: 0,
    riposteDuration: 0,
  };
}

export function xpRequiredForLevel(level: number): number {
  return Math.round(70 + (level - 1) * 45 + Math.pow(level - 1, 1.35) * 18);
}

export function formatRunDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function resolveDefeatCause(
  victory: boolean,
  lastDamageSource: DefeatCause | null
): DefeatCause | null {
  if (victory) return null;
  if (lastDamageSource) return { ...lastDamageSource };
  return {
    kind: 'unknown',
    name: 'Cursed Forces',
    detail: 'Overwhelmed in Combat',
  };
}

/**
 * Exact Amanatides-Woo grid DDA ray traversal between (x0, y0) and (x1, y1).
 * Returns true ONLY if the straight segment crosses zero solid wall tiles,
 * including diagonal corner-pinch checks. Guarantees enemies cannot initiate
 * or land melee, AoE slam, charge, or projectile hits through walls regardless
 * of how close the player stands to the wall face.
 */
export function hasLineOfSight(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  isWallBlocked: (tileX: number, tileY: number) => boolean
): boolean {
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);

  if (isWallBlocked(cx, cy) || isWallBlocked(tx, ty)) {
    return false;
  }
  if (cx === tx && cy === ty) {
    return true;
  }

  const dx = x1 - x0;
  const dy = y1 - y0;
  const stepX = dx >= 0 ? 1 : -1;
  const stepY = dy >= 0 ? 1 : -1;
  const tDeltaX = Math.abs(dx) < 1e-9 ? Infinity : Math.abs(1 / dx);
  const tDeltaY = Math.abs(dy) < 1e-9 ? Infinity : Math.abs(1 / dy);

  let tMaxX =
    Math.abs(dx) < 1e-9
      ? Infinity
      : (dx > 0 ? cx + 1 - x0 : x0 - cx) * tDeltaX;
  let tMaxY =
    Math.abs(dy) < 1e-9
      ? Infinity
      : (dy > 0 ? cy + 1 - y0 : y0 - cy) * tDeltaY;

  const maxSteps = Math.abs(tx - cx) + Math.abs(ty - cy) + 4;
  for (let i = 0; i < maxSteps; i++) {
    if (cx === tx && cy === ty) {
      return true;
    }

    if (Math.abs(tMaxX - tMaxY) < 1e-7) {
      // Exact corner traversal: block if either orthogonal neighbor is a solid wall
      if (isWallBlocked(cx + stepX, cy) || isWallBlocked(cx, cy + stepY)) {
        return false;
      }
      cx += stepX;
      cy += stepY;
      tMaxX += tDeltaX;
      tMaxY += tDeltaY;
    } else if (tMaxX < tMaxY) {
      cx += stepX;
      tMaxX += tDeltaX;
    } else {
      cy += stepY;
      tMaxY += tDeltaY;
    }

    if (isWallBlocked(cx, cy)) {
      return false;
    }
  }

  return true;
}

export type EnemyPolicy = 'chaser' | 'charger' | 'kiter' | 'heavy';

export interface EnemyArchetypeSpec {
  name: string;
  policy: EnemyPolicy;
  hp: number;
  speed: number;
  damage: number;
  attackRange: number;
  aggroRange: number;
  xp: number;
  score: number;
  windupSec: number;
  dashSpeed?: number;
  slamRadius?: number;
  projectileRgb?: [number, number, number];
}

export const ENEMY_SPECS: Record<EnemyArchetype, EnemyArchetypeSpec> = {
  // Classic Edo Samurai & Oni
  ashigaru: {
    name: 'Ashigaru Spearman',
    policy: 'chaser',
    hp: 52,
    speed: 4.1,
    damage: 12,
    attackRange: 1.85,
    aggroRange: 13,
    xp: 26,
    score: 120,
    windupSec: 0.50,
  },
  ronin: {
    name: 'Cursed Ronin',
    policy: 'charger',
    hp: 82,
    speed: 4.7,
    damage: 19,
    attackRange: 5.5,
    aggroRange: 15,
    xp: 44,
    score: 220,
    windupSec: 0.62,
    dashSpeed: 18.5,
  },
  onmyoji: {
    name: 'Dark Onmyoji',
    policy: 'kiter',
    hp: 60,
    speed: 3.6,
    damage: 15,
    attackRange: 10.5,
    aggroRange: 16,
    xp: 38,
    score: 185,
    windupSec: 0.62,
    projectileRgb: [216, 116, 255],
  },
  oni: {
    name: 'Crimson Oni',
    policy: 'heavy',
    hp: 145,
    speed: 3.1,
    damage: 28,
    attackRange: 2.8,
    aggroRange: 14,
    xp: 85,
    score: 420,
    windupSec: 0.72,
    slamRadius: 3.3,
  },

  // Famous Japanese Folklore Yokai
  kitsune: {
    name: 'Kyubi Kitsune',
    policy: 'kiter',
    hp: 74,
    speed: 4.4,
    damage: 17,
    attackRange: 11.0,
    aggroRange: 17,
    xp: 52,
    score: 260,
    windupSec: 0.54,
    projectileRgb: [255, 198, 72],
  },
  tengu: {
    name: 'Karasu Tengu',
    policy: 'charger',
    hp: 90,
    speed: 5.3,
    damage: 21,
    attackRange: 6.4,
    aggroRange: 17,
    xp: 58,
    score: 290,
    windupSec: 0.50,
    dashSpeed: 21.5,
  },
  kappa: {
    name: 'Kamo Kappa',
    policy: 'chaser',
    hp: 64,
    speed: 4.85,
    damage: 15,
    attackRange: 2.0,
    aggroRange: 14,
    xp: 36,
    score: 180,
    windupSec: 0.48,
  },
  yurei: {
    name: 'Vengeful Yurei',
    policy: 'kiter',
    hp: 68,
    speed: 3.9,
    damage: 18,
    attackRange: 11.2,
    aggroRange: 17,
    xp: 50,
    score: 250,
    windupSec: 0.58,
    projectileRgb: [110, 238, 224],
  },
  'yuki-onna': {
    name: 'Yuki-Onna',
    policy: 'kiter',
    hp: 76,
    speed: 3.8,
    damage: 19,
    attackRange: 11.5,
    aggroRange: 17,
    xp: 56,
    score: 275,
    windupSec: 0.58,
    projectileRgb: [125, 224, 255],
  },
  jorogumo: {
    name: 'Jorogumo Spider',
    policy: 'charger',
    hp: 96,
    speed: 5.1,
    damage: 22,
    attackRange: 5.8,
    aggroRange: 16,
    xp: 64,
    score: 320,
    windupSec: 0.52,
    dashSpeed: 20.5,
  },
  karakasa: {
    name: 'Karakasa-Obake',
    policy: 'chaser',
    hp: 58,
    speed: 5.0,
    damage: 14,
    attackRange: 2.1,
    aggroRange: 15,
    xp: 38,
    score: 190,
    windupSec: 0.46,
  },
  gashadokuro: {
    name: 'Gashadokuro Titan',
    policy: 'heavy',
    hp: 185,
    speed: 2.8,
    damage: 34,
    attackRange: 3.3,
    aggroRange: 16,
    xp: 115,
    score: 560,
    windupSec: 0.78,
    slamRadius: 3.8,
  },
  'umi-bozu': {
    name: 'Umi-Bozu Sea Monk',
    policy: 'heavy',
    hp: 168,
    speed: 2.9,
    damage: 31,
    attackRange: 3.2,
    aggroRange: 16,
    xp: 105,
    score: 510,
    windupSec: 0.75,
    slamRadius: 3.7,
  },

  // Indian National & Sacred Animal Guardians
  'bengal-tiger': {
    name: 'Royal Bengal Tiger',
    policy: 'charger',
    hp: 112,
    speed: 5.8,
    damage: 26,
    attackRange: 6.5,
    aggroRange: 18,
    xp: 78,
    score: 390,
    windupSec: 0.48,
    dashSpeed: 22.8,
  },
  'sacred-peacock': {
    name: 'Mayura Divine Peacock',
    policy: 'kiter',
    hp: 86,
    speed: 4.3,
    damage: 20,
    attackRange: 11.8,
    aggroRange: 18,
    xp: 68,
    score: 340,
    windupSec: 0.55,
    projectileRgb: [52, 232, 182],
  },
  'sacred-elephant': {
    name: 'Airavata Temple Elephant',
    policy: 'heavy',
    hp: 205,
    speed: 2.7,
    damage: 35,
    attackRange: 3.5,
    aggroRange: 16,
    xp: 130,
    score: 640,
    windupSec: 0.80,
    slamRadius: 4.1,
  },
  'king-cobra': {
    name: 'Sacred Naga Cobra',
    policy: 'kiter',
    hp: 78,
    speed: 4.2,
    damage: 21,
    attackRange: 10.8,
    aggroRange: 17,
    xp: 62,
    score: 310,
    windupSec: 0.52,
    projectileRgb: [250, 204, 48],
  },
  'sacred-bull': {
    name: 'Nandi Celestial Bull',
    policy: 'charger',
    hp: 136,
    speed: 5.1,
    damage: 29,
    attackRange: 6.2,
    aggroRange: 17,
    xp: 92,
    score: 460,
    windupSec: 0.54,
    dashSpeed: 21.0,
  },

  // Alpine Summit Colossi (Limited, Tough 3-4+ Hit, Relentless Smashing Pursuers)
  yeti: {
    name: 'Himalayan Yeti',
    policy: 'heavy',
    hp: 195,
    speed: 5.4,
    damage: 26,
    attackRange: 3.1,
    aggroRange: 36,
    xp: 120,
    score: 580,
    windupSec: 0.62,
    slamRadius: 3.8,
  },
  bigfoot: {
    name: 'Alpine Bigfoot',
    policy: 'heavy',
    hp: 215,
    speed: 5.1,
    damage: 29,
    attackRange: 3.2,
    aggroRange: 38,
    xp: 135,
    score: 640,
    windupSec: 0.66,
    slamRadius: 4.0,
  },
  'labyrinth-warden': {
    name: 'Labyrinth Warden',
    policy: 'chaser',
    hp: 820,
    speed: 5.4,
    damage: 46,
    attackRange: 2.75,
    aggroRange: 26,
    xp: 240,
    score: 1200,
    windupSec: 0.44,
  },
};

export function createEnemy(
  id: number,
  archetype: EnemyArchetype,
  x: number,
  y: number,
  difficultyScale: number
): EnemyEntity {
  const spec = ENEMY_SPECS[archetype];
  const mult = 1 + (difficultyScale - 1) * 0.25;
  const maxHp = Math.round(spec.hp * mult);

  return {
    id,
    archetype,
    name: spec.name,
    x,
    y,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    hp: maxHp,
    maxHp,
    speed: spec.speed,
    attackDamage: Math.round(spec.damage * mult),
    attackRange: spec.attackRange,
    aggroRange: spec.aggroRange,
    state: 'idle',
    stateTimer: 0.7,
    attackCooldown: 0.85,
    hitFlash: 0,
    appliedElement: null,
    elementTimer: 0,
    walkCycle: 0,
    hasAttackToken: false,
    targetX: x,
    targetY: y,
    koTimer: 0,
    xpValue: spec.xp,
    scoreValue: spec.score,
  };
}

export interface EnemyStepEvents {
  meleeHitDamage: number;
  slamAoeRadius: number;
  fireProjectile: boolean;
  projectileRgb: [number, number, number];
  windupStarted: boolean;
}

export interface EnemyNeighbor {
  id: number;
  x: number;
  y: number;
  state: EnemyEntity['state'];
}

/**
 * Soft separation vector keeping active enemies from stacking onto the same tile during skirmishes.
 */
export function computeEnemyCrowdSeparation(
  enemy: Pick<EnemyEntity, 'id' | 'x' | 'y'>,
  neighbors?: readonly EnemyNeighbor[],
  minDist = 1.65
): { sx: number; sy: number } {
  if (!neighbors || neighbors.length <= 1) return { sx: 0, sy: 0 };
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < neighbors.length; i++) {
    const other = neighbors[i];
    if (other.id === enemy.id || other.state === 'dying') continue;
    const dx = enemy.x - other.x;
    const dy = enemy.y - other.y;
    const d = Math.hypot(dx, dy);
    if (d >= minDist) continue;
    const strength = (minDist - d) / minDist;
    if (d < 0.01) {
      const ang = (enemy.id * 2.39996) % (Math.PI * 2);
      sx += Math.cos(ang) * strength;
      sy += Math.sin(ang) * strength;
    } else {
      sx += (dx / d) * strength;
      sy += (dy / d) * strength;
    }
  }
  return { sx, sy };
}

/**
 * Pure AI policy step supporting all 20 Japanese folklore, Indian sacred & Alpine archetypes
 * across 4 distinct behavior policies: Chaser, Dash-Charger/Pouncer, Ranged Kiter, and Heavy AoE Brute.
 */
export function stepEnemyBehavior(
  enemy: EnemyEntity,
  playerX: number,
  playerY: number,
  dt: number,
  activeTokenCount: number,
  maxTokens: number,
  isWalkable: (wx: number, wy: number) => boolean,
  isWallBlocked?: (tileX: number, tileY: number) => boolean,
  neighbors?: readonly EnemyNeighbor[]
): EnemyStepEvents {
  const spec = ENEMY_SPECS[enemy.archetype];
  const policy = spec.policy;
  const events: EnemyStepEvents = {
    meleeHitDamage: 0,
    slamAoeRadius: 0,
    fireProjectile: false,
    projectileRgb: spec.projectileRgb ?? [216, 116, 255],
    windupStarted: false,
  };

  if (enemy.state === 'dying') {
    enemy.koTimer -= dt;
    return events;
  }

  if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
  if (enemy.attackCooldown > 0) enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);
  if (enemy.elementTimer > 0) {
    enemy.elementTimer -= dt;
    if (enemy.elementTimer <= 0) enemy.appliedElement = null;
  }

  // Flashbang blind / stun state — enemy cannot attack and staggers dizzily
  if (enemy.blindTimer && enemy.blindTimer > 0) {
    enemy.blindTimer = Math.max(0, enemy.blindTimer - dt);
    enemy.hasAttackToken = false;
    enemy.state = 'stagger';
    enemy.stateTimer = Math.max(enemy.stateTimer, 0.15);
    enemy.walkCycle += dt * 2.2;
    const driftAng = enemy.id * 1.7 + enemy.walkCycle * 1.6;
    const bnx = enemy.x + (enemy.vx + Math.cos(driftAng) * 0.75) * dt;
    const bny = enemy.y + (enemy.vy + Math.sin(driftAng) * 0.75) * dt;
    if (isWalkable(bnx, enemy.y)) enemy.x = bnx;
    if (isWalkable(enemy.x, bny)) enemy.y = bny;
    enemy.vx *= Math.pow(0.08, dt);
    enemy.vy *= Math.pow(0.08, dt);
    if (enemy.blindTimer <= 0) {
      enemy.state = 'patrol';
      enemy.stateTimer = 0.5;
    }
    return events;
  }

  if (enemy.state === 'stagger') {
    enemy.stateTimer -= dt;
    const nx = enemy.x + enemy.vx * dt;
    const ny = enemy.y + enemy.vy * dt;
    if (isWalkable(nx, enemy.y)) enemy.x = nx;
    if (isWalkable(enemy.x, ny)) enemy.y = ny;
    enemy.vx *= Math.pow(0.08, dt);
    enemy.vy *= Math.pow(0.08, dt);
    if (enemy.stateTimer <= 0) {
      enemy.state = 'pursue';
      enemy.hasAttackToken = false;
    }
    return events;
  }

  const dx = playerX - enemy.x;
  const dy = playerY - enemy.y;
  const dist = Math.hypot(dx, dy);
  const dirX = dist > 0.001 ? dx / dist : 0;
  const dirY = dist > 0.001 ? dy / dist : 1;
  const clearSight = isWallBlocked
    ? hasLineOfSight(enemy.x, enemy.y, playerX, playerY, isWallBlocked)
    : true;

  if (enemy.state === 'windup') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = 'attack';
      if (policy === 'charger') {
        if (!clearSight) {
          enemy.state = 'recover';
          enemy.stateTimer = 0.45;
          enemy.attackCooldown = 1.2;
          enemy.hasAttackToken = false;
          return events;
        }
        const tdx = enemy.targetX - enemy.x;
        const tdy = enemy.targetY - enemy.y;
        const td = Math.hypot(tdx, tdy) || 1;
        const dashSpd = spec.dashSpeed ?? 19.0;
        enemy.vx = (tdx / td) * dashSpd;
        enemy.vy = (tdy / td) * dashSpd;
        enemy.stateTimer = 0.25;
      } else if (policy === 'kiter') {
        if (clearSight) {
          events.fireProjectile = true;
        }
        enemy.state = 'recover';
        enemy.stateTimer = 0.64;
        enemy.attackCooldown = 2.15;
        enemy.hasAttackToken = false;
      } else if (policy === 'heavy') {
        const slamR = spec.slamRadius ?? 3.3;
        events.slamAoeRadius = slamR;
        if (dist <= slamR && clearSight) events.meleeHitDamage = enemy.attackDamage;
        const isAlpineSmasher = enemy.archetype === 'yeti' || enemy.archetype === 'bigfoot';
        if (isAlpineSmasher) {
          // Hold dedicated smashing-down pose for 0.28s so both 3D and 2.5D show the crushing fist impact
          enemy.state = 'attack';
          enemy.vx = 0;
          enemy.vy = 0;
          enemy.stateTimer = 0.28;
        } else {
          enemy.state = 'recover';
          enemy.stateTimer = 0.86;
          enemy.attackCooldown = 2.35;
          enemy.hasAttackToken = false;
        }
      } else {
        if (dist <= enemy.attackRange + 0.75 && clearSight) {
          events.meleeHitDamage = enemy.attackDamage;
        }
        enemy.state = 'recover';
        enemy.stateTimer = 0.54;
        enemy.attackCooldown = 1.45;
        enemy.hasAttackToken = false;
      }
    }
    return events;
  }

  if (enemy.state === 'attack') {
    enemy.stateTimer -= dt;
    if (policy === 'heavy') {
      // Yeti & Bigfoot hold their ground-smash impact pose before recovering quickly to keep chasing
      if (enemy.stateTimer <= 0) {
        enemy.state = 'recover';
        enemy.stateTimer = 0.48;
        enemy.attackCooldown = 1.35;
        enemy.hasAttackToken = false;
      }
      return events;
    }
    const prevX = enemy.x;
    const prevY = enemy.y;
    const nx = enemy.x + enemy.vx * dt;
    const ny = enemy.y + enemy.vy * dt;
    const canMoveX = isWalkable(nx, enemy.y);
    const canMoveY = isWalkable(canMoveX ? nx : enemy.x, ny);
    if (canMoveX) enemy.x = nx;
    if (canMoveY) enemy.y = ny;

    const postDashSight = isWallBlocked
      ? hasLineOfSight(enemy.x, enemy.y, playerX, playerY, isWallBlocked)
      : true;
    if (Math.hypot(playerX - enemy.x, playerY - enemy.y) <= 1.6 && postDashSight) {
      events.meleeHitDamage = enemy.attackDamage;
      enemy.state = 'recover';
      enemy.stateTimer = 0.68;
      enemy.attackCooldown = 2.2;
      enemy.hasAttackToken = false;
      return events;
    }
    // Stop charge cleanly if slammed directly into a solid wall
    const movedDist = Math.hypot(enemy.x - prevX, enemy.y - prevY);
    if (enemy.stateTimer <= 0 || movedDist < 0.005) {
      enemy.state = 'recover';
      enemy.stateTimer = 0.68;
      enemy.attackCooldown = 2.05;
      enemy.hasAttackToken = false;
    }
    return events;
  }

  if (enemy.state === 'recover') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = dist <= enemy.aggroRange ? 'pursue' : 'idle';
    }
    return events;
  }

  const leashExtra = enemy.archetype === 'yeti' || enemy.archetype === 'bigfoot' ? 24 : 4;
  if (dist > enemy.aggroRange + leashExtra) {
    enemy.state = 'idle';
    enemy.hasAttackToken = false;
    const hdx = enemy.homeX - enemy.x;
    const hdy = enemy.homeY - enemy.y;
    const hd = Math.hypot(hdx, hdy);
    if (hd > 1.5) {
      const step = enemy.speed * 0.45 * dt;
      const nx = enemy.x + (hdx / hd) * step;
      const ny = enemy.y + (hdy / hd) * step;
      if (isWalkable(nx, enemy.y)) enemy.x = nx;
      if (isWalkable(enemy.x, ny)) enemy.y = ny;
      enemy.walkCycle += step;
    }
    return events;
  }

  enemy.facingX = dirX;
  enemy.facingY = dirY;

  const canClaimToken = enemy.hasAttackToken || activeTokenCount < maxTokens;
  if (clearSight && enemy.attackCooldown <= 0 && canClaimToken) {
    if (
      (policy === 'chaser' && dist <= enemy.attackRange) ||
      (policy === 'heavy' && dist <= enemy.attackRange) ||
      (policy === 'charger' && dist <= enemy.attackRange && dist >= 2.2) ||
      (policy === 'kiter' && dist <= enemy.attackRange && dist >= 3.5)
    ) {
      enemy.hasAttackToken = true;
      enemy.state = 'windup';
      enemy.targetX = playerX;
      enemy.targetY = playerY;
      enemy.stateTimer = spec.windupSec;
      events.windupStarted = true;
      return events;
    }
  }

  let moveX = 0;
  let moveY = 0;

  if (policy === 'kiter') {
    if (dist < 5.5) {
      enemy.state = 'kite';
      moveX = -dirX;
      moveY = -dirY;
    } else if (dist > 9.5) {
      enemy.state = 'pursue';
      moveX = dirX;
      moveY = dirY;
    } else {
      enemy.state = 'kite';
      const strafeDir = enemy.id % 2 === 0 ? 1 : -1;
      moveX = -dirY * strafeDir * 0.72;
      moveY = dirX * strafeDir * 0.72;
    }
  } else if (policy === 'charger') {
    enemy.state = 'pursue';
    const flank = enemy.id % 2 === 0 ? 0.35 : -0.35;
    moveX = dirX - dirY * flank;
    moveY = dirY + dirX * flank;
  } else if (policy === 'heavy') {
    enemy.state = 'pursue';
    if (dist > 1.95) {
      const slot = ((enemy.id % 3) - 1) * 0.22;
      moveX = dirX - dirY * slot;
      moveY = dirY + dirX * slot;
    }
  } else {
    enemy.state = 'pursue';
    if (dist > 1.35) {
      // Karakasa & Kappa weave slightly; melee foes spread around flanking angles when approaching together
      const slotBias = dist < 6.0 ? (((enemy.id % 5) - 2) * 0.14) : 0;
      const weave =
        enemy.archetype === 'karakasa' || enemy.archetype === 'kappa'
          ? Math.sin(enemy.walkCycle * 1.4 + enemy.id) * 0.42
          : 0;
      const lateral = weave + slotBias;
      moveX = dirX - dirY * lateral;
      moveY = dirY + dirX * lateral;
    }
  }

  // Crowd separation keeps pursuing enemies spaced out around the player instead of overlapping
  if (neighbors && neighbors.length > 1) {
    const sep = computeEnemyCrowdSeparation(enemy, neighbors, 1.65);
    moveX += sep.sx * 1.35;
    moveY += sep.sy * 1.35;
  }

  const mLen = Math.hypot(moveX, moveY);
  if (mLen > 0.01) {
    const step = enemy.speed * dt;
    const nx = enemy.x + (moveX / mLen) * step;
    const ny = enemy.y + (moveY / mLen) * step;
    let moved = false;
    if (isWalkable(nx, enemy.y)) {
      enemy.x = nx;
      moved = true;
    }
    if (isWalkable(enemy.x, ny)) {
      enemy.y = ny;
      moved = true;
    }
    if (moved) enemy.walkCycle += step;
  }

  return events;
}
