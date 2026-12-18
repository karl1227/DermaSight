import { deduplicateLesionBounds } from './regionCandidates';
import { selectSingleLesionBounds } from './singleLesionSelection';
import { refineLesionRegion } from './cameraRegionRefinement';
import { focusedRgbView, mapFocusedBounds } from './focusedSegmentation';
import { hasSurroundingSkinSupport } from './lesionContext';
import { summarizeLesionMask } from './lesionMask';
/** Runs the bundled lesion-segmentation model entirely on the device. */
import {
  loadTensorflowModel,
  type TfliteModel,
} from 'react-native-fast-tflite';
import RNFS from 'react-native-fs';
import { Platform } from 'react-native';
import {
  cropImageToJpeg,
  loadResizedImageRgb,
  type CroppedImage,
  type ImageSource,
  type NormalizedCrop,
} from './imageProcessingService';

const MODEL_FILENAME = 'lesion_segmentation.tflite';
const MODEL_SIZE = 256;
const MODEL_INPUT_ELEMENTS = MODEL_SIZE * MODEL_SIZE * 3;
const MASK_PIXELS = MODEL_SIZE * MODEL_SIZE;

export interface SegmentationResult {
  /** Percentage of the image classified as lesion by the segmentation mask. */
  coveragePercent: number;
  /** Mean mask probability, useful as a lightweight confidence indicator. */
  meanProbability: number;
  lesionDetected: boolean;
  bounds?: NormalizedCrop;
  regions?: NormalizedCrop[];
}

export interface AreaOfInterestResult {
  segmentation: SegmentationResult;
  image?: CroppedImage;
}

let cachedModel: TfliteModel | null = null;

/** Load on demand after capture; no model runs against the live preview. */
async function createSegmentationModel(): Promise<TfliteModel> {
  if (Platform.OS === 'android') {
    const cachedPath = RNFS.CachesDirectoryPath + '/' + MODEL_FILENAME;
    if (!(await RNFS.exists(cachedPath)))
      await RNFS.copyFileAssets(MODEL_FILENAME, cachedPath);
    return loadTensorflowModel({ url: 'file://' + cachedPath }, []);
  }
  return loadTensorflowModel(
    require('../assets/models/lesion_segmentation.tflite'),
    [],
  );
}
let pendingModel: Promise<TfliteModel> | null = null;
async function getModel(): Promise<TfliteModel> {
  if (cachedModel) return cachedModel;
  if (!pendingModel)
    pendingModel = createSegmentationModel()
      .then(value => {
        cachedModel = value;
        return value;
      })
      .catch(error => {
        pendingModel = null;
        throw error;
      });
  return pendingModel;
}

export async function segmentLesion(
  source: ImageSource,
  options: { camera?: boolean; isCancelled?: () => boolean } = {},
): Promise<SegmentationResult> {
  const check = () => {
    if (options.isCancelled?.()) throw new Error('Capture cancelled.');
  };
  check();
  const rgb = await loadResizedImageRgb(source, MODEL_SIZE);
  check();
  const full = await segmentRgb(rgb);
  check();
  const regions = [...(full.regions ?? (full.bounds ? [full.bounds] : []))];
  // A small phone-photo target can disappear in a whole-image 256px mask.
  // Retry centred views only for localisation; classifier bytes stay unchanged.
  const detailed = await loadResizedImageRgb(source, 768);
  check();
  // Both sources now focus on one centred target, not a multi-lesion sweep.
  const views = [0.6, 0.35].map(fraction => ({
    fraction,
    center: { x: 0.5, y: 0.5 },
  }));
  for (const { fraction, center } of views) {
    check();
    const focus = focusedRgbView(detailed, 768, fraction, MODEL_SIZE, center);
    let region: SegmentationResult;
    try {
      region = await segmentRgb(focus.rgb);
    } catch {
      // Keep accepted regions from other passes if one optional view fails.
      check();
      continue;
    }
    check();
    regions.push(
      ...(region.regions ?? (region.bounds ? [region.bounds] : [])).map(
        bounds => mapFocusedBounds(bounds, focus.window),
      ),
    );
  }
  // Refine before cross-scale suppression: a tiny fragment must not discard a
  // fuller proposal before its visible extent has been checked. Bound the
  // preview work and yield between groups so Retake can cancel stale captures.
  const refined: NormalizedCrop[] = [];
  const proposals = regions
    .sort(
      (a, b) =>
        (b.right - b.left) * (b.bottom - b.top) -
        (a.right - a.left) * (a.bottom - a.top),
    )
    .filter(
      (box, index, all) =>
        all.findIndex(
          other =>
            Math.abs(other.left - box.left) < 0.001 &&
            Math.abs(other.top - box.top) < 0.001 &&
            Math.abs(other.right - box.right) < 0.001 &&
            Math.abs(other.bottom - box.bottom) < 0.001,
        ) === index,
    )
    .slice(0, 20);
  for (const [index, bounds] of proposals.entries()) {
    if (index > 0 && index % 4 === 0)
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    check();
    refined.push(...refineLesionRegion(detailed, 768, bounds));
  }
  refined.sort(
    (a, b) =>
      (b.right - b.left) * (b.bottom - b.top) -
      (a.right - a.left) * (a.bottom - a.top),
  );
  const bounds = selectSingleLesionBounds(refined);
  const accepted = bounds ? [bounds] : [];
  return {
    ...full,
    lesionDetected: accepted.length > 0,
    bounds: accepted[0],
    regions: accepted,
  };
}

async function segmentRgb(rgb: Uint8Array): Promise<SegmentationResult> {
  const model = await getModel();
  if (
    model.inputs.length !== 1 ||
    model.outputs.length !== 1 ||
    model.inputs[0].dataType !== 'float32' ||
    model.outputs[0].dataType !== 'float32' ||
    model.inputs[0].shape.join(',') !== '1,256,256,3' ||
    model.outputs[0].shape.join(',') !== '1,256,256,1'
  ) {
    throw new Error('The segmentation model format is incompatible.');
  }
  const input = new Float32Array(MODEL_INPUT_ELEMENTS);

  // Retain the existing segmenter RGB/255 contract. Its training specification
  // has not been supplied; do not confuse this with EfficientNet raw RGB input.
  for (let index = 0; index < MODEL_INPUT_ELEMENTS; index += 1)
    input[index] = rgb[index] / 255;

  const [output] = await model.run([input.buffer]);
  const mask = new Float32Array(output);
  if (
    mask.length !== MASK_PIXELS ||
    mask.some(value => !Number.isFinite(value))
  ) {
    throw new Error(`Unexpected segmentation mask size: ${mask.length}.`);
  }

  const summary = summarizeLesionMask(mask);
  const regions = deduplicateLesionBounds(
    summary.regions.filter(bounds =>
      hasSurroundingSkinSupport(rgb, MODEL_SIZE, bounds),
    ),
  );
  return {
    ...summary,
    lesionDetected: regions.length > 0,
    bounds: regions[0],
    regions,
  };
}

/** Segments the lesion and materializes its automatically selected AOI. */
export async function createAutomaticAreaOfInterest(
  source: ImageSource,
): Promise<AreaOfInterestResult> {
  const segmentation = await segmentLesion(source);
  if (!segmentation.bounds) return { segmentation };
  return {
    segmentation,
    image: await cropImageToJpeg(source, segmentation.bounds, {
      square: true,
      minimumSide: 224,
    }),
  };
}
