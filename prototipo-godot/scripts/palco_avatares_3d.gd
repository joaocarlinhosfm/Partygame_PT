class_name PalcoAvatares3D
extends Node3D
## Palco 3D iluminado de estúdio de TV para exibir os avatares dos concorrentes
## tanto no Lobby (semicírculo vivo com aceno ao entrar) como no Pódio Final
## (pedestais 3D ouro, prata e bronze a festejar).

var _cam: Camera3D
var _grupo_avatares: Node3D
var _grupo_pedestais: Node3D
var _avatares_map: Dictionary = {} # uid -> Avatar3D
var _modo: String = "lobby"
var _tempo: float = 0.0
var _anel_mat: StandardMaterial3D
var _mat_palco: ShaderMaterial


func _ready() -> void:
	_montar_estudio()
	_montar_particulas_palco()
	_grupo_pedestais = Node3D.new()
	add_child(_grupo_pedestais)
	_grupo_avatares = Node3D.new()
	add_child(_grupo_avatares)


func _montar_estudio() -> void:
	var env := Environment.new()
	EstudioIBL.configurar_ambiente(env, 0.48)
	var wenv := WorldEnvironment.new()
	wenv.environment = env
	add_child(wenv)

	var key := DirectionalLight3D.new()
	key.position = Vector3(5.0, 8.0, 7.0)
	key.look_at_from_position(key.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	key.light_energy = 1.65
	key.light_color = Color(1.0, 0.96, 0.88)
	add_child(key)

	var rim := DirectionalLight3D.new()
	rim.position = Vector3(-6.0, 4.0, -5.0)
	rim.look_at_from_position(rim.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	rim.light_energy = 0.78
	rim.light_color = Color(0.46, 0.84, 1.0)
	add_child(rim)

	# Chão circular em obsidiana escovada com anéis concêntricos (shader 3D)
	var piso := MeshInstance3D.new()
	var pm := CylinderMesh.new()
	pm.top_radius = 4.6
	pm.bottom_radius = 4.92
	pm.height = 0.24
	pm.radial_segments = 64
	var shader_palco := load("res://shaders/palco_estudio.gdshader") as Shader
	if shader_palco != null:
		_mat_palco = ShaderMaterial.new()
		_mat_palco.shader = shader_palco
		_mat_palco.set_shader_parameter("raio_max", 4.6)
		piso.material_override = _mat_palco
	else:
		var mat_p := StandardMaterial3D.new()
		mat_p.albedo_color = Color(0.06, 0.09, 0.18)
		mat_p.metallic = 0.6
		mat_p.roughness = 0.22
		piso.material_override = mat_p
	piso.mesh = pm
	piso.position.y = -0.12
	add_child(piso)

	# Anel luminoso exterior
	var anel := MeshInstance3D.new()
	var am := TorusMesh.new()
	am.inner_radius = 4.5
	am.outer_radius = 4.66
	am.rings = 64
	am.ring_segments = 14
	_anel_mat = StandardMaterial3D.new()
	_anel_mat.albedo_color = Color(0.98, 0.82, 0.2)
	_anel_mat.metallic = 0.85
	_anel_mat.roughness = 0.18
	_anel_mat.emission_enabled = true
	_anel_mat.emission = Color(0.98, 0.78, 0.18)
	_anel_mat.emission_energy_multiplier = 1.4
	anel.mesh = am
	anel.material_override = _anel_mat
	anel.position.y = 0.02
	add_child(anel)

	_cam = Camera3D.new()
	_cam.fov = 38.0
	_cam.position = Vector3(0.0, 2.55, 7.6)
	_cam.look_at_from_position(_cam.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	add_child(_cam)


func _montar_particulas_palco() -> void:
	var p := CPUParticles3D.new()
	p.amount = 34
	p.lifetime = 3.6
	p.preprocess = 1.8
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	p.emission_ring_axis = Vector3.UP
	p.emission_ring_height = 0.2
	p.emission_ring_radius = 4.3
	p.emission_ring_inner_radius = 1.8
	p.direction = Vector3.UP
	p.spread = 14.0
	p.gravity = Vector3.ZERO
	p.initial_velocity_min = 0.35
	p.initial_velocity_max = 0.75
	var m := SphereMesh.new()
	m.radius = 0.045
	m.height = 0.09
	m.radial_segments = 6
	m.rings = 4
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.5, 1.28, 0.55, 0.85)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.material = mat
	p.mesh = m
	p.position.y = 0.1
	add_child(p)


func _limpar_pedestais() -> void:
	for f in _grupo_pedestais.get_children():
		f.queue_free()


func atualizar_lobby(jogadores: Dictionary, vip_uid: String) -> void:
	_modo = "lobby"
	_limpar_pedestais()

	var presentes: Array = jogadores.keys()
	for uid_antigo in _avatares_map.keys():
		if not presentes.has(uid_antigo):
			var av_old: Avatar3D = _avatares_map[uid_antigo]
			av_old.queue_free()
			_avatares_map.erase(uid_antigo)

	var total := presentes.size()
	for i in total:
		var uid := str(presentes[i])
		var dados: Dictionary = jogadores[uid]
		var novo := not _avatares_map.has(uid)
		var av: Avatar3D
		if novo:
			av = Avatar3D.new()
			_grupo_avatares.add_child(av)
			_avatares_map[uid] = av
		else:
			av = _avatares_map[uid]
		av.configurar(dados, true, uid == vip_uid)
		if novo:
			av.definir_animacao("acenar")

		# Distribuição em semicírculo equilibrado virado para a câmara
		if total == 1:
			av.position = Vector3(0.0, 0.0, 0.0)
			av.rotation.y = 0.0
		else:
			var t := float(i) / float(total - 1) - 0.5 # -0.5 .. +0.5
			var ang := t * 1.45
			var raio := minf(3.3, 1.4 + float(total) * 0.35)
			av.position = Vector3(sin(ang) * raio, 0.0, -cos(ang) * raio * 0.45 + 0.6)
			av.rotation.y = -ang * 0.45
		av.scale = Vector3.ONE * (1.05 if total <= 4 else 0.85)


func atualizar_podio(ordenados: Array) -> void:
	_modo = "podio"
	_limpar_pedestais()
	for f in _grupo_avatares.get_children():
		f.queue_free()
	_avatares_map.clear()

	# Ordem visual: 2.º esquerda (prata), 1.º centro (ouro, mais alto), 3.º direita (bronze)
	var specs: Array[Dictionary] = [
		{"idx": 0, "x": 0.0, "h": 1.35, "cor": Color(0.98, 0.8, 0.16), "rotulo": "1.º"},
		{"idx": 1, "x": -2.25, "h": 0.9, "cor": Color(0.78, 0.84, 0.92), "rotulo": "2.º"},
		{"idx": 2, "x": 2.25, "h": 0.62, "cor": Color(0.84, 0.52, 0.24), "rotulo": "3.º"}
	]

	for sp in specs:
		var idx := int(sp["idx"])
		if idx >= ordenados.size():
			continue
		var dados: Dictionary = ordenados[idx]
		var h := float(sp["h"])
		var px := float(sp["x"])
		var cor_ped: Color = sp["cor"]

		var ped := MeshInstance3D.new()
		var pm := CylinderMesh.new()
		pm.top_radius = 0.88
		pm.bottom_radius = 0.96
		pm.height = h
		pm.radial_segments = 32
		var mat_ped := StandardMaterial3D.new()
		mat_ped.albedo_color = cor_ped
		mat_ped.metallic = 0.72
		mat_ped.roughness = 0.25
		ped.mesh = pm
		ped.material_override = mat_ped
		ped.position = Vector3(px, h * 0.5, 0.0)
		_grupo_pedestais.add_child(ped)

		var lbl_pos := Label3D.new()
		lbl_pos.text = str(sp["rotulo"])
		lbl_pos.font_size = 56
		lbl_pos.pixel_size = 0.01
		lbl_pos.modulate = Color(0.06, 0.08, 0.14)
		lbl_pos.position = Vector3(px, h * 0.55, 0.92)
		_grupo_pedestais.add_child(lbl_pos)

		var av := Avatar3D.new()
		_grupo_avatares.add_child(av)
		av.configurar(dados, true, idx == 0)
		av.position = Vector3(px, h, 0.0)
		av.scale = Vector3.ONE * (1.08 if idx == 0 else 0.94)
		av.definir_animacao("festa" if idx == 0 else "acenar")


func _process(delta: float) -> void:
	_tempo += delta
	if _mat_palco != null:
		_mat_palco.set_shader_parameter("tempo", _tempo)
		_mat_palco.set_shader_parameter("cor_anel", Color(0.98, 0.82, 0.2) if _modo == "podio" else Color(0.22, 0.84, 1.0))
	if _anel_mat != null:
		var pulso := 0.5 + 0.5 * sin(_tempo * (5.0 if _modo == "podio" else 2.2))
		_anel_mat.emission = Color(0.98, 0.82, 0.2) if _modo == "podio" else Color(0.28, 0.82, 1.0)
		_anel_mat.emission_energy_multiplier = 0.85 + pulso * 0.9

	var arco_x := sin(_tempo * 0.45) * (0.95 if _modo == "podio" else 0.75)
	var cam_pos := Vector3(arco_x, 2.95, 8.8) if _modo == "podio" else Vector3(arco_x, 2.85, 8.8)
	var cam_look := Vector3(0.0, 1.35, 0.0) if _modo == "podio" else Vector3(0.0, 0.9, 0.0)
	_cam.position = _cam.position.lerp(cam_pos, minf(1.0, delta * 2.4))
	_cam.look_at(cam_look, Vector3.UP)
