import { needsConfidenceRetake } from '../src/utils/confidenceGate';
test.each([0, 42, 69.9, NaN, Infinity, -1, 101])(
  'score %s requires another photo',
  score => {
    expect(needsConfidenceRetake(score)).toBe(true);
  },
);
test.each([70, 70.1, 99.9, 100])('score %s meets the display cutoff', score => {
  expect(needsConfidenceRetake(score)).toBe(false);
});

test('rounding a raw below-threshold score to 70 does not bypass the gate', () => {
  expect(needsConfidenceRetake(70, 'Below Threshold')).toBe(true);
});
