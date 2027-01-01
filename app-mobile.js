// ==========================================================================
// APP MOBILE — COMANDO DO JOGADOR (A11y, Limite Sala, Privado por UID, Relógio Servidor)
// ==========================================================================
import {
  iniciarConexao,
  obterMeuUid,
  obterResumoEntradaSala,
  escutarSala,
  entrarNaSala,
  marcarDesconectado,
  enviarResposta,
  enviarVoto,
  enviarReacao,
  enviarComandoVip,
  escutarConectividade,
  guardarSessao,
  obterSessaoGuardada,
  limparSessao,
  obterUltimaSalaMobile,
  agoraServidor
} from "./motor-firebase.js";

import {
  AVATARES,
  CORES_JOGADOR,
  ACESSORIOS_AVATAR,
  REACOES_EMOJIS,
  CATALOGO_JOGOS,
  paraLista
} from "./motor-core.js";

import {
  aplicarRetratoAvatar3D,
  montarPalcoAvatar3D,
  obterNomeAnimalAvatar
} from "./motor-avatares-3d.js";

import { JOGO_QUEM_FAMILIA } from "./jogo-quem-familia.js";
import { JOGO_MENTIRA_PEGADA } from "./jogo-mentira-pegada.js";
import { JOGO_RODA_SORTE } from "./jogo-roda-sorte.js";
import { JOGO_RABISCO_MALUCO, limparTimerAutoDesenho } from "./jogo-rabisco-maluco.js";
import { JOGO_RESPOSTA_TUGA } from "./jogo-resposta-tuga.js";
import { JOGO_TRIVIA_TUGA } from "./jogo-trivia-tuga.js";
import { JOGO_BOMBA_TUGA } from "./jogo-bomba-tuga.js";
import { JOGO_LEILAO_MALUCO } from "./jogo-leilao-maluco.js";
import { JOGO_PATRAO_TUGA, desligarAbanarDados } from "./jogo-patrao-tuga.js";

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
  bannerRede: document.getElementById("mobile-banner-rede"),
  bannerTexto: document.getElementById("mobile-banner-texto"),
  headerAvatar: document.getElementById("mobile-header-avatar"),
  btnInstalarTopo: document.getElementById("btn-m-instalar-topo"),
  pwaBanner: document.getElementById("m-pwa-banner"),
  pwaTitulo: document.getElementById("m-pwa-titulo"),
  pwaDesc: document.getElementById("m-pwa-desc"),
  btnPwaInstalar: document.getElementById("btn-m-pwa-instalar"),
  btnPwaFechar: document.getElementById("btn-m-pwa-fechar"),
  headerNome: document.getElementById("mobile-header-nome"),
  headerSala: document.getElementById("mobile-header-sala"),
  badgeVip: document.getElementById("mobile-badge-vip"),
  headerPontos: document.getElementById("mobile-header-pontos"),

  caixaReconectar: document.getElementById("m-caixa-reconectar"),
  reconectarDesc: document.getElementById("m-reconectar-desc"),
  btnReconectar: document.getElementById("btn-m-reconectar"),

  formEntrar: document.getElementById("form-entrar"),
  inpCodigo: document.getElementById("inp-codigo"),
  inpNome: document.getElementById("inp-nome"),
  avatar3dPreview: document.getElementById("m-avatar-3d-preview"),
  avatar3dNome: document.getElementById("m-avatar-3d-nome"),
  btnAvatarAleatorio: document.getElementById("btn-m-avatar-aleatorio"),
  grelhaAvatares: document.getElementById("m-grelha-avatares"),
  grelhaCores: document.getElementById("m-grelha-cores"),
  grelhaAcessorios: document.getElementById("m-grelha-acessorios"),
  erroEntrar: document.getElementById("m-erro-entrar"),
  btnEntrar: document.getElementById("btn-m-entrar"),

  lobbyAvatar: document.getElementById("m-lobby-avatar"),
  lobbyNome: document.getElementById("m-lobby-nome"),
  painelVip: document.getElementById("m-painel-vip"),
  vipJogadores: document.getElementById("m-vip-jogadores"),
  vipJogo: document.getElementById("m-vip-jogo"),
  btnVipModoFamilia: document.getElementById("btn-vip-modo-familia"),
  btnVipRondas: document.getElementById("btn-vip-rondas"),
  btnVipComecar: document.getElementById("btn-vip-comecar"),
  esperaNaoVip: document.getElementById("m-espera-nao-vip"),
  textoEsperaVip: document.getElementById("m-texto-espera-vip"),
  btnSair: document.getElementById("btn-m-sair"),

  esperaTitulo: document.getElementById("m-espera-titulo"),
  esperaDesc: document.getElementById("m-espera-desc"),
  vipAtalhos: document.getElementById("m-vip-atalhos"),
  btnVipSaltar: document.getElementById("btn-m-vip-saltar"),
  btnVipPausa: document.getElementById("btn-m-vip-pausa"),

  rondaEtiqueta: document.getElementById("m-ronda-etiqueta"),
  timerNumero: document.getElementById("m-timer-numero"),
  palcoInput: document.getElementById("m-palco-input"),

  podioPosicao: document.getElementById("m-podio-posicao"),
  podioPontos: document.getElementById("m-podio-pontos"),
  vipPodioAcoes: document.getElementById("m-vip-podio-acoes"),
  btnVipRepetir: document.getElementById("btn-m-vip-repetir"),
  btnVipTrocar: document.getElementById("btn-m-vip-trocar")
};

const estadoM = {
  codigoSala: "",
  avatar: AVATARES[0],
  cor: CORES_JOGADOR[0],
  acessorio: "nenhum",
  palcoPreview3d: null,
  meuNome: "",
  unsubSala: null,
  sala: null,
  ultimoRenderJogoChave: "",
  ultimaReacaoTs: 0,
  timerInterval: null,
  ultimaChaveTimer: "",
  fimLocalFallbackMs: 0,
  entrando: false,
  entrouConfirmado: false,
  eventoInstalacaoPwa: null
};

async function inicializarMobile() {
  inicializarPwa();
  preencherSeletorJogosVip();
  montarSeletorAvatar();
  montarBarrasReacoes();
  ligarEventosMobile();

  try {
    await iniciarConexao();
  } catch (err) {
    console.error("Falha ao inicializar ligação:", err);
    dom.erroEntrar.textContent = "Sem ligação ao serviço. Verifica a tua rede.";
    return;
  }

  escutarConectividade((online) => {
    dom.bannerRede.classList.toggle("is-visivel", !online);
    dom.bannerTexto.textContent = online ? "Ligado!" : "Sem rede — a tentar reconectar automaticamente...";
  });

  const params = new URLSearchParams(window.location.search);
  const salaUrl = (params.get("sala") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  const salaFallback = salaUrl || obterUltimaSalaMobile();
  if (salaFallback) {
    dom.inpCodigo.value = salaFallback;
    verificarSessaoGuardada(salaFallback);
  }
}

// Impede o ecrã de bloquear durante o jogo (evita desligações); reativa ao voltar à app.
let wakeLockSentinel = null;
let wakeLockLigado = false;
async function pedirWakeLock() {
  try {
    if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return;
    wakeLockSentinel = await navigator.wakeLock.request("screen");
    wakeLockSentinel.addEventListener("release", () => { wakeLockSentinel = null; });
  } catch (e) {
    console.warn("Wake Lock indisponível:", e);
  }
}
function manterEcraAcordado() {
  pedirWakeLock();
  if (wakeLockLigado) return;
  wakeLockLigado = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && !wakeLockSentinel) pedirWakeLock();
  });
}

function mostrarTelaMobile(nome) {
  if (nome !== "JOGO") {
    limparTimerAutoDesenho();
    desligarAbanarDados();
    clearInterval(estadoM.timerInterval);
  }
  document.body.dataset.estado = nome;
  document.querySelectorAll(".app-mobile .tela").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tela === nome);
  });
}

function atribuirCorAutomatica(nome, avatar) {
  const idxAvatar = Math.max(0, AVATARES.indexOf(avatar));
  let soma = idxAvatar;
  for (let i = 0; i < nome.length; i++) {
    soma += nome.charCodeAt(i);
  }
  return CORES_JOGADOR[soma % CORES_JOGADOR.length];
}

function atualizarPreviewAvatar3D(comSalto = true) {
  const spec = { avatar: estadoM.avatar, cor: estadoM.cor, acessorio: estadoM.acessorio };
  if (dom.avatar3dNome) {
    dom.avatar3dNome.textContent = obterNomeAnimalAvatar(estadoM.avatar);
  }
  if (estadoM.palcoPreview3d) {
    estadoM.palcoPreview3d.atualizar(spec, comSalto);
  } else if (dom.avatar3dPreview) {
    estadoM.palcoPreview3d = montarPalcoAvatar3D(dom.avatar3dPreview, spec, {
      modo: "preview",
      interativo: true
    });
  }
}

function criarRadioGroupAcessivel(container, botoes, aoSelecionar) {
  const selecionar = (idx, focar = false) => {
    const alvo = botoes[(idx + botoes.length) % botoes.length];
    if (!alvo) return;
    botoes.forEach((b) => {
      const sel = b === alvo;
      b.classList.toggle("is-selecionado", sel);
      b.setAttribute("aria-checked", sel ? "true" : "false");
      b.tabIndex = sel ? 0 : -1;
    });
    aoSelecionar(alvo);
    if (focar) alvo.focus();
  };

  botoes.forEach((btn, idx) => {
    btn.addEventListener("click", () => selecionar(idx));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        selecionar(idx + 1, true);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        selecionar(idx - 1, true);
      }
    });
  });

  return selecionar;
}

// Acessibilidade radiogroup completa (role="radio", aria-checked, setas — M3) + Personalização 3D
function preencherSeletorJogosVip() {
  if (!dom.vipJogo) return;
  const ativos = CATALOGO_JOGOS.filter((j) => j.ativo);
  if (!ativos.length) return;
  dom.vipJogo.replaceChildren(
    ...ativos.map((j) => {
      const opt = document.createElement("option");
      opt.value = j.id;
      opt.textContent = j.nome;
      return opt;
    })
  );
}

function montarSeletorAvatar() {
  dom.grelhaAvatares.innerHTML = AVATARES.map((av, idx) => `
    <button type="button" role="radio" aria-checked="${idx === 0 ? "true" : "false"}" tabindex="${idx === 0 ? "0" : "-1"}" class="btn-avatar-opt ${idx === 0 ? "is-selecionado" : ""}" data-avatar="${av}" aria-label="${obterNomeAnimalAvatar(av)}">${av}</button>
  `).join("");

  const botoesAvatar = [...dom.grelhaAvatares.querySelectorAll(".btn-avatar-opt")];
  botoesAvatar.forEach((btn, idx) => {
    aplicarRetratoAvatar3D(btn, {
      avatar: btn.dataset.avatar,
      cor: CORES_JOGADOR[idx % CORES_JOGADOR.length],
      acessorio: "nenhum"
    });
  });

  const selecionarAvatar = criarRadioGroupAcessivel(dom.grelhaAvatares, botoesAvatar, (alvo) => {
    estadoM.avatar = alvo.dataset.avatar;
    atualizarPreviewAvatar3D(true);
  });

  let selecionarCor = null;
  if (dom.grelhaCores) {
    dom.grelhaCores.innerHTML = CORES_JOGADOR.map((cor, idx) => `
      <button type="button" role="radio" aria-checked="${idx === 0 ? "true" : "false"}" tabindex="${idx === 0 ? "0" : "-1"}" class="btn-cor-opt ${idx === 0 ? "is-selecionado" : ""}" data-cor="${cor}" style="--swatch-cor:${cor}" aria-label="Cor ${idx + 1}"></button>
    `).join("");
    const botoesCor = [...dom.grelhaCores.querySelectorAll(".btn-cor-opt")];
    selecionarCor = criarRadioGroupAcessivel(dom.grelhaCores, botoesCor, (alvo) => {
      estadoM.cor = alvo.dataset.cor;
      atualizarPreviewAvatar3D(true);
    });
  }

  let selecionarAcessorio = null;
  if (dom.grelhaAcessorios) {
    dom.grelhaAcessorios.innerHTML = ACESSORIOS_AVATAR.map((ac, idx) => `
      <button type="button" role="radio" aria-checked="${idx === 0 ? "true" : "false"}" tabindex="${idx === 0 ? "0" : "-1"}" class="btn-acessorio-opt ${idx === 0 ? "is-selecionado" : ""}" data-acessorio="${ac.id}" aria-label="${ac.nome}" title="${ac.nome}">
        <span class="acessorio-icone" aria-hidden="true">${ac.icone}</span>
        <span class="acessorio-rotulo">${ac.id === "nenhum" ? "Livre" : ac.nome}</span>
      </button>
    `).join("");
    const botoesAc = [...dom.grelhaAcessorios.querySelectorAll(".btn-acessorio-opt")];
    selecionarAcessorio = criarRadioGroupAcessivel(dom.grelhaAcessorios, botoesAc, (alvo) => {
      estadoM.acessorio = alvo.dataset.acessorio;
      atualizarPreviewAvatar3D(true);
    });
  }

  dom.btnAvatarAleatorio?.addEventListener("click", () => {
    selecionarAvatar(Math.floor(Math.random() * AVATARES.length));
    if (selecionarCor) selecionarCor(Math.floor(Math.random() * CORES_JOGADOR.length));
    if (selecionarAcessorio) selecionarAcessorio(Math.floor(Math.random() * ACESSORIOS_AVATAR.length));
  });

  atualizarPreviewAvatar3D(false);
}

function montarBarrasReacoes() {
  const barras = [
    document.getElementById("m-reacoes-lobby"),
    document.getElementById("m-reacoes-jogo"),
    document.getElementById("m-reacoes-podio")
  ];

  barras.forEach((barra) => {
    if (!barra) return;
    barra.innerHTML = REACOES_EMOJIS.map((em) => `
      <button type="button" class="btn-reacao" data-emoji="${em}" aria-label="Enviar ${em}">${em}</button>
    `).join("");

    barra.querySelectorAll(".btn-reacao").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const agora = Date.now();
        if (!estadoM.codigoSala || agora - estadoM.ultimaReacaoTs < 1500) return;
        estadoM.ultimaReacaoTs = agora;
        btn.classList.add("is-cooldown");
        setTimeout(() => { btn.classList.remove("is-cooldown"); }, 1500);
        await enviarReacao(estadoM.codigoSala, btn.dataset.emoji, estadoM.meuNome);
      });
    });
  });
}

function verificarSessaoGuardada(codigo) {
  const sessao = obterSessaoGuardada(codigo);
  if (sessao && sessao.nome) {
    dom.reconectarDesc.textContent = `Queres voltar à sala ${codigo} como ${sessao.avatar} ${sessao.nome}?`;
    dom.btnReconectar.textContent = `Voltar como ${sessao.nome}`;
    dom.caixaReconectar.classList.remove("is-oculto");
  } else {
    dom.caixaReconectar.classList.add("is-oculto");
  }
}

function ligarEventosMobile() {
  // Feedback tátil leve universal ao tocar em qualquer botão de jogo
  dom.palcoInput?.addEventListener("click", (e) => {
    const btn = e.target?.closest?.("button:not(:disabled)");
    if (btn) navigator.vibrate?.(18);
  });

  dom.inpCodigo.addEventListener("input", () => {
    dom.inpCodigo.value = dom.inpCodigo.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (dom.inpCodigo.value.length === 4) verificarSessaoGuardada(dom.inpCodigo.value);
    else dom.caixaReconectar.classList.add("is-oculto");
  });

  dom.btnReconectar.addEventListener("click", async () => {
    const cod = dom.inpCodigo.value.trim().toUpperCase();
    const sessao = obterSessaoGuardada(cod);
    if (!sessao) return;
    await executarEntrada(
      cod,
      sessao.nome,
      sessao.avatar,
      sessao.cor || atribuirCorAutomatica(sessao.nome, sessao.avatar),
      sessao.acessorio || "nenhum"
    );
  });

  dom.formEntrar.addEventListener("submit", async (e) => {
    e.preventDefault();
    const cod = dom.inpCodigo.value.trim().toUpperCase();
    const nome = dom.inpNome.value.trim();
    dom.erroEntrar.textContent = "";

    if (cod.length !== 4) {
      dom.erroEntrar.textContent = "Introduz o código de 4 letras que aparece na TV.";
      return;
    }
    if (nome.length < 2) {
      dom.erroEntrar.textContent = "Escreve um nome com pelo menos 2 letras.";
      return;
    }
    await executarEntrada(cod, nome, estadoM.avatar, estadoM.cor || atribuirCorAutomatica(nome, estadoM.avatar), estadoM.acessorio || "nenhum");
  });

  dom.vipJogo.addEventListener("change", () => {
    enviarComandoVip(estadoM.codigoSala, "TROCAR_JOGO", { jogoId: dom.vipJogo.value });
  });
  dom.btnVipModoFamilia.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "TOGGLE_MODO_FAMILIA");
  });
  dom.btnVipRondas.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "CICLO_RONDAS");
  });
  dom.btnVipComecar.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "INICIAR");
  });
  dom.btnVipSaltar.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "SALTAR_REGRAS");
  });
  dom.btnVipPausa.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "PAUSAR");
  });
  dom.btnVipRepetir.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "REPETIR");
  });
  dom.btnVipTrocar.addEventListener("click", () => {
    enviarComandoVip(estadoM.codigoSala, "VOLTAR_LOBBY", { irMenu: true });
  });

  let confirmarSairTimer = 0;
  let avisoSaidaTimer = 0;
  const resetarBtnSair = () => {
    clearTimeout(confirmarSairTimer);
    confirmarSairTimer = 0;
    dom.btnSair.dataset.confirmar = "";
    dom.btnSair.textContent = "Sair";
    dom.btnSair.classList.remove("btn-perigo");
    dom.btnSair.classList.add("btn-ghost");
  };

  const mostrarAvisoSaida = (texto) => {
    if (!dom.bannerRede || !dom.bannerTexto) return;
    clearTimeout(avisoSaidaTimer);
    dom.bannerTexto.textContent = texto;
    dom.bannerRede.classList.add("is-visivel");
    avisoSaidaTimer = setTimeout(() => {
      if (navigator.onLine) dom.bannerRede.classList.remove("is-visivel");
    }, 2600);
  };

  window.addEventListener("beforeunload", (e) => {
    if (!estadoM.codigoSala) return;
    e.preventDefault();
    e.returnValue = "";
  });

  window.addEventListener("popstate", () => {
    if (!estadoM.codigoSala) return;
    try {
      window.history.pushState({ seraoSalaGuard: true }, "", `?sala=${encodeURIComponent(estadoM.codigoSala)}`);
    } catch {}
    mostrarAvisoSaida("Para sair da sala, toca no botão Sair no lobby.");
  });

  dom.btnSair.addEventListener("click", async () => {
    if (dom.btnSair.dataset.confirmar !== "1") {
      dom.btnSair.dataset.confirmar = "1";
      dom.btnSair.textContent = "Tocar novamente para sair";
      dom.btnSair.classList.remove("btn-ghost");
      dom.btnSair.classList.add("btn-perigo");
      clearTimeout(confirmarSairTimer);
      confirmarSairTimer = setTimeout(resetarBtnSair, 3500);
      return;
    }
    resetarBtnSair();
    if (estadoM.unsubSala) estadoM.unsubSala();
    if (estadoM.codigoSala) {
      await marcarDesconectado(estadoM.codigoSala, true);
      limparSessao(estadoM.codigoSala);
    }
    estadoM.codigoSala = "";
    estadoM.sala = null;
    estadoM.entrouConfirmado = false;
    estadoM.ultimoRenderJogoChave = "";
    delete document.body.dataset.jogo;
    document.body.dataset.rondaFinal = "0";
    dom.headerSala.textContent = "";
    dom.headerSala.classList.add("is-oculto");
    delete dom.headerAvatar.dataset.avatar3dChave;
    dom.headerAvatar.innerHTML = `<img src="logo-serao.svg" alt="" class="mobile-logo-img">`;
    dom.headerNome.textContent = "Serão em Família";
    dom.badgeVip.classList.add("is-oculto");
    dom.headerPontos.classList.add("is-oculto");
    mostrarTelaMobile("ENTRAR");
  });
}

async function executarEntrada(codigo, nome, avatar, cor, acessorio = "nenhum") {
  if (estadoM.entrando) return;
  estadoM.entrando = true;
  dom.btnEntrar.disabled = true;
  dom.btnEntrar.textContent = "A entrar...";
  dom.erroEntrar.textContent = "";

  try {
    const resumo = await obterResumoEntradaSala(codigo);
    if (!resumo) {
      dom.erroEntrar.textContent = `Não encontrámos a sala "${codigo}". Confirma o código na TV.`;
      return;
    }

    // Fix H5: Validar limite maxJogadores do jogo ativo (reconexão sempre permitida)
    const meuUid = obterMeuUid();
    const jogadoresAtuais = resumo.jogadores || {};
    const jaEstouNaSala = Boolean(meuUid && jogadoresAtuais[meuUid]);
    const jogoInfo = CATALOGO_JOGOS.find((j) => j.id === resumo.meta?.jogoAtivo);
    const maxJog = jogoInfo?.maxJogadores || 10;

    if (!jaEstouNaSala && Object.keys(jogadoresAtuais).length >= maxJog) {
      dom.erroEntrar.textContent = `Esta sala já está cheia (máximo ${maxJog} jogadores).`;
      return;
    }

    await entrarNaSala(codigo, { nome, avatar, cor, acessorio });
    manterEcraAcordado();
    guardarSessao(codigo, { nome, avatar, cor, acessorio });

    estadoM.codigoSala = codigo;
    estadoM.meuNome = nome;
    estadoM.avatar = avatar;
    estadoM.cor = cor;
    estadoM.acessorio = acessorio;
    estadoM.ultimoRenderJogoChave = "";

    const specAvatar = { avatar, cor, acessorio };
    aplicarRetratoAvatar3D(dom.headerAvatar, specAvatar);
    dom.headerNome.textContent = nome;
    dom.headerSala.textContent = `Sala ${codigo}`;
    dom.headerSala.classList.remove("is-oculto");
    try {
      window.history.replaceState(null, "", `?sala=${encodeURIComponent(codigo)}`);
      window.history.pushState({ seraoSalaGuard: true }, "", `?sala=${encodeURIComponent(codigo)}`);
    } catch {}
    dom.headerPontos.classList.remove("is-oculto");
    aplicarRetratoAvatar3D(dom.lobbyAvatar, specAvatar);
    dom.lobbyAvatar.style.setProperty("--cor-jog", cor);
    dom.lobbyNome.textContent = nome;

    if (estadoM.unsubSala) estadoM.unsubSala();
    estadoM.entrouConfirmado = false;
    estadoM.unsubSala = escutarSala(codigo, aoAtualizarSalaMobile, { comoAnfitriao: false });
  } catch (err) {
    console.error(err);
    dom.erroEntrar.textContent = "Não foi possível entrar na sala. Tenta outra vez.";
  } finally {
    estadoM.entrando = false;
    dom.btnEntrar.disabled = false;
    dom.btnEntrar.textContent = "Entrar";
  }
}

function encerrarSessaoMobile(msgErro) {
  if (estadoM.unsubSala) {
    estadoM.unsubSala();
    estadoM.unsubSala = null;
  }
  clearInterval(estadoM.timerInterval);
  if (estadoM.codigoSala) {
    limparSessao(estadoM.codigoSala);
  }
  estadoM.codigoSala = "";
  estadoM.sala = null;
  estadoM.entrouConfirmado = false;
  estadoM.ultimoRenderJogoChave = "";
  dom.headerSala.textContent = "";
  dom.headerSala.classList.add("is-oculto");
  dom.badgeVip.classList.add("is-oculto");
  dom.headerPontos.textContent = "";
  delete document.body.dataset.jogo;
  document.body.dataset.rondaFinal = "0";
  mostrarTelaMobile("ENTRAR");
  dom.erroEntrar.textContent = msgErro;
}

function aoAtualizarSalaMobile(sala) {
  if (!sala) {
    encerrarSessaoMobile("A sala foi encerrada.");
    return;
  }

  estadoM.sala = sala;
  const meta = sala.meta || {};
  const meuUid = obterMeuUid();
  const jogadores = sala.jogadores || {};
  const eu = jogadores[meuUid];

  if (meta.config?.tema) {
    document.documentElement.dataset.tema = meta.config.tema;
  }
  if (meta.jogoAtivo && ["LOBBY", "REGRAS", "RONDA", "TABELA"].includes(meta.estado)) {
    document.body.dataset.jogo = meta.jogoAtivo;
    document.body.dataset.rondaFinal = meta.estado === "RONDA" && sala.ronda?.eFinal ? "1" : "0";
  } else {
    delete document.body.dataset.jogo;
    document.body.dataset.rondaFinal = "0";
  }

  if (!eu) {
    // Evita falso aviso antes da 1.ª confirmação de presença vinda do Firebase
    if (!estadoM.entrouConfirmado) return;
    encerrarSessaoMobile("Foste removido da sala pelo anfitrião.");
    return;
  }
  estadoM.entrouConfirmado = true;

  const souVip = meta.vipUid === meuUid;
  dom.badgeVip.classList.toggle("is-oculto", !souVip);
  dom.headerPontos.textContent = `${eu.pontos || 0} pts`;

  if (meta.pausado) {
    clearInterval(estadoM.timerInterval);
    mostrarTelaMobile("ESPERA");
    dom.esperaTitulo.textContent = "Jogo em pausa";
    dom.esperaDesc.textContent = "À espera que o jogo continue na TV.";
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.add("is-oculto");
    dom.btnVipPausa.textContent = "Continuar jogo";
    return;
  }

  if (meta.estado === "MENU" || meta.estado === "LOBBY") {
    atualizarLobbyMobile(sala, souVip);
    mostrarTelaMobile("LOBBY");
    return;
  }

  if (meta.estado === "REGRAS") {
    mostrarTelaMobile("ESPERA");
    dom.esperaTitulo.textContent = "Olha para a TV";
    dom.esperaDesc.textContent = "As regras estão no ecrã principal.";
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.remove("is-oculto");
    dom.btnVipPausa.textContent = "Pausar jogo";
    return;
  }

  if (meta.estado === "RONDA" && sala.ronda) {
    const fase = sala.ronda.fase;
    const jogoId = meta.jogoAtivo;
    const eRoda = jogoId === "roda_sorte";
    const eRabisco = jogoId === "rabisco_maluco";
    const eTuga = jogoId === "resposta_tuga";
    const eTrivia = jogoId === "trivia_tuga";
    const eBomba = jogoId === "bomba_tuga";
    const eLeilao = jogoId === "leilao_maluco";
    const ePatrao = jogoId === "patrao_tuga";

    const fasesAtivasPorJogo = {
      roda_sorte: ["DECISAO", "GIRAR", "CONSOANTE", "VOGAL", "RESOLVER", "RELAMPAGO_ABRIR", "RELAMPAGO_RESPONDER"],
      rabisco_maluco: ["DESENHAR", "INVENTAR_TITULO", "VOTAR_TITULO"],
      resposta_tuga: ["ESCREVER", "VOTAR_DUELO", "ESCREVER_FINAL", "VOTAR_FINAL"],
      trivia_tuga: ["APOSTAR", "RESPONDER", "RESPONDER_FINAL"],
      bomba_tuga: ["BOMBA_ATIVA", "BOMBA_EXPLOSAO"],
      leilao_maluco: ["LM_LICITACAO"],
      patrao_tuga: ["PT_INTRO", "PT_EVENTO", "PT_PRESO", "PT_LANCAR", "PT_MOVER", "PT_DECISAO", "PT_LEILAO", "PT_CARTA"]
    };
    const fasesAtivas = fasesAtivasPorJogo[jogoId] || ["MENTIR", "VOTAR"];
    const faseAtivaInput = fasesAtivas.includes(fase);

    if (!faseAtivaInput) {
      estadoM.ultimoRenderJogoChave = "";
      mostrarTelaMobile("ESPERA");
      if (eRoda) {
        dom.esperaTitulo.textContent = fase === "SORTEIO"
          ? "Sorteio na TV"
          : fase === "PAINEL_RESOLVIDO"
            ? "Painel resolvido!"
            : "Olha para a TV";
        dom.esperaDesc.textContent = sala.ronda.dadosPublicos?.avisoPainel || "Acompanha o painel no ecrã principal.";
      } else if (eBomba) {
        dom.esperaTitulo.textContent = fase === "BOMBA_EXPLOSAO" ? "💥 BOOM!" : "💣 Prepara-te!";
        dom.esperaDesc.textContent = sala.ronda.dadosPublicos?.avisoCentro || "Olha para a televisão!";
      } else if (eLeilao) {
        dom.esperaTitulo.textContent = fase === "LM_REVELACAO" ? "Resultado do lote!" : "🔨 Novo lote na TV";
        dom.esperaDesc.textContent = sala.ronda.dadosPublicos?.avisoCentro || "Olha para a televisão!";
      } else if (eRabisco) {
        dom.esperaTitulo.textContent = fase === "APRESENTAR" ? "Obra em exposição!" : "Revelação na TV";
        dom.esperaDesc.textContent = fase === "APRESENTAR"
          ? "Olha para a TV a ver o replay do desenho!"
          : "Olha para a televisão para ver quem desenhou.";
      } else if (eTrivia) {
        const serie = (sala.ronda.dadosPublicos?.series || {})[meuUid] || 0;
        if (fase === "REVELAR_TRIVIA" || fase === "REVELAR_FINAL") {
          dom.esperaTitulo.textContent = eu.ultimoDelta > 0 ? `+${eu.ultimoDelta} pts!` : (eu.ultimoDelta < 0 ? `${eu.ultimoDelta} pts` : "Resultado na TV");
          dom.esperaDesc.textContent = eu.resumoRonda || "Olha para a televisão!";
        } else {
          dom.esperaTitulo.textContent = "Lê a pergunta na TV";
          dom.esperaDesc.textContent = serie >= 2 ? `Estás numa série de 🔥 ${serie} certas seguidas!` : "As opções A/B/C/D abrem já!";
        }
      } else if (eTuga) {
        dom.esperaTitulo.textContent = "Resultado na TV";
        dom.esperaDesc.textContent = "Olha para a televisão para ver quem levou os pontos!";
      } else {
        dom.esperaTitulo.textContent = fase === "REVELAR" ? "Revelação na TV" : "Lê a pergunta na TV";
        dom.esperaDesc.textContent = fase === "REVELAR"
          ? "Olha para a televisão para ver o resultado."
          : "Prepara o dedo — a tua vez começa já.";
      }
      dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
      dom.btnVipSaltar.classList.add("is-oculto");
      dom.btnVipPausa.textContent = "Pausar jogo";
      return;
    }

    // Guarda S2: aguarda sincronização do nó privado da ronda atual antes de abrir input privado
    const precisaPrivado = (eRabisco && fase === "DESENHAR") || (eTuga && fase === "ESCREVER");
    const jaRespondeuPrivado = Boolean(sala.ronda.respostas?.[meuUid]);
    if (precisaPrivado && !jaRespondeuPrivado && sala.meuPrivado?.rondaNum !== sala.ronda.numero) {
      const inicioRondaMs = sala.ronda.terminaEm && sala.ronda.duracaoSeg
        ? sala.ronda.terminaEm - sala.ronda.duracaoSeg * 1000
        : 0;
      const entrouDepois = Boolean(inicioRondaMs && (eu.entrouEm || 0) > inicioRondaMs + 2500);
      estadoM.ultimoRenderJogoChave = "";
      mostrarTelaMobile("ESPERA");
      dom.esperaTitulo.textContent = entrouDepois ? "A preparar a tua tela..." : "A preparar a ronda...";
      dom.esperaDesc.textContent = entrouDepois
        ? "A sincronizar a tua entrada na ronda em curso!"
        : "A receber os teus dados secretos da TV.";
      dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
      dom.btnVipSaltar.classList.add("is-oculto");
      dom.btnVipPausa.textContent = "Pausar jogo";
      return;
    }

    mostrarTelaMobile("JOGO");
    dom.rondaEtiqueta.textContent = `Ronda ${sala.ronda.numero} de ${sala.ronda.totalRondas}`;
    atualizarTimerMobile(
      sala.ronda.terminaEm,
      sala.ronda.duracaoSeg || 0,
      `${sala.ronda.numero}|${fase}|${sala.ronda.terminaEm || 0}`
    );

    let chaveRender = "";
    const pub = sala.ronda.dadosPublicos || {};
    if (eRoda) {
      const meuSaldo = (pub.saldosRonda || {})[meuUid] || 0;
      const bloq = ((pub.bloqueadosRelampago || {})[meuUid] || 0) > agoraServidor() ? 1 : 0;
      chaveRender = `rs|${sala.ronda.numero}|${fase}|${pub.jogadorAtualUid}|${pub.relampagoResponderUid}|${meuSaldo}|${pub.soFaltamVogais}|${pub.vogaisRestantes}|${bloq}`;
    } else if (eBomba) {
      chaveRender = `bt|${sala.ronda.numero}|${fase}|${pub.portadorUid}|${pub.desafioAtual?.id || ""}|${pub.totalPasses || 0}`;
    } else if (eLeilao) {
      const meuSaldo = (pub.saldosMoedas || {})[meuUid] ?? 2000;
      const privRonda = sala.meuPrivado?.rondaNum || 0;
      chaveRender = `lm|${sala.ronda.numero}|${fase}|${pub.lanceAtual || 0}|${pub.licitadorAtualUid || ""}|${meuSaldo}|${privRonda}|${sala.meuPrivado?.temPistaSecreta ? 1 : 0}`;
    } else if (ePatrao) {
      const meuSaldo = (pub.saldos || {})[meuUid] ?? 1500;
      const minhaPos = (pub.posicoes || {})[meuUid] ?? 0;
      const leilaoKey = pub.leilao ? `${pub.leilao.casaId}:${pub.leilao.lanceAtual}:${pub.leilao.licitadorUid}` : "";
      const nProps = Object.values(pub.propriedades || {}).filter((p) => p && p.dono === meuUid).length;
      chaveRender = `pt|${sala.ronda.numero}|${fase}|${pub.jogadorAtualUid || ""}|${meuSaldo}|${minhaPos}|${nProps}|${leilaoKey}|${pub.avisoCentro || ""}`;
    } else if (eRabisco) {
      const resp = sala.ronda.respostas?.[meuUid];
      const voto = sala.ronda.votos?.[meuUid];
      const sub = fase === "VOTAR_TITULO"
        ? Boolean(voto && typeof voto.opcaoId === "string")
        : fase === "INVENTAR_TITULO"
          ? Boolean(resp && typeof resp.texto === "string")
          : Boolean(resp && (typeof resp.tracos === "string" || Array.isArray(resp.tracos) || resp.vazio));
      const privRonda = sala.meuPrivado?.rondaNum || 0;
      chaveRender = `rm|${sala.ronda.numero}|${fase}|${pub.obraAtual?.obraId || ""}|${sub}|${privRonda}`;
    } else if (eTrivia) {
      const feito = fase === "APOSTAR"
        ? (typeof sala.ronda.respostas?.[meuUid]?.aposta === "number" ? 1 : 0)
        : (Number.isInteger(sala.ronda.votos?.[meuUid]?.opcaoIdx) ? 1 : 0);
      chaveRender = `tr|${sala.ronda.numero}|${fase}|${feito}`;
    } else if (eTuga) {
      const subCount = fase === "ESCREVER"
        ? Object.keys(sala.ronda.respostas?.[meuUid]?.mapa || {}).length
        : fase === "ESCREVER_FINAL"
          ? (typeof sala.ronda.respostas?.[meuUid]?.texto === "string" ? 1 : 0)
          : (sala.ronda.votos?.[meuUid] ? 1 : 0);
      const privRonda = sala.meuPrivado?.rondaNum || 0;
      const nPriv = paraLista(sala.meuPrivado?.perguntasDuelo).length;
      chaveRender = `rt|${sala.ronda.numero}|${fase}|${pub.dueloAtual?.id || ""}|${subCount}|${privRonda}|${nPriv}`;
    } else {
      const resp = sala.ronda.respostas?.[meuUid];
      const voto = sala.ronda.votos?.[meuUid];
      const jaSubmeteu = fase === "MENTIR"
        ? Boolean(resp && typeof resp.texto === "string")
        : Boolean(voto && (typeof voto.alvoUid === "string" || typeof voto.opcaoId === "string"));
      chaveRender = `${jogoId}|${sala.ronda.numero}|${fase}|${jaSubmeteu}`;
    }

    if (chaveRender !== estadoM.ultimoRenderJogoChave) {
      estadoM.ultimoRenderJogoChave = chaveRender;
      const modulo = MODULOS_JOGO[jogoId];
      if (modulo) {
        modulo.renderMobile(dom.palcoInput, {
          sala,
          meuUid,
          aoEnviarResposta: (payload) => enviarResposta(estadoM.codigoSala, payload),
          aoEnviarVoto: (payload) => enviarVoto(estadoM.codigoSala, payload)
        });
      }
    }
    return;
  }

  if (meta.estado === "TABELA") {
    estadoM.ultimoRenderJogoChave = "";
    mostrarTelaMobile("ESPERA");
    dom.esperaTitulo.textContent = eu.ultimoDelta > 0 ? `+${eu.ultimoDelta} pontos!` : "Classificação na TV";
    dom.esperaDesc.textContent = eu.resumoRonda || "Prepara-te para a próxima ronda!";
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.add("is-oculto");
    dom.btnVipPausa.textContent = "Pausar jogo";
    return;
  }

  if (meta.estado === "PODIO") {
    const ordenados = Object.values(jogadores).sort((a, b) => (b.pontos || 0) - (a.pontos || 0));
    const pos = ordenados.findIndex((j) => j.uid === meuUid) + 1;
    dom.podioPosicao.textContent = pos === 1 ? "1.º lugar — Campeão!" : `Terminaste em ${pos}.º lugar!`;
    dom.podioPontos.textContent = `${eu.pontos || 0} pts`;
    dom.vipPodioAcoes.classList.toggle("is-oculto", !souVip);
    mostrarTelaMobile("PODIO");
  }
}

function atualizarLobbyMobile(sala, souVip) {
  const meta = sala.meta || {};
  const cfg = meta.config || {};
  const lista = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);
  const jogo = CATALOGO_JOGOS.find((j) => j.id === meta.jogoAtivo);
  const min = cfg.modoTeste2 ? 2 : (jogo?.minJogadores || 3);

  dom.painelVip.classList.toggle("is-oculto", !souVip);
  dom.esperaNaoVip.classList.toggle("is-oculto", souVip);

  if (souVip) {
    dom.vipJogadores.textContent = `${lista.length} ${lista.length === 1 ? "jogador" : "jogadores"}`;
    dom.vipJogo.value = meta.jogoAtivo || "quem_familia";
    dom.btnVipModoFamilia.textContent = cfg.modoFamilia ? "Tempo: +50%" : "Tempo: Normal";
    dom.btnVipRondas.textContent = `${cfg.totalRondas || 6} rondas`;
    dom.btnVipComecar.disabled = lista.length < min;
    dom.btnVipComecar.textContent = lista.length < min
      ? `Faltam ${min - lista.length} jogadores`
      : "Começar jogo";
  } else {
    const vipNome = sala.jogadores?.[meta.vipUid]?.nome || "VIP";
    dom.textoEsperaVip.textContent = `À espera que ${vipNome} (VIP) comece o jogo.`;
  }
}

function atualizarTimerMobile(terminaEm, duracaoSeg = 0, chaveFase = "") {
  clearInterval(estadoM.timerInterval);
  if (chaveFase && chaveFase !== estadoM.ultimaChaveTimer) {
    estadoM.ultimaChaveTimer = chaveFase;
    estadoM.fimLocalFallbackMs = duracaoSeg > 0 ? Date.now() + duracaoSeg * 1000 : 0;
  }

  const atualizar = () => {
    if (!terminaEm && !estadoM.fimLocalFallbackMs) {
      dom.timerNumero.textContent = "—";
      return;
    }
    let restanteMs = terminaEm ? (terminaEm - agoraServidor()) : 0;
    // Se o relógio do servidor ainda não sincronizou e terminaEm parecer expirado logo no arranque da fase
    if (restanteMs <= 0 && estadoM.fimLocalFallbackMs > Date.now() && duracaoSeg > 0) {
      restanteMs = estadoM.fimLocalFallbackMs - Date.now();
    }
    const seg = Math.max(0, Math.ceil(restanteMs / 1000));
    dom.timerNumero.textContent = `${seg}s`;
    const urgente = seg > 0 && seg <= 5;
    dom.timerNumero.classList.toggle("is-urgente", urgente);
    if (urgente && chaveFase && estadoM.vibrou5sChave !== chaveFase) {
      estadoM.vibrou5sChave = chaveFase;
      navigator.vibrate?.(35);
    }
  };
  atualizar();
  estadoM.timerInterval = setInterval(atualizar, 250);
}


// ==========================================================================
// PWA INSTALÁVEL (ANDROID beforeinstallprompt + iOS SAFARI + SERVICE WORKER)
// ==========================================================================
const CHAVE_PWA_DISPENSADO = "serao_pwa_dispensado_v1";

function estaEmModoAppInstalada() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function detetarPlataformaIos() {
  const ua = window.navigator.userAgent || "";
  const isIosUa = /iPhone|iPad|iPod/i.test(ua);
  const isIpadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return isIosUa || isIpadOs;
}

function isBrowserInAppIos() {
  const ua = window.navigator.userAgent || "";
  return /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV|WhatsApp/i.test(ua);
}

function inicializarPwa() {
  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Registo de Service Worker ignorado:", err);
    });
  }

  if (estaEmModoAppInstalada()) {
    return;
  }

  let dispensado = false;
  try {
    dispensado = localStorage.getItem(CHAVE_PWA_DISPENSADO) === "1";
  } catch {
    dispensado = false;
  }

  const esconderBanner = () => {
    dom.pwaBanner?.classList.add("is-oculto");
  };

  const dispararPromptNativo = async () => {
    if (!estadoM.eventoInstalacaoPwa) return;
    const ev = estadoM.eventoInstalacaoPwa;
    estadoM.eventoInstalacaoPwa = null;
    try {
      await ev.prompt();
      const escolha = await ev.userChoice;
      if (escolha?.outcome === "accepted") {
        esconderBanner();
        dom.btnInstalarTopo?.classList.add("is-oculto");
      }
    } catch (e) {
      console.warn("Erro ao abrir prompt de instalação PWA:", e);
    }
  };

  // 1) Android / Chromium: captura beforeinstallprompt logo ao abrir pelo código QR
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    estadoM.eventoInstalacaoPwa = e;
    dom.btnInstalarTopo?.classList.remove("is-oculto");

    if (!dispensado && dom.pwaBanner) {
      dom.pwaTitulo.textContent = "Instalar App Comando";
      dom.pwaDesc.textContent = "Instala no telemóvel para jogar em ecrã inteiro sem barras do browser.";
      dom.btnPwaInstalar.classList.remove("is-oculto");
      dom.pwaBanner.classList.remove("is-oculto");
    }
  });

  window.addEventListener("appinstalled", () => {
    estadoM.eventoInstalacaoPwa = null;
    esconderBanner();
    dom.btnInstalarTopo?.classList.add("is-oculto");
    try { localStorage.setItem(CHAVE_PWA_DISPENSADO, "1"); } catch {}
  });

  dom.btnPwaInstalar?.addEventListener("click", dispararPromptNativo);
  dom.btnInstalarTopo?.addEventListener("click", () => {
    if (estadoM.eventoInstalacaoPwa) {
      dispararPromptNativo();
    } else if (detetarPlataformaIos()) {
      mostrarGuiaIos(true);
    }
  });

  dom.btnPwaFechar?.addEventListener("click", () => {
    esconderBanner();
    try { localStorage.setItem(CHAVE_PWA_DISPENSADO, "1"); } catch {}
  });

  // 2) iOS / iPadOS: mostra guia visual para Partilhar -> Adicionar ao ecrã principal
  const mostrarGuiaIos = (forcar = false) => {
    if (!dom.pwaBanner) return;
    if (!forcar && dispensado) return;
    dom.btnInstalarTopo?.classList.remove("is-oculto");
    dom.btnPwaInstalar?.classList.add("is-oculto");
    dom.pwaTitulo.textContent = "Instalar no iPhone / iPad";
    dom.pwaDesc.innerHTML = isBrowserInAppIos()
      ? 'Abre este link no <strong>Safari</strong>, toca em <strong>Partilhar</strong> (□↑) e escolhe <strong>Adicionar ao ecrã principal</strong>.'
      : 'Toca em <strong>Partilhar</strong> (□↑) na barra do Safari e escolhe <strong>Adicionar ao ecrã principal</strong>.';
    dom.pwaBanner.classList.remove("is-oculto");
  };

  if (detetarPlataformaIos()) {
    mostrarGuiaIos(false);
  }
}

inicializarMobile();
