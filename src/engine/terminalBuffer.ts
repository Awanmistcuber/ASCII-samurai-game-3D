import { GLYPH_H, GLYPH_TABLE, GLYPH_W } from './asciiFont';
import { FontScale, TERMINAL_THEMES, TerminalThemeId } from './types';

export const ASCII_MIN = 32; // ' '
export const ASCII_MAX = 126; // '~'

export function sanitizeAsciiCode(code: number): number {
  if (code < ASCII_MIN || code > ASCII_MAX) return 32;
  return code;
}

export interface CellBuffer {
  chars: Uint8Array;
  fgR: Uint8Array;
  fgG: Uint8Array;
  fgB: Uint8Array;
  bgR: Uint8Array;
  bgG: Uint8Array;
  bgB: Uint8Array;
  bold: Uint8Array;
}

function createCellBuffer(size: number): CellBuffer {
  const chars = new Uint8Array(size);
  chars.fill(32);
  return {
    chars,
    fgR: new Uint8Array(size),
    fgG: new Uint8Array(size),
    fgB: new Uint8Array(size),
    bgR: new Uint8Array(size),
    bgG: new Uint8Array(size),
    bgB: new Uint8Array(size),
    bold: new Uint8Array(size),
  };
}

/**
 * High-performance double-buffered micro-ASCII terminal renderer.
 * Rasterizes 20,000+ ultra-small 5x7 printable ASCII characters directly into
 * a dirty-diffed Uint32Array ImageData buffer for smooth 60 FPS Wolfenstein 3D projection.
 */
export class AsciiTerminalBuffer {
  public cols = 220;
  public rows = 100;
  public cellW = 6;
  public cellH = 8;
  public fontSize = 8;

  public back: CellBuffer = createCellBuffer(220 * 100);
  public front: CellBuffer = createCellBuffer(220 * 100);

  private forceFullRedraw = true;
  private themeId: TerminalThemeId = 'edo-ink';
  private scanlines = true;
  private lastDirtyCount = 0;

  // Offscreen pixel buffer matching (cols * cellW) x (rows * cellH)
  private offCanvas: HTMLCanvasElement | null = null;
  private offCtx: CanvasRenderingContext2D | null = null;
  private imgData: ImageData | null = null;
  private pixels32: Uint32Array | null = null;

  public setConfig(themeId: TerminalThemeId, scanlines: boolean): void {
    if (this.themeId !== themeId || this.scanlines !== scanlines) {
      this.themeId = themeId;
      this.scanlines = scanlines;
      this.forceFullRedraw = true;
    }
  }

  /**
   * Computes an ultra-dense micro-ASCII grid so multiple tiny colored ASCII characters
   * compose each 3D wall brick, bamboo stalk, sakura branch, and enemy silhouette.
   */
  public resizeForViewport(
    viewportWidth: number,
    viewportHeight: number,
    fontScale: FontScale
  ): { cols: number; rows: number; cellW: number; cellH: number } {
    // Fixed crisp bitmap glyph cell size (6x8 px native), scaled cleanly to viewport
    const baseCols = fontScale === 'compact' ? 256 : fontScale === 'large' ? 176 : 220;
    const targetCols =
      viewportWidth < 960 ? Math.round(baseCols * (viewportWidth < 740 ? 0.72 : 0.8)) : baseCols;
    const aspect = viewportHeight / Math.max(1, viewportWidth);
    const cellW = GLYPH_W + 1; // 6px
    const cellH = GLYPH_H + 1; // 8px

    const cols = Math.max(100, Math.min(272, targetCols));
    const rows = Math.max(48, Math.min(128, Math.round((cols * cellW * aspect) / cellH)));

    if (cols !== this.cols || rows !== this.rows || cellW !== this.cellW || cellH !== this.cellH) {
      this.cols = cols;
      this.rows = rows;
      this.cellW = cellW;
      this.cellH = cellH;
      this.fontSize = GLYPH_H;
      const size = cols * rows;
      this.back = createCellBuffer(size);
      this.front = createCellBuffer(size);
      this.imgData = null;
      this.pixels32 = null;
      this.forceFullRedraw = true;
    }

    return { cols: this.cols, rows: this.rows, cellW: this.cellW, cellH: this.cellH };
  }

  public clearBack(bgR: number, bgG: number, bgB: number): void {
    const b = this.back;
    b.chars.fill(32);
    b.fgR.fill(0);
    b.fgG.fill(0);
    b.fgB.fill(0);
    b.bgR.fill(bgR & 0xfc);
    b.bgG.fill(bgG & 0xfc);
    b.bgB.fill(bgB & 0xfc);
    b.bold.fill(0);
  }

  public setCell(
    col: number,
    row: number,
    charCode: number,
    fgR: number,
    fgG: number,
    fgB: number,
    bgR: number,
    bgG: number,
    bgB: number,
    bold = 0
  ): void {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const idx = row * this.cols + col;
    const b = this.back;
    b.chars[idx] = sanitizeAsciiCode(charCode);
    // 6-bit per channel quantization preserves subtle gradients while keeping dirty-cell count low
    b.fgR[idx] = (fgR <= 0 ? 0 : fgR >= 255 ? 255 : fgR | 0) & 0xfc;
    b.fgG[idx] = (fgG <= 0 ? 0 : fgG >= 255 ? 255 : fgG | 0) & 0xfc;
    b.fgB[idx] = (fgB <= 0 ? 0 : fgB >= 255 ? 255 : fgB | 0) & 0xfc;
    b.bgR[idx] = (bgR <= 0 ? 0 : bgR >= 255 ? 255 : bgR | 0) & 0xfc;
    b.bgG[idx] = (bgG <= 0 ? 0 : bgG >= 255 ? 255 : bgG | 0) & 0xfc;
    b.bgB[idx] = (bgB <= 0 ? 0 : bgB >= 255 ? 255 : bgB | 0) & 0xfc;
    b.bold[idx] = bold ? 1 : 0;
  }

  public drawText(
    col: number,
    row: number,
    text: string,
    fgR: number,
    fgG: number,
    fgB: number,
    bold = 1
  ): void {
    if (row < 0 || row >= this.rows) return;
    const qr = (fgR <= 0 ? 0 : fgR >= 255 ? 255 : fgR | 0) & 0xfc;
    const qg = (fgG <= 0 ? 0 : fgG >= 255 ? 255 : fgG | 0) & 0xfc;
    const qb = (fgB <= 0 ? 0 : fgB >= 255 ? 255 : fgB | 0) & 0xfc;
    for (let i = 0; i < text.length; i++) {
      const c = col + i;
      if (c < 0 || c >= this.cols) continue;
      const idx = row * this.cols + c;
      const b = this.back;
      b.chars[idx] = sanitizeAsciiCode(text.charCodeAt(i));
      b.fgR[idx] = qr;
      b.fgG[idx] = qg;
      b.fgB[idx] = qb;
      b.bold[idx] = bold;
    }
  }

  /**
   * Computes dirty cells between back and front buffers, swaps back -> front,
   * and returns the dirty cell count (pure, unit-testable without DOM).
   */
  public diffAndSwap(dirtyIndicesOut?: Uint32Array): number {
    const len = this.cols * this.rows;
    const b = this.back;
    const f = this.front;
    let dirtyCount = 0;
    const full = this.forceFullRedraw;

    for (let i = 0; i < len; i++) {
      if (
        full ||
        b.chars[i] !== f.chars[i] ||
        b.fgR[i] !== f.fgR[i] ||
        b.fgG[i] !== f.fgG[i] ||
        b.fgB[i] !== f.fgB[i] ||
        b.bgR[i] !== f.bgR[i] ||
        b.bgG[i] !== f.bgG[i] ||
        b.bgB[i] !== f.bgB[i] ||
        b.bold[i] !== f.bold[i]
      ) {
        f.chars[i] = b.chars[i];
        f.fgR[i] = b.fgR[i];
        f.fgG[i] = b.fgG[i];
        f.fgB[i] = b.fgB[i];
        f.bgR[i] = b.bgR[i];
        f.bgG[i] = b.bgG[i];
        f.bgB[i] = b.bgB[i];
        f.bold[i] = b.bold[i];
        if (dirtyIndicesOut) {
          dirtyIndicesOut[dirtyCount] = i;
        }
        dirtyCount++;
      }
    }

    this.forceFullRedraw = false;
    this.lastDirtyCount = dirtyCount;
    return dirtyCount;
  }

  public getLastDirtyCount(): number {
    return this.lastDirtyCount;
  }

  public invalidateAll(): void {
    this.forceFullRedraw = true;
  }

  public getOffscreenCanvas(): HTMLCanvasElement | null {
    return this.offCanvas;
  }

  private ensurePixelBuffer(): boolean {
    if (typeof document === 'undefined') return false;
    const bufW = this.cols * this.cellW;
    const bufH = this.rows * this.cellH;
    if (!this.offCanvas) {
      this.offCanvas = document.createElement('canvas');
      this.offCtx = this.offCanvas.getContext('2d', { alpha: false });
    }
    if (!this.offCtx) return false;
    if (this.offCanvas.width !== bufW || this.offCanvas.height !== bufH || !this.imgData) {
      this.offCanvas.width = bufW;
      this.offCanvas.height = bufH;
      this.imgData = this.offCtx.createImageData(bufW, bufH);
      this.pixels32 = new Uint32Array(this.imgData.data.buffer);
      this.forceFullRedraw = true;
    }
    return true;
  }

  /**
   * Rasterizes only dirty micro-ASCII cells directly into the native 32-bit pixel buffer
   * using the 5x7 bitmap ASCII glyph table, then blits cleanly to fill the viewport canvas.
   */
  public flushToCanvas(
    ctx: CanvasRenderingContext2D,
    canvasWidth: number,
    canvasHeight: number,
    _offsetX: number,
    _offsetY: number,
    dirtyScratch: Uint32Array
  ): number {
    if (!this.ensurePixelBuffer() || !this.offCtx || !this.offCanvas || !this.imgData || !this.pixels32) {
      return 0;
    }

    const dirtyCount = this.diffAndSwap(dirtyScratch);
    if (dirtyCount > 0) {
      const f = this.front;
      const cols = this.cols;
      const cw = this.cellW;
      const ch = this.cellH;
      const stride = cols * cw;
      const pix = this.pixels32;

      const theme = TERMINAL_THEMES[this.themeId];
      const sat = theme.saturation;
      const fullSat = sat >= 0.99;
      const invSat = 1 - sat;
      const tr0 = theme.tintRgb[0];
      const tg0 = theme.tintRgb[1];
      const tb0 = theme.tintRgb[2];

      let lastBgKey = -1;
      let lastBgCol = 0;
      let lastFgKey = -1;
      let lastFgCol = 0;

      for (let d = 0; d < dirtyCount; d++) {
        const idx = dirtyScratch[d];
        const row = (idx / cols) | 0;
        const col = idx - row * cols;

        const code = f.chars[idx];
        const br = f.bgR[idx];
        const bg = f.bgG[idx];
        const bb = f.bgB[idx];
        const bgKey = (br << 16) | (bg << 8) | bb;
        let bgCol: number;
        if (bgKey === lastBgKey) {
          bgCol = lastBgCol;
        } else {
          let tr: number;
          let tg: number;
          let tb: number;
          if (fullSat) {
            tr = (br * tr0) >> 8;
            tg = (bg * tg0) >> 8;
            tb = (bb * tb0) >> 8;
          } else {
            const lum = (77 * br + 150 * bg + 29 * bb) >> 8;
            tr = (((lum * tr0) >> 8) * invSat + br * sat) | 0;
            tg = (((lum * tg0) >> 8) * invSat + bg * sat) | 0;
            tb = (((lum * tb0) >> 8) * invSat + bb * sat) | 0;
          }
          if (tr > 255) tr = 255;
          if (tg > 255) tg = 255;
          if (tb > 255) tb = 255;
          bgCol = (0xff << 24) | (tb << 16) | (tg << 8) | tr;
          lastBgKey = bgKey;
          lastBgCol = bgCol;
        }

        let fgCol = bgCol;
        if (code > 32) {
          const fr = f.fgR[idx];
          const fg = f.fgG[idx];
          const fb = f.fgB[idx];
          const fgKey = (fr << 16) | (fg << 8) | fb;
          if (fgKey === lastFgKey) {
            fgCol = lastFgCol;
          } else if (fgKey === lastBgKey) {
            fgCol = lastBgCol;
            lastFgKey = fgKey;
            lastFgCol = fgCol;
          } else {
            let tr: number;
            let tg: number;
            let tb: number;
            if (fullSat) {
              tr = (fr * tr0) >> 8;
              tg = (fg * tg0) >> 8;
              tb = (fb * tb0) >> 8;
            } else {
              const lum = (77 * fr + 150 * fg + 29 * fb) >> 8;
              tr = (((lum * tr0) >> 8) * invSat + fr * sat) | 0;
              tg = (((lum * tg0) >> 8) * invSat + fg * sat) | 0;
              tb = (((lum * tb0) >> 8) * invSat + fb * sat) | 0;
            }
            if (tr > 255) tr = 255;
            if (tg > 255) tg = 255;
            if (tb > 255) tb = 255;
            fgCol = (0xff << 24) | (tb << 16) | (tg << 8) | tr;
            lastFgKey = fgKey;
            lastFgCol = fgCol;
          }
        }

        const basePxX = col * cw;
        const basePxY = row * ch;
        const glyphBase = code * GLYPH_H;

        for (let gy = 0; gy < GLYPH_H; gy++) {
          const bits = code > 32 ? GLYPH_TABLE[glyphBase + gy] : 0;
          const pRow = (basePxY + gy) * stride + basePxX;
          pix[pRow] = (bits & 0x10) ? fgCol : bgCol;
          pix[pRow + 1] = (bits & 0x08) ? fgCol : bgCol;
          pix[pRow + 2] = (bits & 0x04) ? fgCol : bgCol;
          pix[pRow + 3] = (bits & 0x02) ? fgCol : bgCol;
          pix[pRow + 4] = (bits & 0x01) ? fgCol : bgCol;
          pix[pRow + 5] = bgCol;
        }
        // Bottom 1px row spacing
        const bottomRow = (basePxY + GLYPH_H) * stride + basePxX;
        pix[bottomRow] = bgCol;
        pix[bottomRow + 1] = bgCol;
        pix[bottomRow + 2] = bgCol;
        pix[bottomRow + 3] = bgCol;
        pix[bottomRow + 4] = bgCol;
        pix[bottomRow + 5] = bgCol;
      }

      this.offCtx.putImageData(this.imgData, 0, 0);
    }

    const transform = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;
    const effScaleX = transform ? Math.hypot(transform.a, transform.b) : 1;
    const effScaleY = transform ? Math.hypot(transform.c, transform.d) : 1;
    const isDownscaling =
      canvasWidth * effScaleX < this.offCanvas.width * 0.99 ||
      canvasHeight * effScaleY < this.offCanvas.height * 0.99;
    ctx.imageSmoothingEnabled = isDownscaling;
    if (isDownscaling && 'imageSmoothingQuality' in ctx) {
      ctx.imageSmoothingQuality = 'high';
    }
    ctx.drawImage(this.offCanvas, 0, 0, canvasWidth, canvasHeight);
    return dirtyCount;
  }
}
