class_name BallSim
extends RefCounted

## Single authoritative 3D football physics simulator with 6 discrete states,
## Magnus curve, turf/rain friction, 4-substep swept collision against posts/crossbar/net,
## whole-ball line detection, and airborne landing X predictor.

enum BallState {
	ROLLING,
	AIRBORNE,
	FOOT_CONTACT,
	CONTROLLED_LOOSE,
	KEEPER_HELD,
	DEAD,
}

signal woodwork_hit(pos: Vector3, impact_speed: float, shooter_id: String, shooter_team: int)
signal goal_line_crossed(scoring_side: int, pos: Vector3) # 0 = home scored (at +X), 1 = away scored (at -X)
signal out_of_bounds(kind: String, pos: Vector3, side_x: float, side_z: float) # "touchline", "goalline_out"
signal net_rippled(side_x: float)

var tuning: PhysicsTuning
var state: int = BallState.DEAD
var pos: Vector3 = Vector3(0, 0.11, 0)
var vel: Vector3 = Vector3.ZERO
var spin: Vector3 = Vector3.ZERO # rad/s (y = sidespin curl, x/z = topspin/backspin)
var roll_basis: Basis = Basis.IDENTITY

var owner_player_id: String = ""
var owner_team: int = -1
var last_touch_player_id: String = ""
var last_touch_team: int = -1
var prev_touch_player_id: String = ""
var prev_touch_team: int = -1
var last_shot_player_id: String = ""
var last_shot_team: int = -1
var is_shot_in_flight: bool = false
var is_pass_in_flight: bool = false
var pass_target_id: String = ""
var pass_is_through: bool = false
var roll_drag_mult: float = 1.0
var bounce_mult: float = 1.0

var predicted_landing: Vector3 = Vector3.ZERO
var show_landing_marker: bool = false
var _contact_flash_timer: float = 0.0
var _goal_scored_latch: bool = false
var _out_latched: bool = false
var _woodwork_cooldown: float = 0.0


func _init(p_tuning: PhysicsTuning) -> void:
	tuning = p_tuning
	reset_to_spot(Vector3.ZERO)


func reset_to_spot(spot: Vector3, new_state: int = BallState.ROLLING) -> void:
	pos = Vector3(spot.x, tuning.ball_radius, spot.z)
	vel = Vector3.ZERO
	spin = Vector3.ZERO
	state = new_state
	owner_player_id = ""
	owner_team = -1
	is_shot_in_flight = false
	is_pass_in_flight = false
	pass_target_id = ""
	pass_is_through = false
	show_landing_marker = false
	_goal_scored_latch = false
	_out_latched = false
	_contact_flash_timer = 0.0


func set_stadium_surface(p_roll_mult: float, p_bounce_mult: float) -> void:
	roll_drag_mult = p_roll_mult
	bounce_mult = p_bounce_mult


func mark_touch(player_id: String, team_idx: int, kick_vel: Vector3, kick_spin: Vector3 = Vector3.ZERO, is_shot: bool = false, is_pass: bool = false, target_id: String = "", through: bool = false) -> void:
	if player_id != last_touch_player_id and not last_touch_player_id.is_empty():
		prev_touch_player_id = last_touch_player_id
		prev_touch_team = last_touch_team
	last_touch_player_id = player_id
	last_touch_team = team_idx
	if is_shot:
		last_shot_player_id = player_id
		last_shot_team = team_idx
	vel = kick_vel
	spin = kick_spin
	is_shot_in_flight = is_shot
	is_pass_in_flight = is_pass
	pass_target_id = target_id
	pass_is_through = through
	owner_player_id = ""
	owner_team = -1
	_contact_flash_timer = 0.05
	state = BallState.FOOT_CONTACT
	_update_landing_prediction()


func assign_dribble_control(player_id: String, team_idx: int) -> void:
	if player_id != last_touch_player_id and not last_touch_player_id.is_empty():
		prev_touch_player_id = last_touch_player_id
		prev_touch_team = last_touch_team
	last_touch_player_id = player_id
	last_touch_team = team_idx
	owner_player_id = player_id
	owner_team = team_idx
	is_shot_in_flight = false
	is_pass_in_flight = false
	pass_target_id = ""
	state = BallState.CONTROLLED_LOOSE


func assign_keeper_hold(player_id: String, team_idx: int, hand_pos: Vector3) -> void:
	last_touch_player_id = player_id
	last_touch_team = team_idx
	owner_player_id = player_id
	owner_team = team_idx
	is_shot_in_flight = false
	is_pass_in_flight = false
	vel = Vector3.ZERO
	spin = Vector3.ZERO
	pos = hand_pos
	state = BallState.KEEPER_HELD
	show_landing_marker = false


func release_to_play() -> void:
	owner_player_id = ""
	owner_team = -1
	if pos.y > tuning.ball_radius + 0.05 or vel.y > 0.2:
		state = BallState.AIRBORNE
	else:
		state = BallState.ROLLING


func step(dt: float, allow_bounds_signals: bool = true) -> void:
	if state == BallState.DEAD or state == BallState.KEEPER_HELD:
		show_landing_marker = false
		return

	if _woodwork_cooldown > 0.0:
		_woodwork_cooldown = maxf(0.0, _woodwork_cooldown - dt)

	if _contact_flash_timer > 0.0:
		_contact_flash_timer -= dt
		if _contact_flash_timer <= 0.0:
			state = BallState.AIRBORNE if (pos.y > tuning.ball_radius + 0.05 or vel.y > 0.4) else BallState.ROLLING

	var substeps := maxi(tuning.swept_substeps, 1)
	var sub_dt := dt / float(substeps)
	for _s in range(substeps):
		_step_sub(sub_dt, allow_bounds_signals)
		if state == BallState.DEAD:
			break

	# Visual rotation from ground velocity
	var horiz := Vector3(vel.x, 0.0, vel.z)
	var spd := horiz.length()
	if spd > 0.05:
		var axis := Vector3.UP.cross(horiz).normalized()
		if axis.length_squared() > 0.5:
			roll_basis = Basis(axis, (spd * dt) / maxf(tuning.ball_radius, 0.05)) * roll_basis
			roll_basis = roll_basis.orthonormalized()

	_update_landing_prediction()


func _step_sub(dt: float, allow_bounds_signals: bool) -> void:
	var r := tuning.ball_radius
	var on_ground := pos.y <= r + 0.015 and vel.y <= 0.2

	if on_ground:
		pos.y = r
		if vel.y < 0.0:
			vel.y = 0.0
		var drag := tuning.grass_roll_drag * roll_drag_mult
		var hvel := Vector2(vel.x, vel.z)
		var hspd := hvel.length()
		if hspd > 0.001:
			var drop := drag * dt
			if hspd <= drop:
				vel.x = 0.0
				vel.z = 0.0
			else:
				var scale_f := (hspd - drop) / hspd
				vel.x *= scale_f
				vel.z *= scale_f
		spin *= exp(-2.5 * dt)
		if state == BallState.AIRBORNE:
			state = BallState.ROLLING
	else:
		# Gravity + aerodynamic drag + Magnus spin force
		vel.y -= tuning.gravity * dt
		var spd := vel.length()
		if spd > 0.05:
			vel -= vel * (tuning.air_drag * 0.018 * spd * dt)
			var magnus := spin.cross(vel) * tuning.magnus_coeff
			vel += magnus * dt
		if state == BallState.ROLLING:
			state = BallState.AIRBORNE

	var next_pos := pos + vel * dt

	# Ground bounce check
	if next_pos.y < r:
		next_pos.y = r
		if vel.y < -1.1:
			vel.y = -vel.y * tuning.ground_bounce_restitution * bounce_mult
			vel.x *= 0.88
			vel.z *= 0.88
		else:
			vel.y = 0.0

	# Swept collision against both goal frames (posts, crossbar, net)
	_collide_goal_frame(-1.0, next_pos)
	_collide_goal_frame(1.0, next_pos)

	pos = next_pos

	if allow_bounds_signals and not _goal_scored_latch and not _out_latched:
		_check_pitch_boundaries()


func _collide_goal_frame(dir_x: float, p: Vector3) -> void:
	var hl := tuning.pitch_length * 0.5
	var gx := dir_x * hl
	var half_gw := tuning.goal_width * 0.5
	var gh := tuning.goal_height
	var gd := tuning.goal_depth
	var pr := tuning.post_radius
	var br := tuning.ball_radius
	var hit_r := pr + br

	# 1. Two vertical goalposts: segment (gx, 0, ±half_gw) -> (gx, gh, ±half_gw)
	for sz in [-half_gw, half_gw]:
		var cy := clampf(p.y, 0.0, gh)
		var closest := Vector3(gx, cy, sz)
		var diff := p - closest
		var d := diff.length()
		if d < hit_r and d > 0.0001:
			var n := diff / d
			p = closest + n * hit_r
			var vn := vel.dot(n)
			if vn < 0.0:
				var impact := absf(vn)
				vel -= (1.0 + tuning.post_restitution) * vn * n
				if _woodwork_cooldown <= 0.0 and impact > 4.0:
					_woodwork_cooldown = 0.35
					woodwork_hit.emit(closest, impact, last_shot_player_id, last_shot_team)

	# 2. Horizontal crossbar: segment (gx, gh, -half_gw) -> (gx, gh, +half_gw)
	var cz := clampf(p.z, -half_gw, half_gw)
	var cb_closest := Vector3(gx, gh, cz)
	var cb_diff := p - cb_closest
	var cb_d := cb_diff.length()
	if cb_d < hit_r and cb_d > 0.0001:
		var n := cb_diff / cb_d
		p = cb_closest + n * hit_r
		var vn := vel.dot(n)
		if vn < 0.0:
			var impact := absf(vn)
			vel -= (1.0 + tuning.post_restitution) * vn * n
			if _woodwork_cooldown <= 0.0 and impact > 4.0:
				_woodwork_cooldown = 0.35
				woodwork_hit.emit(cb_closest, impact, last_shot_player_id, last_shot_team)

	# 3. Inside goal net containment (when ball is past goal line between posts)
	var past_line := (dir_x > 0.0 and p.x > gx) or (dir_x < 0.0 and p.x < gx)
	if past_line and absf(p.z) < half_gw and p.y < gh + 0.1:
		var back_x := gx + dir_x * (gd - br)
		if (dir_x > 0.0 and p.x > back_x) or (dir_x < 0.0 and p.x < back_x):
			p.x = back_x
			vel.x = -vel.x * tuning.net_damping
			vel.z *= 0.45
			vel.y *= 0.45
			net_rippled.emit(dir_x)
		if absf(p.z) > half_gw - br:
			p.z = signf(p.z) * (half_gw - br)
			vel.z = -vel.z * tuning.net_damping
			net_rippled.emit(dir_x)
		if p.y > gh - br:
			p.y = gh - br
			vel.y = -absf(vel.y) * tuning.net_damping
			net_rippled.emit(dir_x)


func _check_pitch_boundaries() -> void:
	var hl := tuning.pitch_length * 0.5
	var hw := tuning.pitch_width * 0.5
	var r := tuning.ball_radius
	var half_gw := tuning.goal_width * 0.5

	# Whole ball crosses goal line (abs(x) > hl + r)
	if absf(pos.x) > hl + r:
		if absf(pos.z) < half_gw - tuning.post_radius * 0.5 and pos.y < tuning.goal_height - tuning.post_radius * 0.2:
			_goal_scored_latch = true
			var scoring_side := 0 if pos.x > 0.0 else 1 # Home attacks +X, Away attacks -X
			net_rippled.emit(signf(pos.x))
			goal_line_crossed.emit(scoring_side, pos)
			return
		else:
			_out_latched = true
			out_of_bounds.emit("goalline_out", pos, signf(pos.x), signf(pos.z))
			return

	# Whole ball crosses touchline (abs(z) > hw + r)
	if absf(pos.z) > hw + r:
		_out_latched = true
		out_of_bounds.emit("touchline", pos, signf(pos.x), signf(pos.z))


func _update_landing_prediction() -> void:
	var r := tuning.ball_radius
	if pos.y > r + 0.55 or (state == BallState.AIRBORNE and vel.y > 1.2):
		var a := -0.5 * tuning.gravity
		var b := vel.y
		var c := pos.y - r
		var disc := b * b - 4.0 * a * c
		if disc >= 0.0:
			var t_land := (-b - sqrt(disc)) / (2.0 * a)
			if t_land > 0.08 and t_land < 4.5:
				predicted_landing = Vector3(
					clampf(pos.x + vel.x * t_land * 0.88, -53.0, 53.0),
					0.0,
					clampf(pos.z + vel.z * t_land * 0.88, -34.5, 34.5)
				)
				show_landing_marker = true
				return
	show_landing_marker = false
