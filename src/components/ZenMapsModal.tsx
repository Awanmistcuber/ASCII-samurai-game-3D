import React, { useEffect } from 'react';
import { REALMS, RealmId, ZEN_REALM_IDS } from '../engine/realms';

interface ZenMapsModalProps {
  currentRealmId?: RealmId;
  onSelectZenRealm: (realmId: RealmId) => void;
  onClose: () => void;
}

const ZEN_MAP_HIGHLIGHTS: Record<string, { tag: string; features: string[]; actionLabel: string }> = {
  'fuji-forest': {
    tag: 'NEW · PEACEFUL SANCTUARY',
    features: [
      '100-storey climbable Mount Fuji with spiral stone steps & 5 Station Shrines',
      'Dense multi-scale forest (small, medium, big, huge trees) + walkable bushes',
      'Branching glacial river across the woods with curious river fish that swim up when you wade',
      'Rabbits, raccoons, squirrels & songbirds · High-altitude fog/snow whiteout & Summit vista',
    ],
    actionLabel: 'Enter Mt. Fuji Forest',
  },
  'himavat-peaks': {
    tag: 'ALPINE ZEN PEAKS',
    features: [
      'Towering snow-covered glacial mountain ridges and icy valleys',
      'Crystal waterfall streams & dramatic 3D/2.5D snowfield vistas',
    ],
    actionLabel: 'Enter Alpine Peaks',
  },
  'red-canyon': {
    tag: 'CANYON EXPLORATION',
    features: [
      'Deep red sandstone canyon abysses spanned by rope suspension bridges',
      'Passive canyon cougars, giant condors, bats & rain-fed valley basins',
    ],
    actionLabel: 'Enter Red Canyon',
  },
  'emerald-sanctuary': {
    tag: 'RED CANYON CAVE GROTTO',
    features: [
      'Secret blossom sanctuary hidden beyond the Red Canyon cave cliff',
      'Ten-storey crystal waterfalls, wildflower terraces, deer, cranes & butterflies',
    ],
    actionLabel: 'Enter Red Canyon Cave',
  },
};

export const ZenMapsModal: React.FC<ZenMapsModalProps> = ({
  currentRealmId,
  onSelectZenRealm,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.88)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Zen Maps Explorer"
      data-testid="zen-maps-modal"
    >
      <div className="w-full max-w-[860px] max-h-full flex flex-col border border-[#4a3e36] bg-[#110f14] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 border-b border-[#2e2724] px-3.5 py-2.5 sm:px-5 sm:py-3.5 bg-[#110f14]">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-[#f6eee0] truncate">
              Zen Maps — Free Scenic Exploration
            </h2>
            <p className="text-[11px] sm:text-xs font-terminal text-[#a89a86] mt-0.5 truncate">
              Four atmospheric sanctuaries to roam, climb, and explore at your own pace
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3.5 py-1.5 bg-[#c84b44] hover:bg-[#dc5850] active:bg-[#b23d37] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap shrink-0"
          >
            Close [Esc]
          </button>
        </div>

        {/* Scrollable 4-Card Zen Maps Grid */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3.5 sm:p-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {ZEN_REALM_IDS.map((id) => {
              const realm = REALMS[id];
              const info = ZEN_MAP_HIGHLIGHTS[id];
              const isCurrent = currentRealmId === id;
              const isFuji = id === 'fuji-forest';

              return (
                <div
                  key={id}
                  className={`flex flex-col justify-between gap-3 p-3.5 sm:p-4 border transition-colors ${
                    isFuji ? 'sm:col-span-2' : ''
                  }`}
                  style={{
                    backgroundColor: isFuji ? 'rgba(12, 30, 22, 0.94)' : 'rgba(18, 15, 22, 0.90)',
                    borderColor: isCurrent ? '#f5d27a' : realm.accentHex,
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="font-terminal text-[10px] font-bold tracking-wider uppercase"
                        style={{ color: realm.accentHex }}
                      >
                        {info?.tag ?? realm.regionTag}
                      </span>
                      <span className="font-terminal text-[10px] text-[#a89a86]">
                        {realm.enemyRoster.length === 0 ? 'Peaceful · No Combat' : 'Alpine Challenge'}
                      </span>
                    </div>

                    <h3 className="font-display text-sm sm:text-base font-bold text-[#f7efe0]">
                      {realm.name}
                    </h3>

                    <ul className="space-y-1 text-[11px] sm:text-xs font-terminal text-[#cbbda8] leading-snug pt-0.5">
                      {(info?.features ?? [realm.subtitle]).map((line, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span style={{ color: realm.accentHex }} aria-hidden="true">
                            ›
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-[#2c2522] flex items-center justify-between gap-3">
                    <span className="font-terminal text-[10px] text-[#9b8d7a]">
                      3D First-Person &amp; 2.5D [M]
                    </span>
                    <button
                      type="button"
                      data-zen-realm={id}
                      disabled={isCurrent}
                      onClick={() => onSelectZenRealm(id)}
                      className="min-h-[44px] px-4 py-2 border font-semibold text-xs sm:text-sm cursor-pointer disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor: isCurrent ? '#17141a' : isFuji ? '#15803d' : 'rgba(28, 24, 34, 0.96)',
                        borderColor: isCurrent ? '#4a3e36' : realm.accentHex,
                        color: isCurrent ? '#9b8d7a' : '#fff8ef',
                      }}
                    >
                      {isCurrent ? 'Currently Exploring' : (info?.actionLabel ?? 'Explore')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
