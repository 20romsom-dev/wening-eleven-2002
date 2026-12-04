class_name LowPolyPlayerBuilder
extends RefCounted

## Builds an articulated 1998 PS1-era low-poly footballer rig and drives
## weighted procedural animations with foot-plant contact timing.

const SHADOW_TEX_PATH := "res://assets/textures/pitch/shadow_oval.png"

class PlayerRig:
	extends Node3D
	var root_body: Node3D
	var pelvis: Node3D
	var torso: Node3D
	var head: Node3D
	var arm_l: Node3D
	var arm_r: Node3D
	var leg_l: Node3D
	var leg_r: Node3D
	var shin_l: Node3D
	var shin_r: Node3D
	var shadow_mesh: MeshInstance3D
	var number_label: Label3D
	var card_mesh: MeshInstance3D
	var cursor_node: Node3D
	var stride_phase: float = 0.0
	var action_anim: String = ""
	var action_timer: float = 0.0
	var action_duration: float = 0.35

	func set_kit_colors(kit: Dictionary, skin_hex: String, hair_hex: String, shirt_num: int, is_ref: bool = false) -> void:
		var jersey_c := Color(str(kit.get("jersey", "#183E9E")))
		var shorts_c := Color(str(kit.get("shorts", "#F5F7FA")))
		var socks_c := Color(str(kit.get("socks", "#183E9E")))
		var skin_c := Color(skin_hex)
		var hair_c := Color(hair_hex)

		_apply_mat(torso.get_node("Chest") as MeshInstance3D, jersey_c)
		var stripe := torso.get_node_or_null("Stripe") as MeshInstance3D
		if stripe != null:
			stripe.visible = str(kit.get("pattern", "plain")) != "plain"
			_apply_mat(stripe, shorts_c if jersey_c.get_luminance() < 0.7 else Color("#181C24"))
		_apply_mat(pelvis.get_node("Shorts") as MeshInstance3D, shorts_c)
		_apply_mat(head.get_node("Skull") as MeshInstance3D, skin_c)
		_apply_mat(head.get_node("Hair") as MeshInstance3D, hair_c)
		_apply_mat(arm_l.get_node("Sleeve") as MeshInstance3D, jersey_c)
		_apply_mat(arm_l.get_node("Forearm") as MeshInstance3D, skin_c)
		_apply_mat(arm_r.get_node("Sleeve") as MeshInstance3D, jersey_c)
		_apply_mat(arm_r.get_node("Forearm") as MeshInstance3D, skin_c)
		_apply_mat(leg_l.get_node("Thigh") as MeshInstance3D, shorts_c)
		_apply_mat(shin_l.get_node("Sock") as MeshInstance3D, socks_c)
		_apply_mat(leg_r.get_node("Thigh") as MeshInstance3D, shorts_c)
		_apply_mat(shin_r.get_node("Sock") as MeshInstance3D, socks_c)
		if number_label != null:
			number_label.visible = not is_ref
			number_label.text = str(shirt_num)
			number_label.modulate = Color.WHITE if jersey_c.get_luminance() < 0.55 else Color("#141820")

	func _apply_mat(mi: MeshInstance3D, col: Color) -> void:
		if mi == null:
			return
		var mat := StandardMaterial3D.new()
		mat.albedo_color = col
		mat.roughness = 0.85
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_PER_VERTEX
		mi.material_override = mat

	func trigger_action(anim_name: String, dur: float = 0.35) -> void:
		action_anim = anim_name
		action_duration = maxf(dur, 0.1)
		action_timer = action_duration

	func show_ref_card(color: Color) -> void:
		if card_mesh != null:
			card_mesh.visible = true
			_apply_mat(card_mesh, color)

	func hide_ref_card() -> void:
		if card_mesh != null:
			card_mesh.visible = false

	func update_animation(dt: float, speed_mps: float, anim_state: String, facing_yaw: float, jump_y: float = 0.0) -> void:
		root_body.rotation.y = facing_yaw
		root_body.position.y = maxf(jump_y, 0.0)
		if shadow_mesh != null:
			var sc := clampf(1.0 - jump_y * 0.25, 0.55, 1.0)
			shadow_mesh.scale = Vector3(sc, 1.0, sc)

		if action_timer > 0.0:
			action_timer = maxf(0.0, action_timer - dt)
			if action_timer == 0.0:
				action_anim = ""

		var active := action_anim if not action_anim.is_empty() else anim_state

		# Reset base joint transforms gently
		var target_pelvis_y := 0.92
		var target_torso_rx := 0.0
		var target_torso_ry := 0.0
		var target_torso_rz := 0.0
		var target_arm_l_rx := 0.0
		var target_arm_l_rz := 0.15
		var target_arm_r_rx := 0.0
		var target_arm_r_rz := -0.15
		var target_leg_l_rx := 0.0
		var target_leg_r_rx := 0.0
		var target_shin_l_rx := 0.0
		var target_shin_r_rx := 0.0
		var target_body_rx := 0.0
		var target_body_rz := 0.0

		if active in ["jog", "sprint", "turn", "celebrate_arms"]:
			var freq := 8.5 if active == "jog" else 12.5
			var amp := 0.55 if active == "jog" else (0.85 if active == "sprint" else 0.7)
			stride_phase += dt * freq * clampf(speed_mps / 5.5, 0.5, 1.6)
			var s := sin(stride_phase)
			var c := cos(stride_phase)
			target_pelvis_y = 0.90 + absf(s) * 0.05
			target_torso_rx = 0.14 if active == "sprint" else 0.08
			target_leg_l_rx = s * amp
			target_leg_r_rx = -s * amp
			target_shin_l_rx = maxf(0.0, -c) * 0.85
			target_shin_r_rx = maxf(0.0, c) * 0.85
			if active == "celebrate_arms":
				target_arm_l_rz = 1.25
				target_arm_r_rz = -1.25
				target_arm_l_rx = -0.35
				target_arm_r_rx = -0.35
			else:
				target_arm_l_rx = -s * amp * 0.85
				target_arm_r_rx = s * amp * 0.85
		elif active == "pass" or active == "shoot" or active == "receive":
			var p := 1.0 - (action_timer / maxf(action_duration, 0.01))
			var swing := sin(p * PI)
			target_torso_rx = -0.12 * swing if active == "shoot" else 0.10 * swing
			target_leg_r_rx = -0.95 * swing if active == "shoot" else -0.58 * swing
			target_shin_r_rx = 0.55 * (1.0 - swing)
			target_leg_l_rx = 0.22 * swing # planted support leg
			target_arm_l_rz = 0.55 * swing
			target_arm_r_rx = 0.45 * swing
		elif active == "tackle":
			target_pelvis_y = 0.36
			target_body_rx = -1.18
			target_leg_r_rx = -0.55
			target_leg_l_rx = 0.45
			target_shin_l_rx = 0.75
			target_arm_l_rz = 0.8
			target_arm_r_rz = -0.8
		elif active == "stumble":
			target_pelvis_y = 0.76
			target_torso_rx = 0.48
			target_arm_l_rz = 0.9
			target_arm_r_rz = -0.9
		elif active == "header":
			var p := 1.0 - (action_timer / maxf(action_duration, 0.01))
			target_torso_rx = lerpf(-0.45, 0.52, p)
			target_arm_l_rz = 0.6
			target_arm_r_rz = -0.6
		elif active == "keeper_dive_l":
			target_pelvis_y = 0.48
			target_body_rz = 1.25
			target_arm_l_rx = -2.6
			target_arm_r_rx = -2.3
		elif active == "keeper_dive_r":
			target_pelvis_y = 0.48
			target_body_rz = -1.25
			target_arm_l_rx = -2.3
			target_arm_r_rx = -2.6
		elif active == "celebrate_slide":
			target_pelvis_y = 0.45
			target_torso_rx = -0.25
			target_shin_l_rx = 1.4
			target_shin_r_rx = 1.4
			target_arm_l_rz = 1.15
			target_arm_r_rz = -1.15
		elif active == "celebrate_calm" or active == "celebrate_corner" or active == "celebrate_group":
			target_arm_l_rx = -2.4
			target_arm_r_rx = -2.4
			target_arm_l_rz = 0.35
			target_arm_r_rz = -0.35
		elif active == "ref_card":
			target_arm_r_rx = -2.95
			target_arm_r_rz = -0.1
		elif active == "appeal":
			target_arm_l_rx = -2.2
			target_arm_r_rx = -2.2
			target_arm_l_rz = 0.45
			target_arm_r_rz = -0.45
		elif active == "stop":
			target_torso_rx = -0.15
			target_leg_l_rx = -0.25
			target_leg_r_rx = 0.25
		else:
			# Idle slight breathing sway
			stride_phase += dt * 2.1
			target_arm_l_rz = 0.14 + sin(stride_phase) * 0.03
			target_arm_r_rz = -0.14 - sin(stride_phase) * 0.03

		var blend := minf(1.0, dt * 18.0)
		pelvis.position.y = lerpf(pelvis.position.y, target_pelvis_y, blend)
		root_body.rotation.x = lerpf(root_body.rotation.x, target_body_rx, blend)
		root_body.rotation.z = lerpf(root_body.rotation.z, target_body_rz, blend)
		torso.rotation.x = lerpf(torso.rotation.x, target_torso_rx, blend)
		torso.rotation.y = lerpf(torso.rotation.y, target_torso_ry, blend)
		torso.rotation.z = lerpf(torso.rotation.z, target_torso_rz, blend)
		arm_l.rotation.x = lerpf(arm_l.rotation.x, target_arm_l_rx, blend)
		arm_l.rotation.z = lerpf(arm_l.rotation.z, target_arm_l_rz, blend)
		arm_r.rotation.x = lerpf(arm_r.rotation.x, target_arm_r_rx, blend)
		arm_r.rotation.z = lerpf(arm_r.rotation.z, target_arm_r_rz, blend)
		leg_l.rotation.x = lerpf(leg_l.rotation.x, target_leg_l_rx, blend)
		leg_r.rotation.x = lerpf(leg_r.rotation.x, target_leg_r_rx, blend)
		shin_l.rotation.x = lerpf(shin_l.rotation.x, target_shin_l_rx, blend)
		shin_r.rotation.x = lerpf(shin_r.rotation.x, target_shin_r_rx, blend)


static func build_player_rig(height_cm: int = 180) -> PlayerRig:
	var rig := PlayerRig.new()
	var sc := clampf(float(height_cm) / 180.0, 0.90, 1.12)

	var body := Node3D.new()
	body.name = "Body"
	body.scale = Vector3(sc, sc, sc)
	rig.add_child(body)
	rig.root_body = body

	var pelvis := Node3D.new()
	pelvis.position = Vector3(0, 0.92, 0)
	body.add_child(pelvis)
	rig.pelvis = pelvis

	var shorts := _box_mesh(Vector3(0.36, 0.22, 0.24), Color("#FFFFFF"), "Shorts")
	shorts.position = Vector3(0, -0.02, 0)
	pelvis.add_child(shorts)

	var torso := Node3D.new()
	torso.position = Vector3(0, 0.10, 0)
	pelvis.add_child(torso)
	rig.torso = torso

	var chest := _box_mesh(Vector3(0.42, 0.50, 0.24), Color("#183E9E"), "Chest")
	chest.position = Vector3(0, 0.26, 0)
	torso.add_child(chest)

	var stripe := _box_mesh(Vector3(0.43, 0.10, 0.25), Color("#FFFFFF"), "Stripe")
	stripe.position = Vector3(0, 0.30, 0)
	torso.add_child(stripe)

	var num_lbl := Label3D.new()
	num_lbl.text = "10"
	num_lbl.pixel_size = 0.008
	num_lbl.font_size = 34
	num_lbl.outline_size = 4
	num_lbl.position = Vector3(0, 0.28, -0.128)
	num_lbl.rotation.y = PI
	num_lbl.no_depth_test = false
	torso.add_child(num_lbl)
	rig.number_label = num_lbl

	var head := Node3D.new()
	head.position = Vector3(0, 0.54, 0)
	torso.add_child(head)
	rig.head = head

	var skull := _box_mesh(Vector3(0.21, 0.24, 0.22), Color("#E8B490"), "Skull")
	skull.position = Vector3(0, 0.13, 0)
	head.add_child(skull)

	var eyes := _box_mesh(Vector3(0.14, 0.035, 0.02), Color("#201814"), "Eyes")
	eyes.position = Vector3(0, 0.145, 0.106)
	head.add_child(eyes)

	var hair := _box_mesh(Vector3(0.225, 0.10, 0.235), Color("#241C18"), "Hair")
	hair.position = Vector3(0, 0.23, -0.01)
	head.add_child(hair)

	# Arms
	for side in [-1.0, 1.0]:
		var arm := Node3D.new()
		arm.position = Vector3(side * 0.26, 0.46, 0)
		torso.add_child(arm)
		var sleeve := _box_mesh(Vector3(0.12, 0.20, 0.13), Color("#183E9E"), "Sleeve")
		sleeve.position = Vector3(0, -0.08, 0)
		arm.add_child(sleeve)
		var forearm := _box_mesh(Vector3(0.10, 0.28, 0.10), Color("#E8B490"), "Forearm")
		forearm.position = Vector3(0, -0.31, 0)
		arm.add_child(forearm)
		if side < 0:
			rig.arm_l = arm
		else:
			rig.arm_r = arm

	# Referee raised card mesh attached to right hand
	var card := _box_mesh(Vector3(0.09, 0.13, 0.015), Color("#E62424"), "Card")
	card.position = Vector3(0, -0.49, 0.03)
	card.visible = false
	rig.arm_r.add_child(card)
	rig.card_mesh = card

	# Legs
	for side in [-1.0, 1.0]:
		var leg := Node3D.new()
		leg.position = Vector3(side * 0.11, -0.08, 0)
		pelvis.add_child(leg)
		var thigh := _box_mesh(Vector3(0.14, 0.34, 0.15), Color("#FFFFFF"), "Thigh")
		thigh.position = Vector3(0, -0.16, 0)
		leg.add_child(thigh)

		var shin := Node3D.new()
		shin.position = Vector3(0, -0.34, 0)
		leg.add_child(shin)
		var sock := _box_mesh(Vector3(0.115, 0.36, 0.125), Color("#183E9E"), "Sock")
		sock.position = Vector3(0, -0.18, 0)
		shin.add_child(sock)
		var boot := _box_mesh(Vector3(0.12, 0.09, 0.22), Color("#181A1E"), "Boot")
		boot.position = Vector3(0, -0.39, 0.04)
		shin.add_child(boot)
		if side < 0:
			rig.leg_l = leg
			rig.shin_l = shin
		else:
			rig.leg_r = leg
			rig.shin_r = shin

	# Fast oval ground shadow
	var sh := MeshInstance3D.new()
	var qm := QuadMesh.new()
	qm.size = Vector2(0.95, 0.72)
	sh.mesh = qm
	sh.rotation.x = -PI * 0.5
	sh.position = Vector3(0, 0.016, 0)
	var sh_mat := StandardMaterial3D.new()
	sh_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sh_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	if ResourceLoader.exists(SHADOW_TEX_PATH):
		sh_mat.albedo_texture = load(SHADOW_TEX_PATH) as Texture2D
	sh_mat.albedo_color = Color(1, 1, 1, 0.85)
	sh.material_override = sh_mat
	rig.add_child(sh)
	rig.shadow_mesh = sh

	# Overhead player cursor (billboard cyan/gold indicator)
	var cur := Node3D.new()
	cur.position = Vector3(0, 2.35 * sc, 0)
	cur.visible = false
	var tri := MeshInstance3D.new()
	var pm := PrismMesh.new()
	pm.size = Vector3(0.42, 0.36, 0.10)
	tri.mesh = pm
	tri.rotation.z = PI
	var tri_mat := StandardMaterial3D.new()
	tri_mat.albedo_color = Color("#18E6D8")
	tri_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	tri_mat.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	tri.material_override = tri_mat
	cur.add_child(tri)
	var idx_lbl := Label3D.new()
	idx_lbl.name = "Num"
	idx_lbl.text = "1"
	idx_lbl.font_size = 38
	idx_lbl.pixel_size = 0.010
	idx_lbl.modulate = Color("#FFE838")
	idx_lbl.outline_size = 6
	idx_lbl.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	idx_lbl.position = Vector3(0, 0.30, 0)
	cur.add_child(idx_lbl)
	rig.add_child(cur)
	rig.cursor_node = cur

	return rig


static func _box_mesh(sz: Vector3, col: Color, node_name: String) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	mi.name = node_name
	var bm := BoxMesh.new()
	bm.size = sz
	mi.mesh = bm
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.roughness = 0.85
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_PER_VERTEX
	mi.material_override = mat
	return mi
