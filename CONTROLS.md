# CONTROLS.md — Touchline ’98 | خط التماس 98

Complete control reference for **Android Touch Multitouch**, **Bluetooth / USB Gamepads** (classic PS1-era layout, remappable in Settings), and **Desktop Keyboard** (testing).

---

## 1. Context-Sensitive Action Table

| Button / Label | On Ball (Attacking) | Off Ball (Defending) | Set Pieces / Replay |
|---|---|---|---|
| **Move Stick / 8-Way D-Pad** | Dribble with weighted momentum & turn inertia; aim passes & shots | Sprint / track runs / close down passing lanes | Aim Free Kick / Corner / Penalty / Throw-in |
| **× (`PASS`)** | **Ground Pass** (buffered up to `120 ms` before ball arrives for crisp 1-touch pass) | **Active Press** (closes down ball carrier) | Take short kick / **Skip Replay** |
| **△ (`THRU`)** | **Through Ball** into space ahead of runner's velocity | **Goalkeeper Rush-Out** (hold; clamped to safe defensive radius) | — |
| **○ (`CROSS`)** | **Long Pass / Wing Cross** (shows yellow `X` landing spot in flight; power scales with hold) | **Slide Tackle** (clean if ball hit before body; body-first risks foul & card!) | Lofted corner / long restart |
| **□ (`SHOT`)** | **Charged Shot** (tap = low placement, hold = rising drive; head/volley when airborne) | **Teammate Secondary Press** (hold; drains stamina & pulls support) | Charged FK / PK / **Skip Replay** |
| **R1 (`SPRINT`)** | **Sprint & Knock-Ahead** (wider dribble touch into open space) | **Sprint** | — |
| **L1 (`1-2 / SW`)** | **Modifier**: `L1 + ×` = **One-Two Pass & Run** (passer sprints ahead); `L1 + □` = **Chip Shot** | **Switch Active Player** (prioritizes nearest interceptor / ball line) | Switch taker |
| **II (`PAUSE`)** | Open Pause / Tactics & Substitutions / Restart / Exit | Open Pause / Tactics & Substitutions | Open Pause / **Skip Replay** |

---

## 2. Mobile Multitouch & Accessibility Features

- **True Multitouch (`finger_id` isolation)**: You can steer with the left thumb, hold `R1` Sprint, and charge `□` Shot or press `×` Pass at the exact same time with zero gesture lockouts.
- **Anti-Ghost Slide Cancel**: Sliding your finger off an action button past `1.48 × radius` cancels the command on release instead of firing an accidental shot.
- **Notch & Gesture Bar Safe Area**: Controls automatically inset inside Android display cutouts (`DisplayServer.get_display_safe_area()`).
- **Customization in Settings**:
  - **Touch Scale**: `0.75×` to `1.35×`
  - **Touch Opacity**: `25%` to `100%`
  - **Handedness**: Right-Handed (Stick Left / Buttons Right) or Left-Handed (Mirrored)
  - **Move Pad Mode**: Smooth Analog Stick or 8-Way D-Pad
  - **Stick Deadzone**: `0.06` to `0.34` (default `0.16`)
  - **Input Buffer Window**: `60 ms` to `220 ms` (default `120 ms`)

---

## 3. Pass Assist, Player Switching & Local 2-Player Gamepads

| Setting | Options | Behavior |
|---|---|---|
| **Pass Assist** | `Assisted` / `Semi` / `Manual` | **Assisted** scores teammates inside aim cone by angle, distance, runner velocity, and interception lane safety. **Semi** narrows the assist cone. **Manual** strictly follows raw stick angle & charge power. |
| **Player Switch** | `Auto` / `Semi` / `Manual` | **Semi** (default) keeps manual control in possession and assists off-ball. Auto/Semi **never steals cursor control** while the user is holding a clear directional or action command. |
| **Local 2P Mode** | `1P vs CPU` / `1P vs 2P (Local)` | Assigns `Pad 0` / Touch to **1P Side** (`Home` or `Away`) and `Pad 1` (USB/Bluetooth controller) to the opposing side. |

### Desktop Test Keyboard Mapping
- Move: `W A S D` or Arrow Keys
- `×` Pass / Press: `J`
- `△` Through / GK Rush: `I`
- `○` Cross / Slide Tackle: `L`
- `□` Shot / Mate Press: `K`
- `R1` Sprint: `Shift`
- `L1` Switch / 1-2 Modifier: `Q`
- Pause: `Esc`
