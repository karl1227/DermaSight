import type { NormalizedCrop } from './imageProcessingService';
export function deduplicateLesionBounds(
  regions: NormalizedCrop[],
): NormalizedCrop[] {
  const accepted: NormalizedCrop[] = [];
  for (const box of regions) {
    if (
      !box ||
      ![box.left, box.top, box.right, box.bottom].every(Number.isFinite) ||
      box.left < 0 ||
      box.top < 0 ||
      box.right > 1 ||
      box.bottom > 1 ||
      box.right <= box.left ||
      box.bottom <= box.top
    )
      continue;
    const area = (box.right - box.left) * (box.bottom - box.top);
    if (area >= 0.8) continue;
    const duplicate = accepted.some(other => {
      const overlap =
        Math.max(
          0,
          Math.min(box.right, other.right) - Math.max(box.left, other.left),
        ) *
        Math.max(
          0,
          Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top),
        );
      const otherArea = (other.right - other.left) * (other.bottom - other.top);
      return (
        overlap / (area + otherArea - overlap) >= 0.4 ||
        overlap / Math.min(area, otherArea) >= 0.75
      );
    });
    if (!duplicate) accepted.push(box);
    // Bound annotation clutter and processing; not an exhaustive lesion count.
    if (accepted.length >= 20) break;
  }
  return accepted;
}
