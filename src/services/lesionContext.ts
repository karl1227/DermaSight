import type { NormalizedCrop } from './imageProcessingService';

/** Experimental display-only veto for mask boxes on background/shadows.
 * This is not proof of skin, lesion detection, or clinical validity.
 */
export function hasSurroundingSkinSupport(
  rgb: Uint8Array,
  size: number,
  bounds: NormalizedCrop,
): boolean {
  if (rgb.length !== size * size * 3) return false;
  const left = Math.floor(bounds.left * size),
    top = Math.floor(bounds.top * size);
  const right = Math.ceil(bounds.right * size),
    bottom = Math.ceil(bounds.bottom * size);
  const margin = Math.max(
    4,
    Math.ceil(Math.max(right - left, bottom - top) * 0.2),
  );
  const areas = [
    [left - margin, top - margin, right + margin, top],
    [left - margin, bottom, right + margin, bottom + margin],
    [left - margin, top, left, bottom],
    [right, top, right + margin, bottom],
  ];
  let supported = 0,
    total = 0,
    skin = 0;
  for (const [x0, y0, x1, y1] of areas) {
    let sideTotal = 0,
      sideSkin = 0;
    for (let y = Math.max(0, y0); y < Math.min(size, y1); y++) {
      for (let x = Math.max(0, x0); x < Math.min(size, x1); x++) {
        const i = (y * size + x) * 3,
          r = rgb[i],
          g = rgb[i + 1],
          b = rgb[i + 2];
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        sideTotal++;
        if (
          cb >= 77 &&
          cb <= 127 &&
          cr >= 133 &&
          cr <= 173 &&
          Math.max(r, g, b) - Math.min(r, g, b) > 7 &&
          r > b &&
          r >= g
        )
          sideSkin++;
      }
    }
    if (sideTotal && sideSkin / sideTotal >= 0.45) supported++;
    total += sideTotal;
    skin += sideSkin;
  }
  return supported >= 3 && total > 0 && skin / total >= 0.55;
}
