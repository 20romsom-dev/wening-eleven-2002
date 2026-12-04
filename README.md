# Touchline ’98 | خط التماس 98

Original 1998-era 3D 11v11 retro football game for **Android (Landscape)** built from scratch in **Godot 4.3-stable** (`GL Compatibility` renderer, typed GDScript). Modeled behaviorally and visually on classic 1998 PlayStation football pacing while using **100% original code, procedural 3D low-poly geometry, procedural 64–256px textures, original UI chrome, synthesized SFX/crowd/music, and pre-baked offline Japanese & Egyptian Arabic commentary**.

---

## Key Features
- **100% Offline from First Launch**: Zero network calls, zero ads, zero accounts, zero storage permissions (`READ_EXTERNAL_STORAGE` / `INTERNET` not requested).
- **1998 Gameplay Feel**: 60 Hz fixed physics simulation decoupled from 60 FPS / 30 FPS display modes, discrete-touch dribbling, weighted turn inertia, 120 ms input buffer for 1-touch passes, 4-substep swept ball collision against posts/crossbar/net, whole-ball line detection, pass-moment offside + active interference, body-before-ball fouls, advantage, Yellow / 2nd-Yellow-Red / Direct Red ejection (actual 10v11), and realistic Goalkeeper arc/reaction/parry/catch/rush logic.
- **Retro Presentation + Sharp HUD**: Toggleable **Retro 4:3** (`480×360` 3D `SubViewport` with optional PS1 Bayer 4×4 dither) or **Wide** unstretched viewports while rendering crisp native-resolution HUD, translucent green radar, nameplates, bio/card cutscenes, and corner celebrations.
- **Trilingual UI & Offline Dual Commentary**: Full **Arabic (RTL)**, **English**, and **Japanese** interface with bundled `NotoSans`, `NotoSansArabic`, and `IPAGothic` fonts; pre-baked offline **Japanese** and **Egyptian Arabic** commentary reading exact `MatchEvent.actor_id` with priority interruption and shirt-number/team fallback for edited players.
- **Complete Playable Modes**: Exhibition (`1P vs CPU`, `1P vs 2P Local`, `CPU vs CPU`), 16-Team League (save/load), 16-Team World Cup (4 groups + knockout + ET/PK + save/load), 6 Training Drills (with Reset button), Pre/In-match Tactics & Substitutions (`4-4-2`, `4-3-3`, `3-5-2`, `4-2-3-1`), Edit Mode & Authorized Asset Pack Importer, Settings, and 8-Scenario Verification Lab.
- **18 Original Teams × 23 Players & 4 Stadiums**: 16 national fictional squads + 2 All-Star squads (`414` players total), distinct tactical styles, verified home/away/GK kit-clash avoidance, and 4 stadiums including wet-turf rain physics.

---

## Pinned Build Toolchain Versions
- **Godot Engine**: `4.3.stable.official` (Linux x86_64 editor/CLI + matching `4.3.stable` Android export templates)
- **OpenJDK**: `17.0.21` (`/usr/lib/jvm/java-17-openjdk-amd64`)
- **Android SDK Platform / Build-Tools**: `android-34` / `build-tools 34.0.0` (`export_presets.cfg` configures `version/min_sdk=24` / Android 7.0 and `version/target_sdk=34`, verified via ADB on Android 7.0 API 24; note Godot 4.3's prebuilt non-Gradle debug template reports `sdkVersion:'21'` / `targetSdkVersion:'34'` via `aapt dump badging`)
- **Android NDK**: `23.2.8568313`
- **Asset Generation Dependencies** (build-time only): `python3` (`Pillow`, `NumPy`), `espeak-ng`, `ffmpeg` (`libvorbis`, `libx264`)

---

## Reproducible CLI Build, Test & Export

### 1. Regenerate Clean-Room Textures, Squads, SFX & Offline Commentary
```bash
/usr/bin/python3 tools/generate_assets.py
```

### 2. Run Headless Unit, Rules, Commentary & Profiling Tests
```bash
godot --headless --path . -s res://tests/test_headless_suite.gd
```

### 3. Run Visual Scenario Verification & Capture Gameplay Screenshots/MP4
```bash
xvfb-run -a -s "-screen 0 1280x720x24" godot --rendering-driver opengl3 --path . -s res://tests/capture_visual_proofs.gd
```

### 4. Build & Verify Android Debug APK
```bash
./tools/build_apk.sh
```
Outputs `Touchline98-android.apk` (`arm64-v8a` + `x86_64`), checks `apksigner` certificate and `aapt dump permissions`, and prints exact file size and SHA-256 checksum.

### 5. Signing a Production Release APK (No Secrets in Git)
Provide your release keystore via environment variables outside the repository:
```bash
export TOUCHLINE_RELEASE_KEYSTORE="/secure/path/touchline-release.jks"
export TOUCHLINE_RELEASE_KEY_ALIAS="touchline_release"
export TOUCHLINE_RELEASE_PASS="<keystore_password>"
export TOUCHLINE_RELEASE_KEY_PASS="<key_password>"
./tools/build_apk.sh
```

### 6. Install & Test Offline via ADB
```bash
adb install -r Touchline98-android.apk
adb shell am start -n com.touchline98.retro/com.godot.game.GodotApp
adb shell logcat -d -s godot:* Godot:* AndroidRuntime:E
```

---

## Documentation Index
- [REFERENCE_NOTES.md](REFERENCE_NOTES.md) — 6-screenshot technical breakdown, *France ’98* vs *Final Ver.* comparison, measured vs tunable constants
- [CONTROLS.md](CONTROLS.md) — Touch multitouch, Bluetooth/USB gamepad, keyboard test map, and assist/switch settings
- [ASSET_LICENSES.md](ASSET_LICENSES.md) — Clean-room asset provenance, font licenses, and authorized pack importer spec
- [TEST_REPORT.md](TEST_REPORT.md) — Headless test matrix, profiling numbers, APK inspection, and Android ADB test results
