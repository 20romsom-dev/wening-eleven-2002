class_name PlayerInput
extends RefCounted

## Possession-aware action handler with 120ms input buffering, charge timers,
## Assisted/Semi/Manual target selection, and dual-player (Touch + Gamepad/Keyboard) support.

enum CommandKind {
	NONE,
	PASS_GROUND,
	THROUGH_BALL,
	LOFT_CROSS,
	SHOT,
	ONE_TWO_PASS,
	CHIP_SHOT,
	PRESS_ACTIVE,
	GK_RUSH,
	SLIDE_TACKLE,
	TEAMMATE_PRESS,
	SWITCH_PLAYER,
}

var player_slot: int = 1 # 1 = P1 (Touch/Keyboard/Pad0), 2 = P2 (Pad1)
var move_vec: Vector2 = Vector2.ZERO
var sprint_held: bool = false
var l1_held: bool = false
var gk_rush_held: bool = false
var mate_press_held: bool = false

# Buffered command (handles one-touch passes/shots pressed slightly before arrival)
var buffered_cmd: int = CommandKind.NONE
var buffered_dir: Vector2 = Vector2.ZERO
var buffered_power: float = 0.45
var buffered_ttl: float = 0.0

# Charge state for □ Shot and ○ Cross/Long
var charging_cmd: int = CommandKind.NONE
var charge_time: float = 0.0
var is_charging: bool = false

var _mobile_controls: MobileControls = null
var _prev_actions: Dictionary = {}


func attach_mobile_controls(mc: MobileControls) -> void:
	_mobile_controls = mc


func poll_inputs(dt: float, has_possession: bool, tuning: PhysicsTuning, pause_callback: Callable) -> void:
	if buffered_ttl > 0.0:
		buffered_ttl = maxf(0.0, buffered_ttl - dt)
		if buffered_ttl == 0.0:
			buffered_cmd = CommandKind.NONE

	var raw_move := Vector2.ZERO
	var pass_just := false
	var thru_just := false
	var thru_held := false
	var cross_down := false
	var cross_up := false
	var shoot_down := false
	var shoot_up := false
	var switch_just := false
	var pause_just := false

	if player_slot == 1:
		# 1. Touch Multitouch input
		if _mobile_controls != null and _mobile_controls.visible:
			raw_move += _mobile_controls.stick_vector
			sprint_held = _mobile_controls.is_held("sprint")
			l1_held = _mobile_controls.is_held("switch")
			pass_just = _mobile_controls.consume_just_pressed("pass")
			thru_just = _mobile_controls.consume_just_pressed("through")
			thru_held = _mobile_controls.is_held("through")
			cross_down = _mobile_controls.consume_just_pressed("cross")
			cross_up = _mobile_controls.consume_just_released("cross")
			shoot_down = _mobile_controls.consume_just_pressed("shoot")
			shoot_up = _mobile_controls.consume_just_released("shoot")
			switch_just = _mobile_controls.consume_just_pressed("switch")

		# 2. Keyboard & Pad 0 input
		var kb := Input.get_vector("move_left", "move_right", "move_up", "move_down")
		if kb.length() > raw_move.length():
			raw_move = kb
		sprint_held = sprint_held or Input.is_action_pressed("act_sprint")
		l1_held = l1_held or Input.is_action_pressed("act_switch")
		pass_just = pass_just or Input.is_action_just_pressed("act_pass")
		thru_just = thru_just or Input.is_action_just_pressed("act_through")
		thru_held = thru_held or Input.is_action_pressed("act_through")
		cross_down = cross_down or Input.is_action_just_pressed("act_cross")
		cross_up = cross_up or Input.is_action_just_released("act_cross")
		shoot_down = shoot_down or Input.is_action_just_pressed("act_shoot")
		shoot_up = shoot_up or Input.is_action_just_released("act_shoot")
		switch_just = switch_just or Input.is_action_just_pressed("act_switch")
		pause_just = Input.is_action_just_pressed("act_pause")
	else:
		# P2 Local Gamepad (device 1)
		var joy_id := 1
		if Input.get_connected_joypads().has(joy_id):
			var jx := Input.get_joy_axis(joy_id, JOY_AXIS_LEFT_X)
			var jy := Input.get_joy_axis(joy_id, JOY_AXIS_LEFT_Y)
			raw_move = Vector2(jx, jy)
			sprint_held = Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_sprint", JOY_BUTTON_RIGHT_SHOULDER)) as JoyButton)
			l1_held = Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_switch", JOY_BUTTON_LEFT_SHOULDER)) as JoyButton)
			var p_now := Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_pass", JOY_BUTTON_A)) as JoyButton)
			var t_now := Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_through", JOY_BUTTON_Y)) as JoyButton)
			var c_now := Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_cross", JOY_BUTTON_B)) as JoyButton)
			var s_now := Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_shoot", JOY_BUTTON_X)) as JoyButton)
			var pause_now := Input.is_joy_button_pressed(joy_id, int(GameSettings.gamepad_map.get("act_pause", JOY_BUTTON_START)) as JoyButton)
			pass_just = p_now and not bool(_prev_actions.get("p", false))
			thru_just = t_now and not bool(_prev_actions.get("t", false))
			thru_held = t_now
			cross_down = c_now and not bool(_prev_actions.get("c", false))
			cross_up = not c_now and bool(_prev_actions.get("c", false))
			shoot_down = s_now and not bool(_prev_actions.get("s", false))
			shoot_up = not s_now and bool(_prev_actions.get("s", false))
			switch_just = l1_held and not bool(_prev_actions.get("l1", false))
			pause_just = pause_now and not bool(_prev_actions.get("pause", false))
			_prev_actions = {"p": p_now, "t": t_now, "c": c_now, "s": s_now, "l1": l1_held, "pause": pause_now}

	# Deadzone filtering
	var dz := GameSettings.stick_deadzone
	if raw_move.length() < dz:
		move_vec = Vector2.ZERO
	else:
		move_vec = raw_move.normalized() * clampf((raw_move.length() - dz) / maxf(1.0 - dz, 0.01), 0.0, 1.0)

	if pause_just and pause_callback.is_valid():
		pause_callback.call()
		return

	var buf_s := GameSettings.input_buffer_ms / 1000.0

	if has_possession:
		gk_rush_held = false
		mate_press_held = false
		if pass_just:
			_set_buffer(CommandKind.ONE_TWO_PASS if l1_held else CommandKind.PASS_GROUND, move_vec, 0.48, buf_s)
		elif thru_just:
			_set_buffer(CommandKind.THROUGH_BALL, move_vec, 0.52, buf_s)

		if cross_down:
			is_charging = true
			charging_cmd = CommandKind.LOFT_CROSS
			charge_time = 0.0
		if shoot_down:
			is_charging = true
			charging_cmd = CommandKind.CHIP_SHOT if l1_held else CommandKind.SHOT
			charge_time = 0.0

		if is_charging:
			charge_time += dt
			var max_t := tuning.shot_max_charge_s if charging_cmd in [CommandKind.SHOT, CommandKind.CHIP_SHOT] else tuning.pass_max_charge_s
			if (charging_cmd == CommandKind.LOFT_CROSS and (cross_up or charge_time >= max_t)) or \
			   (charging_cmd in [CommandKind.SHOT, CommandKind.CHIP_SHOT] and (shoot_up or charge_time >= max_t)):
				var pwr := clampf(charge_time / max_t, 0.16, 1.0)
				_set_buffer(charging_cmd, move_vec, pwr, buf_s)
				is_charging = false
				charging_cmd = CommandKind.NONE
	else:
		# Cancel active offensive charge smoothly on turnover
		is_charging = false
		charging_cmd = CommandKind.NONE
		gk_rush_held = thru_held
		mate_press_held = Input.is_action_pressed("act_shoot") if player_slot == 1 else false
		if _mobile_controls != null and player_slot == 1:
			mate_press_held = mate_press_held or _mobile_controls.is_held("shoot")

		if switch_just:
			_set_buffer(CommandKind.SWITCH_PLAYER, move_vec, 1.0, 0.06)
		elif cross_down:
			_set_buffer(CommandKind.SLIDE_TACKLE, move_vec, 1.0, buf_s)
		elif pass_just:
			_set_buffer(CommandKind.PRESS_ACTIVE, move_vec, 1.0, buf_s)


func _set_buffer(cmd: int, dir2: Vector2, pwr: float, ttl: float) -> void:
	buffered_cmd = cmd
	buffered_dir = dir2
	buffered_power = pwr
	buffered_ttl = maxf(ttl, 0.04)


func consume_buffer() -> Dictionary:
	if buffered_cmd == CommandKind.NONE:
		return {}
	var out := {"cmd": buffered_cmd, "dir": buffered_dir, "power": buffered_power}
	buffered_cmd = CommandKind.NONE
	buffered_ttl = 0.0
	return out


func get_charge_ratio(tuning: PhysicsTuning) -> float:
	if not is_charging:
		return 0.0
	var max_t := tuning.shot_max_charge_s if charging_cmd in [CommandKind.SHOT, CommandKind.CHIP_SHOT] else tuning.pass_max_charge_s
	return clampf(charge_time / max_t, 0.0, 1.0)


func has_explicit_direction_command() -> bool:
	return move_vec.length() > 0.25 or is_charging or buffered_cmd != CommandKind.NONE


## Chooses pass target honoring Assisted / Semi / Manual preference, cone angle, distance, and interception corridor.
static func select_pass_target(
	passer: PlayerAgent,
	aim_dir_3d: Vector3,
	teammates: Array[PlayerAgent],
	opponents: Array[PlayerAgent],
	is_through: bool,
	is_loft: bool,
	assist_mode: String
) -> Dictionary:
	if assist_mode == "manual" or aim_dir_3d.length_squared() < 0.01:
		return {"player": null, "target_pos": passer.pos + (aim_dir_3d if aim_dir_3d.length() > 0.1 else passer.get_forward_dir()) * 16.0}

	var max_cone_cos := 0.25 if assist_mode == "assisted" else 0.62
	var best_p: PlayerAgent = null
	var best_score := -1e9
	var best_pos := passer.pos + aim_dir_3d.normalized() * 14.0
	var dir_n := aim_dir_3d.normalized()

	for tm in teammates:
		if tm == passer or tm.is_sent_off or tm.is_goalkeeper() and not is_loft and passer.pos.distance_to(tm.pos) > 36.0:
			continue
		var lead_offset := tm.vel * (0.48 if is_through else 0.22)
		var lead_pos := tm.pos + lead_offset
		if is_through:
			var atk_dir := 1.0 if passer.team_idx == 0 else -1.0
			lead_pos += Vector3(atk_dir * 4.2, 0.0, 0.0)
		var delta := lead_pos - passer.pos
		delta.y = 0.0
		var dist := delta.length()
		if dist < 2.0 or dist > (48.0 if is_loft else 36.0):
			continue
		var align := delta.normalized().dot(dir_n)
		if align < max_cone_cos:
			continue

		# Penalize passes directly through an opponent standing in the corridor
		var lane_penalty := 0.0
		if not is_loft:
			var seg_dir := delta.normalized()
			for opp in opponents:
				if opp.is_sent_off:
					continue
				var od := opp.pos - passer.pos
				od.y = 0.0
				var proj := od.dot(seg_dir)
				if proj > 1.0 and proj < dist - 0.8:
					var perp := (od - seg_dir * proj).length()
					if perp < 1.35:
						lane_penalty += (1.35 - perp) * 1.4

		var dist_score := 1.0 - absf(dist - (18.0 if is_through else 12.0)) / 38.0
		var score := align * 3.0 + dist_score - lane_penalty
		if score > best_score:
			best_score = score
			best_p = tm
			best_pos = lead_pos

	return {"player": best_p, "target_pos": best_pos}
