// ==========================================================================
// JOGO 3 — RODA DA FAMÍLIA (Wheel of Fortune PT-PT — Módulo Plug-in Completo)
// ==========================================================================
import { PAINEIS_RODA_SORTE } from "./dados-perguntas.js";
import {
  normalizarTexto,
  escaparHtml,
  cssEscape,
  audio,
  prefereMovimentoReduzido,
  paraLista
} from "./motor-core.js";
import { agoraServidor, registarFraseUsada } from "./motor-firebase.js";
import { aplicarRetratoAvatar3D } from "./motor-avatares-3d.js";
import { prepararRoda3D, renderizarRoda3DFrame } from "./motor-roda-3d.js";

const VOGAIS = ["A", "E", "I", "O", "U"];
const CONSOANTES = [
  "B", "C", "D", "F", "G", "H", "J", "K", "L", "M",
  "N", "P", "Q", "R", "S", "T", "V", "W", "X", "Y", "Z"
];

const FATIAS_PREMIOS = [
  { id: "p100", tipo: "pontos", valor: 100, rotulo: "100", cor: "#0284c7", texto: "#ffffff" },
  { id: "p250", tipo: "pontos", valor: 250, rotulo: "250", cor: "#16a34a", texto: "#ffffff" },
  { id: "p400", tipo: "pontos", valor: 400, rotulo: "400", cor: "#d97706", texto: "#ffffff" },
  { id: "perde", tipo: "perde", valor: 0, rotulo: "PERDE A VEZ", cor: "#475569", texto: "#ffffff" },
  { id: "p150", tipo: "pontos", valor: 150, rotulo: "150", cor: "#7c3aed", texto: "#ffffff" },
  { id: "p600", tipo: "pontos", valor: 600, rotulo: "600", cor: "#0d9488", texto: "#ffffff" },
  { id: "p300", tipo: "pontos", valor: 300, rotulo: "300", cor: "#2563eb", texto: "#ffffff" },
  { id: "p500", tipo: "pontos", valor: 500, rotulo: "500", cor: "#e11d48", texto: "#ffffff" },
  { id: "dobro", tipo: "dobro", valor: 0, rotulo: "2× DOBRO", cor: "#facc15", texto: "#0f172a" },
  { id: "p200", tipo: "pontos", valor: 200, rotulo: "200", cor: "#0891b2", texto: "#ffffff" },
  { id: "p800", tipo: "pontos", valor: 800, rotulo: "800", cor: "#9333ea", texto: "#ffffff" },
  { id: "p350", tipo: "pontos", valor: 350, rotulo: "350", cor: "#65a30d", texto: "#ffffff" },
  { id: "banca", tipo: "bancarrota", valor: 0, rotulo: "BANCARROTA", cor: "#111827", texto: "#f87171" },
  { id: "p450", tipo: "pontos", valor: 450, rotulo: "450", cor: "#ea580c", texto: "#ffffff" },
  { id: "p1000", tipo: "pontos", valor: 1000, rotulo: "1000", cor: "#be123c", texto: "#fef08a" },
  { id: "escudo", tipo: "escudo", valor: 200, rotulo: "ESCUDO", cor: "#10b981", texto: "#052e16" },
  { id: "p750", tipo: "pontos", valor: 750, rotulo: "750", cor: "#db2777", texto: "#ffffff" },
  { id: "p900", tipo: "pontos", valor: 900, rotulo: "900", cor: "#4f46e5", texto: "#ffffff" }
];

function letraBase(ch) {
  const base = String(ch || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  return /^[A-Z]$/.test(base) ? base : "";
}

function solucaoConfere(tentativa, solucaoNorm) {
  const norm = normalizarTexto(tentativa);
  if (!norm || !solucaoNorm) return false;
  if (norm === solucaoNorm) return true;
  // Permite escrever palavras com hífen juntas (ex: "senteime" / "guardasol") ou pequenos desvios de espaço
  return norm.replace(/\s+/g, "") === solucaoNorm.replace(/\s+/g, "");
}

function construirMatrizPainel(frase, maxCols = 14) {
  const palavras = String(frase || "").trim().toUpperCase().split(/\s+/);
  const linhasTexto = [];
  let atual = "";

  for (const p of palavras) {
    if (!atual) atual = p;
    else if (atual.length + 1 + p.length <= maxCols) atual += " " + p;
    else {
      linhasTexto.push(atual);
      atual = p;
    }
  }
  if (atual) linhasTexto.push(atual);

  return linhasTexto.slice(0, 4).map((linha) => {
    const padEsq = Math.floor((maxCols - linha.length) / 2);
    const celulas = [];
    for (let c = 0; c < maxCols; c++) {
      const idx = c - padEsq;
      const ch = idx >= 0 && idx < linha.length ? linha[idx] : " ";
      const base = letraBase(ch);
      if (ch === " ") celulas.push({ tipo: "vazio", ch: "", base: "", revelada: true });
      else if (!base) celulas.push({ tipo: "simbolo", ch, base: "", revelada: true });
      else celulas.push({ tipo: "letra", ch, base, revelada: false });
    }
    return celulas;
  });
}

function serializarGrelhaPublica(matriz, destacadas = []) {
  const destSet = new Set(destacadas);
  return matriz.map((linha, r) =>
    linha.map((cel, c) => {
      if (cel.tipo === "vazio") return { t: "v" };
      if (cel.tipo === "simbolo") return { t: "s", c: cel.ch };
      const chave = `${r}_${c}`;
      return cel.revelada
        ? { t: "l", c: cel.ch, r: 1, d: destSet.has(chave) ? 1 : 0 }
        : { t: "l", c: "", r: 0, d: 0 };
    })
  );
}

function contarRestantes(matriz) {
  let consoantes = 0;
  let vogais = 0;
  for (const linha of matriz) {
    for (const cel of linha) {
      if (cel.tipo === "letra" && !cel.revelada) {
        if (VOGAIS.includes(cel.base)) vogais++;
        else consoantes++;
      }
    }
  }
  return { consoantes, vogais, total: consoantes + vogais };
}

function obterTextoMascarado(matriz) {
  return matriz
    .map((linha) =>
      linha
        .map((c) => {
          if (c.tipo === "vazio") return " ";
          if (c.tipo === "simbolo") return c.ch;
          return c.revelada ? c.ch : "•";
        })
        .join("")
        .replace(/\s+/g, " ")
        .trim()
    )
    .filter(Boolean)
    .join(" / ");
}

// ==========================================================================
// MOTOR VISUAL DA RODA EM CANVAS HiDPI
// ==========================================================================
let animacaoRodaAtiva = { id: 0, giroId: "" };
let aoTerminarSorteio = null;
let aoIniciarSorteio = null;
let girosConcluidos = new Set();
let ultimoAnguloPorTipo = { jogadores: 0, premios: 0 };
let seqLocalMobile = 0;

function normalizarAngulo(rad) {
  const volta = Math.PI * 2;
  return ((rad % volta) + volta) % volta;
}

export function resetarMotorRoda() {
  cancelAnimationFrame(animacaoRodaAtiva.id);
  animacaoRodaAtiva = { id: 0, giroId: "" };
  aoTerminarSorteio = null;
  aoIniciarSorteio = null;
  girosConcluidos.clear();
}

function desenharRodaCanvas(canvas, fatias, anguloRad, indiceDestaque = -1) {
  if (!canvas || !fatias.length) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const tamanhoCss = Math.max(280, Math.min(380, canvas.clientWidth || 340));
  const pxAlvo = Math.round(tamanhoCss * dpr);
  if (canvas.width !== pxAlvo || canvas.height !== pxAlvo) {
    canvas.width = pxAlvo;
    canvas.height = pxAlvo;
  }

  ctx.save();
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(dpr, dpr);

  const cx = tamanhoCss / 2;
  const cy = tamanhoCss / 2;
  const raio = tamanhoCss / 2 - 14;
  const n = fatias.length;
  const passo = (Math.PI * 2) / n;

  ctx.beginPath();
  ctx.arc(cx, cy, raio + 8, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();

  for (let i = 0; i < n; i++) {
    const f = fatias[i];
    const ini = anguloRad + i * passo;
    const fim = ini + passo;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, ini, fim);
    ctx.closePath();
    ctx.fillStyle = f.cor;
    ctx.fill();

    if (i === indiceDestaque) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ini + passo / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = f.texto || "#ffffff";
    const fonteSize = n > 8 ? 13 : 15;
    ctx.font = `800 ${fonteSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(f.rotulo, raio - 14, 0);
    ctx.restore();

    const px = cx + Math.cos(ini) * (raio + 2);
    const py = cy + Math.sin(ini) * (raio + 2);
    ctx.beginPath();
    ctx.arc(px, py, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = "#facc15";
    ctx.fill();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 26, 0, Math.PI * 2);
  ctx.fillStyle = "#0f172a";
  ctx.fill();
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 13px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SF", cx, cy + 1);

  ctx.restore();
}

async function animarRodaParaAlvo(canvas, fatias, giro, { ponteiroEl = null, resultadoEl = null } = {}) {
  if (!canvas || !fatias.length || !giro) return;
  const n = fatias.length;
  const passo = (Math.PI * 2) / n;
  const tipo = giro.tipo === "jogadores" ? "jogadores" : "premios";

  if (animacaoRodaAtiva.giroId === giro.id || girosConcluidos.has(giro.id)) return;
  cancelAnimationFrame(animacaoRodaAtiva.id);
  animacaoRodaAtiva.giroId = giro.id;

  const angInicial = ultimoAnguloPorTipo[tipo] || 0;
  const centroFatia = giro.indiceAlvo * passo + passo / 2;
  const alvoNormalizado = normalizarAngulo(-Math.PI / 2 - centroFatia + (giro.desvio || 0) * passo * 0.28);
  const deltaPositivo = normalizarAngulo(alvoNormalizado - normalizarAngulo(angInicial));

  const forca = Math.max(0.35, Math.min(1, giro.forca || 0.7));
  const voltas = Math.round(3 + forca * 2.5);
  const angFinal = angInicial + voltas * Math.PI * 2 + deltaPositivo;

  const wrapEl = canvas.closest(".rs-roda-wrap");
  const modo3D = await prepararRoda3D(canvas, fatias, -1);
  if (animacaoRodaAtiva.giroId !== giro.id) return;
  wrapEl?.classList.toggle("is-roda-3d", modo3D);

  const desenharFrame = async (ang, destaqueIdx, deflexao = 0) => {
    if (modo3D) {
      if (destaqueIdx >= 0) {
        await prepararRoda3D(canvas, fatias, destaqueIdx);
      }
      renderizarRoda3DFrame(ang, deflexao);
    } else {
      desenharRodaCanvas(canvas, fatias, ang, destaqueIdx);
    }
  };

  if (prefereMovimentoReduzido()) {
    ultimoAnguloPorTipo[tipo] = normalizarAngulo(angFinal);
    girosConcluidos.add(giro.id);
    await desenharFrame(angFinal, giro.indiceAlvo, 0);
    if (resultadoEl) {
      resultadoEl.textContent = fatias[giro.indiceAlvo]?.rotulo || "";
      resultadoEl.classList.add("is-visivel");
    }
    if (tipo === "jogadores" && typeof aoTerminarSorteio === "function") {
      const cb = aoTerminarSorteio;
      aoTerminarSorteio = null;
      cb(giro.id);
    }
    return;
  }

  if (resultadoEl) {
    resultadoEl.textContent = "";
    resultadoEl.classList.remove("is-visivel", "is-flash-dobro", "is-flash-escudo", "is-flash-bancarrota");
  }

  await desenharFrame(angInicial, -1, 0);

  // Pausa curta só nos giros de prémios (o sorteio inicial já aguarda o arranque do 3D)
  if (tipo !== "jogadores") {
    await new Promise((resolve) => setTimeout(resolve, 380));
    if (animacaoRodaAtiva.giroId !== giro.id) return;
  }

  const duracaoMs = giro.duracaoMs || 6200;
  const suspense = giro.suspense === 2 ? 2 : giro.suspense === 1 ? 1 : 0;
  const expoenteEase = suspense === 2 ? 3.2 : suspense === 1 ? 2.85 : 2.2;
  const inicio = performance.now();
  if (tipo === "jogadores" && typeof aoIniciarSorteio === "function") {
    const cbInicio = aoIniciarSorteio;
    aoIniciarSorteio = null;
    cbInicio(duracaoMs);
  }
  let ultimoPino = Math.floor(((angInicial + Math.PI / 2) / passo) + 10000);
  let ultimoSomPinoMs = 0;
  let deflexaoPonteiro = 0;
  let ultimoFrame = inicio;

  const step = (agora) => {
    if (animacaoRodaAtiva.giroId !== giro.id) return;
    const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoFrame) / 1000));
    ultimoFrame = agora;

    const t = Math.min(1, (agora - inicio) / duracaoMs);
    const u = 1 - t;
    const k = expoenteEase;
    // Curva suave com velocidade 0 no arranque e no fim, com cauda longa de abrandamento
    const ease = 1 - (k + 2) * Math.pow(u, k + 1) + (k + 1) * Math.pow(u, k + 2);
    const angAtual = angInicial + (angFinal - angInicial) * ease;

    const pinoAtual = Math.floor(((angAtual + Math.PI / 2) / passo) + 10000);
    if (pinoAtual !== ultimoPino) {
      ultimoPino = pinoAtual;
      deflexaoPonteiro = -0.46; // coice físico da paleta 3D ao bater no pino
      if (agora - ultimoSomPinoMs >= 52) {
        ultimoSomPinoMs = agora;
        audio.tocar("pino", pinoAtual);
      }
      if (!modo3D && ponteiroEl) {
        ponteiroEl.classList.remove("is-pino-hit");
        void ponteiroEl.offsetWidth;
        ponteiroEl.classList.add("is-pino-hit");
      }
    } else {
      deflexaoPonteiro *= Math.exp(-18 * dt);
    }

    const terminou = t >= 1;
    if (modo3D) {
      renderizarRoda3DFrame(angAtual, terminou ? 0 : deflexaoPonteiro, t, true);
    } else {
      desenharRodaCanvas(canvas, fatias, angAtual, terminou ? giro.indiceAlvo : -1);
    }

    if (!terminou) {
      animacaoRodaAtiva.id = requestAnimationFrame(step);
    } else {
      ultimoAnguloPorTipo[tipo] = normalizarAngulo(angFinal);
      girosConcluidos.add(giro.id);
      if (modo3D) {
        prepararRoda3D(canvas, fatias, giro.indiceAlvo).then(() => {
          if (animacaoRodaAtiva.giroId === giro.id) {
            renderizarRoda3DFrame(angFinal, 0, 1, true);
          }
        });
      }
      if (resultadoEl) {
        const fatia = fatias[giro.indiceAlvo];
        resultadoEl.textContent = fatia?.rotulo || "";
        resultadoEl.classList.add("is-visivel");
        if (fatia?.tipo === "dobro") resultadoEl.classList.add("is-flash-dobro");
        else if (fatia?.tipo === "escudo") resultadoEl.classList.add("is-flash-escudo");
        else if (fatia?.tipo === "bancarrota") resultadoEl.classList.add("is-flash-bancarrota");
      }
      if (tipo === "jogadores" && typeof aoTerminarSorteio === "function") {
        const cb = aoTerminarSorteio;
        aoTerminarSorteio = null;
        cb(giro.id);
      }
    }
  };

  animacaoRodaAtiva.id = requestAnimationFrame(step);
}

// ==========================================================================
// MÓDULO EXPORTADO (Fluxo TV + Render TV + Render Mobile + Prémios)
// ==========================================================================
export const JOGO_RODA_SORTE = {
  id: "roda_sorte",
  nome: "Roda da Família",
  gerenciaProprioFluxoTV: true,

  obterTotalRondas(config) {
    return Math.min(config.totalRondas, 5);
  },

  obterEtiquetaFinal(estadoLocalTV) {
    return estadoLocalTV.eRelampago ? "Painel Relâmpago" : "Ronda final (2×)";
  },

  escolherPainel(usadasSet, temasUsadosSet = null) {
    let pool = PAINEIS_RODA_SORTE.filter((p) => !usadasSet.has(p.id));
    let reiniciou = false;
    if (!pool.length) {
      usadasSet.clear();
      pool = [...PAINEIS_RODA_SORTE];
      reiniciou = true;
    }

    // Dá prioridade a temas ainda não saídos nesta partida
    if (temasUsadosSet && temasUsadosSet.size > 0) {
      const semTemaRepetido = pool.filter((p) => !temasUsadosSet.has(p.tema));
      if (semTemaRepetido.length) pool = semTemaRepetido;
    }

    const escolhido = pool[Math.floor(Math.random() * pool.length)];
    usadasSet.add(escolhido.id);
    if (temasUsadosSet) temasUsadosSet.add(escolhido.tema);
    registarFraseUsada("roda_sorte", escolhido.id, { limparAntes: reiniciou }).catch(() => {});
    return escolhido;
  },

  prepararRonda({ numero, totalRondas, usadasSet, config, jogadoresLista, sessaoJogo }) {
    if (!sessaoJogo.temasUsadosRoda) sessaoJogo.temasUsadosRoda = new Set();
    const painel = this.escolherPainel(usadasSet, sessaoJogo.temasUsadosRoda);
    const matriz = construirMatrizPainel(painel.frase, 14);
    const eFinal = numero === totalRondas;
    const eRelampago = totalRondas >= 3 ? numero >= totalRondas - 1 : eFinal && totalRondas >= 2;

    const ativos = (jogadoresLista || []).filter((j) => j.conectado !== false);
    const ordemExistente = sessaoJogo.ordemRodaSorte || [];
    const ordem = ordemExistente.length
      ? ordemExistente.filter((u) => ativos.some((j) => j.uid === u))
      : ativos.map((j) => j.uid);

    for (const j of ativos) {
      if (!ordem.includes(j.uid)) ordem.push(j.uid);
    }

    let proximoInicialUid = "";
    if (ordem.length && sessaoJogo.ultimoVencedorRodaUid) {
      const idxPrev = ordem.indexOf(sessaoJogo.ultimoVencedorRodaUid);
      if (idxPrev !== -1) proximoInicialUid = ordem[idxPrev];
    }

    const saldosRonda = {};
    const escudos = {};
    for (const uid of ordem) {
      saldosRonda[uid] = 0;
      escudos[uid] = 0;
    }

    const precisaSorteio = numero === 1 && !eRelampago;
    const indiceSorteado = Math.floor(Math.random() * Math.max(1, ordem.length));
    const jogadorInicial = proximoInicialUid && ordem.includes(proximoInicialUid)
      ? proximoInicialUid
      : ordem[indiceSorteado] || "";

    const tempoDecisao = config.modoFamilia ? 24 : 15;
    const tempoLetra = config.modoFamilia ? 22 : 15;
    const tempoResolver = config.modoFamilia ? 30 : 20;

    sessaoJogo.ordemRodaSorte = [...ordem];

    return {
      estadoLocalTV: {
        painel,
        matriz,
        solucaoNorm: normalizarTexto(painel.frase),
        eFinal,
        eRelampago,
        tempoDecisao,
        tempoLetra,
        tempoResolver,
        ordem,
        indiceTurno: Math.max(0, ordem.indexOf(jogadorInicial)),
        saldosRonda,
        escudos,
        letrasUsadas: [],
        fatiaAtual: null,
        ultimoSeqPorUid: {},
        bloqueadosRelampago: {},
        aProcessarComando: false,
        versao: 1
      },
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: precisaSorteio ? "SORTEIO" : (eRelampago ? "RELAMPAGO_INTRO" : "PAINEL_INTRO"),
        terminaEm: agoraServidor() + (precisaSorteio ? 10500 : (eRelampago ? 5500 : 4500)),
        duracaoSeg: precisaSorteio ? 10 : (eRelampago ? 6 : 5),
        perguntaId: painel.id,
        dadosPublicos: {
          versao: 1,
          tema: painel.tema,
          eRelampago,
          grelha: serializarGrelhaPublica(matriz),
          textoMascarado: obterTextoMascarado(matriz),
          letrasUsadas: [],
          ordemTurnos: ordem,
          jogadorAtualUid: jogadorInicial,
          saldosRonda,
          escudos,
          valorAtual: null,
          soFaltamVogais: false,
          vogaisRestantes: contarRestantes(matriz).vogais,
          giro: precisaSorteio
            ? {
                id: `sorteio_${Date.now()}`,
                tipo: "jogadores",
                indiceAlvo: indiceSorteado,
                forca: 0.78,
                desvio: (Math.random() - 0.5),
                duracaoMs: 4600
              }
            : null,
          avisoPainel: precisaSorteio
            ? "A rodar para sortear quem começa!"
            : (eRelampago ? "Painel Relâmpago! Dedos no botão!" : `Tema: ${painel.tema}`),
          relampagoResponderUid: "",
          bloqueadosRelampago: {}
        },
        respostas: {},
        votos: {}
      }
    };
  },

  // ========================================================================
  // ORQUESTRAÇÃO TV (Turnos, Swipe, Vogais, Painel Relâmpago + Lock H2)
  // ========================================================================
  iniciarRondaTV(ctx) {
    // app-tv.js já chama resetarMotorRoda() antes de gravar a ronda no Firebase.
    // Chamar novamente aqui cancelava a animação da roda que já tinha começado pelo listener em tempo real.
    ctx.ocultarTimer();

    if (ctx.rondaFirebase.fase === "SORTEIO") {
      const gen = ctx.timers.geracao;
      const giroIdSorteio = ctx.rondaFirebase.dadosPublicos?.giro?.id || "";
      let anuncioFeito = false;
      let timerFallback = 0;

      const limparFallback = () => {
        if (timerFallback) {
          clearTimeout(timerFallback);
          timerFallback = 0;
        }
      };

      const anunciarVencedorSorteio = async () => {
        if (anuncioFeito) return;
        anuncioFeito = true;
        limparFallback();
        if (giroIdSorteio) girosConcluidos.add(giroIdSorteio);
        aoTerminarSorteio = null;
        aoIniciarSorteio = null;

        const sala = ctx.obterSala();
        if (ctx.timers.geracao !== gen || sala?.meta?.estado !== "RONDA") return;
        const inicioUid = sala?.ronda?.dadosPublicos?.jogadorAtualUid || ctx.rondaFirebase.dadosPublicos.jogadorAtualUid;
        const nomeIni = sala?.jogadores?.[inicioUid]?.nome || "Jogador";
        ctx.audio.tocar("verdade");
        ctx.toze.falarEvento("rs_sorteio", { nome: nomeIni });
        await this.sincronizarPublico(ctx, "SORTEIO", {
          avisoPainel: `🎉 ${nomeIni} começa a rodar!`
        });
        if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
        ctx.timers.agendar(() => this.iniciarTurno(ctx), 4500);
      };

      if (giroIdSorteio && girosConcluidos.has(giroIdSorteio)) {
        ctx.timers.agendar(anunciarVencedorSorteio, 250);
        return;
      }

      // Só agenda o fallback real depois do 3D acabar de carregar e o giro começar de facto
      aoIniciarSorteio = (duracaoMs) => {
        limparFallback();
        timerFallback = setTimeout(anunciarVencedorSorteio, (duracaoMs || 4600) + 3000);
      };

      // Dispara exatamente quando a roda 3D/2D termina de girar
      aoTerminarSorteio = () => {
        limparFallback();
        ctx.timers.agendar(anunciarVencedorSorteio, 350);
      };

      // Fallback amplo só para separador suspenso (nunca corta o giro durante carga do 3D)
      timerFallback = setTimeout(anunciarVencedorSorteio, 20000);
    } else if (ctx.rondaFirebase.fase === "RELAMPAGO_INTRO") {
      ctx.toze.falarEvento("rs_relampago");
      ctx.timers.agendar(() => this.iniciarPainelRelampago(ctx), 5500);
    } else {
      ctx.timers.agendar(() => this.iniciarTurno(ctx), 4500);
    }
  },

  async aoSaltarFase(ctx, sala) {
    const fase = sala?.ronda?.fase;
    if (!fase) return false;
    ctx.timers.limparTudo();
    if (fase === "RELAMPAGO_ABRIR" || fase === "RELAMPAGO_RESPONDER") {
      await this.finalizarRelampagoSemVencedor(ctx);
      return true;
    }
    if (fase === "SORTEIO" || fase === "PAINEL_INTRO" || fase === "GIRAR") {
      await this.iniciarTurno(ctx);
      return true;
    }
    if (fase === "RELAMPAGO_INTRO") {
      await this.iniciarPainelRelampago(ctx);
      return true;
    }
    if (fase === "PAINEL_RESOLVIDO") {
      ctx.mostrarTabelaIntermedia();
      return true;
    }
    await this.passarTurno(ctx, "Fase saltada — passa a vez.");
    return true;
  },

  aoAtualizarTV(ctx, sala) {
    const pub = sala.ronda?.dadosPublicos || {};
    const chaveRS = `${sala.ronda.numero}|${sala.ronda.fase}|${pub.versao || 0}`;
    ctx.renderSeMudou(chaveRS, () => this.renderTV(ctx.palcoJogo, sala));
    this.processarComandos(ctx, sala);
  },

  async sincronizarPublico(ctx, fase, extras = {}, duracaoSeg = 0) {
    const st = ctx.estadoLocal;
    st.versao = (st.versao || 1) + 1;
    const rest = contarRestantes(st.matriz);
    const jogadorAtualUid = st.ordem[st.indiceTurno] || st.ordem[0] || "";

    try {
      await ctx.atualizarRonda({
        fase,
        duracaoSeg,
        terminaEm: duracaoSeg > 0 ? agoraServidor() + duracaoSeg * 1000 : 0,
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          versao: st.versao,
          tema: st.painel.tema,
          eRelampago: st.eRelampago,
          grelha: serializarGrelhaPublica(st.matriz, extras.destacadas || []),
          textoMascarado: obterTextoMascarado(st.matriz),
          letrasUsadas: [...st.letrasUsadas],
          ordemTurnos: [...st.ordem],
          jogadorAtualUid,
          saldosRonda: { ...st.saldosRonda },
          escudos: { ...st.escudos },
          soFaltamVogais: rest.consoantes === 0 && rest.vogais > 0,
          vogaisRestantes: rest.vogais,
          bloqueadosRelampago: { ...st.bloqueadosRelampago },
          ...extras
        }
      });
    } catch (e) {
      console.error("Erro ao sincronizar estado da Roda da Família:", e);
    }
  },

  async iniciarTurno(ctx, avisoCustom = "") {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const st = ctx.estadoLocal;
    const sala = ctx.obterSala();
    if (!st || sala?.meta?.estado !== "RONDA") return;

    const jogadores = sala.jogadores || {};
    st.ordem = (st.ordem || []).filter((uid) => Boolean(jogadores[uid]));
    if (!st.ordem.length) {
      ctx.mostrarTabelaIntermedia();
      return;
    }
    if (!Number.isInteger(st.indiceTurno) || st.indiceTurno < 0 || st.indiceTurno >= st.ordem.length) {
      st.indiceTurno = 0;
    }

    let encontrouOnline = false;
    for (let tries = 0; tries < st.ordem.length; tries++) {
      const uid = st.ordem[st.indiceTurno];
      if (jogadores[uid] && jogadores[uid].conectado !== false) {
        encontrouOnline = true;
        break;
      }
      st.indiceTurno = (st.indiceTurno + 1) % st.ordem.length;
    }

    if (!encontrouOnline) {
      await this.sincronizarPublico(ctx, "DECISAO", {
        valorAtual: null,
        giro: null,
        avisoPainel: "Todos os jogadores estão offline — a avançar ronda..."
      });
      const ok = await ctx.esperar(2500);
      if (ok && ctx.timers.geracao === gen && ctx.obterSala()?.meta?.estado === "RONDA") {
        ctx.mostrarTabelaIntermedia();
      }
      return;
    }

    const uidAtivo = st.ordem[st.indiceTurno];
    const nomeAtivo = jogadores[uidAtivo]?.nome || "Jogador";
    const rest = contarRestantes(st.matriz);

    if (rest.consoantes === 0 && !st.avisouSoVogais) {
      st.avisouSoVogais = true;
      ctx.toze.falarEvento("rs_so_faltam_vogais");
    }

    const seg = st.tempoDecisao;
    ctx.mostrarTimer();
    await this.sincronizarPublico(ctx, "DECISAO", {
      valorAtual: null,
      giro: null,
      avisoPainel: avisoCustom || `Vez de ${nomeAtivo} — roda, compra vogal ou resolve!`
    }, seg);

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.iniciarTemporizadorFase(seg * 1000, () => {
      this.passarTurno(ctx, `Tempo esgotado para ${nomeAtivo}! Passa a vez.`);
    });
  },

  async passarTurno(ctx, mensagem = "") {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    if (!st) return;
    const jogadores = ctx.obterSala()?.jogadores || {};
    st.ordem = (st.ordem || []).filter((uid) => Boolean(jogadores[uid]));
    if (!st.ordem.length) {
      ctx.mostrarTabelaIntermedia();
      return;
    }
    st.indiceTurno = (st.indiceTurno + 1) % st.ordem.length;
    await this.iniciarTurno(ctx, mensagem);
  },

  async processarComandos(ctx, sala) {
    const st = ctx.estadoLocal;
    const ronda = sala.ronda;
    if (!st || !ronda || sala.meta.pausado || st.aProcessarComando) return;

    const respostas = ronda.respostas || {};
    const fase = ronda.fase;

    // Lock síncrono anti-reentrada (H2)
    const executarComLock = async (fn) => {
      st.aProcessarComando = true;
      try {
        await fn();
      } finally {
        st.aProcessarComando = false;
      }
    };

    if (fase === "RELAMPAGO_ABRIR") {
      for (const [uid, cmd] of Object.entries(respostas)) {
        const prevSeq = st.ultimoSeqPorUid[uid] || 0;
        if (!cmd || (cmd.seq || 0) <= prevSeq) continue;
        st.ultimoSeqPorUid[uid] = cmd.seq;

        if (cmd.acao === "BUZZER") {
          const bloqAte = st.bloqueadosRelampago[uid] || 0;
          if (bloqAte > agoraServidor()) continue;
          await executarComLock(() => this.ativarResponderRelampago(ctx, uid));
          return;
        }
      }
      return;
    }

    if (fase === "RELAMPAGO_RESPONDER") {
      const respUid = ronda.dadosPublicos?.relampagoResponderUid;
      const cmd = respostas[respUid];
      if (!cmd) return;
      const prevSeq = st.ultimoSeqPorUid[respUid] || 0;
      if ((cmd.seq || 0) <= prevSeq) return;
      st.ultimoSeqPorUid[respUid] = cmd.seq;

      if (cmd.acao === "RESOLVER") {
        await executarComLock(() => this.validarSolucaoRelampago(ctx, respUid, cmd.texto));
      }
      return;
    }

    const uidAtivo = st.ordem[st.indiceTurno];
    const cmd = respostas[uidAtivo];
    if (!cmd) return;
    const prevSeq = st.ultimoSeqPorUid[uidAtivo] || 0;
    if ((cmd.seq || 0) <= prevSeq) return;
    st.ultimoSeqPorUid[uidAtivo] = cmd.seq;

    if (fase === "DECISAO") {
      if (cmd.acao === "GIRAR") {
        await executarComLock(() => this.executarGiro(ctx, uidAtivo, Number(cmd.forca) || 0.7));
      } else if (cmd.acao === "PEDIR_VOGAL") {
        if ((st.saldosRonda[uidAtivo] || 0) >= 250 && contarRestantes(st.matriz).vogais > 0) {
          await executarComLock(async () => {
            st.saldosRonda[uidAtivo] -= 250;
            if (ctx.statsSessao[uidAtivo]) ctx.statsSessao[uidAtivo].vogaisCompradas += 1;
            ctx.audio.tocar("clique");
            await this.pedirLetra(ctx, uidAtivo, true);
          });
        }
      } else if (cmd.acao === "PEDIR_RESOLVER") {
        await executarComLock(async () => {
          ctx.audio.tocar("clique");
          await this.pedirResolver(ctx, uidAtivo);
        });
      }
    } else if (fase === "CONSOANTE" && cmd.acao === "CONSOANTE") {
      await executarComLock(() => this.revelarLetra(ctx, uidAtivo, String(cmd.letra || "").toUpperCase(), false));
    } else if (fase === "VOGAL" && cmd.acao === "VOGAL") {
      await executarComLock(() => this.revelarLetra(ctx, uidAtivo, String(cmd.letra || "").toUpperCase(), true));
    } else if (fase === "RESOLVER" && cmd.acao === "RESOLVER") {
      await executarComLock(() => this.validarSolucaoNormal(ctx, uidAtivo, cmd.texto));
    }
  },

  async executarGiro(ctx, uid, forca) {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";

    const idxFatia = Math.floor(Math.random() * FATIAS_PREMIOS.length);
    const fatia = FATIAS_PREMIOS[idxFatia];
    st.fatiaAtual = fatia;

    const forcaNorm = Math.max(0.35, Math.min(1, forca));
    const sorteioSuspense = Math.random();
    const suspense = sorteioSuspense < 0.40 ? 0 : sorteioSuspense < 0.75 ? 1 : 2;
    const extraSuspenseMs = suspense === 2 ? 2200 : suspense === 1 ? 1300 : 0;
    const duracaoMs = Math.round(5200 + forcaNorm * 2200 + extraSuspenseMs);
    const pausaDramaticaMs = Math.round(900 + Math.random() * 500);
    ctx.ocultarTimer();

    await this.sincronizarPublico(ctx, "GIRAR", {
      avisoPainel: `${nome} lançou a roda!`,
      giro: {
        id: `giro_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tipo: "premios",
        indiceAlvo: idxFatia,
        forca: forcaNorm,
        desvio: (Math.random() - 0.5),
        suspense,
        duracaoMs
      }
    });

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

      if (fatia.tipo === "bancarrota") {
        if ((st.escudos[uid] || 0) > 0) {
          st.escudos[uid] -= 1;
          ctx.audio.tocar("revelar");
          ctx.toze.falarEvento("rs_escudo_salvou", { nome });
          await this.iniciarTurno(ctx, `🛡️ O escudo salvou ${nome} da Bancarrota! Joga outra vez.`);
          return;
        }
        st.saldosRonda[uid] = 0;
        if (ctx.statsSessao[uid]) ctx.statsSessao[uid].bancarrotas += 1;
        ctx.audio.tocar("bancarrota");
        ctx.toze.falarEvento("rs_bancarrota", { nome });
        const ok = await ctx.esperar(1600);
        if (ok) this.passarTurno(ctx, `💀 Bancarrota para ${nome}!`);
        return;
      }

      if (fatia.tipo === "perde") {
        if ((st.escudos[uid] || 0) > 0) {
          st.escudos[uid] -= 1;
          ctx.audio.tocar("revelar");
          ctx.toze.falarEvento("rs_escudo_salvou", { nome });
          await this.iniciarTurno(ctx, `🛡️ O escudo anulou o Perde a Vez de ${nome}!`);
          return;
        }
        ctx.audio.tocar("erro");
        ctx.toze.falarEvento("rs_perde_vez", { nome });
        const ok = await ctx.esperar(1500);
        if (ok) this.passarTurno(ctx, `${nome} perdeu a vez!`);
        return;
      }

      if (fatia.tipo === "escudo") {
        st.escudos[uid] = (st.escudos[uid] || 0) + 1;
      }

      ctx.audio.tocar("pronto");
      await this.pedirLetra(ctx, uid, false);
    }, duracaoMs + pausaDramaticaMs);
  },

  async pedirLetra(ctx, uid, eVogal) {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";
    const fatia = st.fatiaAtual;
    const seg = st.tempoLetra;

    let valorTxt = "";
    if (!eVogal && fatia) {
      if (fatia.tipo === "dobro") valorTxt = "2× Dobro do saldo";
      else if (fatia.tipo === "escudo") valorTxt = "🛡️ Escudo + 200 pts/letra";
      else valorTxt = `${fatia.valor} pts por letra`;
    }

    const gen = ctx.timers.geracao;
    ctx.mostrarTimer();
    await this.sincronizarPublico(ctx, eVogal ? "VOGAL" : "CONSOANTE", {
      giro: null,
      valorAtual: valorTxt,
      avisoPainel: eVogal
        ? `${nome} comprou uma vogal!`
        : `${nome} tirou ${valorTxt} — escolhe uma consoante!`
    }, seg);
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    ctx.iniciarTemporizadorFase(seg * 1000, () => {
      if (eVogal) {
        st.saldosRonda[uid] = (st.saldosRonda[uid] || 0) + 250;
      }
      this.passarTurno(ctx, eVogal
        ? `${nome} não escolheu vogal a tempo (250 pts devolvidos)!`
        : `${nome} não escolheu letra a tempo!`);
    });
  },

  async revelarLetra(ctx, uid, letra, eVogal) {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";

    if (!letra || st.letrasUsadas.includes(letra)) {
      if (eVogal) {
        st.saldosRonda[uid] = (st.saldosRonda[uid] || 0) + 250;
      }
      await this.iniciarTurno(ctx);
      return;
    }
    st.letrasUsadas.push(letra);

    const posicoes = [];
    st.matriz.forEach((linha, r) => {
      linha.forEach((cel, c) => {
        if (cel.tipo === "letra" && !cel.revelada && cel.base === letra) {
          posicoes.push({ r, c, chave: `${r}_${c}` });
        }
      });
    });

    ctx.ocultarTimer();

    if (!posicoes.length) {
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("rs_letra_falhou", { nome, letra });
      await this.sincronizarPublico(ctx, "REVELAR_LETRA", {
        avisoPainel: `Não há nenhuma letra "${letra}" no painel!`
      });
      const ok = await ctx.esperar(1800);
      if (ok) this.passarTurno(ctx);
      return;
    }

    // Fase 1: iluminar primeiro todos os quadros onde a letra existe (sem mostrar a letra)
    const todasChaves = posicoes.map((p) => p.chave);
    ctx.audio.tocar("letra", 0);
    await this.sincronizarPublico(ctx, "REVELAR_LETRA", {
      destacadas: todasChaves,
      avisoPainel: `${posicoes.length} ${posicoes.length === 1 ? "letra" : "letras"} "${letra}"!`
    });
    const okSuspense = await ctx.esperar(850);
    if (!okSuspense || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    // Fase 2: revelar cada letra uma a uma num ritmo mais lento e dramático
    for (let i = 0; i < posicoes.length; i++) {
      const p = posicoes[i];
      st.matriz[p.r][p.c].revelada = true;
      ctx.audio.tocar("letra", i);
      await this.sincronizarPublico(ctx, "REVELAR_LETRA", {
        destacadas: todasChaves,
        avisoPainel: `${posicoes.length} ${posicoes.length === 1 ? "letra" : "letras"} "${letra}"!`
      });
      const ok = await ctx.esperar(520);
      if (!ok || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    }

    let ganho = 0;
    if (!eVogal && st.fatiaAtual) {
      if (st.fatiaAtual.tipo === "dobro") {
        const atual = st.saldosRonda[uid] || 0;
        ganho = atual > 0 ? atual : 300;
      } else {
        ganho = (st.fatiaAtual.valor || 200) * posicoes.length;
      }
      st.saldosRonda[uid] = (st.saldosRonda[uid] || 0) + ganho;
    }

    if (posicoes.length >= 3 && !eVogal) {
      ctx.toze.falarEvento("rs_letra_multipla", { nome, letra, quantidade: posicoes.length, pontos: ganho });
    }

    await this.sincronizarPublico(ctx, "REVELAR_LETRA", {
      destacadas: [],
      avisoPainel: eVogal
        ? `Vogal "${letra}" revelada! ${nome} continua a jogar.`
        : `${nome} ganhou +${ganho} pts e mantém a vez!`
    });

    const ok = await ctx.esperar(1100);
    if (!ok || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    if (contarRestantes(st.matriz).total === 0) {
      await this.resolverPainel(ctx, uid, false);
    } else {
      await this.iniciarTurno(ctx);
    }
  },

  async pedirResolver(ctx, uid) {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";
    const seg = st.tempoResolver;

    const gen = ctx.timers.geracao;
    ctx.mostrarTimer();
    await this.sincronizarPublico(ctx, "RESOLVER", {
      giro: null,
      valorAtual: null,
      avisoPainel: `${nome} está a tentar resolver o painel!`
    }, seg);
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    ctx.iniciarTemporizadorFase(seg * 1000, () => {
      this.passarTurno(ctx, `${nome} não enviou a solução a tempo!`);
    });
  },

  async validarSolucaoNormal(ctx, uid, texto) {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";

    if (solucaoConfere(texto, st.solucaoNorm)) {
      await this.resolverPainel(ctx, uid, false);
    } else {
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("rs_falhou_resolver", { nome });
      await this.sincronizarPublico(ctx, "REVELAR_LETRA", {
        avisoPainel: `Não era "${String(texto || "").trim().toUpperCase()}"! Passa a vez.`
      });
      const ok = await ctx.esperar(2000);
      if (ok) this.passarTurno(ctx);
    }
  },

  async iniciarPainelRelampago(ctx) {
    ctx.timers.limparTudo();
    const st = ctx.estadoLocal;
    if (!st || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();
    await this.sincronizarPublico(ctx, "RELAMPAGO_ABRIR", {
      relampagoResponderUid: "",
      avisoPainel: "⚡ A abrir letras! Carrega no botão mal saibas a frase!"
    });
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA" || ctx.obterSala()?.ronda?.fase !== "RELAMPAGO_ABRIR") return;

    const revelarProxima = async () => {
      const sala = ctx.obterSala();
      if (ctx.timers.geracao !== gen || sala?.meta?.estado !== "RONDA" || sala?.ronda?.fase !== "RELAMPAGO_ABRIR") return;

      const fechadas = [];
      st.matriz.forEach((linha, r) => {
        linha.forEach((cel, c) => {
          if (cel.tipo === "letra" && !cel.revelada) fechadas.push({ r, c, chave: `${r}_${c}` });
        });
      });

      if (!fechadas.length) {
        await this.finalizarRelampagoSemVencedor(ctx);
        return;
      }

      const pick = fechadas[Math.floor(Math.random() * fechadas.length)];
      st.matriz[pick.r][pick.c].revelada = true;
      ctx.audio.tocar("letra", 2);

      await this.sincronizarPublico(ctx, "RELAMPAGO_ABRIR", {
        destacadas: [pick.chave],
        relampagoResponderUid: "",
        avisoPainel: "⚡ Quem sabe a resposta? Carrega no botão!"
      });
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA" || ctx.obterSala()?.ronda?.fase !== "RELAMPAGO_ABRIR") return;

      if (fechadas.length <= 1) {
        ctx.timers.agendar(() => this.finalizarRelampagoSemVencedor(ctx), 2500);
      } else {
        ctx.timers.agendar(revelarProxima, 1400);
      }
    };

    ctx.timers.agendar(revelarProxima, 800);
  },

  async ativarResponderRelampago(ctx, uid) {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";
    ctx.audio.tocar("buzzer");

    ctx.mostrarTimer();
    await this.sincronizarPublico(ctx, "RELAMPAGO_RESPONDER", {
      relampagoResponderUid: uid,
      avisoPainel: `⚡ ${nome} carregou no botão! Tem 12 segundos para resolver!`
    }, 12);
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;

    ctx.iniciarTemporizadorFase(12000, async () => {
      ctx.estadoLocal.bloqueadosRelampago[uid] = agoraServidor() + 5000;
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("rs_falhou_resolver", { nome });
      await this.iniciarPainelRelampago(ctx);
    });
  },

  async validarSolucaoRelampago(ctx, uid, texto) {
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const st = ctx.estadoLocal;
    const nome = ctx.obterSala()?.jogadores?.[uid]?.nome || "Jogador";

    if (solucaoConfere(texto, st.solucaoNorm)) {
      await this.resolverPainel(ctx, uid, true);
    } else {
      st.bloqueadosRelampago[uid] = agoraServidor() + 5000;
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("rs_falhou_resolver", { nome });
      const tentativaTxt = String(texto || "").trim().toUpperCase();
      await this.sincronizarPublico(ctx, "RELAMPAGO_ABRIR", {
        relampagoResponderUid: "",
        avisoPainel: tentativaTxt
          ? `${nome} disse "${tentativaTxt}" — não era! (bloqueado 5s)`
          : `${nome} falhou (bloqueado 5s)! O painel continua a abrir!`
      });
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      ctx.timers.agendar(() => this.iniciarPainelRelampago(ctx), 1500);
    }
  },

  async finalizarRelampagoSemVencedor(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.painelFinalizado) return;
    st.painelFinalizado = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();
    ctx.audio.tocar("erro");
    await this.sincronizarPublico(ctx, "PAINEL_RESOLVIDO", {
      avisoPainel: "Ninguém resolveu o Painel Relâmpago a tempo!"
    });
    const ok = await ctx.esperar(3200);
    if (ok && ctx.timers.geracao === gen && ctx.obterSala()?.meta?.estado === "RONDA") {
      ctx.mostrarTabelaIntermedia();
    }
  },

  async resolverPainel(ctx, vencedorUid, eRelampago) {
    const st = ctx.estadoLocal;
    if (!st || st.painelFinalizado) return;
    st.painelFinalizado = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;
    const jogadores = ctx.obterSala()?.jogadores || {};
    const nomeVenc = jogadores[vencedorUid]?.nome || "Jogador";

    st.matriz.forEach((linha) => {
      linha.forEach((cel) => {
        if (cel.tipo === "letra") cel.revelada = true;
      });
    });

    ctx.sessaoJogo.ultimoVencedorRodaUid = vencedorUid;
    if (ctx.statsSessao[vencedorUid]) ctx.statsSessao[vencedorUid].paineisResolvidos += 1;

    const bonus = eRelampago ? 1500 : (st.eFinal ? 2000 : 1000);
    const pontosGanhos = {};
    const resumos = {};

    for (const uid of Object.keys(jogadores)) {
      const prov = st.saldosRonda[uid] || 0;
      if (uid === vencedorUid) {
        const total = prov + bonus;
        pontosGanhos[uid] = total;
        resumos[uid] = `Resolveste o painel! +${total} pts (inclui +${bonus} de bónus)`;
      } else {
        pontosGanhos[uid] = 0;
        resumos[uid] = `${nomeVenc} resolveu o painel e levou tudo nesta ronda!`;
      }
    }

    try {
      await ctx.aplicarPontosRonda({ pontosGanhos, resumos, estatisticasDelta: {} });
    } catch (e) {
      console.error("Erro ao aplicar pontos Roda da Família:", e);
    }
    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.ocultarTimer();

    ctx.audio.tocar("verdade");
    ctx.fx.lancarConfetis(70);
    ctx.toze.falarEvento("rs_resolveu", { nome: nomeVenc });

    await this.sincronizarPublico(ctx, "PAINEL_RESOLVIDO", {
      relampagoResponderUid: "",
      avisoPainel: `🎉 ${nomeVenc} resolveu o painel (+${pontosGanhos[vencedorUid]} pts)!`
    });

    const ok = await ctx.esperar(4200);
    if (ok && ctx.timers.geracao === gen && ctx.obterSala()?.meta?.estado === "RONDA") {
      ctx.mostrarTabelaIntermedia();
    }
  },

  calcularPremios(ordenados, statsSessao, melhorPor) {
    const rei = melhorPor("paineisResolvidos");
    const vogais = melhorPor("vogaisCompradas");
    const banca = melhorPor("bancarrotas");
    return [
      {
        titulo: "🏆 Rei do Painel",
        avatar: rei.avatar,
        nome: rei.nome,
        detalhe: `Resolveu ${statsSessao[rei.uid]?.paineisResolvidos || 0} painéis`
      },
      {
        titulo: "🔤 Mestre das Vogais",
        avatar: vogais.avatar,
        nome: vogais.nome,
        detalhe: `Comprou ${statsSessao[vogais.uid]?.vogaisCompradas || 0} vogais`
      },
      {
        titulo: "💀 Íman da Bancarrota",
        avatar: banca.avatar,
        nome: banca.nome,
        detalhe: `Caiu na bancarrota ${statsSessao[banca.uid]?.bancarrotas || 0} vezes`
      }
    ];
  },

  // ========================================================================
  // RENDERIZAÇÃO NA TV
  // ========================================================================
  renderTV(container, sala) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};
    const jogadores = sala.jogadores || {};

    if (ronda.fase === "SORTEIO") {
      const ordem = paraLista(pub.ordemTurnos);
      const fatiasJog = ordem.map((uid, i) => {
        const j = jogadores[uid] || { nome: "?", avatar: "🙂", cor: "#ff4d6d" };
        return {
          rotulo: `${j.avatar} ${String(j.nome || "?").slice(0, 10)}`,
          cor: j.cor || FATIAS_PREMIOS[i % FATIAS_PREMIOS.length].cor,
          texto: "#ffffff"
        };
      });

      if (!container.querySelector(".rs-sorteio-palco")) {
        container.innerHTML = `
          <div class="rs-sorteio-palco stagger-item">
            <h3 class="titulo-secao">Quem começa a rodar?</h3>
            <div class="rs-roda-wrap">
              <div class="rs-ponteiro" id="rs-ponteiro-sorteio" aria-hidden="true"></div>
              <canvas id="rs-canvas-roda" class="rs-canvas-roda"></canvas>
            </div>
            <div class="rs-roda-resultado" id="rs-resultado-sorteio"></div>
            <p class="texto-apoio" id="rs-aviso-roda">${escaparHtml(pub.avisoPainel || "")}</p>
          </div>
        `;
      } else {
        const av = container.querySelector("#rs-aviso-roda");
        if (av) av.textContent = pub.avisoPainel || "";
      }

      const canvas = container.querySelector("#rs-canvas-roda");
      const ponteiroEl = container.querySelector("#rs-ponteiro-sorteio");
      const resultadoEl = container.querySelector("#rs-resultado-sorteio");
      animarRodaParaAlvo(canvas, fatiasJog, pub.giro, { ponteiroEl, resultadoEl });
      return;
    }

    const eGirar = ronda.fase === "GIRAR";
    let palco = container.querySelector(".rs-jogo-palco");

    if (!palco) {
      container.innerHTML = `
        <div class="rs-jogo-palco">
          <div class="rs-topo-tema">
            <span class="rs-tema-badge" id="rs-tema-texto"></span>
            <span class="rs-valor-jogo is-oculto" id="rs-valor-jogo"></span>
          </div>
          <div class="rs-quadro" id="rs-quadro"></div>
          <div class="rs-letras-usadas" id="rs-letras-usadas"></div>
          <p class="rs-aviso-centro" id="rs-aviso-centro"></p>
          <div class="rs-jogadores-rodape" id="rs-jogadores-rodape"></div>
          <div class="rs-roda-overlay" id="rs-roda-overlay">
            <div class="rs-roda-modal">
              <p class="rs-roda-subtitulo" id="rs-roda-subtitulo"></p>
              <div class="rs-roda-wrap">
                <div class="rs-ponteiro" id="rs-ponteiro-premios" aria-hidden="true"></div>
                <canvas id="rs-canvas-premios" class="rs-canvas-roda"></canvas>
              </div>
              <div class="rs-roda-resultado" id="rs-roda-resultado"></div>
            </div>
          </div>
        </div>
      `;
      palco = container.querySelector(".rs-jogo-palco");
    }

    const temaEl = palco.querySelector("#rs-tema-texto");
    if (temaEl) temaEl.textContent = pub.eRelampago ? `⚡ Painel Relâmpago · ${pub.tema}` : pub.tema;

    const valorEl = palco.querySelector("#rs-valor-jogo");
    if (valorEl) {
      if (pub.valorAtual && ["CONSOANTE", "REVELAR_LETRA"].includes(ronda.fase)) {
        valorEl.textContent = pub.valorAtual;
        valorEl.classList.remove("is-oculto");
      } else {
        valorEl.classList.add("is-oculto");
      }
    }

    const quadroEl = palco.querySelector("#rs-quadro");
    const grelha = pub.grelha || [];
    if (quadroEl) {
      const linhasAtuais = quadroEl.querySelectorAll(".rs-linha");
      if (linhasAtuais.length !== grelha.length) {
        quadroEl.innerHTML = grelha
          .map(
            (linha, r) => `
            <div class="rs-linha" data-r="${r}">
              ${linha
                .map((cel, c) => {
                  if (cel.t === "v") return `<span class="rs-cel is-vazia" data-pos="${r}_${c}"></span>`;
                  if (cel.t === "s") return `<span class="rs-cel is-simbolo" data-pos="${r}_${c}">${escaparHtml(cel.c)}</span>`;
                  return `<span class="rs-cel is-letra ${cel.r ? "is-revelada" : ""}" data-pos="${r}_${c}">${cel.r ? escaparHtml(cel.c) : ""}</span>`;
                })
                .join("")}
            </div>`
          )
          .join("");
      } else {
        grelha.forEach((linha, r) => {
          linha.forEach((cel, c) => {
            if (cel.t !== "l") return;
            const node = quadroEl.querySelector(`[data-pos="${cssEscape(`${r}_${c}`)}"]`);
            if (!node) return;
            if (cel.r && !node.classList.contains("is-revelada")) {
              node.textContent = cel.c;
              node.classList.add("is-revelada", "is-flip-nova");
            }
            node.classList.toggle("is-destaque-letra", Boolean(cel.d));
          });
        });
      }
    }

    const usadasEl = palco.querySelector("#rs-letras-usadas");
    if (usadasEl) {
      const usadas = paraLista(pub.letrasUsadas);
      const chaveUsadas = usadas.join(",");
      if (usadasEl.dataset.chave !== chaveUsadas) {
        usadasEl.dataset.chave = chaveUsadas;
        usadasEl.innerHTML = usadas.length
          ? usadas.map((l) => `<span class="rs-letra-tag mono-tabular">${escaparHtml(l)}</span>`).join("")
          : "";
      }
    }

    const avisoEl = palco.querySelector("#rs-aviso-centro");
    if (avisoEl) avisoEl.textContent = pub.avisoPainel || "";

    const rodapeEl = palco.querySelector("#rs-jogadores-rodape");
    if (rodapeEl) {
      const ordem = paraLista(pub.ordemTurnos);
      const saldos = pub.saldosRonda || {};
      const escudos = pub.escudos || {};
      const chaveRodape = ordem
        .map((uid) => {
          const j = jogadores[uid];
          if (!j) return "";
          const ativo = !pub.eRelampago && uid === pub.jogadorAtualUid ? 1 : 0;
          const respRel = pub.eRelampago && uid === pub.relampagoResponderUid ? 1 : 0;
          return `${uid}:${j.nome}:${j.avatar}:${j.cor}:${j.acessorio || ""}:${saldos[uid] || 0}:${escudos[uid] || 0}:${ativo}:${respRel}`;
        })
        .join("|");
      if (rodapeEl.dataset.chave !== chaveRodape) {
        rodapeEl.dataset.chave = chaveRodape;
        rodapeEl.innerHTML = ordem
          .map((uid) => {
            const j = jogadores[uid];
            if (!j) return "";
            const ativo = !pub.eRelampago && uid === pub.jogadorAtualUid;
            const respondendoRel = pub.eRelampago && uid === pub.relampagoResponderUid;
            const escudo = (escudos[uid] || 0) > 0;
            return `
              <div class="rs-jog-card ${ativo || respondendoRel ? "is-turno" : ""}">
                <span class="rs-jog-avatar" data-rs-avatar-uid="${escaparHtml(uid)}">${escaparHtml(j.avatar)}</span>
                <div class="rs-jog-dados">
                  <span class="rs-jog-nome">${escaparHtml(j.nome)}${escudo ? " 🛡️" : ""}</span>
                  <span class="rs-jog-saldo mono-tabular">${saldos[uid] || 0} pts</span>
                </div>
              </div>
            `;
          })
          .join("");
        ordem.forEach((uid) => {
          const j = jogadores[uid];
          const avEl = rodapeEl.querySelector(`[data-rs-avatar-uid="${cssEscape(uid)}"]`);
          if (j && avEl) aplicarRetratoAvatar3D(avEl, j);
        });
      }
    }

    const overlay = palco.querySelector("#rs-roda-overlay");
    if (overlay) {
      overlay.classList.toggle("is-visivel", eGirar);
      if (eGirar && pub.giro) {
        const sub = overlay.querySelector("#rs-roda-subtitulo");
        if (sub) sub.textContent = pub.avisoPainel || "A rodar a roda...";
        const canvas = overlay.querySelector("#rs-canvas-premios");
        const ponteiroEl = overlay.querySelector("#rs-ponteiro-premios");
        const resultadoEl = overlay.querySelector("#rs-roda-resultado");
        void overlay.offsetWidth;
        animarRodaParaAlvo(canvas, FATIAS_PREMIOS, pub.giro, { ponteiroEl, resultadoEl });
      } else if (!eGirar && animacaoRodaAtiva.giroId && animacaoRodaAtiva.giroId.startsWith("giro_")) {
        resetarMotorRoda();
      }
    }
  },

  // ========================================================================
  // RENDERIZAÇÃO NO TELEMÓVEL
  // ========================================================================
  renderMobile(container, { sala, meuUid, aoEnviarResposta }) {
    const ronda = sala.ronda;
    if (!ronda) return;
    const pub = ronda.dadosPublicos || {};
    const jogadores = sala.jogadores || {};
    const meuSaldo = (pub.saldosRonda || {})[meuUid] || 0;
    const minhaVez = pub.jogadorAtualUid === meuUid;
    const nomeAtual = jogadores[pub.jogadorAtualUid]?.nome || "Jogador";

    const enviarAcao = async (acao, dados = {}) => {
      const seqSala = sala.ronda?.respostas?.[meuUid]?.seq || 0;
      seqLocalMobile = Math.max(seqLocalMobile, seqSala) + 1;
      await aoEnviarResposta({ acao, seq: seqLocalMobile, ...dados });
    };

    if (ronda.fase === "RELAMPAGO_ABRIR") {
      const bloqueadoAte = (pub.bloqueadosRelampago || {})[meuUid] || 0;
      const estaBloqueado = bloqueadoAte > agoraServidor();
      container.innerHTML = `
        <div class="m-pergunta-box">${escaparHtml(pub.tema || "")}</div>
        <div class="cartao m-cartao-espera">
          <h3 class="m-titulo-centro">⚡ Painel Relâmpago</h3>
          <p class="m-subtitulo-centro">${estaBloqueado ? "Aguarda 5 segundos para tentar de novo." : "Carrega mal saibas a frase (+1500 pts)!"}</p>
        </div>
        <button type="button" class="btn btn-primario btn-lg btn-full rs-btn-buzzer" id="btn-rs-buzzer" ${estaBloqueado ? "disabled" : ""}>
          ${estaBloqueado ? "Bloqueado..." : "SEI A RESPOSTA!"}
        </button>
      `;
      const btn = container.querySelector("#btn-rs-buzzer");
      clearTimeout(window.__rsUnlockTimer);
      if (estaBloqueado && btn) {
        const esperaMs = Math.max(0, bloqueadoAte - agoraServidor());
        window.__rsUnlockTimer = setTimeout(() => {
          if (!btn.isConnected) return;
          btn.disabled = false;
          btn.textContent = "SEI A RESPOSTA!";
          navigator.vibrate?.([50, 40, 50]);
        }, esperaMs);
      }
      let clicou = false;
      btn?.addEventListener("click", async () => {
        if (clicou) return;
        clicou = true;
        btn.disabled = true;
        btn.textContent = "A travar painel...";
        try {
          await enviarAcao("BUZZER");
        } catch (e) {
          console.warn("Erro ao enviar buzzer:", e);
          clicou = false;
          btn.disabled = false;
          btn.textContent = "SEI A RESPOSTA!";
        }
      });
      return;
    }

    if (ronda.fase === "RELAMPAGO_RESPONDER") {
      if (pub.relampagoResponderUid !== meuUid) {
        const respNome = jogadores[pub.relampagoResponderUid]?.nome || "Alguém";
        container.innerHTML = `
          <div class="cartao m-cartao-espera">
            <h3 class="m-titulo-centro">${escaparHtml(respNome)} carregou primeiro!</h3>
            <p class="m-subtitulo-centro">Olha para a TV para ver se acerta.</p>
          </div>
        `;
        return;
      }
      this.renderFormResolver(container, pub, enviarAcao, "Confirmar solução (+1500 pts)");
      return;
    }

    if (!minhaVez) {
      container.innerHTML = `
        <div class="m-pergunta-box">${escaparHtml(pub.tema || "")}</div>
        <div class="cartao m-cartao-espera">
          <h3 class="m-titulo-centro">Vez de ${escaparHtml(nomeAtual)}</h3>
          <p class="m-subtitulo-centro">Olha para a TV. O teu saldo nesta ronda é ${meuSaldo} pts.</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "DECISAO") {
      const podeVogal = meuSaldo >= 250 && (pub.vogaisRestantes || 0) > 0;
      const soVogais = Boolean(pub.soFaltamVogais);

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div>${escaparHtml(pub.tema || "")}</div>
          <div class="meta-etiqueta mono-tabular">Saldo da ronda: ${meuSaldo} pts</div>
        </div>

        ${soVogais
          ? `<div class="cartao m-cartao-espera"><p class="texto-apoio">Já não há consoantes no painel. Compra uma vogal ou resolve!</p></div>`
          : `
            <div class="rs-swipe-zona" id="rs-swipe-zona" role="button" tabindex="0" aria-label="Desliza para rodar a roda">
              <span class="rs-swipe-titulo">Desliza para rodar a roda</span>
              <span class="rs-swipe-dica" id="rs-swipe-dica">Quanto mais rápido, mais força tem o giro</span>
              <div class="rs-forca-barra"><div class="rs-forca-enchimento" id="rs-forca-enchimento"></div></div>
            </div>
            <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rs-rodar-tap">Rodar a Roda</button>
          `}

        <div class="vip-opcoes-linha">
          <button type="button" class="btn btn-secundario" id="btn-rs-vogal" ${podeVogal ? "" : "disabled"}>
            Comprar vogal (-250)
          </button>
          <button type="button" class="btn btn-secundario" id="btn-rs-resolver">
            Resolver painel
          </button>
        </div>
      `;

      let enviou = false;
      const dispararGiro = async (forca) => {
        if (enviou) return;
        enviou = true;
        const forcaClamped = Math.max(0.35, Math.min(1, forca));
        const ench = container.querySelector("#rs-forca-enchimento");
        const dica = container.querySelector("#rs-swipe-dica");
        if (ench) ench.style.setProperty("--forca", String(forcaClamped));
        if (dica) dica.textContent = `Força lançada: ${Math.round(forcaClamped * 100)}%`;
        try {
          await enviarAcao("GIRAR", { forca: forcaClamped });
        } catch (e) {
          console.warn("Erro ao enviar giro:", e);
          enviou = false;
          if (ench) ench.style.setProperty("--forca", "0");
          if (dica) dica.textContent = "Falha de rede — tenta deslizar novamente.";
        }
      };

      const zona = container.querySelector("#rs-swipe-zona");
      if (zona) {
        let startX = 0, startY = 0, startT = 0, arrastando = false;
        zona.addEventListener("pointerdown", (e) => {
          arrastando = true;
          startX = e.clientX;
          startY = e.clientY;
          startT = performance.now();
          zona.setPointerCapture?.(e.pointerId);
        });
        zona.addEventListener("pointermove", (e) => {
          if (!arrastando || enviou) return;
          const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
          const pct = Math.min(1, dist / 160);
          const ench = container.querySelector("#rs-forca-enchimento");
          if (ench) ench.style.setProperty("--forca", String(pct));
        });
        const terminarSwipe = (e) => {
          if (!arrastando) return;
          arrastando = false;
          const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
          const dt = Math.max(40, performance.now() - startT);
          if (dist >= 36) {
            const vel = dist / dt;
            const forca = Math.max(0.35, Math.min(1, 0.35 + vel * 0.45));
            dispararGiro(forca);
          } else {
            const ench = container.querySelector("#rs-forca-enchimento");
            if (ench) ench.style.setProperty("--forca", "0");
          }
        };
        zona.addEventListener("pointerup", terminarSwipe);
        zona.addEventListener("pointercancel", () => { arrastando = false; });
      }

      container.querySelector("#btn-rs-rodar-tap")?.addEventListener("click", () => {
        dispararGiro(0.55 + Math.random() * 0.35);
      });

      container.querySelector("#btn-rs-vogal")?.addEventListener("click", async () => {
        if (enviou) return;
        enviou = true;
        try {
          await enviarAcao("PEDIR_VOGAL");
        } catch (e) {
          console.warn("Erro ao pedir vogal:", e);
          enviou = false;
        }
      });

      container.querySelector("#btn-rs-resolver")?.addEventListener("click", async () => {
        if (enviou) return;
        enviou = true;
        try {
          await enviarAcao("PEDIR_RESOLVER");
        } catch (e) {
          console.warn("Erro ao pedir resolver:", e);
          enviou = false;
        }
      });
      return;
    }

    if (ronda.fase === "GIRAR") {
      container.innerHTML = `
        <div class="cartao m-cartao-espera">
          <h3 class="m-titulo-centro">A rodar a roda...</h3>
          <p class="m-subtitulo-centro">Olha para a TV e faz figas!</p>
        </div>
      `;
      return;
    }

    if (ronda.fase === "CONSOANTE" || ronda.fase === "VOGAL") {
      const eVogal = ronda.fase === "VOGAL";
      const usadas = new Set(paraLista(pub.letrasUsadas));
      const lista = eVogal ? VOGAIS : CONSOANTES;
      let escolhida = "";
      let enviou = false;

      container.innerHTML = `
        <div class="m-pergunta-box">
          <div>${eVogal ? "Escolhe uma vogal (-250 pts)" : `Escolhe uma consoante (${escaparHtml(pub.valorAtual || "")})`}</div>
          <div class="meta-etiqueta mono-tabular">${escaparHtml(pub.textoMascarado || "")}</div>
        </div>
        <div class="rs-teclado ${eVogal ? "is-vogais" : ""}">
          ${lista
            .map(
              (l) => `
              <button type="button" class="rs-tecla mono-tabular" data-letra="${l}" ${usadas.has(l) ? "disabled" : ""}>${l}</button>
            `
            )
            .join("")}
        </div>
        <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rs-confirmar-letra" disabled>Confirmar letra</button>
      `;

      const teclas = container.querySelectorAll(".rs-tecla:not(:disabled)");
      const btnConf = container.querySelector("#btn-rs-confirmar-letra");

      teclas.forEach((btn) => {
        btn.addEventListener("click", () => {
          teclas.forEach((b) => b.classList.remove("is-selecionado"));
          btn.classList.add("is-selecionado");
          escolhida = btn.dataset.letra;
          btnConf.disabled = false;
          btnConf.textContent = `Confirmar letra "${escolhida}"`;
        });
      });

      btnConf.addEventListener("click", async () => {
        if (!escolhida || enviou) return;
        enviou = true;
        btnConf.disabled = true;
        btnConf.textContent = "A enviar...";
        try {
          await enviarAcao(eVogal ? "VOGAL" : "CONSOANTE", { letra: escolhida });
        } catch (e) {
          console.warn("Erro ao enviar letra:", e);
          enviou = false;
          btnConf.disabled = false;
          btnConf.textContent = `Confirmar letra "${escolhida}"`;
        }
      });
      return;
    }

    if (ronda.fase === "RESOLVER") {
      this.renderFormResolver(container, pub, enviarAcao, "Confirmar solução");
      return;
    }

    container.innerHTML = `
      <div class="m-pergunta-box">${escaparHtml(pub.tema || "")}</div>
      <div class="cartao m-cartao-espera">
        <h3 class="m-titulo-centro">Atenção à TV!</h3>
        <p class="m-subtitulo-centro">${escaparHtml(pub.avisoPainel || "A preparar a próxima jogada...")}</p>
      </div>
    `;
  },

  renderFormResolver(container, pub, enviarAcao, textoBotao) {
    let enviou = false;
    container.innerHTML = `
      <div class="m-pergunta-box">
        <div>${escaparHtml(pub.tema || "")}</div>
        <div class="meta-etiqueta mono-tabular">${escaparHtml(pub.textoMascarado || "")}</div>
      </div>
      <div class="campo-grupo">
        <label class="campo-rotulo" for="inp-rs-solucao">Escreve a frase completa</label>
        <input type="text" class="campo-input" id="inp-rs-solucao" maxlength="64" placeholder="Escreve sem precisar de acentos..." autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false">
      </div>
      <p class="msg-erro-inline" id="rs-erro-resolver" role="alert"></p>
      <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-rs-enviar-solucao">${escaparHtml(textoBotao)}</button>
    `;

    const inp = container.querySelector("#inp-rs-solucao");
    const err = container.querySelector("#rs-erro-resolver");
    const btn = container.querySelector("#btn-rs-enviar-solucao");

    const enviar = async () => {
      if (enviou) return;
      const txt = (inp.value || "").trim();
      if (txt.length < 3) {
        err.textContent = "Escreve a solução completa.";
        return;
      }
      enviou = true;
      btn.disabled = true;
      btn.textContent = "A validar...";
      err.textContent = "";
      try {
        await enviarAcao("RESOLVER", { texto: txt });
      } catch (e) {
        console.warn("Erro ao enviar solução:", e);
        enviou = false;
        btn.disabled = false;
        btn.textContent = textoBotao;
        err.textContent = "Falha de rede. Tenta enviar novamente.";
      }
    };

    btn.addEventListener("click", enviar);
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        enviar();
      }
    });
    setTimeout(() => inp.focus(), 60);
  }
};
