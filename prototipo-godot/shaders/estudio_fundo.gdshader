shader_type canvas_item;
// Fundo animado de estúdio de concurso de TV (Godot 4 gl_compatibility)
// Ciclorama azul-índigo profundo com holofotes dourados e cianos a varrer suavemente.

uniform float tempo : hint_range(0.0, 10000.0) = 0.0;
uniform vec4 cor_topo : source_color = vec4(0.035, 0.055, 0.145, 1.0);
uniform vec4 cor_base : source_color = vec4(0.015, 0.025, 0.075, 1.0);
uniform vec4 cor_luz_ouro : source_color = vec4(0.98, 0.78, 0.18, 1.0);
uniform vec4 cor_luz_ciano : source_color = vec4(0.18, 0.72, 0.98, 1.0);
uniform float intensidade_luz : hint_range(0.0, 1.0) = 0.24;

void fragment() {
	vec2 uv = UV;

	// Gradiente vertical de estúdio
	vec3 col = mix(cor_topo.rgb, cor_base.rgb, smoothstep(0.0, 1.0, uv.y));

	// Brilho radial central (palco atrás do painel e da roda)
	vec2 c = uv - vec2(0.5, 0.42);
	c.x *= 1.35;
	float halo = exp(-dot(c, c) * 3.8);
	col += vec3(0.07, 0.14, 0.28) * halo;

	// Holofote dourado a varrer a partir do topo-esquerdo
	float a1 = -0.35 + sin(tempo * 0.28) * 0.18;
	vec2 d1 = uv - vec2(0.12, -0.15);
	float p1 = abs(d1.x * cos(a1) - d1.y * sin(a1));
	float f1 = exp(-p1 * p1 * 18.0) * smoothstep(1.1, 0.0, uv.y);
	col += cor_luz_ouro.rgb * f1 * intensidade_luz * 0.72;

	// Holofote ciano a varrer a partir do topo-direito
	float a2 = 0.35 + cos(tempo * 0.22 + 1.2) * 0.18;
	vec2 d2 = uv - vec2(0.88, -0.15);
	float p2 = abs(d2.x * cos(a2) - d2.y * sin(a2));
	float f2 = exp(-p2 * p2 * 18.0) * smoothstep(1.1, 0.0, uv.y);
	col += cor_luz_ciano.rgb * f2 * intensidade_luz * 0.65;

	// Faixa luminosa subtil no horizonte do palco
	float horiz = exp(-pow((uv.y - 0.82) * 8.0, 2.0));
	col += vec3(0.12, 0.22, 0.42) * horiz * 0.35;

	// Vinheta suave nos cantos para focar atenção no ecrã
	vec2 v = uv - 0.5;
	float vig = smoothstep(0.95, 0.28, length(v * vec2(1.15, 1.05)));
	col *= mix(0.62, 1.0, vig);

	COLOR = vec4(col, 1.0);
}
