import React from 'react';
import {
  HIDDEN_QUESTS,
  HiddenQuestId,
  REALMS,
  REALM_ORDER,
  RealmId,
  SWORDS,
  SWORD_ORDER,
  SwordId,
} from '../engine/realms';

interface ArmoryModalProps {
  realmId: RealmId;
  equippedSword: SwordId;
  unlockedSwords: SwordId[];
  shieldUnlocked: boolean;
  shieldActive: boolean;
  completedQuests: HiddenQuestId[];
  onSelectSword: (id: SwordId) => void;
  onToggleShield: () => void;
  onWarpRealm: (realmId: RealmId) => void;
  onClose: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  realmId,
  equippedSword,
  unlockedSwords,
  shieldUnlocked,
  shieldActive,
  completedQuests,
  onSelectSword,
  onToggleShield,
  onWarpRealm,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Samurai Armory & Hidden Quests"
    >
      <div className="w-full max-w-[820px] border border-[#4a3e36] bg-[#110f14] text-[#ece4d6] p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#2e2724] pb-3 mb-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-[#f6eee0]">
              Samurai Armory &amp; Hidden Quests
            </h2>
            <p className="text-xs font-terminal text-[#a89a86] mt-0.5">
              Toggle forged blades [C], Ward Shield [B], or travel across realms via dimensional portals
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#c84b44] hover:bg-[#dc5850] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap shrink-0"
          >
            Close [I]
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left Column: Toggleable Blades & Samurai Ward Shield */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                Katana Arsenal ({unlockedSwords.length}/{SWORD_ORDER.length} Forged)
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
                      className="w-full text-left px-3 py-2 border transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: active
                          ? 'rgba(32, 26, 36, 0.96)'
                          : unlocked
                            ? 'rgba(18, 15, 22, 0.85)'
                            : 'rgba(14, 12, 16, 0.55)',
                        borderColor: active ? def.colorHex : unlocked ? '#3d332d' : '#26201d',
                        opacity: unlocked ? 1 : 0.6,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block w-2.5 h-2.5 shrink-0"
                            style={{ backgroundColor: unlocked ? def.colorHex : '#574e47' }}
                          />
                          <span
                            className="text-xs font-semibold"
                            style={{ color: unlocked ? def.colorHex : '#8d8070' }}
                          >
                            {def.name}
                          </span>
                          <span className="font-terminal text-[10px] text-[#9b8d79]">
                            ({def.japaneseName})
                          </span>
                        </div>
                        <p className="text-[11px] text-[#afa18d] mt-0.5 truncate">
                          {unlocked ? def.summary : 'Locked — Complete its Hidden Quest to forge'}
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

            {/* Samurai Ward Shield Toggle */}
            <div className="border-t border-[#2d2623] pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                Defensive Relic
              </h3>
              <button
                type="button"
                disabled={!shieldUnlocked}
                onClick={() => shieldUnlocked && onToggleShield()}
                className="w-full text-left px-3 py-2.5 border transition-colors flex items-center justify-between gap-3 cursor-pointer disabled:cursor-not-allowed"
                style={{
                  backgroundColor:
                    shieldUnlocked && shieldActive
                      ? 'rgba(38, 31, 22, 0.94)'
                      : 'rgba(18, 15, 22, 0.78)',
                  borderColor: shieldUnlocked && shieldActive ? '#e5c896' : '#3a312c',
                  opacity: shieldUnlocked ? 1 : 0.6,
                }}
              >
                <div>
                  <div className="text-xs font-semibold text-[#f3dfb8]">
                    Shogun Ward Shield
                  </div>
                  <p className="text-[11px] text-[#afa18d] mt-0.5">
                    {shieldUnlocked
                      ? 'Blocks 45% of all incoming enemy & crocodile damage. Toggle anytime [B].'
                      : 'Locked — Complete "Aegis of the Shogun" hidden quest.'}
                  </p>
                </div>
                <span
                  className="px-2.5 py-1 border font-terminal text-[11px] font-bold shrink-0"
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
          </div>

          {/* Right Column: Hidden Quests + Realm Portals Quick Travel */}
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                Hidden Quests ({completedQuests.length}/{HIDDEN_QUESTS.length} Discovered)
              </h3>
              <div className="space-y-2">
                {HIDDEN_QUESTS.map((q) => {
                  const done = completedQuests.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className="px-3 py-2 border"
                      style={{
                        backgroundColor: done ? 'rgba(20, 32, 28, 0.75)' : 'rgba(18, 15, 22, 0.8)',
                        borderColor: done ? '#3b7a6b' : '#2d2623',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-semibold"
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
                      <p className="text-[11px] text-[#a79986] mt-1 leading-snug">
                        {q.clue}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#2d2623] pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#d9c8ae] mb-2">
                Realm Portals (3 Maps)
              </h3>
              <div className="space-y-1.5">
                {REALM_ORDER.map((rId) => {
                  const r = REALMS[rId];
                  const isCurrent = rId === realmId;
                  return (
                    <div
                      key={rId}
                      className="flex items-center justify-between gap-2 px-3 py-2 border"
                      style={{
                        backgroundColor: isCurrent
                          ? 'rgba(28, 24, 34, 0.92)'
                          : 'rgba(16, 14, 20, 0.78)',
                        borderColor: isCurrent ? r.accentHex : '#2d2623',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold" style={{ color: r.accentHex }}>
                          {r.name}
                        </div>
                        <div className="text-[10px] font-terminal text-[#9d8f7c] truncate">
                          {r.subtitle}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isCurrent}
                        onClick={() => onWarpRealm(rId)}
                        className="px-2.5 py-1 border font-terminal text-[10px] font-semibold cursor-pointer disabled:cursor-default shrink-0"
                        style={{
                          borderColor: isCurrent ? '#463c35' : r.accentHex,
                          color: isCurrent ? '#8f8272' : '#f7f1e6',
                          backgroundColor: isCurrent ? '#121015' : 'rgba(34, 28, 42, 0.9)',
                        }}
                      >
                        {isCurrent ? 'HERE' : 'WARP'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
