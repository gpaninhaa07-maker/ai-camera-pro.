// Export: which file leaves the app, at which size, and where it goes.

import { getFormat } from "@/lib/camera/formats";
import { writeImage } from "@/lib/gallery/files";
import type { GalleryItem, StoredImage } from "@/lib/gallery/types";
import { renderResized } from "@/lib/processing/engine";

import { saveToDeviceGallery, sharePhoto, type SaveOutcome } from "./device";

export type ExportVersion = "original" | "enhanced";
/** "hd" keeps every pixel of the stored file; "instagram" makes a copy at the format's published size. */
export type ExportSize = "hd" | "instagram";

export const ALBUM: Record<ExportVersion, string> = {
  original: "AI Camera Pro Originais",
  enhanced: "AI Camera Pro Melhoradas",
};

export function versionOf(item: GalleryItem, version: ExportVersion): StoredImage | null {
  return version === "enhanced" ? item.enhanced : item.original;
}

/** The Instagram size for this photo, or null when the photo has no format or is smaller than it. */
export function instagramSize(item: GalleryItem, version: ExportVersion): { width: number; height: number } | null {
  const image = versionOf(item, version);
  if (!item.formatId || !image) return null;
  const format = getFormat(item.formatId);
  return { width: format.width, height: format.height };
}

async function fileFor(item: GalleryItem, version: ExportVersion, size: ExportSize): Promise<{ uri: string; name: string }> {
  const image = versionOf(item, version);
  if (!image) throw new Error("missing version");
  const base = `AICameraPro_${item.id}_${version === "enhanced" ? "melhorada" : "original"}`;
  const target = size === "instagram" ? instagramSize(item, version) : null;
  if (!target || (target.width === image.width && target.height === image.height)) return { uri: image.uri, name: `${base}.jpg` };
  const bytes = await renderResized(image.uri, target.width, target.height);
  const name = `${base}_${target.width}x${target.height}.jpg`;
  return { uri: writeImage("Exportadas", name, bytes).uri, name };
}

export async function saveToPhone(item: GalleryItem, version: ExportVersion, size: ExportSize): Promise<SaveOutcome> {
  const file = await fileFor(item, version, size);
  return saveToDeviceGallery(file.uri, ALBUM[version]);
}

export async function share(item: GalleryItem, version: ExportVersion, size: ExportSize): Promise<void> {
  const file = await fileFor(item, version, size);
  await sharePhoto(file.uri, file.name);
}
