# Pollen 2.7 Discovery
Use Node 22+, npm ci, npm test and npm run build. Open dist/index.html for a local game. For the UI smoke test install Python Playwright and set the Chromium executable path in mobile.py.
This repository contains the game source and an Android repackaging script. To recreate the updated Android test build, supply the authorized Pollen-2.7-Discovery.apk as the native shell and model source. On Linux with Node 22+, Java, Python 3, openssl and Android apksigner, run `BASE_APK=/path/to/Pollen-2.7-Discovery.apk bash pack.sh`. Alternatively set APKSIGNER_JAR to a local apksigner JAR. Signing files may be specified through SIGNING_KEY and SIGNING_PASS_FILE and must remain private. This 2.8 test build uses the new io.pollen.grove5 package ID to install alongside the 2.7 build when the previous signing key is unavailable. Use Export local save and Import to move existing garden progress.
No model weights, native Java sources, private signing files or hosted backend are included. For the optional server use the worldwide 2.2 package for large data files. The Android build runs local games.
The journal only indexes completed crosses. It counts named forms separately from individual genomes. Distinct combinations of traits can share a journal entry. The family tree preserves the actual parents. No demo or predicted routes are displayed.


## Worldwide G1 hybrid identities
All identified or catalog-confirmed plants can receive a breedable game seed (Automatic template). The 350,364-name catalog includes 335,853 image-indexed names and 14,511 manual lookup names. Crosses are generated lazily for any two mature plants, including two separate individuals of the same species. The full pair key stores exact canonical taxon names, not a lossy template index or hash; legacy template families remain compatible with older saves. The journal counts discovered worldwide G1 pairs separately from the original 480 template forms. These are fictional hybrids, not biological predictions. The full worldwide model and index are not included in this source archive.

The bottom Scan camera button opens the existing Discover panel and requests the rear camera/file chooser where supported; users can also select a photo. No new camera permission is requested until the user taps it.


## Land-only market
The five tabs are Garden, Breed, Lines, Discover and Market. The market offers one live custom quantity slider for all remaining plots, with 1, 5, 10 and 100 quick-select buttons beneath it (1,000 maximum total). Pricing follows five-plot bands, preserving the old five-plot price when starting from a multiple of five. Direct harvested-produce sales are now in the Garden panel so players can still earn expansion coins. The original design, goals and multiplayer backend data are retained for existing save compatibility, but those screens are no longer exposed.


Hybrid appearance blends inherited dimensions and pigmentation. New hybrid genomes retain both immediate parents' visual forms and palettes; the dominant genes shape the main body while secondary leaf, petal and fruit traits and parental colors appear in the model. The plant detail screen lists the inherited features. Unknown species use an editable neutral template rather than a random body type. The breeding simulation is fictional, not a prediction of actual cross compatibility.
