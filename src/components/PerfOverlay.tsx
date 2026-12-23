import React, { useEffect, useState } from 'react';
import { PerfMetricsSnapshot } from '../engine/types';

interface PerfOverlayProps {
  visible: boolean;
  getMetrics: () => PerfMetricsSnapshot | null;
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({ visible, getMetrics }) => {
  const [metrics, setMetrics] = useState<PerfMetricsSnapshot | null>(null);

  useEffect(() => {
    if (!visible) return;
    setMetrics(getMetrics());
    const id = window.setInterval(() => {
      setMetrics(getMetrics());
    }, 220);
    return () => window.clearInterval(id);
  }, [visible, getMetrics]);

  if (!visible || !metrics) return null;

  const totalDecals = metrics.groundDecals + metrics.wallDecals + metrics.burstRings;
  const frameWarn = metrics.frameMs > 24;
  const frameCrit = metrics.frameMs > 40;
  const fpsColor = frameCrit ? '#f87171' : frameWarn ? '#fbbf24' : '#5eead4';

  return (
    <div
      data-testid="perf-overlay"
      className="fixed bottom-14 right-3 z-30 pointer-events-none select-none border border-[#4a3d34] px-3 py-2 font-terminal text-[10px] leading-snug tabular-nums text-[#e5d9c5] min-w-[205px]"
      style={{ backgroundColor: 'rgba(11, 10, 13, 0.88)' }}
    >
      <div className="flex items-center justify-between border-b border-[#3a3029] pb-1 mb-1">
        <span className="font-bold tracking-wider text-[#d6b26f]">PERF [F3]</span>
        <span className="text-[#9e907d]">
          {metrics.viewMode === 'isometric' ? '2.5D ISO' : '1P 3D'}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
        <span className="text-[#9e907d]">FPS</span>
        <span className="text-right font-bold" style={{ color: fpsColor }}>
          {metrics.fps}
        </span>

        <span className="text-[#9e907d]">FRAME</span>
        <span className="text-right" style={{ color: fpsColor }}>
          {metrics.frameMs.toFixed(1)} ms
        </span>

        <span className="text-[#9e907d]">SIM / REND</span>
        <span className="text-right text-[#cbd5e1]">
          {metrics.simMs.toFixed(2)} / {metrics.renderMs.toFixed(1)} ms
        </span>

        <span className="text-[#9e907d]">ENTITIES</span>
        <span className="text-right text-[#cbd5e1]">
          {metrics.enemies}e · {metrics.crocodiles}c · {metrics.wildlife}w
        </span>

        <span className="text-[#9e907d]">PARTICLES</span>
        <span className="text-right text-[#cbd5e1]">
          {metrics.particles}/{metrics.maxParticles}
        </span>

        <span className="text-[#9e907d]">PROJ / RIP</span>
        <span className="text-right text-[#cbd5e1]">
          {metrics.projectiles}/{metrics.maxProjectiles} · {metrics.ripples}
        </span>

        <span className="text-[#9e907d]">DECAL / BUSH</span>
        <span className="text-right text-[#cbd5e1]">
          {totalDecals} · {metrics.bushDisturbances}
        </span>

        <span className="text-[#9e907d]">CHUNKS</span>
        <span className="text-right text-[#cbd5e1]">{metrics.loadedChunks}</span>

        <span className="text-[#9e907d]">JS HEAP</span>
        <span className="text-right text-[#cbd5e1]">
          {metrics.heapUsedMb !== null
            ? metrics.heapTotalMb !== null
              ? `${metrics.heapUsedMb.toFixed(1)}/${metrics.heapTotalMb.toFixed(0)} MB`
              : `${metrics.heapUsedMb.toFixed(1)} MB`
            : 'n/a'}
        </span>
      </div>
    </div>
  );
};
