import {
  BESTIARY_ORDER,
  BestiaryId,
  CompendiumProgress,
  createInitialCompendiumProgress,
  mergeCompendiumProgress,
} from './compendium';
import {
  ALL_REALM_IDS,
  HIDDEN_QUESTS,
  HiddenQuestId,
  RealmId,
  SWORD_ORDER,
  SwordId,
} from './realms';
import { clampRotationSensitivity, sanitizeHudLayout } from './hudLayout';
import { JapaneseSoundscapeId, SOUNDSCAPE_ORDER } from './soundtrack';
import {
  BIOME_NAMES,
  BiomeId,
  DEFAULT_SETTINGS,
  GameSettings,
  SaveGameData,
  SaveSlotSummary,
} from './types';

export const SAVE_VERSION = 1;
const SETTINGS_KEY = 'kaze_no_ken_settings_v1';
const BEST_SCORE_KEY = 'kaze_no_ken_best_score_v1';
const COMPENDIUM_KEY = 'kaze_no_ken_compendium_v1';
const PROFILE_KEY = 'kaze_no_ken_profile_v1';
const SLOT_PREFIX = 'kaze_no_ken_save_slot_';

/**
 * Persistent on-device player profile stored in localStorage so unlocks, realms,
 * swords, shield, hidden quests, secret cave discovery, and best score are never lost.
 */
export interface SamuraiDeviceProfile {
  version: number;
  savedAt: number;
  unlockedRealms: RealmId[];
  completedRealms: RealmId[];
  realmStats: Partial<Record<RealmId, { shrinesPurified: number; kills: number; questClaimed: boolean }>>;
  unlockedSwords: SwordId[];
  equippedSword: SwordId;
  shieldUnlocked: boolean;
  shieldActive: boolean;
  completedQuests: HiddenQuestId[];
  bestScore: number;
  birdFollowSec: number;
  secretCaveUnlocked: boolean;
  lastRealmId: RealmId;
  fujiAttunedStations: number[];
  fujiWildlifeBonusClaimed: boolean;
}

export function createInitialDeviceProfile(): SamuraiDeviceProfile {
  return {
    version: SAVE_VERSION,
    savedAt: Date.now(),
    unlockedRealms: ['sakura-edo', 'himavat-peaks', 'red-canyon', 'fuji-forest', 'kuroi-labyrinth'],
    completedRealms: [],
    realmStats: {},
    unlockedSwords: ['iron'],
    equippedSword: 'iron',
    shieldUnlocked: false,
    shieldActive: false,
    completedQuests: [],
    bestScore: 0,
    birdFollowSec: 0,
    secretCaveUnlocked: false,
    lastRealmId: 'sakura-edo',
    fujiAttunedStations: [],
    fujiWildlifeBonusClaimed: false,
  };
}

export function mergeDeviceProfile(
  base: SamuraiDeviceProfile,
  incoming: Partial<SamuraiDeviceProfile>
): SamuraiDeviceProfile {
  const unlockedRealms = Array.from(
    new Set<RealmId>([
      'sakura-edo',
      'himavat-peaks',
      'red-canyon',
      'fuji-forest',
      'kuroi-labyrinth',
      ...base.unlockedRealms,
      ...(incoming.unlockedRealms ?? []),
    ])
  ).filter((r): r is RealmId => ALL_REALM_IDS.includes(r));

  const completedRealms = Array.from(
    new Set<RealmId>([...base.completedRealms, ...(incoming.completedRealms ?? [])])
  ).filter((r): r is RealmId => ALL_REALM_IDS.includes(r));

  const realmStats: SamuraiDeviceProfile['realmStats'] = {};
  for (const rId of ALL_REALM_IDS) {
    const a = base.realmStats[rId];
    const b = incoming.realmStats?.[rId];
    if (a || b) {
      realmStats[rId] = {
        shrinesPurified: Math.max(a?.shrinesPurified ?? 0, b?.shrinesPurified ?? 0),
        kills: Math.max(a?.kills ?? 0, b?.kills ?? 0),
        questClaimed: Boolean(a?.questClaimed || b?.questClaimed),
      };
    }
  }

  const unlockedSwords = Array.from(
    new Set<SwordId>(['iron', ...base.unlockedSwords, ...(incoming.unlockedSwords ?? [])])
  ).filter((s): s is SwordId => SWORD_ORDER.includes(s));

  const validQuestIds = HIDDEN_QUESTS.map((q) => q.id);
  const completedQuests = Array.from(
    new Set<HiddenQuestId>([...base.completedQuests, ...(incoming.completedQuests ?? [])])
  ).filter((q): q is HiddenQuestId => validQuestIds.includes(q));

  const secretCaveUnlocked = Boolean(base.secretCaveUnlocked || incoming.secretCaveUnlocked);
  if (secretCaveUnlocked && !unlockedRealms.includes('emerald-sanctuary')) {
    unlockedRealms.push('emerald-sanctuary');
  }

  const rawEq = incoming.equippedSword ?? base.equippedSword;
  const equippedSword: SwordId = unlockedSwords.includes(rawEq) ? rawEq : 'iron';
  const shieldUnlocked = Boolean(base.shieldUnlocked || incoming.shieldUnlocked);
  const shieldActive = Boolean(
    shieldUnlocked && (incoming.shieldActive !== undefined ? incoming.shieldActive : base.shieldActive)
  );
  const rawLastRealm = incoming.lastRealmId ?? base.lastRealmId;
  const lastRealmId: RealmId = ALL_REALM_IDS.includes(rawLastRealm) ? rawLastRealm : 'sakura-edo';

  const fujiAttunedStations = Array.from(
    new Set<number>([
      ...(Array.isArray(base.fujiAttunedStations) ? base.fujiAttunedStations : []),
      ...(Array.isArray(incoming.fujiAttunedStations) ? incoming.fujiAttunedStations : []),
    ])
  )
    .filter((id) => Number.isInteger(id) && id >= 0 && id <= 4)
    .sort((a, b) => a - b);
  const fujiWildlifeBonusClaimed = Boolean(
    base.fujiWildlifeBonusClaimed || incoming.fujiWildlifeBonusClaimed
  );

  return {
    version: SAVE_VERSION,
    savedAt: Math.max(base.savedAt, incoming.savedAt ?? Date.now()),
    unlockedRealms,
    completedRealms,
    realmStats,
    unlockedSwords,
    equippedSword,
    shieldUnlocked,
    shieldActive,
    completedQuests,
    bestScore: Math.max(base.bestScore, Math.floor(incoming.bestScore ?? 0)),
    birdFollowSec: Math.max(base.birdFollowSec, incoming.birdFollowSec ?? 0),
    secretCaveUnlocked,
    lastRealmId,
    fujiAttunedStations,
    fujiWildlifeBonusClaimed,
  };
}

export function loadDeviceProfile(
  store: KeyValueStore | null = getDefaultStore()
): SamuraiDeviceProfile {
  const base = createInitialDeviceProfile();
  if (!store) return base;
  try {
    const raw = store.getItem(PROFILE_KEY);
    if (!raw) {
      return { ...base, bestScore: loadBestScore(store) };
    }
    const parsed = JSON.parse(raw) as Partial<SamuraiDeviceProfile>;
    const merged = mergeDeviceProfile(base, parsed);
    return { ...merged, bestScore: Math.max(merged.bestScore, loadBestScore(store)) };
  } catch {
    return { ...base, bestScore: loadBestScore(store) };
  }
}

export function saveDeviceProfile(
  profile: Partial<SamuraiDeviceProfile>,
  store: KeyValueStore | null = getDefaultStore()
): SamuraiDeviceProfile {
  const merged = mergeDeviceProfile(loadDeviceProfile(store), {
    ...profile,
    savedAt: Date.now(),
  });
  if (!store) return merged;
  try {
    store.setItem(PROFILE_KEY, JSON.stringify(merged));
    saveBestScore(merged.bestScore, store);
  } catch {
    // Ignore storage quota errors
  }
  return merged;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStore(): KeyValueStore | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage disabled
  }
  return null;
}

export function validateSaveData(raw: unknown): SaveGameData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.seed !== 'number' || !Number.isFinite(obj.seed)) return null;
  const player = obj.player as Record<string, unknown> | undefined;
  const world = obj.world as Record<string, unknown> | undefined;
  const stats = obj.stats as Record<string, unknown> | undefined;
  if (!player || !world || !stats) return null;
  if (typeof player.x !== 'number' || typeof player.y !== 'number') return null;
  if (typeof player.hp !== 'number' || typeof player.maxHp !== 'number') return null;
  if (!['kaze', 'hi', 'rai'].includes(String(player.stance))) return null;

  return {
    version: SAVE_VERSION,
    savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : Date.now(),
    seed: obj.seed >>> 0,
    player: {
      x: player.x,
      y: player.y,
      hp: Math.max(1, Number(player.hp)),
      maxHp: Math.max(50, Number(player.maxHp)),
      stamina: Math.max(0, Number(player.stamina ?? 100)),
      maxStamina: Math.max(50, Number(player.maxStamina ?? 100)),
      energy: Math.max(0, Number(player.energy ?? 0)),
      level: Math.max(1, Number(player.level ?? 1)),
      xp: Math.max(0, Number(player.xp ?? 0)),
      xpToNext: Math.max(50, Number(player.xpToNext ?? 70)),
      stance: player.stance as 'kaze' | 'hi' | 'rai',
      attackPower: Math.max(10, Number(player.attackPower ?? 16)),
    },
    world: {
      timeOfDay: Number(world.timeOfDay ?? 0.72),
      attunedShrineIds: Array.isArray(world.attunedShrineIds)
        ? world.attunedShrineIds.map(Number).filter(Number.isFinite)
        : [],
      openedChestIds: Array.isArray(world.openedChestIds)
        ? world.openedChestIds.map(Number).filter(Number.isFinite)
        : [],
      exploredChunks: Array.isArray(world.exploredChunks)
        ? world.exploredChunks.map(Number).filter(Number.isFinite)
        : [],
      realmId: ALL_REALM_IDS.includes(String(world.realmId) as RealmId)
        ? (world.realmId as RealmId)
        : 'sakura-edo',
      weather: ['clear', 'rain', 'snow', 'fog'].includes(String(world.weather))
        ? (world.weather as 'clear' | 'rain' | 'snow' | 'fog')
        : 'clear',
      season: ['spring', 'summer', 'autumn', 'winter'].includes(String(world.season))
        ? (world.season as 'spring' | 'summer' | 'autumn' | 'winter')
        : 'spring',
      snowBuildup:
        typeof world.snowBuildup === 'number' && Number.isFinite(world.snowBuildup)
          ? Math.max(0, Math.min(1, world.snowBuildup))
          : 0,
      birdFollowSec:
        typeof world.birdFollowSec === 'number' && Number.isFinite(world.birdFollowSec)
          ? Math.max(0, world.birdFollowSec)
          : 0,
      secretCaveUnlocked: Boolean(world.secretCaveUnlocked),
    },
    armory: (() => {
      const a = obj.armory as Record<string, unknown> | undefined;
      if (!a || typeof a !== 'object') return undefined;
      const unlocked: SwordId[] = Array.isArray(a.unlockedSwords)
        ? a.unlockedSwords.filter((s): s is SwordId => SWORD_ORDER.includes(String(s) as SwordId))
        : ['iron'];
      if (!unlocked.includes('iron')) unlocked.unshift('iron');
      const eq: SwordId = SWORD_ORDER.includes(String(a.equippedSword) as SwordId)
        ? (a.equippedSword as SwordId)
        : 'iron';
      const validQuestIds = HIDDEN_QUESTS.map((q) => q.id);
      const completed: HiddenQuestId[] = Array.isArray(a.completedQuests)
        ? a.completedQuests.filter((q): q is HiddenQuestId =>
            validQuestIds.includes(String(q) as HiddenQuestId)
          )
        : [];
      return {
        unlockedSwords: unlocked,
        equippedSword: unlocked.includes(eq) ? eq : 'iron',
        shieldUnlocked: Boolean(a.shieldUnlocked),
        shieldActive: Boolean(a.shieldActive && a.shieldUnlocked),
        completedQuests: completed,
      };
    })(),
    campaign: (() => {
      const c = obj.campaign as Record<string, unknown> | undefined;
      if (!c || typeof c !== 'object') return undefined;
      const unlockedRealms: RealmId[] = Array.isArray(c.unlockedRealms)
        ? c.unlockedRealms.filter((r): r is RealmId => ALL_REALM_IDS.includes(String(r) as RealmId))
        : ['sakura-edo', 'himavat-peaks', 'red-canyon', 'fuji-forest'];
      if (!unlockedRealms.includes('sakura-edo')) unlockedRealms.unshift('sakura-edo');
      if (!unlockedRealms.includes('himavat-peaks')) unlockedRealms.push('himavat-peaks');
      if (!unlockedRealms.includes('red-canyon')) unlockedRealms.push('red-canyon');
      if (!unlockedRealms.includes('fuji-forest')) unlockedRealms.push('fuji-forest');
      const completedRealms: RealmId[] = Array.isArray(c.completedRealms)
        ? c.completedRealms.filter((r): r is RealmId => ALL_REALM_IDS.includes(String(r) as RealmId))
        : [];
      const rawStats = (c.realmStats && typeof c.realmStats === 'object'
        ? c.realmStats
        : {}) as Record<string, unknown>;
      const realmStats: Partial<
        Record<RealmId, { shrinesPurified: number; kills: number; questClaimed: boolean }>
      > = {};
      for (const rId of ALL_REALM_IDS) {
        const entry = rawStats[rId] as Record<string, unknown> | undefined;
        if (entry && typeof entry === 'object') {
          realmStats[rId] = {
            shrinesPurified: Math.max(0, Number(entry.shrinesPurified ?? 0)),
            kills: Math.max(0, Number(entry.kills ?? 0)),
            questClaimed: Boolean(entry.questClaimed),
          };
        }
      }
      return {
        unlockedRealms,
        completedRealms,
        realmStats,
      };
    })(),
    stats: {
      score: Math.max(0, Number(stats.score ?? 0)),
      bestScore: Math.max(0, Number(stats.bestScore ?? 0)),
      enemiesDefeated: Math.max(0, Number(stats.enemiesDefeated ?? 0)),
      reactionsTriggered: Math.max(0, Number(stats.reactionsTriggered ?? 0)),
      playTime: Math.max(0, Number(stats.playTime ?? 0)),
    },
    compendium: parseCompendiumRaw(obj.compendium),
  };
}

function parseCompendiumRaw(raw: unknown): CompendiumProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = raw as Record<string, unknown>;
  const defeatedCounts: Partial<Record<BestiaryId, number>> = {};
  if (c.defeatedCounts && typeof c.defeatedCounts === 'object') {
    const rawCounts = c.defeatedCounts as Record<string, unknown>;
    for (const id of BESTIARY_ORDER) {
      const n = Math.floor(Number(rawCounts[id] ?? 0));
      if (Number.isFinite(n) && n > 0) {
        defeatedCounts[id] = n;
      }
    }
  }
  const discoveredBiomes: BiomeId[] = Array.isArray(c.discoveredBiomes)
    ? Array.from(
        new Set(
          c.discoveredBiomes
            .map(Number)
            .filter((b): b is BiomeId => Number.isInteger(b) && b >= 0 && b <= 4)
        )
      )
    : [0];
  if (!discoveredBiomes.includes(0)) discoveredBiomes.unshift(0);
  const monumentsDiscovered: string[] = Array.isArray(c.monumentsDiscovered)
    ? Array.from(new Set(c.monumentsDiscovered.map(String).filter(Boolean)))
    : [];
  return {
    defeatedCounts,
    discoveredBiomes: discoveredBiomes.sort((a, b) => a - b),
    shrinesPurified: Math.max(0, Math.floor(Number(c.shrinesPurified ?? 0)) || 0),
    reactionsTriggered: Math.max(0, Math.floor(Number(c.reactionsTriggered ?? 0)) || 0),
    monumentsDiscovered,
    relicsClaimed: Math.max(0, Math.floor(Number(c.relicsClaimed ?? 0)) || 0),
    realmsMastered: Math.max(0, Math.floor(Number(c.realmsMastered ?? 0)) || 0),
  };
}

export function loadCompendiumProgress(
  store: KeyValueStore | null = getDefaultStore()
): CompendiumProgress {
  const base = createInitialCompendiumProgress();
  if (!store) return base;
  try {
    const raw = store.getItem(COMPENDIUM_KEY);
    if (!raw) return base;
    const parsed = parseCompendiumRaw(JSON.parse(raw));
    return parsed ? mergeCompendiumProgress(base, parsed) : base;
  } catch {
    return base;
  }
}

export function saveCompendiumProgress(
  progress: CompendiumProgress,
  store: KeyValueStore | null = getDefaultStore()
): void {
  if (!store) return;
  try {
    store.setItem(COMPENDIUM_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors
  }
}

export function loadSettings(store: KeyValueStore | null = getDefaultStore()): GameSettings {
  if (!store) return { ...DEFAULT_SETTINGS, hudLayout: {} };
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, hudLayout: {} };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      theme: parsed.theme && ['edo-ink', 'midnight', 'amber-crt', 'jade-crt'].includes(parsed.theme)
        ? parsed.theme
        : DEFAULT_SETTINGS.theme,
      lightingQuality: parsed.lightingQuality === 'fast' ? 'fast' : 'raycast',
      scanlines: typeof parsed.scanlines === 'boolean' ? parsed.scanlines : DEFAULT_SETTINGS.scanlines,
      bloom: typeof parsed.bloom === 'boolean' ? parsed.bloom : DEFAULT_SETTINGS.bloom,
      weatherEffects:
        typeof parsed.weatherEffects === 'boolean' ? parsed.weatherEffects : DEFAULT_SETTINGS.weatherEffects,
      fontScale:
        parsed.fontScale && ['compact', 'standard', 'large'].includes(parsed.fontScale)
          ? parsed.fontScale
          : DEFAULT_SETTINGS.fontScale,
      touchControls:
        parsed.touchControls && ['auto', 'on', 'off'].includes(parsed.touchControls)
          ? parsed.touchControls
          : DEFAULT_SETTINGS.touchControls,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_SETTINGS.muted,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : DEFAULT_SETTINGS.volume,
      soundscape:
        parsed.soundscape && SOUNDSCAPE_ORDER.includes(parsed.soundscape as JapaneseSoundscapeId)
          ? (parsed.soundscape as JapaneseSoundscapeId)
          : DEFAULT_SETTINGS.soundscape,
      rotationSensitivity3D: clampRotationSensitivity(parsed.rotationSensitivity3D),
      hudLayout: sanitizeHudLayout(parsed.hudLayout),
      showGuideway:
        typeof parsed.showGuideway === 'boolean'
          ? parsed.showGuideway
          : DEFAULT_SETTINGS.showGuideway,
    };
  } catch {
    return { ...DEFAULT_SETTINGS, hudLayout: {} };
  }
}

export function saveSettings(
  settings: GameSettings,
  store: KeyValueStore | null = getDefaultStore()
): void {
  if (!store) return;
  try {
    const sanitized: GameSettings = {
      ...settings,
      rotationSensitivity3D: clampRotationSensitivity(settings.rotationSensitivity3D),
      hudLayout: sanitizeHudLayout(settings.hudLayout),
    };
    store.setItem(SETTINGS_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota errors
  }
}

export function loadBestScore(store: KeyValueStore | null = getDefaultStore()): number {
  if (!store) return 0;
  try {
    const raw = store.getItem(BEST_SCORE_KEY);
    const val = raw ? Number(raw) : 0;
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number, store: KeyValueStore | null = getDefaultStore()): void {
  if (!store) return;
  try {
    const prev = loadBestScore(store);
    if (score > prev) {
      store.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
    }
  } catch {
    // Ignore
  }
}

export function saveToSlot(
  slot: number,
  data: SaveGameData,
  store: KeyValueStore | null = getDefaultStore()
): boolean {
  if (!store) return false;
  try {
    store.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(data));
    saveBestScore(Math.max(data.stats.score, data.stats.bestScore), store);
    return true;
  } catch {
    return false;
  }
}

export function loadFromSlot(
  slot: number,
  store: KeyValueStore | null = getDefaultStore()
): SaveGameData | null {
  if (!store) return null;
  try {
    const raw = store.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    return validateSaveData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function deleteSlot(slot: number, store: KeyValueStore | null = getDefaultStore()): void {
  if (!store) return;
  try {
    store.removeItem(`${SLOT_PREFIX}${slot}`);
  } catch {
    // Ignore
  }
}

export function listSaveSlots(
  biomeResolver?: (seed: number, x: number, y: number) => BiomeId,
  store: KeyValueStore | null = getDefaultStore()
): SaveSlotSummary[] {
  const slots = [0, 1, 2];
  return slots.map((slot) => {
    const data = loadFromSlot(slot, store);
    if (!data) {
      return {
        slot,
        exists: false,
        savedAt: 0,
        level: 1,
        biomeName: 'Empty Slot',
        shrinesAttuned: 0,
        totalShrines: 5,
        score: 0,
        playTime: 0,
        seed: 0,
      };
    }
    const biomeId: BiomeId = biomeResolver
      ? biomeResolver(data.seed, data.player.x, data.player.y)
      : 0;
    return {
      slot,
      exists: true,
      savedAt: data.savedAt,
      level: data.player.level,
      biomeName: BIOME_NAMES[biomeId],
      shrinesAttuned: data.world.attunedShrineIds.length,
      totalShrines: 5,
      score: data.stats.score,
      playTime: data.stats.playTime,
      seed: data.seed,
    };
  });
}

export function serializeSaveExport(data: SaveGameData): string {
  return JSON.stringify(data);
}

export function parseSaveImport(jsonText: string): SaveGameData | null {
  try {
    return validateSaveData(JSON.parse(jsonText));
  } catch {
    return null;
  }
}
