// ==========================================================================
// JOGO 1 — QUEM DA FAMÍLIA? (Votação Social — Módulo Plug-in Completo)
// ==========================================================================
import { PERGUNTAS_QUEM_FAMILIA } from "./dados-perguntas.js";
import { escaparHtml, cssEscape, paraLista } from "./motor-core.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";
import { agoraServidor, registarFraseUsada } from "./motor-firebase.js";

export const JOGO_QUEM_FAMILIA = {
  id: "quem_familia",
  nome: "Quem da Família?",

  obterTotalRondas(config) {
    return config.totalRondas;
  },

  escolherPergunta(usadasSet, filtro) {
    let pool = PERGUNTAS_QUEM_FAMILIA.filter((p) => {
      if (filtro === "familia" && p.modo !== "familia") return false;
      return !usadasSet.has(p.id);
    });
    let reiniciou = false;
    if (!pool.length) {
      usadasSet.clear();
      pool = PERGUNTAS_QUEM_FAMILIA.filter((p) => filtro !== "familia" || p.modo === "familia");
      reiniciou = true;
    }
    const escolhida = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(escolhida.id);
    registarFraseUsada("quem_familia", escolhida.id, { limparAntes: reiniciou }).catch(() => {});
    return escolhida;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config }) {
    const pergunta = this.escolherPergunta(usadasSet, config.filtro);
    const eFinal = numero === totalRondas;
    const tempoVotar = config.modoFamilia ? 40 : 25;
    const segIntro = config.modoFamilia ? 9 : 7;

    return {
      estadoLocalTV: {
        pergunta,
        tempoVotar,
        eFinal
      },
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: "PERGUNTA",
        terminaEm: agoraServidor() + segIntro * 1000,
        duracaoSeg: segIntro,
        perguntaId: pergunta.id,
        dadosPublicos: {
          textoPergunta: pergunta.texto,
          revelacao: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  iniciarRondaTV(ctx) {
    const duracaoIntroMs = ctx.rondaFirebase.duracaoSeg * 1000;
    ctx.iniciarTemporizadorFase(duracaoIntroMs, () => this.avancarVotar(ctx));
  },

  async avancarVotar(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.votacaoIniciada || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.votacaoIniciada = true;
    const gen = ctx.timers.geracao;
    const seg = st.tempoVotar;
    ctx.marcarInicioFase();
    ctx.audio.tocar("clique");

    try {
      await ctx.atualizarRonda({
        fase: "VOTAR",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000,
        votos: null
      });
    } catch (e) {
      console.error("Erro ao abrir fase VOTAR (QF):", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.revelar(ctx));
  },

  async revelar(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.revelacaoIniciada || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.revelacaoIniciada = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();

    const sala = ctx.obterSala();
    const res = this.calcularResultados(sala);
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos QF:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const revBase = res.revelacao;
    const totalPassos = Math.max(1, revBase.itens.length);

    for (let passo = 1; passo <= totalPassos; passo++) {
      try {
        await ctx.atualizarRonda({
          fase: "REVELAR",
          dadosPublicos: {
            ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
            revelacao: { ...revBase, passoVisivel: passo }
          }
        });
      } catch (e) {
        console.error("Erro ao revelar passo QF:", e);
      }
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      ctx.audio.tocar(passo === totalPassos ? "verdade" : "revelar");

      if (passo === totalPassos) {
        const jogadores = ctx.obterSala()?.jogadores || {};
        if (revBase.unanimidade && revBase.vencedores[0]) {
          ctx.toze.falarEvento("qf_unanimidade", { nome: jogadores[revBase.vencedores[0]]?.nome || "" });
          ctx.fx.lancarConfetis(60);
        } else if (revBase.autoVotos.length) {
          ctx.toze.falarEvento("qf_autovoto", { nome: jogadores[revBase.autoVotos[0]]?.nome || "" });
        } else if (revBase.empate) {
          ctx.toze.falarEvento("qf_empate");
        } else if (revBase.vencedores[0]) {
          ctx.toze.falarEvento("qf_vencedor", { nome: jogadores[revBase.vencedores[0]]?.nome || "" });
        }
      }

      const ok = await ctx.esperar(passo === totalPassos ? 8000 : 2600);
      if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    }

    ctx.mostrarTabelaIntermedia();
  },

  calcularResultados(sala) {
    const jogadores = sala.jogadores || {};
    const votos = sala.ronda?.votos || {};
    const eFinal = Boolean(sala.ronda?.eFinal);
    const mult = eFinal ? 2 : 1;

    const contagem = {};
    const votantesPorAlvo = {};
    const autoVotos = [];

    for (const [uidVotante, v] of Object.entries(votos)) {
      const alvo = v.alvoUid;
      if (!alvo || !jogadores[alvo]) continue;
      contagem[alvo] = (contagem[alvo] || 0) + 1;
      if (!votantesPorAlvo[alvo]) votantesPorAlvo[alvo] = [];
      votantesPorAlvo[alvo].push(uidVotante);
      if (uidVotante === alvo) autoVotos.push(uidVotante);
    }

    const totalVotos = Object.values(contagem).reduce((a, b) => a + b, 0);
    const maxVotos = Math.max(0, ...Object.values(contagem));
    const vencedores = Object.keys(contagem).filter((uid) => contagem[uid] === maxVotos && maxVotos > 0);

    const unanimidade = totalVotos >= 2 && vencedores.length === 1 && maxVotos === totalVotos;
    const empate = vencedores.length > 1;

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};

    for (const uid of Object.keys(jogadores)) {
      pontosGanhos[uid] = 0;
      resumos[uid] = "Não votaste a tempo nesta ronda.";
      estatisticasDelta[uid] = { acertosMaioria: 0, vezesEscolhido: 0 };
    }

    for (const alvo of vencedores) {
      if (estatisticasDelta[alvo]) estatisticasDelta[alvo].vezesEscolhido += 1;
    }

    for (const [uidVotante, v] of Object.entries(votos)) {
      const alvo = v.alvoUid;
      const nomeAlvo = jogadores[alvo]?.nome || "alguém";
      if (vencedores.includes(alvo)) {
        const pts = (unanimidade ? 750 : empate ? 350 : 500) * mult;
        pontosGanhos[uidVotante] = pts;
        if (estatisticasDelta[uidVotante]) estatisticasDelta[uidVotante].acertosMaioria += 1;
        resumos[uidVotante] = unanimidade
          ? `Unanimidade em ${nomeAlvo}! +${pts} pts!`
          : empate
            ? `Empate no topo com ${nomeAlvo}! +${pts} pts!`
            : `Acertaste na maioria (${nomeAlvo})! +${pts} pts!`;
      } else {
        pontosGanhos[uidVotante] = 0;
        resumos[uidVotante] = `Votaste em ${nomeAlvo}, mas a maioria escolheu outro!`;
      }
    }

    const itens = Object.entries(contagem)
      .map(([alvoUid, n]) => ({
        alvoUid,
        nome: jogadores[alvoUid]?.nome || "?",
        avatar: jogadores[alvoUid]?.avatar || "🙂",
        cor: jogadores[alvoUid]?.cor || "#ff4d6d",
        acessorio: jogadores[alvoUid]?.acessorio || "nenhum",
        votos: n,
        vencedor: vencedores.includes(alvoUid),
        votantes: (votantesPorAlvo[alvoUid] || []).map((id) => ({
          uid: id,
          nome: jogadores[id]?.nome || "?",
          avatar: jogadores[id]?.avatar || "🙂",
          cor: jogadores[id]?.cor || "#ff4d6d",
          acessorio: jogadores[id]?.acessorio || "nenhum"
        }))
      }))
      .sort((a, b) => a.votos - b.votos);

    return {
      pontosGanhos,
      resumos,
      estatisticasDelta,
      revelacao: {
        itens,
        vencedores,
        unanimidade,
        empate,
        autoVotos,
        totalVotos
      }
    };
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const alvoFam = melhorPor("vezesEscolhido");
    const sintonia = melhorPor("acertosMaioria");
    const maisRapido = melhorPor("respostasRapidas");
    return [
      {
        titulo: "🌟 Protagonista da Família",
        avatar: alvoFam.avatar,
        nome: alvoFam.nome,
        detalhe: `Escolhido pela maioria ${statsSessao[alvoFam.uid]?.vezesEscolhido || 0} vezes`
      },
      {
        titulo: "🧠 Leitor de Mentes",
        avatar: sintonia.avatar,
        nome: sintonia.nome,
        detalhe: `Acertou na maioria ${statsSessao[sintonia.uid]?.acertosMaioria || 0} vezes`
      },
      {
        titulo: "⚡ Dedo Mais Rápido",
        avatar: maisRapido.avatar,
        nome: maisRapido.nome,
        detalhe: "Reflexos de campeão no comando"
      }
    ];
  },

  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "PERGUNTA" || ronda.fase === "VOTAR") {
      const sub = ronda.fase === "PERGUNTA"
        ? "Lê com atenção — votação começa já!"
        : "Vota no teu telemóvel no familiar que melhor encaixa!";
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <p class="texto-pergunta-tv">${escaparHtml(pub.textoPergunta || "")}</p>
        </div>
        <p class="texto-apoio">${sub}</p>
      `;
      return;
    }

    if (ronda.fase === "REVELAR" && pub.revelacao) {
      const rev = pub.revelacao;
      const itensRev = paraLista(rev.itens);
      const passo = rev.passoVisivel ?? itensRev.length;
      const visiveis = itensRev.slice(0, passo);
      const fimRevelacao = passo >= itensRev.length;

      let grelha = container.querySelector(".tv-grelha-opcoes[data-qf-rev]");
      if (!grelha) {
        container.innerHTML = `
          <div class="cartao-pergunta-tv">
            <p class="texto-pergunta-tv">${escaparHtml(pub.textoPergunta || "")}</p>
          </div>
          <div class="tv-grelha-opcoes" data-qf-rev="1"></div>
        `;
        grelha = container.querySelector(".tv-grelha-opcoes[data-qf-rev]");
      }

      if (!visiveis.length) {
        grelha.innerHTML = `<p class="texto-apoio">Ninguém votou a tempo nesta ronda!</p>`;
        return;
      }

      visiveis.forEach((item) => {
        let card = grelha.querySelector(`[data-rev-uid="${cssEscape(item.alvoUid)}"]`);
        if (!card) {
          card = document.createElement("article");
          card.className = "cartao-opcao-tv is-novo-reveal";
          card.dataset.revUid = item.alvoUid;
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">${avatar3dMiniHtml(item, "avatar-3d-med")} ${escaparHtml(item.nome)}</span>
              <span class="opcao-tv-votos-num mono-tabular">${item.votos} ${item.votos === 1 ? "voto" : "votos"}</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${paraLista(item.votantes).map((v) => `<span class="etiqueta-votante">${avatar3dMiniHtml(v, "avatar-3d-pill")} ${escaparHtml(v.nome)}</span>`).join("")}
            </div>
          `;
          grelha.appendChild(card);
          hidratarAvatares3D(card);
        }
        card.classList.toggle("is-vencedor", Boolean(item.vencedor && fimRevelacao));
      });
    }
  },

  renderMobile(container, { sala, meuUid, aoEnviarVoto }) {
    const ronda = sala.ronda;
    if (!ronda || ronda.fase !== "VOTAR") return;

    const jaVotou = Boolean(ronda.votos && typeof ronda.votos[meuUid]?.alvoUid === "string");
    if (jaVotou) {
      container.innerHTML = `
        <div class="cartao m-cartao-espera">
          <h3 class="m-titulo-centro">Voto enviado</h3>
          <p class="m-subtitulo-centro">Olha para a TV enquanto os restantes votam.</p>
        </div>
      `;
      return;
    }

    const jogadores = Object.values(sala.jogadores || {}).sort((a, b) => (a.entrouEm || 0) - (b.entrouEm || 0));
    let selecionadoUid = null;
    let enviando = false;

    container.innerHTML = `
      <div class="m-pergunta-box">${escaparHtml(ronda.dadosPublicos?.textoPergunta || "")}</div>
      <div class="m-grelha-voto-jogadores" id="qf-grelha-voto">
        ${jogadores.map((j) => `
          <button type="button" class="btn-voto-jogador" data-uid="${escaparHtml(j.uid)}">
            <span class="btn-voto-jogador-avatar">${avatar3dMiniHtml(j, "avatar-3d-voto")}</span>
            <span class="btn-voto-jogador-nome">${escaparHtml(j.nome)}${j.uid === meuUid ? " (Tu)" : ""}</span>
          </button>
        `).join("")}
      </div>
      <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-qf-confirmar" disabled>Confirmar voto</button>
    `;
    hidratarAvatares3D(container);

    const botoes = container.querySelectorAll(".btn-voto-jogador");
    const btnConfirmar = container.querySelector("#btn-qf-confirmar");

    botoes.forEach((btn) => {
      btn.addEventListener("click", () => {
        botoes.forEach((b) => b.classList.remove("is-selecionado"));
        btn.classList.add("is-selecionado");
        selecionadoUid = btn.dataset.uid;
        btnConfirmar.disabled = false;
      });
    });

    btnConfirmar.addEventListener("click", async () => {
      if (!selecionadoUid || enviando) return;
      enviando = true;
      btnConfirmar.disabled = true;
      btnConfirmar.textContent = "A enviar...";
      try {
        await aoEnviarVoto({ alvoUid: selecionadoUid });
      } catch (e) {
        console.warn("Erro ao enviar voto QF:", e);
        enviando = false;
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = "Confirmar voto";
      }
    });
  }
};
