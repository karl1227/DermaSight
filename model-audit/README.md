# EfficientNetV2S model update & confusion matrix (`dermasight_model (4).tflite`)

## Summary

`dermasight_model (4).tflite` replaces the previous 224×224 EfficientNet classifier across all four shipped asset locations (`efficientnet_ham10000.tflite`, `src/assets/models/efficientnet_ham10000.tflite`, `android/app/src/main/assets/efficientnet_ham10000.tflite`, and `android/app/src/main/res/raw/src_assets_models_efficientnet_ham10000.tflite`).

- File length: **22,397,616 bytes**
- SHA-256: `4d991007070c3793917d2181b18299fd7e05b12c1314cecedfd0b0506752466b`
- TFLite format & ops: TFL3, **built-in operators only** (no Flex/Select TF ops)
- Input tensor: `[1, 300, 300, 3]` `float32`, raw RGB `0–255` (graph begins with `MUL 0.0078125` and `ADD -1.0` from `tf.keras.applications.efficientnet_v2.preprocess_input`)
- Output tensor: `[1, 7]` `float32` softmax in `AK, BCC, BKL, DF, MEL, NV, VASC` order

## Supplied validation metrics & confusion matrix

![EfficientNetV2S validation metrics](validation-metrics-efficientnetv2s.png)

- Best Stratified Validation Accuracy: **87.30%**
- Best Stratified Validation AUC: **97.91%**
- Normalized Confusion Matrix Accuracy: **87.45%**

![EfficientNetV2S normalized confusion matrix](confusion-matrix-efficientnetv2s.png)

Per-class recall (diagonal) and notable off-diagonal confusions from the supplied normalized confusion matrix:

| Ground Truth Class | Recall (%) | Notable Misclassifications |
|---|---|---|
| AK | 79.5% | 10.1% → BCC, 7.1% → BKL, 1.9% → MEL, 1.4% → NV |
| BCC | 90.4% | 6.1% → AK, 1.3% → NV, 1.2% → MEL, 1.0% → BKL |
| BKL | 79.8% | 7.1% → MEL, 5.7% → NV, 4.0% → BCC, 3.0% → AK |
| DF | 88.4% | 2.6% → VASC, 1.9% each → AK, BCC, MEL, NV |
| MEL | 81.9% | 12.4% → NV, 2.8% → BKL, 1.2% → BCC, 1.0% → AK |
| NV | 90.8% | 5.1% → MEL, 1.9% → BKL, 1.2% → BCC |
| VASC | 97.3% | 1.1% → NV, 0.5% each → AK, BCC, BKL |

Note: As with the earlier export, these are stratified validation-set metrics from training evaluation, not prospective clinical validation on arbitrary user smartphone photos.

---

# Supplied notebook and model comparison — October 30, 2026 (Previous Export)

## Conclusion

The supplied `/Users/emman/Downloads/dermasight_model-2.tflite` is **byte-for-byte identical** to the EfficientNet model already selected by DermaSight. A model replacement or application rewrite is not required for these files. No app behavior, weights, labels, input scaling or thresholds were changed in this comparison.

The notebook was read as JSON/code and saved outputs. It was not executed; its package installs, downloads, training and filesystem operations were not run. Saved notebook metrics have not been independently reproduced.

## Binary identity

- File length: **8,957,408 bytes** (8.54 MiB).
- SHA-256: `ba541d0b9ce68007c2a58cefc217cda4c47db43fea147bf14d13a44c62c478c2`.
- Supplied model matches the root model, `src/assets/models/efficientnet_ham10000.tflite`, the Android assets copy and the Android raw resource.
- Latest built iPhone `.app` classifier also matches.
- Latest Android Debug APK contains two matching classifier copies (asset and raw fallback).

## Notebook specification versus app

| Item | Notebook | App | Finding |
|---|---|---|---|
| Architecture | EfficientNetB0 backbone, 256-unit dense head, 7-way softmax | Same supplied binary | Matches |
| Input size | 224×224 RGB | 224×224 RGB | Matches |
| Input range | Directory-loader pixel values passed through EfficientNet preprocessing | Raw 0–255 float32 input; model contains rescaling/normalization | Consistent |
| Output labels | `AK, BCC, BKL, DF, MEL, NV, VASC` | Same order in shared configuration and label files | Matches |
| Export | `DermaSight_Mobile`, optimized TFLite with Select TensorFlow ops | Same model, Select Ops support linked in the iPhone build | Consistent |
| U-Net in training/export | Not part of the notebook model | U-Net cropping currently disabled in capture/gallery | No U-Net is needed to execute this classifier |

The high-level input contract matches. TensorFlow versus the app's custom image-decoding/resize implementation has not been numerically compared on identical source images. Exact Keras-versus-TFLite prediction parity was not demonstrated in the saved notebook: the evaluation cell runs `model.predict`, before TFLite conversion. These are validation items, not evidence requiring an app rewrite.

## Correct interpretation of the recorded metrics

Notebook cell indexes below are zero-based.

| Metric | Saved notebook result | Meaning |
|---|---|---|
| Final training accuracy, phase 2 epoch 14 | **94.90%** | Training-set metric; not unseen-data accuracy |
| Best validation accuracy, phase 2 epoch 12 | **78.84%** | Best saved validation accuracy; evaluation cell also reports 0.7884 |
| Final epoch validation accuracy | **78.72%** | Epoch 14; weights then restored to best epoch 12 |
| Best validation AUC | **96.58%** | AUC, not classification accuracy |
| Validation samples | **5,396** | Same validation set used during model selection |

There is **no saved 90% validation accuracy result** in this notebook. The earlier 90% figure was a teammate-reported value, not an independently checked result. For this notebook, present 78.84% as the recorded best validation accuracy, and identify the evaluation setup. Do not describe the cell title “clinical performance” as proof of clinical validation. There is no separate held-out TFLite or prospective phone-use evaluation shown.

## Training data: correction to the earlier HAM10000-only description

The notebook merges ISIC 2019, PAD-UFES smartphone images and HAM10000 into seven target classes. The saved merge output reports:

- ISIC 2019: 24,703 images.
- PAD-UFES: 2,106 images.
- Additional HAM10000 images: 197 after the filename-based duplicate check.
- Raw merged total: 27,006 images.
- Balanced training: 2,500 examples per class, 17,500 total, including replicated minority examples.
- Validation: 5,396 images, with unequal class counts.

Thus this training is not exclusively dermoscopic: PAD-UFES contributes smartphone images. This does not establish performance for every phone, framing, skin tone or real-world case. Splitting is performed at file level; the notebook does not demonstrate patient/lesion-group isolation or a content-level cross-dataset duplicate audit. Leakage cannot be determined without the underlying data and identifiers.

## Existing class confusions

The saved validation report gives NV recall of **80.59%** and MEL recall of **72.87%**. The embedded normalized confusion matrix shows approximately:

- **9.7% of true NV validation images predicted as MEL**.
- **15.6% of true MEL validation images predicted as NV**.

These are model evaluation errors, not evidence that the application has swapped the two labels. They do not establish the true diagnosis of any user photograph. The report does not show the confidence distribution of these errors, so it cannot establish why a particular scan received 90.8% confidence.

![Notebook confusion matrix](confusion-matrix.png)

The training loss also uses label smoothing of 0.05; per-image confidence must not be equated with dataset accuracy. Keep original model probabilities instead of forcing a higher score.

## Recommendation

Keep the identical model and verified class mapping. Use the recorded notebook metrics accurately in the presentation. If further investigation is needed, compare Keras and exported TFLite predictions on the exact same labelled validation images, with identical preprocessing, before changing any production input processing. No retraining, dependency installation or app rewrite was performed here.

## Supplied classifier notebook with saved outputs — December 10, 2026

Reviewed `/Users/emman/Downloads/notebook7ba40d116d.ipynb` as JSON/source without executing it. SHA256: `97b8d8d9de57c727121441364cf72504306237f181c1ea0cebad11ef3fc147b1`.

This is an EfficientNetV2S classification notebook, not the training source for `lesion_segmentation.tflite`. Cells 5/6 use 300x300 RGB images and a Dense(7, softmax) classifier in AK/BCC/BKL/DF/MEL/NV/VASC order. Cell 8's saved export output reports float32 `[1,300,300,3]` input and float32 `[1,7]` output. Those interfaces agree with the current classifier configuration; the source alone cannot prove that deployed model weights are identical to its export. No classifier asset was replaced during this review.

Saved outputs report 87.45% best validation accuracy and 97.99% best validation AUC; single-pass evaluation reports 87.45% accuracy and 97.15% macro AUC; four-view TTA reports 87.90% accuracy and 97.48% macro AUC. These are saved notebook results, not an independently rerun evaluation or segmentation accuracy. The app's classifier remains single-pass. The introductory markdown's reference to a 224px app configuration is stale relative to the current app/code.

There is no segmentation training loop, mask output, bounding-box ground truth, or export named `lesion_segmentation.tflite` in this notebook. Segmenter normalization, label meaning, training domain and localisation performance remain unverified. The user may provide those separate files later.

## Segmentation/detection replacement research — December 11, 2026

No app model was replaced during this research. No downloaded model code or notebook was executed and no candidate weights were loaded for inference.

- Verified public U-Net reference: https://github.com/martinijfb/Skin-Lesion-Segmentation . Actual training notebook is `Experimenting/unet_training.ipynb` (the README's `skin_lesion.ipynb` path is stale). Checkpoints `Models/unet_skin_lesion_segmentation.pth` and `Models/unet_model_v2.pth` are Git LFS entries. The first pointer declares 124269802 bytes and SHA256 `6c281e1f34a37521a2a2fea207af6fd8c54004c2b2387e4725f9552750ba8cc0`. Repository LICENSE is MIT. README identifies ISIC 2016 training data; this is dermoscopy rather than ordinary phone multi-lesion scenes. Notebook uses RGB 256x256, PyTorch NCHW and dataset-computed channel normalization, with BCEWithLogitsLoss and sigmoid at inference. The Streamlit demo instead uses ImageNet channel means/stds. That mismatch must be resolved against the specific checkpoint before deployment. Weights were not downloaded or verified against their pointer, and no TFLite conversion/mobile speed was tested. It is a research baseline, not an approved replacement.
- Multiple-box task reference: official iToBoS data https://api.isic-archive.com/doi/itobos-2024-skin-lesion-detection-with-3d-tbp/ contains 16954 high-resolution 3D-TBP skin-region images and 59997 lesion ROIs. Official repository https://github.com/iToBoS/Lesion-Detection-Challange provides YOLO/COCO converters and annotation tools; official archive lists CC-BY. It is not an ordinary smartphone dataset, has no claim of covering every possible skin condition, and would still need local phone-photo validation/fine-tuning.
- Detection training reference: https://github.com/CIRS-Girona/tbp_lesion_detection publishes multi-architecture training/evaluation scripts with MIT repository code; recursive GitHub file listing did not reveal pretrained checkpoint files or training notebooks. Vendor/framework/model licences still need separate consideration. The official Ultralytics training starter notebook exists at https://github.com/ultralytics/ultralytics/blob/main/examples/tutorial.ipynb . Generic pretrained YOLO weights are not lesion-trained weights; this notebook requires adapting to a lesion-labelled dataset. Official Ultralytics documentation states AGPL-3.0 default licensing and separate enterprise terms. LiteRT export exists but current vendor documentation describes changed input layouts and outputs, so exported tensors must be inspected rather than assumed compatible with the app's current NHWC256 binary-mask adapter.
- Google's official alternative training starter: https://developers.google.com/edge/litert/libraries/modify/object_detection teaches EfficientDet-Lite0 custom training and TFLite export, but it is an older notebook with TensorFlow 2.8-era installation instructions, not a ready lesion detector or a verified current Colab environment.
- Additional search candidates not approved: salonipandagale/Skin-Lesion-Segmentation-UNet has a Keras LFS checkpoint and preprocessing/training/evaluation notebooks, but no LICENSE appeared in the recursive listing; permission was not verified. asibul-islam/skin-lesion-segmentation-unet had no checkpoint/notebook files in its main-branch tree despite its demo description.

Recommendation for the user's rectangular multi-lesion goal: evaluate a small lesion-trained object detector on independently annotated phone photos, using iToBoS as a possible initial training source, while retaining EfficientNet classification on the unchanged original image. A binary U-Net remains an option for close-up mask research but was not found to be a validated, drop-in solution for both phone camera and arbitrary gallery photos. Require held-out location/overlap and false-positive/missed-region evaluation, patient-aware splits, and TFLite/mobile compatibility checks before replacing the current experimental segmenter.
