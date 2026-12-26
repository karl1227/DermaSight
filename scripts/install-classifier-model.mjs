import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const EXPECTED_SHA256 =
  'dbf6e65668200446a3b418a67e20b8b2e8ffa0991b0634b62333bc89ebfd8b07';

const DESTINATIONS = [
  'efficientnet_ham10000.tflite',
  'src/assets/models/efficientnet_ham10000.tflite',
  'android/app/src/main/assets/efficientnet_ham10000.tflite',
  'android/app/src/main/res/raw/src_assets_models_efficientnet_ham10000.tflite',
];

const sourceArg = process.argv[2];
if (!sourceArg) {
  console.error(
    'Usage: node scripts/install-classifier-model.mjs <path-to-dermasight_ensemble_fp16.tflite>',
  );
  process.exit(1);
}

const sourcePath = resolve(sourceArg);
if (!existsSync(sourcePath)) {
  console.error(`File not found: ${sourcePath}`);
  process.exit(1);
}

const sha = createHash('sha256').update(readFileSync(sourcePath)).digest('hex');
if (sha !== EXPECTED_SHA256) {
  console.error(
    `SHA-256 mismatch!\n  Expected: ${EXPECTED_SHA256}\n  Actual  : ${sha}`,
  );
  process.exit(1);
}

const repoRoot = resolve(import.meta.dirname, '..');
for (const rel of DESTINATIONS) {
  const destPath = resolve(repoRoot, rel);
  copyFileSync(sourcePath, destPath);
  console.log(`Installed -> ${rel}`);
}

console.log(`Done! Verified SHA-256: ${sha}`);
