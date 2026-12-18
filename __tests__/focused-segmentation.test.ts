import {
  focusedRgbView,
  mapFocusedBounds,
} from '../src/services/focusedSegmentation';
import { segmentLesion } from '../src/services/segmentationService';
import { loadResizedImageRgb } from '../src/services/imageProcessingService';
import { refineLesionRegion } from '../src/services/cameraRegionRefinement';
jest.mock('../src/services/cameraRegionRefinement', () => ({
  refineLesionRegion: jest.fn((_rgb, _size, bounds) => [bounds]),
}));
const mockRun = jest.fn();
jest.mock('react-native-fs', () => ({ CachesDirectoryPath: '/cache' }));
jest.mock('../src/assets/models/lesion_segmentation.tflite', () => 99);
jest.mock('react-native-fast-tflite', () => ({
  loadTensorflowModel: jest.fn(async () => ({
    inputs: [{ dataType: 'float32', shape: [1, 256, 256, 3] }],
    outputs: [{ dataType: 'float32', shape: [1, 256, 256, 1] }],
    run: mockRun,
  })),
}));
jest.mock('../src/services/imageProcessingService', () => ({
  loadResizedImageRgb: jest.fn(async (_source, size) => {
    const rgb = new Uint8Array(size * size * 3);
    for (let i = 0; i < rgb.length; i += 3) rgb.set([180, 125, 100], i);
    return rgb;
  }),
}));
const empty = () => [new Float32Array(256 * 256).buffer];
const region = () => {
  const m = new Float32Array(256 * 256);
  for (let y = 100; y < 110; y++)
    for (let x = 120; x < 130; x++) m[y * 256 + x] = 0.9;
  return [m.buffer];
};
beforeEach(() => {
  jest.clearAllMocks();
  mockRun.mockReset().mockResolvedValue(empty());
  (refineLesionRegion as jest.Mock).mockImplementation(
    (_rgb, _size, bounds) => [bounds],
  );
});
test.each([true, false])(
  'camera=%s maps one centred focus detection to the original preview',
  async camera => {
    mockRun.mockResolvedValueOnce(empty()).mockResolvedValueOnce(region());
    const result = await segmentLesion({ filePath: '/photo.jpg' }, { camera });
    expect(mockRun).toHaveBeenCalledTimes(3);
    expect(loadResizedImageRgb).toHaveBeenCalledWith(
      { filePath: '/photo.jpg' },
      768,
    );
    const window = focusedRgbView(
      new Uint8Array(768 * 768 * 3),
      768,
      0.6,
    ).window;
    expect(result.bounds).toEqual(
      mapFocusedBounds(
        { left: 118 / 256, top: 98 / 256, right: 132 / 256, bottom: 112 / 256 },
        window,
      ),
    );
    expect(result.regions).toEqual([result.bounds]);
    for (const [inputs] of mockRun.mock.calls) {
      const values = new Float32Array(inputs[0]);
      expect(values.length).toBe(256 * 256 * 3);
      expect(values.every(v => v >= 0 && v <= 1)).toBe(true);
    }
  },
);
test.each([true, false])(
  'camera=%s does not invent a box if all masks are empty',
  async camera => {
    const result = await segmentLesion({ filePath: '/photo.jpg' }, { camera });
    expect(mockRun).toHaveBeenCalledTimes(3);
    expect(result.bounds).toBeUndefined();
    expect(result.regions).toEqual([]);
  },
);
test.each([true, false])(
  'camera=%s omits visually unsupported model proposals',
  async camera => {
    mockRun.mockResolvedValue(region());
    (refineLesionRegion as jest.Mock).mockReturnValue([]);
    const result = await segmentLesion({ filePath: '/photo.jpg' }, { camera });
    expect(refineLesionRegion).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      768,
      expect.any(Object),
    );
    expect(result.regions).toEqual([]);
    expect(result.lesionDetected).toBe(false);
  },
);
test('equally plausible separate regions do not become an arbitrary single target', async () => {
  const mask = new Float32Array(256 * 256);
  for (const left of [59, 187])
    for (let y = 123; y < 133; y++)
      for (let x = left; x < left + 10; x++) mask[y * 256 + x] = 0.9;
  mockRun.mockResolvedValueOnce([mask.buffer]);
  const result = await segmentLesion({ filePath: '/ambiguous-gallery.jpg' });
  expect(result.regions).toEqual([]);
  expect(result.bounds).toBeUndefined();
});
test('a failed optional focus view does not discard a supported whole-photo region', async () => {
  mockRun
    .mockResolvedValueOnce(region())
    .mockRejectedValueOnce(new Error('view failed'));
  const result = await segmentLesion({ filePath: '/photo.jpg' });
  expect(result.regions).toHaveLength(1);
  expect(mockRun).toHaveBeenCalledTimes(3);
});
test.each([true, false])(
  'camera=%s cancellation stops remaining views',
  async camera => {
    let cancelled = false;
    mockRun.mockResolvedValueOnce(empty()).mockImplementationOnce(async () => {
      cancelled = true;
      return region();
    });
    await expect(
      segmentLesion(
        { filePath: '/photo.jpg' },
        { camera, isCancelled: () => cancelled },
      ),
    ).rejects.toThrow('cancelled');
    expect(mockRun).toHaveBeenCalledTimes(2);
  },
);
test('focus coordinates and RGB sampling remain inside the source image', () => {
  const result = focusedRgbView(new Uint8Array(8 * 8 * 3).fill(100), 8, 0.5, 4);
  expect(result.window).toEqual({
    left: 0.25,
    top: 0.25,
    right: 0.75,
    bottom: 0.75,
  });
  expect(Array.from(result.rgb).every(x => x === 100)).toBe(true);
  expect(() => focusedRgbView(new Uint8Array(3), 8, 0.5)).toThrow();
});
