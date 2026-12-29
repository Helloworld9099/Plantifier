# Pollen 2.7 Discovery
Use Node 22+, npm ci, npm test and npm run build. Open dist/index.html for a local game. For the UI smoke test install Python Playwright and set the Chromium executable path in mobile.py.
This archive contains game source and the Android repackaging script. To recreate the Android test build, place the original Pollen-2.3-Android.apk alongside pack.py as the native shell and model source. Place Android build tools 35.0.1 in android-15/ and run bash pack.sh on Linux with a JDK, Python 3, openssl and writable /mnt/data. This generates a separate signing key. Keep signing.p12 and .pass private. Builds signed with a new key cannot update existing installs.
No model weights, native Java sources, private signing files or hosted backend are included. For the optional server use the worldwide 2.2 package for large data files. The Android build runs local games.
The journal only indexes completed crosses. It counts named forms separately from individual genomes. Distinct combinations of traits can share a journal entry. The family tree preserves the actual parents. No demo or predicted routes are displayed.


## Worldwide G1 hybrid identities
All identified or catalog-confirmed plants can receive a breedable game seed (Automatic template). The 350,364-name catalog includes 335,853 image-indexed names and 14,511 manual lookup names. Crosses are generated lazily for any two mature plants, including two separate individuals of the same species. The full pair key stores exact canonical taxon names, not a lossy template index or hash; legacy template families remain compatible with older saves. The journal counts discovered worldwide G1 pairs separately from the original 480 template forms. These are fictional hybrids, not biological predictions. The full worldwide model and index are not included in this source archive.

The bottom Scan camera button opens the existing Discover panel and requests the rear camera/file chooser where supported; users can also select a photo. No new camera permission is requested until the user taps it.
