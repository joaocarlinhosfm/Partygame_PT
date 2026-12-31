# Proxy seguro ElevenLabs para a apresentadora Mila (Cloudflare Worker)

Permite dizer **o nome dos jogadores ao vivo** com a **mesma voz ElevenLabs** (`1T9hb6ADcySyE2kxk3zl`), mantendo as frases sem variáveis nos **252 MP3s pré-gravados** (0 créditos, instantâneas).

## Como publicar (grátis até 100.000 pedidos/dia)

### Opção A — Pelo painel da Cloudflare (sem instalar nada)
1. Cria conta gratuita em [dash.cloudflare.com](https://dash.cloudflare.com).
2. Vai a **Workers & Pages** → **Create** → **Create Worker** (nome: `mila-tts`).
3. Cola o conteúdo de [`mila-tts-worker.js`](./mila-tts-worker.js) e faz **Deploy**.
4. Em **Settings → Variables and Secrets**, adiciona:
   - `ELEVENLABS_API_KEY` (**Secret**): a tua chave `sk_...` da ElevenLabs.
   - `VOICE_ID` (opcional): `1T9hb6ADcySyE2kxk3zl`.
   - `MODEL_ID` (opcional): `eleven_flash_v2_5` (mais barato e rápido).
   - `ALLOWED_ORIGIN` (opcional): `https://joaocarlinhosfm.github.io`.
5. Copia o URL gerado (ex.: `https://mila-tts.SEU-SUBDOMINIO.workers.dev`).
6. No jogo (**Definições → Proxy voz ao vivo**), cola esse URL e guarda!

### Opção B — Via Wrangler CLI
```bash
cd cloudflare-worker
npx wrangler secret put ELEVENLABS_API_KEY
npx wrangler deploy
```

## Segurança e custos
- A `ELEVENLABS_API_KEY` **nunca** sai da Cloudflare (não fica no GitHub Pages nem no APK).
- Pedidos estão limitados a **260 caracteres** e ao `ALLOWED_ORIGIN`.
- **Dupla cache:** tanto na Cloudflare (`caches.default`, 30 dias) como na TV/browser (memória local) — frases repetidas com o mesmo nome não voltam a gastar créditos.
- Se o Worker falhar ou os créditos acabarem, o jogo cai automaticamente nos MP3s de estúdio (sem nome) ou no `AndroidTTS`.
