// ==========================================================================
// JOGO 1 — QUEM DA FAMÍLIA? (Votação Social — Módulo Plug-in Padrão)
// ==========================================================================
import { PERGUNTAS_QUEM_FAMILIA } from "./dados-perguntas.js";
import { escaparHtml } from "./motor-core.js";

export const JOGO_QUEM_FAMILIA = {
  id: "quem_familia",
  nome: "Quem da Família?",

  // Escolhe pergunta sem repetir na sessão
  escolherPergunta(usadasSet, filtro) {
    let pool = PERGUNTAS_QUEM_FAMILIA.filter((p) => {
      if (filtro === "familia" && p.modo !== "familia") return false;
      return !usadasSet.has(p.id);
    });
    if (!pool.length) {
      pool = PERGUNTAS_QUEM_FAMILIA.filter((p) => filtro !== "familia" || p.modo === "familia");
    }
    const escolhida = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(escolhida.id);
    return escolhida;
  },

  // Cria o estado inicial da ronda
  prepararRonda({ numero, totalRondas, usadasSet, config }) {
    const pergunta = this.escolherPergunta(usadasSet, config.filtro);
    const eFinal = numero === totalRondas;
    const tempoVotar = config.modoFamilia ? 40 : 25;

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
        terminaEm: Date.now() + 4000,
        duracaoSeg: 4,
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

  // Calcula os pontos e gera estrutura de revelação com suspense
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

    // Lista ordenada do menos votado para o mais votado (para suspense)
    const itens = Object.entries(contagem)
      .map(([alvoUid, n]) => ({
        alvoUid,
        nome: jogadores[alvoUid]?.nome || "?",
        avatar: jogadores[alvoUid]?.avatar || "🙂",
        votos: n,
        vencedor: vencedores.includes(alvoUid),
        votantes: (votantesPorAlvo[alvoUid] || []).map((id) => ({
          uid: id,
          nome: jogadores[id]?.nome || "?",
          avatar: jogadores[id]?.avatar || "🙂"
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

  // Renderização na TV conforme a fase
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
      const passo = rev.passoVisivel ?? rev.itens.length;
      const visiveis = rev.itens.slice(0, passo);
      const fimRevelacao = passo >= rev.itens.length;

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

      // Atualização incremental: cartões já revelados ficam fixos (sem piscar)
      visiveis.forEach((item) => {
        let card = grelha.querySelector(`[data-rev-uid="${item.alvoUid}"]`);
        if (!card) {
          card = document.createElement("article");
          card.className = "cartao-opcao-tv is-novo-reveal";
          card.dataset.revUid = item.alvoUid;
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">${item.avatar} ${escaparHtml(item.nome)}</span>
              <span class="opcao-tv-votos-num mono-tabular">${item.votos} ${item.votos === 1 ? "voto" : "votos"}</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${item.votantes.map((v) => `<span class="etiqueta-votante">${v.avatar} ${escaparHtml(v.nome)}</span>`).join("")}
            </div>
          `;
          grelha.appendChild(card);
        }
        card.classList.toggle("is-vencedor", Boolean(item.vencedor && fimRevelacao));
      });
    }
  },

  // Renderização no Comando Mobile
  renderMobile(container, { sala, meuUid, aoEnviarVoto }) {
    const ronda = sala.ronda;
    if (!ronda || ronda.fase !== "VOTAR") return;

    const jaVotou = Boolean(ronda.votos && ronda.votos[meuUid]);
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
            <span class="btn-voto-jogador-avatar">${j.avatar}</span>
            <span class="btn-voto-jogador-nome">${escaparHtml(j.nome)}${j.uid === meuUid ? " (Tu)" : ""}</span>
          </button>
        `).join("")}
      </div>
      <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-qf-confirmar" disabled>Confirmar voto</button>
    `;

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
      } catch {
        enviando = false;
        btnConfirmar.disabled = false;
        btnConfirmar.textContent = "Confirmar voto";
      }
    });
  }
};
