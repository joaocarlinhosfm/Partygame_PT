// ==========================================================================
// JOGO 2 — MENTIRA PEGADA (Bluff & Verdade — Módulo Plug-in Completo)
// ==========================================================================
import { FACTOS_MENTIRA_PEGADA } from "./dados-perguntas.js";
import {
  normalizarTexto,
  limparExibicaoMentira,
  hashCurto,
  embaralhar,
  escaparHtml,
  cssEscape,
  paraLista
} from "./motor-core.js";
import { agoraServidor, registarFraseUsada } from "./motor-firebase.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";

export const JOGO_MENTIRA_PEGADA = {
  id: "mentira_pegada",
  nome: "Mentira Pegada",

  obterTotalRondas(config) {
    return config.totalRondas;
  },

  escolherFacto(usadasSet, filtro) {
    let pool = FACTOS_MENTIRA_PEGADA.filter((f) => {
      if (filtro === "familia" && f.modo !== "familia") return false;
      return !usadasSet.has(f.id);
    });
    let reiniciou = false;
    if (!pool.length) {
      usadasSet.clear();
      pool = FACTOS_MENTIRA_PEGADA.filter((f) => filtro !== "familia" || f.modo === "familia");
      reiniciou = true;
    }
    const escolhido = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(escolhido.id);
    registarFraseUsada("mentira_pegada", escolhido.id, { limparAntes: reiniciou }).catch(() => {});
    return escolhido;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config }) {
    const facto = this.escolherFacto(usadasSet, config.filtro);
    const eFinal = numero === totalRondas;
    const tempoMentir = config.modoFamilia ? 75 : 50;
    const tempoVotar = config.modoFamilia ? 45 : 30;
    const segIntro = config.modoFamilia ? 10 : 8;

    const textosVerdade = [facto.verdade, ...(facto.sinonimos || [])];
    const hashesVerdade = textosVerdade.map((t) => hashCurto(normalizarTexto(t)));

    return {
      estadoLocalTV: {
        facto,
        tempoMentir,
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
        perguntaId: facto.id,
        dadosPublicos: {
          frase: facto.frase,
          hashesVerdade,
          mentirasReserva: facto.mentirasReserva || [],
          opcoesVotacao: [],
          revelacao: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  iniciarRondaTV(ctx) {
    const duracaoIntroMs = ctx.rondaFirebase.duracaoSeg * 1000;
    ctx.iniciarTemporizadorFase(duracaoIntroMs, () => this.avancarMentir(ctx));
  },

  async avancarMentir(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.mentirIniciado || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.mentirIniciado = true;
    const gen = ctx.timers.geracao;
    const seg = st.tempoMentir;
    ctx.marcarInicioFase();
    ctx.audio.tocar("clique");

    try {
      await ctx.atualizarRonda({
        fase: "MENTIR",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000
      });
    } catch (e) {
      console.error("Erro ao abrir fase MENTIR:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.avancarVotar(ctx));
  },

  async avancarVotar(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.votacaoIniciada || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.votacaoIniciada = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    const opcoesPublicas = this.construirOpcoesVotacao(sala, st);
    const seg = st.tempoVotar;
    ctx.marcarInicioFase();
    ctx.audio.tocar("revelar");

    try {
      await ctx.atualizarRonda({
        fase: "VOTAR",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000,
        votos: null,
        dadosPublicos: {
          ...(sala?.ronda?.dadosPublicos || {}),
          opcoesVotacao: opcoesPublicas
        }
      });
    } catch (e) {
      console.error("Erro ao abrir fase VOTAR (MP):", e);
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
    const res = this.calcularResultados(sala, st);
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos MP:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const revBase = res.revelacao;
    const totalPassos = Math.max(1, revBase.passos.length);

    for (let passo = 1; passo <= totalPassos; passo++) {
      const passoAtualObj = revBase.passos[passo - 1];
      try {
        await ctx.atualizarRonda({
          fase: "REVELAR",
          dadosPublicos: {
            ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
            revelacao: { ...revBase, passoVisivel: passo }
          }
        });
      } catch (e) {
        console.error("Erro ao revelar passo MP:", e);
      }
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

      if (passoAtualObj?.tipo === "mentira") {
        ctx.audio.tocar("mentira");
        const vit = passoAtualObj.enganados[0]?.nome || "Alguém";
        const aut = passoAtualObj.autoresNomes[0] || "a casa";
        ctx.toze.falarEvento("mp_enganou", { nomeA: vit, nomeB: aut });
      } else {
        ctx.audio.tocar("verdade");
        if (revBase.ninguemAcertou) {
          ctx.toze.falarEvento("mp_ninguem_acertou");
        } else {
          ctx.toze.falarEvento("mp_verdade");
          ctx.fx.lancarConfetis(55);
        }
      }

      const ok = await ctx.esperar(passo === totalPassos ? 4600 : 3200);
      if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    }

    ctx.mostrarTabelaIntermedia();
  },

  construirOpcoesVotacao(sala, estadoLocalTV) {
    const facto = estadoLocalTV.facto;
    const respostas = sala.ronda?.respostas || {};
    const porNorm = new Map();

    for (const [uid, resp] of Object.entries(respostas)) {
      const exib = limparExibicaoMentira(resp.texto);
      const norm = normalizarTexto(exib);
      if (!norm) continue;
      if (porNorm.has(norm)) {
        porNorm.get(norm).autores.push(uid);
      } else {
        porNorm.set(norm, {
          textoExibicao: exib,
          norm,
          autores: [uid],
          eVerdade: false,
          eReservaAuto: Boolean(resp.usouAjuda)
        });
      }
    }

    const reservas = embaralhar(facto.mentirasReserva || ["UM SEGREDO ANTIGO", "UMA TRADIÇÃO LOCAL"]);
    for (const res of reservas) {
      if (porNorm.size >= 2) break;
      const exib = limparExibicaoMentira(res);
      const norm = normalizarTexto(exib);
      if (!porNorm.has(norm)) {
        porNorm.set(norm, {
          textoExibicao: exib,
          norm,
          autores: [],
          eVerdade: false,
          eCasa: true
        });
      }
    }

    const verdadeObj = {
      textoExibicao: limparExibicaoMentira(facto.verdade),
      norm: normalizarTexto(facto.verdade),
      autores: [],
      eVerdade: true
    };

    const listaCompleta = embaralhar([...porNorm.values(), verdadeObj]).map((item, idx) => ({
      id: `op_${idx + 1}`,
      ...item
    }));

    estadoLocalTV.opcoesCompletas = listaCompleta;

    return listaCompleta.map((op) => ({
      id: op.id,
      texto: op.textoExibicao,
      autoresBloqueados: op.autores
    }));
  },

  calcularResultados(sala, estadoLocalTV) {
    const jogadores = sala.jogadores || {};
    const votos = sala.ronda?.votos || {};
    const opcoes = estadoLocalTV.opcoesCompletas || [];
    const facto = estadoLocalTV.facto;
    const eFinal = Boolean(sala.ronda?.eFinal);
    const mult = eFinal ? 2 : 1;

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};

    for (const uid of Object.keys(jogadores)) {
      pontosGanhos[uid] = 0;
      resumos[uid] = "";
      estatisticasDelta[uid] = { mentirasEnganadas: 0, verdadesAcertadas: 0 };
    }

    const votosPorOpcao = {};
    for (const [uidVotante, v] of Object.entries(votos)) {
      if (!v.opcaoId) continue;
      if (!votosPorOpcao[v.opcaoId]) votosPorOpcao[v.opcaoId] = [];
      votosPorOpcao[v.opcaoId].push(uidVotante);
    }

    const opcaoVerdade = opcoes.find((o) => o.eVerdade);
    const acertaramVerdade = opcaoVerdade ? (votosPorOpcao[opcaoVerdade.id] || []) : [];
    const ninguemAcertou = Object.keys(votos).length > 0 && acertaramVerdade.length === 0;

    for (const uid of acertaramVerdade) {
      const pts = 1000 * mult;
      pontosGanhos[uid] = (pontosGanhos[uid] || 0) + pts;
      if (estatisticasDelta[uid]) estatisticasDelta[uid].verdadesAcertadas += 1;
      resumos[uid] = `Descobriste a verdade! +${pts} pts`;
    }

    const passosRevelacao = [];
    for (const op of opcoes) {
      if (op.eVerdade) continue;
      const enganados = votosPorOpcao[op.id] || [];
      if (!enganados.length) continue;

      const ptsPorVoto = (op.eReservaAuto ? 250 : 500) * mult;
      const bonusTotal = ninguemAcertou ? 300 * mult : 0;

      for (const autorUid of op.autores) {
        const ganho = enganados.length * ptsPorVoto + bonusTotal;
        pontosGanhos[autorUid] = (pontosGanhos[autorUid] || 0) + ganho;
        if (estatisticasDelta[autorUid]) {
          estatisticasDelta[autorUid].mentirasEnganadas += enganados.length;
        }
        const extra = `Enganaste ${enganados.length} ${enganados.length === 1 ? "familiar" : "familiares"} (+${ganho} pts)`;
        resumos[autorUid] = resumos[autorUid] ? `${resumos[autorUid]}. ${extra}` : extra;
      }

      passosRevelacao.push({
        tipo: "mentira",
        texto: op.textoExibicao,
        autoresNomes: op.autores.length
          ? op.autores.map((u) => jogadores[u]?.nome || "?")
          : ["Mentira da Casa"],
        enganados: enganados.map((u) => ({
          uid: u,
          nome: jogadores[u]?.nome || "?",
          avatar: jogadores[u]?.avatar || "🙂",
          cor: jogadores[u]?.cor || "#ff4d6d",
          acessorio: jogadores[u]?.acessorio || "nenhum"
        }))
      });
    }

    if (opcaoVerdade) {
      passosRevelacao.push({
        tipo: "verdade",
        texto: opcaoVerdade.textoExibicao,
        explicacao: facto.explicacao || "",
        acertaram: acertaramVerdade.map((u) => ({
          uid: u,
          nome: jogadores[u]?.nome || "?",
          avatar: jogadores[u]?.avatar || "🙂",
          cor: jogadores[u]?.cor || "#ff4d6d",
          acessorio: jogadores[u]?.acessorio || "nenhum"
        }))
      });
    }

    for (const uid of Object.keys(jogadores)) {
      if (!resumos[uid]) {
        resumos[uid] = votos[uid]
          ? "Caíste numa mentira desta vez!"
          : "Não votaste a tempo nesta ronda.";
      }
    }

    return {
      pontosGanhos,
      resumos,
      estatisticasDelta,
      revelacao: {
        passos: passosRevelacao,
        ninguemAcertou,
        verdadeTexto: facto.verdade,
        explicacao: facto.explicacao || ""
      }
    };
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const mentiroso = melhorPor("mentirasEnganadas");
    const detetive = melhorPor("verdadesAcertadas");
    const maisRapido = melhorPor("respostasRapidas");
    return [
      {
        titulo: "🤥 Mais Mentiroso",
        avatar: mentiroso.avatar,
        nome: mentiroso.nome,
        detalhe: `Enganou ${statsSessao[mentiroso.uid]?.mentirasEnganadas || 0} familiares`
      },
      {
        titulo: "🔍 Radar da Verdade",
        avatar: detetive.avatar,
        nome: detetive.nome,
        detalhe: `Descobriu ${statsSessao[detetive.uid]?.verdadesAcertadas || 0} verdades`
      },
      {
        titulo: "⚡ Dedo Mais Rápido",
        avatar: maisRapido.avatar,
        nome: maisRapido.nome,
        detalhe: "Sempre o primeiro a carregar no botão"
      }
    ];
  },

  formatarFraseComLacuna(frase, preenchimento = "_____") {
    const seguro = escaparHtml(frase || "");
    return seguro.replace(/_{3,}/g, `<span class="lacuna-destaque">${escaparHtml(preenchimento)}</span>`);
  },

  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "PERGUNTA" || ronda.fase === "MENTIR") {
      const sub = ronda.fase === "PERGUNTA"
        ? "Prepara uma mentira bem convincente..."
        : "Escreve a tua mentira no telemóvel antes que o tempo acabe!";
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <p class="texto-pergunta-tv">${this.formatarFraseComLacuna(pub.frase)}</p>
        </div>
        <p class="texto-apoio">${sub}</p>
      `;
      return;
    }

    if (ronda.fase === "VOTAR") {
      const opcoes = paraLista(pub.opcoesVotacao);
      container.innerHTML = `
        <div class="cartao-pergunta-tv">
          <p class="texto-pergunta-tv">${this.formatarFraseComLacuna(pub.frase)}</p>
        </div>
        <div class="tv-grelha-opcoes">
          ${opcoes.map((op, idx) => `
            <div class="cartao-opcao-tv stagger-item" style="--i:${idx}">
              <span class="opcao-tv-titulo">${escaparHtml(op.texto)}</span>
            </div>
          `).join("")}
        </div>
      `;
      return;
    }

    if (ronda.fase === "REVELAR" && pub.revelacao) {
      const rev = pub.revelacao;
      const passosRev = paraLista(rev.passos);
      const passoAtual = Math.min(rev.passoVisivel ?? passosRev.length, passosRev.length);
      const visiveis = passosRev.slice(0, passoAtual);
      const mostrouVerdade = visiveis.some((p) => p.tipo === "verdade");

      let grelha = container.querySelector(".tv-grelha-opcoes[data-mp-rev]");
      if (!grelha) {
        container.innerHTML = `
          <div class="cartao-pergunta-tv" data-mp-cab="1">
            <p class="texto-pergunta-tv" id="mp-frase-rev">${this.formatarFraseComLacuna(pub.frase, "_____")}</p>
            <p class="texto-apoio explicacao-verdade is-oculto" id="mp-expl-rev"></p>
          </div>
          <div class="tv-grelha-opcoes" data-mp-rev="1"></div>
        `;
        grelha = container.querySelector(".tv-grelha-opcoes[data-mp-rev]");
      }

      if (mostrouVerdade) {
        const fraseEl = container.querySelector("#mp-frase-rev");
        if (fraseEl && !fraseEl.dataset.preenchida) {
          fraseEl.innerHTML = this.formatarFraseComLacuna(pub.frase, rev.verdadeTexto);
          fraseEl.dataset.preenchida = "1";
        }
        const explEl = container.querySelector("#mp-expl-rev");
        if (explEl && rev.explicacao) {
          explEl.textContent = rev.explicacao;
          explEl.classList.remove("is-oculto");
        }
      }

      visiveis.forEach((p, idx) => {
        if (grelha.querySelector(`[data-mp-idx="${cssEscape(idx)}"]`)) return;
        const card = document.createElement("article");
        card.dataset.mpIdx = String(idx);
        if (p.tipo === "verdade") {
          card.className = "cartao-opcao-tv is-verdade is-novo-reveal";
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">✅ ${escaparHtml(p.texto)}</span>
              <span class="meta-etiqueta">Verdade</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${paraLista(p.acertaram).length
                ? paraLista(p.acertaram).map((j) => `<span class="etiqueta-votante">${avatar3dMiniHtml(j, "avatar-3d-pill")} ${escaparHtml(j.nome)}</span>`).join("")
                : `<span class="etiqueta-votante">Ninguém acertou!</span>`}
            </div>
          `;
        } else {
          card.className = "cartao-opcao-tv is-mentira-revelada is-novo-reveal";
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">🤥 ${escaparHtml(p.texto)}</span>
              <span class="meta-etiqueta">Mentira de ${escaparHtml(paraLista(p.autoresNomes).join(" e "))}</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${paraLista(p.enganados).map((j) => `<span class="etiqueta-votante">Caiu: ${avatar3dMiniHtml(j, "avatar-3d-pill")} ${escaparHtml(j.nome)}</span>`).join("")}
            </div>
          `;
        }
        grelha.appendChild(card);
        hidratarAvatares3D(card);
      });
    }
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta, aoEnviarVoto }) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "MENTIR") {
      const jaEnviou = Boolean(ronda.respostas && typeof ronda.respostas[meuUid]?.texto === "string");
      if (jaEnviou) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Mentira enviada</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto os outros terminam.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="m-pergunta-box">${this.formatarFraseComLacuna(pub.frase)}</div>
        <div class="campo-grupo">
          <label class="campo-rotulo" for="inp-mp-mentira">A tua mentira convincente</label>
          <input type="text" class="campo-input" id="inp-mp-mentira" maxlength="45" placeholder="Escreve aqui..." autocomplete="off">
          <span class="m-contador-chars mono-tabular" id="mp-chars">0 / 45</span>
        </div>
        <p class="msg-erro-inline" id="mp-erro-input" role="alert"></p>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-mp-enviar">Enviar mentira</button>
        <button type="button" class="btn btn-secundario btn-full" id="btn-mp-ajuda">Inventar por mim (½ pontos)</button>
      `;

      const inp = container.querySelector("#inp-mp-mentira");
      const chars = container.querySelector("#mp-chars");
      const erro = container.querySelector("#mp-erro-input");
      const btnEnviar = container.querySelector("#btn-mp-enviar");
      const btnAjuda = container.querySelector("#btn-mp-ajuda");

      inp.addEventListener("input", () => {
        chars.textContent = `${inp.value.length} / 45`;
        erro.textContent = "";
      });

      let enviando = false;
      const submeter = async (textoBruto, usouAjuda = false) => {
        if (enviando) return;
        const texto = textoBruto.trim();
        const norm = normalizarTexto(texto);
        if (norm.length < 2) {
          erro.textContent = "Escreve pelo menos 2 letras!";
          return;
        }
        const hashesVerdade = pub.hashesVerdade || [];
        if (hashesVerdade.includes(hashCurto(norm))) {
          erro.textContent = "Acertaste na verdade! Inventa uma mentira.";
          return;
        }
        const existentes = Object.values(ronda.respostas || {}).map((r) => normalizarTexto(r.texto));
        if (existentes.includes(norm)) {
          erro.textContent = "Alguém já escreveu isso! Tenta outra mentira.";
          return;
        }

        enviando = true;
        btnEnviar.disabled = true;
        btnAjuda.disabled = true;
        try {
          await aoEnviarResposta({ texto: limparExibicaoMentira(texto), usouAjuda });
        } catch (e) {
          console.warn("Erro ao enviar mentira:", e);
          enviando = false;
          btnEnviar.disabled = false;
          btnAjuda.disabled = false;
          erro.textContent = "Falha ao enviar. Tenta novamente.";
        }
      };

      btnEnviar.addEventListener("click", () => submeter(inp.value, false));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          submeter(inp.value, false);
        }
      });

      btnAjuda.addEventListener("click", () => {
        const usadas = new Set(Object.values(ronda.respostas || {}).map((r) => normalizarTexto(r.texto)));
        const reservas = (pub.mentirasReserva || ["UM MISTÉRIO ANTIGO"]).filter((r) => !usadas.has(normalizarTexto(r)));
        const sugestao = reservas.length
          ? reservas[Math.floor(Math.random() * reservas.length)]
          : "UM SEGREDO DE FAMÍLIA";
        submeter(sugestao, true);
      });
      return;
    }

    if (ronda.fase === "VOTAR") {
      const jaVotou = Boolean(ronda.votos && typeof ronda.votos[meuUid]?.opcaoId === "string");
      if (jaVotou) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Voto enviado</h3>
            <p class="m-subtitulo-centro">Olha para a TV para ver a revelação.</p>
          </div>
        `;
        return;
      }

      const opcoes = paraLista(pub.opcoesVotacao).filter(
        (op) => !paraLista(op.autoresBloqueados).includes(meuUid)
      );
      let escolhidaId = null;
      let enviandoVoto = false;

      container.innerHTML = `
        <div class="m-pergunta-box">Qual é a resposta verdadeira?</div>
        <div class="m-lista-opcoes-texto">
          ${opcoes.map((op) => `
            <button type="button" class="btn-voto-texto" data-id="${escaparHtml(op.id)}">${escaparHtml(op.texto)}</button>
          `).join("")}
        </div>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-mp-confirmar-voto" disabled>Confirmar voto</button>
      `;

      const botoes = container.querySelectorAll(".btn-voto-texto");
      const btnConfirmar = container.querySelector("#btn-mp-confirmar-voto");

      botoes.forEach((btn) => {
        btn.addEventListener("click", () => {
          botoes.forEach((b) => b.classList.remove("is-selecionado"));
          btn.classList.add("is-selecionado");
          escolhidaId = btn.dataset.id;
          btnConfirmar.disabled = false;
        });
      });

      btnConfirmar.addEventListener("click", async () => {
        if (!escolhidaId || enviandoVoto) return;
        enviandoVoto = true;
        btnConfirmar.disabled = true;
        btnConfirmar.textContent = "A enviar...";
        try {
          await aoEnviarVoto({ opcaoId: escolhidaId });
        } catch (e) {
          console.warn("Erro ao enviar voto MP:", e);
          enviandoVoto = false;
          btnConfirmar.disabled = false;
          btnConfirmar.textContent = "Confirmar voto";
        }
      });
    }
  }
};
