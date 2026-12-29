#!/usr/bin/env bash
set -euo pipefail
base="${BASE_APK:-Pollen-3.2-Garden.apk}"
out="${APK_OUT:-Pollen-3.3-Landscape.apk}"
key="${SIGNING_KEY:-signing.p12}"
pass="${SIGNING_PASS_FILE:-.pass}"
[[ -f "$key" && -f "$pass" ]] || { echo "The existing signing key is required to retain installed garden data." >&2; exit 1; }
if [[ -n "${APKSIGNER_JAR:-}" ]]; then signer=(java -jar "$APKSIGNER_JAR")
elif command -v apksigner >/dev/null; then signer=(apksigner)
else signer=(android-15/apksigner); fi
expected="$("${signer[@]}" verify --print-certs "$base" | grep 'certificate SHA-256 digest:' | sort)"
[[ -n "$expected" ]] || { echo "Cannot verify original signing certificate." >&2; exit 1; }
npm run build
python3 pack.py --base "$base" --output unsigned-3.3.apk --old-package io.pollen.grove5 --package io.pollen.grove5 --old-label Bloom5 --label Bloom5 --old-version 3.2 --version 3.3 --version-code 33 --landscape
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --out "$out" unsigned-3.3.apk
"${signer[@]}" verify --verbose "$out"
actual="$("${signer[@]}" verify --print-certs "$out" | grep 'certificate SHA-256 digest:' | sort)"
[[ "$actual" == "$expected" ]] || { echo "Signing certificate mismatch; do not install this output." >&2; exit 1; }
