import { REALMS } from './realms';
import { TargetMarkerSnapshot } from './progression';
import { HudSnapshot } from './types';

export type GuideStepStatus = 'done' | 'active' | 'pending';

export interface GuideStep {
  id: string;
  title: string;
  detail: string;
  status: GuideStepStatus;
  progressText?: string;
}

export interface RealmGuidePlan {
  headline: string;
  purpose: string;
  directionHint: string | null;
  steps: GuideStep[];
  tip: string;
  showWayline: boolean;
}

export interface GuidewayPoint {
  x: number;
  y: number;
  /** Normalized progress along the visible path [0..1] */
  t: number;
  /** Distance from player in world tiles */
  dist: number;
}

/**
 * Converts a signed relative angle (in [-PI, PI], where 0 is straight ahead,
 * positive is right, negative is left) into a concise plain-English turn cue.
 */
export function computeRelativeDirectionHint(relativeAngle: number): string {
  const deg = (relativeAngle * 180) / Math.PI;
  const absDeg = Math.abs(deg);
  if (absDeg <= 22) return 'Straight ahead';
  if (absDeg >= 135) return 'Behind you — turn around';
  if (deg > 0) {
    return absDeg <= 68 ? 'Slightly right' : 'Turn right';
  }
  return absDeg <= 68 ? 'Slightly left' : 'Turn left';
}

/**
 * Computes evenly spaced stepping-stone / chevron points from the player toward
 * an active objective target, animated gently forward along the guideway.
 */
export function computeGuidewayPathPoints(
  originX: number,
  originY: number,
  targetX: number,
  targetY: number,
  maxDist = 11.5,
  spacing = 1.65,
  elapsedSec = 0,
  startDist = 1.35
): GuidewayPoint[] {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const totalDist = Math.hypot(dx, dy);
  if (!Number.isFinite(totalDist) || totalDist < startDist + 0.5) {
    return [];
  }

  const ux = dx / totalDist;
  const uy = dy / totalDist;
  const endDist = Math.min(maxDist, totalDist - 0.85);
  if (endDist <= startDist) {
    return [];
  }

  const phase = (elapsedSec * 1.15) % spacing;
  const pts: GuidewayPoint[] = [];
  for (let d = startDist + phase; d <= endDist; d += spacing) {
    pts.push({
      x: originX + ux * d,
      y: originY + uy * d,
      t: Math.max(0, Math.min(1, (d - startDist) / Math.max(0.01, endDist - startDist))),
      dist: d,
    });
  }
  return pts;
}

function formatTargetCue(target: TargetMarkerSnapshot | null): string | null {
  if (!target) return null;
  const turn = computeRelativeDirectionHint(target.relativeAngle);
  return `${turn} · ${target.dist}m ${target.dir}`;
}

export type GuidePlanInput = Pick<
  HudSnapshot,
  | 'realmId'
  | 'realmName'
  | 'portalsOpen'
  | 'shrinesAttuned'
  | 'realmRequiredShrines'
  | 'totalShrines'
  | 'realmKills'
  | 'realmRequiredKills'
  | 'completedRealms'
  | 'nearestTarget'
  | 'secretCaveUnlocked'
  | 'birdFollowSec'
  | 'birdFollowTargetSec'
  | 'fujiStoreys'
  | 'flashbangCharges'
  | 'maxFlashbangCharges'
  | 'mazeCompleted'
>;

/**
 * Generates a clear, step-by-step new-player mission guideway tailored to the active realm.
 * Always keeps the Kuroi Shadow Labyrinth blind (never leaks exit coordinates or waylines).
 */
export function buildRealmGuidePlan(hud: GuidePlanInput): RealmGuidePlan {
  const realmDef = REALMS[hud.realmId];
  const isMastered = hud.completedRealms.includes(hud.realmId);
  const directionHint =
    hud.realmId === 'kuroi-labyrinth' ? null : formatTargetCue(hud.nearestTarget);

  // 1. Kuroi Shadow Labyrinth — Blind Stealth/Escape Maze
  if (hud.realmId === 'kuroi-labyrinth') {
    const charges = hud.flashbangCharges ?? 0;
    const maxCharges = hud.maxFlashbangCharges ?? 5;
    return {
      headline: 'Blind Maze Escape',
      purpose: 'Outrun deadly Wardens and find the Exit Torii without a map.',
      directionHint: null,
      showWayline: false,
      steps: [
        {
          id: 'maze-flashbangs',
          title: 'Gather Flashbangs',
          detail: 'Pick up glowing orbs in corridors; press [C] to blind Wardens & reveal fake walls.',
          status: hud.mazeCompleted ? 'done' : charges > 0 ? 'active' : 'active',
          progressText: `${charges}/${maxCharges}`,
        },
        {
          id: 'maze-gates',
          title: 'Read the Maze',
          detail: 'Press [F] near levers to shift gates, ride bounce pads, and watch for illusion walls.',
          status: hud.mazeCompleted ? 'done' : 'pending',
        },
        {
          id: 'maze-exit',
          title: 'Escape via Exit Torii',
          detail: 'Reach the sealed Exit Gate — no compass or minimap arrow is given here.',
          status: hud.mazeCompleted ? 'done' : 'pending',
        },
      ],
      tip: 'Wardens hit extremely hard — blind with [C] or sprint past rather than trading blows.',
    };
  }

  // 2. Red Canyon Abyss — Condor Follow & Secret Cave
  if (hud.realmId === 'red-canyon') {
    const followSec = Math.max(0, Math.floor(hud.birdFollowSec ?? 0));
    const targetSec = Math.max(1, Math.floor(hud.birdFollowTargetSec ?? 135));
    const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    const caveReady = Boolean(hud.secretCaveUnlocked);
    return {
      headline: 'Red Canyon Mystery',
      purpose: 'Follow the Giant Condor along the canyon rims to reveal the hidden cave.',
      directionHint,
      showWayline: Boolean(hud.nearestTarget),
      steps: [
        {
          id: 'canyon-bird',
          title: 'Follow the Canyon Condor',
          detail: 'Stay near the soaring giant bird along bridges & ridges until its path is complete.',
          status: caveReady ? 'done' : 'active',
          progressText: caveReady ? 'DONE' : `${fmt(followSec)}/${fmt(targetSec)}`,
        },
        {
          id: 'canyon-cave',
          title: 'Enter Secret Cliff Cave',
          detail: 'Follow the green [C] marker and press [F] to unlock Emerald Sanctuary.',
          status: caveReady ? 'active' : 'pending',
        },
        {
          id: 'canyon-overlooks',
          title: 'Visit Canyon Checkpoints',
          detail: 'Leap over red gorges and discover bridges for extra score.',
          status: hud.shrinesAttuned >= hud.totalShrines && hud.totalShrines > 0 ? 'done' : 'pending',
          progressText: `${hud.shrinesAttuned}/${hud.totalShrines}`,
        },
      ],
      tip: 'Hold [Space] to jump narrow canyons safely. Check rain fills in deep valleys.',
    };
  }

  // 3. Emerald Blossom Sanctuary — Peaceful Exploration
  if (hud.realmId === 'emerald-sanctuary') {
    const allDone = hud.totalShrines > 0 && hud.shrinesAttuned >= hud.totalShrines;
    return {
      headline: 'Sanctuary Exploration',
      purpose: 'Follow the golden path to visit every Blossom Overlook & waterfall.',
      directionHint,
      showWayline: Boolean(hud.nearestTarget),
      steps: [
        {
          id: 'sanctuary-overlooks',
          title: 'Visit Blossom Overlooks',
          detail: 'Walk to each glowing Torii marker and press [F] to attune it.',
          status: allDone ? 'done' : 'active',
          progressText: `${hud.shrinesAttuned}/${hud.totalShrines}`,
        },
        {
          id: 'sanctuary-free',
          title: 'Explore Waterfalls & Wildlife',
          detail: 'Enjoy calm nature, leaping koi, and misty cascades across the sanctuary.',
          status: allDone ? 'active' : 'pending',
        },
      ],
      tip: 'Watch your blue Lung meter when diving into deep sanctuary pools.',
    };
  }

  // 4. Mount Fuji Ancient Forest — 100-Storey Climb
  if (hud.realmId === 'fuji-forest') {
    const total = Math.max(1, hud.totalShrines);
    const allDone = hud.shrinesAttuned >= total;
    return {
      headline: 'Climb 100F Mount Fuji',
      purpose: 'Ascend the spiral trail station by station to reach the Summit Vista.',
      directionHint,
      showWayline: Boolean(hud.nearestTarget),
      steps: [
        {
          id: 'fuji-climb',
          title: 'Attune Trail Stations',
          detail: 'Follow the golden stepping stones uphill and press [F] at each Station Torii.',
          status: allDone ? 'done' : 'active',
          progressText: `${hud.shrinesAttuned}/${total}`,
        },
        {
          id: 'fuji-summit',
          title: 'Enjoy Sunrise View [G]',
          detail: 'At the 100F summit, press [G] for the Goraikō sunrise vista above the clouds.',
          status: allDone ? 'active' : 'pending',
          progressText: `${hud.fujiStoreys ?? 0}F/100F`,
        },
      ],
      tip: 'Unlocked Stations let you fast-travel anytime from the top-right Stations menu.',
    };
  }

  // 5. Standard Campaign Realms (Sakura Edo, Frost Peaks, Ashlands, etc.)
  const reqShrines = Math.max(1, hud.realmRequiredShrines || hud.totalShrines || 5);
  const reqKills = Math.max(1, hud.realmRequiredKills || 1);
  const relicDone = hud.portalsOpen;
  const shrinesDone = hud.shrinesAttuned >= reqShrines;
  const killsDone = hud.realmKills >= reqKills;

  return {
    headline: `Master ${hud.realmName || realmDef.name}`,
    purpose: 'Claim the relic, purify shrines, defeat foes, and step through the Portal.',
    directionHint,
    showWayline: Boolean(hud.nearestTarget),
    steps: [
      {
        id: 'claim-relic',
        title: 'Claim the Realm Relic',
        detail: 'Follow the glowing golden trail to the altar & press [F] to open Portals.',
        status: relicDone ? 'done' : 'active',
        progressText: relicDone ? 'OPEN' : 'NEXT',
      },
      {
        id: 'purify-shrines',
        title: 'Purify Torii Shrines',
        detail: 'Approach each shrine marker ([!] on compass) and press [F] to restore it.',
        status: shrinesDone ? 'done' : relicDone ? 'active' : 'pending',
        progressText: `${hud.shrinesAttuned}/${reqShrines}`,
      },
      {
        id: 'defeat-foes',
        title: 'Defeat Realm Foes',
        detail: 'Slash ([LMB/J]) and Parry ([RMB/K]) enemies to master the realm.',
        status: killsDone ? 'done' : relicDone && shrinesDone ? 'active' : 'pending',
        progressText: `${hud.realmKills}/${reqKills}`,
      },
      {
        id: 'enter-portal',
        title: 'Enter Portal Onward',
        detail: 'Step into a glowing Portal Torii and press [F] to travel to the next realm.',
        status: isMastered ? 'done' : relicDone && shrinesDone && killsDone ? 'active' : 'pending',
      },
    ],
    tip: 'Press [X] for Elemental Stances & Skills, [M] to swap 3D / 2.5D view, or [Tab] for the full Map.',
  };
}
