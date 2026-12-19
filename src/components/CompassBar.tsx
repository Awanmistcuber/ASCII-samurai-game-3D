import React from 'react';
import { CompassMarker } from '../engine/navigation';
import { TargetMarkerSnapshot } from '../engine/progression';

interface CompassBarProps {
  degrees: number;
  cardinal: string;
  shrineBearings: CompassMarker[];
  nearestTarget?: TargetMarkerSnapshot | null;
  compact?: boolean;
}

const VISIBLE_SPAN_DEG = 144; // +/- 72 deg visible across the compass tape
const HALF_SPAN_DEG = VISIBLE_SPAN_DEG / 2;

interface TickSpec {
  deg: number;
  label: string | null;
  major: boolean;
  isNorth: boolean;
}

const COMPASS_TICKS: TickSpec[] = Array.from({ length: 24 }, (_, i) => {
  const deg = i * 15;
  const labelMap: Record<number, string> = {
    0: 'N',
    45: 'NE',
    90: 'E',
    135: 'SE',
    180: 'S',
    225: 'SW',
    270: 'W',
    315: 'NW',
  };
  const label = labelMap[deg] ?? null;
  const major = deg % 90 === 0;
  return { deg, label, major, isNorth: deg === 0 };
});

function shortestSignedDeg(targetDeg: number, headingDeg: number): number {
  let diff = ((targetDeg - headingDeg + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return diff;
}

export const CompassBar: React.FC<CompassBarProps> = ({
  degrees,
  cardinal,
  shrineBearings,
  nearestTarget = null,
  compact = false,
}) => {
  const paddedDeg = String(((Math.round(degrees) % 360) + 360) % 360).padStart(3, '0');

  // Partition shrine bearings into visible on-tape markers and closest off-screen edge hints
  const onTapeShrines: Array<CompassMarker & { pct: number }> = [];
  let leftEdgeHint: CompassMarker | null = null;
  let rightEdgeHint: CompassMarker | null = null;

  for (let i = 0; i < shrineBearings.length; i++) {
    const m = shrineBearings[i];
    const relDeg = (m.relativeAngle * 180) / Math.PI;
    if (Math.abs(relDeg) <= HALF_SPAN_DEG - 4) {
      const pct = 50 + (relDeg / HALF_SPAN_DEG) * 50;
      onTapeShrines.push({ ...m, pct });
    } else if (!m.attuned) {
      if (relDeg < 0) {
        if (!leftEdgeHint || m.dist < leftEdgeHint.dist) leftEdgeHint = m;
      } else {
        if (!rightEdgeHint || m.dist < rightEdgeHint.dist) rightEdgeHint = m;
      }
    }
  }

  let targetOnTapePct: number | null = null;
  let targetEdge: 'left' | 'right' | null = null;
  if (nearestTarget) {
    const targetRelDeg = (nearestTarget.relativeAngle * 180) / Math.PI;
    if (Math.abs(targetRelDeg) <= HALF_SPAN_DEG - 4) {
      targetOnTapePct = 50 + (targetRelDeg / HALF_SPAN_DEG) * 50;
    } else {
      targetEdge = targetRelDeg < 0 ? 'left' : 'right';
    }
  }

  return (
    <div
      className="flex flex-col items-center select-none pointer-events-none"
      aria-label={`Compass heading ${cardinal} ${paddedDeg} degrees`}
    >
      {/* Horizon Compass Tape */}
      <div
        className={`relative border border-[#3d332d] overflow-hidden ${
          compact
            ? 'w-[148px] sm:w-[208px] lg:w-[264px] h-[28px] sm:h-[32px]'
            : 'w-[216px] sm:w-[260px] lg:w-[292px] h-[34px]'
        }`}
        style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
      >
        {/* Subtle top-edge horizon rule */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-[1px] bg-[#5a4b41] opacity-60"
        />

        {/* Inner scrolling compass track (keeps left/right gutters clear for off-screen hints) */}
        <div className="absolute inset-y-0 left-5 right-5 overflow-hidden">
          {/* Rotating cardinal & degree ticks */}
          {COMPASS_TICKS.map((tick) => {
            const diff = shortestSignedDeg(tick.deg, degrees);
            if (Math.abs(diff) > HALF_SPAN_DEG + 4) return null;
            const pct = 50 + (diff / HALF_SPAN_DEG) * 50;
            return (
              <div
                key={tick.deg}
                className="absolute top-0 bottom-0 flex flex-col items-center -translate-x-1/2"
                style={{ left: `${pct.toFixed(2)}%` }}
              >
                <div
                  className={
                    tick.major
                      ? 'w-[1.5px] h-2 bg-[#c7b8a3]'
                      : tick.label
                        ? 'w-[1px] h-1.5 bg-[#7a6d60]'
                        : 'w-[1px] h-1 bg-[#4b423b]'
                  }
                  style={tick.isNorth ? { backgroundColor: '#e0584f' } : undefined}
                />
                {tick.label && (
                  <span
                    className={
                      tick.major
                        ? 'font-terminal text-[11px] font-bold leading-none mt-1 hud-stroke'
                        : 'font-terminal text-[10px] font-medium leading-none mt-1 text-[#9e907d]'
                    }
                    style={
                      tick.isNorth
                        ? { color: '#f0645a' }
                        : tick.major
                          ? { color: '#f5ece0' }
                          : undefined
                    }
                  >
                    {tick.label}
                  </span>
                )}
              </div>
            );
          })}

          {/* Shrine, Sacred Tree Shrine & Secret Cave markers along the horizon */}
          {onTapeShrines.map((marker) => {
            const isCave = marker.id === 999;
            const isSacredTree = marker.id >= 901 && marker.id <= 909;
            return (
              <div
                key={marker.id}
                className="absolute bottom-[2px] -translate-x-1/2 flex items-center gap-0.5 font-terminal text-[9px] font-bold leading-none px-1"
                style={{
                  left: `${marker.pct.toFixed(2)}%`,
                  color: isCave
                    ? '#6ee7b7'
                    : isSacredTree
                      ? '#fde047'
                      : marker.attuned
                        ? '#5eead4'
                        : '#fda4af',
                  backgroundColor: isCave
                    ? 'rgba(6, 46, 32, 0.92)'
                    : isSacredTree
                      ? 'rgba(18, 42, 24, 0.94)'
                      : 'rgba(13, 11, 15, 0.88)',
                }}
              >
                <span
                  style={{
                    color: isCave
                      ? '#34d399'
                      : isSacredTree
                        ? '#4ade80'
                        : marker.attuned
                          ? '#5eead4'
                          : '#f43f5e',
                  }}
                >
                  {isCave ? 'C' : isSacredTree ? '♣' : marker.attuned ? 'T' : '!'}
                </span>
                <span className="tabular-nums text-[8px] opacity-85">{marker.dist}m</span>
              </div>
            );
          })}

          {/* Highlighted Nearest Objective Target Diamond */}
          {nearestTarget && targetOnTapePct !== null && (
            <div
              data-testid="compass-target-marker"
              className="absolute top-[2px] -translate-x-1/2 flex items-center gap-0.5 px-1 font-terminal text-[9px] font-bold leading-none border border-[#fde047]/70"
              style={{
                left: `${targetOnTapePct.toFixed(2)}%`,
                color: '#fef08a',
                backgroundColor: 'rgba(26, 20, 8, 0.94)',
              }}
            >
              <span style={{ color: '#facc15' }}>◆</span>
              <span className="tabular-nums text-[8px]">{nearestTarget.dist}m</span>
            </div>
          )}
        </div>

        {/* Off-screen target / shrine directional edge hints in dedicated side gutters */}
        {(targetEdge === 'left' || leftEdgeHint) && (
          <div
            className="absolute left-0.5 top-1/2 -translate-y-1/2 w-4 text-center font-terminal text-[9px] font-bold leading-none"
            style={{ color: targetEdge === 'left' ? '#facc15' : '#fb7185' }}
          >
            {targetEdge === 'left' ? '‹◆' : '<!'}
          </div>
        )}
        {(targetEdge === 'right' || rightEdgeHint) && (
          <div
            className="absolute right-0.5 top-1/2 -translate-y-1/2 w-4 text-center font-terminal text-[9px] font-bold leading-none"
            style={{ color: targetEdge === 'right' ? '#facc15' : '#fb7185' }}
          >
            {targetEdge === 'right' ? '◆›' : '!>'}
          </div>
        )}

        {/* Fixed Center Bearing Indicator */}
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-0 -translate-x-1/2 flex flex-col items-center"
        >
          <div
            className="w-0 h-0 border-l-[4px] border-r-[4px] border-t-[5px] border-l-transparent border-r-transparent"
            style={{ borderTopColor: '#e5c896' }}
          />
        </div>
      </div>

      {/* Numeric Heading Readout Strip */}
      <div
        className="px-2.5 py-0.5 border-x border-b border-[#3d332d] font-terminal text-[10px] font-semibold tracking-wider tabular-nums text-[#e5c896] leading-tight"
        style={{ backgroundColor: 'rgba(13, 11, 15, 0.88)' }}
      >
        <span className={cardinal === 'N' ? 'text-[#f0645a] font-bold' : 'text-[#f5ece0] font-bold'}>
          {cardinal}
        </span>
        <span className="text-[#6d6054] mx-1.5">·</span>
        <span>{paddedDeg}°</span>
      </div>
    </div>
  );
};
