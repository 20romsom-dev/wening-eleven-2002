extends Node

## Programmatically constructs audio buses (Commentary, Crowd, PitchSFX, Music),
## applies volume mixing, handles smooth ducking during active commentary,
## and plays one-shot SFX & menu music.

const BUS_MASTER := "Master"
const BUS_COMMENTARY := "Commentary"
const BUS_CROWD := "Crowd"
const BUS_SFX := "PitchSFX"
const BUS_MUSIC := "Music"

var _sfx_cache: Dictionary = {}
var _sfx_players: Array[AudioStreamPlayer] = []
var _music_player: AudioStreamPlayer = null
var _crowd_ambient_player: AudioStreamPlayer = null
var _crowd_react_player: AudioStreamPlayer = null
var _duck_factor: float = 1.0 # 1.0 normal, ~0.42 while commentary speaks
var _duck_target: float = 1.0
var _crowd_base_db: float = -4.0
var _music_base_db: float = -8.0


func _ready() -> void:
	_ensure_bus(BUS_COMMENTARY)
	_ensure_bus(BUS_CROWD)
	_ensure_bus(BUS_SFX)
	_ensure_bus(BUS_MUSIC)

	for i in 8:
		var p := AudioStreamPlayer.new()
		p.bus = BUS_SFX
		add_child(p)
		_sfx_players.append(p)

	_music_player = AudioStreamPlayer.new()
	_music_player.bus = BUS_MUSIC
	add_child(_music_player)

	_crowd_ambient_player = AudioStreamPlayer.new()
	_crowd_ambient_player.bus = BUS_CROWD
	add_child(_crowd_ambient_player)

	_crowd_react_player = AudioStreamPlayer.new()
	_crowd_react_player.bus = BUS_CROWD
	add_child(_crowd_react_player)

	_preload_sfx()


func _process(delta: float) -> void:
	if not is_equal_approx(_duck_factor, _duck_target):
		_duck_factor = move_toward(_duck_factor, _duck_target, delta * 5.0)
		_apply_duck_volumes()


func _ensure_bus(bus_name: String) -> void:
	if AudioServer.get_bus_index(bus_name) == -1:
		var idx: int = AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, bus_name)
		AudioServer.set_bus_send(idx, BUS_MASTER)


func _preload_sfx() -> void:
	var sfx_names: Array[String] = [
		"kick_pass", "kick_shot", "kick_trap", "post_clang", "net_swish",
		"whistle_start", "whistle_foul", "whistle_end",
		"menu_move", "menu_select", "card_whoosh",
	]
	for s in sfx_names:
		var path := "res://assets/audio/sfx/%s.wav" % s
		if ResourceLoader.exists(path):
			_sfx_cache[s] = load(path)


func apply_volumes(master_v: float, comm_v: float, crowd_v: float, sfx_v: float, music_v: float) -> void:
	_set_bus_linear(BUS_MASTER, master_v)
	_set_bus_linear(BUS_COMMENTARY, comm_v)
	_crowd_base_db = linear_to_db(maxf(crowd_v, 0.0001))
	_music_base_db = linear_to_db(maxf(music_v, 0.0001))
	_set_bus_linear(BUS_SFX, sfx_v)
	_apply_duck_volumes()


func _set_bus_linear(bus_name: String, lin: float) -> void:
	var idx := AudioServer.get_bus_index(bus_name)
	if idx >= 0:
		AudioServer.set_bus_mute(idx, lin <= 0.005)
		AudioServer.set_bus_volume_db(idx, linear_to_db(maxf(lin, 0.0001)))


func _apply_duck_volumes() -> void:
	var crowd_idx := AudioServer.get_bus_index(BUS_CROWD)
	if crowd_idx >= 0:
		var crowd_lin := db_to_linear(_crowd_base_db) * lerpf(0.46, 1.0, _duck_factor)
		AudioServer.set_bus_mute(crowd_idx, crowd_lin <= 0.003)
		AudioServer.set_bus_volume_db(crowd_idx, linear_to_db(maxf(crowd_lin, 0.0001)))
	var music_idx := AudioServer.get_bus_index(BUS_MUSIC)
	if music_idx >= 0:
		var music_lin := db_to_linear(_music_base_db) * lerpf(0.32, 1.0, _duck_factor)
		AudioServer.set_bus_mute(music_idx, music_lin <= 0.003)
		AudioServer.set_bus_volume_db(music_idx, linear_to_db(maxf(music_lin, 0.0001)))


func set_commentary_ducking(active: bool) -> void:
	_duck_target = 0.0 if active else 1.0


func play_sfx(sfx_name: String, volume_db: float = 0.0, pitch_scale: float = 1.0) -> void:
	var stream: AudioStream = _sfx_cache.get(sfx_name, null)
	if stream == null:
		return
	for p in _sfx_players:
		if not p.playing:
			p.stream = stream
			p.volume_db = volume_db
			p.pitch_scale = pitch_scale
			p.play()
			return
	_sfx_players[0].stream = stream
	_sfx_players[0].volume_db = volume_db
	_sfx_players[0].pitch_scale = pitch_scale
	_sfx_players[0].play()


func play_menu_music(enabled: bool) -> void:
	if not enabled:
		if _music_player.playing:
			_music_player.stop()
		return
	var path := "res://assets/audio/music/menu_theme_98.ogg"
	if ResourceLoader.exists(path):
		var st := load(path) as AudioStream
		if st is AudioStreamOggVorbis:
			(st as AudioStreamOggVorbis).loop = true
		if _music_player.stream != st:
			_music_player.stream = st
		if not _music_player.playing:
			_music_player.play()


func start_crowd_ambient(active: bool) -> void:
	if not active:
		_crowd_ambient_player.stop()
		_crowd_react_player.stop()
		return
	var path := "res://assets/audio/crowd/crowd_ambient.ogg"
	if ResourceLoader.exists(path):
		var st := load(path) as AudioStream
		if st is AudioStreamOggVorbis:
			(st as AudioStreamOggVorbis).loop = true
		_crowd_ambient_player.stream = st
		_crowd_ambient_player.volume_db = -4.0
		if not _crowd_ambient_player.playing:
			_crowd_ambient_player.play()


func trigger_crowd_reaction(kind: String) -> void:
	var path := "res://assets/audio/crowd/crowd_%s.ogg" % kind
	if ResourceLoader.exists(path):
		var st := load(path) as AudioStream
		if st is AudioStreamOggVorbis:
			(st as AudioStreamOggVorbis).loop = false
		_crowd_react_player.stream = st
		_crowd_react_player.volume_db = 0.0
		_crowd_react_player.play()
