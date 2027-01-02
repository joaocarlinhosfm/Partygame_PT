class_name Avatar3D
extends Node3D
## Avatar 3D modular estilizado (estilo concurso de TV / Fall Guys / Mii).
## Suporta os 12 animais, 8 cores e 6 acessórios enviados pela PWA jogar.html,
## além de piscar olhos e 5 animações: idle, acenar, vez_ativa, festa e triste.

const ANIMAIS_VALIDOS := ["🦊", "🐻", "🐙", "🦁", "🐸", "🐼", "🦄", "🐧", "🐯", "🦖", "🐝", "🦉"]

var _raiz_anim: Node3D
var _corpo: Node3D
var _cabeca: Node3D
var _braco_esq: Node3D
var _braco_dir: Node3D
var _olho_esq: MeshInstance3D
var _olho_dir: MeshInstance3D
var _label_nome: Label3D

var _anim_atual: String = "idle"
var _tempo: float = 0.0
var _tempo_piscar: float = 2.0
var _a_piscar: float = 0.0
var _tempo_acenar: float = 0.0
var _chave_atual: String = ""


func _ready() -> void:
	_tempo = randf() * 6.0
	_tempo_piscar = 1.5 + randf() * 3.0


func configurar(dados: Dictionary, mostrar_nome: bool = true, vip: bool = false) -> void:
	var avatar := str(dados.get("avatar", "🦊"))
	if not ANIMAIS_VALIDOS.has(avatar):
		avatar = "🦊"
	var cor_hex := str(dados.get("cor", "#38bdf8"))
	var acessorio := str(dados.get("acessorio", "nenhum"))
	var nome := str(dados.get("nome", "Jogador"))
	var nova_chave := "%s|%s|%s|%s|%s|%s" % [avatar, cor_hex, acessorio, nome, str(mostrar_nome), str(vip)]
	if nova_chave == _chave_atual and _raiz_anim != null:
		return
	_chave_atual = nova_chave

	for f in get_children():
		f.queue_free()

	_raiz_anim = Node3D.new()
	add_child(_raiz_anim)

	var cor_roupa := Color(cor_hex)
	var cor_pele := _cor_base_animal(avatar)

	var mat_roupa := _mat_brilho(cor_roupa, 0.24, 0.22)
	var mat_pele := _mat_brilho(cor_pele, 0.3, 0.08)
	var mat_branco := _mat_brilho(Color(0.97, 0.97, 0.99), 0.28, 0.05)
	var mat_preto := _mat_brilho(Color(0.06, 0.07, 0.1), 0.16, 0.25)
	var mat_bochecha := _mat_brilho(Color(1.0, 0.56, 0.62, 0.8), 0.5, 0.0)

	# Sombra de contacto suave no chão para assentar a personagem no palco
	var sombra := MeshInstance3D.new()
	var sm := CylinderMesh.new()
	sm.top_radius = 0.46
	sm.bottom_radius = 0.46
	sm.height = 0.015
	sm.radial_segments = 24
	var mat_sombra := StandardMaterial3D.new()
	mat_sombra.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mat_sombra.albedo_color = Color(0.0, 0.0, 0.0, 0.48)
	mat_sombra.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	sombra.mesh = sm
	sombra.material_override = mat_sombra
	sombra.position.y = 0.01
	add_child(sombra)

	# --- Base circular estilo peão de tabuleiro (igual à versão web) ---
	var mat_prata := _mat_brilho(Color(0.84, 0.87, 0.92), 0.22, 0.78)
	var base_cor := MeshInstance3D.new()
	var bc_mesh := CylinderMesh.new()
	bc_mesh.top_radius = 0.42
	bc_mesh.bottom_radius = 0.47
	bc_mesh.height = 0.08
	bc_mesh.radial_segments = 28
	base_cor.mesh = bc_mesh
	base_cor.material_override = mat_roupa
	base_cor.position.y = 0.04
	_raiz_anim.add_child(base_cor)

	var base_aro := MeshInstance3D.new()
	var ba_mesh := TorusMesh.new()
	ba_mesh.inner_radius = 0.36
	ba_mesh.outer_radius = 0.44
	ba_mesh.rings = 28
	ba_mesh.ring_segments = 10
	base_aro.mesh = ba_mesh
	base_aro.material_override = mat_prata
	base_aro.position.y = 0.08
	_raiz_anim.add_child(base_aro)

	# --- Corpo / hoodie na cor do jogador ---
	_corpo = Node3D.new()
	_corpo.position = Vector3(0.0, 0.12, 0.0)
	_raiz_anim.add_child(_corpo)

	var torso := MeshInstance3D.new()
	var torso_mesh := CapsuleMesh.new()
	torso_mesh.radius = 0.34
	torso_mesh.height = 0.86
	torso.mesh = torso_mesh
	torso.material_override = mat_roupa
	torso.position.y = 0.42
	_corpo.add_child(torso)

	# Barriga clara estilizada
	var barriga := MeshInstance3D.new()
	var barriga_mesh := SphereMesh.new()
	barriga_mesh.radius = 0.23
	barriga_mesh.height = 0.42
	barriga.mesh = barriga_mesh
	barriga.material_override = mat_branco
	barriga.position = Vector3(0.0, 0.38, 0.21)
	barriga.scale = Vector3(0.95, 1.0, 0.52)
	_corpo.add_child(barriga)

	# Listras extras para Tigre e Abelha
	if avatar == "🐝":
		var mat_stripe := _mat_brilho(Color(0.09, 0.09, 0.11), 0.35, 0.1)
		for sy in [0.28, 0.48]:
			var faixa := MeshInstance3D.new()
			var fm := CylinderMesh.new()
			fm.top_radius = 0.345
			fm.bottom_radius = 0.345
			fm.height = 0.08
			faixa.mesh = fm
			faixa.material_override = mat_stripe
			faixa.position.y = sy
			_corpo.add_child(faixa)
		_adicionar_asas_abelha(_corpo)

	# --- Braços articulados ---
	_braco_esq = _criar_braco(-1.0, mat_roupa, mat_pele)
	_braco_dir = _criar_braco(1.0, mat_roupa, mat_pele)
	_corpo.add_child(_braco_esq)
	_corpo.add_child(_braco_dir)

	# --- Cabeça ---
	_cabeca = Node3D.new()
	_cabeca.position = Vector3(0.0, 1.04, 0.0)
	_raiz_anim.add_child(_cabeca)

	var cab_mesh := SphereMesh.new()
	cab_mesh.radius = 0.44
	cab_mesh.height = 0.84
	var cab_inst := MeshInstance3D.new()
	cab_inst.mesh = cab_mesh
	cab_inst.material_override = mat_pele
	cab_inst.scale = Vector3(1.06, 0.96, 1.0)
	_cabeca.add_child(cab_inst)

	# Olhos expressivos com brilho
	var olho_mesh := SphereMesh.new()
	olho_mesh.radius = 0.072
	olho_mesh.height = 0.144
	var brilho_mesh := SphereMesh.new()
	brilho_mesh.radius = 0.025
	brilho_mesh.height = 0.05

	var y_olho := 0.16 if avatar == "🐸" else 0.05
	_olho_esq = MeshInstance3D.new()
	_olho_esq.mesh = olho_mesh
	_olho_esq.material_override = mat_preto
	_olho_esq.position = Vector3(-0.17, y_olho, 0.39)
	_cabeca.add_child(_olho_esq)

	_olho_dir = MeshInstance3D.new()
	_olho_dir.mesh = olho_mesh
	_olho_dir.material_override = mat_preto
	_olho_dir.position = Vector3(0.17, y_olho, 0.39)
	_cabeca.add_child(_olho_dir)

	for ox in [-0.15, 0.19]:
		var b := MeshInstance3D.new()
		b.mesh = brilho_mesh
		b.material_override = mat_branco
		b.position = Vector3(ox, y_olho + 0.026, 0.445)
		_cabeca.add_child(b)

	# Bochechas rosadas
	var boch_mesh := SphereMesh.new()
	boch_mesh.radius = 0.068
	boch_mesh.height = 0.11
	for side in [-1.0, 1.0]:
		var boch := MeshInstance3D.new()
		boch.mesh = boch_mesh
		boch.material_override = mat_bochecha
		boch.position = Vector3(side * 0.27, -0.07, 0.36)
		boch.scale = Vector3(1.15, 0.65, 0.45)
		_cabeca.add_child(boch)

	# Detalhes característicos de cada um dos 12 animais
	_adicionar_detalhes_animal(avatar, mat_pele, mat_branco, mat_preto)

	# Acessório escolhido no telemóvel
	_adicionar_acessorio(acessorio)

	# Nome + Coroa VIP flutuante por cima
	if mostrar_nome:
		_label_nome = Label3D.new()
		_label_nome.text = "%s%s" % ["👑 " if vip else "", nome]
		_label_nome.font_size = 42
		_label_nome.pixel_size = 0.0085
		_label_nome.billboard = BaseMaterial3D.BILLBOARD_ENABLED
		_label_nome.modulate = Color(1.0, 0.88, 0.28) if vip else Color.WHITE
		_label_nome.outline_size = 8
		_label_nome.outline_modulate = Color(0.02, 0.04, 0.1, 0.9)
		_label_nome.position = Vector3(0.0, 2.22, 0.0)
		add_child(_label_nome)


func _criar_braco(lado: float, mat_roupa: StandardMaterial3D, mat_pele: StandardMaterial3D) -> Node3D:
	var pivo := Node3D.new()
	pivo.position = Vector3(lado * 0.37, 0.66, 0.0)
	var braco := MeshInstance3D.new()
	var bm := CapsuleMesh.new()
	bm.radius = 0.1
	bm.height = 0.38
	braco.mesh = bm
	braco.material_override = mat_roupa
	braco.position = Vector3(lado * 0.06, -0.14, 0.0)
	braco.rotation.z = lado * 0.25
	pivo.add_child(braco)

	var mao := MeshInstance3D.new()
	var mm := SphereMesh.new()
	mm.radius = 0.105
	mm.height = 0.21
	mao.mesh = mm
	mao.material_override = mat_pele
	mao.position = Vector3(lado * 0.12, -0.32, 0.0)
	pivo.add_child(mao)
	return pivo


func _cor_base_animal(avatar: String) -> Color:
	match avatar:
		"🦊": return Color(0.96, 0.45, 0.14)
		"🐻": return Color(0.55, 0.34, 0.18)
		"🐙": return Color(0.88, 0.28, 0.46)
		"🦁": return Color(0.95, 0.72, 0.22)
		"🐸": return Color(0.28, 0.78, 0.32)
		"🐼": return Color(0.96, 0.97, 0.98)
		"🦄": return Color(0.96, 0.88, 0.98)
		"🐧": return Color(0.14, 0.18, 0.28)
		"🐯": return Color(0.98, 0.56, 0.12)
		"🦖": return Color(0.24, 0.72, 0.38)
		"🐝": return Color(0.98, 0.84, 0.16)
		"🦉": return Color(0.56, 0.4, 0.26)
		_: return Color(0.96, 0.45, 0.14)


func _adicionar_detalhes_animal(avatar: String, mat_pele: StandardMaterial3D, mat_branco: StandardMaterial3D, mat_preto: StandardMaterial3D) -> void:
	match avatar:
		"🦊", "🐯", "🦄":
			var orelha_m := CylinderMesh.new()
			orelha_m.top_radius = 0.0
			orelha_m.bottom_radius = 0.14
			orelha_m.height = 0.28
			for side in [-1.0, 1.0]:
				var o := MeshInstance3D.new()
				o.mesh = orelha_m
				o.material_override = mat_pele
				o.position = Vector3(side * 0.28, 0.44, -0.04)
				o.rotation.z = -side * 0.28
				_cabeca.add_child(o)
			if avatar == "🦄":
				var chifre := MeshInstance3D.new()
				var cm := CylinderMesh.new()
				cm.top_radius = 0.0
				cm.bottom_radius = 0.075
				cm.height = 0.36
				chifre.mesh = cm
				chifre.material_override = _mat_brilho(Color(1.0, 0.86, 0.22), 0.22, 0.75)
				chifre.position = Vector3(0.0, 0.54, 0.14)
				chifre.rotation.x = 0.32
				_cabeca.add_child(chifre)
			_adicionar_focinho(mat_branco, mat_preto)
		"🐻", "🐼", "🦁":
			var om := SphereMesh.new()
			om.radius = 0.13
			om.height = 0.26
			for side in [-1.0, 1.0]:
				var o := MeshInstance3D.new()
				o.mesh = om
				o.material_override = mat_preto if avatar == "🐼" else mat_pele
				o.position = Vector3(side * 0.34, 0.38, -0.04)
				_cabeca.add_child(o)
			if avatar == "🐼":
				var patch_m := SphereMesh.new()
				patch_m.radius = 0.12
				patch_m.height = 0.18
				for side in [-1.0, 1.0]:
					var p := MeshInstance3D.new()
					p.mesh = patch_m
					p.material_override = mat_preto
					p.position = Vector3(side * 0.17, 0.05, 0.34)
					p.scale = Vector3(1.15, 0.95, 0.45)
					_cabeca.add_child(p)
			if avatar == "🦁":
				var juba := MeshInstance3D.new()
				var jm := TorusMesh.new()
				jm.inner_radius = 0.34
				jm.outer_radius = 0.56
				juba.mesh = jm
				juba.material_override = _mat_brilho(Color(0.68, 0.36, 0.12), 0.65, 0.0)
				juba.rotation.x = PI * 0.5
				juba.position.z = -0.06
				_cabeca.add_child(juba)
			_adicionar_focinho(mat_branco, mat_preto)
		"🐙":
			var tm := CapsuleMesh.new()
			tm.radius = 0.075
			tm.height = 0.28
			for i in 6:
				var ang := float(i) / 6.0 * TAU
				var t := MeshInstance3D.new()
				t.mesh = tm
				t.material_override = mat_pele
				t.position = Vector3(sin(ang) * 0.34, 0.12, cos(ang) * 0.34)
				t.rotation = Vector3(cos(ang) * 0.6, 0.0, -sin(ang) * 0.6)
				_corpo.add_child(t)
		"🐸":
			var fm := SphereMesh.new()
			fm.radius = 0.15
			fm.height = 0.3
			for side in [-1.0, 1.0]:
				var f := MeshInstance3D.new()
				f.mesh = fm
				f.material_override = mat_pele
				f.position = Vector3(side * 0.2, 0.32, 0.18)
				_cabeca.add_child(f)
		"🐧", "🦉":
			var bico := MeshInstance3D.new()
			var bm := CylinderMesh.new()
			bm.top_radius = 0.0
			bm.bottom_radius = 0.095
			bm.height = 0.22
			bico.mesh = bm
			bico.material_override = _mat_brilho(Color(0.98, 0.64, 0.1), 0.38, 0.05)
			bico.position = Vector3(0.0, -0.04, 0.44)
			bico.rotation.x = PI * 0.5
			_cabeca.add_child(bico)
			if avatar == "🦉":
				for side in [-1.0, 1.0]:
					var t := MeshInstance3D.new()
					var tm := CylinderMesh.new()
					tm.top_radius = 0.0
					tm.bottom_radius = 0.09
					tm.height = 0.22
					t.mesh = tm
					t.material_override = _mat_brilho(Color(0.38, 0.24, 0.14), 0.6, 0.0)
					t.position = Vector3(side * 0.28, 0.42, -0.04)
					t.rotation.z = -side * 0.4
					_cabeca.add_child(t)
		"🦖":
			var crista_m := BoxMesh.new()
			crista_m.size = Vector3(0.11, 0.14, 0.12)
			var mat_c := _mat_brilho(Color(0.95, 0.78, 0.18), 0.4, 0.05)
			for i in 3:
				var c := MeshInstance3D.new()
				c.mesh = crista_m
				c.material_override = mat_c
				c.position = Vector3(0.0, 0.44 - float(i) * 0.08, -0.08 - float(i) * 0.18)
				c.rotation.x = 0.45
				_cabeca.add_child(c)
			_adicionar_focinho(_mat_brilho(Color(0.45, 0.86, 0.48), 0.45, 0.0), mat_preto)
		"🐝":
			var ant_m := CapsuleMesh.new()
			ant_m.radius = 0.025
			ant_m.height = 0.22
			for side in [-1.0, 1.0]:
				var a := MeshInstance3D.new()
				a.mesh = ant_m
				a.material_override = mat_preto
				a.position = Vector3(side * 0.16, 0.48, 0.04)
				a.rotation.z = -side * 0.35
				_cabeca.add_child(a)


func _adicionar_focinho(mat_claro: StandardMaterial3D, mat_nariz: StandardMaterial3D) -> void:
	var foc := MeshInstance3D.new()
	var fm := SphereMesh.new()
	fm.radius = 0.16
	fm.height = 0.22
	foc.mesh = fm
	foc.material_override = mat_claro
	foc.position = Vector3(0.0, -0.1, 0.38)
	foc.scale = Vector3(1.15, 0.85, 0.65)
	_cabeca.add_child(foc)

	var nariz := MeshInstance3D.new()
	var nm := SphereMesh.new()
	nm.radius = 0.052
	nm.height = 0.09
	nariz.mesh = nm
	nariz.material_override = mat_nariz
	nariz.position = Vector3(0.0, -0.05, 0.47)
	_cabeca.add_child(nariz)


func _adicionar_asas_abelha(pai: Node3D) -> void:
	var mat_asa := StandardMaterial3D.new()
	mat_asa.albedo_color = Color(0.86, 0.96, 1.0, 0.58)
	mat_asa.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_asa.roughness = 0.2
	var am := SphereMesh.new()
	am.radius = 0.22
	am.height = 0.4
	for side in [-1.0, 1.0]:
		var asa := MeshInstance3D.new()
		asa.mesh = am
		asa.material_override = mat_asa
		asa.position = Vector3(side * 0.28, 0.54, -0.3)
		asa.scale = Vector3(0.65, 1.0, 0.2)
		asa.rotation.z = -side * 0.45
		pai.add_child(asa)


func _adicionar_acessorio(acessorio: String) -> void:
	match acessorio:
		"oculos":
			var mat_oc := _mat_brilho(Color(0.05, 0.06, 0.1), 0.15, 0.85)
			var lente_m := BoxMesh.new()
			lente_m.size = Vector3(0.24, 0.15, 0.06)
			for side in [-1.0, 1.0]:
				var l := MeshInstance3D.new()
				l.mesh = lente_m
				l.material_override = mat_oc
				l.position = Vector3(side * 0.17, 0.06, 0.43)
				_cabeca.add_child(l)
			var ponte := MeshInstance3D.new()
			var pm := BoxMesh.new()
			pm.size = Vector3(0.14, 0.035, 0.04)
			ponte.mesh = pm
			ponte.material_override = _mat_brilho(Color(0.95, 0.78, 0.2), 0.2, 0.9)
			ponte.position = Vector3(0.0, 0.08, 0.44)
			_cabeca.add_child(ponte)
		"coroa":
			var mat_ouro := _mat_brilho(Color(1.0, 0.82, 0.16), 0.22, 0.88)
			var base := MeshInstance3D.new()
			var bm := CylinderMesh.new()
			bm.top_radius = 0.22
			bm.bottom_radius = 0.2
			bm.height = 0.18
			base.mesh = bm
			base.material_override = mat_ouro
			base.position = Vector3(0.0, 0.48, 0.0)
			_cabeca.add_child(base)
			var p_mesh := CylinderMesh.new()
			p_mesh.top_radius = 0.0
			p_mesh.bottom_radius = 0.075
			p_mesh.height = 0.18
			for i in 5:
				var ang := float(i) / 5.0 * TAU
				var ponta := MeshInstance3D.new()
				ponta.mesh = p_mesh
				ponta.material_override = mat_ouro
				ponta.position = Vector3(sin(ang) * 0.17, 0.62, cos(ang) * 0.17)
				_cabeca.add_child(ponta)
		"cartola":
			var mat_ct := _mat_brilho(Color(0.07, 0.07, 0.1), 0.35, 0.2)
			var aba := MeshInstance3D.new()
			var am := CylinderMesh.new()
			am.top_radius = 0.34
			am.bottom_radius = 0.34
			am.height = 0.05
			aba.mesh = am
			aba.material_override = mat_ct
			aba.position = Vector3(0.0, 0.42, 0.0)
			_cabeca.add_child(aba)
			var copa := MeshInstance3D.new()
			var cm := CylinderMesh.new()
			cm.top_radius = 0.24
			cm.bottom_radius = 0.22
			cm.height = 0.42
			copa.mesh = cm
			copa.material_override = mat_ct
			copa.position = Vector3(0.0, 0.64, 0.0)
			_cabeca.add_child(copa)
			var fita := MeshInstance3D.new()
			var fm := CylinderMesh.new()
			fm.top_radius = 0.23
			fm.bottom_radius = 0.23
			fm.height = 0.07
			fita.mesh = fm
			fita.material_override = _mat_brilho(Color(0.88, 0.14, 0.24), 0.35, 0.15)
			fita.position = Vector3(0.0, 0.48, 0.0)
			_cabeca.add_child(fita)
		"laco":
			var mat_l := _mat_brilho(Color(0.98, 0.28, 0.56), 0.32, 0.08)
			var laco_g := Node3D.new()
			laco_g.position = Vector3(0.28, 0.4, 0.14)
			laco_g.rotation.z = -0.35
			var l_mesh := SphereMesh.new()
			l_mesh.radius = 0.11
			l_mesh.height = 0.16
			for side in [-1.0, 1.0]:
				var asa := MeshInstance3D.new()
				asa.mesh = l_mesh
				asa.material_override = mat_l
				asa.position.x = side * 0.11
				asa.scale = Vector3(1.1, 0.85, 0.5)
				laco_g.add_child(asa)
			var centro := MeshInstance3D.new()
			var c_mesh := SphereMesh.new()
			c_mesh.radius = 0.065
			centro.mesh = c_mesh
			centro.material_override = _mat_brilho(Color(1.0, 0.82, 0.24), 0.28, 0.5)
			laco_g.add_child(centro)
			_cabeca.add_child(laco_g)
		"auriculares":
			var mat_ar := _mat_brilho(Color(0.14, 0.18, 0.26), 0.3, 0.5)
			var mat_esp := _mat_brilho(Color(0.22, 0.82, 1.0), 0.38, 0.15)
			var arco := MeshInstance3D.new()
			var am := TorusMesh.new()
			am.inner_radius = 0.42
			am.outer_radius = 0.49
			arco.mesh = am
			arco.material_override = mat_ar
			arco.position = Vector3(0.0, 0.1, 0.0)
			_cabeca.add_child(arco)
			var fone_m := CylinderMesh.new()
			fone_m.top_radius = 0.16
			fone_m.bottom_radius = 0.16
			fone_m.height = 0.12
			for side in [-1.0, 1.0]:
				var f := MeshInstance3D.new()
				f.mesh = fone_m
				f.material_override = mat_esp
				f.position = Vector3(side * 0.46, 0.04, 0.0)
				f.rotation.z = PI * 0.5
				_cabeca.add_child(f)


func definir_animacao(nome_anim: String) -> void:
	_anim_atual = nome_anim
	if nome_anim == "acenar":
		_tempo_acenar = 2.4


func _mat_brilho(cor: Color, rugosidade: float, metalico: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = cor
	m.roughness = rugosidade
	m.metallic = metalico
	return m


func _process(delta: float) -> void:
	if _raiz_anim == null:
		return
	_tempo += delta

	# Piscar olhos natural
	_tempo_piscar -= delta
	if _tempo_piscar <= 0.0:
		_a_piscar = 0.14
		_tempo_piscar = 2.4 + randf() * 3.2
	if _a_piscar > 0.0:
		_a_piscar -= delta
		var esc_y := 0.12 if _a_piscar > 0.0 else 1.0
		if _olho_esq != null:
			_olho_esq.scale.y = esc_y
		if _olho_dir != null:
			_olho_dir.scale.y = esc_y

	if _anim_atual == "acenar":
		_tempo_acenar -= delta
		if _tempo_acenar <= 0.0:
			_anim_atual = "idle"

	match _anim_atual:
		"festa":
			_raiz_anim.position.y = absf(sin(_tempo * 8.0)) * 0.42
			_raiz_anim.rotation.y = sin(_tempo * 4.0) * 0.18
			_braco_esq.rotation.z = 2.55 + sin(_tempo * 12.0) * 0.25
			_braco_dir.rotation.z = -2.55 - sin(_tempo * 12.0) * 0.25
			_cabeca.rotation.z = sin(_tempo * 6.0) * 0.12
		"acenar":
			_raiz_anim.position.y = absf(sin(_tempo * 5.0)) * 0.16
			_raiz_anim.rotation.y = 0.0
			_braco_dir.rotation.z = -2.45 + sin(_tempo * 14.0) * 0.35
			_braco_esq.rotation.z = 0.15
			_cabeca.rotation.z = sin(_tempo * 6.0) * 0.08
		"vez_ativa":
			_raiz_anim.position.y = absf(sin(_tempo * 5.5)) * 0.2
			_raiz_anim.rotation.y = sin(_tempo * 2.5) * 0.12
			_braco_esq.rotation.z = 0.35 + sin(_tempo * 5.5) * 0.18
			_braco_dir.rotation.z = -0.35 - sin(_tempo * 5.5) * 0.18
			_cabeca.rotation.z = 0.0
		"triste":
			_raiz_anim.position.y = -0.05
			_raiz_anim.rotation.y = 0.0
			_cabeca.rotation.y = sin(_tempo * 7.5) * 0.22
			_cabeca.rotation.x = 0.22
			_braco_esq.rotation.z = -0.05
			_braco_dir.rotation.z = 0.05
		_:
			# idle suave
			_raiz_anim.position.y = sin(_tempo * 2.4) * 0.05
			_raiz_anim.rotation.y = sin(_tempo * 1.1) * 0.08
			_braco_esq.rotation.z = sin(_tempo * 2.4) * 0.08
			_braco_dir.rotation.z = -sin(_tempo * 2.4) * 0.08
			_cabeca.rotation.x = 0.0
			_cabeca.rotation.y = 0.0
			_cabeca.rotation.z = sin(_tempo * 1.5) * 0.04
