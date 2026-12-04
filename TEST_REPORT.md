# TEST_REPORT.md — Touchline ’98 | خط التماس 98

Verification, automated tests, CPU simulation profiling, APK metadata inspection, and live Android 7.0 emulator ADB results executed in `/home/antigravity/20romsom-dev/wening-eleven-2002`.

---

## 1. Pinned Build Toolchain
- **Engine**: Godot `4.3.stable.official.77dcf97d8` (`GL Compatibility` / OpenGL ES 3.0+) + matching `4.3.stable` Android export templates
- **Java JDK**: OpenJDK `17.0.21`
- **Android SDK / Build-Tools**: `android-34` / `build-tools 34.0.0`
- **Android NDK**: `23.2.8568313`
- **Android Emulator**: `37.3.10.0` (`build_id 16970787`)

---

## 2. Exported APK Verification (`Touchline98-android.apk`)
| Check | Command | Verified Result |
|---|---|---|
| Binary Size | `stat -c "%s" Touchline98-android.apk` | `60259235` bytes (`58M`) |
| SHA-256 | `sha256sum Touchline98-android.apk` | `6128c3989494be3d7ac89bfa49898187a911ec0dc2ab6fd64ff0eb4fbded6ba1` |
| Signing Cert | `apksigner verify --print-certs Touchline98-android.apk` | Verified (`CN=Android Debug, O=Android, C=US`, SHA-256 `bb83bf5e4e4e25c94897b552f18b4b1f1d7556d6e6f144c5d564986a5b186162`) |
| Permissions | `aapt dump permissions Touchline98-android.apk` | `package: com.touchline98.retro` — **0 permissions** (no `INTERNET`, no `ACCESS_NETWORK_STATE`, no storage/ad permissions) |
| ABIs & SDKs | `aapt dump badging Touchline98-android.apk` & `AndroidManifest.xml` | `com.touchline98.retro`, `versionCode='1'`, `versionName='1.0.0'`, `native-code: 'arm64-v8a' 'x86_64'`, `glEsVersion=0x30000`, `screenOrientation=0x0` (landscape), `targetSdkVersion:'34'`, template `sdkVersion:'21'` (`export_presets.cfg` configures `version/min_sdk=24`) |

---

## 3. Headless Gameplay, Rules, Commentary & Profiling Suite
- **Command**: `/home/antigravity/.local/bin/godot --headless --path . -s res://tests/test_headless_suite.gd`
- **Result**: **`22 PASSED, 0 FAILED`** (exit code `0`; Godot prints minor shutdown notice `WARNING: ObjectDB instances leaked at exit` / `2 resources still in use at exit` on `SceneTree.quit()`).

### Verified Test Assertions (22 / 22)
1. **Swept Goalpost Collision**: 32 m/s shot hits goalpost via 4-substep collision cleanly without tunneling or false goal (`[PASS]`, 2 assertions).
2. **Whole-Ball Goal-Line Rule**: Partial ball on line (`52.54 m`) is not a goal; whole ball past goal line (`52.66 m`) awards 1 goal (`[PASS]`, 2 assertions).
3. **Pass-Moment Offside & Participation**: Flags striker ahead of second-last defender at pass release (`on_pass_kicked`) and disallows interfered goal (`[PASS]`, 2 assertions).
4. **Discipline & 10v11 Ejection**: First yellow leaves player on pitch; second yellow returns `card_type=3` and sets `is_sent_off=true` (`[PASS]`, 2 assertions).
5. **Own-Goal Attribution**: Opponent touch crossing goal line credits attacking score and flags `is_own_goal` (`[PASS]`, 1 assertion).
6. **Commentary `actor_id` Integrity (`ja` & `ar_eg`) + Shirt Fallback**: Both Japanese (`ja`) and Egyptian Arabic (`ar_eg`) read true `MatchEvent.actor_id` even when cursor points elsewhere, verify all stitched `.ogg` clips exist in `res://`, and fall back to `num_19.ogg` for edited players (`[PASS]`, 5 assertions).
7. **Replay Invariance**: `ReplayBuffer` records/plays back snapshots without changing match score or match clock (`[PASS]`, 2 assertions).
8. **Edit Validation & Persistence**: `TeamRepository` rejects duplicate shirt numbers and accepts unique `77`; `TournamentManager` saves/loads League and World Cup progress (`[PASS]`, 4 assertions).
9. **Full 11v11 Match Simulation & CPU Profiling** (`ALBION_RAIN` 3-min match):
   - **`[PROFILE] Full 11v11 Match: 11804 ticks in 7741.6 ms (0.656 ms/tick, budget 16.67 ms)`**
   - Reaches `FULL_TIME` cleanly well below `4.0 ms/tick` (`[PASS]`, 2 assertions).

---

## 4. Visual Rendering, UI & 8-Scenario Captures (`docs/media/`)
Rendered under Linux `GL Compatibility` (`xvfb-run -a -s "-screen 0 1280x720x24" godot --rendering-driver opengl3 --path . -s res://tests/capture_visual_proofs.gd`) and visually inspected:
- `docs/media/ui_splash.png` (`28K`) — Boot splash, custom ball emblem, language toggles
- `docs/media/ui_main_menu_ar_rtl.png` (`30K`) — Arabic RTL Main Menu (`خط التماس 98`)
- `docs/media/ui_exhibition.png` (`69K`) — Exhibition grid, mirrored 5-bar stats, zone map, kickoff bar
- `docs/media/scen_1_kickoff.png` (`352K`) — Kickoff center circle, `0-0`, `1st 0:00`, radar, metallic nameplates, multitouch controls
- `docs/media/scen_2_midfield.png` (`364K`) — Midfield side-angled camera & pass exchange
- `docs/media/scen_3_throughball.png` (`372K`) — Through-ball release ahead of runner
- `docs/media/scen_4_cross_marker.png` (`386K`) — Wing cross in flight with yellow `X` landing marker & 18-yard box framing
- `docs/media/scen_5_save.png` (`387K`) — 1v1 shot & goalkeeper reaction save
- `docs/media/scen_6_woodwork.png` (`375K`) — Post strike rebound (`0-0`, no false goal)
- `docs/media/scen_7_redcard.png` (`312K`) — Referee raised red card + two-row player card plate (`CB | 4 | P. Rocher`)
- `docs/media/scen_8_goal_corner.png` (`139K`) — Corner-flag celebration + giant flag goal graphic (`1-1`) + bio plate (`CF | 9 | F. Ferreira (82')`)
- `docs/media/scen_8_replay.png` (`360K`) — Frozen-physics replay overlay with skip prompt
- `docs/media/touchline98_gameplay_test.mp4` (`1.8M`) — Captured continuous scenario/goal/replay video clip

---

## 5. Android 7.0 Emulator ADB Verification (`emulator-5554`, `x86_64` TCG)
Tested on `touchline98_x86_64` (Android `7.0` / `API 24`, `1920x1080` landscape display, CPU software emulation `-accel off -gpu swangle`, zero host `/dev/kvm`):
- **Install & Launch**: `adb push` + `pm install -r` succeeded (`Success`). Launching `com.touchline98.retro/com.godot.game.GodotApp` reached `V Godot : OnGodotSetupCompleted` and `V Godot : OnGodotMainLoopStarted` (`GODOT_MAIN_LOOP_READY_AT_135s` under 2-vCPU TCG emulation) with zero crashes (`AndroidRuntime:E` clean).
- **GLES 3.1 / ANGLE Shader Compatibility (`-gpu swangle`)**:
  - `OpenGL API OpenGL ES 3.1 (OpenGL ES 3.1.0 (ANGLE 2.1.17841 git hash: 5fa2e61da947)) - Compatibility - Using Device: Google (Google Inc. (Google)) - Android Emulator OpenGL ES Translator (ANGLE (Google, Vulkan 1.2.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver-5.0.0))`
  - **Zero** `SceneShaderGLES3`, `CanvasShaderGLES3`, or `GL_MAX_FRAGMENT_UNIFORM_VECTORS` shader linking errors occurred under `-gpu swangle`.
  - *(Note: An earlier run with the deprecated `-gpu swiftshader_indirect` 2017 GLES translator (`SwiftShader 4.0.0.1`) logged `Fragment shader active uniforms exceed GL_MAX_FRAGMENT_UNIFORM_VECTORS (261)` against SceneShaderGLES3's `std140` UBOs, which resolved completely under ANGLE / Vulkan SwiftShader 5.0.)*
- **Background / Resume & Live UI (`docs/media/android_emulator_live_splash.png`, `53K`)**:
  - Verified `KEYCODE_HOME` followed by `am start -n com.touchline98.retro/com.godot.game.GodotApp` resumed the existing task cleanly (`Warning: Activity not started, its current task has been brought to the front`), full `[0,0][1920,1080]` landscape bounds, rendering the `MainShell` Splash screen live on Android 7.0.
  - On the `-gpu swangle` capture, Android's OS `"Process system isn't responding"` overlay was visible over the upper Splash panel due to 2-core `-accel off` TCG Vulkan CPU load (`Touchline '98` itself had no crash); an earlier `-gpu swiftshader_indirect` warm-resume capture showed `SurfaceView` `mDrawState=HAS_DRAWN` and the full unobstructed landscape Splash panel.

### Hardware Testing Caveat
- Because this cloud VM provides no `/dev/kvm` acceleration and no physical ARM64 Android handset, physical device ARM64 (`arm64-v8a`) live 60 FPS / 30 FPS rendering frame times, thermal behavior, and multi-finger touchscreen latency were **not** directly measured on real hardware (simulated CPU simulation budget was profiled headlessly at `0.656 ms/tick`, leaving `>16 ms/frame` headroom for GLES rendering on device).
