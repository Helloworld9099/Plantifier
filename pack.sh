#!/usr/bin/env bash
set -euo pipefail
base="${BASE_APK:-Pollen-2.7-Discovery.apk}"
out="${APK_OUT:-Pollen-2.8-Plantifier.apk}"
key="${SIGNING_KEY:-signing.p12}"
pass="${SIGNING_PASS_FILE:-.pass}"
if [[ -n "${APKSIGNER_JAR:-}" ]]; then
  signer=(java -jar "$APKSIGNER_JAR")
elif command -v apksigner >/dev/null; then
  signer=(apksigner)
else
  signer=(android-15/apksigner)
fi
npm run build
python3 pack.py --base "$base" --output unsigned.apk
if [[ ! -f "$key" ]]; then
  umask 077
  openssl rand -hex 24 > "$pass"
  keytool -genkeypair -storetype PKCS12 -keystore "$key" -storepass:file "$pass" -alias pollen -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Pollen Android test"
fi
"${signer[@]}" sign --ks "$key" --ks-pass "file:$pass" --out "$out" unsigned.apk
"${signer[@]}" verify --verbose "$out"
