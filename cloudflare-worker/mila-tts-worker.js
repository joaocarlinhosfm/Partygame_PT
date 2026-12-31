// ==========================================================================
// CLOUDFLARE WORKER — PROXY SEGURO ELEVENLABS PARA A APRESENTADORA MILA
// ==========================================================================
// Variáveis de ambiente / Secrets a configurar na Cloudflare:
//   ELEVENLABS_API_KEY  (Secret obrigatório — chave sk_... da ElevenLabs)
//   VOICE_ID            (Opcional — padrão: 1T9hb6ADcySyE2kxk3zl)
//   MODEL_ID            (Opcional — padrão: eleven_flash_v2_5)
//   ALLOWED_ORIGIN      (Opcional — padrão: https://joaocarlinhosfm.github.io)
//   CLIENT_TOKEN        (Opcional — se definido, exige cabeçalho X-Mila-Token)

const DEFAULT_VOICE_ID = "1T9hb6ADcySyE2kxk3zl";
const DEFAULT_MODEL_ID = "eleven_flash_v2_5";
const DEFAULT_ALLOWED_ORIGIN = "https://joaocarlinhosfm.github.io";
const MAX_TEXT_LEN = 260;

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGIN || DEFAULT_ALLOWED_ORIGIN).trim();
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowOrigin =
    allowed === "*" ? "*" : (origin === allowed || isLocal ? origin : allowed);

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Mila-Token",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function jsonResp(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export default {
  async fetch(request, env, ctx) {
    const cors = corsHeaders(request, env);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return jsonResp({ ok: true, voiceId: env.VOICE_ID || DEFAULT_VOICE_ID }, 200, cors);
    }

    if (request.method !== "POST" || (url.pathname !== "/" && url.pathname !== "/tts")) {
      return jsonResp({ error: "Not found" }, 404, cors);
    }

    if (!env.ELEVENLABS_API_KEY) {
      return jsonResp({ error: "ELEVENLABS_API_KEY não configurada" }, 500, cors);
    }

    // Proteção opcional por token partilhado
    if (env.CLIENT_TOKEN) {
      const token = request.headers.get("X-Mila-Token") || "";
      if (token !== env.CLIENT_TOKEN) {
        return jsonResp({ error: "Unauthorized" }, 401, cors);
      }
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResp({ error: "JSON inválido" }, 400, cors);
    }

    const texto = String(body?.text || "").replace(/\s+/g, " ").trim();
    if (!texto || texto.length > MAX_TEXT_LEN) {
      return jsonResp(
        { error: `Texto inválido (1-${MAX_TEXT_LEN} caracteres).` },
        400,
        cors
      );
    }

    const voiceId = String(env.VOICE_ID || DEFAULT_VOICE_ID).trim();
    const modelId = String(env.MODEL_ID || DEFAULT_MODEL_ID).trim();
    const speed = Math.min(1.2, Math.max(0.85, Number(body?.speed) || 1.06));
    const stability = Math.min(1, Math.max(0, Number(body?.stability) || 0.45));
    const similarity = Math.min(1, Math.max(0, Number(body?.similarity_boost) || 0.8));
    const style = Math.min(1, Math.max(0, Number(body?.style) || 0.25));

    // Cache na edge da Cloudflare por hash (repetições não gastam créditos!)
    const cacheKeyHash = await sha256Hex(`${voiceId}|${modelId}|${speed}|${texto}`);
    const cacheReq = new Request(`https://cache.mila-tts.local/${cacheKeyHash}.mp3`, { method: "GET" });
    const cache = caches.default;
    const hit = await cache.match(cacheReq);
    if (hit) {
      return new Response(hit.body, {
        status: 200,
        headers: {
          ...cors,
          "Content-Type": "audio/mpeg",
          "Cache-Control": "public, max-age=2592000",
          "X-Mila-Cache": "HIT",
        },
      });
    }

    const elevenUrl = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_64`;
    let upstream;
    try {
      upstream = await fetch(elevenUrl, {
        method: "POST",
        headers: {
          "xi-api-key": env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg",
        },
        body: JSON.stringify({
          text: texto,
          model_id: modelId,
          voice_settings: {
            stability,
            similarity_boost: similarity,
            style,
            use_speaker_boost: true,
            speed,
          },
        }),
      });
    } catch {
      return jsonResp({ error: "Falha ao contactar ElevenLabs" }, 502, cors);
    }

    if (!upstream.ok) {
      return jsonResp(
        { error: "Erro ElevenLabs", status: upstream.status },
        upstream.status === 429 ? 429 : 502,
        cors
      );
    }

    const audioBuf = await upstream.arrayBuffer();
    const audioHeaders = {
      ...cors,
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=2592000",
      "X-Mila-Cache": "MISS",
    };

    const cacheResp = new Response(audioBuf.slice(0), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=2592000",
      },
    });
    ctx.waitUntil(cache.put(cacheReq, cacheResp));

    return new Response(audioBuf, { status: 200, headers: audioHeaders });
  },
};
