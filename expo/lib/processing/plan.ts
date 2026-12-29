// Output size planning: what resolution a photo is processed at, within what a 4 GB phone can hold.

export type Limits = {
  /** Longest side of any processed photo, in pixels (GPU texture limit of mid-range Android phones). */
  maxSide: number;
  /** Total pixels of any processed photo. 24 MP is 96 MB of pixels while it is being drawn. */
  maxPixels: number;
};

export const DEVICE_LIMITS: Limits = { maxSide: 8192, maxPixels: 24_000_000 };

export type OutputPlan = {
  width: number;
  height: number;
  /** Real enlargement applied to each side: 1 keeps the resolution, below 1 means the photo was reduced. */
  scale: number;
  /** True when the requested size did not fit the limits and a smaller one is used. */
  limited: boolean;
};

/** Scales both sides by the same factor, so the photo is never deformed. */
export function planOutput(sourceWidth: number, sourceHeight: number, requestedScale: number, limits: Limits = DEVICE_LIMITS): OutputPlan {
  const longest = Math.max(sourceWidth, sourceHeight);
  const bySide = limits.maxSide / longest;
  const byPixels = Math.sqrt(limits.maxPixels / (sourceWidth * sourceHeight));
  const scale = Math.min(requestedScale, bySide, byPixels);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
    scale,
    limited: scale < requestedScale - 1e-6,
  };
}

/** Size that fits inside a box, keeping proportions, never enlarging. */
export function fitInside(width: number, height: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function megapixels(width: number, height: number): number {
  return (width * height) / 1_000_000;
}
