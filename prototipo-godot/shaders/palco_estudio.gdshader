shader_type spatial;
render_mode cull_back, specular_schlick_ggx;

// Chão de palco de estúdio em obsidiana escovada com anéis luminosos concêntricos.

uniform vec4 cor_chao : source_color = vec4(0.035, 0.055, 0.125, 1.0);
uniform vec4 cor_anel : source_color = vec4(0.22, 0.82, 1.0, 1.0);
uniform float raio_max = 4.6;
uniform float tempo = 0.0;

varying vec3 pos_local;

void vertex() {
	pos_local = VERTEX;
}

void fragment() {
	float r = length(pos_local.xz) / max(raio_max, 0.01);

	// Ranhuras concêntricas muito subtis de metal/acrílico escovado
	float escovado = 0.5 + 0.5 * sin(r * 110.0);
	vec3 col = cor_chao.rgb * mix(0.88, 1.12, escovado * 0.35);

	// Dois anéis finos emissores de palco
	float a1 = exp(-pow((r - 0.96) * 48.0, 2.0));
	float a2 = exp(-pow((r - 0.72) * 58.0, 2.0));
	float pulso = 0.82 + 0.18 * sin(tempo * 2.6);
	vec3 emis = cor_anel.rgb * (a1 * 1.35 + a2 * 0.38) * pulso;

	// Reflexo radial central suave
	float centro = exp(-r * r * 3.0);
	col += vec3(0.04, 0.07, 0.14) * centro;

	ALBEDO = col;
	METALLIC = 0.62;
	ROUGHNESS = mix(0.2, 0.34, clamp(r, 0.0, 1.0));
	SPECULAR = 0.8;
	EMISSION = emis;
}
