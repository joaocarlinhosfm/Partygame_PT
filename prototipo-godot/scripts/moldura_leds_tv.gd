class_name MolduraLedsTV
extends Control
## Desenha uma coroa de lâmpadas LED douradas/brancas a correr suavemente à volta
## da moldura do painel de letras (estilo concurso de TV em horário nobre).
## 1 único passe de _draw() -> custo mínimo mesmo em Android TV.

var _tempo: float = 0.0
var modo_relampago: bool = false


func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


func _process(delta: float) -> void:
	if not is_visible_in_tree():
		return
	_tempo += delta
	queue_redraw()


func _draw() -> void:
	var w := size.x
	var h := size.y
	if w < 80.0 or h < 80.0:
		return

	var pad := 11.0
	var espaco := 46.0
	var pts: Array[Vector2] = []

	# Topo (esquerda -> direita)
	var nx := maxi(4, int((w - pad * 2.0) / espaco))
	for i in nx + 1:
		pts.append(Vector2(lerpf(pad, w - pad, float(i) / float(nx)), pad))
	# Direita (cima -> baixo)
	var ny := maxi(3, int((h - pad * 2.0) / espaco))
	for i in range(1, ny + 1):
		pts.append(Vector2(w - pad, lerpf(pad, h - pad, float(i) / float(ny))))
	# Base (direita -> esquerda)
	for i in range(1, nx + 1):
		pts.append(Vector2(lerpf(w - pad, pad, float(i) / float(nx)), h - pad))
	# Esquerda (baixo -> cima)
	for i in range(1, ny):
		pts.append(Vector2(pad, lerpf(h - pad, pad, float(i) / float(ny))))

	var vel := 11.0 if modo_relampago else 5.2
	for i in pts.size():
		var p: Vector2 = pts[i]
		var wave := 0.5 + 0.5 * sin(_tempo * vel - float(i) * 0.55)
		var cor_halo := Color(1.0, 0.38, 0.16, 0.18 + wave * 0.36) if modo_relampago else Color(1.0, 0.82, 0.2, 0.14 + wave * 0.32)
		var cor_miolo := Color(1.0, 0.9, 0.65, 0.55 + wave * 0.45) if modo_relampago else Color(1.0, 0.96, 0.78, 0.42 + wave * 0.58)
		draw_circle(p, 7.5 + wave * 2.5, cor_halo)
		draw_circle(p, 3.6 + wave * 0.9, cor_miolo)
