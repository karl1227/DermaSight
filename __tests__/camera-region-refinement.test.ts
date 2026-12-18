import { refineLesionRegion as refineCameraRegion } from '../src/services/cameraRegionRefinement';

// Synthetic pixel fixtures test display geometry/rejection, not model accuracy.
const size = 128;
const proposal = { left: 0.25, top: 0.25, right: 0.75, bottom: 0.75 };
const skin = () => {
  const rgb = new Uint8Array(size * size * 3);
  for (let i = 0; i < rgb.length; i += 3) rgb.set([180, 125, 100], i);
  return rgb;
};
const paint = (
  rgb: Uint8Array,
  left: number,
  top: number,
  width: number,
  height: number,
  color = [65, 42, 30],
) => {
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++)
      rgb.set(color, (y * size + x) * 3);
};
test('tightens a supported proposal around a distinct small spot in the detailed photo', () => {
  const rgb = skin();
  paint(rgb, 59, 60, 8, 6);
  const before = rgb.slice();
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([
    {
      left: 57 / size,
      top: 58 / size,
      right: 69 / size,
      bottom: 68 / size,
    },
  ]);
  expect(rgb).toEqual(before);
});
test('keeps two separate visible spots within a model proposal', () => {
  const rgb = skin();
  paint(rgb, 45, 50, 6, 6);
  paint(rgb, 75, 70, 8, 8);
  expect(refineCameraRegion(rgb, size, proposal)).toHaveLength(2);
});
test('uses colour contrast too, rather than requiring every region to be dark brown', () => {
  const rgb = skin();
  paint(rgb, 59, 60, 8, 6, [200, 70, 65]);
  expect(refineCameraRegion(rgb, size, proposal)).toHaveLength(1);
});
test('does not draw a box on ordinary uniform skin or minor pixel noise', () => {
  const rgb = skin();
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
  paint(rgb, 60, 60, 1, 1);
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
});
test('rejects an open shadow touching the proposal boundary', () => {
  const rgb = skin();
  paint(rgb, 0, 40, 52, 40);
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
});
test('rejects thin hair-like lines', () => {
  const rgb = skin();
  paint(rgb, 60, 40, 2, 45);
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
});
test('never jumps to a separate spot outside the model proposal', () => {
  const rgb = skin();
  paint(rgb, 10, 10, 6, 6);
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
});
test('a small interior model fragment expands to the full enclosed contrasting area', () => {
  const rgb = skin();
  paint(rgb, 42, 40, 35, 40);
  const fragment = {
    left: 55 / size,
    top: 52 / size,
    right: 59 / size,
    bottom: 56 / size,
  };
  const regions = refineCameraRegion(rgb, size, fragment);
  expect(regions).toHaveLength(1);
  expect(regions[0].left).toBeLessThan(42 / size);
  expect(regions[0].top).toBeLessThan(40 / size);
  expect(regions[0].right).toBeGreaterThan(77 / size);
  expect(regions[0].bottom).toBeGreaterThan(80 / size);
});
test('a broad proposal keeps separate strong regions and omits tiny texture flecks', () => {
  const rgb = skin();
  paint(rgb, 38, 40, 20, 25);
  paint(rgb, 70, 65, 20, 25);
  paint(rgb, 50, 80, 3, 4);
  const regions = refineCameraRegion(rgb, size, proposal);
  expect(regions).toHaveLength(2);
});
test('rejects malformed data and invalid bounds', () => {
  expect(refineCameraRegion(new Uint8Array(3), size, proposal)).toEqual([]);
  expect(refineCameraRegion(skin(), size, { ...proposal, left: NaN })).toEqual(
    [],
  );
  expect(refineCameraRegion(skin(), size, { ...proposal, right: 2 })).toEqual(
    [],
  );
});
test('a large centred close-up gets enclosing context instead of being rejected by the half-frame guard', () => {
  const pixels = 768;
  const rgb = new Uint8Array(pixels * pixels * 3);
  for (let y = 0; y < pixels; y++) {
    for (let x = 0; x < pixels; x++) {
      const inRegion = ((x - 384) / 250) ** 2 + ((y - 384) / 300) ** 2 <= 1;
      rgb.set(inRegion ? [80, 50, 40] : [180, 125, 100], (y * pixels + x) * 3);
    }
  }
  const boxes = refineCameraRegion(rgb, pixels, {
    left: 0.45,
    top: 0.4,
    right: 0.55,
    bottom: 0.6,
  });
  expect(boxes).toHaveLength(1);
  const box = boxes[0];
  expect(box.left).toBeLessThan(134 / pixels);
  expect(box.right).toBeGreaterThan(634 / pixels);
  expect(box.top).toBeLessThan(84 / pixels);
  expect(box.bottom).toBeGreaterThan(684 / pixels);
  expect((box.right - box.left) * (box.bottom - box.top)).toBeGreaterThan(0.5);
  expect(box.left).toBeGreaterThan(0);
  expect(box.top).toBeGreaterThan(0);
});
test('a frame-filling contrasting area still cannot become a lesion box', () => {
  const rgb = skin();
  paint(rgb, 3, 3, 122, 122);
  expect(refineCameraRegion(rgb, size, proposal)).toEqual([]);
});
