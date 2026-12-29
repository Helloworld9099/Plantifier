#!/usr/bin/env bash
set -euo pipefail
base="${BASE_APK:-Plantifier-3.3-Test.apk}"
out="${APK_OUT:-Plantifier-3.4.apk}"
key="${SIGNING_KEY:-signing.p12}"
pass="${SIGNING_PASS_FILE:-.pass}"
package="${APP_PACKAGE:-io.pollen.grove6}"
label="${OLD_LABEL:-Test33}"
[[ -f "$key" && -f "$pass" ]] || { echo "Existing test signing key required to preserve the garden." >&2; exit 1; }
if [[ -n "${APKSIGNER_JAR:-}" ]]; then signer=(java -jar "$APKSIGNER_JAR")
elif command -v apksigner >/dev/null; then signer=(apksigner)
else signer=(android-15/apksigner); fi
expected="$("${signer[@]}" verify --print-certs "$base" | grep 'certificate SHA-256 digest:' | sort)"
[[ -n "$expected" ]] || exit 1
npm run build
python3 pack.py --base "$base" --output unsigned-3.4.apk --old-package "$package" --package "$package" --old-label "$label" --label "$label" --old-version 3.3 --version 3.4 --version-code 34 --responsive-brand
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --out "$out" unsigned-3.4.apk
"${signer[@]}" verify --verbose "$out"
actual="$("${signer[@]}" verify --print-certs "$out" | grep 'certificate SHA-256 digest:' | sort)"
[[ "$actual" == "$expected" ]] || { echo "Signing certificate mismatch; do not install." >&2; exit 1; }
