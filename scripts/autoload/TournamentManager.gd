extends Node

## Manages Exhibition, 16-Team League (save/load), 16-Team World Cup (groups + knockout + save/load),
## and Training drills.

const LEAGUE_SAVE_PATH := "user://league_save.json"
const CUP_SAVE_PATH := "user://cup_save.json"

var active_mode: String = "exhibition" # "exhibition", "league", "cup", "training", "scenario"
var active_match_config: Dictionary = {}

var league_state: Dictionary = {}
var cup_state: Dictionary = {}


func _ready() -> void:
	load_league()
	load_cup()


func make_exhibition_config(
	home_id: String,
	away_id: String,
	play_mode: String = "1p_cpu",
	p1_side: int = 0,
	p2_side: int = 1,
	home_kit_choice: String = "kit_home",
	away_kit_choice: String = "kit_home",
	stadium_id: String = "COURONNE_98",
	match_minutes: int = 5,
	difficulty: String = "normal",
	extra_time: bool = false,
	penalties: bool = false
) -> Dictionary:
	return {
		"mode": "exhibition",
		"home_id": home_id,
		"away_id": away_id,
		"play_mode": play_mode, # "1p_cpu", "1p_2p", "cpu_cpu"
		"p1_side": p1_side, # 0 = home, 1 = away
		"p2_side": p2_side,
		"home_kit_choice": home_kit_choice,
		"away_kit_choice": away_kit_choice,
		"stadium_id": stadium_id,
		"match_minutes": match_minutes,
		"difficulty": difficulty,
		"extra_time": extra_time,
		"penalties": penalties,
		"training_drill": "",
		"scenario_id": 0,
	}


# ---------------------------------------------------------------------------
# 16-Team League Mode
# ---------------------------------------------------------------------------
func start_new_league(user_team_id: String, half_season: bool = true, difficulty: String = "normal") -> void:
	var national_ids: Array[String] = []
	for t in TeamRepository.teams:
		var tid := str(t.get("id", ""))
		if tid != "WAS" and tid != "EAS":
			national_ids.append(tid)
		if national_ids.size() >= 16:
			break
	if not national_ids.has(user_team_id) and not national_ids.is_empty():
		national_ids[0] = user_team_id

	var rounds: Array = _generate_round_robin(national_ids, not half_season)
	var table: Dictionary = {}
	for tid in national_ids:
		table[tid] = {"id": tid, "p": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0, "pts": 0}

	league_state = {
		"active": true,
		"user_team_id": user_team_id,
		"difficulty": difficulty,
		"half_season": half_season,
		"current_round": 0,
		"rounds": rounds,
		"table": table,
		"scorers": {},
		"finished": false,
		"champion_id": "",
	}
	save_league()


func _generate_round_robin(team_ids: Array[String], double_round: bool) -> Array:
	var n := team_ids.size()
	var arr := team_ids.duplicate()
	var rounds: Array = []
	for r in range(n - 1):
		var matches: Array = []
		for i in range(n / 2):
			var h: String = arr[i]
			var a: String = arr[n - 1 - i]
			if r % 2 == 1 and i == 0:
				matches.append({"home": a, "away": h, "played": false, "hg": 0, "ag": 0})
			else:
				matches.append({"home": h, "away": a, "played": false, "hg": 0, "ag": 0})
		rounds.append(matches)
		var last: String = arr.pop_back()
		arr.insert(1, last)
	if double_round:
		var rev_rounds: Array = []
		for rnd in rounds:
			var rm: Array = []
			for m in rnd:
				rm.append({"home": m["away"], "away": m["home"], "played": false, "hg": 0, "ag": 0})
			rev_rounds.append(rm)
		rounds.append_array(rev_rounds)
	return rounds


func get_next_user_league_match() -> Dictionary:
	if not bool(league_state.get("active", false)) or bool(league_state.get("finished", false)):
		return {}
	var r_idx := int(league_state.get("current_round", 0))
	var rounds: Array = league_state.get("rounds", [])
	if r_idx >= rounds.size():
		return {}
	var uid := str(league_state.get("user_team_id", "PHR"))
	for m in rounds[r_idx]:
		if m["home"] == uid or m["away"] == uid:
			return m
	return {}


func record_league_user_result(home_goals: int, away_goals: int, goal_scorers: Array = []) -> void:
	if not bool(league_state.get("active", false)) or bool(league_state.get("finished", false)):
		return
	var r_idx := int(league_state.get("current_round", 0))
	var rounds: Array = league_state.get("rounds", [])
	if r_idx >= rounds.size():
		return
	var uid := str(league_state.get("user_team_id", "PHR"))
	var rng := RandomNumberGenerator.new()
	rng.seed = 1998 + r_idx * 37 + home_goals * 13 + away_goals
	for i in range(rounds[r_idx].size()):
		var m: Dictionary = rounds[r_idx][i]
		if not bool(m.get("played", false)):
			if m["home"] == uid or m["away"] == uid:
				m["hg"] = home_goals
				m["ag"] = away_goals
			else:
				var sim := _simulate_ai_fixture(m["home"], m["away"], rng, false)
				m["hg"] = sim["hg"]
				m["ag"] = sim["ag"]
				for gs in sim["scorers"]:
					_add_scorer(league_state["scorers"], gs)
			m["played"] = true
			rounds[r_idx][i] = m
			_apply_table_result(league_state["table"], m["home"], m["away"], int(m["hg"]), int(m["ag"]))
	for gs in goal_scorers:
		_add_scorer(league_state["scorers"], str(gs))

	league_state["current_round"] = r_idx + 1
	if int(league_state["current_round"]) >= rounds.size():
		league_state["finished"] = true
		var sorted := get_league_standings()
		if not sorted.is_empty():
			league_state["champion_id"] = sorted[0]["id"]
	save_league()


func simulate_league_round() -> void:
	if not bool(league_state.get("active", false)) or bool(league_state.get("finished", false)):
		return
	var r_idx := int(league_state.get("current_round", 0))
	var rounds: Array = league_state.get("rounds", [])
	if r_idx >= rounds.size():
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = 4200 + r_idx * 91
	for i in range(rounds[r_idx].size()):
		var m: Dictionary = rounds[r_idx][i]
		if not bool(m.get("played", false)):
			var sim := _simulate_ai_fixture(m["home"], m["away"], rng, false)
			m["hg"] = sim["hg"]
			m["ag"] = sim["ag"]
			m["played"] = true
			rounds[r_idx][i] = m
			_apply_table_result(league_state["table"], m["home"], m["away"], int(m["hg"]), int(m["ag"]))
			for gs in sim["scorers"]:
				_add_scorer(league_state["scorers"], gs)
	league_state["current_round"] = r_idx + 1
	if int(league_state["current_round"]) >= rounds.size():
		league_state["finished"] = true
		var sorted := get_league_standings()
		if not sorted.is_empty():
			league_state["champion_id"] = sorted[0]["id"]
	save_league()


func get_league_standings() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	var tbl: Dictionary = league_state.get("table", {})
	for k in tbl.keys():
		out.append(tbl[k])
	out.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		if int(a["pts"]) != int(b["pts"]):
			return int(a["pts"]) > int(b["pts"])
		var gd_a := int(a["gf"]) - int(a["ga"])
		var gd_b := int(b["gf"]) - int(b["ga"])
		if gd_a != gd_b:
			return gd_a > gd_b
		return int(a["gf"]) > int(b["gf"])
	)
	return out


func save_league() -> void:
	var f := FileAccess.open(LEAGUE_SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(league_state))


func load_league() -> bool:
	if not FileAccess.file_exists(LEAGUE_SAVE_PATH):
		return false
	var f := FileAccess.open(LEAGUE_SAVE_PATH, FileAccess.READ)
	if f == null:
		return false
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) == TYPE_DICTIONARY and bool(parsed.get("active", false)):
		league_state = parsed
		return true
	return false


# ---------------------------------------------------------------------------
# 16-Team World Cup Mode (4 Groups of 4 -> Quarterfinals -> Semis -> Final)
# ---------------------------------------------------------------------------
func start_new_cup(user_team_id: String, difficulty: String = "normal") -> void:
	var pool: Array[String] = []
	for t in TeamRepository.teams:
		var tid := str(t.get("id", ""))
		if tid != "WAS" and tid != "EAS":
			pool.append(tid)
		if pool.size() >= 16:
			break
	if not pool.has(user_team_id) and not pool.is_empty():
		pool[0] = user_team_id

	var groups: Array = []
	for g in range(4):
		var g_teams: Array[String] = [pool[g * 4], pool[g * 4 + 1], pool[g * 4 + 2], pool[g * 4 + 3]]
		var g_matches: Array = [
			[{"home": g_teams[0], "away": g_teams[1], "played": false, "hg": 0, "ag": 0}, {"home": g_teams[2], "away": g_teams[3], "played": false, "hg": 0, "ag": 0}],
			[{"home": g_teams[0], "away": g_teams[2], "played": false, "hg": 0, "ag": 0}, {"home": g_teams[1], "away": g_teams[3], "played": false, "hg": 0, "ag": 0}],
			[{"home": g_teams[0], "away": g_teams[3], "played": false, "hg": 0, "ag": 0}, {"home": g_teams[1], "away": g_teams[2], "played": false, "hg": 0, "ag": 0}],
		]
		var tbl: Dictionary = {}
		for tid in g_teams:
			tbl[tid] = {"id": tid, "p": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0, "pts": 0}
		groups.append({"name": ["A", "B", "C", "D"][g], "teams": g_teams, "rounds": g_matches, "table": tbl})

	cup_state = {
		"active": true,
		"user_team_id": user_team_id,
		"difficulty": difficulty,
		"stage": "groups", # "groups", "qf", "sf", "final", "done"
		"group_round": 0,
		"groups": groups,
		"knockout": {"qf": [], "sf": [], "final": []},
		"eliminated": false,
		"champion_id": "",
	}
	save_cup()


func get_next_user_cup_match() -> Dictionary:
	if not bool(cup_state.get("active", false)) or str(cup_state.get("stage", "")) == "done":
		return {}
	var uid := str(cup_state.get("user_team_id", "PHR"))
	var st := str(cup_state.get("stage", "groups"))
	if st == "groups":
		var gr := int(cup_state.get("group_round", 0))
		for grp in cup_state.get("groups", []):
			if gr < grp["rounds"].size():
				for m in grp["rounds"][gr]:
					if m["home"] == uid or m["away"] == uid:
						return m
	else:
		for m in cup_state.get("knockout", {}).get(st, []):
			if not bool(m.get("played", false)) and (m["home"] == uid or m["away"] == uid):
				return m
	return {}


func record_cup_user_result(home_goals: int, away_goals: int, winner_side: int = -1) -> void:
	if not bool(cup_state.get("active", false)):
		return
	var uid := str(cup_state.get("user_team_id", "PHR"))
	var st := str(cup_state.get("stage", "groups"))
	var rng := RandomNumberGenerator.new()
	rng.seed = 7777 + home_goals * 19 + away_goals * 23

	if st == "groups":
		var gr := int(cup_state.get("group_round", 0))
		for gi in range(cup_state["groups"].size()):
			var grp: Dictionary = cup_state["groups"][gi]
			for mi in range(grp["rounds"][gr].size()):
				var m: Dictionary = grp["rounds"][gr][mi]
				if m["home"] == uid or m["away"] == uid:
					m["hg"] = home_goals
					m["ag"] = away_goals
				else:
					var sim := _simulate_ai_fixture(m["home"], m["away"], rng, false)
					m["hg"] = sim["hg"]
					m["ag"] = sim["ag"]
				m["played"] = true
				grp["rounds"][gr][mi] = m
				_apply_table_result(grp["table"], m["home"], m["away"], int(m["hg"]), int(m["ag"]))
		cup_state["group_round"] = gr + 1
		if int(cup_state["group_round"]) >= 3:
			_advance_cup_from_groups()
	else:
		var ko_list: Array = cup_state["knockout"][st]
		var winners: Array[String] = []
		for i in range(ko_list.size()):
			var m: Dictionary = ko_list[i]
			if m["home"] == uid or m["away"] == uid:
				m["hg"] = home_goals
				m["ag"] = away_goals
				if home_goals > away_goals or (home_goals == away_goals and winner_side == 0):
					m["winner"] = m["home"]
				else:
					m["winner"] = m["away"]
				if m["winner"] != uid:
					cup_state["eliminated"] = true
			else:
				var sim := _simulate_ai_fixture(m["home"], m["away"], rng, true)
				m["hg"] = sim["hg"]
				m["ag"] = sim["ag"]
				m["winner"] = sim["winner"]
			m["played"] = true
			ko_list[i] = m
			winners.append(str(m["winner"]))
		_advance_cup_knockout(st, winners)
	save_cup()


func simulate_cup_step() -> void:
	if not bool(cup_state.get("active", false)) or str(cup_state.get("stage", "")) == "done":
		return
	var rng := RandomNumberGenerator.new()
	rng.seed = Time.get_ticks_usec() % 100000
	var st := str(cup_state.get("stage", "groups"))
	if st == "groups":
		var gr := int(cup_state.get("group_round", 0))
		for grp in cup_state["groups"]:
			for mi in range(grp["rounds"][gr].size()):
				var m: Dictionary = grp["rounds"][gr][mi]
				if not bool(m.get("played", false)):
					var sim := _simulate_ai_fixture(m["home"], m["away"], rng, false)
					m["hg"] = sim["hg"]
					m["ag"] = sim["ag"]
					m["played"] = true
					grp["rounds"][gr][mi] = m
					_apply_table_result(grp["table"], m["home"], m["away"], int(m["hg"]), int(m["ag"]))
		cup_state["group_round"] = gr + 1
		if int(cup_state["group_round"]) >= 3:
			_advance_cup_from_groups()
	else:
		var ko_list: Array = cup_state["knockout"][st]
		var winners: Array[String] = []
		for i in range(ko_list.size()):
			var m: Dictionary = ko_list[i]
			if not bool(m.get("played", false)):
				var sim := _simulate_ai_fixture(m["home"], m["away"], rng, true)
				m["hg"] = sim["hg"]
				m["ag"] = sim["ag"]
				m["winner"] = sim["winner"]
				m["played"] = true
				ko_list[i] = m
			winners.append(str(m["winner"]))
		_advance_cup_knockout(st, winners)
	save_cup()


func _advance_cup_from_groups() -> void:
	var adv: Array[Array] = []
	for grp in cup_state["groups"]:
		var rows: Array = []
		for k in grp["table"].keys():
			rows.append(grp["table"][k])
		rows.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
			if int(a["pts"]) != int(b["pts"]):
				return int(a["pts"]) > int(b["pts"])
			var gda := int(a["gf"]) - int(a["ga"])
			var gdb := int(b["gf"]) - int(b["ga"])
			if gda != gdb:
				return gda > gdb
			return int(a["gf"]) > int(b["gf"])
		)
		adv.append([str(rows[0]["id"]), str(rows[1]["id"])])
	cup_state["knockout"]["qf"] = [
		{"home": adv[0][0], "away": adv[1][1], "played": false, "hg": 0, "ag": 0, "winner": ""},
		{"home": adv[2][0], "away": adv[3][1], "played": false, "hg": 0, "ag": 0, "winner": ""},
		{"home": adv[1][0], "away": adv[0][1], "played": false, "hg": 0, "ag": 0, "winner": ""},
		{"home": adv[3][0], "away": adv[2][1], "played": false, "hg": 0, "ag": 0, "winner": ""},
	]
	cup_state["stage"] = "qf"
	var uid := str(cup_state.get("user_team_id", ""))
	var still_in := false
	for m in cup_state["knockout"]["qf"]:
		if m["home"] == uid or m["away"] == uid:
			still_in = true
	if not still_in:
		cup_state["eliminated"] = true


func _advance_cup_knockout(st: String, winners: Array[String]) -> void:
	if st == "qf":
		cup_state["knockout"]["sf"] = [
			{"home": winners[0], "away": winners[1], "played": false, "hg": 0, "ag": 0, "winner": ""},
			{"home": winners[2], "away": winners[3], "played": false, "hg": 0, "ag": 0, "winner": ""},
		]
		cup_state["stage"] = "sf"
	elif st == "sf":
		cup_state["knockout"]["final"] = [
			{"home": winners[0], "away": winners[1], "played": false, "hg": 0, "ag": 0, "winner": ""},
		]
		cup_state["stage"] = "final"
	elif st == "final":
		cup_state["champion_id"] = winners[0] if not winners.is_empty() else ""
		cup_state["stage"] = "done"


func save_cup() -> void:
	var f := FileAccess.open(CUP_SAVE_PATH, FileAccess.WRITE)
	if f != null:
		f.store_string(JSON.stringify(cup_state))


func load_cup() -> bool:
	if not FileAccess.file_exists(CUP_SAVE_PATH):
		return false
	var f := FileAccess.open(CUP_SAVE_PATH, FileAccess.READ)
	if f == null:
		return false
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	if typeof(parsed) == TYPE_DICTIONARY and bool(parsed.get("active", false)):
		cup_state = parsed
		return true
	return false


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
func _team_strength(tid: String) -> float:
	var t := TeamRepository.get_team(tid)
	var r: Dictionary = t.get("ratings", {})
	return float(r.get("offence", 7)) + float(r.get("defence", 7)) + float(r.get("technique", 7))


func _simulate_ai_fixture(home_id: String, away_id: String, rng: RandomNumberGenerator, knockout: bool) -> Dictionary:
	var hs := _team_strength(home_id) + 0.5
	var as_ := _team_strength(away_id)
	var hg := clampi(int(round(rng.randfn(1.25 + (hs - as_) * 0.14, 0.95))), 0, 5)
	var ag := clampi(int(round(rng.randfn(1.10 + (as_ - hs) * 0.14, 0.95))), 0, 5)
	var winner := home_id if hg > ag else away_id
	if hg == ag and knockout:
		winner = home_id if rng.randf() < 0.52 else away_id
	var scorers: Array[String] = []
	var ht := TeamRepository.get_team(home_id)
	var at := TeamRepository.get_team(away_id)
	for _i in range(hg):
		var pls: Array = ht.get("players", [])
		if pls.size() >= 11:
			scorers.append(str(pls[rng.randi_range(7, 10)]["id"]))
	for _i in range(ag):
		var pls: Array = at.get("players", [])
		if pls.size() >= 11:
			scorers.append(str(pls[rng.randi_range(7, 10)]["id"]))
	return {"hg": hg, "ag": ag, "winner": winner, "scorers": scorers}


func _apply_table_result(table: Dictionary, h_id: String, a_id: String, hg: int, ag: int) -> void:
	for tid in [h_id, a_id]:
		if not table.has(tid):
			table[tid] = {"id": tid, "p": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0, "pts": 0}
	var hr: Dictionary = table[h_id]
	var ar: Dictionary = table[a_id]
	hr["p"] = int(hr["p"]) + 1
	ar["p"] = int(ar["p"]) + 1
	hr["gf"] = int(hr["gf"]) + hg
	hr["ga"] = int(hr["ga"]) + ag
	ar["gf"] = int(ar["gf"]) + ag
	ar["ga"] = int(ar["ga"]) + hg
	if hg > ag:
		hr["w"] = int(hr["w"]) + 1
		hr["pts"] = int(hr["pts"]) + 3
		ar["l"] = int(ar["l"]) + 1
	elif hg < ag:
		ar["w"] = int(ar["w"]) + 1
		ar["pts"] = int(ar["pts"]) + 3
		hr["l"] = int(hr["l"]) + 1
	else:
		hr["d"] = int(hr["d"]) + 1
		ar["d"] = int(ar["d"]) + 1
		hr["pts"] = int(hr["pts"]) + 1
		ar["pts"] = int(ar["pts"]) + 1
	table[h_id] = hr
	table[a_id] = ar


func _add_scorer(scorers: Dictionary, player_id: String) -> void:
	scorers[player_id] = int(scorers.get(player_id, 0)) + 1
