import { deduplicateLesionBounds } from '../src/services/regionCandidates';
const first = { left: 0.2, top: 0.2, right: 0.4, bottom: 0.4 };
test('overlapping scale detections are deduplicated without merging separate spots', () => {
  const inside = { left: 0.21, top: 0.21, right: 0.39, bottom: 0.39 };
  const second = { left: 0.6, top: 0.6, right: 0.7, bottom: 0.7 };
  expect(deduplicateLesionBounds([first, inside, second])).toEqual([
    first,
    second,
  ]);
});
test('invalid and whole-image boxes are discarded', () => {
  expect(
    deduplicateLesionBounds([
      { ...first, left: NaN },
      { left: 0, top: 0, right: 1, bottom: 1 },
    ]),
  ).toEqual([]);
});
