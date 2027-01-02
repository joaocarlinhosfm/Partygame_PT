shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;

// Shader procedural PBR para as 18 fatias da Roda da Sorte 3D.
// Diferencia claramente cada tipo de fatia especial com padrões de concurso de TV:
//   0 = pontos normais (esmalte profundo + moldura interior dourada + brilho lacado)
//   1 = BANCARROTA (riscas diagonais vermelho/obsidiana de perigo)
//   2 = PERDE A VEZ (riscas diagonais aço/ardósia prateadas)
//   3 = 2× DOBRO (raios de sol dourados metálicos animados)
//   4 = ESCUDO (padrão losango esmeralda metálico)
//   5 = 1000 JACKPOT (rubi profundo + raios dourados)

uniform vec4 cor_base : source_color = vec4(0.02, 0.36, 0.62, 1.0);
uniform float raio_max = 3.2;
uniform int tipo_fatia = 0;
uniform float tempo = 0.0;

varying vec3 pos_local;
varying vec3 norm_local;

void vertex() {
	pos_local = VERTEX;
	norm_local = NORMAL;
}

void fragment() {
	float r = clamp(length(pos_local.xz) / max(raio_max, 0.01), 0.0, 1.0);
	float ang = atan(pos_local.x, -pos_local.z);
	bool e_topo = norm_local.y > 0.5;

	// Cor base aprofundada para nunca lavar sob a luz de estúdio (garante contraste das letras)
	vec3 col = cor_base.rgb * 0.68;
	float met = 0.22;
	float rough = 0.26;
	vec3 emiss = vec3(0.0);

	if (tipo_fatia == 1) {
		// BANCARROTA: riscas diagonais vermelho intenso / preto obsidiana
		float d = sin((pos_local.x * 7.5 + pos_local.z * 7.5));
		float risca = smoothstep(-0.12, 0.12, d);
		col = mix(vec3(0.04, 0.04, 0.06), vec3(0.58, 0.04, 0.06), risca);
		met = 0.35;
		rough = 0.24;
		emiss = vec3(0.24, 0.01, 0.02) * risca;
	} else if (tipo_fatia == 2) {
		// PERDE A VEZ: riscas diagonais aço escuro / ardósia
		float d = sin((pos_local.x * 7.0 - pos_local.z * 7.0));
		float risca = smoothstep(-0.15, 0.15, d);
		col = mix(vec3(0.09, 0.12, 0.18), vec3(0.26, 0.32, 0.42), risca);
		met = 0.48;
		rough = 0.30;
	} else if (tipo_fatia == 3) {
		// 2× DOBRO: ouro rico metálico com raios sunburst animados
		float raios = 0.5 + 0.5 * sin(ang * 26.0 + tempo * 2.4);
		float pulso = smoothstep(0.35, 0.9, raios);
		col = mix(vec3(0.62, 0.38, 0.02), vec3(0.95, 0.72, 0.08), mix(0.35, 1.0, pulso));
		met = 0.68;
		rough = 0.18;
		emiss = vec3(0.28, 0.18, 0.02) * (0.35 + pulso * 0.4);
	} else if (tipo_fatia == 4) {
		// ESCUDO: verde esmeralda profundo com padrão losango metálico
		float losango = sin(pos_local.x * 11.0) * sin(pos_local.z * 11.0);
		float pad = smoothstep(-0.1, 0.25, losango);
		col = mix(vec3(0.02, 0.26, 0.20), vec3(0.05, 0.52, 0.38), pad);
		met = 0.42;
		rough = 0.22;
		emiss = vec3(0.02, 0.18, 0.12) * pad;
	} else if (tipo_fatia == 5) {
		// 1000 JACKPOT: rubi profundo com raios dourados quentes
		float raios = 0.5 + 0.5 * sin(ang * 28.0 - tempo * 2.0);
		float pulso = smoothstep(0.4, 0.92, raios);
		col = mix(vec3(0.48, 0.03, 0.14), vec3(0.84, 0.56, 0.08), pulso * 0.38);
		met = 0.44;
		rough = 0.18;
		emiss = vec3(0.32, 0.06, 0.08) * (0.3 + pulso * 0.35);
	} else {
		// Pontos normais: esmalte rico com gradiente radial e micro-bisel
		float prof = smoothstep(0.18, 0.85, r);
		col = cor_base.rgb * mix(0.46, 0.82, prof);
		// Leve brilho dourado na extremidade exterior
		float ponta = smoothstep(0.88, 0.99, r);
		col = mix(col, col * 1.18 + vec3(0.04, 0.03, 0.01), ponta * 0.35);
	}

	if (e_topo) {
		// Friso dourado interior decorativo perto do medalhão central
		float anel_int = exp(-pow((r - 0.27) * 58.0, 2.0));
		col = mix(col, vec3(0.95, 0.78, 0.28), anel_int * 0.82);

		// Sombra sutil junto ao aro exterior para dar profundidade de peça encaixada
		float cava_ext = smoothstep(0.94, 1.0, r);
		col *= (1.0 - cava_ext * 0.35);
	} else {
		// Lateral vertical da fatia mais escura e metálica para realçar espessura 3D
		col *= 0.55;
		met = 0.5;
		rough = 0.32;
	}

	ALBEDO = col;
	METALLIC = met;
	ROUGHNESS = rough;
	SPECULAR = 0.78;
	EMISSION = emiss;
}
