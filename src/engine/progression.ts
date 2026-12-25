import {
  ArmoryState,
  CANYON_BIRD_FOLLOW_TARGET_SEC,
  CampaignState,
  HIDDEN_QUESTS,
  HiddenQuestId,
  PortalPoint,
  REALMS,
  RealmId,
  RelicAltarPoint,
} from './realms';
import { ShrinePoint, WildlifeEntity } from './types';

export type SkillId = 'skill' | 'stances-burst' | 'blade-wave' | 'cyclone' | 'sky-plunge';

export const SKILL_ORDER: readonly SkillId[] = [
  'skill',
  'stances-burst',
  'blade-wave',
  'cyclone',
  'sky-plunge',
];

export const SKILL_UNLOCK_LABELS: Record<SkillId, { key: string; title: string; rewardBanner: string }> = {
  skill: {
    key: 'E',
    title: 'Elemental Skill',
    rewardBanner: 'NEW SKILL UNLOCKED: [E] ELEMENTAL ART!',
  },
  'stances-burst': {
    key: '1-3 / Q',
    title: 'Elemental Stances & Burst',
    rewardBanner: 'NEW MASTERY: [1-3] STANCES & [Q] ELEMENTAL BURST!',
  },
  'blade-wave': {
    key: 'R',
    title: 'Iaijutsu Blade Wave',
    rewardBanner: 'NEW ART UNLOCKED: [R] IAIJUTSU BLADE WAVE!',
  },
  cyclone: {
    key: 'N',
    title: '360° Cyclone Slash',
    rewardBanner: 'NEW ART UNLOCKED: [N] 360° CYCLONE SLASH!',
  },
  'sky-plunge': {
    key: 'B',
    title: 'Sky Plunge Earth-Slam',
    rewardBanner: 'NEW ART UNLOCKED: [B] SKY PLUNGE EARTH-SLAM!',
  },
};

export const SPAWN_SAFE_RADIUS = 16;

export interface ProgressionContext {
  enemiesDefeated: number;
  shrinesAttuned: number;
  level: number;
  completedQuests: readonly HiddenQuestId[];
  completedRealms: readonly RealmId[];
}

export function isInsideSpawnSafeZone(
  wx: number,
  wy: number,
  spawnX: number,
  spawnY: number,
  radius = SPAWN_SAFE_RADIUS
): boolean {
  return Math.hypot(wx - spawnX, wy - spawnY) < radius;
}

export function buildInitialEncounterOffsets(isAlpine: boolean): ReadonlyArray<[number, number]> {
  if (isAlpine) {
    // First Yeti scout approaches alone just beyond the spawn sanctuary; guardians guard outer ridges
    return [
      [20.5, -1.5],
      [-28.5, -8.0],
      [31.0, 14.5],
      [-32.5, 16.0],
    ];
  }
  // 1 solo scout positioned east along the main approach just past spawn sanctuary,
  // plus distant encounters far outside immediate aggro so new players never get ambushed at spawn
  return [
    [19.5, -1.5],
    [29.5, -12.0],
    [32.5, 11.5],
    [-28.5, -5.5],
    [-31.0, 14.0],
    [9.5, 30.0],
    [-11.0, -29.0],
  ];
}

export function resolveUnlockedSkills(_ctx?: ProgressionContext): SkillId[] {
  // All combat arts are unlocked from the start; extra buttons sit inside a toggleable HUD drawer
  return [...SKILL_ORDER];
}

export function arePortalsOpen(
  realmId: RealmId,
  armory: Pick<ArmoryState, 'completedQuests'>,
  campaign: Pick<CampaignState, 'completedRealms'>
): boolean {
  // Quiet return exits in exploration Zen maps / sanctuary valleys are always available
  if (realmId === 'red-canyon' || realmId === 'emerald-sanctuary' || realmId === 'fuji-forest') return true;
  return armory.completedQuests.length >= 1 || campaign.completedRealms.length >= 1;
}

export interface TargetMarkerSnapshot {
  kind: 'shrine' | 'relic' | 'portal' | 'cave' | 'bird';
  label: string;
  dist: number;
  dir: string;
  relativeAngle: number;
  worldX: number;
  worldY: number;
}

export interface ObjectiveSnapshot {
  objectiveText: string;
  nearestTarget: TargetMarkerSnapshot | null;
}

function bearingAndDir(
  playerX: number,
  playerY: number,
  playerAngle: number,
  targetX: number,
  targetY: number
): { dist: number; dir: string; relativeAngle: number } {
  const dx = targetX - playerX;
  const dy = targetY - playerY;
  const dist = Math.round(Math.hypot(dx, dy));
  const worldAngle = Math.atan2(dy, dx);
  let relativeAngle = (worldAngle - playerAngle) % (Math.PI * 2);
  if (relativeAngle >= Math.PI) relativeAngle -= Math.PI * 2;
  if (relativeAngle < -Math.PI) relativeAngle += Math.PI * 2;

  const deg = ((worldAngle * 180) / Math.PI + 360) % 360;
  // Engine compass convention: -PI/2 is North (0°), 0 is East (90°), +PI/2 is South (180°)
  const compassDeg = (deg + 90) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const dir = dirs[Math.round(compassDeg / 45) % 8];
  return { dist, dir, relativeAngle };
}

export function resolveActiveObjective(params: {
  realmId: RealmId;
  playerX: number;
  playerY: number;
  playerAngle: number;
  shrines: readonly ShrinePoint[];
  relicAltars: readonly RelicAltarPoint[];
  portals: readonly PortalPoint[];
  portalsOpen: boolean;
  realmKills: number;
  secretCaveUnlocked: boolean;
  secretCave: { x: number; y: number } | null;
  wildlife: readonly WildlifeEntity[];
  birdFollowSec: number;
}): ObjectiveSnapshot {
  const {
    realmId,
    playerX,
    playerY,
    playerAngle,
    shrines,
    relicAltars,
    portals,
    portalsOpen,
    realmKills,
    secretCaveUnlocked,
    secretCave,
    wildlife,
    birdFollowSec,
  } = params;
  const realmDef = REALMS[realmId];
  const attunedCount = shrines.filter((s) => s.attuned).length;
  const totalShrines = shrines.length;

  const makeTarget = (
    kind: TargetMarkerSnapshot['kind'],
    label: string,
    tx: number,
    ty: number
  ): TargetMarkerSnapshot => {
    const info = bearingAndDir(playerX, playerY, playerAngle, tx, ty);
    return { kind, label, worldX: tx, worldY: ty, ...info };
  };

  if (realmId === 'red-canyon') {
    if (secretCaveUnlocked && secretCave) {
      const target = makeTarget('cave', 'Secret Cave', secretCave.x + 0.5, secretCave.y + 0.5);
      return {
        objectiveText: `Enter the Secret Cliff Cave (${target.dist}m ${target.dir}) to reach Emerald Sanctuary`,
        nearestTarget: target,
      };
    }
    const bird = wildlife.find((w) => w.kind === 'giant-bird' && (w.state === 'guide' || w.id === 3))
      ?? wildlife.find((w) => w.kind === 'giant-bird')
      ?? null;
    if (bird) {
      const target = makeTarget('bird', 'Canyon Condor', bird.x, bird.y);
      const cur = Math.floor(birdFollowSec);
      const secStr = `${Math.floor(cur / 60)}:${String(cur % 60).padStart(2, '0')}`;
      const tgtStr = `${Math.floor(CANYON_BIRD_FOLLOW_TARGET_SEC / 60)}:${String(CANYON_BIRD_FOLLOW_TARGET_SEC % 60).padStart(2, '0')}`;
      return {
        objectiveText: `Follow the Canyon Condor (${secStr}/${tgtStr}) · ${target.dist}m ${target.dir}`,
        nearestTarget: target,
      };
    }
  }

  if (realmId === 'emerald-sanctuary') {
    const nextOverlook = shrines
      .filter((s) => !s.attuned)
      .sort(
        (a, b) =>
          Math.hypot(a.x + 0.5 - playerX, a.y + 0.5 - playerY) -
          Math.hypot(b.x + 0.5 - playerX, b.y + 0.5 - playerY)
      )[0];
    if (nextOverlook) {
      const target = makeTarget('shrine', nextOverlook.name, nextOverlook.x + 0.5, nextOverlook.y + 0.5);
      return {
        objectiveText: `Visit Blossom Overlooks (${attunedCount}/${totalShrines}) · Next: ${target.dist}m ${target.dir}`,
        nearestTarget: target,
      };
    }
    return {
      objectiveText: `Sanctuary Overlooks Complete (${attunedCount}/${totalShrines}) · Explore waterfalls & wildlife`,
      nearestTarget: null,
    };
  }

  if (realmId === 'fuji-forest') {
    const nextStation = shrines
      .filter((s) => !s.attuned)
      .sort((a, b) => a.id - b.id)[0];
    if (nextStation) {
      const target = makeTarget('shrine', nextStation.name, nextStation.x + 0.5, nextStation.y + 0.5);
      return {
        objectiveText: `Climb 100F Mt. Fuji (${attunedCount}/${totalShrines}) · ${nextStation.name} (${target.dist}m ${target.dir})`,
        nearestTarget: target,
      };
    }
    return {
      objectiveText: `Mount Fuji Summit Reached (${attunedCount}/${totalShrines}) · Enjoy the Sea of Clouds & Forest`,
      nearestTarget: null,
    };
  }

  if (realmId === 'kuroi-labyrinth') {
    return {
      objectiveText: 'Blind Maze · Find Flashbangs [C], Toggle Gates [F] & Escape the Exit Torii',
      nearestTarget: null,
    };
  }

  // Standard campaign realm: First quest relic opens Realm Portals, then purify all shrines
  if (!portalsOpen) {
    const primaryQuestId = realmDef.realmQuestId;
    const primaryRelic =
      (primaryQuestId ? relicAltars.find((r) => r.id === primaryQuestId && !r.claimed) : undefined) ??
      relicAltars.find((r) => !r.claimed);
    if (primaryRelic) {
      const questTitle =
        HIDDEN_QUESTS.find((q) => q.id === primaryRelic.id)?.title ?? primaryRelic.title;
      const target = makeTarget('relic', questTitle, primaryRelic.x + 0.5, primaryRelic.y + 0.5);
      return {
        objectiveText: `Claim ${questTitle} (${target.dist}m ${target.dir}) to open Portals`,
        nearestTarget: target,
      };
    }
  }

  const nextShrine = shrines
    .filter((s) => !s.attuned)
    .sort(
      (a, b) =>
        Math.hypot(a.x + 0.5 - playerX, a.y + 0.5 - playerY) -
        Math.hypot(b.x + 0.5 - playerX, b.y + 0.5 - playerY)
    )[0];
  if (nextShrine) {
    const target = makeTarget('shrine', nextShrine.name, nextShrine.x + 0.5, nextShrine.y + 0.5);
    return {
      objectiveText: `Purify Shrines (${attunedCount}/${totalShrines}) · Nearest: ${target.dist}m ${target.dir}`,
      nearestTarget: target,
    };
  }

  if (realmKills < realmDef.requiredKills) {
    return {
      objectiveText: `Defeat realm foes (${realmKills}/${realmDef.requiredKills}) to master ${realmDef.name}`,
      nearestTarget: null,
    };
  }

  if (portalsOpen && portals.length > 0) {
    const nearestPortal = portals
      .slice()
      .sort(
        (a, b) =>
          Math.hypot(a.x + 0.5 - playerX, a.y + 0.5 - playerY) -
          Math.hypot(b.x + 0.5 - playerX, b.y + 0.5 - playerY)
      )[0];
    const target = makeTarget(
      'portal',
      `Portal: ${REALMS[nearestPortal.targetRealm].name}`,
      nearestPortal.x + 0.5,
      nearestPortal.y + 0.5
    );
    return {
      objectiveText: `Realm Mastered! Enter Portal (${target.dist}m ${target.dir}) to travel onward`,
      nearestTarget: target,
    };
  }

  return {
    objectiveText: `${realmDef.name} Mastered — Explore freely`,
    nearestTarget: null,
  };
}
