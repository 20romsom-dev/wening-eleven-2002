class_name CelebrationDirector
extends RefCounted

## Contextual post-goal celebration director with anti-repeat memory, pitch boundary clamping,
## and 5 distinct original poses (calm arms, airplane run, knee slide, corner-flag salute, group huddle).

enum Style {
	CALM_ARMS,
	AIRPLANE_RUN,
	KNEE_SLIDE,
	CORNER_FLAG,
	GROUP_HUDDLE,
}

var last_style: int = -1
var active_style: int = Style.AIRPLANE_RUN
var scorer: PlayerAgent = null
var target_spot: Vector3 = Vector3.ZERO
var timer: float = 0.0


func start_celebration(p_scorer: PlayerAgent, is_equalizer: bool, is_late_winner: bool, goal_side_x: float, tuning: PhysicsTuning, rng: RandomNumberGenerator) -> int:
	scorer = p_scorer
	var hl := tuning.pitch_length * 0.5
	var hw := tuning.pitch_width * 0.5

	var pool: Array[int] = [Style.CALM_ARMS, Style.AIRPLANE_RUN, Style.KNEE_SLIDE, Style.CORNER_FLAG, Style.GROUP_HUDDLE]
	if is_equalizer or is_late_winner:
		pool = [Style.CORNER_FLAG, Style.KNEE_SLIDE, Style.GROUP_HUDDLE]
	pool.erase(last_style)
	active_style = pool[rng.randi_range(0, pool.size() - 1)]
	last_style = active_style
	timer = 3.1

	if active_style == Style.CORNER_FLAG:
		var corner_z := hw - 1.2 if p_scorer.pos.z >= 0.0 else -(hw - 1.2)
		target_spot = Vector3(goal_side_x * (hl - 1.4), 0.0, corner_z)
	else:
		target_spot = Vector3(
			clampf(p_scorer.pos.x - goal_side_x * 4.5, -hl + 3.0, hl - 3.0),
			0.0,
			clampf(p_scorer.pos.z + (3.5 if p_scorer.pos.z < 0.0 else -3.5), -hw + 3.5, hw - 3.5)
		)
	return active_style


func force_corner_celebration(p_scorer: PlayerAgent, goal_side_x: float, tuning: PhysicsTuning) -> void:
	scorer = p_scorer
	active_style = Style.CORNER_FLAG
	last_style = Style.CORNER_FLAG
	timer = 3.1
	var hl := tuning.pitch_length * 0.5
	var hw := tuning.pitch_width * 0.5
	var corner_z := hw - 0.85
	scorer.pos = Vector3(goal_side_x * (hl - 1.15), 0.0, corner_z - 0.55)
	var dir_in := Vector3(-goal_side_x * 0.45, 0.0, -signf(scorer.pos.z) * 0.88).normalized()
	scorer.facing_yaw = atan2(dir_in.x, dir_in.z)
	target_spot = scorer.pos


func step(dt: float, teammates: Array[PlayerAgent]) -> bool:
	timer = maxf(0.0, timer - dt)
	if scorer == null:
		return true
	var delta := target_spot - scorer.pos
	delta.y = 0.0
	if delta.length() > 1.1:
		var d := delta.normalized()
		scorer.pos += d * 6.5 * dt
		scorer.facing_yaw = atan2(d.x, d.z)
		scorer.anim_name = "celebrate_arms"
	else:
		match active_style:
			Style.CALM_ARMS:
				scorer.anim_name = "celebrate_calm"
			Style.AIRPLANE_RUN:
				scorer.anim_name = "celebrate_arms"
			Style.KNEE_SLIDE:
				scorer.anim_name = "celebrate_slide"
			Style.CORNER_FLAG:
				scorer.anim_name = "celebrate_corner"
			Style.GROUP_HUDDLE:
				scorer.anim_name = "celebrate_group"

	# Up to 2 nearby teammates jog over gently
	var runners := 0
	for tm in teammates:
		if tm == scorer or tm.is_sent_off or tm.is_goalkeeper():
			continue
		if runners >= 2:
			break
		runners += 1
		var slot := scorer.pos + Vector3(-1.4 * runners, 0.0, 1.2 if runners == 1 else -1.2)
		var td := slot - tm.pos
		td.y = 0.0
		if td.length() > 0.7:
			tm.pos += td.normalized() * 5.2 * dt
			tm.facing_yaw = atan2(td.x, td.z)
			tm.anim_name = "jog"
		else:
			tm.anim_name = "celebrate_calm"
		tm.sync_rig(dt, false, true)
	scorer.sync_rig(dt, false, true)
	return timer <= 0.0
