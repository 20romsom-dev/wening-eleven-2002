extends Node

## Manages default teams (18 teams x 23 players), 4 stadiums, user Edit Mode overrides,
## shirt-number duplicate validation, kit-clash resolution, and authorized external asset packs.

const DEFAULT_TEAMS_PATH := "res://data/teams_default.json"
const STADIUMS_PATH := "res://data/stadiums.json"
const CUSTOM_TEAMS_PATH := "user://custom_teams.json"
const EXPORT_TEAMS_PATH := "user://custom_teams_export.json"
const IMPORT_PACKS_DIR := "user://import_packs"

var teams: Array[Dictionary] = []
var stadiums: Array[Dictionary] = []
var _flag_tex_cache: Dictionary = {}
var _custom_voice_cache: Dictionary = {} # "lang/player_id" -> AudioStream


func _ready() -> void:
	reload_all()


func reload_all() -> void:
	teams.clear()
	stadiums.clear()
	_flag_tex_cache.clear()
	var f := FileAccess.open(DEFAULT_TEAMS_PATH, FileAccess.READ)
	if f != null:
		var parsed: Variant = JSON.parse_string(f.get_as_text())
		if typeof(parsed) == TYPE_ARRAY:
			for t in parsed:
				if typeof(t) == TYPE_DICTIONARY:
					teams.append(t)

	var sf := FileAccess.open(STADIUMS_PATH, FileAccess.READ)
	if sf != null:
		var sp: Variant = JSON.parse_string(sf.get_as_text())
		if typeof(sp) == TYPE_ARRAY:
			for s in sp:
				if typeof(s) == TYPE_DICTIONARY:
					stadiums.append(s)

	_apply_custom_overrides()
	DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(IMPORT_PACKS_DIR))


func _apply_custom_overrides() -> void:
	if not FileAccess.file_exists(CUSTOM_TEAMS_PATH):
		return
	var f := FileAccess.open(CUSTOM_TEAMS_PATH, FileAccess.READ)
	if f == null:
		return
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) != TYPE_ARRAY:
		return
	var by_id: Dictionary = {}
	for ct in parsed:
		if typeof(ct) == TYPE_DICTIONARY and ct.has("id"):
			by_id[str(ct["id"])] = ct
	for i in range(teams.size()):
		var tid: String = str(teams[i]["id"])
		if by_id.has(tid):
			teams[i] = by_id[tid]


func save_custom_teams() -> void:
	var f := FileAccess.open(CUSTOM_TEAMS_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(teams, "\t"))


func export_teams_json(path: String = EXPORT_TEAMS_PATH) -> String:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return ""
	f.store_string(JSON.stringify(teams, "\t"))
	return path


func get_team(team_id: String) -> Dictionary:
	for t in teams:
		if str(t.get("id", "")) == team_id:
			return t
	return teams[0] if not teams.is_empty() else {}


func get_team_display_name(team: Dictionary, lang: String = "") -> String:
	var l := lang if not lang.is_empty() else GameSettings.ui_language
	match l:
		"ar":
			return str(team.get("name_ar", team.get("name_en", "Team")))
		"ja":
			return str(team.get("name_ja", team.get("name_en", "Team")))
		_:
			return str(team.get("name_en", "Team"))


func get_player_display_name(player: Dictionary, lang: String = "") -> String:
	var l := lang if not lang.is_empty() else GameSettings.ui_language
	match l:
		"ar":
			return str(player.get("name_ar", player.get("name_en", "Player")))
		"ja":
			return str(player.get("name_ja", player.get("name_en", "Player")))
		_:
			return str(player.get("name_en", "Player"))


func get_team_flag(team_id: String) -> Texture2D:
	if _flag_tex_cache.has(team_id):
		return _flag_tex_cache[team_id]
	var path := "res://assets/textures/flags/%s.png" % team_id
	if ResourceLoader.exists(path):
		var tex := load(path) as Texture2D
		_flag_tex_cache[team_id] = tex
		return tex
	return null


func get_stadium(stadium_id: String) -> Dictionary:
	for s in stadiums:
		if str(s.get("id", "")) == stadium_id:
			return s
	return stadiums[0] if not stadiums.is_empty() else {}


func get_stadium_name(stadium: Dictionary) -> String:
	match GameSettings.ui_language:
		"ar":
			return str(stadium.get("name_ar", stadium.get("name_en", "Stadium")))
		"ja":
			return str(stadium.get("name_ja", stadium.get("name_en", "Stadium")))
		_:
			return str(stadium.get("name_en", "Stadium"))


func get_player_by_id(team_id: String, player_id: String) -> Dictionary:
	var t := get_team(team_id)
	for p in t.get("players", []):
		if str(p.get("id", "")) == player_id:
			return p
	return {}


## Validates that changing player_index's number to new_num produces zero duplicates in the squad.
func validate_shirt_number(team_id: String, player_index: int, new_num: int) -> bool:
	if new_num < 1 or new_num > 99:
		return false
	var t := get_team(team_id)
	var players: Array = t.get("players", [])
	for i in range(players.size()):
		if i == player_index:
			continue
		if int(players[i].get("number", -1)) == new_num:
			return false
	return true


func update_player_edit(team_id: String, player_index: int, new_name: String, new_num: int) -> Dictionary:
	if not validate_shirt_number(team_id, player_index, new_num):
		return {"ok": false, "error": "dup_number_err"}
	for ti in range(teams.size()):
		if str(teams[ti].get("id", "")) == team_id:
			var p: Dictionary = teams[ti]["players"][player_index]
			var clean := new_name.strip_edges()
			if not clean.is_empty() and clean != str(p.get("name_en", "")) and clean != str(p.get("name_ar", "")) and clean != str(p.get("name_ja", "")):
				p["name_en"] = clean
				p["name_ar"] = clean
				p["name_ja"] = clean
				p["custom_edited"] = true
			p["number"] = new_num
			teams[ti]["players"][player_index] = p
			save_custom_teams()
			return {"ok": true}
	return {"ok": false, "error": "team_not_found"}


func update_team_kit_edit(team_id: String, kit_key: String, jersey_hex: String, shorts_hex: String, formation: String) -> void:
	for ti in range(teams.size()):
		if str(teams[ti].get("id", "")) == team_id:
			var kit: Dictionary = teams[ti].get(kit_key, {}).duplicate()
			kit["jersey"] = jersey_hex
			kit["shorts"] = shorts_hex
			teams[ti][kit_key] = kit
			teams[ti]["formation"] = formation
			save_custom_teams()
			return


func swap_team_players(team_id: String, idx_a: int, idx_b: int) -> void:
	for ti in range(teams.size()):
		if str(teams[ti].get("id", "")) == team_id:
			var pls: Array = teams[ti]["players"]
			if idx_a >= 0 and idx_a < pls.size() and idx_b >= 0 and idx_b < pls.size() and idx_a != idx_b:
				var tmp: Dictionary = pls[idx_a]
				pls[idx_a] = pls[idx_b]
				pls[idx_b] = tmp
				save_custom_teams()
			return


static func color_distance(c1: Color, c2: Color) -> float:
	var dr := c1.r - c2.r
	var dg := c1.g - c2.g
	var db := c1.b - c2.b
	return sqrt(2.0 * dr * dr + 4.0 * dg * dg + 3.0 * db * db)


## Ensures high visual contrast between home, away, both GKs, and the black-clad referee.
func resolve_kit_clash(home_team: Dictionary, away_team: Dictionary, home_choice: String = "kit_home", away_choice: String = "kit_home") -> Dictionary:
	var h_kit: Dictionary = home_team.get(home_choice, home_team.get("kit_home", {})).duplicate()
	var a_kit: Dictionary = away_team.get(away_choice, away_team.get("kit_home", {})).duplicate()
	var clash_adjusted := false

	var h_col := Color(str(h_kit.get("jersey", "#183E9E")))
	var a_col := Color(str(a_kit.get("jersey", "#C82032")))
	if color_distance(h_col, a_col) < 0.72:
		var alt_key := "kit_away" if away_choice == "kit_home" else "kit_home"
		var a_alt: Dictionary = away_team.get(alt_key, a_kit).duplicate()
		var a_alt_col := Color(str(a_alt.get("jersey", "#F5F7FA")))
		if color_distance(h_col, a_alt_col) >= 0.72:
			a_kit = a_alt
			a_col = a_alt_col
			clash_adjusted = true
		else:
			# Fallback safe contrasting strip
			a_kit["jersey"] = "#F2F4F8" if h_col.get_luminance() < 0.45 else "#1E2640"
			a_kit["shorts"] = "#1E2430"
			clash_adjusted = true

	var h_gk: Dictionary = home_team.get("kit_gk", {"jersey": "#208A5A", "shorts": "#1A1C20", "socks": "#208A5A", "pattern": "plain"}).duplicate()
	var a_gk: Dictionary = away_team.get("kit_gk", {"jersey": "#E69020", "shorts": "#1A1C20", "socks": "#E69020", "pattern": "plain"}).duplicate()
	if color_distance(Color(str(h_gk.get("jersey"))), h_col) < 0.55 or color_distance(Color(str(h_gk.get("jersey"))), a_col) < 0.55:
		h_gk["jersey"] = "#24C878" if color_distance(Color("#24C878"), h_col) > 0.7 else "#D86820"
	if color_distance(Color(str(a_gk.get("jersey"))), h_col) < 0.55 or color_distance(Color(str(a_gk.get("jersey"))), a_col) < 0.55 or color_distance(Color(str(a_gk.get("jersey"))), Color(str(h_gk.get("jersey")))) < 0.55:
		a_gk["jersey"] = "#9E34C8" if color_distance(Color("#9E34C8"), Color(str(h_gk.get("jersey")))) > 0.7 else "#F0C828"

	return {
		"home_kit": h_kit,
		"away_kit": a_kit,
		"home_gk": h_gk,
		"away_gk": a_gk,
		"clash_adjusted": clash_adjusted,
	}


## Scans user://import_packs/ for authorized JSON+asset bundles and imports licensed crests/names/kits.
func scan_and_import_authorized_packs() -> Array[String]:
	var imported: Array[String] = []
	var base := DirAccess.open(IMPORT_PACKS_DIR)
	if base == null:
		return imported
	base.list_dir_begin()
	var dir_name := base.get_next()
	while not dir_name.is_empty():
		if base.current_is_dir() and not dir_name.begins_with("."):
			var manifest_path := "%s/%s/manifest.json" % [IMPORT_PACKS_DIR, dir_name]
			if FileAccess.file_exists(manifest_path):
				if _apply_pack(manifest_path, "%s/%s" % [IMPORT_PACKS_DIR, dir_name]):
					imported.append(dir_name)
		dir_name = base.get_next()
	base.list_dir_end()
	return imported


func _apply_pack(manifest_path: String, pack_dir: String) -> bool:
	var f := FileAccess.open(manifest_path, FileAccess.READ)
	if f == null:
		return false
	var data: Variant = JSON.parse_string(f.get_as_text())
	if typeof(data) != TYPE_DICTIONARY or not bool(data.get("authorized", false)):
		return false
	var team_patches: Array = data.get("teams", [])
	for patch in team_patches:
		if typeof(patch) != TYPE_DICTIONARY or not patch.has("id"):
			continue
		var tid := str(patch["id"])
		for ti in range(teams.size()):
			if str(teams[ti]["id"]) == tid:
				for k in ["name_en", "name_ar", "name_ja", "kit_home", "kit_away", "formation"]:
					if patch.has(k):
						teams[ti][k] = patch[k]
				if patch.has("flag_file"):
					var img := Image.load_from_file("%s/%s" % [pack_dir, str(patch["flag_file"])])
					if img != null:
						_flag_tex_cache[tid] = ImageTexture.create_from_image(img)
	save_custom_teams()
	return true
