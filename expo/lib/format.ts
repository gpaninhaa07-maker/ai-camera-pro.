const pad = (value: number) => String(value).padStart(2, "0");

/** 28/12/2026 22:59 */
export function formatDateTime(timestamp: number): string {
  const d = new Date(timestamp);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 28/12 22:59 */
export function formatShortDate(timestamp: number): string {
  const d = new Date(timestamp);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 2160 × 3840 */
export function formatSize(width: number, height: number): string {
  return `${width} × ${height}`;
}

/** 8,3 MP */
export function formatMegapixels(width: number, height: number): string {
  const mp = (width * height) / 1_000_000;
  return `${mp >= 10 ? mp.toFixed(0) : mp.toFixed(1).replace(".", ",")} MP`;
}

/** 3,4 MB */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
