extends Control
## Cena inicial do protótipo Godot 4 (Fase 1):
## - Autentica no Firebase (anónimo)
## - Cria sala compatível com a PWA jogar.html (jogoAtivo = "roda_sorte")
## - Lista jogadores ligados em tempo real e mostra comandos recebidos
## - Permite disparar uma ronda de teste (fase DECISAO) para validar o telemóvel

@onready var lbl_estado: Label = $Margem/Coluna/Topo/LblEstado
@onready var lbl_codigo: Label = $Margem/Coluna/Topo/CaixaCodigo/LblCodigo
@onready var lbl_url: Label = $Margem/Coluna/LblUrl
@onready var lista_jogadores: VBoxContainer = $Margem/Coluna/Conteudo/PainelJogadores/Scroll/ListaJogadores
@onready var lbl_jogadores_titulo: Label = $Margem/Coluna/Conteudo/PainelJogadores/LblJogadoresTitulo
@onready var lbl_log: RichTextLabel = $Margem/Coluna/Conteudo/PainelLog/LblLog
@onready var btn_nova_sala: Button = $Margem/Coluna/Botoes/BtnNovaSala
@onready var btn_testar_ronda: Button = $Margem/Coluna/Botoes/BtnTestarRonda
@onready var btn_encerrar: Button = $Margem/Coluna/Botoes/BtnEncerrar

var _ultimos_seqs: Dictionary = {}
var _sala_atual: Dictionary = {}
var _vip_atual: String = ""


func _ready() -> void:
	FirebaseClient.autenticado.connect(_ao_autenticar)
	FirebaseClient.sala_criada.connect(_ao_criar_sala)
	FirebaseClient.sala_atualizada.connect(_ao_atualizar_sala)
	FirebaseClient.sala_encerrada.connect(_ao_encerrar_sala)
	FirebaseClient.erro_rede.connect(_ao_erro)

	btn_nova_sala.pressed.connect(_on_nova_sala)
	btn_testar_ronda.pressed.connect(_on_testar_ronda)
	btn_encerrar.pressed.connect(_on_encerrar)

	btn_nova_sala.disabled = true
	btn_testar_ronda.disabled = true
	btn_encerrar.disabled = true

	_log("A autenticar anonimamente no Firebase...")
	FirebaseClient.entrar_anonimo()


func _ao_autenticar(uid: String) -> void:
	lbl_estado.text = "Ligado · UID %s" % uid.left(8)
	_log("[color=#4ade80]Autenticado com sucesso![/color]")
	btn_nova_sala.disabled = false
	FirebaseClient.criar_sala_roda()


func _ao_criar_sala(codigo: String) -> void:
	lbl_codigo.text = codigo
	lbl_url.text = "No telemóvel abre: https://joaocarlinhosfm.github.io/Partygame_PT/jogar.html?sala=%s" % codigo
	btn_testar_ronda.disabled = false
	btn_encerrar.disabled = false
	_ultimos_seqs.clear()
	_vip_atual = ""
	_log("[color=#38bdf8]Sala %s criada! Entra com um telemóvel usando o link acima.[/color]" % codigo)
	btn_testar_ronda.grab_focus()


func _ao_encerrar_sala() -> void:
	lbl_codigo.text = "----"
	lbl_url.text = "Sala encerrada."
	btn_testar_ronda.disabled = true
	btn_encerrar.disabled = true
	_atualizar_lista_jogadores({}, "")
	_log("[color=#fbbf24]Sala removida do Firebase.[/color]")


func _ao_erro(msg: String) -> void:
	lbl_estado.text = "Erro de ligação"
	_log("[color=#f87171]%s[/color]" % msg)


func _ao_atualizar_sala(dados: Dictionary) -> void:
	_sala_atual = dados
	var jogadores: Dictionary = dados.get("jogadores", {}) if typeof(dados.get("jogadores")) == TYPE_DICTIONARY else {}
	var meta: Dictionary = dados.get("meta", {}) if typeof(dados.get("meta")) == TYPE_DICTIONARY else {}
	var vip_uid := str(meta.get("vipUid", ""))

	# Atribuir VIP automaticamente ao primeiro jogador ligado (igual a app-tv.js)
	if vip_uid.is_empty() and not jogadores.is_empty():
		var primeiro_uid := str(jogadores.keys()[0])
		vip_uid = primeiro_uid
		FirebaseClient.atualizar_meta({"vipUid": vip_uid})
		_log("[color=#fde047]VIP atribuído a %s[/color]" % str(jogadores[primeiro_uid].get("nome", "Jogador")))

	_vip_atual = vip_uid
	_atualizar_lista_jogadores(jogadores, vip_uid)

	# Escutar comandos da ronda vindos dos telemóveis (ronda/respostas)
	var ronda = dados.get("ronda", null)
	if typeof(ronda) == TYPE_DICTIONARY:
		var respostas = ronda.get("respostas", {})
		if typeof(respostas) == TYPE_DICTIONARY:
			for jog_uid in respostas.keys():
				var cmd = respostas[jog_uid]
				if typeof(cmd) != TYPE_DICTIONARY:
					continue
				var seq := int(cmd.get("seq", 0))
				if seq <= int(_ultimos_seqs.get(jog_uid, 0)):
					continue
				_ultimos_seqs[jog_uid] = seq
				var nome_jog := str(jogadores.get(jog_uid, {}).get("nome", jog_uid.left(6)))
				_log("[color=#c084fc]Comando de %s:[/color] %s" % [nome_jog, JSON.stringify(cmd)])


func _atualizar_lista_jogadores(jogadores: Dictionary, vip_uid: String) -> void:
	for filho in lista_jogadores.get_children():
		filho.queue_free()

	lbl_jogadores_titulo.text = "Jogadores ligados (%d)" % jogadores.size()
	if jogadores.is_empty():
		var vazio := Label.new()
		vazio.text = "À espera de jogadores em jogar.html..."
		vazio.add_theme_font_size_override("font_size", 24)
		vazio.modulate = Color(0.75, 0.8, 0.9, 0.8)
		lista_jogadores.add_child(vazio)
		return

	for jog_uid in jogadores.keys():
		var j: Dictionary = jogadores[jog_uid]
		var online := bool(j.get("conectado", true))
		var cor_hex := str(j.get("cor", "#38bdf8"))
		var linha := Label.new()
		var coroa := "👑 " if jog_uid == vip_uid else ""
		var status := "●" if online else "○ (offline)"
		linha.text = "%s%s  %s  —  %s  (%d pts)" % [
			coroa,
			str(j.get("avatar", "😀")),
			str(j.get("nome", "Jogador")),
			status,
			int(j.get("pontos", 0))
		]
		linha.add_theme_font_size_override("font_size", 26)
		linha.modulate = Color(cor_hex) if online else Color(0.55, 0.55, 0.6)
		lista_jogadores.add_child(linha)


func _on_nova_sala() -> void:
	FirebaseClient.encerrar_sala()
	FirebaseClient.criar_sala_roda()


func _on_testar_ronda() -> void:
	var jogadores: Dictionary = _sala_atual.get("jogadores", {}) if typeof(_sala_atual.get("jogadores")) == TYPE_DICTIONARY else {}
	if jogadores.is_empty():
		_log("[color=#fbbf24]Entra primeiro com pelo menos 1 telemóvel na sala.[/color]")
		return
	var ordem := jogadores.keys()
	var ativo := str(ordem[0])
	var agora_ms := int(Time.get_unix_time_from_system() * 1000.0)
	# Publica uma ronda mínima no formato exato que jogar.html espera para Roda da Sorte
	var grelha := _construir_grelha_teste("SERAO EM FAMILIA")
	# Envia primeiro a ronda e só depois muda o estado para RONDA (evita ecrã vazio no telemóvel)
	FirebaseClient.atualizar_ronda({
		"numero": 1,
		"totalRondas": 5,
		"fase": "DECISAO",
		"duracaoSeg": 30,
		"terminaEm": agora_ms + 30000,
		"dadosPublicos": {
			"versao": 1,
			"tema": "TESTE GODOT",
			"eRelampago": false,
			"grelha": grelha,
			"textoMascarado": "••••• •• •••••••",
			"letrasUsadas": [],
			"ordemTurnos": ordem,
			"jogadorAtualUid": ativo,
			"saldosRonda": {ativo: 500},
			"escudos": {},
			"soFaltamVogais": false,
			"vogaisRestantes": 7,
			"bloqueadosRelampago": {},
			"avisoPainel": "Teste Godot ativo! Gira a roda no telemóvel."
		}
	})
	FirebaseClient.atualizar_meta({"estado": "RONDA", "pausado": false})
	_log("[color=#38bdf8]Ronda de teste enviada! O telemóvel de %s deve mostrar Girar/Vogal/Resolver.[/color]" % str(jogadores[ativo].get("nome", "Jogador")))


func _construir_grelha_teste(frase: String) -> Array:
	var linha := []
	for i in frase.length():
		var ch := frase[i]
		if ch == " ":
			linha.append({"t": "v", "c": "", "r": true, "d": false})
		else:
			linha.append({"t": "l", "c": ch, "r": false, "d": false})
	return [linha]


func _on_encerrar() -> void:
	FirebaseClient.encerrar_sala()


func _log(texto_bbcode: String) -> void:
	var h := Time.get_time_string_from_system()
	lbl_log.append_text("[color=#94a3b8][%s][/color] %s\n" % [h, texto_bbcode])
