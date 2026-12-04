class_name PlayerMovement
extends RefCounted

## Handles weighted locomotion, discrete-touch dribbling, sprint knock-on,
## first-touch control under pressure, foot-contact kick execution, headers/volleys, and tackles.


static func step_player(
	p: PlayerAgent,
	move_dir_world: Vector3,
	want_sprint: bool,
	ball: BallSim,
	tuning: PhysicsTuning,
	dt: float,
	rng: RandomNumberGenerator,
	nearest_opponent_dist: float
) -> void:
	if p.is_sent_off:
		return

	# Vertical jump / header arc
	if p.jump_y > 0.0 or p.jump_vy > 0.0:
		p.jump_vy -= tuning.gravity * dt
		p.jump_y += p.jump_vy * dt
		if p.jump_y <= 0.0:
			p.jump_y = 0.0
			p.jump_vy = 0.0

	# Active timers & recovery
	if p.one_two_runner_timer > 0.0:
		p.one_two_runner_timer = maxf(0.0, p.one_two_runner_timer - dt)

	if p.state_timer > 0.0:
		p.state_timer = maxf(0.0, p.state_timer - dt)
		if p.action_state == PlayerAgent.ActionState.TACKLE_SLIDE:
			p.vel = p.tackle_dir * tuning.slide_tackle_speed * (0.45 + 0.55 * (p.state_timer / maxf(tuning.slide_tackle_duration_s, 0.01)))
			p.pos += p.vel * dt
			_clamp_to_pitch_margin(p, tuning)
			p.anim_name = "tackle"
			if p.state_timer == 0.0:
				p.action_state = PlayerAgent.ActionState.SLIDE_RECOVER
				p.state_timer = tuning.slide_recovery_s
				p.anim_name = "stumble"
			return
		elif p.action_state == PlayerAgent.ActionState.SLIDE_RECOVER or p.action_state == PlayerAgent.ActionState.STUMBLE:
			p.vel = p.vel.move_toward(Vector3.ZERO, 16.0 * dt)
			p.pos += p.vel * dt
			p.anim_name = "stumble"
			if p.state_timer == 0.0:
				p.action_state = PlayerAgent.ActionState.IDLE
				p.anim_name = "idle"
			return
		elif p.action_state == PlayerAgent.ActionState.KEEPER_DIVE:
			p.pos += p.vel * dt
			p.vel = p.vel.move_toward(Vector3.ZERO, 9.0 * dt)
			_clamp_to_pitch_margin(p, tuning)
			if p.state_timer == 0.0:
				p.action_state = PlayerAgent.ActionState.IDLE
				p.anim_name = "idle"
			return

	# Stamina & effective speed
	var spd_stat := lerpf(0.86, 1.15, (p.stat("speed") - 50.0) / 50.0)
	var stam_factor := lerpf(0.76, 1.0, p.stamina)
	var is_sprinting := want_sprint and move_dir_world.length() > 0.25 and p.stamina > 0.16
	if is_sprinting:
		var drain := lerpf(0.055, 0.025, (p.stat("stamina") - 50.0) / 50.0)
		p.stamina = maxf(0.14, p.stamina - drain * dt)
	else:
		p.stamina = minf(1.0, p.stamina + 0.016 * dt)

	var max_spd := (tuning.base_sprint_speed if is_sprinting else tuning.base_jog_speed) * spd_stat * stam_factor
	if p.has_ball:
		max_spd *= 0.94 if is_sprinting else 0.92

	var target_vel := Vector3.ZERO
	if move_dir_world.length() > 0.05:
		var m_norm := Vector3(move_dir_world.x, 0.0, move_dir_world.z).normalized()
		var mag := clampf(move_dir_world.length(), 0.0, 1.0)
		target_vel = m_norm * max_spd * mag

		# Smooth weighted turning with turn inertia
		var desired_yaw := atan2(m_norm.x, m_norm.z)
		var angle_diff := wrapf(desired_yaw - p.facing_yaw, -PI, PI)
		var turn_rate := tuning.turn_inertia_rate * (0.72 if is_sprinting else 1.0)
		p.facing_yaw = wrapf(p.facing_yaw + clampf(angle_diff, -turn_rate * dt, turn_rate * dt), -PI, PI)
		# Sharp cut slows momentum briefly
		var align_factor := clampf(cos(angle_diff * 0.5), 0.35, 1.0)
		var accel := 20.0 * align_factor
		p.vel = p.vel.move_toward(target_vel, accel * dt)

		var cur_spd := Vector2(p.vel.x, p.vel.z).length()
		if absf(angle_diff) > 1.35 and cur_spd > 4.0:
			p.action_state = PlayerAgent.ActionState.TURN
			p.anim_name = "turn"
		elif is_sprinting:
			p.action_state = PlayerAgent.ActionState.SPRINT
			p.anim_name = "sprint"
		else:
			p.action_state = PlayerAgent.ActionState.JOG
			p.anim_name = "jog"
	else:
		p.vel = p.vel.move_toward(Vector3.ZERO, 22.0 * dt)
		if Vector2(p.vel.x, p.vel.z).length() > 1.2:
			p.action_state = PlayerAgent.ActionState.STOP
			p.anim_name = "stop"
		else:
			p.action_state = PlayerAgent.ActionState.IDLE
			p.anim_name = "idle"

	p.pos += p.vel * dt
	_clamp_to_pitch_margin(p, tuning)

	# Discrete-touch dribbling (never glued to player center!)
	if p.has_ball and ball.owner_player_id == p.id and ball.state == BallSim.BallState.CONTROLLED_LOOSE:
		p.dribble_touch_timer -= dt
		var dist_to_ball := Vector2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z).length()
		var fwd := p.get_forward_dir()
		if p.dribble_touch_timer <= 0.0 or dist_to_ball > 1.35:
			var interval := tuning.dribble_touch_interval_s * (1.28 if is_sprinting else 0.95)
			p.dribble_touch_timer = interval
			var ctl_norm := clampf((p.stat("control") - 50.0) / 50.0, 0.0, 1.0)
			var knock := (tuning.sprint_knock_dist if is_sprinting else tuning.dribble_touch_dist) * lerpf(1.18, 0.88, ctl_norm)
			var pressure_err := (0.28 if nearest_opponent_dist < 1.8 else 0.06) * (1.0 - ctl_norm * 0.65)
			var jitter := Vector3(rng.randfn(0.0, pressure_err), 0.0, rng.randfn(0.0, pressure_err))
			var target_ball_spot := p.pos + fwd * (0.48 + knock * 0.45) + jitter
			var move_step := Vector2(p.vel.x, p.vel.z).length()
			var push_spd := maxf(move_step * (1.28 if is_sprinting else 1.12), 2.8)
			var dir_to_spot := (target_ball_spot - Vector3(ball.pos.x, 0.0, ball.pos.z))
			dir_to_spot.y = 0.0
			if dir_to_spot.length() > 0.05:
				ball.vel = dir_to_spot.normalized() * push_spd
				ball.pos.y = tuning.ball_radius
			# Keep ball within playable touch radius if drifting too far
			if dist_to_ball > 2.2:
				p.has_ball = false
				ball.release_to_play()


## Evaluates first-touch reception when a loose/passing ball enters a player's foot/head zone.
static func try_receive_ball(
	p: PlayerAgent,
	ball: BallSim,
	tuning: PhysicsTuning,
	dt: float,
	rng: RandomNumberGenerator,
	nearest_opponent_dist: float
) -> bool:
	if not p.can_steal_or_touch() or ball.state == BallSim.BallState.DEAD or ball.state == BallSim.BallState.KEEPER_HELD:
		return false
	if ball.state == BallSim.BallState.FOOT_CONTACT and ball.last_touch_player_id == p.id:
		return false

	var flat_dist := Vector2(ball.pos.x - p.pos.x, ball.pos.z - p.pos.z).length()
	var reach := 1.02 if p.action_state == PlayerAgent.ActionState.TACKLE_SLIDE else 0.82
	if flat_dist > reach:
		return false
	if ball.pos.y > 2.25:
		return false

	# If ball is head-height (1.35..2.25), trigger header impulse or chest trap
	if ball.pos.y > 1.25:
		if p.jump_y < 0.15 and ball.pos.y > 1.55:
			p.jump_vy = 3.8
		p.action_state = PlayerAgent.ActionState.HEADER
		p.anim_name = "header"
		if p.rig != null:
			p.rig.trigger_action("header", 0.30)
		var ctl := clampf((p.stat("control") - 45.0) / 55.0, 0.0, 1.0)
		var drop_dir := p.get_forward_dir()
		ball.mark_touch(p.id, p.team_idx, drop_dir * lerpf(4.5, 3.0, ctl) + Vector3(0, -1.2, 0), Vector3.ZERO, false, false)
		return true

	# Ground / low-waist reception
	var incoming_spd := Vector2(ball.vel.x, ball.vel.z).length()
	var ctl_norm := clampf((p.stat("control") - 45.0) / 55.0, 0.0, 1.0)
	var pressure := clampf((2.4 - nearest_opponent_dist) / 2.4, 0.0, 1.0)
	var bad_touch_prob := clampf((incoming_spd - 14.0) * 0.025 + pressure * 0.25 - ctl_norm * 0.30, 0.02, 0.48)

	if p.rig != null:
		p.rig.trigger_action("receive", 0.20)

	if rng.randf() < bad_touch_prob and incoming_spd > 9.5:
		# Heavy first touch leaves ball momentarily loose ahead
		var bounce_dir := (p.get_forward_dir() + Vector3(rng.randfn(0, 0.35), 0, rng.randfn(0, 0.35))).normalized()
		ball.mark_touch(p.id, p.team_idx, bounce_dir * lerpf(5.8, 3.6, ctl_norm), Vector3.ZERO, false, false)
		p.has_ball = false
	else:
		p.has_ball = true
		p.dribble_touch_timer = 0.10
		ball.assign_dribble_control(p.id, p.team_idx)
		ball.pos = Vector3(p.pos.x, tuning.ball_radius, p.pos.z) + p.get_forward_dir() * 0.42
		ball.vel = Vector3(p.vel.x, 0.0, p.vel.z) * 0.95
	return true


## Executes queued kick immediately on foot-contact window (passes, through balls, crosses, shots, headers, volleys).
static func execute_kick(
	p: PlayerAgent,
	cmd_dict: Dictionary,
	ball: BallSim,
	teammates: Array[PlayerAgent],
	opponents: Array[PlayerAgent],
	tuning: PhysicsTuning,
	rng: RandomNumberGenerator,
	nearest_opp_dist: float,
	assist_mode: String
) -> Dictionary:
	var cmd: int = int(cmd_dict.get("cmd", PlayerInput.CommandKind.NONE))
	var raw_dir2: Vector2 = cmd_dict.get("dir", Vector2.ZERO)
	var power: float = clampf(float(cmd_dict.get("power", 0.5)), 0.12, 1.0)

	var atk_sign := 1.0 if p.team_idx == 0 else -1.0
	var default_goal_dir := Vector3(atk_sign * tuning.pitch_length * 0.5 - p.pos.x, 0.0, -p.pos.z * 0.65).normalized()
	var aim_3d := Vector3(raw_dir2.x, 0.0, raw_dir2.y)
	if aim_3d.length() < 0.15:
		aim_3d = p.get_forward_dir() if cmd != PlayerInput.CommandKind.SHOT else default_goal_dir
	else:
		aim_3d = aim_3d.normalized()

	# Align facing gently toward kick direction
	p.facing_yaw = atan2(aim_3d.x, aim_3d.z)
	p.has_ball = false

	var is_volley := ball.pos.y > 0.42
	var result := {"type": "", "target_id": "", "is_through": false, "is_shot": false, "is_cross": false, "danger": 0.25}

	if cmd in [PlayerInput.CommandKind.PASS_GROUND, PlayerInput.CommandKind.ONE_TWO_PASS, PlayerInput.CommandKind.THROUGH_BALL, PlayerInput.CommandKind.LOFT_CROSS]:
		var is_through := cmd == PlayerInput.CommandKind.THROUGH_BALL
		var is_loft := cmd == PlayerInput.CommandKind.LOFT_CROSS
		var is_one_two := cmd == PlayerInput.CommandKind.ONE_TWO_PASS
		if is_one_two:
			p.one_two_runner_timer = 2.6 # Final Ver style: passer makes forward run, receiver has free choice

		var sel := PlayerInput.select_pass_target(p, aim_3d, teammates, opponents, is_through, is_loft, assist_mode)
		var target_pos: Vector3 = sel["target_pos"]
		var target_p: PlayerAgent = sel["player"]
		var delta := target_pos - p.pos
		delta.y = 0.0
		var dist := maxf(delta.length(), 2.0)
		var dir := delta.normalized() if dist > 0.1 else aim_3d

		var pas_norm := clampf((p.stat("passing") - 45.0) / 55.0, 0.0, 1.0)
		var err_sigma := (1.0 - pas_norm) * 0.10 + (0.06 if nearest_opp_dist < 1.8 else 0.0)
		var err_ang := rng.randfn(0.0, err_sigma)
		dir = dir.rotated(Vector3.UP, err_ang)

		var spd := 16.0
		var vy := 0.0
		var spin := Vector3.ZERO
		if is_loft:
			spd = clampf(lerpf(tuning.loft_pass_min_speed, tuning.loft_pass_max_speed, clampf(power * 0.7 + dist / 55.0, 0.15, 1.0)), tuning.loft_pass_min_speed, tuning.loft_pass_max_speed)
			vy = clampf(lerpf(4.8, 9.6, power * 0.65 + dist / 80.0), 4.2, 10.5)
			spin = Vector3(0.0, signf(dir.z) * -2.2, 0.0)
			result["is_cross"] = true
		elif is_through:
			spd = clampf(lerpf(tuning.through_pass_min_speed, tuning.through_pass_max_speed, clampf(dist / 36.0, 0.25, 1.0)), tuning.through_pass_min_speed, tuning.through_pass_max_speed)
			vy = 0.35
			result["is_through"] = true
		else:
			spd = clampf(lerpf(tuning.ground_pass_min_speed, tuning.ground_pass_max_speed, clampf(dist / 30.0, 0.2, 1.0)), tuning.ground_pass_min_speed, tuning.ground_pass_max_speed)
			vy = 0.15

		if p.rig != null:
			p.rig.trigger_action("pass", 0.26)
		ball.mark_touch(p.id, p.team_idx, Vector3(dir.x * spd, vy, dir.z * spd), spin, false, true, target_p.id if target_p != null else "", is_through)
		result["type"] = "THROUGH_BALL" if is_through else ("CROSS" if is_loft else "PASS")
		result["target_id"] = target_p.id if target_p != null else ""
		return result

	elif cmd == PlayerInput.CommandKind.SHOT or cmd == PlayerInput.CommandKind.CHIP_SHOT:
		var is_chip := cmd == PlayerInput.CommandKind.CHIP_SHOT
		var goal_center := Vector3(atk_sign * tuning.pitch_length * 0.5, 0.0, 0.0)
		var to_goal := (goal_center - p.pos)
		to_goal.y = 0.0
		var dist_to_goal := maxf(to_goal.length(), 1.5)
		var goal_dir := to_goal.normalized()

		# Blend user manual aim with goal corridor unless manual mode
		var shot_dir := aim_3d
		if GameSettings.pass_assist != "manual":
			var z_aim := clampf(aim_3d.z * 3.8, -3.45, 3.45)
			var target_post_line := Vector3(atk_sign * tuning.pitch_length * 0.5, 0.0, z_aim)
			var assisted_dir := (target_post_line - p.pos)
			assisted_dir.y = 0.0
			if aim_3d.dot(goal_dir) > 0.15:
				var w := 0.85 if GameSettings.pass_assist == "assisted" else 0.50
				shot_dir = shot_dir.lerp(assisted_dir.normalized(), w).normalized()

		var sht_norm := clampf((p.stat("shooting") - 40.0) / 60.0, 0.0, 1.0)
		var fatigue_err := (1.0 - p.stamina) * 0.08
		var press_err := (0.09 if nearest_opp_dist < 1.9 else 0.015)
		var body_align := clampf(p.get_forward_dir().dot(goal_dir), -1.0, 1.0)
		var angle_penalty := (1.0 - maxf(body_align, 0.0)) * 0.11
		var spread := (1.0 - sht_norm) * 0.12 + fatigue_err + press_err + angle_penalty + (0.05 if is_volley else 0.0)
		shot_dir = shot_dir.rotated(Vector3.UP, rng.randfn(0.0, spread))

		var shot_spd := lerpf(tuning.shot_min_speed, tuning.shot_max_speed, power) * lerpf(0.88, 1.08, sht_norm)
		var vy := 0.0
		if is_chip:
			shot_spd *= 0.68
			vy = lerpf(6.5, 9.4, power)
		else:
			# Rising loft proportional to power (tap stays low, charged rises)
			vy = lerpf(0.65, 5.4, pow(power, 1.15)) + rng.randfn(0.0, spread * 3.5)
			vy = clampf(vy, 0.3, 7.6)

		var curl := Vector3(0.0, clampf(-shot_dir.z * 3.2, -4.5, 4.5), 0.0)
		if p.rig != null:
			p.rig.trigger_action("header" if is_volley and ball.pos.y > 1.25 else "shoot", 0.34)
		ball.mark_touch(p.id, p.team_idx, Vector3(shot_dir.x * shot_spd, vy, shot_dir.z * shot_spd), curl, true, false)
		result["type"] = "SHOT"
		result["is_shot"] = true
		result["danger"] = clampf((36.0 - dist_to_goal) / 28.0 + power * 0.35, 0.25, 1.0)
		return result

	return result


static func start_slide_tackle(p: PlayerAgent, dir3: Vector3, tuning: PhysicsTuning) -> void:
	if not p.can_act():
		return
	var d := dir3 if dir3.length() > 0.1 else p.get_forward_dir()
	d.y = 0.0
	p.tackle_dir = d.normalized()
	p.facing_yaw = atan2(p.tackle_dir.x, p.tackle_dir.z)
	p.action_state = PlayerAgent.ActionState.TACKLE_SLIDE
	p.state_timer = tuning.slide_tackle_duration_s
	p.anim_name = "tackle"
	if p.rig != null:
		p.rig.trigger_action("tackle", tuning.slide_tackle_duration_s)


static func _clamp_to_pitch_margin(p: PlayerAgent, tuning: PhysicsTuning) -> void:
	var max_x := tuning.pitch_length * 0.5 + 3.2
	var max_z := tuning.pitch_width * 0.5 + 3.0
	p.pos.x = clampf(p.pos.x, -max_x, max_x)
	p.pos.z = clampf(p.pos.z, -max_z, max_z)
