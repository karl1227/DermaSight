import type { LesionHighlight } from '../types';
import { validLesionBounds } from '../components/LesionRegionPreview';

export function readLesionHighlight(
  value?: string | null,
): LesionHighlight | undefined {
  if (!value) return undefined;
  try {
    const parsed = JSON.parse(value);
    if (
      typeof parsed.uri === 'string' &&
      parsed.uri &&
      Number.isFinite(parsed.width) &&
      parsed.width > 0 &&
      Number.isFinite(parsed.height) &&
      parsed.height > 0 &&
      validLesionBounds(parsed.bounds)
    )
      return {
        ...parsed,
        ...(Array.isArray(parsed.regions)
          ? { regions: parsed.regions.filter(validLesionBounds).slice(0, 20) }
          : { regions: undefined }),
      };
  } catch {
    /* Older records may have no annotation. */
  }
  return undefined;
}
