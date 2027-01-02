class_name PracaLobby3D
extends Control
## Praça 3D estilo Wii / Mii Plaza idêntica à versão web (.lobby-praca).
## Exibe todos os avatares 3D a passear livremente sobre o chão em grelha de perspetiva,
## com pílula de nome arredondada na cor do jogador, badge VIP dourado e sombra no chão.

const LIM_X_MIN := 0.13
const LIM_X_MAX := 0.87
const LIM_Y_MIN := 0.56
const LIM_Y_MAX := 0.90

var _fundo: ColorRect
var _camada_atores: Control
var _lbl_vazio: Label
var _atores: Dictionary = {} # uid -> Dictionary
var _tempo: float = 0.0
var _vip_uid: String = ""
var _env_recurso: Environment


func _ready() -> void:
	clip_contents = true

	# Fundo shader (spotlight ciano + horizonte + grelha de perspetiva)
	_fundo = ColorRect.new()
	_fundo.set_anchors_preset(Control.PRESET_FULL_RECT)
	_fundo.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sh := load("res://shaders/praca_lobby.gdshader") as Shader
	if sh != null:
		var mat := ShaderMaterial.new()
		mat.shader = sh
		_fundo.material = mat
	else:
		_fundo.color = Color(0.055, 0.082, 0.157)
	add_child(_fundo)

	_camada_atores = Control.new()
	_camada_atores.set_anchors_preset(Control.PRESET_FULL_RECT)
	_camada_atores.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_camada_atores)

	_lbl_vazio = Label.new()
	_lbl_vazio.set_anchors_preset(Control.PRESET_FULL_RECT)
	_lbl_vazio.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_vazio.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_lbl_vazio.text = "Nenhum jogador ligado.\nAponta a câmara do telemóvel para o código QR ao lado."
	_lbl_vazio.add_theme_font_size_override("font_size", 20)
	_lbl_vazio.add_theme_color_override("font_color", Color(0.796, 0.835, 0.882, 0.8))
	add_child(_lbl_vazio)


func atualizar_jogadores(jogadores: Dictionary, vip_uid: String) -> void:
	_vip_uid = vip_uid
	var presentes: Array = jogadores.keys()
	_lbl_vazio.visible = presentes.is_empty()

	# Remover quem saiu
	for uid_antigo in _atores.keys():
		if not presentes.has(uid_antigo):
			var a_old: Dictionary = _atores[uid_antigo]
			var root_old: Control = a_old["root"]
			root_old.queue_free()
			_atores.erase(uid_antigo)

	# Posições iniciais bem distribuídas (espelho visual da praça web)
	var presets: Array[Vector2] = [
		Vector2(0.24, 0.78),
		Vector2(0.46, 0.65),
		Vector2(0.64, 0.82),
		Vector2(0.80, 0.70),
		Vector2(0.32, 0.66),
		Vector2(0.73, 0.63),
		Vector2(0.18, 0.68),
		Vector2(0.55, 0.74),
		Vector2(0.39, 0.84),
		Vector2(0.84, 0.84)
	]

	var total := presentes.size()
	for i in total:
		var uid := str(presentes[i])
		var dados: Dictionary = jogadores[uid]
		var e_vip := (uid == vip_uid)
		var offline: bool = (not bool(dados.get("conectado", true)))

		if not _atores.has(uid):
			var p_ini := presets[i % presets.size()]
			var ator := _criar_ator(uid, dados, e_vip, p_ini)
			_atores[uid] = ator
		else:
			_atualizar_ator_dados(_atores[uid], dados, e_vip, offline)

	_posicionar_atores()


func _criar_ator(uid: String, dados: Dictionary, e_vip: bool, pos_norm: Vector2) -> Dictionary:
	var cor_jog := Color(str(dados.get("cor", "#ff4d6d")))
	var root := Control.new()
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.size = Vector2(180, 200)

	var col := VBoxContainer.new()
	col.alignment = BoxContainer.ALIGNMENT_END
	col.add_theme_constant_override("separation", 0)
	col.size = Vector2(180, 224)
	col.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(col)

	# --- Pílula de nome arredondada na cor do jogador (.praca-nome-tag) ---
	var tag_wrap := CenterContainer.new()
	tag_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var tag := PanelContainer.new()
	var st_tag := StyleBoxFlat.new()
	st_tag.bg_color = Color(0.059, 0.09, 0.165, 0.92)
	st_tag.border_color = cor_jog
	st_tag.set_border_width_all(2)
	st_tag.set_corner_radius_all(999)
	st_tag.content_margin_left = 10.0
	st_tag.content_margin_right = 10.0
	st_tag.content_margin_top = 4.0
	st_tag.content_margin_bottom = 4.0
	st_tag.shadow_color = Color(0.008, 0.024, 0.09, 0.42)
	st_tag.shadow_size = 10
	st_tag.shadow_offset = Vector2(0, 4)
	tag.add_theme_stylebox_override("panel", st_tag)

	var tag_row := HBoxContainer.new()
	tag_row.alignment = BoxContainer.ALIGNMENT_CENTER
	tag_row.add_theme_constant_override("separation", 6)

	var ponto := Panel.new()
	ponto.custom_minimum_size = Vector2(9, 9)
	ponto.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var st_ponto := StyleBoxFlat.new()
	st_ponto.bg_color = cor_jog
	st_ponto.set_corner_radius_all(99)
	ponto.add_theme_stylebox_override("panel", st_ponto)

	var lbl_nome := Label.new()
	lbl_nome.text = str(dados.get("nome", "Jogador"))
	lbl_nome.add_theme_font_size_override("font_size", 14)
	lbl_nome.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))

	var badge_vip := PanelContainer.new()
	var st_vip := StyleBoxFlat.new()
	st_vip.bg_color = Color(0.98, 0.8, 0.08)
	st_vip.set_corner_radius_all(99)
	st_vip.content_margin_left = 6.0
	st_vip.content_margin_right = 6.0
	st_vip.content_margin_top = 1.0
	st_vip.content_margin_bottom = 1.0
	badge_vip.add_theme_stylebox_override("panel", st_vip)
	var lbl_vip := Label.new()
	lbl_vip.text = "VIP"
	lbl_vip.add_theme_font_size_override("font_size", 10)
	lbl_vip.add_theme_color_override("font_color", Color(0.059, 0.09, 0.165))
	badge_vip.add_child(lbl_vip)
	badge_vip.visible = e_vip

	tag_row.add_child(ponto)
	tag_row.add_child(lbl_nome)
	tag_row.add_child(badge_vip)
	tag.add_child(tag_row)
	tag_wrap.add_child(tag)
	col.add_child(tag_wrap)

	# Espaçador limpo entre pílula e cabeça (evita tocar na cartola/coroa)
	var gap := Control.new()
	gap.custom_minimum_size = Vector2(0, 4)
	col.add_child(gap)

	# --- SubViewport 3D transparente com o boneco real ---
	var sv_wrap := CenterContainer.new()
	sv_wrap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var svc := SubViewportContainer.new()
	svc.stretch = true
	svc.custom_minimum_size = Vector2(170, 170)
	svc.mouse_filter = Control.MOUSE_FILTER_IGNORE

	var sv := SubViewport.new()
	sv.own_world_3d = true
	sv.transparent_bg = true
	sv.msaa_3d = Viewport.MSAA_2X
	sv.size = Vector2i(220, 220)
	sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS

	var wenv := WorldEnvironment.new()
	var env := Environment.new()
	EstudioIBL.configurar_ambiente(env, 0.36)
	wenv.environment = env
	sv.add_child(wenv)

	var key := DirectionalLight3D.new()
	key.position = Vector3(4.0, 6.0, 6.0)
	key.look_at_from_position(key.position, Vector3(0.0, 0.9, 0.0), Vector3.UP)
	key.light_energy = 1.75
	key.light_color = Color(1.0, 0.97, 0.92)
	sv.add_child(key)

	var rim := DirectionalLight3D.new()
	rim.position = Vector3(-4.0, 3.0, -4.0)
	rim.look_at_from_position(rim.position, Vector3(0.0, 0.9, 0.0), Vector3.UP)
	rim.light_energy = 0.72
	rim.light_color = Color(0.55, 0.85, 1.0)
	sv.add_child(rim)

	var cam := Camera3D.new()
	cam.fov = 34.0
	cam.position = Vector3(0.0, 1.34, 3.85)
	cam.look_at_from_position(cam.position, Vector3(0.0, 0.96, 0.0), Vector3.UP)
	sv.add_child(cam)

	var av := Avatar3D.new()
	sv.add_child(av)
	av.configurar(dados, false, e_vip)
	av.definir_animacao("acenar")

	svc.add_child(sv)
	sv_wrap.add_child(svc)
	col.add_child(sv_wrap)

	_camada_atores.add_child(root)

	return {
		"uid": uid,
		"root": root,
		"avatar": av,
		"sv": sv,
		"lbl_nome": lbl_nome,
		"badge_vip": badge_vip,
		"st_tag": st_tag,
		"st_ponto": st_ponto,
		"x": pos_norm.x,
		"y": pos_norm.y,
		"tx": randf_range(LIM_X_MIN, LIM_X_MAX),
		"ty": randf_range(LIM_Y_MIN, LIM_Y_MAX),
		"vel": randf_range(0.07, 0.11),
		"pausa": randf_range(1.2, 2.8),
		"rot_alvo": 0.0,
		"rot_atual": 0.0,
		"andando": false,
		"offline": false
	}


func _atualizar_ator_dados(ator: Dictionary, dados: Dictionary, e_vip: bool, offline: bool) -> void:
	var cor_jog := Color(str(dados.get("cor", "#ff4d6d")))
	var lbl_nome: Label = ator["lbl_nome"]
	lbl_nome.text = str(dados.get("nome", "Jogador"))
	var badge_vip: Control = ator["badge_vip"]
	badge_vip.visible = e_vip
	var st_tag: StyleBoxFlat = ator["st_tag"]
	st_tag.border_color = cor_jog
	var st_ponto: StyleBoxFlat = ator["st_ponto"]
	st_ponto.bg_color = cor_jog
	var root: Control = ator["root"]
	root.modulate.a = 0.48 if offline else 1.0
	ator["offline"] = offline


func definir_ativo(ativo: bool) -> void:
	for uid in _atores.keys():
		var sv: SubViewport = _atores[uid]["sv"]
		sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS if ativo else SubViewport.UPDATE_DISABLED


func _posicionar_atores() -> void:
	var w := size.x
	var h := size.y
	if w < 10.0 or h < 10.0:
		return

	# Ordenar por Y (quem está mais perto fica por cima)
	var lista: Array = _atores.values()
	lista.sort_custom(func(a, b): return float(a["y"]) < float(b["y"]))
	for i in lista.size():
		var a: Dictionary = lista[i]
		var root: Control = a["root"]
		var py := float(a["y"])
		var escala := lerpf(0.84, 1.08, clampf((py - LIM_Y_MIN) / (LIM_Y_MAX - LIM_Y_MIN), 0.0, 1.0))
		root.scale = Vector2.ONE * escala
		root.pivot_offset = Vector2(90.0, 185.0)
		root.position = Vector2(float(a["x"]) * w - 90.0, py * h - 185.0)
		_camada_atores.move_child(root, i)


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_tempo += delta
	if _fundo != null and _fundo.material != null:
		(_fundo.material as ShaderMaterial).set_shader_parameter("tempo", _tempo)

	var lista: Array = _atores.values()
	for a in lista:
		if bool(a["offline"]):
			continue
		var pausa := float(a["pausa"])
		var av: Avatar3D = a["avatar"]
		if pausa > 0.0:
			pausa -= delta
			a["pausa"] = pausa
			a["andando"] = false
			if pausa <= 0.0:
				a["tx"] = randf_range(LIM_X_MIN, LIM_X_MAX)
				a["ty"] = randf_range(LIM_Y_MIN, LIM_Y_MAX)
				a["vel"] = randf_range(0.065, 0.105)
		else:
			var ax := float(a["x"])
			var ay := float(a["y"])
			var vx := float(a["tx"]) - ax
			var vy := float(a["ty"]) - ay
			var dist := sqrt(vx * vx + vy * vy)
			if dist < 0.025:
				a["andando"] = false
				a["pausa"] = randf_range(1.6, 3.2)
				a["rot_alvo"] = randf_range(-0.22, 0.22)
				if randf() < 0.24:
					av.definir_animacao("acenar")
			else:
				vx /= dist
				vy /= dist
				var sep_x := 0.0
				var sep_y := 0.0
				for outro in lista:
					if outro == a:
						continue
					var dx := ax - float(outro["x"])
					var dy := (ay - float(outro["y"])) * 1.2
					var d := sqrt(dx * dx + dy * dy)
					if d > 0.001 and d < 0.16:
						var forca := (0.16 - d) / 0.16
						sep_x += (dx / d) * forca * 1.1
						sep_y += (dy / d) * forca * 0.85
				var mx := vx + sep_x
				var my := vy + sep_y
				var norm := maxf(0.001, sqrt(mx * mx + my * my))
				var vel := float(a["vel"])
				a["x"] = clampf(ax + (mx / norm) * vel * delta, LIM_X_MIN, LIM_X_MAX)
				a["y"] = clampf(ay + (my / norm) * (vel * 0.65) * delta, LIM_Y_MIN, LIM_Y_MAX)
				a["andando"] = true
				a["rot_alvo"] = clampf((mx / norm) * 0.55, -0.55, 0.55)

		var rot_atual := lerpf(float(a["rot_atual"]), float(a["rot_alvo"]), minf(1.0, delta * 5.0))
		a["rot_atual"] = rot_atual
		av.rotation.y = rot_atual

	_posicionar_atores()
