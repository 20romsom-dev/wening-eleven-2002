class_name MatchHUD
extends Control

## Crisp native-resolution 1998 broadcast HUD rendered over the 3D SubViewport:
## - Top-left flags & score, top-right half & clock
## - Bottom-left & bottom-right metallic player nameplates + stamina/power gauge
## - Bottom-center translucent green tactical radar (cyan vs orange-red markers + ball)
## - Goal giant-flag celebration overlay & two-row bio plate (1000274124)
## - Referee card bottom-center two-row plate with card icons (1000274125)
## - Replay badge & tap-to-skip overlay, Commentary subtitle, Pause/Subs/Stats/Highlights modals, Debug HUD.

signal exit_to_menu_requested
signal rematch_requested
signal drill_reset_requested

var match_ctrl: MatchController = null
var mobile_controls: MobileControls = null

# Top HUD
var _top_left_box: HBoxContainer
var _home_flag_rect: TextureRect
var _away_flag_rect: TextureRect
var _score_lbl: Label
var _clock_lbl: Label
var _comm_banner: Label
var _event_banner: PanelContainer
var _event_banner_lbl: Label

# Bottom Nameplates & Radar
var _left_plate: PanelContainer
var _left_pos_lbl: Label
var _left_name_lbl: Label
var _left_bar_bg: ColorRect
var _left_bar_fill: ColorRect

var _right_plate: PanelContainer
var _right_pos_lbl: Label
var _right_name_lbl: Label
var _right_bar_bg: ColorRect
var _right_bar_fill: ColorRect

var _radar_ctrl: Control

# Cutscene Overlays
var _goal_overlay: Control
var _goal_flag_l: TextureRect
var _goal_flag_r: TextureRect
var _goal_score_l: Label
var _goal_score_r: Label
var _bio_plate: PanelContainer
var _bio_row1: Label
var _bio_row2: Label
var _bio_card_box: HBoxContainer

var _replay_overlay: Control
var _replay_lbl: Label

# Training & Debug
var _drill_reset_btn: Button
var _debug_panel: PanelContainer
var _debug_lbl: Label

# Modals (Pause, Tactics/Subs, Halftime/Fulltime Stats & Highlights)
var _modal_layer: ColorRect
var _modal_box: VBoxContainer
var _sub_selected_idx: int = -1


func setup(p_match: MatchController, p_mobile: MobileControls) -> void:
	match_ctrl = p_match
	mobile_controls = p_mobile
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	theme = GameSettings.shared_theme
	_build_ui()
	_layout_hud()

	match_ctrl.state_changed.connect(_on_match_state_changed)
	match_ctrl.hud_event_banner.connect(_on_event_banner)
	match_ctrl.goal_overlay_changed.connect(_on_goal_overlay)
	match_ctrl.card_overlay_changed.connect(_on_card_overlay)
	match_ctrl.replay_overlay_changed.connect(_on_replay_overlay)
	match_ctrl.pause_menu_requested.connect(_show_pause_modal)
	match_ctrl.commentary.commentary_triggered.connect(_on_commentary_line)


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and _clock_lbl != null:
		_layout_hud()


func _layout_hud() -> void:
	var vp := get_viewport_rect().size
	if vp.x < 100.0 or vp.y < 100.0:
		vp = Vector2(1280.0, 720.0)
	size = vp

	_top_left_box.position = Vector2(26.0, 16.0)
	_clock_lbl.position = Vector2(vp.x - 246.0, 16.0)
	_clock_lbl.size = Vector2(220.0, 38.0)

	_drill_reset_btn.position = Vector2(vp.x * 0.5 - 140.0, 54.0)
	_drill_reset_btn.size = Vector2(280.0, 36.0)

	_event_banner.position = Vector2(vp.x * 0.5 - 220.0, 62.0)
	_event_banner.size = Vector2(440.0, 42.0)

	_comm_banner.position = Vector2(240.0, 14.0)
	_comm_banner.size = Vector2(vp.x - 480.0, 32.0)

	var radar_w := clampf(vp.x * 0.22, 240.0, 300.0)
	var radar_h := clampf(vp.y * 0.18, 110.0, 140.0)
	_radar_ctrl.position = Vector2(vp.x * 0.5 - radar_w * 0.5, vp.y - radar_h - 14.0)
	_radar_ctrl.size = Vector2(radar_w, radar_h)

	var touch_vis := (mobile_controls != null and mobile_controls.visible)
	var plate_y := vp.y - (216.0 if touch_vis else 84.0)
	_left_plate.position = Vector2(24.0, plate_y)
	_left_plate.size = Vector2(300.0, 64.0)
	_right_plate.position = Vector2(vp.x - 324.0, plate_y)
	_right_plate.size = Vector2(300.0, 64.0)

	_goal_overlay.position = Vector2.ZERO
	_goal_overlay.size = vp
	_goal_flag_l.position = Vector2(36.0, 68.0)
	_goal_flag_l.size = Vector2(290.0, 174.0)
	_goal_score_l.position = Vector2(352.0, 92.0)
	_goal_score_l.size = Vector2(120.0, 128.0)

	_goal_score_r.position = Vector2(vp.x - 472.0, 92.0)
	_goal_score_r.size = Vector2(120.0, 128.0)
	_goal_flag_r.position = Vector2(vp.x - 326.0, 68.0)
	_goal_flag_r.size = Vector2(290.0, 174.0)

	_bio_plate.position = Vector2(vp.x * 0.5 - 260.0, vp.y - 118.0)
	_bio_plate.size = Vector2(520.0, 92.0)

	_replay_overlay.position = Vector2.ZERO
	_replay_overlay.size = vp
	_replay_lbl.position = Vector2(vp.x * 0.5 - 260.0, vp.y - 52.0)
	_replay_lbl.size = Vector2(520.0, 36.0)

	_modal_layer.position = Vector2.ZERO
	_modal_layer.size = vp


func _build_ui() -> void:
	# 1. Top-Left Score Box ([Flag] 0-0 [Flag])
	_top_left_box = HBoxContainer.new()
	_top_left_box.add_theme_constant_override("separation", 8)
	add_child(_top_left_box)

	_home_flag_rect = TextureRect.new()
	_home_flag_rect.custom_minimum_size = Vector2(44, 28)
	_home_flag_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_top_left_box.add_child(_home_flag_rect)

	_score_lbl = Label.new()
	_score_lbl.text = "0-0"
	_score_lbl.add_theme_font_size_override("font_size", 28)
	_score_lbl.add_theme_color_override("font_color", Color.WHITE)
	_score_lbl.add_theme_color_override("font_shadow_color", Color.BLACK)
	_score_lbl.add_theme_constant_override("shadow_offset_x", 2)
	_score_lbl.add_theme_constant_override("shadow_offset_y", 2)
	_top_left_box.add_child(_score_lbl)

	_away_flag_rect = TextureRect.new()
	_away_flag_rect.custom_minimum_size = Vector2(44, 28)
	_away_flag_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_top_left_box.add_child(_away_flag_rect)

	# 2. Top-Right Clock (1st 0:00)
	_clock_lbl = Label.new()
	_clock_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_clock_lbl.text = "1st 0:00"
	_clock_lbl.add_theme_font_size_override("font_size", 26)
	_clock_lbl.add_theme_color_override("font_color", Color.WHITE)
	_clock_lbl.add_theme_color_override("font_shadow_color", Color.BLACK)
	_clock_lbl.add_theme_constant_override("shadow_offset_x", 2)
	_clock_lbl.add_theme_constant_override("shadow_offset_y", 2)
	add_child(_clock_lbl)

	# 3. Training Reset Button (visible only in training drills)
	_drill_reset_btn = Button.new()
	_drill_reset_btn.visible = false
	_drill_reset_btn.pressed.connect(func() -> void: drill_reset_requested.emit())
	add_child(_drill_reset_btn)

	# 4. Event / Commentary Banners
	_event_banner = PanelContainer.new()
	_event_banner.visible = false
	_event_banner.add_theme_stylebox_override("panel", _metallic_style(Color("#12264A"), Color("#FFE030")))
	_event_banner_lbl = Label.new()
	_event_banner_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_event_banner_lbl.add_theme_font_size_override("font_size", 20)
	_event_banner.add_child(_event_banner_lbl)
	add_child(_event_banner)

	_comm_banner = Label.new()
	_comm_banner.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_comm_banner.clip_text = true
	_comm_banner.add_theme_font_size_override("font_size", 15)
	_comm_banner.add_theme_color_override("font_color", Color("#E8F6FF"))
	_comm_banner.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
	_comm_banner.add_theme_constant_override("shadow_offset_x", 1)
	_comm_banner.add_theme_constant_override("shadow_offset_y", 1)
	add_child(_comm_banner)

	# 5. Bottom-Center Radar (22% W x 18% H matching 1000274122/1000274123)
	_radar_ctrl = _RadarView.new()
	_radar_ctrl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_radar_ctrl)

	# 6. Bottom-Left & Bottom-Right Metallic Nameplates
	_left_plate = _build_nameplate(true)
	add_child(_left_plate)

	_right_plate = _build_nameplate(false)
	add_child(_right_plate)

	# 7. Goal Giant Flag Overlay (1000274124.jpg) + Bio/Card Plate (1000274124 & 1000274125)
	_goal_overlay = Control.new()
	_goal_overlay.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_goal_overlay.visible = false
	add_child(_goal_overlay)

	_goal_flag_l = TextureRect.new()
	_goal_flag_l.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_goal_overlay.add_child(_goal_flag_l)

	_goal_score_l = Label.new()
	_goal_score_l.add_theme_font_size_override("font_size", 96)
	_goal_score_l.add_theme_color_override("font_color", Color.WHITE)
	_goal_score_l.add_theme_color_override("font_shadow_color", Color.BLACK)
	_goal_score_l.add_theme_constant_override("shadow_offset_x", 4)
	_goal_score_l.add_theme_constant_override("shadow_offset_y", 4)
	_goal_overlay.add_child(_goal_score_l)

	_goal_score_r = Label.new()
	_goal_score_r.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_goal_score_r.add_theme_font_size_override("font_size", 96)
	_goal_score_r.add_theme_color_override("font_color", Color.WHITE)
	_goal_score_r.add_theme_color_override("font_shadow_color", Color.BLACK)
	_goal_score_r.add_theme_constant_override("shadow_offset_x", 4)
	_goal_score_r.add_theme_constant_override("shadow_offset_y", 4)
	_goal_overlay.add_child(_goal_score_r)

	_goal_flag_r = TextureRect.new()
	_goal_flag_r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_goal_overlay.add_child(_goal_flag_r)

	_bio_plate = PanelContainer.new()
	_bio_plate.visible = false
	_bio_plate.add_theme_stylebox_override("panel", _metallic_style(Color("#1A3F64"), Color("#86A8C8")))
	var bv := VBoxContainer.new()
	var br1_row := HBoxContainer.new()
	br1_row.alignment = BoxContainer.ALIGNMENT_CENTER
	br1_row.add_theme_constant_override("separation", 10)
	_bio_card_box = HBoxContainer.new()
	_bio_card_box.add_theme_constant_override("separation", 4)
	_bio_row1 = Label.new()
	_bio_row1.add_theme_font_size_override("font_size", 22)
	_bio_row1.add_theme_color_override("font_color", Color.WHITE)
	br1_row.add_child(_bio_card_box)
	br1_row.add_child(_bio_row1)
	bv.add_child(br1_row)

	_bio_row2 = Label.new()
	_bio_row2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_bio_row2.add_theme_font_size_override("font_size", 19)
	_bio_row2.add_theme_color_override("font_color", Color("#E4EEF8"))
	bv.add_child(_bio_row2)
	_bio_plate.add_child(bv)
	add_child(_bio_plate)

	# 8. Replay Skip Overlay
	_replay_overlay = Control.new()
	_replay_overlay.visible = false
	add_child(_replay_overlay)

	var skip_btn := Button.new()
	skip_btn.set_anchors_preset(Control.PRESET_FULL_RECT)
	skip_btn.flat = true
	skip_btn.pressed.connect(func() -> void:
		if match_ctrl != null:
			match_ctrl.skip_replay_or_cutscene()
	)
	_replay_overlay.add_child(skip_btn)

	_replay_lbl = Label.new()
	_replay_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_replay_lbl.add_theme_font_size_override("font_size", 20)
	_replay_lbl.add_theme_color_override("font_color", Color("#FFE838"))
	_replay_lbl.add_theme_color_override("font_shadow_color", Color.BLACK)
	_replay_lbl.add_theme_constant_override("shadow_offset_x", 2)
	_replay_lbl.add_theme_constant_override("shadow_offset_y", 2)
	_replay_overlay.add_child(_replay_lbl)

	# 9. Debug HUD (hidden by default)
	_debug_panel = PanelContainer.new()
	_debug_panel.position = Vector2(24, 56)
	_debug_panel.visible = false
	_debug_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_debug_panel.add_theme_stylebox_override("panel", _metallic_style(Color(0, 0, 0, 0.7), Color("#36E2FF")))
	_debug_lbl = Label.new()
	_debug_lbl.add_theme_font_size_override("font_size", 13)
	_debug_panel.add_child(_debug_lbl)
	add_child(_debug_panel)

	# 10. Pause / Tactics / Post-Match Modal Layer
	_modal_layer = ColorRect.new()
	_modal_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	_modal_layer.color = Color(0.03, 0.06, 0.14, 0.84)
	_modal_layer.visible = false
	add_child(_modal_layer)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_modal_layer.add_child(center)

	var panel := PanelContainer.new()
	panel.custom_minimum_size = Vector2(680, 440)
	panel.add_theme_stylebox_override("panel", _metallic_style(Color("#122444"), Color("#68A6E8")))
	center.add_child(panel)

	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(650, 410)
	panel.add_child(scroll)

	_modal_box = VBoxContainer.new()
	_modal_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_modal_box.add_theme_constant_override("separation", 10)
	scroll.add_child(_modal_box)


func _build_nameplate(is_left: bool) -> PanelContainer:
	var p := PanelContainer.new()
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	p.add_theme_stylebox_override("panel", _metallic_style(Color(0.16, 0.20, 0.25, 0.88), Color("#98A8B8")))
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 3)
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 8)

	var pos_lbl := Label.new()
	pos_lbl.custom_minimum_size = Vector2(42, 0)
	pos_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	pos_lbl.add_theme_font_size_override("font_size", 16)
	pos_lbl.add_theme_color_override("font_color", Color("#34E864"))

	var name_lbl := Label.new()
	name_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_lbl.clip_text = true
	name_lbl.add_theme_font_size_override("font_size", 18)
	name_lbl.add_theme_color_override("font_color", Color.WHITE)
	name_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT if is_left else HORIZONTAL_ALIGNMENT_RIGHT

	if is_left:
		hb.add_child(pos_lbl)
		hb.add_child(name_lbl)
		_left_pos_lbl = pos_lbl
		_left_name_lbl = name_lbl
	else:
		hb.add_child(name_lbl)
		hb.add_child(pos_lbl)
		_right_pos_lbl = pos_lbl
		_right_name_lbl = name_lbl
	vb.add_child(hb)

	var bar_bg := ColorRect.new()
	bar_bg.custom_minimum_size = Vector2(260, 8)
	bar_bg.color = Color(0.08, 0.10, 0.14, 0.9)
	var bar_fill := ColorRect.new()
	bar_fill.color = Color("#2488F0")
	bar_fill.size = Vector2(180, 8)
	bar_bg.add_child(bar_fill)
	vb.add_child(bar_bg)

	if is_left:
		_left_bar_bg = bar_bg
		_left_bar_fill = bar_fill
	else:
		_right_bar_bg = bar_bg
		_right_bar_fill = bar_fill

	p.add_child(vb)
	return p


func _process(_delta: float) -> void:
	if match_ctrl == null:
		return
	var vp := get_viewport_rect().size
	if vp.x >= 100.0 and size != vp:
		_layout_hud()
	var snap := match_ctrl.get_active_hud_snapshot()
	_home_flag_rect.texture = TeamRepository.get_team_flag(str(snap["home_id"]))
	_away_flag_rect.texture = TeamRepository.get_team_flag(str(snap["away_id"]))
	_score_lbl.text = "%d-%d" % [int(snap["score_home"]), int(snap["score_away"])]
	_clock_lbl.text = "%s %s" % [GameSettings.tr_key(str(snap["half_key"])), str(snap["clock_str"])]

	var show_live := match_ctrl.match_state in [MatchController.State.KICKOFF, MatchController.State.IN_PLAY, MatchController.State.SET_PIECE]
	_top_left_box.visible = show_live or match_ctrl.match_state == MatchController.State.REPLAY
	_clock_lbl.visible = show_live or match_ctrl.match_state == MatchController.State.REPLAY
	_radar_ctrl.visible = show_live
	_left_plate.visible = show_live
	_right_plate.visible = show_live

	# Position nameplates comfortably above touch buttons when mobile controls are visible
	var vp_h := vp.y if vp.y >= 100.0 else 720.0
	var touch_vis := (mobile_controls != null and mobile_controls.visible and show_live)
	var plate_y := vp_h - (216.0 if touch_vis else 84.0)
	_left_plate.position.y = plate_y
	_right_plate.position.y = plate_y

	var lp: Dictionary = snap["left_player"]
	_left_pos_lbl.text = str(lp.get("role", "FW"))
	_left_name_lbl.text = TeamRepository.get_player_display_name(lp) if not lp.is_empty() else ""
	var charge_r := float(snap["charge_ratio"])
	if charge_r > 0.02:
		_left_bar_fill.size.x = 260.0 * charge_r
		_left_bar_fill.color = Color("#FFE028").lerp(Color("#F03020"), charge_r)
	else:
		_left_bar_fill.size.x = 260.0 * clampf(float(snap["left_stamina"]), 0.0, 1.0)
		_left_bar_fill.color = Color("#2488F0")

	var rp: Dictionary = snap["right_player"]
	_right_pos_lbl.text = str(rp.get("role", "MF"))
	_right_name_lbl.text = TeamRepository.get_player_display_name(rp) if not rp.is_empty() else ""
	_right_bar_fill.size.x = 260.0 * clampf(float(snap["right_stamina"]), 0.0, 1.0)

	(_radar_ctrl as _RadarView).update_radar(snap["home_players"], snap["away_players"], snap["ball_pos"], match_ctrl.tuning)

	# Training reset visibility
	var has_drill := not str(match_ctrl.config.get("training_drill", "")).is_empty()
	_drill_reset_btn.visible = has_drill and show_live
	_drill_reset_btn.text = GameSettings.tr_key("reset_situation")

	# Debug HUD
	_debug_panel.visible = GameSettings.show_debug_hud
	if _debug_panel.visible:
		_debug_lbl.text = "FPS: %d | Tick: 60Hz | Move: (%.2f, %.2f) | Ball: %.1f m/s | %s" % [
			Engine.get_frames_per_second(),
			match_ctrl.input_p1.move_vec.x,
			match_ctrl.input_p1.move_vec.y,
			match_ctrl.ball.vel.length(),
			str(snap["last_event"]),
		]


func _on_commentary_line(_ev_type: int, _actor_id: String, subtitle: String, _clips: Array[String]) -> void:
	_comm_banner.text = subtitle
	var tw := create_tween()
	_comm_banner.modulate.a = 1.0
	tw.tween_interval(2.4)
	tw.tween_property(_comm_banner, "modulate:a", 0.0, 0.5)


func _on_event_banner(title: String, sub: String, color: Color, _bio: Dictionary) -> void:
	_event_banner_lbl.text = title if sub.is_empty() else "%s  %s" % [title, sub]
	_event_banner_lbl.add_theme_color_override("font_color", color)
	_event_banner.visible = true
	var tw := create_tween()
	tw.tween_interval(1.6)
	tw.tween_callback(func() -> void: _event_banner.visible = false)


func _on_goal_overlay(vis: bool, sh: int, sa: int, hid: String, aid: String, scorer: Dictionary) -> void:
	_goal_overlay.visible = vis
	if vis:
		_layout_hud()
		_goal_flag_l.texture = TeamRepository.get_team_flag(hid)
		_goal_flag_r.texture = TeamRepository.get_team_flag(aid)
		_goal_score_l.text = str(sh)
		_goal_score_r.text = str(sa)
		_show_bio_plate(scorer, 0)
	elif match_ctrl != null and match_ctrl.match_state != MatchController.State.CARD_CUTSCENE:
		_bio_plate.visible = false


func _on_card_overlay(vis: bool, player_dict: Dictionary, card_type: int) -> void:
	if vis:
		_layout_hud()
		_show_bio_plate(player_dict, card_type)
	else:
		_bio_plate.visible = false


func _show_bio_plate(p: Dictionary, card_type: int) -> void:
	for c in _bio_card_box.get_children():
		c.queue_free()
	if p.is_empty():
		_bio_plate.visible = false
		return
	var y_count := int(p.get("yellow_cards", 0))
	for _i in range(y_count):
		var sq := ColorRect.new()
		sq.custom_minimum_size = Vector2(14, 18)
		sq.color = Color("#F5D824")
		_bio_card_box.add_child(sq)
	if card_type >= 2:
		var rsq := ColorRect.new()
		rsq.custom_minimum_size = Vector2(14, 18)
		rsq.color = Color("#E62424")
		_bio_card_box.add_child(rsq)

	var p_name := TeamRepository.get_player_display_name(p)
	var extra := "  (%d')" % int(p["minute"]) if p.has("minute") else ""
	_bio_row1.text = "%s | %s | %s%s" % [str(p.get("role", "MF")), str(p.get("number", 10)), p_name, extra]
	_bio_row2.text = "%dcm / %dKg / age %d" % [int(p.get("height_cm", 180)), int(p.get("weight_kg", 75)), int(p.get("age", 25))]
	_bio_plate.visible = true


func _on_replay_overlay(vis: bool, angle_idx: int) -> void:
	_replay_overlay.visible = vis
	if vis:
		_layout_hud()
		_replay_lbl.text = "%s (CAM %d) - %s" % ["REPLAY", angle_idx + 1, GameSettings.tr_key("skip_replay")]


func _on_match_state_changed(new_st: int) -> void:
	_layout_hud()
	if mobile_controls != null:
		var play_mode := str(match_ctrl.config.get("play_mode", "1p_cpu"))
		mobile_controls.visible = (play_mode != "cpu_cpu") and new_st in [MatchController.State.KICKOFF, MatchController.State.IN_PLAY, MatchController.State.SET_PIECE]
	if new_st == MatchController.State.HALF_TIME:
		_show_stats_modal(true)
	elif new_st == MatchController.State.FULL_TIME:
		_show_stats_modal(false)
	elif new_st != MatchController.State.PAUSED:
		_modal_layer.visible = false


# ---------------------------------------------------------------------------
# Modals: Pause, Tactics/Subs, Half-Time / Full-Time Stats & Highlights
# ---------------------------------------------------------------------------
func _clear_modal() -> void:
	for c in _modal_box.get_children():
		c.queue_free()
	GameSettings.apply_layout_direction(_modal_layer)


func _show_pause_modal() -> void:
	_clear_modal()
	_modal_layer.visible = true
	if mobile_controls != null:
		mobile_controls.visible = false
	_add_modal_title(GameSettings.tr_key("paused"))
	_add_modal_btn(GameSettings.tr_key("resume"), func() -> void:
		_modal_layer.visible = false
		match_ctrl.resume_match()
	)
	_add_modal_btn(GameSettings.tr_key("tactics_subs"), _show_subs_modal)
	_add_modal_btn(GameSettings.tr_key("restart_match"), func() -> void:
		_modal_layer.visible = false
		match_ctrl.start_match(match_ctrl.config)
	)
	_add_modal_btn(GameSettings.tr_key("exit_menu"), func() -> void:
		_modal_layer.visible = false
		exit_to_menu_requested.emit()
	)


func _show_subs_modal() -> void:
	_clear_modal()
	_sub_selected_idx = -1
	var p1_side := int(match_ctrl.config.get("p1_side", 0))
	var team_dict := match_ctrl.home_team if p1_side == 0 else match_ctrl.away_team
	_add_modal_title("%s (%d/3)" % [GameSettings.tr_key("tactics_subs"), match_ctrl.subs_used[p1_side]])

	var form_row := HBoxContainer.new()
	for fm in ["4-4-2", "4-3-3", "3-5-2", "4-2-3-1"]:
		var fb := Button.new()
		fb.text = fm
		fb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		fb.pressed.connect(func() -> void:
			team_dict["formation"] = fm
			_show_subs_modal()
		)
		form_row.add_child(fb)
	_modal_box.add_child(form_row)

	var hint := Label.new()
	hint.text = GameSettings.tr_key("swap_sub_hint")
	hint.autowrap_mode = TextServer.AUTOWRAP_WORD
	_modal_box.add_child(hint)

	var squad: Array = team_dict.get("players", [])
	for i in range(squad.size()):
		var p: Dictionary = squad[i]
		var tag := "XI" if i < 11 else "SUB"
		var b := Button.new()
		b.text = "[%s] #%d %s (%s)" % [tag, int(p["number"]), TeamRepository.get_player_display_name(p), str(p["role"])]
		b.pressed.connect(func() -> void:
			if _sub_selected_idx == -1:
				_sub_selected_idx = i
			else:
				var a := mini(_sub_selected_idx, i)
				var b_idx := maxi(_sub_selected_idx, i)
				if a < 11 and b_idx >= 11:
					match_ctrl.apply_substitution(p1_side, a, b_idx)
				_sub_selected_idx = -1
				_show_subs_modal()
		)
		_modal_box.add_child(b)

	_add_modal_btn(GameSettings.tr_key("back"), _show_pause_modal)


func _show_stats_modal(is_halftime: bool) -> void:
	_clear_modal()
	_modal_layer.visible = true
	var sum := match_ctrl.get_match_summary()
	_add_modal_title(GameSettings.tr_key("ev_halftime") if is_halftime else GameSettings.tr_key("ev_fulltime"))

	var h_name := TeamRepository.get_team_display_name(match_ctrl.home_team)
	var a_name := TeamRepository.get_team_display_name(match_ctrl.away_team)
	var score_line := Label.new()
	score_line.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	score_line.add_theme_font_size_override("font_size", 28)
	var pk_str := ""
	if int(sum["pk_score"][0]) + int(sum["pk_score"][1]) > 0:
		pk_str = "  (PK %d-%d)" % [int(sum["pk_score"][0]), int(sum["pk_score"][1])]
	score_line.text = "%s  %d - %d  %s%s" % [h_name, int(sum["score_home"]), int(sum["score_away"]), a_name, pk_str]
	_modal_box.add_child(score_line)

	_add_stat_row(GameSettings.tr_key("possession"), "%d%%" % int(sum["possession"][0]), "%d%%" % int(sum["possession"][1]))
	_add_stat_row(GameSettings.tr_key("shots"), "%d (%d)" % [int(sum["shots"][0]), int(sum["shots_on_target"][0])], "%d (%d)" % [int(sum["shots"][1]), int(sum["shots_on_target"][1])])
	_add_stat_row(GameSettings.tr_key("passes"), str(sum["passes"][0]), str(sum["passes"][1]))
	_add_stat_row(GameSettings.tr_key("corners"), str(sum["corners"][0]), str(sum["corners"][1]))
	_add_stat_row(GameSettings.tr_key("fouls"), str(sum["fouls"][0]), str(sum["fouls"][1]))
	_add_stat_row(GameSettings.tr_key("cards_yr"), "%d/%d" % [int(sum["yellow_cards"][0]), int(sum["red_cards"][0])], "%d/%d" % [int(sum["yellow_cards"][1]), int(sum["red_cards"][1])])

	if not is_halftime:
		var hts: Array = sum.get("highlights", [])
		if not hts.is_empty():
			var hl_title := Label.new()
			hl_title.text = "--- %s ---" % GameSettings.tr_key("highlights")
			hl_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			_modal_box.add_child(hl_title)
			for h in hts:
				var item := Label.new()
				item.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
				item.text = "%d' [%s] %s" % [int(h["minute"]), str(h["kind"]), str(h["actor"])]
				_modal_box.add_child(item)

	if is_halftime:
		_add_modal_btn(GameSettings.tr_key("tactics_subs"), _show_subs_modal)
		_add_modal_btn(GameSettings.tr_key("resume"), func() -> void:
			_modal_layer.visible = false
			match_ctrl.start_second_half()
		)
	else:
		_add_modal_btn(GameSettings.tr_key("rematch"), func() -> void:
			_modal_layer.visible = false
			rematch_requested.emit()
		)
		_add_modal_btn(GameSettings.tr_key("exit_menu"), func() -> void:
			_modal_layer.visible = false
			exit_to_menu_requested.emit()
		)


func _add_stat_row(label: String, v_l: String, v_r: String) -> void:
	var hb := HBoxContainer.new()
	var l1 := Label.new(); l1.text = v_l; l1.custom_minimum_size = Vector2(90, 0)
	var lm := Label.new(); lm.text = label; lm.size_flags_horizontal = Control.SIZE_EXPAND_FILL; lm.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	var l2 := Label.new(); l2.text = v_r; l2.custom_minimum_size = Vector2(90, 0); l2.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	hb.add_child(l1); hb.add_child(lm); hb.add_child(l2)
	_modal_box.add_child(hb)


func _add_modal_title(txt: String) -> void:
	var l := Label.new()
	l.text = txt
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.add_theme_font_size_override("font_size", 26)
	l.add_theme_color_override("font_color", Color("#FFE030"))
	_modal_box.add_child(l)


func _add_modal_btn(txt: String, cb: Callable) -> void:
	var b := Button.new()
	b.text = txt
	b.custom_minimum_size = Vector2(0, 44)
	b.pressed.connect(func() -> void:
		AudioBusSetup.play_sfx("menu_select")
		cb.call()
	)
	_modal_box.add_child(b)


func _metallic_style(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(2)
	sb.set_content_margin_all(8)
	return sb


class _RadarView extends Control:
	var _h: Array = []
	var _a: Array = []
	var _b: Vector3 = Vector3.ZERO
	var _hl: float = 52.5
	var _hw: float = 34.0

	func update_radar(h: Array, a: Array, b: Vector3, tuning: PhysicsTuning) -> void:
		_h = h
		_a = a
		_b = b
		if tuning != null:
			_hl = tuning.pitch_length * 0.5
			_hw = tuning.pitch_width * 0.5
		queue_redraw()

	func _draw() -> void:
		var r := Rect2(Vector2.ZERO, size)
		draw_rect(r, Color(0.08, 0.28, 0.14, 0.52), true)
		var lc := Color(0.55, 0.96, 0.58, 0.85)
		draw_rect(r, lc, false, 1.5)
		draw_line(Vector2(r.size.x * 0.5, 0), Vector2(r.size.x * 0.5, r.size.y), lc, 1.5)
		draw_arc(r.size * 0.5, r.size.y * 0.18, 0, TAU, 20, lc, 1.5)
		var box_w := r.size.x * (16.5 / 105.0)
		var box_h := r.size.y * (40.32 / 68.0)
		draw_rect(Rect2(0, (r.size.y - box_h) * 0.5, box_w, box_h), lc, false, 1.2)
		draw_rect(Rect2(r.size.x - box_w, (r.size.y - box_h) * 0.5, box_w, box_h), lc, false, 1.2)

		for p in _h:
			if p is PlayerAgent and not p.is_sent_off:
				var pt := _world_to_radar(p.pos)
				draw_circle(pt, 4.0, Color("#36E2FF"))
		for p in _a:
			if p is PlayerAgent and not p.is_sent_off:
				var pt := _world_to_radar(p.pos)
				draw_circle(pt, 4.0, Color("#FF5438"))
		var bp := _world_to_radar(_b)
		draw_circle(bp, 4.6, Color("#FFE828"))
		draw_arc(bp, 4.6, 0, TAU, 12, Color.BLACK, 1.2)

	func _world_to_radar(w: Vector3) -> Vector2:
		var nx := clampf((w.x + _hl) / (2.0 * _hl), 0.0, 1.0)
		var nz := clampf((w.z + _hw) / (2.0 * _hw), 0.0, 1.0)
		return Vector2(nx * size.x, nz * size.y)
