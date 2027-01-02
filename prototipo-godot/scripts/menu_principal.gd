extends Control
## Menu Principal do protótipo Godot 4 — Serão em Família (TV).
## Navegável com rato ou comando Android TV (D-pad / OK / Voltar).

const CENA_RODA := "res://scenes/jogo_roda.tscn"

const JOGOS: Array[Dictionary] = [
	{"id": "roda_sorte", "icone": "🎡", "nome": "Roda da Sorte", "desc": "5 rondas · 2 Painéis Relâmpago · Roda 3D", "disponivel": true, "cor": "#facc15"},
	{"id": "patrao_tuga", "icone": "🎩", "nome": "Patrão à Tuga", "desc": "Tabuleiro 3D estilo Monopoly", "disponivel": false, "cor": "#38bdf8"},
	{"id": "trivia_tuga", "icone": "📚", "nome": "Trívia à Portuguesa", "desc": "10 rondas rápidas · 50/50", "disponivel": false, "cor": "#a855f7"},
	{"id": "bomba_tuga", "icone": "💣", "nome": "Bomba à Tuga", "desc": "Batata quente com desafios rápidos", "disponivel": false, "cor": "#ef4444"},
	{"id": "leilao_maluco", "icone": "🔨", "nome": "Leilão Maluco", "desc": "Caixas mistério e pistas secretas", "disponivel": false, "cor": "#f97316"},
	{"id": "resposta_tuga", "icone": "🎤", "nome": "Resposta à Tuga", "desc": "Duelos de comédia 1v1", "disponivel": false, "cor": "#ec4899"},
	{"id": "rabisco_maluco", "icone": "🎨", "nome": "Rabisco Maluco", "desc": "Desenha sem borracha e adivinha", "disponivel": false, "cor": "#14b8a6"},
	{"id": "mentira_pegada", "icone": "🤥", "nome": "Mentira Pegada", "desc": "Bluff sobre factos reais", "disponivel": false, "cor": "#6366f1"},
	{"id": "quem_familia", "icone": "👀", "nome": "Quem da Família?", "desc": "Votação social sobre a sala", "disponivel": false, "cor": "#22c55e"}
]

@onready var grelha: GridContainer = $Margem/Coluna/GrelhaJogos
@onready var lbl_aviso: Label = $Margem/Coluna/LblAviso
@onready var btn_jogar_roda: Button = $Margem/Coluna/Rodape/BtnJogarRoda
@onready var btn_sair: Button = $Margem/Coluna/Rodape/BtnSair

var _timer_aviso: float = 0.0


func _ready() -> void:
	_estilizar_botoes_rodape()
	_montar_cartoes()

	btn_jogar_roda.pressed.connect(_abrir_roda)
	btn_sair.pressed.connect(func(): get_tree().quit())

	btn_jogar_roda.grab_focus()


func _process(delta: float) -> void:
	if _timer_aviso > 0.0:
		_timer_aviso -= delta
		if _timer_aviso <= 0.0:
			lbl_aviso.text = "Usa o comando (setas + OK) ou o rato para escolher o jogo."


func _estilizar_botoes_rodape() -> void:
	var st_pri := StyleBoxFlat.new()
	st_pri.bg_color = Color(0.95, 0.72, 0.1)
	st_pri.set_corner_radius_all(14)
	st_pri.content_margin_left = 34
	st_pri.content_margin_right = 34
	st_pri.content_margin_top = 14
	st_pri.content_margin_bottom = 14
	btn_jogar_roda.add_theme_stylebox_override("normal", st_pri)

	var st_pri_foc := st_pri.duplicate() as StyleBoxFlat
	st_pri_foc.bg_color = Color(1.0, 0.84, 0.25)
	st_pri_foc.border_color = Color.WHITE
	st_pri_foc.set_border_width_all(3)
	btn_jogar_roda.add_theme_stylebox_override("focus", st_pri_foc)
	btn_jogar_roda.add_theme_stylebox_override("hover", st_pri_foc)
	btn_jogar_roda.add_theme_color_override("font_color", Color(0.06, 0.08, 0.14))
	btn_jogar_roda.add_theme_color_override("font_hover_color", Color(0.06, 0.08, 0.14))
	btn_jogar_roda.add_theme_color_override("font_focus_color", Color(0.06, 0.08, 0.14))

	var st_sec := StyleBoxFlat.new()
	st_sec.bg_color = Color(0.14, 0.18, 0.28)
	st_sec.border_color = Color(0.32, 0.4, 0.56)
	st_sec.set_border_width_all(2)
	st_sec.set_corner_radius_all(14)
	st_sec.content_margin_left = 28
	st_sec.content_margin_right = 28
	st_sec.content_margin_top = 14
	st_sec.content_margin_bottom = 14
	btn_sair.add_theme_stylebox_override("normal", st_sec)

	var st_sec_foc := st_sec.duplicate() as StyleBoxFlat
	st_sec_foc.border_color = Color(0.98, 0.8, 0.18)
	st_sec_foc.set_border_width_all(3)
	btn_sair.add_theme_stylebox_override("focus", st_sec_foc)
	btn_sair.add_theme_stylebox_override("hover", st_sec_foc)


func _montar_cartoes() -> void:
	for f in grelha.get_children():
		f.queue_free()

	for i in JOGOS.size():
		var jogo: Dictionary = JOGOS[i]
		var disponivel := bool(jogo["disponivel"])
		var cor_dest := Color(str(jogo["cor"]))

		var btn := Button.new()
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.size_flags_vertical = Control.SIZE_EXPAND_FILL
		btn.custom_minimum_size = Vector2(0, 175)
		btn.clip_text = false

		var st_norm := StyleBoxFlat.new()
		st_norm.bg_color = Color(0.09, 0.14, 0.26, 0.96) if disponivel else Color(0.07, 0.1, 0.18, 0.72)
		st_norm.border_color = cor_dest if disponivel else Color(0.22, 0.28, 0.42, 0.65)
		st_norm.set_border_width_all(3 if disponivel else 2)
		st_norm.set_corner_radius_all(18)
		st_norm.content_margin_left = 20
		st_norm.content_margin_right = 20
		st_norm.content_margin_top = 16
		st_norm.content_margin_bottom = 16
		btn.add_theme_stylebox_override("normal", st_norm)

		var st_foc := st_norm.duplicate() as StyleBoxFlat
		st_foc.border_color = Color(0.98, 0.82, 0.2) if disponivel else Color(0.55, 0.65, 0.8)
		st_foc.set_border_width_all(4)
		st_foc.bg_color = Color(0.13, 0.2, 0.36, 0.98) if disponivel else Color(0.1, 0.14, 0.24, 0.88)
		btn.add_theme_stylebox_override("focus", st_foc)
		btn.add_theme_stylebox_override("hover", st_foc)
		btn.add_theme_stylebox_override("pressed", st_foc)

		var selo := "● DISPONÍVEL" if disponivel else "Em breve"
		btn.text = "%s  %s\n%s\n%s" % [str(jogo["icone"]), str(jogo["nome"]), str(jogo["desc"]), selo]
		btn.add_theme_font_size_override("font_size", 24)
		btn.add_theme_color_override("font_color", Color.WHITE if disponivel else Color(0.68, 0.74, 0.84))
		btn.add_theme_color_override("font_hover_color", Color.WHITE)
		btn.add_theme_color_override("font_focus_color", Color.WHITE)

		if disponivel:
			btn.pressed.connect(_abrir_roda)
		else:
			var nome_jogo := str(jogo["nome"])
			btn.pressed.connect(func(): _mostrar_aviso("⏳ \"%s\" ainda não foi portado para Godot — testa a Roda da Sorte!" % nome_jogo))

		grelha.add_child(btn)


func _mostrar_aviso(texto: String) -> void:
	lbl_aviso.text = texto
	_timer_aviso = 3.5


func _abrir_roda() -> void:
	get_tree().change_scene_to_file(CENA_RODA)
