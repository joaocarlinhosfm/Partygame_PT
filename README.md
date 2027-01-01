# Serão em Família 📺🎮

Plataforma multiplayer de jogos de sala estilo **Jackbox**, 100% em português de Portugal, construída em **HTML5 + CSS3 + JavaScript (ES Modules)** para correr diretamente na **raiz do GitHub Pages** ligada ao **Firebase Realtime Database** (sem servidor próprio), acompanhada por um **wrapper nativo Android TV (APK)**.

---

## Destaques da Plataforma

- **Estúdio Dedicado + Apresentadora 3D Cristina Ferreira:** Barra lateral fixa à esquerda (`280px`) com código da sala, indicador de ronda, balão de fala sincronizado com o áudio real e apresentadora 3D procedural em Three.js (com fallback SVG automático e recuperação de `webglcontextlost`).
- **Voz de Estúdio ElevenLabs PT-PT + Modo Híbrido:** **273 clipes MP3** pré-gerados em `audio/mila/` (`eleven_multilingual_v2`, `voice_id=2mo25xfFwekt7NXl441d`), **12 introduções de gala longas e cómicas** ao iniciar a partida, **regras faladas por jogo**, suporte a falas dinâmicas via Cloudflare Worker (`cloudflare-worker/`), ponte nativa `AndroidTTS` no APK da TV e fallback para legendas.
- **9 Minijogos Completos (PT-PT):** Todos com regras escritas e faladas alinhadas com a lógica real, **pausa de tabela de qualificação única a meio da partida** (`Math.floor(total / 2)`) e pódio direto no fim da última ronda.
- **Histórico Persistente de Frases no Firebase:** Os jogos com bancos de perguntas/frases/painéis guardam os itens já usados em `historico/frasesUsadas/{jogoId}` (com fallback em `localStorage`) para evitar repetições entre sessões.
- **Estabilidade para Grupos Grandes (8+ telemóveis):** Presença resiliente no Firebase (`onDisconnect` reregistado a cada reconexão e ao voltar a página ao primeiro plano) + **Wake Lock** na PWA mobile para impedir o ecrã de bloquear automaticamente durante o jogo.
- **Avatares 3D Personalizáveis + Praça estilo Wii:** Antes de entrar na sala, cada jogador personaliza o seu boneco 3D (12 animais, 8 cores e 6 acessórios) que passeia na praça do Lobby e surge nos retratos e no pódio.
- **PWA Instalável (`serao-familia-pwa-v73`) + APK Android TV:** Manifest mobile (`manifest.webmanifest`), manifest TV (`manifest-tv.webmanifest`), navegação D-pad, `tv-banner.png` (`1280×720`), `sw.js` e projeto Android TV em `android-tv/`.

---

## Os 9 Minijogos

| # | Jogo | Jogadores | Rondas | Mecânicas e Pontuação |
| :--- | :--- | :---: | :---: | :--- |
| 1 | **Quem da Família?** | 3–10 | Conforme modo* | Votação social sobre a sala com bónus de unanimidade. |
| 2 | **Mentira Pegada** | 3–8 | Conforme modo* | Bluff sobre factos reais verificados com proteção anti-batota por hash. |
| 3 | **Roda da Sorte** | 2–8 | Máx. **5** | Roda física 3D em Three.js (18 fatias, LEDs, câmara dinâmica, fallback 2D), *swipe* de força, painel 4×14, compra de vogais, Escudo, Bancarrota e **2 Painéis Relâmpago** finais (rondas 4 e 5). **Pontuação *winner-takes-all*** por ronda e **reveal em 2 fases** (ilumina primeiro todos os quadros com pulso dourado por 850 ms, depois vira cada letra uma a uma a 520 ms). |
| 4 | **Rabisco Maluco** | 3–8 | **4** (≤4 jog.) / **3** (>4 jog.) | Desenho tátil sem borracha com compressão vetorial, replay animado na TV e votação de títulos falsos. |
| 5 | **Resposta à Tuga** | 3–10 | **5** | 4 rondas de duelos de comédia 1v1 em anel (Ronda 4 a **2×**) + **Final à Tuga** (Ronda 5) com medalhas (`🥇 🥈 🥉`). |
| 6 | **Trívia à Portuguesa** | 2–10 | **10** | Concurso rápido `A ▲ / B ◆ / C ● / D ■` em 11 categorias, ajuda única **50/50**, séries de acertos e **Aposta Final**. |
| 7 | **Bomba à Tuga** | 2–10 | **6–8** | Batata quente em tempo real com 5 micro-desafios rápidos, botão **Agitar**, vibração no telemóvel e **passagem sempre aleatória** ao acertar o desafio. |
| 8 | **Leilão Maluco** | 2–10 | **12–14** | Leilão ao vivo de 24 caixas mistério com **pistas secretas** (`privado/$uid`), martelo reiniciado a cada lance e alerta quando ultrapassam o lance. **Ganha quem terminar com mais dinheiro.** |
| 9 | **Patrão à Tuga** | 2–6 | **14–19** | Jogo de tabuleiro 3D em Three.js (40 casas retangulares mais altas `1.09×1.50` com texturas `320×440`, cantos `1.50×1.50`, moldura em madeira nogueira com friso dourado, feltro `1024×1024`, pilhas 3D **COFRE** e **SORTE** alinhadas com o banner diagonal **PATRÃO À TUGA**, dados maiores posicionados à direita sem tapar o título, cores de alto contraste em Transportes e Impostos). Começa com **500€**, **+200€** ao passar na Partida, duplo joga outra vez, OPA 1.5×, opção de passar propriedade livre e efeitos 3D/SFX próprios. |

*\*Os jogos configuráveis pelo seletor usam os modos Clássico (8), Turbo (6) ou Zen (7), além das opções de seletor 6/7/8/10.*

> **Tabela de qualificação:** Em todos os 9 jogos, a tabela intermédia aparece **uma única vez a meio da partida** (`rondaNum === Math.floor(total / 2)`), mantendo o ritmo rápido até ao pódio final.

---

## 1. Como Jogar (TV + Telemóveis)

1. **Na TV / PC ligado à TV:** abre `index.html` (GitHub Pages ou servidor local) ou usa o APK **Android TV**. O badge *"Modo local"* não deve aparecer quando o Firebase está ativo.
2. Escolhe **Modo de jogo** (sorteia um jogo) ou **Jogo individual** (escolhe qualquer um dos 9 jogos).
3. **Nos telemóveis:** apontam a câmara para o **Código QR** no Lobby (ou abrem `jogar.html` e escrevem o código de 4 letras mostrado na barra lateral esquerda da TV).
4. Cada jogador escolhe nome (até 14 caracteres) e personaliza o avatar 3D. O primeiro a entrar torna-se **VIP** (transferido automaticamente para o próximo jogador ativo se o VIP cair) e controla o início, troca de jogo, rondas e pausa.
5. **Reconexão automática:** se um telemóvel bloquear o ecrã manualmente ou perder rede por instantes, a ligação e o estado `conectado` são repostos automaticamente assim que o jogador regressa ao ecrã.
6. **Testes rápidos:** *Roda da Sorte*, *Trívia*, *Bomba*, *Leilão* e *Patrão à Tuga* arrancam logo com **2 jogadores**; para os restantes, ativa **Permitir 2 jogadores** em **Definições (⚙️)**.

---

## 2. Configuração e Segurança Firebase (`partygame-pt`)

As credenciais do projeto **`partygame-pt`** estão em **`motor-firebase.js`**, na região **Belgium (`europe-west1`)**:

```text
databaseURL: https://partygame-pt-default-rtdb.europe-west1.firebasedatabase.app
```

> **Verifica o `databaseURL`:** em **Firebase Console → Build → Realtime Database → Data**, confirma que o URL coincide exatamente com este endereço.

### Checklist de Segurança

1. **Authentication (Anónima):**
   - Ativa **Anonymous** em **Build → Authentication → Sign-in method**.
   - Mantém autorizados em **Authorized domains** o domínio `<teu-utilizador>.github.io` e `localhost` (para testes locais).

2. **Restringir a API Key (Google Cloud Console):**
   - Em **APIs & Services → Credentials**, restringe a chave Web por **Websites** para `https://<teu-utilizador>.github.io/*` (e `http://localhost:*` se usares localmente).

3. **Regras de Segurança do Realtime Database:**
   - Publica este bloco JSON em **Build → Realtime Database → Rules** (protege `pontos`, `ultimoDelta` e `resumoRonda`, isola segredos em `privado/$uid`, limita reações a `s_0..s_7` e suporta histórico persistente em `historico/frasesUsadas`):

```json
{
  "rules": {
    "salas": {
      "$sala": {
        ".read": "auth != null && data.child('meta/anfitriaoUid').val() === auth.uid",
        ".write": "auth != null && (!data.exists() || data.child('meta/anfitriaoUid').val() === auth.uid)",
        "meta": {
          ".read": "auth != null"
        },
        "jogadores": {
          ".read": "auth != null",
          "$uid": {
            ".write": "auth != null && ($uid === auth.uid || root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid)",
            "pontos": {
              ".validate": "root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid || (!data.exists() && newData.val() === 0) || newData.val() === data.val()"
            },
            "ultimoDelta": {
              ".validate": "root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid || (!data.exists() && newData.val() === 0) || newData.val() === data.val()"
            },
            "resumoRonda": {
              ".validate": "root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid || (!data.exists() && newData.val() === '') || newData.val() === data.val()"
            },
            "nome": {
              ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 14"
            },
            "avatar": {
              ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 8"
            },
            "cor": {
              ".validate": "newData.isString() && newData.val().matches(/^#[0-9a-fA-F]{6}$/)"
            },
            "acessorio": {
              ".validate": "newData.isString() && newData.val().length >= 1 && newData.val().length <= 20"
            }
          }
        },
        "ronda": {
          ".read": "auth != null",
          "respostas": {
            "$uid": {
              ".write": "auth != null && $uid === auth.uid"
            }
          },
          "votos": {
            "$uid": {
              ".write": "auth != null && $uid === auth.uid"
            }
          }
        },
        "privado": {
          "$uid": {
            ".read": "auth != null && ($uid === auth.uid || root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid)"
          }
        },
        "reacoes": {
          ".read": "auth != null",
          "$slot": {
            ".write": "auth != null && $slot.matches(/^s_[0-7]$/) && root.child('salas/' + $sala + '/jogadores/' + auth.uid).exists()",
            ".validate": "newData.hasChildren(['id', 'emoji', 'autor', 'ts'])"
          }
        },
        "comandosVip": {
          ".read": "auth != null",
          ".write": "auth != null && root.child('salas/' + $sala + '/meta/vipUid').val() === auth.uid"
        }
      }
    },
    "historico": {
      "frasesUsadas": {
        ".read": "auth != null",
        ".write": "auth != null"
      }
    }
  }
}
```

> **Limpeza de salas:** No Pódio, clica em **Encerrar sala** para apagar a sala da Firebase.

---

## 3. Áudio e Vozes (Cristina Ferreira)

- Os **273 ficheiros MP3** e o índice `manifest.json` ficam em `audio/mila/`.
- Para gerar apenas clipes em falta (ou regenerar algum específico depois de o apagar), usa o script Python com a chave no ambiente (`ELEVENLABS_RAW_KEY`):

```bash
python3 scripts/gerar-vozes-elevenlabs.py --voice-id 2mo25xfFwekt7NXl441d
```

- O script usa `eleven_multilingual_v2` a velocidade `1.08` com retry automático em HTTP `409`/`429`.
- Para falas dinâmicas com nomes em tempo real, o projeto inclui o worker opcional em `cloudflare-worker/` (`mila-tts-worker.js` + `wrangler.toml`).

---

## 4. Publicação (GitHub Pages & Android TV)

### GitHub Pages (PWA)
1. Publica os ficheiros no branch `main` (`/` root).
2. Em **Settings → Pages → Build and deployment**, seleciona **Deploy from a branch** → `main` / `/ (root)`.
3. A cada alteração de código ou áudio, sobe `CACHE_NAME` em `sw.js` (atual: **`serao-familia-pwa-v73`**).

### Android TV (APK nativo)
- A pasta `android-tv/` contém um wrapper Kotlin (`MainActivity.kt`) que carrega `https://joaocarlinhosfm.github.io/Partygame_PT/index.html` em ecrã inteiro, com ponte nativa `AndroidTTS`, escala de fonte fixa e gestão do botão *Back*.
- Os telemóveis continuam na PWA (`jogar.html`), garantindo entrada instantânea por QR code em Android e iPhone.

### Modo Local Offline (Desenvolvimento)
Se precisares de testar sem tocar na Firebase, limpa temporariamente `apiKey` ou `databaseURL` em `motor-firebase.js` e serve localmente (`python3 -m http.server 8000`). A app ativa automaticamente o **Modo local** via `BroadcastChannel`.

---

## 5. Resolução Rápida de Problemas

| Sintoma | Causa provável e solução |
| :--- | :--- |
| **"Não foi possível ligar ao serviço"** | Verifica se **Authentication → Anonymous** está ativo e se o domínio consta em **Authorized domains** e nas restrições da API Key. |
| **Permission denied** na consola | Confirma que as Regras JSON da secção 2 estão publicadas em **Realtime Database → Rules**. |
| Jogadores ficam *Offline* ao bloquear o ecrã | A versão `v67+` ativa **Wake Lock** e **presença persistente**. Se o utilizador bloquear o ecrã manualmente, o telemóvel pode suspender a rede, mas regressa automaticamente a *online* ao desbloquear. |
| Sem som na TV ao arrancar | Navegadores bloqueiam áudio antes do primeiro clique — o som desbloqueia ao clicar em **Abrir sala** ou no ícone de som. |
| Temporizador desfasado entre TV e telemóveis | Compensado automaticamente via `.info/serverTimeOffset`; mantém **Data e hora automáticas** ativas nos dispositivos. |
| Alterações não aparecem após push | Confirma que o `CACHE_NAME` em `sw.js` foi incrementado e faz *hard reload* / fecha e reabre a PWA. |

---

## 6. Estrutura do Repositório

| Ficheiro / Pasta | Função |
| :--- | :--- |
| `index.html` | Ecrã principal da TV, barra lateral da Cristina Ferreira 3D, overlay de introdução e modais |
| `jogar.html` | Comando móvel responsivo (1 coluna, alvos táteis `≥ 44×44px`, personalizador de avatar 3D) |
| `estilos-base.css` | Tokens, temas (*Festa Néon* / *Tabuleiro Quente*) e transições |
| `estilos-telas.css` | Layout TV/mobile, estúdio lateral, praça Wii, pulso dourado da Roda da Sorte e estilos dos 9 jogos |
| `app-tv.js` | Núcleo da TV (Lobby, introdução da Cristina com timeout 24 s, transferência VIP, pausa real, tabela única a meio e pódio) |
| `app-mobile.js` | Máquina de estados mobile, **Wake Lock**, proteção de saída, feedback háptico, painel VIP e reconexão |
| `motor-firebase.js` | Config Firebase (`partygame-pt`), `serverTimeOffset`, presença persistente, `privado/$uid`, reações (8 slots), histórico de frases usadas e fallback local |
| `motor-core.js` | Catálogo dos 9 jogos, Web Audio API (SFX + música opcional), QR SVG, `GestorTimers` pausável e FX Canvas |
| `motor-apresentador.js` | Apresentadora 3D Cristina Ferreira (Three.js + fallback SVG) e leitor híbrido de voz PT-PT com callback `aoTerminar` |
| `motor-avatares-3d.js` | Avatares 3D procedurais (12 animais, 8 cores, 6 acessórios), retratos em cache e palcos partilhados |
| `motor-roda-3d.js` | Roda 3D em Three.js (`InstancedMesh`, cunha 3D, LEDs, câmara dinâmica e fallback 2D) |
| `motor-patrao-3d.js` | Tabuleiro 3D do *Patrão à Tuga* (moldura nogueira/ouro, casas `1.09×1.50` / `320×440`, feltro `1024×1024`, pilhas 3D `COFRE`/`SORTE` diagonais, dados, edifícios e VFX) |
| `motor-patrao-sfx.js` | Efeitos sonoros do *Patrão à Tuga* |
| `dados-apresentador.js` | Guião PT-PT da Cristina Ferreira (`FALAS_CRISTINA` — 68 chaves, incluindo 12 introduções e regras faladas) |
| `dados-perguntas.js` | Banco PT-PT dos jogos (`PERGUNTAS_QUEM_FAMILIA`, `FACTOS_MENTIRA_PEGADA`, `PAINEIS_RODA_SORTE`, `EXPRESSOES_RABISCO_MALUCO`, `PERGUNTAS_RESPOSTA_TUGA`, `SIGLAS_FINAL_TUGA`, `PERGUNTAS_TRIVIA_TUGA`, `LOTES_LEILAO`) |
| `jogo-quem-familia.js` | Jogo 1 — *Quem da Família?* |
| `jogo-mentira-pegada.js` | Jogo 2 — *Mentira Pegada* |
| `jogo-roda-sorte.js` | Jogo 3 — *Roda da Sorte* |
| `jogo-rabisco-maluco.js` | Jogo 4 — *Rabisco Maluco* |
| `jogo-resposta-tuga.js` | Jogo 5 — *Resposta à Tuga* |
| `jogo-trivia-tuga.js` | Jogo 6 — *Trívia à Portuguesa* |
| `jogo-bomba-tuga.js` | Jogo 7 — *Bomba à Tuga* |
| `jogo-leilao-maluco.js` | Jogo 8 — *Leilão Maluco* |
| `jogo-patrao-tuga.js` | Jogo 9 — *Patrão à Tuga* |
| `audio/mila/` | 273 MP3s de estúdio PT-PT (ElevenLabs) + `manifest.json` |
| `scripts/` | Scripts de geração de voz (`gerar-vozes-elevenlabs.py`, `gerar-vozes-mila.py`) |
| `cloudflare-worker/` | Worker opcional para síntese ElevenLabs dinâmica com nomes |
| `android-tv/` | Projeto Gradle/Kotlin do APK nativo para Android TV (`MainActivity.kt`) |
| `sw.js` | Service Worker (`serao-familia-pwa-v73`) para instalação PWA e cache |
| `manifest.webmanifest`, `manifest-tv.webmanifest` | Manifestos PWA mobile e TV |
| `logo-serao.svg`, `tv-banner.png`, `icon-*.png`, `apple-touch-icon.png` | Identidade visual e ícones PWA / Android TV |
| `README.md` | Documentação operacional, arquitetura e guia de publicação |

---

## Histórico Recente de Evoluções

- **Introduções da Cristina Ferreira (`d8c02c2`):** 12 novas aberturas longas e cómicas em PT-PT com áudios ElevenLabs regenerados e timeout de segurança de `24 s`.
- **Pausa única a meio (`f8515e5`):** todos os 9 jogos mostram a tabela de qualificação apenas uma vez a meio da partida (`Math.floor(total / 2)`).
- **Roda da Sorte — Reveal em 2 fases (`1ce8d98`):** iluminação dourada pulsante antes de mostrar as letras (850 ms) + flip sequencial mais lento (520 ms por letra).
- **Tabuleiro 3D do Patrão à Tuga (`2005603`):** moldura nogueira e friso dourado, feltro `1024×1024`, pilhas 3D `COFRE`/`SORTE` alinhadas com o banner diagonal, dados maiores à direita, casas retangulares mais altas (`1.09×1.50`) e cores de alto contraste.
- **Presença resiliente e Wake Lock (`2f45566`):** evita desconexões permanentes quando os jogadores bloqueiam o ecrã do telemóvel em grupos grandes.
- **Regras, rondas e sincronização (`8395c41`, `1101df5`, `912ad06`, `5e47b33`, `c45bb1b`):** regras escritas/faladas alinhadas, balão sincronizado com áudio real, aumento de rondas (+20%), Roda *winner-takes-all*, Leilão por dinheiro, Bomba com passagem aleatória e histórico persistente de frases usadas no Firebase.
