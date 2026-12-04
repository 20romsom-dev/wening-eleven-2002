extends SceneTree

## Headless unit, rules, commentary, persistence, and full-match simulation profiler
## for Touchline '98 | خط التماس 98.

var _passed: int = 0
var _failed: int = 0


func _init() -> void:
	call_deferred("_run_all")


func _assert(cond: bool, msg: String) -> void:
	if cond:
		_passed += 1
		print("[PASS] ", msg)
	else:
		_failed += 1
		printerr("[FAIL] ", msg)


func _run_all() -> void:
	await process_frame
	print("=== TOUCHLINE '98 HEADLESS TEST SUITE ===")
	var root := get_root()
	var tm: Node = root.get_node("TournamentManager")
	var gs: Node = root.get_node("GameSettings")
	var tr: Node = root.get_node("TeamRepository")

	var mc_cls := load("res://scripts/match/MatchController.gd") as GDScript
	var ev_cls := load("res://scripts/match/MatchEvent.gd") as GDScript
	var mc: Node = mc_cls.new()
	mc.call("set_headless", true)
	root.add_child(mc)

	var cfg: Dictionary = tm.call("make_exhibition_config", "PHR", "GAL", "cpu_cpu", 0, 1, "kit_home", "kit_home", "COURONNE_98", 5, "normal", false, false)
	mc.call("start_match", cfg)

	# 1. Swept Post Collision (fast 32 m/s shot hits post, does NOT tunnel or score)
	mc.call("run_scenario", 6)
	var wood_hits := [0]
	var wood_cb := func(_p: Vector3, _s: float, _id: String, _t: int) -> void: wood_hits[0] += 1
	mc.get("ball").woodwork_hit.connect(wood_cb)
	mc.get("ball").reset_to_spot(Vector3(46.0, 0.0, 3.66), 0)
	mc.get("ball").mark_touch(mc.get("home_players")[10].id, 0, Vector3(32.0, 1.4, 0.0), Vector3.ZERO, true, false)
	for _i in range(25):
		mc.call("step_simulation", 1.0 / 60.0)
	_assert(wood_hits[0] >= 1, "Swept collision catches 32 m/s shot on goalpost")
	_assert(int(mc.get("score_home")) == 0 and int(mc.get("score_away")) == 0, "Post hit does NOT award false goal")
	mc.get("ball").woodwork_hit.disconnect(wood_cb)

	# 2. Whole-ball Goal-Line rule
	mc.call("start_match", cfg)
	mc.call("_set_state", 2) # IN_PLAY
	mc.get("ball").reset_to_spot(Vector3(52.54, 0.0, 0.0), 0)
	mc.get("ball").pos.y = 0.5
	mc.get("ball").vel = Vector3.ZERO
	mc.get("ball").step(1.0 / 60.0, true)
	_assert(int(mc.get("score_home")) == 0, "Partial ball on goal line (52.54m) is NOT a goal")

	mc.get("ball").reset_to_spot(Vector3(52.66, 0.0, 0.0), 0)
	mc.get("ball").pos.y = 0.5
	mc.get("ball").last_touch_player_id = mc.get("home_players")[10].id
	mc.get("ball").last_touch_team = 0
	mc.get("ball").step(1.0 / 60.0, true)
	_assert(int(mc.get("score_home")) == 1, "Whole ball across goal line (52.66m) awards 1 goal")

	# 3. Pass-Moment Offside & Goal Disallowed
	mc.call("start_match", cfg)
	mc.call("_set_state", 2)
	var passer = mc.get("home_players")[6]
	var runner = mc.get("home_players")[10]
	for op in mc.get("away_players"):
		op.pos = Vector3(20.0, 0.0, 0.0) if not op.is_goalkeeper() else Vector3(51.0, 0.0, 0.0)
	passer.pos = Vector3(10.0, 0.0, 0.0)
	runner.pos = Vector3(32.0, 0.0, 0.0)
	mc.get("referee").on_pass_kicked(passer, mc.get("home_players"), mc.get("away_players"), passer.pos)
	_assert(mc.get("referee").is_offside_armed_for(runner.id), "Pass-moment offside flags runner behind defense")
	mc.get("ball").reset_to_spot(Vector3(52.66, 0.0, 0.0), 0)
	mc.get("ball").pos.y = 0.6
	mc.get("ball").last_touch_player_id = runner.id
	mc.get("ball").last_touch_team = 0
	mc.get("ball").last_shot_player_id = runner.id
	mc.get("ball").last_shot_team = 0
	mc.get("ball").step(1.0 / 60.0, true)
	_assert(int(mc.get("score_home")) == 0, "Offside goal disallowed without changing score")

	# 4. Yellow -> 2nd Yellow Red -> Direct Red & actual 10v11 ejection
	mc.call("start_match", cfg)
	mc.call("_set_state", 2)
	var def_p = mc.get("away_players")[2]
	var c1: int = mc.get("referee").issue_card(def_p, 1)
	_assert(c1 == 1 and def_p.yellow_cards == 1 and not def_p.is_sent_off, "First yellow leaves player on pitch")
	var c2: int = mc.get("referee").issue_card(def_p, 1)
	_assert(c2 == 3 and def_p.is_sent_off, "Second yellow triggers card_type=3 and ejects player (10v11)")

	# 5. Own goal attribution
	mc.call("start_match", cfg)
	mc.call("_set_state", 2)
	var own_def = mc.get("away_players")[2]
	mc.get("ball").reset_to_spot(Vector3(52.68, 0.0, 0.0), 0)
	mc.get("ball").pos.y = 0.5
	mc.get("ball").last_touch_player_id = own_def.id
	mc.get("ball").last_touch_team = 1
	mc.get("ball").step(1.0 / 60.0, true)
	var evs: Array = mc.get("event_log")
	_assert(int(mc.get("score_home")) == 1 and bool(evs.back().is_own_goal), "Own goal credits home score and flags is_own_goal")

	# 6. Commentary actorId integrity (must read event.actor_id, NOT cursor) + ja & ar_eg + edit fallback
	mc.call("start_match", cfg)
	mc.get("controlled_ids")[0] = mc.get("home_players")[2].id
	var shooter = mc.get("home_players")[10]
	for lang_c: String in ["ja", "ar_eg"]:
		gs.set("commentary_language", lang_c)
		mc.get("commentary").clear_history()
		var ev = ev_cls.call("create", 3, shooter.id, 0, "", 22, 0, 0, 0.8, Vector3(38, 0, 0)) # 3 = SHOT
		mc.get("commentary").on_match_event(ev, mc.get("home_team"), mc.get("away_team"))
		var log: Array = mc.get("commentary").get_history_log()
		_assert(not log.is_empty() and str(log[0]["actor_id"]) == shooter.id, "Commentary (%s) attributes true event.actor_id despite cursor on another player" % lang_c)
		var clips: Array = log[0]["clips"]
		var all_exist := not clips.is_empty()
		for cpath in clips:
			if not ResourceLoader.exists(str(cpath)):
				all_exist = false
		_assert(all_exist, "Commentary (%s) stitched clips all exist in res://" % lang_c)

	var edited_team: Dictionary = mc.get("home_team").duplicate(true)
	edited_team["players"][10]["custom_edited"] = true
	edited_team["players"][10]["number"] = 19
	mc.get("commentary").clear_history()
	var gev = ev_cls.call("create", 6, shooter.id, 0, "", 40, 1, 0, 1.0, Vector3.ZERO) # 6 = GOAL_CONFIRMED
	mc.get("commentary").on_match_event(gev, edited_team, mc.get("away_team"))
	var ed_clips: Array = mc.get("commentary").get_history_log()[0]["clips"]
	_assert(ed_clips.size() >= 2 and str(ed_clips[1]).ends_with("num_19.ogg"), "Edited player falls back cleanly to shirt number num_19.ogg")

	# 7. Replay invariance
	mc.call("start_match", cfg)
	mc.call("_set_state", 2)
	for _i in range(45):
		mc.call("step_simulation", 1.0 / 60.0)
	var pre_s_h := int(mc.get("score_home"))
	var pre_min := int(mc.get("match_minute"))
	var rep_ok: bool = mc.get("replay_buf").start_replay(1.5, 1.0)
	_assert(rep_ok and bool(mc.get("replay_buf").is_playing), "ReplayBuffer records snapshots and starts playback")
	mc.get("replay_buf").stop_replay()
	_assert(int(mc.get("score_home")) == pre_s_h and int(mc.get("match_minute")) == pre_min, "Replay playback leaves match score & clock untouched")

	# 8. Edit Mode Duplicate Shirt Validation & Tournament Persistence
	var phr_team: Dictionary = tr.call("get_team", "PHR")
	var dup_ok: bool = bool(tr.call("validate_shirt_number", "PHR", 10, int(phr_team["players"][0]["number"])))
	_assert(not dup_ok, "TeamRepository rejects duplicate shirt number in squad")
	var uniq_ok: bool = bool(tr.call("validate_shirt_number", "PHR", 10, 77))
	_assert(uniq_ok, "TeamRepository accepts unique shirt number 77")

	tm.call("start_new_league", "PHR", true, "normal")
	tm.call("record_league_user_result", 2, 0, [])
	_assert(bool(tm.call("load_league")) and int(tm.get("league_state")["current_round"]) == 1, "League save/load persists round progress")

	tm.call("start_new_cup", "AUR", "normal")
	tm.call("record_cup_user_result", 3, 1, 0)
	_assert(bool(tm.call("load_cup")) and int(tm.get("cup_state")["group_round"]) == 1, "Cup save/load persists group progress")

	# 9. Full-Match Simulation Profiling (3-min match = 180s = 10,800 ticks @ 60Hz)
	var prof_cfg: Dictionary = tm.call("make_exhibition_config", "WAS", "EAS", "cpu_cpu", 0, 1, "kit_home", "kit_home", "ALBION_RAIN", 3, "normal", false, false)
	mc.call("start_match", prof_cfg)
	var t0 := Time.get_ticks_usec()
	var total_ticks := 0
	for _t in range(13000):
		mc.call("step_simulation", 1.0 / 60.0)
		total_ticks += 1
		var mst := int(mc.get("match_state"))
		if mst == 7: # HALF_TIME
			mc.call("start_second_half")
		elif mst == 8: # FULL_TIME
			break
	var elapsed_ms := float(Time.get_ticks_usec() - t0) / 1000.0
	var ms_per_tick := elapsed_ms / float(maxi(total_ticks, 1))
	print("[PROFILE] Full 11v11 Match: %d ticks in %.1f ms (%.3f ms/tick, budget 16.67 ms)" % [total_ticks, elapsed_ms, ms_per_tick])
	_assert(int(mc.get("match_state")) == 8, "Full 11v11 CPU match reaches FULL_TIME cleanly")
	_assert(ms_per_tick < 4.0, "Simulation tick CPU budget well under 4.0 ms/tick for solid 60 FPS headroom")

	print("=== SUMMARY: %d PASSED, %d FAILED ===" % [_passed, _failed])
	quit(0 if _failed == 0 else 1)
