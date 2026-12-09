import type { LesionClass } from '../types';

// EfficientNetV2S TFLite export (300x300 RGB 0-255 input, 7-class softmax).
// Reported dataset accuracy is separate from per-image probability; never force an output score.
export const CLASSIFIER_MODEL_SHA256 =
  '4d991007070c3793917d2181b18299fd7e05b12c1314cecedfd0b0506752466b';
export const CLASSIFIER_INPUT_SIZE = 300;
export const CLASSIFIER_CONFIDENCE_THRESHOLD = 70;

// Preserve the order supplied by labels.txt. Changing it relabels predictions.
export const CLASSIFIER_LABELS = [
  'Actinic Keratoses',
  'Basal Cell Carcinoma',
  'Benign Keratosis',
  'Dermatofibroma',
  'Melanoma',
  'Melanocytic Nevi',
  'Vascular Lesions',
] as const satisfies readonly LesionClass[];
