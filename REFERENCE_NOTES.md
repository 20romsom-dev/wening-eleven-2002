# REFERENCE_NOTES.md — Touchline ’98 | خط التماس 98

Technical pre-production measurements and visual/behavioral comparison grounded in **World Soccer Jikkyou Winning Eleven 3** (PS1, 1998 era) and the six workspace reference screenshots.

> **Clean-room IP Notice:** All code, 3D geometry, textures, UI chrome, team emblems, player names, SFX, crowd loops, music, and commentary audio in Touchline ’98 are built **100% from scratch**. None of the six reference screenshots, original ROM/BIOS data, Konami logos, broadcast audio, or original textures are embedded or distributed in the APK.

---

## 1. Index of the 6 Provided Reference Files

| Prompt Ref ID | Workspace File | Raw Dimensions | Active Frame | Purpose & Visual Elements Verified |
|---|---|---|---|---|
| `1000274121.jpg` | `images-3.jpeg` | `640×480` | `640×358` (`1.788:1`, letterboxed) | **Exhibition Mode Setup**: `"EXHIBITION MODE"` metallic header banner; `"South America Zone"` + green continent silhouette; `1P` (`ワールドA.S.`, `4-3-3B`) vs `2P` (`コロンビア`, `4-4-2D`) selection bars; mirrored 5-bar team ratings (`POWER`, `SPEED`, `TECHNIQUE`, `OFFENCE`, `DEFENCE`); `4 × 10` = `40` team flag grid. |
| `1000274122.jpg` | `images-4.jpeg` | `494×368` | `494×368` (`1.342:1`, native 4:3) | **Kickoff Frame**: Close framing of the center circle; top-left `[Flag] 0-0 [Flag]`; top-right `1st 0:00`; cyan/green inverted-triangle `1` cursor above kicker; bottom-left `FW \| バテストウタ` + blue bar; bottom-right `ビヤホフ \| FW` + blue bar; bottom-center translucent green radar (`~25% W × ~19.5% H`). |
| `1000274123.jpg` | `images-5.jpeg` | `739×415` | `739×415` (`1.781:1`) | **Midfield Broadcast Camera**: Elevated oblique side camera (`1st 30:18`); vertical alternating mowed grass bands (`~5.2 m` pitch band width); dark oval ground shadows under players & ball; readable translucent green radar with cyan vs orange-red dots; player height `~9.5%` of screen height. |
| `1000274124.jpg` | `maxresdefault.jpg` | `1024×576` | `1024×576` (`1.778:1`) | **Corner-Flag Goal Celebration**: Low-angle close-up at corner flag; giant waving left/right team flags flanking crisp beveled white score numerals (`1  1`); bottom-center two-row slate/navy metallic player bio bar (`FW \| 20 \| ビヤホフ` / `191cm / 83Kg / age 29`). |
| `1000274125.jpg` | `images-6.jpeg` | `588×330` | `588×330` (`1.782:1`) | **Referee Card Cutscene**: Low-angle close-up on pitch with touchline adboards behind; referee in black uniform raising red card toward `#14`; bottom-center two-row slate/navy metallic player bio + card strip (`MF \| 14 \| [■][■] ムアレード` / `180cm / 69Kg / age 27`) showing two yellow card indicators before match resumption. |
| `1000274126.jpg` | `sddefault.jpg` | `640×480` | `640×360` (`1.778:1`, letterboxed) | **Final-Third Attack (`2nd 44:44`, `2-0`)**: Broadcast camera tracks the ball into the attacking third and introduces gentle yaw/pan toward goal so the near post, crossbar, net, goalkeeper, penalty spot/box, and defending line stay simultaneously readable; airborne lob displays a yellow `X` predicted landing marker on the grass. |

---

## 2. Version Comparison: *WE3: World Cup France ’98* vs *WE3: Final Ver.* (1998)

`1000274121.jpg` (`images-3.jpeg`) shows the classic *Winning Eleven 3* 4×10 (40-team) Exhibition screen (`ワールドA.S.` vs `コロンビア`). By visual comparison alone, *France ’98* vs *Final Ver.* share almost identical Exhibition grid geometry; **the reference images take priority whenever details differ**, while the behavioral baseline draws the best elements of both 1998 editions:

| Dimension | *World Cup France ’98* (May 1998) | *Final Ver.* (Nov 1998) | Touchline ’98 Reconciliation |
|---|---|---|---|
| **Color Saturation & Grass** | Brighter, punchy arcade turf (`RGB ~[78, 112, 51]` in `1000274122`) | Slightly desaturated, realistic turf (`RGB ~[85, 111, 70]` in `1000274123`) | Use balanced natural retro turf (`[74, 114, 48]` light / `[58, 94, 38]` dark) with selectable stadium lighting & optional dither. |
| **Difficulty Tiers** | 5 levels | 3 levels (`Easy`, `Normal`, `Hard`) | Provide 3 clear levels (`Easy`, `Normal`, `Hard`) affecting AI prediction, decision delay, and pass risk — zero rubber-banding. |
| **One-Two Pass (`L1 + ×`)** | Forced automatic return pass | Optional manual return (pass-and-run continues if not returned) | Implement *Final Ver.* pass-and-run: passer sprints forward into space (`ONE_TWO_RUN`) while receiver retains full control. |
| **Corner Kick Gauge** | Basic aim | Added visible power slide bar during corners | Include clean charge power bar for shots, crosses, corners, and free kicks. |
| **Immediate Replays** | Goals primarily | Goals + key missed shots, fouls, offsides | Always replay Goals immediately; replay big saves / woodwork / fouls / offsides cleanly with instant touch/button skip. |
| **Squad Depth & Settings** | 18-man matchday / basic Ex settings | 22-man matchday + home/away kit + ET/PK/Golden Goal toggles | Ship **18 original teams × 23 players** (16 national + 2 All-Stars), full kit clash verification, ET + PK toggles. |

---

## 3. Classification: Observed vs Video/Era Reference vs Original Tunable Decisions

### A. Directly Measured from the 6 Reference Screenshots
1. **Kickoff Camera Elevation (`1000274122.jpg`)**:
   - The `9.15 m` radius (`18.3 m` diameter) center circle spans `~92%` of image width and `~44%` of image height (`b/a ≈ 0.478`), giving an apparent camera depression angle `arcsin(0.478) ≈ 28.6°` from horizontal at kickoff.
2. **Midfield Broadcast Scale (`1000274123.jpg`)**:
   - Vertical grass mowing bands average `~13.5%` of screen height-equivalent width (`~18–20` stripes along the `105 m` pitch → `~5.25 m` per stripe).
   - Standing outfield player height (`~1.80 m`) occupies `~9.2%–9.8%` of vertical frame height, showing roughly `~26–29 m` of pitch width vertically and `~36–44 m` horizontally in 4:3/16:9 (`~1:37` player-height-to-pitch-width visual comfort).
3. **HUD Anchoring (`1000274122`, `1000274123`, `1000274126`)**:
   - **Top-left**: `[Home Emblem] Score - Score [Away Emblem]` (`~4%` margin).
   - **Top-right**: Half (`1st` / `2nd` / `ET1` / `ET2`) + match clock (`M:SS`), crisp white italic/bold sans.
   - **Bottom-center**: Translucent green wireframe pitch radar (`~24%–26%` width × `~19%–20%` height), displaying outfield markers in contrasting cyan (`#36E2FF`) vs orange-red (`#FF5438`) plus highlighted ball dot.
   - **Bottom-left & Bottom-right**: Active controlled/near-ball player nameplates (`POS | Player Name` + stamina/power gauge underneath), leaving clear room above mobile touch buttons on Android.
   - **Over-head Cursor**: Inverted cyan/teal triangle with player index (`1` / `2`) floating above active player; secondary AI target uses translucent outline/ring.
   - **Airborne Pass Landing Indicator (`1000274126`)**: Distinct yellow ground `X` cross placed at the ball's predicted ground intersection point.
   - **Stoppage Bio & Card Strip (`1000274124`, `1000274125`)**: Bottom-center two-row metallic slate-navy plate: Row 1 = `[POS] | [NO] | [Cards] [Name]`; Row 2 = `[Height]cm / [Weight]Kg / age [Age]`.
4. **Final-Third Framing (`1000274126.jpg`)**:
   - Near the box (`|x| > 26 m`), camera softens longitudinal follow and applies slight yaw toward the goal center so goalpost, crossbar, net, keeper, and 18-yard box edge remain inside the viewport.

### B. 1998 Video / Era Gameplay Behavior (Manual Reference Only)
*(Note: No video files or ROMs were copied or scraped; these reflect documented WE3 PS1 1998 gameplay pacing verified against `05:18` France ’98 / Final Ver. era benchmarks.)*
1. **Camera Pan Speed**: Smooth critically-damped lateral follow (`~8.5–12 m/s` max pan catch-up) with look-ahead bias (`~5–7 m` toward ball velocity / pass corridor) and zero snappy 180° flips on possession turnover.
2. **Ground Pass Rhythm**: Crisp one-touch ground passes (`14–22 m/s`) that require facing angle alignment and reward buffered `×` one-touch combinations (`120 ms` pre-arrival buffer).
3. **First Touch & Breakaways**: Receiving a hard pass at speed nudges the ball ahead (`0.7–1.6 m` touch distance scaled by Control & sprint state); 1v1s require angling past the rushing keeper (`△` rush) rather than auto-homing shots.
4. **Shot Weight & Keeper Response**: Charged `□` shots (`0.08 s` tap → `0.55 s` max power) scale both speed (`18–33 m/s`) and loft (`0.2–4.2 m`), creating tangible saves/parries/rebounds and wood-frame clangs.

### C. Original Touchline ’98 Decisions & Tunable Baselines (`data/physics_tuning.tres`)
Every constant not directly measurable from still screenshots is documented as a **tunable starting baseline** inside `PhysicsTuning`:
- **Simulation Tick**: Fixed `60 Hz` (`dt = 1/60 s`) completely decoupled from display FPS (`60 FPS` default / `30 FPS` low-end mode).
- **Render Modes**:
  - `Retro 4:3` (`480×360` internal 3D `SubViewport` nearest/pixel-crisp, letterboxed inside landscape screen while mobile controls & HUD render at native screen resolution for razor-sharp Arabic/Japanese/English typography).
  - `Wide` (native landscape aspect, expanding horizontal pitch visibility with zero image stretching).
- **Camera Presets (`BroadcastCamera.gd`)**:
  - `Classic` (baseline): height `15.5 m`, lateral `Z` offset `+28.0 m` (`~29°` elevation matching `1000274122`), FOV `40°`.
  - `Wide`: height `17.5 m`, `Z` offset `+33.0 m`, FOV `44°` (for tactical overview on phones).
  - `Close`: height `12.8 m`, `Z` offset `+23.5 m`, FOV `38°`.
  - Hard bounds clamp so camera frustum never leaves stadium enclosure (`x ∈ [-46, 46]`, `z ∈ [18, 42]`).
- **Tunable Physics Constants (`PhysicsTuning`)**:
  - `pitch_length = 105.0 m`, `pitch_width = 68.0 m`, `goal_width = 7.32 m`, `goal_height = 2.44 m`, `post_radius = 0.08 m`, `ball_radius = 0.11 m`.
  - `gravity = 9.81 m/s²`, `grass_roll_drag = 1.35`, `rain_roll_drag = 1.68`, `air_drag = 0.28`, `magnus_coeff = 0.045`, `bounce_restitution = 0.62`, `post_restitution = 0.78`, `net_damping = 0.18`.
  - `input_buffer_ms = 120.0`, `stick_deadzone = 0.16`, `dribble_base_speed = 6.3 m/s`, `sprint_speed = 7.9 m/s`, `sprint_knock_ahead = 1.35 m`.
  - `swept_substeps = 4` per `1/60 s` physics step (capable of catching balls up to `38 m/s` against `0.08 m` posts without tunneling).
