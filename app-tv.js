// ==========================================================================
// APP TV — MÁQUINA DE ESTADOS DO ANFITRIÃO (v4: Animações Polidas + 3 Jogos)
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
  normalizarTexto,
  escaparHtml
} from "./motor-core.js";

import { ApresentadorToZe } from "./motor-apresentador.js";
import { JOGO_QUEM_FAMILIA } from "./jogo-quem-familia.js";
import { JOGO_MENTIRA_PEGADA } from "./jogo-mentira-pegada.js";
import {
  JOGO_RODA_SORTE,
  FATIAS_PREMIOS,
  VOGAIS,
  serializarGrelhaPublica,
  contarRestantes,
  obterTextoMascarado,
  resetarMotorRoda
} from "./jogo-roda-sorte.js";
import { JOGO_RABISCO_MALUCO, resetarReplayDesenho } from "./jogo-rabisco-maluco.js";
import { JOGO_RESPOSTA_TUGA } from "./jogo-resposta-tuga.js";

const MODULOS_JOGO = {
  quem_familia: JOGO_QUEM_FAMILIA,
  mentira_pegada: JOGO_MENTIRA_PEGADA,
  roda_sorte: JOGO_RODA_SORTE,
  rabisco_maluco: JOGO_RABISCO_MALUCO,
  resposta_tuga: JOGO_RESPOSTA_TUGA
};

const dom = {
  badgeModo: document.getElementById("tv-badge-modo"),
  estudioSala: document.getElementById("tv-estudio-sala"),
  codigoEstudio: document.getElementById("tv-codigo-estudio"),
  rondaEstudio: document.getElementById("tv-ronda-estudio"),
  btnSom: document.getElementById("btn-tv-som"),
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

const timers = new GestorTimers();
const fx = new MotorFxCanvas(document.getElementById("fx-canvas"));
const toze = new ApresentadorToZe({
  canvas: document.getElementById("host-canvas"),
  fallbackEl: document.getElementById("host-svg-fallback"),
  balaoEl: document.getElementById("toze-balao"),
  textoEl: document.getElementById("toze-texto")
});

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
    mentira_pegada: new Set(),
    roda_sorte: new Set(),
    rabisco_maluco: new Set(),
    resposta_tuga: new Set()
  },
  estadoLocalRonda: null,
  ordemRodaSorte: [],
  ultimoVencedorRodaUid: "",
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
  dom.badgeModo.classList.toggle("is-oculto", !MODO_LOCAL);
  if (MODO_LOCAL) {
    dom.splashInfo.textContent = "Modo local ativo: abre o link da sala noutros separadores para experimentar.";
    dom.splashInfo.classList.remove("is-oculto");
  }

  renderizarMenuJogos();
  ligarEventosUI();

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
  dom.estudioSala.classList.toggle("is-oculto", !app.codigoSala);
  dom.rondaEstudio.classList.toggle("is-oculto", nomeEstado !== "RONDA" && nomeEstado !== "TABELA");

  toze.definirPalco(nomeEstado.toLowerCase());
}

function aplicarConfigLocal(cfg) {
  app.config = { ...app.config, ...cfg };
  document.documentElement.dataset.tema = app.config.tema;
  audio.definirAtivo(app.config.somAtivo);
  dom.btnSom.setAttribute("aria-pressed", String(Boolean(app.config.somAtivo)));
  dom.btnSom.querySelector(".ico-som-on")?.classList.toggle("is-oculto", !app.config.somAtivo);
  dom.btnSom.querySelector(".ico-som-off")?.classList.toggle("is-oculto", Boolean(app.config.somAtivo));
  toze.definirModoVoz(app.config.vozToze);
  toze.definirFiltro(app.config.filtro);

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
        ${jogo.etiqueta ? `<span class="badge-aviso">${escaparHtml(jogo.etiqueta)}</span>` : ""}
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
  dom.modalDef.addEventListener("click", (e) => {
    if (e.target === dom.modalDef) dom.modalDef.classList.remove("is-aberto");
  });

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
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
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
  dom.codigoEstudio.textContent = codigo;
  const urlComando = new URL(`jogar.html?sala=${codigo}`, window.location.href).href;
  dom.linkSala.href = urlComando;
  dom.linkSala.textContent = MODO_LOCAL
    ? "Abrir comando noutro separador"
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
    if (n < obterMinJogadores()) toze.falarEvento("lobby_parado");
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

  if (listaJogadores.length > 0 && (!meta.vipUid || !jogadoresMap[meta.vipUid])) {
    const primeiroAtivo = listaJogadores.find((j) => j.conectado !== false) || listaJogadores[0];
    if (primeiroAtivo) {
      await atualizarMeta(app.codigoSala, { vipUid: primeiroAtivo.uid });
      return;
    }
  }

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

  for (const [rid, reac] of Object.entries(sala.reacoes || {})) {
    if (!app.reacoesVistas.has(rid)) {
      app.reacoesVistas.add(rid);
      if (Date.now() - (reac.ts || 0) < 10000) {
        fx.lancarReacao(reac.emoji, reac.autor);
      }
    }
  }

  const cmd = sala.comandosVip;
  if (cmd && cmd.id && cmd.id !== app.ultimoComandoVipId && cmd.uid === meta.vipUid) {
    app.ultimoComandoVipId = cmd.id;
    executarComandoVip(cmd);
  }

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

// Atualização incremental do Lobby (não destrói jogadores existentes -> zero piscar)
function renderizarLobbyTV(sala, listaJogadores) {
  const jogo = CATALOGO_JOGOS.find((j) => j.id === sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
  dom.lobbyJogoNome.textContent = jogo.nome;
  dom.contadorJogadores.textContent = `${listaJogadores.length}/${jogo.maxJogadores}`;

  if (!listaJogadores.length) {
    dom.grelhaJogadores.innerHTML = `
      <div class="lobby-vazio">
        Nenhum jogador ligado. Aponta a câmara do telemóvel para o código QR ao lado.
      </div>
    `;
    atualizarBotaoComecarLobby();
    return;
  }

  const vazioEl = dom.grelhaJogadores.querySelector(".lobby-vazio");
  if (vazioEl) vazioEl.remove();

  const ativosSet = new Set(listaJogadores.map((j) => j.uid));
  dom.grelhaJogadores.querySelectorAll(".slot-jogador").forEach((el) => {
    if (!ativosSet.has(el.dataset.uid)) el.remove();
  });

  listaJogadores.forEach((j) => {
    const eVip = j.uid === sala.meta.vipUid;
    const offline = j.conectado === false;
    let slot = dom.grelhaJogadores.querySelector(`.slot-jogador[data-uid="${j.uid}"]`);

    if (!slot) {
      slot = document.createElement("div");
      slot.className = "slot-jogador is-novo-slot";
      slot.dataset.uid = j.uid;
      slot.innerHTML = `
        <span class="slot-avatar" style="--cor-jog:${escaparHtml(j.cor || "#ff4d6d")}">${j.avatar}</span>
        <div class="slot-info">
          <div class="slot-nome">${escaparHtml(j.nome)}</div>
          <div class="slot-sub is-oculto">Sem ligação</div>
        </div>
        <span class="badge-vip is-oculto">VIP</span>
      `;
      dom.grelhaJogadores.appendChild(slot);
    }

    slot.classList.toggle("is-offline", offline);
    slot.querySelector(".slot-sub")?.classList.toggle("is-oculto", !offline);
    slot.querySelector(".badge-vip")?.classList.toggle("is-oculto", !eVip);
  });

  atualizarBotaoComecarLobby();
}

function atualizarBotaoComecarLobby() {
  if (!app.sala) return;
  const ativos = Object.values(app.sala.jogadores || {}).filter((j) => j.conectado !== false);
  const min = obterMinJogadores();
  const pode = ativos.length >= min;
  dom.btnLobbyComecar.disabled = !pode;
  dom.avisoMinimo.textContent = pode
    ? "Tudo pronto para começar o jogo."
    : `Faltam ${min - ativos.length} ${min - ativos.length === 1 ? "jogador" : "jogadores"} para começar.`;
}

// ==========================================================================
// CICLO DE PARTIDA: REGRAS -> RONDAS -> TABELA -> PÓDIO
// ==========================================================================
async function iniciarPartida() {
  const ativos = Object.values(app.sala?.jogadores || {}).filter((j) => j.conectado !== false);
  if (ativos.length < obterMinJogadores()) return;

  pararTimerLobbyParado();
  timers.limparTudo();
  audio.tocar("revelar");

  app.ordemRodaSorte = [];
  app.ultimoVencedorRodaUid = "";
  app.statsSessao = {};
  const resetMap = {};

  for (const uid of Object.keys(app.sala.jogadores || {})) {
    resetMap[uid] = { pontos: 0, ultimoDelta: 0, resumoRonda: "" };
    app.statsSessao[uid] = {
      respostasRapidas: 0,
      mentirasEnganadas: 0,
      verdadesAcertadas: 0,
      acertosMaioria: 0,
      vezesEscolhido: 0,
      paineisResolvidos: 0,
      vogaisCompradas: 0,
      bancarrotas: 0,
      rabiscosAdivinhadosAutor: 0,
      rabiscosSemAcertoAutor: 0,
      rabiscosAcertados: 0,
      melhorDuelo: 0,
      goleadas: 0
    };
  }
  await atualizarJogadoresTV(app.codigoSala, resetMap);

  const jogoInfo = CATALOGO_JOGOS.find((j) => j.id === app.sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
  dom.regrasTitulo.textContent = `Regras: ${jogoInfo.nome}`;
  dom.regrasPassos.innerHTML = jogoInfo.regras.map((r, i) => `<li class="stagger-item" style="--i:${i}">${escaparHtml(r)}</li>`).join("");

  await atualizarMeta(app.codigoSala, { estado: "REGRAS", pausado: false });
  mostrarTelaTV("REGRAS");
  toze.falarEvento("regras");

  iniciarContagemVisual(8000, (prog) => {
    dom.regrasBarra.style.setProperty("--prog", String(prog));
  }, () => comecarRonda(1));
}

async function comecarRonda(numero) {
  timers.limparTudo();
  app.ultimaChaveRondaRender = "";
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  resetarMotorRoda();
  resetarReplayDesenho();
  dom.palcoJogo.innerHTML = "";
  dom.statusJogadores.innerHTML = "";

  const jogoId = app.sala.meta.jogoAtivo;
  const modulo = MODULOS_JOGO[jogoId];
  const ativosCount = Object.values(app.sala.jogadores || {}).filter((j) => j.conectado !== false).length;
  let totalRondas = app.config.totalRondas;
  if (jogoId === "roda_sorte") totalRondas = Math.min(app.config.totalRondas, 4);
  else if (jogoId === "rabisco_maluco") totalRondas = ativosCount <= 4 ? 2 : 1;
  else if (jogoId === "resposta_tuga") totalRondas = 3;

  const jogadoresLista = Object.values(app.sala.jogadores || {}).sort((a, b) => (a.entrouEm || 0) - (b.entrouEm || 0));
  let proximoInicialUid = "";
  if (jogoId === "roda_sorte" && app.ordemRodaSorte.length && app.ultimoVencedorRodaUid) {
    const idxPrev = app.ordemRodaSorte.indexOf(app.ultimoVencedorRodaUid);
    proximoInicialUid = app.ordemRodaSorte[(idxPrev + 1) % app.ordemRodaSorte.length];
  }

  const prep = modulo.prepararRonda({
    numero,
    totalRondas,
    usadasSet: app.usadasPorJogo[jogoId],
    config: app.config,
    jogadoresLista,
    ordemExistente: app.ordemRodaSorte,
    proximoInicialUid
  });
  app.estadoLocalRonda = prep.estadoLocalTV;

  await definirRonda(app.codigoSala, prep.rondaFirebase);
  await atualizarMeta(app.codigoSala, { estado: "RONDA", pausado: false });
  mostrarTelaTV("RONDA");

  dom.rondaEstudio.textContent = `Ronda ${numero}/${totalRondas}`;
  dom.rondaBadgeFase.textContent = `Ronda ${numero} de ${totalRondas}`;
  dom.rondaBadgeDobro.textContent = jogoId === "roda_sorte" && prep.estadoLocalTV.eRelampago
    ? "Painel Relâmpago"
    : jogoId === "resposta_tuga" && prep.rondaFirebase.eFinal
      ? "Final à Tuga"
      : "Ronda final (2×)";
  dom.rondaBadgeDobro.classList.toggle("is-oculto", !prep.rondaFirebase.eFinal);

  const duracaoIntroMs = prep.rondaFirebase.duracaoSeg * 1000;

  if (jogoId === "rabisco_maluco") {
    const picasso = melhorPor("rabiscosAdivinhadosAutor");
    const abstrato = melhorPor("rabiscosSemAcertoAutor");
    const tradutor = melhorPor("rabiscosAcertados");
    return [
      {
        titulo: "🎨 Picasso da Sala",
        avatar: picasso.avatar,
        nome: picasso.nome,
        detalhe: `Desenhos adivinhados ${app.statsSessao[picasso.uid]?.rabiscosAdivinhadosAutor || 0} vezes`
      },
      {
        titulo: "🖌️ Arte Abstrata",
        avatar: abstrato.avatar,
        nome: abstrato.nome,
        detalhe: `${app.statsSessao[abstrato.uid]?.rabiscosSemAcertoAutor || 0} obras incompreendidas`
      },
      {
        titulo: "🧠 Tradutor de Rabiscos",
        avatar: tradutor.avatar,
        nome: tradutor.nome,
        detalhe: `Acertou ${app.statsSessao[tradutor.uid]?.rabiscosAcertados || 0} títulos originais`
      }
    ];
  }

  if (jogoId === "resposta_tuga") {
    const standup = melhorPor("melhorDuelo");
    const goleador = melhorPor("goleadas");
    return [
      {
        titulo: "🎤 Rei do Stand-Up",
        avatar: standup.avatar,
        nome: standup.nome,
        detalhe: `Melhor duelo: ${app.statsSessao[standup.uid]?.melhorDuelo || 0} pts`
      },
      {
        titulo: "🔥 Caçador de Goleadas",
        avatar: goleador.avatar,
        nome: goleador.nome,
        detalhe: `${app.statsSessao[goleador.uid]?.goleadas || 0} vitórias unânimes`
      },
      {
        titulo: "⚡ Piada Instantânea",
        avatar: maisRapido.avatar,
        nome: maisRapido.nome,
        detalhe: "Sempre o primeiro a mandar a boca"
      }
    ];
  }

  if (jogoId === "roda_sorte") {
    app.ordemRodaSorte = [...prep.estadoLocalTV.ordem];
    dom.timerBloco.classList.add("is-oculto");

    if (prep.rondaFirebase.fase === "SORTEIO") {
      const pausaSorteioMs = Math.round(900 + Math.random() * 500);
      timers.agendar(async () => {
        const inicioUid = prep.rondaFirebase.dadosPublicos.jogadorAtualUid;
        const nomeIni = app.sala?.jogadores?.[inicioUid]?.nome || "Jogador";
        audio.tocar("verdade");
        toze.falarEvento("rs_sorteio", { nome: nomeIni });
        await atualizarRonda(app.codigoSala, {
          dadosPublicos: {
            ...app.sala.ronda.dadosPublicos,
            avisoPainel: `${nomeIni} começa a rodar!`
          }
        });
        timers.agendar(() => iniciarTurnoRodaSorte(), 1800);
      }, 5200 + pausaSorteioMs);
    } else if (prep.rondaFirebase.fase === "RELAMPAGO_INTRO") {
      toze.falarEvento("rs_relampago");
      timers.agendar(() => iniciarPainelRelampago(), 3000);
    } else {
      timers.agendar(() => iniciarTurnoRodaSorte(), 2600);
    }
    return;
  }

  if (jogoId === "rabisco_maluco") {
    app.tempoInicioFase = Date.now();
    dom.timerBloco.classList.remove("is-oculto");
    iniciarTemporizadorFase(prep.estadoLocalTV.tempoDesenhar * 1000, () => iniciarExposicaoRabiscoMaluco());
    return;
  }

  if (jogoId === "resposta_tuga") {
    app.tempoInicioFase = Date.now();
    dom.timerBloco.classList.remove("is-oculto");
    if (prep.estadoLocalTV.eFinal) {
      toze.falarEvento("rt_final");
      iniciarTemporizadorFase(prep.estadoLocalTV.tempoEscrever * 1000, () => avancarRespostaTugaVotarFinal());
    } else {
      iniciarTemporizadorFase(prep.estadoLocalTV.tempoEscrever * 1000, () => iniciarDuelosRespostaTuga());
    }
    return;
  }

  iniciarTemporizadorFase(duracaoIntroMs, () => {
    if (jogoId === "quem_familia") avancarQuemFamiliaVotar();
    else avancarMentiraPegadaMentir();
  });
}

// ==========================================================================
// JOGO 1: QUEM DA FAMÍLIA?
// ==========================================================================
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
        fx.lancarConfetis(60);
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

// ==========================================================================
// JOGO 2: MENTIRA PEGADA
// ==========================================================================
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
        fx.lancarConfetis(55);
      }
    }

    await esperarCancelavel(passo === totalPassos ? 4600 : 3200);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  mostrarTabelaIntermedia();
}

// ==========================================================================
// JOGO 3: RODA DA FAMÍLIA (Turnos + Swipe + Vogais + Painel Relâmpago)
// ==========================================================================
async function sincronizarPublicoRodaSorte(fase, extras = {}, duracaoSeg = 0) {
  const st = app.estadoLocalRonda;
  const rest = contarRestantes(st.matriz);
  const jogadorAtualUid = st.ordem[st.indiceTurno] || st.ordem[0] || "";

  await atualizarRonda(app.codigoSala, {
    fase,
    duracaoSeg,
    terminaEm: duracaoSeg > 0 ? Date.now() + duracaoSeg * 1000 : 0,
    dadosPublicos: {
      ...(app.sala?.ronda?.dadosPublicos || {}),
      tema: st.painel.tema,
      eRelampago: st.eRelampago,
      grelha: serializarGrelhaPublica(st.matriz, extras.destacadas || []),
      textoMascarado: obterTextoMascarado(st.matriz),
      letrasUsadas: [...st.letrasUsadas],
      ordemTurnos: [...st.ordem],
      jogadorAtualUid,
      saldosRonda: { ...st.saldosRonda },
      escudos: { ...st.escudos },
      soFaltamVogais: rest.consoantes === 0 && rest.vogais > 0,
      vogaisRestantes: rest.vogais,
      bloqueadosRelampago: { ...st.bloqueadosRelampago },
      ...extras
    }
  });
}

async function iniciarTurnoRodaSorte(avisoCustom = "") {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  // Garantir jogador conectado
  const jogadores = app.sala.jogadores || {};
  for (let tries = 0; tries < st.ordem.length; tries++) {
    const uid = st.ordem[st.indiceTurno];
    if (jogadores[uid] && jogadores[uid].conectado !== false) break;
    st.indiceTurno = (st.indiceTurno + 1) % st.ordem.length;
  }

  const uidAtivo = st.ordem[st.indiceTurno];
  const nomeAtivo = jogadores[uidAtivo]?.nome || "Jogador";
  const rest = contarRestantes(st.matriz);

  if (rest.consoantes === 0 && !st.avisouSoVogais) {
    st.avisouSoVogais = true;
    toze.falarEvento("rs_so_faltam_vogais");
  }

  const seg = st.tempoDecisao;
  dom.timerBloco.classList.remove("is-oculto");
  await sincronizarPublicoRodaSorte("DECISAO", {
    valorAtual: null,
    giro: null,
    avisoPainel: avisoCustom || `Vez de ${nomeAtivo} — roda, compra vogal ou resolve!`
  }, seg);

  iniciarTemporizadorFase(seg * 1000, () => {
    passarTurnoRodaSorte(`Tempo esgotado para ${nomeAtivo}! Passa a vez.`);
  });
}

async function passarTurnoRodaSorte(mensagem = "") {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st) return;
  st.indiceTurno = (st.indiceTurno + 1) % st.ordem.length;
  await iniciarTurnoRodaSorte(mensagem);
}

async function processarComandosRodaSorte(sala) {
  const st = app.estadoLocalRonda;
  const ronda = sala.ronda;
  if (!st || !ronda || sala.meta.pausado) return;

  const respostas = ronda.respostas || {};
  const fase = ronda.fase;

  // Painel Relâmpago: qualquer jogador desbloqueado pode carregar no Buzzer
  if (fase === "RELAMPAGO_ABRIR") {
    for (const [uid, cmd] of Object.entries(respostas)) {
      const prevSeq = st.ultimoSeqPorUid[uid] || 0;
      if (!cmd || (cmd.seq || 0) <= prevSeq) continue;
      st.ultimoSeqPorUid[uid] = cmd.seq;

      if (cmd.acao === "BUZZER") {
        const bloqAte = st.bloqueadosRelampago[uid] || 0;
        if (bloqAte > Date.now()) continue;
        ativarResponderRelampago(uid);
        return;
      }
    }
    return;
  }

  if (fase === "RELAMPAGO_RESPONDER") {
    const respUid = ronda.dadosPublicos?.relampagoResponderUid;
    const cmd = respostas[respUid];
    if (!cmd) return;
    const prevSeq = st.ultimoSeqPorUid[respUid] || 0;
    if ((cmd.seq || 0) <= prevSeq) return;
    st.ultimoSeqPorUid[respUid] = cmd.seq;

    if (cmd.acao === "RESOLVER") {
      validarSolucaoRelampago(respUid, cmd.texto);
    }
    return;
  }

  // Turnos normais: só aceita comando do jogador ativo
  const uidAtivo = st.ordem[st.indiceTurno];
  const cmd = respostas[uidAtivo];
  if (!cmd) return;
  const prevSeq = st.ultimoSeqPorUid[uidAtivo] || 0;
  if ((cmd.seq || 0) <= prevSeq) return;
  st.ultimoSeqPorUid[uidAtivo] = cmd.seq;

  if (fase === "DECISAO") {
    if (cmd.acao === "GIRAR") {
      executarGiroRodaSorte(uidAtivo, Number(cmd.forca) || 0.7);
    } else if (cmd.acao === "PEDIR_VOGAL") {
      if ((st.saldosRonda[uidAtivo] || 0) >= 250 && contarRestantes(st.matriz).vogais > 0) {
        st.saldosRonda[uidAtivo] -= 250;
        if (app.statsSessao[uidAtivo]) app.statsSessao[uidAtivo].vogaisCompradas += 1;
        audio.tocar("clique");
        pedirLetraRodaSorte(uidAtivo, true);
      }
    } else if (cmd.acao === "PEDIR_RESOLVER") {
      audio.tocar("clique");
      pedirResolverRodaSorte(uidAtivo);
    }
  } else if (fase === "CONSOANTE" && cmd.acao === "CONSOANTE") {
    revelarLetraRodaSorte(uidAtivo, String(cmd.letra || "").toUpperCase(), false);
  } else if (fase === "VOGAL" && cmd.acao === "VOGAL") {
    revelarLetraRodaSorte(uidAtivo, String(cmd.letra || "").toUpperCase(), true);
  } else if (fase === "RESOLVER" && cmd.acao === "RESOLVER") {
    validarSolucaoNormal(uidAtivo, cmd.texto);
  }
}

async function executarGiroRodaSorte(uid, forca) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";

  const idxFatia = Math.floor(Math.random() * FATIAS_PREMIOS.length);
  const fatia = FATIAS_PREMIOS[idxFatia];
  st.fatiaAtual = fatia;

  const forcaNorm = Math.max(0.35, Math.min(1, forca));
  const duracaoMs = Math.round(5200 + forcaNorm * 2200);
  const pausaDramaticaMs = Math.round(900 + Math.random() * 500); // Aleatória entre 0.9s e 1.4s
  dom.timerBloco.classList.add("is-oculto");

  await sincronizarPublicoRodaSorte("GIRAR", {
    avisoPainel: `${nome} lançou a roda!`,
    giro: {
      id: `giro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tipo: "premios",
      indiceAlvo: idxFatia,
      forca: forcaNorm,
      desvio: (Math.random() - 0.5),
      duracaoMs
    }
  });

  timers.agendar(async () => {
    if (app.sala?.meta?.estado !== "RONDA") return;

    if (fatia.tipo === "bancarrota") {
      if ((st.escudos[uid] || 0) > 0) {
        st.escudos[uid] -= 1;
        audio.tocar("revelar");
        toze.falarEvento("rs_escudo_salvou", { nome });
        await iniciarTurnoRodaSorte(`🛡️ O escudo salvou ${nome} da Bancarrota! Joga outra vez.`);
        return;
      }
      st.saldosRonda[uid] = 0;
      if (app.statsSessao[uid]) app.statsSessao[uid].bancarrotas += 1;
      audio.tocar("bancarrota");
      toze.falarEvento("rs_bancarrota", { nome });
      await esperarCancelavel(1600);
      passarTurnoRodaSorte(`💀 Bancarrota para ${nome}!`);
      return;
    }

    if (fatia.tipo === "perde") {
      if ((st.escudos[uid] || 0) > 0) {
        st.escudos[uid] -= 1;
        audio.tocar("revelar");
        toze.falarEvento("rs_escudo_salvou", { nome });
        await iniciarTurnoRodaSorte(`🛡️ O escudo anulou o Perde a Vez de ${nome}!`);
        return;
      }
      audio.tocar("erro");
      toze.falarEvento("rs_perde_vez", { nome });
      await esperarCancelavel(1500);
      passarTurnoRodaSorte(`${nome} perdeu a vez!`);
      return;
    }

    if (fatia.tipo === "escudo") {
      st.escudos[uid] = (st.escudos[uid] || 0) + 1;
    }

    audio.tocar("pronto");
    pedirLetraRodaSorte(uid, false);
  }, duracaoMs + pausaDramaticaMs);
}

async function pedirLetraRodaSorte(uid, eVogal) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";
  const fatia = st.fatiaAtual;
  const seg = st.tempoLetra;

  let valorTxt = "";
  if (!eVogal && fatia) {
    if (fatia.tipo === "dobro") valorTxt = "2× Dobro do saldo";
    else if (fatia.tipo === "escudo") valorTxt = "🛡️ Escudo + 200 pts/letra";
    else valorTxt = `${fatia.valor} pts por letra`;
  }

  dom.timerBloco.classList.remove("is-oculto");
  await sincronizarPublicoRodaSorte(eVogal ? "VOGAL" : "CONSOANTE", {
    giro: null,
    valorAtual: valorTxt,
    avisoPainel: eVogal
      ? `${nome} comprou uma vogal!`
      : `${nome} tirou ${valorTxt} — escolhe uma consoante!`
  }, seg);

  iniciarTemporizadorFase(seg * 1000, () => {
    passarTurnoRodaSorte(`${nome} não escolheu letra a tempo!`);
  });
}

async function revelarLetraRodaSorte(uid, letra, eVogal) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";

  if (!letra || st.letrasUsadas.includes(letra)) {
    iniciarTurnoRodaSorte();
    return;
  }
  st.letrasUsadas.push(letra);

  const posicoes = [];
  st.matriz.forEach((linha, r) => {
    linha.forEach((cel, c) => {
      if (cel.tipo === "letra" && !cel.revelada && cel.base === letra) {
        posicoes.push({ r, c, chave: `${r}_${c}` });
      }
    });
  });

  dom.timerBloco.classList.add("is-oculto");

  if (!posicoes.length) {
    audio.tocar("erro");
    toze.falarEvento("rs_letra_falhou", { nome, letra });
    await sincronizarPublicoRodaSorte("REVELAR_LETRA", {
      avisoPainel: `Não há nenhuma letra "${letra}" no painel!`
    });
    await esperarCancelavel(1800);
    passarTurnoRodaSorte();
    return;
  }

  // Revelar letras uma a uma (280ms cada) com som ascendente
  const destacadas = [];
  for (let i = 0; i < posicoes.length; i++) {
    const p = posicoes[i];
    st.matriz[p.r][p.c].revelada = true;
    destacadas.push(p.chave);
    audio.tocar("letra", i);
    await sincronizarPublicoRodaSorte("REVELAR_LETRA", {
      destacadas,
      avisoPainel: `${posicoes.length} ${posicoes.length === 1 ? "letra" : "letras"} "${letra}"!`
    });
    await esperarCancelavel(280);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  let ganho = 0;
  if (!eVogal && st.fatiaAtual) {
    if (st.fatiaAtual.tipo === "dobro") {
      const atual = st.saldosRonda[uid] || 0;
      ganho = atual > 0 ? atual : 300;
    } else {
      ganho = (st.fatiaAtual.valor || 200) * posicoes.length;
    }
    st.saldosRonda[uid] = (st.saldosRonda[uid] || 0) + ganho;
  }

  if (posicoes.length >= 3 && !eVogal) {
    toze.falarEvento("rs_letra_multipla", { nome, letra, quantidade: posicoes.length, pontos: ganho });
  }

  await sincronizarPublicoRodaSorte("REVELAR_LETRA", {
    destacadas: [],
    avisoPainel: eVogal
      ? `Vogal "${letra}" revelada! ${nome} continua a jogar.`
      : `${nome} ganhou +${ganho} pts e mantém a vez!`
  });

  await esperarCancelavel(1100);
  if (contarRestantes(st.matriz).total === 0) {
    resolverPainelRodaSorte(uid, false);
  } else {
    iniciarTurnoRodaSorte();
  }
}

async function pedirResolverRodaSorte(uid) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";
  const seg = st.tempoResolver;

  dom.timerBloco.classList.remove("is-oculto");
  await sincronizarPublicoRodaSorte("RESOLVER", {
    giro: null,
    valorAtual: null,
    avisoPainel: `${nome} está a tentar resolver o painel!`
  }, seg);

  iniciarTemporizadorFase(seg * 1000, () => {
    passarTurnoRodaSorte(`${nome} não enviou a solução a tempo!`);
  });
}

async function validarSolucaoNormal(uid, texto) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";

  if (normalizarTexto(texto) === st.solucaoNorm) {
    resolverPainelRodaSorte(uid, false);
  } else {
    audio.tocar("erro");
    toze.falarEvento("rs_falhou_resolver", { nome });
    await sincronizarPublicoRodaSorte("REVELAR_LETRA", {
      avisoPainel: `Não era "${String(texto || "").trim().toUpperCase()}"! Passa a vez.`
    });
    await esperarCancelavel(2000);
    passarTurnoRodaSorte();
  }
}

// ---- PAINEL RELÂMPAGO (ÚLTIMA RONDA — TODOS COM BUZZER) ----
async function iniciarPainelRelampago() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  dom.timerBloco.classList.add("is-oculto");
  await sincronizarPublicoRodaSorte("RELAMPAGO_ABRIR", {
    relampagoResponderUid: "",
    avisoPainel: "⚡ A abrir letras! Carrega no botão mal saibas a frase!"
  });

  const revelarProxima = async () => {
    if (app.sala?.meta?.estado !== "RONDA" || app.sala?.ronda?.fase !== "RELAMPAGO_ABRIR") return;

    const fechadas = [];
    st.matriz.forEach((linha, r) => {
      linha.forEach((cel, c) => {
        if (cel.tipo === "letra" && !cel.revelada) fechadas.push({ r, c, chave: `${r}_${c}` });
      });
    });

    if (!fechadas.length) {
      await finalizarRelampagoSemVencedor();
      return;
    }

    const pick = fechadas[Math.floor(Math.random() * fechadas.length)];
    st.matriz[pick.r][pick.c].revelada = true;
    audio.tocar("letra", 2);

    await sincronizarPublicoRodaSorte("RELAMPAGO_ABRIR", {
      destacadas: [pick.chave],
      relampagoResponderUid: "",
      avisoPainel: "⚡ Quem sabe a resposta? Carrega no botão!"
    });

    if (fechadas.length <= 1) {
      timers.agendar(() => finalizarRelampagoSemVencedor(), 2500);
    } else {
      timers.agendar(revelarProxima, 1400);
    }
  };

  timers.agendar(revelarProxima, 800);
}

async function ativarResponderRelampago(uid) {
  timers.limparTudo();
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";
  audio.tocar("buzzer");

  dom.timerBloco.classList.remove("is-oculto");
  await sincronizarPublicoRodaSorte("RELAMPAGO_RESPONDER", {
    relampagoResponderUid: uid,
    avisoPainel: `⚡ ${nome} carregou no botão! Tem 12 segundos para resolver!`
  }, 12);

  iniciarTemporizadorFase(12000, async () => {
    app.estadoLocalRonda.bloqueadosRelampago[uid] = Date.now() + 5000;
    audio.tocar("erro");
    toze.falarEvento("rs_falhou_resolver", { nome });
    await iniciarPainelRelampago();
  });
}

async function validarSolucaoRelampago(uid, texto) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const nome = app.sala.jogadores?.[uid]?.nome || "Jogador";

  if (normalizarTexto(texto) === st.solucaoNorm) {
    resolverPainelRodaSorte(uid, true);
  } else {
    st.bloqueadosRelampago[uid] = Date.now() + 5000;
    audio.tocar("erro");
    toze.falarEvento("rs_falhou_resolver", { nome });
    await sincronizarPublicoRodaSorte("RELAMPAGO_ABRIR", {
      relampagoResponderUid: "",
      avisoPainel: `${nome} falhou (bloqueado 5s)! O painel continua a abrir!`
    });
    timers.agendar(() => iniciarPainelRelampago(), 1500);
  }
}

async function finalizarRelampagoSemVencedor() {
  timers.limparTudo();
  dom.timerBloco.classList.add("is-oculto");
  audio.tocar("erro");
  await sincronizarPublicoRodaSorte("PAINEL_RESOLVIDO", {
    avisoPainel: "Ninguém resolveu o Painel Relâmpago a tempo!"
  });
  await esperarCancelavel(3200);
  mostrarTabelaIntermedia();
}

async function resolverPainelRodaSorte(vencedorUid, eRelampago) {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const jogadores = app.sala.jogadores || {};
  const nomeVenc = jogadores[vencedorUid]?.nome || "Jogador";

  // Revelar todas as letras do painel
  st.matriz.forEach((linha) => {
    linha.forEach((cel) => {
      if (cel.tipo === "letra") cel.revelada = true;
    });
  });

  app.ultimoVencedorRodaUid = vencedorUid;
  if (app.statsSessao[vencedorUid]) app.statsSessao[vencedorUid].paineisResolvidos += 1;

  const bonus = eRelampago ? 1500 : (st.eFinal ? 2000 : 1000);
  const pontosGanhos = {};
  const resumos = {};

  for (const [uid] of Object.entries(jogadores)) {
    const prov = st.saldosRonda[uid] || 0;
    if (uid === vencedorUid) {
      const total = prov + bonus;
      pontosGanhos[uid] = total;
      resumos[uid] = `Resolveste o painel! +${total} pts (inclui +${bonus} de bónus)`;
    } else {
      // Regra familiar anti-frustração: restantes guardam 50% do saldo provisório
      const guardado = Math.round(prov * 0.5);
      pontosGanhos[uid] = guardado;
      resumos[uid] = guardado > 0
        ? `${nomeVenc} resolveu o painel, mas guardaste +${guardado} pts!`
        : `${nomeVenc} resolveu o painel!`;
    }
  }

  await aplicarPontosRonda({ pontosGanhos, resumos, estatisticasDelta: {} });
  dom.timerBloco.classList.add("is-oculto");

  audio.tocar("verdade");
  fx.lancarConfetis(70);
  toze.falarEvento("rs_resolveu", { nome: nomeVenc });

  await sincronizarPublicoRodaSorte("PAINEL_RESOLVIDO", {
    relampagoResponderUid: "",
    avisoPainel: `🎉 ${nomeVenc} resolveu o painel (+${pontosGanhos[vencedorUid]} pts)!`
  });

  await esperarCancelavel(4200);
  if (app.sala?.meta?.estado === "RONDA") {
    mostrarTabelaIntermedia();
  }
}


// ==========================================================================
// JOGO 4: RABISCO MALUCO (Desenho -> Replay -> Títulos -> Voto -> Revelação)
// ==========================================================================
async function iniciarExposicaoRabiscoMaluco() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  const respostas = app.sala.ronda?.respostas || {};
  const desenhos = [];

  for (const [uid, exp] of Object.entries(st.promptsPorUid || {})) {
    const r = respostas[uid];
    if (!r || r.vazio || !Array.isArray(r.tracos) || !r.tracos.length) continue;
    desenhos.push({
      autorUid: uid,
      expressao: exp,
      cores: st.coresPorUid[uid],
      tracos: r.tracos
    });
  }

  if (!desenhos.length) {
    toze.falarEvento("tempo_esgotado");
    await esperarCancelavel(1800);
    mostrarTabelaIntermedia();
    return;
  }

  st.desenhos = desenhos;
  st.indiceObra = 0;
  apresentarProximaObraRabisco();
}

async function apresentarProximaObraRabisco() {
  timers.limparTudo();
  resetarReplayDesenho();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  if (st.indiceObra >= st.desenhos.length) {
    mostrarTabelaIntermedia();
    return;
  }

  const obra = st.desenhos[st.indiceObra];
  const eUltimaObra = st.indiceObra === st.desenhos.length - 1;
  const obraPub = JOGO_RABISCO_MALUCO.construirDadosObra(obra, eUltimaObra);
  dom.rondaBadgeFase.textContent = `Obra ${st.indiceObra + 1} de ${st.desenhos.length}`;
  dom.rondaBadgeDobro.classList.toggle("is-oculto", !(st.eFinal || eUltimaObra));
  dom.timerBloco.classList.add("is-oculto");

  audio.tocar("revelar");
  toze.falarEvento("rm_obra_arte", {}, 3600);

  await atualizarRonda(app.codigoSala, {
    fase: "APRESENTAR",
    respostas: {},
    votos: {},
    dadosPublicos: {
      ...(app.sala.ronda.dadosPublicos || {}),
      obraAtual: obraPub,
      opcoesVotacao: [],
      revelacao: null
    }
  });

  timers.agendar(() => avancarRabiscoInventarTitulo(), 2500);
}

async function avancarRabiscoInventarTitulo() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const seg = st.tempoInventar;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  dom.timerBloco.classList.remove("is-oculto");
  audio.tocar("clique");

  await atualizarRonda(app.codigoSala, {
    fase: "INVENTAR_TITULO",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000
  });

  iniciarTemporizadorFase(seg * 1000, () => avancarRabiscoVotarTitulo());
}

async function avancarRabiscoVotarTitulo() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const opcoes = JOGO_RABISCO_MALUCO.construirOpcoesVotacao(app.sala, st);
  const seg = st.tempoVotar;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  dom.timerBloco.classList.remove("is-oculto");
  audio.tocar("revelar");

  await atualizarRonda(app.codigoSala, {
    fase: "VOTAR_TITULO",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000,
    dadosPublicos: {
      ...(app.sala.ronda.dadosPublicos || {}),
      opcoesVotacao: opcoes
    }
  });

  iniciarTemporizadorFase(seg * 1000, () => revelarObraRabisco());
}

async function revelarObraRabisco() {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.timerBloco.classList.add("is-oculto");

  const st = app.estadoLocalRonda;
  const res = JOGO_RABISCO_MALUCO.calcularResultadosObra(app.sala, st);
  await aplicarPontosRonda(res);

  const revBase = res.revelacao;
  const totalPassos = Math.max(1, revBase.passos.length);

  for (let passo = 1; passo <= totalPassos; passo++) {
    const passoObj = revBase.passos[passo - 1];
    await atualizarRonda(app.codigoSala, {
      fase: "REVELAR",
      dadosPublicos: {
        ...(app.sala.ronda.dadosPublicos || {}),
        revelacao: { ...revBase, passoVisivel: passo }
      }
    });

    if (passoObj?.tipo === "original") {
      audio.tocar("verdade");
      if (revBase.todosAcertaram) {
        toze.falarEvento("rm_picasso", { nome: revBase.autorNome });
        fx.lancarConfetis(60);
      } else if (revBase.ninguemAcertou) {
        toze.falarEvento("rm_ninguem_percebeu", { nome: revBase.autorNome });
      }
    } else {
      audio.tocar("mentira");
    }

    await esperarCancelavel(passo === totalPassos ? 4200 : 2800);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  st.indiceObra += 1;
  apresentarProximaObraRabisco();
}

// ==========================================================================
// JOGO 5: RESPOSTA À TUGA (Duelos 1v1 + Goleada + Final com Medalhas)
// ==========================================================================
async function iniciarDuelosRespostaTuga() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  const respostas = app.sala.ronda?.respostas || {};
  st.respostasColetadas = {};
  for (const [uid, r] of Object.entries(respostas)) {
    if (r && r.mapa) st.respostasColetadas[uid] = r.mapa;
  }
  st.indiceDuelo = 0;
  avancarProximoDueloTuga();
}

async function avancarProximoDueloTuga() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  if (!st || app.sala?.meta?.estado !== "RONDA") return;

  while (st.indiceDuelo < st.duelos.length) {
    const duelo = st.duelos[st.indiceDuelo];
    const dueloPub = JOGO_RESPOSTA_TUGA.montarDueloPublico(duelo, st.respostasColetadas);
    if (dueloPub.temA || dueloPub.temB) {
      st.dueloAtualPub = dueloPub;
      dom.rondaBadgeFase.textContent = `Ronda ${app.sala.ronda.numero} · Duelo ${st.indiceDuelo + 1} de ${st.duelos.length}`;

      // Se apenas 1 jogador respondeu, vitória automática em 3s sem desperdiçar votação
      if (!dueloPub.temA || !dueloPub.temB) {
        const faltouUid = dueloPub.temA ? dueloPub.uidB : dueloPub.uidA;
        const nomeFaltou = app.sala.jogadores?.[faltouUid]?.nome || "Alguém";
        toze.falarEvento("rt_sem_palavras", { nome: nomeFaltou });
        revelarDueloTuga();
        return;
      }

      const seg = st.tempoVotarDuelo;
      app.tempoInicioFase = Date.now();
      app.avisoFaltaUm = false;
      app.avisoRapido = false;
      dom.timerBloco.classList.remove("is-oculto");
      audio.tocar("revelar");

      await atualizarRonda(app.codigoSala, {
        fase: "VOTAR_DUELO",
        duracaoSeg: seg,
        terminaEm: Date.now() + seg * 1000,
        votos: {},
        dadosPublicos: {
          ...(app.sala.ronda.dadosPublicos || {}),
          dueloAtual: dueloPub,
          revelacaoDuelo: null
        }
      });

      iniciarTemporizadorFase(seg * 1000, () => revelarDueloTuga());
      return;
    }
    st.indiceDuelo += 1;
  }

  mostrarTabelaIntermedia();
}

async function revelarDueloTuga() {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.timerBloco.classList.add("is-oculto");

  const st = app.estadoLocalRonda;
  const dueloPub = st.dueloAtualPub;
  const res = JOGO_RESPOSTA_TUGA.calcularResultadoDuelo(app.sala, dueloPub, st.multiplicador);
  await aplicarPontosRonda(res);

  const rev = res.revelacaoDuelo;
  await atualizarRonda(app.codigoSala, {
    fase: "REVELAR_DUELO",
    dadosPublicos: {
      ...(app.sala.ronda.dadosPublicos || {}),
      dueloAtual: dueloPub,
      revelacaoDuelo: rev
    }
  });

  if (rev.goleadaA || rev.goleadaB) {
    audio.tocar("verdade");
    fx.lancarConfetis(65);
    toze.falarEvento("rt_goleada", {
      nomeA: rev.goleadaA ? rev.nomeA : rev.nomeB,
      nomeB: rev.goleadaA ? rev.nomeB : rev.nomeA
    });
  } else if (rev.empate) {
    audio.tocar("revelar");
    toze.falarEvento("rt_empate", { nomeA: rev.nomeA, nomeB: rev.nomeB });
  } else {
    audio.tocar("revelar");
  }

  await esperarCancelavel(dueloPub.temA && dueloPub.temB ? 4500 : 3200);
  if (app.sala?.meta?.estado !== "RONDA") return;
  st.indiceDuelo += 1;
  avancarProximoDueloTuga();
}

async function avancarRespostaTugaVotarFinal() {
  timers.limparTudo();
  const st = app.estadoLocalRonda;
  const opcoes = JOGO_RESPOSTA_TUGA.construirOpcoesFinal(app.sala, st);
  if (!opcoes.length) {
    mostrarPodioFinal();
    return;
  }

  const seg = st.tempoVotarFinal;
  app.tempoInicioFase = Date.now();
  app.avisoFaltaUm = false;
  app.avisoRapido = false;
  dom.timerBloco.classList.remove("is-oculto");
  audio.tocar("revelar");

  await atualizarRonda(app.codigoSala, {
    fase: "VOTAR_FINAL",
    duracaoSeg: seg,
    terminaEm: Date.now() + seg * 1000,
    votos: {},
    dadosPublicos: {
      ...(app.sala.ronda.dadosPublicos || {}),
      opcoesFinal: opcoes,
      revelacaoFinal: null
    }
  });

  iniciarTemporizadorFase(seg * 1000, () => revelarFinalRespostaTuga());
}

async function revelarFinalRespostaTuga() {
  timers.limparTudo();
  app.callbackFimFaseAtual = null;
  dom.timerBloco.classList.add("is-oculto");

  const st = app.estadoLocalRonda;
  const res = JOGO_RESPOSTA_TUGA.calcularResultadoFinal(app.sala, st);
  await aplicarPontosRonda(res);

  const itens = res.revelacaoFinal.itens || [];
  const totalPassos = Math.max(1, itens.length);

  for (let passo = 1; passo <= totalPassos; passo++) {
    await atualizarRonda(app.codigoSala, {
      fase: "REVELAR_FINAL",
      dadosPublicos: {
        ...(app.sala.ronda.dadosPublicos || {}),
        revelacaoFinal: { ...res.revelacaoFinal, passoVisivel: passo }
      }
    });
    audio.tocar(passo === totalPassos ? "verdade" : "revelar");
    if (passo === totalPassos) fx.lancarConfetis(70);
    await esperarCancelavel(passo === totalPassos ? 4500 : 2500);
    if (app.sala?.meta?.estado !== "RONDA") return;
  }

  mostrarPodioFinal();
}

// ==========================================================================
// PONTUAÇÃO E RENDERIZAÇÃO INCREMENTAL DA RONDA
// ==========================================================================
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
      respostasRapidas: 0, mentirasEnganadas: 0, verdadesAcertadas: 0,
      acertosMaioria: 0, vezesEscolhido: 0, paineisResolvidos: 0, vogaisCompradas: 0, bancarrotas: 0
    });
    const d = res.estatisticasDelta?.[uid] || {};
    st.mentirasEnganadas += d.mentirasEnganadas || 0;
    st.verdadesAcertadas += d.verdadesAcertadas || 0;
    st.acertosMaioria += d.acertosMaioria || 0;
    st.vezesEscolhido += d.vezesEscolhido || 0;
    st.rabiscosAdivinhadosAutor += d.rabiscosAdivinhadosAutor || 0;
    st.rabiscosSemAcertoAutor += d.rabiscosSemAcertoAutor || 0;
    st.rabiscosAcertados += d.rabiscosAcertados || 0;
    st.melhorDuelo = Math.max(st.melhorDuelo || 0, d.melhorDuelo || 0);
    st.goleadas += d.goleadas || 0;
  }
  await atualizarJogadoresTV(app.codigoSala, updates);
}

function atualizarRondaTV(sala, listaJogadores) {
  const ronda = sala.ronda;
  const jogoId = sala.meta.jogoAtivo;
  const modulo = MODULOS_JOGO[jogoId];
  if (!ronda || !modulo) return;

  // Fluxo específico Roda da Família
  if (jogoId === "roda_sorte") {
    dom.statusJogadores.classList.add("is-oculto");
    const pub = ronda.dadosPublicos || {};
    const chaveRS = `${ronda.numero}|${ronda.fase}|${pub.jogadorAtualUid}|${pub.relampagoResponderUid}|${(pub.letrasUsadas || []).length}|${pub.giro?.id || ""}|${pub.avisoPainel || ""}|${JSON.stringify(pub.saldosRonda || {})}|${JSON.stringify(pub.grelha || [])}`;
    if (chaveRS !== app.ultimaChaveRondaRender) {
      app.ultimaChaveRondaRender = chaveRS;
      modulo.renderTV(dom.palcoJogo, sala);
    }
    processarComandosRodaSorte(sala);
    return;
  }

  // Fluxo Quem da Família?, Mentira Pegada, Rabisco Maluco & Resposta à Tuga
  const pub = ronda.dadosPublicos || {};
  const passoRev = pub.revelacao?.passoVisivel ?? pub.revelacaoFinal?.passoVisivel ?? "";
  const idSub = pub.obraAtual?.obraId || pub.dueloAtual?.id || "";
  const chaveRender = `${ronda.numero}|${ronda.fase}|${idSub}|${passoRev}`;
  if (chaveRender !== app.ultimaChaveRondaRender) {
    app.ultimaChaveRondaRender = chaveRender;
    const faseSemTimer = ["REVELAR", "APRESENTAR", "REVELAR_DUELO", "REVELAR_FINAL"].includes(ronda.fase);
    dom.timerBloco.classList.toggle("is-oculto", faseSemTimer);
    modulo.renderTV(dom.palcoJogo, sala);
  }

  const fasesInputResp = ["MENTIR", "DESENHAR", "INVENTAR_TITULO", "ESCREVER", "ESCREVER_FINAL"];
  const fasesInputVoto = ["VOTAR", "VOTAR_TITULO", "VOTAR_DUELO", "VOTAR_FINAL"];
  const faseInput = fasesInputResp.includes(ronda.fase) || fasesInputVoto.includes(ronda.fase);
  dom.statusJogadores.classList.toggle("is-oculto", !faseInput);
  if (!faseInput) return;

  const mapaSubmissoes = fasesInputResp.includes(ronda.fase) ? (ronda.respostas || {}) : (ronda.votos || {});
  let elegiveis = listaJogadores.filter((j) => j.conectado !== false);

  // Filtrar quem realmente precisa de submeter nesta fase (ex.: autor do desenho ou duelistas ficam de fora)
  if (jogoId === "rabisco_maluco" && (ronda.fase === "INVENTAR_TITULO" || ronda.fase === "VOTAR_TITULO")) {
    elegiveis = elegiveis.filter((j) => j.uid !== pub.obraAtual?.autorUid);
  } else if (jogoId === "resposta_tuga" && ronda.fase === "VOTAR_DUELO" && elegiveis.length >= 3) {
    elegiveis = elegiveis.filter((j) => j.uid !== pub.dueloAtual?.uidA && j.uid !== pub.dueloAtual?.uidB);
  }

  const jaConcluiu = (uid) => {
    const sub = mapaSubmissoes[uid];
    if (!sub) return false;
    if (jogoId === "resposta_tuga" && ronda.fase === "ESCREVER") return Boolean(sub.completo);
    return true;
  };

  // Atualização incremental das pílulas de status (permite transição suave para .is-pronto)
  const elegIds = new Set(elegiveis.map((j) => j.uid));
  dom.statusJogadores.querySelectorAll(".pilula-status-jog").forEach((el) => {
    if (!elegIds.has(el.dataset.uid)) el.remove();
  });

  elegiveis.forEach((j) => {
    const pronto = jaConcluiu(j.uid);
    let pilula = dom.statusJogadores.querySelector(`.pilula-status-jog[data-uid="${j.uid}"]`);
    if (!pilula) {
      pilula = document.createElement("span");
      pilula.className = "pilula-status-jog";
      pilula.dataset.uid = j.uid;
      pilula.innerHTML = `${j.avatar} ${escaparHtml(j.nome)}<span class="pilula-check is-oculto"> ✓</span>`;
      dom.statusJogadores.appendChild(pilula);
    }
    pilula.classList.toggle("is-pronto", pronto);
    pilula.querySelector(".pilula-check")?.classList.toggle("is-oculto", !pronto);
  });

  const submetidos = elegiveis.filter((j) => jaConcluiu(j.uid));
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

  const faltam = elegiveis.filter((j) => !jaConcluiu(j.uid));
  if (faltam.length === 1 && elegiveis.length >= 3 && !app.avisoFaltaUm) {
    app.avisoFaltaUm = true;
    toze.falarEvento("falta_um", { nome: faltam[0].nome }, 3600);
  }

  if (elegiveis.length > 0 && faltam.length === 0 && typeof app.callbackFimFaseAtual === "function" && !sala.meta.pausado) {
    const fn = app.callbackFimFaseAtual;
    app.callbackFimFaseAtual = null;
    timers.limparTudo();
    audio.tocar("pronto");
    timers.agendar(fn, 650);
  }
}

// ==========================================================================
// TABELA INTERMÉDIA E PÓDIO FINAL (COREOGRAFIA EM TEMPOS)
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
  dom.tabelaSubtitulo.textContent = `Ronda ${rondaNum} de ${total}`;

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

  // Aguarda as linhas assentarem (260ms), acende os deltas e rola os pontos de forma cancelável
  timers.agendar(() => {
    dom.tabelaLista.querySelectorAll(".rank-delta").forEach((d) => d.classList.add("is-ativo"));
    ordenados.forEach((j) => {
      const el = dom.tabelaLista.querySelector(`[data-roll-uid="${j.uid}"]`);
      const antes = Math.max(0, (j.pontos || 0) - (j.ultimoDelta || 0));
      const cancelar = rollNumero(el, antes, j.pontos || 0, 720, " pts");
      timers.registarCancelador(cancelar);
    });
  }, 260);

  if (ordenados[0]) {
    toze.falarEvento("tabela", { nome: ordenados[0].nome, pontos: ordenados[0].pontos || 0 });
  }

  timers.agendar(() => comecarRonda(rondaNum + 1), 5400);
}

async function mostrarPodioFinal() {
  timers.limparTudo();
  await atualizarMeta(app.codigoSala, { estado: "PODIO" });
  mostrarTelaTV("PODIO");

  const ordenados = Object.values(app.sala.jogadores || {})
    .sort((a, b) => (b.pontos || 0) - (a.pontos || 0));

  // Ordem visual: 2.º | 1.º | 3.º
  const slots = [
    { pos: 2, jog: ordenados[1], med: "🥈" },
    { pos: 1, jog: ordenados[0], med: "🥇" },
    { pos: 3, jog: ordenados[2], med: "🥉" }
  ];

  dom.podioColunas.innerHTML = slots.map((s) => {
    if (!s.jog) return `<div></div>`;
    return `
      <div class="podio-degrau lugar-${s.pos}" data-podio-pos="${s.pos}">
        <span class="podio-avatar">${s.jog.avatar}</span>
        <span class="meta-etiqueta">${s.med} ${s.pos}.º lugar</span>
        <h3 class="titulo-cartao">${escaparHtml(s.jog.nome)}</h3>
        <span class="rank-pontos mono-tabular" data-podio-roll="${s.pos}">0 pts</span>
      </div>
    `;
  }).join("");

  const premios = calcularPremiosPartida(ordenados);
  dom.premiosGrelha.innerHTML = premios.map((p, idx) => `
    <div class="cartao-premio" data-premio-idx="${idx}">
      <span class="premio-titulo">${p.titulo}</span>
      <span class="premio-vencedor">${p.avatar} ${escaparHtml(p.nome)}</span>
      <span class="premio-detalhe">${escaparHtml(p.detalhe)}</span>
    </div>
  `).join("");

  // Coreografia em 4 tempos: 3.º (100ms) -> 2.º (550ms) -> 1.º + Confetis (1050ms) -> Medalhas (1750ms)
  const revelarDegrau = (pos, jog, eCampeao = false) => {
    const el = dom.podioColunas.querySelector(`[data-podio-pos="${pos}"]`);
    if (!el || !jog) return;
    el.classList.add("is-revelado");
    const numEl = el.querySelector(`[data-podio-roll="${pos}"]`);
    timers.registarCancelador(rollNumero(numEl, 0, jog.pontos || 0, eCampeao ? 850 : 620, " pts"));
    if (eCampeao) {
      audio.tocar("podio");
      fx.lancarConfetis(120);
      toze.falarEvento("podio", { nome: jog.nome, pontos: jog.pontos || 0 }, 7000);
    } else {
      audio.tocar("revelar");
    }
  };

  timers.agendar(() => revelarDegrau(3, ordenados[2], false), 100);
  timers.agendar(() => revelarDegrau(2, ordenados[1], false), 550);
  timers.agendar(() => revelarDegrau(1, ordenados[0], true), 1050);

  timers.agendar(() => {
    dom.premiosGrelha.querySelectorAll(".cartao-premio").forEach((card, i) => {
      timers.agendar(() => card.classList.add("is-revelado"), i * 110);
    });
  }, 1750);
}

function calcularPremiosPartida(ordenados) {
  if (!ordenados.length) return [];
  const melhorPor = (chave) => {
    return [...ordenados].sort((a, b) => (app.statsSessao[b.uid]?.[chave] || 0) - (app.statsSessao[a.uid]?.[chave] || 0))[0];
  };

  const jogoId = app.sala?.meta?.jogoAtivo;
  const maisRapido = melhorPor("respostasRapidas");

  if (jogoId === "roda_sorte") {
    const rei = melhorPor("paineisResolvidos");
    const vogais = melhorPor("vogaisCompradas");
    const banca = melhorPor("bancarrotas");
    return [
      {
        titulo: "🏆 Rei do Painel",
        avatar: rei.avatar,
        nome: rei.nome,
        detalhe: `Resolveu ${app.statsSessao[rei.uid]?.paineisResolvidos || 0} painéis`
      },
      {
        titulo: "🔤 Mestre das Vogais",
        avatar: vogais.avatar,
        nome: vogais.nome,
        detalhe: `Comprou ${app.statsSessao[vogais.uid]?.vogaisCompradas || 0} vogais`
      },
      {
        titulo: "💀 Íman da Bancarrota",
        avatar: banca.avatar,
        nome: banca.nome,
        detalhe: `Caiu na bancarrota ${app.statsSessao[banca.uid]?.bancarrotas || 0} vezes`
      }
    ];
  }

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
// TEMPORIZADORES SUAVES (60FPS RAF + PULSO DISCRETO NOS ÚLTIMOS 5s)
// ==========================================================================
function iniciarTemporizadorFase(duracaoMs, aoTerminar) {
  timers.limparTudo();
  app.callbackFimFaseAtual = aoTerminar;
  app.ultimoTickSeg = -1;
  const inicio = performance.now();

  const passo = (agora) => {
    const decorrido = agora - inicio;
    const restante = Math.max(0, duracaoMs - decorrido);
    app.tempoRestantePausaMs = restante;
    const seg = Math.ceil(restante / 1000);
    const prog = duracaoMs > 0 ? restante / duracaoMs : 0;

    dom.timerNumero.textContent = String(seg);
    dom.timerBarra.style.setProperty("--prog", String(prog));
    dom.timerBarra.classList.toggle("is-urgente", seg <= 5);

    if (seg <= 5 && seg > 0 && seg !== app.ultimoTickSeg) {
      app.ultimoTickSeg = seg;
      audio.tocar("tick");
      dom.timerNumero.classList.remove("is-pulso-urgente");
      void dom.timerNumero.offsetWidth;
      dom.timerNumero.classList.add("is-pulso-urgente");
    } else if (seg > 5) {
      dom.timerNumero.classList.remove("is-pulso-urgente");
    }

    if (restante > 0) {
      timers.raf(passo);
    } else {
      const fn = app.callbackFimFaseAtual;
      app.callbackFimFaseAtual = null;
      if (typeof fn === "function") {
        if (["MENTIR", "VOTAR"].includes(app.sala?.ronda?.fase)) {
          toze.falarEvento("tempo_esgotado", {}, 2400);
        }
        fn();
      }
    }
  };

  timers.raf(passo);
}

function iniciarContagemVisual(duracaoMs, aoProgresso, aoTerminar) {
  timers.limparTudo();
  app.callbackFimFaseAtual = aoTerminar;
  const inicio = performance.now();

  const passo = (agora) => {
    const rest = Math.max(0, duracaoMs - (agora - inicio));
    app.tempoRestantePausaMs = rest;
    aoProgresso(duracaoMs > 0 ? rest / duracaoMs : 0);
    if (rest > 0) {
      timers.raf(passo);
    } else {
      const fn = app.callbackFimFaseAtual;
      app.callbackFimFaseAtual = null;
      if (typeof fn === "function") fn();
    }
  };

  timers.raf(passo);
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
    if (app.sala?.meta?.jogoAtivo === "roda_sorte" && app.sala?.ronda?.fase === "RELAMPAGO_ABRIR") {
      iniciarPainelRelampago();
      return;
    }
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
