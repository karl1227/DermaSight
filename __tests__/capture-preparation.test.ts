import { prepareCapture } from '../src/services/capturePreparationService';
import { validateSkin } from '../src/services/skinValidationService';
import {
  assessImageQuality,
  isOriginalJpegSource,
} from '../src/services/imageProcessingService';
import {
  segmentLesion,
  createAutomaticAreaOfInterest,
} from '../src/services/segmentationService';
import { runPreprocessing } from '../src/services/preprocessingService';

jest.mock('react-native-image-resizer', () => ({
  __esModule: true,
  default: {
    createResizedImage: jest.fn(async () => ({
      uri: 'file:///normalized.jpg',
      path: '/normalized.jpg',
      width: 1024,
      height: 768,
      size: 100000,
    })),
  },
}));
jest.mock('../src/services/skinValidationService', () => ({
  validateSkin: jest.fn(async () => {}),
}));
jest.mock('../src/services/imageProcessingService', () => ({
  assessImageQuality: jest.fn(),
  isOriginalJpegSource: jest.fn(),
}));
jest.mock('../src/services/segmentationService', () => ({
  createAutomaticAreaOfInterest: jest.fn(),
  segmentLesion: jest.fn(),
}));
jest.mock('../src/services/preprocessingService', () => ({
  runPreprocessing: jest.fn(),
}));
const quality = assessImageQuality as jest.Mock;
const skin = validateSkin as jest.Mock;
const aoi = createAutomaticAreaOfInterest as jest.Mock;
const preprocessing = runPreprocessing as jest.Mock;
const source = { filePath: '/original.jpg' };
beforeEach(() => {
  jest.clearAllMocks();
  skin.mockResolvedValue('model');
  (isOriginalJpegSource as jest.Mock).mockResolvedValue(true);
  quality.mockResolvedValue({
    metrics: { brightness: 120, sharpness: 20, width: 1024, height: 768 },
  });
  aoi.mockResolvedValue({ segmentation: { lesionDetected: false } });
  preprocessing.mockResolvedValue({
    id: 'tensor-id',
    width: 300,
    height: 300,
    channels: 3,
    inputRange: '0-255',
  });
});
test('skin rejection blocks preprocessing without running U-Net', async () => {
  skin.mockRejectedValue(new Error('Human skin could not be confirmed.'));
  await expect(prepareCapture(source, undefined, jest.fn())).rejects.toThrow(
    'Human skin',
  );
  expect(quality).toHaveBeenCalledTimes(1);
  expect(aoi).not.toHaveBeenCalled();
  expect(preprocessing).not.toHaveBeenCalled();
});
test('low-detail gallery photos get upload-specific guidance before any detection or classification', async () => {
  quality.mockResolvedValue({
    metrics: { brightness: 120, sharpness: 0.5, width: 559, height: 504 },
  });
  await expect(
    prepareCapture(source, undefined, jest.fn(), () => false, {
      entry: 'gallery',
    }),
  ).rejects.toThrow('Select a clearer original photo');
  expect(segmentLesion).not.toHaveBeenCalled();
  expect(preprocessing).not.toHaveBeenCalled();
});
test.each([
  [{ brightness: 10 }, 'dark'],
  [{ brightness: 250 }, 'glare'],
  [{ sharpness: 0.5 }, 'blurred'],
  [{ width: 100 }, 'small'],
])(
  'unusable quality blocks ROI and preprocessing: %j',
  async (metrics, message) => {
    quality.mockResolvedValue({
      metrics: {
        brightness: 120,
        sharpness: 20,
        width: 1024,
        height: 768,
        ...metrics,
      },
    });
    await expect(prepareCapture(source, undefined, jest.fn())).rejects.toThrow(
      message,
    );
    expect(aoi).not.toHaveBeenCalled();
    expect(preprocessing).not.toHaveBeenCalled();
  },
);
test.each(['/camera.jpg', '/gallery.jpg'])(
  'full photo is preprocessed without U-Net for %s',
  async filePath => {
    // Even a model that could propose a crop must never be called in this flow.
    aoi.mockResolvedValue({
      image: { path: '/roi.jpg', width: 500, height: 500 },
    });
    const stages: string[] = [];
    const result = await prepareCapture({ filePath }, undefined, stage =>
      stages.push(stage),
    );
    expect(result.cropped).toBe(false);
    expect(result.lesionBounds).toBeUndefined();
    expect(result.image).toBe(result.originalImage);
    expect(result.image.path).toBe(filePath);
    expect(aoi).not.toHaveBeenCalled();
    expect(skin).toHaveBeenCalledTimes(1);
    expect(skin).toHaveBeenCalledWith(
      { filePath: '/normalized.jpg', mimeType: 'image/jpeg' },
      'capture',
    );
    expect(preprocessing).toHaveBeenCalledWith(
      { filePath, mimeType: 'image/jpeg' },
      expect.any(Function),
    );
    expect(stages).toEqual([
      'Preparing image',
      'Checking image quality',
      'Checking for skin',
      'Preparing for analysis',
    ]);
  },
);
test('retake cancellation during validation prevents preprocessing', async () => {
  let cancelled = false;
  skin.mockImplementationOnce(async () => {
    cancelled = true;
  });
  await expect(
    prepareCapture(source, undefined, jest.fn(), () => cancelled),
  ).rejects.toThrow('cancelled');
  expect(quality).toHaveBeenCalledTimes(1);
  expect(preprocessing).not.toHaveBeenCalled();
});
test('a retaken non-skin image is checked again after a previous accepted image', async () => {
  await prepareCapture(source, undefined, jest.fn());
  jest.clearAllMocks();
  skin.mockRejectedValueOnce(new Error('Skin could not be confirmed.'));
  await expect(
    prepareCapture({ filePath: '/retake.jpg' }, undefined, jest.fn()),
  ).rejects.toThrow('Skin');
  expect(skin).toHaveBeenCalledTimes(1);
  expect(preprocessing).not.toHaveBeenCalled();
  expect(aoi).not.toHaveBeenCalled();
});

test('non-JPEG or inaccessible original keeps native format conversion', async () => {
  (isOriginalJpegSource as jest.Mock).mockResolvedValue(false);
  const result = await prepareCapture(
    { filePath: '/gallery.heic', mimeType: 'image/heic' },
    undefined,
    jest.fn(),
  );
  expect(result.image.path).toBe('/normalized.jpg');
  expect(preprocessing).toHaveBeenCalledWith(
    { filePath: '/normalized.jpg', mimeType: 'image/jpeg' },
    expect.any(Function),
  );
});

const galleryBounds = { left: 0.25, top: 0.2, right: 0.75, bottom: 0.8 };
test('gallery segmentation highlights a normalized preview without changing classifier input or cropping', async () => {
  (segmentLesion as jest.Mock).mockResolvedValue({
    lesionDetected: true,
    coveragePercent: 20,
    bounds: galleryBounds,
  });
  const result = await prepareCapture(
    source,
    undefined,
    jest.fn(),
    () => false,
    { entry: 'gallery' },
  );
  expect(segmentLesion).toHaveBeenCalledWith(
    { filePath: '/normalized.jpg', mimeType: 'image/jpeg' },
    { isCancelled: expect.any(Function) },
  );
  expect(result.lesionBounds).toEqual(galleryBounds);
  expect(result.originalImage.path).toBe('/normalized.jpg');
  expect(result.image.path).toBe(source.filePath);
  expect(preprocessing).toHaveBeenCalledWith(
    { filePath: source.filePath, mimeType: 'image/jpeg' },
    expect.any(Function),
  );
  expect(result.cropped).toBe(false);
  expect(aoi).not.toHaveBeenCalled();
});
test.each(['missing', 'runtime', 'whole-frame', 'invalid'])(
  'gallery %s segmentation falls back without blocking classification',
  async kind => {
    const segment = segmentLesion as jest.Mock;
    if (kind === 'runtime')
      segment.mockRejectedValueOnce(new Error('native failure'));
    else
      segment.mockResolvedValueOnce({
        lesionDetected: kind !== 'missing',
        coveragePercent: kind === 'whole-frame' ? 99 : 20,
        bounds:
          kind === 'invalid'
            ? { ...galleryBounds, left: NaN }
            : kind === 'missing'
            ? undefined
            : galleryBounds,
      });
    const result = await prepareCapture(
      source,
      undefined,
      jest.fn(),
      () => false,
      { entry: 'gallery' },
    );
    expect(result.lesionBounds).toBeUndefined();
    expect(result.image.path).toBe(source.filePath);
    expect(result.cropped).toBe(false);
    expect(preprocessing).toHaveBeenCalledTimes(1);
  },
);
test('camera uses segmentation for a visual highlight while preserving the original classifier photo', async () => {
  (segmentLesion as jest.Mock).mockResolvedValue({
    lesionDetected: true,
    coveragePercent: 20,
    bounds: galleryBounds,
  });
  const result = await prepareCapture(
    source,
    undefined,
    jest.fn(),
    () => false,
    { entry: 'camera' },
  );
  expect(segmentLesion).toHaveBeenCalledTimes(1);
  expect(result.lesionBounds).toEqual(galleryBounds);
  expect(result.image.path).toBe(source.filePath);
  expect(result.cropped).toBe(false);
  expect(preprocessing).toHaveBeenCalledWith(
    { filePath: source.filePath, mimeType: 'image/jpeg' },
    expect.any(Function),
  );
});
test('camera segmentation failure does not reject an otherwise usable photo', async () => {
  (segmentLesion as jest.Mock).mockRejectedValueOnce(
    new Error('segmentation unavailable'),
  );
  const result = await prepareCapture(
    source,
    undefined,
    jest.fn(),
    () => false,
    { entry: 'camera' },
  );
  expect(result.lesionBounds).toBeUndefined();
  expect(result.image.path).toBe(source.filePath);
  expect(preprocessing).toHaveBeenCalledTimes(1);
});
test('gallery cancellation during segmentation cannot prepare a stale classifier tensor', async () => {
  let cancelled = false;
  (segmentLesion as jest.Mock).mockImplementationOnce(async () => {
    cancelled = true;
    return { lesionDetected: false };
  });
  await expect(
    prepareCapture(source, undefined, jest.fn(), () => cancelled, {
      entry: 'gallery',
    }),
  ).rejects.toThrow('cancelled');
  expect(preprocessing).not.toHaveBeenCalled();
});
