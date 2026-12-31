// ==========================================================================
// JOGO 4 — RABISCO MALUCO (Desenho Sem Borracha — Módulo Plug-in Completo)
// ==========================================================================
import { EXPRESSOES_RABISCO_MALUCO } from "./dados-perguntas.js";
import {
  normalizarTexto,
  limparExibicaoMentira,
  hashCurto,
  embaralhar,
  escaparHtml,
  cssEscape,
  prefereMovimentoReduzido,
  paraLista
} from "./motor-core.js";
import { agoraServidor, registarFrasesUsadas } from "./motor-firebase.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";

const PARES_CORES = [
  ["#e11d48", "#1e3a8a"],
  ["#059669", "#a21caf"],
  ["#ea580c", "#3730a3"],
  ["#0284c7", "#be123c"],
  ["#7c3aed", "#15803d"],
  ["#b45309", "#0f766e"],
  ["#db2777", "#1d4ed8"],
  ["#dc2626", "#047857"]
];

const LOGICO = 300;
const MAX_PONTOS = 850;
const DIST_MIN = 4;

let replayAtivo = { rafId: 0, chave: "" };
let autoEnvioTimerId = 0;

export function resetarReplayDesenho() {
  cancelAnimationFrame(replayAtivo.rafId);
  replayAtivo = { rafId: 0, chave: "" };
}

export function limparTimerAutoDesenho() {
  clearTimeout(autoEnvioTimerId);
  autoEnvioTimerId = 0;
}

function desserializarTracos(bruto) {
  if (!bruto) return [];
  let lista = bruto;
  if (typeof bruto === "string") {
    try { lista = JSON.parse(bruto); } catch { return []; }
  }
  return paraLista(lista)
    .map((t) => paraLista(t).map(Number))
    .filter((t) => t.length >= 3 && t.every((n) => Number.isFinite(n)));
}

function calcularDuracaoReplayMs(totalPts) {
  return Math.round(Math.max(2600, Math.min(4600, 1800 + totalPts * 18)));
}

function desenharTracosAte(ctx, listaTracos, cores, limitePontos, mostrarPonta = false) {
  ctx.save();
  ctx.fillStyle = "#faf8f5";
  ctx.fillRect(0, 0, LOGICO, LOGICO);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = 6.2;

  let desenhados = 0;
  let pontaX = null;
  let pontaY = null;
  let pontaCor = null;

  for (const traco of listaTracos) {
    const cor = cores[traco[0]] || cores[0] || "#1e293b";
    ctx.strokeStyle = cor;
    ctx.fillStyle = cor;

    const totalPts = Math.floor((traco.length - 1) / 2);
    if (totalPts <= 0) continue;

    if (totalPts === 1) {
      if (desenhados >= limitePontos) break;
      const x = traco[1];
      const y = traco[2];
      ctx.beginPath();
      ctx.arc(x, y, 3.1, 0, Math.PI * 2);
      ctx.fill();
      desenhados += 1;
      pontaX = x;
      pontaY = y;
      pontaCor = cor;
      continue;
    }

    const rest = limitePontos - desenhados;
    if (rest <= 0) break;

    const ptsCheios = Math.min(totalPts, Math.floor(rest));
    const fracao = rest - Math.floor(rest);

    const x0 = traco[1];
    const y0 = traco[2];

    ctx.beginPath();
    ctx.moveTo(x0, y0);

    if (ptsCheios <= 1) {
      // Interpola suavemente logo no primeiro segmento
      const x1 = traco[3];
      const y1 = traco[4];
      const tx = x0 + (x1 - x0) * Math.max(0, Math.min(1, rest - 0));
      const ty = y0 + (y1 - y0) * Math.max(0, Math.min(1, rest - 0));
      ctx.lineTo(tx, ty);
      ctx.stroke();
      pontaX = tx;
      pontaY = ty;
      pontaCor = cor;
      desenhados = limitePontos;
      break;
    }

    // Curvas quadráticas pelos pontos médios para traços limpos e orgânicos
    for (let i = 1; i < ptsCheios - 1; i++) {
      const xi = traco[1 + i * 2];
      const yi = traco[2 + i * 2];
      const xNext = traco[1 + (i + 1) * 2];
      const yNext = traco[2 + (i + 1) * 2];
      const midX = (xi + xNext) * 0.5;
      const midY = (yi + yNext) * 0.5;
      ctx.quadraticCurveTo(xi, yi, midX, midY);
    }

    const lastIdx = ptsCheios - 1;
    let endX = traco[1 + lastIdx * 2];
    let endY = traco[2 + lastIdx * 2];

    if (ptsCheios < totalPts && fracao > 0) {
      const nextX = traco[1 + ptsCheios * 2];
      const nextY = traco[2 + ptsCheios * 2];
      endX = endX + (nextX - endX) * fracao;
      endY = endY + (nextY - endY) * fracao;
    }

    ctx.lineTo(endX, endY);
    ctx.stroke();

    pontaX = endX;
    pontaY = endY;
    pontaCor = cor;
    desenhados += ptsCheios;
    if (ptsCheios < totalPts) break;
  }

  if (mostrarPonta && pontaX !== null && pontaY !== null) {
    ctx.beginPath();
    ctx.arc(pontaX, pontaY, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = pontaCor || "#1e293b";
    ctx.globalAlpha = 0.28;
    ctx.fill();
  }

  ctx.restore();
}

function contarPontosTracos(listaTracos) {
  let total = 0;
  for (const t of listaTracos) {
    total += Math.floor((t.length - 1) / 2);
  }
  return total;
}

function renderizarCanvasTV(canvas, tracos, cores, animarReplay, chaveUnica) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const px = Math.round(LOGICO * dpr);
  if (canvas.width !== px || canvas.height !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const listaTracos = desserializarTracos(tracos);
  const totalPts = Math.max(1, contarPontosTracos(listaTracos));
  if (!animarReplay || prefereMovimentoReduzido()) {
    resetarReplayDesenho();
    desenharTracosAte(ctx, listaTracos, cores, totalPts, false);
    return;
  }

  if (replayAtivo.chave === chaveUnica) return;
  resetarReplayDesenho();
  replayAtivo.chave = chaveUnica;

  const duracaoMs = calcularDuracaoReplayMs(totalPts);
  const inicio = performance.now();

  const step = (agora) => {
    if (replayAtivo.chave !== chaveUnica) return;
    const t = Math.min(1, (agora - inicio) / duracaoMs);
    // Ease-in-out suave para começar e terminar o traço sem solavancos
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const ptsAgora = Math.max(0.05, totalPts * ease);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    desenharTracosAte(ctx, listaTracos, cores, t >= 1 ? totalPts : ptsAgora, t < 1);
    if (t < 1) {
      replayAtivo.rafId = requestAnimationFrame(step);
    }
  };

  replayAtivo.rafId = requestAnimationFrame(step);
}

export const JOGO_RABISCO_MALUCO = {
  id: "rabisco_maluco",
  nome: "Rabisco Maluco",

  obterTotalRondas(config, ativosCount) {
    return ativosCount <= 4 ? 4 : 3;
  },

  escolherExpressoes(quantidade, usadasSet, filtro) {
    let pool = EXPRESSOES_RABISCO_MALUCO.filter((e) => {
      if (filtro === "familia" && e.modo !== "familia") return false;
      return !usadasSet.has(e.id);
    });
    let reiniciou = false;
    if (pool.length < quantidade) {
      usadasSet.clear();
      pool = EXPRESSOES_RABISCO_MALUCO.filter((e) => filtro !== "familia" || e.modo === "familia");
      reiniciou = true;
    }
    const baralhado = embaralhar(pool);
    const selecionadas = [];
    for (let i = 0; i < quantidade; i++) {
      const item = baralhado[i % baralhado.length];
      usadasSet.add(item.id);
      selecionadas.push(item);
    }
    registarFrasesUsadas("rabisco_maluco", selecionadas.map((e) => e.id), { limparAntes: reiniciou }).catch(() => {});
    return selecionadas;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config, jogadoresLista }) {
    const ativos = (jogadoresLista || []).filter((j) => j.conectado !== false);
    const expressoes = this.escolherExpressoes(Math.max(1, ativos.length), usadasSet, config.filtro);
    const eFinal = numero === totalRondas && totalRondas > 1;
    const tempoDesenhar = config.modoFamilia ? 90 : 60;
    const tempoInventar = config.modoFamilia ? 52 : 35;
    const tempoVotar = config.modoFamilia ? 38 : 25;

    const promptsPorUid = {};
    const coresPorUid = {};
    const mapaPrivado = {};

    ativos.forEach((j, idx) => {
      const exp = expressoes[idx];
      const cores = PARES_CORES[(idx + numero * 2) % PARES_CORES.length];
      promptsPorUid[j.uid] = exp;
      coresPorUid[j.uid] = cores;
      // Cada jogador só recebe a sua própria expressão em salas/$sala/privado/$uid (C2)
      mapaPrivado[j.uid] = { rondaNum: numero, promptDesenho: exp.texto, cores };
    });

    return {
      estadoLocalTV: {
        promptsPorUid,
        coresPorUid,
        usadasSet,
        privSet: new Set(ativos.map((j) => j.uid)),
        desenhos: [],
        indiceObra: 0,
        opcoesCompletas: [],
        tempoDesenhar,
        tempoInventar,
        tempoVotar,
        eFinal,
        totalRondas
      },
      mapaPrivado,
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: "DESENHAR",
        terminaEm: agoraServidor() + tempoDesenhar * 1000,
        duracaoSeg: tempoDesenhar,
        perguntaId: `rm_ciclo_${numero}`,
        dadosPublicos: {
          obraAtual: null,
          opcoesVotacao: [],
          revelacao: null
        },
        respostas: {},
        votos: {}
      }
    };
  },

  garantirPrivadoJogadores(ctx, sala) {
    const st = ctx.estadoLocal;
    const ronda = sala?.ronda;
    if (!st || !ronda || ronda.fase !== "DESENHAR" || typeof ctx.definirPrivadoJogador !== "function") return;
    if (!st.privSet) st.privSet = new Set(Object.keys(st.promptsPorUid || {}));

    const jogadores = sala.jogadores || {};
    for (const [uid, j] of Object.entries(jogadores)) {
      if (!j || j.conectado === false || st.privSet.has(uid)) continue;
      st.privSet.add(uid);

      let exp = st.promptsPorUid[uid];
      let cores = st.coresPorUid[uid];
      if (!exp) {
        const novas = this.escolherExpressoes(1, st.usadasSet || new Set(), ctx.config?.filtro);
        exp = novas[0];
        if (!exp) continue;
        const idxCor = (st.privSet.size + ronda.numero * 2) % PARES_CORES.length;
        cores = PARES_CORES[idxCor];
        st.promptsPorUid[uid] = exp;
        st.coresPorUid[uid] = cores;
      }

      ctx.definirPrivadoJogador(uid, {
        rondaNum: ronda.numero,
        promptDesenho: exp.texto,
        cores
      }).catch((e) => {
        console.warn("Erro ao reenviar prompt privado (Rabisco):", e);
        st.privSet.delete(uid);
      });
    }
  },

  iniciarRondaTV(ctx) {
    resetarReplayDesenho();
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    ctx.iniciarTemporizadorFase(ctx.estadoLocal.tempoDesenhar * 1000, () => this.iniciarExposicao(ctx));
  },

  async iniciarExposicao(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.exposicaoIniciada) return;
    st.exposicaoIniciada = true;
    ctx.timers.limparTudo();

    let sala = ctx.obterSala();
    if (sala?.meta?.estado !== "RONDA") return;

    // Margem de 900ms para receber auto-envios dos telemóveis em caso de diferença de relógio
    const totalEsperado = Object.keys(st.promptsPorUid || {}).length;
    const jaRecebidos = Object.keys(sala.ronda?.respostas || {}).length;
    if (jaRecebidos < totalEsperado) {
      const ok = await ctx.esperar(900);
      if (!ok) return;
      sala = ctx.obterSala();
    }

    const respostas = sala?.ronda?.respostas || {};
    const desenhos = [];

    for (const [uid, exp] of Object.entries(st.promptsPorUid || {})) {
      const r = respostas[uid];
      const tracosLimpos = desserializarTracos(r?.tracos);
      if (!r || r.vazio || !tracosLimpos.length) continue;
      desenhos.push({
        autorUid: uid,
        expressao: exp,
        cores: st.coresPorUid[uid] || PARES_CORES[0],
        tracos: tracosLimpos
      });
    }

    if (!desenhos.length) {
      ctx.toze.falarEvento("tempo_esgotado");
      const ok = await ctx.esperar(1800);
      if (ok) ctx.mostrarTabelaIntermedia();
      return;
    }

    st.desenhos = desenhos;
    st.indiceObra = 0;
    await this.apresentarProximaObra(ctx);
  },

  async apresentarProximaObra(ctx) {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    resetarReplayDesenho();
    const st = ctx.estadoLocal;
    if (!st || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    if (st.indiceObra >= st.desenhos.length) {
      ctx.mostrarTabelaIntermedia();
      return;
    }

    const obra = st.desenhos[st.indiceObra];
    const eUltimaObra = st.indiceObra === st.desenhos.length - 1;
    const obraPub = this.construirDadosObra(obra, eUltimaObra);
    ctx.definirBadgeRonda(`Obra ${st.indiceObra + 1} de ${st.desenhos.length}`, st.eFinal || eUltimaObra);
    ctx.ocultarTimer();

    ctx.audio.tocar("revelar");
    ctx.toze.falarEvento("rm_obra_arte", {}, 3600);

    try {
      await ctx.atualizarRonda({
        fase: "APRESENTAR",
        respostas: null,
        votos: null,
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          obraAtual: obraPub,
          opcoesVotacao: [],
          revelacao: null
        }
      });
    } catch (e) {
      console.error("Erro ao transitar para APRESENTAR:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    const totalPtsObra = contarPontosTracos(desserializarTracos(obraPub.tracos));
    const esperaApresentarMs = calcularDuracaoReplayMs(totalPtsObra) + 2000;
    ctx.timers.agendar(() => this.avancarInventarTitulo(ctx), esperaApresentarMs);
  },

  async avancarInventarTitulo(ctx) {
    const st = ctx.estadoLocal;
    const chaveInvObra = `${st?.indiceObra}`;
    if (!st || st.inventarObraChave === chaveInvObra || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.inventarObraChave = chaveInvObra;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const seg = st.tempoInventar;
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    ctx.audio.tocar("clique");

    try {
      await ctx.atualizarRonda({
        fase: "INVENTAR_TITULO",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000
      });
    } catch (e) {
      console.error("Erro ao abrir INVENTAR_TITULO:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.avancarVotarTitulo(ctx));
  },

  async avancarVotarTitulo(ctx) {
    const st = ctx.estadoLocal;
    const chaveVotoObra = `${st?.indiceObra}`;
    if (!st || st.votacaoObraChave === chaveVotoObra || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.votacaoObraChave = chaveVotoObra;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    const opcoes = this.construirOpcoesVotacao(sala, st);
    const seg = st.tempoVotar;
    ctx.marcarInicioFase();
    ctx.mostrarTimer();
    ctx.audio.tocar("revelar");

    try {
      await ctx.atualizarRonda({
        fase: "VOTAR_TITULO",
        duracaoSeg: seg,
        terminaEm: agoraServidor() + seg * 1000,
        dadosPublicos: {
          ...(sala?.ronda?.dadosPublicos || {}),
          opcoesVotacao: opcoes
        }
      });
    } catch (e) {
      console.error("Erro ao abrir VOTAR_TITULO:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => this.revelarObra(ctx));
  },

  async revelarObra(ctx) {
    const st = ctx.estadoLocal;
    const chaveRevObra = `${st?.indiceObra}`;
    if (!st || st.revelacaoObraChave === chaveRevObra || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    st.revelacaoObraChave = chaveRevObra;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();

    const res = this.calcularResultadosObra(ctx.obterSala(), st);
    try {
      await ctx.aplicarPontosRonda(res);
    } catch (e) {
      console.error("Erro ao aplicar pontos Rabisco Maluco:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const revBase = res.revelacao;
    const totalPassos = Math.max(1, revBase.passos.length);

    for (let passo = 1; passo <= totalPassos; passo++) {
      const passoObj = revBase.passos[passo - 1];
      try {
        await ctx.atualizarRonda({
          fase: "REVELAR",
          dadosPublicos: {
            ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
            revelacao: { ...revBase, passoVisivel: passo }
          }
        });
      } catch (e) {
        console.error("Erro ao revelar passo Rabisco Maluco:", e);
      }
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

      if (passoObj?.tipo === "original") {
        ctx.audio.tocar("verdade");
        if (revBase.todosAcertaram) {
          ctx.toze.falarEvento("rm_picasso", { nome: revBase.autorNome });
          ctx.fx.lancarConfetis(60);
        } else if (revBase.ninguemAcertou) {
          ctx.toze.falarEvento("rm_ninguem_percebeu", { nome: revBase.autorNome });
        }
      } else {
        ctx.audio.tocar("mentira");
      }

      const ok = await ctx.esperar(passo === totalPassos ? 4200 : 2800);
      if (!ok || ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    }

    st.indiceObra += 1;
    await this.apresentarProximaObra(ctx);
  },

  construirDadosObra(obra, eFinalObra) {
    const textosVerdade = [obra.expressao.texto, ...(obra.expressao.sinonimos || [])];
    const hashesVerdade = textosVerdade.map((t) => hashCurto(normalizarTexto(t)));
    return {
      obraId: `${obra.autorUid}_${obra.expressao.id}`,
      autorUid: obra.autorUid,
      cores: obra.cores,
      tracos: obra.tracos,
      hashesVerdade,
      decoysReserva: obra.expressao.decoys || [],
      eFinalObra
    };
  },

  construirOpcoesVotacao(sala, estadoLocalTV) {
    const obra = estadoLocalTV.desenhos[estadoLocalTV.indiceObra];
    const respostas = sala.ronda?.respostas || {};
    const porNorm = new Map();

    for (const [uid, resp] of Object.entries(respostas)) {
      if (uid === obra.autorUid) continue;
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

    const reservas = embaralhar(obra.expressao.decoys || ["ARTE ABSTRATA", "MISTÉRIO NA SALA"]);
    for (const dec of reservas) {
      if (porNorm.size >= 2) break;
      const exib = limparExibicaoMentira(dec);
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
      textoExibicao: limparExibicaoMentira(obra.expressao.texto),
      norm: normalizarTexto(obra.expressao.texto),
      autores: [],
      eVerdade: true
    };

    const listaCompleta = embaralhar([...porNorm.values(), verdadeObj]).map((item, idx) => ({
      id: `rm_op_${idx + 1}`,
      ...item
    }));

    estadoLocalTV.opcoesCompletas = listaCompleta;
    return listaCompleta.map((op) => ({
      id: op.id,
      texto: op.textoExibicao,
      autoresBloqueados: op.autores
    }));
  },

  calcularResultadosObra(sala, estadoLocalTV) {
    const jogadores = sala.jogadores || {};
    const votos = sala.ronda?.votos || {};
    const obra = estadoLocalTV.desenhos[estadoLocalTV.indiceObra];
    const opcoes = estadoLocalTV.opcoesCompletas || [];
    const eDobro = Boolean(estadoLocalTV.eFinal || estadoLocalTV.indiceObra === estadoLocalTV.desenhos.length - 1);
    const mult = eDobro ? 2 : 1;

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};

    for (const uid of Object.keys(jogadores)) {
      pontosGanhos[uid] = 0;
      resumos[uid] = "";
      estatisticasDelta[uid] = {
        rabiscosAdivinhadosAutor: 0,
        rabiscosSemAcertoAutor: 0,
        rabiscosAcertados: 0
      };
    }

    const votosPorOpcao = {};
    for (const [uidVotante, v] of Object.entries(votos)) {
      if (uidVotante === obra.autorUid || !v.opcaoId) continue;
      if (!votosPorOpcao[v.opcaoId]) votosPorOpcao[v.opcaoId] = [];
      votosPorOpcao[v.opcaoId].push(uidVotante);
    }

    const opcaoVerdade = opcoes.find((o) => o.eVerdade);
    const acertaram = opcaoVerdade ? (votosPorOpcao[opcaoVerdade.id] || []) : [];

    for (const uid of acertaram) {
      const pts = 1000 * mult;
      pontosGanhos[uid] = (pontosGanhos[uid] || 0) + pts;
      if (estatisticasDelta[uid]) estatisticasDelta[uid].rabiscosAcertados += 1;
      resumos[uid] = `Descobriste o título original! +${pts} pts`;
    }

    if (obra.autorUid && jogadores[obra.autorUid]) {
      const ganhoAutor = acertaram.length * 1000 * mult;
      pontosGanhos[obra.autorUid] = (pontosGanhos[obra.autorUid] || 0) + ganhoAutor;
      if (estatisticasDelta[obra.autorUid]) {
        estatisticasDelta[obra.autorUid].rabiscosAdivinhadosAutor += acertaram.length;
        if (acertaram.length === 0) estatisticasDelta[obra.autorUid].rabiscosSemAcertoAutor += 1;
      }
      resumos[obra.autorUid] = acertaram.length > 0
        ? `${acertaram.length} ${acertaram.length === 1 ? "pessoa adivinhou" : "pessoas adivinharam"} o teu desenho! +${ganhoAutor} pts`
        : "Ninguém percebeu o teu desenho desta vez!";
    }

    const passos = [];
    for (const op of opcoes) {
      if (op.eVerdade) continue;
      const enganados = votosPorOpcao[op.id] || [];
      if (!enganados.length) continue;

      const ptsVoto = (op.eReservaAuto ? 250 : 500) * mult;
      for (const autorUid of op.autores) {
        const ganho = enganados.length * ptsVoto;
        pontosGanhos[autorUid] = (pontosGanhos[autorUid] || 0) + ganho;
        const txt = `Enganaste ${enganados.length} com o teu título (+${ganho} pts)`;
        resumos[autorUid] = resumos[autorUid] ? `${resumos[autorUid]}. ${txt}` : txt;
      }

      passos.push({
        tipo: "falso",
        texto: op.textoExibicao,
        autoresNomes: op.autores.length ? op.autores.map((u) => jogadores[u]?.nome || "?") : ["Título da Casa"],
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
      passos.push({
        tipo: "original",
        texto: opcaoVerdade.textoExibicao,
        autorNome: jogadores[obra.autorUid]?.nome || "?",
        autorAvatar: jogadores[obra.autorUid]?.avatar || "🎨",
        autorCor: jogadores[obra.autorUid]?.cor || "#ff4d6d",
        autorAcessorio: jogadores[obra.autorUid]?.acessorio || "nenhum",
        acertaram: acertaram.map((u) => ({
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
        resumos[uid] = votos[uid] ? "Caíste num título falso!" : "Não votaste a tempo.";
      }
    }

    const totalVotantesPossiveis = Math.max(1, Object.values(jogadores).filter((j) => j.conectado !== false && j.uid !== obra.autorUid).length);
    return {
      pontosGanhos,
      resumos,
      estatisticasDelta,
      revelacao: {
        passos,
        todosAcertaram: acertaram.length >= totalVotantesPossiveis && acertaram.length > 0,
        ninguemAcertou: acertaram.length === 0,
        autorNome: jogadores[obra.autorUid]?.nome || "?",
        tituloOriginal: obra.expressao.texto
      }
    };
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const picasso = melhorPor("rabiscosAdivinhadosAutor");
    const abstrato = melhorPor("rabiscosSemAcertoAutor");
    const tradutor = melhorPor("rabiscosAcertados");
    return [
      {
        titulo: "🎨 Picasso da Sala",
        avatar: picasso.avatar,
        nome: picasso.nome,
        detalhe: `Desenhos adivinhados ${statsSessao[picasso.uid]?.rabiscosAdivinhadosAutor || 0} vezes`
      },
      {
        titulo: "🖌️ Arte Abstrata",
        avatar: abstrato.avatar,
        nome: abstrato.nome,
        detalhe: `${statsSessao[abstrato.uid]?.rabiscosSemAcertoAutor || 0} obras incompreendidas`
      },
      {
        titulo: "🧠 Tradutor de Rabiscos",
        avatar: tradutor.avatar,
        nome: tradutor.nome,
        detalhe: `Acertou ${statsSessao[tradutor.uid]?.rabiscosAcertados || 0} títulos originais`
      }
    ];
  },

  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "DESENHAR") {
      container.innerHTML = `
        <div class="cartao-pergunta-tv stagger-item">
          <p class="texto-pergunta-tv">Mãos à obra! Desenha no teu telemóvel sem borracha.</p>
          <p class="texto-apoio explicacao-verdade">Olha para o teu ecrã para ver a expressão secreta. Os erros fazem parte da piada!</p>
        </div>
      `;
      return;
    }

    const obra = pub.obraAtual;
    if (!obra) return;

    let palco = container.querySelector(".rm-galeria-palco");
    if (!palco || palco.dataset.obraId !== obra.obraId) {
      container.innerHTML = `
        <div class="rm-galeria-palco" data-obra-id="${escaparHtml(obra.obraId)}">
          <div class="rm-quadro-obra">
            <canvas class="rm-canvas-tv" id="rm-canvas-tv"></canvas>
            <p class="rm-legenda-obra" id="rm-legenda-obra"></p>
          </div>
          <div class="rm-painel-direito" id="rm-painel-direito"></div>
        </div>
      `;
      palco = container.querySelector(".rm-galeria-palco");
    }

    const canvas = palco.querySelector("#rm-canvas-tv");
    const legenda = palco.querySelector("#rm-legenda-obra");
    const direito = palco.querySelector("#rm-painel-direito");

    renderizarCanvasTV(
      canvas,
      obra.tracos,
      obra.cores,
      ronda.fase === "APRESENTAR",
      `${obra.obraId}_${ronda.fase}`
    );

    if (ronda.fase === "APRESENTAR") {
      legenda.textContent = "A reproduzir a obra de arte...";
      direito.innerHTML = `
        <div class="cartao rm-estado-box stagger-item">
          <h3 class="titulo-cartao">O que será isto?</h3>
          <p class="texto-apoio">Prepara um título falso bem convincente!</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "INVENTAR_TITULO") {
      legenda.textContent = "Obra anónima em exposição";
      direito.innerHTML = `
        <div class="cartao rm-estado-box stagger-item">
          <h3 class="titulo-cartao">Inventa um título no telemóvel</h3>
          <p class="texto-apoio">Escreve o que achas que este desenho representa para enganar os outros.</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "VOTAR_TITULO") {
      legenda.textContent = "Qual é o título verdadeiro?";
      const opcoes = paraLista(pub.opcoesVotacao);
      direito.innerHTML = `
        <div class="rm-lista-opcoes-tv">
          ${opcoes.map((op, i) => `
            <div class="cartao-opcao-tv stagger-item" style="--i:${i}">
              <span class="opcao-tv-titulo">${escaparHtml(op.texto)}</span>
            </div>
          `).join("")}
        </div>
      `;
      return;
    }

    if (ronda.fase === "REVELAR" && pub.revelacao) {
      const rev = pub.revelacao;
      const passoAtual = Math.min(rev.passoVisivel ?? rev.passos.length, rev.passos.length);
      const visiveis = rev.passos.slice(0, passoAtual);
      const mostrouOrig = visiveis.some((p) => p.tipo === "original");

      legenda.textContent = mostrouOrig
        ? `Obra de ${rev.autorNome}: "${rev.tituloOriginal}"`
        : "Quem caiu nos títulos falsos?";

      let lista = direito.querySelector(".rm-lista-opcoes-tv[data-rm-rev]");
      if (!lista) {
        direito.innerHTML = `<div class="rm-lista-opcoes-tv" data-rm-rev="1"></div>`;
        lista = direito.querySelector(".rm-lista-opcoes-tv[data-rm-rev]");
      }

      visiveis.forEach((p, idx) => {
        if (lista.querySelector(`[data-rm-idx="${cssEscape(idx)}"]`)) return;
        const card = document.createElement("article");
        card.dataset.rmIdx = String(idx);
        if (p.tipo === "original") {
          card.className = "cartao-opcao-tv is-verdade is-novo-reveal";
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">🎨 ${escaparHtml(p.texto)}</span>
              <span class="meta-etiqueta meta-com-avatar">Obra de ${avatar3dMiniHtml({ avatar: p.autorAvatar, cor: p.autorCor, acessorio: p.autorAcessorio }, "avatar-3d-pill")} ${escaparHtml(p.autorNome)}</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${p.acertaram.length
                ? p.acertaram.map((j) => `<span class="etiqueta-votante">${avatar3dMiniHtml(j, "avatar-3d-pill")} ${escaparHtml(j.nome)}</span>`).join("")
                : `<span class="etiqueta-votante">Ninguém adivinhou!</span>`}
            </div>
          `;
        } else {
          card.className = "cartao-opcao-tv is-mentira-revelada is-novo-reveal";
          card.innerHTML = `
            <div class="opcao-tv-topo">
              <span class="opcao-tv-titulo">🤥 ${escaparHtml(p.texto)}</span>
              <span class="meta-etiqueta">De ${escaparHtml(p.autoresNomes.join(" e "))}</span>
            </div>
            <div class="opcao-tv-etiquetas">
              ${p.enganados.map((j) => `<span class="etiqueta-votante">Caiu: ${avatar3dMiniHtml(j, "avatar-3d-pill")} ${escaparHtml(j.nome)}</span>`).join("")}
            </div>
          `;
        }
        lista.appendChild(card);
        hidratarAvatares3D(card);
      });
    }
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta, aoEnviarVoto }) {
    limparTimerAutoDesenho();
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};

    if (ronda.fase === "DESENHAR") {
      const respAtual = ronda.respostas?.[meuUid];
      const jaDesenhou = Boolean(respAtual && (typeof respAtual.tracos === "string" || Array.isArray(respAtual.tracos) || respAtual.vazio));
      if (jaDesenhou) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Obra enviada!</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto os outros artistas terminam.</p>
          </div>
        `;
        return;
      }

      const priv = sala.meuPrivado || {};
      if (priv.rondaNum !== ronda.numero) {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">A preparar a tua tela...</h3>
            <p class="m-subtitulo-centro">A receber a expressão secreta da TV.</p>
          </div>
        `;
        return;
      }

      const meuPrompt = priv.promptDesenho || "Um gato feliz";
      const coresPriv = paraLista(priv.cores);
      const cores = coresPriv.length >= 2 ? coresPriv : PARES_CORES[0];

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div class="meta-etiqueta">Desenha sem borracha</div>
          <div>${escaparHtml(meuPrompt)}</div>
        </div>

        <div class="rm-pad-wrap">
          <canvas class="rm-pad-canvas" id="rm-pad-canvas" width="300" height="300"></canvas>
        </div>

        <div class="rm-ferramentas">
          <div class="rm-cores-par">
            <button type="button" class="rm-cor-btn is-selecionado" data-cor-idx="0" style="--cor-pincel:${escaparHtml(cores[0])}" aria-label="Cor 1"></button>
            <button type="button" class="rm-cor-btn" data-cor-idx="1" style="--cor-pincel:${escaparHtml(cores[1])}" aria-label="Cor 2"></button>
          </div>
          <div class="rm-tinta-bloco">
            <span class="meta-etiqueta">Tinta</span>
            <div class="rm-tinta-barra"><div class="rm-tinta-enchimento" id="rm-tinta-enchimento"></div></div>
          </div>
        </div>

        <p class="msg-erro-inline" id="rm-erro-desenho" role="alert"></p>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rm-enviar-desenho">Enviar desenho</button>
      `;

      const canvas = container.querySelector("#rm-pad-canvas");
      const ctx = canvas.getContext("2d");
      const tintaEl = container.querySelector("#rm-tinta-enchimento");
      const erroEl = container.querySelector("#rm-erro-desenho");
      const btnEnviar = container.querySelector("#btn-rm-enviar-desenho");

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(LOGICO * dpr);
      canvas.height = Math.round(LOGICO * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#faf8f5";
      ctx.fillRect(0, 0, LOGICO, LOGICO);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 6;

      let corIdx = 0;
      let desenhando = false;
      let enviado = false;
      let tracos = [];
      let tracoAtual = null;
      let totalPontos = 0;
      let ultX = 0, ultY = 0;

      const atualizarTinta = () => {
        const rest = Math.max(0, 1 - totalPontos / MAX_PONTOS);
        tintaEl.style.setProperty("--tinta", String(rest));
      };
      atualizarTinta();

      container.querySelectorAll(".rm-cor-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          container.querySelectorAll(".rm-cor-btn").forEach((b) => b.classList.remove("is-selecionado"));
          btn.classList.add("is-selecionado");
          corIdx = Number(btn.dataset.corIdx) || 0;
        });
      });

      const coordsLogicas = (ev) => {
        const rect = canvas.getBoundingClientRect();
        const x = Math.max(0, Math.min(LOGICO, Math.round(((ev.clientX - rect.left) / rect.width) * LOGICO)));
        const y = Math.max(0, Math.min(LOGICO, Math.round(((ev.clientY - rect.top) / rect.height) * LOGICO)));
        return { x, y };
      };

      canvas.addEventListener("pointerdown", (e) => {
        if (enviado || totalPontos >= MAX_PONTOS) return;
        e.preventDefault();
        desenhando = true;
        erroEl.textContent = "";
        canvas.setPointerCapture?.(e.pointerId);
        const { x, y } = coordsLogicas(e);
        ultX = x;
        ultY = y;
        tracoAtual = [corIdx, x, y];
        tracos.push(tracoAtual);
        totalPontos += 1;
        ctx.fillStyle = cores[corIdx];
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
        atualizarTinta();
      });

      canvas.addEventListener("pointermove", (e) => {
        if (!desenhando || enviado || !tracoAtual || totalPontos >= MAX_PONTOS) return;
        e.preventDefault();
        const { x, y } = coordsLogicas(e);
        if (Math.hypot(x - ultX, y - ultY) < DIST_MIN) return;
        ctx.strokeStyle = cores[corIdx];
        ctx.beginPath();
        ctx.moveTo(ultX, ultY);
        ctx.lineTo(x, y);
        ctx.stroke();
        tracoAtual.push(x, y);
        ultX = x;
        ultY = y;
        totalPontos += 1;
        atualizarTinta();
      });

      const parar = () => {
        desenhando = false;
        tracoAtual = null;
      };
      canvas.addEventListener("pointerup", parar);
      canvas.addEventListener("pointercancel", parar);

      const enviarAgora = async (automatico = false) => {
        if (enviado) return;
        if (!automatico && totalPontos < 3) {
          erroEl.textContent = "Faz pelo menos um risco antes de enviar!";
          return;
        }
        enviado = true;
        limparTimerAutoDesenho();
        btnEnviar.disabled = true;
        btnEnviar.textContent = "A enviar obra...";
        try {
          await aoEnviarResposta({ tracos: JSON.stringify(tracos), vazio: totalPontos < 2 });
        } catch (e) {
          console.warn("Erro ao enviar desenho:", e);
          enviado = false;
          btnEnviar.disabled = false;
          btnEnviar.textContent = "Enviar desenho";
        }
      };

      btnEnviar.addEventListener("click", () => enviarAgora(false));

      const msAteAuto = Math.max(400, (ronda.terminaEm || agoraServidor() + 60000) - agoraServidor() - 1800);
      autoEnvioTimerId = setTimeout(() => {
        if (document.body.contains(canvas) && !enviado) {
          enviarAgora(true);
        }
      }, msAteAuto);
      return;
    }

    const obra = pub.obraAtual;
    if (!obra) return;

    if (obra.autorUid === meuUid) {
      container.innerHTML = `
        <div class="cartao m-cartao-espera">
          <h3 class="m-titulo-centro">É o teu desenho na TV!</h3>
          <p class="m-subtitulo-centro">Faz cara de artista e vê se a família consegue adivinhar.</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "INVENTAR_TITULO") {
      if (ronda.respostas && typeof ronda.respostas[meuUid]?.texto === "string") {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Título enviado</h3>
            <p class="m-subtitulo-centro">Olha para a TV enquanto os outros escrevem.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = `
        <div class="m-pergunta-box">Que título falso dás a este desenho?</div>
        <div class="campo-grupo">
          <label class="campo-rotulo" for="inp-rm-titulo">O teu título</label>
          <input type="text" class="campo-input" id="inp-rm-titulo" maxlength="45" placeholder="Escreve aqui..." autocomplete="off">
          <span class="m-contador-chars mono-tabular" id="rm-chars">0 / 45</span>
        </div>
        <p class="msg-erro-inline" id="rm-erro-titulo" role="alert"></p>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rm-enviar-titulo">Enviar título</button>
        <button type="button" class="btn btn-secundario btn-full" id="btn-rm-ajuda">Inventar por mim (½ pontos)</button>
      `;

      const inp = container.querySelector("#inp-rm-titulo");
      const chars = container.querySelector("#rm-chars");
      const err = container.querySelector("#rm-erro-titulo");
      const btnEnviar = container.querySelector("#btn-rm-enviar-titulo");
      const btnAjuda = container.querySelector("#btn-rm-ajuda");

      inp.addEventListener("input", () => {
        chars.textContent = `${inp.value.length} / 45`;
        err.textContent = "";
      });

      let enviando = false;
      const submeter = async (bruto, usouAjuda = false) => {
        if (enviando) return;
        const txt = String(bruto || "").trim();
        const norm = normalizarTexto(txt);
        if (norm.length < 2) {
          err.textContent = "Escreve pelo menos 2 letras!";
          return;
        }
        if ((obra.hashesVerdade || []).includes(hashCurto(norm))) {
          err.textContent = "Acertaste no título original! Inventa uma mentira.";
          return;
        }
        const existentes = Object.values(ronda.respostas || {}).map((r) => normalizarTexto(r.texto));
        if (existentes.includes(norm)) {
          err.textContent = "Alguém já escreveu esse título! Tenta outro.";
          return;
        }
        enviando = true;
        btnEnviar.disabled = true;
        btnAjuda.disabled = true;
        try {
          await aoEnviarResposta({ texto: limparExibicaoMentira(txt), usouAjuda });
        } catch (e) {
          console.warn("Erro ao enviar título RM:", e);
          enviando = false;
          btnEnviar.disabled = false;
          btnAjuda.disabled = false;
        }
      };

      btnEnviar.addEventListener("click", () => submeter(inp.value, false));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); submeter(inp.value, false); }
      });
      btnAjuda.addEventListener("click", () => {
        const usadas = new Set(Object.values(ronda.respostas || {}).map((r) => normalizarTexto(r.texto)));
        const livres = (obra.decoysReserva || ["OBRA MISTERIOSA"]).filter((d) => !usadas.has(normalizarTexto(d)));
        submeter(livres[Math.floor(Math.random() * livres.length)] || "ARTE INCOMPREENDIDA", true);
      });
      return;
    }

    if (ronda.fase === "VOTAR_TITULO") {
      if (ronda.votos && typeof ronda.votos[meuUid]?.opcaoId === "string") {
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">Voto enviado</h3>
            <p class="m-subtitulo-centro">Olha para a TV para ver quem desenhou e quem enganou!</p>
          </div>
        `;
        return;
      }

      const opcoes = paraLista(pub.opcoesVotacao).filter((op) => !paraLista(op.autoresBloqueados).includes(meuUid));
      let escolhida = null;
      let enviando = false;

      container.innerHTML = `
        <div class="m-pergunta-box">Qual é o título original do desenho?</div>
        <div class="m-lista-opcoes-texto">
          ${opcoes.map((op) => `
            <button type="button" class="btn-voto-texto" data-id="${escaparHtml(op.id)}">${escaparHtml(op.texto)}</button>
          `).join("")}
        </div>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rm-confirmar-voto" disabled>Confirmar voto</button>
      `;

      const botoes = container.querySelectorAll(".btn-voto-texto");
      const btnConf = container.querySelector("#btn-rm-confirmar-voto");
      botoes.forEach((b) => {
        b.addEventListener("click", () => {
          botoes.forEach((x) => x.classList.remove("is-selecionado"));
          b.classList.add("is-selecionado");
          escolhida = b.dataset.id;
          btnConf.disabled = false;
        });
      });

      btnConf.addEventListener("click", async () => {
        if (!escolhida || enviando) return;
        enviando = true;
        btnConf.disabled = true;
        btnConf.textContent = "A enviar...";
        try {
          await aoEnviarVoto({ opcaoId: escolhida });
        } catch (e) {
          console.warn("Erro ao enviar voto RM:", e);
          enviando = false;
          btnConf.disabled = false;
          btnConf.textContent = "Confirmar voto";
        }
      });
    }
  }
};
