shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;

// Shader de esmalte radial para as 18 fatias da Roda da Sorte.
// Dá gradiente de profundidade (mais rico no centro, mais luminoso no rebordo),
// bisel subtil nas margens e verniz tipo peça de concurso de TV.

uniform vec4 cor_base : source_color = vec4(0.02, 0.52, 0.78, 1.0);
uniform float raio_max = 3.2;

varying vec3 pos_local;

void vertex() {
	pos_local = VERTEX;
}

void fragment() {
	float r = clamp(length(pos_local.xz) / max(raio_max, 0.01), 0.0, 1.0);

	// Gradiente radial rico: centro ligeiramente mais profundo, zona dos números viva, rebordo quente
	float sombra_centro = smoothstep(0.0, 0.35, r);
	float brilho_borda = smoothstep(0.78, 0.98, r);
	vec3 col = cor_base.rgb * mix(0.62, 1.12, sombra_centro);
	col = mix(col, col * 1.26 + vec3(0.06, 0.05, 0.03), brilho_borda * 0.45);

	// Faixa fina acetinada a 0.32 do raio (moldura interior decorativa)
	float anel_int = exp(-pow((r - 0.28) * 65.0, 2.0));
	col = mix(col, vec3(1.0, 0.88, 0.48), anel_int * 0.45);

	// Leve brilho tipo verniz / lacado
	ALBEDO = col;
	METALLIC = 0.16;
	ROUGHNESS = mix(0.24, 0.14, brilho_borda);
	SPECULAR = 0.72;
	EMISSION = col * (0.08 + brilho_borda * 0.14);
}
