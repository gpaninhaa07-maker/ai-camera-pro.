// The image pipeline. Every step here changes real pixels with Skia on the phone's GPU; nothing is simulated.
// Work is split into stages with a pause between them, so the screen keeps updating and a stage boundary can cancel.
// Every image and surface is disposed as soon as the next stage no longer needs it, to keep peak memory low.

import {
  AlphaType,
  ColorType,
  FilterMode,
  ImageFormat,
  MipmapMode,
  Skia,
  TileMode,
  type SkImage,
  type SkRuntimeEffect,
  type SkShader,
  type SkSurface,
} from "@shopify/react-native-skia";
import { Platform } from "react-native";

import { cropForFormat, type PhotoFormat, type Rect } from "@/lib/camera/formats";

import { deriveCorrections, describeCorrections, measureNoise, measureTone, type Corrections, type PhotoStats } from "./analysis";
import type { ModeParams } from "./modes";
import { fitInside, planOutput, type OutputPlan } from "./plan";
import { DENOISE_SKSL, FINISH_SKSL } from "./shaders";

export type ProcessingFailure = "decode" | "memory" | "encode";

export class ProcessingError extends Error {
  constructor(public readonly reason: ProcessingFailure) {
    super(reason);
  }
}

export class CancelledError extends Error {
  constructor() {
    super("cancelled");
  }
}

/** What to tell the person when a step fails, without technical words. */
export function failureMessage(error: unknown): string {
  if (error instanceof ProcessingError) {
    if (error.reason === "decode") return "Não foi possível abrir esta foto. O arquivo pode estar em um formato não suportado.";
    if (error.reason === "memory") return "Faltou memória para processar nesse tamanho. Feche outros aplicativos ou escolha uma ampliação menor.";
    return "Não foi possível gravar a foto processada.";
  }
  return "O processamento falhou. Tente de novo.";
}

const THUMB_SIDE = 480;
const ORIGINAL_QUALITY = 97;
const ENHANCED_QUALITY = 95;
const THUMB_QUALITY = 82;

let denoiseEffect: SkRuntimeEffect | null = null;
let finishEffect: SkRuntimeEffect | null = null;

function effects() {
  denoiseEffect ??= Skia.RuntimeEffect.Make(DENOISE_SKSL);
  finishEffect ??= Skia.RuntimeEffect.Make(FINISH_SKSL);
  if (!denoiseEffect || !finishEffect) throw new Error("processing shaders failed to compile");
  return { denoise: denoiseEffect, finish: finishEffect };
}

/** Lets the screen draw a frame and handle touches (Cancel) before the next stage starts. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 24));

function makeSurface(width: number, height: number): SkSurface {
  let surface: SkSurface | null = null;
  // On the phone, offscreen surfaces share one GPU context. In the browser each would open its own, and images
  // could not pass between them, so the browser draws on the CPU.
  if (Platform.OS !== "web") {
    try {
      surface = Skia.Surface.MakeOffscreen(width, height);
    } catch {
      surface = null;
    }
  }
  if (!surface) {
    try {
      surface = Skia.Surface.Make(width, height);
    } catch {
      surface = null;
    }
  }
  if (!surface) throw new ProcessingError("memory");
  return surface;
}

function snapshot(surface: SkSurface): SkImage {
  surface.flush();
  const image = surface.makeImageSnapshot();
  surface.dispose();
  return image;
}

/** Draws a shader over a whole new surface and returns the result. */
function drawShader(width: number, height: number, shader: SkShader): SkImage {
  const surface = makeSurface(width, height);
  const paint = Skia.Paint();
  paint.setShader(shader);
  surface.getCanvas().drawPaint(paint);
  const image = snapshot(surface);
  paint.dispose();
  shader.dispose();
  return image;
}

/** Copies a region of an image to a new size, with smooth sampling in both directions. */
function drawRegion(image: SkImage, region: Rect, width: number, height: number): SkImage {
  const surface = makeSurface(width, height);
  const paint = Skia.Paint();
  const src = Skia.XYWHRect(region.x, region.y, region.width, region.height);
  const dst = Skia.XYWHRect(0, 0, width, height);
  const canvas = surface.getCanvas();
  if (width > region.width * 1.01) canvas.drawImageRectCubic(image, src, dst, 0, 0.5, paint);
  else {
    const reducing = width < region.width * 0.6;
    canvas.drawImageRectOptions(image, src, dst, FilterMode.Linear, reducing ? MipmapMode.Linear : MipmapMode.None, paint);
  }
  const result = snapshot(surface);
  paint.dispose();
  return result;
}

/** The image as a shader in output coordinates, scaled by `scale`. */
function imageShader(image: SkImage, scale: number): SkShader {
  const matrix = Skia.Matrix();
  matrix.scale(scale, scale);
  if (scale > 1.01) return image.makeShaderCubic(TileMode.Clamp, TileMode.Clamp, 0, 0.5, matrix);
  return image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, scale < 0.6 ? MipmapMode.Linear : MipmapMode.None, matrix);
}

async function open(uri: string): Promise<SkImage> {
  let image: SkImage | null = null;
  try {
    const data = await Skia.Data.fromURI(uri);
    image = Skia.Image.MakeImageFromEncoded(data);
    data.dispose();
  } catch {
    image = null;
  }
  if (!image || image.width() < 1 || image.height() < 1) throw new ProcessingError("decode");
  return image;
}

function encode(image: SkImage, quality: number): Uint8Array {
  let bytes: Uint8Array | null = null;
  try {
    bytes = image.encodeToBytes(ImageFormat.JPEG, quality);
  } catch {
    bytes = null;
  }
  if (!bytes || bytes.length === 0) throw new ProcessingError("encode");
  return bytes;
}

function thumbnail(image: SkImage): Uint8Array {
  const size = fitInside(image.width(), image.height(), THUMB_SIDE, THUMB_SIDE);
  const small = drawRegion(image, { x: 0, y: 0, width: image.width(), height: image.height() }, size.width, size.height);
  try {
    return encode(small, THUMB_QUALITY);
  } finally {
    small.dispose();
  }
}

function readRgba(image: SkImage): Uint8Array | null {
  const pixels = image.readPixels(0, 0, {
    width: image.width(),
    height: image.height(),
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  return pixels instanceof Uint8Array ? pixels : null;
}

/** Measures brightness, color balance and noise from two small copies of the photo. */
function analyze(image: SkImage): PhotoStats {
  const width = image.width();
  const height = image.height();
  const reducedSize = fitInside(width, height, 160, 160);
  const reduced = drawRegion(image, { x: 0, y: 0, width, height }, reducedSize.width, reducedSize.height);
  const toneBytes = readRgba(reduced);
  reduced.dispose();

  const patchSide = Math.min(128, width, height);
  const patchRegion = { x: Math.floor((width - patchSide) / 2), y: Math.floor((height - patchSide) / 2), width: patchSide, height: patchSide };
  const patch = drawRegion(image, patchRegion, patchSide, patchSide);
  const patchBytes = readRgba(patch);
  patch.dispose();

  const tone = toneBytes ? measureTone(toneBytes) : { meanLuma: 0.5, blackPoint: 0, whitePoint: 1, meanRgb: [0.5, 0.5, 0.5] as [number, number, number] };
  return { ...tone, noise: patchBytes ? measureNoise(patchBytes, patchSide, patchSide) : 0.012 };
}

/** Reads lightweight tone and color statistics without changing or exporting the original. */
export async function inspectPhotoStats(uri: string): Promise<PhotoStats> {
  const image = await open(uri);
  try {
    return analyze(image);
  } finally {
    image.dispose();
  }
}

export type EncodedPhoto = { bytes: Uint8Array; thumb: Uint8Array; width: number; height: number };

/**
 * Opens a captured or imported photo and keeps exactly what was framed, at the camera's own resolution.
 * No tone, color or sharpness change: this is the original the app never overwrites.
 */
export async function prepareOriginal(uri: string, format: PhotoFormat | null): Promise<EncodedPhoto> {
  const image = await open(uri);
  let framed: SkImage | null = null;
  try {
    const full = { x: 0, y: 0, width: image.width(), height: image.height() };
    const crop = format ? cropForFormat(image.width(), image.height(), format) : full;
    const plan = planOutput(crop.width, crop.height, 1);
    framed = drawRegion(image, crop, plan.width, plan.height);
    await pause();
    return { bytes: encode(framed, ORIGINAL_QUALITY), thumb: thumbnail(framed), width: plan.width, height: plan.height };
  } finally {
    image.dispose();
    framed?.dispose();
  }
}

/** A copy of a stored photo at an exact size (the Instagram sizes), for export. */
export async function renderResized(uri: string, width: number, height: number): Promise<Uint8Array> {
  const image = await open(uri);
  let resized: SkImage | null = null;
  try {
    resized = drawRegion(image, { x: 0, y: 0, width: image.width(), height: image.height() }, width, height);
    return encode(resized, ENHANCED_QUALITY);
  } finally {
    image.dispose();
    resized?.dispose();
  }
}

export type EnhanceJob = {
  sourceUri: string;
  params: ModeParams;
  /** Requested enlargement of each side; 1 keeps the resolution. */
  requestedScale: 1 | 2 | 4;
  /** Exposure compensation in stops. */
  ev: number;
};

export type EnhanceHooks = {
  /** Called when a stage starts: its name, and how much of the work is done (0–1). */
  onStage: (label: string, progress: number) => void;
  isCancelled: () => boolean;
};

export type EnhanceResult = EncodedPhoto & {
  plan: OutputPlan;
  stats: PhotoStats;
  corrections: Corrections;
  /** What was applied, in plain words. */
  applied: string[];
};

export async function enhancePhoto(job: EnhanceJob, hooks: EnhanceHooks): Promise<EnhanceResult> {
  const { denoise, finish } = effects();
  const held: SkImage[] = [];
  const hold = (image: SkImage) => {
    held.push(image);
    return image;
  };
  const release = (image: SkImage) => {
    const index = held.indexOf(image);
    if (index >= 0) held.splice(index, 1);
    image.dispose();
  };

  const stages = ["Abrindo a foto", "Medindo luz, cor e ruído"];
  const willDenoise = job.params.denoise > 0;
  if (willDenoise) stages.push("Reduzindo o ruído");
  stages.push(job.requestedScale > 1 ? "Ampliando a resolução" : "Ajustando luz, cor e nitidez");
  stages.push("Gravando a foto");
  let stage = 0;
  const next = async () => {
    if (hooks.isCancelled()) throw new CancelledError();
    hooks.onStage(stages[stage], stage / stages.length);
    stage++;
    await pause();
    if (hooks.isCancelled()) throw new CancelledError();
  };

  try {
    await next();
    let current = hold(await open(job.sourceUri));
    const sourceWidth = current.width();
    const sourceHeight = current.height();

    await next();
    const stats = analyze(current);
    const corrections = deriveCorrections(stats, job.params, job.ev);
    const plan = planOutput(sourceWidth, sourceHeight, job.requestedScale);

    // Noise is removed at the photo's own resolution (or the reduced one), before any enlargement spreads it.
    const workScale = Math.min(1, plan.scale);
    if (willDenoise) {
      await next();
      const workWidth = Math.max(1, Math.round(sourceWidth * workScale));
      const workHeight = Math.max(1, Math.round(sourceHeight * workScale));
      const shader = denoise.makeShaderWithChildren([1, corrections.denoiseSigma], [imageShader(current, workWidth / sourceWidth)]);
      const cleaned = hold(drawShader(workWidth, workHeight, shader));
      release(current);
      current = cleaned;
    }

    await next();
    const toOutput = plan.width / current.width();
    const sharpStep = Math.max(1, plan.scale);
    const clarityStep = Math.max(4, Math.max(plan.width, plan.height) / 220);
    const uniforms = [
      sharpStep,
      corrections.sharpen,
      clarityStep,
      corrections.clarity,
      corrections.whiteBalance[0],
      corrections.whiteBalance[1],
      corrections.whiteBalance[2],
      corrections.gain,
      corrections.black,
      corrections.white,
      corrections.gamma,
      corrections.contrast,
      corrections.vibrance,
      job.params.aesthetic,
    ];
    const finished = hold(drawShader(plan.width, plan.height, finish.makeShaderWithChildren(uniforms, [imageShader(current, toOutput)])));
    release(current);

    await next();
    const bytes = encode(finished, ENHANCED_QUALITY);
    const thumb = thumbnail(finished);
    hooks.onStage(stages[stages.length - 1], 1);
    return {
      bytes,
      thumb,
      width: plan.width,
      height: plan.height,
      plan,
      stats,
      corrections,
      applied: describeCorrections(corrections, plan.scale),
    };
  } finally {
    // Free every pixel buffer, also after a failure or a cancel.
    for (const image of held.splice(0)) image.dispose();
  }
}
