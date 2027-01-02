class_name EstiloTV
extends RefCounted
## Sistema de estilos broadcast de concurso de TV para o Godot 4.

static func criar_fundo_estudio(pai: Control) -> ColorRect:
	var bg := ColorRect.new()
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	bg.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var shader := load("res://shaders/estudio_fundo.gdshader") as Shader
	if shader != null:
		var mat := ShaderMaterial.new()
		mat.shader = shader
		bg.material = mat
	else:
		bg.color = Color(0.035, 0.055, 0.13)
	pai.add_child(bg)
	pai.move_child(bg, 0)
	return bg


static func atualizar_tempo_fundo(bg: ColorRect, tempo: float) -> void:
	if bg == null or bg.material == null:
		return
	var mat := bg.material as ShaderMaterial
	if mat != null:
		mat.set_shader_parameter("tempo", tempo)


static func caixa_vidro(borda: Color = Color(0.35, 0.52, 0.78, 0.5), espessura: int = 2, raio: int = 18, pad_h: int = 20, pad_v: int = 16, fundo: Color = Color(0.07, 0.11, 0.22, 0.82)) -> StyleBoxFlat:
	var st := StyleBoxFlat.new()
	st.bg_color = fundo
	st.border_color = borda
	st.set_border_width_all(espessura)
	st.set_corner_radius_all(raio)
	st.content_margin_left = float(pad_h)
	st.content_margin_right = float(pad_h)
	st.content_margin_top = float(pad_v)
	st.content_margin_bottom = float(pad_v)
	st.shadow_color = Color(0.0, 0.0, 0.0, 0.42)
	st.shadow_size = 14
	st.shadow_offset = Vector2(0, 6)
	return st


static func estilizar_botao_ouro(btn: Button, pad_h: int = 38, pad_v: int = 16) -> void:
	var norm := StyleBoxFlat.new()
	norm.bg_color = Color(0.95, 0.72, 0.08)
	norm.border_color = Color(1.0, 0.92, 0.55)
	norm.set_border_width_all(2)
	norm.border_width_bottom = 5
	norm.set_corner_radius_all(16)
	norm.content_margin_left = float(pad_h)
	norm.content_margin_right = float(pad_h)
	norm.content_margin_top = float(pad_v)
	norm.content_margin_bottom = float(pad_v)
	norm.shadow_color = Color(0.98, 0.76, 0.12, 0.35)
	norm.shadow_size = 14

	var foc := norm.duplicate() as StyleBoxFlat
	foc.bg_color = Color(1.0, 0.84, 0.24)
	foc.border_color = Color.WHITE
	foc.set_border_width_all(3)
	foc.border_width_bottom = 5
	foc.shadow_size = 20

	var press := norm.duplicate() as StyleBoxFlat
	press.bg_color = Color(0.86, 0.62, 0.05)
	press.border_width_bottom = 2

	btn.add_theme_stylebox_override("normal", norm)
	btn.add_theme_stylebox_override("hover", foc)
	btn.add_theme_stylebox_override("focus", foc)
	btn.add_theme_stylebox_override("pressed", press)
	btn.add_theme_color_override("font_color", Color(0.06, 0.08, 0.15))
	btn.add_theme_color_override("font_hover_color", Color(0.04, 0.06, 0.12))
	btn.add_theme_color_override("font_focus_color", Color(0.04, 0.06, 0.12))
	btn.add_theme_color_override("font_pressed_color", Color(0.04, 0.06, 0.12))


static func estilizar_botao_vidro(btn: Button, cor_borda: Color = Color(0.42, 0.56, 0.78, 0.7), pad_h: int = 28, pad_v: int = 14) -> void:
	var norm := caixa_vidro(cor_borda, 2, 14, pad_h, pad_v, Color(0.11, 0.16, 0.28, 0.88))
	var foc := caixa_vidro(Color(0.98, 0.82, 0.2), 3, 14, pad_h, pad_v, Color(0.16, 0.24, 0.42, 0.96))
	foc.shadow_color = Color(0.98, 0.82, 0.2, 0.28)
	var press := caixa_vidro(Color(0.98, 0.82, 0.2), 2, 14, pad_h, pad_v, Color(0.08, 0.12, 0.22, 0.95))

	btn.add_theme_stylebox_override("normal", norm)
	btn.add_theme_stylebox_override("hover", foc)
	btn.add_theme_stylebox_override("focus", foc)
	btn.add_theme_stylebox_override("pressed", press)
	btn.add_theme_color_override("font_color", Color(0.92, 0.96, 1.0))
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_focus_color", Color.WHITE)


static func estilizar_botao_rosa(btn: Button, pad_h: int = 28, pad_v: int = 12) -> void:
	# Botão primário exato da versão web (.btn-primario: #ff4d6d coral)
	var norm := StyleBoxFlat.new()
	norm.bg_color = Color(1.0, 0.302, 0.427)
	norm.set_border_width_all(0)
	norm.set_corner_radius_all(12)
	norm.content_margin_left = float(pad_h)
	norm.content_margin_right = float(pad_h)
	norm.content_margin_top = float(pad_v)
	norm.content_margin_bottom = float(pad_v)

	var foc := norm.duplicate() as StyleBoxFlat
	foc.bg_color = Color(0.95, 0.25, 0.38)
	foc.border_color = Color(0.98, 0.8, 0.08)
	foc.set_border_width_all(2)

	var dis := norm.duplicate() as StyleBoxFlat
	dis.bg_color = Color(1.0, 0.302, 0.427, 0.42)

	btn.add_theme_stylebox_override("normal", norm)
	btn.add_theme_stylebox_override("hover", foc)
	btn.add_theme_stylebox_override("focus", foc)
	btn.add_theme_stylebox_override("pressed", foc)
	btn.add_theme_stylebox_override("disabled", dis)
	btn.add_theme_color_override("font_color", Color.WHITE)
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_focus_color", Color.WHITE)
	btn.add_theme_color_override("font_pressed_color", Color.WHITE)
	btn.add_theme_color_override("font_disabled_color", Color(1.0, 1.0, 1.0, 0.72))


static func estilizar_botao_secundario(btn: Button, pad_h: int = 24, pad_v: int = 12) -> void:
	# Botão secundário exato da versão web (.btn-secundario: #1f2b4a)
	var norm := StyleBoxFlat.new()
	norm.bg_color = Color(0.122, 0.169, 0.29)
	norm.border_color = Color(1.0, 1.0, 1.0, 0.06)
	norm.set_border_width_all(1)
	norm.set_corner_radius_all(12)
	norm.content_margin_left = float(pad_h)
	norm.content_margin_right = float(pad_h)
	norm.content_margin_top = float(pad_v)
	norm.content_margin_bottom = float(pad_v)

	var foc := norm.duplicate() as StyleBoxFlat
	foc.bg_color = Color(0.157, 0.216, 0.365)
	foc.border_color = Color(0.98, 0.8, 0.08)
	foc.set_border_width_all(2)

	btn.add_theme_stylebox_override("normal", norm)
	btn.add_theme_stylebox_override("hover", foc)
	btn.add_theme_stylebox_override("focus", foc)
	btn.add_theme_stylebox_override("pressed", foc)
	btn.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_focus_color", Color.WHITE)


static func estilizar_botao_ghost(btn: Button, pad_h: int = 22, pad_v: int = 12) -> void:
	# Botão ghost exato da versão web (.btn-ghost)
	var norm := StyleBoxFlat.new()
	norm.bg_color = Color(0.0, 0.0, 0.0, 0.0)
	norm.border_color = Color(1.0, 1.0, 1.0, 0.14)
	norm.set_border_width_all(1)
	norm.set_corner_radius_all(12)
	norm.content_margin_left = float(pad_h)
	norm.content_margin_right = float(pad_h)
	norm.content_margin_top = float(pad_v)
	norm.content_margin_bottom = float(pad_v)

	var foc := norm.duplicate() as StyleBoxFlat
	foc.bg_color = Color(1.0, 1.0, 1.0, 0.08)
	foc.border_color = Color(1.0, 1.0, 1.0, 0.35)

	btn.add_theme_stylebox_override("normal", norm)
	btn.add_theme_stylebox_override("hover", foc)
	btn.add_theme_stylebox_override("focus", foc)
	btn.add_theme_stylebox_override("pressed", foc)
	btn.add_theme_color_override("font_color", Color(0.92, 0.95, 0.99))
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_focus_color", Color.WHITE)


static func criar_badge_pill(texto: String, cor_fundo: Color, cor_borda: Color, cor_texto: Color, font_size: int = 18) -> PanelContainer:
	var p := PanelContainer.new()
	var st := StyleBoxFlat.new()
	st.bg_color = cor_fundo
	st.border_color = cor_borda
	st.set_border_width_all(2)
	st.set_corner_radius_all(999)
	st.content_margin_left = 14
	st.content_margin_right = 14
	st.content_margin_top = 5
	st.content_margin_bottom = 5
	p.add_theme_stylebox_override("panel", st)

	var lbl := Label.new()
	lbl.text = texto
	lbl.add_theme_font_size_override("font_size", font_size)
	lbl.add_theme_color_override("font_color", cor_texto)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	p.add_child(lbl)
	return p
