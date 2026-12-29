import { describe, expect, test } from "bun:test";

import { centeredCrop, cropForFormat, FORMATS, getFormat } from "../camera/formats";
import { snapEv } from "../camera/settings";
import { deriveCorrections, describeCorrections, measureNoise, measureTone, type PhotoStats } from "./analysis";
import { getMode, isPassThrough, MODES } from "./modes";
import { planOutput } from "./plan";

const neutral: PhotoStats = { meanLuma: 0.5, blackPoint: 0, whitePoint: 1, meanRgb: [0.5, 0.5, 0.5], noise: 0.012 };

function solid(r: number, g: number, b: number, count = 64): Uint8Array {
  const data = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) data.set([r, g, b, 255], i * 4);
  return data;
}

describe("formato da foto", () => {
  test("the four Instagram formats have the requested sizes", () => {
    expect(FORMATS.map((f) => [f.ratioLabel, f.width, f.height])).toEqual([
      ["9:16", 1080, 1920],
      ["4:5", 1080, 1350],
      ["1:1", 1080, 1080],
      ["16:9", 1920, 1080],
    ]);
  });

  test("the crop keeps the format's proportions and stays inside the photo", () => {
    for (const format of FORMATS) {
      const crop = cropForFormat(3000, 4000, format);
      expect(crop.x).toBeGreaterThanOrEqual(0);
      expect(crop.y).toBeGreaterThanOrEqual(0);
      expect(crop.x + crop.width).toBeLessThanOrEqual(3000);
      expect(crop.y + crop.height).toBeLessThanOrEqual(4000);
      expect(Math.abs(crop.width / crop.height - format.width / format.height)).toBeLessThan(0.002);
    }
  });

  test("Stories on a 3:4 photo uses the full height, centred", () => {
    expect(cropForFormat(3000, 4000, getFormat("stories"))).toEqual({ x: 375, y: 0, width: 2250, height: 4000 });
  });

  test("the frame over the preview is the same shape as the crop", () => {
    const frame = centeredCrop(360, 480, 1080, 1350);
    expect(frame.width).toBeCloseTo(360);
    expect(frame.height).toBeCloseTo(450);
    expect(frame.y).toBeCloseTo(15);
  });
});

describe("ampliação", () => {
  test("2x and 4x multiply both sides equally, so nothing is deformed", () => {
    expect(planOutput(1080, 1350, 2)).toMatchObject({ width: 2160, height: 2700, scale: 2, limited: false });
    expect(planOutput(1000, 750, 4)).toMatchObject({ width: 4000, height: 3000, scale: 4, limited: false });
  });

  test("a size that does not fit the phone is reduced with the same proportions and reported", () => {
    const plan = planOutput(2250, 4000, 4);
    expect(plan.limited).toBe(true);
    expect(plan.width * plan.height).toBeLessThanOrEqual(24_000_000 * 1.001);
    expect(Math.max(plan.width, plan.height)).toBeLessThanOrEqual(8192);
    expect(Math.abs(plan.width / plan.height - 2250 / 4000)).toBeLessThan(0.001);
  });

  test("without enlargement the available resolution is preserved", () => {
    expect(planOutput(2250, 4000, 1)).toMatchObject({ width: 2250, height: 4000, scale: 1, limited: false });
  });
});

describe("modos de qualidade", () => {
  test("there are seven modes and only Normal leaves the photo untouched", () => {
    expect(MODES).toHaveLength(7);
    expect(MODES.filter((mode) => isPassThrough(mode.params, 0)).map((mode) => mode.id)).toEqual(["normal"]);
  });

  test("Normal with exposure compensation is not a pass-through", () => {
    expect(isPassThrough(getMode("normal").params, 1)).toBe(false);
  });

  test("Normal applies no correction at all", () => {
    const corrections = deriveCorrections(neutral, getMode("normal").params, 0);
    expect(describeCorrections(corrections, 1)).toEqual([]);
  });

  test("only Foto esticada enlarges", () => {
    expect(MODES.filter((mode) => mode.params.upscale).map((mode) => mode.id)).toEqual(["esticada"]);
  });
});

describe("correções medidas na foto", () => {
  test("a dark photo is lifted in low-light mode, a bright one is not", () => {
    const params = getMode("poucaLuz").params;
    const dark = deriveCorrections({ ...neutral, meanLuma: 0.12, whitePoint: 0.6 }, params, 0);
    const bright = deriveCorrections({ ...neutral, meanLuma: 0.55 }, params, 0);
    expect(dark.gamma).toBeLessThan(0.8);
    expect(bright.gamma).toBe(1);
  });

  test("a color cast is pulled toward neutral without changing brightness", () => {
    const stats = measureTone(solid(150, 120, 90));
    const wb = deriveCorrections({ ...stats, noise: 0.01 }, getMode("profissional").params, 0).whiteBalance;
    expect(wb[0]).toBeLessThan(1);
    expect(wb[2]).toBeGreaterThan(1);
    const before = 0.2126 * 150 + 0.7152 * 120 + 0.0722 * 90;
    const after = 0.2126 * 150 * wb[0] + 0.7152 * 120 * wb[1] + 0.0722 * 90 * wb[2];
    expect(after).toBeCloseTo(before, 3);
  });

  test("noisier photos get a stronger noise filter", () => {
    const params = getMode("super").params;
    const clean = deriveCorrections({ ...neutral, noise: 0.004 }, params, 0);
    const noisy = deriveCorrections({ ...neutral, noise: 0.04 }, params, 0);
    expect(noisy.denoiseSigma).toBeGreaterThan(clean.denoiseSigma);
  });

  test("a flat patch measures no noise and a noisy one does", () => {
    expect(measureNoise(solid(128, 128, 128, 16 * 16), 16, 16)).toBe(0);
    const noisy = new Uint8Array(32 * 32 * 4);
    let seed = 7;
    for (let i = 0; i < 32 * 32; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const v = 128 + ((seed >> 8) % 41) - 20;
      noisy.set([v, v, v, 255], i * 4);
    }
    expect(measureNoise(noisy, 32, 32)).toBeGreaterThan(0.02);
  });

  test("black and white points come from the photo", () => {
    const data = new Uint8Array(200 * 4);
    for (let i = 0; i < 200; i++) {
      const v = 40 + Math.round((i / 199) * 150);
      data.set([v, v, v, 255], i * 4);
    }
    const stats = measureTone(data);
    expect(stats.blackPoint).toBeCloseTo(40 / 255, 1);
    expect(stats.whitePoint).toBeCloseTo(190 / 255, 1);
  });

  test("exposure is one stop per unit, in thirds", () => {
    expect(deriveCorrections(neutral, getMode("normal").params, 1).gain).toBeCloseTo(2);
    expect(deriveCorrections(neutral, getMode("normal").params, -1).gain).toBeCloseTo(0.5);
    expect(snapEv(0.4)).toBeCloseTo(1 / 3);
    expect(snapEv(0.05)).toBe(0);
    expect(snapEv(5)).toBe(2);
  });
});
