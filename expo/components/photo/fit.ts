/** The largest box with the given proportions (width / height) that fits an area. */
export function fitBox(areaWidth: number, areaHeight: number, aspect: number): { width: number; height: number } {
  if (areaWidth <= 0 || areaHeight <= 0 || aspect <= 0) return { width: 0, height: 0 };
  let width = areaWidth;
  let height = areaWidth / aspect;
  if (height > areaHeight) {
    height = areaHeight;
    width = areaHeight * aspect;
  }
  return { width: Math.floor(width), height: Math.floor(height) };
}
