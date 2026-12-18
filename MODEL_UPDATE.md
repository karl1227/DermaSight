# Model update from teammate commit 20383b0

The current UI, authentication, iOS configuration and scan ownership work is saved at commit `cc229a6` on `codex/preserve-app-before-model`. The model update is isolated on `codex/update-ham10000-model`; nothing was pushed remotely.

Imported only these copies of the classifier:

- `src/assets/models/efficientnet_ham10000.tflite`
- `android/app/src/main/assets/efficientnet_ham10000.tflite`
- `efficientnet_ham10000.tflite`

All three have SHA-256 `ba541d0b9ce68007c2a58cefc217cda4c47db43fea147bf14d13a44c62c478c2`. Android's cached classifier filename now includes `20383b0` so an existing install copies the new asset instead of using its previous cached file.

FlatBuffer inspection confirms TFL3 format, float32 input `[1,224,224,3]`, float32 output `[1,7]`, a final softmax, and the same operator types (including Flex operators) as the previous model. Existing RGB preprocessing, label order and assessment logic are preserved. Tensor shape compatibility and a successful build do not prove actual device inference, label semantics, preprocessing correctness or claimed accuracy. Ask the teammate to confirm their export uses the documented raw RGB 0–255 input and AK/BCC/BKL/DF/MEL/NV/VASC output order, and provide evaluation results supporting the reported 90% accuracy.

The teammate's app/database renaming, generated Android bundle and confirmation-screen changes were not imported. The app continues to use `skinsense.db`; existing records and account IDs are preserved.

Verification: TypeScript passed, 20 app tests passed, Android Debug build passed (6 seconds). These tests do not execute native model inference. Next, reload the iPhone app with Metro running and test several known images. If the old model remains loaded, rebuild/run from Xcode without uninstalling the app. Android requires installing the new Debug build to refresh its packaged native asset.

To return to the saved pre-model app when the working tree is clean:

```sh
git switch codex/preserve-app-before-model
```

Keep the model-update branch for review. Do not reset or overwrite local changes to switch branches.

## PR #2 merge resolution (October 10)

Merged `origin/main` into the feature branch for review. The DermaSight display/module name is now consistent across JavaScript, Android and iOS. Existing `skinsense.db` and `skinsense_images` storage names remain unchanged to preserve installed users' history. Google callback and photo-library permission entries are retained.

The main branch's lesion-highlight preview is combined with the newer shared capture/gallery validation and preprocessing flow. The preview can show the original image with bounds or the selected ROI; classification always receives the prepared ROI tensor. Bounding boxes account for the original image's aspect ratio. The classifier asset and its SHA-256 remain unchanged.

## Classifier and confidence audit (October 30)

Classifier audit: all three EfficientNet assets still match SHA-256 `ba541d0b9ce68007c2a58cefc217cda4c47db43fea147bf14d13a44c62c478c2`. The inference and preprocessing services have no production changes relative to the model-update branch. They retain 224×224 RGB float32 values in the existing 0–255 range, AK/BCC/BKL/DF/MEL/NV/VASC class order, and confidence calculated as the largest model output probability ×100, rounded to one decimal. U-Net is used only for region selection, never as the lesion classifier. Regression tests pin the asset hashes and verify direct model confidence and the exact prepared tensor path.

The selected image upstream can change due to segmentation/cropping and JPEG normalization. Such changes can alter predictions and confidence without changing the model. No paired-photo comparison has established the cause of a particular lower score, and no training/evaluation notebook is provided here to independently verify the reported 90% accuracy. Do not inflate scores, select whichever input gives the larger score, or change normalization/labels without the model export specification and controlled evaluation.

Camera audit: Auto light previously forced the continuous torch on because every mode except Off enabled it. Auto now leaves the torch off and retains the camera's automatic still-photo flash selection. Capture prioritizes photo quality and selects the highest supported still resolution, preferring a 720p preview when available. A regression test verifies Auto does not force the torch. Lighting/crop/input differences can affect scores; these changes are not proof that a specific confidence decrease is resolved.

## iPhone unresolved-ops repair

The phone reported `Status: unresolved-ops` while allocating the classifier tensors. The export contains FlexMul, FlexConv2D and other Select TensorFlow operators. The standard TensorFlowLiteC runtime alone cannot execute them.

The iOS Podfile now adds `TensorFlowLiteSelectTfOps` 2.17.0, matching TensorFlowLiteC 2.17.0, and force-loads the delegate for physical iPhone builds so registration is retained. This follows Google's Select Ops integration instructions: https://developers.google.com/edge/litert/conversion/tensorflow/ops_select . Native rebuilding and installing the app is required; Metro reload alone cannot add this library.

This library increases app size substantially and the supplied framework supports physical arm64 iOS devices. CocoaPods reports conflicting simulator architecture exclusions; simulator classification is not verified. Android's Select Ops support has not been changed by this repair. A future built-in-operators-only export from the original trained model would avoid the Flex dependency; it requires the teammate's training/export source, which is not in this repository.

iPhone repair verification: `pod install` completed with Select Ops 2.17.0; physical iPhone Debug build returned BUILD SUCCEEDED. Symbol inspection of SkinSense.debug.dylib confirmed `TF_AcquireFlexDelegate` and `tflite::AcquireFlexDelegate` are linked. The rebuilt app was installed over the existing com.emman.dermasight app on the paired iPhone without uninstalling it. A real scan on the phone is still needed to confirm inference after installation.

## Follow-up confidence audit (October 30, camera and gallery)

The user reports lower confidence from both sources. Their common path is normalization/orientation via ImageResizer (JPEG quality 92, bounded to 1024 pixels), optional U-Net square crop, 224×224 RGB bilinear resize, float32 tensor, then the bundled EfficientNet. If the crop is missing, too small or fails skin/quality checks, the validated original photo is classified. Thus the classifier may receive a wide phone photo in which the intended small lesion occupies very few input pixels. Skin-colour acceptance is not evidence that the classifier sees a suitable lesion.

Binary inspection of the actual classifier confirms:

- TFL3, one float32 input `[1,224,224,3]`, one float32 output `[1,7]`.
- Initial cast and embedded rescaling constant `0.0039215087890625` (float16 approximation of 1/255), embedded channel normalization, final Softmax.
- Existing raw RGB float32 0–255 input is consistent with that graph; adding external /255 would apply scaling twice.
- The three label files agree on AK/BCC/BKL/DF/MEL/NV/VASC. The training/export class-index mapping and held-out evaluation are still not supplied, so label-file agreement is not independent verification of semantic class ordering or accuracy.
- The recently built iPhone app's packaged classifier matches the primary asset SHA-256 `ba541d0b9ce68007c2a58cefc217cda4c47db43fea147bf14d13a44c62c478c2`.

A concrete Android packaging mismatch was found: `android/app/src/main/res/raw/src_assets_models_efficientnet_ham10000.tflite` had SHA-256 `eb865d87e1dff3869edd8920ad655e91652ee42994fdce538448abc04590724a`, whereas the primary Android/iOS/source copies were the expected export. This fallback resource was synchronized and the previously stale Android JS bundle regenerated. The Android cache filename is now tied to the expected model hash, and cached/copied model bytes are verified before loading. Regression coverage now checks all four source/resource copies and all three label files. This Android-specific issue does not explain a confirmed iPhone-only decline.

Inference now checks tensor metadata, finite RGB input bounds and a seven-value probability output in [0,1] with sum approximately 1. Invalid output is rejected, not normalized, boosted or treated as a prediction. Valid output confidence remains exactly max(probability)×100, rounded to one decimal. The 70% threshold only controls display status.

No classifier weights, class order, input scaling, confidence threshold, capture lighting or segmentation crop selection were altered during this audit. Do not infer that a higher confidence image is more accurate, or choose between crops by whichever yields the higher confidence.

The exact cause of the user's lower scores is **not established** without paired inputs and native outputs. A controlled follow-up needs the exact same original photograph, its selected crop (or confirmation of original fallback), the model version and all seven outputs, plus an independently established label for accuracy assessment. Compare original versus crop without choosing the higher score as truth. Phone photos differ from the dermoscopic research images in HAM10000; the reported 90% dataset accuracy does not establish 90% accuracy on these phone captures. No representative clinical evaluation or actual native classification was executed in this audit.

References: Keras EfficientNet input/preprocessing documentation: https://keras.io/api/applications/efficientnet/efficientnet_models/ . HAM10000 dataset source: https://www.nature.com/articles/sdata2018161 .

## Presentation baseline: no U-Net crop

The user explicitly requested disabling U-Net crop selection for both camera and gallery rather than waiting for paired evaluation. The shared preparation service now skips segmentation completely and preprocesses the full normalized photo after existing quality/skin checks. A cached prepared crop from the previous flow is rejected. EfficientNet model weights, embedded normalization, class order, score computation and display threshold are unchanged. Confidence may change in either direction because the image content differs; this change does not establish accuracy or restore a measured 90% performance level.

## Direct JPEG input restoration after the no-crop baseline

Follow-up inspection found an additional upstream change still present after disabling U-Net: all photos were resized to at most 1024 pixels and JPEG-reencoded before the unchanged 224×224 model resize. The pre-segmentation path at commit `0ea7fad` passed the original JPEG directly to preprocessing. This is a confirmed input-path difference, not proof that it caused a particular wrong prediction.

Readable local JPEGs are now detected by their FF D8 FF encoding bytes and passed directly to EfficientNet preprocessing, matching the earlier direct-file path. A normalized copy still serves the existing quality and skin gates. Unsupported formats, base64-only sources and scoped/non-file URIs keep native conversion for decoder compatibility. U-Net remains disabled. A capture input version invalidates any prepared tensor cached by the prior normalization pipeline.

A pixel-level integration test verifies exact Float32 tensor equality between the restored preparation path and direct preprocessing of the same original JPEG, and verifies it does not consume a deliberately different converted copy. HEIC/conversion fallback, skin/quality rejection, retakes and stale-cache invalidation are covered. Original JPEG decoding retains the legacy decoder's EXIF behavior; no new normalization, label or confidence changes were introduced. Reading high-resolution originals uses more JPEG decoding memory than the bounded converted path. Actual on-phone correctness/confidence improvement is still unverified and must not be claimed based on these tests.

## Supplied training notebook and export: verified comparison

On October 30 the user supplied `Model_Training.ipynb` and `dermasight_model-2.tflite`. Exact byte comparison confirms the supplied export equals all four source/model-resource copies and the models inside the latest built iOS app and Android Debug APK. The notebook confirms the app's 224×224 RGB input convention, seven-output order and EfficientNetB0 export architecture. No model replacement or application rewrite is required for these files.

Important correction: the notebook's saved best validation accuracy is **78.84%**, final training accuracy **94.90%**, and best validation AUC **96.58%**. No 90% validation result is saved. Training combines ISIC 2019, PAD-UFES smartphone images and additional HAM10000 images; the earlier HAM10000-only/dermoscopy-only description was incomplete. The saved confusion matrix includes approximately 9.7% NV→MEL and 15.6% MEL→NV errors on its validation set. These findings do not diagnose user photographs, establish prospective clinical performance, or replace Keras-versus-TFLite numerical evaluation. Full findings and the extracted plot are in `model-audit/README.md`. The notebook was inspected without executing it.

## EfficientNetV2S stratified update (`dermasight_model (4).tflite`)

Replaced all four shipped classifier copies (`efficientnet_ham10000.tflite`, `src/assets/models/efficientnet_ham10000.tflite`, `android/app/src/main/assets/efficientnet_ham10000.tflite`, and `android/app/src/main/res/raw/src_assets_models_efficientnet_ham10000.tflite`) with `dermasight_model (4).tflite`:

- File length: **22,397,616 bytes**
- SHA-256: `4d991007070c3793917d2181b18299fd7e05b12c1314cecedfd0b0506752466b`
- Binary inspection confirms TFL3 format, built-in TFLite operators only (no Select/Flex ops), `float32` input `[1,300,300,3]` (`serving_default_input_image:0`), `float32` output `[1,7]` (`StatefulPartitionedCall_1:0`) ending in Softmax.
- Initial graph layers (`DermaSight_EfficientNetV2S_Stratified_1/efficientnetv2-s_1/rescaling_1_1/...`) multiply input by `0.0078125` (`1/128`) and add `-1.0`, matching `tf.keras.applications.efficientnet_v2.preprocess_input` on raw `0–255` RGB `float32` inputs in `Model_Training_Kaggle.ipynb`.
- Updated `CLASSIFIER_INPUT_SIZE` to `300`, `CLASSIFIER_MODEL_SHA256` to the new digest, `CAPTURE_INPUT_VERSION` to `original-jpeg-no-crop-v3-300`, preprocessing/quality checks, tests, and the Android JS bundle. Label order remains `AK, BCC, BKL, DF, MEL, NV, VASC`.
- Supplied evaluation output and normalized confusion matrix (`model-audit/confusion-matrix-efficientnetv2s.png`): **87.30%** best stratified validation accuracy, **97.91%** best stratified validation AUC, and **87.45%** accuracy on the normalized confusion matrix (with **12.4%** true MEL→NV and **5.1%** true NV→MEL errors). See `model-audit/README.md` for full per-class recall.


## December 10, 2026 — integrate latest teammate model without losing app work

Fetched `origin/main` at `932c7e1` (EfficientNetV2S update), including the preceding model-loading commit `25b068e`. Saved all current project edits first in local checkpoint `ed8bbf4` on `codex/efficientnetv2s-model-update`; the machine-local VS Code port setting remains uncommitted. No push or database deletion was performed.

Merged the model and matching 300×300 preprocessing/capture contract while retaining current authentication isolation, onboarding, progress UI, policy return links and other application work. The sole merge conflict was the generated Android JavaScript bundle, regenerated from the combined sources rather than selecting an older bundle.

Verified all four model copies have SHA-256 `4d991007070c3793917d2181b18299fd7e05b12c1314cecedfd0b0506752466b` (22,397,616 bytes). Direct FlatBuffer inspection confirms float32 input `[1,300,300,3]`, float32 output `[1,7]`, and built-in operators only. The notebook's class order remains AK/BCC/BKL/DF/MEL/NV/VASC. Raw RGB input remains 0–255; U-Net cropping remains disabled, and confidence is not inflated.

TypeScript and all 205 app tests passed; targeted ESLint has no errors (one existing inline-style warning). Android JavaScript bundling passed. Native build outcomes are recorded below when complete.

The supplied audit figures (87.30% best validation accuracy, 87.45% confusion-matrix accuracy) are teammate-supplied evaluation claims. `Model_Training_Kaggle.ipynb` contains no saved outputs; the notebook was inspected without executing it. Training, TFLite numerical parity, and real-phone accuracy were not independently reproduced. A higher per-photo confidence score is not guaranteed.

Native verification completed: Android `:app:assembleDebug` passed; iOS Debug generic-device build passed. Both classifier copies inside the built Android APK match the new expected model hash. No device install or on-phone inference was performed during this pull.


## Low-confidence retake flow — December 10, 2026

Below the existing 70% display cutoff, AI Classification now shows a shared retake guidance card instead of continuing to a lesion prediction. Guidance describes possible image/recognition limitations without asserting a measured cause. It offers Retake Image and Back to Home; a retake preserves entered context and starts a new capture with a fresh screening identifier. Direct navigation to Result is also guarded: below-cutoff results show guidance and cannot auto-save or manually save a completed screening. Existing historical records remain unchanged.

The gate respects the model's raw-score threshold status so a below-70 score rounded to 70.0 cannot bypass it. It also rejects non-finite/out-of-range scores. Exactly 70% is allowed when not marked below threshold. Model weights, input requirements, probabilities and risk mappings are unchanged. All 222 app tests and TypeScript passed; targeted ESLint has no errors (one existing inline-style warning).


## Gallery-only segmentation highlight trial — December 10, 2026

Gallery entries now request the existing lesion segmenter after successful image/skin checks. Camera entries do not run it. The mask is calculated from the bounded, orientation-normalized preview; the same preview is used to place its suggested bounding box. EfficientNetV2S still receives the original supported JPEG (or existing conversion fallback), with unchanged 300×300 preprocessing, class order, confidence and threshold. No crop or mask replaces classifier input.

The frozen gallery preview animates the actual returned box, then Review retains the highlight. Missing/failed/incompatible segmentation, invalid coordinates or nearly whole-image masks fall back to the normal original-image review without blocking analysis or fabricating a box. Cancellation checks prevent a late segmenter result from preparing a stale classifier tensor. Reduce Motion skips the animation. The capture metadata cache version was incremented.

Direct FlatBuffer inspection confirms the segmentation asset has float32 input `[1,256,256,3]` and output `[1,256,256,1]`; runtime checks enforce that shape. Existing RGB/255 segmenter preprocessing is retained, not independently verified against a supplied segmentation training/export specification. This is an experimental localization preview, not evidence of segmentation accuracy or verified U-Net architecture. No native-device localization accuracy has yet been measured.

All 230 app tests and TypeScript passed; targeted ESLint passed. Tests cover gallery-only execution, unchanged classifier source, orientation-preview coordinates, real-box animation without cropping, cancellation and fallback. Native model outputs in tests are mocked and do not establish localization accuracy.


## Original/highlight result image viewer — December 10, 2026

Result and saved Report now provide Original Image (first view) and Suggested Lesion Region (second view) with Next/Previous controls when gallery segmentation supplied valid bounds. The second view uses a green box over the same normalized preview used for segmentation; it is not fed back into EfficientNet. Missing bounds and legacy records retain a single original view, and missing preview files show an explicit fallback.

Gallery annotation metadata is passed from Review through Classification to Result. A nullable `screenings.lesion_highlight` JSON column is added idempotently, without dropping records or changing ownership. On save, a second local preview file and its dimensions/bounds are preserved. Record deletion and Delete All remove both local images. No image blobs are stored in SQLite.

TypeScript and all 235 tests passed, including viewer navigation, valid/malformed metadata, database persistence and old records without annotations, and image cleanup. Classifier weights, input pixels, threshold and scores are unchanged. Existing low-confidence attempts still do not reach/save a classification result.


## Camera segmentation highlight enabled — December 10, 2026

Enabled the same optional, non-blocking segmentation preview for explicit camera entries as gallery entries. After capture the frozen photo shows the actual suggested-region animation, Review retains the highlight, and Result/Report can show original and green-box carousel views using the existing annotation persistence. This runs after capture, not continuously over live video.

The segmenter only annotates the normalized preview; the original supported photo remains the EfficientNetV2S input. Existing skin and quality gates remain unchanged. Missing or failed segmentation does not block an otherwise valid photo. The prepared-capture cache version is incremented to avoid reusing entries without the new camera metadata.

All 237 app tests, TypeScript and targeted lint passed. Shared seven-class tests now exercise explicit camera and gallery segmentation options and verify that the original image/tensor and class mapping are retained. Real-phone localization accuracy still requires user inspection; tests mock model outputs.


## Broad camera highlight correction — December 10, 2026

The previous mask summary formed a single bounding box around all positive pixels, so scattered or broad segmentation could tint nearly the entire preview. Replaced that summary with largest four-connected component selection; broad components and frame-spanning boxes are omitted as display safeguards. Removed translucent box fill, leaving an outline. Capture preparation also rejects overly broad normalized bounding boxes, and its metadata cache version was incremented.

These are preview/localization changes only; no classifier image, model weights, probability or 70% cutoff changes. No-highlight fallback remains non-blocking. All 239 tests and TypeScript passed, including new scattered-noise, full-mask and frame-border regressions. This corrects a confirmed code path, not proof of the exact native mask returned for the user's camera photo, nor a claim of improved segmentation accuracy.


## Tighter lesion-region preview — December 10, 2026

The user's phone screenshot showed an edge-connected background rectangle rather than the small intended lesion. Connected components are now filtered for interior location, limited image extent, bounded area and non-sparse occupancy before selecting the largest eligible region. Display padding changed from a minimum 12 mask pixels/20% to a minimum 2 pixels/8%. These conservative display rules can omit real edge lesions; they are not clinical thresholds and do not block classification. A missed lesion is not replaced with an arbitrary shrunken box.

Cache metadata version incremented. All 241 tests, TypeScript and targeted lint passed, including a synthetic large-right-edge-plus-small-interior-region regression. The actual camera mask was not obtained from the screenshot; this improves a known failure pattern, not a validated guarantee of identifying the depicted mole. Classifier image, model and scores are unchanged.


## False-positive highlight veto and repeated-retake audit — December 10, 2026

User phone screenshots still showed off-target shadow boxes after connected-component filters. No verified segmentation training/export specification or pixel-mask ground truth was supplied, so this work does not claim that the automatic segmenter can reliably locate the small intended lesion. User explicitly declined manual box adjustment.

Added an experimental, display-only surrounding-skin colour-support veto using the existing chroma conventions. It can suppress shadow/background proposals but cannot prove skin/lesion identity and may omit valid regions across lighting/skin tones. Failure only removes the proposed highlight, never changes classifier pixels or blocks an otherwise validated photo. Raw EfficientNet probabilities and threshold remain unchanged.

Retake audit found that stale frozen-preview callbacks could navigate after a later attempt. Camera previews now carry their request generation and require a matching accepted generation; retake, blur and unmount invalidate it. The current focus is checked through a ref during async work, and stage/error/prepared state is cleared. New tests cover repeated camera/gallery accepted→rejected→accepted attempts using reused image paths, stale callbacks after both retake and a newer success, and blur during preparation. Existing Review retake/Retry Check and cache-owner/source/version guards remain covered.

All 247 tests, TypeScript and targeted lint passed. Native inference/localisation accuracy has not been independently validated from the screenshots. A suitable phone-photo-trained segmenter/detector and labelled evaluation are still required to establish reliable automatic localisation.


## Camera-only focused localisation trial — December 10, 2026

User reported accepted gallery highlights but no camera box. No native mask or source image was supplied for this attempt, so no specific cause is claimed; rejection by localisation safeguards remains possible. Camera segmentation now tries the whole preview first and, only if no bounds are accepted, evaluates centre views covering 60% and 35% of the normalized image using an in-memory 768px detail view. Accepted local mask coordinates are mapped back to the normalized full preview. Gallery remains single-pass. No focused image or segmentation mask is passed to EfficientNet; its original image/preprocessing/score remain unchanged.

At most three segmentation invocations occur, with cancellation checks between native passes. Review explains that a no-highlight result can still analyse the original image and offers retake. No false box or successful localisation is fabricated when all passes fail. This is an experimental multi-scale trial, not validated camera localisation performance.

All 252 tests, TypeScript and targeted lint passed, including in-memory resampling/coordinate mapping, gallery single-pass behavior, bounded camera fallback, cancellation and no-region results.


## Multiple suggested regions — December 10, 2026

Changed mask summarisation from one largest eligible component to a list of eligible connected components. Each candidate retains the existing interior/shape/background safeguards; invalid, overlapping/nested duplicate and excessively broad boxes are omitted. Camera merges the whole-photo and two centred-view region lists instead of stopping at the first accepted box; gallery keeps its whole-photo path and can return multiple components. Annotation count is capped at 20 to bound clutter, not as an exhaustive lesion count.

Camera/Review animate and number independent suggested boxes. All regions are carried through classification navigation into the original/highlight carousel and persisted in the existing nullable annotation JSON; old single-box records remain compatible. Stored annotation parsing filters invalid region coordinates. No manual selection, per-region diagnostic label or per-region confidence score was added. Review and result-image wording explicitly identify a single whole-photo classifier prediction; the classifier's original pixels/model/scores remain unchanged.

All 257 tests and TypeScript passed, including multi-component masks, multiple overlay positions, merged camera scale detections and duplicate suppression. Targeted lint has no errors (one existing inline-style warning). These tests mock model outputs; detecting every visible lesion is not guaranteed, and this is not a validated multi-lesion diagnostic system.

## Camera proposal refinement — December 10, 2026

Camera-only highlighting now checks the segmenter's proposed regions against the 768px detailed preview already loaded for focus passes. Each proposal is compared with its surrounding colour variation, and compact connected areas with a distinct local contrast receive tighter, padded outlines. Uniform skin, isolated pixel noise, thin lines and contrast connected to the proposal boundary are omitted. Multiple supported areas remain separate; existing overlap removal still applies. Gallery highlighting is unchanged.

This is an experimental display heuristic, not a newly trained or validated mole detector. It searches only inside model proposals and cannot recover a lesion that the segmenter missed entirely. Faint, low-contrast, edge-touching or unusual lesions can lose their highlight. No box is fabricated and an absent box does not establish that no lesion exists. A supported image can still be analysed without an outline. Real camera photos with labelled lesion regions are needed to measure detection/localisation performance; synthetic pixel fixtures and mocked inference do not establish accuracy.

EfficientNetV2S weights, original camera/gallery classifier images, 300x300 RGB preprocessing, seven-class order and raw scores remain unchanged. Capture metadata version v11 invalidates stale annotations. TypeScript and targeted ESLint passed. The full app suite passed 265 tests before one additional colour-contrast fixture, which also passed separately (266 total test cases). Android JS bundle regenerated; physical-iPhone build/install verification recorded below.

Physical iPhone build succeeded (`/tmp/dermasight-camera-refinement-ios-build.log`). First install lost its device connection; retry installed `com.emman.dermasight` successfully without uninstalling. Real-camera localisation remains to be checked on the phone.

## Rectangular boxes with preview padding — December 10, 2026

Changed the shared lesion overlay to square-corner rectangular boxes and expanded each drawn box by two React Native layout points on every side, clamped to the displayed photo edges. The gap stays visible at different preview sizes. Camera freeze/review and result/report use the same component. This is presentation-only: detection coordinates, classifier inputs, scores and stored annotations are unchanged. TypeScript and the 12 preview/carousel tests passed.

## Gallery multiple-box flow verification — December 10, 2026

Confirmed the installed gallery implementation already retains separate supported mask components, draws the shared rectangular padded boxes, and passes the complete region list into result/report metadata. Added regression fixtures for a two-component gallery mask and for Review passing both annotations while keeping the original classifier photo/tensor. All 33 focused segmentation, gallery review, preview, carousel and database tests passed; TypeScript passed. Native inference is mocked in these tests: they verify routing and geometry, not detection accuracy on real uploaded photos. No production behaviour or model was changed for this verification, so no reinstall is required.

## Gallery multi-scale localisation and low-detail guidance — December 10, 2026

The user reported missing gallery boxes and supplied the exact low-detail/blur rejection message. Inspection confirms the quality gate runs before segmentation and rejects when whole-image adjacent-luminance contrast is below 2. This heuristic is not proof of optical blur; smooth low-texture images can also fail. The sample previously supplied was only 559x504 pixels and about 12KB according to its source. No actual phone mask, sharpness value or labelled detection ground truth was obtained for that attempt.

Gallery localisation previously ran only one 256x256 whole-photo pass. It now also processes four overlapping 60%-width/height views covering the whole normalized preview, using the existing 768px in-memory detail view. Each native output is mapped back to full-photo coordinates. Smaller local gallery boxes are considered before overlap removal, preventing a broad whole-photo proposal from suppressing distinct smaller tile regions. At most five model passes run sequentially, with cancellation checks between them. An optional tile failure preserves regions from other passes. There is no synthetic box when all masks fail. Camera retains its three existing views and camera-only refinement.

The gallery blur/small-image messages now request a clear full-resolution original rather than telling the user to refocus an uploaded file; the frozen gallery error title is 'Choose a clearer photo'. The quality thresholds remain unchanged: missing image detail is not restored by interpolation and poor-quality photos are not forced into classification. Classification still uses the original supported image, unchanged EfficientNetV2S weights, 300x300 preprocessing and original scores. Preview rectangles retain their two-point display padding. Capture metadata version is v12 to invalidate older annotations.

TypeScript, targeted lint, all 273 tests across 38 suites, and Android JS bundling passed. Tests cover off-centre mapping, multiple gallery components, broad-box suppression, cancellation, failed optional tiles, fresh retake validation and upload-specific low-detail rejection. Tests use synthetic masks/mocked native inference and do not measure real-image localisation accuracy. More true regions may be found at a larger scale, but false detections and missed lesions remain possible; no guarantee of exhaustive detection is made.

Physical-iPhone build succeeded (`/tmp/dermasight-gallery-tiles-ios-build.log`). Installation was interrupted by a device connection reset; a subsequent device listing reported the iPhone unavailable. Installation of this gallery change is pending reconnection. The previously installed camera-refinement/padded-box build remains on the phone.

Gallery update installation completed after the user reconnected and unlocked the iPhone. `devicectl` confirmed an in-place install of `com.emman.dermasight` (database sequence 1980), without uninstalling or deleting records.

## Shared camera/gallery region support — December 10, 2026

User screenshots showed tiny interior fragments, excessive boxes over normal texture, incomplete extents and missed visible regions. Gallery previously bypassed camera's RGB refinement and sorted the smallest native mask boxes first. Replaced that inconsistent selection with the same display-only image support check for both sources, before cross-scale suppression. The current model's actual native masks for those user attempts were not supplied, so the screenshots do not establish every contributing cause.

For each mask proposal the helper checks bounded surrounding context (at most four windows, at most 512px each in the 768px preview). Connected colour-contrast components must overlap proposal pixels, have enclosing background context, sufficient compactness and local contrast, and surrounding skin-like colour support. A supported component can extend outside a tiny model seed to describe its visible extent; an unrelated nearby component cannot be selected merely because its bounding rectangle surrounds the seed. Tiny texture flecks relative to stronger regions in the same window are omitted. Fuller supported extents precede nested fragments in overlap removal. Gallery retains its full-photo plus four-quadrant inference; camera retains full-photo plus two centred inference passes. Refinement is limited to 20 distinct proposals with event-loop yields between groups, cancellation guards, and no fabricated fallback box. The heuristics are unvalidated display safeguards and may still miss lesions or retain false regions. Missing outlines do not block an otherwise valid image.

Rectangular outlines and two-point display padding remain. Original EfficientNetV2S image bytes, 300x300 input handling, class order, weights, scores and 70% display gate are unchanged. Capture annotation version v13 prevents reuse of prepared v12 annotations. Previously saved reports retain their historic boxes; a new screening is required to evaluate the new annotation logic.

All 276 tests across 38 suites, TypeScript, and targeted ESLint passed. Synthetic regressions cover tiny seed growth to a larger enclosed region, unrelated-spot rejection, separate spots, weak texture suppression, open shadows, uniform skin, camera/gallery shared rejection, cross-scale routing, cancellation and original classifier inputs.

Additional local inspection used the unmodified public-domain NCI 9188 sample already saved in presentation-examples. With manually supplied broad, interior-fragment and plain-skin proposals, the shared refinement returned two visible pigmented-region extents, one larger connected extent, and zero boxes respectively. This exercised actual JPEG pixels but did not run the native segmentation model and is not an accuracy benchmark or replay of the supplied screenshots. Results are in `/tmp/dermasight-shared-box-photo-check.jsonl`.

The newly supplied notebook was reviewed separately; it trains EfficientNetV2S classification and supplies no segmentation training/export contract. See model-audit/README.md for findings. No model assets were changed.

Physical-iPhone build succeeded (`/tmp/dermasight-shared-box-ios-build.log`). The first installation attempt lost its device connection; retry successfully installed `com.emman.dermasight` in place (database sequence 1988), preserving the existing app data container.

## Single-lesion focus and missing close-up box — December 11, 2026

User requested focusing on a single lesion for both camera and gallery, then highlighted a centred close-up that displayed no reliable highlight. Both input sources now use the same full-photo and two centred focus passes, replacing the gallery's four-quadrant multi-lesion sweep. The shared image-supported candidates are reduced to at most one target: a dominant central region or a uniquely centred comparable region. Ambiguous competing regions yield no box rather than selecting arbitrarily or joining separate lesions. These spatial preferences are UI targeting heuristics, not lesion probabilities or diagnostic confidence. Guidance asks the user to centre one lesion. The carousel uses singular wording for new single-region annotations and retains plural wording for historic multi-region reports.

Reproduced an image-support rejection using only the photograph rectangle displayed in the user's supplied screenshot, excluding patient information/UI. The screenshot is lower resolution than the original photo and no native segmentation mask was recovered from that attempt. With supplied centre, broad and fragment proposals, the former refinement returned no region. Instrumentation showed that smaller context windows included the region at their boundaries; the 512px cap prevented a wider background reference. A full-frame context produced an enclosed contrast component, but its padded box exceeded the previous unconditional 50%-area limit.

Refinement can now use the full bounded 768px preview as context. Source-pixel padding is capped at six pixels, retaining two additional display points on every side of the rectangular box. Supported boxes below 70% area remain eligible; boxes at least 50% area additionally require enclosure away from photo edges, a centred box, and at least 50% foreground occupancy. Nearly frame-filling regions, open shadows, unsupported proposals and weak texture retain rejection safeguards. Repeating the same screenshot-only centre-proposal probe returned one box with normalized bounds approximately (0.129, 0.042, 0.807, 0.849). This is a qualitative image-support check, not native segmentation replay, a dermatologist annotation, or evidence that every photo now localises accurately. Probe code remains temporary at `/tmp/dermasight-centred-box-probe.cjs`; no patient screenshot or extracted image was added to the repository.

No fallback rectangle is fabricated when the native segmenter supplies no supported proposal. Missing highlights remain non-blocking after existing skin/quality validation. EfficientNetV2S weights, original input photo, 300x300 RGB preprocessing, probabilities and confidence threshold are unchanged. Capture cache version v15 prevents reusing earlier prepared annotations. Existing saved reports are not rewritten; test using a fresh screening.

All 282 tests across 39 suites, TypeScript, targeted ESLint and diff whitespace checks passed. New tests cover large centred close-ups, retained frame-filling rejection, dominant versus incidental spots, ambiguous alternatives, camera/gallery single-target mapping, cancellation and original-image classification. Native install status is recorded below.

Android JS bundle and physical-iPhone build succeeded (`/tmp/dermasight-single-close-up-ios-build.log`). Installation failed with a device connection reset; a subsequent device listing reported the iPhone unavailable. The user was asked to reconnect and unlock the phone. v15 installation is pending; the previously installed v13 app was not uninstalled or its records removed.

## Latest update refresh — December 11, 2026

After the user reconnected the iPhone, installed the completed v15 close-up/single-target build in place (devicectl database sequence 2012). No uninstall or record deletion was performed. Restarted Metro on port 8081 and the local account service on port 3001; health checks returned `packager-status:running` and `{"ok":true}` respectively. This completes the previously pending installation.

## Single-lesion scope guidance — December 11, 2026

Kept v15 single-target selection for both camera and gallery. Home now explicitly describes screening one lesion at a time. Both captured-image and uploaded-image Review show the brief instruction: 'One lesion per screening. Use a clear photo with the lesion centred.' No classification, validation, box-selection or storage behaviour changed in this text update. Historic multi-box reports remain readable.

TypeScript and 29 existing focused segmentation, target selection, gallery Review and Home tests passed. This confirms app behaviour/compatibility, not guaranteed localisation accuracy. Native deployment status is recorded below.

The Android bundle and iPhone build succeeded. Native installation lost its device connection and the next device listing reported unavailable. The app remained connected to Metro as `com.emman.dermasight (iPhone)`, so the text-only update was delivered through the existing development connection using Metro's `/reload` endpoint. No new native modules or model assets are required for this guidance change; saved records are unchanged.

Post-reload verification: Metro successfully served an iOS bundle containing both the new Review guidance and v15 single-target version. The iPhone inspector connection did not return after reload and devicectl continued to show the device unavailable. The user was asked to unlock and reopen DermaSight on the same Wi-Fi; on-phone loading of this final guidance revision is not yet confirmed.

## Guidance update installation confirmed — December 11, 2026

A subsequent device recheck reported the iPhone available/paired. Installed the completed single-lesion guidance build in place successfully (devicectl database sequence 2052). No app uninstall or data deletion was performed. The development server was running at the expected Mac address 192.168.100.117.
