import { WildlifeEntity, WildlifeKind } from './types';
import { BirdWaypoint, CanyonBridgeSpec, CANYON_RIM_Z } from './world';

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
  songbird: {
    kind: 'songbird',
    name: 'Emerald Songbird',
    hostile: false,
    heightScale3D: 0.58,
    widthScale3D: 0.92,
    accentHex: '#38bdf8',
  },
  'forest-deer': {
    kind: 'forest-deer',
    name: 'Blossom Stag',
    hostile: false,
    heightScale3D: 1.12,
    widthScale3D: 1.18,
    accentHex: '#fbbf24',
  },
  butterfly: {
    kind: 'butterfly',
    name: 'Sunlit Monarch',
    hostile: false,
    heightScale3D: 0.42,
    widthScale3D: 0.68,
    accentHex: '#f472b6',
  },
  'white-crane': {
    kind: 'white-crane',
    name: 'Sanctuary White Crane',
    hostile: false,
    heightScale3D: 1.18,
    widthScale3D: 1.95,
    accentHex: '#f8fafc',
  },
  rabbit: {
    kind: 'rabbit',
    name: 'Forest Cottontail Rabbit',
    hostile: false,
    heightScale3D: 0.52,
    widthScale3D: 0.62,
    accentHex: '#fef3c7',
  },
  raccoon: {
    kind: 'raccoon',
    name: 'Forest Tanuki Raccoon',
    hostile: false,
    heightScale3D: 0.64,
    widthScale3D: 0.88,
    accentHex: '#cbd5e1',
  },
  squirrel: {
    kind: 'squirrel',
    name: 'Red Cedar Squirrel',
    hostile: false,
    heightScale3D: 0.48,
    widthScale3D: 0.64,
    accentHex: '#f97316',
  },
  'small-bird': {
    kind: 'small-bird',
    name: 'Japanese Bush Warbler',
    hostile: false,
    heightScale3D: 0.42,
    widthScale3D: 0.76,
    accentHex: '#a3e635',
  },
  'river-fish': {
    kind: 'river-fish',
    name: 'Fuji Koi & Mountain Trout',
    hostile: false,
    heightScale3D: 0.40,
    widthScale3D: 0.86,
    accentHex: '#38bdf8',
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
    // Two colossal Canyon Condors — Lead Condor (#3) roams the full multi-bridge canyon tour starting right beside Rim Overlook!
    {
      id: 3,
      kind: 'giant-bird',
      x: 132.5,
      y: 127.0,
      orbitRadius: 17,
      orbitSpeed: 0.24,
      baseAltitude: 3.4,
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
 * Spawns rich, vibrant passive paradise wildlife across Emerald Blossom Sanctuary
 * (songbirds, meadow butterflies, soaring white cranes, blossom deer, and gentle wild cats).
 */
export function createSanctuaryWildlife(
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
    // Joyful songbirds flitting & singing right near spawn and across flower valleys
    { id: 101, kind: 'songbird', x: 133.5, y: 124.5, orbitRadius: 9, orbitSpeed: 0.72, baseAltitude: 2.4, state: 'flutter' },
    { id: 102, kind: 'songbird', x: 123.5, y: 132.5, orbitRadius: 10, orbitSpeed: -0.68, baseAltitude: 2.8, state: 'flutter' },
    { id: 103, kind: 'songbird', x: 152.0, y: 126.0, orbitRadius: 12, orbitSpeed: 0.64, baseAltitude: 3.1, state: 'flutter' },
    { id: 104, kind: 'songbird', x: 104.0, y: 122.0, orbitRadius: 11, orbitSpeed: -0.75, baseAltitude: 2.5, state: 'flutter' },
    { id: 105, kind: 'songbird', x: 176.0, y: 118.0, orbitRadius: 12, orbitSpeed: 0.66, baseAltitude: 3.0, state: 'flutter' },
    // Iridescent butterflies dancing directly above the wildflower carpets
    { id: 106, kind: 'butterfly', x: 131.0, y: 129.0, orbitRadius: 4.5, orbitSpeed: 1.25, baseAltitude: 1.0, state: 'flutter' },
    { id: 107, kind: 'butterfly', x: 126.0, y: 123.5, orbitRadius: 5.0, orbitSpeed: -1.15, baseAltitude: 1.1, state: 'flutter' },
    { id: 108, kind: 'butterfly', x: 135.5, y: 133.0, orbitRadius: 5.5, orbitSpeed: 1.1, baseAltitude: 1.05, state: 'flutter' },
    { id: 109, kind: 'butterfly', x: 108.0, y: 128.0, orbitRadius: 6.0, orbitSpeed: -1.2, baseAltitude: 1.1, state: 'flutter' },
    { id: 110, kind: 'butterfly', x: 162.0, y: 132.0, orbitRadius: 6.0, orbitSpeed: 1.18, baseAltitude: 1.15, state: 'flutter' },
    // Graceful white cranes soaring past the 10-storey waterfalls & emerald gorge
    { id: 111, kind: 'white-crane', x: 144.0, y: 121.0, orbitRadius: 15, orbitSpeed: 0.28, baseAltitude: 5.6, state: 'soar' },
    { id: 112, kind: 'white-crane', x: 146.0, y: 137.0, orbitRadius: 16, orbitSpeed: -0.25, baseAltitude: 6.1, state: 'soar' },
    { id: 113, kind: 'white-crane', x: 118.0, y: 95.0, orbitRadius: 18, orbitSpeed: 0.24, baseAltitude: 5.8, state: 'soar' },
    // Peaceful Blossom Deer grazing on lush grass & flower plateaus
    { id: 114, kind: 'forest-deer', x: 122.5, y: 121.5, orbitRadius: 8, orbitSpeed: 0.35, baseAltitude: 0, state: 'roam' },
    { id: 115, kind: 'forest-deer', x: 164.5, y: 128.5, orbitRadius: 9, orbitSpeed: 0.32, baseAltitude: 0, state: 'pause' },
    { id: 116, kind: 'forest-deer', x: 96.5, y: 136.5, orbitRadius: 10, orbitSpeed: 0.3, baseAltitude: 0, state: 'roam' },
    // Two tranquil Emerald Meadow Wildcats
    { id: 117, kind: 'wild-cat', x: 86.5, y: 112.5, orbitRadius: 8, orbitSpeed: 0.35, baseAltitude: 0, state: 'roam' },
    { id: 118, kind: 'wild-cat', x: 178.5, y: 162.5, orbitRadius: 8, orbitSpeed: 0.35, baseAltitude: 0, state: 'pause' },
  ];

  return spawns.map((s) => {
    const ground = getElevation(s.x, s.y);
    const isGround = s.kind === 'forest-deer' || s.kind === 'wild-cat';
    return {
      id: s.id,
      kind: s.kind,
      name: WILDLIFE_SPECS[s.kind].name,
      x: s.x,
      y: s.y,
      z: isGround ? ground : Math.max(ground, CANYON_RIM_Z - 1.2) + s.baseAltitude,
      vx: 0,
      vy: 0,
      angle: s.id * 1.17,
      wingPhase: s.id * 1.9,
      state: s.state,
      stateTimer: 2.0 + (s.id % 3),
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
 * Spawns abundant peaceful forest wildlife (rabbits, raccoons, squirrels, small birds)
 * and curious Fuji river fish swimming throughout the river and all spread branches.
 */
export function createFujiWildlife(
  getElevation: (x: number, y: number) => number,
  isWaterTile?: (x: number, y: number) => boolean
): WildlifeEntity[] {
  const forestSpawns: Array<{
    id: number;
    kind: WildlifeKind;
    x: number;
    y: number;
    orbitRadius: number;
    orbitSpeed: number;
    baseAltitude: number;
    state: WildlifeEntity['state'];
  }> = [
    // Near spawn clearing & along forest bushes so the woods immediately feel alive
    { id: 201, kind: 'rabbit', x: 123.5, y: 179.5, orbitRadius: 7, orbitSpeed: 0.45, baseAltitude: 0, state: 'roam' },
    { id: 202, kind: 'rabbit', x: 134.5, y: 176.5, orbitRadius: 8, orbitSpeed: 0.42, baseAltitude: 0, state: 'pause' },
    { id: 203, kind: 'rabbit', x: 106.5, y: 184.5, orbitRadius: 9, orbitSpeed: 0.4, baseAltitude: 0, state: 'roam' },
    { id: 204, kind: 'rabbit', x: 156.5, y: 182.5, orbitRadius: 9, orbitSpeed: 0.38, baseAltitude: 0, state: 'roam' },
    { id: 205, kind: 'rabbit', x: 84.5, y: 146.5, orbitRadius: 9, orbitSpeed: 0.42, baseAltitude: 0, state: 'pause' },
    { id: 206, kind: 'rabbit', x: 176.5, y: 148.5, orbitRadius: 9, orbitSpeed: 0.42, baseAltitude: 0, state: 'roam' },
    // Raccoons foraging along riverbanks, bushes & forest trails
    { id: 207, kind: 'raccoon', x: 120.5, y: 170.5, orbitRadius: 8, orbitSpeed: 0.36, baseAltitude: 0, state: 'roam' },
    { id: 208, kind: 'raccoon', x: 141.5, y: 172.5, orbitRadius: 8, orbitSpeed: 0.34, baseAltitude: 0, state: 'pause' },
    { id: 209, kind: 'raccoon', x: 96.5, y: 158.5, orbitRadius: 9, orbitSpeed: 0.34, baseAltitude: 0, state: 'roam' },
    { id: 210, kind: 'raccoon', x: 168.5, y: 196.5, orbitRadius: 10, orbitSpeed: 0.32, baseAltitude: 0, state: 'roam' },
    { id: 211, kind: 'raccoon', x: 74.5, y: 198.5, orbitRadius: 10, orbitSpeed: 0.35, baseAltitude: 0, state: 'pause' },
    // Red Cedar Squirrels darting among giant trees & bushes
    { id: 212, kind: 'squirrel', x: 132.5, y: 182.5, orbitRadius: 7, orbitSpeed: 0.55, baseAltitude: 0, state: 'roam' },
    { id: 213, kind: 'squirrel', x: 118.5, y: 154.5, orbitRadius: 8, orbitSpeed: 0.52, baseAltitude: 0, state: 'roam' },
    { id: 214, kind: 'squirrel', x: 144.5, y: 142.5, orbitRadius: 8, orbitSpeed: 0.5, baseAltitude: 0, state: 'pause' },
    { id: 215, kind: 'squirrel', x: 64.5, y: 122.5, orbitRadius: 9, orbitSpeed: 0.48, baseAltitude: 0, state: 'roam' },
    { id: 216, kind: 'squirrel', x: 194.5, y: 128.5, orbitRadius: 9, orbitSpeed: 0.48, baseAltitude: 0, state: 'roam' },
    // Small Forest Bush Warblers flitting through the woods
    { id: 217, kind: 'small-bird', x: 129.5, y: 175.5, orbitRadius: 8.5, orbitSpeed: 0.78, baseAltitude: 2.1, state: 'flutter' },
    { id: 218, kind: 'small-bird', x: 112.5, y: 164.5, orbitRadius: 9.5, orbitSpeed: -0.74, baseAltitude: 2.4, state: 'flutter' },
    { id: 219, kind: 'small-bird', x: 146.5, y: 162.5, orbitRadius: 9.5, orbitSpeed: 0.72, baseAltitude: 2.3, state: 'flutter' },
    { id: 220, kind: 'small-bird', x: 88.5, y: 178.5, orbitRadius: 11, orbitSpeed: -0.7, baseAltitude: 2.6, state: 'flutter' },
    { id: 221, kind: 'small-bird', x: 172.5, y: 176.5, orbitRadius: 11, orbitSpeed: 0.7, baseAltitude: 2.5, state: 'flutter' },
  ];

  // River fish positioned right along the main river (near the spawn bridge!) & all 4 spread branches
  const fishSeedSpots: Array<{ id: number; x: number; y: number }> = [
    { id: 231, x: 125.5, y: 162.5 },
    { id: 232, x: 131.5, y: 163.5 },
    { id: 233, x: 116.5, y: 165.5 },
    { id: 234, x: 139.5, y: 161.5 },
    { id: 235, x: 96.5, y: 164.5 },
    { id: 236, x: 162.5, y: 161.5 },
    { id: 237, x: 74.5, y: 144.5 },
    { id: 238, x: 182.5, y: 144.5 },
    { id: 239, x: 78.5, y: 184.5 },
    { id: 240, x: 178.5, y: 184.5 },
    { id: 241, x: 56.5, y: 108.5 },
    { id: 242, x: 204.5, y: 114.5 },
  ];

  const findNearestWater = (cx: number, cy: number): { x: number; y: number } => {
    if (!isWaterTile || isWaterTile(cx, cy)) return { x: cx, y: cy };
    for (let r = 1; r <= 12; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = Math.floor(cx) + dx + 0.5;
          const ty = Math.floor(cy) + dy + 0.5;
          if (isWaterTile(tx, ty)) return { x: tx, y: ty };
        }
      }
    }
    return { x: cx, y: cy };
  };

  const result: WildlifeEntity[] = forestSpawns.map((s) => {
    const ground = getElevation(s.x, s.y);
    return {
      id: s.id,
      kind: s.kind,
      name: WILDLIFE_SPECS[s.kind].name,
      x: s.x,
      y: s.y,
      z: s.kind === 'small-bird' ? ground + s.baseAltitude : ground,
      vx: 0,
      vy: 0,
      angle: s.id * 1.23,
      wingPhase: s.id * 1.6,
      state: s.state,
      stateTimer: 1.8 + (s.id % 3),
      homeX: s.x,
      homeY: s.y,
      orbitRadius: s.orbitRadius,
      orbitSpeed: s.orbitSpeed,
      baseAltitude: s.baseAltitude,
      discovered: false,
    };
  });

  for (const fs of fishSeedSpots) {
    const pos = findNearestWater(fs.x, fs.y);
    result.push({
      id: fs.id,
      kind: 'river-fish',
      name: WILDLIFE_SPECS['river-fish'].name,
      x: pos.x,
      y: pos.y,
      z: Math.max(-0.08, getElevation(pos.x, pos.y)),
      vx: 0,
      vy: 0,
      angle: fs.id * 0.9,
      wingPhase: fs.id * 1.4,
      state: 'roam',
      stateTimer: 3.0 + (fs.id % 3),
      homeX: pos.x,
      homeY: pos.y,
      orbitRadius: 9,
      orbitSpeed: 0.45,
      baseAltitude: 0,
      discovered: false,
      curiousCooldown: 0,
    });
  }

  return result;
}

export interface BirdGuideOptions {
  secretCave: { x: number; y: number } | null;
  birdFollowProgress: number; // 0..1
  secretCaveUnlocked: boolean;
  birdRoute?: readonly BirdWaypoint[];
  mainBridge?: CanyonBridgeSpec | null;
  playerInWater?: boolean;
  isWaterTile?: (x: number, y: number) => boolean;
}

/**
 * Advances passive canyon & sanctuary wildlife. They NEVER attack the player.
 * On Red Canyon, the Giant Canyon Condor roams a full walkable rim-and-bridge route
 * across the suspension bridges and paces itself for the player, swooping low over
 * bridges before guiding them to the cliffside Secret Cave courtyard.
 * Returns the first newly discovered animal if the player spots one up close.
 */
export function stepCanyonWildlife(
  animals: WildlifeEntity[],
  playerX: number,
  playerY: number,
  dt: number,
  isSafeGround: (x: number, y: number) => boolean,
  getElevation: (x: number, y: number) => number,
  guideOptions?: BirdGuideOptions
): WildlifeEntity | null {
  let newlyDiscovered: WildlifeEntity | null = null;
  const cave = guideOptions?.secretCave ?? null;
  const followProgress = Math.max(0, Math.min(1, guideOptions?.birdFollowProgress ?? 0));
  const caveUnlocked = Boolean(guideOptions?.secretCaveUnlocked);
  const birdRoute = guideOptions?.birdRoute;
  const mainBridge = guideOptions?.mainBridge ?? null;
  const playerInWater = Boolean(guideOptions?.playerInWater);
  const isWaterTile = guideOptions?.isWaterTile;

  for (let i = 0; i < animals.length; i++) {
    const w = animals[i];
    const dxToPlayer = playerX - w.x;
    const dyToPlayer = playerY - w.y;
    const distToPlayer = Math.hypot(dxToPlayer, dyToPlayer);

    if (!w.discovered && distToPlayer < 16.5) {
      w.discovered = true;
      if (!newlyDiscovered) newlyDiscovered = w;
    }

    if (w.kind === 'river-fish') {
      w.wingPhase += dt * (w.state === 'curious' ? 9.5 : 5.5);
      if ((w.curiousCooldown ?? 0) > 0) {
        w.curiousCooldown = Math.max(0, (w.curiousCooldown ?? 0) - dt);
      }

      if (
        playerInWater &&
        w.state !== 'curious' &&
        (w.curiousCooldown ?? 0) <= 0 &&
        distToPlayer < 17.5
      ) {
        w.state = 'curious';
        w.stateTimer = 7.0; // Swim near the player for ~7 seconds while they stand in the river
      }

      if (w.state === 'curious') {
        w.stateTimer -= dt;
        if (!playerInWater || w.stateTimer <= 0 || distToPlayer > 22) {
          w.state = 'roam';
          w.curiousCooldown = 11.0;
          w.stateTimer = 3.2;
          // Gently swim downstream away from player after lingering
          w.angle = Math.atan2(-dyToPlayer, -dxToPlayer);
        } else {
          // Orbit playfully at ~1.6 tiles around the wading player inside the water
          const orbitAng = w.id * 1.3 + w.wingPhase * 0.22;
          const ringR = 1.65 + (w.id % 3) * 0.3;
          const targetX = playerX + Math.cos(orbitAng) * ringR;
          const targetY = playerY + Math.sin(orbitAng) * ringR;
          const toTargetX = targetX - w.x;
          const toTargetY = targetY - w.y;
          const len = Math.hypot(toTargetX, toTargetY);
          const swimSpd = Math.min(3.8, Math.max(1.2, len * 1.6));
          const dirX = len > 0.05 ? toTargetX / len : Math.cos(w.angle);
          const dirY = len > 0.05 ? toTargetY / len : Math.sin(w.angle);
          const nx = w.x + dirX * swimSpd * dt;
          const ny = w.y + dirY * swimSpd * dt;
          if (!isWaterTile || isWaterTile(nx, ny)) {
            w.vx = (nx - w.x) / Math.max(0.001, dt);
            w.vy = (ny - w.y) / Math.max(0.001, dt);
            w.x = nx;
            w.y = ny;
            w.angle = Math.atan2(dirY, dirX);
          } else if (isWaterTile(playerX, playerY)) {
            // Pull directly toward player inside the stream so riverbank bends don't trap the fish
            const pLen = Math.max(0.1, distToPlayer);
            const px = w.x + (dxToPlayer / pLen) * 2.4 * dt;
            const py = w.y + (dyToPlayer / pLen) * 2.4 * dt;
            if (isWaterTile(px, py)) {
              w.x = px;
              w.y = py;
              w.angle = Math.atan2(dyToPlayer, dxToPlayer);
            }
          }
          w.z = Math.max(-0.08, getElevation(w.x, w.y));
          continue;
        }
      }

      // Normal river swimming along water channels
      w.stateTimer -= dt;
      if (w.stateTimer <= 0) {
        w.stateTimer = 2.4 + (w.id % 3) * 0.9;
        const homeDist = Math.hypot(w.x - w.homeX, w.y - w.homeY);
        if (homeDist > w.orbitRadius) {
          w.angle = Math.atan2(w.homeY - w.y, w.homeX - w.x);
        } else {
          w.angle += (((w.id * 19 + Math.floor(w.wingPhase)) % 7) - 3) * 0.32;
        }
      }
      const nx = w.x + Math.cos(w.angle) * 1.55 * dt;
      const ny = w.y + Math.sin(w.angle) * 1.55 * dt;
      if (!isWaterTile || isWaterTile(nx, ny)) {
        w.vx = (nx - w.x) / Math.max(0.001, dt);
        w.vy = (ny - w.y) / Math.max(0.001, dt);
        w.x = nx;
        w.y = ny;
      } else {
        w.angle += 1.55;
        w.vx = 0;
        w.vy = 0;
      }
      w.z = Math.max(-0.08, getElevation(w.x, w.y));
      continue;
    }

    if (w.kind === 'giant-bird') {
      w.wingPhase += dt * 3.4;

      // Once Secret Cave is unlocked, the Lead Condor routes safely across the Grand Crimson Bridge
      // (if still on the west rim) and then circles right in front of the cliffside Secret Cave courtyard!
      if (cave && caveUnlocked && w.id === 3) {
        w.state = 'guide';
        let targetX: number;
        let targetY: number;
        let targetZ = CANYON_RIM_Z + 2.9 + Math.sin(w.wingPhase * 0.8) * 0.45;
        if (mainBridge && w.x < mainBridge.end + 1.0) {
          // Cross cleanly down the bridge centerline so player can walk right beneath it
          targetX = w.x < mainBridge.start - 1.5 ? mainBridge.start - 0.5 : mainBridge.end + 3.5;
          targetY = mainBridge.centerY + 0.5;
          targetZ = CANYON_RIM_Z + 2.4 + Math.sin(w.wingPhase * 0.8) * 0.3;
        } else {
          w.angle += 0.58 * dt;
          targetX = cave.x + 0.5 + Math.cos(w.angle) * 3.6;
          targetY = cave.y + 3.4 + Math.sin(w.angle) * 2.4;
        }
        const dtx = targetX - w.x;
        const dty = targetY - w.y;
        const dLen = Math.hypot(dtx, dty);
        // Wait gently if player lags behind on the final stretch
        const maxSpd = distToPlayer > 18 ? 2.4 : 6.4;
        const speed = Math.min(maxSpd, Math.max(2.0, dLen * 1.3));
        if (dLen > 0.1) {
          w.vx = (dtx / dLen) * speed;
          w.vy = (dty / dLen) * speed;
          w.x += w.vx * dt;
          w.y += w.vy * dt;
          if (mainBridge && w.x < mainBridge.end + 1.0) {
            w.angle = Math.atan2(w.vy, w.vx);
          }
        }
        w.z = targetZ;
        continue;
      }

      // Structured Multi-Bridge Tour & Player-Paced Guiding Flight:
      // Lead Condor (#3) always patrols the scenic walkable bridge tour; any condor within 30 tiles
      // enters player-paced Guiding Flight across all bridges and trails before sweeping to the Secret Cave!
      const effectiveRoute: readonly BirdWaypoint[] | null =
        birdRoute && birdRoute.length > 0
          ? birdRoute
          : cave
            ? [
                { x: 132.5, y: 128.5, label: 'Rim Overlook' },
                { x: 140.5, y: 128.5, overBridge: true, label: 'Grand Crimson Bridge' },
                { x: 152.5, y: 128.5, label: 'Eastern Rim' },
                { x: cave.x + 0.5, y: cave.y + 3.5, label: 'Secret Cave Courtyard' },
              ]
            : null;
      const useRoute = Boolean(effectiveRoute && effectiveRoute.length > 0 && (w.id === 3 || distToPlayer <= 30.0));
      if (useRoute && effectiveRoute && effectiveRoute.length > 0) {
        const isActivelyGuiding = Boolean(cave && distToPlayer <= 30.0);
        w.state = isActivelyGuiding ? 'guide' : 'soar';

        // Initialize to nearest route waypoint so the bird never cuts awkwardly across a lethal chasm
        if (w.guideWaypointIndex === undefined || w.guideWaypointIndex >= effectiveRoute.length) {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let k = 0; k < effectiveRoute.length; k++) {
            const dk = Math.hypot(effectiveRoute[k].x - w.x, effectiveRoute[k].y - w.y);
            if (dk < bestDist) {
              bestDist = dk;
              bestIdx = k;
            }
          }
          w.guideWaypointIndex = bestIdx;
        }

        // Near 86%+ follow progress, smoothly peel off toward the Secret Cliff Cave (crossing Grand Crimson Bridge if west!)
        let wx: number;
        let wy: number;
        let overBridge = false;
        const finalApproach = Boolean(cave && isActivelyGuiding && followProgress >= 0.86);
        if (finalApproach && cave) {
          if (mainBridge && w.x < mainBridge.end + 1.0) {
            wx = w.x < mainBridge.start - 1.5 ? mainBridge.start - 0.5 : mainBridge.end + 3.0;
            wy = mainBridge.centerY + 0.5;
            overBridge = true;
          } else {
            wx = cave.x + 0.5;
            wy = cave.y + 3.5;
          }
        } else {
          const wpIdx = w.guideWaypointIndex % effectiveRoute.length;
          const wp = effectiveRoute[wpIdx];
          wx = wp.x;
          wy = wp.y;
          overBridge = Boolean(wp.overBridge);
          const dWp = Math.hypot(wx - w.x, wy - w.y);
          if (dWp < 4.5) {
            w.guideWaypointIndex = (wpIdx + 1) % effectiveRoute.length;
          }
        }

        const dxWp = wx - w.x;
        const dyWp = wy - w.y;
        const dWp = Math.hypot(dxWp, dyWp);

        if (isActivelyGuiding && distToPlayer > 17.0) {
          // Player fell slightly behind: circle gracefully and wait overhead so they can catch up!
          w.angle += 0.72 * dt;
          const circleX = w.x + Math.cos(w.angle) * 2.4 + (playerX - w.x) * 0.14;
          const circleY = w.y + Math.sin(w.angle) * 2.4 + (playerY - w.y) * 0.14;
          w.vx = (circleX - w.x) * 1.45;
          w.vy = (circleY - w.y) * 1.45;
        } else {
          const dirX = dxWp / Math.max(0.1, dWp);
          const dirY = dyWp / Math.max(0.1, dWp);
          // Comfortable player-matched glide speeds (player walks ~5.0, sprints ~7.4)
          const glideSpd = !isActivelyGuiding
            ? 3.2
            : distToPlayer <= 10.5
            ? 4.7
            : 2.7;
          const swayAmp = overBridge ? 0.25 : 0.65;
          w.vx = dirX * glideSpd + Math.cos(w.wingPhase * 0.45) * swayAmp;
          w.vy = dirY * glideSpd + Math.sin(w.wingPhase * 0.45) * swayAmp;
          w.angle = Math.atan2(w.vy, w.vx);
        }
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        const targetZ = overBridge
          ? CANYON_RIM_Z + 2.45 + Math.sin(w.wingPhase * 0.75) * 0.35
          : CANYON_RIM_Z + 3.25 + Math.sin(w.wingPhase * 0.7) * 0.55;
        w.z += (targetZ - w.z) * Math.min(1, dt * 4.5);
        continue;
      }

      // Secondary condor soaring orbit when far from player
      w.state = 'soar';
      w.angle += w.orbitSpeed * dt;
      const targetX = w.homeX + Math.cos(w.angle) * w.orbitRadius;
      const targetY = w.homeY + Math.sin(w.angle) * (w.orbitRadius * 0.72);
      w.vx = (targetX - w.x) * 1.8;
      w.vy = (targetY - w.y) * 1.8;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z = CANYON_RIM_Z - 1.2 + w.baseAltitude + Math.sin(w.wingPhase * 0.65) * 0.85;
      continue;
    }

    if (w.kind === 'white-crane') {
      w.angle += w.orbitSpeed * dt;
      w.wingPhase += dt * 3.6;
      const targetX = w.homeX + Math.cos(w.angle) * w.orbitRadius;
      const targetY = w.homeY + Math.sin(w.angle) * (w.orbitRadius * 0.76);
      w.vx = (targetX - w.x) * 1.9;
      w.vy = (targetY - w.y) * 1.9;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.z = CANYON_RIM_Z - 0.8 + w.baseAltitude + Math.sin(w.wingPhase * 0.6) * 0.9;
      continue;
    }

    if (w.kind === 'songbird' || w.kind === 'butterfly' || w.kind === 'small-bird') {
      w.angle += w.orbitSpeed * dt;
      w.wingPhase += dt * (w.kind === 'butterfly' ? 14.5 : w.kind === 'small-bird' ? 12.0 : 10.5);
      const targetX = w.homeX + Math.cos(w.angle) * w.orbitRadius + Math.sin(w.angle * 2.3) * 1.4;
      const targetY = w.homeY + Math.sin(w.angle) * (w.orbitRadius * 0.82);
      w.vx = (targetX - w.x) * 2.4;
      w.vy = (targetY - w.y) * 2.4;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      const ground = getElevation(w.x, w.y);
      w.z = Math.max(ground + 0.75, ground + w.baseAltitude + Math.sin(w.wingPhase * 0.45) * 0.55);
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

    // Ground passive wildlife: Wild Cat, Forest Deer, Rabbit, Raccoon, Squirrel
    w.wingPhase += dt * (w.state === 'flee' ? 10.0 : w.state === 'roam' ? 5.6 : 1.5);
    w.stateTimer -= dt;

    const fleeRadius =
      w.kind === 'forest-deer' || w.kind === 'raccoon'
        ? 4.2
        : w.kind === 'rabbit' || w.kind === 'squirrel'
          ? 3.8
          : 7.5;
    if (distToPlayer < fleeRadius) {
      w.state = 'flee';
      w.stateTimer = 2.0;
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
      const spd = w.state === 'flee' ? 4.2 : 1.65;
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
        // Turn gently away from cliffs or obstacles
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

  if (kind === 'white-crane') {
    const flap = Math.sin(wingPhase) * 0.14;
    const wingY = 0.45 + adx * adx * 0.42 + flap * (adx * 2.0);
    const inWing = adx >= 0.08 && adx <= 0.49 && Math.abs(v - wingY) < Math.max(0.04, 0.12 - adx * 0.14);
    const inBody = adx < 0.10 && v > 0.32 && v < 0.68;
    const inNeck = adx < 0.045 && v > 0.18 && v <= 0.34;
    if (inNeck) {
      const crown = v < 0.23;
      return {
        hit: true,
        ch: crown ? 42 : 124,
        fr: crown ? 248 : 250,
        fg: crown ? 78 : 252,
        fb: crown ? 94 : 255,
        br: 48,
        bg: 76,
        bb: 92,
        bold: 1,
      };
    }
    if (inBody) {
      return { hit: true, ch: 87, fr: 248, fg: 252, fb: 255, br: 64, bg: 92, bb: 108, bold: 1 };
    }
    if (inWing) {
      const tip = adx > 0.38;
      return {
        hit: true,
        ch: tip ? (dx < 0 ? 47 : 92) : 61,
        fr: tip ? 56 : 244,
        fg: tip ? 68 : 250,
        fb: tip ? 82 : 255,
        br: 42,
        bg: 68,
        bb: 84,
        bold: 1,
      };
    }
    return miss;
  }

  if (kind === 'songbird') {
    const flap = Math.sin(wingPhase) * 0.16;
    const wingY = 0.48 + flap * (adx * 2.1);
    const inWing = adx >= 0.09 && adx <= 0.42 && Math.abs(v - wingY) < 0.09;
    const inBody = adx < 0.11 && v > 0.34 && v < 0.64;
    if (inBody) {
      const breast = v > 0.47;
      return {
        hit: true,
        ch: breast ? 111 : 79,
        fr: breast ? 255 : 56,
        fg: breast ? 222 : 210,
        fb: breast ? 88 : 248,
        br: 18,
        bg: 56,
        bb: 74,
        bold: 1,
      };
    }
    if (inWing) {
      return {
        hit: true,
        ch: dx < 0 ? 47 : 92,
        fr: 84,
        fg: 236,
        fb: 212,
        br: 18,
        bg: 62,
        bb: 68,
        bold: 1,
      };
    }
    return miss;
  }

  if (kind === 'butterfly') {
    const flap = 0.55 + Math.abs(Math.sin(wingPhase)) * 0.45;
    const span = 0.36 * flap;
    const inUpper = adx > 0.04 && adx < span && v > 0.28 && v < 0.54;
    const inLower = adx > 0.04 && adx < span * 0.78 && v >= 0.52 && v < 0.74;
    if (adx <= 0.04 && v > 0.32 && v < 0.70) {
      return { hit: true, ch: 124, fr: 72, fg: 48, fb: 64, br: 28, bg: 20, bb: 24, bold: 1 };
    }
    if (inUpper || inLower) {
      const shimmer = Math.sin(tSec * 6 + u * 8) > 0;
      return {
        hit: true,
        ch: inUpper ? 42 : 43,
        fr: shimmer ? 255 : 244,
        fg: shimmer ? 196 : 114,
        fb: shimmer ? 92 : 196,
        br: 92,
        bg: 34,
        bb: 68,
        bold: 1,
      };
    }
    return miss;
  }

  if (kind === 'forest-deer') {
    const stride = Math.sin(wingPhase) * 0.04;
    const inAntler = u > 0.14 && u < 0.34 && v > 0.12 && v < 0.28 && Math.abs((u * 16) % 1 - 0.5) < 0.25;
    const inHead = u > 0.15 && u < 0.32 && v >= 0.26 && v < 0.42;
    const inNeck = u > 0.24 && u < 0.36 && v >= 0.38 && v < 0.54;
    const inTorso = u > 0.28 && u < 0.76 && v >= 0.44 && v < 0.66;
    const inLeg =
      ((Math.abs(u - (0.34 + stride)) < 0.04 || Math.abs(u - (0.42 - stride)) < 0.04 ||
        Math.abs(u - (0.64 - stride)) < 0.04 || Math.abs(u - (0.72 + stride)) < 0.04) &&
        v >= 0.64 &&
        v < 0.94);
    if (inAntler) {
      return { hit: true, ch: 89, fr: 244, fg: 226, fb: 186, br: 48, bg: 38, bb: 22, bold: 1 };
    }
    if (inHead || inNeck) {
      return { hit: true, ch: 79, fr: 232, fg: 174, fb: 106, br: 76, bg: 48, bb: 24, bold: 1 };
    }
    if (inTorso) {
      const spot = Math.sin(u * 38 + v * 28) > 0.72;
      return {
        hit: true,
        ch: spot ? 111 : 35,
        fr: spot ? 255 : 216,
        fg: spot ? 246 : 154,
        fb: spot ? 218 : 88,
        br: 78,
        bg: 48,
        bb: 24,
        bold: spot ? 1 : 0,
      };
    }
    if (inLeg) {
      return { hit: true, ch: 124, fr: 196, fg: 138, fb: 78, br: 54, bg: 34, bb: 18, bold: 0 };
    }
    return miss;
  }

  if (kind === 'rabbit') {
    const hop = Math.abs(Math.sin(wingPhase)) * 0.08;
    const inEars = (Math.abs(u - 0.38) < 0.055 || Math.abs(u - 0.50) < 0.055) && v > 0.14 - hop && v < 0.42 - hop;
    const inHead = Math.hypot((u - 0.42) * 1.3, v - (0.48 - hop)) < 0.14;
    const inBody = Math.hypot((u - 0.54) * 0.9, (v - (0.66 - hop)) * 1.15) < 0.20;
    const inTail = Math.hypot(u - 0.74, v - (0.64 - hop)) < 0.08;
    if (inTail) return { hit: true, ch: 42, fr: 255, fg: 255, fb: 255, br: 168, bg: 164, bb: 158, bold: 1 };
    if (inEars) return { hit: true, ch: 124, fr: 248, fg: 212, fb: 216, br: 138, bg: 112, bb: 98, bold: 1 };
    if (inHead) {
      const eye = Math.hypot(u - 0.36, v - (0.45 - hop)) < 0.04;
      return { hit: true, ch: eye ? 42 : 79, fr: eye ? 28 : 250, fg: eye ? 22 : 244, fb: eye ? 28 : 232, br: 146, bg: 132, bb: 118, bold: 1 };
    }
    if (inBody) {
      return { hit: true, ch: 64, fr: 242, fg: 232, fb: 214, br: 124, bg: 108, bb: 92, bold: 0 };
    }
    return miss;
  }

  if (kind === 'raccoon') {
    const stride = Math.sin(wingPhase) * 0.04;
    const inEar = (Math.abs(u - 0.22) < 0.045 || Math.abs(u - 0.34) < 0.045) && v > 0.28 && v < 0.38;
    const inHead = u > 0.16 && u < 0.38 && v >= 0.36 && v < 0.56;
    const inBody = u > 0.32 && u < 0.70 && v >= 0.44 && v < 0.72;
    const tailY = 0.56 + Math.sin((u - 0.68) * 10 + tSec * 2.5) * 0.05;
    const inTail = u >= 0.68 && u < 0.94 && Math.abs(v - tailY) < 0.095;
    const inLegs =
      ((Math.abs(u - (0.38 + stride)) < 0.05 || Math.abs(u - (0.62 - stride)) < 0.05) && v >= 0.70 && v < 0.90);
    if (inEar) return { hit: true, ch: 94, fr: 226, fg: 232, fb: 240, br: 54, bg: 58, bb: 66, bold: 1 };
    if (inHead) {
      const mask = v > 0.41 && v < 0.49;
      return {
        hit: true,
        ch: mask ? 35 : 79,
        fr: mask ? 42 : 220,
        fg: mask ? 44 : 226,
        fb: mask ? 52 : 234,
        br: mask ? 18 : 74,
        bg: mask ? 20 : 80,
        bb: mask ? 24 : 88,
        bold: 1,
      };
    }
    if (inTail) {
      const ring = Math.floor(u * 26) % 2 === 0;
      return {
        hit: true,
        ch: ring ? 61 : 35,
        fr: ring ? 38 : 196,
        fg: ring ? 40 : 204,
        fb: ring ? 46 : 214,
        br: 48,
        bg: 52,
        bb: 58,
        bold: ring ? 0 : 1,
      };
    }
    if (inBody) {
      return { hit: true, ch: 35, fr: 162, fg: 168, fb: 178, br: 64, bg: 68, bb: 76, bold: 0 };
    }
    if (inLegs) {
      return { hit: true, ch: 124, fr: 68, fg: 72, fb: 80, br: 32, bg: 34, bb: 38, bold: 0 };
    }
    return miss;
  }

  if (kind === 'squirrel') {
    const hop = Math.abs(Math.sin(wingPhase)) * 0.05;
    const inTail = u > 0.56 && u < 0.90 && v > 0.22 - hop && v < 0.68 - hop && Math.hypot((u - 0.72) * 1.1, v - (0.42 - hop)) < 0.20;
    const inBody = u > 0.28 && u < 0.60 && v > 0.48 - hop && v < 0.78 - hop;
    const inHead = Math.hypot((u - 0.28) * 1.2, v - (0.44 - hop)) < 0.13;
    if (inTail) return { hit: true, ch: 64, fr: 251, fg: 146, fb: 60, br: 124, bg: 54, bb: 18, bold: 1 };
    if (inHead) return { hit: true, ch: 111, fr: 253, fg: 186, fb: 116, br: 114, bg: 50, bb: 16, bold: 1 };
    if (inBody) return { hit: true, ch: 35, fr: 234, fg: 128, fb: 52, br: 96, bg: 44, bb: 14, bold: 0 };
    return miss;
  }

  if (kind === 'small-bird') {
    const flap = Math.sin(wingPhase) * 0.15;
    const wingY = 0.48 + flap * (adx * 2.1);
    const inWing = adx >= 0.08 && adx <= 0.40 && Math.abs(v - wingY) < 0.09;
    const inBody = adx < 0.11 && v > 0.36 && v < 0.64;
    if (inBody) return { hit: true, ch: 111, fr: 217, fg: 249, fb: 157, br: 54, bg: 94, bb: 28, bold: 1 };
    if (inWing) return { hit: true, ch: dx < 0 ? 47 : 92, fr: 163, fg: 230, fb: 53, br: 42, bg: 78, bb: 22, bold: 1 };
    return miss;
  }

  if (kind === 'river-fish') {
    const tailWag = Math.sin(wingPhase + tSec * 4) * 0.06;
    const cyFish = 0.62 + Math.sin(tSec * 3.2 + u * 5) * 0.03;
    const inBody = u > 0.22 && u < 0.72 && Math.abs(v - cyFish) < (0.14 - Math.abs(u - 0.46) * 0.36);
    const inTail = u >= 0.70 && u < 0.92 && Math.abs(v - (cyFish + tailWag)) < (u - 0.68) * 0.65;
    if (inTail) return { hit: true, ch: 60, fr: 251, fg: 146, fb: 60, br: 20, bg: 96, bb: 136, bold: 1 };
    if (inBody) {
      const koiSpot = Math.sin(u * 26) > 0.2;
      return {
        hit: true,
        ch: koiSpot ? 64 : 61,
        fr: koiSpot ? 255 : 248,
        fg: koiSpot ? 124 : 250,
        fb: koiSpot ? 62 : 252,
        br: 24,
        bg: 108,
        bb: 148,
        bold: 1,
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
  } else if (w.kind === 'canyon-bat' || w.kind === 'small-bird') {
    ctx.ellipse(sx, groundSy + 2, 8 * s, 4 * s, 0, 0, Math.PI * 2);
  } else if (w.kind === 'river-fish') {
    ctx.fillStyle = 'rgba(10, 48, 66, 0.28)';
    ctx.ellipse(sx, sy + 2 * s, 8 * s, 3.2 * s, 0, 0, Math.PI * 2);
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

  if (w.kind === 'white-crane') {
    const flap = Math.sin(w.wingPhase) * 8 * s;
    const span = 21 * s;
    ctx.translate(sx, sy);
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -3 * s);
    ctx.quadraticCurveTo(-span * 0.55, -9 * s + flap, -span, -1 * s + flap * 1.2);
    ctx.lineTo(-span * 0.65, 3 * s + flap * 0.6);
    ctx.lineTo(0, 4 * s);
    ctx.lineTo(span * 0.65, 3 * s + flap * 0.6);
    ctx.lineTo(span, -1 * s + flap * 1.2);
    ctx.quadraticCurveTo(span * 0.55, -9 * s + flap, 0, -3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Slender neck & crimson crane crown
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-1.5 * s, -10 * s, 3 * s, 8 * s);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -10.5 * s, 2.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (w.kind === 'songbird') {
    const flap = Math.sin(w.wingPhase) * 5.5 * s;
    const span = 10.5 * s;
    ctx.translate(sx, sy);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -2 * s);
    ctx.quadraticCurveTo(-span * 0.5, -6 * s + flap, -span, flap);
    ctx.lineTo(0, 3 * s);
    ctx.lineTo(span, flap);
    ctx.quadraticCurveTo(span * 0.5, -6 * s + flap, 0, -2 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -1 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (w.kind === 'butterfly') {
    const wingW = (4 + Math.abs(Math.sin(w.wingPhase)) * 5.5) * s;
    ctx.translate(sx, sy);
    ctx.fillStyle = w.id % 2 === 0 ? '#f472b6' : '#facc15';
    ctx.strokeStyle = '#fff1f2';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(-wingW * 0.55, -2 * s, wingW * 0.65, 3.6 * s, -0.3, 0, Math.PI * 2);
    ctx.ellipse(wingW * 0.55, -2 * s, wingW * 0.65, 3.6 * s, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(-0.8 * s, -4.5 * s, 1.6 * s, 6 * s);
    ctx.restore();
    return;
  }

  if (w.kind === 'forest-deer') {
    const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
    const stride = Math.sin(w.wingPhase) * 2.4 * s;
    ctx.translate(sx, sy);
    ctx.scale(facing, 1);
    // Slender legs
    ctx.strokeStyle = '#a16228';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -4 * s);
    ctx.lineTo(-7 * s - stride, 3.5 * s);
    ctx.moveTo(5 * s, -4 * s);
    ctx.lineTo(6 * s + stride, 3.5 * s);
    ctx.stroke();
    // Graceful fawn torso with cream spots
    ctx.fillStyle = '#d98c44';
    ctx.strokeStyle = '#6c3b16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, -7 * s, 10.5 * s, 5.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-4 * s, -8.5 * s, 2.2 * s, 1.8 * s);
    ctx.fillRect(1 * s, -9 * s, 2.2 * s, 1.8 * s);
    // Neck, head & branching golden antlers
    ctx.fillStyle = '#e5a45c';
    ctx.fillRect(6 * s, -15 * s, 4.2 * s, 8 * s);
    ctx.beginPath();
    ctx.arc(10 * s, -16 * s, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.moveTo(9 * s, -19 * s);
    ctx.lineTo(7 * s, -24 * s);
    ctx.moveTo(10.5 * s, -19 * s);
    ctx.lineTo(13 * s, -24 * s);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (w.kind === 'small-bird') {
    const flap = Math.sin(w.wingPhase) * 4.5 * s;
    const span = 8.5 * s;
    ctx.translate(sx, sy);
    ctx.fillStyle = w.id % 2 === 0 ? '#60a5fa' : '#f59e0b';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -1.5 * s);
    ctx.quadraticCurveTo(-span * 0.5, -5 * s + flap, -span, flap);
    ctx.lineTo(0, 2.5 * s);
    ctx.lineTo(span, flap);
    ctx.quadraticCurveTo(span * 0.5, -5 * s + flap, 0, -1.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -1 * s, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (w.kind === 'rabbit') {
    const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
    const hop = Math.abs(Math.sin(w.wingPhase)) * 3.2 * s;
    ctx.translate(sx, sy - hop);
    ctx.scale(facing, 1);
    // Fluffy white cotton tail
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6.5 * s, -4.5 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    // Plump tan-cream rabbit body
    ctx.fillStyle = '#e7c9a6';
    ctx.strokeStyle = '#785032';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -4.5 * s, 6.2 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head & tall upright twitching ears
    ctx.fillStyle = '#f3dcc0';
    ctx.beginPath();
    ctx.arc(5 * s, -7 * s, 3.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e7c9a6';
    ctx.beginPath();
    ctx.ellipse(3.6 * s, -12.5 * s, 1.3 * s, 4.2 * s, -0.15, 0, Math.PI * 2);
    ctx.ellipse(5.8 * s, -12.8 * s, 1.3 * s, 4.2 * s, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Dark eye & pink nose
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(6.0 * s, -7.8 * s, 1.3 * s, 1.3 * s);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(7.6 * s, -6.6 * s, 1.2 * s, 1.2 * s);
    ctx.restore();
    return;
  }

  if (w.kind === 'raccoon') {
    const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
    const stride = Math.sin(w.wingPhase) * 1.6 * s;
    const wag = Math.sin(tSec * 3.5 + w.id) * 2.2 * s;
    ctx.translate(sx, sy);
    ctx.scale(facing, 1);
    // Striped ringed bandit tail
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -4.5 * s);
    ctx.quadraticCurveTo(-12 * s, -7 * s + wag, -14.5 * s, -3 * s + wag);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.0 * s;
    ctx.beginPath();
    ctx.moveTo(-9 * s, -5.5 * s + wag * 0.4);
    ctx.lineTo(-10.5 * s, -5.5 * s + wag * 0.6);
    ctx.stroke();
    // Legs
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -2 * s);
    ctx.lineTo(-4.5 * s - stride, 2.5 * s);
    ctx.moveTo(4 * s, -2 * s);
    ctx.lineTo(4.5 * s + stride, 2.5 * s);
    ctx.stroke();
    // Plump silver-grey fur body
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, -4.8 * s, 7.2 * s, 4.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Head + dark bandit eye mask
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(6.2 * s, -6.5 * s, 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4.5 * s, -7.8 * s, 4.5 * s, 2.2 * s);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(6.8 * s, -7.2 * s, 1.3 * s, 1.2 * s);
    ctx.restore();
    return;
  }

  if (w.kind === 'squirrel') {
    const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
    const hop = Math.abs(Math.sin(w.wingPhase)) * 2.2 * s;
    ctx.translate(sx, sy - hop);
    ctx.scale(facing, 1);
    // Upright curled bushy chestnut tail
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 3.8 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4 * s, -3 * s);
    ctx.quadraticCurveTo(-11 * s, -8 * s, -7 * s, -15 * s);
    ctx.stroke();
    // Compact squirrel body
    ctx.fillStyle = '#d97706';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, -3.5 * s, 4.8 * s, 3.2 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(4.2 * s, -5.8 * s, 2.6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(5.0 * s, -6.5 * s, 1.1 * s, 1.1 * s);
    ctx.restore();
    return;
  }

  if (w.kind === 'river-fish') {
    const facing = Math.cos(w.angle) >= 0 ? 1 : -1;
    const tailWag = Math.sin(w.wingPhase) * 2.5 * s;
    const isCurious = w.state === 'curious';
    ctx.translate(sx, sy);
    ctx.scale(facing, 1);
    // Subtle shimmering water ripple ring around swimming fish (brighter when curious near player!)
    ctx.strokeStyle = isCurious ? 'rgba(167, 243, 208, 0.85)' : 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = (isCurious ? 1.5 : 1.0) * s;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Tail fin
    ctx.fillStyle = isCurious ? '#fb923c' : '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-5 * s, 0);
    ctx.lineTo(-9.5 * s, -3.2 * s + tailWag * 0.4);
    ctx.lineTo(-9.5 * s, 3.2 * s + tailWag * 0.4);
    ctx.closePath();
    ctx.fill();
    // Sleek shimmering body (koi coral-gold when curious, silver-cyan trout otherwise)
    ctx.fillStyle = isCurious ? '#f97316' : '#0ea5e9';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.2 * s, 2.7 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(3.2 * s, -1.0 * s, 1.2 * s, 1.2 * s);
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
