// The internal gallery: an index of photos in device storage plus the files themselves.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

import type { PhotoFormat } from "@/lib/camera/formats";
import type { EnhanceResult } from "@/lib/ai/enhancer";
import { prepareOriginal } from "@/lib/processing/engine";
import type { ModeId } from "@/lib/processing/modes";

import { persistent, removeFile, writeImage } from "./files";
import type { EnhancedImage, GalleryItem } from "./types";

const INDEX_KEY = "aicamerapro.gallery.v1";

type State = { items: GalleryItem[]; ready: boolean };

let state: State = { items: [], ready: false };
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function setState(next: State) {
  state = next;
  for (const listener of listeners) listener();
  if (persistent && next.ready) AsyncStorage.setItem(INDEX_KEY, JSON.stringify(next.items)).catch(() => {});
}

function load(): Promise<void> {
  loading ??= (async () => {
    let items: GalleryItem[] = [];
    if (persistent) {
      try {
        const raw = await AsyncStorage.getItem(INDEX_KEY);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) items = parsed as GalleryItem[];
      } catch {
        items = [];
      }
    }
    // Photos added while the index was loading stay in front.
    state = { items: [...state.items, ...items], ready: true };
    for (const listener of listeners) listener();
  })();
  return loading;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => state;

export function useGallery(): State {
  useEffect(() => {
    load();
  }, []);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useGalleryItem(id: string | undefined): { item: GalleryItem | undefined; ready: boolean } {
  const { items, ready } = useGallery();
  return { item: items.find((entry) => entry.id === id), ready };
}

function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function fileStamp(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

/** Stores a captured or imported photo as a new original. The source file is not modified. */
export async function addOriginal(sourceUri: string, format: PhotoFormat | null, source: GalleryItem["source"], ev = 0): Promise<GalleryItem> {
  await load();
  const photo = await prepareOriginal(sourceUri, format);
  const id = newId();
  const createdAt = Date.now();
  const name = `AICP_${fileStamp(createdAt)}_${id.slice(-4)}`;
  const file = writeImage("Originais", `${name}.jpg`, photo.bytes);
  const thumb = writeImage("Miniaturas", `${name}_mini.jpg`, photo.thumb);
  const item: GalleryItem = {
    id,
    createdAt,
    source,
    formatId: format?.id ?? null,
    ev,
    original: { uri: file.uri, thumbUri: thumb.uri, width: photo.width, height: photo.height, bytes: file.bytes },
    enhanced: null,
  };
  setState({ ...state, items: [item, ...state.items] });
  return item;
}

function removeEnhancedFiles(enhanced: EnhancedImage | null) {
  if (!enhanced) return;
  removeFile(enhanced.uri);
  removeFile(enhanced.thumbUri);
}

/** Stores a processed result beside its original. A previous result for the same photo is replaced; the original never is. */
export function saveEnhanced(id: string, result: EnhanceResult, modeId: ModeId, requestedScale: 1 | 2 | 4): GalleryItem | undefined {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return undefined;
  const createdAt = Date.now();
  const name = `AICP_${fileStamp(item.createdAt)}_${id.slice(-4)}_${modeId}_${createdAt.toString(36)}`;
  const file = writeImage("Melhoradas", `${name}.jpg`, result.bytes);
  const thumb = writeImage("Miniaturas", `${name}_mini.jpg`, result.thumb);
  removeEnhancedFiles(item.enhanced);
  const enhanced: EnhancedImage = {
    uri: file.uri,
    thumbUri: thumb.uri,
    width: result.width,
    height: result.height,
    bytes: file.bytes,
    modeId,
    requestedScale,
    scale: result.plan.scale,
    limited: result.plan.limited,
    applied: result.applied,
    createdAt,
  };
  const updated = { ...item, enhanced };
  setState({ ...state, items: state.items.map((entry) => (entry.id === id ? updated : entry)) });
  return updated;
}

export function deleteEnhanced(id: string): void {
  const item = state.items.find((entry) => entry.id === id);
  if (!item?.enhanced) return;
  removeEnhancedFiles(item.enhanced);
  setState({ ...state, items: state.items.map((entry) => (entry.id === id ? { ...entry, enhanced: null } : entry)) });
}

export function deleteItem(id: string): void {
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return;
  removeFile(item.original.uri);
  removeFile(item.original.thumbUri);
  removeEnhancedFiles(item.enhanced);
  setState({ ...state, items: state.items.filter((entry) => entry.id !== id) });
}
