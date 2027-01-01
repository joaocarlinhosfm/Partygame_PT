// ==========================================================================
// APP TV — MÁQUINA DE ESTADOS DO ANFITRIÃO (6 Jogos, Pausa Real, Sincronização RTDB)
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
  definirPrivadoJogador,
  atualizarRonda,
  atualizarJogadoresTV,
  removerJogador,
  encerrarSala,
  guardarUltimaSalaTV,
  obterUltimaSalaTV,
  limparUltimaSalaTV,
  agoraServidor,
  carregarFrasesUsadas
} from "./motor-firebase.js";

import {
  CATALOGO_JOGOS,
  gerarCodigoSala,
  renderizarQrCode,
  audio,
  GestorTimers,
  rollNumero,
  MotorFxCanvas,
  escaparHtml,
  cssEscape,
  prefereMovimentoReduzido
} from "./motor-core.js";

import { ApresentadorToZe } from "./motor-apresentador.js";
import { aplicarRetratoAvatar3D, montarPalcoAvatar3D, avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";
import { JOGO_QUEM_FAMILIA } from "./jogo-quem-familia.js";
import { JOGO_MENTIRA_PEGADA } from "./jogo-mentira-pegada.js";
import { JOGO_RODA_SORTE, resetarMotorRoda } from "./jogo-roda-sorte.js";
import { JOGO_RABISCO_MALUCO, resetarReplayDesenho } from "./jogo-rabisco-maluco.js";
import { JOGO_RESPOSTA_TUGA } from "./jogo-resposta-tuga.js";
import { JOGO_TRIVIA_TUGA } from "./jogo-trivia-tuga.js";
import { JOGO_BOMBA_TUGA } from "./jogo-bomba-tuga.js";
import { JOGO_LEILAO_MALUCO } from "./jogo-leilao-maluco.js";
import { JOGO_PATRAO_TUGA } from "./jogo-patrao-tuga.js";
import { destruirPatrao3D } from "./motor-patrao-3d.js";
import { destruirRoda3D } from "./motor-roda-3d.js";

const MODULOS_JOGO = {
  quem_familia: JOGO_QUEM_FAMILIA,
  mentira_pegada: JOGO_MENTIRA_PEGADA,
  roda_sorte: JOGO_RODA_SORTE,
  rabisco_maluco: JOGO_RABISCO_MALUCO,
  resposta_tuga: JOGO_RESPOSTA_TUGA,
  trivia_tuga: JOGO_TRIVIA_TUGA,
  bomba_tuga: JOGO_BOMBA_TUGA,
  leilao_maluco: JOGO_LEILAO_MALUCO,
  patrao_tuga: JOGO_PATRAO_TUGA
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

  splashVistaInicio: document.getElementById("splash-vista-inicio"),
  splashVistaModos: document.getElementById("splash-vista-modos"),
  splashVistaJogos: document.getElementById("splash-vista-jogos"),
  btnSplashIrModos: document.getElementById("btn-splash-ir-modos"),
  btnSplashIrJogos: document.getElementById("btn-splash-ir-jogos"),
  btnSplashVoltarModos: document.getElementById("btn-splash-voltar-modos"),
  btnSplashVoltarJogos: document.getElementById("btn-splash-voltar-jogos"),
  splashModoAtualBadge: document.getElementById("splash-modo-atual-badge"),
  splashModos: document.getElementById("tv-splash-modos"),
  splashJogos: document.getElementById("tv-splash-jogos"),
  btnSplashRetomar: document.getElementById("btn-splash-retomar"),
  splashInfo: document.getElementById("splash-info-conexao"),

  grelhaJogos: document.getElementById("tv-grelha-jogos"),
  lobbyJogoNome: document.getElementById("lobby-jogo-nome"),
  qrContainer: document.getElementById("tv-qr-container"),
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
  defModoJogo: document.getElementById("def-modo-jogo"),
  defRondas: document.getElementById("def-rondas"),
  defFiltro: document.getElementById("def-filtro"),
  defVoz: document.getElementById("def-voz"),
  defVozPtGrupo: document.getElementById("def-voz-pt-grupo"),
  defVozPt: document.getElementById("def-voz-pt"),
  defTtsProxyGrupo: document.getElementById("def-tts-proxy-grupo"),
  defTtsProxyUrl: document.getElementById("def-tts-proxy-url"),
  btnTestarVoz: document.getElementById("btn-def-testar-voz"),
  defModoFamilia: document.getElementById("def-modo-familia"),
  defSom: document.getElementById("def-som"),
  defMusica: document.getElementById("def-musica"),
  defTeste2: document.getElementById("def-teste-2"),
  btnDefTesteSolo: document.getElementById("btn-def-teste-solo"),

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

const MODOS_JOGO = [
  {
    id: "classico",
    nome: "Serão Clássico",
    icone: "🏠",
    descricao: "Ritmo equilibrado para toda a família.",
    config: { modoFamilia: true, totalRondas: 8 }
  },
  {
    id: "turbo",
    nome: "Modo Turbo",
    icone: "⚡",
    descricao: "Rondas rápidas — menos espera, mais ação.",
    config: { modoFamilia: false, totalRondas: 6 }
  },
  {
    id: "zen",
    nome: "Café / Zen",
    icone: "☕",
    descricao: "Tempo extra para conversar e ler com calma.",
    config: { modoFamilia: true, totalRondas: 7 }
  },
  {
    id: "aleatorio",
    nome: "Surpresa!",
    icone: "🎲",
    descricao: "Abre logo a sala num jogo sorteado ao acaso.",
    acaoDireta: true
  }
];

const CHAVE_CONFIG_TV = "serao_tv_config_v1";

function carregarConfigLocalTV() {
  const base = {
    tema: "festa_neon",
    modoJogo: "classico",
    totalRondas: 8,
    filtro: "familia",
    modoFamilia: true,
    vozToze: "audio",
    vozPtUri: "",
    ttsProxyUrl: "",
    somAtivo: true,
    musicaAtiva: false,
    modoTeste2: false,
    modoTeste1: false
  };
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_CONFIG_TV) || "null");
    if (salvo && typeof salvo === "object") {
      if (["festa_neon", "tabuleiro_quente"].includes(salvo.tema)) base.tema = salvo.tema;
      if (["classico", "turbo", "zen"].includes(salvo.modoJogo)) base.modoJogo = salvo.modoJogo;
      if ([6, 7, 8, 10].includes(Number(salvo.totalRondas))) base.totalRondas = Number(salvo.totalRondas);
      if (["familia", "amigos"].includes(salvo.filtro)) base.filtro = salvo.filtro;
      if (typeof salvo.modoFamilia === "boolean") base.modoFamilia = salvo.modoFamilia;
      if (["audio", "pt", "cartoon", "mudo"].includes(salvo.vozToze)) base.vozToze = salvo.vozToze;
      if (typeof salvo.vozPtUri === "string") base.vozPtUri = salvo.vozPtUri;
      if (typeof salvo.ttsProxyUrl === "string") base.ttsProxyUrl = salvo.ttsProxyUrl.trim();
      if (typeof salvo.somAtivo === "boolean") base.somAtivo = salvo.somAtivo;
      if (typeof salvo.musicaAtiva === "boolean") base.musicaAtiva = salvo.musicaAtiva;
      if (typeof salvo.modoTeste2 === "boolean") base.modoTeste2 = salvo.modoTeste2;
      if (typeof salvo.modoTeste1 === "boolean") base.modoTeste1 = salvo.modoTeste1;
    } else {
      base.vozToze = localStorage.getItem("serao_toze_modo_voz") || base.vozToze;
      base.vozPtUri = localStorage.getItem("serao_toze_voz_pt") || base.vozPtUri;
    }
  } catch {}
  return base;
}

const app = {
  codigoSala: "",
  unsubSala: null,
  sala: null,
  retomandoSala: false,
  iniciandoPartida: false,
  iniciandoRonda: false,
  apresentacaoFeita: false,
  config: carregarConfigLocalTV(),
  usadasPorJogo: {
    quem_familia: new Set(),
    mentira_pegada: new Set(),
    roda_sorte: new Set(),
    rabisco_maluco: new Set(),
    resposta_tuga: new Set(),
    trivia_tuga: new Set(),
    bomba_tuga: new Set(),
    leilao_maluco: new Set(),
    patrao_tuga: new Set()
  },
  sessaoJogo: {},
  ctxRondaAtiva: null,
  tempoInicioFase: 0,
  jogadoresConhecidos: new Set(),
  reacoesVistas: [],
  ultimoComandoVipId: null,
  avisoFaltaUm: false,
  avisoRapido: false,
  ultimoTickSeg: -1,
  ultimaChaveRondaRender: "",
  statsSessao: {},
  lobbyParadoTimer: null,
  focoAntesModal: null,
  palcosPodio3d: [],
  pracaLobby: {
    atores: new Map(),
    rafId: 0,
    ultimoMs: 0
  }
};

function limparPalcosPodio3d() {
  app.palcosPodio3d.forEach((p) => p.destruir());
  app.palcosPodio3d = [];
}

function limparPracaLobby() {
  const praca = app.pracaLobby;
  if (praca.rafId) {
    cancelAnimationFrame(praca.rafId);
    praca.rafId = 0;
  }
  praca.atores.forEach((ator) => {
    ator.palco?.destruir();
    ator.el?.remove();
  });
  praca.atores.clear();
}

// ==========================================================================
// ACESSIBILIDADE DE MODAIS (FOCUS TRAP + RESTAURO DE FOCO — M3)
// ==========================================================================
function elementosFocaveis(container) {
  return [...container.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null);
}

function abrirModalAcessivel(modalEl) {
  app.focoAntesModal = document.activeElement;
  modalEl.classList.add("is-aberto");
  const corpo = modalEl.querySelector(".modal-corpo");
  const focaveisCorpo = corpo ? elementosFocaveis(corpo) : [];
  const focaveis = focaveisCorpo.length ? focaveisCorpo : elementosFocaveis(modalEl);
  if (focaveis[0]) focaveis[0].focus();
}

function fecharModalAcessivel(modalEl) {
  modalEl.classList.remove("is-aberto");
  if (app.focoAntesModal && typeof app.focoAntesModal.focus === "function") {
    app.focoAntesModal.focus();
  }
  app.focoAntesModal = null;
}

function gerirFocusTrap(e) {
  const modalAberto = dom.modalDef.classList.contains("is-aberto")
    ? dom.modalDef
    : dom.modalPausa.classList.contains("is-aberto")
      ? dom.modalPausa
      : null;
  if (!modalAberto || e.key !== "Tab") return;

  const focaveis = elementosFocaveis(modalAberto);
  if (!focaveis.length) return;
  const primeiro = focaveis[0];
  const ultimo = focaveis[focaveis.length - 1];

  if (e.shiftKey && document.activeElement === primeiro) {
    e.preventDefault();
    ultimo.focus();
  } else if (!e.shiftKey && document.activeElement === ultimo) {
    e.preventDefault();
    primeiro.focus();
  }
}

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
  renderizarHubInicial();
  ligarEventosUI();
  aplicarConfigLocal({});

  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service worker TV não registado:", err);
    });
  }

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
    } catch (e) {
      console.warn("Não foi possível verificar última sala:", e);
    }
  }
}

function obterModalAbertoTV() {
  if (dom.modalDef.classList.contains("is-aberto")) return dom.modalDef;
  if (dom.modalPausa.classList.contains("is-aberto")) return dom.modalPausa;
  return null;
}

function obterAlvosDpadTV() {
  const modal = obterModalAbertoTV();
  if (modal) return elementosFocaveis(modal);

  const candidatos = [];
  const topbar = document.querySelector(".app-tv .tv-topbar");
  const sidebar = document.querySelector(".app-tv .tv-estudio-sidebar");
  const telaAtiva = document.querySelector(".app-tv .tela.is-active");
  if (telaAtiva) candidatos.push(...elementosFocaveis(telaAtiva));
  if (sidebar) candidatos.push(...elementosFocaveis(sidebar));
  if (topbar) candidatos.push(...elementosFocaveis(topbar));
  return [...new Set(candidatos)];
}

function focarPadraoTelaTV(nomeEstado) {
  requestAnimationFrame(() => {
    if (obterModalAbertoTV()) return;
    let alvo = null;
    if (nomeEstado === "SPLASH") {
      if (dom.splashVistaModos && !dom.splashVistaModos.classList.contains("is-oculto")) {
        alvo = document.querySelector(".app-tv .splash-modos-grelha .cartao-modo.is-ativo") || document.querySelector(".app-tv .splash-modos-grelha .cartao-modo");
      } else if (dom.splashVistaJogos && !dom.splashVistaJogos.classList.contains("is-oculto")) {
        alvo = document.querySelector(".app-tv .splash-jogos-grelha .cartao-jogo:not(:disabled)");
      } else {
        alvo = dom.btnSplashIrModos || document.querySelector(".app-tv .splash-escolha-dupla button");
      }
    } else if (nomeEstado === "MENU") alvo = document.querySelector(".app-tv .tela.is-active .cartao-jogo:not(:disabled)");
    else if (nomeEstado === "LOBBY") alvo = dom.btnLobbyComecar && !dom.btnLobbyComecar.disabled ? dom.btnLobbyComecar : dom.btnLobbyTrocar;
    else if (nomeEstado === "PODIO") alvo = dom.btnPodioRepetir;
    if (!alvo || alvo.offsetParent === null || alvo.disabled) {
      const lista = obterAlvosDpadTV();
      alvo = lista[0] || null;
    }
    if (alvo && typeof alvo.focus === "function") {
      try { alvo.focus({ preventScroll: true }); } catch { alvo.focus(); }
    }
  });
}

function mostrarVistaSplash(vista = "inicio", focar = true) {
  dom.splashVistaInicio?.classList.toggle("is-oculto", vista !== "inicio");
  dom.splashVistaModos?.classList.toggle("is-oculto", vista !== "modos");
  dom.splashVistaJogos?.classList.toggle("is-oculto", vista !== "jogos");
  if (focar && document.body.dataset.estado === "SPLASH") {
    focarPadraoTelaTV("SPLASH");
  }
}

function moverFocoEspacialDpad(tecla) {
  const alvos = obterAlvosDpadTV();
  if (!alvos.length) return false;

  const atual = document.activeElement;
  if (!atual || !alvos.includes(atual)) {
    alvos[0].focus({ preventScroll: true });
    alvos[0].scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return true;
  }

  const rAtual = atual.getBoundingClientRect();
  const cx = rAtual.left + rAtual.width / 2;
  const cy = rAtual.top + rAtual.height / 2;
  const tol = 4;

  let melhorAlinhado = null;
  let scoreAlinhado = Infinity;
  let melhorFallback = null;
  let scoreFallback = Infinity;

  for (const el of alvos) {
    if (el === atual) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;

    const ex = r.left + r.width / 2;
    const ey = r.top + r.height / 2;

    let naDirecao = false;
    let gap = 0;
    let alinhado = false;
    let ortogonal = 0;

    if (tecla === "ArrowRight") {
      naDirecao = ex > cx + tol && r.left >= rAtual.left + tol;
      gap = Math.max(0, r.left - rAtual.right);
      alinhado = Math.min(rAtual.bottom, r.bottom) - Math.max(rAtual.top, r.top) > 6;
      ortogonal = Math.abs(ey - cy);
    } else if (tecla === "ArrowLeft") {
      naDirecao = ex < cx - tol && r.right <= rAtual.right - tol;
      gap = Math.max(0, rAtual.left - r.right);
      alinhado = Math.min(rAtual.bottom, r.bottom) - Math.max(rAtual.top, r.top) > 6;
      ortogonal = Math.abs(ey - cy);
    } else if (tecla === "ArrowDown") {
      naDirecao = ey > cy + tol && r.top >= rAtual.top + tol;
      gap = Math.max(0, r.top - rAtual.bottom);
      alinhado = Math.min(rAtual.right, r.right) - Math.max(rAtual.left, r.left) > 6;
      ortogonal = Math.abs(ex - cx);
    } else if (tecla === "ArrowUp") {
      naDirecao = ey < cy - tol && r.bottom <= rAtual.bottom - tol;
      gap = Math.max(0, rAtual.top - r.bottom);
      alinhado = Math.min(rAtual.right, r.right) - Math.max(rAtual.left, r.left) > 6;
      ortogonal = Math.abs(ex - cx);
    }

    if (!naDirecao) continue;

    if (alinhado) {
      // Mesma linha (Esq/Dir) ou mesma coluna (Cima/Baixo): prioridade absoluta ao vizinho direto
      const score = gap + ortogonal * 0.35;
      if (score < scoreAlinhado) {
        scoreAlinhado = score;
        melhorAlinhado = el;
      }
    } else {
      const score = gap + ortogonal * 2.8;
      if (score < scoreFallback) {
        scoreFallback = score;
        melhorFallback = el;
      }
    }
  }

  const melhor = melhorAlinhado || melhorFallback;
  if (!melhor) return false;
  try { melhor.focus({ preventScroll: true }); } catch { melhor.focus(); }
  melhor.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  return true;
}

function atualizarFundoJogo(jogoId = "", eFinal = false) {
  if (jogoId) document.body.dataset.jogo = jogoId;
  else delete document.body.dataset.jogo;
  document.body.dataset.rondaFinal = eFinal ? "1" : "0";
}

function mostrarTelaTV(nomeEstado) {
  if (nomeEstado !== "PODIO") limparPalcosPodio3d();
  if (nomeEstado !== "LOBBY") limparPracaLobby();
  document.body.dataset.estado = nomeEstado;
  document.querySelectorAll(".app-tv .tela").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tela === nomeEstado);
  });

  const emJogo = ["REGRAS", "RONDA", "TABELA"].includes(nomeEstado);
  const mostrarFundoJogo = ["LOBBY", "REGRAS", "RONDA", "TABELA"].includes(nomeEstado);
  atualizarFundoJogo(
    mostrarFundoJogo ? (app.sala?.meta?.jogoAtivo || "") : "",
    nomeEstado === "RONDA" && Boolean(app.sala?.ronda?.eFinal)
  );
  dom.btnPausa.classList.toggle("is-oculto", !emJogo);
  dom.estudioSala.classList.toggle("is-oculto", !app.codigoSala);
  dom.rondaEstudio.classList.toggle("is-oculto", nomeEstado !== "RONDA" && nomeEstado !== "TABELA");

  toze.definirPalco(nomeEstado.toLowerCase());
  toze.definirVisivel3D(nomeEstado !== "SPLASH");
  if (nomeEstado === "PODIO") audio.iniciarMusica("podio");
  else if (["SPLASH", "MENU", "LOBBY", "TABELA"].includes(nomeEstado)) audio.iniciarMusica("lobby");
  else audio.pararMusica();
  if (nomeEstado === "SPLASH") mostrarVistaSplash("inicio", false);
  focarPadraoTelaTV(nomeEstado);
}

function atualizarListaVozesUI(vozes = []) {
  if (!dom.defVozPt) return;
  const atual = app.config.vozPtUri || "";
  const opcoes = [`<option value="">Automática (melhor PT-PT)</option>`];
  vozes.forEach((v) => {
    const label = `${v.name} (${v.lang})`;
    opcoes.push(`<option value="${escaparHtml(v.voiceURI)}">${escaparHtml(label)}</option>`);
  });
  dom.defVozPt.innerHTML = opcoes.join("");
  if (atual && vozes.some((v) => v.voiceURI === atual)) {
    dom.defVozPt.value = atual;
  } else {
    dom.defVozPt.value = "";
  }
}

function atualizarVisibilidadeSeletorVoz(modo) {
  dom.defVozPtGrupo?.classList.toggle("is-oculto", modo !== "pt");
  dom.defTtsProxyGrupo?.classList.toggle("is-oculto", modo !== "audio");
}

function sincronizarCamposDefinicoes() {
  dom.defTema.value = app.config.tema;
  if (dom.defModoJogo) dom.defModoJogo.value = app.config.modoJogo || "classico";
  dom.defRondas.value = String(app.config.totalRondas);
  dom.defFiltro.value = app.config.filtro;
  dom.defVoz.value = app.config.vozToze;
  if (dom.defTtsProxyUrl) dom.defTtsProxyUrl.value = app.config.ttsProxyUrl || "";
  atualizarVisibilidadeSeletorVoz(app.config.vozToze);
  atualizarListaVozesUI(toze.obterVozesPt());
  dom.defModoFamilia.checked = Boolean(app.config.modoFamilia);
  dom.defSom.checked = Boolean(app.config.somAtivo);
  if (dom.defMusica) dom.defMusica.checked = Boolean(app.config.musicaAtiva);
  dom.defTeste2.checked = Boolean(app.config.modoTeste2);
  if (dom.btnDefTesteSolo) {
    const soloAtivo = Boolean(app.config.modoTeste1);
    dom.btnDefTesteSolo.setAttribute("aria-pressed", soloAtivo ? "true" : "false");
    dom.btnDefTesteSolo.textContent = app.codigoSala
      ? (soloAtivo ? "✓ Desativar teste (1 jogador)" : "Ativar teste (1 jogador)")
      : (soloAtivo ? "Abrir jogos (1 jogador ativo)" : "Testar sozinho (1 jogador)");
  }
}

function atualizarBadgeTopoTV() {
  if (!dom.badgeModo) return;
  const partes = [];
  if (MODO_LOCAL) partes.push("Modo local");
  if (app.config.modoTeste1) partes.push("Teste 1 jog.");
  dom.badgeModo.textContent = partes.join(" · ");
  dom.badgeModo.classList.toggle("is-oculto", partes.length === 0);
}

function sincronizarBadgesModoHub() {
  const modoAtual = MODOS_JOGO.find((m) => !m.acaoDireta && m.id === app.config.modoJogo);
  if (dom.splashModoAtualBadge && modoAtual) {
    dom.splashModoAtualBadge.textContent = `Modo: ${modoAtual.nome}`;
  }
  dom.splashModos?.querySelectorAll(".cartao-modo").forEach((btn) => {
    const ativo = btn.dataset.modo === app.config.modoJogo;
    btn.classList.toggle("is-ativo", ativo);
    btn.setAttribute("aria-pressed", ativo ? "true" : "false");
    const badge = btn.querySelector(".modo-badge");
    if (badge) badge.classList.toggle("is-oculto", !ativo);
  });
}

function aplicarConfigLocal(cfg) {
  app.config = { ...app.config, ...cfg };
  document.documentElement.dataset.tema = app.config.tema;
  audio.definirAtivo(app.config.somAtivo);
  audio.definirMusicaAtiva(app.config.musicaAtiva);
  toze.definirSomGlobal(app.config.somAtivo); // Sincroniza mute global com a Cristina Ferreira
  dom.btnSom.setAttribute("aria-pressed", String(Boolean(app.config.somAtivo)));
  dom.btnSom.querySelector(".ico-som-on")?.classList.toggle("is-oculto", !app.config.somAtivo);
  dom.btnSom.querySelector(".ico-som-off")?.classList.toggle("is-oculto", Boolean(app.config.somAtivo));
  toze.definirVozPt(app.config.vozPtUri);
  toze.definirTtsProxyUrl(app.config.ttsProxyUrl);
  toze.definirModoVoz(app.config.vozToze);
  toze.definirFiltro(app.config.filtro);
  toze.onVozesAtualizadas = atualizarListaVozesUI;

  try {
    localStorage.setItem(CHAVE_CONFIG_TV, JSON.stringify(app.config));
    localStorage.setItem("serao_toze_modo_voz", app.config.vozToze);
    localStorage.setItem("serao_toze_voz_pt", app.config.vozPtUri || "");
  } catch {}

  atualizarBadgeTopoTV();
  sincronizarCamposDefinicoes();
  sincronizarBadgesModoHub();
}

function renderizarCartoesJogos(container, aoEscolher, mostrarCapacidade = false) {
  if (!container) return;
  container.innerHTML = CATALOGO_JOGOS.map((jogo, i) => {
    const selo = mostrarCapacidade
      ? `<span class="badge-aviso">${jogo.minJogadores}–${jogo.maxJogadores} jog.</span>`
      : (jogo.etiqueta ? `<span class="badge-aviso">${escaparHtml(jogo.etiqueta)}</span>` : "");
    return `
      <button type="button" class="cartao-jogo stagger-item ${jogo.ativo ? "" : "is-breve"}" style="--i:${i}" data-jogo="${escaparHtml(jogo.id)}" ${jogo.ativo ? "" : "disabled"}>
        <div class="jogo-topo">
          <span class="jogo-icone">${escaparHtml(jogo.icone)}</span>
          ${selo}
        </div>
        <h3 class="titulo-cartao">${escaparHtml(jogo.nome)}</h3>
        <p class="jogo-desc">${escaparHtml(jogo.descricao)}</p>
      </button>
    `;
  }).join("");

  container.querySelectorAll(".cartao-jogo:not(.is-breve)").forEach((btn) => {
    btn.addEventListener("click", () => aoEscolher(btn.dataset.jogo));
  });
}

function renderizarMenuJogos() {
  renderizarCartoesJogos(dom.grelhaJogos, (jogoId) => selecionarJogoNoMenu(jogoId), false);
}

function aplicarModoJogo(modoId) {
  const modo = MODOS_JOGO.find((m) => m.id === modoId);
  if (!modo) return;
  audio.tocar("clique");

  if (!modo.acaoDireta) {
    aplicarConfigLocal({
      modoJogo: modo.id,
      ...modo.config
    });
  }

  const ativos = CATALOGO_JOGOS.filter((j) => j.ativo);
  const sorteado = ativos[Math.floor(Math.random() * ativos.length)];
  if (sorteado) abrirNovaSala(sorteado.id);
}

function renderizarHubInicial() {
  if (dom.splashModos) {
    dom.splashModos.innerHTML = MODOS_JOGO.map((modo) => {
      const ativo = !modo.acaoDireta && app.config.modoJogo === modo.id;
      return `
        <button type="button" class="cartao-modo ${ativo ? "is-ativo" : ""}" data-modo="${escaparHtml(modo.id)}" aria-pressed="${ativo ? "true" : "false"}">
          <div class="modo-topo">
            <span class="modo-icone">${escaparHtml(modo.icone)}</span>
            ${modo.acaoDireta ? "" : `<span class="modo-badge ${ativo ? "" : "is-oculto"}">Ativo</span>`}
          </div>
          <span class="modo-nome">${escaparHtml(modo.nome)}</span>
          <span class="modo-desc">${escaparHtml(modo.descricao)}</span>
        </button>
      `;
    }).join("");

    dom.splashModos.querySelectorAll(".cartao-modo").forEach((btn) => {
      btn.addEventListener("click", () => aplicarModoJogo(btn.dataset.modo));
    });
  }

  renderizarCartoesJogos(dom.splashJogos, (jogoId) => abrirNovaSala(jogoId), true);
}

function ligarEventosUI() {
  dom.btnSplashIrModos?.addEventListener("click", () => {
    audio.tocar("clique");
    mostrarVistaSplash("modos");
  });
  dom.btnSplashIrJogos?.addEventListener("click", () => {
    audio.tocar("clique");
    mostrarVistaSplash("jogos");
  });
  dom.btnSplashVoltarModos?.addEventListener("click", () => {
    audio.tocar("clique");
    mostrarVistaSplash("inicio");
  });
  dom.btnSplashVoltarJogos?.addEventListener("click", () => {
    audio.tocar("clique");
    mostrarVistaSplash("inicio");
  });
  dom.btnSplashRetomar.addEventListener("click", () => retomarSalaExistente(obterUltimaSalaTV()));

  dom.btnSom.addEventListener("click", () => {
    audio.desbloquear();
    aplicarConfigLocal({ somAtivo: !app.config.somAtivo });
  });

  dom.btnDef.addEventListener("click", () => {
    sincronizarCamposDefinicoes();
    abrirModalAcessivel(dom.modalDef);
  });
  dom.btnFecharDef.addEventListener("click", () => fecharModalAcessivel(dom.modalDef));
  dom.modalDef.addEventListener("click", (e) => {
    if (e.target === dom.modalDef) fecharModalAcessivel(dom.modalDef);
  });

  dom.defVoz.addEventListener("change", () => {
    atualizarVisibilidadeSeletorVoz(dom.defVoz.value);
  });

  dom.defModoJogo?.addEventListener("change", () => {
    const modo = MODOS_JOGO.find((m) => m.id === dom.defModoJogo.value && !m.acaoDireta);
    if (!modo?.config) return;
    dom.defRondas.value = String(modo.config.totalRondas);
    dom.defModoFamilia.checked = Boolean(modo.config.modoFamilia);
  });

  dom.btnTestarVoz?.addEventListener("click", () => {
    audio.desbloquear();
    const modoAnt = toze.modoVoz;
    const vozAnt = toze.vozPreferidaUri;
    const somAnt = toze.somGlobalAtivo;
    toze.somGlobalAtivo = true;
    toze.modoVoz = dom.defVoz.value;
    toze.vozPreferidaUri = dom.defVozPt?.value || "";
    toze.falarTexto("Boa noite, família! Quem está pronto para começar o serão?", "boas_vindas", 4500, { evento: "__teste__" });
    // Restaura preferências sem cancelar o áudio de teste em curso
    toze.modoVoz = modoAnt;
    toze.vozPreferidaUri = vozAnt;
    toze.somGlobalAtivo = somAnt;
  });

  const lerCamposDefinicoes = (modoTeste1 = app.config.modoTeste1) => {
    const rondasLidas = Number(dom.defRondas.value);
    return {
      tema: dom.defTema.value,
      modoJogo: dom.defModoJogo ? dom.defModoJogo.value : app.config.modoJogo,
      totalRondas: [5, 6, 7, 10].includes(rondasLidas) ? rondasLidas : (app.config.totalRondas || 7),
      filtro: dom.defFiltro.value,
      vozToze: dom.defVoz.value,
      vozPtUri: dom.defVozPt ? dom.defVozPt.value : "",
      ttsProxyUrl: dom.defTtsProxyUrl ? dom.defTtsProxyUrl.value.trim().replace(/\/+$/, "") : "",
      modoFamilia: dom.defModoFamilia.checked,
      somAtivo: dom.defSom.checked,
      musicaAtiva: Boolean(dom.defMusica?.checked),
      modoTeste2: dom.defTeste2.checked,
      modoTeste1: Boolean(modoTeste1)
    };
  };

  const persistirConfigSala = async () => {
    if (!app.codigoSala) return;
    try {
      await atualizarConfig(app.codigoSala, {
        tema: app.config.tema,
        modoJogo: app.config.modoJogo,
        totalRondas: app.config.totalRondas,
        filtro: app.config.filtro,
        modoFamilia: app.config.modoFamilia,
        modoTeste2: app.config.modoTeste2,
        modoTeste1: app.config.modoTeste1
      });
    } catch (e) {
      console.warn("Falha ao sincronizar definições da sala:", e);
    }
  };

  dom.btnDefTesteSolo?.addEventListener("click", async () => {
    audio.desbloquear();
    audio.tocar("clique");
    const novoSolo = app.codigoSala ? !app.config.modoTeste1 : true;
    aplicarConfigLocal(lerCamposDefinicoes(novoSolo));
    fecharModalAcessivel(dom.modalDef);
    if (app.codigoSala) {
      await persistirConfigSala();
      atualizarBotaoComecarLobby();
    } else {
      await abrirNovaSala(null);
    }
  });

  dom.btnGuardarDef.addEventListener("click", async () => {
    aplicarConfigLocal(lerCamposDefinicoes(app.config.modoTeste1));
    fecharModalAcessivel(dom.modalDef);
    await persistirConfigSala();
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

  // Pausa (Fix C1: pausa/retoma real sem deadlock)
  dom.btnPausa.addEventListener("click", () => alternarPausa());
  dom.btnPausaContX.addEventListener("click", () => alternarPausa(false));
  dom.btnPausaCont.addEventListener("click", () => alternarPausa(false));
  dom.btnPausaSaltar.addEventListener("click", async () => {
    fecharModalAcessivel(dom.modalPausa);
    await atualizarMeta(app.codigoSala, { pausado: false });
    if (document.body.dataset.estado === "TABELA") {
      timers.limparTudo();
      const rondaNum = app.sala?.ronda?.numero || 1;
      const total = app.sala?.ronda?.totalRondas || app.config.totalRondas;
      if (rondaNum >= total) mostrarPodioFinal();
      else comecarRonda(rondaNum + 1);
      return;
    }
    const modulo = MODULOS_JOGO[app.sala?.meta?.jogoAtivo];
    if (modulo && typeof modulo.aoSaltarFase === "function" && app.ctxRondaAtiva) {
      const tratado = await modulo.aoSaltarFase(app.ctxRondaAtiva, app.sala);
      if (tratado) return;
    }
    const avancou = timers.forcarFimAtual();
    if (!avancou) {
      timers.limparTudo();
      mostrarTabelaIntermedia();
    }
  });
  dom.btnPausaLobby.addEventListener("click", () => voltarAoLobby());

  window.addEventListener("beforeunload", (e) => {
    if (!app.codigoSala) return;
    if (!["REGRAS", "RONDA", "TABELA"].includes(document.body.dataset.estado)) return;
    e.preventDefault();
    e.returnValue = "";
  });

  window.addEventListener("keydown", (e) => {
    gerirFocusTrap(e);
    const tag = document.activeElement?.tagName;
    const emCampoTexto = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    const emInputOuTextarea = tag === "INPUT" || tag === "TEXTAREA";

    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
      if (emInputOuTextarea && (e.key === "ArrowLeft" || e.key === "ArrowRight")) return;
      if (moverFocoEspacialDpad(e.key)) {
        e.preventDefault();
      }
      return;
    }

    if (e.key === "Escape" || e.key === "BrowserBack" || (e.key === "Backspace" && !emCampoTexto)) {
      if (dom.modalDef.classList.contains("is-aberto")) {
        e.preventDefault();
        fecharModalAcessivel(dom.modalDef);
      } else if (document.body.dataset.estado === "SPLASH" && (
        (dom.splashVistaModos && !dom.splashVistaModos.classList.contains("is-oculto")) ||
        (dom.splashVistaJogos && !dom.splashVistaJogos.classList.contains("is-oculto"))
      )) {
        e.preventDefault();
        audio.tocar("clique");
        mostrarVistaSplash("inicio");
      } else if (["REGRAS", "RONDA", "TABELA"].includes(document.body.dataset.estado)) {
        e.preventDefault();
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
    if (app.unsubSala) {
      app.unsubSala();
      app.unsubSala = null;
    }
    if (app.codigoSala) await encerrarSala(app.codigoSala);
    limparUltimaSalaTV();
    app.codigoSala = "";
    app.sala = null;
    app.jogadoresConhecidos.clear();
    app.reacoesVistas = [];
    app.ultimoComandoVipId = "";
    dom.codigoEstudio.textContent = "----";
    dom.rondaEstudio.textContent = "";
    dom.btnSplashRetomar.classList.add("is-oculto");
    mostrarTelaTV("SPLASH");
  });
}

// ==========================================================================
// GESTÃO DE SALA E SINCRONIZAÇÃO EM TEMPO REAL
// ==========================================================================
async function gerarCodigoUnico() {
  for (let tentativa = 0; tentativa < 12; tentativa++) {
    const cod = gerarCodigoSala();
    if (!(await salaExiste(cod))) return cod;
  }
  throw new Error("Não foi possível gerar um código de sala livre.");
}

async function abrirNovaSala(jogoId = null) {
  if (app.abrindoSala) return;
  app.abrindoSala = true;
  audio.desbloquear();
  audio.tocar("clique");

  const botoesHub = document.querySelectorAll(".app-tv .splash-hub button");
  botoesHub.forEach((b) => { b.disabled = true; });
  dom.splashInfo.classList.add("is-oculto");

  try {
    await iniciarConexao();
    app.retomandoSala = false;
    app.jogadoresConhecidos.clear();
    app.reacoesVistas = [];
    app.ultimoComandoVipId = null;

    const jogoEscolhido = jogoId && CATALOGO_JOGOS.some((j) => j.id === jogoId && j.ativo)
      ? jogoId
      : null;
    const estadoInicial = jogoEscolhido ? "LOBBY" : "MENU";
    const metaInicial = {
      estado: estadoInicial,
      jogoAtivo: jogoEscolhido || "quem_familia",
      vipUid: "",
      pausado: false,
      config: {
        tema: app.config.tema,
        modoJogo: app.config.modoJogo,
        totalRondas: app.config.totalRondas,
        filtro: app.config.filtro,
        modoFamilia: app.config.modoFamilia,
        modoTeste2: app.config.modoTeste2,
        modoTeste1: app.config.modoTeste1
      }
    };

    // Retry automático se duas TVs escolherem o mesmo código no mesmo instante
    let codigo = "";
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      codigo = await gerarCodigoUnico();
      try {
        await criarSala(codigo, metaInicial);
        break;
      } catch (err) {
        const msg = String(err?.code || err?.message || "");
        const colisao = /PERMISSION_DENIED/i.test(msg);
        if (!colisao || tentativa === 3) throw err;
        console.warn(`Colisão simultânea no código ${codigo}; a tentar outro...`);
      }
    }

    app.codigoSala = codigo;
    guardarUltimaSalaTV(codigo);
    prepararQrELinks(codigo);
    ligarEscutaSala(codigo);
    mostrarTelaTV(estadoInicial);
    if (estadoInicial === "LOBBY") {
      iniciarTimerLobbyParado();
      toze.falarEvento("lobby_aberto");
    } else {
      toze.falarEvento("menu");
    }
  } catch (err) {
    console.error("Falha ao abrir sala:", err);
    dom.splashInfo.textContent = "Não foi possível ligar ao serviço. Verifica a ligação à Internet e as credenciais Firebase.";
    dom.splashInfo.classList.remove("is-oculto");
  } finally {
    app.abrindoSala = false;
    botoesHub.forEach((b) => {
      if (!b.classList.contains("is-breve")) b.disabled = false;
    });
  }
}

function reproduzirIntroCristina() {
  if (app.apresentacaoFeita) return Promise.resolve();
  app.apresentacaoFeita = true;

  const overlay = document.getElementById("tv-intro-cristina");
  const btnSaltar = document.getElementById("btn-intro-saltar");
  const sidebar = document.getElementById("tv-estudio-sidebar");

  if (!overlay) {
    toze.falarEvento("apresentacao", {}, 9200);
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let fechada = false;
    let timerAuto = 0;

    const fechar = () => {
      if (fechada) return;
      fechada = true;
      if (timerAuto) clearTimeout(timerAuto);
      document.removeEventListener("keydown", aoTecla);
      btnSaltar?.removeEventListener("click", fechar);
      sidebar?.classList.remove("is-intro-show");
      overlay.classList.add("is-a-sair");
      setTimeout(() => {
        overlay.classList.add("is-oculto");
        overlay.classList.remove("is-a-sair");
        const primeiro = document.querySelector(".tela.is-active button:not(:disabled)");
        primeiro?.focus?.({ preventScroll: true });
        resolve();
      }, 420);
    };

    const aoTecla = (e) => {
      if (e.key === "Escape") fechar();
    };

    overlay.classList.remove("is-oculto", "is-a-sair");
    sidebar?.classList.add("is-intro-show");
    audio.tocar("podio");
    fx.lancarConfetis(90);

    toze.falarEvento("apresentacao", {}, 24000, () => {
      if (fechada) return;
      clearTimeout(timerAuto);
      timerAuto = window.setTimeout(fechar, 450);
    });

    btnSaltar?.addEventListener("click", fechar);
    document.addEventListener("keydown", aoTecla);
    setTimeout(() => btnSaltar?.focus?.({ preventScroll: true }), 80);
    // Timeout de segurança caso o navegador/TTS não dispare evento de fim
    timerAuto = window.setTimeout(fechar, 24000);
  });
}

async function retomarSalaExistente(codigo) {
  audio.desbloquear();
  try {
    await iniciarConexao();
    app.codigoSala = codigo;
    app.retomandoSala = true; // Fix H5: evita saudações em cascata na 1.ª leitura
    app.jogadoresConhecidos.clear();
    app.reacoesVistas = [];
    prepararQrELinks(codigo);
    ligarEscutaSala(codigo);
    await atualizarMeta(codigo, { estado: "LOBBY", pausado: false });
    mostrarTelaTV("LOBBY");
    iniciarTimerLobbyParado();
    toze.falarEvento("lobby_aberto");
  } catch (err) {
    console.error("Falha ao retomar sala:", err);
    if (app.unsubSala) {
      app.unsubSala();
      app.unsubSala = null;
    }
    app.codigoSala = "";
    app.retomandoSala = false;
    const ePermissao = /permission/i.test(String(err?.code || err?.message || ""));
    if (ePermissao) {
      limparUltimaSalaTV();
      dom.btnSplashRetomar.classList.add("is-oculto");
      dom.splashInfo.textContent = "A sessão anterior expirou ou pertence a outro navegador. Abre uma nova sala.";
    } else {
      dom.splashInfo.textContent = "Não foi possível retomar a sala anterior.";
    }
    dom.splashInfo.classList.remove("is-oculto");
  }
}

function prepararQrELinks(codigo) {
  dom.codigoEstudio.textContent = codigo;
  const urlComando = new URL(`jogar.html?sala=${codigo}`, window.location.href).href;
  renderizarQrCode(dom.qrContainer, urlComando);
}

function ligarEscutaSala(codigo) {
  if (app.unsubSala) app.unsubSala();
  app.unsubSala = escutarSala(codigo, (sala) => {
    if (!sala) return;
    aoAtualizarSala(sala);
  }, { comoAnfitriao: true });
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
  if (app.config.modoTeste1) return 1;
  if (app.config.modoTeste2) return 2;
  const jogo = CATALOGO_JOGOS.find((j) => j.id === app.sala?.meta?.jogoAtivo);
  return jogo?.minJogadores || 3;
}

async function aoAtualizarSala(sala) {
  app.sala = sala;
  const meta = sala.meta || {};
  const jogadoresMap = sala.jogadores || {};
  const listaJogadores = Object.values(jogadoresMap).sort((a, b) => (a.entrouEm || 0) - (b.entrouEm || 0));

  if (app.retomandoSala) {
    app.retomandoSala = false;
    listaJogadores.forEach((j) => app.jogadoresConhecidos.add(j.uid));
    Object.values(sala.reacoes || {}).forEach((r) => {
      if (r && r.id) app.reacoesVistas.push(r.id);
    });
  }

  const vipAtual = meta.vipUid ? jogadoresMap[meta.vipUid] : null;
  if (listaJogadores.length > 0 && (!vipAtual || vipAtual.conectado === false)) {
    const primeiroAtivo = listaJogadores.find((j) => j.conectado !== false) || (!vipAtual ? listaJogadores[0] : null);
    if (primeiroAtivo && primeiroAtivo.uid !== meta.vipUid) {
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

  // Reações com cache limitado a 60 IDs (H1)
  for (const reac of Object.values(sala.reacoes || {})) {
    if (!reac || !reac.id) continue;
    if (!app.reacoesVistas.includes(reac.id)) {
      app.reacoesVistas.push(reac.id);
      if (app.reacoesVistas.length > 60) app.reacoesVistas.shift();
      if (agoraServidor() - (reac.ts || 0) < 10000) {
        fx.lancarReacao(reac.emoji, reac.autor);
      }
    }
  }

  const cmd = sala.comandosVip;
  if (cmd && cmd.id && cmd.id !== app.ultimoComandoVipId && cmd.uid === meta.vipUid) {
    app.ultimoComandoVipId = cmd.id;
    executarComandoVip(cmd);
  }

  const mostrarFundoJogo = ["LOBBY", "REGRAS", "RONDA", "TABELA"].includes(meta.estado);
  atualizarFundoJogo(
    mostrarFundoJogo ? (meta.jogoAtivo || "") : "",
    meta.estado === "RONDA" && Boolean(sala.ronda?.eFinal)
  );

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
        const prox = app.config.totalRondas === 6 ? 8 : app.config.totalRondas === 8 ? 10 : 6;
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

const PRACA_LIMITES = { xMin: 11, xMax: 89, yMin: 36, yMax: 92 };

function sortearPontoPraca(atoresExistentes = [], evitarX = null, evitarY = null) {
  let melhor = {
    x: PRACA_LIMITES.xMin + Math.random() * (PRACA_LIMITES.xMax - PRACA_LIMITES.xMin),
    y: PRACA_LIMITES.yMin + Math.random() * (PRACA_LIMITES.yMax - PRACA_LIMITES.yMin)
  };
  let melhorScore = -1;

  for (let tentativa = 0; tentativa < 16; tentativa += 1) {
    const x = PRACA_LIMITES.xMin + Math.random() * (PRACA_LIMITES.xMax - PRACA_LIMITES.xMin);
    const y = PRACA_LIMITES.yMin + Math.random() * (PRACA_LIMITES.yMax - PRACA_LIMITES.yMin);

    let minDist = 999;
    atoresExistentes.forEach((outro) => {
      const d = Math.hypot(x - outro.x, (y - outro.y) * 1.15);
      if (d < minDist) minDist = d;
    });
    if (evitarX !== null && evitarY !== null) {
      const distOrigem = Math.hypot(x - evitarX, y - evitarY);
      if (distOrigem < 18) minDist *= 0.4;
    }

    if (minDist > melhorScore) {
      melhorScore = minDist;
      melhor = { x, y };
    }
  }
  return melhor;
}

function aplicarTransformacaoAtorPraca(ator, totalAtores) {
  const normY = (ator.y - PRACA_LIMITES.yMin) / (PRACA_LIMITES.yMax - PRACA_LIMITES.yMin);
  const escalaProfundidade = 0.84 + Math.max(0, Math.min(1, normY)) * 0.22;
  const fatorDensidade = totalAtores > 5 ? Math.max(0.76, 1 - (totalAtores - 5) * 0.048) : 1;
  const escala = escalaProfundidade * fatorDensidade;

  ator.el.style.left = `${ator.x.toFixed(2)}%`;
  ator.el.style.top = `${ator.y.toFixed(2)}%`;
  const novoZ = Math.round(ator.y * 10);
  if (ator.ultimoZIndex !== novoZ) {
    ator.ultimoZIndex = novoZ;
    ator.el.style.zIndex = String(novoZ);
  }
  ator.el.style.setProperty("--escala-praca", escala.toFixed(3));
  ator.el.classList.toggle("is-andando", ator.andando && !ator.offline);
}

function iniciarLoopPracaLobby() {
  const praca = app.pracaLobby;
  if (praca.rafId || !praca.atores.size || prefereMovimentoReduzido()) return;
  praca.ultimoMs = performance.now();

  const tick = (agora) => {
    if (!praca.atores.size || document.body.dataset.estado !== "LOBBY") {
      praca.rafId = 0;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (agora - praca.ultimoMs) / 1000));
    praca.ultimoMs = agora;

    if (!document.hidden) {
      const lista = [...praca.atores.values()];
      const total = lista.length;

      for (const ator of lista) {
        if (ator.offline) {
          if (ator.andando || ator.rotAlvo !== 0) {
            ator.andando = false;
            ator.rotAlvo = 0;
            ator.palco?.definirEstadoPasseio(false, 0);
            aplicarTransformacaoAtorPraca(ator, total);
          }
          continue;
        }

        if (ator.pausa > 0) {
          ator.pausa -= dt;
          ator.andando = false;
          // Olhar curiosamente para a câmara enquanto descansa
          ator.olharTimer -= dt;
          if (ator.olharTimer <= 0) {
            ator.rotAlvo = (Math.random() - 0.5) * 0.42;
            ator.olharTimer = 1.2 + Math.random() * 1.4;
          }
          if (ator.pausa <= 0) {
            const outros = lista.filter((o) => o !== ator);
            const destino = sortearPontoPraca(outros, ator.x, ator.y);
            ator.tx = destino.x;
            ator.ty = destino.y;
            ator.vel = 9.5 + Math.random() * 5.0;
          }
        } else {
          let vx = ator.tx - ator.x;
          let vy = ator.ty - ator.y;
          const dist = Math.hypot(vx, vy);

          if (dist < 2.2) {
            ator.andando = false;
            ator.pausa = 1.2 + Math.random() * 2.2;
            ator.olharTimer = 0.2;
            ator.rotAlvo = 0;
            if (Math.random() < 0.24) ator.palco?.pular();
          } else {
            vx /= dist;
            vy /= dist;

            // Separação suave entre avatares para não ficarem sobrepostos
            let sepX = 0;
            let sepY = 0;
            for (const outro of lista) {
              if (outro === ator) continue;
              const dx = ator.x - outro.x;
              const dy = (ator.y - outro.y) * 1.2;
              const d = Math.hypot(dx, dy);
              if (d > 0.01 && d < 17) {
                const forca = (17 - d) / 17;
                sepX += (dx / d) * forca * 1.15;
                sepY += (dy / d) * forca * 0.9;
              }
            }

            const moveX = vx + sepX;
            const moveY = vy + sepY;
            const norm = Math.hypot(moveX, moveY) || 1;

            ator.x = Math.max(PRACA_LIMITES.xMin, Math.min(PRACA_LIMITES.xMax, ator.x + (moveX / norm) * ator.vel * dt));
            ator.y = Math.max(PRACA_LIMITES.yMin, Math.min(PRACA_LIMITES.yMax, ator.y + (moveY / norm) * (ator.vel * 0.72) * dt));
            ator.andando = true;
            // Virar ligeiramente para a direção do movimento sem esconder a cara
            ator.rotAlvo = Math.max(-0.58, Math.min(0.58, (moveX / norm) * 0.58));
          }
        }

        ator.palco?.definirEstadoPasseio(ator.andando, ator.rotAlvo);
        aplicarTransformacaoAtorPraca(ator, total);
      }
    }

    praca.rafId = requestAnimationFrame(tick);
  };

  praca.rafId = requestAnimationFrame(tick);
}

function renderizarLobbyTV(sala, listaJogadores) {
  const jogo = CATALOGO_JOGOS.find((j) => j.id === sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
  dom.lobbyJogoNome.textContent = jogo.nome;
  dom.contadorJogadores.textContent = `${listaJogadores.length}/${jogo.maxJogadores}`;

  if (!listaJogadores.length) {
    limparPracaLobby();
    if (!dom.grelhaJogadores.querySelector(".lobby-vazio")) {
      const vazio = document.createElement("div");
      vazio.className = "lobby-vazio";
      vazio.textContent = "Nenhum jogador ligado. Aponta a câmara do telemóvel para o código QR ao lado.";
      dom.grelhaJogadores.appendChild(vazio);
    }
    atualizarBotaoComecarLobby();
    return;
  }

  dom.grelhaJogadores.querySelector(".lobby-vazio")?.remove();

  const praca = app.pracaLobby;
  const ativosSet = new Set(listaJogadores.map((j) => j.uid));

  // Remover jogadores que saíram
  for (const [uid, ator] of praca.atores.entries()) {
    if (!ativosSet.has(uid)) {
      ator.palco?.destruir();
      ator.el?.remove();
      praca.atores.delete(uid);
    }
  }

  const total = listaJogadores.length;
  listaJogadores.forEach((j, idx) => {
    const eVip = j.uid === sala.meta.vipUid;
    const offline = j.conectado === false;
    let ator = praca.atores.get(j.uid);

    if (!ator) {
      const existentes = [...praca.atores.values()];
      const pos = existentes.length === 0
        ? { x: 50, y: 74 }
        : sortearPontoPraca(existentes);
      const destino = sortearPontoPraca(existentes, pos.x, pos.y);
      const fase = idx * 1.7 + Math.random() * Math.PI * 2;

      const el = document.createElement("button");
      el.type = "button";
      el.className = "praca-avatar is-novo";
      el.dataset.uid = j.uid;
      el.title = `Fazer ${j.nome} saltar`;
      el.style.setProperty("--cor-jog", j.cor || "#ff4d6d");
      el.innerHTML = `
        <span class="praca-nome-tag">
          <span class="praca-nome-ponto" aria-hidden="true"></span>
          <span class="praca-nome-texto">${escaparHtml(j.nome)}</span>
          <span class="badge-vip praca-vip is-oculto">VIP</span>
        </span>
        <span class="praca-offline-tag is-oculto">Sem ligação</span>
        <span class="praca-boneco">
          <canvas class="praca-canvas" width="220" height="220" aria-hidden="true"></canvas>
          <span class="praca-fallback" aria-hidden="true">${escaparHtml(j.avatar)}</span>
        </span>
        <span class="praca-sombra" aria-hidden="true"></span>
      `;
      dom.grelhaJogadores.appendChild(el);

      const canvas = el.querySelector(".praca-canvas");
      const palco = montarPalcoAvatar3D(canvas, j, { modo: "passear", fase });
      el.addEventListener("click", () => ator?.palco?.pular());

      ator = {
        el,
        fallbackEl: el.querySelector(".praca-fallback"),
        nomeEl: el.querySelector(".praca-nome-texto"),
        vipEl: el.querySelector(".praca-vip"),
        offlineEl: el.querySelector(".praca-offline-tag"),
        palco,
        x: pos.x,
        y: pos.y,
        tx: destino.x,
        ty: destino.y,
        vel: 10 + Math.random() * 4.5,
        pausa: 0.4 + Math.random() * 0.9,
        olharTimer: 0.8,
        rotAlvo: 0,
        andando: false,
        offline
      };

      praca.atores.set(j.uid, ator);
      palco.pular();
    } else {
      ator.palco?.atualizar(j, true);
    }

    ator.offline = offline;
    ator.el.style.setProperty("--cor-jog", j.cor || "#ff4d6d");
    ator.el.classList.toggle("is-offline", offline);
    ator.el.title = `Fazer ${j.nome} saltar`;
    if (ator.nomeEl && ator.nomeEl.textContent !== j.nome) ator.nomeEl.textContent = j.nome;
    if (ator.fallbackEl && ator.fallbackEl.textContent !== j.avatar) ator.fallbackEl.textContent = j.avatar;
    ator.vipEl?.classList.toggle("is-oculto", !eVip);
    ator.offlineEl?.classList.toggle("is-oculto", !offline);

    aplicarTransformacaoAtorPraca(ator, total);
  });

  iniciarLoopPracaLobby();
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
// CICLO DE PARTIDA GENÉRICO (DELEGA ORQUESTRAÇÃO AOS 6 MÓDULOS DE JOGO)
// ==========================================================================
async function iniciarPartida() {
  if (app.iniciandoPartida) return;
  const ativos = Object.values(app.sala?.jogadores || {}).filter((j) => j.conectado !== false);
  if (ativos.length < obterMinJogadores()) return;

  app.iniciandoPartida = true;
  try {
    pararTimerLobbyParado();
    timers.limparTudo();
    audio.tocar("revelar");

    app.sessaoJogo = {};
    app.statsSessao = {};
    const resetMap = {};

    for (const uid of Object.keys(app.sala.jogadores || {})) {
      resetMap[uid] = { pontos: 0, ultimoDelta: 0, resumoRonda: "" };
      app.statsSessao[uid] = criarStatsVazias();
    }
    await atualizarJogadoresTV(app.codigoSala, resetMap);

    const jogoInfo = CATALOGO_JOGOS.find((j) => j.id === app.sala.meta.jogoAtivo) || CATALOGO_JOGOS[0];
    const setJogo = app.usadasPorJogo[jogoInfo.id];
    if (setJogo && ["roda_sorte", "leilao_maluco", "mentira_pegada", "quem_familia", "rabisco_maluco", "resposta_tuga", "trivia_tuga"].includes(jogoInfo.id)) {
      const usadasSalvas = await carregarFrasesUsadas(jogoInfo.id);
      usadasSalvas.forEach((id) => setJogo.add(id));
      if (jogoInfo.id === "resposta_tuga") {
        const finaisSalvas = await carregarFrasesUsadas("resposta_tuga_final");
        finaisSalvas.forEach((id) => setJogo.add(id));
      }
    }
    dom.regrasTitulo.textContent = `Regras: ${jogoInfo.nome}`;
    dom.regrasPassos.innerHTML = jogoInfo.regras.map((r, i) => `<li class="stagger-item" style="--i:${i}">${escaparHtml(r)}</li>`).join("");

    await atualizarMeta(app.codigoSala, { estado: "REGRAS", pausado: false });
    mostrarTelaTV("REGRAS");
    dom.regrasBarra.style.setProperty("--prog", "0");
    await reproduzirIntroCristina();
    if (document.body.dataset.estado !== "REGRAS") return;
    toze.falarEvento(`regras_${jogoInfo.id}`, {}, 12000);

    const duracaoRegrasMs = app.config.modoJogo === "turbo"
      ? 12000
      : app.config.modoJogo === "zen"
        ? 26000
        : (app.config.modoFamilia ? 22000 : 18000);
    timers.contar(duracaoRegrasMs, (prog) => {
      dom.regrasBarra.style.setProperty("--prog", String(prog));
    }, () => comecarRonda(1));
  } catch (e) {
    console.error("Erro ao iniciar partida:", e);
  } finally {
    app.iniciandoPartida = false;
  }
}

function criarStatsVazias() {
  return {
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
    goleadas: 0,
    triviaCertas: 0,
    triviaMaiorSerie: 0,
    triviaMaiorApostaGanha: 0
  };
}

function criarContextoRonda(prep) {
  return {
    config: app.config,
    estadoLocal: prep.estadoLocalTV,
    rondaFirebase: prep.rondaFirebase,
    sessaoJogo: app.sessaoJogo,
    statsSessao: app.statsSessao,
    timers,
    audio,
    fx,
    toze,
    palcoJogo: dom.palcoJogo,
    obterSala: () => app.sala,
    agoraServidor,
    atualizarRonda: async (patch) => {
      try {
        await atualizarRonda(app.codigoSala, patch);
      } catch (err) {
        await new Promise((r) => setTimeout(r, 350));
        await atualizarRonda(app.codigoSala, patch);
      }
    },
    definirPrivadoJogador: (uid, dados) => definirPrivadoJogador(app.codigoSala, uid, dados),
    aplicarPontosRonda,
    mostrarTabelaIntermedia,
    mostrarPodioFinal,
    iniciarTemporizadorFase,
    palcoJogo: dom.palcoJogo,
    esperar: (ms) => timers.esperar(ms),
    mostrarTimer: () => dom.timerBloco.classList.remove("is-oculto"),
    ocultarTimer: () => dom.timerBloco.classList.add("is-oculto"),
    marcarInicioFase: () => {
      app.tempoInicioFase = agoraServidor();
      app.avisoFaltaUm = false;
      app.avisoRapido = false;
    },
    definirBadgeRonda: (texto, mostrarDobro = false) => {
      dom.rondaBadgeFase.textContent = texto;
      dom.rondaBadgeDobro.classList.toggle("is-oculto", !mostrarDobro);
    },
    renderSeMudou: (chave, fn) => {
      if (chave !== app.ultimaChaveRondaRender) {
        app.ultimaChaveRondaRender = chave;
        fn();
      }
    }
  };
}

async function comecarRonda(numero) {
  if (app.iniciandoRonda) return;
  app.iniciandoRonda = true;
  try {
    timers.limparTudo();
    resetarMotorRoda();
    resetarReplayDesenho();
    destruirPatrao3D();
    app.ultimaChaveRondaRender = "";
    app.avisoFaltaUm = false;
    app.avisoRapido = false;
    dom.palcoJogo.innerHTML = "";
    dom.statusJogadores.innerHTML = "";

    const jogoId = app.sala.meta.jogoAtivo;
    const modulo = MODULOS_JOGO[jogoId];
    if (!modulo) return;

    const jogadoresLista = Object.values(app.sala.jogadores || {}).sort((a, b) => (a.entrouEm || 0) - (b.entrouEm || 0));
    const ativosCount = jogadoresLista.filter((j) => j.conectado !== false).length;
    const totalRondas = modulo.obterTotalRondas ? modulo.obterTotalRondas(app.config, ativosCount) : app.config.totalRondas;

    const prep = modulo.prepararRonda({
      numero,
      totalRondas,
      usadasSet: app.usadasPorJogo[jogoId],
      config: app.config,
      jogadoresLista,
      sessaoJogo: app.sessaoJogo
    });

    app.ctxRondaAtiva = criarContextoRonda(prep);

    await definirRonda(app.codigoSala, prep.rondaFirebase, prep.mapaPrivado || null);
    await atualizarMeta(app.codigoSala, { estado: "RONDA", pausado: false });
    mostrarTelaTV("RONDA");

    dom.rondaEstudio.textContent = `Ronda ${numero}/${totalRondas}`;
    dom.rondaBadgeFase.textContent = `Ronda ${numero} de ${totalRondas}`;
    dom.rondaBadgeDobro.textContent = modulo.obterEtiquetaFinal
      ? modulo.obterEtiquetaFinal(prep.estadoLocalTV)
      : "Ronda final (2×)";
    dom.rondaBadgeDobro.classList.toggle("is-oculto", !prep.rondaFirebase.eFinal);

    modulo.iniciarRondaTV(app.ctxRondaAtiva);
  } catch (e) {
    console.error("Erro ao começar ronda:", e);
  } finally {
    app.iniciandoRonda = false;
  }
}

// ==========================================================================
// PONTUAÇÃO E ATUALIZAÇÃO INCREMENTAL DA RONDA
// ==========================================================================
async function aplicarPontosRonda(res) {
  const jogadores = app.sala.jogadores || {};
  const updates = {};
  for (const [uid, j] of Object.entries(jogadores)) {
    const ganho = res.pontosGanhos[uid] || 0;
    updates[uid] = {
      pontos: Math.max(0, (j.pontos || 0) + ganho),
      ultimoDelta: ganho,
      resumoRonda: res.resumos[uid] || ""
    };
    const st = app.statsSessao[uid] || (app.statsSessao[uid] = criarStatsVazias());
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
    st.triviaCertas += d.triviaCertas || 0;
    st.triviaMaiorSerie = Math.max(st.triviaMaiorSerie || 0, d.triviaMaiorSerie || 0);
    st.triviaMaiorApostaGanha = Math.max(st.triviaMaiorApostaGanha || 0, d.triviaMaiorApostaGanha || 0);
  }
  await atualizarJogadoresTV(app.codigoSala, updates);
}

function atualizarRondaTV(sala, listaJogadores) {
  const ronda = sala.ronda;
  const jogoId = sala.meta.jogoAtivo;
  const modulo = MODULOS_JOGO[jogoId];
  if (!ronda || !modulo) return;

  if (modulo.gerenciaProprioFluxoTV && typeof modulo.aoAtualizarTV === "function") {
    dom.statusJogadores.classList.add("is-oculto");
    if (app.ctxRondaAtiva) modulo.aoAtualizarTV(app.ctxRondaAtiva, sala);
    return;
  }

  const pub = ronda.dadosPublicos || {};
  const passoRev = pub.revelacao?.passoVisivel ?? pub.revelacaoFinal?.passoVisivel ?? "";
  const idSub = pub.obraAtual?.obraId || pub.dueloAtual?.id || "";
  const chaveRender = `${ronda.numero}|${ronda.fase}|${idSub}|${passoRev}`;
  if (chaveRender !== app.ultimaChaveRondaRender) {
    app.ultimaChaveRondaRender = chaveRender;
    const faseSemTimer = ["REVELAR", "APRESENTAR", "REVELAR_DUELO", "REVELAR_FINAL", "LER", "LER_FINAL", "REVELAR_TRIVIA"].includes(ronda.fase);
    dom.timerBloco.classList.toggle("is-oculto", faseSemTimer);
    modulo.renderTV(dom.palcoJogo, sala);
  }

  // Entrega dados secretos a jogadores que entrem/regressem a meio da ronda (ex.: DESENHAR)
  if (app.ctxRondaAtiva && typeof modulo.garantirPrivadoJogadores === "function") {
    modulo.garantirPrivadoJogadores(app.ctxRondaAtiva, sala);
  }

  // Registar uso permanente de 50/50 na Trívia
  if (jogoId === "trivia_tuga" && ronda.fase === "RESPONDER" && ronda.respostas && app.sessaoJogo.trivia) {
    for (const [uid, r] of Object.entries(ronda.respostas)) {
      if (r && r.usou5050) app.sessaoJogo.trivia.usou5050[uid] = true;
    }
  }

  const fasesInputResp = ["MENTIR", "DESENHAR", "INVENTAR_TITULO", "ESCREVER", "ESCREVER_FINAL", "APOSTAR"];
  const fasesInputVoto = ["VOTAR", "VOTAR_TITULO", "VOTAR_DUELO", "VOTAR_FINAL", "RESPONDER", "RESPONDER_FINAL"];
  const faseInput = fasesInputResp.includes(ronda.fase) || fasesInputVoto.includes(ronda.fase);
  dom.statusJogadores.classList.toggle("is-oculto", !faseInput);
  if (!faseInput) return;

  const mapaSubmissoes = fasesInputResp.includes(ronda.fase) ? (ronda.respostas || {}) : (ronda.votos || {});
  let elegiveis = listaJogadores.filter((j) => j.conectado !== false);

  if (jogoId === "rabisco_maluco" && (ronda.fase === "INVENTAR_TITULO" || ronda.fase === "VOTAR_TITULO")) {
    elegiveis = elegiveis.filter((j) => j.uid !== pub.obraAtual?.autorUid);
  } else if (jogoId === "resposta_tuga" && ronda.fase === "VOTAR_DUELO" && elegiveis.length >= 3) {
    elegiveis = elegiveis.filter((j) => j.uid !== pub.dueloAtual?.uidA && j.uid !== pub.dueloAtual?.uidB);
  }

  const jaConcluiu = (uid) => {
    const sub = mapaSubmissoes[uid];
    if (!sub || typeof sub !== "object") return false;
    if (jogoId === "quem_familia" && ronda.fase === "VOTAR") {
      return typeof sub.alvoUid === "string" && sub.alvoUid.length > 0;
    }
    if (jogoId === "mentira_pegada") {
      if (ronda.fase === "MENTIR") return typeof sub.texto === "string" && sub.texto.trim().length > 0;
      if (ronda.fase === "VOTAR") return typeof sub.opcaoId === "string" && sub.opcaoId.length > 0;
    }
    if (jogoId === "rabisco_maluco") {
      if (ronda.fase === "DESENHAR") return typeof sub.tracos === "string" || Array.isArray(sub.tracos) || Boolean(sub.vazio);
      if (ronda.fase === "INVENTAR_TITULO") return typeof sub.texto === "string" && sub.texto.trim().length > 0;
      if (ronda.fase === "VOTAR_TITULO") return typeof sub.opcaoId === "string" && sub.opcaoId.length > 0;
    }
    if (jogoId === "resposta_tuga") {
      if (ronda.fase === "ESCREVER") return Boolean(sub.completo);
      if (ronda.fase === "VOTAR_DUELO") return sub.lado === "A" || sub.lado === "B";
      if (ronda.fase === "ESCREVER_FINAL") return typeof sub.texto === "string" && sub.texto.trim().length > 0;
      if (ronda.fase === "VOTAR_FINAL") return typeof sub.ouro === "string" && sub.ouro.length > 0;
    }
    if (jogoId === "trivia_tuga") {
      if (ronda.fase === "APOSTAR") return typeof sub.aposta === "number";
      if (ronda.fase === "RESPONDER" || ronda.fase === "RESPONDER_FINAL") {
        return Number.isInteger(sub.opcaoIdx) && sub.opcaoIdx >= 0 && sub.opcaoIdx <= 3;
      }
    }
    return true;
  };

  const elegIds = new Set(elegiveis.map((j) => j.uid));
  dom.statusJogadores.querySelectorAll(".pilula-status-jog").forEach((el) => {
    if (!elegIds.has(el.dataset.uid)) el.remove();
  });

  elegiveis.forEach((j) => {
    const pronto = jaConcluiu(j.uid);
    let pilula = dom.statusJogadores.querySelector(`.pilula-status-jog[data-uid="${cssEscape(j.uid)}"]`);
    if (!pilula) {
      pilula = document.createElement("span");
      pilula.className = "pilula-status-jog";
      pilula.dataset.uid = j.uid;
      pilula.innerHTML = `${avatar3dMiniHtml(j, "avatar-3d-pill")} ${escaparHtml(j.nome)}<span class="pilula-check is-oculto"> ✓</span>`;
      dom.statusJogadores.appendChild(pilula);
      hidratarAvatares3D(pilula);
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

  if (elegiveis.length > 0 && faltam.length === 0 && timers.contagens.size > 0 && !sala.meta.pausado) {
    audio.tocar("pronto");
    const [contagemAtiva] = [...timers.contagens];
    const aoFim = contagemAtiva.aoTerminar;
    timers.limparTudo();
    if (typeof aoFim === "function") timers.agendar(aoFim, 2200);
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

  // Em todos os jogos, mostra a qualificação apenas uma vez a meio da partida
  const rondaMeio = Math.floor(total / 2);
  if (total < 2 || rondaNum !== rondaMeio) {
    comecarRonda(rondaNum + 1);
    return;
  }

  try {
    await atualizarMeta(app.codigoSala, { estado: "TABELA" });
  } catch (e) {
    console.error("Erro ao abrir tabela intermédia:", e);
  }
  destruirPatrao3D();
  destruirRoda3D();
  mostrarTelaTV("TABELA");
  toze.definirVisivel3D(true);
  dom.tabelaSubtitulo.textContent = `Ronda ${rondaNum} de ${total}`;

  const ordenados = Object.values(app.sala.jogadores || {})
    .sort((a, b) => (b.pontos || 0) - (a.pontos || 0));

  dom.tabelaLista.innerHTML = ordenados.map((j, i) => {
    const delta = j.ultimoDelta || 0;
    const antes = Math.max(0, (j.pontos || 0) - delta);
    return `
      <div class="linha-ranking stagger-item ${i === 0 ? "is-lider" : ""}" style="--i:${i}">
        <span class="rank-pos mono-tabular">#${i + 1}</span>
        <span class="slot-avatar" style="--cor-jog:${escaparHtml(j.cor || "#ff4d6d")}" data-tabela-avatar-uid="${escaparHtml(j.uid)}">${escaparHtml(j.avatar)}</span>
        <span class="rank-nome">${escaparHtml(j.nome)}</span>
        <span class="rank-delta mono-tabular">${delta > 0 ? `+${delta}` : (delta < 0 ? String(delta) : "")}</span>
        <span class="rank-pontos mono-tabular" data-roll-uid="${escaparHtml(j.uid)}">${antes} pts</span>
      </div>
    `;
  }).join("");

  ordenados.forEach((j) => {
    const avEl = dom.tabelaLista.querySelector(`[data-tabela-avatar-uid="${cssEscape(j.uid)}"]`);
    if (avEl) aplicarRetratoAvatar3D(avEl, j);
  });

  timers.agendar(() => {
    dom.tabelaLista.querySelectorAll(".rank-delta").forEach((d) => d.classList.add("is-ativo"));
    ordenados.forEach((j) => {
      const el = dom.tabelaLista.querySelector(`[data-roll-uid="${cssEscape(j.uid)}"]`);
      const antes = Math.max(0, (j.pontos || 0) - (j.ultimoDelta || 0));
      timers.registarCancelador(rollNumero(el, antes, j.pontos || 0, 720, " pts"));
    });
  }, 260);

  if (ordenados[0]) {
    toze.falarEvento("tabela", { nome: ordenados[0].nome, pontos: ordenados[0].pontos || 0 });
  }

  timers.agendar(() => comecarRonda(rondaNum + 1), 8500);
}

async function mostrarPodioFinal() {
  timers.limparTudo();
  destruirPatrao3D();
  destruirRoda3D();
  limparPalcosPodio3d();
  try {
    await atualizarMeta(app.codigoSala, { estado: "PODIO" });
  } catch (e) {
    console.error("Erro ao abrir pódio:", e);
  }
  mostrarTelaTV("PODIO");

  const ordenados = Object.values(app.sala.jogadores || {})
    .sort((a, b) => (b.pontos || 0) - (a.pontos || 0));

  const slots = [
    { pos: 2, jog: ordenados[1], med: "🥈" },
    { pos: 1, jog: ordenados[0], med: "🥇" },
    { pos: 3, jog: ordenados[2], med: "🥉" }
  ];

  dom.podioColunas.innerHTML = slots.map((s) => {
    if (!s.jog) return `<div></div>`;
    return `
      <div class="podio-degrau lugar-${s.pos}" data-podio-pos="${s.pos}">
        <div class="podio-avatar-palco" style="--cor-jog:${escaparHtml(s.jog.cor || "#ff4d6d")}">
          <canvas class="podio-avatar-canvas" width="180" height="180" data-podio-canvas="${s.pos}" aria-label="${escaparHtml(s.jog.nome)}"></canvas>
          <span class="podio-avatar podio-avatar-fallback" aria-hidden="true">${escaparHtml(s.jog.avatar)}</span>
        </div>
        <span class="meta-etiqueta">${s.med} ${s.pos}.º lugar</span>
        <h3 class="titulo-cartao">${escaparHtml(s.jog.nome)}</h3>
        <span class="rank-pontos mono-tabular" data-podio-roll="${s.pos}">0 pts</span>
      </div>
    `;
  }).join("");

  slots.forEach((s) => {
    if (!s.jog) return;
    const canvas = dom.podioColunas.querySelector(`[data-podio-canvas="${s.pos}"]`);
    if (canvas) {
      const palco = montarPalcoAvatar3D(canvas, s.jog, {
        modo: "celebrar",
        fase: s.pos * 1.15
      });
      app.palcosPodio3d.push(palco);
    }
  });

  const modulo = MODULOS_JOGO[app.sala?.meta?.jogoAtivo];
  const melhorPor = (chave) =>
    [...ordenados].sort((a, b) => (app.statsSessao[b.uid]?.[chave] || 0) - (app.statsSessao[a.uid]?.[chave] || 0))[0];

  const premios = ordenados.length && modulo?.calcularPremios
    ? modulo.calcularPremios(ordenados, app.statsSessao, melhorPor)
    : [];

  dom.premiosGrelha.innerHTML = premios.map((p, idx) => {
    const jogPremio = ordenados.find((j) => j.nome === p.nome && j.avatar === p.avatar) || { avatar: p.avatar };
    return `
    <div class="cartao-premio" data-premio-idx="${idx}">
      <span class="premio-titulo">${escaparHtml(p.titulo)}</span>
      <span class="premio-vencedor">${avatar3dMiniHtml(jogPremio, "avatar-3d-mini")} ${escaparHtml(p.nome)}</span>
      <span class="premio-detalhe">${escaparHtml(p.detalhe)}</span>
    </div>
  `;
  }).join("");
  hidratarAvatares3D(dom.premiosGrelha);

  const revelarDegrau = (pos, jog, eCampeao = false) => {
    const el = dom.podioColunas.querySelector(`[data-podio-pos="${cssEscape(pos)}"]`);
    if (!el || !jog) return;
    el.classList.add("is-revelado");
    const numEl = el.querySelector(`[data-podio-roll="${cssEscape(pos)}"]`);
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

async function reiniciarMesmoJogo() {
  audio.tocar("clique");
  iniciarPartida();
}

async function voltarAoLobby(irParaMenu = false) {
  timers.limparTudo();
  resetarMotorRoda();
  resetarReplayDesenho();
  destruirPatrao3D();
  destruirRoda3D();
  fecharModalAcessivel(dom.modalPausa);
  const destino = irParaMenu ? "MENU" : "LOBBY";
  await atualizarMeta(app.codigoSala, { estado: destino, pausado: false });
  mostrarTelaTV(destino);
  if (destino === "LOBBY") iniciarTimerLobbyParado();
  else toze.falarEvento("menu");
}

// ==========================================================================
// TEMPORIZADOR SUAVE (60FPS) + PAUSA / RETOMA REAL (FIX C1 & M4)
// ==========================================================================
function iniciarTemporizadorFase(duracaoMs, aoTerminar) {
  timers.limparTudo();
  app.ultimoTickSeg = -1;

  timers.contar(
    duracaoMs,
    (prog, restante) => {
      const seg = Math.ceil(restante / 1000);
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
    },
    () => {
      if (["MENTIR", "VOTAR"].includes(app.sala?.ronda?.fase)) {
        toze.falarEvento("tempo_esgotado", {}, 2400);
      }
      if (typeof aoTerminar === "function") aoTerminar();
    }
  );
}

async function alternarPausa(forcarEstado) {
  const estaPausado = dom.modalPausa.classList.contains("is-aberto");
  const abrir = forcarEstado !== undefined ? forcarEstado : !estaPausado;

  if (abrir) {
    timers.pausar(); // Congela timers, espera assíncrona e contagens sem destruir Promises
    renderizarListaJogadoresPausa();
    abrirModalAcessivel(dom.modalPausa);
    await atualizarMeta(app.codigoSala, { pausado: true });
  } else {
    fecharModalAcessivel(dom.modalPausa);
    const rest = timers.obterTempoRestantePrincipal();
    if (app.sala?.ronda && rest > 0) {
      await atualizarRonda(app.codigoSala, { terminaEm: agoraServidor() + Math.round(rest) });
    }
    await atualizarMeta(app.codigoSala, { pausado: false });
    timers.retomar();
  }
}

function renderizarListaJogadoresPausa() {
  const lista = Object.values(app.sala?.jogadores || {});
  dom.pausaJogadoresLista.innerHTML = lista.map((j) => `
    <div class="pausa-jog-linha">
      <span class="pausa-jog-identidade">${avatar3dMiniHtml(j, "avatar-3d-mini")} <strong>${escaparHtml(j.nome)}</strong> ${j.conectado === false ? "(Offline)" : ""}</span>
      <button type="button" class="btn btn-perigo" data-remover-uid="${escaparHtml(j.uid)}">Remover</button>
    </div>
  `).join("");
  hidratarAvatares3D(dom.pausaJogadoresLista);

  dom.pausaJogadoresLista.querySelectorAll("[data-remover-uid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await removerJogador(app.codigoSala, btn.dataset.removerUid);
      btn.closest(".pausa-jog-linha")?.remove();
    });
  });
}

inicializarTV();
