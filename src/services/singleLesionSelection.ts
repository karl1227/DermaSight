import type { NormalizedCrop } from './imageProcessingService';
import { deduplicateLesionBounds } from './regionCandidates';

/** Resolve the user's single, centred target from image-supported proposals.
 * Spatial preference is not a lesion probability or a diagnostic confidence.
 * Ambiguous competing regions yield no box rather than an arbitrary selection.
 */
export function selectSingleLesionBounds(
  regions: NormalizedCrop[],
): NormalizedCrop | undefined {
  const candidates = deduplicateLesionBounds(regions)
    .map(box => ({
      box,
      area: (box.right - box.left) * (box.bottom - box.top),
      distance: Math.hypot(
        (box.left + box.right) / 2 - 0.5,
        (box.top + box.bottom) / 2 - 0.5,
      ),
    }))
    .sort((a, b) => b.area - a.area);
  if (!candidates.length) return undefined;
  if (candidates.length === 1) return candidates[0].box;
  const largest = candidates[0];
  // A large central target should not lose to a much smaller incidental spot.
  if (largest.distance <= 0.3 && largest.area >= candidates[1].area * 4)
    return largest.box;
  const comparable = candidates
    .filter(region => region.area >= largest.area * 0.2)
    .sort((a, b) => a.distance - b.distance);
  if (comparable.length === 1)
    return comparable[0].distance <= 0.3 ? comparable[0].box : undefined;
  if (
    comparable[0].distance <= 0.25 &&
    comparable[1].distance - comparable[0].distance >= 0.08
  )
    return comparable[0].box;
  return undefined;
}
