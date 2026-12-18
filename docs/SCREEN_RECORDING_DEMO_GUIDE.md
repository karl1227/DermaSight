# DermaSight screen-recording walkthrough

Prepared from the current application routes and screen implementations, November 6, 2026.

UPDATED OPENING FLOW: Onboarding 1–3 → Medical Disclaimer → Privacy & Data Consent → Home. Every new guest and newly created account follows it. The notices now use a brief introduction design; Settings retains the full mobile views. This is a guide for recording actual behavior, not a claim that all functions have been tested on the recording phone.

## Recording approach

Record several short takes, then combine them into a 12–18 minute walkthrough. Allow longer for an unedited recording. Leave screen headings visible for 2–3 seconds, scroll slowly, and pause on results. Use a disposable demonstration account and screening details. Hide passwords, Google account-selection details, notifications, and personal records from the final video. Show the DermaSight icon before opening it.

Keep the Mac backend available for registration and login. Debug builds may also depend on Metro. Confirm the app opens, camera/gallery permissions work, and browser policy links resolve before recording. Full browser pages currently use a local server; the phone must reach that server over the local network. Do not advertise public hosting or cloud record synchronization.

Use appropriately licensed, independently labelled test images for classifier demonstrations. Use a consenting volunteer for live capture and explain that their lesion has no confirmed diagnosis unless it was clinically established. Do not label a personal mole as a confirmed nevi case. DermNet website images can be educational slide references under its applicable terms but its freely available images are prohibited for AI training/testing. Do not upload those images into the classifier.

Prepare: one disposable demo account, one previously used account for returning-user login, and 2–3 labelled test images with differing actual model outputs. Keep the reference label and model output separate; preserve incorrect and low-confidence outcomes in the test log. Never promise specific scores or claim a handful of selected examples establishes accuracy.

## Take 1 — Opening and guest introduction (approximately 3 minutes)

1. Start recording on the phone Home Screen. Show the DermaSight icon and launch.
2. Pause on Splash, then Welcome. Introduce preliminary educational skin-lesion screening.
3. Open Sign In and Create Account briefly, returning after each to show the available entry choices.
4. Choose Continue as Guest. A new guest always sees the three onboarding slides, including on a device where an earlier guest completed them.
5. Show Smartphone-Based Screening, Symptom-Aware Assessment, and Offline Local Processing. Explain that entered symptoms and demographics are recorded context; the current EfficientNet model receives only the image.
6. Finish the third slide. The app opens Medical Disclaimer, introduction step 1 of 2.
7. Pause on its three short points; open the full browser policy if desired. Read the acknowledgment and tick it yourself before I Understand.
8. Show Privacy & Data Consent, step 2 of 2. Explain local screening storage, online account information, and management of saved records. Open the full policy if desired.
9. Read and accept the consent checkbox, then Agree and Continue. Home opens only after acknowledgment saves successfully.
10. Pause on the animated Home button and Online/Offline label. Continue with Take 2 below.

Existing completed sessions/accounts can skip the introduction. To record it again, exit Guest Mode and start a new guest; do not delete the app or database. Newly created manual and Google accounts also follow the same opening notices after onboarding. Landing remains a legacy registered route and is no longer reachable through the normal opening flow.

## Take 2 — Complete guest screening (approximately 4 minutes)

13. Tap Start New Screening. Show Basic Screening Information.
14. Show generated Screening ID and enter fictional demo name, sex, and age. Demonstrate age validation once using 100 or -1, then correct to an integer from 0 through 99. Do not proceed with invalid data.
15. Show primary lesion locations and Other Locations. Select the location that matches the image. Select occupation (or Other with a sample value) and answer History of Sunburn.
16. Continue to ABCDE & Lesion Symptom Checklist. Select a small set of demonstration answers, clearly described as sample user-reported information. Narration: “These answers are saved as context; they are not automatically observed from the photograph.”
17. Open Skin Scan. Briefly show camera preview, light choices, front/back switching, and gallery control. Return to rear camera before capture. Capture an actual skin area with consent and adequate lighting.
18. Show validation/loading and Review Captured Image. Show patient information and the captured image. If a valid image is rejected, record the real outcome and retake rather than claiming skin detection is infallible.
19. Tap Retake Image once, capture again, and show the light turns off after capture. This demonstrates retake and camera lifecycle behavior.
20. Tap Analyze Image after checks complete. The app currently opens CNN EfficientNet Classification directly because preprocessing was already prepared during review.
21. Pause on the animated progress/completed state. Tap Continue to Screening Result.
22. Scroll the result in this order: Image → Patient Information and selected symptoms → Classification Result → Lesion Information → Medical Disclaimer.
23. Point out predicted class, confidence, threshold status and risk grouping without calling them a diagnosis. Narration: “The confidence is a model score, not the probability of cancer. The lesion description is fixed educational information for the predicted class, not an image-specific explanation.”
24. Open the clinical-reference link from Lesion Information if reachable, then return. Show the medical disclaimer link and return.
25. Explain that results are automatically saved when history is enabled. Tap View Saved Report after saving completes. If saving fails, show the real error and retry; do not imply a record was saved before confirmation.
26. On Screening Report, show the saved image, information, symptoms, classification, description and disclaimer. Open Edit, update a fictional patient detail, save and confirm the change.
27. Return to Records. Show the new entry and pull down to refresh.
28. Open Analytics and show total saved screenings and class/category colours. Explain these are statistics of saved predictions, not diagnosed cases or accuracy statistics.
29. Open Profile. Show guest status and account-creation option.

## Take 3 — Separate account history and returning login (approximately 3 minutes)

30. From guest Profile, choose Create Account. Use a disposable, legitimate demo email/account. Complete signup and any first-account onboarding presented.
31. Return to Records and demonstrate that the new account starts with its own empty history. Guest screenings do not transfer during manual signup, Google signup or sign-in. Existing registered accounts show only their own previous screenings.
32. Start New Screening briefly. Show name and sex prefilled from the profile, a new Screening ID, editable age and lesion location. Return Home without completing this screening.
33. Sign Out and confirm. Show Welcome.
34. Sign in to the same account using email/password. Show that completed onboarding is skipped and Home opens. Open Records to show previous records remain.
35. Optional: sign out and log in to a second prepared account. Show that the first account’s records are not visible. This demonstrates owner isolation on this device; it does not demonstrate cloud backup.

## Take 4 — Google access (optional, approximately 1–2 minutes)

Use a separate disposable Google demo identity if the previous take created an email/password account. Do not assume arbitrary accounts link just because emails match.

36. From Sign In, choose Google. Exclude private account-picker details from the final recording.
37. For a new Google identity, show name/email prefill and profile completion. Password and confirmation are not required in this Google signup path. Choose sex and Continue.
38. Show first-account onboarding if presented, then Home.
39. Open Profile → Settings → Account Security. For an eligible Google-only account, demonstrate the optional Add Password flow without exposing the password. It may request fresh Google verification.
40. If password addition succeeds, sign out and demonstrate manual login with the same email/password, then optionally demonstrate Google login to the same account. Verify history continuity. Do not represent an uncompleted password-linking operation as working.

## Take 5 — Gallery, empty symptoms, and navigation (approximately 2 minutes)

41. Return Home → Start New Screening. Use the same fictional patient profile but allow a new Screening ID to generate.
42. On symptoms, leave all answers unselected and continue.
43. On Skin Scan, tap Gallery. Select an appropriately licensed, labelled image. Show the same validation/review process used for camera images.
44. Analyze and show the real output. If it differs from the reference label, identify the error honestly.
45. On Result/Report, show that no empty Selected Symptoms section or “None selected” text appears.
46. Tap New Screening, then Back. Confirm navigation returns to Home instead of reopening the previous completed result.
47. Optional: use a disposable record to demonstrate Delete This Record. Cancel first to show confirmation. Only actually delete a record explicitly prepared for disposal; preserve the main demonstration record.

## Take 6 — Education, settings and all browser information pages (approximately 3 minutes)

48. Home → Skin Lesion Guide. Follow the current order: educational disclaimer → High/Medium/Low Risk colour guide → seven HAM10000 lesion classes → ABCDE Method dropdown. Expand all seven classes: Melanoma, BCC, Actinic Keratoses, Melanocytic Nevi, Benign Keratosis, Dermatofibroma, Vascular Lesions. Pause briefly on each, then expand ABCDE at the bottom.
49. Profile → Edit Profile. Show name/sex fields. Save only an intended fictional demo change; explain that it populates future screenings and does not rewrite all historical snapshots.
50. Profile → Settings → Account Security. Show sign-in methods and available security actions. Google security settings opens an external account service, not a DermaSight screen.
51. Settings → Enable Screening History. Show the toggle. Leave it enabled for the remaining demo. If demonstrating the disabled behavior, use a disposable screening and explicitly re-enable afterward.
52. Settings → Delete All Saved Records. Show the confirmation and Cancel. This demonstrates the action without destroying the demonstration history.
53. Settings → View Privacy & Data Consent. Scroll the mobile summary, open the full browser page, show its heading and contents, then return.
54. Settings → View Medical Disclaimer. Show the summary, open the full browser page, then return.
55. Settings → About DermaSight. Show project information and open the complete About browser page. Demonstrate browser links between About, Privacy, and Medical Disclaimer if available.
56. Return to the application and Home.

## Take 7 — Offline capability and finish (approximately 1 minute)

57. While the app is already loaded, turn off Wi-Fi and cellular data. Return Home and wait for the Offline label. A debug app may still need Metro to cold-start, so do not describe this test as proving offline launch from every build state.
58. Open existing Records and a saved report. Optionally complete a local scan if permissions and current session allow. Explain that inference and screening records are on-device; registration/Google sign-in and external reference pages need connectivity.
59. Re-enable internet, return Home, and show Online once the connection is detected.
60. Finish on the animated Home screen. Suggested closing: “DermaSight combines local image screening, user-reported context, private on-device records, educational references and professional-assessment reminders. Its predictions support awareness and do not replace a dermatologist.”

## Screen coverage and current limitations

The takes cover all normally reachable mobile screens: Splash; Welcome; Sign In; Create Account; Onboarding (three slides); initial Medical Disclaimer; initial Privacy Consent; Home; Basic Screening Information; Symptom Checklist; Skin Scan; Review Captured Image; AI Classification; Screening Result; Records; Screening Report; Analytics; Profile; Settings; Edit Profile; Account Security; About; Settings Privacy Consent; Settings Medical Disclaimer. The three complete browser policy pages are additional web pages.

The separate Image Preprocessing screen is registered in navigation and remains in the code, but no current UI action opens it. Review prepares the tensor, then Analyze Image goes directly to AI Classification. Do not promise to show that separate screen in an ordinary walkthrough. Cover preprocessing in the narration of the review/loading step. Showing it as a separate screen would require a requested navigation change or a separately prepared development demonstration; neither has been implemented for this guide.

U-Net automatic cropping is disabled. Do not narrate an active U-Net crop or segmentation animation. The current skin/non-skin check is an experimental appearance filter, not a validated binary detector. Confidence threshold is a provisional app rule, not a clinically validated cutoff. Symptoms, age, sex and location are stored screening context and are not inputs to the current image-only EfficientNet classifier.

The browser Account Manager is a local developer/admin tool, not a mobile user screen. Optionally record it in a separate desktop appendix with disposable accounts, hiding personal account data. It is not required for the normal end-user walkthrough.

## Optional final-video chapter titles

1. App introduction and guest access
2. Consent and educational guidance
3. Screening information and camera capture
4. Local analysis and screening result
5. Records and analytics
6. Account creation and separate histories
7. Returning login and Google access
8. Gallery workflow and navigation
9. Profile, settings and policy pages
10. Offline operation and closing
