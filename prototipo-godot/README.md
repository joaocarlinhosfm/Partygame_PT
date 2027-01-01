# Protótipo Godot 4 — Roda da Sorte (TV)

Protótipo isolado da **Fase 1** para testar a migração apenas do ecrã da TV para **Godot 4**, mantendo a **PWA mobile (`jogar.html`)** e o **Firebase Realtime Database (`partygame-pt`)** totalmente inalterados.

## Estrutura
- `project.godot` — configuração 16:9 (`1920×1080`, `gl_compatibility` para correr bem também em Android TV).
- `scripts/firebase_client.gd` — autoload com autenticação anónima REST (`identitytoolkit`), renovação automática de token, criação de sala no schema exato de `jogar.html`, polling a cada `0.6 s` e helpers `atualizar_meta` / `atualizar_ronda` / `encerrar_sala`.
- `scenes/lobby_roda.tscn` + `scripts/lobby_roda.gd` — ecrã inicial de teste: mostra código da sala, link direto para o telemóvel, lista de jogadores em tempo real (VIP, online/offline, pontos), log de comandos recebidos e botão **Iniciar ronda de teste** (publica `fase = "DECISAO"` para validar os controlos `Girar / Vogal / Resolver` no telemóvel).

## Como testar no PC
1. Instala o **Godot 4.3+** (versão Standard).
2. Abre o Godot → **Import** → seleciona `prototipo-godot/project.godot`.
3. Carrega em **Play (`F5`)**.
   - Deve autenticar anonimamente no Firebase e criar logo uma sala de 4 letras.
4. No telemóvel, abre o link apresentado no ecrã (`jogar.html?sala=XXXX`) e entra na sala.
5. Clica em **Iniciar ronda de teste** no Godot e gira a roda no telemóvel — o comando (`{"acao":"GIRAR",...}`) deve aparecer no painel direito **Eventos & comandos Firebase**.

> **Nota sobre API Key:** se a `apiKey` Web em `motor-firebase.js` tiver restrição por *Websites / HTTP Referrer* no Google Cloud Console (ex.: apenas `*.github.io/*`), os pedidos REST nativos do Godot podem receber `HTTP 403`. Nesse caso, para testar o protótipo, cria uma segunda API Key (ou autoriza sem referrer apenas para testes locais) e atualiza `FIREBASE_API_KEY` em `scripts/firebase_client.gd`.

## Próximos passos (Fase 2)
- Portar a máquina de estados completa da Roda da Sorte (`DECISAO`, `CONSOANTE`, `VOGAL`, `RESOLVER`, `RELAMPAGO_ABRIR`, `RELAMPAGO_RESPONDER` — 5 rondas com 2 Painéis Relâmpago finais).
- Adicionar a **Roda 3D** em Godot (`MeshInstance3D` + física/interpolação) e o **painel de letras** com reveal em 2 fases.
- Importar os 40 MP3s `../audio/mila/rs_*.mp3` e `apresentacao_*.mp3`.
