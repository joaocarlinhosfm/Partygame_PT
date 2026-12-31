// ==========================================================================
// JOGO 8 — LEILÃO MALUCO (Leilão ao Vivo de Caixas Mistério + Pistas Secretas)
// ==========================================================================
import { LOTES_LEILAO } from "./dados-perguntas.js";
import { escaparHtml } from "./motor-core.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";
import { agoraServidor, registarFraseUsada } from "./motor-firebase.js";

let seqLocalLeilao = 0;

function escolherLote(usadasSet) {
  let pool = LOTES_LEILAO.filter((l) => !usadasSet.has(l.id));
  let reiniciou = false;
  if (!pool.length) {
    usadasSet.clear();
    pool = [...LOTES_LEILAO];
    reiniciou = true;
  }
  const lote = pool[Math.floor(Math.random() * pool.length)];
  usadasSet.add(lote.id);
  registarFraseUsada("leilao_maluco", lote.id, { limparAntes: reiniciou }).catch(() => {});
  return lote;
}

function escolherEspioes(ativos) {
  if (!ativos.length) return [];
  const copia = [...ativos];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  const quantos = ativos.length >= 4 ? 2 : 1;
  return copia.slice(0, quantos).map((j) => j.uid);
}

export const JOGO_LEILAO_MALUCO = {
  id: "leilao_maluco",
  nome: "Leilão Maluco",
  gerenciaProprioFluxoTV: true,

  obterTotalRondas(config) {
    const r = Number(config.totalRondas || 10);
    return Math.min(12, Math.max(10, r));
  },

  deveMostrarTabela(rondaNum) {
    // Mostra a classificação apenas a meio do leilão (ronda 5) com o dinheiro de cada jogador
    return rondaNum === 5;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config, jogadoresLista, sessaoJogo }) {
    const ativos = jogadoresLista.filter((j) => j.conectado !== false);
    const eFinal = numero === totalRondas;
    const lote = escolherLote(usadasSet);

    if (!sessaoJogo.moedasLeilao || numero === 1) {
      sessaoJogo.moedasLeilao = {};
      sessaoJogo.caixasLeilao = {};
    }
    const saldosMoedas = {};
    const caixasGanhas = {};
    for (const j of jogadoresLista) {
      if (sessaoJogo.moedasLeilao[j.uid] === undefined) {
        sessaoJogo.moedasLeilao[j.uid] = 2000;
      }
      if (sessaoJogo.caixasLeilao[j.uid] === undefined) {
        sessaoJogo.caixasLeilao[j.uid] = 0;
      }
      saldosMoedas[j.uid] = sessaoJogo.moedasLeilao[j.uid];
      caixasGanhas[j.uid] = sessaoJogo.caixasLeilao[j.uid];
    }

    const espioes = escolherEspioes(ativos);
    const mapaPrivado = {};
    for (const j of ativos) {
      const temPista = espioes.includes(j.uid);
      mapaPrivado[j.uid] = {
        rondaNum: numero,
        temPistaSecreta: temPista,
        textoPista: temPista ? lote.pistaSecreta : ""
      };
    }

    const tempoMarteloMs = config.modoJogo === "turbo" ? 4200 : 5800;

    return {
      mapaPrivado,
      estadoLocalTV: {
        lote,
        eFinal,
        tempoMarteloMs,
        inicioLeilaoMs: 0,
        restanteMarteloMs: tempoMarteloMs,
        ultimoTickMs: 0,
        lanceAtual: 0,
        licitadorAtualUid: "",
        licitadorAnteriorUid: "",
        totalLances: 0,
        saldosMoedas,
        caixasGanhas,
        espioes,
        ultimoSeqPorUid: {},
        aProcessarLance: false,
        finalizado: false,
        faseMartelo: "ABERTO",
        anunciouDisputa: false,
        mapaPrivado
      },
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: "LM_INTRO",
        terminaEm: agoraServidor() + 4500,
        duracaoSeg: 5,
        perguntaId: lote.id,
        dadosPublicos: {
          loteAtual: {
            id: lote.id,
            icone: lote.icone,
            nome: lote.nome,
            dicaPublica: lote.dicaPublica
          },
          lanceAtual: 0,
          licitadorAtualUid: "",
          licitadorAtualNome: "",
          saldosMoedas,
          caixasGanhas,
          faseMartelo: "ABERTO",
          avisoCentro: "Atenção ao próximo lote!",
          totalLances: 0,
          revelacao: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  garantirPrivadoJogadores(ctx, sala) {
    const st = ctx.estadoLocal;
    if (!st || !st.mapaPrivado) return;
    const rondaNum = sala?.ronda?.numero || 1;
    if (!st.privadoEnviadoSet) st.privadoEnviadoSet = new Set();
    for (const [uid, j] of Object.entries(sala?.jogadores || {})) {
      if (!j || j.conectado === false) continue;
      if (!st.privadoEnviadoSet.has(uid) && st.mapaPrivado[uid]) {
        st.privadoEnviadoSet.add(uid);
        ctx.definirPrivadoJogador?.(uid, { ...st.mapaPrivado[uid], rondaNum });
      }
    }
  },

  iniciarRondaTV(ctx) {
    const st = ctx.estadoLocal;
    ctx.ocultarTimer();
    ctx.audio.tocar("revelar");
    ctx.toze.falarEvento("lm_inicio");

    const gen = ctx.timers.geracao;
    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      st.inicioLeilaoMs = performance.now();
      st.ultimoTickMs = st.inicioLeilaoMs;
      st.restanteMarteloMs = st.tempoMarteloMs;
      await ctx.atualizarRonda({
        fase: "LM_LICITACAO",
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          faseMartelo: "ABERTO",
          avisoCentro: "Leilão aberto! Façam os vossos lances!"
        }
      });
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      this.iniciarLoopMartelo(ctx);
    }, 4500);
  },

  iniciarLoopMartelo(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.finalizado) return;
    const gen = ctx.timers.geracao;

    const tick = async () => {
      if (ctx.timers.geracao !== gen || st.finalizado) return;
      const sala = ctx.obterSala();
      if (sala?.meta?.estado !== "RONDA") return;

      if (sala.meta.pausado) {
        st.ultimoTickMs = performance.now();
        ctx.timers.agendar(tick, 200);
        return;
      }

      const agora = performance.now();
      const dt = Math.min(400, Math.max(0, agora - (st.ultimoTickMs || agora)));
      st.ultimoTickMs = agora;
      st.restanteMarteloMs = Math.max(0, st.restanteMarteloMs - dt);

      // Limite de segurança de 35s por lote
      if (agora - st.inicioLeilaoMs > 35000 && st.restanteMarteloMs > 3000) {
        st.restanteMarteloMs = 3000;
      }

      const novoMartelo = st.restanteMarteloMs <= 1600
        ? "DUAS"
        : st.restanteMarteloMs <= 3400
          ? "UMA"
          : "ABERTO";

      if (novoMartelo !== st.faseMartelo && st.lanceAtual > 0) {
        st.faseMartelo = novoMartelo;
        ctx.audio.tocar("tick");
        const aviso = novoMartelo === "DUAS" ? "Dou-lhe duas...!! 🔨" : "Dou-lhe uma... 🔨";
        ctx.atualizarRonda({
          dadosPublicos: {
            ...(sala.ronda?.dadosPublicos || {}),
            faseMartelo: novoMartelo,
            avisoCentro: aviso
          }
        }).catch(() => {});
      }

      if (st.restanteMarteloMs <= 0) {
        await this.fecharLote(ctx);
        return;
      }

      ctx.timers.agendar(tick, 180);
    };

    ctx.timers.agendar(tick, 180);
  },

  async aoSaltarFase(ctx) {
    const st = ctx.estadoLocal;
    if (!st) return false;
    ctx.timers.limparTudo();
    if (!st.finalizado) {
      await this.fecharLote(ctx);
      return true;
    }
    ctx.mostrarTabelaIntermedia();
    return true;
  },

  aoAtualizarTV(ctx, sala) {
    const st = ctx.estadoLocal;
    if (!st) return;

    this.garantirPrivadoJogadores(ctx, sala);

    const ronda = sala.ronda || {};
    const pub = ronda.dadosPublicos || {};
    const chaveRender = `${ronda.numero}|${ronda.fase}|${pub.lanceAtual}|${pub.licitadorAtualUid}|${pub.faseMartelo}|${pub.revelacao ? 1 : 0}`;
    ctx.renderSeMudou(chaveRender, () => {
      this.renderTV(ctx.palcoJogo || document.getElementById("tv-palco-jogo"), sala);
    });

    if (st.finalizado || st.aProcessarLance) return;

    const resps = ronda.respostas || {};
    if (ronda.fase !== "LM_LICITACAO") {
      // Descarta seq enviados fora de LM_LICITACAO (ex.: pré-leilão em LM_INTRO)
      for (const [uid, cmd] of Object.entries(resps)) {
        if (cmd?.seq && (st.ultimoSeqPorUid[uid] || 0) < cmd.seq) {
          st.ultimoSeqPorUid[uid] = cmd.seq;
        }
      }
      return;
    }

    for (const [uid, cmd] of Object.entries(resps)) {
      if (!cmd || !cmd.seq) continue;
      if ((st.ultimoSeqPorUid[uid] || 0) >= cmd.seq) continue;
      st.ultimoSeqPorUid[uid] = cmd.seq;

      if (cmd.tipo === "LANCE") {
        const saldo = st.saldosMoedas[uid] ?? 0;
        const val = Math.min(saldo, Math.round(Number(cmd.valor) || 0));
        if (val <= st.lanceAtual || val <= 0) continue;
        this.processarLance(ctx, uid, val);
        break;
      }
    }
  },

  async processarLance(ctx, uid, valorBruto) {
    const st = ctx.estadoLocal;
    if (!st || st.aProcessarLance || st.finalizado) return;
    st.aProcessarLance = true;
    try {
      const saldo = st.saldosMoedas[uid] ?? 0;
      const valor = Math.min(saldo, Math.round(valorBruto));
      if (valor <= st.lanceAtual || valor <= 0) return;

      const sala = ctx.obterSala();
      const nome = sala.jogadores?.[uid]?.nome || "Jogador";
      st.licitadorAnteriorUid = st.licitadorAtualUid;
      st.licitadorAtualUid = uid;
      st.lanceAtual = valor;
      st.totalLances += 1;
      st.restanteMarteloMs = st.tempoMarteloMs;
      st.faseMartelo = "ABERTO";

      ctx.audio.tocar("martelo");

      if (st.totalLances >= 4 && !st.anunciouDisputa && st.licitadorAnteriorUid && st.licitadorAnteriorUid !== uid) {
        st.anunciouDisputa = true;
        const nomeAnt = sala.jogadores?.[st.licitadorAnteriorUid]?.nome || "Alguém";
        ctx.toze.falarEvento("lm_disputa", { nomeA: nome, nomeB: nomeAnt });
      }

      await ctx.atualizarRonda({
        dadosPublicos: {
          ...(sala.ronda?.dadosPublicos || {}),
          lanceAtual: valor,
          licitadorAtualUid: uid,
          licitadorAtualNome: nome,
          totalLances: st.totalLances,
          faseMartelo: "ABERTO",
          avisoCentro: `🔨 ${nome} oferece ${valor} moedas!`
        }
      });
    } finally {
      st.aProcessarLance = false;
    }
  },

  async fecharLote(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.finalizado) return;
    st.finalizado = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    const jogadores = sala.jogadores || {};
    const lote = st.lote;
    const vencedorUid = st.licitadorAtualUid;
    const precoPago = st.lanceAtual;

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};
    let revelacao;

    if (!vencedorUid || precoPago <= 0) {
      revelacao = {
        semLances: true,
        nome: "",
        precoPago: 0,
        valorReal: lote.valor,
        lucro: 0,
        descricao: lote.revelacao,
        tipo: lote.tipo
      };
      for (const uid of Object.keys(jogadores)) {
        const pontosAtuais = Number(jogadores[uid]?.pontos || 0);
        const saldoFinal = st.saldosMoedas[uid] ?? 0;
        pontosGanhos[uid] = saldoFinal - pontosAtuais;
        resumos[uid] = `Ninguém licitou. Saldo atual: ${saldoFinal} moedas.`;
        estatisticasDelta[uid] = {};
      }
      ctx.audio.tocar("mentira");
      ctx.toze.falarEvento("lm_sem_lances");
    } else {
      const nomeVenc = jogadores[vencedorUid]?.nome || "Jogador";
      if (!ctx.sessaoJogo.segurosLeilao) ctx.sessaoJogo.segurosLeilao = {};
      if (!ctx.sessaoJogo.dobroLeilao) ctx.sessaoJogo.dobroLeilao = {};

      let valorReal = st.eFinal && lote.valor > 0 ? Math.round(lote.valor * 1.5) : lote.valor;
      let detalheExtra = "";

      // Consome Seguro da Sorte se cair numa armadilha
      if (valorReal < 0 && (ctx.sessaoJogo.segurosLeilao[vencedorUid] || 0) > 0) {
        ctx.sessaoJogo.segurosLeilao[vencedorUid] -= 1;
        valorReal = 0;
        detalheExtra = " (🛡️ Seguro anulou a armadilha!)";
      }

      // Consome Ficha Dourada 2× na próxima caixa positiva
      if (valorReal > 0 && ctx.sessaoJogo.dobroLeilao[vencedorUid]) {
        ctx.sessaoJogo.dobroLeilao[vencedorUid] = false;
        valorReal *= 2;
        detalheExtra = " (✨ Ficha 2× duplicou o valor!)";
      }

      // Ativa efeitos especiais da caixa ganha
      let vitimaImpostoUid = "";
      let valorImposto = 0;
      if (lote.tipo === "seguro") {
        ctx.sessaoJogo.segurosLeilao[vencedorUid] = (ctx.sessaoJogo.segurosLeilao[vencedorUid] || 0) + 1;
      } else if (lote.tipo === "dobro_proxima") {
        ctx.sessaoJogo.dobroLeilao[vencedorUid] = true;
      } else if (lote.tipo === "imposto") {
        const outros = Object.keys(jogadores).filter((u) => u !== vencedorUid);
        if (outros.length) {
          outros.sort((a, b) => (st.saldosMoedas[b] || 0) - (st.saldosMoedas[a] || 0));
          vitimaImpostoUid = outros[0];
          valorImposto = Math.min(200, st.saldosMoedas[vitimaImpostoUid] || 0);
          if (valorImposto > 0) {
            st.saldosMoedas[vitimaImpostoUid] = Math.max(0, (st.saldosMoedas[vitimaImpostoUid] || 0) - valorImposto);
            ctx.sessaoJogo.moedasLeilao[vitimaImpostoUid] = st.saldosMoedas[vitimaImpostoUid];
            valorReal += valorImposto;
            detalheExtra = ` (💸 Cobrou ${valorImposto} a ${jogadores[vitimaImpostoUid]?.nome || "líder"}!)`;
          }
        }
      }

      const lucro = valorReal - precoPago;
      const novoSaldo = Math.max(0, (st.saldosMoedas[vencedorUid] || 0) - precoPago + Math.max(0, valorReal));
      st.saldosMoedas[vencedorUid] = novoSaldo;
      st.caixasGanhas[vencedorUid] = (st.caixasGanhas[vencedorUid] || 0) + 1;
      ctx.sessaoJogo.moedasLeilao[vencedorUid] = novoSaldo;
      ctx.sessaoJogo.caixasLeilao[vencedorUid] = st.caixasGanhas[vencedorUid];

      revelacao = {
        semLances: false,
        vencedorUid,
        nome: nomeVenc,
        precoPago,
        valorReal,
        lucro,
        descricao: `${lote.revelacao}${detalheExtra}`,
        tipo: lote.tipo
      };

      for (const uid of Object.keys(jogadores)) {
        estatisticasDelta[uid] = {};
        const pontosAtuais = Number(jogadores[uid]?.pontos || 0);
        const saldoFinal = st.saldosMoedas[uid] ?? 0;
        pontosGanhos[uid] = saldoFinal - pontosAtuais;
        if (uid === vencedorUid) {
          resumos[uid] = (lucro >= 0
            ? `Ganhaste "${lote.nome}"! Saldo: ${saldoFinal} moedas (+${lucro}).`
            : `Pagaste ${precoPago} por "${lote.nome}" (${valorReal}). Saldo: ${saldoFinal} moedas.`) + detalheExtra;
        } else if (uid === vitimaImpostoUid && valorImposto > 0) {
          resumos[uid] = `💸 ${nomeVenc} cobrou-te ${valorImposto} moedas de imposto! Saldo: ${saldoFinal} moedas.`;
        } else {
          resumos[uid] = `${nomeVenc} levou "${lote.nome}". Saldo: ${saldoFinal} moedas.`;
        }
      }

      if (lucro >= 200 || lote.tipo === "seguro" || lote.tipo === "dobro_proxima" || lote.tipo === "imposto") {
        ctx.audio.tocar("verdade");
        ctx.fx.lancarConfetis(55);
        ctx.toze.falarEvento("lm_lucro", { nome: nomeVenc, preco: precoPago, valor: valorReal });
      } else {
        ctx.audio.tocar("bancarrota");
        ctx.toze.falarEvento("lm_roubo", { nome: nomeVenc, preco: precoPago, valor: valorReal });
      }
    }

    try {
      await ctx.aplicarPontosRonda({ pontosGanhos, resumos, estatisticasDelta });
    } catch (e) {
      console.error("Erro ao aplicar saldos Leilão Maluco:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    await ctx.atualizarRonda({
      fase: "LM_REVELACAO",
      dadosPublicos: {
        ...(ctx.obterSala()?.ronda?.dadosPublicos || sala.ronda?.dadosPublicos || {}),
        saldosMoedas: { ...st.saldosMoedas },
        caixasGanhas: { ...st.caixasGanhas },
        faseMartelo: vencedorUid ? "VENDIDO" : "SEM_LANCES",
        revelacao,
        avisoCentro: vencedorUid
          ? `🔨 VENDIDO a ${revelacao.nome} por ${precoPago} moedas!`
          : "Ninguém licitou — lote descartado!"
      }
    });

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.timers.agendar(() => {
      if (ctx.timers.geracao !== gen) return;
      ctx.mostrarTabelaIntermedia();
    }, 7600);
  },

  calcularPremios(ordenados) {
    const rico = ordenados[0] || { avatar: "💰", nome: "?", pontos: 0 };
    const vice = ordenados[1] || rico;
    return [
      { titulo: "🏆 Magnata da Sala", avatar: rico.avatar, nome: rico.nome, detalhe: `Venceu com 🪙 ${rico.pontos || 0} moedas` },
      { titulo: "🎭 Rei do Blefe", avatar: vice.avatar, nome: vice.nome, detalhe: `2.º lugar com 🪙 ${vice.pontos || 0} moedas` }
    ];
  },

  renderTV(container, sala) {
    if (!container || !sala?.ronda) return;
    const ronda = sala.ronda;
    const pub = ronda.dadosPublicos || {};
    const lote = pub.loteAtual || { icone: "📦", nome: "Caixa Mistério", dicaPublica: "" };
    const rev = pub.revelacao;
    const listaJog = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);
    const saldos = pub.saldosMoedas || {};

    container.innerHTML = `
      <div class="lm-palco ${pub.faseMartelo === "DUAS" ? "is-urgente" : ""}">
        <div class="lm-lote-cartao ${rev ? "is-revelado" : ""}">
          <div class="lm-lote-icone">${escaparHtml(lote.icone)}</div>
          <h3 class="lm-lote-nome">${escaparHtml(lote.nome)}</h3>
          <p class="lm-lote-dica">${escaparHtml(lote.dicaPublica)}</p>

          ${rev ? `
            <div class="lm-revelacao-bloco is-${escaparHtml(rev.tipo || "justo")}">
              <span class="rotulo-campo">${rev.semLances ? "Sem comprador" : `Vendido a ${escaparHtml(rev.nome)} por ${rev.precoPago} moedas`}</span>
              <strong class="lm-valor-real">Valor real: ${rev.valorReal} moedas</strong>
              <p>${escaparHtml(rev.descricao)}</p>
              ${!rev.semLances ? `<span class="badge-aviso">${rev.lucro >= 0 ? `Lucro +${rev.lucro}` : `Prejuízo ${rev.lucro}`}</span>` : ""}
            </div>
          ` : `
            <div class="lm-lance-placar ${pub.lanceAtual > 0 ? "is-pop" : ""}">
              <span class="rotulo-campo">${pub.licitadorAtualNome ? `Maior lance: ${escaparHtml(pub.licitadorAtualNome)}` : "Lance atual"}</span>
              <div class="lm-lance-num mono-tabular">${pub.lanceAtual || 0} <small>moedas</small></div>
              <p class="lm-martelo-texto">${escaparHtml(pub.avisoCentro || "")}</p>
            </div>
          `}
        </div>

        <div class="lm-carteiras">
          ${listaJog.map((j) => `
            <div class="lm-carteira-chip ${j.uid === pub.licitadorAtualUid ? "is-lider" : ""}">
              ${avatar3dMiniHtml(j, "avatar-3d-pill")}
              <span>${escaparHtml(j.nome)}</span>
              <strong class="mono-tabular">🪙 ${saldos[j.uid] ?? 2000}</strong>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    hidratarAvatares3D(container);
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta }) {
    const pub = sala.ronda?.dadosPublicos || {};
    const rondaNum = sala.ronda?.numero || 0;
    const fase = sala.ronda?.fase || "";
    const licitacaoAberta = fase === "LM_LICITACAO";
    const meuSaldo = (pub.saldosMoedas || {})[meuUid] ?? 2000;
    const lanceAtual = pub.lanceAtual || 0;
    const souMaior = pub.licitadorAtualUid === meuUid;
    const priv = sala.meuPrivado || {};
    const temPista = Boolean(priv.temPistaSecreta && priv.textoPista);

    // Repõe estado de ultrapassagem ao mudar de ronda ou sem lances
    if (window.__lmUltimaRonda !== rondaNum || lanceAtual === 0) {
      window.__lmUltimaRonda = rondaNum;
      window.__lmEraMaior = false;
    }
    const foiUltrapassado = Boolean(window.__lmEraMaior && !souMaior && lanceAtual > 0 && licitacaoAberta);
    window.__lmEraMaior = souMaior;
    if (foiUltrapassado) {
      navigator.vibrate?.([70, 40, 70]);
    }

    const enviarLance = (valor) => {
      if (!licitacaoAberta) return;
      const seqSala = sala.ronda?.respostas?.[meuUid]?.seq || 0;
      seqLocalLeilao = Math.max(seqLocalLeilao, seqSala) + 1;
      navigator.vibrate?.(45);
      aoEnviarResposta({ tipo: "LANCE", valor, seq: seqLocalLeilao, ts: agoraServidor() });
    };

    const opcoes = [
      { label: "+50", valor: lanceAtual + 50 },
      { label: "+100", valor: lanceAtual + 100 },
      { label: "+250", valor: lanceAtual + 250 },
      { label: "ALL-IN", valor: meuSaldo }
    ];

    container.innerHTML = `
      <div class="lm-mob-wrap">
        <div class="lm-mob-saldo">
          <span>As tuas moedas</span>
          <strong class="mono-tabular">🪙 ${meuSaldo}</strong>
        </div>

        ${foiUltrapassado ? `<div class="lm-alerta-ultrapassado">⚡ Ultrapassaram o teu lance!</div>` : ""}

        ${temPista ? `
          <div class="lm-pista-secreta">
            <span class="rotulo-campo">🤫 Pista Secreta (só tu vês!)</span>
            <p>${escaparHtml(priv.textoPista)}</p>
          </div>
        ` : `
          <p class="nota-discreta">Sem pista secreta neste lote — observa a cara dos outros!</p>
        `}

        <div class="lm-mob-atual ${souMaior ? "is-meu" : ""}">
          <span>${souMaior ? "✅ Tens o maior lance!" : (pub.licitadorAtualNome ? `Maior lance: ${escaparHtml(pub.licitadorAtualNome)}` : "Sem lances ainda")}</span>
          <strong class="mono-tabular">${lanceAtual} moedas</strong>
        </div>

        <div class="lm-botoes-lance">
          ${opcoes.map((o) => {
            const invalido = !licitacaoAberta || o.valor <= lanceAtual || o.valor > meuSaldo || souMaior;
            return `
              <button type="button" class="btn ${o.label === "ALL-IN" ? "btn-primario" : "btn-secundario"} lm-btn-lance" data-valor="${o.valor}" ${invalido ? "disabled" : ""}>
                <span>${o.label}</span>
                <small class="mono-tabular">${o.valor}</small>
              </button>
            `;
          }).join("")}
        </div>
      </div>
    `;

    container.querySelectorAll(".lm-btn-lance:not(:disabled)").forEach((btn) => {
      btn.addEventListener("click", () => enviarLance(Number(btn.dataset.valor)));
    });
  }
};
