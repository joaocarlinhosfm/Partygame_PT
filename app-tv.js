// ==========================================================================
// APP TV — MÁQUINA DE ESTADOS DO ANFITRIÃO (Autoridade Única da Partida)
// ==========================================================================
import {
  MODO_LOCAL,
  iniciarConexao,
  criarSala,
  salaExiste,
  escutarSala,
  atualizarMeta,
  atualizarConfig,
  definirRonda,
  atualizarRonda,
  atualizarJogadoresTV,
  removerJogador,
  encerrarSala,
  guardarUltimaSalaTV,
  obterUltimaSalaTV,
  limparUltimaSalaTV
} from "./motor-firebase.js";

import {
  CATALOGO_JOGOS,
  gerarCodigoSala,
  renderizarQrCode,
  audio,
  GestorTimers,
  rollNumero,
  MotorFxCanvas,
  escaparHtml
} from "./motor-core.js";

import { ApresentadorToZe } from "./motor-apresentador.js";
import { JOGO_QUEM_FAMILIA } from "./jogo-quem-familia.js";
import { JOGO_MENTIRA_PEGADA } from "./jogo-mentira-pegada.js";

const MODULOS_JOGO = {
  quem_familia: JOGO_QUEM_FAMILIA,
  mentira_pegada: JOGO_MENTIRA_PEGADA
};

// Referências DOM
const dom = {
  badgeModo: document.getElementById("tv-badge-modo"),
  topbarSala: document.getElementById("tv-topbar-sala"),
  codigoTopbar: document.getElementById("tv-codigo-topbar"),
  rondaTopbar: document.getElementById("tv-ronda-topbar"),
  btnSom: document.getElementById("btn-tv-som"),
  icoSom: document.getElementById("ico-som"),
  btnDef: document.getElementById("btn-tv-definicoes"),
  btnPausa: document.getElementById("btn-tv-pausa"),
  btnFull: document.getElementById("btn-tv-fullscreen"),

  btnSplashAbrir: document.getElementById("btn-splash-abrir"),
  btnSplashRetomar: document.getElementById("btn-splash-retomar"),
  btnSplashTema: document.getElementById("btn-splash-tema"),
  splashInfo: document.getElementById("splash-info-conexao"),

  grelhaJogos: document.getElementById("tv-grelha-jogos"),
  lobbyJogoNome: document.getElementById("lobby-jogo-nome"),
  qrContainer: document.getElementById("tv-qr-container"),
  codigoGrande: document.getElementById("tv-codigo-grande"),
  linkSala: document.getElementById("tv-link-sala"),
  contadorJogadores: document.getElementById("tv-contador-jogadores"),
  avisoMinimo: document.getElementById("tv-aviso-minimo"),
  btnLobbyTrocar: document.getElementById("btn-lobby-trocar-jogo"),
  btnLobbyComecar: document.getElementById("btn-lobby-comecar"),
  grelhaJogadores: document.getElementById("tv-grelha-jogadores"),

  regrasTitulo: document.getElementById("regras-titulo"),
  regrasPassos: document.getElementById("regras-passos"),
  regrasBarra: document.getElementById("regras-barra"),
  btnRegrasSaltar: document.getElementById("btn-regras-saltar"),

  rondaBadgeFase: document.getElementById("ronda-badge-fase"),
  rondaBadgeDobro: document.getElementById("ronda-badge-dobro"),
  timerBloco: document.getElementById("tv-temporizador-bloco"),
  timerBarra: document.getElementById("tv-temporizador-barra"),
  timerNumero: document.getElementById("tv-temporizador-numero"),
  palcoJogo: document.getElementById("tv-palco-jogo"),
  statusJogadores: document.getElementById("tv-ronda-status-jogadores"),

  tabelaSubtitulo: document.getElementById("tabela-subtitulo"),
  tabelaLista: document.getElementById("tv-tabela-lista"),

  podioColunas: document.getElementById("tv-podio-colunas"),
  premiosGrelha: document.getElementById("tv-premios-grelha"),
  btnPodioRepetir: document.getElementById("btn-podio-repetir"),
  btnPodioTrocar: document.getElementById("btn-podio-trocar"),
  btnPodioEncerrar: document.getElementById("btn-podio-encerrar"),

  modalDef: document.getElementById("modal-definicoes"),
  btnFecharDef: document.getElementById("btn-fechar-def"),
  btnGuardarDef: document.getElementById("btn-guardar-def"),
  defTema: document.getElementById("def-tema"),
  defRondas: document.getElementById("def-rondas"),
  defFiltro: document.getElementById("def-filtro"),
  defVoz: document.getElementById("def-voz"),
  defModoFamilia: document.getElementById("def-modo-familia"),
  defSom: document.getElementById("def-som"),
  defTeste2: document.getElementById("def-teste-2"),

  modalPausa: document.getElementById("modal-pausa"),
  pausaJogadoresLista: document.getElementById("pausa-jogadores-lista"),
  btnPausaContX: document.getElementById("btn-pausa-continuar-x"),
  btnPausaCont: document.getElementById("btn-pausa-continuar"),
  btnPausaSaltar: document.getElementById("btn-pausa-saltar"),
  btnPausaLobby: document.getElementById("btn-pausa-lobby")
};

// Instâncias globais
const timers = new GestorTimers();
const fx = new MotorFxCanvas(document.getElementById("fx-canvas"));
const toze = new ApresentadorToZe({
  canvas: document.getElementById("host-canvas"),
  fallbackEl: document.getElementById("host-svg-fallback"),
  balaoEl: document.getElementById("toze-balao"),
  textoEl: document.getElementById("toze-texto")
});

// Estado interno da TV
const app = {
  codigoSala: "",
  unsubSala: null,
  sala: null,
  config: {
    tema: "festa_neon",
    totalRondas: 6,
    filtro: "familia",
    modoFamilia: true,
    vozToze: "cartoon",
    somAtivo: true,
    modoTeste2: false
  },
  usadasPorJogo: {
    quem_familia: new Set(),
    mentira_pegada: new Set()
  },
  estadoLocalRonda: null,
  faseToken: 0,
  tempoInicioFase: 0,
  tempoRestantePausaMs: 0,
  callbackFimFaseAtual: null,
  jogadoresConhecidos: new Set(),
  reacoesVistas: new Set(),
  ultimoComandoVipId: null,
  avisoFaltaUm: false,
  avisoRapido: false,
  ultimoTickSeg: -1,
  ultimaChaveRondaRender: "",
  statsSessao: {},
  lobbyParadoTimer: null
};

// ==========================================================================
// INICIALIZAÇÃO E CONTROLOS GERAIS
// ==========================================================================
async function inicializarTV() {
  dom.badgeModo.textContent = MODO_LOCAL ? "Modo Teste Local" : "Online · Firebase";
  if (MODO_LOCAL) {
    dom.splashInfo.textContent = "Modo Teste Local ativo: abre o link da sala noutros separadores para testar sem configurar o Firebase.";
  }

  renderizarMenuJogos();
  ligarEventosUI();

  // Verificar se existe última sala para retomar
  const ultima = obterUltimaSalaTV();
  if (ultima) {
    try {
      await iniciarConexao();
      if (await salaExiste(ultima)) {
        dom.btnSplashRetomar.textContent = `Retomar Sala ${ultima}`;
        dom.btnSplashRetomar.classList.remove("is-oculto");
      } else {
        limparUltimaSalaTV();
      }
    } catch {}
  }
}

function mostrarTelaTV(nomeEstado) {
  document.body.dataset.estado = nomeEstado;
  document.querySelectorAll(".app-tv .tela").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tela === nomeEstado);
  });

  const emJogo = ["REGRAS", "RONDA", "TABELA"].includes(nomeEstado);
  dom.btnPausa.classList.toggle("is-oculto", !emJogo);
  dom.topbarSala.classList.toggle("is-visivel", Boolean(app.codigoSala) && nomeEstado !== "SPLASH");

  if (nomeEstado === "SPLASH") toze.definirPalco("oculto");
  else if (nomeEstado === "MENU" || nomeEstado === "REGRAS") toze.definirPalco("menu");
  else if (nomeEstado === "LOBBY") toze.definirPalco("lobby");
  else if (nomeEstado === "PODIO") toze.definirPalco("podio");
  else toze.definirPalco("compacto");
}

function aplicarConfigLocal(cfg) {
  app.config = { ...app.config, ...cfg };
  document.documentElement.dataset.tema = app.config.tema;
  audio.definirAtivo(app.config.somAtivo);
  dom.icoSom.textContent = app.config.somAtivo ? "🔊" : "🔇";
  toze.definirModoVoz(app.config.vozToze);
  toze.definirFiltro(app.config.filtro);

  // Sincronizar campos do modal
  dom.defTema.value = app.config.tema;
  dom.defRondas.value = String(app.config.totalRondas);
  dom.defFiltro.value = app.config.filtro;
  dom.defVoz.value = app.config.vozToze;
  dom.defModoFamilia.checked = Boolean(app.config.modoFamilia);
  dom.defSom.checked = Boolean(app.config.somAtivo);
  dom.defTeste2.checked = Boolean(app.config.modoTeste2);
}

function renderizarMenuJogos() {
  dom.grelhaJogos.innerHTML = CATALOGO_JOGOS.map((jogo, i) => `
    <button type="button" class="cartao-jogo stagger-item ${jogo.ativo ? "" : "is-breve"}" style="--i:${i}" data-jogo="${jogo.id}" ${jogo.ativo ? "" : "disabled"}>
      <div class="jogo-topo">
        <span class="jogo-icone">${jogo.icone}</span>
        <span class="jogo-meta-tag">${escaparHtml(jogo.etiqueta)}</span>
      </div>
      <h3 class="titulo-cartao">${escaparHtml(jogo.nome)}</h3>
      <p class="jogo-desc">${escaparHtml(jogo.descricao)}</p>
    </button>
  `).join("");

  dom.grelhaJogos.querySelectorAll(".cartao-jogo:not(.is-breve)").forEach((btn) => {
    btn.addEventListener("click", () => selecionarJogoNoMenu(btn.dataset.jogo));
  });
}

function ligarEventosUI() {
  dom.btnSplashAbrir.addEventListener("click", () => abrirNovaSala());
  dom.btnSplashRetomar.addEventListener("click", () => retomarSalaExistente(obterUltimaSalaTV()));
  dom.btnSplashTema.addEventListener("click", () => {
    const novo = app.config.tema === "festa_neon" ? "tabuleiro_quente" : "festa_neon";
    aplicarConfigLocal({ tema: novo });
  });

  dom.btnSom.addEventListener("click", () => {
    audio.desbloquear();
    aplicarConfigLocal({ somAtivo: !app.config.somAtivo });
  });

  dom.btnDef.addEventListener("click", () => dom.modalDef.classList.add("is-aberto"));
  dom.btnFecharDef.addEventListener("click", () => dom.modalDef.classList.remove("is-aberto"));
  dom.btnGuardarDef.addEventListener("click", async () => {
    aplicarConfigLocal({
      tema: dom.defTema.value,
      totalRondas: Number(dom.defRondas.value),
      filtro: dom.defFiltro.value,
      vozToze: dom.defVoz.value,
      modoFamilia: dom.defModoFamilia.checked,
      somAtivo: dom.defSom.checked,
      modoTeste2: dom.defTeste2.checked
    });
    dom.modalDef.classList.remove("is-aberto");
    if (app.codigoSala) {
      await atualizarConfig(app.codigoSala, {
        tema: app.config.tema,
        totalRondas: app.config.totalRondas,
        filtro: app.config.filtro,
        modoFamilia: app.config.modoFamilia,
        modoTeste2: app.config.modoTeste2
      });
    }
    atualizarBotaoComecarLobby();
  });

  dom.btnFull.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  dom.btnLobbyTrocar.addEventListener("click", async () => {
    audio.tocar("clique");
    pararTimerLobbyParado();
    await atualizarMeta(app.codigoSala, { estado: "MENU" });
    mostrarTelaTV("MENU");
    toze.falarEvento("menu");
  });

  dom.btnLobbyComecar.addEventListener("click", () => iniciarPartida());
  dom.btnRegrasSaltar.addEventListener("click", () => {
    audio.tocar("clique");
    comecarRonda(1);
  });

  // Pausa
  dom.btnPausa.addEventListener("click", () => alternarPausa());
  dom.btnPausaContX.addEventListener("click", () => alternarPausa(false));
  dom.btnPausaCont.addEventListener("click", () => alternarPausa(false));
  dom.btnPausaSaltar.addEventListener("click", () => {
    alternarPausa(false);
    if (typeof app.callbackFimFaseAtual === "function") {
      const fn = app.callbackFimFaseAtual;
      app.callbackFimFaseAtual = null;
      timers.limparTudo();
      fn();
    }
  });
  dom.btnPausaLobby.addEventListener("click", () => voltarAoLobby());

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (dom.modalDef.classList.contains("is-aberto")) {
        dom.modalDef.classList.remove("is-aberto");
      } else if (["REGRAS", "RONDA", "TABELA"].includes(document.body.dataset.estado)) {
        alternarPausa();
      }
    }
  });

  // Ações do Pódio
  dom.btnPodioRepetir.addEventListener("click", () => reiniciarMesmoJogo());
  dom.btnPodioTrocar.addEventListener("click", () => voltarAoLobby(true));
  dom.btnPodioEncerrar.addEventListener("click", async () => {
    timers.limparTudo();
    pararTimerLobbyParado();
    toze.calar();
    if (app.unsubSala) app.unsubSala();
    if (app.codigoSala) await encerrarSala(app.codigoSala);
    limparUltimaSalaTV();
    app.codigoSala = "";
    app.sala = null;
    dom.btnSplashRetomar.classList.add("is-oculto");
    mostrarTelaTV("SPLASH");
  });
}

// ==========================================================================
// GESTÃO DE SALA E SINCRONIZAÇÃO EM TEMPO REAL
// ==========================================================================
async function abrirNovaSala() {
  audio.desbloquear();
  audio.tocar("clique");
  await iniciarConexao();

  const codigo = gerarCodigoSala();
  app.codigoSala = codigo;
  app.jogadoresConhecidos.clear();
  app.reacoesVistas.clear();
  app.ultimoComandoVipId = null;

  await criarSala(codigo, {
    estado: "MENU",
    jogoAtivo: "quem_familia",
    vipUid: "",
    pausado: false,
    config: {
      tema: app.config.tema,
      totalRondas: app.config.totalRondas,
      filtro: app.config.filtro,
      modoFamilia: app.config.modoFamilia,
      modoTeste2: app.config.modoTeste2
    }
  });

  guardarUltimaSalaTV(codigo);
  prepararQrELinks(codigo);
  ligarEscutaSala(codigo);
  mostrarTelaTV("MENU");
  toze.falarEvento("menu");
}

async function retomarSalaExistente(codigo) {
  audio.desbloquear();
  await iniciarConexao();
  app.codigoSala = codigo;
  prepararQrELinks(codigo);
  ligarEscutaSala(codigo);
  await atualizarMeta(codigo, { estado: "LOBBY", pausado: false });
  mostrarTelaTV("LOBBY");
  toze.falarEvento("lobby_aberto");
}

function prepararQrELinks(codigo) {
  dom.codigoTopbar.textContent = codigo;
  dom.codigoGrande.textContent = codigo;
  const urlComando = new URL(`jogar.html?sala=${codigo}`, window.location.href).href;
  dom.linkSala.href = urlComando;
  dom.linkSala.textContent = MODO_LOCAL
    ? `Abrir comando de teste (jogar.html?sala=${codigo})`
    : urlComando.replace(/^https?:\/\//, "");
  renderizarQrCode(dom.qrContainer, urlComando);
}

function ligarEscutaSala(codigo) {
  if (app.unsubSala) app.unsubSala();
  app.unsubSala = escutarSala(codigo, (sala) => {
    if (!sala) return;
    aoAtualizarSala(sala);
  });
}

async function selecionarJogoNoMenu(jogoId) {
  audio.tocar("clique");
  await atualizarMeta(app.codigoSala, {
    jogoAtivo: jogoId,
    estado: "LOBBY",
    pausado: false
  });
  mostrarTelaTV("LOBBY");
  iniciarTimerLobbyParado();
  toze.falarEvento("lobby_aberto");
}

function iniciarTimerLobbyParado() {
  pararTimerLobbyParado();
  app.lobbyParadoTimer = setInterval(() => {
    if (document.body.dataset.estado !== "LOBBY") return;
    const n = Object.keys(app.sala?.jogadores || {}).length;
    if (n < obterMinJogadores()) {
      toze.falarEvento("lobby_parado");
    }
  }, 24000);
}

function pararTimerLobbyParado() {
  clearInterval(app.lobbyParadoTimer);
  app.lobbyParadoTimer = null;
}

function obterMinJogadores() {
  if (app.config.modoTeste2) return 2;
  const jogo = CATALOGO_JOGOS.find((j) => j.id === app.sala?.meta?.jogoAtivo);
  return jogo?.minJogadores || 3;
}

async function aoAtualizarSala(sala) {
  app.sala = sala;
  const meta = sala.meta || {};
  const jogadoresMap = sala.jogadores || {};
  const listaJogadores = Object.values(jogadoresMap).sort((a, b) => (a.entrouEm || 0) - (b.entrouEm || 0));

  // 1) Promover VIP automaticamente se estiver vazio ou saiu
  if (listaJogadores.length > 0 && (!meta.vipUid || !jogadoresMap[meta.vipUid])) {
    const primeiroAtivo = listaJogadores.find((j) => j.conectado !== false) || listaJogadores[0];
    if (primeiroAtivo) {
      await atualizarMeta(app.codigoSala, { vipUid: primeiroAtivo.uid });
      return;
    }
  }

  // 2) Detetar novos jogadores para saudação do Tó-Zé
  for (const jog of listaJogadores) {
    if (!app.jogadoresConhecidos.has(jog.uid)) {
      app.jogadoresConhecidos.add(jog.uid);
      audio.tocar("entrada");
      toze.olharPara(0.48, 0.12);
      if (jog.uid === meta.vipUid && listaJogadores.length === 1) {
        toze.falarEvento("vip_entrou", { nome: jog.nome });
      } else {
        toze.falarEvento("jogador_entrou", { nome: jog.nome });
      }
    }
  }

  // 3) Processar reações flutuantes
  for (const [rid, reac] of Object.entries(sala.reacoes || {})) {
    if (!app.reacoesVistas.has(rid)) {
      app.reacoesVistas.add(rid);
      if (Date.now() - (reac.ts || 0) < 10000) {
        fx.lancarReacao(reac.emoji, reac.autor);
      }
    }
  }

  // 4) Processar comandos do VIP
  const cmd = sala.comandosVip;
  if (cmd && cmd.id && cmd.id !== app.ultimoComandoVipId && cmd.uid === meta.vipUid) {
    app.ultimoComandoVipId = cmd.id;
    executarComandoVip(cmd);
  }

  // 5) Atualizar UI específica do estado atual
  if (meta.estado === "LOBBY") {
    renderizarLobbyTV(sala, listaJogadores);
  } else if (meta.estado === "RONDA" && sala.ronda) {
    atualizarRondaTV(sala, listaJogadores);
  }
}

async function executarComandoVip(cmd) {
  const estado = app.sala?.meta?.estado;
  switch (cmd.tipo) {
    case "TROCAR_JOGO":
      if (estado === "LOBBY" && MODULOS_JOGO[cmd.dados?.jogoId]) {
        audio.tocar("clique");
        await atualizarMeta(app.codigoSala, { jogoAtivo: cmd.dados.jogoId });
      }
      break;
    case "TOGGLE_MODO_FAMILIA":
      if (estado === "LOBBY") {
        aplicarConfigLocal({ modoFamilia: !app.config.modoFamilia });
        await atualizarConfig(app.codigoSala, { modoFamilia: app.config.modoFamilia });
      }
      break;
    case "CICLO_RONDAS":
      if (estado === "LOBBY") {
        const prox = app.config.totalRondas === 4 ? 6 : app.config.totalRondas === 6 ? 8 : 4;
        aplicarConfigLocal({ totalRondas: prox });
        await atualizarConfig(app.codigoSala, { totalRondas: prox });
      }
      break;
    case "INICIAR":
      if (estado === "LOBBY") iniciarPartida();
      break;
    case "SALTAR_REGRAS":
      if (estado === "REGRAS") comecarRonda(1);
      break;
    case "PAUSAR":
      if (["REGRAS", "RONDA", "TABELA"].includes(estado)) alternarPausa();
      break;
    case "REPETIR":
      if (estado === "PODIO") reiniciarMesmoJogo();
      break;
    case "VOLTAR_LOBBY":
      voltarAoLobby(cmd.dados?.irMenu);
      break;
  }
}

function renderizarLobbyTV(sala, listaJogadores) {
  const jogo = CATALOGO_JOGOS.find((j) => j.id === sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
  dom.lobbyJogoNome.textContent = jogo.nome.toUpperCase();
  dom.contadorJogadores.textContent = `${listaJogadores.length} / ${jogo.maxJogadores}`;

  const slotsHtml = [];
  for (let i = 0; i < 10; i++) {
    const j = listaJogadores[i];
    if (j) {
      const eVip = j.uid === sala.meta.vipUid;
      const offline = j.conectado === false;
      slotsHtml.push(`
        <div class="slot-jogador ${offline ? "is-offline" : ""}" style="border-left-color:${escaparHtml(j.cor || "#ff4d6d")}">
          <span class="slot-avatar">${j.avatar}</span>
          <div class="slot-info">
            <div class="slot-nome">${escaparHtml(j.nome)}</div>
            <div class="slot-sub">${offline ? "Desligado" : "Pronto para jogar"}</div>
          </div>
          ${eVip ? `<span class="badge-vip">VIP</span>` : ""}
        </div>
      `);
    } else {
      slotsHtml.push(`
        <div class="slot-jogador is-vazio">
          <span class="slot-avatar">➕</span>
          <div class="slot-info">
            <div class="slot-nome">Lugar Livre</div>
            <div class="slot-sub">Lê o código QR</div>
          </div>
        </div>
      `);
    }
  }
  dom.grelhaJogadores.innerHTML = slotsHtml.join("");
  atualizarBotaoComecarLobby();
}

function atualizarBotaoComecarLobby() {
  if (!app.sala) return;
  const ativos = Object.values(app.sala.jogadores || {}).filter((j) => j.conectado !== false);
  const min = obterMinJogadores();
  const pode = ativos.length >= min;
  dom.btnLobbyComecar.disabled = !pode;
  dom.avisoMinimo.textContent = pode
    ? "Tudo pronto! O VIP ou a TV podem arrancar a partida."
    : `Faltam ${min - ativos.length} ${min - ativos.length === 1 ? "jogador" : "jogadores"} (mínimo ${min}).`;
}

// ==========================================================================
// CICLO COMPLETO DE PARTIDA: REGRAS -> RONDAS -> TABELA -> PÓDIO
// ==========================================================================
async function iniciarPartida() {
  const ativos = Object.values(app.sala?.jogadores || {}).filter((j) => j.conectado !== false);
  if (ativos.length < obterMinJogadores()) return;

  pararTimerLobbyParado();
  timers.limparTudo();
  audio.tocar("revelar");

  // Reiniciar pontuações e estatísticas da sessão
  app.statsSessao = {};
  const resetMap = {};
  for (const uid of Object.keys(app.sala.jogadores || {})) {
    resetMap[uid] = { pontos: 0, ultimoDelta: 0, resumoRonda: "" };
    app.statsSessao[uid] = {
      respostasRapidas: 0,
      mentirasEnganadas: 0,
      verdadesAcertadas: 0,
      acertosMaioria: 0,
      vezesEscolhido: 0
    };
  }
  await atualizarJogadoresTV(app.codigoSala, resetMap);

  const jogoInfo = CATALOGO_JOGOS.find((j) => j.id === app.sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
  dom.regrasTitulo.textContent = jogoInfo.nome;
  dom.regrasPassos.innerHTML = jogoInfo.regras.map((r, i) => `<li class="stagger-item" style="--i:${i}">${escaparHtml(r)}</li>`).join("");

  await atualizarMeta(app.codigoSala, { estado: "REGRAS", pausado: false });
  mostrarTelaTV("REGRAS");
  toze.falarEvento("regras");

  iniciarContagemVisual(8000, (prog) => {
    dom.regrasBarra.style.transform = `scaleX(${prog})`;
  }, () => comecarRonda(1));
}

async function comecarRonda(numero) {
  timers.limparTudo();
  app.faseToken += 1;
  app.ultimaChaveRondaRender = "";
  app.avisoFaltaUm = false;
  app.avisoRapido = false;

  const jogoId = app.sala.meta.jogoAtivo;
  const modulo = MODULOS_JOGO[jogoId];
  const totalRondas = app.config.totalRondas;

  const prep = modulo.prepararRonda({
    numero,
    totalRondas,
    usadasSet: app.usadasPorJogo[jogoId],
    config: app.config
  });
  app.estadoLocalRonda = prep.estadoLocalTV;

  await definirRonda(app.codigoSala, prep.rondaFirebase);
  await atualizarMeta(app.codigoSala, { estado: "RONDA", pausado: false });
  mostrarTelaTV("RONDA");

  dom.rondaTopbar.textContent = `Ronda ${numero}/${totalRondas}`;
  dom.rondaBadgeFase.textContent = `RONDA ${numero} DE ${totalRondas}`;
  dom.rondaBadgeDobro.classList.toggle("is-oculto", !prep.rondaFirebase.eFinal);

  const duracaoIntroMs = prep.rondaFirebase.duracaoSeg * 1000;
  iniciarTemporizadorFase(duracaoIntroMs, () => {
    if (jogoId === "quem_familia") avancarQuemFamiliaVotar();
    else avancarMentiraPegadaMentir();
  });
}

// ---- FLUXO JOGO 1: QUEM DA FAMÍLIA? ----
async function avancarQuemFamiliaVotar() {
  const seg = app.estadoLocalRonda.tempoVotar;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  audio.tocar("clique");

  await atualizarRonda(app.codigoSala, {
    fase: "VOTAR",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000
  });

  iniciarTemporizadorFase(seg * 1000, () => revelarQuemFamilia());
}

async function revelarQuemFamilia() {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.timerBloco.classList.add("is-oculto");

  const res = JOGO_QUEM_FAMILIA.calcularResultados(app.sala);
  await aplicarPontosRonda(res);

  const revBase = res.revelacao;
  const totalPassos = Math.max(1, revBase.itens.length);

  for (let passo = 1; passo <= totalPassos; passo++) {
    await atualizarRonda(app.codigoSala, {
      fase: "REVELAR",
      dadosPublicos: {
        ...app.sala.ronda.dadosPublicos,
        revelacao: { ...revBase, passoVisivel: passo }
      }
    });
    audio.tocar(passo === totalPassos ? "verdade" : "revelar");

    if (passo === totalPassos) {
      const jogadores = app.sala.jogadores || {};
      if (revBase.unanimidade && revBase.vencedores[0]) {
        toze.falarEvento("qf_unanimidade", { nome: jogadores[revBase.vencedores[0]]?.nome || "" });
        fx.lancarConfetis(45);
      } else if (revBase.autoVotos.length) {
        toze.falarEvento("qf_autovoto", { nome: jogadores[revBase.autoVotos[0]]?.nome || "" });
      } else if (revBase.empate) {
        toze.falarEvento("qf_empate");
      } else if (revBase.vencedores[0]) {
        toze.falarEvento("qf_vencedor", { nome: jogadores[revBase.vencedores[0]]?.nome || "" });
      }
    }

    await esperarCancelavel(passo === totalPassos ? 4200 : 2000);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  mostrarTabelaIntermedia();
}

// ---- FLUXO JOGO 2: MENTIRA PEGADA ----
async function avancarMentiraPegadaMentir() {
  const seg = app.estadoLocalRonda.tempoMentir;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  audio.tocar("clique");

  await atualizarRonda(app.codigoSala, {
    fase: "MENTIR",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000
  });

  iniciarTemporizadorFase(seg * 1000, () => avancarMentiraPegadaVotar());
}

async function avancarMentiraPegadaVotar() {
  timers.limparTudo();
  const opcoesPublicas = JOGO_MENTIRA_PEGADA.construirOpcoesVotacao(app.sala, app.estadoLocalRonda);
  const seg = app.estadoLocalRonda.tempoVotar;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  audio.tocar("revelar");

  await atualizarRonda(app.codigoSala, {
    fase: "VOTAR",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000,
    dadosPublicos: {
      ...app.sala.ronda.dadosPublicos,
      opcoesVotacao: opcoesPublicas
    }
  });

  iniciarTemporizadorFase(seg * 1000, () => revelarMentiraPegada());
}

async function revelarMentiraPegada() {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.timerBloco.classList.add("is-oculto");

  const res = JOGO_MENTIRA_PEGADA.calcularResultados(app.sala, app.estadoLocalRonda);
  await aplicarPontosRonda(res);

  const revBase = res.revelacao;
  const totalPassos = Math.max(1, revBase.passos.length);

  for (let passo = 1; passo <= totalPassos; passo++) {
    const passoAtualObj = revBase.passos[passo - 1];
    await atualizarRonda(app.codigoSala, {
      fase: "REVELAR",
      dadosPublicos: {
        ...app.sala.ronda.dadosPublicos,
        revelacao: { ...revBase, passoVisivel: passo }
      }
    });

    if (passoAtualObj?.tipo === "mentira") {
      audio.tocar("mentira");
      const vit = passoAtualObj.enganados[0]?.nome || "Alguém";
      const aut = passoAtualObj.autoresNomes[0] || "a casa";
      toze.falarEvento("mp_enganou", { nomeA: vit, nomeB: aut });
    } else {
      audio.tocar("verdade");
      if (revBase.ninguemAcertou) {
        toze.falarEvento("mp_ninguem_acertou");
      } else {
        toze.falarEvento("mp_verdade");
        fx.lancarConfetis(40);
      }
    }

    await esperarCancelavel(passo === totalPassos ? 4600 : 3200);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  mostrarTabelaIntermedia();
}

async function aplicarPontosRonda(res) {
  const jogadores = app.sala.jogadores || {};
  const updates = {};
  for (const [uid, j] of Object.entries(jogadores)) {
    const ganho = res.pontosGanhos[uid] || 0;
    updates[uid] = {
      pontos: (j.pontos || 0) + ganho,
      ultimoDelta: ganho,
      resumoRonda: res.resumos[uid] || ""
    };
    const st = app.statsSessao[uid] || (app.statsSessao[uid] = {
      respostasRapidas: 0, mentirasEnganadas: 0, verdadesAcertadas: 0, acertosMaioria: 0, vezesEscolhido: 0
    });
    const d = res.estatisticasDelta?.[uid] || {};
    st.mentirasEnganadas += d.mentirasEnganadas || 0;
    st.verdadesAcertadas += d.verdadesAcertadas || 0;
    st.acertosMaioria += d.acertosMaioria || 0;
    st.vezesEscolhido += d.vezesEscolhido || 0;
  }
  await atualizarJogadoresTV(app.codigoSala, updates);
}

// ==========================================================================
// RENDERIZAÇÃO DA RONDA + AUTO-AVANÇO + GATILHOS TÓ-ZÉ
// ==========================================================================
function atualizarRondaTV(sala, listaJogadores) {
  const ronda = sala.ronda;
  const modulo = MODULOS_JOGO[sala.meta.jogoAtivo];
  if (!ronda || !modulo) return;

  const passoRev = ronda.dadosPublicos?.revelacao?.passoVisivel ?? "";
  const chaveRender = `${ronda.numero}|${ronda.fase}|${passoRev}`;
  if (chaveRender !== app.ultimaChaveRondaRender) {
    app.ultimaChaveRondaRender = chaveRender;
    dom.timerBloco.classList.toggle("is-oculto", ronda.fase === "REVELAR");
    modulo.renderTV(dom.palcoJogo, sala);
  }

  // Atualizar pílulas de status dos jogadores e detetar conclusão antecipada
  const faseInput = ronda.fase === "MENTIR" || ronda.fase === "VOTAR";
  dom.statusJogadores.classList.toggle("is-oculto", !faseInput);
  if (!faseInput) return;

  const mapaSubmissoes = ronda.fase === "MENTIR" ? (ronda.respostas || {}) : (ronda.votos || {});
  const ativos = listaJogadores.filter((j) => j.conectado !== false);

  dom.statusJogadores.innerHTML = ativos.map((j) => {
    const pronto = Boolean(mapaSubmissoes[j.uid]);
    return `<span class="pilula-status-jog ${pronto ? "is-pronto" : ""}">${j.avatar} ${escaparHtml(j.nome)}${pronto ? " ✓" : ""}</span>`;
  }).join("");

  // Detetar resposta relâmpago (<4s)
  const submetidos = ativos.filter((j) => Boolean(mapaSubmissoes[j.uid]));
  if (submetidos.length === 1 && !app.avisoRapido) {
    const primeiro = submetidos[0];
    const sub = mapaSubmissoes[primeiro.uid];
    if (sub && app.tempoInicioFase && (sub.ts - app.tempoInicioFase) < 4200) {
      app.avisoRapido = true;
      audio.tocar("pronto");
      if (app.statsSessao[primeiro.uid]) app.statsSessao[primeiro.uid].respostasRapidas += 1;
      toze.falarEvento("resposta_rapida", { nome: primeiro.nome }, 3200);
    }
  }

  // Detetar "falta só 1 jogador"
  const faltam = ativos.filter((j) => !mapaSubmissoes[j.uid]);
  if (faltam.length === 1 && ativos.length >= 3 && !app.avisoFaltaUm) {
    app.avisoFaltaUm = true;
    toze.falarEvento("falta_um", { nome: faltam[0].nome }, 3600);
  }

  // Avançar imediatamente quando 100% dos jogadores ativos responderem
  if (ativos.length > 0 && faltam.length === 0 && typeof app.callbackFimFaseAtual === "function" && !sala.meta.pausado) {
    const fn = app.callbackFimFaseAtual;
    app.callbackFimFaseAtual = null;
    timers.limparTudo();
    audio.tocar("pronto");
    timers.agendar(fn, 650);
  }
}

// ==========================================================================
// TABELA INTERMÉDIA E PÓDIO FINAL
// ==========================================================================
async function mostrarTabelaIntermedia() {
  timers.limparTudo();
  const rondaNum = app.sala.ronda?.numero || 1;
  const total = app.sala.ronda?.totalRondas || app.config.totalRondas;

  if (rondaNum >= total) {
    mostrarPodioFinal();
    return;
  }

  await atualizarMeta(app.codigoSala, { estado: "TABELA" });
  mostrarTelaTV("TABELA");
  dom.tabelaSubtitulo.textContent = `APÓS A RONDA ${rondaNum} DE ${total}`;

  const ordenados = Object.values(app.sala.jogadores || {})
    .sort((a, b) => (b.pontos || 0) - (a.pontos || 0));

  dom.tabelaLista.innerHTML = ordenados.map((j, i) => {
    const delta = j.ultimoDelta || 0;
    return `
      <div class="linha-ranking stagger-item ${i === 0 ? "is-lider" : ""}" style="--i:${i}">
        <span class="rank-pos mono-tabular">#${i + 1}</span>
        <span class="slot-avatar">${j.avatar}</span>
        <span class="rank-nome">${escaparHtml(j.nome)}</span>
        <span class="rank-delta mono-tabular">${delta > 0 ? `+${delta}` : ""}</span>
        <span class="rank-pontos mono-tabular" data-roll-uid="${escaparHtml(j.uid)}">${Math.max(0, (j.pontos || 0) - delta)} pts</span>
      </div>
    `;
  }).join("");

  // Rolagem suave dos pontos (d3motion-updated)
  ordenados.forEach((j) => {
    const el = dom.tabelaLista.querySelector(`[data-roll-uid="${j.uid}"]`);
    const antes = Math.max(0, (j.pontos || 0) - (j.ultimoDelta || 0));
    rollNumero(el, antes, j.pontos || 0, 750, " pts");
  });

  if (ordenados[0]) {
    toze.falarEvento("tabela", { nome: ordenados[0].nome, pontos: ordenados[0].pontos || 0 });
  }

  timers.agendar(() => comecarRonda(rondaNum + 1), 5400);
}

async function mostrarPodioFinal() {
  timers.limparTudo();
  await atualizarMeta(app.codigoSala, { estado: "PODIO" });
  mostrarTelaTV("PODIO");
  audio.tocar("podio");
  fx.lancarConfetis(120);

  const ordenados = Object.values(app.sala.jogadores || {})
    .sort((a, b) => (b.pontos || 0) - (a.pontos || 0));

  // Ordem visual do pódio: 2.º | 1.º | 3.º
  const slots = [
    { pos: 2, jog: ordenados[1], med: "🥈" },
    { pos: 1, jog: ordenados[0], med: "🥇" },
    { pos: 3, jog: ordenados[2], med: "🥉" }
  ];

  dom.podioColunas.innerHTML = slots.map((s, idx) => {
    if (!s.jog) return `<div></div>`;
    return `
      <div class="podio-degrau lugar-${s.pos} stagger-item" style="--i:${idx}">
        <span class="podio-avatar">${s.jog.avatar}</span>
        <span class="etiqueta-destaque">${s.med} ${s.pos}.º LUGAR</span>
        <h3 class="titulo-cartao">${escaparHtml(s.jog.nome)}</h3>
        <span class="rank-pontos mono-tabular">${s.jog.pontos || 0} pts</span>
      </div>
    `;
  }).join("");

  // 3 Medalhas Cómicas da Partida
  const premios = calcularPremiosPartida(ordenados);
  dom.premiosGrelha.innerHTML = premios.map((p, idx) => `
    <div class="cartao-premio stagger-item" style="--i:${idx}">
      <span class="premio-titulo">${p.titulo}</span>
      <span class="premio-vencedor">${p.avatar} ${escaparHtml(p.nome)}</span>
      <span class="premio-detalhe">${escaparHtml(p.detalhe)}</span>
    </div>
  `).join("");

  if (ordenados[0]) {
    toze.falarEvento("podio", { nome: ordenados[0].nome, pontos: ordenados[0].pontos || 0 }, 7000);
  }
}

function calcularPremiosPartida(ordenados) {
  if (!ordenados.length) return [];
  const melhorPor = (chave) => {
    return [...ordenados].sort((a, b) => (app.statsSessao[b.uid]?.[chave] || 0) - (app.statsSessao[a.uid]?.[chave] || 0))[0];
  };

  const jogoId = app.sala?.meta?.jogoAtivo;
  const maisRapido = melhorPor("respostasRapidas");

  if (jogoId === "mentira_pegada") {
    const mentiroso = melhorPor("mentirasEnganadas");
    const detetive = melhorPor("verdadesAcertadas");
    return [
      {
        titulo: "🤥 Mais Mentiroso",
        avatar: mentiroso.avatar,
        nome: mentiroso.nome,
        detalhe: `Enganou ${app.statsSessao[mentiroso.uid]?.mentirasEnganadas || 0} familiares`
      },
      {
        titulo: "🔍 Radar da Verdade",
        avatar: detetive.avatar,
        nome: detetive.nome,
        detalhe: `Descobriu ${app.statsSessao[detetive.uid]?.verdadesAcertadas || 0} verdades`
      },
      {
        titulo: "⚡ Dedo Mais Rápido",
        avatar: maisRapido.avatar,
        nome: maisRapido.nome,
        detalhe: "Sempre o primeiro a carregar no botão"
      }
    ];
  }

  const alvoFam = melhorPor("vezesEscolhido");
  const sintonia = melhorPor("acertosMaioria");
  return [
    {
      titulo: "🌟 Protagonista da Família",
      avatar: alvoFam.avatar,
      nome: alvoFam.nome,
      detalhe: `Escolhido pela maioria ${app.statsSessao[alvoFam.uid]?.vezesEscolhido || 0} vezes`
    },
    {
      titulo: "🧠 Leitor de Mentes",
      avatar: sintonia.avatar,
      nome: sintonia.nome,
      detalhe: `Acertou na maioria ${app.statsSessao[sintonia.uid]?.acertosMaioria || 0} vezes`
    },
    {
      titulo: "⚡ Dedo Mais Rápido",
      avatar: maisRapido.avatar,
      nome: maisRapido.nome,
      detalhe: "Reflexos de campeão no comando"
    }
  ];
}

async function reiniciarMesmoJogo() {
  audio.tocar("clique");
  iniciarPartida();
}

async function voltarAoLobby(irParaMenu = false) {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.modalPausa.classList.remove("is-aberto");
  const destino = irParaMenu ? "MENU" : "LOBBY";
  await atualizarMeta(app.codigoSala, { estado: destino, pausado: false });
  mostrarTelaTV(destino);
  if (destino === "LOBBY") iniciarTimerLobbyParado();
  else toze.falarEvento("menu");
}

// ==========================================================================
// TEMPORIZADORES CANCELÁVEIS E MODAL DE PAUSA
// ==========================================================================
function iniciarTemporizadorFase(duracaoMs, aoTerminar) {
  timers.limparTudo();
  app.callbackFimFaseAtual = aoTerminar;
  app.ultimoTickSeg = -1;
  const inicio = Date.now();
  const fim = inicio + duracaoMs;

  const atualizarUI = () => {
    const restante = Math.max(0, fim - Date.now());
    app.tempoRestantePausaMs = restante;
    const seg = Math.ceil(restante / 1000);
    const prog = duracaoMs > 0 ? restante / duracaoMs : 0;

    dom.timerNumero.textContent = String(seg);
    dom.timerBarra.style.transform = `scaleX(${prog})`;
    dom.timerBarra.classList.toggle("is-urgente", seg <= 5);

    if (seg <= 5 && seg > 0 && seg !== app.ultimoTickSeg) {
      app.ultimoTickSeg = seg;
      audio.tocar("tick");
    }
  };

  atualizarUI();
  timers.repetir(atualizarUI, 120);
  timers.agendar(() => {
    timers.limparTudo();
    const fn = app.callbackFimFaseAtual;
    app.callbackFimFaseAtual = null;
    if (typeof fn === "function") {
      if (["MENTIR", "VOTAR"].includes(app.sala?.ronda?.fase)) {
        toze.falarEvento("tempo_esgotado", {}, 2400);
      }
      fn();
    }
  }, duracaoMs);
}

function iniciarContagemVisual(duracaoMs, aoProgresso, aoTerminar) {
  timers.limparTudo();
  app.callbackFimFaseAtual = aoTerminar;
  const fim = Date.now() + duracaoMs;
  const passo = () => {
    const rest = Math.max(0, fim - Date.now());
    app.tempoRestantePausaMs = rest;
    aoProgresso(rest / duracaoMs);
  };
  passo();
  timers.repetir(passo, 80);
  timers.agendar(() => {
    timers.limparTudo();
    const fn = app.callbackFimFaseAtual;
    app.callbackFimFaseAtual = null;
    if (typeof fn === "function") fn();
  }, duracaoMs);
}

function esperarCancelavel(ms) {
  return new Promise((resolve) => {
    timers.agendar(resolve, ms);
  });
}

async function alternarPausa(forcarEstado) {
  const estaPausado = dom.modalPausa.classList.contains("is-aberto");
  const abrir = forcarEstado !== undefined ? forcarEstado : !estaPausado;

  if (abrir) {
    timers.limparTudo();
    dom.modalPausa.classList.add("is-aberto");
    renderizarListaJogadoresPausa();
    await atualizarMeta(app.codigoSala, { pausado: true });
  } else {
    dom.modalPausa.classList.remove("is-aberto");
    await atualizarMeta(app.codigoSala, { pausado: false });
    if (typeof app.callbackFimFaseAtual === "function") {
      const rest = Math.max(2000, app.tempoRestantePausaMs || 5000);
      if (app.sala?.ronda) {
        await atualizarRonda(app.codigoSala, { terminaEm: Date.now() + rest });
      }
      iniciarTemporizadorFase(rest, app.callbackFimFaseAtual);
    }
  }
}

function renderizarListaJogadoresPausa() {
  const lista = Object.values(app.sala?.jogadores || {});
  dom.pausaJogadoresLista.innerHTML = lista.map((j) => `
    <div class="pausa-jog-linha">
      <span>${j.avatar} <strong>${escaparHtml(j.nome)}</strong> ${j.conectado === false ? "(Offline)" : ""}</span>
      <button type="button" class="btn btn-perigo" data-remover-uid="${escaparHtml(j.uid)}">Remover</button>
    </div>
  `).join("");

  dom.pausaJogadoresLista.querySelectorAll("[data-remover-uid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await removerJogador(app.codigoSala, btn.dataset.removerUid);
      btn.closest(".pausa-jog-linha")?.remove();
    });
  });
}

inicializarTV();
