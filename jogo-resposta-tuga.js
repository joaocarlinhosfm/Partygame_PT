// ==========================================================================
// JOGO 5 — RESPOSTA À TUGA (Duelos 1v1 + Goleadas + Final Medalhas — Completo)
// ==========================================================================
import { PERGUNTAS_RESPOSTA_TUGA, SIGLAS_FINAL_TUGA } from "./dados-perguntas.js";
import { embaralhar, escaparHtml, cssEscape, paraLista } from "./motor-core.js";
import { agoraServidor, registarFraseUsada, registarFrasesUsadas } from "./motor-firebase.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";

export const JOGO_RESPOSTA_TUGA = {
  id: "resposta_tuga",
  nome: "Resposta à Tuga",

  obterTotalRondas() {
    return 5;
  },

  obterEtiquetaFinal() {
    return "Final à Tuga";
  },

  escolherPerguntasDuelo(qtd, usadasSet, filtro) {
    let pool = PERGUNTAS_RESPOSTA_TUGA.filter((p) => {
      if (filtro === "familia" && p.modo !== "familia") return false;
      return !usadasSet.has(p.id);
    });
    let reiniciou = false;
    if (pool.length < qtd) {
      for (const id of Array.from(usadasSet)) {
        if (String(id).startsWith("rt")) usadasSet.delete(id);
      }
      pool = PERGUNTAS_RESPOSTA_TUGA.filter((p) => filtro !== "familia" || p.modo === "familia");
      reiniciou = true;
    }
    const baralhado = embaralhar(pool);
    const escolhidas = [];
    for (let i = 0; i < qtd; i++) {
      const p = baralhado[i % baralhado.length];
      usadasSet.add(p.id);
      escolhidas.push(p);
    }
    registarFrasesUsadas("resposta_tuga", escolhidas.map((p) => p.id), { limparAntes: reiniciou }).catch(() => {});
    return escolhidas;
  },

  escolherFinal(usadasSet, filtro) {
    let pool = SIGLAS_FINAL_TUGA.filter((s) => {
      if (filtro === "familia" && s.modo !== "familia") return false;
      return !usadasSet.has(s.id);
    });
    let reiniciou = false;
    if (!pool.length) {
      for (const id of Array.from(usadasSet)) {
        if (String(id).startsWith("sf")) usadasSet.delete(id);
      }
      pool = SIGLAS_FINAL_TUGA.filter((s) => filtro !== "familia" || s.modo === "familia");
      reiniciou = true;
    }
    const esc = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(esc.id);
    registarFraseUsada("resposta_tuga_final", esc.id, { limparAntes: reiniciou }).catch(() => {});
    return esc;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config, jogadoresLista }) {
    const ativos = embaralhar((jogadoresLista || []).filter((j) => j.conectado !== false));
    const eFinal = numero === totalRondas;
    const tempoEscrever = config.modoFamilia ? (eFinal ? 75 : 82) : (eFinal ? 50 : 55);
    const tempoVotarDuelo = config.modoFamilia ? 28 : 18;
    const tempoVotarFinal = config.modoFamilia ? 50 : 35;

    if (eFinal) {
      const perguntaFinal = this.escolherFinal(usadasSet, config.filtro);
      return {
        estadoLocalTV: {
          eFinal: true,
          perguntaFinal,
          tempoEscrever,
          tempoVotarFinal,
          respostasFinal: []
        },
        mapaPrivado: {},
        rondaFirebase: {
          numero,
          totalRondas,
          eFinal: true,
          fase: "ESCREVER_FINAL",
          terminaEm: agoraServidor() + tempoEscrever * 1000,
          duracaoSeg: tempoEscrever,
          perguntaId: perguntaFinal.id,
          dadosPublicos: {
            eFinal: true,
            perguntaFinal: perguntaFinal.texto,
            emergenciaFinal: perguntaFinal.emergencia,
            opcoesFinal: [],
            revelacaoFinal: null
          },
          respostas: {},
          votos: {}
        }
      };
    }

    const n = Math.max(1, ativos.length);
    const duelos = [];
    const mapaPrivado = {};
    ativos.forEach((j) => { mapaPrivado[j.uid] = { rondaNum: numero, perguntasDuelo: [] }; });

    const numDuelos = n === 2 ? 2 : n;
    const perguntas = this.escolherPerguntasDuelo(numDuelos, usadasSet, config.filtro);

    for (let i = 0; i < numDuelos; i++) {
      const jA = ativos[i % n];
      const jB = ativos[(i + 1) % n];
      const dueloId = `d_${numero}_${i + 1}`;
      const p = perguntas[i];
      duelos.push({
        id: dueloId,
        pergunta: p.texto,
        emergencia: p.emergencia || ["Sem comentários", "Foi o que se arranjou"],
        uidA: jA.uid,
        uidB: jB.uid
      });
      mapaPrivado[jA.uid].perguntasDuelo.push({ dueloId, slot: "A", texto: p.texto, emergencia: p.emergencia?.[0] || "Sem comentários" });
      mapaPrivado[jB.uid].perguntasDuelo.push({ dueloId, slot: "B", texto: p.texto, emergencia: p.emergencia?.[1] || p.emergencia?.[0] || "Foi o que deu" });
    }

    return {
      estadoLocalTV: {
        eFinal: false,
        duelos,
        mapaPrivado,
        privSet: new Set(Object.keys(mapaPrivado)),
        indiceDuelo: 0,
        respostasColetadas: {},
        tempoEscrever,
        tempoVotarDuelo,
        multiplicador: numero === totalRondas - 1 ? 2 : 1
      },
      mapaPrivado,
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal: false,
        fase: "ESCREVER",
        terminaEm: agoraServidor() + tempoEscrever * 1000,
        duracaoSeg: tempoEscrever,
        perguntaId: `rt_r${numero}`,
        dadosPublicos: {
          eFinal: false,
          dueloAtual: null,
          revelacaoDuelo: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  garantirPrivadoJogadores(ctx, sala) {
    const st = ctx.estadoLocal;
    const ronda = sala?.ronda;
    if (!st || !ronda || ronda.fase !== "ESCREVER" || typeof ctx.definirPrivadoJogador !== "function") return;
    if (!st.privSet) st.privSet = new Set(Object.keys(st.mapaPrivado || {}));

    const jogadores = sala.jogadores || {};
    for (const [uid, j] of Object.entries(jogadores)) {
      if (!j || j.conectado === false || st.privSet.has(uid)) continue;
      st.privSet.add(uid);

      const dadosPriv = st.mapaPrivado?.[uid] || { rondaNum: ronda.numero, perguntasDuelo: [] };
      ctx.definirPrivadoJogador(uid, dadosPriv).catch((e) => {
        console.warn("Erro ao reenviar privado (Resposta à Tuga):", e);
        st.privSet.delete(uid);
      });
    }
  },

  iniciarRondaTV(ctx) {
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    if (ctx.estadoLocal.eFinal) {
      ctx.toze.falarEvento("rt_final");
      ctx.iniciarTemporizadorFase(ctx.estadoLocal.tempoEscrever * 1000, () => this.avancarVotarFinal(ctx));
    } else {
      ctx.iniciarTemporizadorFase(ctx.estadoLocal.tempoEscrever * 1000, () => this.iniciarDuelos(ctx));
    }
  },

  async iniciarDuelos(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.duelosIniciados) return;
    st.duelosIniciados = true;
    ctx.timers.limparTudo();

    let sala = ctx.obterSala();
    if (sala?.meta?.estado !== "RONDA") return;

    const ativos = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);
    const completos = ativos.filter((j) => Boolean(sala.ronda?.respostas?.[j.uid]?.completo));
    if (completos.length < ativos.length) {
      const ok = await ctx.esperar(650);
      if (!ok) return;
      sala = ctx.obterSala();
    }

    const respostas = sala?.ronda?.respostas || {};
    st.respostasColetadas = {};
    for (const [uid, r] of Object.entries(respostas)) {
      if (r && r.mapa) st.respostasColetadas[uid] = r.mapa;
    }
    st.indiceDuelo = 0;
    await this.avancarProximoDuelo(ctx);
  },

  async avancarProximoDuelo(ctx) {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const st = ctx.estadoLocal;
    const sala = ctx.obterSala();
    if (!st || sala?.meta?.estado !== "RONDA") return;

    while (st.indiceDuelo < st.duelos.length) {
      const duelo = st.duelos[st.indiceDuelo];
      const dueloPub = this.montarDueloPublico(duelo, st.respostasColetadas);
      if (dueloPub.temA || dueloPub.temB) {
        st.dueloAtualPub = dueloPub;
        ctx.definirBadgeRonda(`Ronda ${sala.ronda.numero} · Duelo ${st.indiceDuelo + 1} de ${st.duelos.length}`, st.multiplicador > 1);

        if (!dueloPub.temA || !dueloPub.temB) {
          const faltouUid = dueloPub.temA ? dueloPub.uidB : dueloPub.uidA;
          const nomeFaltou = sala.jogadores?.[faltouUid]?.nome || "Alguém";
          ctx.toze.falarEvento("rt_sem_palavras", { nome: nomeFaltou });
          await this.revelarDuelo(ctx);
          return;
        }

        const seg = st.tempoVotarDuelo;
        ctx.marcarInicioFase();
        ctx.mostrarTimer();
        ctx.audio.tocar("revelar");

        try {
          await ctx.atualizarRonda({
            fase: "VOTAR_DUELO",
            duracaoSeg: seg,
            terminaEm: agoraServidor() + seg * 1000,
            votos: null,
            dadosPublicos: {
              ...(sala.ronda.dadosPublicos || {}),
              dueloAtual: dueloPub,
              revelacaoDuelo: null
            }
          });
        } catch (e) {
          console.error("Erro ao abrir votação do duelo:", e);
        }

        if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
        ctx.iniciarTemporizadorFase(seg * 1000, () => this.revelarDuelo(ctx));
        return;
      }
      st.indiceDuelo += 1;
    }

    ctx.mostrarTabelaIntermedia();
  },

  async revelarDuelo(ctx) {
    const st = ctx.estadoLocal;
    const chaveDuelo = `${st?.indiceDuelo}`;
    if (!st || st.revelacaoDueloChave === chaveDuelo) return;
    st.revelacaoDueloChave = chaveDuelo;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();

    const dueloPub = st.dueloAtualPub;
    const res = this.calcularResultadoDuelo(ctx.obterSala(), dueloPub, st.multiplicador);
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos do duelo:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const rev = res.revelacaoDuelo;
    try {
      await ctx.atualizarRonda({
        fase: "REVELAR_DUELO",
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          dueloAtual: dueloPub,
          revelacaoDuelo: rev
        }
      });
    } catch (e) {
      console.error("Erro ao revelar duelo:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    if (rev.goleadaA || rev.goleadaB) {
      ctx.audio.tocar("verdade");
      ctx.fx.lancarConfetis(65);
      ctx.toze.falarEvento("rt_goleada", {
        nomeA: rev.goleadaA ? rev.nomeA : rev.nomeB,
        nomeB: rev.goleadaA ? rev.nomeB : rev.nomeA
      });
    } else if (rev.empate) {
      ctx.audio.tocar("revelar");
      ctx.toze.falarEvento("rt_empate", { nomeA: rev.nomeA, nomeB: rev.nomeB });
    } else {
      ctx.audio.tocar("revelar");
    }

    const ok = await ctx.esperar(dueloPub.temA && dueloPub.temB ? 4500 : 3200);
    if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.indiceDuelo += 1;
    await this.avancarProximoDuelo(ctx);
  },

  async avancarVotarFinal(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.finalVotacaoIniciada || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.finalVotacaoIniciada = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    const opcoes = this.construirOpcoesFinal(sala, st);

    if (!opcoes.length) {
      ctx.mostrarPodioFinal();
      return;
    }
    if (opcoes.length === 1) {
      await this.revelarFinal(ctx, opcoes[0].autorUid);
      return;
    }

    const seg = st.tempoVotarFinal;
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    ctx.audio.tocar("revelar");

    try {
      await ctx.atualizarRonda({
        fase: "VOTAR_FINAL",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000,
        votos: null,
        dadosPublicos: {
          ...(sala?.ronda?.dadosPublicos || {}),
          opcoesFinal: opcoes,
          revelacaoFinal: null
        }
      });
    } catch (e) {
      console.error("Erro ao abrir votação final RT:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.revelarFinal(ctx));
  },

  async revelarFinal(ctx, unicoAutorUid = null) {
    const st = ctx.estadoLocal;
    if (!st || st.revelacaoFinalIniciada) return;
    st.revelacaoFinalIniciada = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();

    const res = this.calcularResultadoFinal(ctx.obterSala(), st);
    if (unicoAutorUid && res.pontosGanhos[unicoAutorUid] !== undefined) {
      res.pontosGanhos[unicoAutorUid] = 750;
      res.resumos[unicoAutorUid] = "Única resposta enviada na Final à Tuga! +750 pts";
      const unicoItem = res.revelacaoFinal.itens.find((i) => i.autorUid === unicoAutorUid);
      if (unicoItem) unicoItem.pts = 750;
    }
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos finais RT:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const itens = res.revelacaoFinal.itens || [];
    const totalPassos = Math.max(1, itens.length);

    for (let passo = 1; passo <= totalPassos; passo++) {
      try {
        await ctx.atualizarRonda({
          fase: "REVELAR_FINAL",
          dadosPublicos: {
            ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
            revelacaoFinal: { ...res.revelacaoFinal, passoVisivel: passo }
          }
        });
      } catch (e) {
        console.error("Erro ao revelar passo final RT:", e);
      }
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      ctx.audio.tocar(passo === totalPassos ? "verdade" : "revelar");
      if (passo === totalPassos) ctx.fx.lancarConfetis(70);
      const ok = await ctx.esperar(passo === totalPassos ? 4500 : 2500);
      if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    }

    ctx.mostrarPodioFinal();
  },

  montarDueloPublico(duelo, respostasColetadas) {
    const rA = respostasColetadas[duelo.uidA]?.[duelo.id] || null;
    const rB = respostasColetadas[duelo.uidB]?.[duelo.id] || null;
    const temA = Boolean(rA && rA.texto);
    const temB = Boolean(rB && rB.texto);
    return {
      id: duelo.id,
      pergunta: duelo.pergunta,
      uidA: duelo.uidA,
      uidB: duelo.uidB,
      textoA: temA ? rA.texto : "",
      textoB: temB ? rB.texto : "",
      ajudaA: Boolean(rA?.usouAjuda),
      ajudaB: Boolean(rB?.usouAjuda),
      temA,
      temB
    };
  },

  calcularResultadoDuelo(sala, dueloPub, multiplicador) {
    const jogadores = sala.jogadores || {};
    const ehWalkover = !dueloPub.temA || !dueloPub.temB;
    const votos = ehWalkover ? {} : (sala.ronda?.votos || {});
    const votantesA = [];
    const votantesB = [];

    for (const [uid, v] of Object.entries(votos)) {
      if (v.lado === "A") votantesA.push(uid);
      else if (v.lado === "B") votantesB.push(uid);
    }

    const totalVotos = votantesA.length + votantesB.length;
    const pctA = totalVotos ? Math.round((votantesA.length / totalVotos) * 100) : 0;
    const pctB = totalVotos ? (100 - pctA) : 0;

    const goleadaA = totalVotos >= 2 && votantesA.length === totalVotos && !dueloPub.ajudaA;
    const goleadaB = totalVotos >= 2 && votantesB.length === totalVotos && !dueloPub.ajudaB;

    const base = 1000 * multiplicador;
    let ptsA = Math.round((pctA / 100) * base * (dueloPub.ajudaA ? 0.5 : 1)) + (goleadaA ? 500 * multiplicador : 0);
    let ptsB = Math.round((pctB / 100) * base * (dueloPub.ajudaB ? 0.5 : 1)) + (goleadaB ? 500 * multiplicador : 0);

    if (dueloPub.temA && !dueloPub.temB) {
      ptsA = 500 * multiplicador;
      ptsB = 0;
    } else if (!dueloPub.temA && dueloPub.temB) {
      ptsA = 0;
      ptsB = 500 * multiplicador;
    }

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};
    for (const uid of Object.keys(jogadores)) {
      pontosGanhos[uid] = 0;
      resumos[uid] = "";
      estatisticasDelta[uid] = { melhorDuelo: 0, goleadas: 0 };
    }

    if (dueloPub.uidA === dueloPub.uidB) {
      pontosGanhos[dueloPub.uidA] = ptsA + ptsB;
      if (estatisticasDelta[dueloPub.uidA]) {
        estatisticasDelta[dueloPub.uidA].melhorDuelo = Math.max(ptsA, ptsB);
        if (goleadaA || goleadaB) estatisticasDelta[dueloPub.uidA].goleadas = 1;
      }
      resumos[dueloPub.uidA] = (goleadaA || goleadaB)
        ? `GOLEADA! +${ptsA + ptsB} pts`
        : `Ganhaste +${ptsA + ptsB} pts neste duelo`;
    } else {
      pontosGanhos[dueloPub.uidA] = ptsA;
      pontosGanhos[dueloPub.uidB] = ptsB;
      if (estatisticasDelta[dueloPub.uidA]) {
        estatisticasDelta[dueloPub.uidA].melhorDuelo = ptsA;
        if (goleadaA) estatisticasDelta[dueloPub.uidA].goleadas = 1;
      }
      if (estatisticasDelta[dueloPub.uidB]) {
        estatisticasDelta[dueloPub.uidB].melhorDuelo = ptsB;
        if (goleadaB) estatisticasDelta[dueloPub.uidB].goleadas = 1;
      }

      resumos[dueloPub.uidA] = goleadaA ? `GOLEADA! +${ptsA} pts` : `Ganhaste +${ptsA} pts neste duelo`;
      resumos[dueloPub.uidB] = goleadaB ? `GOLEADA! +${ptsB} pts` : `Ganhaste +${ptsB} pts neste duelo`;
    }

    const jA = jogadores[dueloPub.uidA] || { nome: "?", avatar: "🙂" };
    const jB = jogadores[dueloPub.uidB] || { nome: "?", avatar: "🙂" };

    return {
      pontosGanhos,
      resumos,
      estatisticasDelta,
      revelacaoDuelo: {
        pctA,
        pctB,
        ptsA,
        ptsB,
        goleadaA,
        goleadaB,
        empate: totalVotos > 0 && votantesA.length === votantesB.length,
        nomeA: jA.nome,
        avatarA: jA.avatar,
        corA: jA.cor || "#ff4d6d",
        acessorioA: jA.acessorio || "nenhum",
        nomeB: jB.nome,
        avatarB: jB.avatar,
        corB: jB.cor || "#ff4d6d",
        acessorioB: jB.acessorio || "nenhum",
        votantesA: votantesA.map((u) => ({
          nome: jogadores[u]?.nome || "?",
          avatar: jogadores[u]?.avatar || "🙂",
          cor: jogadores[u]?.cor || "#ff4d6d",
          acessorio: jogadores[u]?.acessorio || "nenhum"
        })),
        votantesB: votantesB.map((u) => ({
          nome: jogadores[u]?.nome || "?",
          avatar: jogadores[u]?.avatar || "🙂",
          cor: jogadores[u]?.cor || "#ff4d6d",
          acessorio: jogadores[u]?.acessorio || "nenhum"
        }))
      }
    };
  },

  construirOpcoesFinal(sala, estadoLocalTV) {
    const respostas = sala.ronda?.respostas || {};
    const lista = Object.entries(respostas)
      .filter(([, r]) => r && r.texto)
      .map(([uid, r]) => ({
        id: `fin_${uid}`,
        autorUid: uid,
        texto: r.texto,
        usouAjuda: Boolean(r.usouAjuda)
      }));

    const baralhadas = embaralhar(lista);
    estadoLocalTV.respostasFinal = baralhadas;
    return baralhadas.map((it) => ({
      id: it.id,
      autorUid: it.autorUid,
      texto: it.texto
    }));
  },

  calcularResultadoFinal(sala, estadoLocalTV) {
    const jogadores = sala.jogadores || {};
    const votos = sala.ronda?.votos || {};
    const lista = estadoLocalTV.respostasFinal || [];

    const pontosMedalhaPorId = {};
    const medalhasPorId = {};
    for (const it of lista) {
      pontosMedalhaPorId[it.id] = 0;
      medalhasPorId[it.id] = [];
    }

    for (const [uidVotante, v] of Object.entries(votos)) {
      if (!v) continue;
      const usadasVotante = new Set();
      const atribuicoes = [
        { id: v.ouro, peso: 3, med: "🥇" },
        { id: v.prata, peso: 2, med: "🥈" },
        { id: v.bronze, peso: 1, med: "🥉" }
      ];
      for (const a of atribuicoes) {
        if (!a.id || pontosMedalhaPorId[a.id] === undefined || usadasVotante.has(a.id)) continue;
        const item = lista.find((it) => it.id === a.id);
        if (item && item.autorUid === uidVotante) continue;
        usadasVotante.add(a.id);
        pontosMedalhaPorId[a.id] += a.peso;
        medalhasPorId[a.id].push({
          med: a.med,
          avatar: jogadores[uidVotante]?.avatar || "🙂",
          cor: jogadores[uidVotante]?.cor || "#ff4d6d",
          acessorio: jogadores[uidVotante]?.acessorio || "nenhum",
          nome: jogadores[uidVotante]?.nome || "?"
        });
      }
    }

    const pontosGanhos = {};
    const resumos = {};
    for (const uid of Object.keys(jogadores)) {
      pontosGanhos[uid] = 0;
      resumos[uid] = "Obrigado por jogar a Final à Tuga!";
    }

    const itens = lista
      .map((it) => {
        const pesoTotal = pontosMedalhaPorId[it.id] || 0;
        const pts = Math.round(pesoTotal * 250 * (it.usouAjuda ? 0.5 : 1));
        pontosGanhos[it.autorUid] = pts;
        resumos[it.autorUid] = pts > 0 ? `Final à Tuga: +${pts} pts em medalhas!` : "Sem medalhas na final.";
        return {
          id: it.id,
          texto: it.texto,
          autorUid: it.autorUid,
          autorNome: jogadores[it.autorUid]?.nome || "?",
          autorAvatar: jogadores[it.autorUid]?.avatar || "🎤",
          autorCor: jogadores[it.autorUid]?.cor || "#ff4d6d",
          autorAcessorio: jogadores[it.autorUid]?.acessorio || "nenhum",
          pts,
          medalhas: medalhasPorId[it.id] || []
        };
      })
      .sort((a, b) => a.pts - b.pts);

    return {
      pontosGanhos,
      resumos,
      estatisticasDelta: {},
      revelacaoFinal: { itens }
    };
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const standup = melhorPor("melhorDuelo");
    const goleador = melhorPor("goleadas");
    const maisRapido = melhorPor("respostasRapidas");
    return [
      {
        titulo: "🎤 Rei do Stand-Up",
        avatar: standup.avatar,
        nome: standup.nome,
        detalhe: `Melhor duelo: ${statsSessao[standup.uid]?.melhorDuelo || 0} pts`
      },
      {
        titulo: "🔥 Caçador de Goleadas",
        avatar: goleador.avatar,
        nome: goleador.nome,
        detalhe: `${statsSessao[goleador.uid]?.goleadas || 0} vitórias unânimes`
      },
      {
        titulo: "⚡ Piada Instantânea",
        avatar: maisRapido.avatar,
        nome: maisRapido.nome,
        detalhe: "Sempre o primeiro a mandar a boca"
      }
    ];
  },

  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "ESCREVER") {
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <p class="texto-pergunta-tv">Responde às tuas 2 perguntas no telemóvel!</p>
          <p class="texto-apoio explicacao-verdade">Sê rápido e criativo — vais enfrentar a família em duelos 1 contra 1.</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "ESCREVER_FINAL") {
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <span class="badge-dobro">Final à Tuga · Todos contra todos</span>
          <p class="texto-pergunta-tv explicacao-verdade">${escaparHtml(pub.perguntaFinal || "")}</p>
        </div>
      `;
      return;
    }

    if ((ronda.fase === "VOTAR_DUELO" || ronda.fase === "REVELAR_DUELO") && pub.dueloAtual) {
      const d = pub.dueloAtual;
      const rev = ronda.fase === "REVELAR_DUELO" ? pub.revelacaoDuelo : null;
      const txtA = d.temA ? d.textoA : "Ficou sem palavras...";
      const txtB = d.temB ? d.textoB : "Ficou sem palavras...";

      container.innerHTML = `
        <div class="cartao-pergunta-tv">
          <p class="texto-pergunta-tv">${escaparHtml(d.pergunta)}</p>
        </div>
        <div class="rt-duelo-grelha">
          <article class="rt-duelo-card ${rev && rev.pctA >= rev.pctB && rev.ptsA > 0 ? "is-vencedor" : ""}">
            ${rev && rev.goleadaA ? `<span class="badge-dobro">GOLEADA!</span>` : ""}
            <p class="rt-resposta-txt ${d.temA ? "" : "is-vazia"}">${escaparHtml(txtA)}</p>
            ${rev ? `
              <div class="rt-barra-wrap"><div class="rt-barra-pct" style="--pct:${rev.pctA / 100}"></div></div>
              <div class="rt-duelo-rodape">
                <span class="rt-autor">${avatar3dMiniHtml({ avatar: rev.avatarA, cor: rev.corA, acessorio: rev.acessorioA }, "avatar-3d-med")} ${escaparHtml(rev.nomeA)}</span>
                <span class="rank-pontos mono-tabular">${rev.pctA}% · +${rev.ptsA}</span>
              </div>
              <div class="opcao-tv-etiquetas">
                ${paraLista(rev.votantesA).map((v) => `<span class="etiqueta-votante">${avatar3dMiniHtml(v, "avatar-3d-pill")} ${escaparHtml(v.nome)}</span>`).join("")}
              </div>
            ` : `<span class="meta-etiqueta">Opção A</span>`}
          </article>

          <article class="rt-duelo-card ${rev && rev.pctB >= rev.pctA && rev.ptsB > 0 ? "is-vencedor" : ""}">
            ${rev && rev.goleadaB ? `<span class="badge-dobro">GOLEADA!</span>` : ""}
            <p class="rt-resposta-txt ${d.temB ? "" : "is-vazia"}">${escaparHtml(txtB)}</p>
            ${rev ? `
              <div class="rt-barra-wrap"><div class="rt-barra-pct" style="--pct:${rev.pctB / 100}"></div></div>
              <div class="rt-duelo-rodape">
                <span class="rt-autor">${avatar3dMiniHtml({ avatar: rev.avatarB, cor: rev.corB, acessorio: rev.acessorioB }, "avatar-3d-med")} ${escaparHtml(rev.nomeB)}</span>
                <span class="rank-pontos mono-tabular">${rev.pctB}% · +${rev.ptsB}</span>
              </div>
              <div class="opcao-tv-etiquetas">
                ${paraLista(rev.votantesB).map((v) => `<span class="etiqueta-votante">${avatar3dMiniHtml(v, "avatar-3d-pill")} ${escaparHtml(v.nome)}</span>`).join("")}
              </div>
            ` : `<span class="meta-etiqueta">Opção B</span>`}
          </article>
        </div>
      `;
      if (rev) hidratarAvatares3D(container);
      return;
    }

    if (ronda.fase === "VOTAR_FINAL") {
      const opcoes = paraLista(pub.opcoesFinal);
      container.innerHTML = `
        <div class="cartao-pergunta-tv">
          <p class="texto-pergunta-tv">${escaparHtml(pub.perguntaFinal || "")}</p>
          <p class="texto-apoio explicacao-verdade">Distribui 🥇 Ouro, 🥈 Prata e 🥉 Bronze no teu telemóvel!</p>
        </div>
        <div class="tv-grelha-opcoes">
          ${opcoes.map((op, i) => `
            <div class="cartao-opcao-tv stagger-item" style="--i:${i}">
              <span class="opcao-tv-titulo">${escaparHtml(op.texto)}</span>
            </div>
          `).join("")}
        </div>
      `;
      return;
    }

    if (ronda.fase === "REVELAR_FINAL" && pub.revelacaoFinal) {
      const rev = pub.revelacaoFinal;
      const itensRev = paraLista(rev.itens);
      const passo = rev.passoVisivel ?? itensRev.length;
      const visiveis = itensRev.slice(0, passo);
      const fim = passo >= itensRev.length;

      let grelha = container.querySelector(".tv-grelha-opcoes[data-rt-fin]");
      if (!grelha) {
        container.innerHTML = `
          <div class="cartao-pergunta-tv">
            <p class="texto-pergunta-tv">${escaparHtml(pub.perguntaFinal || "")}</p>
          </div>
          <div class="tv-grelha-opcoes" data-rt-fin="1"></div>
        `;
        grelha = container.querySelector(".tv-grelha-opcoes[data-rt-fin]");
      }

      visiveis.forEach((it, idx) => {
        let card = grelha.querySelector(`[data-fin-id="${cssEscape(it.id)}"]`);
        if (!card) {
          card = document.createElement("article");
          card.className = "cartao-opcao-tv is-novo-reveal";
          card.dataset.finId = it.id;
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">${escaparHtml(it.texto)}</span>
              <span class="opcao-tv-votos-num mono-tabular">+${it.pts} pts</span>
            </div>
            <span class="meta-etiqueta meta-com-avatar">${avatar3dMiniHtml({ avatar: it.autorAvatar, cor: it.autorCor, acessorio: it.autorAcessorio }, "avatar-3d-pill")} ${escaparHtml(it.autorNome)}</span>
            <div class="opcao-tv-etiquetas">
              ${paraLista(it.medalhas).length
                ? paraLista(it.medalhas).map((m) => `<span class="etiqueta-votante">${m.med} ${avatar3dMiniHtml(m, "avatar-3d-pill")} ${escaparHtml(m.nome)}</span>`).join("")
                : `<span class="etiqueta-votante">Sem medalhas</span>`}
            </div>
          `;
          grelha.appendChild(card);
          hidratarAvatares3D(card);
        }
        card.classList.toggle("is-vencedor", Boolean(fim && idx === visiveis.length - 1 && it.pts > 0));
      });
    }
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta, aoEnviarVoto }) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "ESCREVER") {
      if (sala.meuPrivado?.rondaNum !== ronda.numero) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">A preparar perguntas...</h3>
            <p class="m-subtitulo-centro">A sincronizar os teus duelos com a TV.</p>
          </div>
        `;
        return;
      }
      const minhasPerguntas = paraLista(sala.meuPrivado?.perguntasDuelo);
      const jaEnviadas = ronda.respostas?.[meuUid]?.mapa || {};
      const pendenteIdx = minhasPerguntas.findIndex((p) => !jaEnviadas[p.dueloId]);

      if (!minhasPerguntas.length) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Ronda em curso</h3>
            <p class="m-subtitulo-centro">Entraste depois do sorteio dos duelos — vais poder votar já a seguir!</p>
          </div>
        `;
        return;
      }

      if (pendenteIdx === -1) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Respostas enviadas!</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto a família termina de escrever.</p>
          </div>
        `;
        return;
      }

      const atual = minhasPerguntas[pendenteIdx];
      container.innerHTML = `
        <div class="m-pergunta-box">
          <div class="meta-etiqueta">Pergunta ${pendenteIdx + 1} de ${minhasPerguntas.length}</div>
          <div>${escaparHtml(atual.texto)}</div>
        </div>
        <div class="campo-grupo">
          <label class="campo-rotulo" for="inp-rt-resp">A tua resposta mais engraçada</label>
          <input type="text" class="campo-input" id="inp-rt-resp" maxlength="60" placeholder="Escreve aqui..." autocomplete="off">
          <span class="m-contador-chars mono-tabular" id="rt-chars">0 / 60</span>
        </div>
        <p class="msg-erro-inline" id="rt-erro" role="alert"></p>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rt-enviar">Enviar resposta</button>
        <button type="button" class="btn btn-secundario btn-full" id="btn-rt-emergencia">Resposta de emergência (½ pts)</button>
      `;

      const inp = container.querySelector("#inp-rt-resp");
      const chars = container.querySelector("#rt-chars");
      const err = container.querySelector("#rt-erro");
      const btnEnviar = container.querySelector("#btn-rt-enviar");
      const btnEmerg = container.querySelector("#btn-rt-emergencia");

      inp.addEventListener("input", () => {
        chars.textContent = `${inp.value.length} / 60`;
        err.textContent = "";
      });

      let enviando = false;
      const guardar = async (textoBruto, usouAjuda = false) => {
        if (enviando) return;
        const txt = String(textoBruto || "").trim();
        if (txt.length < 2) {
          err.textContent = "Escreve pelo menos 2 letras!";
          return;
        }
        enviando = true;
        btnEnviar.disabled = true;
        btnEmerg.disabled = true;
        const novoMapa = {
          ...jaEnviadas,
          [atual.dueloId]: { texto: txt, usouAjuda }
        };
        const completo = minhasPerguntas.every((p) => Boolean(novoMapa[p.dueloId]));
        try {
          await aoEnviarResposta({ mapa: novoMapa, completo });
        } catch (e) {
          console.warn("Erro ao enviar resposta RT:", e);
          enviando = false;
          btnEnviar.disabled = false;
          btnEmerg.disabled = false;
        }
      };

      btnEnviar.addEventListener("click", () => guardar(inp.value, false));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); guardar(inp.value, false); }
      });
      btnEmerg.addEventListener("click", () => guardar(atual.emergencia, true));
      return;
    }

    if (ronda.fase === "VOTAR_DUELO" && pub.dueloAtual) {
      const d = pub.dueloAtual;
      const totalAtivos = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false).length;
      const souParticipante = d.uidA === meuUid || d.uidB === meuUid;

      if (souParticipante && totalAtivos >= 3) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Estás neste duelo!</h3>
            <p class="m-subtitulo-centro">Olha para a TV e faz figas para ganhar os votos da família.</p>
          </div>
        `;
        return;
      }

      if (ronda.votos && (ronda.votos[meuUid]?.lado === "A" || ronda.votos[meuUid]?.lado === "B")) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Voto enviado</h3>
            <p class="m-subtitulo-centro">Olha para a TV para ver quem venceu o duelo!</p>
          </div>
        `;
        return;
      }

      let votou = false;
      container.innerHTML = `
        <div class="m-pergunta-box">${escaparHtml(d.pergunta)}</div>
        <div class="m-lista-opcoes-texto">
          <button type="button" class="btn-voto-texto rt-btn-duelo" data-lado="A">${escaparHtml(d.textoA)}</button>
          <button type="button" class="btn-voto-texto rt-btn-duelo" data-lado="B">${escaparHtml(d.textoB)}</button>
        </div>
      `;

      container.querySelectorAll(".rt-btn-duelo").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (votou) return;
          votou = true;
          btn.classList.add("is-selecionado");
          container.querySelectorAll(".rt-btn-duelo").forEach((b) => { b.disabled = true; });
          try {
            await aoEnviarVoto({ lado: btn.dataset.lado });
          } catch (e) {
            console.warn("Erro ao votar no duelo:", e);
            votou = false;
            btn.classList.remove("is-selecionado");
            container.querySelectorAll(".rt-btn-duelo").forEach((b) => { b.disabled = false; });
          }
        });
      });
      return;
    }

    if (ronda.fase === "ESCREVER_FINAL") {
      if (ronda.respostas && typeof ronda.respostas[meuUid]?.texto === "string") {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Resposta final enviada!</h3>
            <p class="m-subtitulo-centro">Prepara-te para distribuir as medalhas.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div class="meta-etiqueta">Final à Tuga</div>
          <div>${escaparHtml(pub.perguntaFinal || "")}</div>
        </div>
        <div class="campo-grupo">
          <label class="campo-rotulo" for="inp-rt-fin">A tua resposta final</label>
          <input type="text" class="campo-input" id="inp-rt-fin" maxlength="60" placeholder="Escreve aqui..." autocomplete="off">
          <span class="m-contador-chars mono-tabular" id="rt-fin-chars">0 / 60</span>
        </div>
        <p class="msg-erro-inline" id="rt-fin-erro" role="alert"></p>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rt-fin-enviar">Enviar resposta final</button>
        <button type="button" class="btn btn-secundario btn-full" id="btn-rt-fin-emerg">Resposta de emergência (½ pts)</button>
      `;

      const inp = container.querySelector("#inp-rt-fin");
      const chars = container.querySelector("#rt-fin-chars");
      const err = container.querySelector("#rt-fin-erro");
      const btnEnviar = container.querySelector("#btn-rt-fin-enviar");
      const btnEmerg = container.querySelector("#btn-rt-fin-emerg");

      inp.addEventListener("input", () => {
        chars.textContent = `${inp.value.length} / 60`;
        err.textContent = "";
      });

      let enviando = false;
      const guardar = async (txtBruto, usouAjuda = false) => {
        if (enviando) return;
        const txt = String(txtBruto || "").trim();
        if (txt.length < 2) {
          err.textContent = "Escreve pelo menos 2 letras!";
          return;
        }
        enviando = true;
        btnEnviar.disabled = true;
        btnEmerg.disabled = true;
        try {
          await aoEnviarResposta({ texto: txt, usouAjuda });
        } catch (e) {
          console.warn("Erro ao enviar resposta final RT:", e);
          enviando = false;
          btnEnviar.disabled = false;
          btnEmerg.disabled = false;
        }
      };

      btnEnviar.addEventListener("click", () => guardar(inp.value, false));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); guardar(inp.value, false); }
      });
      btnEmerg.addEventListener("click", () => guardar(pub.emergenciaFinal || "Sem palavras", true));
      return;
    }

    if (ronda.fase === "VOTAR_FINAL") {
      if (ronda.votos && typeof ronda.votos[meuUid]?.ouro === "string") {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Medalhas distribuídas!</h3>
            <p class="m-subtitulo-centro">Olha para a TV para a revelação da Final à Tuga!</p>
          </div>
        `;
        return;
      }

      const opcoes = paraLista(pub.opcoesFinal).filter((op) => op.autorUid !== meuUid);
      // Fix H6: se o jogador foi o único a responder, não bloqueia no ecrã de voto
      if (!opcoes.length) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Sem outras respostas para votar</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto os restantes votam.</p>
          </div>
        `;
        return;
      }

      const maxMedalhas = Math.min(3, opcoes.length);
      const iconesMed = ["🥇", "🥈", "🥉"];
      let ordemEscolhas = [];
      let enviando = false;

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div>Toca por ordem: ${iconesMed.slice(0, maxMedalhas).join(" ")}</div>
          <div class="meta-etiqueta" id="rt-med-status">Escolhe o 🥇 Ouro primeiro</div>
        </div>
        <div class="m-lista-opcoes-texto" id="rt-lista-med">
          ${opcoes.map((op) => `
            <button type="button" class="btn-voto-texto rt-btn-med" data-id="${escaparHtml(op.id)}">
              <span class="rt-med-badge" data-badge-for="${escaparHtml(op.id)}"></span>
              <span>${escaparHtml(op.texto)}</span>
            </button>
          `).join("")}
        </div>
        <div class="vip-opcoes-linha">
          <button type="button" class="btn btn-secundario" id="btn-rt-limpar-med">Limpar escolha</button>
          <button type="button" class="btn btn-primario" id="btn-rt-conf-med" disabled>Confirmar votos</button>
        </div>
      `;

      const statusEl = container.querySelector("#rt-med-status");
      const btnLimpar = container.querySelector("#btn-rt-limpar-med");
      const btnConf = container.querySelector("#btn-rt-conf-med");

      const atualizarUI = () => {
        container.querySelectorAll(".rt-btn-med").forEach((b) => {
          const idx = ordemEscolhas.indexOf(b.dataset.id);
          b.classList.toggle("is-selecionado", idx !== -1);
          const badge = b.querySelector(".rt-med-badge");
          if (badge) badge.textContent = idx !== -1 ? `${iconesMed[idx]} ` : "";
        });
        btnConf.disabled = ordemEscolhas.length < maxMedalhas;
        if (ordemEscolhas.length === 0) statusEl.textContent = "Escolhe o 🥇 Ouro primeiro";
        else if (ordemEscolhas.length === 1 && maxMedalhas > 1) statusEl.textContent = "Agora escolhe a 🥈 Prata";
        else if (ordemEscolhas.length === 2 && maxMedalhas > 2) statusEl.textContent = "Por fim, escolhe o 🥉 Bronze";
        else statusEl.textContent = "Tudo escolhido — confirma os teus votos!";
      };

      container.querySelectorAll(".rt-btn-med").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          const idx = ordemEscolhas.indexOf(id);
          if (idx !== -1) ordemEscolhas.splice(idx, 1);
          else if (ordemEscolhas.length < maxMedalhas) ordemEscolhas.push(id);
          atualizarUI();
        });
      });

      btnLimpar.addEventListener("click", () => {
        ordemEscolhas = [];
        atualizarUI();
      });

      btnConf.addEventListener("click", async () => {
        if (ordemEscolhas.length < maxMedalhas || enviando) return;
        enviando = true;
        btnConf.disabled = true;
        btnLimpar.disabled = true;
        btnConf.textContent = "A enviar...";
        try {
          await aoEnviarVoto({
            ouro: ordemEscolhas[0] || "",
            prata: ordemEscolhas[1] || "",
            bronze: ordemEscolhas[2] || ""
          });
        } catch (e) {
          console.warn("Erro ao enviar medalhas:", e);
          enviando = false;
          btnConf.disabled = false;
          btnLimpar.disabled = false;
          btnConf.textContent = "Confirmar medalhas";
        }
      });
    }
  }
};
