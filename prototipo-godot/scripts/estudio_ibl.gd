class_name EstudioIBL
extends RefCounted
## Gera um mapa de ambiente (IBL Sky) de estúdio de TV em runtime (zero downloads).
## Dá reflexos reais de softbox ao ouro, titânio, plástico esmaltado e gemas
## mesmo com o fundo do SubViewport transparente.

static var _sky_cache: Sky = null


static func obter_sky() -> Sky:
	if _sky_cache != null:
		return _sky_cache

	var w := 256
	var h := 128
	var img := Image.create(w, h, false, Image.FORMAT_RGBAF)

	for y in h:
		var v := float(y) / float(h - 1) # 0 = topo (zénite), 1 = fundo
		for x in w:
			var u := float(x) / float(w - 1) # 0..1 azimute

			# Base escura de estúdio de TV
			var r := 0.03
			var g := 0.05
			var b := 0.11

			# Faixa suave no horizonte (luz de ciclorama)
			var hor := exp(-pow((v - 0.52) * 7.0, 2.0))
			r += 0.08 * hor
			g += 0.14 * hor
			b += 0.28 * hor

			# Softbox principal quente no topo-direita
			var d1 := Vector2((u - 0.28) * 3.2, (v - 0.18) * 4.0)
			var s1 := exp(-d1.length_squared() * 3.2)
			r += 3.4 * s1
			g += 3.0 * s1
			b += 2.2 * s1

			# Softbox fria (azul-ciano) à esquerda
			var d2 := Vector2((u - 0.72) * 3.0, (v - 0.28) * 3.5)
			var s2 := exp(-d2.length_squared() * 3.0)
			r += 1.0 * s2
			g += 2.4 * s2
			b += 3.6 * s2

			# Tira luminosa branca no topo (típica de estúdio de concurso)
			var strip := exp(-pow((v - 0.08) * 14.0, 2.0))
			r += 1.8 * strip
			g += 1.85 * strip
			b += 2.0 * strip

			# Reflexo dourado quente suave vindo de baixo/frente
			var d3 := Vector2((u - 0.5) * 2.0, (v - 0.78) * 4.5)
			var s3 := exp(-d3.length_squared() * 2.8)
			r += 0.85 * s3
			g += 0.65 * s3
			b += 0.28 * s3

			img.set_pixel(x, y, Color(r, g, b, 1.0))

	var tex := ImageTexture.create_from_image(img)
	var mat := PanoramaSkyMaterial.new()
	mat.panorama = tex
	var sky := Sky.new()
	sky.sky_material = mat
	_sky_cache = sky
	return sky


static func configurar_ambiente(env: Environment, glow_intensidade: float = 0.52) -> void:
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.sky = obter_sky()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_exposure = 1.05
	env.glow_enabled = true
	env.glow_intensity = glow_intensidade
	env.glow_bloom = 0.22
	env.glow_hdr_threshold = 0.92
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
