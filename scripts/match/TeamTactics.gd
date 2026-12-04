class_name TeamTactics
extends RefCounted

## Tactical manager for 22 players across 4-4-2, 4-3-3, 3-5-2, 4-2-3-1 formations,
## in/out-of-possession anchor graphs, offside-aware runs, utility scoring with hysteresis,
## and Easy/Normal/Hard AI decision timing (zero speed/score cheating).

const FORMATIONS := {
	"4-4-2": [
		Vector2(-0.47, 0.00), # GK
		Vector2(-0.30, 0.34), Vector2(-0.33, 0.12), Vector2(-0.33, -0.12), Vector2(-0.30, -0.34), # RB,CB,CB,LB
		Vector2(-0.14, -0.10), Vector2(-0.08, 0.10), Vector2(-0.04, -0.36), Vector2(-0.04, 0.36), # DMF,CMF,LMF,RMF
		Vector2(0.18, -0.11), Vector2(0.18, 0.11), # CF,CF
	],
	"4-3-3": [
		Vector2(-0.47, 0.00),
		Vector2(-0.30, 0.34), Vector2(-0.33, 0.12), Vector2(-0.33, -0.12), Vector2(-0.30, -0.34),
		Vector2(-0.16, 0.00), Vector2(-0.04, -0.18), Vector2(0.05, 0.14),
		Vector2(0.16, -0.35), Vector2(0.16, 0.35), Vector2(0.22, 0.00),
	],
	"3-5-2": [
		Vector2(-0.47, 0.00),
		Vector2(-0.34, 0.22), Vector2(-0.35, 0.00), Vector2(-0.34, -0.22),
		Vector2(-0.18, 0.00), Vector2(-0.07, 0.14), Vector2(-0.04, -0.36), Vector2(-0.04, 0.36), Vector2(0.06, 0.00),
		Vector2(0.20, -0.12), Vector2(0.20, 0.12),
	],
	"4-2-3-1": [
		Vector2(-0.47, 0.00),
		Vector2(-0.30, 0.34), Vector2(-0.33, 0.12), Vector2(-0.33, -0.12), Vector2(-0.30, -0.34),
		Vector2(-0.16, -0.13), Vector2(-0.16, 0.13),
		Vector2(0.05, -0.33), Vector2(0.05, 0.33), Vector2(0.08, 0.00), Vector2(0.23, 0.00),
	],
}

var team_styles := {
	"high_press": {"line_h": 0.08, "width": 1.05, "press": 2, "wing_space": 0.9, "tempo": 0.72},
	"direct_power": {"line_h": 0.02, "width": 0.95, "press": 2, "wing_space": 0.8, "tempo": 0.82},
	"counter_block": {"line_h": -0.07, "width": 0.86, "press": 1, "wing_space": 0.75, "tempo": 0.65},
	"wing_cross": {"line_h": 0.03, "width": 1.15, "press": 2, "wing_space": 1.15, "tempo": 0.78},
	"total_wing": {"line_h": 0.07, "width": 1.18, "press": 2, "wing_space": 1.18, "tempo": 0.80},
	"samba_short": {"line_h": 0.05, "width": 1.02, "press": 1, "wing_space": 0.95, "tempo": 0.60},
	"through_ball": {"line_h": 0.04, "width": 0.98, "press": 2, "wing_space": 0.92, "tempo": 0.74},
	"fast_break": {"line_h": -0.04, "width": 1.08, "press": 1, "wing_space": 1.05, "tempo": 0.85},
	"mid_press": {"line_h": 0.01, "width": 0.96, "press": 2, "wing_space": 0.9, "tempo": 0.70},
	"patient_short": {"line_h": 0.03, "width": 1.00, "press": 1, "wing_space": 0.95, "tempo": 0.58},
	"wing_pace": {"line_h": 0.03, "width": 1.12, "press": 2, "wing_space": 1.12, "tempo": 0.80},
	"sprint_power": {"line_h": 0.02, "width": 1.06, "press": 2, "wing_space": 1.0, "tempo": 0.82},
	"compact_wall": {"line_h": -0.06, "width": 0.84, "press": 1, "wing_space": 0.8, "tempo": 0.62},
	"first_touch": {"line_h": 0.04, "width": 1.04, "press": 2, "wing_space": 1.0, "tempo": 0.68},
	"relentless_press": {"line_h": 0.09, "width": 1.02, "press": 3, "wing_space": 0.95, "tempo": 0.78},
	"direct_counter": {"line_h": -0.03, "width": 0.98, "press": 2, "wing_space": 0.95, "tempo": 0.76},
	"all_star_attack": {"line_h": 0.07, "width": 1.10, "press": 2, "wing_space": 1.08, "tempo": 0.76},
	"all_star_control": {"line_h": 0.05, "width": 1.05, "press": 2, "wing_space": 1.02, "tempo": 0.70},
}

var _ai_kick_cooldown: Dictionary = {} # player_id -> float


func get_kickoff_positions(formation: String, team_idx: int, has_kickoff: bool, tuning: PhysicsTuning) -> Array[Vector3]:
	var anchors: Array = FORMATIONS.get(formation, FORMATIONS["4-4-2"])
	var sign_x := 1.0 if team_idx == 0 else -1.0
	var out: Array[Vector3] = []
	for i in range(11):
		var a: Vector2 = anchors[i]
		# Keep all non-kicking players in own half; kicking team places two CFs near center spot
		var px := clampf(a.x * tuning.pitch_length, -49.5, -1.5) * sign_x
		var pz := a.y * tuning.pitch_width * sign_x
		if has_kickoff and i == 10:
			px = -0.35 * sign_x
			pz = 0.0
		elif has_kickoff and i == 9:
			px = -0.75 * sign_x
			pz = 2.8 * sign_x
		elif not has_kickoff:
			# Respect 9.15m center circle outside radius
			var v2 := Vector2(px, pz)
			if v2.length() < tuning.center_circle_radius + 0.8:
				v2 = Vector2(-10.2 * sign_x, pz)
				px = v2.x
				pz = v2.y
		out.append(Vector3(px, 0.0, pz))
	return out


func update_team_ai(
	team_idx: int,
	team_cfg: Dictionary,
	players: Array[PlayerAgent],
	opponents: Array[PlayerAgent],
	ball: BallSim,
	tuning: PhysicsTuning,
	dt: float,
	difficulty: String,
	rng: RandomNumberGenerator,
	user_controlled_ids: Array[String],
	mate_press_requested: bool,
	kick_callback: Callable
) -> void:
	var formation := str(team_cfg.get("formation", "4-4-2"))
	var style_name := str(team_cfg.get("style", "mid_press"))
	var style: Dictionary = team_styles.get(style_name, team_styles["mid_press"])
	var anchors: Array = FORMATIONS.get(formation, FORMATIONS["4-4-2"])

	var atk_sign := 1.0 if team_idx == 0 else -1.0
	var we_have_ball := (ball.owner_team == team_idx)
	var line_shift_x := (ball.pos.x / (tuning.pitch_length * 0.5)) * 18.0
	var possession_shift := (10.5 if we_have_ball else -8.0) * atk_sign
	var style_line_shift := float(style["line_h"]) * 35.0 * atk_sign

	# Find opponent offside line (second-last opponent X from their goal)
	var opp_xs: Array[float] = []
	for opp in opponents:
		if not opp.is_sent_off:
			opp_xs.append(opp.pos.x)
	opp_xs.sort()
	var offside_line_x := 0.0
	if opp_xs.size() >= 2:
		offside_line_x = opp_xs[opp_xs.size() - 2] if team_idx == 0 else opp_xs[1]

	# Rank outfield players by distance to ball for pressing / chasing loose ball
	var candidates: Array[Dictionary] = []
	for p in players:
		if p.is_sent_off or p.is_goalkeeper() or user_controlled_ids.has(p.id):
			continue
		candidates.append({"p": p, "d": p.pos.distance_to(ball.pos)})
	candidates.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return float(a["d"]) < float(b["d"]))

	var press_quota := int(style["press"]) + (1 if mate_press_requested else 0)
	var presser_ids: Array[String] = []
	if not we_have_ball:
		for i in range(mini(press_quota, candidates.size())):
			presser_ids.append((candidates[i]["p"] as PlayerAgent).id)

	var diff_delay := 0.42 if difficulty == "easy" else (0.28 if difficulty == "normal" else 0.16)
	var diff_risk := 0.25 if difficulty == "easy" else (0.55 if difficulty == "normal" else 0.80)

	for idx in range(players.size()):
		var p := players[idx]
		if p.is_sent_off or p.is_goalkeeper() or user_controlled_ids.has(p.id):
			continue

		if _ai_kick_cooldown.has(p.id):
			_ai_kick_cooldown[p.id] = maxf(0.0, float(_ai_kick_cooldown[p.id]) - dt)

		var a_vec: Vector2 = anchors[mini(idx, anchors.size() - 1)]
		var base_x := a_vec.x * tuning.pitch_length * atk_sign
		var base_z := a_vec.y * tuning.pitch_width * float(style["width"]) * atk_sign

		# Role-specific lateral & vertical stretch (LB/RB overlap vs DMF hold vs LMF/RMF width)
		var role_x_off := 0.0
		var role_z_off := 0.0
		if p.role in ["LMF", "RMF"]:
			role_z_off = signf(base_z) * 4.2 * float(style["wing_space"])
			if we_have_ball:
				role_x_off = 9.0 * atk_sign
		elif p.role in ["LB", "RB"] and we_have_ball:
			role_x_off = 8.5 * atk_sign
		elif p.role == "DMF":
			role_x_off = -3.0 * atk_sign
		elif p.role == "CF" and we_have_ball:
			role_x_off = 10.0 * atk_sign

		var home_anchor := Vector3(
			clampf(base_x + line_shift_x * 0.52 + possession_shift + style_line_shift + role_x_off, -48.0, 48.0),
			0.0,
			clampf(base_z + (ball.pos.z - base_z) * 0.18 + role_z_off, -31.5, 31.5)
		)
		# Keep attackers offside-aware (rarely mistimes on Easy/Normal)
		if we_have_ball and ((team_idx == 0 and home_anchor.x > offside_line_x - 0.8 and offside_line_x > 0.0) or (team_idx == 1 and home_anchor.x < offside_line_x + 0.8 and offside_line_x < 0.0)):
			var offside_error := 0.0 if rng.randf() < (0.85 if difficulty == "hard" else 0.72) else 1.8
			home_anchor.x = offside_line_x - atk_sign * (0.9 - offside_error)

		p.ai_home_anchor = home_anchor
		p.ai_dwell_timer = maxf(0.0, p.ai_dwell_timer - dt)

		var nearest_opp := _nearest_opponent_dist(p, opponents)

		# If AI player HAS THE BALL -> decide dribble vs pass vs through vs cross vs shoot!
		if p.has_ball and ball.owner_player_id == p.id:
			_drive_ai_ball_carrier(p, players, opponents, ball, tuning, dt, atk_sign, diff_delay, diff_risk, style, rng, nearest_opp, kick_callback)
			continue

		# Off-ball AI decision with 300ms hysteresis dwell
		if p.ai_dwell_timer <= 0.0:
			p.ai_dwell_timer = 0.28 + rng.randf() * 0.08
			p.ai_state = _choose_offball_state(p, ball, we_have_ball, presser_ids, atk_sign, tuning)

		var move_target := home_anchor
		var want_sprint := false
		if p.ai_state == "ONE_TWO_RUN":
			move_target = Vector3(clampf(p.pos.x + atk_sign * 14.0, -49.0, 49.0), 0.0, clampf(p.pos.z, -28.0, 28.0))
			want_sprint = true
		elif p.ai_state == "PRESS_BALL":
			move_target = Vector3(ball.pos.x, 0.0, ball.pos.z) + Vector3(ball.vel.x, 0.0, ball.vel.z) * 0.25
			want_sprint = p.pos.distance_to(ball.pos) > 2.5
			# AI clean tackle attempt if opponent carrier is right in front
			if ball.owner_team != team_idx and not ball.owner_player_id.is_empty() and p.pos.distance_to(ball.pos) < 1.9 and p.can_act():
				if difficulty == "hard" and rng.randf() < 0.14 * dt * 60.0:
					PlayerMovement.start_slide_tackle(p, (ball.pos - p.pos), tuning)
					continue
		elif p.ai_state == "RUN_SPACE":
			move_target = Vector3(clampf(home_anchor.x + atk_sign * 9.5, -49.0, 49.0), 0.0, home_anchor.z)
			want_sprint = true
		elif p.ai_state == "SUPPORT":
			var flank := signf(p.pos.z - ball.pos.z)
			if absf(flank) < 0.2:
				flank = 1.0 if (idx % 2 == 0) else -1.0
			move_target = Vector3(clampf(ball.pos.x + atk_sign * 6.0, -46.0, 46.0), 0.0, clampf(ball.pos.z + flank * 10.5, -30.0, 30.0))
			want_sprint = p.pos.distance_to(move_target) > 6.0
		elif p.ai_state == "COVER":
			var own_gx := -atk_sign * tuning.pitch_length * 0.5
			move_target = home_anchor.lerp(Vector3((ball.pos.x + own_gx) * 0.5, 0.0, ball.pos.z * 0.55), 0.42)
			want_sprint = absf(ball.pos.x - own_gx) < 28.0

		var delta := move_target - p.pos
		delta.y = 0.0
		var move_dir := delta.normalized() if delta.length() > 0.6 else Vector3.ZERO
		PlayerMovement.step_player(p, move_dir, want_sprint, ball, tuning, dt, rng, nearest_opp)


func _choose_offball_state(p: PlayerAgent, ball: BallSim, we_have_ball: bool, presser_ids: Array[String], atk_sign: float, tuning: PhysicsTuning) -> String:
	if p.one_two_runner_timer > 0.0 and we_have_ball:
		return "ONE_TWO_RUN"
	if presser_ids.has(p.id):
		return "PRESS_BALL"
	if we_have_ball:
		if p.role in ["CF", "AMF", "LMF", "RMF"] and ball.pos.x * atk_sign > -5.0:
			return "RUN_SPACE"
		if p.pos.distance_to(ball.pos) < 22.0 and not p.role in ["CB"]:
			return "SUPPORT"
		return "HOLD_SHAPE"
	else:
		if p.role in ["CB", "LB", "RB", "DMF"]:
			return "COVER"
		return "HOLD_SHAPE"


func _drive_ai_ball_carrier(
	p: PlayerAgent,
	teammates: Array[PlayerAgent],
	opponents: Array[PlayerAgent],
	ball: BallSim,
	tuning: PhysicsTuning,
	dt: float,
	atk_sign: float,
	diff_delay: float,
	diff_risk: float,
	style: Dictionary,
	rng: RandomNumberGenerator,
	nearest_opp: float,
	kick_callback: Callable
) -> void:
	var goal_pos := Vector3(atk_sign * tuning.pitch_length * 0.5, 0.0, 0.0)
	var dist_to_goal := p.pos.distance_to(goal_pos)

	# Dribble toward goal or open lane
	var drib_dir := (goal_pos - p.pos)
	drib_dir.y = 0.0
	if absf(p.pos.z) > 22.0 and dist_to_goal < 26.0:
		# Cut in or prepare cross
		drib_dir = Vector3(atk_sign * 0.5, 0.0, -signf(p.pos.z) * 0.85)
	drib_dir = drib_dir.normalized()
	var want_sprint := nearest_opp > 4.5 and absf(p.pos.x) < 42.0
	PlayerMovement.step_player(p, drib_dir, want_sprint, ball, tuning, dt, rng, nearest_opp)

	if float(_ai_kick_cooldown.get(p.id, 0.0)) > 0.0:
		return

	# 1. Shoot when in striking range with lane
	if dist_to_goal < 23.5 and (p.pos.x * atk_sign) > 28.0:
		var shoot_prob := clampf((24.0 - dist_to_goal) / 14.0, 0.15, 0.92) * (0.65 + 0.35 * diff_risk)
		if rng.randf() < shoot_prob * dt * 3.5:
			_ai_kick_cooldown[p.id] = 0.85
			var z_corner := rng.randf_range(-2.9, 2.9)
			var aim2 := Vector2(goal_pos.x - p.pos.x, z_corner - p.pos.z).normalized()
			kick_callback.call(p, {"cmd": PlayerInput.CommandKind.SHOT, "dir": aim2, "power": rng.randf_range(0.55, 0.92)})
			return

	# 2. Cross from wing near final third
	if (p.pos.x * atk_sign) > 34.0 and absf(p.pos.z) > 17.5:
		if rng.randf() < 0.85 * dt * 2.5:
			_ai_kick_cooldown[p.id] = 0.9
			var box_aim := Vector2(atk_sign * 42.0 - p.pos.x, -p.pos.z).normalized()
			kick_callback.call(p, {"cmd": PlayerInput.CommandKind.LOFT_CROSS, "dir": box_aim, "power": 0.68})
			return

	# 3. Pass under pressure or when teammate is far ahead
	var tempo := float(style.get("tempo", 0.7))
	var pressure_pass := nearest_opp < 2.6
	if pressure_pass or rng.randf() < tempo * dt * 1.4:
		var best_tm: PlayerAgent = null
		var best_sc := -1e9
		for tm in teammates:
			if tm == p or tm.is_sent_off or tm.is_goalkeeper():
				continue
			var d := p.pos.distance_to(tm.pos)
			if d < 5.0 or d > 32.0:
				continue
			var prog := (tm.pos.x - p.pos.x) * atk_sign
			var opp_near_tm := _nearest_opponent_dist(tm, opponents)
			var sc := prog * 0.35 + minf(opp_near_tm, 8.0) * 0.9 - d * 0.12
			if sc > best_sc:
				best_sc = sc
				best_tm = tm
		if best_tm != null and (pressure_pass or best_sc > 3.2):
			_ai_kick_cooldown[p.id] = 0.55 + diff_delay
			var aim_vec := Vector2(best_tm.pos.x - p.pos.x, best_tm.pos.z - p.pos.z).normalized()
			var use_thru := ((best_tm.pos.x - p.pos.x) * atk_sign > 7.5 and rng.randf() < 0.38 * diff_risk)
			kick_callback.call(p, {
				"cmd": PlayerInput.CommandKind.THROUGH_BALL if use_thru else PlayerInput.CommandKind.PASS_GROUND,
				"dir": aim_vec,
				"power": 0.55,
			})


func _nearest_opponent_dist(p: PlayerAgent, opponents: Array[PlayerAgent]) -> float:
	var best := 99.0
	for opp in opponents:
		if not opp.is_sent_off:
			best = minf(best, p.pos.distance_to(opp.pos))
	return best
