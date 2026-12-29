// Where photos live on the phone: one folder per kind inside the app's documents.
//   AICameraPro/Originais   the framed photo as captured, never overwritten
//   AICameraPro/Melhoradas  processed results
//   AICameraPro/Miniaturas  small copies for the gallery grid
// Exports made at another size are temporary and go to the cache.

import { Directory, File, Paths } from "expo-file-system";

export type Folder = "Originais" | "Melhoradas" | "Miniaturas" | "Exportadas";

/** True when files survive closing the app. */
export const persistent = true;

function directory(folder: Folder): Directory {
  const base = folder === "Exportadas" ? Paths.cache : Paths.document;
  const dir = new Directory(base, "AICameraPro", folder);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function writeImage(folder: Folder, name: string, bytes: Uint8Array): { uri: string; bytes: number } {
  const file = new File(directory(folder), name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  return { uri: file.uri, bytes: bytes.length };
}

export function removeFile(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Already gone.
  }
}
