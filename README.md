# Serão em Família 📺🎮

Jogo online multiplayer de sala estilo **Jackbox**, 100% em português de Portugal, construído em **HTML5 + CSS3 + JavaScript (ES Modules)** para correr diretamente na **raiz do GitHub Pages** sem servidor próprio.

Inclui:
- **Tó-Zé (Apresentador 3D):** Boneco procedural em Three.js (com fallback SVG automático) que chama os familiares pelo nome, reage aos acontecimentos e fala em modo *Voz Cartoon*, *Voz PT-PT* ou *Só Legendas*.
- **5 Minijogos Completos:** *Quem da Família?*, *Mentira Pegada*, *Roda da Família*, *Rabisco Maluco* (desenho sem borracha + replay vetorial) e *Resposta à Tuga* (duelos 1v1 + Final com medalhas).
- **Modo Teste Local Automático:** Funciona logo sem configurar nada (usando `BroadcastChannel` entre separadores do mesmo navegador) e sobe para multiplayer real em qualquer rede assim que colares o teu `FIREBASE_CONFIG`.

---

## 1. Testar Agora Mesmo (Sem Firebase)

1. Abre `index.html` num servidor local (ex.: Live Server no VS Code ou `python3 -m http.server 8000`) ou diretamente no teu link do GitHub Pages.
2. Clica em **Abrir Sala** e escolhe um jogo.
3. Abre **Definições (⚙️)** e ativa **Permitir 2 jogadores** se quiseres testar apenas com 2 comandos.
4. Clica duas vezes no link por baixo do código QR para abrir 2 separadores de `jogar.html?sala=XXXX`, escolhe nomes/avatares e joga!

---

## 2. Ligar o Firebase Realtime Database (Para Jogar com Telemóveis Reais)

1. Vai a [console.firebase.google.com](https://console.firebase.google.com/) e cria um projeto gratuito (Plano **Spark**).
2. No menu esquerdo vai a **Build → Authentication → Get started → Sign-in method** e ativa **Anonymous (Anónimo)**.
3. Vai a **Build → Realtime Database → Create Database**, escolhe a região **Belgium (`europe-west1`)** e inicia em modo bloqueado.
4. No separador **Rules** do Realtime Database, cola estas regras de segurança e clica em **Publish**:

```json
{
  "rules": {
    "salas": {
      "$sala": {
        ".read": "auth != null",
        ".write": "auth != null && (!data.exists() || data.child('meta/anfitriaoUid').val() === auth.uid)",
        "jogadores": {
          "$uid": {
            ".write": "auth != null && ($uid === auth.uid || root.child('salas/' + $sala + '/meta/anfitriaoUid').val() === auth.uid)"
          }
        },
        "ronda": {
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
        "reacoes": {
          ".write": "auth != null"
        },
        "comandosVip": {
          ".write": "auth != null && root.child('salas/' + $sala + '/meta/vipUid').val() === auth.uid"
        }
      }
    }
  }
}
```

5. Vai a **Definições do Projeto (⚙️) → As tuas apps → Web (`</>`)**, regista a app e copia o objeto `firebaseConfig`.
6. Abre o ficheiro **`motor-firebase.js`** e cola os valores em `FIREBASE_CONFIG` no topo do ficheiro. Assim que `apiKey` e `databaseURL` estiverem preenchidos, o modo online ativa-se automaticamente!

---

## 3. Publicar no GitHub Pages (Raiz do Repositório)

1. Extrai todos os **17 ficheiros** diretamente para a raiz do teu repositório GitHub (sem subpastas).
2. Faz commit e push para o branch `main`.
3. No GitHub, vai a **Settings → Pages → Build and deployment**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` / `/ (root)`
4. Aguarda ~1 minuto e abre o link gerado na Smart TV ou PC ligado à TV.

---

## 4. Estrutura dos 17 Ficheiros na Raiz

| Ficheiro | Função |
| :--- | :--- |
| `index.html` | Ecrã principal da TV + palco do Tó-Zé 3D + modais |
| `jogar.html` | Comando móvel responsivo (1 coluna, alvos táteis ≥ 44×44px) |
| `estilos-base.css` | Tokens 4pt, temas (*Festa Néon* / *Tabuleiro Quente*) e transições CSS |
| `estilos-telas.css` | Barra lateral dedicada de estúdio (280px) + palco TV 1fr + layout mobile |
| `motor-firebase.js` | Firebase Realtime Database + Auth anónima + Modo Teste Local |
| `motor-core.js` | Catálogo de jogos, áudio Web Audio API, QR SVG, timers e FX Canvas |
| `motor-apresentador.js` | Tó-Zé 3D (Three.js + fallback SVG) e voz híbrida PT-PT |
| `dados-apresentador.js` | Guião dinâmico PT-PT do Tó-Zé por evento |
| `app-tv.js` | Máquina de estados da TV, pausa, pódio e medalhas |
| `app-mobile.js` | Máquina de estados mobile, painel VIP e reconexão |
| `jogo-quem-familia.js` | Módulo do Jogo 1 (*Quem da Família?*) |
| `jogo-mentira-pegada.js` | Módulo do Jogo 2 (*Mentira Pegada*) |
| `jogo-roda-sorte.js` | Módulo do Jogo 3 (*Roda da Família*: rodas Canvas, painel 4×14, swipe e Painel Relâmpago) |
| `jogo-rabisco-maluco.js` | Módulo do Jogo 4 (*Rabisco Maluco*: canvas vetorial sem borracha, replay animado e bluff) |
| `jogo-resposta-tuga.js` | Módulo do Jogo 5 (*Resposta à Tuga*: duelos 1v1 em anel, goleadas e final com medalhas) |
| `dados-perguntas.js` | 50 *Quem da Família?* + 35 *Mentira Pegada* + 60 *Roda da Família* + 45 *Rabisco Maluco* + 68 *Resposta à Tuga* |
| `README.md` | Este guia de instalação e publicação |
