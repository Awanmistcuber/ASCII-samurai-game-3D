import React, { useMemo } from 'react';
import { formatRunDuration } from '../engine/combat';
import { sampleEnemySpriteCell } from '../engine/enemySprites3d';
import { REALM_ORDER } from '../engine/realms';
import { DefeatCause, EnemyArchetype, RunOutcomeSnapshot } from '../engine/types';

interface GameOverModalProps {
  outcome: RunOutcomeSnapshot;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
  onContinuePlaying?: () => void;
  onRespawnAtCheckpoint?: () => void;
}

const EnemyAsciiPortrait: React.FC<{ archetype: EnemyArchetype }> = ({ archetype }) => {
  const rows = useMemo(() => {
    const gridW = 14;
    const gridH = 11;
    const out: Array<Array<{ ch: string; color: string }>> = [];
    for (let r = 0; r < gridH; r++) {
      const row: Array<{ ch: string; color: string }> = [];
      const v = (r + 0.5) / gridH;
      for (let c = 0; c < gridW; c++) {
        const u = (c + 0.5) / gridW;
        const cell = sampleEnemySpriteCell(archetype, u, v, 0.8);
        if (cell.hit) {
          row.push({
            ch: String.fromCharCode(cell.ch),
            color: `rgb(${Math.round(cell.fr)}, ${Math.round(cell.fg)}, ${Math.round(cell.fb)})`,
          });
        } else {
          row.push({ ch: ' ', color: 'transparent' });
        }
      }
      out.push(row);
    }
    return out;
  }, [archetype]);

  return (
    <div
      aria-hidden="true"
      className="w-16 h-16 shrink-0 border border-[#523432] bg-[#0c0a0e] flex flex-col items-center justify-center overflow-hidden select-none font-terminal leading-[5.5px] text-[5.5px] tracking-tighter"
    >
      {rows.map((line, rIdx) => (
        <div key={rIdx} className="whitespace-pre">
          {line.map((cell, cIdx) => (
            <span key={cIdx} style={{ color: cell.color }}>
              {cell.ch}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
};

const DefeatEmblem: React.FC<{ cause: DefeatCause }> = ({ cause }) => {
  if (cause.archetype) {
    return <EnemyAsciiPortrait archetype={cause.archetype} />;
  }

  const isCroc = cause.name.toLowerCase().includes('crocodile');
  const isLava = cause.name.toLowerCase().includes('lava');
  const isAbyss =
    cause.name.toLowerCase().includes('canyon') ||
    cause.name.toLowerCase().includes('abyss');

  return (
    <div
      aria-hidden="true"
      className="w-16 h-16 shrink-0 border border-[#523432] bg-[#0c0a0e] flex items-center justify-center"
    >
      {isCroc ? (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M6 14 L18 10 L34 15 L29 19 L25 16 L21 19 L17 16 L13 19 L6 14 Z"
            fill="#6ee7b7"
            fillOpacity="0.22"
            stroke="#5eead4"
            strokeWidth="1.6"
          />
          <path
            d="M6 27 L18 30 L34 25 L29 22 L25 25 L21 22 L17 25 L13 22 L6 27 Z"
            fill="#ef6b64"
            fillOpacity="0.22"
            stroke="#ef6b64"
            strokeWidth="1.6"
          />
          <circle cx="14" cy="13" r="1.5" fill="#fde047" />
        </svg>
      ) : isAbyss ? (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M4 10 L14 11 L17 34 L4 34 Z"
            fill="#c2410c"
            fillOpacity="0.45"
            stroke="#fb923c"
            strokeWidth="1.5"
          />
          <path
            d="M36 10 L26 11 L23 34 L36 34 Z"
            fill="#9a3412"
            fillOpacity="0.45"
            stroke="#f97316"
            strokeWidth="1.5"
          />
          <path d="M12 13 L28 13" stroke="#ef4444" strokeWidth="1.8" strokeDasharray="3 2" />
          <path d="M17 33 Q20 30 23 33" stroke="#2dd4bf" strokeWidth="1.8" />
          <path d="M20 17 L20 27 M17 24 L20 27 L23 24" stroke="#fde047" strokeWidth="1.6" />
        </svg>
      ) : isLava ? (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M20 7 C25 14 31 18 29 27 C27 32 23 34 20 34 C14 34 10 29 11 22 C12 17 16 14 20 7 Z"
            fill="#f97316"
            fillOpacity="0.28"
            stroke="#fb923c"
            strokeWidth="1.8"
          />
          <path
            d="M20 17 C23 21 24 24 23 28 C22 30 21 31 20 31 C17 31 16 28 17 24 C17.5 21 19 19 20 17 Z"
            fill="#fde047"
            fillOpacity="0.65"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path d="M10 30 L30 10 M10 10 L30 30" stroke="#ef6b64" strokeWidth="2.2" />
          <circle cx="20" cy="20" r="6" stroke="#c84b44" strokeWidth="1.5" />
        </svg>
      )}
    </div>
  );
};

export const GameOverModal: React.FC<GameOverModalProps> = ({
  outcome,
  onPlayAgain,
  onReturnToTitle,
  onContinuePlaying,
  onRespawnAtCheckpoint,
}) => {
  const isNewBest = outcome.score > 0 && outcome.score >= outcome.bestScore;
  const defeatCause = outcome.defeatCause;
  const isCanyonOutcome =
    outcome.realmName.toLowerCase().includes('canyon') ||
    outcome.realmName.toLowerCase().includes('sanctuary');
  const causeCategory =
    defeatCause?.kind === 'enemy'
      ? 'DEFEATED BY · FOE'
      : defeatCause?.kind === 'hazard'
        ? 'DEFEATED BY · HAZARD'
        : 'DEFEATED BY · REALM PERIL';

  const shrineSegments = Math.max(1, outcome.totalShrines);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-inset-modal"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-label={outcome.victory ? 'Realm Purified Victory' : 'Samurai Fallen'}
    >
      <div className="w-full max-w-[500px] border border-[#4a3e36] bg-[#131116] text-[#ece4d6] shadow-2xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Banner: Realm & Outcome Heading (Pinned) */}
        <div className="shrink-0 px-4 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3 border-b border-[#2a2320]">
          <div className="flex items-center justify-between gap-2 text-[11px] font-terminal tracking-widest text-[#b5a794] mb-1">
            <span>
              {outcome.victory
                ? 'CELESTIAL CAMPAIGN COMPLETE'
                : `MAP ${outcome.realmIndex}/${REALM_ORDER.length} · ${outcome.realmName.toUpperCase()}`}
            </span>
            <span className="text-[#8e8170] truncate max-w-[175px]">
              {outcome.biomeName}
            </span>
          </div>

          <h2
            className="font-display text-2xl sm:text-3xl font-bold tracking-wide leading-tight"
            style={{ color: outcome.victory ? '#5eead4' : '#ef6b64' }}
          >
            {outcome.victory ? 'REALM PURIFIED' : 'BLADE SHATTERED'}
          </h2>
          <p className="text-xs text-[#b8aa96] mt-1 leading-snug">
            {outcome.victory
              ? 'Your katana shattered the final curse and brought enduring balance to the realms.'
              : 'Your journey ended on the field of battle. Review the chronicle below and strike anew.'}
          </p>
        </div>

        {/* Scrollable Middle Panel: Defeat Cause Attribution + Final Stats */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y px-4 py-3 sm:px-6 sm:py-4"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <section
            aria-label="Final Stats"
            className="border border-[#382f2b] bg-[#17141b] p-3 sm:p-4"
          >
            <div className="flex items-center justify-between border-b border-[#2b2421] pb-2 mb-3">
              <h3 className="text-[11px] font-terminal font-bold tracking-[0.2em] text-[#e5c896]">
                FINAL STATS
              </h3>
              <div className="flex items-center gap-2 font-terminal text-[10px]">
                <span className="text-[#b5a794]">LV.{outcome.level} SAMURAI</span>
                {isNewBest && (
                  <span className="px-1.5 py-0.5 bg-[#312617] border border-[#b68d40] text-[#fde047] font-bold">
                    NEW BEST
                  </span>
                )}
              </div>
            </div>

            {/* Cause of Defeat Visual Banner */}
            {!outcome.victory && defeatCause && (
              <div
                className="flex items-center gap-3 p-2.5 sm:p-3 mb-3 border border-[#5b2c2a]"
                style={{ backgroundColor: 'rgba(34, 15, 18, 0.85)' }}
              >
                <DefeatEmblem cause={defeatCause} />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-terminal tracking-wider text-[#f49088]">
                    {causeCategory}
                  </div>
                  <div className="font-display text-base sm:text-lg font-bold text-[#fff3ea] leading-tight mt-0.5 truncate">
                    {defeatCause.name}
                  </div>
                  <div className="text-[11px] font-terminal text-[#c9b4a8] mt-0.5 truncate">
                    {defeatCause.detail} · {outcome.biomeName}
                  </div>
                </div>
              </div>
            )}

            {/* Core Final Run Metrics Grid */}
            <div className="grid grid-cols-2 gap-2">
              {/* Total Kills */}
              <div className="p-2.5 bg-[#110f14] border border-[#2d2623]">
                <div className="text-[10px] font-terminal tracking-wider text-[#9c8e7b]">
                  TOTAL KILLS
                </div>
                <div className="text-lg sm:text-xl font-terminal font-bold tabular-nums text-[#f7efe2] mt-0.5">
                  {outcome.enemiesDefeated.toLocaleString()}
                </div>
                <div className="text-[10px] font-terminal text-[#8e8170] mt-0.5 tabular-nums">
                  {outcome.reactionsTriggered} Elemental Reactions
                </div>
              </div>

              {/* Run Duration */}
              <div className="p-2.5 bg-[#110f14] border border-[#2d2623]">
                <div className="text-[10px] font-terminal tracking-wider text-[#9c8e7b]">
                  RUN DURATION
                </div>
                <div className="text-lg sm:text-xl font-terminal font-bold tabular-nums text-[#93c5fd] mt-0.5">
                  {formatRunDuration(outcome.playTime)}
                </div>
                <div className="text-[10px] font-terminal text-[#8e8170] mt-0.5 tabular-nums">
                  Level {outcome.level} Reached
                </div>
              </div>

              {/* Score & Personal Best */}
              <div className="p-2.5 bg-[#110f14] border border-[#2d2623]">
                <div className="text-[10px] font-terminal tracking-wider text-[#9c8e7b]">
                  FINAL SCORE
                </div>
                <div className="text-base sm:text-lg font-terminal font-bold tabular-nums text-[#f7efe2] mt-0.5">
                  {outcome.score.toLocaleString()}
                </div>
                <div className="text-[10px] font-terminal text-[#8e8170] mt-0.5 tabular-nums">
                  Best {outcome.bestScore.toLocaleString()}
                </div>
              </div>

              {/* Shrines / Checkpoints Visual Bar */}
              <div className="p-2.5 bg-[#110f14] border border-[#2d2623]">
                <div className="flex items-center justify-between text-[10px] font-terminal tracking-wider text-[#9c8e7b]">
                  <span>{isCanyonOutcome ? 'CHECKPOINTS' : 'SHRINES'}</span>
                  <span className="text-[#e8b878] font-bold tabular-nums">
                    {outcome.shrinesAttuned}/{outcome.totalShrines}
                  </span>
                </div>
                <div className="flex items-center gap-1 mt-2 mb-1.5" aria-hidden="true">
                  {Array.from({ length: shrineSegments }).map((_, idx) => {
                    const lit = idx < outcome.shrinesAttuned;
                    return (
                      <div
                        key={idx}
                        className="h-2 flex-1 border"
                        style={{
                          backgroundColor: lit ? '#e8b878' : '#1c1820',
                          borderColor: lit ? '#f5d27a' : '#322a26',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="text-[10px] font-terminal text-[#8e8170]">
                  {outcome.shrinesAttuned >= outcome.totalShrines
                    ? isCanyonOutcome
                      ? 'All Checkpoints Reached'
                      : 'All Torii Restored'
                    : `${outcome.totalShrines - outcome.shrinesAttuned} Remaining`}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Pinned Action Buttons Footer (always visible above fold, even on 540px height) */}
        <div className="shrink-0 px-4 py-3 sm:px-6 sm:py-4 border-t border-[#2a2320] bg-[#131116] grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
          {outcome.victory && onContinuePlaying && (
            <button
              type="button"
              data-continue-playing="true"
              onClick={onContinuePlaying}
              className="min-[360px]:col-span-2 w-full min-h-[44px] min-w-0 px-5 py-2.5 bg-[#0d9488] hover:bg-[#14b8a6] text-[#f0fdfa] font-semibold text-sm leading-snug text-center rounded-sm cursor-pointer whitespace-normal break-words"
            >
              Continue Playing
            </button>
          )}
          {!outcome.victory && outcome.canRespawnAtCheckpoint && onRespawnAtCheckpoint && (
            <button
              type="button"
              data-respawn-checkpoint="true"
              onClick={onRespawnAtCheckpoint}
              className="min-[360px]:col-span-2 w-full min-h-[44px] min-w-0 px-5 py-2.5 bg-[#ea580c] hover:bg-[#f97316] text-[#fff8ef] font-semibold text-sm leading-snug text-center rounded-sm cursor-pointer whitespace-normal break-words"
            >
              Respawn{outcome.activeCheckpointName ? ` · ${outcome.activeCheckpointName}` : ' at Checkpoint'}
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full min-h-[44px] min-w-0 px-4 py-2.5 bg-[#c84b44] hover:bg-[#dc5850] border border-transparent text-[#fff8ef] font-semibold text-sm text-center rounded-sm cursor-pointer whitespace-nowrap"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full min-h-[44px] min-w-0 px-4 py-2.5 bg-[#1b171d] hover:bg-[#27222a] border border-[#453a34] text-[#dbd0be] font-medium text-sm text-center rounded-sm cursor-pointer whitespace-nowrap"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
