import { CrocodileEntity } from './crocodiles';
import { MonumentPoint } from './monuments';
import { PortalPoint, RelicAltarPoint } from './realms';
import { EnemyEntity, ShrinePoint, TileType } from './types';

export const MINIMAP_RADIUS = 11; // 23x23 local tile window
export const MINIMAP_GRID_SIZE = MINIMAP_RADIUS * 2 + 1;

export interface CompassMarker {
  id: number;
  label: string;
  attuned: boolean;
  /** Signed angular offset in radians from player's forward look direction (-PI..PI) */
  relativeAngle: number;
  dist: number;
}

export interface MinimapBlip {
  dx: number;
  dy: number;
  kind:
    | 'enemy'
    | 'shrine-unattuned'
    | 'shrine-attuned'
    | 'chest'
    | 'crocodile'
    | 'crocodile-leap'
    | 'portal'
    | 'relic'
    | 'monument'
    | 'secret-cave'
    | 'bird-guide';
}

export interface MinimapSnapshot {
  size: number;
  /** Flat row-major TileType values (size * size) */
  tiles: number[];
  blips: MinimapBlip[];
  playerAngle: number;
  subX: number;
  subY: number;
}

/**
 * Wraps any angle in radians into [-PI, PI).
 */
export function wrapAngleRad(angle: number): number {
  let a = angle % (Math.PI * 2);
  if (a >= Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Converts engine yaw radians (0 = East, +PI/2 = South, -PI/2 = North, PI = West)
 * into standard navigation heading degrees [0, 360) where 0 = N, 90 = E, 180 = S, 270 = W.
 */
export function angleToCompassDegrees(angleRad: number): number {
  const deg = ((angleRad * 180) / Math.PI + 90) % 360;
  return deg < 0 ? deg + 360 : deg;
}

export function compassDegreesToCardinal(deg: number): string {
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return labels[idx];
}

/**
 * Computes relative shrine bearings for the rotating horizon compass bar.
 */
export function computeShrineBearings(
  playerX: number,
  playerY: number,
  playerAngle: number,
  shrines: readonly ShrinePoint[]
): CompassMarker[] {
  return shrines.map((s) => {
    const worldAngle = Math.atan2(s.y + 0.5 - playerY, s.x + 0.5 - playerX);
    const relativeAngle = wrapAngleRad(worldAngle - playerAngle);
    const dist = Math.round(Math.hypot(s.x + 0.5 - playerX, s.y + 0.5 - playerY));
    return {
      id: s.id,
      label: s.attuned ? 'T' : '!',
      attuned: s.attuned,
      relativeAngle,
      dist,
    };
  });
}

/**
 * Samples real navigable terrain tiles and nearby entity blips around the player
 * for the live corner minimap.
 */
export function sampleMinimapSnapshot(
  playerX: number,
  playerY: number,
  playerAngle: number,
  getTile: (wx: number, wy: number) => TileType,
  shrines: readonly ShrinePoint[],
  enemies: readonly EnemyEntity[],
  crocodiles: readonly CrocodileEntity[] = [],
  portals: readonly PortalPoint[] = [],
  relicAltars: readonly RelicAltarPoint[] = [],
  monuments: readonly MonumentPoint[] = [],
  secretCave: { x: number; y: number } | null = null,
  guidingBird: { x: number; y: number } | null = null,
  sacredTrees: readonly { x: number; y: number }[] = []
): MinimapSnapshot {
  const centerTileX = Math.floor(playerX);
  const centerTileY = Math.floor(playerY);
  const size = MINIMAP_GRID_SIZE;
  const tiles = new Array<number>(size * size);

  for (let row = 0; row < size; row++) {
    const wy = centerTileY + row - MINIMAP_RADIUS;
    const rowOff = row * size;
    for (let col = 0; col < size; col++) {
      const wx = centerTileX + col - MINIMAP_RADIUS;
      tiles[rowOff + col] = getTile(wx, wy);
    }
  }

  const blips: MinimapBlip[] = [];
  for (let i = 0; i < shrines.length; i++) {
    const s = shrines[i];
    const dx = s.x + 0.5 - playerX;
    const dy = s.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({
        dx,
        dy,
        kind: s.attuned ? 'shrine-attuned' : 'shrine-unattuned',
      });
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.state === 'dying') continue;
    const dx = e.x - playerX;
    const dy = e.y - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'enemy' });
    }
  }

  for (let i = 0; i < crocodiles.length; i++) {
    const c = crocodiles[i];
    const dx = c.x - playerX;
    const dy = c.y - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      const leaping = c.state === 'leap' || c.state === 'submerge_telegraph';
      blips.push({ dx, dy, kind: leaping ? 'crocodile-leap' : 'crocodile' });
    }
  }

  for (let i = 0; i < portals.length; i++) {
    const p = portals[i];
    const dx = p.x + 0.5 - playerX;
    const dy = p.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'portal' });
    }
  }

  for (let i = 0; i < relicAltars.length; i++) {
    const r = relicAltars[i];
    if (r.claimed) continue;
    const dx = r.x + 0.5 - playerX;
    const dy = r.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'relic' });
    }
  }

  for (let i = 0; i < monuments.length; i++) {
    const m = monuments[i];
    const dx = m.x + 0.5 - playerX;
    const dy = m.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'monument' });
    }
  }

  if (secretCave) {
    const dx = secretCave.x + 0.5 - playerX;
    const dy = secretCave.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'secret-cave' });
    }
  }

  if (guidingBird) {
    const dx = guidingBird.x - playerX;
    const dy = guidingBird.y - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'bird-guide' });
    }
  }

  for (let i = 0; i < sacredTrees.length; i++) {
    const st = sacredTrees[i];
    const dx = st.x + 0.5 - playerX;
    const dy = st.y + 0.5 - playerY;
    if (Math.abs(dx) <= MINIMAP_RADIUS + 0.5 && Math.abs(dy) <= MINIMAP_RADIUS + 0.5) {
      blips.push({ dx, dy, kind: 'monument' });
    }
  }

  return {
    size,
    tiles,
    blips,
    playerAngle,
    subX: playerX - centerTileX,
    subY: playerY - centerTileY,
  };
}
