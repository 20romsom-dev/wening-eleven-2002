extends Control

## Root UI & 3D Viewport router for Touchline '98 | خط التماس 98.
## Houses Boot Splash, Main Menu, Exhibition (WE3-inspired flag grid & 5-bar stats),
## Lineup/Formation Editor, League, World Cup, Training, Edit & Import, Settings,
## 8-Scenario Lab, and the 3D SubViewport + crisp HUD + MobileControls.

var _ui_root: Control
var _match_layer: Control
var _vp_holder: Control
var _sub_vp: SubViewport
var _vp_tex_rect: TextureRect
var _dither_mat: ShaderMaterial

var _match_ctrl: MatchController
var _mobile_ctrl: MobileControls
var _match_hud: MatchHUD

var _current_screen: String = "SPLASH"
var _return_screen_after_match: String = "MAIN_MENU"

# Exhibition selection state
var _ex_home_id: String = "WAS"
var _ex_away_id: String = "PLT"
var _ex_pick_slot: int = 0 # 0 = picking 1P/Home, 1 = picking 2P/Away
var _ex_play_mode: String = "1p_cpu"
var _ex_p1_side: int = 0
var _ex_home_kit: String = "kit_home"
var _ex_away_kit: String = "kit_home"
var _ex_stadium_idx: int = 0
var _ex_minutes: int = 5
var _ex_diff: String = "normal"
var _ex_et: bool = false
var _ex_pk: bool = false
var _lineup_team_side: int = 0
var _lineup_sel_idx: int = -1

# Edit Mode state
var _edit_team_idx: int = 0
var _edit_player_idx: int = 0
var _edit_status: String = ""
var _league_pick_id: String = "PHR"
var _cup_pick_id: String = "AUR"


func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	theme = GameSettings.shared_theme
	GameSettings.settings_changed.connect(_on_settings_changed)

	# Background gradient / retro stadium backdrop
	var bg := ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.color = Color("#0B162C")
	add_child(bg)

	# 1. Match 3D Viewport Layer (hidden during menus)
	_match_layer = Control.new()
	_match_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	_match_layer.visible = false
	add_child(_match_layer)

	var letterbox_bg := ColorRect.new()
	letterbox_bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	letterbox_bg.color = Color.BLACK
	_match_layer.add_child(letterbox_bg)

	_vp_holder = Control.new()
	_vp_holder.set_anchors_preset(Control.PRESET_FULL_RECT)
	_match_layer.add_child(_vp_holder)

	_sub_vp = SubViewport.new()
	_sub_vp.size = Vector2i(480, 360)
	_sub_vp.render_target_update_mode = SubViewport.UPDATE_WHEN_VISIBLE
	_sub_vp.msaa_3d = Viewport.MSAA_DISABLED
	_vp_holder.add_child(_sub_vp)

	_match_ctrl = MatchController.new()
	_sub_vp.add_child(_match_ctrl)
	_match_ctrl.match_completed.connect(_on_match_completed)

	_vp_tex_rect = TextureRect.new()
	_vp_tex_rect.texture = _sub_vp.get_texture()
	_vp_tex_rect.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	_vp_tex_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_vp_tex_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_vp_tex_rect.set_anchors_preset(Control.PRESET_FULL_RECT)

	var dither_shader := load("res://scripts/visuals/RetroPostShader.gdshader") as Shader
	if dither_shader != null:
		_dither_mat = ShaderMaterial.new()
		_dither_mat.shader = dither_shader
		_vp_tex_rect.material = _dither_mat
	_vp_holder.add_child(_vp_tex_rect)

	_mobile_ctrl = MobileControls.new()
	_match_layer.add_child(_mobile_ctrl)
	_match_ctrl.input_p1.attach_mobile_controls(_mobile_ctrl)

	_match_hud = MatchHUD.new()
	_match_layer.add_child(_match_hud)
	_match_hud.setup(_match_ctrl, _mobile_ctrl)
	_mobile_ctrl.pause_requested.connect(_match_ctrl.pause_match)
	_match_hud.exit_to_menu_requested.connect(_exit_match_to_menu)
	_match_hud.rematch_requested.connect(func() -> void: _start_match_with_cfg(_match_ctrl.config, _return_screen_after_match))
	_match_hud.drill_reset_requested.connect(func() -> void:
		_match_ctrl.setup_training_drill(str(_match_ctrl.config.get("training_drill", "free")))
	)

	# 2. Menu UI Root
	_ui_root = Control.new()
	_ui_root.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_ui_root)

	_apply_viewport_settings()
	AudioBusSetup.play_menu_music(true)
	_show_screen("SPLASH")


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and _match_layer != null:
		_apply_viewport_settings()


func _on_settings_changed() -> void:
	_apply_viewport_settings()
	if not _match_layer.visible:
		_rebuild_current_screen()


func _apply_viewport_settings() -> void:
	if _sub_vp == null or _vp_tex_rect == null:
		return
	var win := size if size.x > 100.0 else Vector2(1280, 720)
	if GameSettings.aspect_mode == "4_3":
		_sub_vp.size = Vector2i(480, 360)
		_vp_tex_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	else:
		var w := clampi(int(win.x * 0.55), 560, 960)
		var h := maxi(320, int(float(w) * (win.y / maxf(win.x, 1.0))))
		_sub_vp.size = Vector2i(w, h)
		_vp_tex_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	if _dither_mat != null:
		_dither_mat.set_shader_parameter("enable_dither", GameSettings.ps1_dither)


func _clear_ui() -> void:
	for c in _ui_root.get_children():
		c.queue_free()
	GameSettings.apply_layout_direction(_ui_root)


func _show_screen(name: String) -> void:
	_current_screen = name
	_match_layer.visible = false
	_ui_root.visible = true
	AudioBusSetup.start_crowd_ambient(false)
	AudioBusSetup.play_menu_music(true)
	_rebuild_current_screen()


func _rebuild_current_screen() -> void:
	_clear_ui()
	match _current_screen:
		"SPLASH": _build_splash()
		"MAIN_MENU": _build_main_menu()
		"EXHIBITION": _build_exhibition()
		"LINEUP": _build_lineup()
		"LEAGUE": _build_league()
		"CUP": _build_cup()
		"TRAINING": _build_training()
		"EDIT": _build_edit()
		"SETTINGS": _build_settings()
		"TEST_LAB": _build_test_lab()


# ---------------------------------------------------------------------------
# Screen Builders
# ---------------------------------------------------------------------------
func _build_splash() -> void:
	var vb := _centered_panel(760, 520)
	var icon_rect := TextureRect.new()
	icon_rect.texture = load("res://icon.png") as Texture2D
	icon_rect.custom_minimum_size = Vector2(140, 140)
	icon_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	icon_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	vb.add_child(icon_rect)

	var t1 := Label.new()
	t1.text = "TOUCHLINE '98  |  خط التماس 98"
	t1.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t1.add_theme_font_size_override("font_size", 34)
	t1.add_theme_color_override("font_color", Color("#FFE030"))
	vb.add_child(t1)

	var t2 := Label.new()
	t2.text = GameSettings.tr_key("game_subtitle")
	t2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	t2.add_theme_font_size_override("font_size", 20)
	t2.add_theme_color_override("font_color", Color("#A8D4FF"))
	vb.add_child(t2)

	# Quick Language Switch
	var lang_hb := HBoxContainer.new()
	lang_hb.alignment = BoxContainer.ALIGNMENT_CENTER
	lang_hb.add_theme_constant_override("separation", 12)
	for pair in [["en", "English", "ja"], ["ar", "العربية", "ar_eg"], ["ja", "日本語", "ja"]]:
		var lb := _btn(pair[1], func() -> void:
			GameSettings.ui_language = pair[0]
			GameSettings.commentary_language = pair[2]
			GameSettings.save_settings()
		)
		lb.custom_minimum_size = Vector2(130, 40)
		lang_hb.add_child(lb)
	vb.add_child(lang_hb)

	var start_b := _btn(GameSettings.tr_key("press_start"), func() -> void: _show_screen("MAIN_MENU"), Color("#1E6CE0"))
	start_b.custom_minimum_size = Vector2(360, 58)
	vb.add_child(start_b)


func _build_main_menu() -> void:
	var vb := _centered_panel(720, 560)
	_add_header(vb, GameSettings.tr_key("game_title"))

	var items := [
		[GameSettings.tr_key("menu_exhibition"), "EXHIBITION", Color("#1D62D8")],
		[GameSettings.tr_key("menu_league"), "LEAGUE", Color("#1C7C4C")],
		[GameSettings.tr_key("menu_cup"), "CUP", Color("#985E14")],
		[GameSettings.tr_key("menu_training"), "TRAINING", Color("#266A82")],
		[GameSettings.tr_key("menu_edit"), "EDIT", Color("#56408A")],
		[GameSettings.tr_key("menu_settings"), "SETTINGS", Color("#3E4E68")],
		[GameSettings.tr_key("menu_test_lab"), "TEST_LAB", Color("#82343A")],
	]
	for it in items:
		var b := _btn(it[0], func() -> void: _show_screen(it[1]), it[2])
		b.custom_minimum_size = Vector2(0, 48)
		vb.add_child(b)


func _build_exhibition() -> void:
	var outer := _full_margin_box()
	# Chrome Header Banner matching 1000274121.jpg ("EXHIBITION MODE")
	var hdr_bar := PanelContainer.new()
	hdr_bar.add_theme_stylebox_override("panel", _panel_box(Color("#D4DCE8"), Color("#486490")))
	var hdr_lbl := Label.new()
	hdr_lbl.text = GameSettings.tr_key("exhibition_header")
	hdr_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hdr_lbl.add_theme_font_size_override("font_size", 24)
	hdr_lbl.add_theme_color_override("font_color", Color("#14289C"))
	hdr_bar.add_child(hdr_lbl)
	outer.add_child(hdr_bar)

	# Top Control Row: Play mode, Side, Pick slot, Zone Map
	var top_row := HBoxContainer.new()
	top_row.add_theme_constant_override("separation", 10)
	outer.add_child(top_row)

	top_row.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU"), Color("#485468")))
	top_row.add_child(_btn(GameSettings.tr_key("mode_" + _ex_play_mode), func() -> void:
		var order := ["1p_cpu", "1p_2p", "cpu_cpu"]
		_ex_play_mode = order[(order.find(_ex_play_mode) + 1) % order.size()]
		_rebuild_current_screen()
	))
	top_row.add_child(_btn("%s: %s" % [GameSettings.tr_key("p1_side"), GameSettings.tr_key("home") if _ex_p1_side == 0 else GameSettings.tr_key("away")], func() -> void:
		_ex_p1_side = 1 - _ex_p1_side
		_rebuild_current_screen()
	))
	top_row.add_child(_btn("PICK: %s" % ("1P/HOME" if _ex_pick_slot == 0 else "2P/AWAY"), func() -> void:
		_ex_pick_slot = 1 - _ex_pick_slot
		_rebuild_current_screen()
	, Color("#1E6CE0") if _ex_pick_slot == 0 else Color("#C82834")))

	var active_team := TeamRepository.get_team(_ex_home_id if _ex_pick_slot == 0 else _ex_away_id)
	var zone_key := "zone_" + str(active_team.get("zone", "europe"))
	var zone_lbl := Label.new()
	zone_lbl.text = GameSettings.tr_key(zone_key)
	zone_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	zone_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	zone_lbl.add_theme_color_override("font_color", Color("#B8E6FF"))
	top_row.add_child(zone_lbl)

	var zone_icon := TextureRect.new()
	zone_icon.texture = load("res://assets/textures/ui/zone_%s.png" % str(active_team.get("zone", "europe"))) as Texture2D
	zone_icon.custom_minimum_size = Vector2(68, 48)
	zone_icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	top_row.add_child(zone_icon)

	# Middle Comparison Block: Left Flag | Mirrored 5-Bar Stats | Right Flag (1000274121.jpg)
	var ht := TeamRepository.get_team(_ex_home_id)
	var at := TeamRepository.get_team(_ex_away_id)
	var cmp_row := HBoxContainer.new()
	cmp_row.add_theme_constant_override("separation", 18)
	cmp_row.alignment = BoxContainer.ALIGNMENT_CENTER
	outer.add_child(cmp_row)

	cmp_row.add_child(_team_preview_card(ht, "1P", Color("#36E2FF"), _ex_home_kit))
	cmp_row.add_child(_build_5bar_comparison(ht, at))
	cmp_row.add_child(_team_preview_card(at, "2P", Color("#FF5438"), _ex_away_kit))

	# Selection Bars (1P Team Formation | Formation Team 2P)
	var sel_row := HBoxContainer.new()
	sel_row.add_theme_constant_override("separation", 8)
	outer.add_child(sel_row)
	var s1 := Label.new()
	s1.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s1.text = "1P   %s   [%s]" % [TeamRepository.get_team_display_name(ht), str(ht.get("formation", "4-4-2"))]
	s1.add_theme_font_size_override("font_size", 20)
	s1.add_theme_color_override("font_color", Color("#36E2FF"))
	var s2 := Label.new()
	s2.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s2.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	s2.text = "[%s]   %s   2P" % [str(at.get("formation", "4-4-2")), TeamRepository.get_team_display_name(at)]
	s2.add_theme_font_size_override("font_size", 20)
	s2.add_theme_color_override("font_color", Color("#FF6A48"))
	sel_row.add_child(s1)
	sel_row.add_child(s2)

	# 18-Team Flag Grid (3 rows x 6 cols matching WE3 grid look)
	var grid := GridContainer.new()
	grid.columns = 6
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 8)
	outer.add_child(grid)
	for t in TeamRepository.teams:
		var tid := str(t["id"])
		var card := Button.new()
		card.custom_minimum_size = Vector2(194, 60)
		var is_h := (tid == _ex_home_id)
		var is_a := (tid == _ex_away_id)
		var b_col := Color("#36E2FF") if is_h else (Color("#FF5438") if is_a else Color("#3E5070"))
		card.add_theme_stylebox_override("normal", _panel_box(Color("#14223C"), b_col))
		var hb := HBoxContainer.new()
		hb.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hb.set_anchors_preset(Control.PRESET_FULL_RECT)
		hb.add_theme_constant_override("separation", 6)
		var fl := TextureRect.new()
		fl.texture = TeamRepository.get_team_flag(tid)
		fl.custom_minimum_size = Vector2(50, 34)
		fl.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		fl.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var nm := Label.new()
		nm.text = ("%s%s" % ["1P " if is_h else ("2P " if is_a else ""), TeamRepository.get_team_display_name(t)])
		nm.clip_text = true
		nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		nm.add_theme_font_size_override("font_size", 13)
		nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
		hb.add_child(fl)
		hb.add_child(nm)
		card.add_child(hb)
		card.pressed.connect(func() -> void:
			AudioBusSetup.play_sfx("menu_move")
			if _ex_pick_slot == 0:
				_ex_home_id = tid
			else:
				_ex_away_id = tid
			_rebuild_current_screen()
		)
		grid.add_child(card)

	# Bottom Match Options & Kick Off Bar
	var opts := HBoxContainer.new()
	opts.add_theme_constant_override("separation", 8)
	outer.add_child(opts)

	var st_cfg := TeamRepository.stadiums[_ex_stadium_idx % TeamRepository.stadiums.size()]
	opts.add_child(_btn("%s: %s" % [GameSettings.tr_key("stadium"), TeamRepository.get_stadium_name(st_cfg)], func() -> void:
		_ex_stadium_idx = (_ex_stadium_idx + 1) % TeamRepository.stadiums.size()
		_rebuild_current_screen()
	))
	opts.add_child(_btn("%s: %dm" % [GameSettings.tr_key("match_len"), _ex_minutes], func() -> void:
		var lens := [3, 5, 10, 15]
		_ex_minutes = lens[(lens.find(_ex_minutes) + 1) % lens.size()]
		_rebuild_current_screen()
	))
	opts.add_child(_btn("%s: %s" % [GameSettings.tr_key("difficulty"), GameSettings.tr_key("diff_" + _ex_diff)], func() -> void:
		var ds := ["easy", "normal", "hard"]
		_ex_diff = ds[(ds.find(_ex_diff) + 1) % ds.size()]
		_rebuild_current_screen()
	))
	opts.add_child(_btn("%s: %s" % [GameSettings.tr_key("kit_home"), "1st" if _ex_home_kit == "kit_home" else "2nd"], func() -> void:
		_ex_home_kit = "kit_away" if _ex_home_kit == "kit_home" else "kit_home"
		_rebuild_current_screen()
	))
	opts.add_child(_btn("ET:%s PK:%s" % ["ON" if _ex_et else "OFF", "ON" if _ex_pk else "OFF"], func() -> void:
		_ex_et = not _ex_et
		_ex_pk = _ex_et
		_rebuild_current_screen()
	))
	opts.add_child(_btn(GameSettings.tr_key("lineup"), func() -> void: _show_screen("LINEUP"), Color("#2E5C98")))
	var ko := _btn(GameSettings.tr_key("kickoff_btn"), func() -> void:
		var cfg := TournamentManager.make_exhibition_config(
			_ex_home_id, _ex_away_id, _ex_play_mode, _ex_p1_side, 1 - _ex_p1_side,
			_ex_home_kit, _ex_away_kit, str(st_cfg["id"]), _ex_minutes, _ex_diff, _ex_et, _ex_pk
		)
		_start_match_with_cfg(cfg, "EXHIBITION")
	, Color("#1E8E40"))
	ko.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	opts.add_child(ko)


func _team_preview_card(team: Dictionary, tag: String, accent: Color, kit_choice: String) -> Control:
	var vb := VBoxContainer.new()
	vb.custom_minimum_size = Vector2(210, 125)
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	var fl := TextureRect.new()
	fl.texture = TeamRepository.get_team_flag(str(team["id"]))
	fl.custom_minimum_size = Vector2(140, 88)
	fl.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	fl.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	vb.add_child(fl)
	var kit: Dictionary = team.get(kit_choice, team.get("kit_home", {}))
	var kcol := Color(str(kit.get("jersey", "#183E9E")))
	var sw := ColorRect.new()
	sw.custom_minimum_size = Vector2(140, 10)
	sw.color = kcol
	vb.add_child(sw)
	return vb


func _build_5bar_comparison(ht: Dictionary, at: Dictionary) -> Control:
	var vb := VBoxContainer.new()
	vb.custom_minimum_size = Vector2(390, 125)
	vb.add_theme_constant_override("separation", 4)
	var hr: Dictionary = ht.get("ratings", {})
	var ar: Dictionary = at.get("ratings", {})
	var rows := [
		["stat_power", "power"],
		["stat_speed", "speed"],
		["stat_tech", "technique"],
		["stat_off", "offence"],
		["stat_def", "defence"],
	]
	var bg_sb := StyleBoxFlat.new()
	bg_sb.bg_color = Color("#141A28")
	bg_sb.border_color = Color("#465878")
	bg_sb.set_border_width_all(1)
	var fill_l := StyleBoxFlat.new()
	fill_l.bg_color = Color("#F07824")
	fill_l.border_color = Color("#FFE030")
	fill_l.set_border_width_all(1)
	var fill_r := StyleBoxFlat.new()
	fill_r.bg_color = Color("#D848A8")
	fill_r.border_color = Color("#FFE030")
	fill_r.set_border_width_all(1)

	for r in rows:
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 8)
		var l_bar := ProgressBar.new()
		l_bar.max_value = 8
		l_bar.value = int(hr.get(r[1], 7))
		l_bar.show_percentage = false
		l_bar.fill_mode = ProgressBar.FILL_END_TO_BEGIN
		l_bar.custom_minimum_size = Vector2(115, 16)
		l_bar.add_theme_stylebox_override("background", bg_sb)
		l_bar.add_theme_stylebox_override("fill", fill_l)
		var lbl := Label.new()
		lbl.text = GameSettings.tr_key(r[0])
		lbl.custom_minimum_size = Vector2(120, 0)
		lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl.add_theme_font_size_override("font_size", 14)
		var r_bar := ProgressBar.new()
		r_bar.max_value = 8
		r_bar.value = int(ar.get(r[1], 7))
		r_bar.show_percentage = false
		r_bar.custom_minimum_size = Vector2(115, 16)
		r_bar.add_theme_stylebox_override("background", bg_sb)
		r_bar.add_theme_stylebox_override("fill", fill_r)
		hb.add_child(l_bar)
		hb.add_child(lbl)
		hb.add_child(r_bar)
		vb.add_child(hb)
	return vb


func _build_lineup() -> void:
	var outer := _full_margin_box()
	var hdr := HBoxContainer.new()
	hdr.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("EXHIBITION")))
	hdr.add_child(_btn("%s / %s" % [GameSettings.tr_key("home"), GameSettings.tr_key("away")], func() -> void:
		_lineup_team_side = 1 - _lineup_team_side
		_lineup_sel_idx = -1
		_rebuild_current_screen()
	))
	var tid := _ex_home_id if _lineup_team_side == 0 else _ex_away_id
	var team := TeamRepository.get_team(tid)
	for fm: String in ["4-4-2", "4-3-3", "3-5-2", "4-2-3-1"]:
		hdr.add_child(_btn(fm, func() -> void:
			var hk: Dictionary = team.get("kit_home", {})
			TeamRepository.update_team_kit_edit(tid, "kit_home", str(hk["jersey"]), str(hk["shorts"]), fm)
			_rebuild_current_screen()
		, Color("#1E8E40") if str(team["formation"]) == fm else Color("#283C60")))
	outer.add_child(hdr)

	var hint := Label.new()
	hint.text = "%s (%s) — %s" % [TeamRepository.get_team_display_name(team), str(team["formation"]), GameSettings.tr_key("swap_sub_hint")]
	outer.add_child(hint)

	var scroll := ScrollContainer.new()
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	outer.add_child(scroll)
	var grid := GridContainer.new()
	grid.columns = 2
	grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	grid.add_theme_constant_override("h_separation", 8)
	grid.add_theme_constant_override("v_separation", 6)
	scroll.add_child(grid)

	var pls: Array = team.get("players", [])
	for i in range(pls.size()):
		var p: Dictionary = pls[i]
		var tag := "XI" if i < 11 else "SUB"
		var is_sel := (_lineup_sel_idx == i)
		var b := _btn("[%s] #%d %s (%s) SPD:%d SHO:%d PAS:%d" % [tag, int(p["number"]), TeamRepository.get_player_display_name(p), str(p["role"]), int(p["speed"]), int(p["shooting"]), int(p["passing"])], func() -> void:
			if _lineup_sel_idx == -1:
				_lineup_sel_idx = i
			else:
				TeamRepository.swap_team_players(tid, _lineup_sel_idx, i)
				_lineup_sel_idx = -1
			_rebuild_current_screen()
		, Color("#D8821C") if is_sel else (Color("#163258") if i < 11 else Color("#242C3D")))
		grid.add_child(b)


func _build_league() -> void:
	var outer := _full_margin_box()
	var top := HBoxContainer.new()
	top.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU")))
	_add_header(top, GameSettings.tr_key("menu_league"))
	outer.add_child(top)

	if not bool(TournamentManager.league_state.get("active", false)):
		var lbl := Label.new(); lbl.text = "Select your team for 16-Team League:"
		outer.add_child(lbl)
		var grid := GridContainer.new(); grid.columns = 4
		for i in range(16):
			var t := TeamRepository.teams[i]
			var tid := str(t["id"])
			grid.add_child(_btn(TeamRepository.get_team_display_name(t), func() -> void:
				_league_pick_id = tid
				TournamentManager.start_new_league(_league_pick_id, true, "normal")
				_rebuild_current_screen()
			, Color("#1E7A44") if tid == _league_pick_id else Color("#1D3354")))
		outer.add_child(grid)
		return

	var act_row := HBoxContainer.new()
	var next_m := TournamentManager.get_next_user_league_match()
	if not next_m.is_empty():
		var hn := TeamRepository.get_team_display_name(TeamRepository.get_team(str(next_m["home"])))
		var an := TeamRepository.get_team_display_name(TeamRepository.get_team(str(next_m["away"])))
		act_row.add_child(_btn("%s: %s vs %s" % [GameSettings.tr_key("play_match"), hn, an], func() -> void:
			var uid := str(TournamentManager.league_state["user_team_id"])
			var p1_s := 0 if str(next_m["home"]) == uid else 1
			var cfg := TournamentManager.make_exhibition_config(str(next_m["home"]), str(next_m["away"]), "1p_cpu", p1_s, 1 - p1_s)
			cfg["mode"] = "league"
			_start_match_with_cfg(cfg, "LEAGUE")
		, Color("#1E8E40")))
		act_row.add_child(_btn(GameSettings.tr_key("sim_match"), func() -> void:
			TournamentManager.simulate_league_round()
			_rebuild_current_screen()
		))
	else:
		var ch := TeamRepository.get_team_display_name(TeamRepository.get_team(str(TournamentManager.league_state.get("champion_id", "PHR"))))
		var cl := Label.new(); cl.text = "%s: %s!" % [GameSettings.tr_key("champion"), ch]
		act_row.add_child(cl)
	act_row.add_child(_btn(GameSettings.tr_key("new_comp"), func() -> void:
		TournamentManager.league_state = {}
		TournamentManager.save_league()
		_rebuild_current_screen()
	, Color("#882834")))
	outer.add_child(act_row)

	# Standings Table
	var scroll := ScrollContainer.new(); scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	outer.add_child(scroll)
	var tbl := VBoxContainer.new(); tbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(tbl)
	var standings := TournamentManager.get_league_standings()
	var rank := 1
	for row in standings:
		var tname := TeamRepository.get_team_display_name(TeamRepository.get_team(str(row["id"])))
		var l := Label.new()
		l.text = "%2d. %-16s  P:%2d  W:%2d  D:%2d  L:%2d  GF:%2d  GA:%2d  PTS:%2d" % [rank, tname, int(row["p"]), int(row["w"]), int(row["d"]), int(row["l"]), int(row["gf"]), int(row["ga"]), int(row["pts"])]
		if str(row["id"]) == str(TournamentManager.league_state.get("user_team_id", "")):
			l.add_theme_color_override("font_color", Color("#FFE030"))
		tbl.add_child(l)
		rank += 1


func _build_cup() -> void:
	var outer := _full_margin_box()
	var top := HBoxContainer.new()
	top.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU")))
	_add_header(top, GameSettings.tr_key("menu_cup"))
	outer.add_child(top)

	if not bool(TournamentManager.cup_state.get("active", false)):
		var lbl := Label.new(); lbl.text = "Select your team for 16-Team World Cup:"
		outer.add_child(lbl)
		var grid := GridContainer.new(); grid.columns = 4
		for i in range(16):
			var t := TeamRepository.teams[i]
			var tid := str(t["id"])
			grid.add_child(_btn(TeamRepository.get_team_display_name(t), func() -> void:
				_cup_pick_id = tid
				TournamentManager.start_new_cup(_cup_pick_id, "normal")
				_rebuild_current_screen()
			, Color("#985E14") if tid == _cup_pick_id else Color("#1D3354")))
		outer.add_child(grid)
		return

	var act_row := HBoxContainer.new()
	var next_m := TournamentManager.get_next_user_cup_match()
	var stage := str(TournamentManager.cup_state.get("stage", "groups"))
	if not next_m.is_empty():
		var hn := TeamRepository.get_team_display_name(TeamRepository.get_team(str(next_m["home"])))
		var an := TeamRepository.get_team_display_name(TeamRepository.get_team(str(next_m["away"])))
		act_row.add_child(_btn("[%s] %s: %s vs %s" % [stage.to_upper(), GameSettings.tr_key("play_match"), hn, an], func() -> void:
			var uid := str(TournamentManager.cup_state["user_team_id"])
			var p1_s := 0 if str(next_m["home"]) == uid else 1
			var cfg := TournamentManager.make_exhibition_config(str(next_m["home"]), str(next_m["away"]), "1p_cpu", p1_s, 1 - p1_s)
			cfg["mode"] = "cup"
			cfg["extra_time"] = (stage != "groups")
			cfg["penalties"] = (stage != "groups")
			_start_match_with_cfg(cfg, "CUP")
		, Color("#1E8E40")))
	if stage != "done":
		act_row.add_child(_btn(GameSettings.tr_key("sim_match"), func() -> void:
			TournamentManager.simulate_cup_step()
			_rebuild_current_screen()
		))
	else:
		var ch := TeamRepository.get_team_display_name(TeamRepository.get_team(str(TournamentManager.cup_state.get("champion_id", "PHR"))))
		var cl := Label.new(); cl.text = "%s: %s!" % [GameSettings.tr_key("champion"), ch]
		cl.add_theme_color_override("font_color", Color("#FFE030"))
		act_row.add_child(cl)
	act_row.add_child(_btn(GameSettings.tr_key("new_comp"), func() -> void:
		TournamentManager.cup_state = {}
		TournamentManager.save_cup()
		_rebuild_current_screen()
	, Color("#882834")))
	outer.add_child(act_row)

	var scroll := ScrollContainer.new(); scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	outer.add_child(scroll)
	var vb := VBoxContainer.new(); scroll.add_child(vb)
	if stage == "groups":
		for grp in TournamentManager.cup_state.get("groups", []):
			var gh := Label.new(); gh.text = "--- Group %s ---" % str(grp["name"]); gh.add_theme_color_override("font_color", Color("#36E2FF"))
			vb.add_child(gh)
			for tid in grp["table"].keys():
				var r: Dictionary = grp["table"][tid]
				var rl := Label.new()
				rl.text = "  %-16s P:%d W:%d D:%d L:%d PTS:%d" % [TeamRepository.get_team_display_name(TeamRepository.get_team(str(tid))), int(r["p"]), int(r["w"]), int(r["d"]), int(r["l"]), int(r["pts"])]
				vb.add_child(rl)
	else:
		for st_k in ["qf", "sf", "final"]:
			var arr: Array = TournamentManager.cup_state.get("knockout", {}).get(st_k, [])
			if not arr.is_empty():
				var kh := Label.new(); kh.text = "--- %s ---" % st_k.to_upper(); kh.add_theme_color_override("font_color", Color("#FFE030"))
				vb.add_child(kh)
				for m in arr:
					var ml := Label.new()
					ml.text = "  %s %s - %s %s" % [TeamRepository.get_team_display_name(TeamRepository.get_team(str(m["home"]))), str(m["hg"]) if bool(m["played"]) else "-", str(m["ag"]) if bool(m["played"]) else "-", TeamRepository.get_team_display_name(TeamRepository.get_team(str(m["away"])))]
					vb.add_child(ml)


func _build_training() -> void:
	var vb := _centered_panel(640, 480)
	_add_header(vb, GameSettings.tr_key("menu_training"))
	var drills := [
		["drill_free", "free"],
		["drill_shoot", "shoot"],
		["drill_fk", "fk"],
		["drill_ck", "ck"],
		["drill_pk", "pk"],
		["drill_pass", "pass"],
	]
	for d in drills:
		vb.add_child(_btn(GameSettings.tr_key(d[0]), func() -> void:
			var cfg := TournamentManager.make_exhibition_config(_ex_home_id, _ex_away_id)
			cfg["mode"] = "training"
			cfg["training_drill"] = d[1]
			_start_match_with_cfg(cfg, "TRAINING")
		, Color("#206E88")))
	vb.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU"), Color("#485468")))


func _build_edit() -> void:
	var outer := _full_margin_box()
	var top := HBoxContainer.new()
	top.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU")))
	_add_header(top, GameSettings.tr_key("menu_edit"))
	outer.add_child(top)

	var t := TeamRepository.teams[_edit_team_idx % TeamRepository.teams.size()]
	var tid := str(t["id"])
	var pls: Array = t.get("players", [])
	var p: Dictionary = pls[_edit_player_idx % pls.size()]

	var pick_row := HBoxContainer.new()
	pick_row.add_child(_btn("%s: %s >" % [GameSettings.tr_key("edit_team"), TeamRepository.get_team_display_name(t)], func() -> void:
		_edit_team_idx = (_edit_team_idx + 1) % TeamRepository.teams.size()
		_edit_player_idx = 0
		_edit_status = ""
		_rebuild_current_screen()
	))
	pick_row.add_child(_btn("%s: #%d %s >" % [GameSettings.tr_key("edit_player"), int(p["number"]), TeamRepository.get_player_display_name(p)], func() -> void:
		_edit_player_idx = (_edit_player_idx + 1) % pls.size()
		_edit_status = ""
		_rebuild_current_screen()
	))
	outer.add_child(pick_row)

	var form := HBoxContainer.new()
	form.add_theme_constant_override("separation", 10)
	var name_ed := LineEdit.new()
	name_ed.text = TeamRepository.get_player_display_name(p)
	name_ed.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var num_sp := SpinBox.new()
	num_sp.min_value = 1; num_sp.max_value = 99; num_sp.value = int(p["number"])
	form.add_child(name_ed)
	form.add_child(num_sp)
	form.add_child(_btn(GameSettings.tr_key("save"), func() -> void:
		var res := TeamRepository.update_player_edit(tid, _edit_player_idx, name_ed.text, int(num_sp.value))
		if bool(res["ok"]):
			_edit_status = GameSettings.tr_key("saved_ok")
		else:
			_edit_status = GameSettings.tr_key(str(res.get("error", "dup_number_err")))
		_rebuild_current_screen()
	, Color("#1E8E40")))
	outer.add_child(form)

	# Kit Color Swatches + Formation
	var kit_row := HBoxContainer.new()
	for swatch in ["#183E9E", "#C82032", "#18783A", "#F0CC18", "#F2F3F5", "#181A1E", "#F07418"]:
		var sw_b := _btn(swatch, func() -> void:
			var hk: Dictionary = t.get("kit_home", {})
			TeamRepository.update_team_kit_edit(tid, "kit_home", swatch, str(hk.get("shorts", "#FFFFFF")), str(t.get("formation", "4-4-2")))
			_edit_status = GameSettings.tr_key("saved_ok")
			_rebuild_current_screen()
		, Color(swatch))
		kit_row.add_child(sw_b)
	outer.add_child(kit_row)

	var io_row := HBoxContainer.new()
	io_row.add_child(_btn(GameSettings.tr_key("export_data"), func() -> void:
		var out_p := TeamRepository.export_teams_json()
		_edit_status = "Exported: %s" % out_p
		_rebuild_current_screen()
	))
	io_row.add_child(_btn(GameSettings.tr_key("import_pack"), func() -> void:
		var found := TeamRepository.scan_and_import_authorized_packs()
		_edit_status = "Imported packs: %s" % (", ".join(found) if not found.is_empty() else "None found in user://import_packs/")
		_rebuild_current_screen()
	))
	outer.add_child(io_row)

	var st_lbl := Label.new()
	st_lbl.text = _edit_status
	st_lbl.add_theme_color_override("font_color", Color("#FFE030"))
	outer.add_child(st_lbl)


func _build_settings() -> void:
	var outer := _full_margin_box()
	var top := HBoxContainer.new()
	top.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU")))
	_add_header(top, GameSettings.tr_key("menu_settings"))
	outer.add_child(top)

	var scroll := ScrollContainer.new(); scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	outer.add_child(scroll)
	var vb := VBoxContainer.new(); vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL; vb.add_theme_constant_override("separation", 8)
	scroll.add_child(vb)

	# Language & Commentary
	vb.add_child(_cycle_row(GameSettings.tr_key("lang_label"), GameSettings.ui_language.to_upper(), func() -> void:
		var ls := ["en", "ar", "ja"]
		GameSettings.ui_language = ls[(ls.find(GameSettings.ui_language) + 1) % ls.size()]
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("comm_label"), GameSettings.commentary_language.to_upper(), func() -> void:
		var cs := ["ja", "ar_eg", "off"]
		GameSettings.commentary_language = cs[(cs.find(GameSettings.commentary_language) + 1) % cs.size()]
		GameSettings.save_settings()
	))

	# Video & Camera
	vb.add_child(_cycle_row(GameSettings.tr_key("disp_aspect"), GameSettings.tr_key("aspect_" + GameSettings.aspect_mode), func() -> void:
		GameSettings.aspect_mode = "wide" if GameSettings.aspect_mode == "4_3" else "4_3"
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("fps_cap"), "%d FPS" % GameSettings.fps_cap, func() -> void:
		GameSettings.fps_cap = 30 if GameSettings.fps_cap == 60 else 60
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("cam_preset"), GameSettings.tr_key("cam_" + GameSettings.camera_preset), func() -> void:
		var cp := ["classic", "wide", "close"]
		GameSettings.camera_preset = cp[(cp.find(GameSettings.camera_preset) + 1) % cp.size()]
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("dither_opt"), "ON" if GameSettings.ps1_dither else "OFF", func() -> void:
		GameSettings.ps1_dither = not GameSettings.ps1_dither
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("reduce_flash"), "ON" if GameSettings.reduce_flash else "OFF", func() -> void:
		GameSettings.reduce_flash = not GameSettings.reduce_flash
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("cam_shake"), "ON" if GameSettings.camera_shake else "OFF", func() -> void:
		GameSettings.camera_shake = not GameSettings.camera_shake
		GameSettings.save_settings()
	))

	# Controls & Assist
	vb.add_child(_cycle_row(GameSettings.tr_key("assist_mode"), GameSettings.pass_assist.to_upper(), func() -> void:
		var ms := ["assisted", "semi", "manual"]
		GameSettings.pass_assist = ms[(ms.find(GameSettings.pass_assist) + 1) % ms.size()]
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("switch_mode"), GameSettings.switch_mode.to_upper(), func() -> void:
		var sw := ["auto", "semi", "manual"]
		GameSettings.switch_mode = sw[(sw.find(GameSettings.switch_mode) + 1) % sw.size()]
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("touch_hand"), GameSettings.tr_key("hand_" + GameSettings.touch_handedness), func() -> void:
		GameSettings.touch_handedness = "left" if GameSettings.touch_handedness == "right" else "right"
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("stick_type"), GameSettings.tr_key("stick_" + GameSettings.stick_type), func() -> void:
		GameSettings.stick_type = "dpad" if GameSettings.stick_type == "analog" else "analog"
		GameSettings.save_settings()
	))
	vb.add_child(_cycle_row(GameSettings.tr_key("debug_hud"), "ON" if GameSettings.show_debug_hud else "OFF", func() -> void:
		GameSettings.show_debug_hud = not GameSettings.show_debug_hud
		GameSettings.save_settings()
	))

	# Sliders: Volumes, Touch Scale/Opacity, Deadzone, Buffer ms
	vb.add_child(_slider_row(GameSettings.tr_key("audio_master"), GameSettings.vol_master, 0.0, 1.0, 0.05, func(v: float) -> void:
		GameSettings.vol_master = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("audio_comm"), GameSettings.vol_commentary, 0.0, 1.0, 0.05, func(v: float) -> void:
		GameSettings.vol_commentary = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("audio_crowd"), GameSettings.vol_crowd, 0.0, 1.0, 0.05, func(v: float) -> void:
		GameSettings.vol_crowd = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("touch_scale"), GameSettings.touch_scale, 0.75, 1.35, 0.05, func(v: float) -> void:
		GameSettings.touch_scale = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("touch_alpha"), GameSettings.touch_opacity, 0.25, 1.0, 0.05, func(v: float) -> void:
		GameSettings.touch_opacity = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("deadzone"), GameSettings.stick_deadzone, 0.06, 0.34, 0.02, func(v: float) -> void:
		GameSettings.stick_deadzone = v; GameSettings.save_settings()
	))
	vb.add_child(_slider_row(GameSettings.tr_key("buffer_ms"), GameSettings.input_buffer_ms, 60.0, 220.0, 10.0, func(v: float) -> void:
		GameSettings.input_buffer_ms = v; GameSettings.save_settings()
	))


func _build_test_lab() -> void:
	var vb := _centered_panel(640, 520)
	_add_header(vb, GameSettings.tr_key("menu_test_lab"))
	for i in range(1, 9):
		vb.add_child(_btn(GameSettings.tr_key("scen_%d" % i), func() -> void:
			var cfg := TournamentManager.make_exhibition_config("PHR", "GAL", "1p_cpu")
			cfg["mode"] = "scenario"
			cfg["scenario_id"] = i
			_start_match_with_cfg(cfg, "TEST_LAB")
		, Color("#244E78")))
	vb.add_child(_btn(GameSettings.tr_key("back"), func() -> void: _show_screen("MAIN_MENU"), Color("#485468")))


# ---------------------------------------------------------------------------
# Match Lifecycle Glue
# ---------------------------------------------------------------------------
func _start_match_with_cfg(cfg: Dictionary, return_screen: String) -> void:
	_return_screen_after_match = return_screen
	_ui_root.visible = false
	_match_layer.visible = true
	_apply_viewport_settings()
	_match_ctrl.start_match(cfg)
	_match_hud._layout_hud()


func _on_match_completed(summary: Dictionary) -> void:
	var mode := str(_match_ctrl.config.get("mode", "exhibition"))
	if mode == "league":
		TournamentManager.record_league_user_result(int(summary["score_home"]), int(summary["score_away"]))
	elif mode == "cup":
		TournamentManager.record_cup_user_result(int(summary["score_home"]), int(summary["score_away"]), int(summary["winner_side"]))


func _exit_match_to_menu() -> void:
	_match_ctrl.commentary.stop_all()
	_show_screen(_return_screen_after_match)


# ---------------------------------------------------------------------------
# UI Helpers
# ---------------------------------------------------------------------------
func _full_margin_box() -> VBoxContainer:
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	m.add_theme_constant_override("margin_left", 24)
	m.add_theme_constant_override("margin_right", 24)
	m.add_theme_constant_override("margin_top", 16)
	m.add_theme_constant_override("margin_bottom", 16)
	_ui_root.add_child(m)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	m.add_child(vb)
	return vb


func _centered_panel(w: float, h: float) -> VBoxContainer:
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	_ui_root.add_child(cc)
	var p := PanelContainer.new()
	p.custom_minimum_size = Vector2(w, h)
	p.add_theme_stylebox_override("panel", _panel_box(Color("#122240"), Color("#4E88D4")))
	cc.add_child(p)
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 10)
	p.add_child(vb)
	return vb


func _add_header(parent: Control, title: String) -> void:
	var l := Label.new()
	l.text = title
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.add_theme_font_size_override("font_size", 28)
	l.add_theme_color_override("font_color", Color("#FFE030"))
	parent.add_child(l)


func _btn(txt: String, cb: Callable, bg: Color = Color("#1C3460")) -> Button:
	var b := Button.new()
	b.text = txt
	b.custom_minimum_size = Vector2(0, 40)
	b.add_theme_stylebox_override("normal", _panel_box(bg, bg.lightened(0.35)))
	b.add_theme_stylebox_override("hover", _panel_box(bg.lightened(0.15), Color("#FFE030")))
	b.pressed.connect(func() -> void:
		AudioBusSetup.play_sfx("menu_select")
		cb.call()
	)
	return b


func _cycle_row(lbl_txt: String, val_txt: String, cb: Callable) -> HBoxContainer:
	var hb := HBoxContainer.new()
	var l := Label.new(); l.text = lbl_txt; l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var b := _btn(val_txt, cb, Color("#24487C"))
	b.custom_minimum_size = Vector2(260, 38)
	hb.add_child(l); hb.add_child(b)
	return hb


func _slider_row(lbl_txt: String, cur: float, min_v: float, max_v: float, step_v: float, cb: Callable) -> HBoxContainer:
	var hb := HBoxContainer.new()
	var l := Label.new(); l.text = "%s: %.2f" % [lbl_txt, cur]; l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var s := HSlider.new()
	s.min_value = min_v; s.max_value = max_v; s.step = step_v; s.value = cur
	s.custom_minimum_size = Vector2(260, 28)
	s.value_changed.connect(func(v: float) -> void:
		l.text = "%s: %.2f" % [lbl_txt, v]
		cb.call(v)
	)
	hb.add_child(l); hb.add_child(s)
	return hb


func _panel_box(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_content_margin_all(8)
	return sb
