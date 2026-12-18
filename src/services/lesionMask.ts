import type { NormalizedCrop } from './imageProcessingService';

/** Keep separate connected mask regions, never one box around scattered pixels. */
export function summarizeLesionMask(mask: Float32Array, size = 256) {
  if (mask.length !== size * size)
    throw new Error('Unexpected segmentation mask size.');
  const seen = new Uint8Array(mask.length);
  const queue = new Int32Array(mask.length);
  let total = 0;
  for (const probability of mask) {
    if (!Number.isFinite(probability))
      throw new Error('Invalid segmentation output.');
    total += Math.min(1, Math.max(0, probability));
  }
  const candidates: {
    count: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
  }[] = [];
  for (let seed = 0; seed < mask.length; seed++) {
    if (seen[seed] || mask[seed] < 0.5) continue;
    let head = 0,
      tail = 1;
    queue[0] = seed;
    seen[seed] = 1;
    const region = { count: 0, left: size, top: size, right: 0, bottom: 0 };
    while (head < tail) {
      const index = queue[head++];
      const x = index % size,
        y = Math.floor(index / size);
      region.count++;
      region.left = Math.min(region.left, x);
      region.right = Math.max(region.right, x);
      region.top = Math.min(region.top, y);
      region.bottom = Math.max(region.bottom, y);
      const visit = (neighbor: number) => {
        if (!seen[neighbor] && mask[neighbor] >= 0.5) {
          seen[neighbor] = 1;
          queue[tail++] = neighbor;
        }
      };
      if (x > 0) visit(index - 1);
      if (x + 1 < size) visit(index + 1);
      if (y > 0) visit(index - size);
      if (y + 1 < size) visit(index + size);
    }
    const width = region.right - region.left + 1;
    const height = region.bottom - region.top + 1;
    // Conservative preview guards: background connected to the photo edges,
    // long frame-spanning regions and sparse outlines are not lesion targets.
    // These rules never decide whether the user may run classification.
    const interior =
      region.left > 1 &&
      region.top > 1 &&
      region.right < size - 2 &&
      region.bottom < size - 2;
    const compact =
      width < size * 0.75 &&
      height < size * 0.75 &&
      (width * height) / mask.length < 0.5 &&
      region.count / (width * height) >= 0.2;
    if (interior && compact && region.count >= 32) candidates.push(region);
  }
  candidates.sort((a, b) => b.count - a.count);
  const regions: NormalizedCrop[] = [];
  for (const region of candidates.slice(0, 20)) {
    const margin = Math.max(
      2,
      Math.ceil(
        Math.max(
          region.right - region.left + 1,
          region.bottom - region.top + 1,
        ) * 0.08,
      ),
    );
    const box = {
      left: Math.max(0, (region.left - margin) / size),
      top: Math.max(0, (region.top - margin) / size),
      right: Math.min(1, (region.right + 1 + margin) / size),
      bottom: Math.min(1, (region.bottom + 1 + margin) / size),
    };
    if ((box.right - box.left) * (box.bottom - box.top) < 0.8)
      regions.push(box);
  }
  const bounds = regions[0];
  return {
    coveragePercent:
      Math.round(
        (candidates.reduce((sum, region) => sum + region.count, 0) /
          mask.length) *
          1000,
      ) / 10,
    meanProbability: Math.round((total / mask.length) * 1000) / 1000,
    lesionDetected: !!bounds,
    bounds,
    regions,
  };
}
