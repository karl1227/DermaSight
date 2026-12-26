import type { LesionClass } from '../types';

// DermaSight 52% ConvNeXtBase + 48% EfficientNetV2M FP16 ensemble TFLite export
// (300x300 RGB 0-255 input, 7-class softmax, built-in TFLite ops only).
// Reported dataset accuracy is separate from per-image probability; never force an output score.
export const CLASSIFIER_MODEL_SHA256 =
  'dbf6e65668200446a3b418a67e20b8b2e8ffa0991b0634b62333bc89ebfd8b07';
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
