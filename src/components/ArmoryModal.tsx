import React, { useState } from 'react';
import { ENEMY_SPECS } from '../engine/combat';
import {
  HIDDEN_QUESTS,
  HiddenQuestId,
  REALMS,
  REALM_ORDER,
  RealmId,
  SECRET_REALM_IDS,
  SECRET_TASKS,
  SWORDS,
  SWORD_ORDER,
  SwordId,
  ZEN_REALM_IDS,
} from '../engine/realms';

interface ArmoryModalProps {
  realmId: RealmId;
  unlockedRealms: RealmId[];
  completedRealms: RealmId[];
  realmKills: number;
  shrinesAttuned: number;
  equippedSword: SwordId;
  unlockedSwords: SwordId[];
  shieldUnlocked: boolean;
  shieldActive: boolean;
  completedQuests: HiddenQuestId[];
  birdFollowSec?: number;
  birdFollowTargetSec?: number;
  birdFollowingActive?: boolean;
  secretCaveUnlocked?: boolean;
  secretRealmUnlocked?: boolean;
  onSelectSword: (id: SwordId) => void;
  onToggleShield: () => void;
  onWarpRealm: (realmId: RealmId) => void;
  onWarpZenRealm?: (realmId: RealmId) => void;
  onClose: () => void;
}

type ArmoryTab = 'realms' | 'armory' | 'quests';

const FIGHTING_SKILLS = [
  {
    key: 'R / RMB',
    name: 'Perfect Parry & Riposte',
    desc: 'Raise katana guard (0.42s). Negates damage, reflects projectiles, staggers foes, +25 Ki, and empowers your next slash to 1.85x.',
    color: '#fde047',
  },
  {
    key: 'X',
    name: '360° Cyclone Slash',
    desc: '28 Stamina · 3.5s CD. Whirlwind sword hurricane cleaving all surrounding enemies and crocodiles with elemental force.',
    color: '#5eead4',
  },
  {
    key: 'G',
    name: 'Iaijutsu Blade Wave',
    desc: '4.5s CD. Unleash a piercing long-range elemental crescent beam that slices straight through multiple enemies in a line.',
    color: '#f97316',
  },
  {
    key: 'H',
    name: 'Sky Plunge Slam',
    desc: '32 Stamina · 5.0s CD. Vault airborne (invulnerable mid-air) and crash down in an earth-shattering shockwave.',
    color: '#c084fc',
  },
];

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  realmId,
  unlockedRealms,
  completedRealms,
  realmKills,
  shrinesAttuned,
  equippedSword,
  unlockedSwords,
  shieldUnlocked,
  shieldActive,
  completedQuests,
  birdFollowSec = 0,
  birdFollowTargetSec = 135,
  birdFollowingActive = false,
  secretCaveUnlocked = false,
  secretRealmUnlocked = false,
  onSelectSword,
  onToggleShield,
  onWarpRealm,
  onWarpZenRealm,
  onClose,
}) => {
  const handleZenWarp = onWarpZenRealm ?? onWarpRealm;
  const [tab, setTab] = useState<ArmoryTab>('realms');
  const formatTaskTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  };
  const unlockedCampaignCount = unlockedRealms.filter((id) => REALM_ORDER.includes(id)).length;
  const discoveredSecrets = SECRET_REALM_IDS.filter((id) => unlockedRealms.includes(id));

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.88)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Realms Campaign, Armory and Fighting Skills"
    >
      <div className="w-full max-w-[900px] max-h-full flex flex-col border border-[#4a3e36] bg-[#110f14] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 border-b border-[#2e2724] px-3 py-2 sm:px-5 sm:py-3.5 bg-[#110f14]">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg md:text-xl font-bold tracking-wide text-[#f6eee0] truncate">
              Campaign Realms ({unlockedCampaignCount}/{REALM_ORDER.length}
              {discoveredSecrets.length > 0 ? ` + ${discoveredSecrets.length} Secret` : ''}) &amp; Armory
            </h2>
            <p className="text-[10px] sm:text-xs font-terminal text-[#a89a86] mt-0.5 truncate">
              Complete each realm&apos;s shrines &amp; battle trials to unlock the next map
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 bg-[#c84b44] hover:bg-[#dc5850] active:bg-[#b23d37] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap shrink-0"
          >
            Close<span className="hidden sm:inline"> [I]</span>
          </button>
        </div>

        {/* Responsive Tab Bar — all 3 tabs visible without horizontal cutoff on small devices */}
        <div className="shrink-0 grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-5 sm:py-2.5 border-b border-[#2a2320] bg-[#110f14]">
          <button
            type="button"
            onClick={() => setTab('realms')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'realms' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'realms' ? '#f5d27a' : '#332b27',
              color: tab === 'realms' ? '#f9e9c4' : '#a89a86',
            }}
          >
            <span className="hidden sm:inline">{REALM_ORDER.length} </span>Realms ({unlockedCampaignCount}/{REALM_ORDER.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('armory')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'armory' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'armory' ? '#f5d27a' : '#332b27',
              color: tab === 'armory' ? '#f9e9c4' : '#a89a86',
            }}
          >
            Arsenal<span className="hidden sm:inline"> &amp; Shield</span> ({unlockedSwords.length}/{SWORD_ORDER.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('quests')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'quests' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'quests' ? '#f5d27a' : '#332b27',
              color: tab === 'quests' ? '#f9e9c4' : '#a89a86',
            }}
          >
            Quests ({completedQuests.length}/{HIDDEN_QUESTS.length})<span className="hidden md:inline"> &amp; Skills</span>
          </button>
        </div>

        {/* Smooth Touch-Scrollable Tab Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 md:p-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {tab === 'realms' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 pb-1">
              {/* Dedicated Zen Maps (4) Section */}
              <div className="sm:col-span-2 mb-1.5 border border-[#24593c] bg-[#0c1b14] p-2.5 sm:p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6ee7b7]">
                    Zen Maps ({ZEN_REALM_IDS.length}) — Scenic Exploration
                  </h3>
                  <span className="font-terminal text-[10px] text-[#9be7c4]">
                    Alpine Peaks · Red Canyon · Red Canyon Cave · Mount Fuji Forest
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ZEN_REALM_IDS.map((zId) => {
                    const zr = REALMS[zId];
                    const isCurrent = zId === realmId;
                    return (
                      <div
                        key={`zen-${zId}`}
                        className="px-2.5 py-2 border flex items-center justify-between gap-2 min-w-0"
                        style={{
                          backgroundColor: isCurrent ? 'rgba(20, 48, 34, 0.96)' : 'rgba(13, 22, 18, 0.88)',
                          borderColor: isCurrent ? '#f5d27a' : zr.accentHex,
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate" style={{ color: zr.accentHex }}>
                            {zr.name}
                          </div>
                          <div className="text-[10px] font-terminal text-[#a9c4b5] truncate">
                            {zr.regionTag} · {zr.enemyRoster.length === 0 ? 'Peaceful' : 'Snow Peaks'}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-armory-zen-realm={zId}
                          disabled={isCurrent}
                          onClick={() => handleZenWarp(zId)}
                          className="min-h-[32px] px-2.5 py-1 border font-terminal text-[10px] font-semibold cursor-pointer disabled:cursor-not-allowed shrink-0"
                          style={{
                            borderColor: isCurrent ? '#4a3e36' : zr.accentHex,
                            color: isCurrent ? '#a89a86' : '#fff8ef',
                            backgroundColor: isCurrent ? '#141118' : 'rgba(18, 42, 30, 0.94)',
                          }}
                        >
                          {isCurrent ? 'HERE' : 'WARP'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {REALM_ORDER.map((rId) => {
                const r = REALMS[rId];
                const isCurrent = rId === realmId;
                const isUnlocked = unlockedRealms.includes(rId);
                const isDone = completedRealms.includes(rId);
                const foePreview = r.enemyRoster.map((e) => ENEMY_SPECS[e].name).join(' · ');

                return (
                  <div
                    key={rId}
                    className="px-2.5 py-2 sm:px-3 sm:py-2.5 border flex flex-col justify-between gap-1.5 min-w-0"
                    style={{
                      backgroundColor: isCurrent
                        ? 'rgba(30, 25, 36, 0.95)'
                        : isUnlocked
                          ? 'rgba(18, 16, 23, 0.88)'
                          : 'rgba(14, 12, 17, 0.56)',
                      borderColor: isCurrent ? r.accentHex : isDone ? '#3b7a6b' : isUnlocked ? '#3a312c' : '#241e1c',
                      opacity: isUnlocked ? 1 : 0.7,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <span className="font-terminal text-[10px] font-bold text-[#9e907d] shrink-0">
                            {String(r.index).padStart(2, '0')}/{REALM_ORDER.length}
                          </span>
                          <span
                            className="text-xs font-semibold truncate"
                            style={{ color: isUnlocked ? r.accentHex : '#8e8170' }}
                          >
                            {r.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-terminal text-[#b8aa96] mt-0.5 truncate">
                          {r.regionTag} · {r.subtitle}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isCurrent || !isUnlocked}
                        onClick={() => isUnlocked && onWarpRealm(rId)}
                        className="min-h-[30px] px-2.5 py-1 border font-terminal text-[10px] font-semibold cursor-pointer disabled:cursor-not-allowed shrink-0"
                        style={{
                          borderColor: isCurrent
                            ? '#4a3e36'
                            : isUnlocked
                              ? r.accentHex
                              : '#342c28',
                          color: isCurrent
                            ? '#a89a86'
                            : isUnlocked
                              ? '#fff8ef'
                              : '#786c5e',
                          backgroundColor: isCurrent
                            ? '#141118'
                            : isUnlocked
                              ? 'rgba(34, 28, 44, 0.94)'
                              : '#100e13',
                        }}
                      >
                        {isCurrent ? 'HERE' : isUnlocked ? 'WARP' : 'LOCKED'}
                      </button>
                    </div>

                    <div className="text-[10px] font-terminal text-[#9d907e] leading-snug truncate">
                      {r.enemyRoster.length > 0 ? (
                        <>
                          <span className="text-[#c8baa6]">Foes:</span> {foePreview}
                        </>
                      ) : (
                        <>
                          <span className="text-[#fb923c]">Wildlife:</span> Rare Cougar · Giant Condor · Canyon Bat (Peaceful)
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-terminal pt-1 border-t border-[#26201e]">
                      <span
                        className="min-w-0"
                        style={{ color: isDone ? '#5eead4' : isUnlocked ? '#e8b878' : '#857869' }}
                      >
                        {isDone
                          ? 'MASTERED'
                          : r.enemyRoster.length === 0
                            ? isCurrent
                              ? `Exploration: ${shrinesAttuned}/${r.requiredShrines} Checkpoints`
                              : `Exploration: ${r.requiredShrines} Checkpoints`
                            : isCurrent
                              ? `Trial: ${shrinesAttuned}/${r.requiredShrines} Shrines · ${realmKills}/${r.requiredKills} Foes`
                              : isUnlocked
                                ? `Trial: ${r.requiredShrines} Shrine(s) & ${r.requiredKills} Foes`
                                : `Unlock: Master Realm ${r.index - 1}`}
                      </span>
                      <span className="text-[#7f7364] shrink-0">Tier {r.difficultyTier.toFixed(1)}</span>
                    </div>
                  </div>
                );
              })}
              {discoveredSecrets.map((rId) => {
                const r = REALMS[rId];
                const isCurrent = rId === realmId;
                const isDone = completedRealms.includes(rId);
                return (
                  <div
                    key={rId}
                    className="sm:col-span-2 px-3 py-2.5 border flex flex-col justify-between gap-1.5 min-w-0"
                    style={{
                      backgroundColor: isCurrent ? 'rgba(10, 44, 34, 0.94)' : 'rgba(10, 32, 26, 0.88)',
                      borderColor: '#34d399',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="px-1.5 py-0.5 border border-[#34d399] bg-[#064e3b] font-terminal text-[9.5px] font-bold text-[#a7f3d0] shrink-0">
                            SECRET REALM
                          </span>
                          <span className="text-xs sm:text-sm font-semibold truncate text-[#6ee7b7]">
                            {r.name}
                          </span>
                        </div>
                        <div className="text-[10px] font-terminal text-[#a7f3d0] mt-0.5 truncate">
                          {r.regionTag} · {r.subtitle}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => onWarpRealm(rId)}
                        className="min-h-[30px] px-3 py-1 border font-terminal text-[10px] font-semibold cursor-pointer disabled:cursor-not-allowed shrink-0"
                        style={{
                          borderColor: isCurrent ? '#2d6a56' : '#34d399',
                          color: isCurrent ? '#86efac' : '#ecfdf5',
                          backgroundColor: isCurrent ? '#0a251d' : '#065f46',
                        }}
                      >
                        {isCurrent ? 'HERE' : 'WARP'}
                      </button>
                    </div>
                    <div className="text-[10px] font-terminal text-[#99f6e4] leading-snug">
                      <span className="text-[#6ee7b7]">Sanctuary:</span> 10-Storey Waterfalls · 5 Wildflower Valleys · Songbirds, Butterflies, White Cranes &amp; Forest Deer (Peaceful)
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-terminal pt-1 border-t border-[#14532d]">
                      <span className="text-[#6ee7b7]">
                        {isDone
                          ? 'SANCTUARY EXPLORED'
                          : isCurrent
                            ? `Exploration: ${shrinesAttuned}/${r.requiredShrines} Overlooks`
                            : `Discovered via Red Canyon Secret Cave`}
                      </span>
                      <span className="text-[#86efac]">Hidden Paradise</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'armory' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 md:gap-5 pb-1">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                  Forged Katana Blades ({unlockedSwords.length}/{SWORD_ORDER.length})
                </h3>
                <div className="space-y-2">
                  {SWORD_ORDER.map((id) => {
                    const def = SWORDS[id];
                    const unlocked = unlockedSwords.includes(id);
                    const active = equippedSword === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => unlocked && onSelectSword(id)}
                        className="w-full text-left px-2.5 py-2 sm:px-3 sm:py-2.5 border transition-colors flex items-center justify-between gap-2.5 sm:gap-3 cursor-pointer disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: active
                            ? 'rgba(32, 26, 36, 0.96)'
                            : unlocked
                              ? 'rgba(18, 15, 22, 0.85)'
                              : 'rgba(14, 12, 16, 0.55)',
                          borderColor: active ? def.colorHex : unlocked ? '#3d332d' : '#26201d',
                          opacity: unlocked ? 1 : 0.62,
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span
                              className="inline-block w-2.5 h-2.5 shrink-0"
                              style={{ backgroundColor: unlocked ? def.colorHex : '#574e47' }}
                            />
                            <span
                              className="text-xs font-semibold truncate"
                              style={{ color: unlocked ? def.colorHex : '#8d8070' }}
                            >
                              {def.name}
                            </span>
                            <span className="font-terminal text-[10px] text-[#9b8d79] shrink-0">
                              ({def.japaneseName})
                            </span>
                          </div>
                          <p className="text-[11px] text-[#afa18d] mt-0.5 leading-snug">
                            {unlocked ? def.summary : 'Locked — Discover its Hidden Relic Altar'}
                          </p>
                        </div>
                        <div className="text-right font-terminal text-[10px] shrink-0 tabular-nums">
                          <div className="text-[#e6dccb]">{Math.round(def.damageMult * 100)}% DMG</div>
                          <div style={{ color: active ? def.colorHex : '#8f8272' }}>
                            {active ? 'EQUIPPED' : unlocked ? 'EQUIP' : 'LOCKED'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="min-w-0 space-y-3.5 sm:space-y-4">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                    Defensive Relic
                  </h3>
                  <button
                    type="button"
                    disabled={!shieldUnlocked}
                    onClick={() => shieldUnlocked && onToggleShield()}
                    className="w-full text-left px-2.5 py-2.5 sm:px-3 sm:py-3 border transition-colors flex items-start sm:items-center justify-between gap-2.5 sm:gap-3 cursor-pointer disabled:cursor-not-allowed"
                    style={{
                      backgroundColor:
                        shieldUnlocked && shieldActive
                          ? 'rgba(38, 31, 22, 0.94)'
                          : 'rgba(18, 15, 22, 0.78)',
                      borderColor: shieldUnlocked && shieldActive ? '#e5c896' : '#3a312c',
                      opacity: shieldUnlocked ? 1 : 0.62,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#f3dfb8]">
                        Shogun Ward Shield
                      </div>
                      <p className="text-[11px] text-[#afa18d] mt-0.5 leading-snug">
                        {shieldUnlocked
                          ? 'Blocks 45% of all incoming enemy & crocodile damage. Toggle anytime [V].'
                          : 'Locked — Cross the crocodile river SE in Sakura Edo for "Aegis of the Shogun".'}
                      </p>
                    </div>
                    <span
                      className="px-2 sm:px-2.5 py-1 border font-terminal text-[10px] sm:text-[11px] font-bold shrink-0"
                      style={{
                        borderColor: shieldUnlocked && shieldActive ? '#e5c896' : '#463c35',
                        color: shieldUnlocked && shieldActive ? '#f7e5bc' : '#8d8070',
                        backgroundColor: '#0e0c10',
                      }}
                    >
                      {!shieldUnlocked ? 'LOCKED' : shieldActive ? 'ACTIVE' : 'STOWED'}
                    </span>
                  </button>
                </div>

                <div className="border-t border-[#2d2623] pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                    Samurai Combat Controls
                  </h3>
                  <div className="space-y-1.5 text-[11px] font-terminal text-[#b8aa96] leading-snug">
                    <div><span className="text-[#f5d27a]">[LMB / J]</span> 3-Hit Katana Combo · <span className="text-[#fde047]">[RMB / K]</span> Perfect Parry &amp; 1.85x Riposte</div>
                    <div><span className="text-[#f97316]">[R]</span> Blade Wave · <span className="text-[#c084fc]">[B]</span> Sky Plunge · <span className="text-[#5eead4]">[N]</span> 360° Cyclone Slash</div>
                    <div><span className="text-[#93c5fd]">[1/2/3]</span> Stances · <span className="text-[#93c5fd]">[4 / Scroll]</span> Swords · <span className="text-[#e5c896]">[V]</span> Ward Shield</div>
                    <div><span className="text-[#93c5fd]">[E / L]</span> Skill · <span className="text-[#93c5fd]">[Q / ;]</span> Burst · <span className="text-[#d6cab7]">[M]</span> 1P/2.5D · <span className="text-[#d6cab7]">[,]</span> Bestiary</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'quests' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 md:gap-5 pb-1">
              <div className="min-w-0 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6ee7b7] mb-2">
                    Secret Exploration Tasks
                  </h3>
                  <div className="space-y-2">
                    {SECRET_TASKS.map((task) => {
                      const pct = Math.max(
                        0,
                        Math.min(100, (birdFollowSec / Math.max(1, birdFollowTargetSec)) * 100)
                      );
                      const statusLabel = secretRealmUnlocked
                        ? 'SANCTUARY DISCOVERED'
                        : secretCaveUnlocked
                          ? 'SECRET CAVE REVEALED'
                          : `${formatTaskTime(birdFollowSec)} / ${formatTaskTime(birdFollowTargetSec)}`;
                      return (
                        <div
                          key={task.id}
                          data-testid="secret-task-follow-bird"
                          className="px-2.5 py-2 sm:px-3 border min-w-0"
                          style={{
                            backgroundColor: secretCaveUnlocked
                              ? 'rgba(12, 42, 34, 0.86)'
                              : 'rgba(26, 18, 16, 0.88)',
                            borderColor: secretCaveUnlocked
                              ? '#34d399'
                              : birdFollowingActive
                                ? '#fbbf24'
                                : '#5c3c28',
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                            <span
                              className="text-xs font-semibold min-w-0"
                              style={{ color: secretCaveUnlocked ? '#6ee7b7' : '#fde68a' }}
                            >
                              {task.title}
                            </span>
                            <span
                              className="font-terminal text-[10px] font-bold tabular-nums shrink-0"
                              style={{ color: secretCaveUnlocked ? '#6ee7b7' : '#fbbf24' }}
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <div className="text-[10px] font-terminal mt-0.5 text-[#fb923c]">
                            Map 12/12 · {REALMS[task.realm].name}
                          </div>
                          <p className="text-[11px] text-[#c4b5a2] mt-0.5 leading-snug">
                            {secretCaveUnlocked
                              ? 'The canyon condor revealed the Secret Cave [C] on the cliff rim! Press [F] at the glowing cave archway to enter Emerald Blossom Sanctuary.'
                              : task.clue}
                          </p>
                          <div className="mt-1.5 h-1.5 w-full bg-[#1a1412] border border-[#3d2b22] overflow-hidden">
                            <div
                              className="h-full origin-left transition-transform duration-150"
                              style={{
                                width: '100%',
                                transform: `scaleX(${(secretCaveUnlocked ? 100 : pct) / 100})`,
                                backgroundColor: secretCaveUnlocked ? '#34d399' : '#f59e0b',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                    Realm Hidden Quests ({completedQuests.length}/{HIDDEN_QUESTS.length})
                  </h3>
                  <div className="space-y-2">
                    {HIDDEN_QUESTS.map((q) => {
                    const done = completedQuests.includes(q.id);
                    const realmDef = REALMS[q.realm];
                    return (
                      <div
                        key={q.id}
                        className="px-2.5 py-2 sm:px-3 border min-w-0"
                        style={{
                          backgroundColor: done ? 'rgba(20, 32, 28, 0.78)' : 'rgba(18, 15, 22, 0.84)',
                          borderColor: done ? '#3b7a6b' : '#2d2623',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                          <span
                            className="text-xs font-semibold min-w-0"
                            style={{ color: done ? '#5eead4' : '#f2e6d4' }}
                          >
                            {q.title}
                          </span>
                          <span
                            className="font-terminal text-[10px] shrink-0"
                            style={{ color: done ? '#5eead4' : '#e8b878' }}
                          >
                            {done ? 'CLAIMED' : q.rewardLabel}
                          </span>
                        </div>
                        <div className="text-[10px] font-terminal mt-0.5 truncate" style={{ color: realmDef.accentHex }}>
                          Map {realmDef.index}/{REALM_ORDER.length} · {realmDef.name}
                        </div>
                        <p className="text-[11px] text-[#a79986] mt-0.5 leading-snug">
                          {q.clue}
                        </p>
                      </div>
                    );
                    })}
                  </div>
                </div>
              </div>

              <div className="min-w-0">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                  Mastered Fighting Techniques
                </h3>
                <div className="space-y-2 sm:space-y-2.5">
                  {FIGHTING_SKILLS.map((sk) => (
                    <div
                      key={sk.key}
                      className="p-2.5 sm:p-3 border border-[#322a26] bg-[#16131b] min-w-0"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="text-xs font-semibold" style={{ color: sk.color }}>
                          {sk.name}
                        </span>
                        <span
                          className="px-1.5 sm:px-2 py-0.5 border font-terminal text-[10px] font-bold shrink-0"
                          style={{ borderColor: sk.color, color: sk.color }}
                        >
                          [{sk.key}]
                        </span>
                      </div>
                      <p className="text-[11px] text-[#b4a693] mt-1 leading-relaxed">
                        {sk.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
