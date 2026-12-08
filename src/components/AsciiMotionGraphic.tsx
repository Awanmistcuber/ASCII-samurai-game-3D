import React, { useEffect, useRef, useState } from 'react';

export interface MotionChapter {
  id: string;
  num: string;
  shortLabel: string;
  kicker: string;
  headline: string;
  caption: string;
  accentHex: string;
  durationSec: number;
}

export const MOTION_CHAPTERS: readonly MotionChapter[] = [
  {
    id: 'dual-view',
    num: '01',
    shortLabel: 'Dual View',
    kicker: 'Real-Time Camera Morph',
    headline: '1P Raycast to 2.5D Isometric',
    caption: 'Press T at any instant to shift perspectives without interrupting combat or movement.',
    accentHex: '#5eead4',
    durationSec: 6.5,
  },
  {
    id: 'monuments',
    num: '02',
    shortLabel: 'Monuments',
    kicker: 'Walk-Inside Landmarks',
    headline: 'Explore 20 Monumental Wonders',
    caption: 'Step inside the Taj Mahal, Himeji Castle, and sacred halls in peaceful sanctuaries.',
    accentHex: '#fde047',
    durationSec: 6.5,
  },
  {
    id: 'combat',
    num: '03',
    shortLabel: 'Combat',
    headline: 'Wind, Flame & Thunder Blades',
    kicker: 'Elemental Stance Arts',
    caption: 'Chain parries, blade waves, and elemental reactions with ASCII particle bursts.',
    accentHex: '#fb923c',
    durationSec: 6.0,
  },
  {
    id: 'seasons',
    num: '04',
    shortLabel: 'Seasons',
    kicker: 'Living World Atmosphere',
    headline: 'Four Seasons & Dynamic Weather',
    caption: 'Sakura groves, autumn maples, winter snowdrifts, and cross-fading ambient audio.',
    accentHex: '#f9a8d4',
    durationSec: 6.0,
  },
];

interface AsciiMotionGraphicProps {
  activeChapter: number;
  onChapterChange: (index: number) => void;
  onSelectChapter: (index: number) => void;
  paused: boolean;
  onTogglePause: () => void;
  chapterJumpNonce: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ch: string;
  color: string;
  life: number;
  maxLife: number;
}

const ASCII_RAMP = " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#@$%&*+=/:;~';

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuart(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 8 * c * c * c * c : 1 - Math.pow(-2 * c + 2, 4) / 2;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function decodeAsciiText(target: string, progress: number, seed: number): string {
  const p = clamp01(progress);
  const revealed = Math.floor(p * target.length);
  let out = '';
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (ch === ' ') {
      out += ' ';
    } else if (i < revealed) {
      out += ch;
    } else if (i < revealed + 3 && p > 0.02) {
      const idx = Math.abs(Math.floor(seed * 19 + i * 7)) % SCRAMBLE_GLYPHS.length;
      out += SCRAMBLE_GLYPHS[idx];
    } else {
      out += ' ';
    }
  }
  return out;
}

export const AsciiMotionGraphic: React.FC<AsciiMotionGraphicProps> = ({
  activeChapter,
  onChapterChange,
  onSelectChapter,
  paused,
  onTogglePause,
  chapterJumpNonce,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lastJumpNonceRef = useRef<number>(chapterJumpNonce);
  const [chapterProgress, setChapterProgress] = useState(0);
  const [decodedHeadline, setDecodedHeadline] = useState(MOTION_CHAPTERS[0].headline);

  // Refs synced with props so the 60fps rAF loop never tears down
  const stateRef = useRef({
    chapter: activeChapter,
    chapterTime: 0,
    totalTime: 0,
    paused,
    particles: [] as BurstParticle[],
    lastSlashBeat: -1,
    reducedMotion: false,
  });

  useEffect(() => {
    stateRef.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    const manualJump = chapterJumpNonce !== lastJumpNonceRef.current;
    if (manualJump || stateRef.current.chapter !== activeChapter) {
      lastJumpNonceRef.current = chapterJumpNonce;
      stateRef.current.chapter = activeChapter;
      stateRef.current.chapterTime = 0;
      stateRef.current.lastSlashBeat = -1;
      stateRef.current.particles = [];
      setChapterProgress(0);
    }
  }, [activeChapter, chapterJumpNonce]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    stateRef.current.reducedMotion = Boolean(mq?.matches);

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const COLS = 88;
    const ROWS = 34;

    let cssW = 720;
    let cssH = 440;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      cssW = Math.max(360, Math.floor(rect.width));
      cssH = Math.max(260, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const drawAsciiCell = (
      col: number,
      row: number,
      ch: string,
      fg: string,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number,
      bg?: string
    ) => {
      const x = padX + col * cellW;
      const y = padY + row * cellH;
      if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, cellW + 0.5, cellH + 0.5);
      }
      if (ch !== ' ') {
        ctx.fillStyle = fg;
        ctx.fillText(ch, x + cellW * 0.5, y + cellH * 0.54);
      }
    };

    const drawAsciiString = (
      startCol: number,
      row: number,
      text: string,
      fg: string,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number,
      bg?: string
    ) => {
      for (let i = 0; i < text.length; i++) {
        const c = startCol + i;
        if (c < 0 || c >= COLS || row < 0 || row >= ROWS) continue;
        drawAsciiCell(c, row, text[i], fg, cellW, cellH, padX, padY, bg);
      }
    };

    const drawMotionCursor = (
      cx: number,
      cy: number,
      clicking: boolean,
      clickAge: number,
      accent: string
    ) => {
      // Expanding ASCII click ring (SaaS promo cursor interaction signature!)
      if (clickAge >= 0 && clickAge < 0.65) {
        const p = clickAge / 0.65;
        const r = 8 + easeOutCubic(p) * 30;
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      // Crisp geometric motion pointer
      ctx.save();
      ctx.translate(cx, cy);
      const scale = clicking ? 0.86 : 1.0;
      ctx.scale(scale, scale);
      ctx.fillStyle = '#f8f2e6';
      ctx.strokeStyle = '#0b0a0d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 17);
      ctx.lineTo(4.5, 13);
      ctx.lineTo(8.5, 20);
      ctx.lineTo(11, 18.5);
      ctx.lineTo(7, 11.5);
      ctx.lineTo(13, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const drawCalloutTag = (
      x: number,
      y: number,
      title: string,
      sub: string,
      accent: string,
      alpha: number
    ) => {
      if (alpha <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      ctx.font = '600 11px "JetBrains Mono", monospace';
      const w1 = ctx.measureText(title).width;
      ctx.font = '400 10px "JetBrains Mono", monospace';
      const w2 = ctx.measureText(sub).width;
      const boxW = Math.max(w1, w2) + 22;
      const boxH = 38;
      const bx = Math.max(12, Math.min(cssW - boxW - 12, x));
      const by = Math.max(12, Math.min(cssH - boxH - 12, y));

      ctx.fillStyle = 'rgba(10, 11, 16, 0.90)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, boxW, boxH);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = accent;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(title, bx + 11, by + 7);
      ctx.fillStyle = '#cfc5b4';
      ctx.font = '400 10px "JetBrains Mono", monospace';
      ctx.fillText(sub, bx + 11, by + 22);
      ctx.restore();
    };

    // -----------------------------------------------------------------------
    // SCENE 01: DUAL PERSPECTIVE MORPH (1P 3D RAYCAST -> CURSOR CLICK [T] -> 2.5D ISOMETRIC)
    // -----------------------------------------------------------------------
    const renderSceneDualView = (
      t: number,
      dur: number,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number
    ) => {
      const clickAt = 2.45;
      const morphP = easeInOutQuart(clamp01((t - clickAt) / 1.15));
      const splitCol = Math.floor((1 - morphP) * COLS);
      const bob = Math.sin(t * 3.1) * 0.6;
      const horizon = Math.floor(ROWS * 0.46 + bob);

      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const isIsoSide = col >= splitCol;
          if (!isIsoSide) {
            // LEFT SIDE: Live First-Person 3D Raycast ASCII Scene (Mt. Fuji twilight + Vermilion Torii + Stone Corridor)
            const nx = (col / COLS) * 2 - 1;
            const ny = (row - horizon) / (ROWS * 0.5);

            if (row < horizon) {
              // Twilight gradient sky + Mt. Fuji ASCII ridge + twinkling stars
              const fujiDist = Math.abs(col - COLS * 0.52);
              const fujiH = Math.max(0, 8.5 - fujiDist * 0.42);
              const aboveBase = horizon - row;
              if (aboveBase <= fujiH) {
                const snowCap = aboveBase > fujiH - 2.3;
                const ch = snowCap ? '^' : aboveBase > fujiH - 4.2 ? '/' : ':';
                const fg = snowCap ? '#e8f1fb' : '#586985';
                const bg = snowCap ? '#243146' : '#131926';
                drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, bg);
              } else {
                const starHash = ((col * 73 + row * 199) >>> 0) % 97;
                const isStar = starHash === 0 && row < horizon - 4;
                const ch = isStar ? (Math.sin(t * 4 + col) > 0 ? '*' : '.') : ' ';
                const skyTint = row < 5 ? '#0e1320' : row < 10 ? '#181a2c' : '#261e2e';
                drawAsciiCell(col, row, ch, '#f2e4c8', cellW, cellH, padX, padY, skyTint);
              }
            } else {
              // Perspective floor corridor with stone flagstones & golden lantern reflections
              const depth = Math.max(0.25, ny);
              const worldZ = 1.6 / depth + t * 2.2;
              const worldX = nx / depth;
              const onRoad = Math.abs(worldX) < 1.15;
              const seam = Math.abs((worldZ * 1.4) % 1) < 0.14;
              const ch = onRoad ? (seam ? '=' : '.') : ((Math.floor(worldZ) + Math.floor(worldX)) & 1) === 0 ? ',' : "'";
              const fade = clamp01(depth * 1.35);
              const fg = onRoad
                ? fade > 0.55
                  ? '#b8ab98'
                  : '#6d645c'
                : fade > 0.5
                  ? '#4f8c64'
                  : '#264636';
              const bg = onRoad ? '#1d191b' : '#101d17';
              drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, bg);
            }

            // Raycasted Edo Castle Walls framing left & right edges + central Vermilion Torii Gate
            const wallEdge = Math.floor(14 + Math.sin(t * 1.2) * 1.2);
            if (col < wallEdge || col >= COLS - wallEdge) {
              const distNorm = col < wallEdge ? col / wallEdge : (COLS - 1 - col) / wallEdge;
              const halfH = Math.floor((1.12 - distNorm * 0.45) * (ROWS * 0.46));
              if (row >= horizon - halfH && row <= horizon + halfH) {
                const v = (row - (horizon - halfH)) / Math.max(1, halfH * 2);
                const isEave = v < 0.14;
                const isTimber = v > 0.86 || Math.abs((col % 4) - 1) === 0;
                const ch = isEave ? '=' : isTimber ? '|' : '#';
                const fg = isEave ? '#dc5850' : isTimber ? '#8d7560' : '#d6cab8';
                const bg = isEave ? '#4a1b1b' : '#252124';
                drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, bg);
              }
            }

            // Iconic Center 3D Vermilion Torii Gate
            const toriiCx = Math.floor(COLS * 0.5);
            const dx = col - toriiCx;
            const topBeam = horizon - 8;
            const midBeam = horizon - 5;
            const inTop = row >= topBeam && row <= topBeam + 1 && Math.abs(dx) <= 13;
            const inMid = row === midBeam && Math.abs(dx) <= 10;
            const inPillar =
              (Math.abs(dx - 7) <= 1 || Math.abs(dx + 7) <= 1) &&
              row > topBeam &&
              row <= horizon + 7;
            if (inTop || inMid || inPillar) {
              const isCap = row === topBeam;
              const ch = inTop || inMid ? '=' : 'H';
              drawAsciiCell(
                col,
                row,
                ch,
                isCap ? '#f5d487' : '#ef5b4f',
                cellW,
                cellH,
                padX,
                padY,
                '#441618'
              );
            }
          } else {
            // RIGHT SIDE: 2.5D Isometric Hybrid Luminance-Mapped ASCII Diorama (deep-teal slate + ice-cyan highlights + crisp hero!)
            const cx = COLS * 0.52;
            const cy = ROWS * 0.52;
            const sx = (col - cx) / 5.2;
            const sy = (row - cy) / 2.6;
            const wx = 0.5 * (sx + sy) + Math.sin(t * 0.7) * 0.35;
            const wy = 0.5 * (sy - sx) - Math.cos(t * 0.7) * 0.25;
            const tx = Math.floor(wx);
            const ty = Math.floor(wy);

            // Multi-tiered stone terrace + raised shrine walls + recessed water moat
            const distCenter = Math.max(Math.abs(tx), Math.abs(ty));
            const isMoat = distCenter === 3;
            const isWall = (tx === -2 || ty === -2) && distCenter <= 2;
            const isTerrace = distCenter <= 2 && !isWall;
            const wave = Math.sin(wx * 2.5 + wy * 2.1 + t * 3.4);

            let lum = 0.24;
            let fg = '#2f6d7d';
            let bg = '#08141a';

            if (isWall) {
              const leftPlane = (wx - tx) < (wy - ty);
              lum = leftPlane ? 0.56 : 0.14;
              fg = leftPlane ? '#78c9db' : '#112a34';
              bg = leftPlane ? '#11303c' : '#060e12';
            } else if (isMoat) {
              lum = 0.42 + wave * 0.16;
              fg = '#5eead4';
              bg = '#08202c';
            } else if (isTerrace) {
              const stair = distCenter === 2;
              lum = stair ? 0.62 : 0.78 + Math.sin((tx + ty) * 1.4) * 0.08;
              fg = stair ? '#7cc5d6' : '#a8e6f5';
              bg = '#112c38';
            } else {
              lum = 0.28 + Math.sin(tx * 1.7 + ty * 1.3) * 0.08;
              fg = '#2c6876';
              bg = '#071318';
            }

            const rampIdx = Math.min(
              ASCII_RAMP.length - 1,
              Math.max(0, Math.floor(clamp01(lum) * ASCII_RAMP.length))
            );
            const ch = isWall && lum < 0.2 ? ' ' : isMoat ? (wave > 0.2 ? '~' : '=') : ASCII_RAMP[rampIdx];
            drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, bg);
          }

          // Luminous vertical wipe seam during camera morph transition
          if (morphP > 0.02 && morphP < 0.98 && Math.abs(col - splitCol) <= 1) {
            drawAsciiCell(
              col,
              row,
              col === splitCol ? '|' : ':',
              '#5eead4',
              cellW,
              cellH,
              padX,
              padY,
              '#0d333d'
            );
          }
        }
      }

      // Drifting sakura petals in 1P side
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(((i * 19 + t * (4 + (i % 3))) % Math.max(6, splitCol)));
        const py = Math.floor((i * 7 + t * 2.5) % (ROWS - 4)) + 2;
        if (px < splitCol - 1) {
          drawAsciiCell(px, py, i % 2 === 0 ? '*' : ',', '#f9a8d4', cellW, cellH, padX, padY);
        }
      }

      // Crisp foreground Samurai hero silhouette on the 2.5D Isometric side (Hybrid Compositing!)
      if (morphP > 0.35) {
        const heroAlpha = clamp01((morphP - 0.35) / 0.35);
        const hx = padX + COLS * 0.56 * cellW;
        const hy = padY + ROWS * 0.54 * cellH;
        const jumpOffset = Math.abs(Math.sin(t * 2.8)) * 12;

        ctx.save();
        ctx.globalAlpha = heroAlpha;
        // Contact shadow
        ctx.fillStyle = 'rgba(2, 8, 12, 0.72)';
        ctx.beginPath();
        ctx.ellipse(hx, hy + 8, 15, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        // Kaze cyan aura ring
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(hx, hy + 6, 20, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Samurai cloak & kasa straw hat
        ctx.fillStyle = '#18242e';
        ctx.strokeStyle = '#5eead4';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(hx - 10, hy + 4 - jumpOffset);
        ctx.lineTo(hx - 6, hy - 14 - jumpOffset);
        ctx.lineTo(hx + 6, hy - 14 - jumpOffset);
        ctx.lineTo(hx + 10, hy + 4 - jumpOffset);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Golden bamboo kasa hat
        ctx.fillStyle = '#e5c17b';
        ctx.beginPath();
        ctx.moveTo(hx - 14, hy - 14 - jumpOffset);
        ctx.lineTo(hx, hy - 25 - jumpOffset);
        ctx.lineTo(hx + 14, hy - 14 - jumpOffset);
        ctx.closePath();
        ctx.fill();
        // Katana blade glint
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx + 7, hy - 7 - jumpOffset);
        ctx.lineTo(hx + 24, hy - 17 - jumpOffset);
        ctx.stroke();
        ctx.restore();
      }

      // Simulated inline UI mode switch button that the motion cursor glides to and clicks!
      const btnX = cssW - 188;
      const btnY = 18;
      const btnW = 170;
      const btnH = 28;
      const isIsoActive = t >= clickAt;
      ctx.save();
      ctx.fillStyle = isIsoActive ? 'rgba(9, 32, 40, 0.94)' : 'rgba(18, 15, 20, 0.90)';
      ctx.fillRect(btnX, btnY, btnW, btnH);
      ctx.strokeStyle = isIsoActive ? '#5eead4' : '#7a6958';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(btnX, btnY, btnW, btnH);
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isIsoActive ? '#5eead4' : '#f0dfc2';
      ctx.fillText(isIsoActive ? '[2.5D ISOMETRIC]  [T]' : '[1P RAYCAST 3D]   [T]', btnX + btnW * 0.5, btnY + btnH * 0.5 + 0.5);
      ctx.restore();

      // Animated motion-graphic cursor gliding to the toggle button & clicking at t = clickAt
      const cursorMove = easeInOutQuart(clamp01((t - 0.9) / 1.35));
      const startX = cssW * 0.42;
      const startY = cssH * 0.68;
      const targetX = btnX + btnW * 0.52;
      const targetY = btnY + btnH * 0.55;
      const curX = startX + (targetX - startX) * cursorMove;
      const curY = startY + (targetY - startY) * cursorMove;
      const clicking = t >= clickAt - 0.08 && t <= clickAt + 0.14;
      if (t > 0.7 && t < dur - 0.4) {
        drawMotionCursor(curX, curY, clicking, t - clickAt, '#5eead4');
      }

      // Floating SaaS-style callout annotation
      const calloutAlpha = clamp01((t - 3.6) / 0.5);
      drawCalloutTag(
        20,
        cssH - 58,
        'HYBRID ASCII + CRISP HERO',
        'Shared world grid · Zero reset on toggle',
        '#5eead4',
        calloutAlpha
      );
    };

    // -----------------------------------------------------------------------
    // SCENE 02: WALK-INSIDE MONUMENTAL WONDERS (TAJ MAHAL EXTERIOR -> ZOOM THROUGH ARCH -> VAULTED INTERIOR)
    // -----------------------------------------------------------------------
    const renderSceneMonuments = (
      t: number,
      _dur: number,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number
    ) => {
      // Phase A (0..3.1s): Exterior Taj Mahal with Charbagh reflecting pool + push-in zoom
      // Phase B (3.1..6.5s): Walked inside Vaulted Domed Interior Chamber with radial ceiling ribs & cenotaph
      const insidePhase = t >= 3.1;
      const transFlash = Math.exp(-Math.pow((t - 3.1) / 0.24, 2));

      if (!insidePhase) {
        const push = easeInOutQuart(clamp01(t / 3.0));
        const scale = 1 + push * 0.48;
        const horizon = Math.floor(ROWS * 0.62);
        const cx = COLS * 0.5;

        for (let row = 0; row < ROWS; row++) {
          for (let col = 0; col < COLS; col++) {
            const dx = (col - cx) / scale;
            const dy = (row - horizon) / scale;

            if (row >= horizon) {
              // Charbagh reflecting pool down center + sandstone garden paths
              const poolHalfW = (5 + (row - horizon) * 0.55) * scale;
              if (Math.abs(col - cx) < poolHalfW) {
                const ripple = Math.sin(col * 0.7 + row * 1.2 - t * 4.5);
                const ch = ripple > 0.35 ? '~' : ripple < -0.35 ? '=' : '.';
                const fg = Math.abs(col - cx) < poolHalfW * 0.35 ? '#bae6fd' : '#38bdf8';
                drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, '#0b2538');
              } else {
                const ch = ((col + row) & 1) === 0 ? '.' : ':';
                drawAsciiCell(col, row, ch, '#c99b66', cellW, cellH, padX, padY, '#2b1e16');
              }
              continue;
            }

            // Twilight golden sky
            const skyBg = row < 6 ? '#141222' : row < 13 ? '#241b2e' : '#3d2834';
            drawAsciiCell(col, row, ' ', '#fff', cellW, cellH, padX, padY, skyBg);

            // 4 slender Makrana marble minarets
            const adx = Math.abs(dx);
            const inOuterMinaret = Math.abs(adx - 24) < 1.35 && dy > -14 && dy <= 0;
            const inInnerMinaret = Math.abs(adx - 16.5) < 1.05 && dy > -12 && dy <= 0;
            if (inOuterMinaret || inInnerMinaret) {
              const isBand = Math.abs((dy * 0.9) % 3) < 0.45;
              drawAsciiCell(
                col,
                row,
                isBand ? '=' : '|',
                isBand ? '#fde047' : '#f4eee2',
                cellW,
                cellH,
                padX,
                padY,
                '#575049'
              );
              continue;
            }

            // Main ivory marble mausoleum body + bulbous central onion dome
            const inBody = adx <= 13 && dy > -10 && dy <= 0;
            const domeY = dy + 10; // <= 0 above roofline
            const domeR =
              domeY <= 0 && domeY > -9.5
                ? Math.sin(clamp01(-domeY / 9.5) * Math.PI) * 7.8 + (domeY > -3 ? 1.5 : 0)
                : 0;
            const inDome = domeY <= 0 && domeY > -9.5 && adx <= domeR;
            const inFinial = adx < 0.7 && dy <= -19.5 && dy > -22.5;

            if (inFinial) {
              drawAsciiCell(col, row, dy < -21.2 ? '*' : '|', '#fde047', cellW, cellH, padX, padY);
            } else if (inDome) {
              const shade = clamp01(1 - adx / Math.max(1, domeR) * 0.55);
              const ch = shade > 0.72 ? '@' : shade > 0.45 ? 'O' : '#';
              drawAsciiCell(
                col,
                row,
                ch,
                shade > 0.65 ? '#fffdf8' : '#dfd6c5',
                cellW,
                cellH,
                padX,
                padY,
                '#5a534c'
              );
            } else if (inBody) {
              // Pointed central Mughal Iwan archway opening straight into glowing golden interior!
              const archTop = -7.6 + (adx * adx) * 0.14;
              const inArch = adx < 4.2 && dy > archTop;
              const inSideNiche = Math.abs(adx - 8.5) < 1.8 && dy > -7.2 && dy < -1.5;
              if (inArch) {
                const glow = clamp01(1 - adx / 4.2);
                drawAsciiCell(
                  col,
                  row,
                  glow > 0.65 ? '*' : ':',
                  '#fde047',
                  cellW,
                  cellH,
                  padX,
                  padY,
                  '#3a2a18'
                );
              } else if (inSideNiche) {
                drawAsciiCell(col, row, 'n', '#94a3b8', cellW, cellH, padX, padY, '#26303d');
              } else {
                const isFrieze = Math.abs(dy + 9.5) < 0.7 || Math.abs(dy + 0.5) < 0.6;
                drawAsciiCell(
                  col,
                  row,
                  isFrieze ? '=' : '#',
                  isFrieze ? '#fde047' : '#f2eadc',
                  cellW,
                  cellH,
                  padX,
                  padY,
                  '#4b453e'
                );
              }
            }
          }
        }

        drawCalloutTag(
          20,
          18,
          'TAJ MAHAL · AGRA, INDIA',
          'Approaching grand southern archway',
          '#fde047',
          easeOutCubic(clamp01(t / 0.6))
        );
      } else {
        // WALKED INSIDE: Vaulted Ribbed Dome Ceiling + Ornate Marble Walls + Octagonal Jali Cenotaph Centerpiece!
        const lt = t - 3.1;
        const horizon = Math.floor(ROWS * 0.52);
        const cx = COLS * 0.5;
        const pulse = 0.86 + 0.14 * Math.sin(lt * 3.5);

        for (let row = 0; row < ROWS; row++) {
          for (let col = 0; col < COLS; col++) {
            const nx = (col - cx) / (COLS * 0.5);
            const ny = (row - horizon) / (ROWS * 0.5);

            if (row < horizon - 6) {
              // Radial vaulted dome ceiling with glowing golden oculus chandelier!
              const rDist = Math.hypot(nx * 1.4, (row - 3) / 10);
              const ang = Math.atan2((row - 3) / 10, nx * 1.4);
              if (rDist < 0.24) {
                drawAsciiCell(col, row, rDist < 0.12 ? '*' : 'O', '#fef08a', cellW, cellH, padX, padY, '#5c4116');
              } else {
                const rib = Math.abs(Math.sin(ang * 8)) < 0.16;
                const ring = Math.abs((rDist * 5) % 1 - 0.5) < 0.1;
                const ch = rib ? '/' : ring ? '=' : ':';
                drawAsciiCell(
                  col,
                  row,
                  ch,
                  rib || ring ? '#f5c556' : '#c8bca8',
                  cellW,
                  cellH,
                  padX,
                  padY,
                  '#2d221c'
                );
              }
            } else if (row >= horizon + 6) {
              // Inlaid Makrana marble mosaic floor + central gold medallion
              const rFloor = Math.hypot(nx * 1.5, (row - horizon - 10) / 7);
              const onMedallion = Math.abs(rFloor - 0.72) < 0.12 || rFloor < 0.28;
              const checker = ((col >> 1) + row) % 2 === 0;
              drawAsciiCell(
                col,
                row,
                onMedallion ? '*' : checker ? '.' : '+',
                onMedallion ? '#fde047' : '#d8cebe',
                cellW,
                cellH,
                padX,
                padY,
                onMedallion ? '#423118' : checker ? '#2a2622' : '#211e1b'
              );
            } else {
              // Towering interior marble chamber walls with carved niches
              const niche = Math.abs(((col + 3) % 10) - 5) < 2 && row > horizon - 4 && row < horizon + 4;
              const cornice = row === horizon - 6 || row === horizon + 5;
              const ch = cornice ? '=' : niche ? 'n' : '#';
              drawAsciiCell(
                col,
                row,
                ch,
                cornice ? '#fde047' : niche ? '#94a3b8' : '#e8e0d2',
                cellW,
                cellH,
                padX,
                padY,
                niche ? '#242d38' : '#3a342e'
              );
            }
          }
        }

        // Octagonal pierced marble jali cenotaph centerpiece in center of hall
        const cLeft = Math.floor(cx - 11);
        const cRight = Math.floor(cx + 11);
        for (let row = horizon - 4; row <= horizon + 7; row++) {
          for (let col = cLeft; col <= cRight; col++) {
            const isBase = row >= horizon + 5;
            const isBorder = col === cLeft || col === cRight || row === horizon - 4;
            const isLattice = !isBase && !isBorder && Math.abs(col - cx) < 6 && row > horizon - 2 && row < horizon + 4;
            const ch = isBase ? '=' : isBorder ? 'H' : isLattice ? (pulse > 0.9 ? '*' : '+') : '#';
            const fg = isLattice ? '#fde047' : isBase ? '#cbd5e1' : '#f8f4ec';
            const bg = isLattice ? '#4a3614' : '#4a4642';
            drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, bg);
          }
        }
        // Hanging sanctuary brass lamp directly above centerpiece
        for (let row = 5; row <= horizon - 5; row++) {
          drawAsciiCell(
            Math.floor(cx),
            row,
            row === horizon - 5 ? '*' : '|',
            '#fef08a',
            cellW,
            cellH,
            padX,
            padY
          );
        }

        drawCalloutTag(
          20,
          cssH - 56,
          'PEACEFUL SANCTUARY · INSIDE HALL',
          'Zero enemies · Vaulted dome ceiling & cenotaph',
          '#5eead4',
          easeOutCubic(clamp01(lt / 0.5))
        );
      }

      // Soft warm doorway transition bloom pulse
      if (transFlash > 0.04) {
        ctx.save();
        ctx.fillStyle = `rgba(254, 240, 138, ${(transFlash * 0.45).toFixed(3)})`;
        ctx.fillRect(0, 0, cssW, cssH);
        ctx.restore();
      }
    };

    // -----------------------------------------------------------------------
    // SCENE 03: ELEMENTAL STANCES & BURST PARTICLE COMBAT (KAZE -> HI -> RAI)
    // -----------------------------------------------------------------------
    const renderSceneCombat = (
      t: number,
      dt: number,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number
    ) => {
      const stances = [
        { key: '1', name: 'KAZE · WIND', color: '#5eead4', bg: '#092226', glyphs: ['~', '/', '*', '+'] },
        { key: '2', name: 'HI · FLAME', color: '#fb923c', bg: '#27120c', glyphs: ['*', '^', '#', '+'] },
        { key: '3', name: 'RAI · THUNDER', color: '#c084fc', bg: '#1c102a', glyphs: ['Z', '/', '*', '!'] },
      ];
      const beatLen = 1.9;
      const shiftedT = t + 0.45;
      const beatIdx = Math.min(2, Math.floor(shiftedT / beatLen));
      const effLocalBeat = (shiftedT % beatLen) / beatLen;
      const st = stances[beatIdx];

      // Trigger particle burst when blade slash hits yokai silhouette!
      if (effLocalBeat > 0.44 && stateRef.current.lastSlashBeat !== beatIdx) {
        stateRef.current.lastSlashBeat = beatIdx;
        for (let i = 0; i < 42; i++) {
          const ang = (Math.PI * 2 * i) / 42 + Math.random() * 0.25;
          const spd = 8 + Math.random() * 24;
          stateRef.current.particles.push({
            x: COLS * 0.68,
            y: ROWS * 0.52,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.55 - 4,
            ch: st.glyphs[i % st.glyphs.length],
            color: i % 3 === 0 ? '#fef08a' : st.color,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.5,
          });
        }
      }

      // Atmospheric moonlit dojo backdrop & tatami stone arena floor (moon framed right of top stance tabs)
      const moonCx = COLS * 0.78;
      const moonCy = 6;
      for (let row = 0; row < ROWS; row++) {
        for (let col = 0; col < COLS; col++) {
          const isFloor = row > ROWS * 0.64;
          if (isFloor) {
            const gridLine = row % 3 === 0 || (col + row) % 7 === 0;
            const ch = gridLine ? '-' : '.';
            drawAsciiCell(col, row, ch, '#564d47', cellW, cellH, padX, padY, '#151217');
            continue;
          }
          // Subtle moon & distant dojo eaves in upper arena
          const moonD = Math.hypot((col - moonCx) * 0.62, row - moonCy);
          const isHorizonRidge = row === Math.floor(ROWS * 0.64);
          const isDojoPillar = (col === 11 || col === COLS - 12) && row > 6;
          const isDojoBeam = row === 7 && col >= 9 && col <= COLS - 10;
          if (moonD < 3.4) {
            const ch = moonD < 1.8 ? 'O' : ':';
            drawAsciiCell(col, row, ch, '#e7dec9', cellW, cellH, padX, padY, '#221f2c');
          } else if (isDojoBeam || isDojoPillar) {
            drawAsciiCell(col, row, isDojoBeam ? '=' : '|', '#3e3336', cellW, cellH, padX, padY, '#141118');
          } else if (isHorizonRidge) {
            drawAsciiCell(col, row, '=', '#463b38', cellW, cellH, padX, padY, '#121015');
          } else {
            // Drifting elemental wind sparks across dark night sky
            const sparkHash = ((Math.floor(col + t * 9) * 19 + row * 37) >>> 0) % 67;
            const ch = sparkHash === 0 ? '~' : ((col * 17 + row * 31) % 53 === 0 ? '.' : ' ');
            const fg = sparkHash === 0 ? st.color : '#332e3d';
            drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, '#0c0b12');
          }
        }
      }

      // Left: Animated ASCII Samurai Warrior
      const samX = Math.floor(COLS * 0.26 + (effLocalBeat > 0.35 && effLocalBeat < 0.64 ? 6 : 0));
      const samY = Math.floor(ROWS * 0.46);
      const samuraiArt = [
        '    _/\\_    ',
        '   /====\\   ',
        '    [oo]    ',
        '   /|##|\\   ',
        '  / |==| \\==',
        '    /  \\    ',
        '   /    \\   ',
      ];
      for (let r = 0; r < samuraiArt.length; r++) {
        drawAsciiString(samX - 6, samY - 2 + r, samuraiArt[r], '#f5ede0', cellW, cellH, padX, padY);
      }

      // Sweeping Diagonal Elemental Katana Slash Arc across the middle!
      if (effLocalBeat > 0.22 && effLocalBeat < 0.74) {
        const arcP = (effLocalBeat - 0.22) / 0.52;
        const arcCenter = COLS * (0.34 + arcP * 0.36);
        for (let r = -8; r <= 8; r++) {
          const col = Math.floor(arcCenter + Math.cos((r / 8) * 1.4) * 5);
          const row = Math.floor(ROWS * 0.5 + r * 0.72);
          if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
            drawAsciiCell(col, row, r % 2 === 0 ? ')' : '/', st.color, cellW, cellH, padX, padY, st.bg);
            if (col - 1 >= 0) {
              drawAsciiCell(col - 1, row, '*', '#fef08a', cellW, cellH, padX, padY);
            }
          }
        }
      }

      // Right: Spectral Oni Yokai dissolving on impact
      if (effLocalBeat < 0.5) {
        const shake = effLocalBeat > 0.38 ? (Math.sin(t * 70) > 0 ? 1 : -1) : 0;
        const oniX = Math.floor(COLS * 0.68) + shake;
        const oniY = Math.floor(ROWS * 0.43);
        const oniArt = [
          '  /\\    /\\  ',
          '  \\######/  ',
          '  | @  @ |  ',
          '  |  vv  |  ',
          ' /|######|\\ ',
          '  | |  | |  ',
          '  /_/  \\_\\  ',
        ];
        const hitColor = effLocalBeat > 0.38 ? '#ffffff' : '#ef4444';
        for (let r = 0; r < oniArt.length; r++) {
          drawAsciiString(oniX - 6, oniY - 2 + r, oniArt[r], hitColor, cellW, cellH, padX, padY);
        }
      }

      // Step & render physics-driven ASCII death burst particles
      const parts = stateRef.current.particles;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          parts.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 18 * dt;
        const col = Math.floor(p.x);
        const row = Math.floor(p.y);
        if (col >= 0 && col < COLS && row >= 0 && row < ROWS) {
          drawAsciiCell(col, row, p.ch, p.color, cellW, cellH, padX, padY);
        }
      }

      // Interactive-looking Stance Selector Bar inside the motion reel
      const barY = 18;
      for (let i = 0; i < stances.length; i++) {
        const bx = 20 + i * 134;
        const active = i === beatIdx;
        ctx.save();
        ctx.fillStyle = active ? 'rgba(26, 22, 30, 0.94)' : 'rgba(13, 12, 16, 0.82)';
        ctx.fillRect(bx, barY, 124, 26);
        ctx.strokeStyle = active ? stances[i].color : '#3a312c';
        ctx.lineWidth = active ? 1.4 : 1;
        ctx.strokeRect(bx, barY, 124, 26);
        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = active ? stances[i].color : '#9c8f7d';
        ctx.fillText(`[${stances[i].key}] ${stances[i].name}`, bx + 62, barY + 13.5);
        ctx.restore();
      }

      drawCalloutTag(
        cssW - 252,
        cssH - 58,
        `${st.name} · BURST FINISHER`,
        '18 Yokai & Sacred Creatures · Distinct bursts',
        st.color,
        0.95
      );
    };

    // -----------------------------------------------------------------------
    // SCENE 04: 4-PANEL SEASONAL CYCLE & LIVING ATMOSPHERE + END CARD REVEAL
    // -----------------------------------------------------------------------
    const renderSceneSeasons = (
      t: number,
      _dur: number,
      cellW: number,
      cellH: number,
      padX: number,
      padY: number
    ) => {
      const panelDefs = [
        { label: 'SPRING', sub: 'Sakura Canopy', fg: '#f9a8d4', ground: '#3e6e4d', bg: '#16111c', glyph: '*' },
        { label: 'SUMMER', sub: 'Bamboo Mist', fg: '#6ee7b7', ground: '#2f6a46', bg: '#0c1814', glyph: '|' },
        { label: 'AUTUMN', sub: 'Momiji Drift', fg: '#fb923c', ground: '#8c4c28', bg: '#1b110d', glyph: ',' },
        { label: 'WINTER', sub: 'Snow Buildup', fg: '#bae6fd', ground: '#cbd5e1', bg: '#0d1522', glyph: '*' },
      ];

      const panelCols = Math.floor(COLS / 4);
      for (let p = 0; p < 4; p++) {
        const def = panelDefs[p];
        const reveal = easeOutCubic(clamp01((t - p * 0.14) / 0.38));
        const startC = p * panelCols;
        const endC = p === 3 ? COLS : (p + 1) * panelCols;
        const revealRows = Math.floor(ROWS * reveal);

        for (let row = 0; row < ROWS; row++) {
          for (let col = startC; col < endC; col++) {
            const isDivider = col === startC && p > 0;
            if (isDivider) {
              drawAsciiCell(col, row, '|', '#3e3530', cellW, cellH, padX, padY, '#0b0a0d');
              continue;
            }
            if (row >= revealRows) {
              // Crisp dark wireframe placeholder before stagger wipe finishes
              const ch = row === revealRows ? '=' : ((col + row) % 6 === 0 ? '.' : ' ');
              drawAsciiCell(col, row, ch, row === revealRows ? def.fg : '#1e1b24', cellW, cellH, padX, padY, '#0a0a0f');
              continue;
            }
            const localC = col - startC;
            const isGround = row > ROWS * 0.68;
            let ch = ' ';
            let fg = def.fg;

            if (isGround) {
              ch = p === 3 ? '~' : ((col + row) & 1) === 0 ? '.' : '_';
              fg = def.ground;
            } else {
              // Season-authentic animated ASCII trees/particles
              const treeCx = Math.floor(panelCols * 0.5);
              if (p === 0) {
                // Spring: Cherry blossom tree canopy + blossoms strictly within tree radius!
                const blob = Math.hypot((localC - treeCx) * 0.8, (row - 11) * 1.15);
                if (blob < 5.5) {
                  ch = blob < 2.8 ? '*' : '@';
                } else if (Math.abs(localC - treeCx) <= 1 && row >= 15 && row <= ROWS * 0.68) {
                  ch = '|';
                  fg = '#9c7860';
                } else if (Math.abs(localC - treeCx) <= 7 && row > 12) {
                  const drift = Math.floor(row - t * 4.5 + col * 3);
                  if (((drift * 13 + col * 7) & 31) === 0) ch = ',';
                }
              } else if (p === 1) {
                // Summer: Swaying green bamboo stalks + fronds
                const sway = Math.round(Math.sin(t * 2.4 + row * 0.2) * 0.8);
                if (
                  (localC === 5 + sway || localC === 11 + sway || localC === 16 + sway) &&
                  row > 5
                ) {
                  ch = row % 4 === 0 ? '=' : '|';
                } else if (
                  row > 6 &&
                  row < 20 &&
                  row % 5 === 0 &&
                  (localC === 6 + sway || localC === 10 + sway || localC === 17 + sway)
                ) {
                  ch = localC % 2 === 0 ? '/' : '\\';
                  fg = '#34d399';
                }
              } else if (p === 2) {
                // Autumn: Crimson Japanese maple canopy + swirling momiji leaves
                const blob = Math.hypot((localC - treeCx) * 0.85, (row - 11) * 1.2);
                if (blob < 5.0) {
                  ch = blob < 2.5 ? '%' : '#';
                  fg = (col + row) % 3 === 0 ? '#f87171' : '#fb923c';
                } else if (Math.abs(localC - treeCx) <= 1 && row >= 15 && row <= ROWS * 0.68) {
                  ch = '|';
                  fg = '#7c5338';
                } else {
                  const fx = Math.floor(localC + t * 5 + row * 0.6);
                  const fy = Math.floor(row - t * 3.5);
                  if (((fx * 19 + fy * 11) >>> 0) % 27 === 0) {
                    ch = (col + row) % 2 === 0 ? '*' : ',';
                    fg = (col + row) % 3 === 0 ? '#f87171' : '#fb923c';
                  }
                }
              } else {
                // Winter: Snow-laden pine silhouette + falling snow
                const pineHalfW = row >= 8 && row <= 20 ? Math.floor((row - 7) * 0.48) : -1;
                if (pineHalfW >= 0 && Math.abs(localC - treeCx) <= pineHalfW) {
                  ch = row % 3 === 0 ? '^' : '*';
                  fg = row % 3 === 0 ? '#f1f5f9' : '#7dd3fc';
                } else if (Math.abs(localC - treeCx) <= 1 && row > 20 && row <= ROWS * 0.68) {
                  ch = '|';
                  fg = '#64748b';
                } else {
                  const sy = Math.floor(row - t * 6.0);
                  if (((localC * 23 + sy * 17) >>> 0) % 19 === 0) {
                    ch = (col + row) % 3 === 0 ? '*' : '.';
                  }
                }
              }
            }
            drawAsciiCell(col, row, ch, fg, cellW, cellH, padX, padY, def.bg);
          }
        }

        // Clean season label at top of each unfolding panel
        if (reveal > 0.6) {
          const px = padX + (startC + 1.5) * cellW;
          const py = 20;
          ctx.save();
          ctx.globalAlpha = clamp01((reveal - 0.6) / 0.4);
          ctx.font = '700 11px "JetBrains Mono", monospace';
          ctx.fillStyle = def.fg;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(def.label, px, py);
          ctx.font = '400 9.5px "JetBrains Mono", monospace';
          ctx.fillStyle = '#bfb4a2';
          ctx.fillText(def.sub, px, py + 15);
          ctx.restore();
        }
      }

      // Kinetic end-card lockup during final 1.8s before seamless loop
      if (t > 3.9) {
        const endP = easeOutCubic(clamp01((t - 3.9) / 0.7));
        const boxW = Math.min(370, cssW - 48);
        const boxH = 82;
        const bx = (cssW - boxW) * 0.5;
        const by = (cssH - boxH) * 0.5;

        ctx.save();
        ctx.globalAlpha = endP;
        ctx.fillStyle = 'rgba(11, 10, 14, 0.94)';
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = '#c84b44';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(bx, by, boxW, boxH);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#f6efe2';
        ctx.font = '700 22px "Cinzel", Georgia, serif';
        ctx.fillText(decodeAsciiText('KAZE NO KEN', endP * 1.2, t * 2), cssW * 0.5, by + 33);
        ctx.fillStyle = '#d4c3a8';
        ctx.font = '400 10.5px "JetBrains Mono", monospace';
        ctx.fillText('10 REALMS · 1P 3D + 2.5D ISOMETRIC · PURE ASCII', cssW * 0.5, by + 58);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.25, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = stateRef.current;

      const curChapter = MOTION_CHAPTERS[s.chapter] ?? MOTION_CHAPTERS[0];
      if (!s.paused && !s.reducedMotion) {
        s.chapterTime += rawDt;
        s.totalTime += rawDt;
        if (s.chapterTime >= curChapter.durationSec) {
          s.chapterTime = 0;
          s.chapter = (s.chapter + 1) % MOTION_CHAPTERS.length;
          s.lastSlashBeat = -1;
          s.particles = [];
          onChapterChange(s.chapter);
        }
      } else if (s.reducedMotion) {
        // Still display a clean settled keyframe when reduced motion is preferred
        s.chapterTime = curChapter.durationSec * 0.62;
      }

      const activeSpec = MOTION_CHAPTERS[s.chapter] ?? MOTION_CHAPTERS[0];
      const normP = clamp01(s.chapterTime / activeSpec.durationSec);

      // Update React progress bar & decoded headline at ~20Hz (smooth, minimal React churn)
      uiSyncAccum += rawDt;
      if (uiSyncAccum >= 0.05) {
        uiSyncAccum = 0;
        setChapterProgress(normP);
        setDecodedHeadline(
          decodeAsciiText(activeSpec.headline, clamp01(s.chapterTime / 0.42), s.totalTime)
        );
      }

      // Render high-DPI crisp ASCII Canvas frame
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#09090d';
      ctx.fillRect(0, 0, cssW, cssH);

      const padX = 10;
      const padY = 10;
      const cellW = (cssW - padX * 2) / COLS;
      const cellH = (cssH - padY * 2) / ROWS;
      const fontSize = Math.max(8, Math.floor(Math.min(cellH * 0.92, cellW * 1.55)));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (s.chapter === 0) {
        renderSceneDualView(s.chapterTime, activeSpec.durationSec, cellW, cellH, padX, padY);
      } else if (s.chapter === 1) {
        renderSceneMonuments(s.chapterTime, activeSpec.durationSec, cellW, cellH, padX, padY);
      } else if (s.chapter === 2) {
        renderSceneCombat(s.chapterTime, rawDt, cellW, cellH, padX, padY);
      } else {
        renderSceneSeasons(s.chapterTime, activeSpec.durationSec, cellW, cellH, padX, padY);
      }

      // Subtle CRT vignette & chapter entrance/exit fade for slick motion-graphic polish
      const fadeIn = clamp01(s.chapterTime / 0.25);
      const fadeOut = clamp01((activeSpec.durationSec - s.chapterTime) / 0.25);
      const edgeFade = 1 - Math.min(fadeIn, fadeOut);
      if (edgeFade > 0.01 && !s.reducedMotion) {
        ctx.fillStyle = `rgba(9, 9, 13, ${(edgeFade * 0.75).toFixed(3)})`;
        ctx.fillRect(0, 0, cssW, cssH);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [onChapterChange]);

  const current = MOTION_CHAPTERS[activeChapter] ?? MOTION_CHAPTERS[0];

  return (
    <div
      data-testid="ascii-motion-stage"
      className="flex flex-col h-full border border-[#352d28] bg-[#0d0c11]/95 overflow-hidden"
    >
      {/* Motion Reel Window Header (clean unboxed metadata + single Play/Pause control) */}
      <div className="flex items-center justify-between gap-4 px-5 py-3 border-b border-[#29221e] bg-[#110f16]">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="font-terminal text-xs font-semibold tabular-nums shrink-0"
            style={{ color: current.accentHex }}
          >
            {current.num} / 04
          </span>
          <span className="text-[#4c423b]" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-medium text-[#d8cdbc] truncate">
            {current.kicker}
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePause();
          }}
          aria-label={paused ? 'Play Showcase' : 'Pause Showcase'}
          className="px-3 py-1 text-xs font-terminal text-[#d9cebc] hover:text-[#ffffff] border border-[#3a312c] hover:border-[#78685a] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
        >
          {paused ? 'Play Reel' : 'Pause Reel'}
        </button>
      </div>

      {/* Live 60fps ASCII Motion-Graphic Canvas Viewport */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-[300px] lg:min-h-[370px] w-full bg-[#09090d] overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          aria-label="Kaze no Ken live ASCII motion graphic showcase"
          className="block w-full h-full"
        />
      </div>

      {/* Kinetic Caption & Interactive 4-Chapter Scrubber Timeline */}
      <div className="px-5 py-4 border-t border-[#29221e] bg-[#100e15] shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-3.5 sm:h-[52px]">
          <h2
            className="font-display text-base md:text-lg font-bold tracking-wide text-[#f6efe2] leading-snug sm:max-w-[52%]"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {decodedHeadline}
          </h2>
          <p className="text-xs text-[#aba08e] sm:max-w-[46%] leading-relaxed">
            {current.caption}
          </p>
        </div>

        {/* 4 Interactive Chapter Progress Segments (compositor-only scaleX fill) */}
        <div className="grid grid-cols-4 gap-2.5" role="tablist" aria-label="Showcase chapters">
          {MOTION_CHAPTERS.map((ch, idx) => {
            const isActive = idx === activeChapter;
            const isPast = idx < activeChapter;
            const scale = isPast ? 1 : isActive ? chapterProgress : 0;
            return (
              <button
                key={ch.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectChapter(idx);
                }}
                className="group text-left pt-2 pb-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5ede0]"
              >
                <div className="h-[2px] w-full bg-[#2a2420] overflow-hidden mb-2">
                  <div
                    className="h-full w-full origin-left"
                    style={{
                      backgroundColor: ch.accentHex,
                      transform: `scaleX(${scale.toFixed(4)})`,
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5 font-terminal text-[11px] whitespace-nowrap overflow-hidden">
                  <span
                    className="tabular-nums shrink-0"
                    style={{ color: isActive ? ch.accentHex : '#7d7265' }}
                  >
                    {ch.num}
                  </span>
                  <span
                    className={
                      isActive
                        ? 'text-[#f4ecde] font-semibold truncate'
                        : 'text-[#8e8273] group-hover:text-[#d8cdbc] truncate'
                    }
                  >
                    {ch.shortLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
