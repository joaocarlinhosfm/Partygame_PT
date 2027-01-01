extends Node
## Cliente REST mínimo para Firebase Auth (anónimo) + Realtime Database.
## Permite que o protótipo Godot 4 partilhe salas com a PWA mobile (jogar.html).

signal autenticado(uid: String)
signal sala_criada(codigo: String)
signal sala_atualizada(dados: Dictionary)
signal sala_encerrada()
signal erro_rede(mensagem: String)

# Mesma configuração pública já usada em ../motor-firebase.js
const FIREBASE_API_KEY := "AIzaSyBO-Ti--BzXRMQJ8GZ4FDZicyeBUnYUiZ0"
const FIREBASE_DB_URL := "https://partygame-pt-default-rtdb.europe-west1.firebasedatabase.app"
const ALFABETO_CODIGO := "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
const INTERVALO_POLL_SEG := 0.6

var uid: String = ""
var id_token: String = ""
var refresh_token: String = ""
var token_expira_em: float = 0.0
var codigo_sala: String = ""

var _http_auth: HTTPRequest
var _http_acao: HTTPRequest
var _http_poll: HTTPRequest
var _poll_timer: Timer
var _poll_em_curso: bool = false
var _acao_em_curso: bool = false
var _acao_atual: String = ""
var _fila_acoes: Array[Dictionary] = []


func _ready() -> void:
	_http_auth = HTTPRequest.new()
	_http_acao = HTTPRequest.new()
	_http_poll = HTTPRequest.new()
	add_child(_http_auth)
	add_child(_http_acao)
	add_child(_http_poll)

	_http_auth.request_completed.connect(_ao_terminar_auth)
	_http_acao.request_completed.connect(_ao_terminar_acao)
	_http_poll.request_completed.connect(_ao_terminar_poll)

	_poll_timer = Timer.new()
	_poll_timer.wait_time = INTERVALO_POLL_SEG
	_poll_timer.autostart = false
	_poll_timer.timeout.connect(_fazer_poll)
	add_child(_poll_timer)


func entrar_anonimo() -> void:
	var url := "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=%s" % FIREBASE_API_KEY
	var corpo := JSON.stringify({"returnSecureToken": true})
	var cabecalhos := PackedStringArray(["Content-Type: application/json"])
	var err := _http_auth.request(url, cabecalhos, HTTPClient.METHOD_POST, corpo)
	if err != OK:
		erro_rede.emit("Falha ao iniciar pedido de autenticação (err=%d)." % err)


func _renovar_token() -> void:
	if refresh_token.is_empty():
		entrar_anonimo()
		return
	var url := "https://securetoken.googleapis.com/v1/token?key=%s" % FIREBASE_API_KEY
	var corpo := "grant_type=refresh_token&refresh_token=%s" % refresh_token.uri_encode()
	var cabecalhos := PackedStringArray(["Content-Type: application/x-www-form-urlencoded"])
	_http_auth.request(url, cabecalhos, HTTPClient.METHOD_POST, corpo)


func gerar_codigo_sala() -> String:
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	var out := ""
	for i in 4:
		out += ALFABETO_CODIGO[rng.randi_range(0, ALFABETO_CODIGO.length() - 1)]
	return out


func _enfileirar_acao(nome: String, url: String, metodo: int, corpo: String = "") -> void:
	_fila_acoes.append({
		"nome": nome,
		"url": url,
		"metodo": metodo,
		"corpo": corpo
	})
	_processar_proxima_acao()


func _processar_proxima_acao() -> void:
	if _acao_em_curso or _fila_acoes.is_empty():
		return
	var item: Dictionary = _fila_acoes.pop_front()
	_acao_em_curso = true
	_acao_atual = str(item["nome"])
	var cabecalhos := PackedStringArray()
	if not str(item["corpo"]).is_empty():
		cabecalhos.append("Content-Type: application/json")
	var err := _http_acao.request(str(item["url"]), cabecalhos, int(item["metodo"]), str(item["corpo"]))
	if err != OK:
		_acao_em_curso = false
		_acao_atual = ""
		erro_rede.emit("Falha ao enviar '%s' (err=%d)." % [item["nome"], err])
		_processar_proxima_acao()


func criar_sala_roda(codigo: String = "") -> void:
	if id_token.is_empty():
		erro_rede.emit("Ainda não autenticado no Firebase.")
		return
	codigo_sala = (codigo if not codigo.is_empty() else gerar_codigo_sala()).to_upper()
	var agora_ms := int(Time.get_unix_time_from_system() * 1000.0)
	var payload := {
		"meta": {
			"estado": "LOBBY",
			"jogoAtivo": "roda_sorte",
			"vipUid": "",
			"pausado": false,
			"anfitriaoUid": uid,
			"criadaEm": agora_ms,
			"config": {
				"tema": "neon",
				"modoJogo": "classico",
				"totalRondas": 5,
				"filtro": "familiar",
				"modoFamilia": true,
				"modoTeste2": true,
				"modoTeste1": false
			}
		},
		"jogadores": {},
		"reacoes": {},
		"privado": {}
	}
	var url := "%s/salas/%s.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, id_token]
	_enfileirar_acao("criar_sala", url, HTTPClient.METHOD_PUT, JSON.stringify(payload))


func atualizar_meta(patch: Dictionary) -> void:
	if codigo_sala.is_empty() or id_token.is_empty():
		return
	var url := "%s/salas/%s/meta.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, id_token]
	_enfileirar_acao("patch_meta", url, HTTPClient.METHOD_PATCH, JSON.stringify(patch))


func atualizar_ronda(ronda_dict: Dictionary) -> void:
	if codigo_sala.is_empty() or id_token.is_empty():
		return
	var url := "%s/salas/%s/ronda.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, id_token]
	_enfileirar_acao("put_ronda", url, HTTPClient.METHOD_PUT, JSON.stringify(ronda_dict))


func atualizar_jogador(jog_uid: String, patch: Dictionary) -> void:
	if codigo_sala.is_empty() or id_token.is_empty() or jog_uid.is_empty():
		return
	var url := "%s/salas/%s/jogadores/%s.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, jog_uid, id_token]
	_enfileirar_acao("patch_jog", url, HTTPClient.METHOD_PATCH, JSON.stringify(patch))


func encerrar_sala() -> void:
	parar_escuta()
	if codigo_sala.is_empty() or id_token.is_empty():
		sala_encerrada.emit()
		return
	var url := "%s/salas/%s.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, id_token]
	_enfileirar_acao("apagar_sala", url, HTTPClient.METHOD_DELETE)


func iniciar_escuta() -> void:
	if not codigo_sala.is_empty():
		_poll_timer.start()
		_fazer_poll()


func parar_escuta() -> void:
	_poll_timer.stop()
	_poll_em_curso = false


func _fazer_poll() -> void:
	if _poll_em_curso or codigo_sala.is_empty() or id_token.is_empty():
		return
	if Time.get_unix_time_from_system() > token_expira_em - 60.0:
		_renovar_token()
		return
	_poll_em_curso = true
	var url := "%s/salas/%s.json?auth=%s" % [FIREBASE_DB_URL, codigo_sala, id_token]
	var err := _http_poll.request(url)
	if err != OK:
		_poll_em_curso = false


func _ao_terminar_auth(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	var texto := body.get_string_from_utf8()
	if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
		erro_rede.emit("Erro Firebase Auth (HTTP %d): %s" % [code, texto.left(180)])
		return
	var json = JSON.parse_string(texto)
	if typeof(json) != TYPE_DICTIONARY:
		erro_rede.emit("Resposta inválida do Firebase Auth.")
		return
	# signUp devolve idToken/localId/refreshToken; securetoken devolve id_token/user_id/refresh_token
	id_token = str(json.get("idToken", json.get("id_token", "")))
	uid = str(json.get("localId", json.get("user_id", "")))
	refresh_token = str(json.get("refreshToken", json.get("refresh_token", refresh_token)))
	var exp_seg := float(json.get("expiresIn", json.get("expires_in", 3600)))
	token_expira_em = Time.get_unix_time_from_system() + exp_seg
	if uid.is_empty() or id_token.is_empty():
		erro_rede.emit("Token Firebase em falta na resposta.")
		return
	autenticado.emit(uid)


func _ao_terminar_acao(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	var acao := _acao_atual
	_acao_atual = ""
	_acao_em_curso = false
	if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
		erro_rede.emit("Erro Firebase '%s' (HTTP %d): %s" % [acao, code, body.get_string_from_utf8().left(180)])
	elif acao == "criar_sala":
		sala_criada.emit(codigo_sala)
		iniciar_escuta()
	elif acao == "apagar_sala":
		codigo_sala = ""
		sala_encerrada.emit()
	_processar_proxima_acao()


func _ao_terminar_poll(result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
	_poll_em_curso = false
	if result != HTTPRequest.RESULT_SUCCESS or code < 200 or code >= 300:
		return
	var texto := body.get_string_from_utf8()
	if texto == "null" or texto.is_empty():
		return
	var json = JSON.parse_string(texto)
	if typeof(json) == TYPE_DICTIONARY:
		sala_atualizada.emit(json)
