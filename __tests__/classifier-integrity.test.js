import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
test('all shipped classifier assets retain the verified export', () => {
  const expected =
    'dbf6e65668200446a3b418a67e20b8b2e8ffa0991b0634b62333bc89ebfd8b07';
  for (const file of [
    'efficientnet_ham10000.tflite',
    'src/assets/models/efficientnet_ham10000.tflite',
    'android/app/src/main/assets/efficientnet_ham10000.tflite',
    'android/app/src/main/res/raw/src_assets_models_efficientnet_ham10000.tflite',
  ]) {
    expect(
      createHash('sha256')
        .update(readFileSync(resolve(__dirname, '..', file)))
        .digest('hex'),
    ).toBe(expected);
  }
});

test('all bundled class-label files agree with the classifier output order', () => {
  for (const file of [
    'labels.txt',
    'src/assets/models/labels.txt',
    'android/app/src/main/assets/labels.txt',
  ]) {
    expect(
      readFileSync(resolve(__dirname, '..', file), 'utf8').trim().split(/\s+/),
    ).toEqual(['AK', 'BCC', 'BKL', 'DF', 'MEL', 'NV', 'VASC']);
  }
});
