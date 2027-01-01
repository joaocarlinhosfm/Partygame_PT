class_name Roda3D
extends Node3D
## Roda da Sorte 3D procedural em Godot 4 (18 fatias, LEDs, ponteiro animado e zoom).

signal giro_concluido(idx_fatia: int)

const RAIO_RODA := 3.2
const ALTURA_FATIA := 0.28
const PASSO_FATIA := TAU / 18.0

var _disco: Node3D
var _ponteiro: Node3D
var _cam: Camera3D

var _a_girar: bool = false
var _tempo_giro: float = 0.0
var _dur_giro: float = 4.2
var _angulo_inicio: float = 0.0
var _angulo_fim: float = 0.0
var _idx_alvo: int = 0
var _ultimo_pino: int = -1
var _deflexao_ponteiro: float = 0.0
var _zoom_alvo: float = 0.0 # 0 = vista geral, 1 = close-up no ponteiro


func _ready() -> void:
	_montar_ambiente()
	_montar_roda()
	_montar_ponteiro()


func _montar_ambiente() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.04, 0.07, 0.14, 1.0)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.92, 0.94, 1.0)
	env.ambient_light_energy = 0.72
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	var world_env := WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)

	var key := DirectionalLight3D.new()
	key.position = Vector3(5.0, 9.0, 7.0)
	key.look_at_from_position(key.position, Vector3.ZERO, Vector3.UP)
	key.light_energy = 1.45
	key.light_color = Color(1.0, 0.97, 0.92)
	add_child(key)

	var rim := DirectionalLight3D.new()
	rim.position = Vector3(-6.0, 5.0, -6.0)
	rim.look_at_from_position(rim.position, Vector3.ZERO, Vector3.UP)
	rim.light_energy = 0.45
	rim.light_color = Color(0.6, 0.8, 1.0)
	add_child(rim)

	_cam = Camera3D.new()
	_cam.fov = 38.0
	_cam.position = Vector3(0.0, 7.6, 5.4)
	_cam.look_at_from_position(_cam.position, Vector3(0.0, 0.0, -0.1), Vector3.UP)
	add_child(_cam)


func _montar_roda() -> void:
	_disco = Node3D.new()
	add_child(_disco)

	# Base metálica escura por baixo das fatias
	var base_mesh := CylinderMesh.new()
	base_mesh.top_radius = RAIO_RODA + 0.18
	base_mesh.bottom_radius = RAIO_RODA + 0.24
	base_mesh.height = 0.36
	base_mesh.radial_segments = 48
	var mat_base := StandardMaterial3D.new()
	mat_base.albedo_color = Color(0.11, 0.13, 0.2)
	mat_base.metallic = 0.55
	mat_base.roughness = 0.38
	var base := MeshInstance3D.new()
	base.mesh = base_mesh
	base.material_override = mat_base
	base.position.y = -0.18
	_disco.add_child(base)

	# Aro dourado exterior
	var aro_mesh := TorusMesh.new()
	aro_mesh.inner_radius = RAIO_RODA + 0.02
	aro_mesh.outer_radius = RAIO_RODA + 0.22
	aro_mesh.rings = 48
	aro_mesh.ring_segments = 16
	var mat_ouro := StandardMaterial3D.new()
	mat_ouro.albedo_color = Color(0.95, 0.77, 0.18)
	mat_ouro.metallic = 0.78
	mat_ouro.roughness = 0.28
	var aro := MeshInstance3D.new()
	aro.mesh = aro_mesh
	aro.material_override = mat_ouro
	aro.position.y = 0.1
	_disco.add_child(aro)

	# 18 fatias 3D + rótulos + pinos/LEDs
	var fatias: Array = RodaDados.FATIAS_PREMIOS
	var mat_led := StandardMaterial3D.new()
	mat_led.albedo_color = Color(1.0, 0.96, 0.75)
	mat_led.emission_enabled = true
	mat_led.emission = Color(1.0, 0.85, 0.28)
	mat_led.emission_energy_multiplier = 1.6
	var pino_mesh := SphereMesh.new()
	pino_mesh.radius = 0.075
	pino_mesh.height = 0.15

	for i in fatias.size():
		var f: Dictionary = fatias[i]
		var a0 := float(i) * PASSO_FATIA - PASSO_FATIA * 0.5
		var a1 := a0 + PASSO_FATIA
		var mesh_fatia := _criar_malha_fatia(a0, a1, RAIO_RODA, ALTURA_FATIA)
		var mat_fatia := StandardMaterial3D.new()
		mat_fatia.albedo_color = Color(str(f["cor"]))
		mat_fatia.roughness = 0.52
		mat_fatia.metallic = 0.08
		var inst := MeshInstance3D.new()
		inst.mesh = mesh_fatia
		inst.material_override = mat_fatia
		_disco.add_child(inst)

		# Etiqueta radial virada para cima (+Y)
		var ang_meio := float(i) * PASSO_FATIA
		var lbl := Label3D.new()
		lbl.text = str(f["rotulo"])
		lbl.font_size = 38 if str(f["rotulo"]).length() <= 4 else 24
		lbl.pixel_size = 0.011
		lbl.modulate = Color(str(f["texto"]))
		lbl.outline_size = 4
		lbl.outline_modulate = Color(0.0, 0.0, 0.0, 0.55)
		lbl.billboard = BaseMaterial3D.BILLBOARD_DISABLED
		var r_txt := RAIO_RODA * 0.64
		lbl.position = Vector3(sin(ang_meio) * r_txt, ALTURA_FATIA + 0.02, -cos(ang_meio) * r_txt)
		# Alinha radialmente sobre o plano XZ
		lbl.rotation_degrees = Vector3(-90.0, -rad_to_deg(ang_meio) + 90.0, 0.0)
		_disco.add_child(lbl)

		# Pino dourado / LED entre cada fatia
		var pino := MeshInstance3D.new()
		pino.mesh = pino_mesh
		pino.material_override = mat_led
		pino.position = Vector3(sin(a0) * (RAIO_RODA + 0.06), ALTURA_FATIA + 0.05, -cos(a0) * (RAIO_RODA + 0.06))
		_disco.add_child(pino)

	# Centro dourado em relevo
	var centro_mesh := CylinderMesh.new()
	centro_mesh.top_radius = 0.52
	centro_mesh.bottom_radius = 0.62
	centro_mesh.height = 0.44
	centro_mesh.radial_segments = 32
	var mat_centro := StandardMaterial3D.new()
	mat_centro.albedo_color = Color(0.86, 0.14, 0.24)
	mat_centro.metallic = 0.35
	mat_centro.roughness = 0.3
	var centro := MeshInstance3D.new()
	centro.mesh = centro_mesh
	centro.material_override = mat_centro
	centro.position.y = 0.22
	_disco.add_child(centro)


func _criar_malha_fatia(a0: float, a1: float, raio: float, altura: float) -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var passos := 6
	var centro_topo := Vector3(0.0, altura, 0.0)
	var normal_topo := Vector3(0.0, 1.0, 0.0)

	for s in passos:
		var t0 := lerpf(a0, a1, float(s) / float(passos))
		var t1 := lerpf(a0, a1, float(s + 1) / float(passos))
		var p0 := Vector3(sin(t0) * raio, altura, -cos(t0) * raio)
		var p1 := Vector3(sin(t1) * raio, altura, -cos(t1) * raio)
		st.set_normal(normal_topo)
		st.add_vertex(centro_topo)
		st.set_normal(normal_topo)
		st.add_vertex(p1)
		st.set_normal(normal_topo)
		st.add_vertex(p0)

		# Borda exterior lateral
		var b0 := Vector3(p0.x, 0.0, p0.z)
		var b1 := Vector3(p1.x, 0.0, p1.z)
		var n_ext := Vector3(sin((t0 + t1) * 0.5), 0.0, -cos((t0 + t1) * 0.5)).normalized()
		st.set_normal(n_ext)
		st.add_vertex(p0)
		st.set_normal(n_ext)
		st.add_vertex(p1)
		st.set_normal(n_ext)
		st.add_vertex(b1)
		st.set_normal(n_ext)
		st.add_vertex(p0)
		st.set_normal(n_ext)
		st.add_vertex(b1)
		st.set_normal(n_ext)
		st.add_vertex(b0)

	return st.commit()


func _montar_ponteiro() -> void:
	# Ponteiro fixo no topo da roda (12 horas = direção -Z)
	_ponteiro = Node3D.new()
	_ponteiro.position = Vector3(0.0, ALTURA_FATIA + 0.16, -(RAIO_RODA + 0.25))
	add_child(_ponteiro)

	var cone := PrismMesh.new()
	cone.size = Vector3(0.46, 0.72, 0.22)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(1.0, 0.85, 0.18)
	mat.metallic = 0.75
	mat.roughness = 0.22
	mat.emission_enabled = true
	mat.emission = Color(0.95, 0.65, 0.08)
	mat.emission_energy_multiplier = 0.35
	var inst := MeshInstance3D.new()
	inst.mesh = cone
	inst.material_override = mat
	inst.rotation_degrees = Vector3(90.0, 0.0, 180.0)
	inst.position = Vector3(0.0, 0.0, 0.32)
	_ponteiro.add_child(inst)


func girar_para_fatia(idx_fatia: int, forca: float = 0.7) -> void:
	_idx_alvo = clampi(idx_fatia, 0, RodaDados.FATIAS_PREMIOS.size() - 1)
	var f_clamp := clampf(forca, 0.35, 1.0)
	_dur_giro = lerpf(3.4, 5.1, f_clamp)
	_tempo_giro = 0.0
	_angulo_inicio = _disco.rotation.y
	# A fatia i está em +ang_meio (sentido horário a partir de -Z); para trazê-la ao ponteiro (-Z), rotation.y = +ang_meio
	var ang_alvo_base := float(_idx_alvo) * PASSO_FATIA
	var voltas := 4.0 + roundf(f_clamp * 2.0)
	var atual_norm := fposmod(_angulo_inicio, TAU)
	var delta := fposmod(ang_alvo_base - atual_norm, TAU)
	_angulo_fim = _angulo_inicio + voltas * TAU + delta
	_ultimo_pino = -1
	_a_girar = true
	_zoom_alvo = 0.0


func _process(delta: float) -> void:
	if _a_girar:
		_tempo_giro += delta
		var p := clampf(_tempo_giro / _dur_giro, 0.0, 1.0)
		var ease_out := 1.0 - pow(1.0 - p, 3.2)
		_disco.rotation.y = lerpf(_angulo_inicio, _angulo_fim, ease_out)

		# Deflexão elástica do ponteiro sempre que um pino passa por baixo
		var pino_atual := int(floor(_disco.rotation.y / PASSO_FATIA))
		if pino_atual != _ultimo_pino:
			_ultimo_pino = pino_atual
			_deflexao_ponteiro = 0.42

		# Começa a dar zoom suave nos últimos 30% do giro
		if p > 0.7:
			_zoom_alvo = 1.0

		if p >= 1.0:
			_a_girar = false
			giro_concluido.emit(_idx_alvo)

	# Volta elástica do ponteiro
	_deflexao_ponteiro = lerpf(_deflexao_ponteiro, 0.0, minf(1.0, delta * 14.0))
	_ponteiro.rotation.y = _deflexao_ponteiro

	# Câmara suave (overview <-> close-up no ponteiro)
	var pos_geral := Vector3(0.0, 7.6, 5.4)
	var look_geral := Vector3(0.0, 0.0, -0.1)
	var pos_zoom := Vector3(0.0, 4.9, 1.45)
	var look_zoom := Vector3(0.0, 0.25, -2.35)
	var pos_alvo := pos_geral.lerp(pos_zoom, _zoom_alvo)
	var look_alvo := look_geral.lerp(look_zoom, _zoom_alvo)
	_cam.position = _cam.position.lerp(pos_alvo, minf(1.0, delta * 3.8))
	_cam.look_at(look_alvo, Vector3.UP)
