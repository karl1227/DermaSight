import { selectSingleLesionBounds } from '../src/services/singleLesionSelection';
const target = { left: 0.35, top: 0.35, right: 0.65, bottom: 0.65 };
test('keeps one actual proposal without manufacturing bounds', () => {
  expect(selectSingleLesionBounds([target])).toEqual(target);
  expect(selectSingleLesionBounds([])).toBeUndefined();
});
test('a central dominant target wins over incidental tiny spots', () => {
  const incidental = { left: 0.2, top: 0.2, right: 0.25, bottom: 0.25 };
  expect(selectSingleLesionBounds([incidental, target])).toEqual(target);
});
test('prefers a uniquely centred target over a comparable off-centre region', () => {
  const edge = { left: 0.02, top: 0.03, right: 0.3, bottom: 0.3 };
  expect(selectSingleLesionBounds([edge, target])).toEqual(target);
});
test('does not guess between two similarly placed targets', () => {
  const left = { left: 0.2, top: 0.4, right: 0.4, bottom: 0.6 };
  const right = { left: 0.6, top: 0.4, right: 0.8, bottom: 0.6 };
  expect(selectSingleLesionBounds([left, right])).toBeUndefined();
});
test('does not merge two spots into one spanning rectangle', () => {
  const left = { left: 0.1, top: 0.1, right: 0.2, bottom: 0.2 };
  const right = { left: 0.8, top: 0.8, right: 0.9, bottom: 0.9 };
  expect(selectSingleLesionBounds([left, right])).toBeUndefined();
});
test('duplicate scales are not treated as competing targets and invalid coordinates are rejected', () => {
  expect(selectSingleLesionBounds([target, target])).toEqual(target);
  expect(selectSingleLesionBounds([{ ...target, left: NaN }])).toBeUndefined();
});
