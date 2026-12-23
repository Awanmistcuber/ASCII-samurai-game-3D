import { LightSource, LightingQuality } from './types';
import { SeasonType, WeatherType, getSeasonConfig, getWeatherModifiers } from './weather';

export interface AmbientLight {
  r: number;
  g: number;
  b: number;
  label: string;
}

const AMBIENT_KEYFRAMES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0.0, 0.28, 0.31, 0.44], // Midnight indigo (atmospheric yet legible)
  [0.22, 0.34, 0.32, 0.45], // Pre-dawn
  [0.32, 0.82, 0.62, 0.52], // Sakura dawn
  [0.50, 0.96, 0.94, 0.90], // Crisp midday
  [0.72, 0.88, 0.58, 0.46], // Crimson sunset dusk
  [0.84, 0.36, 0.32, 0.46], // Twilight
  [1.0, 0.28, 0.31, 0.44], // Midnight wrap
];

/**
 * Computes smooth day / dusk / night / dawn ambient light tint
 * from normalized timeOfDay in [0, 1), modulated by active weather.
 * 0.00 = Midnight, 0.25 = Dawn, 0.50 = Noon, 0.75 = Dusk.
 */
export function getAmbientLight(
  timeOfDay: number,
  weather: WeatherType = 'clear',
  weatherIntensity = 1.0,
  lightningFlash = 0,
  season?: SeasonType
): AmbientLight {
  const t = ((timeOfDay % 1) + 1) % 1;

  let r = 0.3;
  let g = 0.3;
  let b = 0.42;
  for (let i = 0; i < AMBIENT_KEYFRAMES.length - 1; i++) {
    const k0 = AMBIENT_KEYFRAMES[i];
    const k1 = AMBIENT_KEYFRAMES[i + 1];
    if (t >= k0[0] && t <= k1[0]) {
      const f = (t - k0[0]) / Math.max(0.0001, k1[0] - k0[0]);
      r = k0[1] + (k1[1] - k0[1]) * f;
      g = k0[2] + (k1[2] - k0[2]) * f;
      b = k0[3] + (k1[3] - k0[3]) * f;
      break;
    }
  }

  const wm = getWeatherModifiers(weather, weatherIntensity, lightningFlash);
  const sc = season ? getSeasonConfig(season) : null;
  r = Math.min(1.5, r * wm.ambientMultR * (sc ? sc.ambientMultR : 1));
  g = Math.min(1.5, g * wm.ambientMultG * (sc ? sc.ambientMultG : 1));
  b = Math.min(1.5, b * wm.ambientMultB * (sc ? sc.ambientMultB : 1));

  let label = 'Midnight';
  if (t >= 0.23 && t < 0.38) label = 'Dawn';
  else if (t >= 0.38 && t < 0.66) label = 'Daylight';
  else if (t >= 0.66 && t < 0.82) label = 'Twilight';
  else label = 'Moonlight';

  return { r, g, b, label };
}

/**
 * Pre-allocated dynamic lightmap for the visible terminal viewport.
 * Supports inverse-square point light falloff and Bresenham line-of-sight shadow casting.
 */
export class DynamicLightingEngine {
  public cols = 0;
  public rows = 0;
  public lightR: Float32Array = new Float32Array(0);
  public lightG: Float32Array = new Float32Array(0);
  public lightB: Float32Array = new Float32Array(0);

  public resize(cols: number, rows: number): void {
    if (this.cols === cols && this.rows === rows) return;
    this.cols = cols;
    this.rows = rows;
    const len = cols * rows;
    this.lightR = new Float32Array(len);
    this.lightG = new Float32Array(len);
    this.lightB = new Float32Array(len);
  }

  public compute(
    camX: number,
    camY: number,
    timeOfDay: number,
    elapsedSec: number,
    lights: readonly LightSource[],
    quality: LightingQuality,
    isOpaque: (wx: number, wy: number) => boolean,
    viewportOpaqueMask?: Uint8Array,
    weather: WeatherType = 'clear',
    weatherIntensity = 1.0,
    lightningFlash = 0,
    season?: SeasonType
  ): AmbientLight {
    const ambient = getAmbientLight(timeOfDay, weather, weatherIntensity, lightningFlash, season);
    const len = this.cols * this.rows;
    this.lightR.fill(ambient.r, 0, len);
    this.lightG.fill(ambient.g, 0, len);
    this.lightB.fill(ambient.b, 0, len);

    const originX = Math.floor(camX - this.cols * 0.5);
    const originY = Math.floor(camY - this.rows * 0.5);
    const useRaycast = quality === 'raycast';
    // Quantize flicker clock to 12Hz so static lit cells stay stable between frames
    const flickerClock = Math.floor(elapsedSec * 12) / 12;

    for (let li = 0; li < lights.length; li++) {
      const light = lights[li];
      const flickerWave = light.flicker
        ? 1 + Math.sin(flickerClock * 6.5 + light.x * 1.7 + light.y * 2.3) * light.flicker
        : 1;
      const radius = light.radius * (0.95 + flickerWave * 0.05);
      const radiusSq = radius * radius;
      const lr = (light.r / 255) * light.intensity * flickerWave;
      const lg = (light.g / 255) * light.intensity * flickerWave;
      const lb = (light.b / 255) * light.intensity * flickerWave;

      const minCol = Math.max(0, Math.floor(light.x - radius) - originX);
      const maxCol = Math.min(this.cols - 1, Math.ceil(light.x + radius) - originX);
      const minRow = Math.max(0, Math.floor(light.y - radius) - originY);
      const maxRow = Math.min(this.rows - 1, Math.ceil(light.y + radius) - originY);

      const lxTile = Math.floor(light.x);
      const lyTile = Math.floor(light.y);

      for (let row = minRow; row <= maxRow; row++) {
        const wy = originY + row;
        const dy = wy + 0.5 - light.y;
        const dySq = dy * dy;
        const rowOffset = row * this.cols;

        for (let col = minCol; col <= maxCol; col++) {
          const wx = originX + col;
          const dx = wx + 0.5 - light.x;
          const distSq = dx * dx + dySq;
          if (distSq >= radiusSq) continue;

          const dist = Math.sqrt(distSq);
          const norm = 1 - dist / radius;
          let atten = norm * norm;

          if (useRaycast && dist > 1.45) {
            const vis = this.traceVisibility(
              lxTile,
              lyTile,
              wx,
              wy,
              originX,
              originY,
              isOpaque,
              viewportOpaqueMask
            );
            if (vis <= 0.05) continue;
            atten *= vis;
          }

          const idx = rowOffset + col;
          const nr = this.lightR[idx] + lr * atten;
          const ng = this.lightG[idx] + lg * atten;
          const nb = this.lightB[idx] + lb * atten;
          this.lightR[idx] = nr > 1.85 ? 1.85 : nr;
          this.lightG[idx] = ng > 1.85 ? 1.85 : ng;
          this.lightB[idx] = nb > 1.85 ? 1.85 : nb;
        }
      }
    }

    return ambient;
  }

  /**
   * Bresenham shadow ray from light tile to target tile using O(1) viewport mask when inside bounds.
   */
  private traceVisibility(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    originX: number,
    originY: number,
    isOpaque: (wx: number, wy: number) => boolean,
    mask?: Uint8Array
  ): number {
    let x = x0;
    let y = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    const cols = this.cols;
    const rows = this.rows;

    let occluders = 0;
    while (x !== x1 || y !== y1) {
      const e2 = err << 1;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
      if (x === x1 && y === y1) break;
      let blocked = false;
      if (mask) {
        const mc = x - originX;
        const mr = y - originY;
        if (mc >= 0 && mc < cols && mr >= 0 && mr < rows) {
          blocked = mask[mr * cols + mc] === 1;
        } else {
          blocked = isOpaque(x, y);
        }
      } else {
        blocked = isOpaque(x, y);
      }
      if (blocked) {
        occluders++;
        if (occluders >= 2) return 0;
      }
    }
    return occluders === 1 ? 0.35 : 1.0;
  }
}
