# Plantifier 3.6 — Full fog-of-war coverage

- Keep identical tile-sized puffy 3D clouds, adding an opaque, softly curved cloud base that fills every tile to its four borders. The bases meet edge-to-edge instead of showing green corners.
- The software fallback uses the same full-tile surface at far zoom.
- The fog test now also checks actual upward occlusion with 121 rays across the geometry, including near each corner.

# Plantifier 3.5 — Uniform fog tiles

- The entire unowned world uses identical one-tile cloud clusters aligned to the purchased plots, including partial rows, and distant fog is no longer enlarged.
- Camera-visible fog chunks are allocated and released as the view moves. The software renderer culls offscreen fog instances and uses a same-cell representation for tiny distant tiles.
- All 30 unit checks, including exact per-cell footprint, scale, grid alignment and owned-cell exclusion, pass.

# Plantifier 3.4 — Responsive world and interactive genetics

- Full touch orbit (yaw and pitch), two-finger pan/pinch, pointer picking, center zoom, keyboard access, and a continuous cloud-covered unowned map with visible plot surfaces. Stable camera state across plant selection and both screen orientations; no static zoom buttons.
- Simplified garden controls: Harvest, Sell with pixel coin price, and Genetics. Harvest inventory still sells produce without clogging the plot card. Full maturity is marked Mature. Right card is a concise stat and trait summary.
- Genetics uses the actual existing procedural plant geometry, separated by organ. Flower highlighted by default, other parts shaded; tap or choose organ tabs to see actual game alleles, traits and modules. No fabricated biological claims; no-WebGL devices have a labeled data fallback.
- Responsive portrait and landscape. App name Plantifier, device orientation no longer forced. Market removes redundant ownership and custom-amount copy; allows 999 additional plots at the initial 10 plots while preserving bounded saves (1009 total).
- Validate with `npm test`, `npm run build`, `plantifier-34-test.py`, `landscape-test.py`, `mobile.py`, `autosave-test.py`, `sale-motion-test.py`, and `scanner-auto-test.py`.
- Android update of signed Test33 3.3: `BASE_APK=/path/to/Plantifier-3.3-Test.apk SIGNING_KEY=/path/to/existing-test.p12 SIGNING_PASS_FILE=/path/to/password APKSIGNER_JAR=/path/to/apksigner.jar bash pack-3.4.sh`. Do not change package ID or signer. Native label/orientation patch preserves components, DEX, model assets, and save storage. Browser checks are not physical-phone verification.

---

# Plantifier / Pollen 3.3 — Landscape, automatic scanner and sale feedback
- Garden is one map with land beneath cloud banks, centered zoom, tap-to-select, left contextual actions and right growth/stat/gene details. Double-tap a mature harvestable bed uses the same guarded save transaction as the Harvest button. Active breeding parents remain locked.
- Zoom controls removed; pinch/wheel and keyboard zoom remain centered in both renderers. A committed whole-plant sale plays a cream smoke puff at its actual projected bed, then a short arc of pixel coins into the HUD. Reduced motion uses a static message instead.
- Android requests sensorLandscape in the original MainActivity manifest. The package, existing native DEX, WebView origin and save schema are unchanged.
- Settings use a short grouped-list design with advanced developer tools disclosed separately, following [Android settings organization](https://developer.android.com/develop/ui/views/components/settings/organize-your-settings) and [Material list guidelines](https://m3.material.io/components/lists/guidelines).
- Scanner omits the center frame and verbose status; the model-driven guidance remains. The same stable species confidence gate automatically captures the verified frame, stops the camera, and opens review. Users still explicitly confirm before receiving a seed.
- Build: `npm ci`, `npm test`, `npm run build`. Test `landscape-test.py`, `mobile.py`, `autosave-test.py`, `scanner-auto-test.py`, and `sale-motion-test.py` with Chromium.
- APK: `BASE_APK=/path/to/Pollen-3.2-Garden.apk SIGNING_KEY=/path/to/existing.p12 SIGNING_PASS_FILE=/path/to/password APKSIGNER_JAR=/path/to/apksigner.jar bash pack-3.3.sh`. The script checks the original signing certificate and refuses an incompatible signed output. Never uninstall the previous version. A physical Android device is still necessary to verify native orientation, camera and save migration.

---

# Plantifier / Pollen 3.2 — Garden interface

Android 3.2 retains the package ID, existing signing certificate, schema-3 atomic saves, offline clock, garden and genome data. The camera action is now centered in the fixed bottom navigation. The Android 35+ native activity applies status/navigation/cutout insets to the actual content container, not the WebView itself. Older Android releases retain their normal decor-fitting behavior.

On launch the native bridge calls the existing SHA-256-verified worldwide model downloader on its worker thread, without requesting camera permission. The catalogue and index are already packaged in the APK; only the worldwide inference weights (~307 MB) need an initial network transfer. The model is cached and later scanner inference is offline. If the initial download fails, reopen with internet or reconnect; model status is in Settings. Garden saves and growth do not depend on the network.

The numbered plot strip, conditions panel, seed-box summary and interaction footer are gone. Select beds in the 3D garden directly; the fullscreen breeding picker highlights eligible mature parents, preserves self-crosses and shows the actual Punnett preview only after selection. Active parents cannot be sold or harvested. The Plant-o-pedia includes separately searchable hybrid and observed indexes, newest first; legacy hybrids without recorded discovery timestamps fall back to their individual ID order. Garden harvest sales remain accessible in a compact disclosure only when there is produce to sell. The Market quantity presets animate the actual range input and purchase price, and purchasing is disabled during the short animation.

Rebuild using the signed 3.1 APK, existing signing key, apktool, apksigner, Python and Node:

```sh
BASE_APK=/path/to/Pollen-3.1-Autosave.apk \
APK_OUT=/path/to/Pollen-3.2-Garden.apk \
APKTOOL_JAR=/path/to/apktool.jar \
APKSIGNER_JAR=/path/to/apksigner.jar \
SIGNING_KEY=/path/to/signing.p12 \
SIGNING_PASS_FILE=/path/to/pass bash pack.sh
```

Tests: `npm test`, `npm run build`, `CHROMIUM_EXECUTABLE=/path/to/chromium python3 mobile.py`, and `python3 autosave-test.py` with the same executable. Browser tests use synthetic camera frames and a native-storage fixture; actual Android camera, system-bar positioning and external model CDN download still need an on-device check.

---

# Plantifier / Pollen 3.1 — Local autosave

3.1 is a focused persistence update to 3.0. Android saves the complete schema-3 garden to an app-private AtomicFile (`garden-autosave.json`). The JavaScript bridge synchronously writes UTF-8, fsyncs, atomically replaces the file, and verifies the committed bytes before acknowledging success. Existing IndexedDB data is migrated once on launch; once a native save exists, it is authoritative. A failed or corrupt save is not replaced automatically by an empty or stale garden. Browser-only builds use strict-durability IndexedDB transactions where available.

Actions, scanner confirmations, clock advancement and lifecycle checkpoints are serialized. Inventory, coins, breeding jobs, reserved offspring IDs, growth, observations and timestamp are saved together. The UI acknowledges successful mutations only after the checkpoint completes; write failure rolls back the in-memory garden and blocks new mutations until reopen/explicit restore. Offline progress uses elapsed device time, with the existing one simulated-year cap and a nondecreasing timestamp to avoid replay on clock reversal. No account or connectivity is needed for persistence or growth.

**Rebuild 3.1 Android:** use the authorized 3.0 APK, Java, Python, Node, apktool 2.9+ and apksigner, with the previous signing key. The patch adds only the local bridge methods to the existing DEX; the model, camera code, resource files, package ID and app-private storage remain unchanged.

```sh
BASE_APK=/path/to/Pollen-3.0-Genomes.apk \
APK_OUT=/path/to/Pollen-3.1-Autosave.apk \
APKTOOL_JAR=/path/to/apktool.jar \
APKSIGNER_JAR=/path/to/apksigner.jar \
SIGNING_KEY=/path/to/signing.p12 \
SIGNING_PASS_FILE=/path/to/pass bash pack.sh
```

Run `npm test`, `npm run build` and `CHROMIUM_EXECUTABLE=/path/to/chromium python3 autosave-test.py`. The crash regression uses a browser fixture of the synchronous bridge; native AtomicFile runtime and force-stop behavior require physical Android validation.

---

# Plantifier / Pollen 3.0 — Genome breeding

## Build and test

Node 22+, `npm ci`, `npm test`, `npm run build`. Open dist/index.html in a browser for local gameplay. The camera needs the local recognition server or the native Android bridge. To run the mobile browser regression: install Python Playwright and run `CHROMIUM_EXECUTABLE=/path/to/chromium python3 mobile.py`.

Android package: use the authorized Pollen-2.9-LiveScanner.apk, Python 3, Java and apksigner, with the existing app signing key. The native 2.9 camera shell, offline recognition data, permissions and application ID remain unchanged; versionCode 30 / versionName 3.0 are set by pack.py. Keep signing files private.

```sh
BASE_APK=/path/to/Pollen-2.9-LiveScanner.apk \
APK_OUT=/path/to/Pollen-3.0-Genomes.apk \
APKSIGNER_JAR=/path/to/apksigner.jar \
SIGNING_KEY=/path/to/signing.p12 \
SIGNING_PASS_FILE=/path/to/pass bash pack.sh
```

No model weights or private signing files are included in source. For the optional recognition server use the worldwide package and install-world.mjs. The original 2.9 native patch is preserved under android/ for recovery.

## Genome design
- Every species has an exact canonical taxon key. Every offspring has a reserved individual ID, a stable fictional species ID, immutable version-2 genome, two actual parent IDs, generation and discovery state. Clones retain species/genome identity. An individual's name and cooldown are separate from the genome.
- Diploid shape/structure/pattern/arrangement/texture alleles are inherited one from each parent. The dominance table determines primary expression and Punnett probabilities. Both transmitted organ modules can express independent shapes/colors; quantitative traits are bounded blends with small symmetric drift. Mutation rolls: 2.5% same body, 8% distinct body; dominant effect transmission and a two-effect cap. Effects are glow, crystal, metallic and patterned. Rarity reflects novel combinations and mutation expression, with capped sale multipliers. No generation-based power bonuses.
- The game stores only discovered species, existing plants and the jobs that players start. Any catalog pair is allowed, including self-cross, hybrid × real, and hybrid × hybrid. There is no generation limit or predefined recipe index. The 350,364 names in the supplied image/manual catalogs imply 61,377,641,430 unordered pairs including self-crosses (computed, not materialized).
- Breeding costs 4/8 coins, lasts 4/8 game minutes and parents rest a further 6/12 game minutes. While the job is active, parents cannot be harvested or sold. Seed settlement occurs once at a reserved ID. Seeds are concealed until planted and grown to maturity; players name them and inspect lineage. The original garden clock and offline advancement apply. Propagation costs 2; archived hybrids whose last copy was sold can be recovered for 12 coins. A free sunflower packet prevents economic lockout.
- Modular renderer places leaves, flowers and fruit at actual stem/branch positions, using stable seeded geometry, two inherited organ modules, branching and size parameters. Body/stem combinations include weeping branches, pads, vines, trees, herbs, ferns and grasses. Garden models are width-capped per plot. Parent previews use the same 3D geometry side by side; WebGL-unavailable devices get a static software projection of the same geometry.

## Botanical data versus simulation
The bundled catalog has species names and family metadata, not complete morphology for every species. Real starter/scan models use documented species/genus traits where available, taxonomic visual proxies for other plants and optional image palette/silhouette hints. Missing factual information is explicitly unknown. Game geometry, normalized colors, size, growth, harvest, value, and all hybrid genetics are simulations, not real botanical facts or physical cross-compatibility. See BOTANY.md.

## Saves
Version 2 saves are migrated to garden schema 3 and genome schema 2. Names, seeds, land, currency, plant IDs, actual parents and observations are retained; old crests/fixed recipe collections are retired, so previous hybrid geometry is updated rather than pixel-identical. Old journal entries are preserved as discovered legacy hybrids. Saved jobs, plant cooldowns, currency and seed inventory reside in one IndexedDB transaction. Invalid duplicate seeds, cyclic lineage and invalid jobs are rejected.

## Scanner and market
The 2.9 live scanner, seven confidence-ranked taxonomic stages, capture confirmation and camera lifecycle remain intact. No Discover or upload page. See TAXONOMY.md for GBIF attribution. The local model's similarity values are not calibrated probabilities. The land-only Market keeps the custom quantity slider and 1/5/10/100 shortcuts. The native app still requires physical device testing; browser fixture tests cannot verify phone camera accuracy or native installation.
