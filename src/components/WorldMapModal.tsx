import React, { useEffect, useRef, useState } from 'react';
import { REALMS, REALM_ORDER } from '../engine/realms';
import { ShrinePoint } from '../engine/types';
import {
  AtlasTerrain,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  WorldAtlasData,
} from '../engine/world';

export interface SacredTreeShrineMarker {
  id: string;
  name: string;
  x: number;
  y: number;
  visited: boolean;
}

interface WorldMapModalProps {
  atlasData: WorldAtlasData;
  shrines: ShrinePoint[];
  sacredTreeShrines?: SacredTreeShrineMarker[];
  playerX: number;
  playerY: number;
  playerAngle: number;
  biomeName: string;
  exploredCount: number;
  portalsOpen?: boolean;
  onClose: () => void;
}

const CANVAS_PX = 512; // 128 atlas cells * 4px per cell
const FOV_HALF_RAD = 0.56;

function getAtlasTerrainColor(code: AtlasTerrain, theme: string): string {
  const isIndia = theme === 'india-temple' || theme === 'india-divine';
  const isHaunted = theme === 'haunted';
  const isCelestial = theme === 'celestial';
  const isFrost = theme === 'frost';
  const isAlpine = theme === 'alpine';
  const isCanyon = theme === 'canyon';
  const isSanctuary = theme === 'sanctuary';
  const isFuji = theme === 'fuji';

  switch (code) {
    case AtlasTerrain.SakuraGrass:
      return isFuji ? '#194a29' : isSanctuary ? '#1d7a46' : isCanyon ? '#b8532e' : isAlpine ? '#d8edf9' : isIndia ? '#5c4b22' : isHaunted ? '#16282a' : isFrost ? '#4a607a' : isCelestial ? '#5c5878' : '#233b28';
    case AtlasTerrain.BambooGrass:
      return isFuji ? '#14532d' : isSanctuary ? '#15803d' : isCanyon ? '#9e3e28' : isAlpine ? '#b7d6ea' : isIndia ? '#4a5a26' : isHaunted ? '#132428' : isFrost ? '#3f5670' : '#1d442b';
    case AtlasTerrain.RiverGrass:
      return isFuji ? '#228b4c' : isSanctuary ? '#22c55e' : isCanyon ? '#d9773a' : isAlpine ? '#9ec6df' : isIndia ? '#3f5d38' : '#264938';
    case AtlasTerrain.CrimsonGround:
      return isFuji ? '#e2eef8' : isSanctuary ? '#2e9e5c' : isCanyon ? '#c94c38' : isAlpine ? '#eef7fd' : isIndia ? '#733e24' : '#462b2c';
    case AtlasTerrain.AshGround:
      return isFuji ? '#64748b' : isSanctuary ? '#34d399' : isCanyon ? '#e58e49' : isAlpine ? '#c7dfef' : isIndia ? '#62402b' : '#332c33';
    case AtlasTerrain.StoneRoad:
      return isFuji ? '#cbd5e1' : isSanctuary ? '#bbf7d0' : isCanyon ? '#f0b174' : isAlpine ? '#cbd5e1' : isIndia ? '#b88c52' : isCelestial ? '#c4b898' : '#837567';
    case AtlasTerrain.Water:
      return isFuji ? '#0ea5e9' : isSanctuary ? '#06b6d4' : isCanyon ? '#0c3a44' : isAlpine ? '#38bdf8' : isIndia ? '#1d6c7e' : isHaunted ? '#19454e' : '#24609c';
    case AtlasTerrain.Bridge:
      return isFuji ? '#d97706' : isSanctuary ? '#fef08a' : isCanyon ? '#ef4444' : '#c48b51';
    case AtlasTerrain.CastleWall:
      return isIndia ? '#f0c46c' : '#dfd0bc';
    case AtlasTerrain.MountainRim:
      return isFuji ? '#94a3b8' : isSanctuary ? '#14532d' : isCanyon ? '#7c2d12' : isAlpine ? '#64748b' : '#4c4855';
    case AtlasTerrain.SakuraGrove:
      return isFuji ? '#15803d' : isSanctuary ? '#f472b6' : isCanyon ? '#fb923c' : isAlpine ? '#166534' : isIndia ? '#f59e0b' : isHaunted ? '#3d7c74' : '#df86ae';
    case AtlasTerrain.BambooGrove:
      return isFuji ? '#4ade80' : isSanctuary ? '#4ade80' : isCanyon ? '#ea580c' : isAlpine ? '#15803d' : isIndia ? '#65a30d' : '#3cb368';
    case AtlasTerrain.LavaRift:
      return '#e0532c';
    default:
      return isFuji ? '#194a29' : isSanctuary ? '#1d7a46' : isCanyon ? '#b8532e' : isAlpine ? '#d8edf9' : '#233b28';
  }
}

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  atlasData,
  shrines,
  sacredTreeShrines = [],
  playerX,
  playerY,
  playerAngle,
  biomeName,
  exploredCount,
  portalsOpen = true,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredShrineId, setHoveredShrineId] = useState<number | null>(null);
  const [hoveredMonumentId, setHoveredMonumentId] = useState<string | null>(null);
  const [hoveredSacredTreeId, setHoveredSacredTreeId] = useState<string | null>(null);
  const [selectedShrineId, setSelectedShrineId] = useState<number | null>(null);
  const [selectedMonumentId, setSelectedMonumentId] = useState<string | null>(null);
  const [selectedSacredTreeId, setSelectedSacredTreeId] = useState<string | null>(null);
  const exploredPct = Math.round((exploredCount / 256) * 100);

  const activeMonumentId = hoveredMonumentId ?? selectedMonumentId;
  const activeSacredTreeId = hoveredSacredTreeId ?? selectedSacredTreeId;
  const activeShrineId = hoveredShrineId ?? selectedShrineId;

  const targetMonument =
    activeMonumentId !== null
      ? atlasData.monuments.find((m) => m.id === activeMonumentId) ?? null
      : null;

  const targetSacredTree =
    activeSacredTreeId !== null && hoveredMonumentId === null
      ? sacredTreeShrines.find((st) => st.id === activeSacredTreeId) ?? null
      : null;

  // Pick highlighted shrine: hovered/tapped shrine, or nearest unattuned shrine
  let targetShrine: ShrinePoint | null = null;
  if (activeShrineId !== null && hoveredMonumentId === null && hoveredSacredTreeId === null) {
    targetShrine = shrines.find((s) => s.id === activeShrineId) ?? null;
  } else if (!targetMonument && !targetSacredTree) {
    let bestDist = Infinity;
    for (const s of shrines) {
      if (s.attuned) continue;
      const d = Math.hypot(s.x - playerX, s.y - playerY);
      if (d < bestDist) {
        bestDist = d;
        targetShrine = s;
      }
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { size, chunksX, chunksY, terrain, exploredMask, spawnX, spawnY } = atlasData;
    const cellPx = CANVAS_PX / size; // 4px

    // 1. Base terrain raster matching the corner minimap's visual language
    ctx.fillStyle = '#100f14';
    ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);

    const visualTheme = REALMS[atlasData.realmId].visualTheme;
    for (let row = 0; row < size; row++) {
      const py = row * cellPx;
      const rowOff = row * size;
      for (let col = 0; col < size; col++) {
        const code = terrain[rowOff + col] as AtlasTerrain;
        const px = col * cellPx;
        ctx.fillStyle = getAtlasTerrainColor(code, visualTheme);
        ctx.fillRect(px, py, cellPx, cellPx);

        if (code === AtlasTerrain.CastleWall) {
          ctx.fillStyle = visualTheme === 'india-temple' || visualTheme === 'india-divine' ? '#f59e0b' : '#b43f37';
          ctx.fillRect(px, py, cellPx, 1.5);
        }
      }
    }

    // 2. Cartographic fog-of-war veil over uncharted 16x16 chunks
    // Keeps roads, rivers, and biomes softly readable while explored regions pop vibrantly
    const chunkPx = CANVAS_PX / chunksX; // 32px
    ctx.fillStyle = 'rgba(10, 9, 14, 0.50)';
    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) {
        if (!exploredMask[cy * chunksX + cx]) {
          ctx.fillRect(cx * chunkPx, cy * chunkPx, chunkPx, chunkPx);
        }
      }
    }

    // Subtle illuminated border around explored frontier chunks
    ctx.strokeStyle = 'rgba(235, 206, 152, 0.24)';
    ctx.lineWidth = 1;
    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) {
        if (!exploredMask[cy * chunksX + cx]) continue;
        const x0 = cx * chunkPx;
        const y0 = cy * chunkPx;
        if (cy === 0 || !exploredMask[(cy - 1) * chunksX + cx]) {
          ctx.beginPath();
          ctx.moveTo(x0, y0 + 0.5);
          ctx.lineTo(x0 + chunkPx, y0 + 0.5);
          ctx.stroke();
        }
        if (cy === chunksY - 1 || !exploredMask[(cy + 1) * chunksX + cx]) {
          ctx.beginPath();
          ctx.moveTo(x0, y0 + chunkPx - 0.5);
          ctx.lineTo(x0 + chunkPx, y0 + chunkPx - 0.5);
          ctx.stroke();
        }
        if (cx === 0 || !exploredMask[cy * chunksX + (cx - 1)]) {
          ctx.beginPath();
          ctx.moveTo(x0 + 0.5, y0);
          ctx.lineTo(x0 + 0.5, y0 + chunkPx);
          ctx.stroke();
        }
        if (cx === chunksX - 1 || !exploredMask[cy * chunksX + (cx + 1)]) {
          ctx.beginPath();
          ctx.moveTo(x0 + chunkPx - 0.5, y0);
          ctx.lineTo(x0 + chunkPx - 0.5, y0 + chunkPx);
          ctx.stroke();
        }
      }
    }

    // 3. Subtle 64-tile sector grid lines
    ctx.strokeStyle = 'rgba(245, 236, 224, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 1; g <= 3; g++) {
      const pos = (CANVAS_PX / 4) * g + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, CANVAS_PX);
      ctx.moveTo(0, pos);
      ctx.lineTo(CANVAS_PX, pos);
      ctx.stroke();
    }

    const toCanvasX = (wx: number) => (wx / WORLD_WIDTH) * CANVAS_PX;
    const toCanvasY = (wy: number) => (wy / WORLD_HEIGHT) * CANVAS_PX;

    // 4. Spawn Courtyard marker
    const sx = toCanvasX(spawnX);
    const sy = toCanvasY(spawnY);
    ctx.strokeStyle = 'rgba(229, 200, 150, 0.55)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(sx - 6, sy - 6, 12, 12);

    // 5. Dashed golden bearing line from Samurai to active/hovered Torii Shrine or Monument
    const px = toCanvasX(playerX);
    const py = toCanvasY(playerY);
    if (targetSacredTree) {
      const tx = toCanvasX(targetSacredTree.x + 0.5);
      const ty = toCanvasY(targetSacredTree.y + 0.5);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.90)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    } else if (targetMonument) {
      const tx = toCanvasX(targetMonument.x + 0.5);
      const ty = toCanvasY(targetMonument.y + 0.5);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    } else if (targetShrine) {
      const tx = toCanvasX(targetShrine.x + 0.5);
      const ty = toCanvasY(targetShrine.y + 0.5);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = targetShrine.attuned
        ? 'rgba(94, 234, 212, 0.55)'
        : 'rgba(253, 230, 138, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Live 64-degree Player FOV sight cone (matching Minimap)
    const coneRadius = 46;
    const coneGrad = ctx.createRadialGradient(px, py, 2, px, py, coneRadius);
    coneGrad.addColorStop(0, 'rgba(235, 206, 152, 0.42)');
    coneGrad.addColorStop(1, 'rgba(235, 206, 152, 0.02)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.arc(px, py, coneRadius, playerAngle - FOV_HALF_RAD, playerAngle + FOV_HALF_RAD);
    ctx.closePath();
    ctx.fill();

    // 7. All 5 Sacred Torii Shrines with glowing diamonds & numbered badges
    shrines.forEach((s, idx) => {
      const mx = toCanvasX(s.x + 0.5);
      const my = toCanvasY(s.y + 0.5);
      const isHighlighted = targetShrine?.id === s.id;

      // Soft targeting halo for nearest / hovered shrine
      if (isHighlighted) {
        ctx.strokeStyle = s.attuned ? 'rgba(94, 234, 212, 0.85)' : 'rgba(253, 230, 138, 0.90)';
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.arc(mx, my, 12.5, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Outer dark halo for crisp contrast
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0d0b0f';
      ctx.fillRect(-7.5, -7.5, 15, 15);
      ctx.fillStyle = s.attuned ? '#5eead4' : '#f43f5e';
      ctx.strokeStyle = s.attuned ? '#0d2e2a' : '#fde68a';
      ctx.lineWidth = 1.6;
      ctx.fillRect(-5.5, -5.5, 11, 11);
      ctx.strokeRect(-5.5, -5.5, 11, 11);
      ctx.restore();

      // Number badge next to shrine diamond
      const numLabel = String(idx + 1);
      const labelX = mx > CANVAS_PX - 30 ? mx - 16 : mx + 10;
      const labelY = my < 22 ? my + 14 : my - 10;
      ctx.fillStyle = 'rgba(13, 11, 15, 0.90)';
      ctx.fillRect(labelX - 2, labelY - 9, 13, 13);
      ctx.strokeStyle = s.attuned ? '#5eead4' : '#c84b44';
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX - 2, labelY - 9, 13, 13);
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillStyle = s.attuned ? '#5eead4' : '#fde68a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(numLabel, labelX + 4.5, labelY - 2);
    });

    // 7.5 Realm Portals (only rendered brightly once first quest opens portals) & Unclaimed Hidden Relic Altars
    if (portalsOpen) {
      for (const portal of atlasData.portals) {
        const mx = toCanvasX(portal.x + 0.5);
        const my = toCanvasY(portal.y + 0.5);
        ctx.fillStyle = '#0d0b0f';
        ctx.beginPath();
        ctx.arc(mx, my, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgb(${portal.colorRgb[0]}, ${portal.colorRgb[1]}, ${portal.colorRgb[2]})`;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, 6.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    for (const relic of atlasData.relicAltars) {
      if (relic.claimed) continue;
      const mx = toCanvasX(relic.x + 0.5);
      const my = toCanvasY(relic.y + 0.5);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#0d0b0f';
      ctx.fillRect(-6.5, -6.5, 13, 13);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.4;
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.strokeRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    }

    // 7.8 Huge Iconic Country-Matched Tourist Monuments (Radiant Golden 5-Point Stars + Labels)
    for (const mon of atlasData.monuments) {
      const mx = toCanvasX(mon.x + 0.5);
      const my = toCanvasY(mon.y + 0.5);
      const isHighlighted = targetMonument?.id === mon.id;

      // Compound perimeter halo
      ctx.strokeStyle = isHighlighted
        ? 'rgba(253, 224, 71, 0.95)'
        : mon.discovered
          ? 'rgba(94, 234, 212, 0.72)'
          : 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = isHighlighted ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, isHighlighted ? 16 : 13, 0, Math.PI * 2);
      ctx.stroke();

      // Golden 5-point star marker
      ctx.save();
      ctx.translate(mx, my);
      ctx.fillStyle = '#0d0b0f';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mon.discovered ? '#5eead4' : '#fde047';
      ctx.strokeStyle = '#fffbeb';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 8.2 : 3.6;
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Crisp monument name tag
      const shortTag = mon.name.toUpperCase();
      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(shortTag).width + 8;
      const lx = Math.max(4, Math.min(CANVAS_PX - tw - 4, mx - tw * 0.5));
      const ly = my > 34 ? my - 26 : my + 16;
      ctx.fillStyle = 'rgba(13, 11, 15, 0.92)';
      ctx.fillRect(lx, ly, tw, 14);
      ctx.strokeStyle = mon.discovered ? '#5eead4' : '#fde047';
      ctx.lineWidth = 1;
      ctx.strokeRect(lx, ly, tw, 14);
      ctx.fillStyle = mon.discovered ? '#5eead4' : '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(shortTag, lx + tw * 0.5, ly + 7.5);
    }

    // 7.9 Colossal 1,000-Year-Old Sacred Shinboku Cedar Tree Shrines (Radiant Emerald-Gold Tree Shrine Markers + Labels)
    for (const st of sacredTreeShrines) {
      const mx = toCanvasX(st.x + 0.5);
      const my = toCanvasY(st.y + 0.5);
      const isHighlighted = targetSacredTree?.id === st.id;

      // Glowing golden-emerald sanctuary ring
      ctx.save();
      const glow = ctx.createRadialGradient(mx, my, 3, mx, my, isHighlighted ? 22 : 18);
      glow.addColorStop(0, st.visited ? 'rgba(94, 234, 212, 0.55)' : 'rgba(253, 224, 71, 0.55)');
      glow.addColorStop(1, 'rgba(34, 197, 94, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(mx, my, isHighlighted ? 22 : 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isHighlighted ? '#fde047' : st.visited ? '#5eead4' : '#4ade80';
      ctx.lineWidth = isHighlighted ? 2.2 : 1.7;
      ctx.beginPath();
      ctx.arc(mx, my, isHighlighted ? 14 : 11.5, 0, Math.PI * 2);
      ctx.stroke();

      // Dark backing badge + layered golden-emerald cedar tree shrine silhouette
      ctx.translate(mx, my);
      ctx.fillStyle = '#09140c';
      ctx.beginPath();
      ctx.arc(0, 0, 9.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.fillRect(-1.5, 2.2, 3, 4.6);

      ctx.fillStyle = st.visited ? '#2dd4bf' : '#4ade80';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, -7.2);
      ctx.lineTo(5.8, -0.8);
      ctx.lineTo(3.2, -0.8);
      ctx.lineTo(6.6, 3.4);
      ctx.lineTo(-6.6, 3.4);
      ctx.lineTo(-3.2, -0.8);
      ctx.lineTo(-5.8, -0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Crisp pinned shrine label directly underneath/above marker
      const shortName = st.name.toUpperCase().replace(' MILLENNIAL CEDAR SHRINE', '').replace(' ELDER CEDAR SHRINE', '');
      const tagText = `SHRINE: ${shortName} CEDAR`;
      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      const tw = ctx.measureText(tagText).width + 10;
      const lx = Math.max(4, Math.min(CANVAS_PX - tw - 4, mx - tw * 0.5));
      const ly = my > CANVAS_PX - 40 ? my - 28 : my + 14;
      ctx.fillStyle = 'rgba(9, 20, 12, 0.94)';
      ctx.fillRect(lx, ly, tw, 15);
      ctx.strokeStyle = st.visited ? '#5eead4' : '#fde047';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(lx, ly, tw, 15);
      ctx.fillStyle = st.visited ? '#99f6e4' : '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, lx + tw * 0.5, ly + 8);
    }

    // 8. Samurai directional arrowhead at player position (matching Minimap)
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(playerAngle);
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-6.2, -5.8);
    ctx.lineTo(-3.0, 0);
    ctx.lineTo(-6.2, 5.8);
    ctx.closePath();
    ctx.fillStyle = '#f7efe0';
    ctx.strokeStyle = '#0d0b0f';
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, [atlasData, shrines, sacredTreeShrines, playerX, playerY, playerAngle, targetShrine, targetMonument, targetSacredTree, portalsOpen]);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center safe-inset-modal overflow-hidden"
      style={{ backgroundColor: 'rgba(8, 7, 10, 0.84)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Realm Atlas Map"
    >
      <div className="w-full max-w-[820px] max-h-full flex flex-col border border-[#4a3e36] bg-[#110f14] text-[#ece4d6] shadow-2xl overflow-hidden">
        {/* Pinned Header — always accessible while scrolling on mobile & small screens */}
        <div className="shrink-0 flex items-center justify-between gap-2.5 border-b border-[#2e2724] px-3 py-2.5 sm:px-5 sm:py-3.5 bg-[#110f14]">
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-lg md:text-xl font-bold tracking-wide text-[#f6eee0] truncate">
              {REALMS[atlasData.realmId].zen
                ? `Zen Map · ${REALMS[atlasData.realmId].name}`
                : `Map ${REALMS[atlasData.realmId].index}/${REALM_ORDER.length} · ${REALMS[atlasData.realmId].name}`} — Atlas
            </h2>
            <p className="text-[10px] sm:text-xs font-terminal text-[#a89a86] tabular-nums mt-0.5 truncate">
              {REALMS[atlasData.realmId].regionTag} · {biomeName} · ({playerX}, {playerY}) · {exploredPct}% Charted
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 bg-[#c84b44] hover:bg-[#dc5850] active:bg-[#b23d37] text-xs font-semibold text-[#fff8ef] cursor-pointer whitespace-nowrap shrink-0"
          >
            Close<span className="hidden sm:inline"> [Tab]</span>
          </button>
        </div>

        {/* Smooth Touch-Scrollable Body */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-3 sm:p-4 md:p-5"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,min(250px,calc(100dvh-150px)))_1fr] md:grid-cols-[minmax(0,min(340px,calc(100dvh-150px)))_1fr] lg:grid-cols-[minmax(0,min(440px,calc(100dvh-160px)))_1fr] gap-3.5 sm:gap-4 md:gap-5 items-start">
            {/* Crisp Visual Cartographic Canvas (Responsive across portrait, compact landscape, tablet & desktop) */}
            <div className="w-full max-w-[380px] sm:max-w-none mx-auto sm:sticky sm:top-0 relative bg-[#09080b] border border-[#3a312b] p-1.5 sm:p-2">
              <div className="relative border border-[#2b2420] overflow-hidden leading-none">
                <canvas
                  ref={canvasRef}
                  width={CANVAS_PX}
                  height={CANVAS_PX}
                  className="block w-full aspect-square touch-pan-y"
                  aria-label="Interactive Realm Atlas terrain map"
                />

                {/* Crisp Cardinal Rim Labels */}
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 font-terminal text-[10px] font-bold leading-none text-[#f0645a] border border-[#3d332d]"
                  style={{ backgroundColor: 'rgba(13, 11, 15, 0.90)' }}
                >
                  N
                </span>
                <span
                  aria-hidden="true"
                  className="absolute bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 font-terminal text-[10px] font-semibold leading-none text-[#c8bba7] border border-[#2f2824]"
                  style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
                >
                  S
                </span>
                <span
                  aria-hidden="true"
                  className="absolute left-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 font-terminal text-[10px] font-semibold leading-none text-[#c8bba7] border border-[#2f2824]"
                  style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
                >
                  W
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 font-terminal text-[10px] font-semibold leading-none text-[#c8bba7] border border-[#2f2824]"
                  style={{ backgroundColor: 'rgba(13, 11, 15, 0.86)' }}
                >
                  E
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] font-terminal text-[#9c8e7b] px-0.5">
                <span>Bright = Charted · Dim = Unexplored</span>
                <span className="tabular-nums">Tap or hover landmark to route</span>
              </div>
            </div>

            {/* Visual Legend & Interactive Monument/Shrine Checklist */}
            <div className="min-w-0 space-y-3.5 sm:space-y-4 text-xs pb-1">
              <div>
                <h3 className="font-semibold text-[#e5d8c5] mb-2">Map Legend</h3>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-terminal text-[11px] text-[#c2b5a2]">
                  <div className="flex items-center gap-2 min-w-0">
                    <svg viewBox="0 0 12 12" className="w-3 h-3 shrink-0" aria-hidden="true">
                      <polygon points="11,6 2,2 4.5,6 2,10" fill="#f7efe0" stroke="#0d0b0f" strokeWidth="1" />
                    </svg>
                    <span className="truncate">Samurai</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#f43f5e] border border-[#fde68a] shrink-0" />
                    <span className="truncate">Unattuned</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#5eead4] border border-[#0d2e2a] shrink-0" />
                    <span className="truncate">Purified</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#dfd0bc] border-t-2 border-[#b43f37] shrink-0" />
                    <span className="truncate">Castle Wall</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#837567] shrink-0" />
                    <span className="truncate">Stone Road</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#24609c] shrink-0" />
                    <span className="truncate">Kamo River</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#df86ae] shrink-0" />
                    <span className="truncate">Sakura Vale</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#3cb368] shrink-0" />
                    <span className="truncate">Bamboo</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#462b2c] border border-[#6e4648] shrink-0" />
                    <span className="truncate">Terraces</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 bg-[#e0532c] shrink-0" />
                    <span className="truncate">Ash Caldera</span>
                  </div>
                  {portalsOpen && (
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#7dd3fc] border border-[#ffffff] shrink-0" />
                      <span className="truncate">Realm Portal</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-block w-2.5 h-2.5 rotate-45 bg-[#facc15] border border-[#fffbeb] shrink-0" />
                    <span className="truncate">Hidden Relic</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex w-3 h-3 items-center justify-center text-[#fde047] font-bold leading-none shrink-0">
                      ★
                    </span>
                    <span className="truncate">Monument</span>
                  </div>
                  {sacredTreeShrines.length > 0 && (
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex w-3 h-3 items-center justify-center text-[#4ade80] font-bold leading-none shrink-0">
                        ♣
                      </span>
                      <span className="truncate text-[#bbf7d0]">Tree Shrine</span>
                    </div>
                  )}
                </div>
              </div>

              {atlasData.monuments.length > 0 && (
                <div className="border-t border-[#2d2623] pt-3">
                  <h3 className="font-semibold text-[#fde68a] mb-2">Iconic Tourist Monuments</h3>
                  <ul className="space-y-1.5 text-[11px]">
                    {atlasData.monuments.map((m) => {
                      const dist = Math.round(Math.hypot(m.x - playerX, m.y - playerY));
                      const isTarget = targetMonument?.id === m.id;
                      return (
                        <li
                          key={m.id}
                          onMouseEnter={() => setHoveredMonumentId(m.id)}
                          onMouseLeave={() => setHoveredMonumentId(null)}
                          onClick={() => {
                            setSelectedShrineId(null);
                            setSelectedMonumentId((prev) => (prev === m.id ? null : m.id));
                          }}
                          className="px-2.5 py-2 sm:px-2 sm:py-1.5 border transition-colors cursor-pointer select-none"
                          style={{
                            backgroundColor: isTarget
                              ? 'rgba(42, 34, 22, 0.95)'
                              : 'rgba(18, 15, 22, 0.78)',
                            borderColor: isTarget
                              ? '#fde047'
                              : m.discovered
                                ? '#2d6a62'
                                : '#3a3026',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={m.discovered ? 'text-[#5eead4]' : 'text-[#fde047]'}>
                                ★
                              </span>
                              <span
                                className={`font-semibold truncate ${
                                  m.discovered ? 'text-[#5eead4]' : 'text-[#fef3c7]'
                                }`}
                              >
                                {m.name}
                              </span>
                            </div>
                            <span className="font-terminal tabular-nums text-[10px] text-[#b9aa96] shrink-0">
                              {m.discovered ? 'VISITED' : `${dist}m`}
                            </span>
                          </div>
                          <p className="text-[10px] font-terminal text-[#9c8e7b] truncate mt-0.5">
                            {m.cityTag} · {m.tagline}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {sacredTreeShrines.length > 0 && (
                <div className="border-t border-[#2d2623] pt-3">
                  <h3 className="font-semibold text-[#86efac] mb-2">
                    Sacred Tree Shrines (1,000-Year Cedars)
                  </h3>
                  <ul className="space-y-1.5 text-[11px]">
                    {sacredTreeShrines.map((st) => {
                      const dist = Math.round(Math.hypot(st.x - playerX, st.y - playerY));
                      const isTarget = targetSacredTree?.id === st.id;
                      return (
                        <li
                          key={st.id}
                          onMouseEnter={() => setHoveredSacredTreeId(st.id)}
                          onMouseLeave={() => setHoveredSacredTreeId(null)}
                          onClick={() => {
                            setSelectedShrineId(null);
                            setSelectedMonumentId(null);
                            setSelectedSacredTreeId((prev) => (prev === st.id ? null : st.id));
                          }}
                          className="px-2.5 py-2 sm:px-2 sm:py-1.5 border transition-colors cursor-pointer select-none"
                          style={{
                            backgroundColor: isTarget
                              ? 'rgba(18, 42, 24, 0.96)'
                              : 'rgba(14, 24, 18, 0.82)',
                            borderColor: isTarget
                              ? '#fde047'
                              : st.visited
                                ? '#2dd4bf'
                                : '#2f6a44',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className={st.visited ? 'text-[#5eead4]' : 'text-[#4ade80]'}>
                                ♣
                              </span>
                              <span
                                className={`font-semibold truncate ${
                                  st.visited ? 'text-[#5eead4]' : 'text-[#fef08a]'
                                }`}
                              >
                                {st.name}
                              </span>
                            </div>
                            <span className="font-terminal tabular-nums text-[10px] text-[#bbf7d0] shrink-0">
                              {st.visited ? 'VISITED' : `${dist}m`}
                            </span>
                          </div>
                          <p className="text-[10px] font-terminal text-[#95b8a0] truncate mt-0.5 tabular-nums">
                            Point of Shrine · Coords ({st.x}, {st.y})
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#2d2623] pt-3">
                <h3 className="font-semibold text-[#e5d8c5] mb-2">
                  {atlasData.realmId === 'red-canyon'
                    ? 'Canyon Checkpoints'
                    : atlasData.realmId === 'emerald-sanctuary'
                      ? 'Sanctuary Overlooks'
                      : atlasData.realmId === 'fuji-forest'
                        ? 'Mount Fuji Ascent Stations (Base → 100F)'
                        : 'Sacred Torii Shrines'}
                </h3>
                <ul className="space-y-1.5 text-[11px]">
                  {shrines.map((s, idx) => {
                    const dist = Math.round(Math.hypot(s.x - playerX, s.y - playerY));
                    const isTarget = targetShrine?.id === s.id;
                    return (
                      <li
                        key={s.id}
                        onMouseEnter={() => setHoveredShrineId(s.id)}
                        onMouseLeave={() => setHoveredShrineId(null)}
                        onClick={() => {
                          setSelectedMonumentId(null);
                          setSelectedSacredTreeId(null);
                          setSelectedShrineId((prev) => (prev === s.id ? null : s.id));
                        }}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 sm:px-2 sm:py-1.5 border transition-colors cursor-pointer select-none"
                        style={{
                          backgroundColor: isTarget
                            ? 'rgba(34, 28, 36, 0.95)'
                            : 'rgba(18, 15, 22, 0.7)',
                          borderColor: isTarget
                            ? s.attuned
                              ? '#5eead4'
                              : '#d8b46c'
                            : '#2a2320',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-4 h-4 flex items-center justify-center font-terminal text-[10px] font-bold shrink-0 border"
                            style={{
                              borderColor: s.attuned ? '#5eead4' : '#c84b44',
                              color: s.attuned ? '#5eead4' : '#fde68a',
                              backgroundColor: '#0e0c11',
                            }}
                          >
                            {idx + 1}
                          </span>
                          <span
                            className={`truncate ${
                              s.attuned ? 'text-[#5eead4]' : 'text-[#efe5d5]'
                            }`}
                          >
                            {s.name}
                          </span>
                        </div>
                        <span className="font-terminal tabular-nums text-[10px] text-[#a39482] shrink-0">
                          {s.attuned ? 'PURE' : `${dist}m`}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
