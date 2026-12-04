class_name MatchController
extends Node3D

## Single authoritative orchestrator for Touchline '98 matches.
## Owns clock, score, match state machine, 22 PlayerAgents, BallSim, Referee,
## TeamTactics, GoalkeeperAI, ReplayBuffer, CelebrationDirector, CommentaryDirector,
## and all 8 internal reproducible test scenarios.

enum State {
	INTRO,
	KICKOFF,
	IN_PLAY,
	SET_PIECE,
	CELEBRATION,
	REPLAY,
	CARD_CUTSCENE,
	HALF_TIME,
	FULL_TIME,
	PENALTY_SHOOTOUT,
	PAUSED,
	POST_MATCH,
}

signal state_changed(new_state: int)
signal hud_event_banner(title: String, sub: String, color: Color, bio_player: Dictionary)
signal goal_overlay_changed(visible: bool, home_score: int, away_score: int, home_id: String, away_id: String, scorer: Dictionary)
signal card_overlay_changed(visible: bool, player_dict: Dictionary, card_type: int)
signal replay_overlay_changed(visible: bool, angle_idx: int)
signal match_completed(summary: Dictionary)
signal pause_menu_requested

var tuning: PhysicsTuning = null
var stadium: StadiumBuilder = null
var camera: BroadcastCamera = null
var ball: BallSim = null
var referee: Referee = null
var tactics: TeamTactics = null
var gk_ai: GoalkeeperAI = null
var replay_buf: ReplayBuffer = null
var celeb_dir: CelebrationDirector = null
var commentary: CommentaryDirector = null

var input_p1: PlayerInput = null
var input_p2: PlayerInput = null

var config: Dictionary = {}
var home_team: Dictionary = {}
var away_team: Dictionary = {}
var kit_info: Dictionary = {}
var stadium_cfg: Dictionary = {}

var home_players: Array[PlayerAgent] = []
var away_players: Array[PlayerAgent] = []
var all_players: Array[PlayerAgent] = []
var ref_rig: LowPolyPlayerBuilder.PlayerRig = null
var players_root: Node3D = null

var match_state: int = State.INTRO
var _state_before_pause: int = State.IN_PLAY
var half_index: int = 1 # 1=1st, 2=2nd, 3=ET1, 4=ET2, 5=PK
var kickoff_team: int = 0
var score_home: int = 0
var score_away: int = 0
var half_elapsed_s: float = 0.0
var half_real_duration_s: float = 150.0 # scaled from match_minutes (e.g. 5 min -> 150s/half)
var match_minute: int = 0
var subs_used: Array[int] = [0, 0]

# Active user cursors
var controlled_ids: Array[String] = ["", ""] # slot 0=P1, slot 1=P2
var _auto_switch_cooldown: float = 0.0

# Set piece / stoppage timers
var _state_timer: float = 0.0
var _set_piece_kind: String = ""
var _set_piece_team: int = 0
var _set_piece_spot: Vector3 = Vector3.ZERO
var _set_piece_taker: PlayerAgent = null
var _set_piece_power_charge: float = 0.0
var _card_actor: PlayerAgent = null
var _card_type_shown: int = 0
var _goal_side_x: float = 1.0
var _last_goal_scorer: Dictionary = {}

# Penalty shootout state
var pk_round: int = 0
var pk_turn: int = 0 # 0=home, 1=away
var pk_score: Array[int] = [0, 0]
var pk_kicks: Array[Array] = [[], []]

# Stats & highlights
var stats: Dictionary = {}
var highlights: Array[Dictionary] = []
var event_log: Array[MatchEvent] = []
var last_event_label: String = "READY"
var rng := RandomNumberGenerator.new()

var _headless_mode: bool = false
var _sim_accum: float = 0.0
var _active_scenario_id: int = 0


func _ready() -> void:
	tuning = load("res://data/physics_tuning.tres") as PhysicsTuning
	if tuning == null:
		tuning = PhysicsTuning.new()
	rng.seed = 19980528

	stadium = StadiumBuilder.new()
	add_child(stadium)
	players_root = Node3D.new()
	add_child(players_root)

	camera = BroadcastCamera.new()
	add_child(camera)

	commentary = CommentaryDirector.new()
	add_child(commentary)

	input_p1 = PlayerInput.new()
	input_p1.player_slot = 1
	input_p2 = PlayerInput.new()
	input_p2.player_slot = 2

	ball = BallSim.new(tuning)
	ball.woodwork_hit.connect(_on_ball_woodwork)
	ball.goal_line_crossed.connect(_on_ball_goal_line_crossed)
	ball.out_of_bounds.connect(_on_ball_out_of_bounds)
	ball.net_rippled.connect(_on_ball_net_rippled)

	referee = Referee.new()
	referee.foul_called.connect(_on_referee_foul)
	referee.offside_called.connect(_on_referee_offside)

	tactics = TeamTactics.new()
	gk_ai = GoalkeeperAI.new()
	gk_ai.shot_saved.connect(_on_gk_saved)
	replay_buf = ReplayBuffer.new()
	celeb_dir = CelebrationDirector.new()


func _notification(what: int) -> void:
	# Lifecycle: backgrounding freezes clock, physics, commentary; returning lands cleanly on Pause!
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_APPLICATION_PAUSED:
		if match_state in [State.KICKOFF, State.IN_PLAY, State.SET_PIECE, State.CELEBRATION, State.REPLAY, State.CARD_CUTSCENE]:
			pause_match()


func set_headless(v: bool) -> void:
	_headless_mode = v


func start_match(p_config: Dictionary) -> void:
	config = p_config.duplicate(true)
	var home_id := str(config.get("home_id", "PHR"))
	var away_id := str(config.get("away_id", "GAL"))
	home_team = TeamRepository.get_team(home_id).duplicate(true)
	away_team = TeamRepository.get_team(away_id).duplicate(true)
	kit_info = TeamRepository.resolve_kit_clash(
		home_team, away_team,
		str(config.get("home_kit_choice", "kit_home")),
		str(config.get("away_kit_choice", "kit_home"))
	)
	stadium_cfg = TeamRepository.get_stadium(str(config.get("stadium_id", "COURONNE_98")))
	if not _headless_mode:
		stadium.build_stadium(stadium_cfg, tuning)
		camera.setup(tuning)
		AudioBusSetup.play_menu_music(false)
		AudioBusSetup.start_crowd_ambient(true)

	ball.set_stadium_surface(float(stadium_cfg.get("roll_drag_mult", 1.0)), float(stadium_cfg.get("bounce_mult", 1.0)))

	score_home = 0
	score_away = 0
	half_index = 1
	kickoff_team = 0
	half_elapsed_s = 0.0
	match_minute = 0
	subs_used = [0, 0]
	half_real_duration_s = float(maxi(int(config.get("match_minutes", 5)), 1)) * 30.0 # 5 min match = 150s per half
	_active_scenario_id = int(config.get("scenario_id", 0))
	rng.seed = int(config.get("seed", 19980528))

	pk_round = 0
	pk_turn = 0
	pk_score = [0, 0]
	pk_kicks = [[], []]
	highlights.clear()
	event_log.clear()
	commentary.clear_history()
	commentary.is_replay_suppressed = false
	replay_buf.clear()

	stats = {
		"shots": [0, 0],
		"shots_on_target": [0, 0],
		"passes": [0, 0],
		"fouls": [0, 0],
		"corners": [0, 0],
		"yellow_cards": [0, 0],
		"red_cards": [0, 0],
		"possession_ticks": [1, 1],
	}

	_spawn_squads()
	goal_overlay_changed.emit(false, 0, 0, home_team["id"], away_team["id"], {})
	card_overlay_changed.emit(false, {}, 0)
	replay_overlay_changed.emit(false, 0)

	var drill := str(config.get("training_drill", ""))
	if not drill.is_empty():
		setup_training_drill(drill)
		return

	if _active_scenario_id > 0:
		run_scenario(_active_scenario_id)
		return

	_setup_kickoff(0)


func _spawn_squads() -> void:
	for c in players_root.get_children():
		c.queue_free()
	home_players.clear()
	away_players.clear()
	all_players.clear()

	for side in [0, 1]:
		var team_dict := home_team if side == 0 else away_team
		var pls: Array = team_dict.get("players", [])
		var outfield_kit: Dictionary = kit_info["home_kit"] if side == 0 else kit_info["away_kit"]
		var gk_kit: Dictionary = kit_info["home_gk"] if side == 0 else kit_info["away_gk"]
		for i in range(mini(11, pls.size())):
			var pa := PlayerAgent.new()
			pa.setup(pls[i], side, i)
			if not _headless_mode:
				var rig := LowPolyPlayerBuilder.build_player_rig(int(pls[i].get("height_cm", 180)))
				rig.set_kit_colors(
					gk_kit if pa.is_goalkeeper() else outfield_kit,
					str(pls[i].get("skin", "#E8B490")),
					str(pls[i].get("hair", "#241C18")),
					pa.number
				)
				players_root.add_child(rig)
				pa.rig = rig
			if side == 0:
				home_players.append(pa)
			else:
				away_players.append(pa)
			all_players.append(pa)

	# Referee rig (black kit) for card cutscenes
	if not _headless_mode:
		ref_rig = LowPolyPlayerBuilder.build_player_rig(181)
		ref_rig.set_kit_colors({"jersey": "#181A1E", "shorts": "#14161A", "socks": "#14161A", "pattern": "plain"}, "#D8A278", "#18181A", 0, true)
		ref_rig.visible = false
		players_root.add_child(ref_rig)


func _setup_kickoff(team_kicking: int) -> void:
	kickoff_team = team_kicking
	ball.reset_to_spot(Vector3.ZERO, BallSim.BallState.ROLLING)
	referee.clear_offside_snapshot()
	replay_buf.stop_replay()
	commentary.is_replay_suppressed = false
	goal_overlay_changed.emit(false, score_home, score_away, home_team["id"], away_team["id"], {})
	card_overlay_changed.emit(false, {}, 0)
	replay_overlay_changed.emit(false, 0)

	var h_pos := tactics.get_kickoff_positions(str(home_team.get("formation", "4-4-2")), 0, team_kicking == 0, tuning)
	var a_pos := tactics.get_kickoff_positions(str(away_team.get("formation", "4-4-2")), 1, team_kicking == 1, tuning)
	for i in range(home_players.size()):
		home_players[i].pos = h_pos[i]
		home_players[i].vel = Vector3.ZERO
		home_players[i].facing_yaw = PI * 0.5
		home_players[i].has_ball = false
		home_players[i].action_state = PlayerAgent.ActionState.IDLE
		home_players[i].anim_name = "idle"
		home_players[i].sync_rig(0.016)
	for i in range(away_players.size()):
		away_players[i].pos = a_pos[i]
		away_players[i].vel = Vector3.ZERO
		away_players[i].facing_yaw = -PI * 0.5
		away_players[i].has_ball = false
		away_players[i].action_state = PlayerAgent.ActionState.IDLE
		away_players[i].anim_name = "idle"
		away_players[i].sync_rig(0.016)

	if ref_rig != null:
		ref_rig.visible = false

	_assign_initial_cursors(team_kicking)
	if not _headless_mode:
		camera.snap_to_kickoff()
		stadium.update_ball_visual(ball.pos, ball.roll_basis, Vector3.ZERO, false)

	_set_state(State.KICKOFF)
	_state_timer = 0.85


func _assign_initial_cursors(preferred_team: int) -> void:
	controlled_ids = ["", ""]
	var play_mode := str(config.get("play_mode", "1p_cpu"))
	if play_mode == "cpu_cpu":
		_sync_cursor_slots()
		return
	var p1_side := int(config.get("p1_side", 0))
	var p1_pool := home_players if p1_side == 0 else away_players
	if p1_pool.size() > 10:
		controlled_ids[0] = p1_pool[10].id
	if play_mode == "1p_2p":
		var p2_side := 1 - p1_side
		var p2_pool := home_players if p2_side == 0 else away_players
		if p2_pool.size() > 10:
			controlled_ids[1] = p2_pool[10].id
	_sync_cursor_slots()


func _sync_cursor_slots() -> void:
	for p in all_players:
		if p.id == controlled_ids[0]:
			p.controller_slot = 1
		elif p.id == controlled_ids[1]:
			p.controller_slot = 2
		else:
			p.controller_slot = 0


func _set_state(new_st: int) -> void:
	match_state = new_st
	state_changed.emit(new_st)


func pause_match() -> void:
	if match_state == State.PAUSED or match_state == State.POST_MATCH:
		return
	_state_before_pause = match_state
	_set_state(State.PAUSED)
	if commentary != null:
		commentary.stop_all()
	pause_menu_requested.emit()


func resume_match() -> void:
	if match_state == State.PAUSED:
		_set_state(_state_before_pause)


func skip_replay_or_cutscene() -> void:
	if match_state == State.REPLAY:
		replay_buf.stop_replay()
		commentary.is_replay_suppressed = false
		replay_overlay_changed.emit(false, 0)
		_setup_kickoff(1 - _last_scoring_side())
	elif match_state == State.CELEBRATION:
		goal_overlay_changed.emit(false, score_home, score_away, home_team["id"], away_team["id"], {})
		if replay_buf.start_replay(5.0, _goal_side_x):
			commentary.is_replay_suppressed = true
			_set_state(State.REPLAY)
			replay_overlay_changed.emit(true, 0)
		else:
			_setup_kickoff(1 - _last_scoring_side())
	elif match_state == State.CARD_CUTSCENE:
		card_overlay_changed.emit(false, {}, 0)
		if ref_rig != null:
			ref_rig.visible = false
		_resume_after_foul()


func _last_scoring_side() -> int:
	return 0 if _goal_side_x > 0.0 else 1


func _process(delta: float) -> void:
	if _headless_mode or match_state == State.PAUSED or match_state == State.HALF_TIME or match_state == State.FULL_TIME or match_state == State.POST_MATCH:
		return

	# Check instant replay skip on touch/action button
	if match_state == State.REPLAY:
		if Input.is_action_just_pressed("act_pass") or Input.is_action_just_pressed("act_shoot") or Input.is_action_just_pressed("act_pause"):
			skip_replay_or_cutscene()
			return
		var rp := replay_buf.step_playback(delta, stadium, all_players)
		if bool(rp["done"]):
			skip_replay_or_cutscene()
			return
		var ang := int(rp["angle"])
		replay_overlay_changed.emit(true, ang)
		camera.set_cutscene_camera(BroadcastCamera.CamMode.REPLAY_GOAL if ang == 1 else BroadcastCamera.CamMode.REPLAY_BROADCAST, rp["ball_pos"], _goal_side_x)
		camera.step_camera(delta, rp["ball_pos"], Vector3.ZERO)
		return

	# Fixed 60Hz simulation tick decoupled from FPS (30 FPS / 60 FPS safe!)
	_sim_accum = minf(_sim_accum + delta, 0.1)
	var fixed_dt := 1.0 / 60.0
	while _sim_accum >= fixed_dt:
		_sim_accum -= fixed_dt
		step_simulation(fixed_dt)


func step_simulation(dt: float) -> void:
	if match_state == State.PAUSED or match_state == State.HALF_TIME or match_state == State.FULL_TIME or match_state == State.POST_MATCH:
		return

	if match_state == State.KICKOFF:
		_state_timer -= dt
		if not _headless_mode:
			camera.step_camera(dt, ball.pos, Vector3.ZERO)
		if _state_timer <= 0.0:
			_begin_kickoff_play()
		return

	if match_state == State.CELEBRATION:
		var side_team := home_players if _goal_side_x > 0.0 else away_players
		var done := celeb_dir.step(dt, side_team)
		if not _headless_mode and celeb_dir.scorer != null:
			camera.set_cutscene_camera(BroadcastCamera.CamMode.CELEBRATION_CORNER, celeb_dir.scorer.pos, _goal_side_x)
			camera.step_camera(dt, celeb_dir.scorer.pos, Vector3.ZERO)
		if done:
			skip_replay_or_cutscene()
		return

	if match_state == State.CARD_CUTSCENE:
		_state_timer -= dt
		if not _headless_mode and _card_actor != null:
			if ref_rig != null:
				ref_rig.update_animation(dt, 0.0, "ref_card", atan2(_card_actor.pos.x - ref_rig.position.x, _card_actor.pos.z - ref_rig.position.z))
			_card_actor.sync_rig(dt, true, true)
			camera.set_cutscene_camera(BroadcastCamera.CamMode.REFEREE_CARD, _card_actor.pos, 1.0)
			camera.step_camera(dt, _card_actor.pos, Vector3.ZERO)
		if _state_timer <= 0.0:
			skip_replay_or_cutscene()
		return

	if match_state == State.SET_PIECE:
		_step_set_piece(dt)
		return

	if match_state == State.PENALTY_SHOOTOUT:
		_step_penalty_shootout(dt)
		return

	# ---------------- IN_PLAY ----------------
	_advance_match_clock(dt)
	if match_state != State.IN_PLAY:
		return

	if _auto_switch_cooldown > 0.0:
		_auto_switch_cooldown = maxf(0.0, _auto_switch_cooldown - dt)

	# 1. Poll user inputs
	var play_mode := str(config.get("play_mode", "1p_cpu"))
	var p1_side := int(config.get("p1_side", 0))
	if play_mode != "cpu_cpu":
		var p1_agent := _find_agent(controlled_ids[0])
		var p1_has := (p1_agent != null and p1_agent.has_ball) or ball.owner_team == p1_side
		input_p1.poll_inputs(dt, p1_has, tuning, pause_match)
	if play_mode == "1p_2p":
		var p2_side := 1 - p1_side
		var p2_agent := _find_agent(controlled_ids[1])
		var p2_has := (p2_agent != null and p2_agent.has_ball) or ball.owner_team == p2_side
		input_p2.poll_inputs(dt, p2_has, tuning, pause_match)

	# 2. Cursor auto/semi switching (never hijacks while user holds explicit direction/action!)
	_update_active_cursors(play_mode, p1_side)

	# 3. Step user-controlled players
	if play_mode != "cpu_cpu":
		_step_user_agent(controlled_ids[0], input_p1, dt)
	if play_mode == "1p_2p":
		_step_user_agent(controlled_ids[1], input_p2, dt)

	# 4. Step Goalkeepers (both sides)
	var p1_gk_rush := (play_mode != "cpu_cpu" and input_p1.gk_rush_held)
	var p2_gk_rush := (play_mode == "1p_2p" and input_p2.gk_rush_held)
	var diff := str(config.get("difficulty", "normal"))
	if not home_players.is_empty():
		var h_rush := p1_gk_rush if p1_side == 0 else p2_gk_rush
		gk_ai.step_goalkeeper(home_players[0], ball, home_players, away_players, tuning, dt, rng, h_rush)
	if not away_players.is_empty():
		var a_rush := p1_gk_rush if p1_side == 1 else p2_gk_rush
		gk_ai.step_goalkeeper(away_players[0], ball, away_players, home_players, tuning, dt, rng, a_rush)

	# 5. Step AI teammates & opponents
	var h_mate_press := (play_mode != "cpu_cpu" and p1_side == 0 and input_p1.mate_press_held) or (play_mode == "1p_2p" and p1_side == 1 and input_p2.mate_press_held)
	var a_mate_press := (play_mode != "cpu_cpu" and p1_side == 1 and input_p1.mate_press_held) or (play_mode == "1p_2p" and p1_side == 0 and input_p2.mate_press_held)
	tactics.update_team_ai(0, home_team, home_players, away_players, ball, tuning, dt, diff, rng, controlled_ids, h_mate_press, _on_player_kick)
	tactics.update_team_ai(1, away_team, away_players, home_players, ball, tuning, dt, diff, rng, controlled_ids, a_mate_press, _on_player_kick)

	# 6. Step ball swept physics
	var allow_bounds := str(config.get("training_drill", "")).is_empty()
	ball.step(dt, allow_bounds)
	if match_state != State.IN_PLAY:
		return

	# 7. Ball possession / reception / tackle foul checks
	_resolve_ball_contacts_and_tackles(dt)
	referee.step_advantage(dt, ball, tuning)

	# Possession stats
	if ball.owner_team == 0:
		stats["possession_ticks"][0] += 1
	elif ball.owner_team == 1:
		stats["possession_ticks"][1] += 1

	# 8. Sync 3D visuals + record replay frame
	for p in all_players:
		p.sync_rig(dt)
	if not _headless_mode:
		stadium.update_ball_visual(ball.pos, ball.roll_basis, ball.predicted_landing, ball.show_landing_marker)
		camera.step_camera(dt, ball.pos, ball.vel)
	replay_buf.record_step(dt, ball, all_players)


func _begin_kickoff_play() -> void:
	_set_state(State.IN_PLAY)
	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_start")
	var pool := home_players if kickoff_team == 0 else away_players
	var kicker := pool[10] if pool.size() > 10 else pool[0]
	var mate := pool[9] if pool.size() > 9 else pool[1]
	var dir := (mate.pos - kicker.pos).normalized()
	ball.mark_touch(kicker.id, kickoff_team, dir * 10.5, Vector3.ZERO, false, true, mate.id, false)
	_emit_event(MatchEvent.create(MatchEvent.Type.KICKOFF, kicker.id, kickoff_team, "", match_minute, score_home, score_away, 0.1, Vector3.ZERO))


func _advance_match_clock(dt: float) -> void:
	if not str(config.get("training_drill", "")).is_empty():
		return
	half_elapsed_s += dt
	var ratio := clampf(half_elapsed_s / maxf(half_real_duration_s, 10.0), 0.0, 1.0)
	if half_index == 1:
		match_minute = int(ratio * 45.0)
		if half_elapsed_s >= half_real_duration_s:
			_trigger_half_time()
	elif half_index == 2:
		match_minute = 45 + int(ratio * 45.0)
		if half_elapsed_s >= half_real_duration_s:
			_trigger_full_time_or_et()
	elif half_index == 3:
		match_minute = 90 + int(ratio * 15.0)
		if half_elapsed_s >= half_real_duration_s * 0.35:
			half_index = 4
			half_elapsed_s = 0.0
			_setup_kickoff(1)
	elif half_index == 4:
		match_minute = 105 + int(ratio * 15.0)
		if half_elapsed_s >= half_real_duration_s * 0.35:
			_trigger_full_time_or_et()


func _trigger_half_time() -> void:
	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_end")
	_emit_event(MatchEvent.create(MatchEvent.Type.HALF_TIME, "", 0, "", 45, score_home, score_away, 0.0, Vector3.ZERO))
	_set_state(State.HALF_TIME)


func start_second_half() -> void:
	if half_index == 1:
		half_index = 2
		half_elapsed_s = 0.0
		_setup_kickoff(1)


func _trigger_full_time_or_et() -> void:
	if score_home == score_away and half_index == 2 and bool(config.get("extra_time", false)):
		half_index = 3
		half_elapsed_s = 0.0
		_setup_kickoff(0)
		return
	if score_home == score_away and bool(config.get("penalties", false)):
		_start_penalty_shootout()
		return
	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_end")
	_emit_event(MatchEvent.create(MatchEvent.Type.FULL_TIME, "", 0, "", match_minute, score_home, score_away, 0.0, Vector3.ZERO))
	_set_state(State.FULL_TIME)
	match_completed.emit(get_match_summary())


func _update_active_cursors(play_mode: String, p1_side: int) -> void:
	if play_mode == "cpu_cpu":
		return
	_update_side_cursor(0, p1_side, input_p1)
	if play_mode == "1p_2p":
		_update_side_cursor(1, 1 - p1_side, input_p2)
	_sync_cursor_slots()


func _update_side_cursor(slot_idx: int, team_idx: int, inp: PlayerInput) -> void:
	var pool := home_players if team_idx == 0 else away_players
	var cur := _find_agent(controlled_ids[slot_idx])

	# If teammate on our side currently holds ball, lock cursor to ball carrier
	if ball.owner_team == team_idx and not ball.owner_player_id.is_empty():
		var holder := _find_agent(ball.owner_player_id)
		if holder != null and not holder.is_goalkeeper():
			controlled_ids[slot_idx] = holder.id
			return

	# Check manual L1 switch request
	var want_switch := false
	if inp.buffered_cmd == PlayerInput.CommandKind.SWITCH_PLAYER:
		inp.consume_buffer()
		want_switch = true

	var mode := GameSettings.switch_mode
	# Never steal cursor away if user is issuing a clear direction/action unless manual L1 pressed
	if not want_switch:
		if mode == "manual":
			return
		if inp.has_explicit_direction_command():
			return
		if _auto_switch_cooldown > 0.0:
			return
		if mode == "semi" and ball.owner_team == team_idx:
			return

	# Pick player nearest to ball / best interception vector
	var best: PlayerAgent = null
	var best_score := 1e9
	for p in pool:
		if p.is_sent_off or p.is_goalkeeper():
			continue
		if want_switch and cur != null and p.id == cur.id:
			continue
		var future_ball := ball.pos + Vector3(ball.vel.x, 0.0, ball.vel.z) * 0.25
		var d := p.pos.distance_to(future_ball)
		if d < best_score:
			best_score = d
			best = p
	if best != null:
		controlled_ids[slot_idx] = best.id
		_auto_switch_cooldown = 0.35


func _step_user_agent(agent_id: String, inp: PlayerInput, dt: float) -> void:
	var p := _find_agent(agent_id)
	if p == null or p.is_sent_off:
		return
	var opp_pool := away_players if p.team_idx == 0 else home_players
	var tm_pool := home_players if p.team_idx == 0 else away_players
	var nearest_opp := _nearest_opp(p, opp_pool)

	var move3 := Vector3(inp.move_vec.x, 0.0, inp.move_vec.y)
	# Off-ball X press pulls active player toward ball carrier
	if not p.has_ball and inp.buffered_cmd == PlayerInput.CommandKind.PRESS_ACTIVE:
		inp.consume_buffer()
		var to_b := Vector3(ball.pos.x - p.pos.x, 0.0, ball.pos.z - p.pos.z)
		if to_b.length() > 0.3:
			move3 = to_b.normalized()

	PlayerMovement.step_player(p, move3, inp.sprint_held, ball, tuning, dt, rng, nearest_opp)

	# Execute buffered kick when player has ball OR ball is within one-touch foot-contact strike distance
	if inp.buffered_cmd != PlayerInput.CommandKind.NONE:
		var cmd := inp.buffered_cmd
		if cmd == PlayerInput.CommandKind.SLIDE_TACKLE and not p.has_ball:
			var tdir := move3 if move3.length() > 0.1 else (ball.pos - p.pos)
			PlayerMovement.start_slide_tackle(p, tdir, tuning)
			inp.consume_buffer()
		elif cmd in [PlayerInput.CommandKind.PASS_GROUND, PlayerInput.CommandKind.ONE_TWO_PASS, PlayerInput.CommandKind.THROUGH_BALL, PlayerInput.CommandKind.LOFT_CROSS, PlayerInput.CommandKind.SHOT, PlayerInput.CommandKind.CHIP_SHOT]:
			var dist_ball := Vector2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z).length()
			if p.has_ball or (ball.owner_player_id.is_empty() and dist_ball < 1.35 and ball.pos.y < 2.1):
				var payload := inp.consume_buffer()
				_on_player_kick(p, payload)


func _on_player_kick(p: PlayerAgent, payload: Dictionary) -> void:
	var tm_pool := home_players if p.team_idx == 0 else away_players
	var opp_pool := away_players if p.team_idx == 0 else home_players
	var nearest_opp := _nearest_opp(p, opp_pool)
	var res := PlayerMovement.execute_kick(p, payload, ball, tm_pool, opp_pool, tuning, rng, nearest_opp, GameSettings.pass_assist)

	var ev_kind := str(res["type"])
	if ev_kind == "PASS" or ev_kind == "CROSS":
		referee.on_pass_kicked(p, tm_pool, opp_pool, ball.pos)
		stats["passes"][p.team_idx] += 1
		if not _headless_mode:
			AudioBusSetup.play_sfx("kick_pass")
		_emit_event(MatchEvent.create(MatchEvent.Type.PASS_COMPLETED, p.id, p.team_idx, str(res["target_id"]), match_minute, score_home, score_away, 0.15, ball.pos))
	elif ev_kind == "THROUGH_BALL":
		referee.on_pass_kicked(p, tm_pool, opp_pool, ball.pos)
		stats["passes"][p.team_idx] += 1
		if not _headless_mode:
			AudioBusSetup.play_sfx("kick_pass")
		_emit_event(MatchEvent.create(MatchEvent.Type.THROUGH_BALL, p.id, p.team_idx, str(res["target_id"]), match_minute, score_home, score_away, 0.45, ball.pos))
	elif ev_kind == "SHOT":
		referee.clear_offside_snapshot()
		stats["shots"][p.team_idx] += 1
		if not _headless_mode:
			AudioBusSetup.play_sfx("kick_shot")
			if float(res["danger"]) > 0.55:
				AudioBusSetup.trigger_crowd_reaction("swell")
		_emit_event(MatchEvent.create(MatchEvent.Type.SHOT, p.id, p.team_idx, "", match_minute, score_home, score_away, float(res["danger"]), ball.pos))


func _resolve_ball_contacts_and_tackles(dt: float) -> void:
	# 1. Slide & standing tackle foul/dispossession check against current ball carrier
	if not ball.owner_player_id.is_empty():
		var carrier := _find_agent(ball.owner_player_id)
		if carrier != null:
			var defenders := away_players if carrier.team_idx == 0 else home_players
			for def_p in defenders:
				if def_p.is_sent_off or def_p.is_goalkeeper():
					continue
				if def_p.action_state == PlayerAgent.ActionState.TACKLE_SLIDE:
					if referee.evaluate_tackle_contact(def_p, carrier, ball, tuning):
						return
					# Clean slide ball win!
					if def_p.pos.distance_to(ball.pos) < 1.1:
						carrier.has_ball = false
						ball.mark_touch(def_p.id, def_p.team_idx, def_p.tackle_dir * 7.5, Vector3.ZERO, false, false)
						return
				elif def_p.pos.distance_to(ball.pos) < 0.88 and def_p.can_steal_or_touch():
					# Standing press steal
					var tkl_chance := clampf((def_p.stat("tackle") - carrier.stat("control") + 45.0) / 100.0, 0.15, 0.85)
					if rng.randf() < tkl_chance * dt * 8.0:
						carrier.has_ball = false
						ball.assign_dribble_control(def_p.id, def_p.team_idx)
						def_p.has_ball = true
						if not _headless_mode:
							AudioBusSetup.play_sfx("kick_trap")
						return
		return

	# 2. Loose ball reception (including offside participation check!)
	for p in all_players:
		if p.is_sent_off or p.is_goalkeeper():
			continue
		var opps := away_players if p.team_idx == 0 else home_players
		if PlayerMovement.try_receive_ball(p, ball, tuning, dt, rng, _nearest_opp(p, opps)):
			if referee.check_offside_interference(p):
				return
			if not _headless_mode:
				AudioBusSetup.play_sfx("kick_trap")
			return


# ---------------------------------------------------------------------------
# Ball & Referee Event Handlers
# ---------------------------------------------------------------------------
func _on_ball_woodwork(hit_pos: Vector3, impact_speed: float, shooter_id: String, shooter_team: int) -> void:
	if match_state != State.IN_PLAY:
		return
	if not _headless_mode:
		AudioBusSetup.play_sfx("post_clang")
		AudioBusSetup.trigger_crowd_reaction("groan")
		camera.trigger_shake(0.28)
	var actor := shooter_id if not shooter_id.is_empty() else ball.last_touch_player_id
	var ateam := shooter_team if shooter_team >= 0 else maxi(ball.last_touch_team, 0)
	_emit_event(MatchEvent.create(MatchEvent.Type.WOODWORK, actor, ateam, "", match_minute, score_home, score_away, 0.9, hit_pos))
	highlights.append({"minute": match_minute, "kind": "WOODWORK", "actor": _player_label_by_id(actor), "team": ateam})


func _on_ball_net_rippled(side_x: float) -> void:
	if not _headless_mode:
		AudioBusSetup.play_sfx("net_swish")
		stadium.trigger_net_ripple(side_x)


func _on_gk_saved(keeper_id: String, keeper_team: int, shooter_id: String, _shooter_team: int, caught: bool, hit_pos: Vector3) -> void:
	stats["shots_on_target"][1 - keeper_team] += 1
	if not _headless_mode:
		AudioBusSetup.trigger_crowd_reaction("swell" if not caught else "groan")
	var ev := MatchEvent.create(MatchEvent.Type.SAVE, keeper_id, keeper_team, shooter_id, match_minute, score_home, score_away, 0.85, hit_pos)
	_emit_event(ev)
	highlights.append({"minute": match_minute, "kind": "SAVE", "actor": _player_label_by_id(keeper_id), "team": keeper_team})


func _on_ball_goal_line_crossed(scoring_side: int, hit_pos: Vector3) -> void:
	if match_state != State.IN_PLAY and _active_scenario_id != 8:
		return

	# Check offside disallowed goal!
	if referee.is_offside_armed_for(ball.last_touch_player_id) or referee.is_offside_armed_for(ball.last_shot_player_id):
		var off_id := ball.last_shot_player_id if not ball.last_shot_player_id.is_empty() else ball.last_touch_player_id
		var off_p := _find_agent(off_id)
		_on_referee_offside(off_p, hit_pos, true)
		return

	# Valid GOAL CONFIRMED (single source of truth!)
	_goal_side_x = 1.0 if scoring_side == 0 else -1.0
	var is_own_goal := (ball.last_touch_team == (1 - scoring_side))
	var scorer_id := ball.last_touch_player_id
	if not is_own_goal and not ball.last_shot_player_id.is_empty() and ball.last_shot_team == scoring_side:
		scorer_id = ball.last_shot_player_id
	var scorer_agent := _find_agent(scorer_id)
	if scorer_agent == null:
		var pool := home_players if scoring_side == 0 else away_players
		scorer_agent = pool[10]
		scorer_id = scorer_agent.id

	if scoring_side == 0:
		score_home += 1
		stats["shots_on_target"][0] += 1
	else:
		score_away += 1
		stats["shots_on_target"][1] += 1

	var is_eq := (score_home == score_away)
	var is_late_win := (match_minute >= 75 and absf(score_home - score_away) == 1)

	var ev := MatchEvent.create(MatchEvent.Type.GOAL_CONFIRMED, scorer_id, scoring_side, "", match_minute, score_home, score_away, 1.0, hit_pos)
	ev.is_own_goal = is_own_goal
	ev.is_equalizer = is_eq
	ev.is_late_winner = is_late_win
	_emit_event(ev)

	_last_goal_scorer = scorer_agent.data.duplicate()
	_last_goal_scorer["minute"] = match_minute
	_last_goal_scorer["is_own_goal"] = is_own_goal
	highlights.append({
		"minute": match_minute,
		"kind": "OWN_GOAL" if is_own_goal else "GOAL",
		"actor": _player_label_by_id(scorer_id),
		"team": scoring_side,
		"score": "%d-%d" % [score_home, score_away],
	})

	if not _headless_mode:
		AudioBusSetup.play_sfx("net_swish")
		AudioBusSetup.trigger_crowd_reaction("goal")
		camera.trigger_shake(0.35)

	if _headless_mode and _active_scenario_id == 0:
		_setup_kickoff(1 - scoring_side)
		return

	# Enter Celebration -> Replay -> Kickoff
	celeb_dir.start_celebration(scorer_agent, is_eq, is_late_win, _goal_side_x, tuning, rng)
	_set_state(State.CELEBRATION)
	goal_overlay_changed.emit(true, score_home, score_away, home_team["id"], away_team["id"], _last_goal_scorer)


func _on_referee_offside(offender: PlayerAgent, spot: Vector3, was_disallowed_goal: bool = false) -> void:
	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_foul")
	var off_id := offender.id if offender != null else ""
	var off_team := offender.team_idx if offender != null else 0
	if was_disallowed_goal:
		_emit_event(MatchEvent.create(MatchEvent.Type.GOAL_DISALLOWED, off_id, off_team, "", match_minute, score_home, score_away, 0.7, spot))
		hud_event_banner.emit(GameSettings.tr_key("ev_disallowed"), "%d'" % match_minute, Color("#F2A824"), {})
	else:
		hud_event_banner.emit("OFFSIDE", "%d'" % match_minute, Color("#F2C824"), {})
	_begin_set_piece("free_kick", 1 - off_team, Vector3(clampf(spot.x, -48.0, 48.0), 0.0, clampf(spot.z, -30.0, 30.0)))


func _on_referee_foul(offender: PlayerAgent, _victim: PlayerAgent, card_type: int, spot: Vector3, is_penalty: bool) -> void:
	if offender == null:
		return
	stats["fouls"][offender.team_idx] += 1
	if card_type == 1:
		stats["yellow_cards"][offender.team_idx] += 1
	elif card_type >= 2:
		stats["yellow_cards"][offender.team_idx] += (1 if card_type == 3 else 0)
		stats["red_cards"][offender.team_idx] += 1

	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_foul")
		if card_type > 0:
			AudioBusSetup.play_sfx("card_whoosh")
			AudioBusSetup.trigger_crowd_reaction("groan")

	_set_piece_kind = "penalty" if is_penalty else "free_kick"
	_set_piece_team = 1 - offender.team_idx
	var def_gx := -tuning.pitch_length * 0.5 if offender.team_idx == 0 else tuning.pitch_length * 0.5
	var into := 1.0 if offender.team_idx == 0 else -1.0
	_set_piece_spot = Vector3(def_gx + into * tuning.penalty_spot_dist, 0.0, 0.0) if is_penalty else Vector3(clampf(spot.x, -48.0, 48.0), 0.0, clampf(spot.z, -30.0, 30.0))

	var foul_ev := MatchEvent.create(MatchEvent.Type.FOUL, offender.id, offender.team_idx, "", match_minute, score_home, score_away, 0.5, spot)
	_emit_event(foul_ev)

	if card_type > 0:
		var card_ev := MatchEvent.create(MatchEvent.Type.CARD, offender.id, offender.team_idx, "", match_minute, score_home, score_away, 0.8, spot)
		card_ev.card_type = card_type
		_emit_event(card_ev)
		highlights.append({"minute": match_minute, "kind": "RED_CARD" if card_type >= 2 else "YELLOW_CARD", "actor": _player_label_by_id(offender.id), "team": offender.team_idx})

		if not _headless_mode:
			_card_actor = offender
			_card_type_shown = card_type
			var pdata := offender.data.duplicate()
			pdata["yellow_cards"] = offender.yellow_cards
			pdata["red_card"] = offender.red_card
			# Position referee & player cleanly facing camera with touchline behind (1000274125.jpg)
			var scene_pos := Vector3(clampf(spot.x, -38.0, 38.0), 0.0, 12.0)
			offender.pos = scene_pos + Vector3(0.35, 0.0, 1.35)
			offender.facing_yaw = PI
			offender.vel = Vector3.ZERO
			offender.anim_name = "idle"
			if ref_rig != null:
				ref_rig.visible = true
				ref_rig.position = scene_pos
				ref_rig.show_ref_card(Color("#E62424") if card_type >= 2 else Color("#F5D624"))
				ref_rig.update_animation(0.016, 0.0, "ref_card", 0.0)
			_set_state(State.CARD_CUTSCENE)
			_state_timer = 2.6
			card_overlay_changed.emit(true, pdata, card_type)
			return

	_resume_after_foul()


func _resume_after_foul() -> void:
	if _card_actor != null and _card_actor.is_sent_off:
		_card_actor.sync_rig(0.016)
	_card_actor = null
	_begin_set_piece(_set_piece_kind, _set_piece_team, _set_piece_spot)


func _on_ball_out_of_bounds(kind: String, out_pos: Vector3, side_x: float, side_z: float) -> void:
	if match_state != State.IN_PLAY:
		return
	if not _headless_mode:
		AudioBusSetup.play_sfx("whistle_start")
	var last_team := maxi(ball.last_touch_team, 0)
	var restart_team := 1 - last_team
	var hl := tuning.pitch_length * 0.5
	var hw := tuning.pitch_width * 0.5

	if kind == "touchline":
		var spot := Vector3(clampf(out_pos.x, -hl + 1.5, hl - 1.5), 0.0, side_z * (hw - 0.15))
		_begin_set_piece("throw_in", restart_team, spot)
	else:
		# Goal line out: Corner if defending team touched last, Goal Kick if attacking team touched last
		var defending_team := 0 if side_x < 0.0 else 1
		if last_team == defending_team:
			var cz := (hw - 0.5) if out_pos.z >= 0.0 else -(hw - 0.5)
			stats["corners"][restart_team] += 1
			_begin_set_piece("corner", restart_team, Vector3(side_x * (hl - 0.5), 0.0, cz))
		else:
			_begin_set_piece("goal_kick", defending_team, Vector3(side_x * (hl - 5.5), 0.0, signf(out_pos.z) * 4.5))


func _begin_set_piece(kind: String, team_idx: int, spot: Vector3) -> void:
	_set_piece_kind = kind
	_set_piece_team = team_idx
	_set_piece_spot = spot
	_set_piece_power_charge = 0.0
	ball.reset_to_spot(spot, BallSim.BallState.DEAD)
	referee.clear_offside_snapshot()

	var pool := home_players if team_idx == 0 else away_players
	_set_piece_taker = pool[0] if kind == "goal_kick" else _nearest_available_outfield(pool, spot)
	if _set_piece_taker != null:
		_set_piece_taker.pos = spot - Vector3((1.0 if team_idx == 0 else -1.0) * 0.8, 0.0, 0.0)
		_set_piece_taker.vel = Vector3.ZERO
		_set_piece_taker.facing_yaw = atan2((1.0 if team_idx == 0 else -1.0), -spot.z * 0.04)
		_set_piece_taker.sync_rig(0.016)
		controlled_ids[0] = _set_piece_taker.id
		_sync_cursor_slots()

	if not _headless_mode:
		stadium.update_ball_visual(ball.pos, ball.roll_basis, Vector3.ZERO, false)
		if kind == "corner":
			camera.set_cutscene_camera(BroadcastCamera.CamMode.SET_PIECE_CORNER, spot, 1.0 if spot.x > 0.0 else -1.0)
		elif kind in ["free_kick", "penalty"]:
			camera.set_cutscene_camera(BroadcastCamera.CamMode.SET_PIECE_FK, spot, 1.0 if team_idx == 0 else -1.0)
		else:
			camera.mode = BroadcastCamera.CamMode.BROADCAST

	_set_state(State.SET_PIECE)
	_state_timer = 1.25
	var key := "ev_" + kind
	hud_event_banner.emit(GameSettings.tr_key(key), "", Color("#36E2FF"), {})


func _step_set_piece(dt: float) -> void:
	_state_timer -= dt
	if not _headless_mode:
		camera.step_camera(dt, _set_piece_spot, Vector3.ZERO)
	# Power bar pulse during Corner / Free Kick / Penalty
	_set_piece_power_charge = 0.5 + 0.45 * sin((1.25 - _state_timer) * 4.2)

	var p1_side := int(config.get("p1_side", 0))
	var play_mode := str(config.get("play_mode", "1p_cpu"))
	var user_takes := (play_mode != "cpu_cpu" and _set_piece_team == p1_side)
	var manual_kick := false
	if user_takes:
		input_p1.poll_inputs(dt, true, tuning, pause_match)
		if input_p1.buffered_cmd != PlayerInput.CommandKind.NONE:
			input_p1.consume_buffer()
			manual_kick = true

	if manual_kick or _state_timer <= 0.0:
		_execute_set_piece_kick()


func _execute_set_piece_kick() -> void:
	_set_state(State.IN_PLAY)
	if not _headless_mode:
		camera.mode = BroadcastCamera.CamMode.BROADCAST
		AudioBusSetup.play_sfx("kick_pass" if _set_piece_kind == "throw_in" else "kick_shot")
	var atk_sign := 1.0 if _set_piece_team == 0 else -1.0
	var taker := _set_piece_taker
	if taker == null:
		return
	var goal_c := Vector3(atk_sign * tuning.pitch_length * 0.5, 0.0, 0.0)
	var kick_dir := (goal_c - _set_piece_spot).normalized()
	var spd := 21.0
	var vy := 2.0

	if _set_piece_kind == "corner":
		var box_spot := Vector3(atk_sign * (tuning.pitch_length * 0.5 - 10.5), 0.0, rng.randf_range(-4.0, 4.0))
		kick_dir = (box_spot - _set_piece_spot).normalized()
		spd = lerpf(16.0, 23.0, _set_piece_power_charge)
		vy = 7.4
	elif _set_piece_kind == "penalty":
		var corner_z := rng.randf_range(-3.1, 3.1)
		kick_dir = (Vector3(atk_sign * tuning.pitch_length * 0.5, 0.0, corner_z) - _set_piece_spot).normalized()
		spd = 28.5
		vy = rng.randf_range(0.8, 3.6)
		stats["shots"][_set_piece_team] += 1
	elif _set_piece_kind == "throw_in":
		kick_dir = Vector3(atk_sign * 0.5, 0.0, -signf(_set_piece_spot.z) * 0.85).normalized()
		spd = 12.5
		vy = 3.2
	elif _set_piece_kind == "goal_kick":
		kick_dir = Vector3(atk_sign * 0.92, 0.0, rng.randf_range(-0.35, 0.35)).normalized()
		spd = 23.0
		vy = 6.8

	ball.release_to_play()
	ball.mark_touch(taker.id, _set_piece_team, Vector3(kick_dir.x * spd, vy, kick_dir.z * spd), Vector3.ZERO, _set_piece_kind == "penalty", _set_piece_kind != "penalty")


# ---------------------------------------------------------------------------
# Penalty Shootout
# ---------------------------------------------------------------------------
func _start_penalty_shootout() -> void:
	half_index = 5
	pk_round = 0
	pk_turn = 0
	pk_score = [0, 0]
	pk_kicks = [[], []]
	_set_state(State.PENALTY_SHOOTOUT)
	_state_timer = 0.75
	hud_event_banner.emit(GameSettings.tr_key("half_pk"), "", Color("#FFE838"), {})


func _step_penalty_shootout(dt: float) -> void:
	_state_timer -= dt
	if _state_timer > 0.0:
		return
	var scored := rng.randf() < 0.76
	pk_kicks[pk_turn].append(scored)
	if scored:
		pk_score[pk_turn] += 1
		if not _headless_mode:
			AudioBusSetup.play_sfx("net_swish")
			AudioBusSetup.trigger_crowd_reaction("goal")
	else:
		if not _headless_mode:
			AudioBusSetup.trigger_crowd_reaction("groan")

	if pk_turn == 0:
		pk_turn = 1
		_state_timer = 0.7
	else:
		pk_turn = 0
		pk_round += 1
		# Check mathematical clinch or sudden death resolution
		var rem := maxi(0, 5 - pk_round)
		var lead := absf(pk_score[0] - pk_score[1])
		if (pk_round >= 5 and pk_score[0] != pk_score[1]) or (pk_round < 5 and lead > float(rem)):
			_set_state(State.FULL_TIME)
			match_completed.emit(get_match_summary())
			return
		_state_timer = 0.8


# ---------------------------------------------------------------------------
# Substitutions & Training Drills
# ---------------------------------------------------------------------------
func apply_substitution(team_idx: int, on_pitch_idx: int, bench_idx: int) -> bool:
	if subs_used[team_idx] >= 3:
		return false
	var team_dict := home_team if team_idx == 0 else away_team
	var squad: Array = team_dict.get("players", [])
	if on_pitch_idx < 0 or on_pitch_idx >= 11 or bench_idx < 11 or bench_idx >= squad.size():
		return false
	var out_p := squad[on_pitch_idx] as Dictionary
	var in_p := squad[bench_idx] as Dictionary
	squad[on_pitch_idx] = in_p
	squad[bench_idx] = out_p
	subs_used[team_idx] += 1

	var pool := home_players if team_idx == 0 else away_players
	if on_pitch_idx < pool.size():
		var agent := pool[on_pitch_idx]
		var old_id := agent.id
		agent.setup(in_p, team_idx, on_pitch_idx)
		if agent.rig != null:
			var kit: Dictionary = (kit_info["home_gk"] if team_idx == 0 else kit_info["away_gk"]) if agent.is_goalkeeper() else (kit_info["home_kit"] if team_idx == 0 else kit_info["away_kit"])
			agent.rig.set_kit_colors(kit, str(in_p.get("skin", "#E8B490")), str(in_p.get("hair", "#241C18")), agent.number)
		_emit_event(MatchEvent.create(MatchEvent.Type.SUBSTITUTION, agent.id, team_idx, old_id, match_minute, score_home, score_away, 0.1, agent.pos))
	return true


func setup_training_drill(drill: String) -> void:
	config["training_drill"] = drill
	_setup_kickoff(0)
	_set_state(State.IN_PLAY)
	var h_gk := home_players[0]
	var a_gk := away_players[0]
	var striker := home_players[10]
	var winger := home_players[8] if home_players.size() > 8 else home_players[9]
	if drill == "shoot":
		striker.pos = Vector3(31.0, 0.0, 0.0)
		striker.facing_yaw = PI * 0.5
		ball.reset_to_spot(Vector3(31.6, 0.0, 0.0), BallSim.BallState.CONTROLLED_LOOSE)
		ball.assign_dribble_control(striker.id, 0)
		striker.has_ball = true
		a_gk.pos = Vector3(50.8, 0.0, 0.0)
	elif drill == "fk":
		_begin_set_piece("free_kick", 0, Vector3(29.0, 0.0, 3.5))
	elif drill == "ck":
		_begin_set_piece("corner", 0, Vector3(52.0, 0.0, 33.4))
	elif drill == "pk":
		_begin_set_piece("penalty", 0, Vector3(41.5, 0.0, 0.0))
	elif drill == "pass":
		striker.pos = Vector3(8.0, 0.0, 2.0)
		winger.pos = Vector3(16.0, 0.0, 12.0)
		ball.reset_to_spot(Vector3(8.5, 0.0, 2.0), BallSim.BallState.CONTROLLED_LOOSE)
		ball.assign_dribble_control(striker.id, 0)
		striker.has_ball = true
	controlled_ids[0] = striker.id
	_sync_cursor_slots()
	if not _headless_mode:
		camera.step_camera(0.05, ball.pos, Vector3.ZERO)


# ---------------------------------------------------------------------------
# 8 Internal Reproducible Test Scenarios (Section 1)
# ---------------------------------------------------------------------------
func run_scenario(scenario_id: int) -> void:
	_active_scenario_id = scenario_id
	_setup_kickoff(0)
	_set_state(State.IN_PLAY)
	var h_st := home_players[10]
	var h_cf2 := home_players[9]
	var h_cmf := home_players[6]
	var h_wing := home_players[8]
	var a_cb := away_players[2]
	var a_gk := away_players[0]

	match scenario_id:
		1: # 1. Center Kickoff (1000274122)
			_setup_kickoff(0)
			return
		2: # 2. Midfield ground pass exchange (1000274123)
			h_cmf.pos = Vector3(-4.5, 0.0, -2.5)
			h_cf2.pos = Vector3(4.5, 0.0, 4.0)
			h_st.pos = Vector3(11.0, 0.0, -6.5)
			a_cb.pos = Vector3(15.0, 0.0, 1.5)
			ball.reset_to_spot(Vector3(-4.0, 0.0, -2.4), BallSim.BallState.ROLLING)
			_on_player_kick(h_cmf, {"cmd": PlayerInput.CommandKind.PASS_GROUND, "dir": Vector2(0.85, 0.52).normalized(), "power": 0.45})
			controlled_ids[0] = h_cf2.id
		3: # 3. Through ball behind back line
			h_cmf.pos = Vector3(16.0, 0.0, 0.5)
			h_st.pos = Vector3(26.0, 0.0, 6.0)
			h_st.vel = Vector3(6.8, 0.0, 0.0)
			a_cb.pos = Vector3(29.0, 0.0, -2.0)
			ball.reset_to_spot(Vector3(16.5, 0.0, 0.5), BallSim.BallState.ROLLING)
			_on_player_kick(h_cmf, {"cmd": PlayerInput.CommandKind.THROUGH_BALL, "dir": Vector2(0.92, 0.36).normalized(), "power": 0.65})
			controlled_ids[0] = h_st.id
		4: # 4. Wing cross with landing X marker & header attack (1000274126)
			h_wing.pos = Vector3(42.0, 0.0, 24.0)
			h_st.pos = Vector3(41.5, 0.0, 1.5)
			a_gk.pos = Vector3(50.8, 0.0, 0.0)
			ball.reset_to_spot(Vector3(42.2, 0.0, 23.5), BallSim.BallState.ROLLING)
			_on_player_kick(h_wing, {"cmd": PlayerInput.CommandKind.LOFT_CROSS, "dir": Vector2(0.05, -1.0), "power": 0.72})
			controlled_ids[0] = h_st.id
		5: # 5. 1v1 breakaway & Goalkeeper save
			h_st.pos = Vector3(36.0, 0.0, 1.0)
			a_gk.pos = Vector3(49.5, 0.0, 0.4)
			ball.reset_to_spot(Vector3(36.6, 0.0, 1.0), BallSim.BallState.ROLLING)
			_on_player_kick(h_st, {"cmd": PlayerInput.CommandKind.SHOT, "dir": Vector2(1.0, 0.02), "power": 0.72})
			controlled_ids[0] = h_st.id
		6: # 6. Powerful shot hitting goalpost without false goal
			h_st.pos = Vector3(38.0, 0.0, 1.5)
			a_gk.pos = Vector3(50.5, 0.0, -1.8)
			ball.reset_to_spot(Vector3(38.5, 0.0, 1.5), BallSim.BallState.ROLLING)
			ball.mark_touch(h_st.id, 0, Vector3(26.5, 2.2, 4.10), Vector3.ZERO, true, false)
			controlled_ids[0] = h_st.id
		7: # 7. Foul & Red Card cutscene (1000274125)
			h_st.pos = Vector3(12.0, 0.0, 10.0)
			a_cb.pos = Vector3(11.4, 0.0, 10.5)
			referee.force_scenario_foul(a_cb, h_st, true, h_st.pos, tuning)
			if not _headless_mode and _card_actor != null:
				_card_actor.sync_rig(0.016, true, true)
				camera.set_cutscene_camera(BroadcastCamera.CamMode.REFEREE_CARD, _card_actor.pos, 1.0)
				camera.step_camera(0.05, _card_actor.pos, Vector3.ZERO)
			return
		8: # 8. Goal confirmed, Corner Flag celebration (1000274124) & Replay
			replay_buf.clear()
			h_st.pos = Vector3(37.0, 0.0, 1.2)
			a_gk.pos = Vector3(50.5, 0.0, -1.5)
			ball.reset_to_spot(Vector3(37.5, 0.0, 1.2), BallSim.BallState.ROLLING)
			ball.mark_touch(h_st.id, 0, Vector3(26.0, 1.8, -0.6), Vector3.ZERO, true, false)
			for _f in range(42):
				ball.step(1.0 / 60.0, false)
				h_st.pos += Vector3(4.2, 0.0, 0.0) * (1.0 / 60.0)
				h_st.anim_name = "sprint"
				replay_buf.record_step(1.0 / 60.0, ball, all_players)
			score_home = 1
			score_away = 1
			match_minute = 82
			_goal_side_x = 1.0
			_last_goal_scorer = h_st.data.duplicate()
			_last_goal_scorer["minute"] = 82
			celeb_dir.force_corner_celebration(h_st, 1.0, tuning)
			_set_state(State.CELEBRATION)
			goal_overlay_changed.emit(true, score_home, score_away, home_team["id"], away_team["id"], _last_goal_scorer)
			_emit_event(MatchEvent.create(MatchEvent.Type.GOAL_CONFIRMED, h_st.id, 0, "", 82, score_home, score_away, 1.0, Vector3(52.5, 1.0, 0.0)))
			return

	_sync_cursor_slots()
	for p in all_players:
		p.sync_rig(0.016)
	if not _headless_mode:
		camera.step_camera(0.05, ball.pos, ball.vel)
		stadium.update_ball_visual(ball.pos, ball.roll_basis, ball.predicted_landing, ball.show_landing_marker)


# ---------------------------------------------------------------------------
# Helpers & Telemetry
# ---------------------------------------------------------------------------
func _emit_event(ev: MatchEvent) -> void:
	event_log.append(ev)
	last_event_label = "%s (%s)" % [MatchEvent.Type.keys()[ev.type], _player_label_by_id(ev.actor_id)]
	if commentary != null:
		commentary.on_match_event(ev, home_team, away_team)


func _find_agent(pid: String) -> PlayerAgent:
	if pid.is_empty():
		return null
	for p in all_players:
		if p.id == pid:
			return p
	return null


func _nearest_opp(p: PlayerAgent, opps: Array[PlayerAgent]) -> float:
	var best := 99.0
	for o in opps:
		if not o.is_sent_off:
			best = minf(best, p.pos.distance_to(o.pos))
	return best


func _nearest_available_outfield(pool: Array[PlayerAgent], spot: Vector3) -> PlayerAgent:
	var best: PlayerAgent = null
	var bd := 1e9
	for p in pool:
		if p.is_sent_off or p.is_goalkeeper():
			continue
		var d := p.pos.distance_to(spot)
		if d < bd:
			bd = d
			best = p
	return best


func _player_label_by_id(pid: String) -> String:
	var a := _find_agent(pid)
	return str(a.data.get("name_en", pid)) if a != null else pid


func get_active_hud_snapshot() -> Dictionary:
	var p1_side := int(config.get("p1_side", 0))
	var p_left := _find_agent(controlled_ids[0])
	if p_left == null:
		p_left = _nearest_available_outfield(home_players, ball.pos)
	var p_right := _find_agent(controlled_ids[1]) if not controlled_ids[1].is_empty() else _nearest_available_outfield(away_players, ball.pos)
	var half_lbl := "half_%d" % mini(half_index, 2)
	if half_index == 3:
		half_lbl = "half_et1"
	elif half_index == 4:
		half_lbl = "half_et2"
	elif half_index == 5:
		half_lbl = "half_pk"

	var sec_disp := int(half_elapsed_s)
	var mm := int(sec_disp / 60)
	var ss := sec_disp % 60
	if match_state != State.KICKOFF:
		mm = match_minute
	var charge_r := input_p1.get_charge_ratio(tuning) if match_state == State.IN_PLAY else (_set_piece_power_charge if match_state == State.SET_PIECE else 0.0)

	return {
		"home_id": home_team.get("id", "PHR"),
		"away_id": away_team.get("id", "GAL"),
		"score_home": score_home,
		"score_away": score_away,
		"half_key": half_lbl,
		"clock_str": "%d:%02d" % [mm, ss],
		"left_player": p_left.data if p_left != null else {},
		"left_stamina": p_left.stamina if p_left != null else 1.0,
		"right_player": p_right.data if p_right != null else {},
		"right_stamina": p_right.stamina if p_right != null else 1.0,
		"charge_ratio": charge_r,
		"ball_pos": ball.pos,
		"home_players": home_players,
		"away_players": away_players,
		"p1_side": p1_side,
		"last_event": last_event_label,
	}


func get_match_summary() -> Dictionary:
	var t_ticks := maxi(int(stats["possession_ticks"][0]) + int(stats["possession_ticks"][1]), 1)
	var poss_h := int(round(float(stats["possession_ticks"][0]) / float(t_ticks) * 100.0))
	return {
		"home_id": home_team.get("id", "PHR"),
		"away_id": away_team.get("id", "GAL"),
		"score_home": score_home,
		"score_away": score_away,
		"pk_score": pk_score,
		"winner_side": 0 if (score_home > score_away or (score_home == score_away and pk_score[0] > pk_score[1])) else (1 if (score_away > score_home or pk_score[1] > pk_score[0]) else -1),
		"possession": [poss_h, 100 - poss_h],
		"shots": stats["shots"],
		"shots_on_target": stats["shots_on_target"],
		"passes": stats["passes"],
		"corners": stats["corners"],
		"fouls": stats["fouls"],
		"yellow_cards": stats["yellow_cards"],
		"red_cards": stats["red_cards"],
		"highlights": highlights,
	}
