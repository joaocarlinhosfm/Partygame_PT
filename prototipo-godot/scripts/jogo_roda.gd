extends Control
## Cena completa da Roda da Sorte em Godot 4 (Fase 2):
## - LOBBY -> RONDA (5 rondas, 2 Painéis Relâmpago nas rondas 4 e 5) -> TABELA (a meio, após R2) -> PODIO
## - Compatível com a PWA mobile (jogar.html) via FirebaseClient (fila FIFO)
## - Roda 3D (SubViewport) + Painel de letras com reveal em 2 fases

const TOTAL_RONDAS := 5
const RONDA_MEIO := 2 # Math.floor(5 / 2)

# Ecrãs
@onready var ecra_lobby: Control = $EcraLobby
@onready var ecra_ronda: Control = $EcraRonda
@onready var ecra_tabela: Control = $EcraTabela

# Lobby
@onready var lbl_estado_fb: Label = $EcraLobby/Margem/Coluna/Topo/LblEstado
@onready var lbl_codigo: Label = $EcraLobby/Margem/Coluna/Topo/CaixaCodigo/LblCodigo
@onready var lbl_url: Label = $EcraLobby/Margem/Coluna/LblUrl
@onready var lista_lobby: VBoxContainer = $EcraLobby/Margem/Coluna/PainelJogadores/Scroll/ListaLobby
@onready var lbl_lobby_titulo: Label = $EcraLobby/Margem/Coluna/PainelJogadores/LblTitulo
@onready var btn_iniciar: Button = $EcraLobby/Margem/Coluna/Botoes/BtnIniciar
@onready var btn_encerrar_lobby: Button = $EcraLobby/Margem/Coluna/Botoes/BtnEncerrar
@onready var btn_menu_lobby: Button = $EcraLobby/Margem/Coluna/Botoes/BtnMenuLobby

# Ronda
@onready var lbl_ronda_info: Label = $EcraRonda/Margem/Coluna/Topo/LblRondaInfo
@onready var lbl_tema: Label = $EcraRonda/Margem/Coluna/Topo/LblTema
@onready var lbl_aviso: Label = $EcraRonda/Margem/Coluna/LblAviso
@onready var painel_letras: VBoxContainer = $EcraRonda/Margem/Coluna/LadoPainel/MolduraPainel/PainelLetras
@onready var lbl_usadas: Label = $EcraRonda/Margem/Coluna/LadoPainel/LblUsadas
@onready var overlay_roda: Control = $EcraRonda/OverlayRoda
@onready var lbl_roda_topo: Label = $EcraRonda/OverlayRoda/LblRodaTopo
@onready var banner_premio: PanelContainer = $EcraRonda/OverlayRoda/BannerPremio
@onready var lbl_premio: Label = $EcraRonda/OverlayRoda/BannerPremio/LblPremio
@onready var roda_3d: Roda3D = $EcraRonda/OverlayRoda/SubViewportContainer/SubViewport/Roda3D
@onready var barra_jogadores: HBoxContainer = $EcraRonda/Margem/Coluna/BarraJogadores

# Tabela / Pódio
@onready var lbl_tabela_titulo: Label = $EcraTabela/Margem/Coluna/LblTitulo
@onready var lbl_tabela_sub: Label = $EcraTabela/Margem/Coluna/LblSub
@onready var lista_tabela: VBoxContainer = $EcraTabela/Margem/Coluna/Scroll/ListaTabela
@onready var btn_continuar_tabela: Button = $EcraTabela/Margem/Coluna/Botoes/BtnContinuar
@onready var btn_encerrar_tabela: Button = $EcraTabela/Margem/Coluna/Botoes/BtnEncerrar
@onready var btn_menu_tabela: Button = $EcraTabela/Margem/Coluna/Botoes/BtnMenuTabela

# Estado da partida
var _paineis: Array = []
var _paineis_usados: Array[String] = []
var _temas_usados: Array[String] = []
var _jogadores: Dictionary = {}
var _ordem: Array = []
var _vip_uid: String = ""
var _ultimos_seqs: Dictionary = {}

var _estado_meta: String = "LOBBY"
var _ronda_num: int = 0
var _versao: int = 1
var _painel_atual: Dictionary = {}
var _matriz: Array = []
var _e_relampago: bool = false
var _indice_turno: int = 0
var _saldos_ronda: Dictionary = {}
var _escudos: Dictionary = {}
var _letras_usadas: Array[String] = []
var _fatia_atual: Dictionary = {}
var _fase: String = ""
var _relampago_responder_uid: String = ""
var _bloqueados_relampago: Dictionary = {}
var _aviso_atual: String = ""
var _a_animar: bool = false
var _uid_giro_pendente: String = ""
var _celulas_nodes: Dictionary = {} # "r_c" -> {panel, label, mat_style}
var _geracao_ronda: int = 0
var _confetes: CPUParticles2D
var _bg_shader: ColorRect
var _tempo_bg: float = 0.0
var _palco_lobby_3d: PalcoAvatares3D
var _palco_podio_3d: PalcoAvatares3D
var _wrap_podio_3d: SubViewportContainer
var _sv_lobby_3d: SubViewport
var _sv_podio_3d: SubViewport
var _chave_lobby_ui: String = ""
var _chave_barra_ui: String = ""
var _moldura_leds: MolduraLedsTV
var _fundo_web: ColorRect
var _praca_lobby: PracaLobby3D
var _qr_ui: QRCodeUI
var _lbl_cod_web: Label
var _lbl_cont_web: Label
var _lbl_aviso_web: Label
var _btn_comecar_web: Button
var _podio_web: PodioWebUI
var _stats_sessao: Dictionary = {}
@onready var _sv_roda_3d: SubViewport = $EcraRonda/OverlayRoda/SubViewportContainer/SubViewport


func _ready() -> void:
	_paineis = RodaDados.carregar_paineis()
	_bg_shader = EstiloTV.criar_fundo_estudio(self)
	var fundo_antigo := $FundoGlobal as ColorRect
	if fundo_antigo != null:
		fundo_antigo.visible = false
	_estilizar_interface_tv()
	_montar_palcos_avatares_3d()
	_criar_confetes()

	FirebaseClient.autenticado.connect(_ao_autenticar)
	FirebaseClient.sala_criada.connect(_ao_criar_sala)
	FirebaseClient.sala_atualizada.connect(_ao_atualizar_sala)
	FirebaseClient.sala_encerrada.connect(_ao_encerrar_sala)
	FirebaseClient.erro_rede.connect(_ao_erro)

	roda_3d.giro_concluido.connect(_ao_giro_concluido)

	btn_iniciar.pressed.connect(_iniciar_partida)
	btn_encerrar_lobby.pressed.connect(func(): FirebaseClient.encerrar_sala())
	btn_menu_lobby.pressed.connect(_voltar_ao_menu)
	btn_continuar_tabela.pressed.connect(_on_continuar_tabela)
	btn_encerrar_tabela.pressed.connect(func(): FirebaseClient.encerrar_sala())
	btn_menu_tabela.pressed.connect(_voltar_ao_menu)

	btn_iniciar.disabled = true
	_mostrar_ecra("LOBBY")
	FirebaseClient.entrar_anonimo()


func _process(delta: float) -> void:
	_tempo_bg += delta
	EstiloTV.atualizar_tempo_fundo(_bg_shader, _tempo_bg)


func _voltar_ao_menu() -> void:
	_geracao_ronda += 1
	FirebaseClient.encerrar_sala()
	get_tree().change_scene_to_file("res://scenes/menu_principal.tscn")


func _estilizar_interface_tv() -> void:
	# Moldura dourada luminosa do painel de letras (estilo concurso de TV)
	var moldura := $EcraRonda/Margem/Coluna/LadoPainel/MolduraPainel as PanelContainer
	if moldura != null:
		var st_m := EstiloTV.caixa_vidro(
			Color(0.98, 0.82, 0.2, 0.95),
			5,
			22,
			24,
			18,
			Color(0.04, 0.12, 0.22, 0.94)
		)
		st_m.shadow_color = Color(0.98, 0.78, 0.14, 0.24)
		st_m.shadow_size = 24
		moldura.add_theme_stylebox_override("panel", st_m)
		_moldura_leds = MolduraLedsTV.new()
		moldura.add_child(_moldura_leds)

	# Banner central do prémio quando a roda para
	if banner_premio != null:
		var st_b := EstiloTV.caixa_vidro(
			Color(1.0, 0.88, 0.28, 1.0),
			4,
			24,
			36,
			16,
			Color(0.08, 0.11, 0.22, 0.96)
		)
		st_b.shadow_color = Color(0.98, 0.78, 0.14, 0.45)
		st_b.shadow_size = 28
		banner_premio.add_theme_stylebox_override("panel", st_b)

	# Moldura dourada do código da sala no Lobby
	var caixa_cod := $EcraLobby/Margem/Coluna/Topo/CaixaCodigo as PanelContainer
	if caixa_cod != null:
		var st_c := EstiloTV.caixa_vidro(
			Color(0.98, 0.82, 0.2, 0.95),
			4,
			18,
			34,
			12,
			Color(0.08, 0.13, 0.26, 0.95)
		)
		st_c.shadow_color = Color(0.98, 0.78, 0.14, 0.28)
		st_c.shadow_size = 20
		caixa_cod.add_theme_stylebox_override("panel", st_c)

	# Botões broadcast TV (dourados nos CTAs principais, vidro nos secundários)
	EstiloTV.estilizar_botao_ouro(btn_iniciar, 36, 14)
	btn_iniciar.text = "▶  INICIAR (5 RONDAS)"
	btn_iniciar.clip_text = false
	btn_iniciar.custom_minimum_size = Vector2(460, 0)
	btn_iniciar.update_minimum_size()
	EstiloTV.estilizar_botao_vidro(btn_encerrar_lobby, Color(0.88, 0.34, 0.38, 0.72), 26, 14)
	EstiloTV.estilizar_botao_vidro(btn_menu_lobby, Color(0.42, 0.56, 0.78, 0.72), 26, 14)
	EstiloTV.estilizar_botao_ouro(btn_continuar_tabela, 36, 14)
	EstiloTV.estilizar_botao_vidro(btn_encerrar_tabela, Color(0.88, 0.34, 0.38, 0.72), 26, 14)
	EstiloTV.estilizar_botao_vidro(btn_menu_tabela, Color(0.42, 0.56, 0.78, 0.72), 26, 14)


func _montar_palcos_avatares_3d() -> void:
	# Fundo sólido #0d1326 idêntico à versão web para LOBBY e PODIO
	_fundo_web = ColorRect.new()
	_fundo_web.set_anchors_preset(Control.PRESET_FULL_RECT)
	_fundo_web.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_fundo_web.color = Color(0.051, 0.075, 0.149, 1.0)
	_fundo_web.visible = false
	add_child(_fundo_web)
	move_child(_fundo_web, 1)

	_montar_lobby_web()
	_montar_podio_web()


func _montar_lobby_web() -> void:
	var antigo := $EcraLobby/Margem as Control
	if antigo != null:
		antigo.visible = false

	var margem := MarginContainer.new()
	margem.set_anchors_preset(Control.PRESET_FULL_RECT)
	margem.add_theme_constant_override("margin_left", 36)
	margem.add_theme_constant_override("margin_top", 28)
	margem.add_theme_constant_override("margin_right", 36)
	margem.add_theme_constant_override("margin_bottom", 28)
	ecra_lobby.add_child(margem)

	var layout := HBoxContainer.new()
	layout.add_theme_constant_override("separation", 24)
	margem.add_child(layout)

	# --- Coluna esquerda: Cartão QR (.cartao-qr) ---
	var card_qr := PanelContainer.new()
	card_qr.custom_minimum_size = Vector2(280, 0)
	card_qr.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var st_qr_card := StyleBoxFlat.new()
	st_qr_card.bg_color = Color(0.086, 0.122, 0.22)
	st_qr_card.border_color = Color(1.0, 1.0, 1.0, 0.08)
	st_qr_card.set_border_width_all(1)
	st_qr_card.set_corner_radius_all(20)
	st_qr_card.content_margin_left = 24.0
	st_qr_card.content_margin_right = 24.0
	st_qr_card.content_margin_top = 24.0
	st_qr_card.content_margin_bottom = 24.0
	st_qr_card.shadow_color = Color(0.016, 0.031, 0.078, 0.24)
	st_qr_card.shadow_size = 18
	card_qr.add_theme_stylebox_override("panel", st_qr_card)

	var qr_col := VBoxContainer.new()
	qr_col.alignment = BoxContainer.ALIGNMENT_CENTER
	qr_col.add_theme_constant_override("separation", 16)

	var lbl_jogo := Label.new()
	lbl_jogo.text = "Roda da Sorte"
	lbl_jogo.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_jogo.add_theme_font_size_override("font_size", 24)
	lbl_jogo.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	qr_col.add_child(lbl_jogo)

	var qr_wrap_c := CenterContainer.new()
	var qr_frame := PanelContainer.new()
	qr_frame.custom_minimum_size = Vector2(204, 204)
	var st_wf := StyleBoxFlat.new()
	st_wf.bg_color = Color.WHITE
	st_wf.set_corner_radius_all(12)
	st_wf.content_margin_left = 10.0
	st_wf.content_margin_right = 10.0
	st_wf.content_margin_top = 10.0
	st_wf.content_margin_bottom = 10.0
	qr_frame.add_theme_stylebox_override("panel", st_wf)
	_qr_ui = QRCodeUI.new()
	_qr_ui.custom_minimum_size = Vector2(184, 184)
	_qr_ui.definir_texto("https://joaocarlinhosfm.github.io/Partygame_PT/jogar.html")
	qr_frame.add_child(_qr_ui)
	qr_wrap_c.add_child(qr_frame)
	qr_col.add_child(qr_wrap_c)

	_lbl_cod_web = Label.new()
	_lbl_cod_web.text = "----"
	_lbl_cod_web.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lbl_cod_web.add_theme_font_size_override("font_size", 26)
	_lbl_cod_web.add_theme_color_override("font_color", Color(0.98, 0.8, 0.08))
	qr_col.add_child(_lbl_cod_web)

	var lbl_dica := Label.new()
	lbl_dica.text = "Aponta a câmara do telemóvel\npara entrar."
	lbl_dica.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_dica.add_theme_font_size_override("font_size", 14)
	lbl_dica.add_theme_color_override("font_color", Color(0.796, 0.835, 0.882))
	qr_col.add_child(lbl_dica)

	card_qr.add_child(qr_col)
	layout.add_child(card_qr)

	# --- Coluna direita: Cabeçalho + Praça 3D estilo Wii ---
	var col_dir := VBoxContainer.new()
	col_dir.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	col_dir.size_flags_vertical = Control.SIZE_EXPAND_FILL
	col_dir.add_theme_constant_override("separation", 16)

	var topo := HBoxContainer.new()
	topo.add_theme_constant_override("separation", 16)

	var bloco_tit := VBoxContainer.new()
	bloco_tit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bloco_tit.add_theme_constant_override("separation", 2)

	var linha_tit := HBoxContainer.new()
	linha_tit.add_theme_constant_override("separation", 12)
	var lbl_jog := Label.new()
	lbl_jog.text = "Jogadores"
	lbl_jog.add_theme_font_size_override("font_size", 32)
	lbl_jog.add_theme_color_override("font_color", Color(0.973, 0.98, 0.988))
	_lbl_cont_web = Label.new()
	_lbl_cont_web.text = "0/10"
	_lbl_cont_web.size_flags_vertical = Control.SIZE_SHRINK_END
	_lbl_cont_web.add_theme_font_size_override("font_size", 20)
	_lbl_cont_web.add_theme_color_override("font_color", Color(0.98, 0.8, 0.08))
	linha_tit.add_child(lbl_jog)
	linha_tit.add_child(_lbl_cont_web)

	_lbl_aviso_web = Label.new()
	_lbl_aviso_web.text = "À espera de jogadores para começar."
	_lbl_aviso_web.add_theme_font_size_override("font_size", 15)
	_lbl_aviso_web.add_theme_color_override("font_color", Color(0.796, 0.835, 0.882))
	bloco_tit.add_child(linha_tit)
	bloco_tit.add_child(_lbl_aviso_web)

	var acoes := HBoxContainer.new()
	acoes.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	acoes.add_theme_constant_override("separation", 10)

	var btn_trocar := Button.new()
	btn_trocar.text = "Trocar jogo"
	btn_trocar.add_theme_font_size_override("font_size", 16)
	EstiloTV.estilizar_botao_secundario(btn_trocar, 22, 12)
	btn_trocar.pressed.connect(_voltar_ao_menu)

	_btn_comecar_web = Button.new()
	_btn_comecar_web.text = "Começar jogo"
	_btn_comecar_web.add_theme_font_size_override("font_size", 16)
	EstiloTV.estilizar_botao_rosa(_btn_comecar_web, 26, 12)
	_btn_comecar_web.disabled = true
	_btn_comecar_web.pressed.connect(_iniciar_partida)

	acoes.add_child(btn_trocar)
	acoes.add_child(_btn_comecar_web)

	topo.add_child(bloco_tit)
	topo.add_child(acoes)
	col_dir.add_child(topo)

	# Moldura arredondada da praça (.lobby-praca)
	var moldura_praca := PanelContainer.new()
	moldura_praca.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	moldura_praca.size_flags_vertical = Control.SIZE_EXPAND_FILL
	var st_praca := StyleBoxFlat.new()
	st_praca.bg_color = Color(0.055, 0.082, 0.157)
	st_praca.border_color = Color(1.0, 1.0, 1.0, 0.12)
	st_praca.set_border_width_all(1)
	st_praca.set_corner_radius_all(24)
	st_praca.content_margin_left = 0.0
	st_praca.content_margin_right = 0.0
	st_praca.content_margin_top = 0.0
	st_praca.content_margin_bottom = 0.0
	moldura_praca.add_theme_stylebox_override("panel", st_praca)
	moldura_praca.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW

	_praca_lobby = PracaLobby3D.new()
	_praca_lobby.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_praca_lobby.size_flags_vertical = Control.SIZE_EXPAND_FILL
	moldura_praca.add_child(_praca_lobby)
	col_dir.add_child(moldura_praca)

	layout.add_child(col_dir)


func _montar_podio_web() -> void:
	_podio_web = PodioWebUI.new()
	_podio_web.set_anchors_preset(Control.PRESET_FULL_RECT)
	_podio_web.visible = false
	_podio_web.repetir_pressionado.connect(_iniciar_partida)
	_podio_web.trocar_pressionado.connect(_voltar_ao_menu)
	_podio_web.encerrar_pressionado.connect(func(): FirebaseClient.encerrar_sala())
	ecra_tabela.add_child(_podio_web)


func _criar_confetes() -> void:
	_confetes = CPUParticles2D.new()
	_confetes.emitting = false
	_confetes.one_shot = true
	_confetes.amount = 90
	_confetes.lifetime = 2.4
	_confetes.explosiveness = 0.88
	_confetes.position = Vector2(960, 260)
	_confetes.direction = Vector2(0, -1)
	_confetes.spread = 85.0
	_confetes.gravity = Vector2(0, 420)
	_confetes.initial_velocity_min = 240.0
	_confetes.initial_velocity_max = 620.0
	_confetes.scale_amount_min = 8.0
	_confetes.scale_amount_max = 15.0
	_confetes.angular_velocity_min = -260.0
	_confetes.angular_velocity_max = 260.0
	var grad := Gradient.new()
	grad.colors = PackedColorArray([
		Color(0.98, 0.8, 0.08),
		Color(0.96, 0.25, 0.42),
		Color(0.22, 0.74, 0.97),
		Color(0.2, 0.83, 0.6)
	])
	_confetes.color_ramp = grad
	add_child(_confetes)


func _lancar_confetes() -> void:
	if _confetes != null:
		_confetes.restart()
		_confetes.emitting = true


func _mostrar_ecra(nome: String) -> void:
	_estado_meta = nome
	ecra_lobby.visible = (nome == "LOBBY")
	ecra_ronda.visible = (nome == "RONDA")
	ecra_tabela.visible = (nome == "TABELA" or nome == "PODIO")
	if _fundo_web != null:
		_fundo_web.visible = (nome == "LOBBY" or nome == "PODIO")
	if _praca_lobby != null:
		_praca_lobby.definir_ativo(nome == "LOBBY")
	if _podio_web != null:
		_podio_web.visible = (nome == "PODIO")
		_podio_web.definir_ativo(nome == "PODIO")
	var col_tab := $EcraTabela/Margem as Control
	if col_tab != null:
		col_tab.visible = (nome == "TABELA")
	if _sv_roda_3d != null:
		_sv_roda_3d.render_target_update_mode = SubViewport.UPDATE_ALWAYS if (nome == "RONDA" and overlay_roda.visible) else SubViewport.UPDATE_DISABLED


func _ao_autenticar(uid: String) -> void:
	lbl_estado_fb.text = "Ligado · %s" % uid.left(8)
	FirebaseClient.criar_sala_roda()


func _ao_criar_sala(codigo: String) -> void:
	var url_sala := "https://joaocarlinhosfm.github.io/Partygame_PT/jogar.html?sala=%s" % codigo
	lbl_codigo.text = codigo
	lbl_url.text = "Abre no telemóvel: %s" % url_sala
	if _lbl_cod_web != null:
		_lbl_cod_web.text = codigo
	if _qr_ui != null:
		_qr_ui.definir_texto(url_sala)
	btn_iniciar.disabled = false
	if _btn_comecar_web != null:
		_btn_comecar_web.disabled = _jogadores.is_empty()
		_btn_comecar_web.grab_focus()


func _ao_encerrar_sala() -> void:
	_geracao_ronda += 1
	lbl_codigo.text = "----"
	lbl_url.text = "Sala encerrada. Reinicia para criar nova."
	btn_iniciar.disabled = true
	_mostrar_ecra("LOBBY")


func _ao_erro(msg: String) -> void:
	lbl_estado_fb.text = "Erro: %s" % msg.left(42)
	push_warning(msg)


func _ao_atualizar_sala(dados: Dictionary) -> void:
	var jogs = dados.get("jogadores", {})
	_jogadores = jogs if typeof(jogs) == TYPE_DICTIONARY else {}
	var meta: Dictionary = dados.get("meta", {}) if typeof(dados.get("meta")) == TYPE_DICTIONARY else {}
	_vip_uid = str(meta.get("vipUid", ""))

	if _vip_uid.is_empty() and not _jogadores.is_empty():
		_vip_uid = str(_jogadores.keys()[0])
		FirebaseClient.atualizar_meta({"vipUid": _vip_uid})

	if _estado_meta == "LOBBY":
		_atualizar_lista_lobby()
		return

	if _estado_meta == "RONDA":
		_atualizar_barra_jogadores()
		if _a_animar:
			return
		var ronda = dados.get("ronda", null)
		if typeof(ronda) != TYPE_DICTIONARY:
			return
		var respostas = ronda.get("respostas", {})
		if typeof(respostas) != TYPE_DICTIONARY:
			return
		_processar_respostas(respostas)


func _atualizar_lista_lobby() -> void:
	var partes: PackedStringArray = PackedStringArray([_vip_uid])
	var uids_ord: Array = _jogadores.keys()
	uids_ord.sort()
	for uid_k in uids_ord:
		var jk: Dictionary = _jogadores[uid_k]
		partes.append("%s|%s|%s|%s|%s|%s" % [
			str(uid_k),
			str(jk.get("nome", "")),
			str(jk.get("avatar", "")),
			str(jk.get("cor", "")),
			str(jk.get("acessorio", "")),
			str(bool(jk.get("conectado", true)))
		])
	var chave := ";;".join(partes)
	if chave == _chave_lobby_ui:
		return
	_chave_lobby_ui = chave

	if _praca_lobby != null:
		_praca_lobby.atualizar_jogadores(_jogadores, _vip_uid)
	var qtd := _jogadores.size()
	if _lbl_cont_web != null:
		_lbl_cont_web.text = "%d/10" % qtd
	if _lbl_aviso_web != null:
		if qtd == 0:
			_lbl_aviso_web.text = "À espera de jogadores para começar."
		else:
			_lbl_aviso_web.text = "Todos prontos para começar!"
	if _btn_comecar_web != null:
		_btn_comecar_web.disabled = (qtd == 0)
	for f in lista_lobby.get_children():
		f.queue_free()
	lbl_lobby_titulo.text = "CONCORRENTES EM ESTÚDIO (%d)" % qtd
	if _jogadores.is_empty():
		var vazio_box := PanelContainer.new()
		vazio_box.add_theme_stylebox_override("panel", EstiloTV.caixa_vidro(Color(0.32, 0.45, 0.68, 0.45), 2, 16, 26, 20))
		var vazio := Label.new()
		vazio.text = "À espera de jogadores em jogar.html..."
		vazio.add_theme_font_size_override("font_size", 28)
		vazio.modulate = Color(0.75, 0.84, 0.96, 0.88)
		vazio_box.add_child(vazio)
		lista_lobby.add_child(vazio_box)
		return
	for uid in _jogadores.keys():
		var j: Dictionary = _jogadores[uid]
		var online := bool(j.get("conectado", true))
		var cor_jog := Color(str(j.get("cor", "#38bdf8")))
		var card := PanelContainer.new()
		var st := EstiloTV.caixa_vidro(cor_jog if online else Color(0.35, 0.38, 0.46), 2, 14, 22, 14, Color(0.08, 0.13, 0.25, 0.88))
		st.border_width_left = 7
		card.add_theme_stylebox_override("panel", st)

		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 18)
		var lbl_av := Label.new()
		lbl_av.text = str(j.get("avatar", "😀"))
		lbl_av.add_theme_font_size_override("font_size", 36)
		var lbl_nome := Label.new()
		lbl_nome.text = "%s%s" % ["👑 " if uid == _vip_uid else "", str(j.get("nome", "Jogador"))]
		lbl_nome.add_theme_font_size_override("font_size", 32)
		lbl_nome.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		lbl_nome.modulate = Color.WHITE if online else Color(0.6, 0.62, 0.7)
		var badge := EstiloTV.criar_badge_pill(
			"● ONLINE" if online else "OFFLINE",
			Color(0.08, 0.34, 0.2, 0.9) if online else Color(0.28, 0.14, 0.16, 0.9),
			Color(0.24, 0.84, 0.52) if online else Color(0.84, 0.36, 0.4),
			Color(0.82, 1.0, 0.9) if online else Color(1.0, 0.78, 0.8),
			16
		)
		row.add_child(lbl_av)
		row.add_child(lbl_nome)
		row.add_child(badge)
		card.add_child(row)
		lista_lobby.add_child(card)


# ==========================================================================
# FLUXO DAS 5 RONDAS (R1-R3 normais, pausa a meio após R2, R4-R5 Relâmpago)
# ==========================================================================
func _iniciar_partida() -> void:
	if _jogadores.is_empty():
		lbl_url.text = "⚠️ Entra primeiro com pelo menos 1 telemóvel!"
		return
	_ordem = _jogadores.keys()
	_ordem.shuffle()
	_paineis_usados.clear()
	_temas_usados.clear()
	_ultimos_seqs.clear()
	_stats_sessao.clear()
	for uid in _ordem:
		FirebaseClient.atualizar_jogador(str(uid), {"pontos": 0})
		_jogadores[uid]["pontos"] = 0
	_ronda_num = 0
	_iniciar_proxima_ronda()


func _escolher_painel() -> Dictionary:
	var pool: Array = []
	for p in _paineis:
		if not _paineis_usados.has(str(p["id"])):
			pool.append(p)
	if pool.is_empty():
		_paineis_usados.clear()
		pool = _paineis.duplicate()
	var sem_tema: Array = []
	for p in pool:
		if not _temas_usados.has(str(p["tema"])):
			sem_tema.append(p)
	if not sem_tema.is_empty():
		pool = sem_tema
	var escolhido: Dictionary = pool[randi() % pool.size()]
	_paineis_usados.append(str(escolhido["id"]))
	_temas_usados.append(str(escolhido["tema"]))
	return escolhido


func _iniciar_proxima_ronda() -> void:
	_ronda_num += 1
	_geracao_ronda += 1
	var gen := _geracao_ronda
	_a_animar = false
	_relampago_responder_uid = ""
	_bloqueados_relampago.clear()
	_letras_usadas.clear()
	_saldos_ronda.clear()
	_escudos.clear()
	for uid in _ordem:
		_saldos_ronda[uid] = 0
		_escudos[uid] = false

	_painel_atual = _escolher_painel()
	_matriz = RodaDados.construir_matriz(str(_painel_atual["frase"]), 14)
	_e_relampago = _ronda_num >= TOTAL_RONDAS - 1 # Rondas 4 e 5 = Painéis Relâmpago
	if _moldura_leds != null:
		_moldura_leds.modo_relampago = _e_relampago
	_indice_turno = (_ronda_num - 1) % maxi(1, _ordem.size())

	_mostrar_ecra("RONDA")
	overlay_roda.visible = false
	banner_premio.visible = false
	_construir_painel_ui()
	_atualizar_topo_ui()
	_atualizar_barra_jogadores()

	if _e_relampago:
		_fase = "RELAMPAGO_ABRIR"
		_aviso_atual = "⚡ Painel Relâmpago! Carrega no botão assim que souberes!"
		_sincronizar_publico(30)
		FirebaseClient.atualizar_meta({"estado": "RONDA", "pausado": false})
		_loop_revelar_relampago(gen)
	else:
		_fase = "DECISAO"
		var nome_ativo := _nome_jog(_uid_ativo())
		_aviso_atual = "É a vez de %s! Gira a roda, compra uma vogal ou resolve." % nome_ativo
		_sincronizar_publico(28)
		FirebaseClient.atualizar_meta({"estado": "RONDA", "pausado": false})


func _uid_ativo() -> String:
	if _ordem.is_empty():
		return ""
	return str(_ordem[_indice_turno % _ordem.size()])


func _nome_jog(uid: String) -> String:
	if _jogadores.has(uid):
		return str(_jogadores[uid].get("nome", "Jogador"))
	return "Jogador"


func _sincronizar_publico(dur_seg: int = 0, destacadas: Array = []) -> void:
	_versao += 1
	var rest := RodaDados.contar_restantes(_matriz)
	var agora_ms := int(Time.get_unix_time_from_system() * 1000.0)
	var dados_pub := {
		"versao": _versao,
		"tema": str(_painel_atual.get("tema", "")),
		"eRelampago": _e_relampago,
		"grelha": RodaDados.serializar_grelha_publica(_matriz, destacadas),
		"textoMascarado": RodaDados.obter_texto_mascarado(_matriz),
		"letrasUsadas": _letras_usadas.duplicate(),
		"ordemTurnos": _ordem.duplicate(),
		"jogadorAtualUid": _uid_ativo(),
		"saldosRonda": _saldos_ronda.duplicate(),
		"escudos": _escudos.duplicate(),
		"soFaltamVogais": rest["consoantes"] == 0 and rest["vogais"] > 0,
		"vogaisRestantes": rest["vogais"],
		"bloqueadosRelampago": _bloqueados_relampago.duplicate(),
		"relampagoResponderUid": _relampago_responder_uid,
		"avisoPainel": _aviso_atual
	}
	FirebaseClient.atualizar_ronda({
		"numero": _ronda_num,
		"totalRondas": TOTAL_RONDAS,
		"fase": _fase,
		"duracaoSeg": dur_seg,
		"terminaEm": (agora_ms + dur_seg * 1000) if dur_seg > 0 else 0,
		"dadosPublicos": dados_pub
	})
	_atualizar_topo_ui()


func _processar_respostas(respostas: Dictionary) -> void:
	if _fase == "RELAMPAGO_ABRIR":
		var agora_ms := int(Time.get_unix_time_from_system() * 1000.0)
		for uid in respostas.keys():
			var cmd = respostas[uid]
			if typeof(cmd) != TYPE_DICTIONARY:
				continue
			var seq := int(cmd.get("seq", 0))
			if seq <= int(_ultimos_seqs.get(uid, 0)):
				continue
			_ultimos_seqs[uid] = seq
			if str(cmd.get("acao", "")) == "BUZZER":
				if int(_bloqueados_relampago.get(uid, 0)) > agora_ms:
					continue
				_ativar_responder_relampago(str(uid))
				return
		return

	if _fase == "RELAMPAGO_RESPONDER":
		if not respostas.has(_relampago_responder_uid):
			return
		var cmd = respostas[_relampago_responder_uid]
		if typeof(cmd) != TYPE_DICTIONARY:
			return
		var seq := int(cmd.get("seq", 0))
		if seq <= int(_ultimos_seqs.get(_relampago_responder_uid, 0)):
			return
		_ultimos_seqs[_relampago_responder_uid] = seq
		if str(cmd.get("acao", "")) == "RESOLVER":
			_validar_solucao_relampago(_relampago_responder_uid, str(cmd.get("texto", "")))
		return

	var ativo := _uid_ativo()
	if not respostas.has(ativo):
		return
	var cmd_a = respostas[ativo]
	if typeof(cmd_a) != TYPE_DICTIONARY:
		return
	var seq_a := int(cmd_a.get("seq", 0))
	if seq_a <= int(_ultimos_seqs.get(ativo, 0)):
		return
	_ultimos_seqs[ativo] = seq_a
	var acao := str(cmd_a.get("acao", ""))

	if _fase == "DECISAO":
		if acao == "GIRAR":
			_executar_giro(ativo, float(cmd_a.get("forca", 0.7)))
		elif acao == "PEDIR_VOGAL":
			var rest := RodaDados.contar_restantes(_matriz)
			if int(_saldos_ronda.get(ativo, 0)) >= 250 and rest["vogais"] > 0:
				_saldos_ronda[ativo] = int(_saldos_ronda[ativo]) - 250
				_fase = "VOGAL"
				_aviso_atual = "%s comprou uma vogal por 250 pts!" % _nome_jog(ativo)
				_sincronizar_publico(20)
		elif acao == "PEDIR_RESOLVER":
			_fase = "RESOLVER"
			_aviso_atual = "%s vai tentar resolver o painel!" % _nome_jog(ativo)
			_sincronizar_publico(25)
	elif _fase == "CONSOANTE" and acao == "CONSOANTE":
		_revelar_letra(ativo, str(cmd_a.get("letra", "")).to_upper(), false)
	elif _fase == "VOGAL" and acao == "VOGAL":
		_revelar_letra(ativo, str(cmd_a.get("letra", "")).to_upper(), true)
	elif _fase == "RESOLVER" and acao == "RESOLVER":
		_validar_solucao_normal(ativo, str(cmd_a.get("texto", "")))


func _mostrar_overlay_roda(nome_jog: String) -> void:
	overlay_roda.visible = true
	overlay_roda.modulate.a = 0.0
	banner_premio.visible = false
	lbl_roda_topo.text = "🎡  %s ESTÁ A GIRAR A RODA!" % nome_jog.to_upper()
	if _sv_roda_3d != null:
		_sv_roda_3d.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	roda_3d.voltar_overview()
	var tw := create_tween()
	tw.tween_property(overlay_roda, "modulate:a", 1.0, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)


func _esconder_overlay_roda() -> void:
	if not overlay_roda.visible:
		return
	var tw := create_tween()
	tw.tween_property(overlay_roda, "modulate:a", 0.0, 0.36).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN)
	tw.tween_callback(func():
		overlay_roda.visible = false
		banner_premio.visible = false
		if _sv_roda_3d != null:
			_sv_roda_3d.render_target_update_mode = SubViewport.UPDATE_DISABLED
	)


func _mostrar_banner_premio(texto: String, cor_texto: Color) -> void:
	lbl_premio.text = texto
	lbl_premio.add_theme_color_override("font_color", cor_texto)
	banner_premio.visible = true
	banner_premio.pivot_offset = banner_premio.size * 0.5
	banner_premio.scale = Vector2(0.55, 0.55)
	var tw := create_tween()
	tw.tween_property(banner_premio, "scale", Vector2.ONE, 0.3).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _executar_giro(uid: String, forca: float) -> void:
	_a_animar = true
	_uid_giro_pendente = uid
	var idx := randi() % RodaDados.FATIAS_PREMIOS.size()
	_fatia_atual = RodaDados.FATIAS_PREMIOS[idx]
	_aviso_atual = "%s girou a roda... a abrandar..." % _nome_jog(uid)
	_atualizar_topo_ui()
	_mostrar_overlay_roda(_nome_jog(uid))
	roda_3d.girar_para_fatia(idx, forca)


func _ao_giro_concluido(_idx_fatia: int) -> void:
	var gen := _geracao_ronda
	var uid := _uid_giro_pendente
	var tipo := str(_fatia_atual.get("tipo", "pontos"))
	var nome := _nome_jog(uid)

	if tipo == "perde":
		lbl_roda_topo.text = "😬  QUE AZAR, %s!" % nome.to_upper()
		_mostrar_banner_premio("PERDE A VEZ!", Color(0.98, 0.72, 0.25))
		_aviso_atual = "😬 %s caiu em PERDE A VEZ!" % nome
		_atualizar_topo_ui()
		await get_tree().create_timer(1.65).timeout
		if gen != _geracao_ronda:
			return
		_esconder_overlay_roda()
		await get_tree().create_timer(0.38).timeout
		if gen != _geracao_ronda:
			return
		_a_animar = false
		_passar_turno("Passou a vez!")
	elif tipo == "bancarrota":
		if bool(_escudos.get(uid, false)):
			_escudos[uid] = false
			lbl_roda_topo.text = "🛡️  ESCUDO ATIVADO!"
			_mostrar_banner_premio("SALVO DA BANCARROTA!", Color(0.28, 0.94, 0.62))
			_aviso_atual = "🛡️ O Escudo salvou %s da BANCARROTA!" % nome
			await get_tree().create_timer(1.65).timeout
			if gen != _geracao_ronda:
				return
			_esconder_overlay_roda()
			_fase = "CONSOANTE"
			_a_animar = false
			_sincronizar_publico(20)
		else:
			_saldos_ronda[uid] = 0
			_somar_stat(uid, "bancarrotas")
			lbl_roda_topo.text = "💥  BANCARROTA!"
			_mostrar_banner_premio("BANCARROTA!", Color(1.0, 0.36, 0.38))
			_aviso_atual = "💥 BANCARROTA! %s perdeu o saldo da ronda!" % nome
			_atualizar_topo_ui()
			_atualizar_barra_jogadores()
			await get_tree().create_timer(1.75).timeout
			if gen != _geracao_ronda:
				return
			_esconder_overlay_roda()
			await get_tree().create_timer(0.38).timeout
			if gen != _geracao_ronda:
				return
			_a_animar = false
			_passar_turno("Bancarrota!")
	elif tipo == "escudo":
		_escudos[uid] = true
		lbl_roda_topo.text = "🛡️  %s GANHOU UM ESCUDO!" % nome.to_upper()
		_mostrar_banner_premio("ESCUDO  +200€ / LETRA", Color(0.28, 0.94, 0.62))
		_aviso_atual = "🛡️ %s ganhou um ESCUDO (+200 por letra)! Escolhe uma consoante." % nome
		await get_tree().create_timer(1.55).timeout
		if gen != _geracao_ronda:
			return
		_esconder_overlay_roda()
		_fase = "CONSOANTE"
		_a_animar = false
		_sincronizar_publico(20)
	elif tipo == "dobro":
		lbl_roda_topo.text = "🔥  %s TIROU 2× DOBRO!" % nome.to_upper()
		_mostrar_banner_premio("2×  DOBRO!", Color(1.0, 0.88, 0.25))
		_aviso_atual = "🔥 2× DOBRO! Escolhe uma consoante para duplicar!"
		await get_tree().create_timer(1.55).timeout
		if gen != _geracao_ronda:
			return
		_esconder_overlay_roda()
		_fase = "CONSOANTE"
		_a_animar = false
		_sincronizar_publico(20)
	else:
		lbl_roda_topo.text = "✨  PAROU PARA %s!" % nome.to_upper()
		_mostrar_banner_premio("%s  PONTOS!" % str(_fatia_atual["rotulo"]), Color(1.0, 0.9, 0.3))
		_aviso_atual = "Saiu %s pts! %s, escolhe uma consoante." % [str(_fatia_atual["rotulo"]), nome]
		await get_tree().create_timer(1.45).timeout
		if gen != _geracao_ronda:
			return
		_esconder_overlay_roda()
		_fase = "CONSOANTE"
		_a_animar = false
		_sincronizar_publico(20)


# Reveal em 2 fases (igual à PWA): ilumina primeiro os quadros a dourado (850 ms), depois revela 1 a 1 (520 ms)
func _revelar_letra(uid: String, letra: String, e_vogal: bool) -> void:
	var gen := _geracao_ronda
	var nome := _nome_jog(uid)
	if letra.is_empty() or _letras_usadas.has(letra):
		_fase = "DECISAO"
		_sincronizar_publico(28)
		return
	_letras_usadas.append(letra)

	var posicoes: Array[Dictionary] = []
	for r in _matriz.size():
		var linha: Array = _matriz[r]
		for c in linha.size():
			var cel: Dictionary = linha[c]
			if cel["tipo"] == "letra" and not cel["revelada"] and str(cel["base"]) == letra:
				posicoes.append({"r": r, "c": c, "chave": "%d_%d" % [r, c]})

	if posicoes.is_empty():
		_aviso_atual = "Não há nenhuma letra \"%s\" no painel!" % letra
		_sincronizar_publico(0)
		_a_animar = true
		await get_tree().create_timer(1.4).timeout
		if gen != _geracao_ronda:
			return
		_a_animar = false
		_passar_turno("Sem \"%s\"! Passa a vez." % letra)
		return

	_a_animar = true
	var chaves: Array = []
	for p in posicoes:
		chaves.append(p["chave"])
		_iluminar_celula(str(p["chave"]))

	# Fase 1: suspense com os quadros iluminados a dourado
	_aviso_atual = "%d %s \"%s\"!" % [posicoes.size(), "letra" if posicoes.size() == 1 else "letras", letra]
	_sincronizar_publico(0, chaves)
	await get_tree().create_timer(0.85).timeout
	if gen != _geracao_ronda:
		return

	# Fase 2: revelar uma a uma (520 ms)
	for p in posicoes:
		_matriz[p["r"]][p["c"]]["revelada"] = true
		_revelar_celula(str(p["chave"]), str(_matriz[p["r"]][p["c"]]["ch"]))
		_sincronizar_publico(0, chaves)
		await get_tree().create_timer(0.52).timeout
		if gen != _geracao_ronda:
			return

	var ganho := 0
	if e_vogal:
		_somar_stat(uid, "vogaisCompradas")
	else:
		if str(_fatia_atual.get("tipo", "")) == "dobro":
			var atual := int(_saldos_ronda.get(uid, 0))
			ganho = atual if atual > 0 else 300
		else:
			ganho = int(_fatia_atual.get("valor", 200)) * posicoes.size()
		_saldos_ronda[uid] = int(_saldos_ronda.get(uid, 0)) + ganho

	_atualizar_barra_jogadores()
	_aviso_atual = ("%s revelou a vogal \"%s\"!" % [nome, letra]) if e_vogal else ("%s ganhou +%d pts e mantém a vez!" % [nome, ganho])
	_sincronizar_publico(0)
	await get_tree().create_timer(1.0).timeout
	if gen != _geracao_ronda:
		return
	_a_animar = false

	if RodaDados.contar_restantes(_matriz)["total"] == 0:
		_resolver_painel(uid, false)
	else:
		_fase = "DECISAO"
		_sincronizar_publico(28)


func _validar_solucao_normal(uid: String, texto: String) -> void:
	var gen := _geracao_ronda
	if RodaDados.solucao_confere(texto, str(_painel_atual["frase"])):
		_resolver_painel(uid, false)
	else:
		_aviso_atual = "Não é isso! %s falhou a tentativa." % _nome_jog(uid)
		_a_animar = true
		_atualizar_topo_ui()
		await get_tree().create_timer(1.5).timeout
		if gen != _geracao_ronda:
			return
		_a_animar = false
		_passar_turno("Tentativa errada! Passa a vez.")


func _passar_turno(msg: String) -> void:
	_indice_turno = (_indice_turno + 1) % maxi(1, _ordem.size())
	_fase = "DECISAO"
	_aviso_atual = "%s Agora é a vez de %s." % [msg, _nome_jog(_uid_ativo())]
	_sincronizar_publico(28)


func _loop_revelar_relampago(gen: int) -> void:
	while gen == _geracao_ronda and _estado_meta == "RONDA" and _fase == "RELAMPAGO_ABRIR":
		await get_tree().create_timer(1.5).timeout
		if gen != _geracao_ronda or _estado_meta != "RONDA" or _fase != "RELAMPAGO_ABRIR":
			return
		var fechadas: Array[Dictionary] = []
		for r in _matriz.size():
			for c in _matriz[r].size():
				var cel: Dictionary = _matriz[r][c]
				if cel["tipo"] == "letra" and not cel["revelada"]:
					fechadas.append({"r": r, "c": c, "chave": "%d_%d" % [r, c]})
		if fechadas.is_empty():
			_aviso_atual = "Ninguém resolveu o Painel Relâmpago a tempo!"
			_terminar_ronda()
			return
		var pick: Dictionary = fechadas[randi() % fechadas.size()]
		_matriz[pick["r"]][pick["c"]]["revelada"] = true
		_revelar_celula(str(pick["chave"]), str(_matriz[pick["r"]][pick["c"]]["ch"]))
		_sincronizar_publico(20, [pick["chave"]])


func _ativar_responder_relampago(uid: String) -> void:
	_relampago_responder_uid = uid
	_fase = "RELAMPAGO_RESPONDER"
	_aviso_atual = "⚡ %s carregou primeiro! Tens 10 segundos!" % _nome_jog(uid)
	_sincronizar_publico(10)


func _validar_solucao_relampago(uid: String, texto: String) -> void:
	if RodaDados.solucao_confere(texto, str(_painel_atual["frase"])):
		_resolver_painel(uid, true)
	else:
		_bloqueados_relampago[uid] = int(Time.get_unix_time_from_system() * 1000.0) + 5000
		_relampago_responder_uid = ""
		_fase = "RELAMPAGO_ABRIR"
		_aviso_atual = "Não acertou! %s bloqueado por 5s." % _nome_jog(uid)
		_sincronizar_publico(20)
		_loop_revelar_relampago(_geracao_ronda)


func _resolver_painel(vencedor_uid: String, e_relampago: bool) -> void:
	_somar_stat(vencedor_uid, "paineisResolvidos")
	var gen := _geracao_ronda
	_a_animar = true
	for r in _matriz.size():
		for c in _matriz[r].size():
			var cel: Dictionary = _matriz[r][c]
			if cel["tipo"] == "letra" and not cel["revelada"]:
				cel["revelada"] = true
				_revelar_celula("%d_%d" % [r, c], str(cel["ch"]))

	# Winner-takes-all: só o vencedor da ronda leva o saldo + bónus
	var bonus := 1500 if e_relampago else 1000
	var ganho := int(_saldos_ronda.get(vencedor_uid, 0)) + bonus
	var novo_total := int(_jogadores.get(vencedor_uid, {}).get("pontos", 0)) + ganho
	if _jogadores.has(vencedor_uid):
		_jogadores[vencedor_uid]["pontos"] = novo_total
	FirebaseClient.atualizar_jogador(vencedor_uid, {"pontos": novo_total, "ultimoDelta": ganho})

	_aviso_atual = "🎉 %s resolveu e leva +%d pts!" % [_nome_jog(vencedor_uid), ganho]
	_lancar_confetes()
	_atualizar_barra_jogadores()
	_sincronizar_publico(0)
	await get_tree().create_timer(2.6).timeout
	if gen != _geracao_ronda:
		return
	_a_animar = false
	_terminar_ronda()


func _terminar_ronda() -> void:
	if _ronda_num >= TOTAL_RONDAS:
		_mostrar_tabela(true)
	elif _ronda_num == RONDA_MEIO:
		_mostrar_tabela(false)
	else:
		_iniciar_proxima_ronda()


func _somar_stat(uid: String, chave: String, delta: int = 1) -> void:
	if not _stats_sessao.has(uid):
		_stats_sessao[uid] = {}
	var s: Dictionary = _stats_sessao[uid]
	s[chave] = int(s.get(chave, 0)) + delta


func _mostrar_tabela(e_podio: bool) -> void:
	_mostrar_ecra("PODIO" if e_podio else "TABELA")
	if e_podio:
		_lancar_confetes()
	FirebaseClient.atualizar_meta({"estado": "PODIO" if e_podio else "TABELA"})
	var ordenados := _jogadores.values()
	ordenados.sort_custom(func(a, b): return int(a.get("pontos", 0)) > int(b.get("pontos", 0)))

	if e_podio and _podio_web != null:
		_podio_web.preencher(ordenados, _stats_sessao)
		return

	lbl_tabela_titulo.text = "Classificação Intermédia"
	lbl_tabela_sub.text = "Ronda %d de %d (pausa única a meio)" % [_ronda_num, TOTAL_RONDAS]
	btn_continuar_tabela.text = "Continuar para Ronda %d" % (_ronda_num + 1)

	for f in lista_tabela.get_children():
		f.queue_free()

	var medalhas: Array[String] = ["🥇", "🥈", "🥉"]
	var cores_podio: Array[Color] = [
		Color(0.98, 0.82, 0.2),
		Color(0.82, 0.88, 0.96),
		Color(0.88, 0.56, 0.28)
	]
	for i in ordenados.size():
		var j: Dictionary = ordenados[i]
		var pref: String = medalhas[i] if i < 3 else "#%d" % (i + 1)
		var cor_borda: Color = cores_podio[i] if i < 3 else Color(str(j.get("cor", "#38bdf8")))
		var card := PanelContainer.new()
		var st := EstiloTV.caixa_vidro(
			cor_borda,
			4 if i == 0 else 2,
			16,
			28,
			16,
			Color(0.14, 0.17, 0.28, 0.94) if i == 0 else Color(0.07, 0.11, 0.22, 0.88)
		)
		if i == 0:
			st.shadow_color = Color(0.98, 0.8, 0.14, 0.3)
		card.add_theme_stylebox_override("panel", st)

		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 24)
		var lbl_pos := Label.new()
		lbl_pos.text = pref
		lbl_pos.add_theme_font_size_override("font_size", 42)
		var lbl_av := Label.new()
		lbl_av.text = str(j.get("avatar", "😀"))
		lbl_av.add_theme_font_size_override("font_size", 40)
		var lbl_nome := Label.new()
		lbl_nome.text = str(j.get("nome", "Jogador"))
		lbl_nome.add_theme_font_size_override("font_size", 36)
		lbl_nome.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var lbl_pts := Label.new()
		lbl_pts.text = "%d pts" % int(j.get("pontos", 0))
		lbl_pts.add_theme_font_size_override("font_size", 38)
		lbl_pts.add_theme_color_override("font_color", Color(0.98, 0.84, 0.22) if i == 0 else Color.WHITE)
		row.add_child(lbl_pos)
		row.add_child(lbl_av)
		row.add_child(lbl_nome)
		row.add_child(lbl_pts)
		card.add_child(row)
		lista_tabela.add_child(card)
	btn_continuar_tabela.grab_focus()


func _on_continuar_tabela() -> void:
	if _estado_meta == "PODIO":
		_iniciar_partida()
	else:
		_iniciar_proxima_ronda()


# ==========================================================================
# CONSTRUÇÃO DO PAINEL 4×14 E ANIMAÇÃO DE REVEAL EM 2 FASES
# ==========================================================================
func _construir_painel_ui() -> void:
	_celulas_nodes.clear()
	for f in painel_letras.get_children():
		f.queue_free()

	for r in _matriz.size():
		var hbox := HBoxContainer.new()
		hbox.alignment = BoxContainer.ALIGNMENT_CENTER
		hbox.add_theme_constant_override("separation", 10)
		for c in _matriz[r].size():
			var cel: Dictionary = _matriz[r][c]
			var panel := PanelContainer.new()
			panel.custom_minimum_size = Vector2(70, 88)
			panel.pivot_offset = Vector2(35, 44)
			var st := StyleBoxFlat.new()
			st.set_corner_radius_all(12)
			st.set_border_width_all(3)
			st.border_width_bottom = 6

			var lbl := Label.new()
			lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			lbl.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			lbl.add_theme_font_size_override("font_size", 46)

			if cel["tipo"] == "vazio":
				st.bg_color = Color(0.06, 0.14, 0.2, 0.55)
				st.border_color = Color(0.12, 0.26, 0.34, 0.45)
			elif cel["tipo"] == "simbolo":
				st.bg_color = Color(0.12, 0.28, 0.38)
				st.border_color = Color(0.45, 0.72, 0.85)
				lbl.text = str(cel["ch"])
				lbl.modulate = Color.WHITE
			elif cel["revelada"]:
				st.bg_color = Color(0.97, 0.97, 0.94)
				st.border_color = Color(0.98, 0.8, 0.14)
				lbl.text = str(cel["ch"])
				lbl.modulate = Color(0.06, 0.09, 0.16)
			else:
				st.bg_color = Color(0.08, 0.34, 0.42)
				st.border_color = Color(0.32, 0.78, 0.86)
				lbl.text = ""
				lbl.modulate = Color(0.06, 0.09, 0.16)

			panel.add_theme_stylebox_override("panel", st)
			panel.add_child(lbl)
			hbox.add_child(panel)
			_celulas_nodes["%d_%d" % [r, c]] = {"panel": panel, "label": lbl, "style": st}
		painel_letras.add_child(hbox)


func _iluminar_celula(chave: String) -> void:
	if not _celulas_nodes.has(chave):
		return
	var d: Dictionary = _celulas_nodes[chave]
	var st: StyleBoxFlat = d["style"]
	st.bg_color = Color(0.98, 0.8, 0.14)
	st.border_color = Color(1.0, 0.96, 0.72)
	var tw := create_tween().set_loops(2)
	tw.tween_property(d["panel"], "modulate", Color(1.25, 1.25, 1.0), 0.2)
	tw.tween_property(d["panel"], "modulate", Color(1.0, 1.0, 1.0), 0.2)


func _revelar_celula(chave: String, ch: String) -> void:
	if not _celulas_nodes.has(chave):
		return
	var d: Dictionary = _celulas_nodes[chave]
	var st: StyleBoxFlat = d["style"]
	var lbl: Label = d["label"]
	var panel: PanelContainer = d["panel"]
	var tw := create_tween()
	tw.tween_property(panel, "scale:x", 0.08, 0.18)
	tw.tween_callback(func():
		st.bg_color = Color(0.97, 0.97, 0.94)
		st.border_color = Color(0.98, 0.8, 0.14)
		lbl.text = ch
		lbl.modulate = Color(0.06, 0.09, 0.16)
	)
	tw.tween_property(panel, "scale:x", 1.0, 0.24).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)


func _atualizar_topo_ui() -> void:
	lbl_ronda_info.text = ("⚡ Ronda %d / %d · RELÂMPAGO" if _e_relampago else "Ronda %d / %d") % [_ronda_num, TOTAL_RONDAS]
	lbl_tema.text = str(_painel_atual.get("tema", ""))
	lbl_aviso.text = _aviso_atual
	lbl_usadas.text = "Usadas: " + (", ".join(_letras_usadas) if not _letras_usadas.is_empty() else "—")


func _atualizar_barra_jogadores() -> void:
	var ativo := _uid_ativo()
	var partes: PackedStringArray = PackedStringArray([ativo, str(_e_relampago)])
	for uid_k in _ordem:
		if not _jogadores.has(uid_k):
			continue
		var jk: Dictionary = _jogadores[uid_k]
		partes.append("%s|%s|%s|%s|%s|%d|%d" % [
			str(uid_k),
			str(jk.get("nome", "")),
			str(jk.get("avatar", "")),
			str(jk.get("cor", "")),
			str(bool(_escudos.get(uid_k, false))),
			int(_saldos_ronda.get(uid_k, 0)),
			int(jk.get("pontos", 0))
		])
	var chave := ";;".join(partes)
	if chave == _chave_barra_ui:
		return
	_chave_barra_ui = chave

	for f in barra_jogadores.get_children():
		f.queue_free()
	for uid in _ordem:
		if not _jogadores.has(uid):
			continue
		var j: Dictionary = _jogadores[uid]
		var e_vez: bool = (str(uid) == ativo and not _e_relampago)
		var cor_jog := Color(str(j.get("cor", "#38bdf8")))
		var box := PanelContainer.new()
		var st := EstiloTV.caixa_vidro(
			Color(0.98, 0.82, 0.2) if e_vez else Color(cor_jog.r, cor_jog.g, cor_jog.b, 0.5),
			4 if e_vez else 2,
			16,
			18,
			12,
			Color(0.12, 0.19, 0.34, 0.96) if e_vez else Color(0.06, 0.1, 0.2, 0.84)
		)
		st.border_width_top = 6
		st.border_color = Color(0.98, 0.82, 0.2) if e_vez else cor_jog
		if e_vez:
			st.shadow_color = Color(0.98, 0.8, 0.14, 0.36)
			st.shadow_size = 18
		box.add_theme_stylebox_override("panel", st)
		box.size_flags_horizontal = Control.SIZE_EXPAND_FILL

		var col := VBoxContainer.new()
		col.alignment = BoxContainer.ALIGNMENT_CENTER
		col.add_theme_constant_override("separation", 2)

		var lbl_nome := Label.new()
		var esc := " 🛡️" if bool(_escudos.get(uid, false)) else ""
		lbl_nome.text = "%s %s%s" % [str(j.get("avatar", "😀")), str(j.get("nome", "Jogador")), esc]
		lbl_nome.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl_nome.add_theme_font_size_override("font_size", 24)
		lbl_nome.add_theme_color_override("font_color", Color.WHITE if e_vez else Color(0.86, 0.9, 0.96))

		var lbl_ronda := Label.new()
		lbl_ronda.text = "%d pts" % int(_saldos_ronda.get(uid, 0))
		lbl_ronda.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl_ronda.add_theme_font_size_override("font_size", 30)
		lbl_ronda.add_theme_color_override("font_color", Color(0.98, 0.84, 0.22))

		var lbl_total := Label.new()
		lbl_total.text = "Total: %d" % int(j.get("pontos", 0))
		lbl_total.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
		lbl_total.add_theme_font_size_override("font_size", 18)
		lbl_total.add_theme_color_override("font_color", Color(0.66, 0.78, 0.94))

		col.add_child(lbl_nome)
		col.add_child(lbl_ronda)
		col.add_child(lbl_total)
		box.add_child(col)
		barra_jogadores.add_child(box)
