import { CLASSIFIER_CONFIDENCE_THRESHOLD } from '../config/classifier';

// Gate the displayed model score, not the lesion's risk category.
export function needsConfidenceRetake(
  score: number,
  thresholdStatus?: string,
): boolean {
  return (
    thresholdStatus === 'Below Threshold' ||
    !Number.isFinite(score) ||
    score < CLASSIFIER_CONFIDENCE_THRESHOLD ||
    score > 100
  );
}
