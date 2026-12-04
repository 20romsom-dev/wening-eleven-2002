extends Node

## Global persistent configuration, trilingual localization (AR RTL / EN / JA),
## font-fallback theme builder, display/FPS caps, and audio/control tuning.

signal settings_changed

const SAVE_PATH := "user://settings.cfg"

var ui_language: String = "en" # "ar", "en", "ja"
var commentary_language: String = "ja" # "ja", "ar_eg", "off"

var vol_master: float = 0.90
var vol_commentary: float = 0.95
var vol_crowd: float = 0.72
var vol_sfx: float = 0.85
var vol_music: float = 0.65

var aspect_mode: String = "4_3" # "4_3" or "wide"
var fps_cap: int = 60 # 60 or 30
var ps1_dither: bool = true
var reduce_flash: bool = false
var camera_shake: bool = true
var camera_preset: String = "classic" # "classic", "wide", "close"

var pass_assist: String = "assisted" # "assisted", "semi", "manual"
var switch_mode: String = "semi" # "auto", "semi", "manual"
var touch_scale: float = 1.0
var touch_opacity: float = 0.72
var touch_handedness: String = "right" # "right", "left"
var stick_type: String = "analog" # "analog", "dpad"
var stick_deadzone: float = 0.16
var input_buffer_ms: float = 120.0
var show_debug_hud: bool = false

# Default PS1/Android controller mapping (JoyButton indices)
var gamepad_map: Dictionary = {
	"act_pass": JOY_BUTTON_A,
	"act_cross": JOY_BUTTON_B,
	"act_shoot": JOY_BUTTON_X,
	"act_through": JOY_BUTTON_Y,
	"act_sprint": JOY_BUTTON_RIGHT_SHOULDER,
	"act_switch": JOY_BUTTON_LEFT_SHOULDER,
	"act_pause": JOY_BUTTON_START,
}

var _loc: Dictionary = {}
var shared_theme: Theme = null


func _ready() -> void:
	_load_localization()
	_build_theme()
	load_settings()
	apply_runtime()


func _load_localization() -> void:
	var f := FileAccess.open("res://data/localization.json", FileAccess.READ)
	if f != null:
		var parsed: Variant = JSON.parse_string(f.get_as_text())
		if typeof(parsed) == TYPE_DICTIONARY:
			_loc = parsed


func _build_theme() -> void:
	shared_theme = Theme.new()
	var font_latin := load("res://assets/fonts/NotoSans-Bold.ttf") as FontFile
	var font_ar := load("res://assets/fonts/NotoSansArabic-Bold.ttf") as FontFile
	var font_ja := load("res://assets/fonts/ipag.ttf") as FontFile
	if font_latin != null:
		var fallbacks: Array[Font] = []
		if font_ar != null:
			fallbacks.append(font_ar)
		if font_ja != null:
			fallbacks.append(font_ja)
		font_latin.fallbacks = fallbacks
		shared_theme.default_font = font_latin
	shared_theme.default_font_size = 18


func tr_key(key: String) -> String:
	var lang_dict: Dictionary = _loc.get(ui_language, _loc.get("en", {}))
	if lang_dict.has(key):
		return str(lang_dict[key])
	var en_dict: Dictionary = _loc.get("en", {})
	return str(en_dict.get(key, key))


func is_rtl() -> bool:
	return ui_language == "ar"


func apply_layout_direction(ctrl: Control) -> void:
	if ctrl == null:
		return
	ctrl.layout_direction = Control.LAYOUT_DIRECTION_RTL if is_rtl() else Control.LAYOUT_DIRECTION_LTR


func apply_runtime() -> void:
	Engine.max_fps = fps_cap
	if AudioBusSetup != null:
		AudioBusSetup.apply_volumes(vol_master, vol_commentary, vol_crowd, vol_sfx, vol_music)
	settings_changed.emit()


func save_settings() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("lang", "ui", ui_language)
	cfg.set_value("lang", "commentary", commentary_language)
	cfg.set_value("audio", "master", vol_master)
	cfg.set_value("audio", "commentary", vol_commentary)
	cfg.set_value("audio", "crowd", vol_crowd)
	cfg.set_value("audio", "sfx", vol_sfx)
	cfg.set_value("audio", "music", vol_music)
	cfg.set_value("video", "aspect", aspect_mode)
	cfg.set_value("video", "fps_cap", fps_cap)
	cfg.set_value("video", "ps1_dither", ps1_dither)
	cfg.set_value("video", "reduce_flash", reduce_flash)
	cfg.set_value("video", "camera_shake", camera_shake)
	cfg.set_value("video", "camera_preset", camera_preset)
	cfg.set_value("controls", "pass_assist", pass_assist)
	cfg.set_value("controls", "switch_mode", switch_mode)
	cfg.set_value("controls", "touch_scale", touch_scale)
	cfg.set_value("controls", "touch_opacity", touch_opacity)
	cfg.set_value("controls", "touch_handedness", touch_handedness)
	cfg.set_value("controls", "stick_type", stick_type)
	cfg.set_value("controls", "stick_deadzone", stick_deadzone)
	cfg.set_value("controls", "input_buffer_ms", input_buffer_ms)
	cfg.set_value("controls", "show_debug_hud", show_debug_hud)
	cfg.set_value("controls", "gamepad_map", gamepad_map)
	cfg.save(SAVE_PATH)
	apply_runtime()


func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	ui_language = str(cfg.get_value("lang", "ui", ui_language))
	commentary_language = str(cfg.get_value("lang", "commentary", commentary_language))
	vol_master = float(cfg.get_value("audio", "master", vol_master))
	vol_commentary = float(cfg.get_value("audio", "commentary", vol_commentary))
	vol_crowd = float(cfg.get_value("audio", "crowd", vol_crowd))
	vol_sfx = float(cfg.get_value("audio", "sfx", vol_sfx))
	vol_music = float(cfg.get_value("audio", "music", vol_music))
	aspect_mode = str(cfg.get_value("video", "aspect", aspect_mode))
	fps_cap = int(cfg.get_value("video", "fps_cap", fps_cap))
	ps1_dither = bool(cfg.get_value("video", "ps1_dither", ps1_dither))
	reduce_flash = bool(cfg.get_value("video", "reduce_flash", reduce_flash))
	camera_shake = bool(cfg.get_value("video", "camera_shake", camera_shake))
	camera_preset = str(cfg.get_value("video", "camera_preset", camera_preset))
	pass_assist = str(cfg.get_value("controls", "pass_assist", pass_assist))
	switch_mode = str(cfg.get_value("controls", "switch_mode", switch_mode))
	touch_scale = float(cfg.get_value("controls", "touch_scale", touch_scale))
	touch_opacity = float(cfg.get_value("controls", "touch_opacity", touch_opacity))
	touch_handedness = str(cfg.get_value("controls", "touch_handedness", touch_handedness))
	stick_type = str(cfg.get_value("controls", "stick_type", stick_type))
	stick_deadzone = float(cfg.get_value("controls", "stick_deadzone", stick_deadzone))
	input_buffer_ms = float(cfg.get_value("controls", "input_buffer_ms", input_buffer_ms))
	show_debug_hud = bool(cfg.get_value("controls", "show_debug_hud", show_debug_hud))
	var saved_gp: Variant = cfg.get_value("controls", "gamepad_map", gamepad_map)
	if typeof(saved_gp) == TYPE_DICTIONARY:
		for k in saved_gp.keys():
			gamepad_map[k] = int(saved_gp[k])
	apply_gamepad_bindings()


func remap_gamepad_button(action_name: String, joy_btn: int) -> void:
	gamepad_map[action_name] = joy_btn
	apply_gamepad_bindings()
	save_settings()


func apply_gamepad_bindings() -> void:
	for action_name in gamepad_map.keys():
		if not InputMap.has_action(action_name):
			continue
		var existing := InputMap.action_get_events(action_name)
		for ev in existing:
			if ev is InputEventJoypadButton:
				InputMap.action_erase_event(action_name, ev)
		var btn_ev := InputEventJoypadButton.new()
		btn_ev.button_index = int(gamepad_map[action_name]) as JoyButton
		InputMap.action_add_event(action_name, btn_ev)
