import {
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

export function xpRequiredForLevel(level: number): number {
  return Math.round(70 + (level - 1) * 45 + Math.pow(level - 1, 1.35) * 18);
}

export function createEnemy(
  id: number,
  archetype: EnemyArchetype,
  x: number,
  y: number,
  difficultyScale: number
): EnemyEntity {
  const mult = 1 + (difficultyScale - 1) * 0.25;
  switch (archetype) {
    case 'ashigaru':
      // Swift Chaser / Swarmer
      return {
        id,
        archetype,
        name: 'Ashigaru Spearman',
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        hp: Math.round(52 * mult),
        maxHp: Math.round(52 * mult),
        speed: 4.3,
        attackDamage: Math.round(12 * mult),
        attackRange: 1.7,
        aggroRange: 13,
        state: 'idle',
        stateTimer: 0.6,
        attackCooldown: 0.6,
        hitFlash: 0,
        appliedElement: null,
        elementTimer: 0,
        walkCycle: 0,
        hasAttackToken: false,
        targetX: x,
        targetY: y,
        koTimer: 0,
        xpValue: 26,
        scoreValue: 120,
      };
    case 'ronin':
      // Line-of-Sight Iaijutsu Dash-Charger
      return {
        id,
        archetype,
        name: 'Cursed Ronin',
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        hp: Math.round(82 * mult),
        maxHp: Math.round(82 * mult),
        speed: 4.8,
        attackDamage: Math.round(19 * mult),
        attackRange: 5.5,
        aggroRange: 15,
        state: 'idle',
        stateTimer: 0.8,
        attackCooldown: 1.0,
        hitFlash: 0,
        appliedElement: null,
        elementTimer: 0,
        walkCycle: 0,
        hasAttackToken: false,
        targetX: x,
        targetY: y,
        koTimer: 0,
        xpValue: 44,
        scoreValue: 220,
      };
    case 'onmyoji':
      // Ranged Kiter & Spirit Orb Caster
      return {
        id,
        archetype,
        name: 'Dark Onmyoji',
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        hp: Math.round(60 * mult),
        maxHp: Math.round(60 * mult),
        speed: 3.6,
        attackDamage: Math.round(15 * mult),
        attackRange: 10.5,
        aggroRange: 16,
        state: 'idle',
        stateTimer: 0.9,
        attackCooldown: 1.2,
        hitFlash: 0,
        appliedElement: null,
        elementTimer: 0,
        walkCycle: 0,
        hasAttackToken: false,
        targetX: x,
        targetY: y,
        koTimer: 0,
        xpValue: 38,
        scoreValue: 185,
      };
    case 'oni':
      // Heavy Slam Brute with telegraphed shockwave
      return {
        id,
        archetype,
        name: 'Crimson Oni',
        x,
        y,
        homeX: x,
        homeY: y,
        vx: 0,
        vy: 0,
        facingX: 0,
        facingY: 1,
        hp: Math.round(145 * mult),
        maxHp: Math.round(145 * mult),
        speed: 3.1,
        attackDamage: Math.round(28 * mult),
        attackRange: 2.8,
        aggroRange: 14,
        state: 'idle',
        stateTimer: 1.0,
        attackCooldown: 1.4,
        hitFlash: 0,
        appliedElement: null,
        elementTimer: 0,
        walkCycle: 0,
        hasAttackToken: false,
        targetX: x,
        targetY: y,
        koTimer: 0,
        xpValue: 85,
        scoreValue: 420,
      };
  }
}

export interface EnemyStepEvents {
  meleeHitDamage: number;
  slamAoeRadius: number;
  fireProjectile: boolean;
  windupStarted: boolean;
}

/**
 * Pure AI policy step for the 4 distinct enemy archetypes.
 * Enforces an attack token budget so large crowds remain fair and readable.
 */
export function stepEnemyBehavior(
  enemy: EnemyEntity,
  playerX: number,
  playerY: number,
  dt: number,
  activeTokenCount: number,
  maxTokens: number,
  isWalkable: (wx: number, wy: number) => boolean
): EnemyStepEvents {
  const events: EnemyStepEvents = {
    meleeHitDamage: 0,
    slamAoeRadius: 0,
    fireProjectile: false,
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

  if (enemy.state === 'windup') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.state = 'attack';
      if (enemy.archetype === 'ronin') {
        // Iaijutsu dash strike toward locked target point
        const tdx = enemy.targetX - enemy.x;
        const tdy = enemy.targetY - enemy.y;
        const td = Math.hypot(tdx, tdy) || 1;
        enemy.vx = (tdx / td) * 19.0;
        enemy.vy = (tdy / td) * 19.0;
        enemy.stateTimer = 0.24;
      } else if (enemy.archetype === 'onmyoji') {
        events.fireProjectile = true;
        enemy.state = 'recover';
        enemy.stateTimer = 0.55;
        enemy.attackCooldown = 2.1;
        enemy.hasAttackToken = false;
      } else if (enemy.archetype === 'oni') {
        events.slamAoeRadius = 3.2;
        if (dist <= 3.2) events.meleeHitDamage = enemy.attackDamage;
        enemy.state = 'recover';
        enemy.stateTimer = 0.75;
        enemy.attackCooldown = 2.3;
        enemy.hasAttackToken = false;
      } else {
        // Ashigaru spear thrust
        if (dist <= enemy.attackRange + 0.7) {
          events.meleeHitDamage = enemy.attackDamage;
        }
        enemy.state = 'recover';
        enemy.stateTimer = 0.4;
        enemy.attackCooldown = 1.3;
        enemy.hasAttackToken = false;
      }
    }
    return events;
  }

  if (enemy.state === 'attack') {
    // Ronin active dash-slash phase
    enemy.stateTimer -= dt;
    const nx = enemy.x + enemy.vx * dt;
    const ny = enemy.y + enemy.vy * dt;
    if (isWalkable(nx, enemy.y)) enemy.x = nx;
    if (isWalkable(enemy.x, ny)) enemy.y = ny;
    if (Math.hypot(playerX - enemy.x, playerY - enemy.y) <= 1.55) {
      events.meleeHitDamage = enemy.attackDamage;
      enemy.state = 'recover';
      enemy.stateTimer = 0.55;
      enemy.attackCooldown = 2.2;
      enemy.hasAttackToken = false;
      return events;
    }
    if (enemy.stateTimer <= 0) {
      enemy.state = 'recover';
      enemy.stateTimer = 0.55;
      enemy.attackCooldown = 2.0;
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

  // Idle / Patrol / Pursue / Kite policies
  if (dist > enemy.aggroRange + 4) {
    enemy.state = 'idle';
    enemy.hasAttackToken = false;
    // Gently wander near home anchor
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

  // Can we claim an attack token and enter telegraphed windup?
  const canClaimToken = enemy.hasAttackToken || activeTokenCount < maxTokens;
  if (enemy.attackCooldown <= 0 && canClaimToken) {
    if (
      (enemy.archetype === 'ashigaru' && dist <= enemy.attackRange) ||
      (enemy.archetype === 'oni' && dist <= enemy.attackRange) ||
      (enemy.archetype === 'ronin' && dist <= enemy.attackRange && dist >= 2.2) ||
      (enemy.archetype === 'onmyoji' && dist <= enemy.attackRange && dist >= 3.5)
    ) {
      enemy.hasAttackToken = true;
      enemy.state = 'windup';
      enemy.targetX = playerX;
      enemy.targetY = playerY;
      enemy.stateTimer =
        enemy.archetype === 'oni'
          ? 0.72
          : enemy.archetype === 'ronin'
          ? 0.56
          : enemy.archetype === 'onmyoji'
          ? 0.62
          : 0.42;
      events.windupStarted = true;
      return events;
    }
  }

  // Archetype-distinct locomotion policies
  let moveX = 0;
  let moveY = 0;

  if (enemy.archetype === 'onmyoji') {
    // Ranged Kiter: backs away if player is close, strafes at ideal cast distance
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
      moveX = -dirY * strafeDir * 0.7;
      moveY = dirX * strafeDir * 0.7;
    }
  } else if (enemy.archetype === 'ronin') {
    // Flanker/Charger: orbits slightly while closing to dash-range
    enemy.state = 'pursue';
    const flank = enemy.id % 2 === 0 ? 0.35 : -0.35;
    moveX = dirX - dirY * flank;
    moveY = dirY + dirX * flank;
  } else if (enemy.archetype === 'oni') {
    // Relentless heavy march directly toward player
    enemy.state = 'pursue';
    if (dist > 1.8) {
      moveX = dirX;
      moveY = dirY;
    }
  } else {
    // Ashigaru chaser
    enemy.state = 'pursue';
    if (dist > 1.3) {
      moveX = dirX;
      moveY = dirY;
    }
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
