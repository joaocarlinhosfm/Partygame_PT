extends Control
## Menu Principal broadcast TV do Serão em Família (Godot 4).
## Fundo animado de estúdio, cartão Hero em destaque para a Roda da Sorte,
## grelha refinada dos restantes 8 jogos e navegação rato/D-pad TV.

const CENA_RODA := "res://scenes/jogo_roda.tscn"

const OUTROS_JOGOS: Array[Dictionary] = [
	{"id": "patrao_tuga", "icone": "🎩", "nome": "Patrão à Tuga", "desc": "Tabuleiro 3D estilo Monopoly", "cor": "#38bdf8"},
	{"id": "trivia_tuga", "icone": "📚", "nome": "Trívia à Portuguesa", "desc": "10 rondas rápidas · 50/50", "cor": "#a855f7"},
	{"id": "bomba_tuga", "icone": "💣", "nome": "Bomba à Tuga", "desc": "Batata quente com desafios", "cor": "#ef4444"},
	{"id": "leilao_maluco", "icone": "🔨", "nome": "Leilão Maluco", "desc": "Caixas mistério e pistas", "cor": "#f97316"},
	{"id": "resposta_tuga", "icone": "🎤", "nome": "Resposta à Tuga", "desc": "Duelos de comédia 1v1", "cor": "#ec4899"},
	{"id": "rabisco_maluco", "icone": "🎨", "nome": "Rabisco Maluco", "desc": "Desenha sem borracha", "cor": "#14b8a6"},
	{"id": "mentira_pegada", "icone": "🤥", "nome": "Mentira Pegada", "desc": "Bluff sobre factos reais", "cor": "#6366f1"},
	{"id": "quem_familia", "icone": "👀", "nome": "Quem da Família?", "desc": "Votação social sobre a sala", "cor": "#22c55e"}
]

@onready var cartao_hero: PanelContainer = $Margem/Coluna/CartaoHero
@onready var btn_jogar_roda: Button = $Margem/Coluna/CartaoHero/HBox/BtnJogarRoda
@onready var grelha: GridContainer = $Margem/Coluna/GrelhaOutros
@onready var lbl_aviso: Label = $Margem/Coluna/Rodape/LblAviso
@onready var btn_sair: Button = $Margem/Coluna/Rodape/BtnSair
@onready var badge_direto: PanelContainer = $Margem/Coluna/Cabecalho/BadgeDireto

var _bg_shader: ColorRect
var _tempo: float = 0.0
var _timer_aviso: float = 0.0


func _ready() -> void:
	_bg_shader = EstiloTV.criar_fundo_estudio(self)
	_estilizar_elementos()
	_montar_cartoes_outros()

	btn_jogar_roda.pressed.connect(_abrir_roda)
	btn_sair.pressed.connect(func(): get_tree().quit())

	btn_jogar_roda.grab_focus()


func _process(delta: float) -> void:
	_tempo += delta
	EstiloTV.atualizar_tempo_fundo(_bg_shader, _tempo)

	# Pulso discreto no selo EM DIRETO
	if badge_direto != null:
		var pulso := 0.86 + 0.14 * sin(_tempo * 4.2)
		badge_direto.modulate = Color(1.0, pulso, pulso, 1.0)

	if _timer_aviso > 0.0:
		_timer_aviso -= delta
		if _timer_aviso <= 0.0:
			lbl_aviso.text = "Usa as setas + OK do comando da TV (ou o rato) para navegar."


func _estilizar_elementos() -> void:
	# Selo vermelho EM DIRETO
	var st_dir := StyleBoxFlat.new()
	st_dir.bg_color = Color(0.86, 0.12, 0.22, 0.95)
	st_dir.border_color = Color(1.0, 0.72, 0.76)
	st_dir.set_border_width_all(2)
	st_dir.set_corner_radius_all(999)
	st_dir.content_margin_left = 18
	st_dir.content_margin_right = 18
	st_dir.content_margin_top = 8
	st_dir.content_margin_bottom = 8
	badge_direto.add_theme_stylebox_override("panel", st_dir)

	# Cartão Hero de gala para a Roda da Sorte
	var st_hero := EstiloTV.caixa_vidro(
		Color(0.98, 0.8, 0.18, 0.95),
		4,
		24,
		38,
		28,
		Color(0.08, 0.14, 0.28, 0.92)
	)
	st_hero.shadow_color = Color(0.98, 0.76, 0.12, 0.28)
	st_hero.shadow_size = 26
	cartao_hero.add_theme_stylebox_override("panel", st_hero)

	EstiloTV.estilizar_botao_ouro(btn_jogar_roda, 46, 20)
	EstiloTV.estilizar_botao_vidro(btn_sair, Color(0.45, 0.56, 0.78, 0.75), 32, 12)


func _montar_cartoes_outros() -> void:
	for f in grelha.get_children():
		f.queue_free()

	for jogo in OUTROS_JOGOS:
		var cor_dest := Color(str(jogo["cor"]))
		var btn := Button.new()
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.size_flags_vertical = Control.SIZE_EXPAND_FILL
		btn.custom_minimum_size = Vector2(0, 152)

		var st_norm := EstiloTV.caixa_vidro(
			Color(cor_dest.r, cor_dest.g, cor_dest.b, 0.45),
			2,
			16,
			18,
			14,
			Color(0.06, 0.1, 0.2, 0.78)
		)
		st_norm.border_width_left = 6
		st_norm.border_color = cor_dest

		var st_foc := EstiloTV.caixa_vidro(
			Color(0.98, 0.84, 0.24, 0.95),
			3,
			16,
			18,
			14,
			Color(0.11, 0.17, 0.32, 0.94)
		)
		st_foc.border_width_left = 6
		st_foc.shadow_color = Color(cor_dest.r, cor_dest.g, cor_dest.b, 0.28)

		btn.add_theme_stylebox_override("normal", st_norm)
		btn.add_theme_stylebox_override("hover", st_foc)
		btn.add_theme_stylebox_override("focus", st_foc)
		btn.add_theme_stylebox_override("pressed", st_foc)
		btn.add_theme_font_size_override("font_size", 21)
		btn.add_theme_color_override("font_color", Color(0.84, 0.89, 0.96))
		btn.add_theme_color_override("font_hover_color", Color.WHITE)
		btn.add_theme_color_override("font_focus_color", Color.WHITE)
		btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		btn.text = "%s  %s\n%s\nEM BREVE" % [str(jogo["icone"]), str(jogo["nome"]), str(jogo["desc"])]

		var nome_jogo := str(jogo["nome"])
		btn.pressed.connect(func():
			lbl_aviso.text = "⏳ \"%s\" chega nas próximas fases — carrega em JOGAR AGORA na Roda da Sorte!" % nome_jogo
			_timer_aviso = 3.8
		)
		grelha.add_child(btn)


func _abrir_roda() -> void:
	get_tree().change_scene_to_file(CENA_RODA)
