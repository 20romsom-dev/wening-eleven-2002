class_name MatchEvent
extends RefCounted

## Unified match event bus payload ensuring CommentaryDirector and MatchHUD
## read exact actor/target attribution from the event, never from current cursor.

enum Type {
	KICKOFF,
	PASS_COMPLETED,
	THROUGH_BALL,
	SHOT,
	SAVE,
	WOODWORK,
	GOAL_CONFIRMED,
	GOAL_DISALLOWED,
	FOUL,
	CARD,
	SUBSTITUTION,
	HALF_TIME,
	FULL_TIME,
	SET_PIECE,
}

var type: int = Type.KICKOFF
var actor_id: String = ""
var actor_team: int = 0 # 0 = home, 1 = away
var secondary_id: String = "" # receiver, goalkeeper, or subbed-off player
var secondary_team: int = 0
var team_code: String = ""
var minute: int = 0
var half: int = 1
var score_home: int = 0
var score_away: int = 0
var danger: float = 0.0 # 0.0 .. 1.0
var world_pos: Vector3 = Vector3.ZERO
var is_own_goal: bool = false
var is_equalizer: bool = false
var is_late_winner: bool = false
var card_type: int = 0 # 0 = none, 1 = yellow, 2 = red (direct), 3 = second yellow -> red
var set_piece_kind: String = "" # "throw_in", "corner", "free_kick", "penalty", "goal_kick"
var timestamp_ms: int = 0


static func create(
	ev_type: int,
	p_actor_id: String = "",
	p_actor_team: int = 0,
	p_secondary_id: String = "",
	p_minute: int = 0,
	p_score_home: int = 0,
	p_score_away: int = 0,
	p_danger: float = 0.0,
	p_pos: Vector3 = Vector3.ZERO
) -> MatchEvent:
	var ev := MatchEvent.new()
	ev.type = ev_type
	ev.actor_id = p_actor_id
	ev.actor_team = p_actor_team
	ev.secondary_id = p_secondary_id
	ev.minute = p_minute
	ev.score_home = p_score_home
	ev.score_away = p_score_away
	ev.danger = clampf(p_danger, 0.0, 1.0)
	ev.world_pos = p_pos
	ev.timestamp_ms = Time.get_ticks_msec()
	return ev
