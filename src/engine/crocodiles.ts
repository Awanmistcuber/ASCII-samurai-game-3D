import { hasLineOfSight } from './combat';
import { TileType } from './types';

export type CrocodileState =
  | 'patrol'
  | 'stalk'
  | 'submerge_telegraph'
  | 'leap'
  | 'recover';

export interface CrocodileEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  state: CrocodileState;
  stateTimer: number;
  leapProgress: number; // 0..1 parabolic jump arc
  leapStartX: number;
  leapStartY: number;
  leapTargetX: number;
  leapTargetY: number;
  cooldown: number;
  swimPhase: number;
  hitDealt: boolean;
  hp: number;
  maxHp: number;
  hitFlash: number;
}

export interface CrocodileStepEvent {
  telegraphStarted: boolean;
  leapLaunched: boolean;
  biteDamage: number;
  biteKnockX: number;
  biteKnockY: number;
  splashAt: { x: number; y: number } | null;
}

export const MAX_ACTIVE_CROCODILES = 18;
export const CROC_LEAP_DAMAGE = 34;

export function createCrocodile(id: number, x: number, y: number, angle = 0): CrocodileEntity {
  return {
    id,
    x,
    y,
    vx: 0,
    vy: 0,
    angle,
    state: 'patrol',
    stateTimer: 1.0 + (id % 5) * 0.35,
    leapProgress: 0,
    leapStartX: x,
    leapStartY: y,
    leapTargetX: x,
    leapTargetY: y,
    cooldown: 0.35 + (id % 4) * 0.2,
    swimPhase: (id * 1.7) % (Math.PI * 2),
    hitDealt: false,
    hp: 65,
    maxHp: 65,
    hitFlash: 0,
  };
}

/**
 * Finds water tiles near the player to densely populate rivers with swimming crocodiles,
 * making unbridged crossings (such as the south-east river) intensely dangerous.
 */
export function collectRiverSpawnCandidates(
  centerX: number,
  centerY: number,
  minRadius: number,
  maxRadius: number,
  getTile: (wx: number, wy: number) => TileType,
  existing: readonly CrocodileEntity[],
  minSpacing = 2.3
): Array<{ x: number; y: number }> {
  const candidates: Array<{ x: number; y: number }> = [];
  const minX = Math.max(4, Math.floor(centerX - maxRadius));
  const maxX = Math.min(251, Math.floor(centerX + maxRadius));
  const minY = Math.max(4, Math.floor(centerY - maxRadius));
  const maxY = Math.min(251, Math.floor(centerY + maxRadius));

  for (let wy = minY; wy <= maxY; wy += 2) {
    for (let wx = minX; wx <= maxX; wx += 2) {
      if (getTile(wx, wy) !== TileType.Water) continue;
      const cx = wx + 0.5;
      const cy = wy + 0.5;
      const d = Math.hypot(cx - centerX, cy - centerY);
      if (d < minRadius || d > maxRadius) continue;

      let tooClose = false;
      for (let i = 0; i < existing.length; i++) {
        if (Math.hypot(existing[i].x - cx, existing[i].y - cy) < minSpacing) {
          tooClose = true;
          break;
        }
      }
      if (!tooClose) {
        candidates.push({ x: cx, y: cy });
      }
    }
  }
  return candidates;
}

/**
 * Pure per-tick simulation for a single river crocodile:
 * - Patrols water channels swiftly
 * - Aggressively stalks players wading in the river or standing on the bank ONLY when line-of-sight is unobstructed by walls
 * - Telegraphs briefly with jaws cracking open before leaping high out of the water
 * - Launches a parabolic open-mouth lunge over the player's position that must be dodged!
 */
export function stepCrocodileBehavior(
  croc: CrocodileEntity,
  playerX: number,
  playerY: number,
  playerInWater: boolean,
  playerInvuln: boolean,
  dt: number,
  isWater: (wx: number, wy: number) => boolean,
  isWallBlocked?: (tileX: number, tileY: number) => boolean
): CrocodileStepEvent {
  const ev: CrocodileStepEvent = {
    telegraphStarted: false,
    leapLaunched: false,
    biteDamage: 0,
    biteKnockX: 0,
    biteKnockY: 0,
    splashAt: null,
  };

  croc.swimPhase += dt * (croc.state === 'stalk' ? 9.5 : 5.4);
  if (croc.hitFlash > 0) croc.hitFlash = Math.max(0, croc.hitFlash - dt);
  if (croc.cooldown > 0) croc.cooldown = Math.max(0, croc.cooldown - dt);

  const dx = playerX - croc.x;
  const dy = playerY - croc.y;
  const dist = Math.hypot(dx, dy);
  const toPlayerAngle = Math.atan2(dy, dx);
  const clearSight = isWallBlocked
    ? hasLineOfSight(croc.x, croc.y, playerX, playerY, isWallBlocked)
    : true;

  // 1. AIRBORNE PARABOLIC LEAP (jumps high over/onto the player with mouth wide open!)
  if (croc.state === 'leap') {
    const leapDuration = 0.54;
    const prevX = croc.x;
    const prevY = croc.y;
    croc.leapProgress = Math.min(1, croc.leapProgress + dt / leapDuration);
    const t = croc.leapProgress;

    const nextX = croc.leapStartX + (croc.leapTargetX - croc.leapStartX) * t;
    const nextY = croc.leapStartY + (croc.leapTargetY - croc.leapStartY) * t;

    // Never allow a crocodile leap to pass through a solid wall
    if (isWallBlocked && !hasLineOfSight(prevX, prevY, nextX, nextY, isWallBlocked)) {
      croc.state = 'recover';
      croc.stateTimer = 0.65;
      croc.cooldown = 1.05;
      croc.leapProgress = 0;
      ev.splashAt = { x: croc.x, y: croc.y };
      return ev;
    }

    croc.x = nextX;
    croc.y = nextY;

    // Strike window during the crest & downward pounce over the player
    const postLeapSight = isWallBlocked
      ? hasLineOfSight(croc.x, croc.y, playerX, playerY, isWallBlocked)
      : true;
    if (!croc.hitDealt && !playerInvuln && postLeapSight && t >= 0.34 && t <= 0.88) {
      const hitDist = Math.hypot(playerX - croc.x, playerY - croc.y);
      if (hitDist <= 1.38) {
        croc.hitDealt = true;
        const len = Math.hypot(croc.leapTargetX - croc.leapStartX, croc.leapTargetY - croc.leapStartY) || 1;
        ev.biteDamage = CROC_LEAP_DAMAGE;
        ev.biteKnockX = (croc.leapTargetX - croc.leapStartX) / len;
        ev.biteKnockY = (croc.leapTargetY - croc.leapStartY) / len;
      }
    }

    if (croc.leapProgress >= 1) {
      croc.state = 'recover';
      croc.stateTimer = 0.72;
      croc.cooldown = 1.05;
      croc.leapProgress = 0;
      ev.splashAt = { x: croc.x, y: croc.y };
    }
    return ev;
  }

  // 2. TELEGRAPH COIL (0.40s brief hiss & jaws cracking open before vaulting!)
  if (croc.state === 'submerge_telegraph') {
    if (!clearSight) {
      // Lost visual behind a wall — abort leap and resume patrol
      croc.state = 'patrol';
      croc.stateTimer = 0.65;
      return ev;
    }
    croc.angle = toPlayerAngle;
    croc.stateTimer -= dt;
    // Slight recoil backward in water as it coils
    const rx = croc.x - Math.cos(toPlayerAngle) * 1.1 * dt;
    const ry = croc.y - Math.sin(toPlayerAngle) * 1.1 * dt;
    if (isWater(rx, ry)) {
      croc.x = rx;
      croc.y = ry;
    }

    if (croc.stateTimer <= 0) {
      croc.state = 'leap';
      croc.leapProgress = 0;
      croc.hitDealt = false;
      croc.leapStartX = croc.x;
      croc.leapStartY = croc.y;
      // Overshoot slightly past player so it literally leaps OVER the player!
      const lungeDist = Math.min(6.4, Math.max(3.6, dist + 1.45));
      croc.leapTargetX = croc.x + Math.cos(toPlayerAngle) * lungeDist;
      croc.leapTargetY = croc.y + Math.sin(toPlayerAngle) * lungeDist;
      croc.angle = toPlayerAngle;
      ev.leapLaunched = true;
      ev.splashAt = { x: croc.x, y: croc.y };
    }
    return ev;
  }

  // 3. POST-LEAP RECOVER (slides back into river water if leap landed near the bank)
  if (croc.state === 'recover') {
    croc.stateTimer -= dt;
    if (!isWater(croc.x, croc.y)) {
      // Slide back toward leapStart water point
      const backDx = croc.leapStartX - croc.x;
      const backDy = croc.leapStartY - croc.y;
      const backLen = Math.hypot(backDx, backDy) || 1;
      croc.x += (backDx / backLen) * 5.8 * dt;
      croc.y += (backDy / backLen) * 5.8 * dt;
      croc.angle = Math.atan2(backDy, backDx);
    }
    if (croc.stateTimer <= 0 && isWater(croc.x, croc.y)) {
      croc.state = 'patrol';
      croc.stateTimer = 0.6;
    }
    return ev;
  }

  // Determine whether player is vulnerable in water or right at the shore
  const nearWaterBank =
    playerInWater ||
    isWater(playerX + 1.5, playerY) ||
    isWater(playerX - 1.5, playerY) ||
    isWater(playerX, playerY + 1.5) ||
    isWater(playerX, playerY - 1.5);

  const aggroRange = playerInWater ? 19.5 : 11.5;

  // 4. STALK & INTERCEPT (never detects player if a wall sits between them)
  if (clearSight && dist <= aggroRange && nearWaterBank) {
    croc.state = 'stalk';
    croc.angle = toPlayerAngle;

    // Launch leaping jaws attack when close enough!
    const leapRange = playerInWater ? 5.2 : 4.2;
    if (dist <= leapRange && croc.cooldown <= 0) {
      croc.state = 'submerge_telegraph';
      croc.stateTimer = 0.38;
      ev.telegraphStarted = true;
      ev.splashAt = { x: croc.x, y: croc.y };
      return ev;
    }

    // Fast serpentine swimming surge through the river
    const swimSpeed = playerInWater ? 5.65 : 4.2;
    const weave = Math.sin(croc.swimPhase * 1.1) * 0.28;
    const moveAngle = toPlayerAngle + weave;
    const nx = croc.x + Math.cos(moveAngle) * swimSpeed * dt;
    const ny = croc.y + Math.sin(moveAngle) * swimSpeed * dt;

    if (isWater(nx, croc.y)) {
      croc.x = nx;
    }
    if (isWater(croc.x, ny)) {
      croc.y = ny;
    }
    return ev;
  }

  // 5. SWIFT RIVER PATROL (swimming back & forth along channels)
  croc.state = 'patrol';
  croc.stateTimer -= dt;
  const patrolSpeed = 3.4;
  const nx = croc.x + Math.cos(croc.angle) * patrolSpeed * dt;
  const ny = croc.y + Math.sin(croc.angle) * patrolSpeed * dt;

  if (isWater(nx, ny)) {
    croc.x = nx;
    croc.y = ny;
    if (croc.stateTimer <= 0) {
      croc.stateTimer = 1.4 + ((croc.id * 17) % 10) * 0.14;
      croc.angle += Math.sin(croc.swimPhase) * 0.85;
    }
  } else {
    // Steer along the river channel instead of getting stuck against a bank
    let turned = false;
    const probes = [0.65, -0.65, 1.35, -1.35, 2.2, -2.2, Math.PI];
    for (let i = 0; i < probes.length; i++) {
      const candAngle = croc.angle + probes[i];
      if (isWater(croc.x + Math.cos(candAngle) * 0.8, croc.y + Math.sin(candAngle) * 0.8)) {
        croc.angle = candAngle;
        turned = true;
        break;
      }
    }
    if (!turned) croc.angle += Math.PI * 0.75;
    croc.stateTimer = 0.8;
  }

  return ev;
}
