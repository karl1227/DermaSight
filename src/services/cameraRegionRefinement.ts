import type { NormalizedCrop } from './imageProcessingService';
import { hasSurroundingSkinSupport } from './lesionContext';
import { deduplicateLesionBounds } from './regionCandidates';

/** Shared display-only proposal refinement; this is not a trained detector.
 * Require visible contrast overlapping a model proposal. Try bounded context
 * windows so a small model fragment can describe a larger connected region.
 * Never search for unrelated spots or modify the classifier image.
 */
export function refineLesionRegion(
  rgb: Uint8Array,
  size: number,
  proposal: NormalizedCrop,
): NormalizedCrop[] {
  if (
    !Number.isInteger(size) ||
    size < 8 ||
    rgb.length !== size * size * 3 ||
    ![proposal.left, proposal.top, proposal.right, proposal.bottom].every(
      Number.isFinite,
    ) ||
    proposal.left < 0 ||
    proposal.top < 0 ||
    proposal.right > 1 ||
    proposal.bottom > 1 ||
    proposal.left >= proposal.right ||
    proposal.top >= proposal.bottom
  )
    return [];
  const seed = {
    left: Math.floor(proposal.left * size),
    top: Math.floor(proposal.top * size),
    right: Math.ceil(proposal.right * size),
    bottom: Math.ceil(proposal.bottom * size),
  };
  const cx = (seed.left + seed.right) / 2,
    cy = (seed.top + seed.bottom) / 2;
  const base = Math.max(
    24,
    Math.ceil(size * 0.08),
    Math.ceil(Math.max(seed.right - seed.left, seed.bottom - seed.top) * 1.5),
  );
  const candidates: NormalizedCrop[] = [];
  let previousSide = 0;
  // At most four windows, capped to the photo. Missing enclosure means omit the
  // outline, not forcibly expand it to the frame or block classification.
  for (const scale of [1, 2, 4, 8]) {
    const side = Math.min(size, base * scale);
    if (side === previousSide) break;
    previousSide = side;
    const left = Math.max(0, Math.min(size - side, Math.floor(cx - side / 2)));
    const top = Math.max(0, Math.min(size - side, Math.floor(cy - side / 2)));
    candidates.push(...refineWindow(rgb, size, left, top, side, seed));
  }
  // Whole supported extents take priority over fragments within the same area.
  // Distinct connected regions remain separate.
  candidates.sort((a, b) => area(b) - area(a));
  return deduplicateLesionBounds(candidates);
}

const area = (box: NormalizedCrop) =>
  (box.right - box.left) * (box.bottom - box.top);
const quantile = (histogram: Uint32Array, count: number, fraction: number) => {
  const target = Math.max(1, Math.ceil(count * fraction));
  let seen = 0;
  for (let value = 0; value < histogram.length; value++) {
    seen += histogram[value];
    if (seen >= target) return value;
  }
  return histogram.length - 1;
};

function refineWindow(
  rgb: Uint8Array,
  size: number,
  left: number,
  top: number,
  side: number,
  seed: { left: number; top: number; right: number; bottom: number },
): NormalizedCrop[] {
  const band = Math.max(3, Math.ceil(side * 0.1));
  const channels = [
    new Uint32Array(256),
    new Uint32Array(256),
    new Uint32Array(256),
  ];
  const ring: number[] = [];
  // Sample the outer band, with a bounded stride on large windows. Histogram
  // quantiles avoid sorting thousands of pixels for every model fragment.
  const stride = Math.max(1, Math.floor(side / 128));
  for (let y = 0; y < side; y += stride) {
    for (let x = 0; x < side; x += stride) {
      if (x >= band && x < side - band && y >= band && y < side - band)
        continue;
      const index = ((top + y) * size + left + x) * 3;
      ring.push(index);
      for (let c = 0; c < 3; c++) channels[c][rgb[index + c]]++;
    }
  }
  if (ring.length < 16) return [];
  const median = channels.map(histogram =>
    quantile(histogram, ring.length, 0.5),
  );
  const distance = (index: number) =>
    Math.sqrt(
      ((rgb[index] - median[0]) ** 2 +
        (rgb[index + 1] - median[1]) ** 2 +
        (rgb[index + 2] - median[2]) ** 2) /
        3,
    );
  const variation = new Uint32Array(256);
  for (const index of ring)
    variation[Math.min(255, Math.round(distance(index)))]++;
  const threshold = Math.max(18, quantile(variation, ring.length, 0.9) * 1.5);
  const active = new Uint8Array(side * side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++)
      if (distance(((top + y) * size + left + x) * 3) > threshold)
        active[y * side + x] = 1;
  const queue = new Int32Array(active.length);
  const result: { box: NormalizedCrop; count: number }[] = [];
  for (let start = 0; start < active.length; start++) {
    if (!active[start]) continue;
    let head = 0,
      tail = 1,
      overlap = 0,
      contrast = 0,
      x0 = side,
      y0 = side,
      x1 = 0,
      y1 = 0;
    queue[0] = start;
    active[start] = 0;
    while (head < tail) {
      const index = queue[head++],
        x = index % side,
        y = Math.floor(index / side);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      contrast += distance(((top + y) * size + left + x) * 3);
      if (
        left + x >= seed.left &&
        left + x < seed.right &&
        top + y >= seed.top &&
        top + y < seed.bottom
      )
        overlap++;
      const visit = (next: number) => {
        if (active[next]) {
          active[next] = 0;
          queue[tail++] = next;
        }
      };
      if (x > 0) visit(index - 1);
      if (x + 1 < side) visit(index + 1);
      if (y > 0) visit(index - side);
      if (y + 1 < side) visit(index + side);
    }
    const w = x1 - x0 + 1,
      h = y1 - y0 + 1;
    const seedArea = (seed.right - seed.left) * (seed.bottom - seed.top);
    // Tiny texture flecks, open arm edges/shadows and thin hair-like structures
    // do not justify a box. The component must actually overlap the proposal,
    // not merely have a bounding rectangle that encloses its location.
    if (
      tail < 12 ||
      w < 3 ||
      h < 3 ||
      x0 === 0 ||
      y0 === 0 ||
      x1 === side - 1 ||
      y1 === side - 1 ||
      Math.max(w / h, h / w) > 4 ||
      tail / (w * h) < 0.3 ||
      contrast / tail < threshold * 1.25 ||
      overlap < Math.max(3, Math.ceil(Math.min(seedArea, tail) * 0.15))
    )
      continue;
    const padding = Math.min(6, Math.max(2, Math.ceil(Math.max(w, h) * 0.08)));
    const box = {
      left: Math.max(0, (left + x0 - padding) / size),
      top: Math.max(0, (top + y0 - padding) / size),
      right: Math.min(1, (left + x1 + 1 + padding) / size),
      bottom: Math.min(1, (top + y1 + 1 + padding) / size),
    };
    // A tightly photographed lesion can occupy more than half the frame.
    // Require enclosure and coherent central support for these larger boxes;
    // retain the rejection of frame-filling regions and open arm shadows.
    const largeCloseUp = area(box) >= 0.5;
    const enclosed =
      box.left > 0 && box.top > 0 && box.right < 1 && box.bottom < 1;
    const centred =
      Math.hypot(
        (box.left + box.right) / 2 - 0.5,
        (box.top + box.bottom) / 2 - 0.5,
      ) <= 0.2;
    if (
      area(box) < 0.7 &&
      (!largeCloseUp || (enclosed && centred && tail / (w * h) >= 0.5)) &&
      hasSurroundingSkinSupport(rgb, size, box)
    )
      result.push({ box, count: tail });
  }
  // Do not promote tiny texture flecks to equal status with a clearly larger
  // coherent area inside the same proposal. This is an unvalidated display
  // safeguard, not a clinical lesion-size threshold.
  const minimum = Math.max(12, ...result.map(region => region.count * 0.03));
  return result
    .filter(region => region.count >= minimum)
    .map(region => region.box);
}

// Compatibility for existing callers; both entry points now use the same rule.
export const refineCameraRegion = refineLesionRegion;
