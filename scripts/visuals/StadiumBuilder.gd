class_name StadiumBuilder
extends Node3D

## Builds the complete 1998-style 105x68m pitch, mowed stripes, markings, 3D goals & nets,
## corner flags, adboards, tiered crowd stands, lighting, rain particles, and landing X marker.

var ball_node: Node3D = null
var ball_shadow: MeshInstance3D = null
var landing_marker: Node3D = null
var corner_flags: Array[MeshInstance3D] = []
var net_left: MeshInstance3D = null
var net_right: MeshInstance3D = null
var rain_particles: CPUParticles3D = null
var world_env: WorldEnvironment = null
var sun_light: DirectionalLight3D = null

var _net_ripple_l: float = 0.0
var _net_ripple_r: float = 0.0
var _flag_time: float = 0.0
var _built := false


func build_stadium(stadium_cfg: Dictionary, tuning: PhysicsTuning) -> void:
	for c in get_children():
		c.queue_free()
	corner_flags.clear()
	_built = true

	var half_l := tuning.pitch_length * 0.5 # 52.5
	var half_w := tuning.pitch_width * 0.5  # 34.0

	# World Environment & Sun
	world_env = WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(str(stadium_cfg.get("sky_color", "#101B38")))
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(str(stadium_cfg.get("ambient_color", "#8CA6D9")))
	env.ambient_light_energy = 0.78
	world_env.environment = env
	add_child(world_env)

	sun_light = DirectionalLight3D.new()
	sun_light.light_color = Color(str(stadium_cfg.get("sun_color", "#FFF6E5")))
	sun_light.light_energy = float(stadium_cfg.get("sun_energy", 1.15))
	sun_light.rotation_degrees = Vector3(-52.0, 28.0, 0.0)
	add_child(sun_light)

	# Outer stadium grass surround
	var surround := MeshInstance3D.new()
	var sq := PlaneMesh.new()
	sq.size = Vector2(130.0, 92.0)
	surround.mesh = sq
	surround.position = Vector3(0, -0.015, 0)
	var sur_mat := StandardMaterial3D.new()
	sur_mat.albedo_color = Color(str(stadium_cfg.get("turf_dark", "#3E6228"))).darkened(0.18)
	sur_mat.roughness = 0.95
	surround.material_override = sur_mat
	add_child(surround)

	# 20 alternating vertical mowed turf bands across 105m (5.25m each, matching 1000274123.jpg)
	var grain_tex := load("res://assets/textures/pitch/turf_grain.png") as Texture2D
	var light_c := Color(str(stadium_cfg.get("turf_light", "#4E7834")))
	var dark_c := Color(str(stadium_cfg.get("turf_dark", "#3E6228")))
	var stripe_w := tuning.pitch_length / 20.0
	for i in 20:
		var band := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = Vector2(stripe_w + 0.02, tuning.pitch_width + 2.5)
		band.mesh = pm
		band.position = Vector3(-half_l + (i + 0.5) * stripe_w, 0.0, 0.0)
		var bmat := StandardMaterial3D.new()
		bmat.albedo_color = light_c if (i % 2 == 0) else dark_c
		if grain_tex != null:
			bmat.albedo_texture = grain_tex
			bmat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
			bmat.uv1_scale = Vector3(1.5, 16.0, 1.0)
		bmat.roughness = 0.92
		band.material_override = bmat
		add_child(band)

	# Pitch white markings
	_build_pitch_lines(tuning)

	# Goals (Left x = -52.5, Right x = +52.5)
	net_left = _build_goal(-half_l, -1.0, tuning)
	net_right = _build_goal(half_l, 1.0, tuning)

	# 4 Corner Flags
	for cx in [-half_l, half_l]:
		for cz in [-half_w, half_w]:
			_build_corner_flag(Vector3(cx, 0.0, cz))

	# Perimeter Adboards & Tiered Crowd Stands
	_build_adboards_and_stands(stadium_cfg, tuning)

	# Match Ball + Shadow + Yellow Landing X Marker
	_build_ball_and_markers(tuning)

	# Optional Rain Particles
	if bool(stadium_cfg.get("rain", false)):
		rain_particles = CPUParticles3D.new()
		rain_particles.amount = 360
		rain_particles.lifetime = 0.75
		rain_particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
		rain_particles.emission_box_extents = Vector3(36.0, 1.0, 26.0)
		rain_particles.position = Vector3(0, 16.0, 0)
		rain_particles.direction = Vector3(-0.12, -1.0, 0.05)
		rain_particles.spread = 4.0
		rain_particles.initial_velocity_min = 20.0
		rain_particles.initial_velocity_max = 26.0
		var rmesh := BoxMesh.new()
		rmesh.size = Vector3(0.03, 0.55, 0.03)
		var rmat := StandardMaterial3D.new()
		rmat.albedo_color = Color(0.75, 0.85, 0.98, 0.55)
		rmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		rmesh.material = rmat
		rain_particles.mesh = rmesh
		add_child(rain_particles)


func _process(delta: float) -> void:
	if not _built:
		return
	_flag_time += delta
	for i in range(corner_flags.size()):
		corner_flags[i].rotation.y = sin(_flag_time * 5.2 + i * 1.1) * 0.24
	if _net_ripple_l > 0.0 and net_left != null:
		_net_ripple_l = maxf(0.0, _net_ripple_l - delta * 2.5)
		net_left.scale.x = 1.0 + sin(_flag_time * 32.0) * 0.08 * _net_ripple_l
	if _net_ripple_r > 0.0 and net_right != null:
		_net_ripple_r = maxf(0.0, _net_ripple_r - delta * 2.5)
		net_right.scale.x = 1.0 + sin(_flag_time * 32.0) * 0.08 * _net_ripple_r


func trigger_net_ripple(side_x: float) -> void:
	if side_x < 0.0:
		_net_ripple_l = 1.0
	else:
		_net_ripple_r = 1.0


func update_ball_visual(pos: Vector3, rot_basis: Basis, landing_pos: Vector3, show_landing_x: bool) -> void:
	if ball_node != null:
		ball_node.position = pos
		ball_node.basis = rot_basis
	if ball_shadow != null:
		ball_shadow.position = Vector3(pos.x, 0.017, pos.z)
		var sc := clampf(1.0 - pos.y * 0.06, 0.45, 1.0)
		ball_shadow.scale = Vector3(sc, 1.0, sc)
	if landing_marker != null:
		landing_marker.visible = show_landing_x
		landing_marker.position = Vector3(landing_pos.x, 0.022, landing_pos.z)


func _line_mat() -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(0.92, 0.94, 0.92, 0.94)
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	return m


func _add_line_seg(p0: Vector3, p1: Vector3, w: float, mat: Material, parent: Node3D) -> void:
	var diff := p1 - p0
	var length := diff.length()
	if length < 0.001:
		return
	var mi := MeshInstance3D.new()
	var pm := PlaneMesh.new()
	pm.size = Vector2(w, length)
	mi.mesh = pm
	mi.material_override = mat
	mi.position = (p0 + p1) * 0.5 + Vector3(0, 0.009, 0)
	mi.rotation.y = atan2(diff.x, diff.z)
	parent.add_child(mi)


func _add_circle_arc(center: Vector3, radius: float, a0: float, a1: float, segs: int, w: float, mat: Material, parent: Node3D) -> void:
	for i in range(segs):
		var t0 := lerpf(a0, a1, float(i) / float(segs))
		var t1 := lerpf(a0, a1, float(i + 1) / float(segs))
		var p0 := center + Vector3(cos(t0) * radius, 0.0, sin(t0) * radius)
		var p1 := center + Vector3(cos(t1) * radius, 0.0, sin(t1) * radius)
		_add_line_seg(p0, p1, w, mat, parent)


func _build_pitch_lines(tuning: PhysicsTuning) -> void:
	var lines := Node3D.new()
	lines.name = "PitchLines"
	add_child(lines)
	var mat := _line_mat()
	var hl := tuning.pitch_length * 0.5
	var hw := tuning.pitch_width * 0.5
	var lw := 0.14

	# Perimeter & Halfway
	_add_line_seg(Vector3(-hl, 0, -hw), Vector3(hl, 0, -hw), lw, mat, lines)
	_add_line_seg(Vector3(-hl, 0, hw), Vector3(hl, 0, hw), lw, mat, lines)
	_add_line_seg(Vector3(-hl, 0, -hw), Vector3(-hl, 0, hw), lw, mat, lines)
	_add_line_seg(Vector3(hl, 0, -hw), Vector3(hl, 0, hw), lw, mat, lines)
	_add_line_seg(Vector3(0, 0, -hw), Vector3(0, 0, hw), lw, mat, lines)

	# Center circle & spot
	_add_circle_arc(Vector3.ZERO, tuning.center_circle_radius, 0.0, TAU, 36, lw, mat, lines)
	_add_circle_arc(Vector3.ZERO, 0.28, 0.0, TAU, 10, 0.25, mat, lines)

	# Both ends: 18-yard box, 6-yard box, penalty spot & arc
	var pad := tuning.penalty_area_depth
	var paw := tuning.penalty_area_width * 0.5
	var gad := tuning.goal_area_depth
	var gaw := tuning.goal_area_width * 0.5
	for dir: float in [-1.0, 1.0]:
		var gx: float = dir * hl
		var bx: float = gx - dir * pad
		var sx: float = gx - dir * gad
		_add_line_seg(Vector3(gx, 0, -paw), Vector3(bx, 0, -paw), lw, mat, lines)
		_add_line_seg(Vector3(gx, 0, paw), Vector3(bx, 0, paw), lw, mat, lines)
		_add_line_seg(Vector3(bx, 0, -paw), Vector3(bx, 0, paw), lw, mat, lines)

		_add_line_seg(Vector3(gx, 0, -gaw), Vector3(sx, 0, -gaw), lw, mat, lines)
		_add_line_seg(Vector3(gx, 0, gaw), Vector3(sx, 0, gaw), lw, mat, lines)
		_add_line_seg(Vector3(sx, 0, -gaw), Vector3(sx, 0, gaw), lw, mat, lines)

		var spot := Vector3(gx - dir * tuning.penalty_spot_dist, 0.0, 0.0)
		_add_circle_arc(spot, 0.22, 0.0, TAU, 8, 0.20, mat, lines)
		if dir < 0.0:
			_add_circle_arc(spot, 9.15, -0.92, 0.92, 14, lw, mat, lines)
		else:
			_add_circle_arc(spot, 9.15, PI - 0.92, PI + 0.92, 14, lw, mat, lines)

	# Corner arcs
	_add_circle_arc(Vector3(-hl, 0, -hw), 1.0, 0.0, PI * 0.5, 6, lw, mat, lines)
	_add_circle_arc(Vector3(-hl, 0, hw), 1.0, -PI * 0.5, 0.0, 6, lw, mat, lines)
	_add_circle_arc(Vector3(hl, 0, -hw), 1.0, PI * 0.5, PI, 6, lw, mat, lines)
	_add_circle_arc(Vector3(hl, 0, hw), 1.0, PI, PI * 1.5, 6, lw, mat, lines)


func _build_goal(goal_x: float, out_dir: float, tuning: PhysicsTuning) -> MeshInstance3D:
	var g := Node3D.new()
	add_child(g)
	var half_gw := tuning.goal_width * 0.5 # 3.66
	var gh := tuning.goal_height           # 2.44
	var gd := tuning.goal_depth            # 2.20
	var pr := tuning.post_radius           # 0.08

	var pmat := StandardMaterial3D.new()
	pmat.albedo_color = Color(0.95, 0.96, 0.98)
	pmat.roughness = 0.45

	# Two posts + crossbar
	for sz in [-half_gw, half_gw]:
		var post := MeshInstance3D.new()
		var cm := CylinderMesh.new()
		cm.top_radius = pr
		cm.bottom_radius = pr
		cm.height = gh
		post.mesh = cm
		post.position = Vector3(goal_x, gh * 0.5, sz)
		post.material_override = pmat
		g.add_child(post)

	var bar := MeshInstance3D.new()
	var bm := CylinderMesh.new()
	bm.top_radius = pr
	bm.bottom_radius = pr
	bm.height = tuning.goal_width + pr * 2.0
	bar.mesh = bm
	bar.rotation.x = PI * 0.5
	bar.position = Vector3(goal_x, gh, 0.0)
	bar.material_override = pmat
	g.add_child(bar)

	# Rear support bars + translucent grid net box
	var net := MeshInstance3D.new()
	var nbox := BoxMesh.new()
	nbox.size = Vector3(gd, gh, tuning.goal_width)
	net.mesh = nbox
	net.position = Vector3(goal_x + out_dir * gd * 0.5, gh * 0.5, 0.0)
	var nmat := StandardMaterial3D.new()
	nmat.albedo_color = Color(0.88, 0.92, 0.96, 0.24)
	nmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	nmat.cull_mode = BaseMaterial3D.CULL_DISABLED
	nmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	net.material_override = nmat
	g.add_child(net)
	return net


func _build_corner_flag(pos: Vector3) -> void:
	var pole := MeshInstance3D.new()
	var cm := CylinderMesh.new()
	cm.top_radius = 0.03
	cm.bottom_radius = 0.03
	cm.height = 1.55
	pole.mesh = cm
	pole.position = pos + Vector3(0, 0.775, 0)
	var pm := StandardMaterial3D.new()
	pm.albedo_color = Color("#E8C824")
	pole.material_override = pm
	add_child(pole)

	var cloth := MeshInstance3D.new()
	var qm := BoxMesh.new()
	qm.size = Vector3(0.42, 0.28, 0.02)
	cloth.mesh = qm
	cloth.position = pos + Vector3(0.21, 1.38, 0.0)
	var cm_mat := StandardMaterial3D.new()
	cm_mat.albedo_color = Color("#E02828")
	cloth.material_override = cm_mat
	add_child(cloth)
	corner_flags.append(cloth)


func _build_adboards_and_stands(stadium_cfg: Dictionary, tuning: PhysicsTuning) -> void:
	var ad_tex := load("res://assets/textures/pitch/adboard_strip.png") as Texture2D
	var crowd_tex := load("res://assets/textures/pitch/crowd_tier.png") as Texture2D

	var ad_mat := StandardMaterial3D.new()
	if ad_tex != null:
		ad_mat.albedo_texture = ad_tex
		ad_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		ad_mat.uv1_scale = Vector3(12.0, 1.0, 1.0)

	var crowd_mat := StandardMaterial3D.new()
	if crowd_tex != null:
		crowd_mat.albedo_texture = crowd_tex
		crowd_mat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		crowd_mat.uv1_scale = Vector3(16.0, 2.0, 1.0)
	crowd_mat.albedo_color = Color(1.0, 1.0, 1.0).lerp(Color(str(stadium_cfg.get("stand_primary", "#1E3A6E"))), 0.25)

	var hl := tuning.pitch_length * 0.5 + 4.5 # 57.0
	var hw := tuning.pitch_width * 0.5 + 4.0  # 38.0

	# North & South touchline adboards + sloped crowd stands
	for side_z in [-1.0, 1.0]:
		var ad := MeshInstance3D.new()
		var ab := BoxMesh.new()
		ab.size = Vector3(hl * 2.0, 1.05, 0.25)
		ad.mesh = ab
		ad.position = Vector3(0, 0.52, side_z * hw)
		ad.material_override = ad_mat
		add_child(ad)

		var stand := MeshInstance3D.new()
		var sm := BoxMesh.new()
		sm.size = Vector3(hl * 2.1, 14.0, 16.0)
		stand.mesh = sm
		stand.position = Vector3(0, 4.2, side_z * (hw + 9.0))
		stand.rotation.x = side_z * -0.45
		stand.material_override = crowd_mat
		add_child(stand)

	# East & West behind-goal adboards & stands
	for side_x in [-1.0, 1.0]:
		var ad := MeshInstance3D.new()
		var ab := BoxMesh.new()
		ab.size = Vector3(0.25, 1.05, hw * 2.0)
		ad.mesh = ab
		ad.position = Vector3(side_x * hl, 0.52, 0)
		ad.material_override = ad_mat
		add_child(ad)

		var stand := MeshInstance3D.new()
		var sm := BoxMesh.new()
		sm.size = Vector3(16.0, 14.0, hw * 2.0)
		stand.mesh = sm
		stand.position = Vector3(side_x * (hl + 9.0), 4.2, 0)
		stand.rotation.z = side_x * 0.45
		stand.material_override = crowd_mat
		add_child(stand)


func _build_ball_and_markers(tuning: PhysicsTuning) -> void:
	ball_node = MeshInstance3D.new()
	var sm := SphereMesh.new()
	sm.radius = tuning.ball_radius
	sm.height = tuning.ball_radius * 2.0
	sm.radial_segments = 12
	sm.rings = 8
	(ball_node as MeshInstance3D).mesh = sm
	var bmat := StandardMaterial3D.new()
	var btex := load("res://assets/textures/pitch/ball_98.png") as Texture2D
	if btex != null:
		bmat.albedo_texture = btex
		bmat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	bmat.roughness = 0.55
	(ball_node as MeshInstance3D).material_override = bmat
	ball_node.position = Vector3(0, tuning.ball_radius, 0)
	add_child(ball_node)

	ball_shadow = MeshInstance3D.new()
	var sq := QuadMesh.new()
	sq.size = Vector2(0.45, 0.45)
	ball_shadow.mesh = sq
	ball_shadow.rotation.x = -PI * 0.5
	ball_shadow.position = Vector3(0, 0.017, 0)
	var sh_mat := StandardMaterial3D.new()
	sh_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sh_mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	sh_mat.albedo_texture = load("res://assets/textures/pitch/shadow_oval.png") as Texture2D
	ball_shadow.material_override = sh_mat
	add_child(ball_shadow)

	# Predicted airborne landing yellow X marker (1000274126.jpg)
	landing_marker = Node3D.new()
	landing_marker.visible = false
	var xm := StandardMaterial3D.new()
	xm.albedo_color = Color("#FFE820")
	xm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	for rot_y in [PI * 0.25, -PI * 0.25]:
		var bar := MeshInstance3D.new()
		var pm := PlaneMesh.new()
		pm.size = Vector2(0.18, 1.15)
		bar.mesh = pm
		bar.rotation.y = rot_y
		bar.material_override = xm
		landing_marker.add_child(bar)
	add_child(landing_marker)
