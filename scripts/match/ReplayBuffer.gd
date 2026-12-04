class_name ReplayBuffer
extends RefCounted

## 10-second circular snapshot ring buffer allowing instant multi-angle replay
## without running physics or modifying match clock/score.

const SAMPLE_INTERVAL_S := 1.0 / 30.0
const MAX_FRAMES := 300 # 10 seconds @ 30 Hz

var _frames: Array[Dictionary] = []
var _accum: float = 0.0
var is_playing: bool = false
var _play_idx: float = 0.0
var _playback_frames: Array[Dictionary] = []
var active_angle: int = 0 # 0 = Broadcast, 1 = Behind Goal
var _goal_side_x: float = 1.0


func clear() -> void:
	_frames.clear()
	_playback_frames.clear()
	is_playing = false
	_accum = 0.0


func record_step(dt: float, ball: BallSim, players: Array[PlayerAgent]) -> void:
	if is_playing:
		return
	_accum += dt
	if _accum < SAMPLE_INTERVAL_S:
		return
	_accum -= SAMPLE_INTERVAL_S

	var p_snaps: Array[Dictionary] = []
	for p in players:
		p_snaps.append({
			"pos": p.pos,
			"yaw": p.facing_yaw,
			"anim": p.anim_name,
			"jump": p.jump_y,
			"spd": Vector2(p.vel.x, p.vel.z).length(),
			"off": p.is_sent_off,
		})

	var snap := {
		"ball_pos": ball.pos,
		"ball_basis": ball.roll_basis,
		"players": p_snaps,
	}
	_frames.append(snap)
	if _frames.size() > MAX_FRAMES:
		_frames.pop_front()


func start_replay(duration_s: float = 5.5, goal_side_x: float = 1.0) -> bool:
	if _frames.size() < 15:
		return false
	var count := mini(_frames.size(), int(duration_s / SAMPLE_INTERVAL_S))
	_playback_frames = _frames.slice(_frames.size() - count, _frames.size())
	_play_idx = 0.0
	is_playing = true
	active_angle = 0
	_goal_side_x = goal_side_x
	return true


func stop_replay() -> void:
	is_playing = false
	_playback_frames.clear()


func step_playback(dt: float, stadium: StadiumBuilder, players: Array[PlayerAgent]) -> Dictionary:
	if not is_playing or _playback_frames.is_empty():
		return {"done": true, "ball_pos": Vector3.ZERO, "angle": 0}

	_play_idx += dt / SAMPLE_INTERVAL_S
	var idx := int(_play_idx)
	if idx >= _playback_frames.size():
		if active_angle == 0:
			# Switch to crisp behind-goal second angle for the final 2.6 seconds of the clip!
			active_angle = 1
			var start_i := maxi(0, _playback_frames.size() - int(2.6 / SAMPLE_INTERVAL_S))
			_play_idx = float(start_i)
			idx = start_i
		else:
			is_playing = false
			return {"done": true, "ball_pos": Vector3.ZERO, "angle": active_angle}

	var f: Dictionary = _playback_frames[idx]
	var bpos: Vector3 = f["ball_pos"]
	var bbasis: Basis = f["ball_basis"]
	stadium.update_ball_visual(bpos, bbasis, Vector3.ZERO, false)

	var ps: Array = f["players"]
	for i in range(mini(players.size(), ps.size())):
		var p := players[i]
		var s: Dictionary = ps[i]
		if p.rig != null:
			p.rig.visible = not bool(s["off"])
			if p.rig.visible:
				var ppos: Vector3 = s["pos"]
				p.rig.position = Vector3(ppos.x, 0.0, ppos.z)
				p.rig.update_animation(dt, float(s["spd"]), str(s["anim"]), float(s["yaw"]), float(s["jump"]))

	return {"done": false, "ball_pos": bpos, "angle": active_angle, "goal_side": _goal_side_x}
