class_name GoalkeeperAI
extends RefCounted

## Goalkeeper positioning, line-of-sight reaction timing, realistic dive reach,
## safe △ rush-out, catch vs parry vs rebound, and never catching behind the goal line.

signal shot_saved(keeper_id: String, keeper_team: int, shooter_id: String, shooter_team: int, caught: bool, pos: Vector3)

var _reaction_timer: Array[float] = [0.0, 0.0]
var _hold_timer: Array[float] = [0.0, 0.0]
var _dive_cooldown: Array[float] = [0.0, 0.0]


func step_goalkeeper(
	gk: PlayerAgent,
	ball: BallSim,
	teammates: Array[PlayerAgent],
	opponents: Array[PlayerAgent],
	tuning: PhysicsTuning,
	dt: float,
	rng: RandomNumberGenerator,
	user_rush_held: bool
) -> void:
	if gk == null or gk.is_sent_off:
		return

	var t_idx := gk.team_idx
	if _dive_cooldown[t_idx] > 0.0:
		_dive_cooldown[t_idx] = maxf(0.0, _dive_cooldown[t_idx] - dt)

	var own_goal_x := -tuning.pitch_length * 0.5 if t_idx == 0 else tuning.pitch_length * 0.5
	var into_pitch := 1.0 if t_idx == 0 else -1.0
	var goal_center := Vector3(own_goal_x, 0.0, 0.0)

	# 1. Holding ball -> realistic release / punt / throw to open teammate
	if ball.state == BallSim.BallState.KEEPER_HELD and ball.owner_player_id == gk.id:
		gk.vel = Vector3.ZERO
		gk.facing_yaw = atan2(into_pitch, 0.0)
		ball.pos = gk.pos + Vector3(into_pitch * 0.45, 1.05, 0.0)
		_hold_timer[t_idx] += dt
		if _hold_timer[t_idx] >= 0.72:
			_hold_timer[t_idx] = 0.0
			_distribute_ball(gk, ball, teammates, opponents, tuning, into_pitch)
		return

	# Reset hold timer if not holding
	_hold_timer[t_idx] = 0.0

	# If currently mid-dive, finish dive physics
	if gk.action_state == PlayerAgent.ActionState.KEEPER_DIVE:
		PlayerMovement.step_player(gk, Vector3.ZERO, false, ball, tuning, dt, rng, 99.0)
		return

	var dist_ball_to_goal := ball.pos.distance_to(goal_center)
	var ball_heading_to_goal := (ball.vel.x * into_pitch < -2.0)

	# 2. Shot reaction & save interception
	if ball.is_shot_in_flight and ball_heading_to_goal and dist_ball_to_goal < 28.0:
		var time_to_line := absf(own_goal_x - ball.pos.x) / maxf(absf(ball.vel.x), 1.0)
		if time_to_line < 0.75:
			_attempt_save(gk, ball, tuning, rng, own_goal_x, into_pitch)
			return

	# 3. Close loose ball sweep or user △ GK rush-out (with safety clamp)
	var target_pos := _compute_arc_position(ball.pos, own_goal_x, into_pitch, tuning)
	var rush_active := user_rush_held and ball.owner_team != t_idx
	if rush_active:
		# Safe GK rush clamp: never leave box dangerously past 24m unless ball is right there
		var clamp_x_dist := clampf(absf(ball.pos.x - own_goal_x), 1.5, 22.0)
		target_pos = Vector3(own_goal_x + into_pitch * clamp_x_dist, 0.0, clampf(ball.pos.z, -16.0, 16.0))
	elif ball.owner_player_id.is_empty() and dist_ball_to_goal < 14.5 and ball.pos.y < 1.8 and not ball.is_shot_in_flight:
		# Sweep loose ball in penalty box
		target_pos = Vector3(ball.pos.x, 0.0, ball.pos.z)

	var to_target := target_pos - gk.pos
	to_target.y = 0.0
	var move_dir := to_target.normalized() if to_target.length() > 0.25 else Vector3.ZERO
	var want_sprint := rush_active or to_target.length() > 2.2
	PlayerMovement.step_player(gk, move_dir, want_sprint, ball, tuning, dt, rng, 99.0)

	# Face the ball
	var look := Vector3(ball.pos.x - gk.pos.x, 0.0, ball.pos.z - gk.pos.z)
	if look.length() > 0.2:
		gk.facing_yaw = atan2(look.x, look.z)

	# Catch loose ground ball inside own 18-yard box if close
	if ball.owner_player_id.is_empty() and ball.state != BallSim.BallState.DEAD and gk.pos.distance_to(Vector3(ball.pos.x, 0.0, ball.pos.z)) < 1.15 and ball.pos.y < 1.8:
		# CRITICAL: NEVER catch a ball already past the goal line!
		if absf(ball.pos.x) < tuning.pitch_length * 0.5 - tuning.ball_radius * 0.3:
			var in_own_box := absf(ball.pos.x - own_goal_x) < tuning.penalty_area_depth and absf(ball.pos.z) < tuning.penalty_area_width * 0.5
			if in_own_box:
				gk.has_ball = false
				ball.assign_keeper_hold(gk.id, t_idx, gk.pos + Vector3(into_pitch * 0.45, 1.05, 0.0))
				_hold_timer[t_idx] = 0.0


func _compute_arc_position(ball_pos: Vector3, own_goal_x: float, into_pitch: float, tuning: PhysicsTuning) -> Vector3:
	var gx := own_goal_x + into_pitch * 1.6
	var gz := clampf(ball_pos.z * 0.24, -tuning.goal_width * 0.38, tuning.goal_width * 0.38)
	# Advance slightly if ball is far away
	var ball_dist := absf(ball_pos.x - own_goal_x)
	if ball_dist > 32.0:
		gx = own_goal_x + into_pitch * clampf(ball_dist * 0.14, 2.2, 7.5)
	return Vector3(gx, 0.0, gz)


func _attempt_save(gk: PlayerAgent, ball: BallSim, tuning: PhysicsTuning, rng: RandomNumberGenerator, own_goal_x: float, into_pitch: float) -> void:
	# CRITICAL: Do NOT save balls whose whole center has already crossed into the net!
	if absf(ball.pos.x) >= tuning.pitch_length * 0.5:
		return

	var dist_to_ball := Vector2(ball.pos.x - gk.pos.x, ball.pos.z - gk.pos.z).length()
	var gk_stat := clampf((gk.stat("goalkeeping") - 55.0) / 45.0, 0.0, 1.0)
	var ball_spd := ball.vel.length()

	# Predict ball intersection at keeper's X plane
	var dx := gk.pos.x - ball.pos.x
	var t_reach := clampf(dx / (ball.vel.x if absf(ball.vel.x) > 0.5 else -into_pitch * 10.0), 0.0, 0.55)
	var pred_z := ball.pos.z + ball.vel.z * t_reach
	var pred_y := maxf(tuning.ball_radius, ball.pos.y + ball.vel.y * t_reach - 0.5 * tuning.gravity * t_reach * t_reach)
	var lateral_gap := pred_z - gk.pos.z

	# Dive or reposition toward predicted line
	var max_dive_reach := lerpf(1.75, 2.55, gk_stat)
	if _dive_cooldown[gk.team_idx] <= 0.0 and absf(lateral_gap) > 0.55 and t_reach < 0.38:
		var dive_speed := lerpf(5.8, 8.2, gk_stat)
		gk.action_state = PlayerAgent.ActionState.KEEPER_DIVE
		gk.state_timer = 0.42
		gk.vel = Vector3(0.0, 0.0, signf(lateral_gap) * dive_speed)
		gk.anim_name = "keeper_dive_r" if lateral_gap * into_pitch > 0.0 else "keeper_dive_l"
		if gk.rig != null:
			gk.rig.trigger_action(gk.anim_name, 0.42)
		_dive_cooldown[gk.team_idx] = 0.65
	else:
		var step_dir := Vector3(0.0, 0.0, signf(lateral_gap)).normalized() if absf(lateral_gap) > 0.12 else Vector3.ZERO
		gk.pos += step_dir * lerpf(4.8, 6.6, gk_stat) * 0.016

	# Check physical hand contact within realistic reach (never impossible warp across goal)
	var reach_r := lerpf(0.95, 1.45, gk_stat)
	if gk.action_state == PlayerAgent.ActionState.KEEPER_DIVE:
		reach_r = max_dive_reach * 0.62

	if dist_to_ball <= reach_r and pred_y <= 2.42 and absf(ball.pos.x) < tuning.pitch_length * 0.5 - tuning.ball_radius * 0.25:
		var catch_chance := clampf(0.75 * gk_stat - (ball_spd - 20.0) * 0.03, 0.12, 0.85)
		var shooter_id := ball.last_shot_player_id
		var shooter_team := ball.last_shot_team
		if rng.randf() < catch_chance and ball_spd < 26.0:
			ball.assign_keeper_hold(gk.id, gk.team_idx, gk.pos + Vector3(into_pitch * 0.45, 1.05, 0.0))
			_hold_timer[gk.team_idx] = 0.0
			shot_saved.emit(gk.id, gk.team_idx, shooter_id, shooter_team, true, ball.pos)
		else:
			# Parry laterally/forward away from goal mouth (never backward into own goal!)
			var out_z := signf(ball.pos.z - gk.pos.z)
			if absf(out_z) < 0.2:
				out_z = 1.0 if rng.randf() < 0.5 else -1.0
			var parry_dir := Vector3(into_pitch * 0.72, 0.25, out_z * 0.68).normalized()
			var parry_spd := clampf(ball_spd * 0.42, 7.0, 14.5)
			ball.mark_touch(gk.id, gk.team_idx, parry_dir * parry_spd, Vector3.ZERO, false, false)
			shot_saved.emit(gk.id, gk.team_idx, shooter_id, shooter_team, false, ball.pos)


func _distribute_ball(gk: PlayerAgent, ball: BallSim, teammates: Array[PlayerAgent], opponents: Array[PlayerAgent], tuning: PhysicsTuning, into_pitch: float) -> void:
	var best_tm: PlayerAgent = null
	var best_score := -1e9
	for tm in teammates:
		if tm == gk or tm.is_sent_off:
			continue
		var d := gk.pos.distance_to(tm.pos)
		if d < 10.0 or d > 44.0:
			continue
		var min_opp := 99.0
		for opp in opponents:
			if not opp.is_sent_off:
				min_opp = minf(min_opp, tm.pos.distance_to(opp.pos))
		var sc := minf(min_opp, 12.0) * 1.5 - absf(d - 24.0) * 0.25
		if sc > best_score:
			best_score = sc
			best_tm = tm

	var dir := Vector3(into_pitch, 0.0, 0.0)
	var spd := 19.5
	var vy := 4.5
	var tid := ""
	if best_tm != null:
		var delta := (best_tm.pos + Vector3(into_pitch * 2.0, 0.0, 0.0)) - gk.pos
		delta.y = 0.0
		var dist := maxf(delta.length(), 4.0)
		dir = delta.normalized()
		spd = clampf(dist * 0.68, 13.0, 24.0)
		vy = 4.2 if dist > 22.0 else 1.2
		tid = best_tm.id

	if gk.rig != null:
		gk.rig.trigger_action("pass", 0.30)
	ball.release_to_play()
	ball.mark_touch(gk.id, gk.team_idx, Vector3(dir.x * spd, vy, dir.z * spd), Vector3.ZERO, false, true, tid, false)
