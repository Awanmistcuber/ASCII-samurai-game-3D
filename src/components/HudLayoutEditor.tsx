import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  applyLayoutPreset,
  clampElementTransform,
  HUD_ELEMENT_IDS,
  HUD_ELEMENT_META,
  HUD_OPACITY_MAX,
  HUD_OPACITY_MIN,
  HUD_SCALE_MAX,
  HUD_SCALE_MIN,
  HudElementId,
  HudLayoutConfig,
  isDefaultTransform,
  resolveElementTransform,
} from '../engine/hudLayout';

interface HudLayoutEditorProps {
  draftLayout: HudLayoutConfig;
  isCompactLandscape: boolean;
  onChangeDraft: (next: HudLayoutConfig) => void;
  onSave: (finalLayout: HudLayoutConfig) => void;
  onCancel: () => void;
}

type EditorFilter = 'all' | 'controller' | 'hud';

interface MeasuredBox {
  id: HudElementId;
  left: number;
  top: number;
  width: number;
  height: number;
}

const SNAP_STEP = 0.02;
const NUDGE_STEP = 0.01;

export const HudLayoutEditor: React.FC<HudLayoutEditorProps> = ({
  draftLayout,
  isCompactLandscape,
  onChangeDraft,
  onSave,
  onCancel,
}) => {
  const [filter, setFilter] = useState<EditorFilter>('all');
  const [selectedId, setSelectedId] = useState<HudElementId | null>('joystick');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [panelDock, setPanelDock] = useState<'center' | 'top' | 'bottom'>('center');
  const [boxes, setBoxes] = useState<MeasuredBox[]>([]);
  const [draggingId, setDraggingId] = useState<HudElementId | null>(null);
  const [dragGuides, setDragGuides] = useState<{ cx: boolean; cy: boolean }>({ cx: false, cy: false });

  const dragRef = useRef<{
    id: HudElementId;
    pointerId: number;
    startX: number;
    startY: number;
    origOffsetX: number;
    origOffsetY: number;
  } | null>(null);

  const draftRef = useRef(draftLayout);
  draftRef.current = draftLayout;

  const measureBoxes = useCallback(() => {
    const measured: MeasuredBox[] = [];
    for (const id of HUD_ELEMENT_IDS) {
      const meta = HUD_ELEMENT_META[id];
      if (filter !== 'all' && meta.group !== filter) continue;
      const el = document.querySelector(`[data-hud-edit-id="${id}"]`) as HTMLElement | null;
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;
      measured.push({
        id,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      });
    }
    setBoxes(measured);
    if (selectedId && !measured.some((b) => b.id === selectedId)) {
      setSelectedId(measured[0]?.id ?? null);
    }
  }, [filter, selectedId]);

  useLayoutEffect(() => {
    const raf = window.requestAnimationFrame(measureBoxes);
    return () => window.cancelAnimationFrame(raf);
  }, [draftLayout, filter, measureBoxes]);

  useEffect(() => {
    const onResize = () => measureBoxes();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [measureBoxes, onCancel]);

  const updateElement = useCallback(
    (id: HudElementId, patch: Partial<{ offsetX: number; offsetY: number; scale: number; opacity: number }>) => {
      const current = resolveElementTransform(draftRef.current, id);
      const merged = clampElementTransform({ ...current, ...patch });
      const next: HudLayoutConfig = { ...draftRef.current };
      if (isDefaultTransform(merged)) {
        delete next[id];
      } else {
        next[id] = merged;
      }
      onChangeDraft(next);
    },
    [onChangeDraft]
  );

  const handleBoxPointerDown = (id: HudElementId) => (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedId(id);
    const current = resolveElementTransform(draftRef.current, id);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origOffsetX: current.offsetX,
      origOffsetY: current.offsetY,
    };
    setDraggingId(id);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointers
    }
  };

  const handleBoxPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(240, window.innerHeight);
    let nextX = drag.origOffsetX + (e.clientX - drag.startX) / vw;
    let nextY = drag.origOffsetY + (e.clientY - drag.startY) / vh;

    if (snapToGrid) {
      nextX = Math.round(nextX / SNAP_STEP) * SNAP_STEP;
      nextY = Math.round(nextY / SNAP_STEP) * SNAP_STEP;
    }

    // Check alignment against viewport centerlines for visual guides
    const el = document.querySelector(`[data-hud-edit-id="${drag.id}"]`) as HTMLElement | null;
    if (el) {
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width * 0.5;
      const centerY = rect.top + rect.height * 0.5;
      setDragGuides({
        cx: Math.abs(centerX - vw * 0.5) <= 14,
        cy: Math.abs(centerY - vh * 0.5) <= 14,
      });
    }

    updateElement(drag.id, { offsetX: nextX, offsetY: nextY });
  };

  const handleBoxPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    dragRef.current = null;
    setDraggingId(null);
    setDragGuides({ cx: false, cy: false });
  };

  const handleResetSelected = () => {
    if (!selectedId) return;
    const next: HudLayoutConfig = { ...draftLayout };
    delete next[selectedId];
    onChangeDraft(next);
  };

  const handleResetAll = () => {
    onChangeDraft({});
  };

  const handlePreset = (preset: 'default' | 'compact' | 'large') => {
    if (preset === 'default') {
      if (filter === 'all') {
        onChangeDraft({});
      } else {
        const next: HudLayoutConfig = { ...draftLayout };
        for (const id of HUD_ELEMENT_IDS) {
          if (HUD_ELEMENT_META[id].group === filter) delete next[id];
        }
        onChangeDraft(next);
      }
      return;
    }
    const presetConfig = applyLayoutPreset(preset, filter);
    onChangeDraft({ ...draftLayout, ...presetConfig });
  };

  const activeTransform = selectedId ? resolveElementTransform(draftLayout, selectedId) : null;
  const activeMeta = selectedId ? HUD_ELEMENT_META[selectedId] : null;

  const panelPositionClass =
    panelDock === 'top'
      ? 'top-2 left-1/2 -translate-x-1/2'
      : panelDock === 'bottom'
        ? 'bottom-2 left-1/2 -translate-x-1/2'
        : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';

  const cycleDock = () => {
    setPanelDock((prev) => (prev === 'center' ? 'top' : prev === 'top' ? 'bottom' : 'center'));
  };

  return (
    <div
      data-testid="hud-layout-editor"
      className="fixed inset-0 z-50 select-none touch-none"
      style={{ backgroundColor: 'rgba(6, 5, 10, 0.36)' }}
    >
      {/* Subtle snap grid backdrop */}
      {snapToGrid && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(229, 200, 150, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(229, 200, 150, 0.08) 1px, transparent 1px)',
            backgroundSize: '4vw 4dvh',
          }}
        />
      )}

      {/* Centerline alignment guides when dragging near middle */}
      {draggingId && dragGuides.cx && (
        <div
          aria-hidden="true"
          className="fixed top-0 bottom-0 left-1/2 w-px -translate-x-1/2 pointer-events-none"
          style={{ backgroundColor: 'rgba(94, 234, 212, 0.85)' }}
        />
      )}
      {draggingId && dragGuides.cy && (
        <div
          aria-hidden="true"
          className="fixed left-0 right-0 top-1/2 h-px -translate-y-1/2 pointer-events-none"
          style={{ backgroundColor: 'rgba(94, 234, 212, 0.85)' }}
        />
      )}

      {/* Live interactive drag/selection frames mapped directly over real HUD & controller elements */}
      {boxes.map((box) => {
        const meta = HUD_ELEMENT_META[box.id];
        const isSelected = selectedId === box.id;
        const isDragging = draggingId === box.id;
        const isCustom = !isDefaultTransform(draftLayout[box.id]);
        const borderColor = isSelected
          ? '#fde047'
          : meta.group === 'controller'
            ? '#5eead4'
            : '#e5c896';

        return (
          <div
            key={box.id}
            data-testid={`layout-box-${box.id}`}
            role="button"
            tabIndex={0}
            aria-label={`Drag ${meta.label}`}
            onPointerDown={handleBoxPointerDown(box.id)}
            onPointerMove={handleBoxPointerMove}
            onPointerUp={handleBoxPointerUp}
            onPointerCancel={handleBoxPointerUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedId(box.id);
              }
            }}
            className="fixed cursor-grab active:cursor-grabbing touch-none flex items-start justify-center"
            style={{
              left: `${box.left - 3}px`,
              top: `${box.top - 3}px`,
              width: `${box.width + 6}px`,
              height: `${box.height + 6}px`,
              border: `${isSelected ? 2 : 1.5}px ${isSelected ? 'solid' : 'dashed'} ${borderColor}`,
              backgroundColor: isDragging
                ? 'rgba(253, 224, 71, 0.14)'
                : isSelected
                  ? 'rgba(253, 224, 71, 0.08)'
                  : 'rgba(13, 11, 15, 0.12)',
              boxShadow: isSelected ? '0 0 0 1px rgba(0,0,0,0.65)' : undefined,
              zIndex: isSelected ? 52 : 51,
            }}
          >
            <span
              className="px-1 py-0.5 font-terminal text-[9px] font-bold leading-none whitespace-nowrap -translate-y-full -mt-0.5 pointer-events-none"
              style={{
                backgroundColor: isSelected ? '#fde047' : 'rgba(13, 11, 15, 0.9)',
                color: isSelected ? '#14110c' : borderColor,
                border: `1px solid ${borderColor}`,
              }}
            >
              {meta.shortLabel}
              {isCustom ? ' *' : ''}
            </span>
          </div>
        );
      })}

      {/* Floating Compact Inspector Panel */}
      <div
        className={`fixed z-[60] border border-[#5a4b3f] shadow-2xl ${panelPositionClass} ${
          isCompactLandscape
            ? 'w-[min(94vw,490px)] px-2.5 py-2'
            : 'w-[min(94vw,440px)] px-3.5 py-3'
        }`}
        style={{ backgroundColor: 'rgba(15, 13, 18, 0.96)' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {/* Header Row: Title, Filter Tabs, Dock Switch */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#2e2623]">
          <div className="min-w-0">
            <h2 className="font-display text-xs sm:text-sm font-bold text-[#f7eee0] tracking-wide truncate">
              Customize Controls &amp; HUD
            </h2>
            {!isCompactLandscape && (
              <p className="font-terminal text-[10px] text-[#a69884]">
                Drag any highlighted box on screen to reposition
              </p>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {(['all', 'controller', 'hud'] as EditorFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-1.5 py-0.5 font-terminal text-[9.5px] border capitalize cursor-pointer ${
                  filter === f
                    ? 'bg-[#2c2220] border-[#e5c896] text-[#fde68a]'
                    : 'bg-[#18141c] border-[#352c28] text-[#9f917f] hover:text-[#e8dcc8]'
                }`}
              >
                {f === 'controller' ? 'Controls' : f === 'hud' ? 'HUD' : 'All'}
              </button>
            ))}
            <button
              type="button"
              onClick={cycleDock}
              title="Move inspector panel (Center / Top / Bottom)"
              className="px-1.5 py-0.5 font-terminal text-[9.5px] border border-[#3d332d] bg-[#18141c] text-[#cbbca6] hover:text-[#ffffff] cursor-pointer"
            >
              ↕
            </button>
          </div>
        </div>

        {/* Selected Element Sliders + Fine Nudge */}
        {activeMeta && activeTransform ? (
          <div className={isCompactLandscape ? 'mt-1.5 space-y-1.5' : 'mt-2.5 space-y-2.5'}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2 h-2 shrink-0"
                  style={{
                    backgroundColor: activeMeta.group === 'controller' ? '#5eead4' : '#e5c896',
                  }}
                />
                <span className="font-terminal text-[11px] font-bold text-[#fde68a] truncate">
                  {activeMeta.label}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 font-terminal text-[9.5px] text-[#9e907d] tabular-nums">
                <span>
                  X:{Math.round(activeTransform.offsetX * 100)}% Y:{Math.round(activeTransform.offsetY * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleResetSelected}
                  className="px-1.5 py-0.5 border border-[#4a3d34] bg-[#1c171f] hover:bg-[#2a222d] text-[#e6d7c1] cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>

            <div className={`grid ${isCompactLandscape ? 'grid-cols-2 gap-2.5' : 'grid-cols-1 sm:grid-cols-2 gap-3'}`}>
              {/* Size Slider */}
              <div>
                <div className="flex justify-between font-terminal text-[10px] text-[#cfc2ae] mb-0.5">
                  <span>Size</span>
                  <span className="tabular-nums text-[#f5d27a]">
                    {Math.round(activeTransform.scale * 100)}%
                  </span>
                </div>
                <input
                  data-testid="layout-scale-slider"
                  type="range"
                  min={HUD_SCALE_MIN}
                  max={HUD_SCALE_MAX}
                  step={0.05}
                  value={activeTransform.scale}
                  onChange={(e) => updateElement(activeMeta.id, { scale: Number(e.target.value) })}
                  className="w-full accent-[#d6b26f] cursor-pointer h-1.5"
                />
              </div>

              {/* Opacity Slider */}
              <div>
                <div className="flex justify-between font-terminal text-[10px] text-[#cfc2ae] mb-0.5">
                  <span>Opacity</span>
                  <span className="tabular-nums text-[#f5d27a]">
                    {Math.round(activeTransform.opacity * 100)}%
                  </span>
                </div>
                <input
                  data-testid="layout-opacity-slider"
                  type="range"
                  min={HUD_OPACITY_MIN}
                  max={HUD_OPACITY_MAX}
                  step={0.05}
                  value={activeTransform.opacity}
                  onChange={(e) => updateElement(activeMeta.id, { opacity: Number(e.target.value) })}
                  className="w-full accent-[#5eead4] cursor-pointer h-1.5"
                />
              </div>
            </div>

            {/* Nudge + Snap + Presets Row */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1">
                <span className="font-terminal text-[9.5px] text-[#9b8d79] mr-0.5">Nudge</span>
                {(
                  [
                    { label: '←', dx: -NUDGE_STEP, dy: 0 },
                    { label: '↑', dx: 0, dy: -NUDGE_STEP },
                    { label: '↓', dx: 0, dy: NUDGE_STEP },
                    { label: '→', dx: NUDGE_STEP, dy: 0 },
                  ] as const
                ).map((n) => (
                  <button
                    key={n.label}
                    type="button"
                    aria-label={`Nudge ${n.label}`}
                    onClick={() =>
                      updateElement(activeMeta.id, {
                        offsetX: activeTransform.offsetX + n.dx,
                        offsetY: activeTransform.offsetY + n.dy,
                      })
                    }
                    className="w-6 h-6 border border-[#3d332d] bg-[#1a161d] hover:border-[#e5c896] text-[10px] font-terminal text-[#ece1cf] cursor-pointer"
                  >
                    {n.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSnapToGrid((prev) => !prev)}
                  className={`px-1.5 py-0.5 border font-terminal text-[9.5px] cursor-pointer ${
                    snapToGrid
                      ? 'bg-[#102624] border-[#5eead4] text-[#5eead4]'
                      : 'bg-[#18141c] border-[#3d332d] text-[#9c8e7b]'
                  }`}
                >
                  SNAP {snapToGrid ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  onClick={() => handlePreset('compact')}
                  className="px-1.5 py-0.5 border border-[#3d332d] bg-[#18141c] hover:border-[#d6b26f] font-terminal text-[9.5px] text-[#cbbca6] cursor-pointer"
                >
                  80%
                </button>
                <button
                  type="button"
                  onClick={() => handlePreset('large')}
                  className="px-1.5 py-0.5 border border-[#3d332d] bg-[#18141c] hover:border-[#d6b26f] font-terminal text-[9.5px] text-[#cbbca6] cursor-pointer"
                >
                  122%
                </button>
              </div>
            </div>
          </div>
        ) : (
          <p className="py-2 font-terminal text-xs text-[#9c8e7b] text-center">
            Tap any highlighted element to adjust its position, size, and opacity.
          </p>
        )}

        {/* Footer Actions: Reset All / Cancel / Save */}
        <div className={`flex items-center justify-between gap-2 border-t border-[#2e2623] ${isCompactLandscape ? 'mt-1.5 pt-1.5' : 'mt-3 pt-2.5'}`}>
          <button
            type="button"
            data-testid="layout-reset-all-btn"
            onClick={handleResetAll}
            className="px-2.5 py-1 border border-[#523535] bg-[#211618] hover:bg-[#312023] font-terminal text-[10.5px] text-[#f2b8b5] cursor-pointer"
          >
            Reset All
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="layout-cancel-btn"
              onClick={onCancel}
              className="px-3 py-1 border border-[#453a34] bg-[#1a161c] hover:bg-[#27212a] font-terminal text-[10.5px] text-[#d6cab7] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="layout-save-btn"
              onClick={() => onSave(draftLayout)}
              className="px-3.5 py-1 border border-[#e5c896] bg-[#c84b44] hover:bg-[#dc5850] font-terminal text-[10.5px] font-bold text-[#fff8ef] cursor-pointer"
            >
              Save Layout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
