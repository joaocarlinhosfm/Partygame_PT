# Serão em Família 📺🎮

Plataforma multiplayer de jogos de sala estilo **Jackbox**, 100% em português de Portugal, construída em **HTML5 + CSS3 + JavaScript (ES Modules)** para correr diretamente na **raiz do GitHub Pages** ligada ao **Firebase Realtime Database** (sem servidor próprio).

## Destaques da Plataforma
- **Estúdio Dedicado + Mila 3D:** Barra lateral fixa à esquerda (`280px`) com código da sala, indicador de ronda, balão de fala e apresentadora 3D procedural em Three.js (com fallback SVG automático e recuperação de `webglcontextlost`), voz híbrida (*Voz Portuguesa*, *Voz Cartoon* ou *Só legendas*), silenciamento sincronizado e **música ambiente opcional** nas Definições.
- **8 Minijogos Completos (384 itens PT-PT + desafios procedurais):**
  1. **Quem da Família?** *(3–10 jogadores)* — Votação social sobre a sala com bónus de unanimidade.
  2. **Mentira Pegada** *(3–8 jogadores)* — Bluff sobre factos reais verificados com proteção anti-batota por hash.
  3. **Roda da Família** *(2–8 jogadores)* — Roda física 3D estilo concurso de TV (números verticais, LEDs animados, câmara dinâmica e paragens com suspense), *swipe* de força no telemóvel, 18 fatias, painel 4×14, compra de vogais, Escudo, Bancarrota e **Painel Relâmpago** na ronda final.
  4. **Rabisco Maluco** *(3–8 jogadores)* — Desenho tátil sem borracha com compressão vetorial, replay animado suave na TV e votação de títulos falsos.
  5. **Resposta à Tuga** *(3–10 jogadores)* — Duelos de comédia 1v1 em anel, barras percentuais com Goleadas e **Final à Tuga** com distribuição de medalhas (`🥇 🥈 🥉`).
  6. **Trívia à Portuguesa** *(2–10 jogadores)* — Concurso rápido `A ▲ / B ◆ / C ● / D ■` sem escrita em 11 categorias divertidas, ajuda única **50/50 da Mila**, séries de acertos e **Aposta Final**.
  7. **Bomba à Tuga** *(2–10 jogadores)* — Batata quente em tempo real com 5 tipos de micro-desafios rápidos, botão **Agitar** para acelerar o pavio e vibração no telemóvel.
  8. **Leilão Maluco** *(2–10 jogadores)* — Leilão ao vivo de 24 caixas mistério com **pistas secretas** (`privado/$uid`), martelo reiniciado a cada lance e alerta quando ultrapassam o teu lance.
- **Multiplayer Online Configurado:** Já pré-ligado ao projeto Firebase **`partygame-pt`** com autenticação anónima, proteção de pontuações, nós privados por jogador (`privado/$uid`) e buffer circular de reações (8 slots fixos).
- **Avatares 3D Personalizáveis + Praça estilo Wii:** Antes de entrar na sala, cada jogador personaliza o seu boneco 3D (12 animais, 8 cores e 6 acessórios) que passeia livremente na praça do Lobby e aparece em retratos/pódio em todos os ecrãs.
- **PWA Instalável (Mobile & Android TV) + Banner 16:9:** Manifest mobile (`manifest.webmanifest`) e manifest de TV (`manifest-tv.webmanifest` em `fullscreen`/`landscape`), navegação D-pad para Android TV, `tv-banner.png` (`1280×720`) e `sw.js`.

---

## 1. Como Jogar (TV + Telemóveis)

1. **Na TV / PC ligado à TV:** abre `index.html` (no link do teu GitHub Pages ou num servidor local). O badge *"Modo local"* não deve aparecer na barra superior — sinal de que o Firebase está ativo.
2. Escolhe **Modo de jogo** (abre logo a sala num jogo sorteado) ou **Jogo individual** (escolhe qualquer um dos 8 jogos).
3. **Nos telemóveis da família:** apontam a câmara para o **Código QR** no Lobby (ou abrem `jogar.html` e escrevem o código de 4 letras exibido na **barra lateral esquerda do estúdio**, acima da Mila).
4. Cada jogador introduz o nome (até 14 caracteres) e personaliza o seu avatar 3D (animal, cor e acessório). O primeiro jogador a entrar torna-se **VIP** (transferido automaticamente para o próximo jogador ativo se o VIP perder ligação) e pode trocar de jogo, ajustar tempo/rondas e iniciar ou pausar a partida pelo telemóvel.
5. **Testes rápidos com 2 telemóveis:** *Roda da Família* e *Trívia à Portuguesa* arrancam logo com **2 jogadores**; para os restantes jogos, ativa **Permitir 2 jogadores** em **Definições (⚙️)** na TV.

---

## 2. Configuração e Segurança Firebase (`partygame-pt`)

As credenciais do projeto **`partygame-pt`** já estão preenchidas em **`motor-firebase.js`**, apontando para a região **Belgium (`europe-west1`)**:

```text
databaseURL: https://partygame-pt-default-rtdb.europe-west1.firebasedatabase.app
```

> **Verifica o `databaseURL`:** em **Firebase Console → Build → Realtime Database → Data**, confirma se o URL no topo da base de dados corresponde exatamente a este endereço. Caso a base de dados tenha sido criada noutra região (ex.: EUA `firebaseio.com`), atualiza apenas a linha `databaseURL` em `motor-firebase.js`.

### Checklist de Segurança Obrigatória

1. **Authentication (Anónima):**
   - Em **Firebase Console → Build → Authentication → Sign-in method**, garante que **Anonymous** está ativado.
   - Em **Authentication → Settings → Authorized domains**, mantém autorizado o teu domínio do GitHub Pages (`<teu-utilizador>.github.io`) e `localhost` (se testares localmente).

2. **Restringir a API Key ao teu domínio (Google Cloud Console):**
   - A `apiKey` web em `motor-firebase.js` identifica o projeto e é pública por natureza em sites estáticos. Para impedir uso noutros sites, vai a [console.cloud.google.com](https://console.cloud.google.com/) (projeto `partygame-pt`) → **APIs & Services → Credentials** → abre a chave Web (*Browser key*).
   - Em **Application restrictions**, seleciona **Websites** e permite apenas:
     - `https://<teu-utilizador>.github.io/*`
     - `http://localhost:*` *(opcional, para desenvolvimento local)*

3. **Regras de Segurança do Realtime Database:**
   - Em **Firebase Console → Build → Realtime Database → Rules**, publica exatamente este bloco JSON (protege `pontos`, `ultimoDelta` e `resumoRonda` contra alterações pelos jogadores, isola segredos em `privado/$uid` e limita reações aos 8 slots `s_0..s_7`):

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
    }
  }
}
```

> **Limpeza de salas:** No final do serão, clica em **Encerrar sala** no ecrã de Pódio para remover os dados da sala da Firebase. Se fechares a TV diretamente, podes apagar periodicamente nós antigos em `salas/` na consola.

---

## 3. Publicação no GitHub Pages

1. Coloca os **27 ficheiros** diretamente na raiz do repositório GitHub (sem subpastas).
2. Faz commit e push para o branch `main`.
3. No repositório GitHub, vai a **Settings → Pages → Build and deployment**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` / `/ (root)`
4. Aguarda ~1 minuto até o site ficar ativo em `https://<teu-utilizador>.github.io/<repositorio>/`.

**Requisitos de navegador:** Qualquer browser moderno com suporte a ES Modules (Chrome, Edge, Safari, Firefox ou browsers de Smart TV / Android TV). WebGL é opcional — o Mila, os avatares 3D e a roda 3D alternam automaticamente para SVG/emoji/Canvas 2D se não houver aceleração 3D.

### Modo Local Offline (Opcional para Desenvolvimento)
Se precisares de testar offline no mesmo computador sem tocar na Firebase, limpa temporariamente `apiKey` ou `databaseURL` em `motor-firebase.js` e corre um servidor local (`python3 -m http.server 8000`). A app ativa automaticamente o **Modo local** via `BroadcastChannel` entre separadores.

---

## 4. Resolução Rápida de Problemas

| Sintoma | Causa provável e solução |
| :--- | :--- |
| **"Não foi possível ligar ao serviço"** ao abrir sala | Verifica se **Authentication → Anonymous** está ativo e se o domínio atual está listado em **Authorized domains** e nas restrições da API Key. |
| **Permission denied** na consola do navegador | Confirma que publicaste o JSON completo das Regras da secção 2 em **Realtime Database → Rules**. |
| A TV abre mas os telemóveis não encontram a sala | Confirma se o `databaseURL` em `motor-firebase.js` coincide exatamente com o URL no topo de **Realtime Database → Data**. |
| Sem som na TV ao arrancar | Navegadores bloqueiam áudio antes do primeiro clique — o som desbloqueia automaticamente assim que clicas em **Abrir sala** ou no ícone de som. |
| Temporizador desfasado entre TV e telemóveis | A app compensa automaticamente via `.info/serverTimeOffset` da Firebase; mantém **Data e hora automáticas** ativas na Smart TV e nos telemóveis para precisão imediata. |

---

## 5. Estrutura dos 27 Ficheiros na Raiz

| Ficheiro | Função |
| :--- | :--- |
| `logo-serao.svg` | Logotipo vetorial oficial da plataforma (TV Festa Néon + monograma SF) |
| `manifest.webmanifest` | Manifesto PWA do comando móvel (`standalone`, `portrait`, ícones Android/iOS) |
| `manifest-tv.webmanifest` | Manifesto PWA da TV / Android TV (`fullscreen`, `landscape`) |
| `tv-banner.png` | Banner horizontal `1280×720` (16:9) para Android TV / PWABuilder |
| `sw.js` | Service Worker (`v20`) para elegibilidade de instalação PWA e cache offline |
| `icon-192.png` | Ícone PWA padrão `192×192` para Android / Chromium |
| `icon-512.png` | Ícone PWA de alta resolução `512×512` |
| `icon-maskable-512.png` | Ícone adaptativo `512×512` com zona de segurança para recortes circulares Android |
| `apple-touch-icon.png` | Ícone `180×180` sem transparência para o ecrã principal do iPhone / iPad |
| `index.html` | Ecrã principal da TV + estúdio lateral da Mila 3D (`280px`) + modais acessíveis |
| `jogar.html` | Comando móvel responsivo (1 coluna, alvos táteis `≥ 44×44px`, personalizador de avatar 3D) |
| `estilos-base.css` | Tokens 4pt, temas (*Festa Néon* / *Tabuleiro Quente*) e transições CSS |
| `estilos-telas.css` | Estúdio lateral (`280px`) + praça Wii + palco TV `1fr` + layout mobile + fundos dinâmicos e estilos dos 8 jogos |
| `motor-firebase.js` | Configuração Firebase (`partygame-pt`), sincronização de relógio (`serverTimeOffset`), nós `privado/$uid`, reações rotativas (8 slots) e fallback local |
| `motor-core.js` | Catálogo dos 8 jogos, Web Audio API (SFX + música ambiente opcional), QR SVG, `GestorTimers` pausável e FX Canvas |
| `motor-apresentador.js` | Mila 3D (Three.js + fallback SVG + `webglcontextlost`) e voz híbrida PT-PT com seletor |
| `motor-avatares-3d.js` | Avatares 3D procedurais (12 animais, 8 cores, 6 acessórios), retratos em cache e palcos partilhados |
| `motor-roda-3d.js` | Roda 3D em Three.js da *Roda da Família* (LEDs, PMREM, números verticais, câmara dinâmica e fallback 2D) |
| `dados-apresentador.js` | Guião unificado PT-PT da Mila (49 eventos, sem restrição de modo) |
| `app-tv.js` | Núcleo da TV (Lobby com praça Wii, transferência automática de VIP, D-pad Android TV, Pausa real, Tabela, Pódio) delegando os 8 jogos |
| `app-mobile.js` | Máquina de estados mobile, proteção contra saída acidental, alertas táteis, limite de sala, painel VIP e reconexão |
| `jogo-quem-familia.js` | Módulo completo do Jogo 1 (*Quem da Família?*) |
| `jogo-mentira-pegada.js` | Módulo completo do Jogo 2 (*Mentira Pegada*) |
| `jogo-roda-sorte.js` | Módulo completo do Jogo 3 (*Roda da Família*: roda 3D/2D de 18 fatias, painel 4×14, *swipe* e Relâmpago) |
| `jogo-rabisco-maluco.js` | Módulo completo do Jogo 4 (*Rabisco Maluco*: canvas vetorial sem borracha, replay e bluff) |
| `jogo-resposta-tuga.js` | Módulo completo do Jogo 5 (*Resposta à Tuga*: duelos 1v1 em anel, goleadas e final medalhas) |
| `jogo-trivia-tuga.js` | Módulo completo do Jogo 6 (*Trívia à Portuguesa*: `A/B/C/D`, 50/50, séries e Aposta Final) |
| `jogo-bomba-tuga.js` | Módulo completo do Jogo 7 (*Bomba à Tuga*: batata quente em tempo real, 5 micro-desafios e botão Agitar) |
| `jogo-leilao-maluco.js` | Módulo completo do Jogo 8 (*Leilão Maluco*: caixas mistério ao vivo com pistas secretas `privado/$uid`) |
| `dados-perguntas.js` | 384 itens PT-PT (50 QF + 35 MP + 85 RS + 45 RM + 68 RT + 77 Trívia + 24 Lotes de Leilão) |
| `README.md` | Documentação operacional, checklist de segurança Firebase e guia de publicação |
