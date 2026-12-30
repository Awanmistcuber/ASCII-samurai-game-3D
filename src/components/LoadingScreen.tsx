import React, { useEffect, useRef, useState } from 'react';
import {
  sampleCanyonBridgePoint,
  sampleCanyonRiverCenterX,
} from '../engine/preloadWarmup';

export interface LoadingScreenProps {
  /** Real background warmup progress from 0 to 1. */
  progress: number;
  /** Plain-language current loading stage description. */
  stage: string;
  /** True once real background warmup has completed all steps. */
  ready: boolean;
  /** Called after the samurai finishes crossing and the screen fades out. */
  onComplete: () => void;
}

interface BoulderSpec {
  nx: number;
  ny: number;
  rx: number;
  ry: number;
  seed: number;
}

interface FireflySpec {
  homeNx: number;
  homeNy: number;
  driftX: number;
  driftY: number;
  phase: number;
  blinkSpeed: number;
  driftSpeed: number;
  paleSage: boolean;
}

interface NeedleBladeSpec {
  nx: number;
  ny: number;
  segments: number; // 3 or 4 stacked sharp ASCII blade strokes
  baseAngle: number; // subtle wild grass lean variation (radians)
  phase: number;
  tier: 0 | 1 | 2; // 0 = deep dark shadow, 1 = mid sage-emerald, 2 = bright light green
  glyphKind: 0 | 1 | 2; // 0 = '/', 1 = '|', 2 = '\'
  scale: number;
}

interface MistMoteSpec {
  x: number;
  y: number;
  vx: number;
  vy: number;
  glyph: string;
  tint: string;
  phase: number;
}

interface StarSpec {
  nx: number;
  ny: number;
  glyph: string;
  phase: number;
  speed: number;
}

const FONT_FAMILY =
  '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

const RIVER_BOULDERS: readonly BoulderSpec[] = [
  { nx: 0.72, ny: 0.24, rx: 0.042, ry: 0.036, seed: 11 },
  { nx: 0.81, ny: 0.29, rx: 0.032, ry: 0.028, seed: 23 },
  { nx: 0.66, ny: 0.32, rx: 0.028, ry: 0.024, seed: 37 },
  { nx: 0.89, ny: 0.16, rx: 0.038, ry: 0.032, seed: 43 },
  { nx: 0.76, ny: 0.39, rx: 0.026, ry: 0.022, seed: 59 },
  { nx: 0.61, ny: 0.21, rx: 0.030, ry: 0.026, seed: 71 },
  { nx: 0.42, ny: 0.73, rx: 0.038, ry: 0.032, seed: 83 },
  { nx: 0.26, ny: 0.84, rx: 0.046, ry: 0.038, seed: 97 },
  { nx: 0.14, ny: 0.90, rx: 0.034, ry: 0.030, seed: 109 },
  { nx: 0.50, ny: 0.83, rx: 0.030, ry: 0.026, seed: 127 },
];

const POST_T_VALUES: readonly number[] = [
  0.03, 0.13, 0.23, 0.34, 0.45, 0.56, 0.66, 0.76, 0.86, 0.96,
];

const LANTERN_POST_INDICES = new Set([1, 3, 5, 7]);

function hashCell(a: number, b: number): number {
  let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function riverHalfWidthAt(ny: number): number {
  return 0.145 + ny * 0.10 + Math.sin(ny * 10.5) * 0.016;
}

function createMistMotes(count: number): MistMoteSpec[] {
  const out: MistMoteSpec[] = [];
  let s = 29173;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const glyphs = ['.', '*', 'o', ','];
  const tints = [
    'rgba(226, 232, 240, 0.38)',
    'rgba(187, 247, 208, 0.36)',
    'rgba(254, 249, 195, 0.34)',
    'rgba(167, 243, 208, 0.32)',
  ];
  for (let i = 0; i < count; i++) {
    out.push({
      x: rand(),
      y: rand(),
      vx: -0.022 - rand() * 0.025,
      vy: 0.018 + rand() * 0.024,
      glyph: glyphs[i % glyphs.length],
      tint: tints[i % tints.length],
      phase: rand() * Math.PI * 2,
    });
  }
  return out;
}

function createNightStars(count: number): StarSpec[] {
  const out: StarSpec[] = [];
  let s = 48271;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    out.push({
      nx: 0.56 + rand() * 0.42,
      ny: rand() * 0.22,
      glyph: i % 5 === 0 ? '*' : i % 3 === 0 ? '+' : '.',
      phase: rand() * Math.PI * 2,
      speed: 0.8 + rand() * 1.4,
    });
  }
  return out;
}

/**
 * Generates overlapping needle-thin tall grass tufts at continuous staggered
 * coordinates (3–4 stacked |, /, \ strokes) against deep black negative space.
 */
function buildNeedleGrassField(targetCount: number): NeedleBladeSpec[] {
  const blades: NeedleBladeSpec[] = [];
  let s = 73319;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };

  let attempts = 0;
  while (blades.length < targetCount && attempts < targetCount * 4) {
    attempts++;
    const nx = rand();
    const ny = 0.04 + rand() * 0.96;
    const riverCx = sampleCanyonRiverCenterX(ny);
    const halfW = riverHalfWidthAt(ny);
    // Stay strictly on the riverbanks outside the rushing water channel
    if (Math.abs(nx - riverCx) < halfW + 0.015) continue;

    // Group blades subtly into rich organic meadow clumps
    const patch =
      Math.sin(nx * 15.5 + ny * 9.5) * 0.5 +
      Math.cos(nx * 27.0 - ny * 19.0) * 0.5;
    const rVal = rand();
    const tier: 0 | 1 | 2 =
      patch + (rVal - 0.5) * 0.72 > 0.36
        ? 2 // crisp pale light green tips
        : patch + (rVal - 0.5) * 0.65 > -0.18
        ? 1 // muted sage-emerald mid blades
        : 0; // deep dark shadow grass

    // Bristling natural angles: mostly slightly combed right/upright with stray opposing '\'
    const dirRoll = rand();
    const glyphKind: 0 | 1 | 2 = dirRoll < 0.44 ? 0 : dirRoll < 0.80 ? 1 : 2;
    const baseAngle =
      glyphKind === 0
        ? 0.14 + rand() * 0.22
        : glyphKind === 2
        ? -0.14 - rand() * 0.22
        : (rand() - 0.5) * 0.14;

    blades.push({
      nx,
      ny,
      segments: rand() > 0.44 ? 4 : 3,
      baseAngle,
      phase: rand() * Math.PI * 2,
      tier,
      glyphKind,
      scale: 0.86 + rand() * 0.34,
    });
  }

  // Painter's depth order: deep dark blades first, luminous light-green tips on top
  blades.sort((a, b) => a.ny - b.ny || a.tier - b.tier);
  return blades;
}

/** Builds soft, gentle fireflies drifting calmly across both lush grass banks. */
function createFireflies(): FireflySpec[] {
  const out: FireflySpec[] = [];
  let s = 65537;
  const rand = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };

  let attempts = 0;
  let placed = 0;
  while (placed < 46 && attempts < 320) {
    attempts++;
    const nx = 0.03 + rand() * 0.94;
    const ny = 0.06 + rand() * 0.88;
    const riverCx = sampleCanyonRiverCenterX(ny);
    const halfW = riverHalfWidthAt(ny);
    if (Math.abs(nx - riverCx) < halfW + 0.025) continue;
    out.push({
      homeNx: nx,
      homeNy: ny,
      driftX: 0.015 + rand() * 0.018,
      driftY: 0.010 + rand() * 0.013,
      phase: rand() * Math.PI * 2,
      blinkSpeed: 1.2 + rand() * 1.6,
      driftSpeed: 0.45 + rand() * 0.7,
      paleSage: rand() > 0.48,
    });
    placed++;
  }

  return out;
}

function slopeGlyph(dx: number, dy: number): string {
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (ady < adx * 0.28) return '=';
  if (adx < ady * 0.28) return '|';
  return dx * dy > 0 ? '\\' : '/';
}

function bridgeHalfDeckNormY(t: number): number {
  return 0.044 + t * 0.028;
}

function drawBridgeSamurai25D(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  scale: number,
  walkDist: number,
  elapsedSec: number,
  slopeAngle: number,
  isStair: boolean,
  stepRipple: number
): void {
  const s = scale;
  const stride = Math.sin(walkDist * 10.5);
  const bob = Math.abs(stride) * (isStair ? 3.2 : 2.3) * s;
  const breathe = Math.sin(elapsedSec * 3.8) * 0.9 * s;
  const cloakWave = Math.sin(elapsedSec * 6.4 - walkDist * 4.2) * 3.4 * s;

  ctx.save();
  ctx.translate(footX, footY);

  if (stepRipple > 0.04) {
    ctx.strokeStyle = `rgba(94, 234, 212, ${(stepRipple * 0.42).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(
      -stride * 3.2 * s,
      1.8 * s,
      (9 + (1 - stepRipple) * 13) * s,
      (3.4 + (1 - stepRipple) * 4.2) * s,
      slopeAngle * 0.4,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(4, 7, 13, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 2.5 * s, 15.5 * s, 5.5 * s, slopeAngle * 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
  ctx.lineWidth = Math.max(1.2, 1.5 * s);
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 18.5 * s, 6.5 * s, slopeAngle * 0.55, -0.5, 0.65);
  ctx.stroke();

  ctx.rotate(slopeAngle * 0.24 + (isStair ? 0.08 : 0.03));

  const hx = 0;
  const hy = -bob - breathe;

  const legSwing = stride * 7 * s;
  ctx.strokeStyle = '#1b2434';
  ctx.lineWidth = Math.max(2.5, 4.4 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 2.5 * s, hy - 11 * s);
  ctx.lineTo(hx - 2 * s - legSwing, hy + 0.5 * s - Math.max(0, -stride) * 2.4 * s);
  ctx.moveTo(hx + 2.5 * s, hy - 11 * s);
  ctx.lineTo(hx + 2 * s + legSwing, hy + 0.5 * s - Math.max(0, stride) * 2.4 * s);
  ctx.stroke();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = Math.max(1, 1.6 * s);
  ctx.beginPath();
  ctx.moveTo(hx - 3.6 * s - legSwing, hy - 0.5 * s - Math.max(0, -stride) * 2.4 * s);
  ctx.lineTo(hx - 0.2 * s - legSwing, hy - 0.5 * s - Math.max(0, -stride) * 2.4 * s);
  ctx.moveTo(hx + 0.2 * s + legSwing, hy - 0.5 * s - Math.max(0, stride) * 2.4 * s);
  ctx.lineTo(hx + 3.8 * s + legSwing, hy - 0.5 * s - Math.max(0, stride) * 2.4 * s);
  ctx.stroke();

  const cloakTailX = hx - 16 * s - Math.abs(stride) * 2 * s;
  const cloakTailY = hy - 8 * s + cloakWave;
  ctx.fillStyle = '#251e34';
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = Math.max(1, 1.3 * s);
  ctx.beginPath();
  ctx.moveTo(hx - 6 * s, hy - 26 * s);
  ctx.lineTo(hx + 6 * s, hy - 26 * s);
  ctx.lineTo(cloakTailX + 4 * s, cloakTailY + 3 * s);
  ctx.quadraticCurveTo(hx - 18 * s, hy - 13 * s + cloakWave * 0.6, cloakTailX - 5 * s, cloakTailY - 4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141923';
  ctx.beginPath();
  ctx.roundRect(hx - 7.5 * s, hy - 28 * s, 15 * s, 18.5 * s, 3 * s);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = Math.max(1, 1.15 * s);
  ctx.stroke();

  ctx.fillStyle = '#5eead4';
  ctx.fillRect(hx - 7.5 * s, hy - 15 * s, 15 * s, 3.2 * s);

  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = Math.max(1.4, 2.2 * s);
  ctx.beginPath();
  ctx.moveTo(hx - 4 * s, hy - 25.5 * s);
  ctx.quadraticCurveTo(
    hx - 13 * s,
    hy - 26 * s + cloakWave * 0.55,
    hx - 21 * s,
    hy - 22 * s + cloakWave * 0.9
  );
  ctx.stroke();

  const armSwing = -stride * 2.1 * s;
  const hiltX = hx + 7 * s;
  const hiltY = hy - 19 * s + armSwing * 0.3;
  const tipX = hiltX + 26 * s;
  const tipY = hiltY - 11.5 * s + armSwing * 0.4;

  ctx.strokeStyle = 'rgba(94, 234, 212, 0.42)';
  ctx.lineWidth = Math.max(3, 5.2 * s);
  ctx.beginPath();
  ctx.moveTo(hiltX, hiltY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = Math.max(1.4, 2.1 * s);
  ctx.beginPath();
  ctx.moveTo(hiltX, hiltY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = Math.max(1.6, 2.5 * s);
  ctx.beginPath();
  ctx.moveTo(hiltX - 2.4 * s, hiltY - 2.8 * s);
  ctx.lineTo(hiltX + 2.4 * s, hiltY + 2.8 * s);
  ctx.stroke();

  const hatGlow = ctx.createRadialGradient(
    hx,
    hy - 34 * s,
    2 * s,
    hx,
    hy - 32 * s,
    24 * s
  );
  hatGlow.addColorStop(0, 'rgba(253, 224, 71, 0.25)');
  hatGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = hatGlow;
  ctx.beginPath();
  ctx.arc(hx, hy - 32 * s, 24 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e6c589';
  ctx.strokeStyle = '#6b4c24';
  ctx.lineWidth = Math.max(1.2, 1.5 * s);
  ctx.beginPath();
  ctx.moveTo(hx + 1 * s, hy - 41.5 * s);
  ctx.lineTo(hx + 17.5 * s, hy - 29.5 * s);
  ctx.quadraticCurveTo(hx, hy - 25.5 * s, hx - 16.5 * s, hy - 29.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(138, 102, 52, 0.45)';
  ctx.lineWidth = Math.max(0.8, 1.0 * s);
  ctx.beginPath();
  ctx.moveTo(hx + 1 * s, hy - 41 * s);
  ctx.lineTo(hx - 7.5 * s, hy - 28.5 * s);
  ctx.moveTo(hx + 1 * s, hy - 41 * s);
  ctx.lineTo(hx + 8 * s, hy - 28.5 * s);
  ctx.stroke();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(hx + 0.5 * s, hy - 37.5 * s, 2.3 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  stage,
  ready,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef(progress);
  const readyRef = useRef(ready);
  const onCompleteRef = useRef(onComplete);
  const doneSentRef = useRef(false);

  progressRef.current = progress;
  readyRef.current = ready;
  onCompleteRef.current = onComplete;

  const [displayPct, setDisplayPct] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const stars = createNightStars(38);
    const motes = createMistMotes(30);
    const fireflies = createFireflies();

    let grassBlades: NeedleBladeSpec[] = [];
    let lastBladeTarget = 0;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsedSec = 0;
    let visualProgress = 0;
    let walkDist = 0;
    let readyHoldTimer = 0;
    let lastUiPct = -1;
    let didTriggerFade = false;

    const MIN_CROSSING_SEC = 2.4;

    let cssW = window.innerWidth;
    let cssH = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      const vp = window.visualViewport;
      cssW = Math.max(320, Math.round(vp?.width || window.innerWidth));
      cssH = Math.max(220, Math.round(vp?.height || window.innerHeight));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dense lush overlapping grass blade count filling both banks cleanly
      const compact = cssH <= 480;
      const bladeTarget = compact ? 1480 : 2380;
      if (bladeTarget !== lastBladeTarget) {
        lastBladeTarget = bladeTarget;
        grassBlades = buildNeedleGrassField(bladeTarget);
      }
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.visualViewport?.addEventListener('resize', resize);

    const render = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      elapsedSec += dt;

      const paceCap = readyRef.current
        ? Math.min(1, elapsedSec / MIN_CROSSING_SEC)
        : Math.min(0.95, progressRef.current);
      const target = readyRef.current
        ? Math.max(0.18, paceCap)
        : Math.min(progressRef.current, Math.max(progressRef.current, 0.04));

      const prevVisual = visualProgress;
      const maxSpeed = readyRef.current ? 0.58 : 0.42;
      if (visualProgress < target) {
        const catchup = Math.min(maxSpeed, Math.max(0.18, (target - visualProgress) * 2.8));
        visualProgress = Math.min(target, visualProgress + catchup * dt);
      }

      const deltaMove = Math.max(0, visualProgress - prevVisual);
      walkDist += deltaMove * 24 + (visualProgress < 0.995 ? dt * 0.42 : 0);

      const pct = Math.round(visualProgress * 100);
      if (pct !== lastUiPct) {
        lastUiPct = pct;
        setDisplayPct(pct);
      }

      if (readyRef.current && visualProgress >= 0.998 && !doneSentRef.current) {
        readyHoldTimer += dt;
        if (readyHoldTimer >= 0.16 && !didTriggerFade) {
          didTriggerFade = true;
          setFadingOut(true);
        }
        if (readyHoldTimer >= 0.62) {
          doneSentRef.current = true;
          onCompleteRef.current();
          return;
        }
      }

      // Responsive dense ASCII monospace grid spanning the full landscape viewport
      const cols = Math.max(76, Math.min(176, Math.round(cssW / (cssH <= 460 ? 8.2 : 8.8))));
      const cellW = cssW / cols;
      const cellH = Math.max(9.5, Math.min(16, cellW * 1.54));
      const rows = Math.max(24, Math.ceil(cssH / cellH));
      const fontSize = Math.max(9, Math.round(cellH * 0.90));

      // Deep midnight-black charcoal canvas (inspired by reference image's stark high-contrast night bed!)
      ctx.fillStyle = '#04070b';
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.font = `${fontSize}px ${FONT_FAMILY}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      const put = (c: number, r: number, ch: string, color: string) => {
        if (c < 0 || c >= cols || r < 0 || r >= rows) return;
        ctx.fillStyle = color;
        ctx.fillText(ch, c * cellW, r * cellH);
      };

      const fillCellBg = (c: number, r: number, color: string) => {
        if (c < 0 || c >= cols || r < 0 || r >= rows) return;
        ctx.fillStyle = color;
        ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);
      };

      const drawAsciiLine = (
        c0: number,
        r0: number,
        c1: number,
        r1: number,
        color: string,
        charOverride?: string
      ) => {
        const steps = Math.max(1, Math.ceil(Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0)) * 1.35));
        const glyph = charOverride ?? slopeGlyph(c1 - c0, r1 - r0);
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          put(Math.round(c0 + (c1 - c0) * u), Math.round(r0 + (r1 - r0) * u), glyph, color);
        }
      };

      const lanternWorldPts = POST_T_VALUES.filter((_, i) => LANTERN_POST_INDICES.has(i)).map(
        (t) => {
          const pt = sampleCanyonBridgePoint(t);
          const railPostTopY = pt.ny - bridgeHalfDeckNormY(t) - 0.088;
          return { nx: pt.nx, ny: railPostTopY, deckNy: pt.ny };
        }
      );

      // Soft cool moonlight entering the upper-right gorge opening
      const moonGlow = ctx.createRadialGradient(
        cssW * 0.84,
        cssH * 0.10,
        10,
        cssW * 0.84,
        cssH * 0.10,
        Math.max(cssW, cssH) * 0.50
      );
      moonGlow.addColorStop(0, 'rgba(186, 224, 255, 0.12)');
      moonGlow.addColorStop(0.45, 'rgba(72, 130, 128, 0.04)');
      moonGlow.addColorStop(1, 'rgba(4, 7, 11, 0)');
      ctx.fillStyle = moonGlow;
      ctx.fillRect(0, 0, cssW, cssH);

      // Precompute bridge near-edge vertical position per column for arch shadow on water
      const bridgeNearCache: number[] = new Array(cols);
      for (let c = 0; c < cols; c++) {
        const nx = c / Math.max(1, cols - 1);
        let bestT = Math.max(0, Math.min(1, (nx + 0.04) / 1.08));
        for (let k = 0; k < 2; k++) {
          const s = sampleCanyonBridgePoint(bestT);
          bestT = Math.max(0, Math.min(1, bestT + (nx - s.nx) * 0.85));
        }
        const bp = sampleCanyonBridgePoint(bestT);
        bridgeNearCache[c] = bp.ny + bridgeHalfDeckNormY(bestT);
      }

      // 1. PASS 1: RUSHING DIAGONAL RIVER, WET BOULDERS & SUBTLE ROCKY SHORE RIM
      for (let r = 0; r < rows; r++) {
        const ny = (r + 0.5) / rows;
        const riverCx = sampleCanyonRiverCenterX(ny);
        const riverHalfW = riverHalfWidthAt(ny);

        for (let c = 0; c < cols; c++) {
          const nx = (c + 0.5) / cols;
          const distToRiver = Math.abs(nx - riverCx);
          const n = hashCell(c, r);

          let onBoulder = false;
          let boulderFoam = false;
          let boulderShade = 0;
          for (let bi = 0; bi < RIVER_BOULDERS.length; bi++) {
            const b = RIVER_BOULDERS[bi];
            const bx = (nx - b.nx) / b.rx;
            const by = (ny - b.ny) / b.ry;
            const jitter = 0.16 * Math.sin(Math.atan2(by, bx) * 3 + b.seed);
            const d = Math.hypot(bx, by) + jitter;
            if (d < 0.92) {
              onBoulder = true;
              boulderShade = Math.max(0, Math.min(1, 0.55 + (bx * 0.35 - by * 0.55)));
              break;
            } else if (d < 1.32 && distToRiver < riverHalfW + 0.032) {
              boulderFoam = true;
            }
          }

          if (onBoulder) {
            const ch =
              boulderShade > 0.72
                ? '@'
                : boulderShade > 0.52
                ? '#'
                : boulderShade > 0.32
                ? '%'
                : n > 0.5
                ? '='
                : '.';
            const col =
              boulderShade > 0.68
                ? 'rgba(138, 148, 162, 0.85)'
                : boulderShade > 0.44
                ? 'rgba(84, 92, 88, 0.82)'
                : 'rgba(38, 44, 42, 0.88)';
            put(c, r, ch, col);
            continue;
          }

          if (distToRiver < riverHalfW) {
            const bankProx = distToRiver / Math.max(0.01, riverHalfW);
            const flowAlong = (ny * 26 - nx * 16) - elapsedSec * 5.8;
            const flowCross = nx * 24 + ny * 14 + Math.sin(flowAlong * 0.45) * 1.4;
            const r1 = Math.sin(flowAlong * 0.85 + Math.cos(flowCross * 0.55));
            const r2 = Math.cos(flowAlong * 1.35 - flowCross * 0.85);
            const surge = (r1 + r2) * 0.5;

            const distBelowBridge = ny - bridgeNearCache[c];
            const underShadow =
              distBelowBridge > -0.02 && distBelowBridge < 0.145
                ? 0.42 + 0.58 * Math.min(1, Math.abs(distBelowBridge - 0.03) / 0.115)
                : 1.0;

            let lanternWaterGlow = 0;
            if (distBelowBridge > 0.01 && distBelowBridge < 0.22) {
              for (let li = 0; li < lanternWorldPts.length; li++) {
                const lp = lanternWorldPts[li];
                const ldx = nx - (lp.nx - distBelowBridge * 0.22);
                const shimmer = Math.sin(elapsedSec * 5 + r * 0.9 + li) * 0.016;
                const d = Math.abs(ldx + shimmer);
                if (d < 0.048) {
                  const s = (1 - d / 0.048) * (1 - distBelowBridge / 0.22);
                  if (s > lanternWaterGlow) lanternWaterGlow = s;
                }
              }
            }

            const rapidCore = Math.max(0, 1 - bankProx * 1.15);
            const isCascade = ny > 0.56 || (ny > 0.24 && ny < 0.44);
            const whitewater = (surge + 0.35 * rapidCore + (isCascade ? 0.22 : 0)) * underShadow;

            let ch = '~';
            let color = 'rgba(42, 108, 144, 0.56)';
            if (boulderFoam && surge > -0.25) {
              ch = surge > 0.32 ? '*' : '~';
              color = `rgba(224, 242, 254, ${(0.74 * underShadow).toFixed(2)})`;
            } else if (lanternWaterGlow > 0.32 && surge > -0.22) {
              ch = surge > 0.26 ? '≈' : '~';
              color = `rgba(253, 212, 104, ${(0.42 + lanternWaterGlow * 0.55).toFixed(2)})`;
            } else if (whitewater > 0.72) {
              ch = n > 0.55 ? '≈' : '*';
              color = `rgba(226, 244, 255, ${(0.78 * underShadow).toFixed(2)})`;
            } else if (whitewater > 0.38) {
              ch = surge > 0.35 ? '/' : '~';
              color = `rgba(148, 214, 246, ${(0.64 * underShadow).toFixed(2)})`;
            } else if (whitewater > 0.02) {
              ch = r1 > 0.1 ? '~' : '-';
              color = `rgba(56, 134, 174, ${(0.54 * underShadow).toFixed(2)})`;
            } else if (bankProx > 0.80) {
              ch = n > 0.5 ? '_' : '-';
              color = `rgba(128, 172, 192, ${(0.34 * underShadow).toFixed(2)})`;
            } else {
              ch = n > 0.62 ? '.' : '_';
              color = `rgba(22, 62, 92, ${(0.44 * underShadow).toFixed(2)})`;
            }
            put(c, r, ch, color);
          } else if (distToRiver - riverHalfW < 0.018) {
            // Subtle dark mossy shoreline border right against the water
            put(c, r, nx < riverCx ? '\\' : '/', 'rgba(64, 106, 86, 0.45)');
          }
        }
      }

      // 2. PASS 2: STAGGERED NEEDLE-SHARP 3–4 SEGMENT TALL ASCII GRASS (|, /, \) ON DEEP BLACK GROUND
      // Directly inspired by the bristling, wind-swept painterly blade clusters in the reference!
      const bladeStepPx = Math.max(5.5, Math.min(9.5, cssH / 62));
      const bladeGlyphs = ['/', '|', '\\'] as const;
      const tierColors: readonly [string, string, string] = [
        'rgba(24, 62, 38, 0.82)', // deep dark forest shadow green
        'rgba(58, 128, 78, 0.88)', // mid sage-emerald green
        'rgba(134, 214, 148, 0.94)', // crisp pale light green tips
      ];

      ctx.font = `600 ${Math.max(9, Math.round(bladeStepPx * 1.15))}px ${FONT_FAMILY}`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      for (let i = 0; i < grassBlades.length; i++) {
        const b = grassBlades[i];
        const baseX = b.nx * cssW;
        const baseY = b.ny * cssH;
        const gust =
          Math.sin(elapsedSec * 2.1 - b.nx * 7.5 + b.ny * 2.1 + b.phase * 0.16) * 0.28 +
          Math.sin(elapsedSec * 3.7 - b.nx * 14.2 + b.phase * 0.4) * 0.12;
        const stepH = bladeStepPx * b.scale;

        // Slightly shift character glyph dynamically with strong gusts while preserving wild variety
        let ch: string = bladeGlyphs[b.glyphKind];
        const totalLean = b.baseAngle + gust;
        if (totalLean > 0.26) ch = '/';
        else if (totalLean < -0.26) ch = '\\';
        else if (Math.abs(totalLean) < 0.10) ch = '|';

        for (let seg = 0; seg < b.segments; seg++) {
          const frac = seg / (b.segments - 0.5);
          const bend = totalLean * (1 + frac * 1.15);
          const sx = baseX + Math.sin(bend) * (seg * stepH * 0.62);
          const sy = baseY - seg * stepH * 0.88;

          // Keep blades outside the open river water channel
          const tipNx = sx / cssW;
          const tipNy = sy / cssH;
          if (Math.abs(tipNx - sampleCanyonRiverCenterX(tipNy)) < riverHalfWidthAt(tipNy) + 0.004) {
            break;
          }

          // Roots darken slightly while tips glow light green (deep high-contrast texture!)
          if (b.tier === 2 && seg === b.segments - 1) {
            ctx.fillStyle = 'rgba(176, 236, 188, 0.96)';
          } else if (seg === 0) {
            ctx.fillStyle =
              b.tier === 0 ? 'rgba(14, 38, 24, 0.78)' : b.tier === 1 ? 'rgba(28, 76, 46, 0.84)' : 'rgba(46, 118, 68, 0.86)';
          } else {
            ctx.fillStyle = tierColors[b.tier];
          }
          ctx.fillText(ch, sx, sy);
        }
      }

      // Restore crisp monospace grid alignment for sky stars, bushes, bridge & water
      ctx.font = `${fontSize}px ${FONT_FAMILY}`;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      // 3. Subtle twinkling stars peeking through the upper-right sky opening
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const sc = Math.floor(st.nx * cols);
        const sr = Math.floor(st.ny * rows);
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsedSec * st.speed + st.phase));
        put(sc, sr, st.glyph, `rgba(219, 234, 254, ${(0.28 + tw * 0.55).toFixed(2)})`);
      }

      // 4. Softly glowing, low-brightness fireflies gentle on the eyes
      const drawFirefly = (ff: FireflySpec, idx: number) => {
        const fx =
          (ff.homeNx + Math.sin(elapsedSec * ff.driftSpeed + ff.phase) * ff.driftX) * cssW;
        const fy =
          (ff.homeNy + Math.cos(elapsedSec * ff.driftSpeed * 1.15 + ff.phase * 1.3) * ff.driftY) * cssH;
        const pulse = Math.pow(
          0.5 + 0.5 * Math.sin(elapsedSec * ff.blinkSpeed + ff.phase * 2.1 + idx * 0.3),
          1.15
        );
        if (pulse < 0.08) return;

        // Balanced warm glow: clearly lit and atmospheric without harsh glare
        const glowR = 12.5 * (0.78 + pulse * 0.42);
        const grad = ctx.createRadialGradient(fx, fy, 0.8, fx, fy, glowR);
        if (ff.paleSage) {
          grad.addColorStop(0, `rgba(218, 244, 206, ${(0.56 * pulse).toFixed(2)})`);
          grad.addColorStop(0.42, `rgba(160, 214, 148, ${(0.24 * pulse).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(110, 174, 114, 0)');
        } else {
          grad.addColorStop(0, `rgba(246, 232, 146, ${(0.58 * pulse).toFixed(2)})`);
          grad.addColorStop(0.42, `rgba(216, 198, 98, ${(0.25 * pulse).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(168, 152, 68, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fx, fy, glowR, 0, Math.PI * 2);
        ctx.fill();

        const coreChar = pulse > 0.70 ? '*' : pulse > 0.38 ? 'o' : '.';
        ctx.fillStyle = ff.paleSage
          ? `rgba(222, 248, 212, ${Math.min(1, 0.48 + pulse * 0.44).toFixed(2)})`
          : `rgba(248, 236, 156, ${Math.min(1, 0.50 + pulse * 0.44).toFixed(2)})`;
        ctx.fillText(coreChar, fx - cellW * 0.45, fy - cellH * 0.45);
      };

      // Midground fireflies drifting softly above the upper grass fields
      for (let i = 0; i < fireflies.length; i++) {
        if (fireflies[i].homeNy < 0.66) drawFirefly(fireflies[i], i);
      }

      const lanternLightAt = (nx: number, ny: number): number => {
        let boost = 0;
        for (let i = 0; i < lanternWorldPts.length; i++) {
          const lp = lanternWorldPts[i];
          const d = Math.hypot((nx - lp.nx) * 1.15, ny - lp.deckNy);
          if (d < 0.16) {
            const v = 1 - d / 0.16;
            if (v > boost) boost = v;
          }
        }
        return boost;
      };

      // Warm radial lantern halos behind bridge posts
      for (let i = 0; i < lanternWorldPts.length; i++) {
        const lp = lanternWorldPts[i];
        const flicker = 0.88 + 0.12 * Math.sin(elapsedSec * 5.2 + i * 2.1);
        const lx = lp.nx * cssW;
        const ly = lp.ny * cssH;
        const rad = Math.max(52, cssW * 0.085);
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, rad);
        lg.addColorStop(0, `rgba(253, 224, 71, ${(0.36 * flicker).toFixed(2)})`);
        lg.addColorStop(0.45, `rgba(245, 158, 11, ${(0.13 * flicker).toFixed(2)})`);
        lg.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. FAR / BACK X-BRACED TIMBER RAILING
      const railHNormY = 0.072;
      for (let pi = 0; pi < POST_T_VALUES.length - 1; pi++) {
        const t0 = POST_T_VALUES[pi];
        const t1 = POST_T_VALUES[pi + 1];
        const p0 = sampleCanyonBridgePoint(t0);
        const p1 = sampleCanyonBridgePoint(t1);
        const b0y = p0.ny - bridgeHalfDeckNormY(t0);
        const b1y = p1.ny - bridgeHalfDeckNormY(t1);

        const c0 = p0.nx * (cols - 1);
        const c1 = p1.nx * (cols - 1);
        const rB0 = b0y * (rows - 1);
        const rB1 = b1y * (rows - 1);
        const rT0 = (b0y - railHNormY) * (rows - 1);
        const rT1 = (b1y - railHNormY) * (rows - 1);

        const warm = lanternLightAt((p0.nx + p1.nx) * 0.5, (b0y + b1y) * 0.5);
        const railCol = warm > 0.35 ? '#eab97a' : '#a87851';
        const braceCol = warm > 0.35 ? '#d49d62' : '#7d5638';

        drawAsciiLine(c0, rT0 + 0.5, c1, rB1 - 0.5, braceCol, '\\');
        drawAsciiLine(c0, rB0 - 0.5, c1, rT1 + 0.5, braceCol, '/');
        drawAsciiLine(c0, rB0, c1, rB1, braceCol, '-');
        drawAsciiLine(c0, rT0, c1, rT1, railCol, '=');
      }

      for (let pi = 0; pi < POST_T_VALUES.length; pi++) {
        const t = POST_T_VALUES[pi];
        const pt = sampleCanyonBridgePoint(t);
        const bY = pt.ny - bridgeHalfDeckNormY(t);
        const pc = Math.round(pt.nx * (cols - 1));
        const rBot = Math.round(bY * (rows - 1));
        const rTop = Math.round((bY - railHNormY) * (rows - 1));
        const warm = lanternLightAt(pt.nx, bY);

        for (let r = rTop; r <= rBot; r++) {
          put(pc, r, r === rTop ? 'T' : 'H', warm > 0.3 ? '#f3cb8e' : '#b88356');
        }
        put(pc - 1, rTop, '[', '#8c5d3a');
        put(pc + 1, rTop, ']', '#8c5d3a');

        if (LANTERN_POST_INDICES.has(pi)) {
          const flicker = 0.85 + 0.15 * Math.sin(elapsedSec * 5.8 + pi * 1.9);
          put(pc, rTop - 2, '^', '#d97706');
          put(pc - 1, rTop - 1, '[', '#92400e');
          put(pc, rTop - 1, '*', flicker > 0.94 ? '#fef08a' : '#fbbf24');
          put(pc + 1, rTop - 1, ']', '#92400e');
        }
      }

      // Stone abutment pier anchoring lower-right stair landing
      const pierPt = sampleCanyonBridgePoint(0.90);
      const pierNearR = Math.round((pierPt.ny + bridgeHalfDeckNormY(0.90)) * (rows - 1)) + 2;
      const pierC = Math.round(pierPt.nx * (cols - 1));
      for (let r = pierNearR; r < Math.min(rows - 1, pierNearR + Math.round(rows * 0.14)); r++) {
        for (let dx = -2; dx <= 2; dx++) {
          const ch = Math.abs(dx) === 2 ? '|' : r % 2 === 0 ? '#' : 'H';
          put(pierC + dx, r, ch, Math.abs(dx) === 2 ? '#807672' : '#574e4b');
        }
      }

      // 6. CURVED TRANSVERSE WOODEN PLANK DECK & DESCENDING STAIRS
      const deckSamples = Math.max(120, cols * 2);
      let lastPlankIdx = -1;
      for (let si = 0; si <= deckSamples; si++) {
        const t = si / deckSamples;
        const pt = sampleCanyonBridgePoint(t);
        const halfH = bridgeHalfDeckNormY(t);
        const col = Math.round(pt.nx * (cols - 1));
        const rFar = Math.round((pt.ny - halfH) * (rows - 1));
        const rNear = Math.round((pt.ny + halfH) * (rows - 1));
        const warm = lanternLightAt(pt.nx, pt.ny);

        const plankIdx = pt.isStair ? Math.floor((t - 0.62) * 32) : Math.floor(t * 58);
        const isSeam = plankIdx !== lastPlankIdx;
        lastPlankIdx = plankIdx;

        for (let r = rFar; r <= rNear; r++) {
          const across = (r - rFar) / Math.max(1, rNear - rFar);
          const bgShade =
            pt.isStair && isSeam
              ? 'rgba(20, 13, 9, 0.96)'
              : warm > 0.35
              ? 'rgba(54, 34, 20, 0.95)'
              : 'rgba(32, 21, 14, 0.95)';
          fillCellBg(col, r, bgShade);

          if (pt.isStair) {
            if (isSeam) {
              put(col, r, '=', warm > 0.25 ? '#f5cf93' : '#cf9f70');
            } else {
              const stepTone = across < 0.16 || across > 0.84 ? '#7c5335' : '#9c6c46';
              put(col, r, (col + r) % 3 === 0 ? '_' : '-', warm > 0.3 ? '#e2b17a' : stepTone);
            }
          } else if (isSeam) {
            put(col, r, ':', 'rgba(46, 28, 18, 0.88)');
          } else {
            const ch = across < 0.1 || across > 0.9 ? '=' : (col + r) % 2 === 0 ? '-' : '_';
            const tone =
              warm > 0.38
                ? '#edc085'
                : warm > 0.14
                ? '#c69162'
                : across < 0.22
                ? '#9a6b47'
                : '#7f5536';
            put(col, r, ch, tone);
          }
        }

        const beamDepth = pt.isStair ? 2 : 3;
        for (let b = 1; b <= beamDepth; b++) {
          const br = rNear + b;
          const bgBeam = b === beamDepth ? 'rgba(18, 11, 7, 0.96)' : 'rgba(38, 24, 15, 0.96)';
          fillCellBg(col, br, bgBeam);
          const archChar = b === 1 ? '=' : b === beamDepth ? slopeGlyph(pt.tx, pt.ty) : '#';
          const archCol =
            b === 1
              ? warm > 0.3 ? '#f3cb8f' : '#c99462'
              : b === beamDepth
              ? '#5c3c24'
              : '#8a5d3b';
          put(col, br, archChar, archCol);
        }
      }

      // 7. 2.5D SAMURAI WALKING ACROSS THE BRIDGE & DOWN THE STAIRS
      const samuraiT = 0.04 + visualProgress * 0.91;
      const samPt = sampleCanyonBridgePoint(samuraiT);
      const samX = samPt.nx * cssW;
      const samY = (samPt.ny + bridgeHalfDeckNormY(samuraiT) * 0.12) * cssH;
      const samSlope = Math.atan2(samPt.ty * cssH, samPt.tx * cssW);
      const samScale = Math.max(0.82, Math.min(1.62, cssH / 465));
      const stepRipple = Math.max(0, 1 - ((walkDist * 1.65) % 1));

      drawBridgeSamurai25D(
        ctx,
        samX,
        samY,
        samScale,
        walkDist,
        elapsedSec,
        samSlope,
        samPt.isStair,
        stepRipple
      );

      // 8. NEAR / FRONT X-BRACED TIMBER RAILING
      for (let pi = 0; pi < POST_T_VALUES.length - 1; pi++) {
        const t0 = POST_T_VALUES[pi];
        const t1 = POST_T_VALUES[pi + 1];
        const p0 = sampleCanyonBridgePoint(t0);
        const p1 = sampleCanyonBridgePoint(t1);
        const b0y = p0.ny + bridgeHalfDeckNormY(t0);
        const b1y = p1.ny + bridgeHalfDeckNormY(t1);

        const c0 = p0.nx * (cols - 1);
        const c1 = p1.nx * (cols - 1);
        const rB0 = b0y * (rows - 1);
        const rB1 = b1y * (rows - 1);
        const rT0 = (b0y - railHNormY * 0.86) * (rows - 1);
        const rT1 = (b1y - railHNormY * 0.86) * (rows - 1);

        const segMidT = (t0 + t1) * 0.5;
        const nearSamurai = Math.abs(segMidT - samuraiT) < 0.085;
        const warm = lanternLightAt((p0.nx + p1.nx) * 0.5, (b0y + b1y) * 0.5);
        const alpha = nearSamurai ? 0.52 : 0.96;

        const railRgb = warm > 0.35 ? '234, 185, 122' : '188, 134, 86';
        const braceRgb = warm > 0.35 ? '196, 144, 92' : '138, 96, 62';
        const railCol = `rgba(${railRgb}, ${alpha.toFixed(2)})`;
        const braceCol = `rgba(${braceRgb}, ${(alpha * 0.92).toFixed(2)})`;

        drawAsciiLine(c0, rT0 + 0.5, c1, rB1 - 0.5, braceCol, '\\');
        drawAsciiLine(c0, rB0 - 0.5, c1, rT1 + 0.5, braceCol, '/');
        drawAsciiLine(c0, rB0, c1, rB1, railCol, '-');
        drawAsciiLine(c0, rT0, c1, rT1, railCol, '=');
      }

      for (let pi = 0; pi < POST_T_VALUES.length; pi++) {
        const t = POST_T_VALUES[pi];
        const pt = sampleCanyonBridgePoint(t);
        const bY = pt.ny + bridgeHalfDeckNormY(t);
        const pc = Math.round(pt.nx * (cols - 1));
        const rBot = Math.round(bY * (rows - 1));
        const rTop = Math.round((bY - railHNormY * 0.86) * (rows - 1));
        const nearSamurai = Math.abs(t - samuraiT) < 0.055;
        const alpha = nearSamurai ? 0.56 : 0.98;
        const postCol = `rgba(214, 162, 108, ${alpha.toFixed(2)})`;
        const capCol = `rgba(146, 98, 60, ${alpha.toFixed(2)})`;

        for (let r = rTop; r <= rBot; r++) {
          put(pc, r, r === rTop ? 'T' : 'H', postCol);
        }
        put(pc - 1, rTop, '[', capCol);
        put(pc + 1, rTop, ']', capCol);
      }

      // 9. Foreground fireflies hovering over lower grass & bush tops
      for (let i = 0; i < fireflies.length; i++) {
        if (fireflies[i].homeNy >= 0.66) drawFirefly(fireflies[i], i);
      }

      // Subtle drifting mist / pollen motes
      ctx.font = `${Math.max(9, Math.round(fontSize * 0.95))}px ${FONT_FAMILY}`;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x = (m.x + m.vx * dt + 1) % 1;
        m.y = (m.y + m.vy * dt + Math.sin(elapsedSec * 1.5 + m.phase) * 0.003 + 1) % 1;
        ctx.fillStyle = m.tint;
        ctx.fillText(m.glyph, m.x * cssW, m.y * cssH);
      }

      // Soft bottom vignette for crisp loading bar readability
      const bottomFog = ctx.createLinearGradient(0, cssH * 0.72, 0, cssH);
      bottomFog.addColorStop(0, 'rgba(4, 7, 11, 0)');
      bottomFog.addColorStop(0.65, 'rgba(4, 7, 11, 0.52)');
      bottomFog.addColorStop(1, 'rgba(4, 7, 11, 0.90)');
      ctx.fillStyle = bottomFog;
      ctx.fillRect(0, cssH * 0.72, cssW, cssH * 0.28);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
    // Intentionally mount animation loop once; live updates flow through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Kaze no Ken"
      className={`fixed inset-0 z-50 h-[100dvh] w-full select-none overflow-hidden bg-[#04070b] transition-opacity duration-500 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        aria-hidden="true"
      />

      {/* Safe-area aware minimal bottom loading bar & title lockup */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 pt-10 flex flex-col items-center"
        style={{
          paddingLeft: 'max(1.5rem, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(1.5rem, env(safe-area-inset-right, 0px))',
          paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div className="w-full max-w-xl">
          <div className="flex items-baseline justify-between gap-4 mb-1.5">
            <span
              className="text-sm sm:text-base tracking-[0.28em] text-[#f5ede0] uppercase"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Kaze no Ken
            </span>
            <span className="font-terminal text-xs sm:text-sm tabular-nums text-[#f5d27a]">
              {displayPct}%
            </span>
          </div>

          <div className="h-[2px] w-full bg-[#e5c896]/20 overflow-hidden">
            <div
              className="h-full bg-[#f5d27a] transition-[width] duration-150 ease-out"
              style={{
                width: `${displayPct}%`,
                boxShadow: '0 0 10px rgba(245, 210, 122, 0.65)',
              }}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between gap-4 text-[11px] sm:text-xs font-terminal text-[#c5d4e2]/85">
            <span className="truncate">{stage}</span>
            <span className="shrink-0 text-[#9db0c4]/70">
              {ready ? 'Entering valley' : 'Crossing the gorge'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
