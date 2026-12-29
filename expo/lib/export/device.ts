// Hands a photo file to Android: the phone's gallery (in an album per kind) or the share sheet.

import { Album, Asset, requestPermissionsAsync } from "expo-media-library";
import * as Sharing from "expo-sharing";

export type SaveOutcome = "saved" | "denied";

export async function saveToDeviceGallery(uri: string, albumName: string): Promise<SaveOutcome> {
  const permission = await requestPermissionsAsync(false, ["photo"]);
  if (!permission.granted) return "denied";
  try {
    const album = await Album.get(albumName);
    if (album) await Asset.create(uri, album);
    else await Album.create(albumName, [uri], false);
  } catch {
    // Some phones refuse album changes; the photo still goes to the gallery.
    await Asset.create(uri);
  }
  return "saved";
}

export async function canShare(): Promise<boolean> {
  return Sharing.isAvailableAsync();
}

export async function sharePhoto(uri: string, _fileName: string): Promise<void> {
  await Sharing.shareAsync(uri, { mimeType: "image/jpeg", dialogTitle: "Compartilhar foto", UTI: "public.jpeg" });
}
