// Measures a photo and turns the measurements into corrections. Pure functions: no Skia, no React Native.

import type { ModeParams } from "./modes";

export type PhotoStats = {
  /** Average brightness, 0–1. */
  meanLuma: number;
  /** Brightness below which 1% of the photo sits. */
  blackPoint: number;
  /** Brightness below which 99% of the photo sits. */
  whitePoint: number;
  /** Average of each channel, 0–1. */
  meanRgb: [number, number, number];
  /** Estimated noise (standard deviation of brightness in flat areas), 0–1. */
  noise: number;
};

const luma = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** Brightness, black and white points and channel averages from RGBA bytes of a reduced copy of the photo. */
export function measureTone(rgba: Uint8Array | Uint8ClampedArray): Omit<PhotoStats, "noise"> {
  const histogram = new Uint32Array(256);
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;
  const count = Math.floor(rgba.length / 4);
  for (let i = 0; i < count; i++) {
    const pr = rgba[i * 4];
    const pg = rgba[i * 4 + 1];
    const pb = rgba[i * 4 + 2];
    r += pr;
    g += pg;
    b += pb;
    const l = Math.min(255, Math.round(luma(pr, pg, pb)));
    histogram[l]++;
    total += l;
  }
  if (count === 0) return { meanLuma: 0.5, blackPoint: 0, whitePoint: 1, meanRgb: [0.5, 0.5, 0.5] };
  const percentile = (fraction: number) => {
    const target = count * fraction;
    let seen = 0;
    for (let level = 0; level < 256; level++) {
      seen += histogram[level];
      if (seen >= target) return level / 255;
    }
    return 1;
  };
  return {
    meanLuma: total / count / 255,
    blackPoint: percentile(0.01),
    whitePoint: percentile(0.99),
    meanRgb: [r / count / 255, g / count / 255, b / count / 255],
  };
}

/**
 * Noise from a patch read at the photo's own resolution: the median difference between each pixel and its four
 * neighbours. The median ignores edges and texture, which are a minority of most patches.
 */
export function measureNoise(rgba: Uint8Array | Uint8ClampedArray, width: number, height: number): number {
  if (width < 3 || height < 3) return 0;
  const lum = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) lum[i] = luma(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) / 255;
  const diffs: number[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const around = (lum[i - 1] + lum[i + 1] + lum[i - width] + lum[i + width]) / 4;
      diffs.push(Math.abs(lum[i] - around));
    }
  }
  diffs.sort((a, b) => a - b);
  // For Gaussian noise the median absolute Laplacian is about 0.75 of its standard deviation.
  return diffs[Math.floor(diffs.length / 2)] / 0.75;
}

export type Corrections = {
  /** Range of the noise filter: how different a neighbour may be and still be averaged in. 0 turns the pass off. */
  denoiseSigma: number;
  sharpen: number;
  clarity: number;
  /** Multipliers for red, green and blue. */
  whiteBalance: [number, number, number];
  /** Exposure multiplier, 2^EV. */
  gain: number;
  black: number;
  white: number;
  /** Below 1 lifts shadows. */
  gamma: number;
  contrast: number;
  vibrance: number;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The mid-tone a dark photo is lifted toward. */
const LOW_LIGHT_TARGET = 0.42;

export function deriveCorrections(stats: PhotoStats, params: ModeParams, ev: number): Corrections {
  // Noise filter: stronger on photos that measure noisy, never off when the mode asks for it.
  const noiseFactor = clamp(stats.noise / 0.012, 0.6, 2.2);
  const denoiseSigma = params.denoise > 0 ? (0.008 + 0.025 * params.denoise) * noiseFactor : 0;

  // Enlargement must preserve the captured pixels' colors and tone: interpolation only, no color correction.
  if (params.upscale) {
    return {
      denoiseSigma: 0,
      sharpen: 0,
      clarity: 0,
      whiteBalance: [1, 1, 1],
      gain: Math.pow(2, ev),
      black: 0,
      white: 1,
      gamma: 1,
      contrast: 0,
      vibrance: 0,
    };
  }

  // White balance: gray-world gains, limited so a photo of one color (a sunset, a lawn) is not washed out.
  const [r, g, b] = stats.meanRgb;
  const gray = (r + g + b) / 3;
  const gainFor = (channel: number) => {
    const full = clamp(gray / Math.max(channel, 0.02), 0.85, 1.18);
    return 1 + (full - 1) * params.whiteBalance;
  };
  let wb: [number, number, number] = [gainFor(r), gainFor(g), gainFor(b)];
  // Keep overall brightness where it was.
  const brightness = luma(wb[0] * r, wb[1] * g, wb[2] * b) / Math.max(luma(r, g, b), 0.001);
  wb = [wb[0] / brightness, wb[1] / brightness, wb[2] / brightness];

  // Levels: move the measured black and white points toward the ends, within safe bounds.
  const black = clamp(stats.blackPoint, 0, 0.12) * params.autoLevels;
  const white = 1 - clamp(1 - stats.whitePoint, 0, 0.3) * params.autoLevels;

  // Lift shadows progressively on genuinely dark photos. Keep channel balance neutral so
  // brightening does not introduce a yellow or orange cast.
  let gamma = 1;
  let lowLightGain = 1;
  if (params.lowLight > 0 && stats.meanLuma < LOW_LIGHT_TARGET) {
    const mean = clamp(stats.meanLuma, 0.035, 0.98);
    const darkness = clamp((LOW_LIGHT_TARGET - mean) / LOW_LIGHT_TARGET, 0, 1);
    lowLightGain = clamp(Math.pow(LOW_LIGHT_TARGET / mean, 0.32 * params.lowLight), 1, 1.6);
    gamma = 1 - 0.20 * params.lowLight * darkness;
  }

  return {
    denoiseSigma,
    sharpen: params.sharpen,
    clarity: params.clarity,
    whiteBalance: wb,
    gain: Math.pow(2, ev) * lowLightGain,
    black,
    white,
    gamma,
    contrast: params.contrast,
    vibrance: params.vibrance,
  };
}

/** What was done to the photo, in plain words, from the corrections that were really applied. */
export function describeCorrections(corrections: Corrections, scale: number): string[] {
  const lines: string[] = [];
  if (corrections.denoiseSigma > 0) lines.push("Ruído reduzido");
  if (corrections.sharpen > 0) lines.push("Nitidez aumentada");
  if (corrections.clarity > 0) lines.push("Detalhes realçados");
  if (corrections.black > 0.004 || corrections.white < 0.996) lines.push("Níveis de luz ajustados");
  if (corrections.gamma < 0.99 || corrections.gain > 1.01) lines.push("Foto clareada");
  if (corrections.whiteBalance.some((gain) => Math.abs(gain - 1) > 0.01)) lines.push("Cores corrigidas");
  if (corrections.contrast > 0) lines.push("Contraste ajustado");
  if (corrections.vibrance > 0) lines.push("Cores mais vivas");
  if (Math.abs(corrections.gain - 1) > 0.01) lines.push(corrections.gain > 1 ? "Exposição aumentada" : "Exposição reduzida");
  if (scale > 1.01) lines.push(`Resolução ampliada ${scale.toFixed(2).replace(".", ",")}x`);
  return lines;
}
