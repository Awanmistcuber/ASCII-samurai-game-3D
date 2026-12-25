import { hash2D } from './rng';
import { TileType } from './types';

export const MAZE_COLS = 19;
export const MAZE_ROWS = 19;
export const MAZE_WALL_THICKNESS = 2;
export const MAZE_CORRIDOR_WIDTH = 4;
export const MAZE_STRIDE = MAZE_WALL_THICKNESS + MAZE_CORRIDOR_WIDTH; // 6 tiles per logical cell
export const MAZE_PIXEL_W = MAZE_COLS * MAZE_STRIDE + MAZE_WALL_THICKNESS; // 116
export const MAZE_PIXEL_H = MAZE_ROWS * MAZE_STRIDE + MAZE_WALL_THICKNESS; // 116
export const MAZE_ORIGIN_X = Math.floor((256 - MAZE_PIXEL_W) / 2); // 70
export const MAZE_ORIGIN_Y = Math.floor((256 - MAZE_PIXEL_H) / 2); // 70

export const MAX_FLASHBANG_CHARGES = 5;
export const FLASHBANG_RADIUS = 11.5;
export const FLASHBANG_BLIND_SEC = 4.5;
export const FLASHBANG_REVEAL_SEC = 5.5;

export interface MazeGateDef {
  id: number;
  tiles: Array<{ x: number; y: number }>;
  /** Center tile coords for interaction & prompts */
  cx: number;
  cy: number;
  orientation: 'h' | 'v';
  initialOpen: boolean;
  /** Optional timed auto-cycle period (seconds); 0 = manual/switch only */
  autoCycleSec: number;
  /** Color theme tag for switch-gate pairing clarity */
  colorRgb: [number, number, number];
}

export interface MazeSwitchDef {
  id: number;
  gateId: number;
  x: number;
  y: number;
  colorRgb: [number, number, number];
}

export interface MazeBouncePadDef {
  x: number;
  y: number;
  dirX: number;
  dirY: number;
}

export interface MazeFlashbangPickup {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  secret: boolean;
}

export interface MazeLanternDef {
  x: number;
  y: number;
  r: number;
  g: number;
  b: number;
}

export interface MazeLayout {
  seed: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  exitX: number;
  exitY: number;
  /** Base tile grid of size width * height */
  tiles: Uint8Array;
  /** Gate ID lookup per tile (-1 if not a shift wall) */
  gateIdAt: Int16Array;
  gates: MazeGateDef[];
  switches: MazeSwitchDef[];
  bouncePads: MazeBouncePadDef[];
  illusionTiles: Array<{ x: number; y: number }>;
  flashbangPickups: MazeFlashbangPickup[];
  wardenSpawns: Array<{ x: number; y: number }>;
  lanterns: MazeLanternDef[];
  /** Number of logical DFS cells connected */
  cellCount: number;
  /** Logical grid coords of solved main path (for testing/guarantee verification) */
  solutionPathLength: number;
}

function makeRng(seed: number): () => number {
  let s = (seed ^ 0x6d2b79f5) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cell center in local maze tile coordinates (relative to originX/originY). */
function cellCenterLocal(col: number, row: number): { lx: number; ly: number } {
  const lx = MAZE_WALL_THICKNESS + col * MAZE_STRIDE + Math.floor(MAZE_CORRIDOR_WIDTH / 2);
  const ly = MAZE_WALL_THICKNESS + row * MAZE_STRIDE + Math.floor(MAZE_CORRIDOR_WIDTH / 2);
  return { lx, ly };
}

function carveRect(tiles: Uint8Array, w: number, x0: number, y0: number, rw: number, rh: number, tile: TileType): void {
  for (let dy = 0; dy < rh; dy++) {
    const yy = y0 + dy;
    const rowOff = yy * w;
    for (let dx = 0; dx < rw; dx++) {
      tiles[rowOff + x0 + dx] = tile;
    }
  }
}

const GATE_PALETTES: readonly [number, number, number][] = [
  [245, 158, 11],  // amber
  [56, 189, 248],  // sky cyan
  [167, 139, 250], // violet
  [52, 211, 153],  // emerald
  [251, 113, 133], // rose
];

/**
 * Generates a deterministic, 100%-solvable Kuroi Shadow Labyrinth featuring:
 * - Guaranteed permanent DFS spanning-tree path from SW Entrance to NE Exit Gate
 * - Braided extra escape loops so players can juke stalking Wardens
 * - Interactive sliding gate walls (toggleable via [F] or paired Floor Switches, plus timed shifting gates)
 * - Walk-through Illusion Walls hiding shortcuts & secret Flashbang caches
 * - Wind Spring Bounce Pads for rapid corridor escapes
 * - Limited Flashbang pickup orbs (starting at 0 charges)
 */
export function generateMazeLayout(seed: number): MazeLayout {
  const rng = makeRng(seed ^ 0x4b55524f); // 'KURO'
  const W = MAZE_PIXEL_W;
  const H = MAZE_PIXEL_H;
  const tiles = new Uint8Array(W * H);
  tiles.fill(TileType.MazeWall);

  const gateIdAt = new Int16Array(W * H);
  gateIdAt.fill(-1);

  // Track logical cell passages: bitmask 1=N, 2=E, 4=S, 8=W
  const passages = new Uint8Array(MAZE_COLS * MAZE_ROWS);
  const visited = new Uint8Array(MAZE_COLS * MAZE_ROWS);
  const startCol = 0;
  const startRow = MAZE_ROWS - 1;
  const exitCol = MAZE_COLS - 1;
  const exitRow = 0;

  const dirs = [
    { dc: 0, dr: -1, bit: 1, opp: 4 },
    { dc: 1, dr: 0, bit: 2, opp: 8 },
    { dc: 0, dr: 1, bit: 4, opp: 1 },
    { dc: -1, dr: 0, bit: 8, opp: 2 },
  ];

  // 1. Randomized DFS backtracker -> guaranteed spanning tree from start to exit
  const stack: Array<[number, number]> = [[startCol, startRow]];
  visited[startRow * MAZE_COLS + startCol] = 1;
  while (stack.length > 0) {
    const [c, r] = stack[stack.length - 1];
    const choices: typeof dirs = [];
    for (let i = 0; i < dirs.length; i++) {
      const nc = c + dirs[i].dc;
      const nr = r + dirs[i].dr;
      if (nc >= 0 && nc < MAZE_COLS && nr >= 0 && nr < MAZE_ROWS && !visited[nr * MAZE_COLS + nc]) {
        choices.push(dirs[i]);
      }
    }
    if (choices.length === 0) {
      stack.pop();
      continue;
    }
    const pick = choices[Math.floor(rng() * choices.length)];
    const nc = c + pick.dc;
    const nr = r + pick.dr;
    passages[r * MAZE_COLS + c] |= pick.bit;
    passages[nr * MAZE_COLS + nc] |= pick.opp;
    visited[nr * MAZE_COLS + nc] = 1;
    stack.push([nc, nr]);
  }

  // BFS shortest path from start to exit on the spanning tree (protects critical walls)
  const parent = new Int32Array(MAZE_COLS * MAZE_ROWS).fill(-1);
  const queue: number[] = [startRow * MAZE_COLS + startCol];
  parent[queue[0]] = queue[0];
  let qHead = 0;
  while (qHead < queue.length) {
    const cur = queue[qHead++];
    const c = cur % MAZE_COLS;
    const r = Math.floor(cur / MAZE_COLS);
    if (c === exitCol && r === exitRow) break;
    const mask = passages[cur];
    for (const d of dirs) {
      if ((mask & d.bit) === 0) continue;
      const ni = (r + d.dr) * MAZE_COLS + (c + d.dc);
      if (parent[ni] === -1) {
        parent[ni] = cur;
        queue.push(ni);
      }
    }
  }
  const solutionCells = new Set<number>();
  let trace = exitRow * MAZE_COLS + exitCol;
  let solutionPathLength = 0;
  while (trace >= 0 && !solutionCells.has(trace)) {
    solutionCells.add(trace);
    solutionPathLength++;
    if (parent[trace] === trace) break;
    trace = parent[trace];
  }

  // 2. Carve all logical cell interiors & spanning-tree passages into tile grid
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const x0 = MAZE_WALL_THICKNESS + c * MAZE_STRIDE;
      const y0 = MAZE_WALL_THICKNESS + r * MAZE_STRIDE;
      carveRect(tiles, W, x0, y0, MAZE_CORRIDOR_WIDTH, MAZE_CORRIDOR_WIDTH, TileType.StoneFloor);
      const mask = passages[r * MAZE_COLS + c];
      if (mask & 2) {
        carveRect(tiles, W, x0 + MAZE_CORRIDOR_WIDTH, y0, MAZE_WALL_THICKNESS, MAZE_CORRIDOR_WIDTH, TileType.StoneFloor);
      }
      if (mask & 4) {
        carveRect(tiles, W, x0, y0 + MAZE_CORRIDOR_WIDTH, MAZE_CORRIDOR_WIDTH, MAZE_WALL_THICKNESS, TileType.StoneFloor);
      }
    }
  }

  // 3. Collect candidate wall dividers between adjacent cells (not already open)
  interface DividerCandidate {
    c: number;
    r: number;
    orientation: 'h' | 'v'; // 'v' connects (c,r) to (c+1,r); 'h' connects (c,r) to (c,r+1)
    lx: number;
    ly: number;
    w: number;
    h: number;
    distFromStart: number;
    touchesSolution: boolean;
  }
  const dividers: DividerCandidate[] = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const mask = passages[r * MAZE_COLS + c];
      const idx = r * MAZE_COLS + c;
      if (c + 1 < MAZE_COLS && (mask & 2) === 0) {
        dividers.push({
          c,
          r,
          orientation: 'v',
          lx: MAZE_WALL_THICKNESS + c * MAZE_STRIDE + MAZE_CORRIDOR_WIDTH,
          ly: MAZE_WALL_THICKNESS + r * MAZE_STRIDE,
          w: MAZE_WALL_THICKNESS,
          h: MAZE_CORRIDOR_WIDTH,
          distFromStart: Math.hypot(c + 0.5 - startCol, r + 0.5 - startRow),
          touchesSolution: solutionCells.has(idx) || solutionCells.has(r * MAZE_COLS + c + 1),
        });
      }
      if (r + 1 < MAZE_ROWS && (mask & 4) === 0) {
        dividers.push({
          c,
          r,
          orientation: 'h',
          lx: MAZE_WALL_THICKNESS + c * MAZE_STRIDE,
          ly: MAZE_WALL_THICKNESS + r * MAZE_STRIDE + MAZE_CORRIDOR_WIDTH,
          w: MAZE_CORRIDOR_WIDTH,
          h: MAZE_WALL_THICKNESS,
          distFromStart: Math.hypot(c + 0.5 - startCol, r + 0.5 - startRow),
          touchesSolution: solutionCells.has(idx) || solutionCells.has((r + 1) * MAZE_COLS + c),
        });
      }
    }
  }
  // Fisher-Yates shuffle dividers
  for (let i = dividers.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = dividers[i];
    dividers[i] = dividers[j];
    dividers[j] = tmp;
  }

  // 3a. Open ~22% extra permanent loop corridors (makes dodging Wardens thrilling!)
  const loopCount = Math.floor(dividers.length * 0.22);
  let divCursor = 0;
  for (let i = 0; i < loopCount && divCursor < dividers.length; i++, divCursor++) {
    const d = dividers[divCursor];
    carveRect(tiles, W, d.lx, d.ly, d.w, d.h, TileType.StoneFloor);
    if (d.orientation === 'v') {
      passages[d.r * MAZE_COLS + d.c] |= 2;
      passages[d.r * MAZE_COLS + d.c + 1] |= 8;
    } else {
      passages[d.r * MAZE_COLS + d.c] |= 4;
      passages[(d.r + 1) * MAZE_COLS + d.c] |= 1;
    }
  }

  // 3b. Place interactive Sliding Gate Walls (`MazeShiftWall`) + paired Floor Switches (`MazeSwitch`)
  const gates: MazeGateDef[] = [];
  const switches: MazeSwitchDef[] = [];
  const targetGates = 16;
  for (let i = 0; i < targetGates && divCursor < dividers.length; divCursor++) {
    const d = dividers[divCursor];
    if (d.distFromStart < 2.2) continue;
    const gateId = gates.length;
    const palette = GATE_PALETTES[gateId % GATE_PALETTES.length];
    const gateTiles: Array<{ x: number; y: number }> = [];
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const lx = d.lx + dx;
        const ly = d.ly + dy;
        tiles[ly * W + lx] = TileType.MazeShiftWall;
        gateIdAt[ly * W + lx] = gateId;
        gateTiles.push({ x: MAZE_ORIGIN_X + lx, y: MAZE_ORIGIN_Y + ly });
      }
    }
    const cx = MAZE_ORIGIN_X + d.lx + d.w * 0.5;
    const cy = MAZE_ORIGIN_Y + d.ly + d.h * 0.5;
    const isTimed = i >= 11 && i <= 14;
    gates.push({
      id: gateId,
      tiles: gateTiles,
      cx,
      cy,
      orientation: d.orientation,
      initialOpen: i % 3 === 0,
      autoCycleSec: isTimed ? 5.5 + (i % 3) * 1.4 : 0,
      colorRgb: palette,
    });

    // Place a paired floor switch on one adjacent cell side for non-timed gates (first 10 gates)
    if (!isTimed && i < 10) {
      const sideCell = cellCenterLocal(d.c, d.r);
      const sx = d.orientation === 'v' ? Math.max(MAZE_WALL_THICKNESS, d.lx - 2) : sideCell.lx + (i % 2 === 0 ? -1 : 1);
      const sy = d.orientation === 'h' ? Math.max(MAZE_WALL_THICKNESS, d.ly - 2) : sideCell.ly + (i % 2 === 0 ? -1 : 1);
      if (tiles[sy * W + sx] === TileType.StoneFloor) {
        tiles[sy * W + sx] = TileType.MazeSwitch;
        switches.push({
          id: switches.length,
          gateId,
          x: MAZE_ORIGIN_X + sx,
          y: MAZE_ORIGIN_Y + sy,
          colorRgb: palette,
        });
      }
    }
    i++;
  }

  // 3c. Place Walk-Through Illusion / Phantom Walls (`MazeIllusionWall`) for secret shortcuts!
  const illusionTiles: Array<{ x: number; y: number }> = [];
  const illusionCellCoords: Array<{ c: number; r: number }> = [];
  const targetIllusions = 14;
  for (let i = 0; i < targetIllusions && divCursor < dividers.length; divCursor++) {
    const d = dividers[divCursor];
    if (d.distFromStart < 2.0) continue;
    for (let dy = 0; dy < d.h; dy++) {
      for (let dx = 0; dx < d.w; dx++) {
        const lx = d.lx + dx;
        const ly = d.ly + dy;
        tiles[ly * W + lx] = TileType.MazeIllusionWall;
        illusionTiles.push({ x: MAZE_ORIGIN_X + lx, y: MAZE_ORIGIN_Y + ly });
      }
    }
    illusionCellCoords.push({ c: d.c, r: d.r });
    i++;
  }

  // 4. Add a dramatic fun **Guaranteed First Interactive Wall** right near spawn so player discovers mechanics early!
  const startCenter = cellCenterLocal(startCol, startRow);
  const exitCenter = cellCenterLocal(exitCol, exitRow);
  const spawnX = MAZE_ORIGIN_X + startCenter.lx;
  const spawnY = MAZE_ORIGIN_Y + startCenter.ly;
  const exitX = MAZE_ORIGIN_X + exitCenter.lx;
  const exitY = MAZE_ORIGIN_Y + exitCenter.ly;

  // Clear spawn entrance courtyard subtly & mark Exit Torii Gate
  tiles[exitCenter.ly * W + exitCenter.lx] = TileType.MazeExitGate;
  // Softly decorate floor right around exit gate
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const ex = exitCenter.lx + dx;
      const ey = exitCenter.ly + dy;
      if (tiles[ey * W + ex] === TileType.StoneFloor) {
        tiles[ey * W + ex] = TileType.StoneRoad;
      }
    }
  }

  // 5. Place Wind Spring Bounce Pads (`MazeBouncePad`) along straight corridor segments
  const bouncePads: MazeBouncePadDef[] = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if ((c === startCol && r === startRow) || (c === exitCol && r === exitRow)) continue;
      if (hash2D(c, r, seed ^ 0x918273) > 0.14) continue;
      const mask = passages[r * MAZE_COLS + c];
      const cc = cellCenterLocal(c, r);
      if (tiles[cc.ly * W + cc.lx] !== TileType.StoneFloor) continue;
      // Only place on corridors with opposite straight exits (E-W or N-S)
      let dirX = 0;
      let dirY = 0;
      if ((mask & 2) && (mask & 8) && !(mask & 1) && !(mask & 4)) {
        dirX = rng() > 0.5 ? 1 : -1;
      } else if ((mask & 1) && (mask & 4) && !(mask & 2) && !(mask & 8)) {
        dirY = rng() > 0.5 ? 1 : -1;
      } else {
        continue;
      }
      tiles[cc.ly * W + cc.lx] = TileType.MazeBouncePad;
      bouncePads.push({
        x: MAZE_ORIGIN_X + cc.lx,
        y: MAZE_ORIGIN_Y + cc.ly,
        dirX,
        dirY,
      });
      if (bouncePads.length >= 16) break;
    }
    if (bouncePads.length >= 16) break;
  }

  // 6. Place Limited Flashbang Pickups (player starts with 0 charges and acquires them inside the maze!)
  const flashbangPickups: MazeFlashbangPickup[] = [];
  const usedPickupCells = new Set<number>([startRow * MAZE_COLS + startCol, exitRow * MAZE_COLS + exitCol]);

  // First guaranteed pickup: placed right in the first adjacent cell reachable from spawn!
  const startMask = passages[startRow * MAZE_COLS + startCol];
  for (const d of dirs) {
    if ((startMask & d.bit) === 0) continue;
    const fc = startCol + d.dc;
    const fr = startRow + d.dr;
    const fcc = cellCenterLocal(fc, fr);
    if (tiles[fcc.ly * W + fcc.lx] === TileType.StoneFloor) {
      flashbangPickups.push({
        id: 0,
        x: MAZE_ORIGIN_X + fcc.lx + 0.5,
        y: MAZE_ORIGIN_Y + fcc.ly + 0.5,
        collected: false,
        secret: false,
      });
      usedPickupCells.add(fr * MAZE_COLS + fc);
      break;
    }
  }

  // Secret bonus flashbang pickups right near illusion walls
  for (let i = 0; i < illusionCellCoords.length && flashbangPickups.length < 6; i++) {
    const ic = illusionCellCoords[i];
    const key = ic.r * MAZE_COLS + ic.c;
    if (usedPickupCells.has(key)) continue;
    const cc = cellCenterLocal(ic.c, ic.r);
    if (tiles[cc.ly * W + cc.lx] === TileType.StoneFloor) {
      usedPickupCells.add(key);
      flashbangPickups.push({
        id: flashbangPickups.length,
        x: MAZE_ORIGIN_X + cc.lx + 0.5,
        y: MAZE_ORIGIN_Y + cc.ly + 0.5,
        collected: false,
        secret: true,
      });
    }
  }

  // Additional pickups scattered across dead-ends & exploration cells (total 16 pickups)
  const deadEnds: Array<{ c: number; r: number }> = [];
  const otherCells: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const key = r * MAZE_COLS + c;
      if (usedPickupCells.has(key)) continue;
      const mask = passages[key];
      const deg = ((mask & 1) ? 1 : 0) + ((mask & 2) ? 1 : 0) + ((mask & 4) ? 1 : 0) + ((mask & 8) ? 1 : 0);
      if (deg === 1) deadEnds.push({ c, r });
      else otherCells.push({ c, r });
    }
  }
  const shuffle = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(deadEnds);
  shuffle(otherCells);
  const pool = [...deadEnds, ...otherCells];
  for (const cell of pool) {
    if (flashbangPickups.length >= 16) break;
    const cc = cellCenterLocal(cell.c, cell.r);
    if (tiles[cc.ly * W + cc.lx] !== TileType.StoneFloor) continue;
    const wx = MAZE_ORIGIN_X + cc.lx + 0.5;
    const wy = MAZE_ORIGIN_Y + cc.ly + 0.5;
    const tooClose = flashbangPickups.some((p) => Math.hypot(p.x - wx, p.y - wy) < 14);
    if (tooClose) continue;
    usedPickupCells.add(cell.r * MAZE_COLS + cell.c);
    flashbangPickups.push({
      id: flashbangPickups.length,
      x: wx,
      y: wy,
      collected: false,
      secret: false,
    });
  }

  // 7. Place patrolling Labyrinth Warden spawns safely far from entrance (>= 24 tiles)
  const wardenSpawns: Array<{ x: number; y: number }> = [];
  const candidates: Array<{ c: number; r: number }> = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const dist = Math.hypot((c - startCol) * MAZE_STRIDE, (r - startRow) * MAZE_STRIDE);
      if (dist < 24) continue;
      candidates.push({ c, r });
    }
  }
  shuffle(candidates);
  for (const cell of candidates) {
    if (wardenSpawns.length >= 8) break;
    const cc = cellCenterLocal(cell.c, cell.r);
    const wx = MAZE_ORIGIN_X + cc.lx + 0.5;
    const wy = MAZE_ORIGIN_Y + cc.ly + 0.5;
    if (tiles[cc.ly * W + cc.lx] === TileType.MazeExitGate) continue;
    if (wardenSpawns.some((s) => Math.hypot(s.x - wx, s.y - wy) < 22)) continue;
    wardenSpawns.push({ x: wx, y: wy });
  }

  // 8. Place moody directional landmark lanterns in cell corners (color-coded by quadrant!)
  const lanterns: MazeLanternDef[] = [];
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      if ((c + r) % 2 !== 0) continue;
      const x0 = MAZE_WALL_THICKNESS + c * MAZE_STRIDE;
      const y0 = MAZE_WALL_THICKNESS + r * MAZE_STRIDE;
      const isNearExit = Math.hypot(c - exitCol, r - exitRow) <= 3;
      const isNearStart = Math.hypot(c - startCol, r - startRow) <= 2;
      const quadR = isNearExit ? 72 : isNearStart ? 255 : c < MAZE_COLS / 2 ? (r < MAZE_ROWS / 2 ? 168 : 244) : r < MAZE_ROWS / 2 ? 96 : 216;
      const quadG = isNearExit ? 245 : isNearStart ? 204 : c < MAZE_COLS / 2 ? (r < MAZE_ROWS / 2 ? 128 : 168) : r < MAZE_ROWS / 2 ? 212 : 112;
      const quadB = isNearExit ? 176 : isNearStart ? 102 : c < MAZE_COLS / 2 ? (r < MAZE_ROWS / 2 ? 248 : 88) : r < MAZE_ROWS / 2 ? 244 : 188;
      // Put lantern snugly against corner edge so 4-tile corridor stays wide open
      const lx = x0 + (c % 2 === 0 ? 0 : MAZE_CORRIDOR_WIDTH - 1);
      const ly = y0 + (r % 2 === 0 ? 0 : MAZE_CORRIDOR_WIDTH - 1);
      if (tiles[ly * W + lx] === TileType.StoneFloor) {
        tiles[ly * W + lx] = TileType.Lantern;
        lanterns.push({
          x: MAZE_ORIGIN_X + lx + 0.5,
          y: MAZE_ORIGIN_Y + ly + 0.5,
          r: quadR,
          g: quadG,
          b: quadB,
        });
      }
    }
  }

  return {
    seed,
    originX: MAZE_ORIGIN_X,
    originY: MAZE_ORIGIN_Y,
    width: W,
    height: H,
    spawnX,
    spawnY,
    exitX,
    exitY,
    tiles,
    gateIdAt,
    gates,
    switches,
    bouncePads,
    illusionTiles,
    flashbangPickups,
    wardenSpawns,
    lanterns,
    cellCount: MAZE_COLS * MAZE_ROWS,
    solutionPathLength,
  };
}

export function isInsideMazeBounds(layout: MazeLayout, tx: number, ty: number): boolean {
  return (
    tx >= layout.originX &&
    ty >= layout.originY &&
    tx < layout.originX + layout.width &&
    ty < layout.originY + layout.height
  );
}

export function sampleMazeBaseTile(layout: MazeLayout, tx: number, ty: number): TileType {
  if (!isInsideMazeBounds(layout, tx, ty)) return TileType.MazeWall;
  const lx = tx - layout.originX;
  const ly = ty - layout.originY;
  return layout.tiles[ly * layout.width + lx] as TileType;
}

export function getMazeGateIdAt(layout: MazeLayout, tx: number, ty: number): number {
  if (!isInsideMazeBounds(layout, tx, ty)) return -1;
  const lx = tx - layout.originX;
  const ly = ty - layout.originY;
  return layout.gateIdAt[ly * layout.width + lx];
}

export function isMazeGateOpen(
  gate: MazeGateDef,
  manualOpenState: boolean,
  elapsedTime: number
): boolean {
  if (gate.autoCycleSec > 0) {
    const phase = ((elapsedTime + gate.id * 1.1) % gate.autoCycleSec) / gate.autoCycleSec;
    return phase < 0.48;
  }
  return manualOpenState;
}
