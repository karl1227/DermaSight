import { summarizeLesionMask } from '../src/services/lesionMask';
test('captured-photo mask uses the expected threshold and tight display margin', () => {
  const mask = new Float32Array(256 * 256);
  for (let y = 100; y < 110; y++)
    for (let x = 120; x < 130; x++) mask[y * 256 + x] = 0.9;
  const result = summarizeLesionMask(mask);
  expect(result.lesionDetected).toBe(true);
  expect(result.bounds).toEqual({
    left: 118 / 256,
    top: 98 / 256,
    right: 132 / 256,
    bottom: 112 / 256,
  });
});
test('empty, tiny and malformed masks cannot invent a detection', () => {
  expect(
    summarizeLesionMask(new Float32Array(256 * 256)).bounds,
  ).toBeUndefined();
  const mask = new Float32Array(256 * 256);
  mask.fill(1, 0, 31);
  expect(summarizeLesionMask(mask).bounds).toBeUndefined();
  mask[5] = NaN;
  expect(() => summarizeLesionMask(mask)).toThrow('Invalid');
  expect(() => summarizeLesionMask(new Float32Array(3))).toThrow('size');
});

test('disconnected edge noise cannot stretch a real lesion box across the image', () => {
  const mask = new Float32Array(256 * 256);
  for (let y = 100; y < 110; y++)
    for (let x = 120; x < 130; x++) mask[y * 256 + x] = 0.9;
  mask[0] = 0.99;
  mask[255] = 0.99;
  mask[mask.length - 1] = 0.99;
  expect(summarizeLesionMask(mask).bounds).toEqual({
    left: 118 / 256,
    top: 98 / 256,
    right: 132 / 256,
    bottom: 112 / 256,
  });
});
test('whole-image and frame-spanning masks produce no misleading highlight', () => {
  const full = new Float32Array(256 * 256).fill(0.9);
  expect(summarizeLesionMask(full).bounds).toBeUndefined();
  const border = new Float32Array(256 * 256);
  for (let i = 0; i < 256; i++) {
    border[i] = 0.9;
    border[255 * 256 + i] = 0.9;
    border[i * 256] = 0.9;
    border[i * 256 + 255] = 0.9;
  }
  expect(summarizeLesionMask(border).bounds).toBeUndefined();
});

test('a large right-edge background region cannot override a small interior lesion region', () => {
  const mask = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++)
    for (let x = 170; x < 256; x++) mask[y * 256 + x] = 0.9;
  for (let y = 100; y < 110; y++)
    for (let x = 120; x < 130; x++) mask[y * 256 + x] = 0.9;
  expect(summarizeLesionMask(mask).bounds).toEqual({
    left: 118 / 256,
    top: 98 / 256,
    right: 132 / 256,
    bottom: 112 / 256,
  });
});
test('an edge-connected background alone is omitted instead of being shrunk into a fake lesion box', () => {
  const mask = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y++)
    for (let x = 170; x < 256; x++) mask[y * 256 + x] = 0.9;
  expect(summarizeLesionMask(mask).lesionDetected).toBe(false);
});

test('two separated mask components produce two independent lesion boxes', () => {
  const mask = new Float32Array(256 * 256);
  for (const [left, top] of [
    [50, 60],
    [170, 150],
  ])
    for (let y = top; y < top + 10; y++)
      for (let x = left; x < left + 10; x++) mask[y * 256 + x] = 0.9;
  const result = summarizeLesionMask(mask);
  expect(result.regions).toHaveLength(2);
  expect(result.regions[0].right).toBeLessThan(result.regions[1].left);
});
