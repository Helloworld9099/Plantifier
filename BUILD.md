# Pollen 2.7 Discovery
Use Node 22+, npm ci, npm test and npm run build. Open dist/index.html for a local game. For the UI smoke test install Python Playwright and set the Chromium executable path in mobile.py.
This repository contains the game source and Android repackaging scripts. The original 2.8 repackager is retained as `pack.py`. The current 2.9 live-scanner build uses `pack.sh`, the authorized Pollen-2.8-Plantifier.apk, Node 22+, Java, Python 3, Apktool, apksigner, and the existing app signing key. See the Live scanner section below. Keep signing files private.
No model weights, native Java sources, private signing files or hosted backend are included. For the optional server use the worldwide 2.2 package for large data files. The Android build runs local games.
The journal only indexes completed crosses. It counts named forms separately from individual genomes. Distinct combinations of traits can share a journal entry. The family tree preserves the actual parents. No demo or predicted routes are displayed.


## Worldwide G1 hybrid identities
All identified or catalog-confirmed plants can receive a breedable game seed (Automatic template). The 350,364-name catalog includes 335,853 image-indexed names and 14,511 manual lookup names. Crosses are generated lazily for any two mature plants, including two separate individuals of the same species. The full pair key stores exact canonical taxon names, not a lossy template index or hash; legacy template families remain compatible with older saves. The journal counts discovered worldwide G1 pairs separately from the original 480 template forms. These are fictional hybrids, not biological predictions. The full worldwide model and index are not included in this source archive.

The bottom Scan camera button opens the existing Discover panel and requests the rear camera/file chooser where supported; users can also select a photo. No new camera permission is requested until the user taps it.


## Land-only market
The five tabs are Garden, Breed, Lines, Discover and Market. The market offers one live custom quantity slider for all remaining plots, with 1, 5, 10 and 100 quick-select buttons beneath it (1,000 maximum total). Pricing follows five-plot bands, preserving the old five-plot price when starting from a multiple of five. Direct harvested-produce sales are now in the Garden panel so players can still earn expansion coins. The original design, goals and multiplayer backend data are retained for existing save compatibility, but those screens are no longer exposed.


Hybrid appearance blends inherited dimensions and pigmentation. New hybrid genomes retain both immediate parents' visual forms and palettes; the dominant genes shape the main body while secondary leaf, petal and fruit traits and parental colors appear in the model. The plant detail screen lists the inherited features. Unknown species use an editable neutral template rather than a random body type. The breeding simulation is fictional, not a prediction of actual cross compatibility.


## Live scanner (2.9)
The camera icon opens a rear-facing video stream, with no Discover tab or image upload. Frames are processed one at a time with no inference queue. The seven ranks require scored candidate agreement and consistent frames; rapid subject changes and low-quality frames invalidate stale results. The BioCLIP cosine score is a similarity, not calibrated probability. Thresholds are conservative engineering defaults; photo-based field validation is still required. The plant-only model cannot independently prove that an arbitrary scene contains a plant. Mock/manual outputs cannot award seeds.

Family classification data: GBIF Secretariat, GBIF Backbone Taxonomy (DOI https://doi.org/10.48580/d477p; CC BY 4.0 https://creativecommons.org/licenses/by/4.0/), dataset `d7dddbf4-2cf0-4f39-9b2a-bb099caae36c`, accepted FAMILY records for kingdom Plantae, queried 2026-12-29 through https://api.gbif.org/v1/species/search . `taxonomy.json` maps the 1,041 nonblank catalog families to their actual classification. `taxonomy-genus-fallback.json` maps only unambiguous genera derived from the supplied catalog. Missing placement remains unfilled. Real plant details contain the model's taxon/common name and classification, without invented biological facts.

To rebuild the native live-camera shell, use the authorized 2.8 APK and Apktool 2.9+:
`python3 android/live-camera-patch.py --base /path/to/Pollen-2.8-Plantifier.apk --apktool /path/to/apktool.jar --out unsigned-scanner.apk`
Then sign with the existing 2.8 test signing key (or a new key, with reinstall/data migration). The full workflow is `BASE_APK=/path/to/Pollen-2.8-Plantifier.apk APKTOOL_JAR=/path/to/apktool.jar APKSIGNER_JAR=/path/to/apksigner.jar SIGNING_KEY=/path/to/signing.p12 SIGNING_PASS_FILE=/path/to/pass bash pack.sh`. The patch restricts WebView video permission to the secure app origin and requests only CAMERA, never microphone. It preserves model assets and handles Android background lifecycle. Native build requires real-device camera and field-model testing.

Browser smoke tests use a synthetic camera and recorded-style recognition fixtures, not field observations. Run `npm test`, `npm run build`, and `CHROMIUM_EXECUTABLE=/path/to/chromium python3 mobile.py`.
