class_name QRCodeUI
extends Control
## Gerador puro de QR Code em GDScript (Byte mode, ECC Nível L, Versões 1..5).
## Gera um código QR 100% real e lido por telemóveis dentro de uma moldura branca arredondada,
## sem qualquer dependência externa nem acesso à rede.

var _matriz: Array = []
var _tamanho: int = 0
var _texto: String = ""


func definir_texto(texto: String) -> void:
	if texto == _texto and not _matriz.is_empty():
		return
	_texto = texto
	_matriz = _gerar_qr(texto.to_utf8_buffer())
	_tamanho = _matriz.size()
	queue_redraw()


func _draw() -> void:
	var lado := minf(size.x, size.y)
	draw_rect(Rect2(Vector2.ZERO, size), Color.WHITE)
	if _tamanho <= 0:
		return
	var margem := 2.0
	var total := float(_tamanho) + margem * 2.0
	var mod := lado / total
	var ox := (size.x - lado) * 0.5
	var oy := (size.y - lado) * 0.5
	for r in _tamanho:
		var row: Array = _matriz[r]
		for c in _tamanho:
			if bool(row[c]):
				draw_rect(Rect2(ox + (float(c) + margem) * mod, oy + (float(r) + margem) * mod, mod + 0.35, mod + 0.35), Color(0.06, 0.08, 0.14))


# --- Tabelas ECC Nível L (Versões 1..5, até 106 bytes) ---
const CAPACIDADE_BYTES: Array[int] = [0, 17, 32, 53, 78, 106]
const DATA_CW: Array[int] = [0, 19, 34, 55, 80, 108]
const ECC_CW: Array[int] = [0, 7, 10, 15, 20, 26]
const ALINHAMENTO: Array = [
	[],
	[],
	[6, 18],
	[6, 22],
	[6, 26],
	[6, 30]
]


func _escolher_versao(n_bytes: int) -> int:
	for v in range(1, 6):
		if n_bytes <= CAPACIDADE_BYTES[v]:
			return v
	return 5


func _gf_init() -> Dictionary:
	var exp_t: Array[int] = []
	var log_t: Array[int] = []
	exp_t.resize(512)
	log_t.resize(256)
	var x := 1
	for i in 255:
		exp_t[i] = x
		log_t[x] = i
		x <<= 1
		if (x & 256) != 0:
			x ^= 285
	for i in range(255, 512):
		exp_t[i] = exp_t[i - 255]
	return {"exp": exp_t, "log": log_t}


func _gf_mul(a: int, b: int, gf: Dictionary) -> int:
	if a == 0 or b == 0:
		return 0
	return gf["exp"][gf["log"][a] + gf["log"][b]]


func _rs_gen(n: int, gf: Dictionary) -> Array[int]:
	var poly: Array[int] = [1]
	for i in n:
		var nxt: Array[int] = []
		nxt.resize(poly.size() + 1)
		nxt.fill(0)
		var raiz: int = gf["exp"][i]
		for j in poly.size():
			nxt[j] ^= poly[j]
			nxt[j + 1] ^= _gf_mul(poly[j], raiz, gf)
		poly = nxt
	return poly


func _rs_encode(dados: Array[int], ecc_len: int) -> Array[int]:
	var gf := _gf_init()
	var gen := _rs_gen(ecc_len, gf)
	var rem: Array[int] = []
	rem.resize(ecc_len)
	rem.fill(0)
	for d in dados:
		var factor := d ^ rem[0]
		rem.remove_at(0)
		rem.append(0)
		for j in ecc_len:
			rem[j] ^= _gf_mul(gen[j + 1], factor, gf)
	return rem


func _push_bits(bits: Array[int], valor: int, n: int) -> void:
	for i in range(n - 1, -1, -1):
		bits.append((valor >> i) & 1)


func _gerar_qr(bytes: PackedByteArray) -> Array:
	var ver := _escolher_versao(bytes.size())
	var max_b := CAPACIDADE_BYTES[ver]
	var usados := bytes.slice(0, mini(bytes.size(), max_b))
	var dim := ver * 4 + 17

	var bits: Array[int] = []
	_push_bits(bits, 4, 4) # Byte mode
	_push_bits(bits, usados.size(), 8)
	for b in usados:
		_push_bits(bits, int(b), 8)
	var total_bits := DATA_CW[ver] * 8
	for _i in mini(4, total_bits - bits.size()):
		bits.append(0)
	while bits.size() % 8 != 0:
		bits.append(0)

	var cw: Array[int] = []
	for i in range(0, bits.size(), 8):
		var v := 0
		for j in 8:
			v = (v << 1) | bits[i + j]
		cw.append(v)
	var pads: Array[int] = [0xEC, 0x11]
	var pi := 0
	while cw.size() < DATA_CW[ver]:
		cw.append(pads[pi % 2])
		pi += 1

	var ecc := _rs_encode(cw, ECC_CW[ver])
	var todos: Array[int] = []
	todos.append_array(cw)
	todos.append_array(ecc)

	var mat: Array = []
	var func_mask: Array = []
	for _r in dim:
		var row: Array = []
		var frow: Array = []
		row.resize(dim)
		frow.resize(dim)
		row.fill(false)
		frow.fill(false)
		mat.append(row)
		func_mask.append(frow)

	var set_func := func(r: int, c: int, val: bool):
		if r >= 0 and r < dim and c >= 0 and c < dim:
			mat[r][c] = val
			func_mask[r][c] = true

	# Padrões de localização (finders)
	for origin: Vector2i in [Vector2i(0, 0), Vector2i(0, dim - 7), Vector2i(dim - 7, 0)]:
		for dr in range(-1, 8):
			for dc in range(-1, 8):
				var rr: int = origin.x + dr
				var cc: int = origin.y + dc
				if rr < 0 or rr >= dim or cc < 0 or cc >= dim:
					continue
				var inside := dr >= 0 and dr < 7 and dc >= 0 and dc < 7
				var dark := inside and (dr == 0 or dr == 6 or dc == 0 or dc == 6 or (dr >= 2 and dr <= 4 and dc >= 2 and dc <= 4))
				set_func.call(rr, cc, dark)

	# Padrões de alinhamento
	var aligns: Array = ALINHAMENTO[ver]
	for ar in aligns:
		for ac in aligns:
			if (ar == 6 and ac == 6) or (ar == 6 and ac == aligns[-1]) or (ar == aligns[-1] and ac == 6):
				continue
			for dr in range(-2, 3):
				for dc in range(-2, 3):
					var dark := maxi(absi(dr), absi(dc)) != 1
					set_func.call(int(ar) + dr, int(ac) + dc, dark)

	# Linhas de temporização
	for i in range(8, dim - 8):
		set_func.call(6, i, i % 2 == 0)
		set_func.call(i, 6, i % 2 == 0)

	# Módulo escuro obrigatório
	set_func.call(dim - 8, 8, true)

	# Reservar bits de formato
	for i in 9:
		if not bool(func_mask[8][i]):
			set_func.call(8, i, false)
		if not bool(func_mask[i][8]):
			set_func.call(i, 8, false)
	for i in 8:
		set_func.call(8, dim - 1 - i, false)
	for i in 7:
		set_func.call(dim - 1 - i, 8, false)

	# Inserir bits em zigzag
	var bit_idx := 0
	var total_stream_bits := todos.size() * 8
	var right := dim - 1
	while right >= 1:
		if right == 6:
			right = 5
		for vert in dim:
			for j in 2:
				var c := right - j
				var upward := ((right + 1) & 2) == 0
				var r := (dim - 1 - vert) if upward else vert
				if not bool(func_mask[r][c]) and bit_idx < total_stream_bits:
					var byte_v := todos[bit_idx >> 3]
					var bit_v := ((byte_v >> (7 - (bit_idx & 7))) & 1) == 1
					# Máscara 0: (r + c) % 2 == 0
					if (r + c) % 2 == 0:
						bit_v = not bit_v
					mat[r][c] = bit_v
					bit_idx += 1
		right -= 2

	# Informação de formato ECC L + Máscara 0 (0b111011111000100 = 0x77C4)
	var fmt := 0x77C4
	for i in 15:
		var b := ((fmt >> i) & 1) == 1
		if i < 6:
			set_func.call(i, 8, b)
		elif i < 8:
			set_func.call(i + 1, 8, b)
		else:
			set_func.call(dim - 15 + i, 8, b)
		if i < 8:
			set_func.call(8, dim - 1 - i, b)
		elif i < 9:
			set_func.call(8, 15 - i, b)
		else:
			set_func.call(8, 14 - i, b)

	return mat
