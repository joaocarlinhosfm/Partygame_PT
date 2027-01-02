class_name Roda3D
extends Node3D
## Roda da Sorte 3D de estúdio de TV em Godot 4 (versão broadcast de alto contraste).
## - Ângulo cinematográfico 3/4 com profundidade real e chassis multi-nível
## - 18 fatias esmaltadas em cores ricas (sem lavar a pastel) + fundos procedurais
##   distintos para BANCARROTA, PERDE A VEZ, 2× DOBRO, ESCUDO e 1000 JACKPOT
## - Letras unshaded com contorno preto forte (máxima legibilidade em TV)
## - Aro dourado/titânio, 36 LEDs HDR animados, pinos altos e medalhão central "SF" fixo

signal giro_concluido(idx_fatia: int)

const RAIO_RODA := 3.2
const ALTURA_FATIA := 0.38
const PASSO_FATIA := TAU / 18.0
const NUM_LEDS := 36

var _disco: Node3D
var _hub_fixo: Node3D
var _ponteiro: Node3D
var _destaque: MeshInstance3D
var _destaque_mat: StandardMaterial3D
var _cam: Camera3D
var _leds_mm: MultiMesh
var _mat_palco: ShaderMaterial
var _mats_animados: Array[ShaderMaterial] = []

var _a_girar: bool = false
var _tempo_giro: float = 0.0
var _tempo_total: float = 0.0
var _dur_giro: float = 4.2
var _angulo_inicio: float = 0.0
var _angulo_fim: float = 0.0
var _idx_alvo: int = 0
var _ultimo_pino: int = -1
var _deflexao_ponteiro: float = 0.0
var _zoom_alvo: float = 0.0
var _modo_festa: bool = false
var _festa_ate: float = 0.0
var _plano_cam: String = "overview" # overview | close_ponteiro | zoom_fatia
var _shake: float = 0.0


func _ready() -> void:
	_montar_ambiente()
	_montar_palco_estudio()
	_montar_particulas_estudio()
	_montar_roda()
	_montar_hub_fixo()
	_montar_ponteiro()


func _montar_ambiente() -> void:
	var env := Environment.new()
	# IBL controlado para manter as cores ricas e profundas (sem lavar a pastel)
	EstudioIBL.configurar_ambiente(env, 0.38)
	var world_env := WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)

	# Key light quente lateral para esculpir o volume 3D do aro, pinos e medalhão
	var key := DirectionalLight3D.new()
	key.position = Vector3(7.5, 7.2, 6.2)
	key.look_at_from_position(key.position, Vector3.ZERO, Vector3.UP)
	key.light_energy = 1.45
	key.light_color = Color(1.0, 0.94, 0.82)
	add_child(key)

	# Rim light fria (ciano) à esquerda para recorte metálico dramático
	var rim_fria := DirectionalLight3D.new()
	rim_fria.position = Vector3(-8.0, 4.2, 4.5)
	rim_fria.look_at_from_position(rim_fria.position, Vector3.ZERO, Vector3.UP)
	rim_fria.light_energy = 0.85
	rim_fria.light_color = Color(0.42, 0.82, 1.0)
	add_child(rim_fria)

	# Contra-luz índigo atrás para destacar a silhueta 3D
	var back := DirectionalLight3D.new()
	back.position = Vector3(0.0, 2.8, -8.5)
	back.look_at_from_position(back.position, Vector3.ZERO, Vector3.UP)
	back.light_energy = 0.58
	back.light_color = Color(0.48, 0.42, 1.0)
	add_child(back)

	_cam = Camera3D.new()
	_cam.fov = 38.0
	# Ângulo 3/4 cinematográfico de concurso de TV (dá verdadeira profundidade 3D e margem em baixo)
	_cam.position = Vector3(0.0, 7.1, 10.7)
	_cam.look_at_from_position(_cam.position, Vector3(0.0, -0.05, 0.0), Vector3.UP)
	add_child(_cam)


func _montar_palco_estudio() -> void:
	# Pedestal superior escuro em obsidiana escovada com anéis neon concêntricos
	var piso := MeshInstance3D.new()
	var piso_mesh := CylinderMesh.new()
	piso_mesh.top_radius = RAIO_RODA + 1.02
	piso_mesh.bottom_radius = RAIO_RODA + 1.28
	piso_mesh.height = 0.42
	piso_mesh.radial_segments = 64
	var shader_palco := load("res://shaders/palco_estudio.gdshader") as Shader
	if shader_palco != null:
		_mat_palco = ShaderMaterial.new()
		_mat_palco.shader = shader_palco
		_mat_palco.set_shader_parameter("raio_max", RAIO_RODA + 1.02)
		piso.material_override = _mat_palco
	else:
		var mat_piso := StandardMaterial3D.new()
		mat_piso.albedo_color = Color(0.04, 0.06, 0.14)
		mat_piso.metallic = 0.72
		mat_piso.roughness = 0.22
		piso.material_override = mat_piso
	piso.mesh = piso_mesh
	piso.position.y = -0.68
	add_child(piso)

	# Degrau inferior mais largo para reforçar volume 3D do pedestal
	var sub_base := MeshInstance3D.new()
	var sb_mesh := CylinderMesh.new()
	sb_mesh.top_radius = RAIO_RODA + 1.38
	sb_mesh.bottom_radius = RAIO_RODA + 1.62
	sb_mesh.height = 0.36
	sb_mesh.radial_segments = 64
	var mat_sb := StandardMaterial3D.new()
	mat_sb.albedo_color = Color(0.03, 0.045, 0.095)
	mat_sb.metallic = 0.78
	mat_sb.roughness = 0.28
	sub_base.mesh = sb_mesh
	sub_base.material_override = mat_sb
	sub_base.position.y = -1.04
	add_child(sub_base)

	# Aro dourado metálico à volta do pedestal superior
	var anel_ext := MeshInstance3D.new()
	var anel_mesh := TorusMesh.new()
	anel_mesh.inner_radius = RAIO_RODA + 0.96
	anel_mesh.outer_radius = RAIO_RODA + 1.12
	anel_mesh.rings = 64
	anel_mesh.ring_segments = 16
	var mat_anel := StandardMaterial3D.new()
	mat_anel.albedo_color = Color(0.95, 0.74, 0.14)
	mat_anel.metallic = 0.92
	mat_anel.roughness = 0.16
	mat_anel.emission_enabled = true
	mat_anel.emission = Color(0.9, 0.65, 0.1)
	mat_anel.emission_energy_multiplier = 0.38
	anel_ext.mesh = anel_mesh
	anel_ext.material_override = mat_anel
	anel_ext.position.y = -0.46
	add_child(anel_ext)

	# Faixa luminosa ciano à volta do degrau inferior
	var anel_ciano := MeshInstance3D.new()
	var ac_mesh := TorusMesh.new()
	ac_mesh.inner_radius = RAIO_RODA + 1.32
	ac_mesh.outer_radius = RAIO_RODA + 1.44
	ac_mesh.rings = 64
	ac_mesh.ring_segments = 12
	var mat_ciano := StandardMaterial3D.new()
	mat_ciano.albedo_color = Color(0.18, 0.8, 1.0)
	mat_ciano.emission_enabled = true
	mat_ciano.emission = Color(0.18, 0.8, 1.0)
	mat_ciano.emission_energy_multiplier = 1.25
	anel_ciano.mesh = ac_mesh
	anel_ciano.material_override = mat_ciano
	anel_ciano.position.y = -0.86
	add_child(anel_ciano)


func _montar_particulas_estudio() -> void:
	var p := CPUParticles3D.new()
	p.amount = 38
	p.lifetime = 3.6
	p.preprocess = 2.0
	p.emission_shape = CPUParticles3D.EMISSION_SHAPE_RING
	p.emission_ring_axis = Vector3.UP
	p.emission_ring_height = 0.5
	p.emission_ring_radius = RAIO_RODA + 1.05
	p.emission_ring_inner_radius = RAIO_RODA + 0.35
	p.direction = Vector3.UP
	p.spread = 15.0
	p.gravity = Vector3.ZERO
	p.initial_velocity_min = 0.28
	p.initial_velocity_max = 0.68
	var m := SphereMesh.new()
	m.radius = 0.042
	m.height = 0.084
	m.radial_segments = 6
	m.rings = 4
	var mat := StandardMaterial3D.new()
	mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat.albedo_color = Color(1.4, 1.15, 0.45, 0.82)
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.material = mat
	p.mesh = m
	p.position.y = -0.2
	add_child(p)


func _montar_roda() -> void:
	_disco = Node3D.new()
	add_child(_disco)

	# Chassis metálico escuro espesso por baixo das fatias (dá peso e volume 3D)
	var base_mesh := CylinderMesh.new()
	base_mesh.top_radius = RAIO_RODA + 0.26
	base_mesh.bottom_radius = RAIO_RODA + 0.42
	base_mesh.height = 0.56
	base_mesh.radial_segments = 64
	var mat_base := StandardMaterial3D.new()
	mat_base.albedo_color = Color(0.06, 0.08, 0.14)
	mat_base.metallic = 0.82
	mat_base.roughness = 0.28
	var base := MeshInstance3D.new()
	base.mesh = base_mesh
	base.material_override = mat_base
	base.position.y = -0.26
	_disco.add_child(base)

	# Materiais metálicos nobres
	var mat_ouro := StandardMaterial3D.new()
	mat_ouro.albedo_color = Color(0.95, 0.72, 0.12)
	mat_ouro.metallic = 0.92
	mat_ouro.roughness = 0.18

	var mat_titanio := StandardMaterial3D.new()
	mat_titanio.albedo_color = Color(0.76, 0.82, 0.90)
	mat_titanio.metallic = 0.88
	mat_titanio.roughness = 0.20

	# Aro exterior dourado robusto
	var aro_mesh := TorusMesh.new()
	aro_mesh.inner_radius = RAIO_RODA + 0.01
	aro_mesh.outer_radius = RAIO_RODA + 0.30
	aro_mesh.rings = 64
	aro_mesh.ring_segments = 20
	var aro := MeshInstance3D.new()
	aro.mesh = aro_mesh
	aro.material_override = mat_ouro
	aro.position.y = 0.20
	_disco.add_child(aro)

	# Banda inferior cromada para criar degrau lateral 3D
	var banda_mesh := TorusMesh.new()
	banda_mesh.inner_radius = RAIO_RODA + 0.18
	banda_mesh.outer_radius = RAIO_RODA + 0.36
	banda_mesh.rings = 64
	banda_mesh.ring_segments = 14
	var banda := MeshInstance3D.new()
	banda.mesh = banda_mesh
	banda.material_override = mat_titanio
	banda.position.y = -0.02
	_disco.add_child(banda)

	# Friso interior cromado biselado junto às fatias
	var friso_mesh := TorusMesh.new()
	friso_mesh.inner_radius = RAIO_RODA - 0.04
	friso_mesh.outer_radius = RAIO_RODA + 0.05
	friso_mesh.rings = 64
	friso_mesh.ring_segments = 12
	var friso := MeshInstance3D.new()
	friso.mesh = friso_mesh
	friso.material_override = mat_titanio
	friso.position.y = ALTURA_FATIA + 0.02
	_disco.add_child(friso)

	# Cunha de destaque que se ilumina na fatia vencedora
	_destaque_mat = StandardMaterial3D.new()
	_destaque_mat.albedo_color = Color(1.0, 0.94, 0.55, 0.36)
	_destaque_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	_destaque_mat.emission_enabled = true
	_destaque_mat.emission = Color(1.0, 0.82, 0.18)
	_destaque_mat.emission_energy_multiplier = 1.6
	_destaque_mat.roughness = 0.18
	_destaque = MeshInstance3D.new()
	_destaque.mesh = _criar_malha_fatia(-PASSO_FATIA * 0.5, PASSO_FATIA * 0.5, RAIO_RODA - 0.02, ALTURA_FATIA + 0.03)
	_destaque.material_override = _destaque_mat
	_destaque.visible = false
	_disco.add_child(_destaque)

	# 18 fatias esmaltadas + separadores em relevo + rótulos de alto contraste + pinos altos
	var fatias: Array = RodaDados.FATIAS_PREMIOS
	var total_fatias := fatias.size()

	var div_mesh := BoxMesh.new()
	div_mesh.size = Vector3(0.055, 0.085, RAIO_RODA)
	var div_mm := MultiMesh.new()
	div_mm.transform_format = MultiMesh.TRANSFORM_3D
	div_mm.mesh = div_mesh
	div_mm.instance_count = total_fatias
	var div_mmi := MultiMeshInstance3D.new()
	div_mmi.multimesh = div_mm
	div_mmi.material_override = mat_ouro
	_disco.add_child(div_mmi)

	var pino_mesh := CylinderMesh.new()
	pino_mesh.top_radius = 0.052
	pino_mesh.bottom_radius = 0.064
	pino_mesh.height = 0.32
	pino_mesh.radial_segments = 14
	var pino_mm := MultiMesh.new()
	pino_mm.transform_format = MultiMesh.TRANSFORM_3D
	pino_mm.mesh = pino_mesh
	pino_mm.instance_count = total_fatias
	var pino_mmi := MultiMeshInstance3D.new()
	pino_mmi.multimesh = pino_mm
	pino_mmi.material_override = mat_titanio
	_disco.add_child(pino_mmi)

	var bola_pino_mesh := SphereMesh.new()
	bola_pino_mesh.radius = 0.084
	bola_pino_mesh.height = 0.168
	var bola_mm := MultiMesh.new()
	bola_mm.transform_format = MultiMesh.TRANSFORM_3D
	bola_mm.mesh = bola_pino_mesh
	bola_mm.instance_count = total_fatias
	var bola_mmi := MultiMeshInstance3D.new()
	bola_mmi.multimesh = bola_mm
	bola_mmi.material_override = mat_ouro
	_disco.add_child(bola_mmi)

	var shader_fatia := load("res://shaders/fatia_esmalte.gdshader") as Shader

	for i in total_fatias:
		var f: Dictionary = fatias[i]
		var tipo_str := str(f.get("tipo", "pontos"))
		var valor_int := int(f.get("valor", 0))
		var tipo_id := 0
		if tipo_str == "bancarrota":
			tipo_id = 1
		elif tipo_str == "perde":
			tipo_id = 2
		elif tipo_str == "dobro":
			tipo_id = 3
		elif tipo_str == "escudo":
			tipo_id = 4
		elif valor_int >= 1000:
			tipo_id = 5

		var a0 := float(i) * PASSO_FATIA - PASSO_FATIA * 0.5
		var a1 := a0 + PASSO_FATIA
		var mesh_fatia := _criar_malha_fatia(a0, a1, RAIO_RODA, ALTURA_FATIA)
		var inst := MeshInstance3D.new()
		inst.mesh = mesh_fatia
		if shader_fatia != null:
			var mat_fatia := ShaderMaterial.new()
			mat_fatia.shader = shader_fatia
			mat_fatia.set_shader_parameter("cor_base", Color(str(f["cor"])))
			mat_fatia.set_shader_parameter("raio_max", RAIO_RODA)
			mat_fatia.set_shader_parameter("tipo_fatia", tipo_id)
			inst.material_override = mat_fatia
			if tipo_id == 3 or tipo_id == 5:
				_mats_animados.append(mat_fatia)
		else:
			var mat_fb := StandardMaterial3D.new()
			mat_fb.albedo_color = Color(str(f["cor"]))
			mat_fb.roughness = 0.24
			mat_fb.metallic = 0.16
			inst.material_override = mat_fb
		_disco.add_child(inst)

		# Separador dourado em relevo 3D entre fatias
		var t_div := Transform3D(Basis(Vector3.UP, -a0), Vector3(sin(a0) * (RAIO_RODA * 0.5), ALTURA_FATIA + 0.032, -cos(a0) * (RAIO_RODA * 0.5)))
		div_mm.set_instance_transform(i, t_div)

		# Rótulo radial unshaded com contorno preto forte (zero lavagem / máximo contraste)
		var ang_meio := float(i) * PASSO_FATIA
		var rotulo_raw := str(f["rotulo"])
		var txt_fmt := _formatar_rotulo_vertical(rotulo_raw)
		var lbl := Label3D.new()
		lbl.text = txt_fmt
		lbl.shaded = false
		lbl.render_priority = 2
		lbl.font_size = 54 if rotulo_raw.length() <= 4 else 19
		lbl.line_spacing = -6.0
		lbl.pixel_size = 0.0082
		lbl.outline_size = 16 if rotulo_raw.length() <= 4 else 10
		if tipo_id == 1:
			# BANCARROTA: vermelho vivo / branco com contorno preto
			lbl.modulate = Color(1.0, 0.92, 0.92)
			lbl.outline_modulate = Color(0.05, 0.0, 0.0, 0.98)
		elif tipo_id == 3:
			# 2× DOBRO: branco luminoso com contorno castanho-preto grosso sobre ouro
			lbl.modulate = Color(1.0, 1.0, 1.0)
			lbl.outline_modulate = Color(0.18, 0.08, 0.0, 0.98)
		elif tipo_id == 4:
			# ESCUDO: branco puro com contorno verde-escuro/preto sobre esmeralda
			lbl.modulate = Color(0.95, 1.0, 0.97)
			lbl.outline_modulate = Color(0.0, 0.14, 0.08, 0.98)
		elif tipo_id == 5:
			# 1000 JACKPOT: dourado brilhante com contorno preto forte
			lbl.modulate = Color(1.0, 0.94, 0.35)
			lbl.outline_modulate = Color(0.08, 0.0, 0.02, 0.98)
		else:
			lbl.modulate = Color(1.0, 1.0, 1.0)
			lbl.outline_modulate = Color(0.02, 0.03, 0.06, 0.96)
		lbl.billboard = BaseMaterial3D.BILLBOARD_DISABLED
		var r_txt := RAIO_RODA * (0.64 if rotulo_raw.length() <= 4 else 0.70)
		lbl.position = Vector3(sin(ang_meio) * r_txt, ALTURA_FATIA + 0.035, -cos(ang_meio) * r_txt)
		lbl.rotation_degrees = Vector3(-90.0, -rad_to_deg(ang_meio), 0.0)
		_disco.add_child(lbl)

		# Pino alto cromado/dourado entre fatias
		var px := sin(a0) * (RAIO_RODA + 0.05)
		var pz := -cos(a0) * (RAIO_RODA + 0.05)
		pino_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(px, ALTURA_FATIA + 0.14, pz)))
		bola_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(px, ALTURA_FATIA + 0.32, pz)))

	# Coroa de 36 LEDs HDR animados (1 draw call)
	var led_mesh := SphereMesh.new()
	led_mesh.radius = 0.072
	led_mesh.height = 0.144
	led_mesh.radial_segments = 10
	led_mesh.rings = 6
	var mat_led := StandardMaterial3D.new()
	mat_led.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_led.vertex_color_use_as_albedo = true
	_leds_mm = MultiMesh.new()
	_leds_mm.transform_format = MultiMesh.TRANSFORM_3D
	_leds_mm.use_colors = true
	_leds_mm.mesh = led_mesh
	_leds_mm.instance_count = NUM_LEDS
	var r_led := RAIO_RODA + 0.25
	for i in NUM_LEDS:
		var ang := (float(i) / float(NUM_LEDS)) * TAU
		_leds_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY, Vector3(sin(ang) * r_led, ALTURA_FATIA - 0.04, -cos(ang) * r_led)))
		_leds_mm.set_instance_color(i, Color(1.0, 0.84, 0.22))
	var leds_mmi := MultiMeshInstance3D.new()
	leds_mmi.multimesh = _leds_mm
	leds_mmi.material_override = mat_led
	_disco.add_child(leds_mmi)


func _formatar_rotulo_vertical(rotulo: String) -> String:
	if rotulo.is_valid_int():
		var chars: Array[String] = []
		for i in rotulo.length():
			chars.append(rotulo[i])
		return "\n".join(chars)
	if rotulo == "PERDE A VEZ":
		return "PERDE\nA VEZ"
	if rotulo == "BANCARROTA":
		return "BANCA\nROTA"
	if rotulo == "2× DOBRO":
		return "2×\nDOBRO"
	if rotulo == "ESCUDO":
		return "ESCU\nDO"
	return rotulo


func _montar_hub_fixo() -> void:
	# Medalhão central esculpido em 2 níveis (obsidiana + ouro) fixo na vertical
	_hub_fixo = Node3D.new()
	_hub_fixo.position = Vector3(0.0, ALTURA_FATIA + 0.02, 0.0)
	add_child(_hub_fixo)

	var mat_ouro := StandardMaterial3D.new()
	mat_ouro.albedo_color = Color(0.96, 0.76, 0.14)
	mat_ouro.metallic = 0.92
	mat_ouro.roughness = 0.18

	var mat_obs := StandardMaterial3D.new()
	mat_obs.albedo_color = Color(0.04, 0.06, 0.12)
	mat_obs.metallic = 0.72
	mat_obs.roughness = 0.20

	# Colarinho dourado exterior
	var aro_hub := TorusMesh.new()
	aro_hub.inner_radius = 0.56
	aro_hub.outer_radius = 0.72
	aro_hub.rings = 48
	aro_hub.ring_segments = 16
	var aro_inst := MeshInstance3D.new()
	aro_inst.mesh = aro_hub
	aro_inst.material_override = mat_ouro
	aro_inst.position.y = 0.20
	_hub_fixo.add_child(aro_inst)

	# Corpo cilíndrico obsidiana mais alto
	var disc_hub := CylinderMesh.new()
	disc_hub.top_radius = 0.58
	disc_hub.bottom_radius = 0.68
	disc_hub.height = 0.42
	disc_hub.radial_segments = 48
	var disc_inst := MeshInstance3D.new()
	disc_inst.mesh = disc_hub
	disc_inst.material_override = mat_obs
	disc_inst.position.y = 0.21
	_hub_fixo.add_child(disc_inst)

	# Friso dourado no topo do medalhão
	var topo_aro := TorusMesh.new()
	topo_aro.inner_radius = 0.46
	topo_aro.outer_radius = 0.54
	topo_aro.rings = 40
	topo_aro.ring_segments = 12
	var ta_inst := MeshInstance3D.new()
	ta_inst.mesh = topo_aro
	ta_inst.material_override = mat_ouro
	ta_inst.position.y = 0.42
	_hub_fixo.add_child(ta_inst)

	var lbl_sf := Label3D.new()
	lbl_sf.text = "SF"
	lbl_sf.shaded = false
	lbl_sf.render_priority = 3
	lbl_sf.font_size = 76
	lbl_sf.pixel_size = 0.0086
	lbl_sf.modulate = Color(1.0, 0.88, 0.26)
	lbl_sf.outline_size = 12
	lbl_sf.outline_modulate = Color(0.02, 0.03, 0.08, 0.96)
	lbl_sf.position = Vector3(0.0, 0.44, 0.0)
	lbl_sf.rotation_degrees = Vector3(-90.0, 0.0, 0.0)
	_hub_fixo.add_child(lbl_sf)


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
		st.add_vertex(p0)
		st.set_normal(normal_topo)
		st.add_vertex(p1)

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
	# Suporte fixo + ponteiro dourado/rubi robusto em 3D (12 horas = -Z)
	_ponteiro = Node3D.new()
	_ponteiro.position = Vector3(0.0, ALTURA_FATIA + 0.34, -(RAIO_RODA + 0.34))
	add_child(_ponteiro)

	var cone := PrismMesh.new()
	cone.size = Vector3(0.56, 0.92, 0.28)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color(0.98, 0.80, 0.14)
	mat.metallic = 0.88
	mat.roughness = 0.16
	mat.emission_enabled = true
	mat.emission = Color(0.95, 0.56, 0.06)
	mat.emission_energy_multiplier = 0.42
	var inst := MeshInstance3D.new()
	inst.mesh = cone
	inst.material_override = mat
	inst.rotation_degrees = Vector3(90.0, 0.0, 180.0)
	inst.position = Vector3(0.0, 0.0, 0.40)
	_ponteiro.add_child(inst)

	# Gema rubi facetada na base do ponteiro
	var gema := MeshInstance3D.new()
	var g_mesh := SphereMesh.new()
	g_mesh.radius = 0.14
	g_mesh.height = 0.22
	var g_mat := StandardMaterial3D.new()
	g_mat.albedo_color = Color(0.98, 0.12, 0.24)
	g_mat.emission_enabled = true
	g_mat.emission = Color(0.98, 0.12, 0.24)
	g_mat.emission_energy_multiplier = 1.2
	gema.mesh = g_mesh
	gema.material_override = g_mat
	gema.position = Vector3(0.0, 0.12, 0.02)
	_ponteiro.add_child(gema)


func girar_para_fatia(idx_fatia: int, forca: float = 0.7) -> void:
	_idx_alvo = clampi(idx_fatia, 0, RodaDados.FATIAS_PREMIOS.size() - 1)
	var f_clamp := clampf(forca, 0.35, 1.0)
	_dur_giro = lerpf(3.4, 5.1, f_clamp)
	_tempo_giro = 0.0
	_angulo_inicio = _disco.rotation.y
	var ang_alvo_base := float(_idx_alvo) * PASSO_FATIA
	var voltas := 4.0 + roundf(f_clamp * 2.0)
	var atual_norm := fposmod(_angulo_inicio, TAU)
	var delta := fposmod(ang_alvo_base - atual_norm, TAU)
	_angulo_fim = _angulo_inicio + voltas * TAU + delta
	_ultimo_pino = -1
	_a_girar = true
	_zoom_alvo = 0.0
	_modo_festa = false
	_destaque.visible = false


func voltar_overview() -> void:
	_plano_cam = "overview"
	_zoom_alvo = 0.0
	_destaque.visible = false
	_modo_festa = false


func _process(delta: float) -> void:
	_tempo_total += delta

	if _a_girar:
		_tempo_giro += delta
		var p := clampf(_tempo_giro / _dur_giro, 0.0, 1.0)
		var ease_out := 1.0 - pow(1.0 - p, 3.2)
		_disco.rotation.y = lerpf(_angulo_inicio, _angulo_fim, ease_out)

		var pino_atual := int(floor(_disco.rotation.y / PASSO_FATIA))
		if pino_atual != _ultimo_pino:
			_ultimo_pino = pino_atual
			_deflexao_ponteiro = 0.44

		if p < 0.58:
			_plano_cam = "overview"
		else:
			_plano_cam = "close_ponteiro"

		if p >= 1.0:
			_a_girar = false
			_plano_cam = "zoom_fatia"
			_shake = 0.16
			_destaque.rotation.y = -float(_idx_alvo) * PASSO_FATIA
			_destaque.visible = true
			_modo_festa = true
			_festa_ate = _tempo_total + 2.2
			giro_concluido.emit(_idx_alvo)

	if _mat_palco != null:
		_mat_palco.set_shader_parameter("tempo", _tempo_total)
	for m in _mats_animados:
		m.set_shader_parameter("tempo", _tempo_total)

	# Animação contínua dos 36 LEDs via MultiMesh (1 draw call total, HDR para bloom)
	if _leds_mm != null:
		var vel := 18.0 if _a_girar else (14.0 if _modo_festa else 4.5)
		for i in NUM_LEDS:
			if _modo_festa and _tempo_total < _festa_ate:
				var flash := 0.5 + 0.5 * sin(_tempo_total * 16.0 + float(i) * 0.6)
				var e := 0.8 + flash * 1.6
				_leds_mm.set_instance_color(i, Color(1.0 * e, 0.88 * e, 0.28 * e))
			else:
				if _modo_festa and _tempo_total >= _festa_ate:
					_modo_festa = false
				var wave := 0.5 + 0.5 * sin(_tempo_total * vel - float(i) * 0.7)
				var b := 0.45 + wave * (1.65 if _a_girar else 1.15)
				if i % 2 == 0:
					_leds_mm.set_instance_color(i, Color(1.0 * b, 0.84 * b, 0.26 * b))
				else:
					_leds_mm.set_instance_color(i, Color(0.42 * b, 0.86 * b, 1.0 * b))

	if _destaque.visible:
		var pulso := 0.5 + 0.5 * sin(_tempo_total * 8.0)
		_destaque_mat.emission_energy_multiplier = 0.9 + pulso * 1.4

	_deflexao_ponteiro = lerpf(_deflexao_ponteiro, 0.0, minf(1.0, delta * 14.0))
	_ponteiro.rotation.y = _deflexao_ponteiro

	# 3 planos de câmara cinematográficos 3/4 com verdadeira sensação 3D e margem em baixo
	var pos_alvo := Vector3(0.0, 7.1, 10.7)
	var look_alvo := Vector3(0.0, -0.05, 0.0)
	var vel_cam := 3.6
	if _plano_cam == "close_ponteiro":
		pos_alvo = Vector3(0.0, 4.4, 3.8)
		look_alvo = Vector3(0.0, 0.35, -2.1)
		vel_cam = 2.6
	elif _plano_cam == "zoom_fatia":
		pos_alvo = Vector3(0.0, 3.8, 2.2)
		look_alvo = Vector3(0.0, 0.38, -2.45)
		vel_cam = 4.2

	var offset_shake := Vector3.ZERO
	if _shake > 0.002:
		_shake = lerpf(_shake, 0.0, minf(1.0, delta * 9.0))
		offset_shake = Vector3(
			sin(_tempo_total * 62.0) * _shake,
			cos(_tempo_total * 55.0) * _shake * 0.6,
			0.0
		)

	_cam.position = _cam.position.lerp(pos_alvo, minf(1.0, delta * vel_cam)) + offset_shake
	_cam.look_at(look_alvo, Vector3.UP)
