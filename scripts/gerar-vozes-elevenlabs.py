#!/usr/bin/env python3
"""
Gera os ficheiros MP3 da apresentadora Mila em PT-PT via API do ElevenLabs
e atualiza audio/mila/manifest.json.

Uso:
  export ELEVENLABS_API_KEY="sua_chave"
  python3 scripts/gerar-vozes-elevenlabs.py --list-voices
  python3 scripts/gerar-vozes-elevenlabs.py --voice-id <VOICE_ID> --overwrite
  python3 scripts/gerar-vozes-elevenlabs.py --voice-id <VOICE_ID> --test-only
"""
import argparse
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

API_BASE = "https://api.elevenlabs.io/v1"
OUT_DIR = Path("audio/mila")
MANIFEST_PATH = OUT_DIR / "manifest.json"
DEFAULT_MODEL = "eleven_multilingual_v2"


def api_key() -> str:
    key = (os.environ.get("ELEVENLABS_RAW_KEY") or os.environ.get("ELEVENLABS_API_KEY") or "").strip()
    if not key:
        print("ERRO: variável de ambiente ELEVENLABS_RAW_KEY / ELEVENLABS_API_KEY não definida.", file=sys.stderr)
        sys.exit(1)
    return key


def listar_vozes():
    req = urllib.request.Request(
        f"{API_BASE}/voices",
        headers={"xi-api-key": api_key(), "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    vozes = data.get("voices", [])
    for v in vozes:
        labels = v.get("labels") or {}
        print(
            f"{v.get('voice_id')} | {v.get('name')} | "
            f"gender={labels.get('gender', '-')} | "
            f"accent={labels.get('accent', '-')} | "
            f"lang={labels.get('language', '-')}"
        )


def carregar_lista_falas():
    """Reutiliza exatamente as chaves e textos do script gerar-vozes-mila.py."""
    script_path = Path(__file__).parent / "gerar-vozes-mila.py"
    ns = {}
    code = script_path.read_text(encoding="utf-8")
    # Remove o import de edge_tts para não depender desse pacote
    code = code.replace("import edge_tts", "")
    exec(compile(code, str(script_path), "exec"), ns)
    falas_extra = ns["FALAS_AUDIO_EXTRA"]
    carregar_eventos_js = ns["carregar_eventos_js"]
    sanitizar_texto = ns["sanitizar_texto"]

    eventos = carregar_eventos_js()
    itens = []

    teste_texto = falas_extra["__teste__"][0]
    itens.append(("__teste__", "__teste___0.mp3", teste_texto))

    for chave, bloco in eventos.items():
        pool = bloco.get("falas") or []
        estaticas = [sanitizar_texto(f) for f in pool if not re.search(r"\{\w+\}", f)]
        extras = [sanitizar_texto(f) for f in falas_extra.get(chave, [])]

        vistas = set()
        finais = []
        for t in (estaticas + extras):
            if t and t not in vistas:
                vistas.add(t)
                finais.append(t)

        for idx, texto in enumerate(finais):
            itens.append((chave, f"{chave}_{idx}.mp3", texto))

    return itens


def sintetizar(texto: str, voice_id: str, model_id: str, destino: Path, stability: float, similarity: float, style: float, speed: float):
    url = f"{API_BASE}/text-to-speech/{voice_id}?output_format=mp3_44100_64"
    payload = {
        "text": texto,
        "model_id": model_id,
        "voice_settings": {
            "stability": stability,
            "similarity_boost": similarity,
            "style": style,
            "use_speaker_boost": True,
            "speed": speed,
        },
    }
    body = json.dumps(payload).encode("utf-8")
    headers = {
        "xi-api-key": api_key(),
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }

    for tentativa in range(4):
        req = urllib.request.Request(url, data=body, headers=headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                audio_bytes = resp.read()
            if len(audio_bytes) > 500:
                destino.write_bytes(audio_bytes)
                return True
        except urllib.error.HTTPError as exc:
            detalhe = ""
            try:
                detalhe = exc.read().decode("utf-8", errors="ignore")[:300]
            except Exception:
                pass
            if exc.code in (409, 429) and tentativa < 3:
                time.sleep(2.0 * (tentativa + 1))
                continue
            print(f"[ERRO HTTP {exc.code}] {destino.name}: {detalhe}", file=sys.stderr)
            return False
        except Exception as exc:
            if tentativa < 3:
                time.sleep(1.5 * (tentativa + 1))
                continue
            print(f"[ERRO] {destino.name}: {exc}", file=sys.stderr)
            return False
    return False


def main():
    parser = argparse.ArgumentParser(description="Gerar vozes PT-PT da Mila com ElevenLabs")
    parser.add_argument("--list-voices", action="store_true", help="Listar vozes disponíveis na conta")
    parser.add_argument("--voice-id", default="", help="ID da voz ElevenLabs")
    parser.add_argument("--model-id", default=DEFAULT_MODEL, help=f"Modelo (padrão: {DEFAULT_MODEL})")
    parser.add_argument("--stability", type=float, default=0.45)
    parser.add_argument("--similarity", type=float, default=0.80)
    parser.add_argument("--style", type=float, default=0.35)
    parser.add_argument("--speed", type=float, default=1.08)
    parser.add_argument("--overwrite", action="store_true", help="Substituir MP3s existentes")
    parser.add_argument("--test-only", action="store_true", help="Gerar apenas 3 amostras em /tmp/eleven_test")
    args = parser.parse_args()

    if args.list_voices:
        listar_vozes()
        return

    if not args.voice_id:
        print("ERRO: indica --voice-id <ID> ou usa --list-voices.", file=sys.stderr)
        sys.exit(1)

    itens = carregar_lista_falas()
    total_chars = sum(len(t) for _, _, t in itens)

    if args.test_only:
        out_test = Path("/tmp/eleven_test")
        out_test.mkdir(parents=True, exist_ok=True)
        amostras = [
            ("teste_1.mp3", "Boa noite, família! Quem está pronto para começar o serão?"),
            ("teste_2.mp3", "Atenção que hoje ninguém sai deste sofá sem rir ou sem reclamar dos pontos!"),
            ("teste_3.mp3", "Bum! A bomba explodiu mesmo nas mãos! Que estrondo!"),
        ]
        for fname, texto in amostras:
            ok = sintetizar(texto, args.voice_id, args.model_id, out_test / fname, args.stability, args.similarity, args.style, args.speed)
            print(f"{'OK' if ok else 'FALHOU'}: {out_test / fname}")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"A gerar {len(itens)} MP3s ({total_chars} caracteres) com voice_id={args.voice_id}, model={args.model_id}, speed={args.speed}...", flush=True)

    from concurrent.futures import ThreadPoolExecutor, as_completed

    def processar(item):
        chave, fname, texto = item
        destino = OUT_DIR / fname
        if args.overwrite or not destino.exists() or destino.stat().st_size <= 500:
            ok = sintetizar(texto, args.voice_id, args.model_id, destino, args.stability, args.similarity, args.style, args.speed)
        else:
            ok = True
        valido = bool(ok and destino.exists() and destino.stat().st_size > 500)
        return (chave, fname, texto, valido)

    resultados = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs = [pool.submit(processar, it) for it in itens]
        for i, fut in enumerate(as_completed(futs), 1):
            resultados.append(fut.result())
            if i % 25 == 0 or i == len(itens):
                validos_ate_agora = sum(1 for r in resultados if r[3])
                print(f"Progresso: {i}/{len(itens)} (válidos: {validos_ate_agora})", flush=True)

    # Mantém a ordem original no manifest.json
    ok_map = {(c, f): ok for c, f, _, ok in resultados}
    manifest = {}
    ok_count = 0
    for chave, fname, texto in itens:
        if ok_map.get((chave, fname)):
            manifest.setdefault(chave, []).append({"file": fname, "texto": texto})
            ok_count += 1

    with open(MANIFEST_PATH, "w", encoding="utf-8") as fp:
        json.dump(manifest, fp, ensure_ascii=False, indent=2)

    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3") if p.stat().st_size > 500)
    print(f"Concluído: {len(manifest)} chaves, {ok_count}/{len(itens)} MP3s válidos, {total_bytes / (1024 * 1024):.2f} MB em {OUT_DIR}/", flush=True)


if __name__ == "__main__":
    main()
