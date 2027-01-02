class_name PodioWebUI
extends VBoxContainer
## Tela Final de Resultados / Pódio recriada fielmente a partir da versão web (.tela-podio).
## 3 degraus alinhados pela base com avatares 3D a festejar + glow radial na cor do jogador,
## 3 cartões de prémios especiais e botões coral/navy/ghost com animação de contagem.

signal repetir_pressionado
signal trocar_pressionado
signal encerrar_pressionado

var _colunas_podio: HBoxContainer
var _grelha_premios: HBoxContainer
var _btn_repetir: Button
var _btn_trocar: Button
var _btn_encerrar: Button
var _subviewports: Array[SubViewport] = []


func _ready() -> void:
	alignment = BoxContainer.ALIGNMENT_CENTER
	add_theme_constant_override("separation", 24)
	size_flags_horizontal = Control.SIZE_EXPAND_FILL
	size_flags_vertical = Control.SIZE_EXPAND_FILL

	var titulo := Label.new()
	titulo.text = "Pódio"
	titulo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	titulo.add_theme_font_size_override("font_size", 42)
	titulo.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	add_child(titulo)

	# 3 degraus alinhados pela base (2.º | 1.º | 3.º)
	var centro_podio := CenterContainer.new()
	_colunas_podio = HBoxContainer.new()
	_colunas_podio.alignment = BoxContainer.ALIGNMENT_CENTER
	_colunas_podio.add_theme_constant_override("separation", 18)
	_colunas_podio.custom_minimum_size = Vector2(980, 0)
	centro_podio.add_child(_colunas_podio)
	add_child(centro_podio)

	# Grelha de 3 prémios especiais
	var centro_premios := CenterContainer.new()
	_grelha_premios = HBoxContainer.new()
	_grelha_premios.alignment = BoxContainer.ALIGNMENT_CENTER
	_grelha_premios.add_theme_constant_override("separation", 14)
	_grelha_premios.custom_minimum_size = Vector2(980, 0)
	centro_premios.add_child(_grelha_premios)
	add_child(centro_premios)

	# Botões de ação (.podio-acoes)
	var row_btns := HBoxContainer.new()
	row_btns.alignment = BoxContainer.ALIGNMENT_CENTER
	row_btns.add_theme_constant_override("separation", 14)

	_btn_repetir = Button.new()
	_btn_repetir.text = "Jogar novamente"
	_btn_repetir.add_theme_font_size_override("font_size", 20)
	EstiloTV.estilizar_botao_rosa(_btn_repetir, 34, 15)
	_btn_repetir.pressed.connect(func(): repetir_pressionado.emit())

	_btn_trocar = Button.new()
	_btn_trocar.text = "Trocar de jogo"
	_btn_trocar.add_theme_font_size_override("font_size", 20)
	EstiloTV.estilizar_botao_secundario(_btn_trocar, 30, 15)
	_btn_trocar.pressed.connect(func(): trocar_pressionado.emit())

	_btn_encerrar = Button.new()
	_btn_encerrar.text = "Encerrar sala"
	_btn_encerrar.add_theme_font_size_override("font_size", 18)
	EstiloTV.estilizar_botao_ghost(_btn_encerrar, 26, 15)
	_btn_encerrar.pressed.connect(func(): encerrar_pressionado.emit())

	row_btns.add_child(_btn_repetir)
	row_btns.add_child(_btn_trocar)
	row_btns.add_child(_btn_encerrar)
	add_child(row_btns)


func limpar() -> void:
	_subviewports.clear()
	if _colunas_podio != null:
		for f in _colunas_podio.get_children():
			f.queue_free()
	if _grelha_premios != null:
		for f in _grelha_premios.get_children():
			f.queue_free()


func definir_ativo(ativo: bool) -> void:
	for sv in _subviewports:
		if is_instance_valid(sv):
			sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS if ativo else SubViewport.UPDATE_DISABLED


func preencher(ordenados: Array, stats_sessao: Dictionary) -> void:
	limpar()

	# Ordem visual exata da versão web: 2.º esquerda, 1.º centro, 3.º direita
	var slots: Array[Dictionary] = [
		{"pos": 2, "idx": 1, "med": "🥈", "altura": 304.0, "fundo": Color(0.086, 0.122, 0.22), "tam_av": 150},
		{"pos": 1, "idx": 0, "med": "🥇", "altura": 356.0, "fundo": Color(0.122, 0.169, 0.29), "tam_av": 178},
		{"pos": 3, "idx": 2, "med": "🥉", "altura": 284.0, "fundo": Color(0.086, 0.122, 0.22), "tam_av": 140}
	]

	for sp in slots:
		var idx := int(sp["idx"])
		if idx >= ordenados.size():
			var vazio := Control.new()
			vazio.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			_colunas_podio.add_child(vazio)
			continue
		var jog: Dictionary = ordenados[idx]
		var degrau := _criar_degrau(jog, int(sp["pos"]), str(sp["med"]), float(sp["altura"]), sp["fundo"], int(sp["tam_av"]))
		_colunas_podio.add_child(degrau)

	# 3 prémios especiais da Roda da Sorte (idênticos a jogo-roda-sorte.js)
	if not ordenados.is_empty():
		var rei := _melhor_por(ordenados, stats_sessao, "paineisResolvidos")
		var vogais := _melhor_por(ordenados, stats_sessao, "vogaisCompradas")
		var banca := _melhor_por(ordenados, stats_sessao, "bancarrotas")
		var n_rei := int(stats_sessao.get(str(rei.get("uid", "")), {}).get("paineisResolvidos", 0))
		var n_vog := int(stats_sessao.get(str(vogais.get("uid", "")), {}).get("vogaisCompradas", 0))
		var n_ban := int(stats_sessao.get(str(banca.get("uid", "")), {}).get("bancarrotas", 0))

		var premios: Array[Dictionary] = [
			{"titulo": "🏆 Rei do Painel", "jog": rei, "detalhe": "Resolveu %d %s" % [n_rei, "painel" if n_rei == 1 else "painéis"]},
			{"titulo": "🔤 Mestre das Vogais", "jog": vogais, "detalhe": "Comprou %d %s" % [n_vog, "vogal" if n_vog == 1 else "vogais"]},
			{"titulo": "💀 Íman da Bancarrota", "jog": banca, "detalhe": "Caiu na bancarrota %d %s" % [n_ban, "vez" if n_ban == 1 else "vezes"]}
		]
		for p in premios:
			_grelha_premios.add_child(_criar_cartao_premio(p["titulo"], p["jog"], p["detalhe"]))

	_btn_repetir.grab_focus()


func _melhor_por(ordenados: Array, stats: Dictionary, chave: String) -> Dictionary:
	var melhor: Dictionary = ordenados[0]
	var max_v := -1
	for j in ordenados:
		var uid := str(j.get("uid", ""))
		var v := int(stats.get(uid, {}).get(chave, 0))
		if v > max_v:
			max_v = v
			melhor = j
	return melhor


func _criar_degrau(jog: Dictionary, pos: int, med: String, altura: float, fundo: Color, tam_av: int) -> PanelContainer:
	var cor_jog := Color(str(jog.get("cor", "#ff4d6d")))
	var card := PanelContainer.new()
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.size_flags_vertical = Control.SIZE_SHRINK_END
	card.custom_minimum_size = Vector2(308, altura)

	var st := StyleBoxFlat.new()
	st.bg_color = fundo
	st.set_corner_radius_all(20)
	st.border_color = Color(1.0, 1.0, 1.0, 0.06)
	st.set_border_width_all(1)
	st.content_margin_left = 18.0
	st.content_margin_right = 18.0
	st.content_margin_top = 18.0
	st.content_margin_bottom = 22.0
	st.shadow_color = Color(0.016, 0.031, 0.078, 0.28)
	st.shadow_size = 18
	st.shadow_offset = Vector2(0, 8)
	card.add_theme_stylebox_override("panel", st)

	var col := VBoxContainer.new()
	col.alignment = BoxContainer.ALIGNMENT_CENTER
	col.add_theme_constant_override("separation", 6)

	# Palco circular com glow radial na cor do jogador + avatar 3D a festejar
	var wrap_av := CenterContainer.new()
	var holder := Control.new()
	holder.custom_minimum_size = Vector2(tam_av, tam_av)

	var glow := TextureRect.new()
	glow.set_anchors_preset(Control.PRESET_FULL_RECT)
	glow.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	var gtex := GradientTexture2D.new()
	gtex.fill = GradientTexture2D.FILL_RADIAL
	gtex.fill_from = Vector2(0.5, 0.56)
	gtex.fill_to = Vector2(0.5, 0.02)
	var grad := Gradient.new()
	grad.colors = PackedColorArray([Color(cor_jog.r, cor_jog.g, cor_jog.b, 0.36), Color(cor_jog.r, cor_jog.g, cor_jog.b, 0.0)])
	gtex.gradient = grad
	glow.texture = gtex
	holder.add_child(glow)

	var svc := SubViewportContainer.new()
	svc.stretch = true
	svc.set_anchors_preset(Control.PRESET_FULL_RECT)
	var sv := SubViewport.new()
	sv.own_world_3d = true
	sv.transparent_bg = true
	sv.msaa_3d = Viewport.MSAA_2X
	sv.size = Vector2i(220, 220)
	sv.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_subviewports.append(sv)

	var wenv := WorldEnvironment.new()
	var env := Environment.new()
	EstudioIBL.configurar_ambiente(env, 0.36)
	wenv.environment = env
	sv.add_child(wenv)

	var key := DirectionalLight3D.new()
	key.position = Vector3(4.0, 6.0, 6.0)
	key.look_at_from_position(key.position, Vector3(0.0, 0.9, 0.0), Vector3.UP)
	key.light_energy = 1.75
	sv.add_child(key)

	var cam := Camera3D.new()
	cam.fov = 34.0
	cam.position = Vector3(0.0, 1.36, 4.0)
	cam.look_at_from_position(cam.position, Vector3(0.0, 0.98, 0.0), Vector3.UP)
	sv.add_child(cam)

	var av := Avatar3D.new()
	sv.add_child(av)
	av.configurar(jog, false, pos == 1)
	av.definir_animacao("festa" if pos == 1 else "acenar")

	svc.add_child(sv)
	holder.add_child(svc)
	wrap_av.add_child(holder)
	col.add_child(wrap_av)

	var lbl_pos := Label.new()
	lbl_pos.text = "%s %d.º lugar" % [med, pos]
	lbl_pos.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_pos.add_theme_font_size_override("font_size", 15)
	lbl_pos.add_theme_color_override("font_color", Color(0.796, 0.835, 0.882))
	col.add_child(lbl_pos)

	var lbl_nome := Label.new()
	lbl_nome.text = str(jog.get("nome", "Jogador"))
	lbl_nome.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_nome.add_theme_font_size_override("font_size", 26)
	lbl_nome.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	col.add_child(lbl_nome)

	var pts := int(jog.get("pontos", 0))
	var lbl_pts := Label.new()
	lbl_pts.text = "%d pts" % pts
	lbl_pts.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_pts.add_theme_font_size_override("font_size", 30)
	lbl_pts.add_theme_color_override("font_color", Color(0.98, 0.8, 0.08))
	col.add_child(lbl_pts)

	card.add_child(col)
	return card


func _criar_cartao_premio(titulo: String, jog: Dictionary, detalhe: String) -> PanelContainer:
	var card := PanelContainer.new()
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var st := StyleBoxFlat.new()
	st.bg_color = Color(0.086, 0.122, 0.22)
	st.set_corner_radius_all(14)
	st.border_color = Color(1.0, 1.0, 1.0, 0.06)
	st.set_border_width_all(1)
	st.content_margin_left = 20.0
	st.content_margin_right = 20.0
	st.content_margin_top = 16.0
	st.content_margin_bottom = 16.0
	card.add_theme_stylebox_override("panel", st)

	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 5)

	var lbl_t := Label.new()
	lbl_t.text = titulo
	lbl_t.add_theme_font_size_override("font_size", 14)
	lbl_t.add_theme_color_override("font_color", Color(0.98, 0.8, 0.08))
	col.add_child(lbl_t)

	var row_v := HBoxContainer.new()
	row_v.add_theme_constant_override("separation", 8)
	var lbl_av := Label.new()
	lbl_av.text = str(jog.get("avatar", "😀"))
	lbl_av.add_theme_font_size_override("font_size", 22)
	var lbl_n := Label.new()
	lbl_n.text = str(jog.get("nome", "—"))
	lbl_n.add_theme_font_size_override("font_size", 20)
	lbl_n.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	row_v.add_child(lbl_av)
	row_v.add_child(lbl_n)
	col.add_child(row_v)

	var lbl_d := Label.new()
	lbl_d.text = detalhe
	lbl_d.add_theme_font_size_override("font_size", 14)
	lbl_d.add_theme_color_override("font_color", Color(0.58, 0.64, 0.72))
	col.add_child(lbl_d)

	card.add_child(col)
	return card
