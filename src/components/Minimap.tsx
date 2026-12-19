import React, { useEffect, useRef } from 'react';
import { MINIMAP_GRID_SIZE, MinimapSnapshot } from '../engine/navigation';
import { TargetMarkerSnapshot } from '../engine/progression';
import { TileType } from '../engine/types';

interface MinimapProps {
  minimap: MinimapSnapshot | null;
  playerX: number;
  playerY: number;
  nearestTarget?: TargetMarkerSnapshot | null;
  onToggleMap: () => void;
}

const CELL_PX = 6;
const CANVAS_PX = MINIMAP_GRID_SIZE * CELL_PX; // 23 * 6 = 138px
const FOV_HALF_RAD = 0.56; // Matches 1.12 rad (~64 deg) Wolfenstein 3D FOV

function getMinimapTileColor(tile: TileType): string {
  switch (tile) {
    case TileType.Grass:
      return '#1d3221';
    case TileType.TallGrass:
      return '#25402a';
    case TileType.Reed:
      return '#2b4b34';
    case TileType.AshGround:
      return '#2e282e';
    case TileType.LavaRift:
      return '#df502b';
    case TileType.StoneRoad:
      return '#6a6056';
    case TileType.StoneFloor:
      return '#7d7063';
    case TileType.Water:
      return '#215182';
    case TileType.Bridge:
      return '#b8824d';
    case TileType.ShrineWall:
      return '#d8c8b3';
    case TileType.RockWall:
      return '#615d6b';
    case TileType.Bamboo:
      return '#369f5c';
    case TileType.SakuraTree:
      return '#da7ea5';
    case TileType.ToriiPillar:
    case TileType.ToriiCore:
      return '#dc473d';
    case TileType.Lantern:
    case TileType.Brazier:
      return '#f5bf5e';
    case TileType.Chest:
      return '#facc15';
    case TileType.Portal:
      return '#a855f7';
    case TileType.RelicAltar:
      return '#fbbf24';
    case TileType.MonumentCore:
      return '#fde047';
    case TileType.MonumentWall:
      return '#f4ebd9';
    case TileType.MonumentArch:
      return '#f5c556';
    case TileType.MonumentFloor:
      return '#c4b49c';
    case TileType.SnowSlope:
      return '#e0f2fe';
    case TileType.TallPine:
      return '#15803d';
    case TileType.Waterfall:
      return '#38bdf8';
    case TileType.CanyonAbyss:
      return '#471d16';
    case TileType.RedRockSlope:
      return '#c85a32';
    case TileType.RedHoodoo:
      return '#fb923c';
    case TileType.CanyonCheckpoint:
      return '#facc15';
    case TileType.SaguaroCactus:
      return '#22c55e';
    case TileType.DesertFlora:
      return '#84cc16';
    case TileType.WildflowerMeadow:
      return '#ec4899';
    case TileType.EmeraldCanopyTree:
      return '#16a34a';
    case TileType.GiantWaterfall:
      return '#67e8f9';
    case TileType.SecretCave:
      return '#34d399';
    case TileType.ForestBush:
      return '#22c55e';
    case TileType.FujiTree:
      return '#14532d';
    default:
      return '#1d3221';
  }
}

export const Minimap: React.FC<MinimapProps> = ({
  minimap,
  playerX,
  playerY,
  nearestTarget = null,
  onToggleMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !minimap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = minimap.size;
    const cx = CANVAS_PX / 2;
    const cy = CANVAS_PX / 2;

    // 1. Base Edo ink ground
    ctx.fillStyle = '#100f14';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    // 2. Smoothly scrolled terrain tiles (player locked to exact center)
    const offsetX = (0.5 - minimap.subX) * CELL_PX;
    const offsetY = (0.5 - minimap.subY) * CELL_PX;
    const tiles = minimap.tiles;

    for (let row = 0; row < size; row++) {
      const py = row * CELL_PX + offsetY;
      const rowOff = row * size;
      for (let col = 0; col < size; col++) {
        const tile = tiles[rowOff + col] as TileType;
        const px = col * CELL_PX + offsetX;
        ctx.fillStyle = getMinimapTileColor(tile);
        ctx.fillRect(px, py, CELL_PX, CELL_PX);

        // Subtle roof/wall accent for Edo castle walls so corridors read unmistakably
        if (tile === TileType.ShrineWall) {
          ctx.fillStyle = '#a83c35';
          ctx.fillRect(px + 1, py + 1, CELL_PX - 2, 1.5);
        }
      }
    }

    // 3. Faint cardinal grid crosshairs
    ctx.strokeStyle = 'rgba(245, 236, 224, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, CANVAS_PX);
    ctx.moveTo(0, cy);
    ctx.lineTo(CANVAS_PX, cy);
    ctx.stroke();

    // 4. Live 64-degree player viewing cone (FOV)
    const coneRadius = 46;
    const coneGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, coneRadius);
    coneGrad.addColorStop(0, 'rgba(235, 206, 152, 0.34)');
    coneGrad.addColorStop(1, 'rgba(235, 206, 152, 0.02)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(
      cx,
      cy,
      coneRadius,
      minimap.playerAngle - FOV_HALF_RAD,
      minimap.playerAngle + FOV_HALF_RAD
    );
    ctx.closePath();
    ctx.fill();

    // Subtle cone edge lines
    ctx.strokeStyle = 'rgba(235, 206, 152, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(minimap.playerAngle - FOV_HALF_RAD) * coneRadius,
      cy + Math.sin(minimap.playerAngle - FOV_HALF_RAD) * coneRadius
    );
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(minimap.playerAngle + FOV_HALF_RAD) * coneRadius,
      cy + Math.sin(minimap.playerAngle + FOV_HALF_RAD) * coneRadius
    );
    ctx.stroke();

    // 5. Nearby entity blips (Shrines & Enemies)
    for (let i = 0; i < minimap.blips.length; i++) {
      const b = minimap.blips[i];
      const bx = cx + b.dx * CELL_PX;
      const by = cy + b.dy * CELL_PX;
      if (bx < 2 || bx > CANVAS_PX - 2 || by < 2 || by > CANVAS_PX - 2) continue;

      if (b.kind === 'enemy') {
        ctx.fillStyle = '#120a0c';
        ctx.beginPath();
        ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'crocodile' || b.kind === 'crocodile-leap') {
        const leaping = b.kind === 'crocodile-leap';
        ctx.fillStyle = '#0d140c';
        ctx.beginPath();
        ctx.arc(bx, by, leaping ? 4.0 : 3.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = leaping ? '#fb923c' : '#a3e635';
        ctx.beginPath();
        ctx.arc(bx, by, leaping ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'portal') {
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = '#a855f7';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 4.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (b.kind === 'monument') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0d0b0f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 === 0 ? 5.2 : 2.3;
          const a = (k * Math.PI) / 5 - Math.PI / 2;
          if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (b.kind === 'relic') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#120a0c';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
        ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
        ctx.restore();
      } else if (b.kind === 'secret-cave') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = '#34d399';
        ctx.strokeStyle = '#ecfdf5';
        ctx.lineWidth = 1.6;
        ctx.fillRect(-4.0, -4.0, 8.0, 8.0);
        ctx.strokeRect(-4.0, -4.0, 8.0, 8.0);
        ctx.restore();
      } else if (b.kind === 'bird-guide') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4.2, 1.5);
        ctx.lineTo(0, -3.2);
        ctx.lineTo(4.2, 1.5);
        ctx.stroke();
        ctx.restore();
      } else {
        const attuned = b.kind === 'shrine-attuned';
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = attuned ? '#5eead4' : '#f43f5e';
        ctx.strokeStyle = attuned ? '#0d2e2a' : '#fde68a';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
        ctx.strokeRect(-3.2, -3.2, 6.4, 6.4);
        ctx.restore();
      }
    }

    // 6. Highlighted Nearest Objective Beacon (placed at position or clamped smoothly along minimap border)
    if (nearestTarget) {
      const dxPx = (nearestTarget.worldX - playerX) * CELL_PX;
      const dyPx = (nearestTarget.worldY - playerY) * CELL_PX;
      const halfLimit = CANVAS_PX * 0.5 - 7;
      const maxAxis = Math.max(Math.abs(dxPx), Math.abs(dyPx), 0.001);
      const scale = maxAxis > halfLimit ? halfLimit / maxAxis : 1;
      const tx = cx + dxPx * scale;
      const ty = cy + dyPx * scale;
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0d0b0f';
      ctx.fillRect(-5.2, -5.2, 10.4, 10.4);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
      ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
      ctx.restore();
    }

    // 7. Player directional arrowhead at exact center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(minimap.playerAngle);
    ctx.beginPath();
    ctx.moveTo(6.2, 0);
    ctx.lineTo(-4.4, -4.0);
    ctx.lineTo(-2.2, 0);
    ctx.lineTo(-4.4, 4.0);
    ctx.closePath();
    ctx.fillStyle = '#f7efe0';
    ctx.strokeStyle = '#0d0b0f';
    ctx.lineWidth = 1.6;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [minimap, nearestTarget, playerX, playerY]);

  return (
    <button
      type="button"
      tabIndex={-1}
      onClick={(e) => {
        e.currentTarget.blur();
        onToggleMap();
      }}
      title="Open Realm Atlas [Tab]"
      aria-label="Local Minimap — Click or press Tab to open Realm Atlas"
      className="group relative flex flex-col border border-[#3d332d] hover:border-[#b99c72] transition-colors cursor-pointer select-none text-left p-1.5"
      style={{ backgroundColor: 'rgba(13, 11, 15, 0.88)' }}
    >
      {/* Square Canvas Viewport with North Marker */}
      <div className="relative border border-[#2d2521] overflow-hidden leading-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_PX}
          height={CANVAS_PX}
          className="block w-[138px] h-[138px]"
        />

        {/* Crisp Cardinal North Tag */}
        <span
          aria-hidden="true"
          className="absolute top-0.5 left-1/2 -translate-x-1/2 px-1 font-terminal text-[9px] font-bold leading-tight text-[#f0645a]"
          style={{ backgroundColor: 'rgba(13, 11, 15, 0.88)' }}
        >
          N
        </span>
        {/* Subtle E / W / S rim ticks */}
        <span
          aria-hidden="true"
          className="absolute right-0.5 top-1/2 -translate-y-1/2 font-terminal text-[8px] font-semibold text-[#b8a995] opacity-75"
        >
          E
        </span>
        <span
          aria-hidden="true"
          className="absolute left-0.5 top-1/2 -translate-y-1/2 font-terminal text-[8px] font-semibold text-[#b8a995] opacity-75"
        >
          W
        </span>
        <span
          aria-hidden="true"
          className="absolute bottom-0.5 left-1/2 -translate-x-1/2 font-terminal text-[8px] font-semibold text-[#b8a995] opacity-75"
        >
          S
        </span>
      </div>

      {/* Compact Coordinates + Atlas Affordance */}
      <div className="mt-1 flex items-center justify-between gap-2 px-0.5 font-terminal text-[10px] leading-none tabular-nums">
        <span className="text-[#c8bba7]">
          {playerX},{playerY}
        </span>
        <span className="text-[#9e907d] group-hover:text-[#e5c896] transition-colors">
          [Tab] Atlas
        </span>
      </div>
    </button>
  );
};
