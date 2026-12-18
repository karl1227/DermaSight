import type { NormalizedCrop } from './imageProcessingService';

/** In-memory centre view for localisation only; no classifier image is cropped. */
export function focusedRgbView(
  rgb: Uint8Array,
  size: number,
  fraction: number,
  outputSize = 256,
  center = { x: 0.5, y: 0.5 },
) {
  if (
    rgb.length !== size * size * 3 ||
    fraction <= 0 ||
    fraction > 1 ||
    !Number.isFinite(center.x) ||
    !Number.isFinite(center.y)
  )
    throw new Error('Invalid focus view.');
  const side = Math.max(1, Math.floor(size * fraction));
  const startX = Math.max(
    0,
    Math.min(size - side, Math.floor(center.x * size - side / 2)),
  );
  const startY = Math.max(
    0,
    Math.min(size - side, Math.floor(center.y * size - side / 2)),
  );
  const pixels = new Uint8Array(outputSize * outputSize * 3);
  for (let y = 0; y < outputSize; y++)
    for (let x = 0; x < outputSize; x++) {
      const px = startX + (x * (side - 1)) / Math.max(1, outputSize - 1),
        py = startY + (y * (side - 1)) / Math.max(1, outputSize - 1);
      const x0 = Math.floor(px),
        y0 = Math.floor(py),
        x1 = Math.min(size - 1, x0 + 1),
        y1 = Math.min(size - 1, y0 + 1);
      const dx = px - x0,
        dy = py - y0;
      for (let c = 0; c < 3; c++)
        pixels[(y * outputSize + x) * 3 + c] = Math.round(
          rgb[(y0 * size + x0) * 3 + c] * (1 - dx) * (1 - dy) +
            rgb[(y0 * size + x1) * 3 + c] * dx * (1 - dy) +
            rgb[(y1 * size + x0) * 3 + c] * (1 - dx) * dy +
            rgb[(y1 * size + x1) * 3 + c] * dx * dy,
        );
    }
  return {
    rgb: pixels,
    window: {
      left: startX / size,
      top: startY / size,
      right: (startX + side) / size,
      bottom: (startY + side) / size,
    },
  };
}
export function mapFocusedBounds(
  bounds: NormalizedCrop,
  window: NormalizedCrop,
): NormalizedCrop {
  return {
    left: window.left + bounds.left * (window.right - window.left),
    top: window.top + bounds.top * (window.bottom - window.top),
    right: window.left + bounds.right * (window.right - window.left),
    bottom: window.top + bounds.bottom * (window.bottom - window.top),
  };
}
