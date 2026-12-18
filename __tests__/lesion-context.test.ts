import { hasSurroundingSkinSupport } from '../src/services/lesionContext';
const size = 64;
const bounds = { left: 0.4, top: 0.4, right: 0.6, bottom: 0.6 };
const image = (color: number[]) => {
  const rgb = new Uint8Array(size * size * 3);
  for (let i = 0; i < rgb.length; i += 3) rgb.set(color, i);
  return rgb;
};
test('a dark center can retain a highlight when its surrounding ring is skin-like', () => {
  const rgb = image([180, 125, 100]);
  for (let y = 26; y < 38; y++)
    for (let x = 26; x < 38; x++) rgb.set([30, 25, 20], (y * size + x) * 3);
  expect(hasSurroundingSkinSupport(rgb, size, bounds)).toBe(true);
});
test('a background box does not pass simply because it touches one skin-like side', () => {
  const rgb = image([25, 25, 25]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < 26; x++) rgb.set([180, 125, 100], (y * size + x) * 3);
  expect(hasSurroundingSkinSupport(rgb, size, bounds)).toBe(false);
});
test('invalid image sizes cannot approve a segmentation highlight', () => {
  expect(hasSurroundingSkinSupport(new Uint8Array(3), size, bounds)).toBe(
    false,
  );
});
