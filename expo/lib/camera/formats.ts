// FORMATO DA FOTO: the Instagram frames the camera shows before capture and crops to after it.

export type FormatId = "stories" | "feed" | "square" | "landscape";

export type PhotoFormat = {
  id: FormatId;
  label: string;
  ratioLabel: string;
  /** Instagram's published size for this frame, in pixels. */
  width: number;
  height: number;
};

export const FORMATS: readonly PhotoFormat[] = [
  { id: "stories", label: "Stories", ratioLabel: "9:16", width: 1080, height: 1920 },
  { id: "feed", label: "Feed vertical", ratioLabel: "4:5", width: 1080, height: 1350 },
  { id: "square", label: "Quadrado", ratioLabel: "1:1", width: 1080, height: 1080 },
  { id: "landscape", label: "Paisagem", ratioLabel: "16:9", width: 1920, height: 1080 },
];

export function getFormat(id: FormatId): PhotoFormat {
  return FORMATS.find((format) => format.id === id) ?? FORMATS[0];
}

export type Rect = { x: number; y: number; width: number; height: number };

/**
 * The largest centred rectangle with the format's proportions inside a box.
 *
 * The same function places the frame over the preview and crops the captured photo, so what is framed is what is kept.
 */
export function centeredCrop(boxWidth: number, boxHeight: number, ratioWidth: number, ratioHeight: number): Rect {
  const ratio = ratioWidth / ratioHeight;
  let width = boxWidth;
  let height = boxWidth / ratio;
  if (height > boxHeight) {
    height = boxHeight;
    width = boxHeight * ratio;
  }
  return { x: (boxWidth - width) / 2, y: (boxHeight - height) / 2, width, height };
}

/** The crop in whole pixels, never outside the photo. */
export function cropForFormat(photoWidth: number, photoHeight: number, format: PhotoFormat): Rect {
  const crop = centeredCrop(photoWidth, photoHeight, format.width, format.height);
  const width = Math.max(1, Math.min(photoWidth, Math.round(crop.width)));
  const height = Math.max(1, Math.min(photoHeight, Math.round(crop.height)));
  return { x: Math.floor((photoWidth - width) / 2), y: Math.floor((photoHeight - height) / 2), width, height };
}
