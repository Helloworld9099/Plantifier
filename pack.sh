#!/usr/bin/env bash
set -euo pipefail
base="${BASE_APK:-Pollen-3.0-Genomes.apk}"
out="${APK_OUT:-Pollen-3.1-Autosave.apk}"
key="${SIGNING_KEY:-signing.p12}"
pass="${SIGNING_PASS_FILE:-.pass}"
[[ -f "$key" && -f "$pass" ]] || { echo "Supply the existing signing key and password file to update the same app." >&2; exit 1; }
if [[ -n "${APKSIGNER_JAR:-}" ]]; then signer=(java -jar "$APKSIGNER_JAR")
elif command -v apksigner >/dev/null; then signer=(apksigner)
else signer=(android-15/apksigner); fi
apktool="${APKTOOL_JAR:-apktool.jar}"
npm run build
python3 android/autosave-patch.py --base "$base" --apktool "$apktool" --dex autosave.dex
python3 pack.py --base "$base" --output unsigned-autosave.apk --old-package io.pollen.grove5 --package io.pollen.grove5 --old-label Bloom5 --label Bloom5 --old-version 3.0 --version 3.1 --version-code 31 --dex autosave.dex
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --out "$out" unsigned-autosave.apk
"${signer[@]}" verify --verbose "$out"
