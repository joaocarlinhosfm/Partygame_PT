// ==========================================================================
// JOGO 6 — TRÍVIA À PORTUGUESA (A/B/C/D + 50/50 + Aposta Final — Completo)
// ==========================================================================
import { PERGUNTAS_TRIVIA_TUGA } from "./dados-perguntas.js";
import { embaralhar, escaparHtml, cssEscape, paraLista } from "./motor-core.js";
import { agoraServidor, registarFraseUsada } from "./motor-firebase.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";

const OPCOES_META = [
  { letra: "A", forma: "▲", cls: "tr-opt-a" },
  { letra: "B", forma: "◆", cls: "tr-opt-b" },
  { letra: "C", forma: "●", cls: "tr-opt-c" },
  { letra: "D", forma: "■", cls: "tr-opt-d" }
];

const ROTULOS_DIFICULDADE = {
  1: "Aquecimento",
  2: "Desafio",
  3: "Mestre"
};

export const JOGO_TRIVIA_TUGA = {
  id: "trivia_tuga",
  nome: "Trívia à Portuguesa",

  obterTotalRondas() {
    return 10;
  },

  obterEtiquetaFinal() {
    return "Aposta Final";
  },

  deveMostrarTabela(rondaNum) {
    return rondaNum === 4 || rondaNum === 7;
  },

  escolherPergunta({ numero, usadasSet, categoriasUsadas }) {
    const difAlvo = numero <= 3 ? [1] : [2, 3];
    const blocoPreferido = numero % 2 === 1 ? "classico" : "divertido";

    const filtrar = (exigirCatNova, exigirBloco, exigirDif) =>
      PERGUNTAS_TRIVIA_TUGA.filter((p) => {
        if (usadasSet.has(p.id)) return false;
        if (exigirCatNova && categoriasUsadas.has(p.categoria)) return false;
        if (exigirBloco && p.bloco !== blocoPreferido) return false;
        if (exigirDif && !difAlvo.includes(p.dificuldade)) return false;
        return true;
      });

    let pool = filtrar(true, true, true);
    let reiniciou = false;
    if (!pool.length) pool = filtrar(true, false, true);
    if (!pool.length) pool = filtrar(true, false, false);
    if (!pool.length) pool = filtrar(false, false, false);
    if (!pool.length) {
      usadasSet.clear();
      pool = [...PERGUNTAS_TRIVIA_TUGA];
      reiniciou = true;
    }

    const escolhida = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(escolhida.id);
    categoriasUsadas.add(escolhida.categoria);
    registarFraseUsada("trivia_tuga", escolhida.id, { limparAntes: reiniciou }).catch(() => {});
    return escolhida;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config, sessaoJogo }) {
    if (!sessaoJogo.trivia) {
      sessaoJogo.trivia = { categoriasUsadas: new Set(), usou5050: {}, series: {}, maiorSerie: {} };
    }
    const triviaSessao = sessaoJogo.trivia;
    const pergunta = this.escolherPergunta({ numero, usadasSet, categoriasUsadas: triviaSessao.categoriasUsadas });
    const eFinal = numero === totalRondas;

    const indicesBaralhados = embaralhar([0, 1, 2, 3]);
    const opcoesBaralhadas = indicesBaralhados.map((i) => pergunta.opcoes[i]);
    const indiceCerto = indicesBaralhados.indexOf(pergunta.certa);

    const erradas = [0, 1, 2, 3].filter((i) => i !== indiceCerto);
    const eliminadas5050 = embaralhar(erradas).slice(0, 2);

    const tempoLer = config.modoFamilia ? 8.5 : 6.5;
    const tempoResponder = eFinal
      ? (config.modoFamilia ? 28 : 18)
      : (config.modoFamilia ? 25 : 16);
    const tempoApostar = config.modoFamilia ? 30 : 20;

    return {
      estadoLocalTV: {
        pergunta,
        opcoesBaralhadas,
        indiceCerto,
        eliminadas5050,
        eFinal,
        tempoLer,
        tempoResponder,
        tempoApostar,
        apostasFinais: {},
        tempoInicioResponder: 0
      },
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: eFinal ? "APOSTAR" : "LER",
        terminaEm: agoraServidor() + Math.round((eFinal ? tempoApostar : tempoLer) * 1000),
        duracaoSeg: eFinal ? tempoApostar : Math.ceil(tempoLer),
        perguntaId: pergunta.id,
        dadosPublicos: {
          categoria: pergunta.categoria,
          dificuldade: ROTULOS_DIFICULDADE[pergunta.dificuldade] || "Desafio",
          eFinal,
          textoPergunta: eFinal ? "" : pergunta.pergunta,
          opcoes: eFinal ? [] : opcoesBaralhadas,
          eliminadas5050: eFinal ? [] : eliminadas5050,
          usou5050: { ...triviaSessao.usou5050 },
          series: { ...triviaSessao.series },
          revelacao: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  iniciarRondaTV(ctx) {
    ctx.marcarInicioFase();
    if (ctx.estadoLocal.eFinal) {
      ctx.mostrarTimer();
      ctx.toze.falarEvento("tr_aposta_final");
      ctx.iniciarTemporizadorFase(ctx.estadoLocal.tempoApostar * 1000, () => this.fecharApostasFinal(ctx));
    } else {
      ctx.ocultarTimer();
      ctx.timers.agendar(() => this.avancarResponder(ctx, false), Math.round(ctx.estadoLocal.tempoLer * 1000));
    }
  },

  async avancarResponder(ctx, eFinal) {
    const st = ctx.estadoLocal;
    if (!st || st.responderIniciado || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.responderIniciado = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const sala = ctx.obterSala();

    const triviaSessao = ctx.sessaoJogo.trivia;
    const seg = st.tempoResponder;
    st.tempoInicioResponder = agoraServidor();
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    ctx.audio.tocar("clique");

    try {
      await ctx.atualizarRonda({
        fase: eFinal ? "RESPONDER_FINAL" : "RESPONDER",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000,
        votos: null,
        dadosPublicos: {
          ...(sala.ronda.dadosPublicos || {}),
          textoPergunta: st.pergunta.pergunta,
          opcoes: st.opcoesBaralhadas,
          usou5050: { ...triviaSessao.usou5050 },
          series: { ...triviaSessao.series }
        }
      });
    } catch (e) {
      console.error("Erro ao abrir opções Trívia:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.revelar(ctx, eFinal));
  },

  async fecharApostasFinal(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.apostasFechadas) return;
    st.apostasFechadas = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    if (sala?.meta?.estado !== "RONDA") return;

    const jogadores = sala.jogadores || {};
    const respostas = sala.ronda?.respostas || {};
    let jogadorAllIn = "";

    for (const [uid, j] of Object.entries(jogadores)) {
      const saldoReal = j.pontos || 0;
      const maxAposta = Math.max(500, saldoReal);
      const resp = respostas[uid];
      if (resp && typeof resp.aposta === "number") {
        const val = Math.max(0, Math.min(maxAposta, Math.round(resp.aposta)));
        st.apostasFinais[uid] = val;
        if (resp.allIn && val >= maxAposta && !jogadorAllIn) {
          jogadorAllIn = j.nome;
        }
      } else {
        st.apostasFinais[uid] = saldoReal < 500
          ? 100
          : Math.round((saldoReal * 0.25) / 50) * 50;
      }
    }

    if (jogadorAllIn) {
      ctx.toze.falarEvento("tr_all_in", { nome: jogadorAllIn }, 3200);
    }

    ctx.ocultarTimer();
    ctx.audio.tocar("revelar");

    try {
      await ctx.atualizarRonda({
        fase: "LER_FINAL",
        dadosPublicos: {
          ...(sala.ronda.dadosPublicos || {}),
          textoPergunta: st.pergunta.pergunta,
          opcoes: st.opcoesBaralhadas
        }
      });
    } catch (e) {
      console.error("Erro ao revelar pergunta final Trívia:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.timers.agendar(() => this.avancarResponder(ctx, true), Math.round(st.tempoLer * 1000));
  },

  async revelar(ctx, eFinal) {
    const st = ctx.estadoLocal;
    if (!st || st.revelacaoIniciada || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.revelacaoIniciada = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();

    const salaAtual = ctx.obterSala();
    const triviaSessao = ctx.sessaoJogo.trivia;
    for (const [uid, resp] of Object.entries(salaAtual?.ronda?.respostas || {})) {
      if (resp?.usou5050) triviaSessao.usou5050[uid] = true;
    }
    const res = this.calcularResultados(salaAtual, st, triviaSessao);
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos Trívia:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    try {
      await ctx.atualizarRonda({
        fase: eFinal ? "REVELAR_FINAL" : "REVELAR_TRIVIA",
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          series: { ...triviaSessao.series },
          usou5050: { ...triviaSessao.usou5050 },
          revelacao: res.revelacao
        }
      });
    } catch (e) {
      console.error("Erro ao revelar Trívia:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const rev = res.revelacao;
    if (rev.todosErraram) {
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("tr_todos_erraram");
    } else if (rev.destaqueStreak) {
      ctx.audio.tocar("verdade");
      ctx.fx.lancarConfetis(45);
      ctx.toze.falarEvento("tr_streak", { nome: rev.destaqueStreak.nome, serie: rev.destaqueStreak.serie });
    } else if (rev.todosAcertaram) {
      ctx.audio.tocar("verdade");
      ctx.fx.lancarConfetis(50);
      ctx.toze.falarEvento("tr_todos_acertaram");
    } else {
      ctx.audio.tocar("verdade");
    }

    const esperaMs = eFinal ? 6000 : (ctx.config.modoFamilia ? 5500 : 4500);
    const ok = await ctx.esperar(esperaMs);
    if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    if (eFinal) ctx.mostrarPodioFinal();
    else ctx.mostrarTabelaIntermedia();
  },

  calcularResultados(sala, estadoLocalTV, triviaSessao) {
    const jogadores = sala.jogadores || {};
    const votos = sala.ronda?.votos || {};
    const { indiceCerto, eFinal, tempoResponder, tempoInicioResponder, pergunta, opcoesBaralhadas } = estadoLocalTV;
    const duracaoMs = tempoResponder * 1000;

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};
    const escolhasPorOpcao = [[], [], [], []];
    const resultadosApostas = [];

    let totalAcertos = 0;
    let totalAtivos = 0;
    let destaqueStreak = null;

    for (const [uid, j] of Object.entries(jogadores)) {
      if (j.conectado !== false) totalAtivos += 1;
      pontosGanhos[uid] = 0;
      resumos[uid] = "";
      estatisticasDelta[uid] = {
        triviaCertas: 0,
        triviaMaiorSerie: triviaSessao.maiorSerie[uid] || 0,
        triviaMaiorApostaGanha: 0
      };

      const voto = votos[uid];
      const escolheuIdx = voto && Number.isInteger(voto.opcaoIdx) ? voto.opcaoIdx : -1;
      if (escolheuIdx >= 0 && escolheuIdx <= 3) {
        escolhasPorOpcao[escolheuIdx].push({
          uid,
          nome: j.nome,
          avatar: j.avatar,
          cor: j.cor || "#ff4d6d",
          acessorio: j.acessorio || "nenhum"
        });
      }

      const acertou = escolheuIdx === indiceCerto;
      if (acertou) totalAcertos += 1;

      if (eFinal) {
        const aposta = estadoLocalTV.apostasFinais[uid] ?? 0;
        if (acertou) {
          pontosGanhos[uid] = aposta;
          estatisticasDelta[uid].triviaCertas = 1;
          estatisticasDelta[uid].triviaMaiorApostaGanha = aposta;
          resumos[uid] = `Acertaste na Aposta Final! +${aposta} pts`;
          resultadosApostas.push({
            uid,
            nome: j.nome,
            avatar: j.avatar,
            cor: j.cor || "#ff4d6d",
            acessorio: j.acessorio || "nenhum",
            delta: aposta,
            acertou: true
          });
        } else {
          const perdaReal = Math.min(j.pontos || 0, aposta);
          pontosGanhos[uid] = -perdaReal;
          resumos[uid] = perdaReal > 0
            ? `Falhaste a Aposta Final (-${perdaReal} pts)`
            : "Falhaste a Aposta Final (0 pts perdidos)";
          resultadosApostas.push({
            uid,
            nome: j.nome,
            avatar: j.avatar,
            cor: j.cor || "#ff4d6d",
            acessorio: j.acessorio || "nenhum",
            delta: -perdaReal,
            acertou: false
          });
        }
      } else if (acertou) {
        const novaSerie = (triviaSessao.series[uid] || 0) + 1;
        triviaSessao.series[uid] = novaSerie;
        triviaSessao.maiorSerie[uid] = Math.max(triviaSessao.maiorSerie[uid] || 0, novaSerie);
        estatisticasDelta[uid].triviaCertas = 1;
        estatisticasDelta[uid].triviaMaiorSerie = triviaSessao.maiorSerie[uid];

        const decorrido = Math.max(0, (voto.ts || agoraServidor()) - (tempoInicioResponder || agoraServidor()));
        const restante = Math.max(0, duracaoMs - decorrido);
        const bonusVel = Math.round((restante / Math.max(1, duracaoMs)) * 500);
        const bonusSerie = novaSerie === 2 ? 150 : novaSerie === 3 ? 300 : novaSerie >= 4 ? 450 : 0;
        const total = 500 + bonusVel + bonusSerie;

        pontosGanhos[uid] = total;
        resumos[uid] = bonusSerie > 0
          ? `Certo! +${total} pts (inclui +${bonusSerie} de série 🔥${novaSerie})`
          : `Certo! +${total} pts`;

        if (novaSerie >= 3 && (!destaqueStreak || novaSerie > destaqueStreak.serie)) {
          destaqueStreak = { nome: j.nome, serie: novaSerie };
        }
      } else {
        triviaSessao.series[uid] = 0;
        resumos[uid] = escolheuIdx === -1
          ? "Tempo esgotado — série reiniciada."
          : "Resposta errada — série reiniciada.";
      }
    }

    return {
      pontosGanhos,
      resumos,
      estatisticasDelta,
      revelacao: {
        indiceCerto,
        textoCerto: opcoesBaralhadas[indiceCerto],
        curiosidade: pergunta.curiosidade || "",
        escolhasPorOpcao,
        resultadosApostas,
        todosAcertaram: totalAtivos > 0 && totalAcertos >= totalAtivos,
        todosErraram: totalAcertos === 0,
        destaqueStreak
      }
    };
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const enciclopedia = melhorPor("triviaCertas");
    const imparavel = melhorPor("triviaMaiorSerie");
    const coragem = melhorPor("triviaMaiorApostaGanha");
    return [
      {
        titulo: "📚 Enciclopédia Viva",
        avatar: enciclopedia.avatar,
        nome: enciclopedia.nome,
        detalhe: `${statsSessao[enciclopedia.uid]?.triviaCertas || 0} respostas certas`
      },
      {
        titulo: "🔥 Imparável",
        avatar: imparavel.avatar,
        nome: imparavel.nome,
        detalhe: `Maior série: ${statsSessao[imparavel.uid]?.triviaMaiorSerie || 0} seguidas`
      },
      {
        titulo: "🎰 Coragem de Ouro",
        avatar: coragem.avatar,
        nome: coragem.nome,
        detalhe: `Aposta ganha na final: +${statsSessao[coragem.uid]?.triviaMaiorApostaGanha || 0} pts`
      }
    ];
  },

  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "APOSTAR") {
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <span class="badge-dobro">Aposta Final</span>
          <p class="tr-categoria-final">${escaparHtml(pub.categoria || "")}</p>
          <p class="texto-apoio explicacao-verdade">Decide no telemóvel quantos pontos arriscas nesta categoria antes de ver a pergunta!</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "LER" || ronda.fase === "LER_FINAL") {
      container.innerHTML = `
        <div class="tr-cabecalho-cat">
          <span class="rs-tema-badge">${escaparHtml(pub.categoria || "")}</span>
          <span class="meta-etiqueta">${escaparHtml(pub.dificuldade || "")}</span>
        </div>
        <div class="cartao-pergunta-tv stagger-item">
          <p class="texto-pergunta-tv">${escaparHtml(pub.textoPergunta || "")}</p>
        </div>
        <p class="texto-apoio">Lê com atenção — as opções abrem já!</p>
      `;
      return;
    }

    const opcoes = paraLista(pub.opcoes);
    const rev = (ronda.fase === "REVELAR_TRIVIA" || ronda.fase === "REVELAR_FINAL") ? pub.revelacao : null;

    container.innerHTML = `
      <div class="tr-cabecalho-cat">
        <span class="rs-tema-badge">${escaparHtml(pub.categoria || "")}</span>
        <span class="meta-etiqueta">${escaparHtml(pub.dificuldade || "")}</span>
      </div>
      <div class="cartao-pergunta-tv tr-pergunta-compacta">
        <p class="texto-pergunta-tv">${escaparHtml(pub.textoPergunta || "")}</p>
      </div>
      <div class="tr-grelha-opcoes">
        ${opcoes.map((txt, idx) => {
          const meta = OPCOES_META[idx];
          const eCerta = rev && rev.indiceCerto === idx;
          const eErrada = rev && rev.indiceCerto !== idx;
          const escolhasMap = rev?.escolhasPorOpcao || {};
          const votantes = rev ? paraLista(escolhasMap[idx]) : [];
          return `
            <article class="tr-opcao-tv ${meta.cls} ${eCerta ? "is-certa" : ""} ${eErrada ? "is-errada" : ""} ${!rev ? "stagger-item" : ""}" style="--i:${idx}">
              <div class="tr-opcao-topo">
                <span class="tr-sigla mono-tabular">${meta.letra} ${meta.forma}</span>
                <span class="tr-opcao-texto">${escaparHtml(txt)}</span>
              </div>
              ${rev && votantes.length ? `
                <div class="opcao-tv-etiquetas">
                  ${votantes.map((v) => `<span class="etiqueta-votante">${avatar3dMiniHtml(v, "avatar-3d-pill")} ${escaparHtml(v.nome)}</span>`).join("")}
                </div>
              ` : ""}
            </article>
          `;
        }).join("")}
      </div>
      ${rev && rev.curiosidade ? `<div class="tr-curiosidade is-novo-reveal">${escaparHtml(rev.curiosidade)}</div>` : ""}
      ${rev && paraLista(rev.resultadosApostas).length ? `
        <div class="tr-apostas-resumo is-novo-reveal">
          ${paraLista(rev.resultadosApostas).map((a) => `
            <span class="etiqueta-votante ${a.acertou ? "is-ganhou" : "is-perdeu"}">
              ${avatar3dMiniHtml(a, "avatar-3d-pill")} ${escaparHtml(a.nome)} <strong class="mono-tabular">${a.delta >= 0 ? `+${a.delta}` : a.delta}</strong>
            </span>
          `).join("")}
        </div>
      ` : ""}
    `;
    hidratarAvatares3D(container);
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta, aoEnviarVoto }) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};
    const eu = (sala.jogadores || {})[meuUid] || { pontos: 0 };

    if (ronda.fase === "APOSTAR") {
      const jaApostou = ronda.respostas && ronda.respostas[meuUid] && typeof ronda.respostas[meuUid].aposta === "number";
      if (jaApostou) {
        const val = ronda.respostas[meuUid].aposta;
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Aposta trancada: ${val} pts</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto os restantes decidem.</p>
          </div>
        `;
        return;
      }

      const saldoReal = eu.pontos || 0;
      const fichaLivre = saldoReal < 500;
      const maxAposta = Math.max(500, saldoReal);
      let valorAtual = Math.round((maxAposta * 0.25) / 50) * 50;
      let enviando = false;

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div class="meta-etiqueta">Aposta Final</div>
          <div>${escaparHtml(pub.categoria || "")}</div>
          <div class="meta-etiqueta mono-tabular">${fichaLivre ? `Ficha livre: aposta até ${maxAposta} pts` : `Saldo disponível: ${saldoReal} pts`}</div>
        </div>

        <div class="cartao tr-aposta-card">
          <div class="tr-aposta-valor mono-tabular" id="tr-aposta-valor">${valorAtual} pts</div>
          <input type="range" class="tr-slider" id="tr-slider" min="0" max="${maxAposta}" step="50" value="${valorAtual}" aria-label="Valor da aposta">
          <div class="tr-atalhos-aposta">
            <button type="button" class="btn btn-secundario" data-pct="0">0</button>
            <button type="button" class="btn btn-secundario" data-pct="0.25">25%</button>
            <button type="button" class="btn btn-secundario" data-pct="0.5">50%</button>
            <button type="button" class="btn btn-secundario" data-pct="1">Tudo!</button>
          </div>
        </div>

        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-tr-conf-aposta">Confirmar aposta</button>
      `;

      const valEl = container.querySelector("#tr-aposta-valor");
      const slider = container.querySelector("#tr-slider");
      const btnConf = container.querySelector("#btn-tr-conf-aposta");

      const atualizar = (v) => {
        valorAtual = Math.max(0, Math.min(maxAposta, Math.round(v)));
        slider.value = String(valorAtual);
        valEl.textContent = `${valorAtual} pts`;
      };

      slider.addEventListener("input", () => atualizar(Number(slider.value)));

      container.querySelectorAll("[data-pct]").forEach((b) => {
        b.addEventListener("click", () => {
          const pct = Number(b.dataset.pct);
          const alvo = pct === 1 ? maxAposta : Math.round((maxAposta * pct) / 50) * 50;
          atualizar(alvo);
        });
      });

      btnConf.addEventListener("click", async () => {
        if (enviando) return;
        enviando = true;
        btnConf.disabled = true;
        btnConf.textContent = "A trancar aposta...";
        try {
          await aoEnviarResposta({ aposta: valorAtual, allIn: valorAtual > 0 && valorAtual >= maxAposta });
        } catch (e) {
          console.warn("Erro ao enviar aposta:", e);
          enviando = false;
          btnConf.disabled = false;
          btnConf.textContent = "Confirmar aposta";
        }
      });
      return;
    }

    if (ronda.fase === "RESPONDER" || ronda.fase === "RESPONDER_FINAL") {
      if (ronda.votos && Number.isInteger(ronda.votos[meuUid]?.opcaoIdx)) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Resposta registada</h3>
            <p class="m-subtitulo-centro">Olha para a TV para ver se acertaste!</p>
          </div>
        `;
        return;
      }

      const eFinal = ronda.fase === "RESPONDER_FINAL";
      const opcoes = paraLista(pub.opcoes);
      const jaUsou5050Partida = Boolean((pub.usou5050 || {})[meuUid]);
      const ativou5050Nesta = Boolean(ronda.respostas?.[meuUid]?.usou5050);
      const eliminadas = ativou5050Nesta ? paraLista(pub.eliminadas5050).map(Number) : [];
      const serie = (pub.series || {})[meuUid] || 0;

      let enviou = false;

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div class="tr-mob-topo">
            <span class="meta-etiqueta">${escaparHtml(pub.categoria || "")}</span>
            ${serie >= 2 ? `<span class="badge-vip badge-streak">🔥 ${serie} seguidas</span>` : ""}
          </div>
          <div>${escaparHtml(pub.textoPergunta || "")}</div>
        </div>

        <div class="tr-mob-grelha">
          ${opcoes.map((txt, idx) => {
            const meta = OPCOES_META[idx];
            const oculta = eliminadas.includes(idx);
            return `
              <button type="button" class="tr-btn-opcao ${meta.cls} ${oculta ? "is-eliminada" : ""}" data-idx="${idx}" ${oculta ? "disabled" : ""}>
                <span class="tr-sigla mono-tabular">${meta.letra} ${meta.forma}</span>
                <span class="tr-btn-txt">${escaparHtml(txt)}</span>
              </button>
            `;
          }).join("")}
        </div>

        ${!eFinal ? `
          <button type="button" class="btn btn-secundario btn-full" id="btn-tr-5050" ${(jaUsou5050Partida || ativou5050Nesta) ? "disabled" : ""}>
            ${(jaUsou5050Partida || ativou5050Nesta) ? "50/50 já utilizado" : "50/50 da Cristina Ferreira (1 restante)"}
          </button>
        ` : ""}
      `;

      const botoes = container.querySelectorAll(".tr-btn-opcao");
      botoes.forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (enviou || btn.disabled) return;
          enviou = true;
          btn.classList.add("is-selecionado");
          botoes.forEach((b) => { b.disabled = true; });
          const idx = Number(btn.dataset.idx);
          try {
            await aoEnviarVoto({ opcaoIdx: idx });
          } catch (e) {
            console.warn("Erro ao responder Trívia:", e);
            enviou = false;
            botoes.forEach((b) => { if (!b.classList.contains("is-eliminada")) b.disabled = false; });
          }
        });
      });

      const btn5050 = container.querySelector("#btn-tr-5050");
      btn5050?.addEventListener("click", async () => {
        if (enviou || btn5050.disabled) return;
        btn5050.disabled = true;
        btn5050.textContent = "50/50 ativado!";
        paraLista(pub.eliminadas5050).forEach((elIdx) => {
          const b = container.querySelector(`.tr-btn-opcao[data-idx="${cssEscape(elIdx)}"]`);
          if (b) {
            b.disabled = true;
            b.classList.add("is-eliminada");
          }
        });
        try {
          await aoEnviarResposta({ usou5050: true });
        } catch (e) {
          console.warn("Erro ao ativar 50/50:", e);
          if (enviou) return;
          btn5050.disabled = false;
          btn5050.textContent = "Usar 50/50";
          paraLista(pub.eliminadas5050).forEach((elIdx) => {
            const b = container.querySelector(`.tr-btn-opcao[data-idx="${cssEscape(elIdx)}"]`);
            if (b) {
              b.disabled = false;
              b.classList.remove("is-eliminada");
            }
          });
        }
      });
    }
  }
};
