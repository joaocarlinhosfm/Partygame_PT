class_name RodaDados
extends RefCounted
## Dados estáticos, fatias, normalização PT-PT e construção do painel 4×14 da Roda da Sorte.

const VOGAIS := ["A", "E", "I", "O", "U"]
const CONSOANTES := [
	"B", "C", "D", "F", "G", "H", "J", "K", "L", "M",
	"N", "P", "Q", "R", "S", "T", "V", "W", "X", "Y", "Z"
]

const FATIAS_PREMIOS := [
	{"id": "p100", "tipo": "pontos", "valor": 100, "rotulo": "100", "cor": "#0284c7", "texto": "#ffffff"},
	{"id": "p250", "tipo": "pontos", "valor": 250, "rotulo": "250", "cor": "#16a34a", "texto": "#ffffff"},
	{"id": "p400", "tipo": "pontos", "valor": 400, "rotulo": "400", "cor": "#d97706", "texto": "#ffffff"},
	{"id": "perde", "tipo": "perde", "valor": 0, "rotulo": "PERDE A VEZ", "cor": "#475569", "texto": "#ffffff"},
	{"id": "p150", "tipo": "pontos", "valor": 150, "rotulo": "150", "cor": "#7c3aed", "texto": "#ffffff"},
	{"id": "p600", "tipo": "pontos", "valor": 600, "rotulo": "600", "cor": "#0d9488", "texto": "#ffffff"},
	{"id": "p300", "tipo": "pontos", "valor": 300, "rotulo": "300", "cor": "#2563eb", "texto": "#ffffff"},
	{"id": "p500", "tipo": "pontos", "valor": 500, "rotulo": "500", "cor": "#e11d48", "texto": "#ffffff"},
	{"id": "dobro", "tipo": "dobro", "valor": 0, "rotulo": "2× DOBRO", "cor": "#facc15", "texto": "#0f172a"},
	{"id": "p200", "tipo": "pontos", "valor": 200, "rotulo": "200", "cor": "#0891b2", "texto": "#ffffff"},
	{"id": "p800", "tipo": "pontos", "valor": 800, "rotulo": "800", "cor": "#9333ea", "texto": "#ffffff"},
	{"id": "p350", "tipo": "pontos", "valor": 350, "rotulo": "350", "cor": "#65a30d", "texto": "#ffffff"},
	{"id": "banca", "tipo": "bancarrota", "valor": 0, "rotulo": "BANCARROTA", "cor": "#111827", "texto": "#f87171"},
	{"id": "p450", "tipo": "pontos", "valor": 450, "rotulo": "450", "cor": "#ea580c", "texto": "#ffffff"},
	{"id": "p1000", "tipo": "pontos", "valor": 1000, "rotulo": "1000", "cor": "#be123c", "texto": "#fef08a"},
	{"id": "escudo", "tipo": "escudo", "valor": 200, "rotulo": "ESCUDO", "cor": "#10b981", "texto": "#052e16"},
	{"id": "p750", "tipo": "pontos", "valor": 750, "rotulo": "750", "cor": "#db2777", "texto": "#ffffff"},
	{"id": "p900", "tipo": "pontos", "valor": 900, "rotulo": "900", "cor": "#4f46e5", "texto": "#ffffff"}
]

const MAPA_ACENTOS := {
	"Á": "A", "À": "A", "Â": "A", "Ã": "A", "Ä": "A",
	"á": "A", "à": "A", "â": "A", "ã": "A", "ä": "A",
	"É": "E", "È": "E", "Ê": "E", "Ë": "E",
	"é": "E", "è": "E", "ê": "E", "ë": "E",
	"Í": "I", "Ì": "I", "Î": "I", "Ï": "I",
	"í": "I", "ì": "I", "î": "I", "ï": "I",
	"Ó": "O", "Ò": "O", "Ô": "O", "Õ": "O", "Ö": "O",
	"ó": "O", "ò": "O", "ô": "O", "õ": "O", "ö": "O",
	"Ú": "U", "Ù": "U", "Û": "U", "Ü": "U",
	"ú": "U", "ù": "U", "û": "U", "ü": "U",
	"Ç": "C", "ç": "C"
}


static func carregar_paineis() -> Array:
	var f := FileAccess.open("res://data/paineis_roda.json", FileAccess.READ)
	if f == null:
		return [{"id": "fallback", "tema": "Serão em Família", "frase": "SERÃO EM FAMÍLIA"}]
	var json = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(json) == TYPE_ARRAY and not json.is_empty():
		return json
	return [{"id": "fallback", "tema": "Serão em Família", "frase": "SERÃO EM FAMÍLIA"}]


static func letra_base(ch: String) -> String:
	if ch.is_empty():
		return ""
	var c := ch[0]
	if MAPA_ACENTOS.has(c):
		return str(MAPA_ACENTOS[c])
	var u := c.to_upper()
	var code := u.unicode_at(0)
	if code >= 65 and code <= 90:
		return u
	return ""


static func normalizar_texto(texto: String) -> String:
	var out := ""
	for i in texto.length():
		var b := letra_base(texto[i])
		if not b.is_empty():
			out += b
		elif texto[i] == " " or texto[i] == "-":
			if not out.is_empty() and out[out.length() - 1] != " ":
				out += " "
	return out.strip_edges()


static func solucao_confere(tentativa: String, solucao: String) -> bool:
	var a := normalizar_texto(tentativa)
	var b := normalizar_texto(solucao)
	return not a.is_empty() and a == b


static func construir_matriz(frase: String, max_cols: int = 14) -> Array:
	var palavras := frase.strip_edges().split(" ", false)
	var linhas_txt: Array[String] = []
	var atual := ""
	for p in palavras:
		var teste := p if atual.is_empty() else "%s %s" % [atual, p]
		if teste.length() <= max_cols:
			atual = teste
		else:
			if not atual.is_empty():
				linhas_txt.append(atual)
			atual = p.left(max_cols)
	if not atual.is_empty():
		linhas_txt.append(atual)

	var matriz: Array = []
	for ln in linhas_txt:
		var celulas: Array = []
		var pad_esq := int((max_cols - ln.length()) / 2)
		for _i in pad_esq:
			celulas.append({"tipo": "vazio", "ch": "", "base": "", "revelada": true})
		for i in ln.length():
			var ch := ln[i].to_upper()
			var base := letra_base(ch)
			if ch == " ":
				celulas.append({"tipo": "vazio", "ch": "", "base": "", "revelada": true})
			elif base.is_empty():
				celulas.append({"tipo": "simbolo", "ch": ch, "base": "", "revelada": true})
			else:
				celulas.append({"tipo": "letra", "ch": ch, "base": base, "revelada": false})
		while celulas.size() < max_cols:
			celulas.append({"tipo": "vazio", "ch": "", "base": "", "revelada": true})
		matriz.append(celulas)
	return matriz


static func serializar_grelha_publica(matriz: Array, destacadas: Array = []) -> Array:
	var out: Array = []
	for r in matriz.size():
		var linha: Array = matriz[r]
		var pub_linha: Array = []
		for c in linha.size():
			var cel: Dictionary = linha[c]
			var chave := "%d_%d" % [r, c]
			var dest := destacadas.has(chave)
			if cel["tipo"] == "vazio":
				pub_linha.append({"t": "v", "c": "", "r": true, "d": false})
			elif cel["tipo"] == "simbolo":
				pub_linha.append({"t": "s", "c": cel["ch"], "r": true, "d": false})
			else:
				pub_linha.append({"t": "l", "c": cel["ch"] if cel["revelada"] else "", "r": bool(cel["revelada"]), "d": dest})
		out.append(pub_linha)
	return out


static func obter_texto_mascarado(matriz: Array) -> String:
	var linhas: Array[String] = []
	for linha in matriz:
		var s := ""
		for cel in linha:
			if cel["tipo"] == "vazio":
				s += " "
			elif cel["tipo"] == "simbolo":
				s += str(cel["ch"])
			else:
				s += str(cel["ch"]) if cel["revelada"] else "•"
		linhas.append(s.strip_edges())
	return " / ".join(linhas)


static func contar_restantes(matriz: Array) -> Dictionary:
	var consoantes := 0
	var vogais := 0
	for linha in matriz:
		for cel in linha:
			if cel["tipo"] == "letra" and not cel["revelada"]:
				if VOGAIS.has(cel["base"]):
					vogais += 1
				else:
					consoantes += 1
	return {"consoantes": consoantes, "vogais": vogais, "total": consoantes + vogais}
