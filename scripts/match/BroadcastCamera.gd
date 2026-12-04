class_name BroadcastCamera
extends Camera3D

## WE3-inspired elevated side-angled broadcast camera with Classic/Wide/Close presets,
## kickoff center-circle framing, final-third goalpost yaw, stadium boundary clamping,
## and dedicated replay / celebration / referee-card / set-piece cameras.

enum CamMode {
	BROADCAST,
	REPLAY_BROADCAST,
	REPLAY_GOAL,
	CELEBRATION_CORNER,
	REFEREE_CARD,
	SET_PIECE_CORNER,
	SET_PIECE_FK,
}

var mode: int = CamMode.BROADCAST
var tuning: PhysicsTuning = null
var _focus_pos: Vector3 = Vector3.ZERO
var _focus_actor: Vector3 = Vector3.ZERO
var _goal_side_x: float = 1.0
var _shake_amp: float = 0.0
var _rng := RandomNumberGenerator.new()


func setup(p_tuning: PhysicsTuning) -> void:
	tuning = p_tuning
	_rng.seed = 98
	current = true
	near = 0.4
	far = 220.0
	snap_to_kickoff()


func trigger_shake(amp: float = 0.25) -> void:
	if GameSettings.camera_shake:
		_shake_amp = maxf(_shake_amp, amp)


func snap_to_kickoff() -> void:
	mode = CamMode.BROADCAST
	_focus_pos = Vector3.ZERO
	var p := _get_preset_params()
	fov = p["fov"]
	position = Vector3(0.0, p["height"], p["z_off"])
	look_at(Vector3(0.0, 0.5, 0.0), Vector3.UP)


func set_cutscene_camera(cam_mode: int, actor_pos: Vector3, goal_side_x: float = 1.0) -> void:
	mode = cam_mode
	_focus_actor = actor_pos
	_goal_side_x = goal_side_x


func step_camera(dt: float, ball_pos: Vector3, ball_vel: Vector3) -> void:
	if tuning == null:
		return

	var shake_vec := Vector3.ZERO
	if _shake_amp > 0.005:
		_shake_amp = maxf(0.0, _shake_amp - dt * 1.1)
		shake_vec = Vector3(_rng.randf_range(-1, 1), _rng.randf_range(-1, 1), 0.0) * _shake_amp

	match mode:
		CamMode.BROADCAST, CamMode.REPLAY_BROADCAST:
			var p := _get_preset_params()
			fov = lerpf(fov, p["fov"], minf(1.0, dt * 6.0))
			var look_ahead := Vector3(ball_vel.x, 0.0, ball_vel.z).limit_length(tuning.cam_lookahead_m)
			var target_focus := ball_pos + look_ahead * 0.45
			target_focus.y = 0.6
			target_focus.x = clampf(target_focus.x, -46.0, 46.0)
			target_focus.z = clampf(target_focus.z, -20.0, 20.0)
			_focus_pos = _focus_pos.lerp(target_focus, minf(1.0, dt * tuning.cam_follow_smooth))

			# Final-third yaw (1000274126.jpg): keep goalposts & 18-yd box visible!
			var final_third := clampf((absf(_focus_pos.x) - 22.0) / 24.0, 0.0, 1.0)
			var cam_x_lag := -signf(_focus_pos.x) * final_third * 8.5
			var desired_cam := Vector3(
				clampf(_focus_pos.x + cam_x_lag, -45.0, 45.0),
				p["height"],
				clampf(_focus_pos.z * 0.58 + p["z_off"], 18.0, 44.0)
			)
			position = position.lerp(desired_cam, minf(1.0, dt * tuning.cam_follow_smooth)) + shake_vec
			var look_target := Vector3(
				lerpf(_focus_pos.x, signf(_focus_pos.x) * 48.0, final_third * 0.25),
				0.8,
				_focus_pos.z * 0.85
			)
			look_at(look_target, Vector3.UP)

		CamMode.REPLAY_GOAL:
			fov = 44.0
			var gx := _goal_side_x * tuning.pitch_length * 0.5
			position = Vector3(gx + _goal_side_x * 6.2, 3.2, -5.5 if ball_pos.z >= 0.0 else 5.5) + shake_vec
			look_at(Vector3(clampf(ball_pos.x, -52.0, 52.0), maxf(ball_pos.y, 0.8), clampf(ball_pos.z, -16.0, 16.0)), Vector3.UP)

		CamMode.CELEBRATION_CORNER:
			fov = 38.0
			# Low-angle close-up matching 1000274124.jpg (corner flag & touchline behind)
			var dir_in := Vector3(-_goal_side_x * 0.45, 0.0, -signf(_focus_actor.z) * 0.88).normalized()
			position = _focus_actor + dir_in * 5.6 + Vector3(0.0, 2.55, 0.0)
			look_at(_focus_actor + Vector3(0.0, 1.05, 0.0), Vector3.UP)

		CamMode.REFEREE_CARD:
			fov = 38.0
			# Elevated slightly to show pitch, #14 player back/front, referee raising card, and adboards behind (1000274125.jpg)
			position = _focus_actor + Vector3(0.25, 3.6, 8.0)
			look_at(_focus_actor + Vector3(0.0, 0.95, -0.8), Vector3.UP)

		CamMode.SET_PIECE_CORNER:
			fov = 42.0
			var side_x := signf(_focus_actor.x)
			var side_z := signf(_focus_actor.z)
			position = Vector3(side_x * 56.0, 3.8, side_z * 38.0)
			look_at(Vector3(side_x * 44.0, 1.2, 0.0), Vector3.UP)

		CamMode.SET_PIECE_FK:
			fov = 40.0
			var atk_dir := _goal_side_x
			position = _focus_actor + Vector3(-atk_dir * 7.5, 2.6, 0.0)
			look_at(Vector3(atk_dir * tuning.pitch_length * 0.5, 1.3, 0.0), Vector3.UP)


func _get_preset_params() -> Dictionary:
	match GameSettings.camera_preset:
		"wide":
			return {"height": tuning.cam_wide_height, "z_off": tuning.cam_wide_z_offset, "fov": tuning.cam_wide_fov}
		"close":
			return {"height": tuning.cam_close_height, "z_off": tuning.cam_close_z_offset, "fov": tuning.cam_close_fov}
		_:
			return {"height": tuning.cam_classic_height, "z_off": tuning.cam_classic_z_offset, "fov": tuning.cam_classic_fov}
