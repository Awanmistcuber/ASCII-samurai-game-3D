import React from 'react';
import { RunOutcomeSnapshot } from '../engine/types';

interface GameOverModalProps {
  outcome: RunOutcomeSnapshot;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
}

function formatTime(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  outcome,
  onPlayAgain,
  onReturnToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.85)' }}
      role="dialog"
      aria-modal="true"
      aria-label={outcome.victory ? 'Realm Purified Victory' : 'Samurai Fallen'}
    >
      <div className="w-full max-w-md border border-[#4a3e36] bg-[#131116] text-[#ece4d6] p-7 shadow-2xl">
        <div className="text-xs font-terminal tracking-widest text-[#b5a794] mb-1">
          {outcome.victory ? 'FIVE SHRINES RESTORED' : `FALLEN IN ${outcome.biomeName.toUpperCase()}`}
        </div>
        <h2
          className="font-display text-3xl font-bold tracking-wide mb-2"
          style={{ color: outcome.victory ? '#5eead4' : '#ef6b64' }}
        >
          {outcome.victory ? 'REALM PURIFIED' : 'BLADE SHATTERED'}
        </h2>
        <p className="text-sm text-[#c3b7a4] mb-6">
          {outcome.victory
            ? 'All five Torii Shrines shine anew across the realm. Your katana brought balance to the lands.'
            : 'The cursed forces of the caldera claimed the field. Rise again and chart a new path.'}
        </p>

        {/* Mastery / Progress Metrics */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          <div className="p-3 bg-[#19161c] border border-[#302926]">
            <div className="text-[11px] font-terminal text-[#9c8e7b]">SCORE / BEST</div>
            <div className="text-lg font-terminal font-bold tabular-nums text-[#f7efe2] mt-0.5">
              {outcome.score.toLocaleString()}
              <span className="text-xs font-normal text-[#9c8e7b]">
                {' '}
                / {outcome.bestScore.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="p-3 bg-[#19161c] border border-[#302926]">
            <div className="text-[11px] font-terminal text-[#9c8e7b]">SHRINES PURIFIED</div>
            <div className="text-lg font-terminal font-bold tabular-nums text-[#e8b878] mt-0.5">
              {outcome.shrinesAttuned} / {outcome.totalShrines}
            </div>
          </div>

          <div className="p-3 bg-[#19161c] border border-[#302926]">
            <div className="text-[11px] font-terminal text-[#9c8e7b]">FOES / REACTIONS</div>
            <div className="text-lg font-terminal font-bold tabular-nums text-[#f7efe2] mt-0.5">
              {outcome.enemiesDefeated}{' '}
              <span className="text-xs font-normal text-[#9c8e7b]">
                · {outcome.reactionsTriggered} Elem
              </span>
            </div>
          </div>

          <div className="p-3 bg-[#19161c] border border-[#302926]">
            <div className="text-[11px] font-terminal text-[#9c8e7b]">LEVEL / TIME</div>
            <div className="text-lg font-terminal font-bold tabular-nums text-[#f7efe2] mt-0.5">
              Lv.{outcome.level}{' '}
              <span className="text-xs font-normal text-[#9c8e7b]">
                · {formatTime(outcome.playTime)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 px-5 py-2.5 bg-[#c84b44] hover:bg-[#dc5850] text-[#fff8ef] font-semibold text-sm rounded-sm cursor-pointer whitespace-nowrap"
          >
            Play Again
          </button>
          <button
            type="button"
            onClick={onReturnToTitle}
            className="px-4 py-2.5 bg-[#1b171d] hover:bg-[#27222a] border border-[#453a34] text-[#dbd0be] font-medium text-sm rounded-sm cursor-pointer whitespace-nowrap"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
