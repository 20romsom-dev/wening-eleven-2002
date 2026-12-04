#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GODOT="${GODOT_BIN:-/home/antigravity/.local/bin/godot}"
APKSIGNER="/opt/android-sdk/build-tools/34.0.0/apksigner"
AAPT="/opt/android-sdk/build-tools/34.0.0/aapt"
OUT_APK="$ROOT/Touchline98-android.apk"

cd "$ROOT"

echo "[1/4] Importing Godot project resources..."
xvfb-run -a -s "-screen 0 1280x720x24" "$GODOT" --headless --path "$ROOT" --import --quit >/tmp/godot_import.log 2>&1 || true

echo "[2/4] Exporting Android Debug APK -> $OUT_APK"
rm -f "$OUT_APK"
"$GODOT" --headless --path "$ROOT" --export-debug "Android" "$OUT_APK"

if [ ! -f "$OUT_APK" ]; then
  echo "ERROR: APK was not generated at $OUT_APK"
  exit 1
fi

if [ -n "${TOUCHLINE_RELEASE_KEYSTORE:-}" ] && [ -f "${TOUCHLINE_RELEASE_KEYSTORE}" ]; then
  REL_APK="$ROOT/Touchline98-android-release.apk"
  UNSIGNED="$ROOT/Touchline98-android-unsigned.apk"
  echo "[2b/4] Exporting signed Release APK -> $REL_APK"
  "$GODOT" --headless --path "$ROOT" --export-release "Android" "$UNSIGNED"
  "$APKSIGNER" sign \
    --ks "$TOUCHLINE_RELEASE_KEYSTORE" \
    --ks-key-alias "${TOUCHLINE_RELEASE_KEY_ALIAS:-release}" \
    --ks-pass "env:TOUCHLINE_RELEASE_PASS" \
    --key-pass "env:TOUCHLINE_RELEASE_KEY_PASS" \
    --out "$REL_APK" "$UNSIGNED"
  rm -f "$UNSIGNED"
  "$APKSIGNER" verify -v "$REL_APK"
  sha256sum "$REL_APK"
fi

echo "[3/4] Verifying APK signature & permissions..."
"$APKSIGNER" verify --print-certs "$OUT_APK"
"$AAPT" dump permissions "$OUT_APK"

echo "[4/4] Package metadata & SHA-256:"
ls -lh "$OUT_APK"
stat -c "Bytes: %s" "$OUT_APK"
sha256sum "$OUT_APK"
