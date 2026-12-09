import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BESTIARY_ENTRIES,
  BESTIARY_ORDER,
  BIOME_LORE_ENTRIES,
  BestiaryCategory,
  BestiaryId,
  CROCODILE_ASCII_PORTRAIT,
  CompendiumProgress,
  SAMURAI_LEGENDS,
  computeLegendContext,
  countUnlockedLegends,
} from '../engine/compendium';
import { sampleEnemySpriteCell } from '../engine/enemySprites3d';
import { EnemyArchetype } from '../engine/types';

interface BestiaryLoreModalProps {
  progress: CompendiumProgress;
  fromTitle: boolean;
  onBack: () => void;
  onCloseAll: () => void;
}

type CompendiumTab = 'bestiary' | 'biomes' | 'legends';
type BestiaryFilter = 'all' | 'defeated' | BestiaryCategory;

const PORTRAIT_COLS = 26;
const PORTRAIT_ROWS = 18;
const CELL_W = 9;
const CELL_H = 12;

interface AsciiSpecimenPortraitProps {
  id: BestiaryId;
  unlocked: boolean;
  accentHex: string;
}

const AsciiSpecimenPortrait: React.FC<AsciiSpecimenPortraitProps> = ({
  id,
  unlocked,
  accentHex,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = PORTRAIT_COLS * CELL_W;
    const h = PORTRAIT_ROWS * CELL_H;
    let rafId = 0;
    let lastDraw = 0;

    const drawFrame = (nowMs: number) => {
      rafId = window.requestAnimationFrame(drawFrame);
      if (nowMs - lastDraw < 90) return; // Smooth ~11fps animated ASCII pulse
      lastDraw = nowMs;
      const tSec = nowMs * 0.001;

      ctx.fillStyle = '#09080c';
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric ink backdrop grid
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      for (let r = 0; r < PORTRAIT_ROWS; r += 2) {
        ctx.fillRect(0, r * CELL_H, w, 1);
      }

      ctx.font = 'bold 11px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (id === 'crocodile') {
        const startRow = Math.floor((PORTRAIT_ROWS - CROCODILE_ASCII_PORTRAIT.length) / 2);
        const bob = Math.sin(tSec * 2.6) > 0.35 ? 1 : 0;
        for (let r = 0; r < CROCODILE_ASCII_PORTRAIT.length; r++) {
          const line = CROCODILE_ASCII_PORTRAIT[r];
          const py = (startRow + r) * CELL_H + CELL_H * 0.52;
          for (let c = 0; c < Math.min(PORTRAIT_COLS, line.length); c++) {
            const ch = line[c];
            if (ch === ' ') continue;
            const px = c * CELL_W + CELL_W * 0.5;
            if (!unlocked) {
              ctx.fillStyle = '#2d2834';
              ctx.fillText(ch === '~' ? '~' : '#', px, py);
            } else {
              if (ch === '~') {
                ctx.fillStyle = ((c + r + bob) & 1) === 0 ? '#38bdf8' : '#0ea5e9';
              } else if (ch === 'o') {
                ctx.fillStyle = '#fde047';
              } else if (ch === '#' || ch === '^' || ch === '=') {
                ctx.fillStyle = '#4ade80';
              } else {
                ctx.fillStyle = '#bbf7d0';
              }
              ctx.fillText(ch, px, py);
            }
          }
        }
      } else {
        const archetype = id as EnemyArchetype;
        for (let r = 0; r < PORTRAIT_ROWS; r++) {
          const v = (r + 0.5) / PORTRAIT_ROWS;
          const py = r * CELL_H + CELL_H * 0.54;
          for (let c = 0; c < PORTRAIT_COLS; c++) {
            const u = (c + 0.5) / PORTRAIT_COLS;
            const sample = sampleEnemySpriteCell(archetype, u, v, tSec);
            if (!sample.hit) continue;
            const px = c * CELL_W + CELL_W * 0.5;
            if (!unlocked) {
              ctx.fillStyle = 'rgba(22, 19, 28, 0.9)';
              ctx.fillRect(c * CELL_W, r * CELL_H, CELL_W, CELL_H);
              ctx.fillStyle = '#383142';
              ctx.fillText(sample.bold ? '#' : ':', px, py);
            } else {
              if (sample.br + sample.bg + sample.bb > 18) {
                ctx.fillStyle = `rgba(${sample.br}, ${sample.bg}, ${sample.bb}, 0.55)`;
                ctx.fillRect(c * CELL_W, r * CELL_H, CELL_W, CELL_H);
              }
              ctx.fillStyle = `rgb(${sample.fr}, ${sample.fg}, ${sample.fb})`;
              ctx.fillText(String.fromCharCode(sample.ch), px, py);
            }
          }
        }
      }

      if (!unlocked) {
        ctx.fillStyle = 'rgba(9, 8, 12, 0.55)';
        ctx.fillRect(w * 0.5 - 24, h * 0.5 - 14, 48, 28);
        ctx.strokeStyle = '#4a3e36';
        ctx.lineWidth = 1;
        ctx.strokeRect(w * 0.5 - 24, h * 0.5 - 14, 48, 28);
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.fillStyle = '#9c8e7b';
        ctx.fillText('???', w * 0.5, h * 0.5 + 1);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [id, unlocked]);

  return (
    <div
      className="relative border bg-[#09080c] p-1.5 flex items-center justify-center shrink-0"
      style={{ borderColor: unlocked ? accentHex : '#332b27' }}
    >
      <canvas
        ref={canvasRef}
        width={PORTRAIT_COLS * CELL_W}
        height={PORTRAIT_ROWS * CELL_H}
        className="block w-full max-w-[234px] h-auto"
        aria-label={unlocked ? `ASCII portrait of ${BESTIARY_ENTRIES[id].name}` : 'Undiscovered enemy silhouette'}
      />
    </div>
  );
};

export const BestiaryLoreModal: React.FC<BestiaryLoreModalProps> = ({
  progress,
  fromTitle,
  onBack,
  onCloseAll,
}) => {
  const [tab, setTab] = useState<CompendiumTab>('bestiary');
  const [filter, setFilter] = useState<BestiaryFilter>('all');

  const defeatedUniqueCount = useMemo(
    () => BESTIARY_ORDER.filter((id) => (progress.defeatedCounts[id] ?? 0) > 0).length,
    [progress.defeatedCounts]
  );

  const totalSlain = useMemo(
    () => Object.values(progress.defeatedCounts).reduce((sum, n) => sum + (n ?? 0), 0),
    [progress.defeatedCounts]
  );

  const legendCtx = useMemo(() => computeLegendContext(progress), [progress]);
  const unlockedLegendsCount = useMemo(() => countUnlockedLegends(progress), [progress]);

  // Default to first defeated enemy if any, else first entry
  const [selectedEnemyId, setSelectedEnemyId] = useState<BestiaryId>(() => {
    const firstSlain = BESTIARY_ORDER.find((id) => (progress.defeatedCounts[id] ?? 0) > 0);
    return firstSlain ?? BESTIARY_ORDER[0];
  });

  const [selectedLegendId, setSelectedLegendId] = useState<string>(SAMURAI_LEGENDS[0].id);

  const filteredEnemyIds = useMemo(() => {
    return BESTIARY_ORDER.filter((id) => {
      if (filter === 'all') return true;
      if (filter === 'defeated') return (progress.defeatedCounts[id] ?? 0) > 0;
      return BESTIARY_ENTRIES[id].category === filter;
    });
  }, [filter, progress.defeatedCounts]);

  const activeEnemyId: BestiaryId = filteredEnemyIds.includes(selectedEnemyId)
    ? selectedEnemyId
    : filteredEnemyIds[0] ?? BESTIARY_ORDER[0];
  const activeEnemy = BESTIARY_ENTRIES[activeEnemyId];
  const activeEnemySlain = progress.defeatedCounts[activeEnemyId] ?? 0;
  const activeEnemyUnlocked = activeEnemySlain > 0;

  const activeLegend =
    SAMURAI_LEGENDS.find((l) => l.id === selectedLegendId) ?? SAMURAI_LEGENDS[0];
  const activeLegendUnlocked = activeLegend.isUnlocked(legendCtx);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.90)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onBack();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="ASCII Bestiary and Lore Compendium"
    >
      <div className="w-full max-w-[940px] max-h-full flex flex-col border border-[#4a3e36] bg-[#110f14] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 border-b border-[#2e2724] px-3 py-2.5 sm:px-5 sm:py-3.5 bg-[#110f14]">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg md:text-xl font-bold tracking-wide text-[#f6eee0] truncate">
              ASCII Bestiary &amp; Lore Compendium
            </h2>
            <p className="text-[10px] sm:text-xs font-terminal text-[#a89a86] tabular-nums mt-0.5 truncate">
              Foes {defeatedUniqueCount}/{BESTIARY_ORDER.length} ({totalSlain} Slain) · Biomes{' '}
              {progress.discoveredBiomes.length}/{BIOME_LORE_ENTRIES.length} · Legends{' '}
              {unlockedLegendsCount}/{SAMURAI_LEGENDS.length}
            </p>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[36px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 bg-[#241f25] hover:bg-[#312933] border border-[#4a3e36] text-xs font-semibold text-[#ece4d6] cursor-pointer whitespace-nowrap"
            >
              Back<span className="hidden sm:inline"> to {fromTitle ? 'Settings' : 'Pause'}</span>
            </button>
            {!fromTitle && (
              <button
                type="button"
                onClick={onCloseAll}
                className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 bg-[#c84b44] hover:bg-[#dc5850] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap"
              >
                Resume
              </button>
            )}
          </div>
        </div>

        {/* Responsive 3-Tab Navigation Bar */}
        <div className="shrink-0 grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-5 sm:py-2.5 border-b border-[#2a2320] bg-[#110f14]">
          <button
            type="button"
            onClick={() => setTab('bestiary')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'bestiary' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'bestiary' ? '#f5d27a' : '#332b27',
              color: tab === 'bestiary' ? '#f9e9c4' : '#a89a86',
            }}
          >
            Bestiary ({defeatedUniqueCount}/{BESTIARY_ORDER.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('biomes')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'biomes' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'biomes' ? '#5eead4' : '#332b27',
              color: tab === 'biomes' ? '#ccfbf1' : '#a89a86',
            }}
          >
            Biomes ({progress.discoveredBiomes.length}/{BIOME_LORE_ENTRIES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('legends')}
            className="min-h-[36px] sm:min-h-[38px] px-2 sm:px-3.5 py-1.5 border text-[11px] sm:text-xs font-terminal font-semibold cursor-pointer whitespace-nowrap text-center truncate"
            style={{
              backgroundColor: tab === 'legends' ? 'rgba(42, 33, 38, 0.96)' : 'rgba(18, 15, 22, 0.8)',
              borderColor: tab === 'legends' ? '#c084fc' : '#332b27',
              color: tab === 'legends' ? '#f3e8ff' : '#a89a86',
            }}
          >
            <span className="hidden sm:inline">Samurai </span>Legends ({unlockedLegendsCount}/{SAMURAI_LEGENDS.length})
          </button>
        </div>

        {/* Touch-Scrollable Compendium Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 md:p-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {/* TAB 1: ASCII BESTIARY */}
          {tab === 'bestiary' && (
            <div className="space-y-3 pb-1">
              {/* Category Filter Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${BESTIARY_ORDER.length})` },
                    { id: 'defeated', label: `Defeated (${defeatedUniqueCount})` },
                    { id: 'edo', label: 'Edo Foes' },
                    { id: 'yokai', label: 'Yokai' },
                    { id: 'india', label: 'Sacred India' },
                    { id: 'beast', label: 'River Beasts' },
                  ] as Array<{ id: BestiaryFilter; label: string }>
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className="min-h-[30px] px-2.5 py-1 border font-terminal text-[10px] sm:text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor:
                        filter === f.id ? 'rgba(38, 30, 34, 0.96)' : 'rgba(16, 14, 20, 0.8)',
                      borderColor: filter === f.id ? '#c84b44' : '#2e2724',
                      color: filter === f.id ? '#fff6ea' : '#9c8e7b',
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {filteredEnemyIds.length === 0 ? (
                <div className="p-6 border border-[#2d2623] bg-[#151219] text-center">
                  <p className="font-display text-sm text-[#e5d8c5]">No Defeated Foes Recorded Yet</p>
                  <p className="font-terminal text-xs text-[#9c8e7b] mt-1">
                    Venture into the realm and vanquish enemies to inscribe their ASCII portraits, stats, and folklore here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,225px)_1fr] md:grid-cols-[minmax(0,255px)_1fr] gap-3.5 sm:gap-4 items-start">
                  {/* Left Roster List */}
                  <div className="space-y-1.5 sm:max-h-[430px] sm:overflow-y-auto sm:pr-1 overscroll-contain">
                    {filteredEnemyIds.map((id) => {
                      const entry = BESTIARY_ENTRIES[id];
                      const count = progress.defeatedCounts[id] ?? 0;
                      const unlocked = count > 0;
                      const selected = id === activeEnemyId;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedEnemyId(id)}
                          className="w-full text-left px-2.5 py-2 border transition-colors flex items-center justify-between gap-2 cursor-pointer"
                          style={{
                            backgroundColor: selected
                              ? 'rgba(34, 27, 36, 0.96)'
                              : unlocked
                                ? 'rgba(18, 15, 22, 0.86)'
                                : 'rgba(14, 12, 17, 0.62)',
                            borderColor: selected
                              ? unlocked
                                ? entry.accentHex
                                : '#c84b44'
                              : unlocked
                                ? '#38302b'
                                : '#241f1d',
                          }}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="inline-block w-2 h-2 shrink-0"
                                style={{ backgroundColor: unlocked ? entry.accentHex : '#4b4340' }}
                              />
                              <span
                                className="text-xs font-semibold truncate"
                                style={{ color: unlocked ? '#f6eee0' : '#857869' }}
                              >
                                {unlocked ? entry.name : '??? · Uncharted'}
                              </span>
                            </div>
                            <div className="text-[10px] font-terminal text-[#958774] truncate mt-0.5">
                              {entry.categoryLabel} · Rank {entry.threatRank}
                            </div>
                          </div>
                          <span
                            className="font-terminal text-[10px] tabular-nums shrink-0 px-1.5 py-0.5 border"
                            style={{
                              borderColor: unlocked ? '#3b7a6b' : '#2c2522',
                              color: unlocked ? '#5eead4' : '#6f6458',
                              backgroundColor: '#0d0b10',
                            }}
                          >
                            {unlocked ? `×${count}` : 'SEALED'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Specimen Dossier */}
                  <div className="min-w-0 border border-[#3a312b] bg-[#151219] p-3 sm:p-4 space-y-3.5 sm:sticky sm:top-0">
                    <div className="flex flex-col md:flex-row gap-3.5 items-start">
                      <AsciiSpecimenPortrait
                        id={activeEnemy.id}
                        unlocked={activeEnemyUnlocked}
                        accentHex={activeEnemy.accentHex}
                      />

                      <div className="min-w-0 flex-1 space-y-2.5 w-full">
                        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#2a2320] pb-2">
                          <div className="min-w-0">
                            <h3
                              className="font-display text-base sm:text-lg font-bold tracking-wide"
                              style={{ color: activeEnemyUnlocked ? activeEnemy.accentHex : '#a89a86' }}
                            >
                              {activeEnemyUnlocked ? activeEnemy.name : 'Uncharted Spirit'}
                            </h3>
                            <p className="font-terminal text-[11px] text-[#9c8e7b] mt-0.5">
                              {activeEnemyUnlocked
                                ? `${activeEnemy.japaneseTitle} · ${activeEnemy.categoryLabel}`
                                : `${activeEnemy.categoryLabel} · Threat Rank ${activeEnemy.threatRank}`}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 font-terminal text-[10px]">
                            <span className="px-2 py-0.5 border border-[#4a3e36] bg-[#0e0c11] text-[#f5d27a]">
                              RANK {activeEnemy.threatRank}
                            </span>
                            <span
                              className="px-2 py-0.5 border bg-[#0e0c11] tabular-nums"
                              style={{
                                borderColor: activeEnemyUnlocked ? '#3b7a6b' : '#3a312b',
                                color: activeEnemyUnlocked ? '#5eead4' : '#857869',
                              }}
                            >
                              {activeEnemyUnlocked ? `SLAIN ×${activeEnemySlain}` : 'UNDEFEATED'}
                            </span>
                          </div>
                        </div>

                        {activeEnemyUnlocked ? (
                          <>
                            {/* Stat Bars */}
                            <div className="grid grid-cols-3 gap-2 font-terminal text-[10px] tabular-nums">
                              <div className="p-2 border border-[#2a2320] bg-[#0f0d13]">
                                <div className="text-[#8e806f]">VITALITY</div>
                                <div className="text-xs font-bold text-[#f43f5e] mt-0.5">
                                  {activeEnemy.hp} HP
                                </div>
                              </div>
                              <div className="p-2 border border-[#2a2320] bg-[#0f0d13]">
                                <div className="text-[#8e806f]">STRIKE</div>
                                <div className="text-xs font-bold text-[#fb923c] mt-0.5">
                                  {activeEnemy.damage} DMG
                                </div>
                              </div>
                              <div className="p-2 border border-[#2a2320] bg-[#0f0d13]">
                                <div className="text-[#8e806f]">AGILITY</div>
                                <div className="text-xs font-bold text-[#5eead4] mt-0.5">
                                  {activeEnemy.speed.toFixed(1)} m/s
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-x-4 gap-y-1 font-terminal text-[10px] text-[#b4a693]">
                              <span>
                                <strong className="text-[#e5d8c5]">Behavior:</strong> {activeEnemy.policyLabel}
                              </span>
                              <span>
                                <strong className="text-[#e5d8c5]">Bounty:</strong> {activeEnemy.xp} XP ·{' '}
                                {activeEnemy.score} pts
                              </span>
                            </div>

                            <div className="font-terminal text-[10px] text-[#a89a86]">
                              <strong className="text-[#e5d8c5]">Habitat:</strong> {activeEnemy.habitat}
                            </div>
                          </>
                        ) : (
                          <div className="p-3 border border-[#2c2522] bg-[#100e14] space-y-1.5">
                            <div className="font-terminal text-[11px] font-semibold text-[#e8b878]">
                              Entry Sealed — Vanquish to Uncover
                            </div>
                            <p className="text-xs text-[#a89a86] leading-relaxed">
                              {activeEnemy.unlockHint}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {activeEnemyUnlocked && (
                      <div className="space-y-2.5 border-t border-[#2a2320] pt-3">
                        <div>
                          <h4 className="font-terminal text-[10px] uppercase tracking-wider text-[#d9c8ae] mb-1">
                            Folklore Chronicle
                          </h4>
                          <p className="text-xs text-[#d6cab7] leading-relaxed">{activeEnemy.lore}</p>
                        </div>
                        <div className="p-2.5 border border-[#2f453e] bg-[#101917]">
                          <h4 className="font-terminal text-[10px] uppercase tracking-wider text-[#5eead4] mb-1">
                            Samurai Counter-Tactic
                          </h4>
                          <p className="text-xs text-[#c7ece4] leading-relaxed">{activeEnemy.tactic}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DISCOVERED BIOMES */}
          {tab === 'biomes' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pb-1">
              {BIOME_LORE_ENTRIES.map((biome) => {
                const discovered = progress.discoveredBiomes.includes(biome.id);
                return (
                  <div
                    key={biome.id}
                    className="border bg-[#151219] p-3 sm:p-3.5 flex flex-col gap-2.5 min-w-0"
                    style={{
                      borderColor: discovered ? biome.accentHex : '#2c2522',
                      opacity: discovered ? 1 : 0.78,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3
                          className="font-display text-sm sm:text-base font-bold tracking-wide truncate"
                          style={{ color: discovered ? biome.accentHex : '#8d8070' }}
                        >
                          {discovered ? biome.name : 'Uncharted Horizon'}
                        </h3>
                        <p className="font-terminal text-[10px] text-[#9c8e7b] truncate">
                          {discovered ? `${biome.japaneseName} · ${biome.climate}` : 'Region shrouded in mist'}
                        </p>
                      </div>
                      <span
                        className="font-terminal text-[10px] px-2 py-0.5 border shrink-0"
                        style={{
                          borderColor: discovered ? '#3b7a6b' : '#332b27',
                          color: discovered ? '#5eead4' : '#857869',
                          backgroundColor: '#0e0c11',
                        }}
                      >
                        {discovered ? 'CHARTED' : 'UNDISCOVERED'}
                      </span>
                    </div>

                    {/* Handcrafted ASCII Landscape Panorama */}
                    <div className="border border-[#2a2320] bg-[#09080c] px-2 py-2 overflow-x-auto">
                      <pre
                        className="font-terminal text-[9.5px] sm:text-[10.5px] leading-[1.2] select-none m-0 text-center"
                        style={{ color: discovered ? biome.artColorHex : '#3a3342' }}
                      >
                        {discovered
                          ? biome.asciiArt.join('\n')
                          : [
                              '  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ ',
                              '   ...   ~  ~   ...    ~   ...   ~  ',
                              '     ~   [  UNCHARTED MIST  ]  ~    ',
                              '   ...    ~   ...   ~    ...    ~   ',
                              '  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ ',
                            ].join('\n')}
                      </pre>
                    </div>

                    {discovered ? (
                      <>
                        <p className="text-xs text-[#d6cab7] leading-relaxed">{biome.description}</p>
                        <div className="space-y-1 font-terminal text-[10px] text-[#a89a86] border-t border-[#26201e] pt-2">
                          <div>
                            <span className="text-[#f5d27a]">Hazards:</span> {biome.hazards}
                          </div>
                          <div>
                            <span className="text-[#5eead4]">Inhabitants:</span> {biome.inhabitants}
                          </div>
                          <div className="text-[#c8baa6] italic pt-0.5">
                            &ldquo;{biome.fieldNote}&rdquo;
                          </div>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs font-terminal text-[#9c8e7b] leading-relaxed">
                        Travel beyond Sakura Vale along the cardinal stone roads to discover this biome and record its ASCII panorama.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 3: SAMURAI LEGENDS */}
          {tab === 'legends' && (
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,230px)_1fr] md:grid-cols-[minmax(0,260px)_1fr] gap-3.5 sm:gap-4 items-start pb-1">
              {/* Scroll Index */}
              <div className="space-y-1.5">
                {SAMURAI_LEGENDS.map((legend) => {
                  const unlocked = legend.isUnlocked(legendCtx);
                  const selected = legend.id === activeLegend.id;
                  return (
                    <button
                      key={legend.id}
                      type="button"
                      onClick={() => setSelectedLegendId(legend.id)}
                      className="w-full text-left px-2.5 py-2 border transition-colors flex items-center justify-between gap-2 cursor-pointer"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(34, 27, 36, 0.96)'
                          : unlocked
                            ? 'rgba(18, 15, 22, 0.86)'
                            : 'rgba(14, 12, 17, 0.62)',
                        borderColor: selected
                          ? unlocked
                            ? legend.accentHex
                            : '#c84b44'
                          : unlocked
                            ? '#38302b'
                            : '#241f1d',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-terminal text-[10px] text-[#9c8e7b]">
                          {legend.chapter}
                        </div>
                        <div
                          className="text-xs font-semibold truncate mt-0.5"
                          style={{ color: unlocked ? '#f6eee0' : '#857869' }}
                        >
                          {unlocked ? legend.title : 'Sealed Samurai Scroll'}
                        </div>
                      </div>
                      <span
                        className="font-terminal text-[10px] px-1.5 py-0.5 border shrink-0"
                        style={{
                          borderColor: unlocked ? '#4a3e36' : '#2c2522',
                          color: unlocked ? legend.accentHex : '#6f6458',
                          backgroundColor: '#0d0b10',
                        }}
                      >
                        {unlocked ? 'OPEN' : 'SEAL'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Scroll Reader Parchment */}
              <div className="min-w-0 border border-[#3a312b] bg-[#151219] p-3.5 sm:p-5 space-y-4 sm:sticky sm:top-0">
                <div className="border-b border-[#2a2320] pb-3 flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="font-terminal text-[10px] uppercase tracking-widest"
                      style={{ color: activeLegendUnlocked ? activeLegend.accentHex : '#8e806f' }}
                    >
                      {activeLegend.chapter}
                    </div>
                    <h3 className="font-display text-base sm:text-xl font-bold text-[#f6eee0] mt-0.5">
                      {activeLegendUnlocked ? activeLegend.title : 'Sealed Samurai Scroll'}
                    </h3>
                    <p className="font-terminal text-[11px] text-[#a89a86] mt-0.5">
                      {activeLegendUnlocked
                        ? activeLegend.subtitle
                        : 'Complete the trial below to break the wax seal'}
                    </p>
                  </div>
                </div>

                {/* ASCII Emblem Header */}
                <div className="border border-[#2a2320] bg-[#09080c] px-3 py-3 overflow-x-auto">
                  <pre
                    className="font-terminal text-[10px] sm:text-xs leading-[1.25] select-none m-0 text-center"
                    style={{ color: activeLegendUnlocked ? activeLegend.accentHex : '#574d5e' }}
                  >
                    {activeLegendUnlocked
                      ? activeLegend.asciiEmblem.join('\n')
                      : [
                          '         .-----------.         ',
                          '        |   [ X X ]   |        ',
                          '        |  WAX  SEAL  |        ',
                          '         `-----------`         ',
                        ].join('\n')}
                  </pre>
                </div>

                {activeLegendUnlocked ? (
                  <div className="space-y-3 text-xs sm:text-[13px] text-[#ded3c0] leading-relaxed">
                    {activeLegend.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                ) : (
                  <div className="p-3.5 border border-[#3b2f26] bg-[#110e14] space-y-1">
                    <div className="font-terminal text-[11px] font-semibold text-[#f5d27a]">
                      Unseal Requirement
                    </div>
                    <p className="text-xs text-[#b8aa96]">{activeLegend.unlockRequirementText}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
