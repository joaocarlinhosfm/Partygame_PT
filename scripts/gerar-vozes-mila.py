#!/usr/bin/env python3
"""
Gera os ficheiros MP3 pré-gravados da apresentadora Mila em PT-PT (edge-tts)
e o manifesto JSON em audio/mila/manifest.json.

Uso:
  pip install edge-tts
  python3 scripts/gerar-vozes-mila.py
"""
import asyncio
import json
import os
import re
import subprocess
from pathlib import Path

import edge_tts

VOICE = "pt-PT-RaquelNeural"
OUT_DIR = Path("audio/mila")
MANIFEST_PATH = OUT_DIR / "manifest.json"
CONCURRENCY = 2

# Falas de estúdio (sem placeholders dinâmicos) para eventos que dependem de {nome}, {casa}, {valor}, etc.
# O balão no ecrã continua a mostrar a frase dinâmica completa com o nome real do jogador.
FALAS_AUDIO_EXTRA = {
    "__teste__": [
        "Boa noite, família! Quem está pronto para começar o serão?",
    ],
    "vip_entrou": [
        "Olha o nosso VIP! Chegou primeiro e mandou logo no comando. Respeitem a chefia!",
        "Temos VIP na sala! Já assumiu o controlo do serão!",
        "Aplausos para quem entrou à velocidade da luz e ficou com a coroa VIP!",
        "Acaba de chegar a chefia do comando! Não abusem da sorte!",
    ],
    "jogador_entrou": [
        "Atenção que entrou mais alguém na sala! Agora é que a coisa aquece!",
        "Bem-vindo ao palco! Alguém esconda as mentiras!",
        "Mais um craque na sala! Já temos mesa composta para a confusão!",
        "Palmas para quem acaba de aterrar no estúdio diretamente do sofá!",
        "Aí vem reforço! O nível de caos acabou de subir!",
    ],
    "resposta_rapida": [
        "Uau, respondeu num piscar de olhos! Ou sabe tudo ou carregou à sorte!",
        "Que rapidez! Nem deixou a pergunta arrefecer!",
        "Velocidade máxima! Agora falta saber se foi genial ou precipitado!",
        "Nem pensou duas vezes! Admiro a coragem, duvido do resultado!",
    ],
    "falta_um": [
        "Estamos todos a olhar para ti! Não precisas de escrever um romance!",
        "Falta só uma pessoa! Força nisso que o relógio está a contar!",
        "Toda a sala à espera... sem pressão, claro!",
        "Anda lá, o relógio não espera por inspiração divina! Despacha isso!",
    ],
    "qf_unanimidade": [
        "Unanimidade total na sala! A família falou e não deixou margem para dúvidas!",
        "Toda a gente votou no mesmo! Isto já parece reunião de condomínio!",
        "Decisão unânime! Nem sequer houve discussão!",
    ],
    "qf_autovoto": [
        "Que confiança! Votou em si próprio sem pestanejar!",
        "Amor próprio ao mais alto nível! A votar em casa mesmo!",
        "Olha a lata, votou no próprio nome!",
    ],
    "qf_vencedor": [
        "A família decidiu! A coroa desta ronda já tem dono!",
        "Temos vencedor claro! Ninguém escapa ao veredicto do sofá!",
        "A votação fechou e o resultado está no ecrã!",
    ],
    "mp_enganou": [
        "Caiu direitinho na armadilha! Que grande mentira!",
        "Enganou tudo e todos com categoria! Palma para esta aldrabice!",
        "Que jogada de mestre! Até eu acreditei nessa!",
    ],
    "tabela": [
        "Vamos espreitar a classificação! Quem está a mandar no serão?",
        "Hora da tabela! Alguém está a suar frio nesse sofá!",
        "Contas feitas e pontos somados! Olhem lá para o topo da tabela!",
    ],
    "podio": [
        "E temos grande campeão do serão! Palmas de pé na sala!",
        "A noite tem vencedor oficial! Respeitem a coroa!",
        "Fim de jogo e glória eterna no sofá! Muitos parabéns!",
    ],
    "rs_sorteio": [
        "A roda parou e já temos quem começa! Prepara-te para rodar!",
        "Sorteio feito! A sorte decidiu o primeiro a entrar em campo!",
        "Já sabemos quem dá o pontapé de saída nesta ronda!",
    ],
    "rs_bancarrota": [
        "Banca rota! Ai que dor no coração!",
        "Limpou a conta toda! A roda não perdoa ninguém!",
        "Tudo a zero! Essa doeu até a mim!",
    ],
    "rs_escudo_salvou": [
        "O escudo salvou a pele mesmo a tempo! Que sorte!",
        "Safe! O escudo bloqueou a desgraça e o jogo continua!",
        "Salvou-se por um triz graças ao escudo!",
    ],
    "rs_perde_vez": [
        "Perde a vez! Vai dar uma volta ao sofá enquanto os outros jogam!",
        "Que azar, fica de fora nesta jogada!",
        "Travão a fundo! Passa a vez ao próximo!",
    ],
    "rs_letra_multipla": [
        "Que festival de letras! Chovem pontos no painel!",
        "Acertou em cheio e encheu o cofre!",
        "Brilhante! O painel iluminou-se todo!",
    ],
    "rs_letra_falhou": [
        "Essa letra não está lá! Próximo a tentar a sorte!",
        "Ui, falhou o alvo! Não há essa letra no painel!",
        "Nada feito! A roda passa adiante!",
    ],
    "rs_resolveu": [
        "Resolveu o enigma! Que espetáculo de ronda!",
        "Na mouche! Frase completada com categoria!",
        "Aplausos! Decifrou o mistério e levou os pontos!",
    ],
    "rs_falhou_resolver": [
        "Não era essa a frase! Que pena, passou tão perto!",
        "Falhou a tentativa de resolver! Fica para a próxima!",
        "Quase, mas ainda não! O painel continua aberto!",
    ],
    "rm_ninguem_percebeu": [
        "Ninguém percebeu o desenho! Isto é arte demasiado abstrata para esta sala!",
        "Zero acertos! Nem o Picasso explicava este rabisco!",
        "Um mistério da pintura moderna! Ninguém adivinhou!",
    ],
    "rm_picasso": [
        "Toda a gente acertou! Temos aqui um verdadeiro Picasso na sala!",
        "Que obra-prima! O talento falou mais alto!",
        "Aplausos para este desenho! Reconhecido ao primeiro segundo!",
    ],
    "rt_goleada": [
        "Que goleada! Nem deu hipótese nesta ronda!",
        "Vitória esmagadora! Arrasou completamente!",
        "Sem piedade! Pontuação máxima para o vencedor do duelo!",
    ],
    "rt_empate": [
        "Empate técnico! Que duelo mais renhido!",
        "Ninguém cedeu um milímetro! Empate certinho!",
    ],
    "rt_sem_palavras": [
        "Ficou sem palavras! O relógio ganhou esta ronda!",
        "Silêncio total no palco! A resposta não saiu a tempo!",
        "Travou a pensar! O tempo não perdoa!",
    ],
    "tr_streak": [
        "Está em brasa! Série imparável de respostas certas!",
        "Ninguém trava esta sequência! Que nível de conhecimento!",
        "Mais uma certa seguida! Já aqueceu a mão!",
    ],
    "tr_all_in": [
        "Foi tudo à frente! Aposta máxima com coração de leão!",
        "Coragem absoluta! Arriscou tudo nesta pergunta!",
        "Ou ganha tudo ou perde tudo! Adoro este drama!",
    ],
    "bt_explodiu": [
        "Bum! A bomba explodiu mesmo nas mãos! Que estrondo!",
        "Cabum! Alguém ficou a apanhar os cacos!",
        "Tarde demais! A bomba não perdoou e rebentou!",
    ],
    "bt_mestre": [
        "Sobreviveu até ao fim! Que nervos de aço!",
        "Mestre da bomba! Sangue frio do princípio ao fim!",
        "Intacto e vitorioso! Desarmou o perigo com estilo!",
    ],
    "lm_disputa": [
        "Isto está ao rubro! Nova licitação na mesa!",
        "Guerra de lances! Ninguém quer largar este lote!",
    ],
    "lm_lucro": [
        "Que pechincha! Comprou bem abaixo do valor real e lucrou forte!",
        "Negócio da China! Arrematou com grande lucro!",
        "Olho clínico! Fez um investimento brilhante neste leilão!",
    ],
    "lm_roubo": [
        "Ai que roubo! Pagou muito mais do que isto valia!",
        "Levou um barrete histórico! O valor real era bem menor!",
        "Vendeu-se caro demais! Essa carteira vai chorar!",
    ],
    "pt_inicio": [
        "Nova ronda no Patrão à Tuga! Quem vai mandar no tabuleiro?",
    ],
    "pt_compra": [
        "Negócio fechado! Mais uma propriedade com dono no tabuleiro!",
        "Comprou e assinou a escritura! O império está a crescer!",
        "Excelente compra! Agora é só esperar pelos inquilinos!",
    ],
    "pt_renda": [
        "Hora de pagar a renda! Ninguém dorme de graça nesta rua!",
        "Passou no terreno errado e abriu os cordões à bolsa!",
        "Renda cobrada com sucesso! Assim é que se faz negócio!",
    ],
    "pt_leilao": [
        "Vai a leilão! Abram as carteiras que isto vai ficar disputado!",
        "Ninguém comprou à primeira! Leilão aberto para toda a sala!",
        "Oportunidade de ouro em leilão! Quem dá mais?",
    ],
    "pt_prisao": [
        "Direto para a prisão! Sem passar na partida e sem café!",
        "Foi apanhado em flagrante! Agora fica atrás das grades!",
        "Prisão à vista! É hora de arrefecer a cabeça!",
    ],
    "pt_sorte": [
        "Carta de sorte! Será que hoje a fortuna sorri?",
        "Saiu sorte na mesa! Vamos ver esse prémio!",
    ],
    "pt_azar": [
        "Carta de azar! Aguentem-se que vem novidade das más!",
        "Saiu azar! Ninguém escapa aos imprevistos da vida!",
    ],
    "pt_evento": [
        "Evento especial na cidade! O tabuleiro acabou de mudar!",
        "Atenção à novidade! Novo evento ativo nesta ronda!",
    ],
    "pt_hotel": [
        "Hotel construído! Agora esta rua vale uma fortuna!",
        "Luxo total! Alguém acabou de subir o nível para hotel!",
    ],
}


def carregar_eventos_js():
    cmd = [
        "node",
        "--input-type=module",
        "-e",
        (
            "import { FALAS_CRISTINA } from './dados-apresentador.js';"
            "console.log(JSON.stringify(FALAS_CRISTINA));"
        ),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def sanitizar_texto(texto: str) -> str:
    return re.sub(r"\s+", " ", texto).strip()


async def gerar_um(sem: asyncio.Semaphore, texto: str, destino: Path):
    if destino.exists() and destino.stat().st_size > 1000:
        return
    async with sem:
        for tentativa in range(5):
            try:
                comm = edge_tts.Communicate(texto, VOICE)
                await comm.save(str(destino))
                if destino.exists() and destino.stat().st_size > 500:
                    await asyncio.sleep(0.25)
                    return
                if destino.exists():
                    destino.unlink(missing_ok=True)
            except Exception as exc:
                if destino.exists():
                    destino.unlink(missing_ok=True)
                if tentativa == 4:
                    print(f"[ERRO] {destino.name}: {exc}")
                await asyncio.sleep(1.5 * (tentativa + 1))


async def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    eventos = carregar_eventos_js()
    manifest = {}
    tarefas = []
    sem = asyncio.Semaphore(CONCURRENCY)

    # Teste das definições
    teste_texto = FALAS_AUDIO_EXTRA["__teste__"][0]
    teste_file = "__teste___0.mp3"
    manifest["__teste__"] = [{"file": teste_file, "texto": teste_texto}]
    tarefas.append(gerar_um(sem, teste_texto, OUT_DIR / teste_file))

    for chave, bloco in eventos.items():
        pool = bloco.get("falas") or []
        estaticas = [sanitizar_texto(f) for f in pool if not re.search(r"\{\w+\}", f)]
        extras = [sanitizar_texto(f) for f in FALAS_AUDIO_EXTRA.get(chave, [])]

        # Mantém todas as estáticas + extras se o evento tiver poucas estáticas
        vistas = set()
        finais = []
        for t in (estaticas + extras):
            if t and t not in vistas:
                vistas.add(t)
                finais.append(t)

        entradas = []
        for idx, texto in enumerate(finais):
            fname = f"{chave}_{idx}.mp3"
            entradas.append({"file": fname, "texto": texto})
            tarefas.append(gerar_um(sem, texto, OUT_DIR / fname))

        manifest[chave] = entradas

    print(f"A gerar {len(tarefas)} ficheiros MP3 com {VOICE}...")
    await asyncio.gather(*tarefas)

    manifest_valido = {}
    total_validos = 0
    for chave, entradas in manifest.items():
        validas = [
            e for e in entradas
            if (OUT_DIR / e["file"]).exists() and (OUT_DIR / e["file"]).stat().st_size > 500
        ]
        if validas:
            manifest_valido[chave] = validas
            total_validos += len(validas)

    with open(MANIFEST_PATH, "w", encoding="utf-8") as fp:
        json.dump(manifest_valido, fp, ensure_ascii=False, indent=2)

    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.mp3") if p.stat().st_size > 500)
    print(
        f"Concluído: {len(manifest_valido)} chaves, {total_validos}/{len(tarefas)} MP3s válidos, "
        f"{total_bytes / (1024 * 1024):.2f} MB em {OUT_DIR}/"
    )


if __name__ == "__main__":
    asyncio.run(main())
