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


func _ready() -> void:
	_montar_estudio()
	_grupo_pedestais = Node3D.new()
	add_child(_grupo_pedestais)
	_grupo_avatares = Node3D.new()
	add_child(_grupo_avatares)


func _montar_estudio() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.92, 0.94, 1.0)
	env.ambient_light_energy = 0.72
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	var wenv := WorldEnvironment.new()
	wenv.environment = env
	add_child(wenv)

	var key := DirectionalLight3D.new()
	key.position = Vector3(5.0, 8.0, 7.0)
	key.look_at_from_position(key.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	key.light_energy = 1.55
	key.light_color = Color(1.0, 0.96, 0.88)
	add_child(key)

	var rim := DirectionalLight3D.new()
	rim.position = Vector3(-6.0, 4.0, -5.0)
	rim.look_at_from_position(rim.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	rim.light_energy = 0.65
	rim.light_color = Color(0.46, 0.82, 1.0)
	add_child(rim)

	# Chão circular brilhante de estúdio
	var piso := MeshInstance3D.new()
	var pm := CylinderMesh.new()
	pm.top_radius = 4.6
	pm.bottom_radius = 4.85
	pm.height = 0.22
	pm.radial_segments = 48
	var mat_p := StandardMaterial3D.new()
	mat_p.albedo_color = Color(0.06, 0.09, 0.18)
	mat_p.metallic = 0.55
	mat_p.roughness = 0.26
	piso.mesh = pm
	piso.material_override = mat_p
	piso.position.y = -0.11
	add_child(piso)

	# Anel luminoso exterior
	var anel := MeshInstance3D.new()
	var am := TorusMesh.new()
	am.inner_radius = 4.5
	am.outer_radius = 4.64
	am.rings = 64
	am.ring_segments = 12
	_anel_mat = StandardMaterial3D.new()
	_anel_mat.albedo_color = Color(0.98, 0.82, 0.2)
	_anel_mat.emission_enabled = true
	_anel_mat.emission = Color(0.98, 0.78, 0.18)
	_anel_mat.emission_energy_multiplier = 1.25
	anel.mesh = am
	anel.material_override = _anel_mat
	anel.position.y = 0.02
	add_child(anel)

	_cam = Camera3D.new()
	_cam.fov = 38.0
	_cam.position = Vector3(0.0, 2.55, 7.6)
	_cam.look_at_from_position(_cam.position, Vector3(0.0, 1.0, 0.0), Vector3.UP)
	add_child(_cam)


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
	if _anel_mat != null:
		var pulso := 0.5 + 0.5 * sin(_tempo * (5.0 if _modo == "podio" else 2.2))
		_anel_mat.emission = Color(0.98, 0.82, 0.2) if _modo == "podio" else Color(0.28, 0.82, 1.0)
		_anel_mat.emission_energy_multiplier = 0.85 + pulso * 0.9

	var arco_x := sin(_tempo * 0.45) * (0.95 if _modo == "podio" else 0.75)
	var cam_pos := Vector3(arco_x, 2.55, 7.2) if _modo == "podio" else Vector3(arco_x, 2.45, 7.6)
	var cam_look := Vector3(0.0, 1.45, 0.0) if _modo == "podio" else Vector3(0.0, 1.0, 0.0)
	_cam.position = _cam.position.lerp(cam_pos, minf(1.0, delta * 2.4))
	_cam.look_at(cam_look, Vector3.UP)
