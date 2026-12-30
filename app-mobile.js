// ==========================================================================
// APP MOBILE — COMANDO DO JOGADOR (jogar.html)
// ==========================================================================
import {
  iniciarConexao,
  obterMeuUid,
  salaExiste,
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
  limparSessao
} from "./motor-firebase.js";

import {
  AVATARES,
  CORES_JOGADOR,
  REACOES_EMOJIS,
  escaparHtml
} from "./motor-core.js";

import { JOGO_QUEM_FAMILIA } from "./jogo-quem-familia.js";
import { JOGO_MENTIRA_PEGADA } from "./jogo-mentira-pegada.js";

const MODULOS_JOGO = {
  quem_familia: JOGO_QUEM_FAMILIA,
  mentira_pegada: JOGO_MENTIRA_PEGADA
};

const dom = {
  bannerRede: document.getElementById("mobile-banner-rede"),
  bannerTexto: document.getElementById("mobile-banner-texto"),
  headerAvatar: document.getElementById("mobile-header-avatar"),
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
  grelhaAvatares: document.getElementById("m-grelha-avatares"),
  grelhaCores: document.getElementById("m-grelha-cores"),
  erroEntrar: document.getElementById("m-erro-entrar"),
  btnEntrar: document.getElementById("btn-m-entrar"),

  lobbyAvatar: document.getElementById("m-lobby-avatar"),
  lobbyNome: document.getElementById("m-lobby-nome"),
  lobbyStatus: document.getElementById("m-lobby-status"),
  painelVip: document.getElementById("m-painel-vip"),
  vipJogadores: document.getElementById("m-vip-jogadores"),
  vipJogo: document.getElementById("m-vip-jogo"),
  btnVipModoFamilia: document.getElementById("btn-vip-modo-familia"),
  btnVipRondas: document.getElementById("btn-vip-rondas"),
  btnVipComecar: document.getElementById("btn-vip-comecar"),
  esperaNaoVip: document.getElementById("m-espera-nao-vip"),
  textoEsperaVip: document.getElementById("m-texto-espera-vip"),
  btnSair: document.getElementById("btn-m-sair"),

  esperaIcone: document.getElementById("m-espera-icone"),
  esperaTitulo: document.getElementById("m-espera-titulo"),
  esperaDesc: document.getElementById("m-espera-desc"),
  esperaResumo: document.getElementById("m-espera-resumo"),
  vipAtalhos: document.getElementById("m-vip-atalhos"),
  btnVipSaltar: document.getElementById("btn-m-vip-saltar"),
  btnVipPausa: document.getElementById("btn-m-vip-pausa"),

  rondaEtiqueta: document.getElementById("m-ronda-etiqueta"),
  timerNumero: document.getElementById("m-timer-numero"),
  palcoInput: document.getElementById("m-palco-input"),

  podioIcone: document.getElementById("m-podio-icone"),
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
  meuNome: "",
  unsubSala: null,
  sala: null,
  ultimoRenderJogoChave: "",
  ultimaReacaoTs: 0,
  timerInterval: null
};

async function inicializarMobile() {
  montarSeletoresAvatarCor();
  montarBarrasReacoes();
  ligarEventosMobile();

  await iniciarConexao();

  escutarConectividade((online) => {
    dom.bannerRede.classList.toggle("is-visivel", !online);
    dom.bannerTexto.textContent = online ? "Ligado!" : "Sem rede — a tentar reconectar automaticamente...";
  });

  // Auto-preencher código a partir do QR (?sala=XXXX)
  const params = new URLSearchParams(window.location.search);
  const salaUrl = (params.get("sala") || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
  if (salaUrl) {
    dom.inpCodigo.value = salaUrl;
    verificarSessaoGuardada(salaUrl);
  }
}

function mostrarTelaMobile(nome) {
  document.body.dataset.estado = nome;
  document.querySelectorAll(".app-mobile .tela").forEach((el) => {
    el.classList.toggle("is-active", el.dataset.tela === nome);
  });
}

function montarSeletoresAvatarCor() {
  dom.grelhaAvatares.innerHTML = AVATARES.map((av, idx) => `
    <button type="button" class="btn-avatar-opt ${idx === 0 ? "is-selecionado" : ""}" data-avatar="${av}" aria-label="Avatar ${av}">${av}</button>
  `).join("");

  dom.grelhaAvatares.querySelectorAll(".btn-avatar-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      dom.grelhaAvatares.querySelectorAll(".btn-avatar-opt").forEach((b) => b.classList.remove("is-selecionado"));
      btn.classList.add("is-selecionado");
      estadoM.avatar = btn.dataset.avatar;
    });
  });

  dom.grelhaCores.innerHTML = CORES_JOGADOR.map((cor, idx) => `
    <button type="button" class="btn-cor-opt ${idx === 0 ? "is-selecionado" : ""}" data-cor="${cor}" style="background:${cor}" aria-label="Cor ${idx + 1}"></button>
  `).join("");

  dom.grelhaCores.querySelectorAll(".btn-cor-opt").forEach((btn) => {
    btn.addEventListener("click", () => {
      dom.grelhaCores.querySelectorAll(".btn-cor-opt").forEach((b) => b.classList.remove("is-selecionado"));
      btn.classList.add("is-selecionado");
      estadoM.cor = btn.dataset.cor;
    });
  });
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
        btn.style.opacity = "0.5";
        setTimeout(() => { btn.style.opacity = ""; }, 1500);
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
  dom.inpCodigo.addEventListener("input", () => {
    dom.inpCodigo.value = dom.inpCodigo.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (dom.inpCodigo.value.length === 4) verificarSessaoGuardada(dom.inpCodigo.value);
    else dom.caixaReconectar.classList.add("is-oculto");
  });

  dom.btnReconectar.addEventListener("click", async () => {
    const cod = dom.inpCodigo.value.trim().toUpperCase();
    const sessao = obterSessaoGuardada(cod);
    if (!sessao) return;
    await executarEntrada(cod, sessao.nome, sessao.avatar, sessao.cor);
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
    await executarEntrada(cod, nome, estadoM.avatar, estadoM.cor);
  });

  // Controlos VIP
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

  dom.btnSair.addEventListener("click", async () => {
    if (estadoM.unsubSala) estadoM.unsubSala();
    if (estadoM.codigoSala) {
      await marcarDesconectado(estadoM.codigoSala, true);
      limparSessao(estadoM.codigoSala);
    }
    estadoM.codigoSala = "";
    estadoM.sala = null;
    dom.headerSala.textContent = "Sem sala";
    dom.badgeVip.classList.add("is-oculto");
    dom.headerPontos.classList.add("is-oculto");
    mostrarTelaMobile("ENTRAR");
  });
}

async function executarEntrada(codigo, nome, avatar, cor) {
  dom.btnEntrar.disabled = true;
  dom.erroEntrar.textContent = "";

  try {
    const existe = await salaExiste(codigo);
    if (!existe) {
      dom.erroEntrar.textContent = `Não encontrámos a sala "${codigo}". Confirma o código na TV.`;
      dom.btnEntrar.disabled = false;
      return;
    }

    await entrarNaSala(codigo, { nome, avatar, cor });
    guardarSessao(codigo, { nome, avatar, cor });

    estadoM.codigoSala = codigo;
    estadoM.meuNome = nome;
    estadoM.avatar = avatar;
    estadoM.cor = cor;
    estadoM.ultimoRenderJogoChave = "";

    dom.headerAvatar.textContent = avatar;
    dom.headerNome.textContent = nome;
    dom.headerSala.textContent = `SALA ${codigo}`;
    dom.headerPontos.classList.remove("is-oculto");
    dom.lobbyAvatar.textContent = avatar;
    dom.lobbyNome.textContent = nome;

    if (estadoM.unsubSala) estadoM.unsubSala();
    estadoM.unsubSala = escutarSala(codigo, aoAtualizarSalaMobile);
  } catch (err) {
    console.error(err);
    dom.erroEntrar.textContent = "Não foi possível entrar na sala. Tenta outra vez.";
  } finally {
    dom.btnEntrar.disabled = false;
  }
}

function aoAtualizarSalaMobile(sala) {
  if (!sala) {
    // Sala foi encerrada pela TV
    clearInterval(estadoM.timerInterval);
    mostrarTelaMobile("ENTRAR");
    dom.erroEntrar.textContent = "A sala foi encerrada na TV.";
    return;
  }

  estadoM.sala = sala;
  const meta = sala.meta || {};
  const meuUid = obterMeuUid();
  const jogadores = sala.jogadores || {};
  const eu = jogadores[meuUid];

  // Aplicar o mesmo tema da TV no telemóvel
  if (meta.config?.tema) {
    document.documentElement.dataset.tema = meta.config.tema;
  }

  if (!eu) {
    // Removido na pausa pela TV
    mostrarTelaMobile("ENTRAR");
    dom.erroEntrar.textContent = "Foste removido da sala pelo anfitrião.";
    return;
  }

  const souVip = meta.vipUid === meuUid;
  dom.badgeVip.classList.toggle("is-oculto", !souVip);
  dom.headerPontos.textContent = `${eu.pontos || 0} pts`;

  // Jogo pausado?
  if (meta.pausado) {
    mostrarTelaMobile("ESPERA");
    dom.esperaIcone.textContent = "⏸️";
    dom.esperaTitulo.textContent = "Jogo em Pausa";
    dom.esperaDesc.textContent = "A aguardar que a partida continue na TV.";
    dom.esperaResumo.classList.add("is-oculto");
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.add("is-oculto");
    dom.btnVipPausa.textContent = "Continuar Jogo";
    return;
  }

  // Encaminhamento por estado da sala
  if (meta.estado === "MENU" || meta.estado === "LOBBY") {
    atualizarLobbyMobile(sala, souVip);
    mostrarTelaMobile("LOBBY");
    return;
  }

  if (meta.estado === "REGRAS") {
    mostrarTelaMobile("ESPERA");
    dom.esperaIcone.textContent = "📺";
    dom.esperaTitulo.textContent = "Olha para a TV!";
    dom.esperaDesc.textContent = "O Tó-Zé está a explicar as regras do jogo.";
    dom.esperaResumo.classList.add("is-oculto");
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.remove("is-oculto");
    dom.btnVipPausa.textContent = "Pausar Jogo";
    return;
  }

  if (meta.estado === "RONDA" && sala.ronda) {
    const fase = sala.ronda.fase;
    const faseAtivaInput = fase === "MENTIR" || fase === "VOTAR";

    if (!faseAtivaInput) {
      mostrarTelaMobile("ESPERA");
      dom.esperaIcone.textContent = fase === "REVELAR" ? "🎭" : "👀";
      dom.esperaTitulo.textContent = fase === "REVELAR" ? "Hora da Revelação!" : "Lê a pergunta na TV!";
      dom.esperaDesc.textContent = fase === "REVELAR"
        ? "Olha para a televisão para ver quem caiu nas mentiras!"
        : "Prepara o dedo — a tua vez começa já.";
      dom.esperaResumo.classList.add("is-oculto");
      dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
      dom.btnVipSaltar.classList.add("is-oculto");
      dom.btnVipPausa.textContent = "Pausar Jogo";
      return;
    }

    // Fase de input ativo (MENTIR ou VOTAR)
    mostrarTelaMobile("JOGO");
    dom.rondaEtiqueta.textContent = `RONDA ${sala.ronda.numero} DE ${sala.ronda.totalRondas}`;
    atualizarTimerMobile(sala.ronda.terminaEm);

    const jaSubmeteu = fase === "MENTIR"
      ? Boolean(sala.ronda.respostas?.[meuUid])
      : Boolean(sala.ronda.votos?.[meuUid]);

    // Chave de estabilidade: evita apagar o que o jogador está a escrever quando outros respondem!
    const chaveRender = `${meta.jogoAtivo}|${sala.ronda.numero}|${fase}|${jaSubmeteu}`;
    if (chaveRender !== estadoM.ultimoRenderJogoChave) {
      estadoM.ultimoRenderJogoChave = chaveRender;
      const modulo = MODULOS_JOGO[meta.jogoAtivo];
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
    mostrarTelaMobile("ESPERA");
    dom.esperaIcone.textContent = eu.ultimoDelta > 0 ? "🎉" : "📊";
    dom.esperaTitulo.textContent = eu.ultimoDelta > 0 ? `+${eu.ultimoDelta} pontos!` : "Classificação na TV";
    dom.esperaDesc.textContent = eu.resumoRonda || "Prepara-te para a próxima ronda!";
    dom.esperaResumo.classList.add("is-oculto");
    dom.vipAtalhos.classList.toggle("is-oculto", !souVip);
    dom.btnVipSaltar.classList.add("is-oculto");
    dom.btnVipPausa.textContent = "Pausar Jogo";
    return;
  }

  if (meta.estado === "PODIO") {
    const ordenados = Object.values(jogadores).sort((a, b) => (b.pontos || 0) - (a.pontos || 0));
    const pos = ordenados.findIndex((j) => j.uid === meuUid) + 1;
    dom.podioIcone.textContent = pos === 1 ? "🏆" : pos === 2 ? "🥈" : pos === 3 ? "🥉" : "🎉";
    dom.podioPosicao.textContent = pos === 1 ? "Foste o Grande Campeão!" : `Terminaste em ${pos}.º lugar!`;
    dom.podioPontos.textContent = `${eu.pontos || 0} pontos acumulados`;
    dom.vipPodioAcoes.classList.toggle("is-oculto", !souVip);
    mostrarTelaMobile("PODIO");
  }
}

function atualizarLobbyMobile(sala, souVip) {
  const meta = sala.meta || {};
  const cfg = meta.config || {};
  const lista = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);
  const min = cfg.modoTeste2 ? 2 : 3;

  dom.painelVip.classList.toggle("is-oculto", !souVip);
  dom.esperaNaoVip.classList.toggle("is-oculto", souVip);

  if (souVip) {
    dom.vipJogadores.textContent = `${lista.length} ${lista.length === 1 ? "jogador" : "jogadores"} na sala`;
    dom.vipJogo.value = meta.jogoAtivo || "quem_familia";
    dom.btnVipModoFamilia.textContent = cfg.modoFamilia ? "Tempo: +50%" : "Tempo: Normal";
    dom.btnVipRondas.textContent = `${cfg.totalRondas || 6} Rondas`;
    dom.btnVipComecar.disabled = lista.length < min;
    dom.btnVipComecar.textContent = lista.length < min
      ? `Faltam ${min - lista.length} jogadores`
      : "Começar Jogo";
  } else {
    const vipNome = sala.jogadores?.[meta.vipUid]?.nome || "VIP";
    dom.textoEsperaVip.textContent = `A aguardar que ${vipNome} (VIP) comece a partida na TV...`;
  }
}

function atualizarTimerMobile(terminaEm) {
  clearInterval(estadoM.timerInterval);
  const atualizar = () => {
    if (!terminaEm) {
      dom.timerNumero.textContent = "--s";
      return;
    }
    const seg = Math.max(0, Math.ceil((terminaEm - Date.now()) / 1000));
    dom.timerNumero.textContent = `${seg}s`;
  };
  atualizar();
  estadoM.timerInterval = setInterval(atualizar, 250);
}

inicializarMobile();
