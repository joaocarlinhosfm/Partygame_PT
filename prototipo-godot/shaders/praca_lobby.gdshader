shader_type canvas_item;

// Recria fielmente o fundo e o chão em grelha de perspetiva (.lobby-praca e .lobby-praca-chao)
// da versão web do Serão em Família (praça estilo Wii / Mii Plaza).

uniform float tempo = 0.0;

void fragment() {
	vec2 uv = UV;

	// Fundo base vertical: céu escuro subtil até ao horizonte (34%) e chão mais escuro em baixo
	vec3 c_topo = vec3(0.059, 0.086, 0.165);
	vec3 c_horiz = vec3(0.071, 0.106, 0.204);
	vec3 c_chao_sup = vec3(0.078, 0.114, 0.212);
	vec3 c_chao_inf = vec3(0.051, 0.078, 0.153);

	float h_split = 0.34;
	vec3 col;
	if (uv.y < h_split) {
		col = mix(c_topo, c_horiz, uv.y / h_split);
	} else {
		col = mix(c_chao_sup, c_chao_inf, (uv.y - h_split) / (1.0 - h_split));
	}

	// Spotlight ciano radial suave no topo (rgba(56, 189, 248, 0.14))
	vec2 d_spot = (uv - vec2(0.5, 0.08)) / vec2(0.46, 0.36);
	float spot = exp(-dot(d_spot, d_spot) * 1.45);
	col += vec3(0.22, 0.74, 0.97) * spot * 0.13;

	// Grelha de perspetiva no chão (uv.y >= 0.32)
	if (uv.y >= 0.32) {
		float t = (uv.y - 0.32) / 0.68;
		float z = 1.0 / max(t + 0.12, 0.08);
		float x = (uv.x - 0.5) * z * 1.55;

		float gx = abs(fract(x * 1.15) - 0.5);
		float gz = abs(fract(z * 0.85) - 0.5);
		float lw_x = 0.018 * clamp(z * 0.35, 0.5, 1.6);
		float lw_z = 0.022 * clamp(z * 0.35, 0.5, 1.6);

		float linha_x = 1.0 - smoothstep(lw_x * 0.5, lw_x * 1.4, gx);
		float linha_z = 1.0 - smoothstep(lw_z * 0.5, lw_z * 1.4, gz);
		float grelha = max(linha_x, linha_z);

		// Fade suave no horizonte e na base (mask-image da web)
		float mask = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.86, 1.0, t));
		col = mix(col, vec3(0.58, 0.64, 0.72), grelha * mask * 0.26);
	}

	COLOR = vec4(col, 1.0);
}
