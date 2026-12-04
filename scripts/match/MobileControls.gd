class_name MobileControls
extends Control

## True multitouch virtual controls for Android landscape:
## - Separate finger_id tracking for Move Stick/D-Pad and each action button (R1, L1, ×, △, ○, □)
## - Simultaneous stick + sprint + pass/shoot supported cleanly
## - Slide-outside-radius cancels command instead of firing accidental ghost shots
## - Safe-area cutout insets, customizable scale/opacity, and Right/Left-handed mirroring

signal pause_requested

var stick_vector: Vector2 = Vector2.ZERO
var _stick_finger: int = -1
var _stick_origin: Vector2 = Vector2.ZERO
var _stick_knob_offset: Vector2 = Vector2.ZERO

# button_id -> { "finger": int, "held": bool, "just_pressed": bool, "just_released": bool, "center": Vector2, "radius": float, "label": String, "sub": String, "color": Color }
var _buttons: Dictionary = {}
var _pause_rect: Rect2 = Rect2()
var _stick_center: Vector2 = Vector2.ZERO
var _stick_radius: float = 78.0


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	_init_buttons()
	_layout_controls()
	GameSettings.settings_changed.connect(_layout_controls)


func _init_buttons() -> void:
	var defs := {
		"pass": {"label": "×", "sub": "PASS", "color": Color("#2E78E6")},
		"through": {"label": "△", "sub": "THRU", "color": Color("#28B874")},
		"cross": {"label": "○", "sub": "CROSS", "color": Color("#E03A44")},
		"shoot": {"label": "□", "sub": "SHOT", "color": Color("#D854A8")},
		"sprint": {"label": "R1", "sub": "SPRINT", "color": Color("#E69624")},
		"switch": {"label": "L1", "sub": "1-2/SW", "color": Color("#46B2E0")},
	}
	for k in defs.keys():
		var d: Dictionary = defs[k]
		_buttons[k] = {
			"finger": -1,
			"held": false,
			"just_pressed": false,
			"just_released": false,
			"center": Vector2.ZERO,
			"radius": 38.0,
			"label": d["label"],
			"sub": d["sub"],
			"color": d["color"],
		}


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		_layout_controls()


func _layout_controls() -> void:
	var sz := size
	if sz.x < 100.0 or sz.y < 100.0:
		sz = get_viewport_rect().size
	var safe := DisplayServer.get_display_safe_area()
	var win_sz := DisplayServer.window_get_size()
	var left_pad := 24.0
	var right_pad := 24.0
	var bottom_pad := 24.0
	if win_sz.x > 0 and safe.size.x > 0:
		var sx := sz.x / float(win_sz.x)
		var sy := sz.y / float(win_sz.y)
		left_pad = maxf(24.0, float(safe.position.x) * sx + 14.0)
		right_pad = maxf(24.0, float(win_sz.x - (safe.position.x + safe.size.x)) * sx + 14.0)
		bottom_pad = maxf(22.0, float(win_sz.y - (safe.position.y + safe.size.y)) * sy + 14.0)

	var sc := GameSettings.touch_scale
	_stick_radius = 74.0 * sc
	var btn_r := 36.0 * sc
	var shoulder_r := 31.0 * sc
	var mirrored := GameSettings.touch_handedness == "left"

	var stick_x := (sz.x - right_pad - _stick_radius - 16.0) if mirrored else (left_pad + _stick_radius + 16.0)
	var stick_y := sz.y - bottom_pad - _stick_radius - 18.0
	_stick_center = Vector2(stick_x, stick_y)
	_stick_origin = _stick_center

	var rx := (left_pad + 118.0 * sc) if mirrored else (sz.x - right_pad - 118.0 * sc)
	var ry := sz.y - bottom_pad - 108.0 * sc
	var diamond_d := 64.0 * sc

	_set_btn_geom("pass", Vector2(rx, ry + diamond_d), btn_r)
	_set_btn_geom("through", Vector2(rx, ry - diamond_d), btn_r)
	_set_btn_geom("shoot", Vector2(rx - diamond_d, ry), btn_r)
	_set_btn_geom("cross", Vector2(rx + diamond_d, ry), btn_r)
	_set_btn_geom("sprint", Vector2(rx + (diamond_d * 0.65 if not mirrored else -diamond_d * 0.65), ry - diamond_d * 1.95), shoulder_r)
	_set_btn_geom("switch", Vector2(stick_x, stick_y - _stick_radius - shoulder_r - 22.0 * sc), shoulder_r)

	_pause_rect = Rect2(sz.x * 0.5 - 48.0, 8.0, 96.0, 38.0)
	queue_redraw()


func _set_btn_geom(k: String, c: Vector2, r: float) -> void:
	if _buttons.has(k):
		_buttons[k]["center"] = c
		_buttons[k]["radius"] = r


func _input(event: InputEvent) -> void:
	if not visible:
		return
	if event is InputEventScreenTouch:
		var ev := event as InputEventScreenTouch
		if ev.pressed:
			if _pause_rect.has_point(ev.position):
				pause_requested.emit()
				return
			# Check buttons first
			for k in _buttons.keys():
				var b: Dictionary = _buttons[k]
				var hit_r := float(b["radius"]) * 1.25
				if int(b["finger"]) == -1 and ev.position.distance_to(b["center"] as Vector2) <= hit_r:
					b["finger"] = ev.index
					b["held"] = true
					b["just_pressed"] = true
					queue_redraw()
					return
			# Check stick zone (generous capture circle around stick)
			if _stick_finger == -1 and ev.position.distance_to(_stick_center) <= _stick_radius * 1.95:
				_stick_finger = ev.index
				_stick_origin = _stick_center
				_update_stick_pos(ev.position)
				queue_redraw()
		else:
			if ev.index == _stick_finger:
				_stick_finger = -1
				stick_vector = Vector2.ZERO
				_stick_knob_offset = Vector2.ZERO
				queue_redraw()
				return
			for k in _buttons.keys():
				var b: Dictionary = _buttons[k]
				if int(b["finger"]) == ev.index:
					var inside := ev.position.distance_to(b["center"] as Vector2) <= float(b["radius"]) * 1.48
					b["finger"] = -1
					b["held"] = false
					if inside:
						b["just_released"] = true
					queue_redraw()
					return

	elif event is InputEventScreenDrag:
		var dev := event as InputEventScreenDrag
		if dev.index == _stick_finger:
			_update_stick_pos(dev.position)
			queue_redraw()
		else:
			for k in _buttons.keys():
				var b: Dictionary = _buttons[k]
				if int(b["finger"]) == dev.index:
					var inside := dev.position.distance_to(b["center"] as Vector2) <= float(b["radius"]) * 1.48
					b["held"] = inside
					queue_redraw()
					return


func _update_stick_pos(p: Vector2) -> void:
	var delta := p - _stick_origin
	var dist := delta.length()
	var clamped := delta if dist <= _stick_radius else (delta / dist) * _stick_radius
	_stick_knob_offset = clamped
	var norm := clamped / maxf(_stick_radius, 1.0)
	if GameSettings.stick_type == "dpad" and norm.length() > GameSettings.stick_deadzone:
		# Snap cleanly to 8-way angle
		var ang := snappedf(norm.angle(), PI * 0.25)
		stick_vector = Vector2(cos(ang), sin(ang))
	else:
		stick_vector = norm


func is_held(k: String) -> bool:
	return bool(_buttons.get(k, {}).get("held", false))


func consume_just_pressed(k: String) -> bool:
	if _buttons.has(k) and bool(_buttons[k]["just_pressed"]):
		_buttons[k]["just_pressed"] = false
		return true
	return false


func consume_just_released(k: String) -> bool:
	if _buttons.has(k) and bool(_buttons[k]["just_released"]):
		_buttons[k]["just_released"] = false
		return true
	return false


func _draw() -> void:
	var alpha := clampf(GameSettings.touch_opacity, 0.2, 1.0)
	# Stick ring & knob (or 8-way D-pad cross)
	var ring_col := Color(0.9, 0.95, 1.0, alpha * 0.42)
	var bg_col := Color(0.08, 0.12, 0.20, alpha * 0.42)
	draw_circle(_stick_center, _stick_radius, bg_col)
	draw_arc(_stick_center, _stick_radius, 0.0, TAU, 32, ring_col, 3.0)
	if GameSettings.stick_type == "dpad":
		for a in [0.0, PI * 0.5, PI, PI * 1.5]:
			draw_line(_stick_center, _stick_center + Vector2(cos(a), sin(a)) * (_stick_radius * 0.78), ring_col, 4.0)
	var knob_pos := _stick_center + _stick_knob_offset
	draw_circle(knob_pos, _stick_radius * 0.36, Color(0.24, 0.88, 0.95, alpha * 0.72))
	draw_arc(knob_pos, _stick_radius * 0.36, 0.0, TAU, 24, Color(1, 1, 1, alpha * 0.85), 2.5)

	var font := GameSettings.shared_theme.default_font if GameSettings.shared_theme != null else ThemeDB.fallback_font
	for k in _buttons.keys():
		var b: Dictionary = _buttons[k]
		var c: Vector2 = b["center"]
		var r: float = float(b["radius"])
		var col: Color = b["color"]
		var pressed := bool(b["held"])
		var fill_a := alpha * (0.86 if pressed else 0.48)
		draw_circle(c, r, Color(col.r, col.g, col.b, fill_a))
		draw_arc(c, r, 0.0, TAU, 24, Color(1, 1, 1, alpha * (0.95 if pressed else 0.72)), 2.5)
		if font != null:
			var lbl: String = str(b["label"])
			var fs := int(20 * GameSettings.touch_scale)
			var ts := font.get_string_size(lbl, HORIZONTAL_ALIGNMENT_CENTER, -1, fs)
			draw_string(font, c - Vector2(ts.x * 0.5, -ts.y * 0.25), lbl, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color(1, 1, 1, alpha))

	# Pause pill
	draw_rect(_pause_rect, Color(0.08, 0.12, 0.22, alpha * 0.7), true)
	draw_rect(_pause_rect, Color(0.85, 0.9, 1.0, alpha * 0.75), false, 1.5)
	if font != null:
		draw_string(font, _pause_rect.position + Vector2(24, 25), "II", HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Color(1, 1, 1, alpha))
