#!/usr/bin/env bash
set -euo pipefail
base="${BASE_APK:-Pollen-2.8-Plantifier.apk}"
out="${APK_OUT:-Pollen-2.9-LiveScanner.apk}"
key="${SIGNING_KEY:-signing.p12}"
pass="${SIGNING_PASS_FILE:-.pass}"
apktool="${APKTOOL_JAR:-apktool.jar}"
[[ -f "$key" && -f "$pass" ]] || { echo "Supply the existing 2.8 signing key and password file to update the same app." >&2; exit 1; }
if [[ -n "${APKSIGNER_JAR:-}" ]]; then
  signer=(java -jar "$APKSIGNER_JAR")
elif command -v apksigner >/dev/null; then
  signer=(apksigner)
else
  signer=(android-15/apksigner)
fi
npm run build
python3 android/live-camera-patch.py --base "$base" --apktool "$apktool" --out unsigned-scanner.apk
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --out "$out" unsigned-scanner.apk
"${signer[@]}" verify --verbose "$out"
