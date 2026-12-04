class_name PlayerAgent
extends RefCounted

## Runtime state for each of the 22 active footballers on the pitch.

enum ActionState {
	IDLE,
	JOG,
	SPRINT,
	TURN,
	STOP,
	RECEIVE,
	PASS_WINDUP,
	SHOT_WINDUP,
	TACKLE_SLIDE,
	SLIDE_RECOVER,
	STUMBLE,
	BLOCK,
	HEADER,
	KEEPER_DIVE,
	APPEAL,
	CELEBRATE,
}

var id: String = ""
var team_idx: int = 0 # 0 = home, 1 = away
var squad_index: int = 0
var data: Dictionary = {}
var role: String = "CMF"
var number: int = 10
var preferred_foot: String = "R"

# Physics & movement state
var pos: Vector3 = Vector3.ZERO
var vel: Vector3 = Vector3.ZERO
var jump_y: float = 0.0
var jump_vy: float = 0.0
var facing_yaw: float = 0.0
var stamina: float = 1.0 # 0.15 .. 1.0

# Action / recovery timers
var action_state: int = ActionState.IDLE
var anim_name: String = "idle"
var state_timer: float = 0.0
var tackle_dir: Vector3 = Vector3.FORWARD
var kick_pending: bool = false
var kick_contact_timer: float = 0.0
var kick_payload: Dictionary = {}
var dribble_touch_timer: float = 0.0
var one_two_runner_timer: float = 0.0

# Discipline & AI hysteresis
var yellow_cards: int = 0
var red_card: bool = false
var is_sent_off: bool = false
var ai_state: String = "HOLD_SHAPE"
var ai_dwell_timer: float = 0.0
var ai_home_anchor: Vector3 = Vector3.ZERO
var has_ball: bool = false
var controller_slot: int = 0 # 0 = AI, 1 = P1, 2 = P2

var rig: LowPolyPlayerBuilder.PlayerRig = null


func setup(p_data: Dictionary, p_team_idx: int, p_squad_idx: int) -> void:
	data = p_data
	id = str(p_data.get("id", "P_%d_%d" % [p_team_idx, p_squad_idx]))
	team_idx = p_team_idx
	squad_index = p_squad_idx
	role = str(p_data.get("role", "CMF"))
	number = int(p_data.get("number", p_squad_idx + 1))
	preferred_foot = str(p_data.get("foot", "R"))
	stamina = 1.0
	yellow_cards = 0
	red_card = false
	is_sent_off = false


func stat(key: String, default_val: float = 70.0) -> float:
	return float(data.get(key, default_val))


func is_goalkeeper() -> bool:
	return role == "GK"


func can_act() -> bool:
	return not is_sent_off and action_state not in [
		ActionState.TACKLE_SLIDE,
		ActionState.SLIDE_RECOVER,
		ActionState.STUMBLE,
		ActionState.KEEPER_DIVE,
	]


func can_steal_or_touch() -> bool:
	return not is_sent_off and action_state not in [
		ActionState.SLIDE_RECOVER,
		ActionState.STUMBLE,
	]


func get_forward_dir() -> Vector3:
	return Vector3(sin(facing_yaw), 0.0, cos(facing_yaw)).normalized()


func sync_rig(dt: float, force_visible: bool = false, hide_cursor: bool = false) -> void:
	if rig == null:
		return
	if is_sent_off and not force_visible:
		rig.visible = false
		return
	rig.visible = true
	rig.position = Vector3(pos.x, 0.0, pos.z)
	var spd := Vector2(vel.x, vel.z).length()
	rig.update_animation(dt, spd, anim_name, facing_yaw, jump_y)
	if rig.cursor_node != null:
		rig.cursor_node.visible = (controller_slot > 0) and not hide_cursor
		if rig.cursor_node.visible:
			var lbl := rig.cursor_node.get_node_or_null("Num") as Label3D
			if lbl != null:
				lbl.text = str(controller_slot)
				lbl.modulate = Color("#FFE838") if controller_slot == 1 else Color("#FF6A48")
