import type { FormatId } from "@/lib/camera/formats";
import type { ModeId } from "@/lib/processing/modes";

export type StoredImage = {
  uri: string;
  thumbUri: string;
  width: number;
  height: number;
  /** File size in bytes. */
  bytes: number;
};

export type EnhancedImage = StoredImage & {
  modeId: ModeId;
  requestedScale: 1 | 2 | 4;
  /** The enlargement really applied to each side. */
  scale: number;
  /** True when the requested enlargement did not fit the phone's limits. */
  limited: boolean;
  applied: string[];
  createdAt: number;
};

export type GalleryItem = {
  id: string;
  /** When the photo was captured or imported. */
  createdAt: number;
  source: "camera" | "import";
  /** The frame it was captured in; null for an imported photo, which keeps its own proportions. */
  formatId: FormatId | null;
  /** Exposure compensation chosen at capture, in stops; applied whenever the photo is processed. */
  ev: number;
  original: StoredImage;
  enhanced: EnhancedImage | null;
};
