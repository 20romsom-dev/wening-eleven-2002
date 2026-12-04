class_name CommentaryDirector
extends Node

## Event-driven offline sports commentary director (Japanese & Egyptian Arabic).
## Reads player identity strictly from MatchEvent.actor_id, manages priority interruption
## with 90ms fade, stitches [Name/Fallback] + [Phrase] sequentially on one voice channel,
## suppresses goal re-calls during replays, and logs every spoken cue for verification.

signal commentary_triggered(event_type: int, actor_id: String, subtitle: String, clips: Array[String])

var _voice_player: AudioStreamPlayer = null
var _lexicon: Dictionary = {}
var _queue: Array[Dictionary] = [] # [{ "path": String }]
var _current_priority: int = -1
var _fading_out: bool = false
var _fade_timer: float = 0.0
var _pending_after_fade: Array[Dictionary] = []
var _pending_priority: int = -1

var _pass_cooldown: float = 0.0
var _consecutive_passes: int = 0
var _last_phrase_by_key: Dictionary = {}
var _history_log: Array[Dictionary] = []
var is_replay_suppressed: bool = false


func _ready() -> void:
	_voice_player = AudioStreamPlayer.new()
	_voice_player.bus = AudioBusSetup.BUS_COMMENTARY
	_voice_player.finished.connect(_on_clip_finished)
	add_child(_voice_player)
	_load_lexicon()


func _load_lexicon() -> void:
	var f := FileAccess.open("res://data/pronunciation_lexicon.json", FileAccess.READ)
	if f != null:
		var parsed: Variant = JSON.parse_string(f.get_as_text())
		if typeof(parsed) == TYPE_DICTIONARY:
			_lexicon = parsed


func _process(delta: float) -> void:
	if _pass_cooldown > 0.0:
		_pass_cooldown = maxf(0.0, _pass_cooldown - delta)

	if _fading_out:
		_fade_timer -= delta
		var ratio := clampf(_fade_timer / 0.09, 0.0, 1.0)
		_voice_player.volume_db = linear_to_db(maxf(ratio, 0.001))
		if _fade_timer <= 0.0:
			_fading_out = false
			_voice_player.stop()
			_voice_player.volume_db = 0.0
			_queue = _pending_after_fade.duplicate()
			_current_priority = _pending_priority
			_pending_after_fade.clear()
			_play_next_in_queue()


func stop_all() -> void:
	_queue.clear()
	_pending_after_fade.clear()
	_fading_out = false
	_current_priority = -1
	_voice_player.stop()
	_voice_player.volume_db = 0.0
	if AudioBusSetup != null:
		AudioBusSetup.set_commentary_ducking(false)


func get_history_log() -> Array[Dictionary]:
	return _history_log


func clear_history() -> void:
	_history_log.clear()
	_consecutive_passes = 0
	_pass_cooldown = 0.0


func on_match_event(ev: MatchEvent, home_team: Dictionary, away_team: Dictionary) -> void:
	if is_replay_suppressed:
		return
	var lang := GameSettings.commentary_language
	if lang == "off":
		return
	if lang != "ja" and lang != "ar_eg":
		lang = "ja"

	var prio := _priority_for_event(ev)

	# Pass spam throttling & consecutive cap
	if ev.type == MatchEvent.Type.PASS_COMPLETED:
		if _pass_cooldown > 0.0 or _consecutive_passes >= 2 or _voice_player.playing:
			return
		_consecutive_passes += 1
		_pass_cooldown = 3.2
	else:
		_consecutive_passes = 0

	var phrase_key := _phrase_key_for_event(ev)
	if phrase_key.is_empty():
		return

	var phrase_info := _pick_phrase(phrase_key, lang)
	if phrase_info.is_empty():
		return

	var actor_team_dict := home_team if ev.actor_team == 0 else away_team
	var actor_player := _find_player(actor_team_dict, ev.actor_id)
	var name_clip := _resolve_player_or_fallback_clip(actor_player, actor_team_dict, lang)
	var actor_display := _display_name_for_lang(actor_player, actor_team_dict, lang)

	var clips: Array[String] = []
	var subtitle := ""

	# Natural language clip ordering:
	# - On Goals / Big Saves / Shots / Through Balls / Passes: name then phrase (or phrase then name for goals)
	if ev.type == MatchEvent.Type.GOAL_CONFIRMED and not ev.is_own_goal:
		clips.append(str(phrase_info["file"]))
		if not name_clip.is_empty():
			clips.append(name_clip)
		subtitle = "%s %s" % [str(phrase_info["display"]), actor_display]
	elif ev.type in [MatchEvent.Type.PASS_COMPLETED, MatchEvent.Type.THROUGH_BALL, MatchEvent.Type.SHOT, MatchEvent.Type.SAVE, MatchEvent.Type.FOUL, MatchEvent.Type.CARD, MatchEvent.Type.SUBSTITUTION]:
		if not name_clip.is_empty():
			clips.append(name_clip)
		clips.append(str(phrase_info["file"]))
		subtitle = ("%s — %s" % [actor_display, str(phrase_info["display"])]) if not actor_display.is_empty() else str(phrase_info["display"])
	else:
		clips.append(str(phrase_info["file"]))
		subtitle = str(phrase_info["display"])

	# Record verifiable audit entry
	_history_log.append({
		"event_type": ev.type,
		"phrase_key": phrase_key,
		"actor_id": ev.actor_id,
		"secondary_id": ev.secondary_id,
		"actor_display": actor_display,
		"lang": lang,
		"priority": prio,
		"subtitle": subtitle,
		"clips": clips,
		"minute": ev.minute,
	})
	commentary_triggered.emit(ev.type, ev.actor_id, subtitle, clips)

	var items: Array[Dictionary] = []
	for c in clips:
		items.append({"path": c})

	if _voice_player.playing or _fading_out:
		if prio > _current_priority and prio >= 3:
			# 90ms fade-out interrupt for critical moments (Goals, Red Cards, Big Saves, Woodwork)
			_pending_after_fade = items
			_pending_priority = prio
			_fading_out = true
			_fade_timer = 0.09
		return

	_queue = items
	_current_priority = prio
	_play_next_in_queue()


func _play_next_in_queue() -> void:
	while not _queue.is_empty():
		var nxt: Dictionary = _queue.pop_front()
		var p := str(nxt["path"])
		if ResourceLoader.exists(p):
			var st := load(p) as AudioStream
			if st != null:
				if st is AudioStreamOggVorbis:
					(st as AudioStreamOggVorbis).loop = false
				_voice_player.stream = st
				_voice_player.volume_db = 0.0
				_voice_player.play()
				if AudioBusSetup != null:
					AudioBusSetup.set_commentary_ducking(true)
				return
	_current_priority = -1
	if AudioBusSetup != null:
		AudioBusSetup.set_commentary_ducking(false)


func _on_clip_finished() -> void:
	if _fading_out:
		return
	_play_next_in_queue()


func _priority_for_event(ev: MatchEvent) -> int:
	match ev.type:
		MatchEvent.Type.GOAL_CONFIRMED:
			return 5
		MatchEvent.Type.GOAL_DISALLOWED:
			return 4
		MatchEvent.Type.CARD:
			return 4 if ev.card_type >= 2 else 2
		MatchEvent.Type.SAVE, MatchEvent.Type.WOODWORK:
			return 3
		MatchEvent.Type.SHOT, MatchEvent.Type.FOUL:
			return 2
		MatchEvent.Type.THROUGH_BALL, MatchEvent.Type.SUBSTITUTION, MatchEvent.Type.HALF_TIME, MatchEvent.Type.FULL_TIME, MatchEvent.Type.KICKOFF:
			return 1
		_:
			return 0


func _phrase_key_for_event(ev: MatchEvent) -> String:
	match ev.type:
		MatchEvent.Type.KICKOFF:
			return "KICKOFF"
		MatchEvent.Type.PASS_COMPLETED:
			return "PASS_COMPLETED"
		MatchEvent.Type.THROUGH_BALL:
			return "THROUGH_BALL"
		MatchEvent.Type.SHOT:
			return "SHOT"
		MatchEvent.Type.SAVE:
			return "SAVE"
		MatchEvent.Type.WOODWORK:
			return "WOODWORK"
		MatchEvent.Type.GOAL_CONFIRMED:
			if ev.is_own_goal:
				return "GOAL_OWN"
			if ev.is_equalizer:
				return "GOAL_EQUALIZER"
			if ev.is_late_winner:
				return "GOAL_WINNER"
			return "GOAL_CONFIRMED"
		MatchEvent.Type.GOAL_DISALLOWED:
			return "GOAL_DISALLOWED"
		MatchEvent.Type.FOUL:
			return "FOUL"
		MatchEvent.Type.CARD:
			return "CARD_RED" if ev.card_type >= 2 else "CARD_YELLOW"
		MatchEvent.Type.SUBSTITUTION:
			return "SUBSTITUTION"
		MatchEvent.Type.HALF_TIME:
			return "HALF_TIME"
		MatchEvent.Type.FULL_TIME:
			return "FULL_TIME"
	return ""


func _pick_phrase(phrase_key: String, lang: String) -> Dictionary:
	var by_lang: Dictionary = _lexicon.get("phrases", {}).get(phrase_key, {})
	var arr: Array = by_lang.get(lang, [])
	if arr.is_empty():
		return {}
	var last_id := str(_last_phrase_by_key.get("%s_%s" % [lang, phrase_key], ""))
	var candidates: Array = []
	for item in arr:
		if str(item.get("id", "")) != last_id:
			candidates.append(item)
	if candidates.is_empty():
		candidates = arr
	var chosen: Dictionary = candidates[randi() % candidates.size()]
	_last_phrase_by_key["%s_%s" % [lang, phrase_key]] = str(chosen.get("id", ""))
	return chosen


func _find_player(team_dict: Dictionary, player_id: String) -> Dictionary:
	if player_id.is_empty():
		return {}
	for p in team_dict.get("players", []):
		if str(p.get("id", "")) == player_id:
			return p
	return {}


## Resolves pre-baked surname clip; falls back to shirt number or team clip if player was custom-edited!
func _resolve_player_or_fallback_clip(player: Dictionary, team_dict: Dictionary, lang: String) -> String:
	if player.is_empty():
		var tid := str(team_dict.get("id", ""))
		var tpath := "res://assets/audio/commentary/%s/teams/%s.ogg" % [lang, tid]
		return tpath if ResourceLoader.exists(tpath) else ""
	if not bool(player.get("custom_edited", false)):
		var vid := str(player.get("voice_id", ""))
		if not vid.is_empty():
			var npath := "res://assets/audio/commentary/%s/names/%s.ogg" % [lang, vid]
			if ResourceLoader.exists(npath):
				return npath
	# Fallback cleanly to shirt number or team name (never unreadable raw English inside Japanese!)
	var num := clampi(int(player.get("number", 0)), 1, 99)
	var num_path := "res://assets/audio/commentary/%s/numbers/num_%02d.ogg" % [lang, num]
	if ResourceLoader.exists(num_path):
		return num_path
	var team_id := str(team_dict.get("id", ""))
	var team_path := "res://assets/audio/commentary/%s/teams/%s.ogg" % [lang, team_id]
	return team_path if ResourceLoader.exists(team_path) else ""


func _display_name_for_lang(player: Dictionary, team_dict: Dictionary, lang: String) -> String:
	if player.is_empty():
		return str(team_dict.get("name_ja" if lang == "ja" else "name_ar", ""))
	if lang == "ja":
		return str(player.get("name_ja", "#%d" % int(player.get("number", 1))))
	return str(player.get("name_ar", "#%d" % int(player.get("number", 1))))
