class_name Referee
extends RefCounted

## Match referee enforcing pass-moment offside + interference, whole-ball boundary restarts,
## body-before-ball foul detection, advantage window, yellow/2nd-yellow/red cards with 10v11 ejection,
## and penalty/free-kick/corner/throw-in decisions.

signal foul_called(offender: PlayerAgent, victim: PlayerAgent, card_type: int, spot: Vector3, is_penalty: bool)
signal offside_called(offender: PlayerAgent, spot: Vector3)

# Pass-moment offside snapshot
var _offside_armed: bool = false
var _offside_team: int = -1
var _flagged_offside_ids: Array[String] = []
var _offside_spots: Dictionary = {}

# Advantage window
var advantage_active: bool = false
var _adv_timer: float = 0.0
var _adv_offender: PlayerAgent = null
var _adv_victim: PlayerAgent = null
var _adv_spot: Vector3 = Vector3.ZERO
var _adv_card: int = 0
var _adv_team_benefited: int = -1


func clear_offside_snapshot() -> void:
	_offside_armed = false
	_flagged_offside_ids.clear()
	_offside_spots.clear()


## Captures offside state at the EXACT moment a teammate passes the ball.
func on_pass_kicked(passer: PlayerAgent, teammates: Array[PlayerAgent], opponents: Array[PlayerAgent], ball_pos: Vector3) -> void:
	clear_offside_snapshot()
	var atk_sign := 1.0 if passer.team_idx == 0 else -1.0

	# Collect opponent X coordinates to find second-last defender line
	var opp_xs: Array[float] = []
	for opp in opponents:
		if not opp.is_sent_off:
			opp_xs.append(opp.pos.x)
	opp_xs.sort()
	if opp_xs.size() < 2:
		return

	var second_last_x := opp_xs[opp_xs.size() - 2] if passer.team_idx == 0 else opp_xs[1]
	var offside_ref_x := maxf(0.0, maxf(ball_pos.x, second_last_x)) if passer.team_idx == 0 else minf(0.0, minf(ball_pos.x, second_last_x))

	for tm in teammates:
		if tm == passer or tm.is_sent_off or tm.is_goalkeeper():
			continue
		var past_half := (tm.pos.x * atk_sign) > 0.15
		var ahead_of_line := (tm.pos.x > offside_ref_x + 0.18) if passer.team_idx == 0 else (tm.pos.x < offside_ref_x - 0.18)
		if past_half and ahead_of_line:
			_flagged_offside_ids.append(tm.id)
			_offside_spots[tm.id] = tm.pos
			_offside_armed = true
			_offside_team = passer.team_idx


## Checks active participation: whistling ONLY if a flagged player touches the ball or enters play!
func check_offside_interference(toucher: PlayerAgent) -> bool:
	if not _offside_armed:
		return false
	if toucher.team_idx != _offside_team:
		# Opponent cleanly intercepted -> reset offside flag
		clear_offside_snapshot()
		return false
	if _flagged_offside_ids.has(toucher.id):
		var spot: Vector3 = _offside_spots.get(toucher.id, toucher.pos)
		clear_offside_snapshot()
		offside_called.emit(toucher, spot)
		return true
	return false


func is_offside_armed_for(player_id: String) -> bool:
	return _offside_armed and _flagged_offside_ids.has(player_id)


func step_advantage(dt: float, ball: BallSim, tuning: PhysicsTuning) -> void:
	if not advantage_active:
		return
	_adv_timer -= dt
	if ball.owner_team != _adv_team_benefited or _adv_timer <= 0.0:
		var was_lost := (ball.owner_team != _adv_team_benefited and not ball.owner_player_id.is_empty())
		advantage_active = false
		if was_lost and _adv_offender != null:
			var is_pk := is_in_penalty_box(_adv_spot, 1 - _adv_offender.team_idx, tuning)
			var card := issue_card(_adv_offender, _adv_card)
			foul_called.emit(_adv_offender, _adv_victim, card, _adv_spot, is_pk)


## Checks body-before-ball tackle collision. Returns true if a foul is called immediately.
func evaluate_tackle_contact(
	tackler: PlayerAgent,
	carrier: PlayerAgent,
	ball: BallSim,
	tuning: PhysicsTuning
) -> bool:
	if tackler.is_sent_off or carrier.is_sent_off or tackler.team_idx == carrier.team_idx:
		return false
	var dist_body := Vector2(tackler.pos.x - carrier.pos.x, tackler.pos.z - carrier.pos.z).length()
	var dist_ball := Vector2(tackler.pos.x - ball.pos.x, tackler.pos.z - ball.pos.z).length()
	if dist_body > 1.05:
		return false

	# Clean ball-first win if tackler reached ball closer & ahead of carrier body
	if dist_ball < 0.85 and dist_ball + 0.15 < dist_body:
		return false

	# Body hit before ball -> FOUL!
	var carrier_fwd := carrier.get_forward_dir()
	var from_behind := tackler.tackle_dir.dot(carrier_fwd) > 0.45
	var in_box := is_in_penalty_box(carrier.pos, carrier.team_idx, tuning)
	var is_dogso := _is_last_defender_denial(carrier, tackler, tuning)
	var severity := 2 if (from_behind and is_dogso) else (1 if (from_behind or tackler.action_state == PlayerAgent.ActionState.TACKLE_SLIDE) else 0)

	# Victim stumbles
	carrier.action_state = PlayerAgent.ActionState.STUMBLE
	carrier.state_timer = tuning.stumble_recovery_s
	carrier.anim_name = "stumble"
	carrier.has_ball = false
	ball.release_to_play()

	# Advantage check if carrier's team retains loose ball momentum outside box
	if not in_box and severity < 2 and ball.vel.length() > 4.0 and randf() < 0.28:
		advantage_active = true
		_adv_timer = 2.0
		_adv_offender = tackler
		_adv_victim = carrier
		_adv_spot = carrier.pos
		_adv_card = severity
		_adv_team_benefited = carrier.team_idx
		return false

	var card := issue_card(tackler, severity)
	foul_called.emit(tackler, carrier, card, carrier.pos, in_box)
	return true


func issue_card(p: PlayerAgent, severity: int) -> int:
	if severity == 0:
		return 0
	if severity == 2 or p.yellow_cards >= 1:
		var was_second_yellow := (p.yellow_cards >= 1 and severity == 1)
		if was_second_yellow:
			p.yellow_cards += 1
		p.red_card = true
		p.is_sent_off = true
		return 3 if was_second_yellow else 2
	p.yellow_cards += 1
	return 1


func force_scenario_foul(tackler: PlayerAgent, victim: PlayerAgent, direct_red: bool, spot: Vector3, tuning: PhysicsTuning) -> void:
	var card := issue_card(tackler, 2 if direct_red else 1)
	var is_pk := is_in_penalty_box(spot, victim.team_idx, tuning)
	foul_called.emit(tackler, victim, card, spot, is_pk)


static func is_in_penalty_box(pos: Vector3, defending_team: int, tuning: PhysicsTuning) -> bool:
	var hl := tuning.pitch_length * 0.5
	var gx := -hl if defending_team == 0 else hl
	return absf(pos.x - gx) <= tuning.penalty_area_depth and absf(pos.z) <= tuning.penalty_area_width * 0.5


static func _is_last_defender_denial(carrier: PlayerAgent, tackler: PlayerAgent, tuning: PhysicsTuning) -> bool:
	var atk_sign := 1.0 if carrier.team_idx == 0 else -1.0
	return (carrier.pos.x * atk_sign) > 22.0 and tackler.pos.distance_to(carrier.pos) < 1.8
