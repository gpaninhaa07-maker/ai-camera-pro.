// Browser twin of files.ts: photos are held in memory for the session, since a web page has no app folder.

export type Folder = "Originais" | "Melhoradas" | "Miniaturas" | "Exportadas";

export const persistent = false;

export function writeImage(_folder: Folder, _name: string, bytes: Uint8Array): { uri: string; bytes: number } {
  const copy = new Uint8Array(bytes);
  const blob = new Blob([copy.buffer], { type: "image/jpeg" });
  return { uri: URL.createObjectURL(blob), bytes: bytes.length };
}

export function removeFile(uri: string): void {
  URL.revokeObjectURL(uri);
}
