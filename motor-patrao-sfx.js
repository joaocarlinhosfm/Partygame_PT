// ==========================================================================
// EFEITOS SONOROS WEB AUDIO — PATRÃO À TUGA
// ==========================================================================
import { audio } from "./motor-core.js";

function getCtx() {
  if (!audio.ativo) return null;
  const ctx = audio.obterContexto();
  if (!ctx) return null;
  if (ctx.state === "suspended") {
    ctx.resume?.().catch(() => {});
  }
  return ctx;
}

function tocarRuidoCurto(ctx, inicio, duracao, freqFiltro, ganhoMax, tipo = "bandpass") {
  const tam = Math.max(1, Math.floor(ctx.sampleRate * duracao));
  const buf = ctx.createBuffer(1, tam, ctx.sampleRate);
  const dados = buf.getChannelData(0);
  for (let i = 0; i < tam; i++) dados[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const filtro = ctx.createBiquadFilter();
  filtro.type = tipo;
  filtro.frequency.setValueAtTime(freqFiltro, inicio);
  filtro.Q.setValueAtTime(2.2, inicio);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(ganhoMax, inicio + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);

  src.connect(filtro);
  filtro.connect(g);
  g.connect(ctx.destination);
  src.start(inicio);
  src.stop(inicio + duracao + 0.02);
}

function tocarTom(ctx, inicio, duracao, freqIni, freqFim, ganhoMax, tipo = "sine") {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freqIni, inicio);
  if (freqFim && freqFim !== freqIni) {
    osc.frequency.exponentialRampToValueAtTime(freqFim, inicio + duracao);
  }
  g.gain.setValueAtTime(0.0001, inicio);
  g.gain.exponentialRampToValueAtTime(ganhoMax, inicio + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(inicio);
  osc.stop(inicio + duracao + 0.02);
}

/**
 * Toca efeitos sonoros dedicados ao tabuleiro Patrão à Tuga.
 * @param {"dados"|"passo"|"caixa"|"martelo"|"sirene"|"hotel"|"carta"|"monopolio"} tipo
 * @param {number} [extra] Índice do passo (varia ligeiramente o tom da peça).
 */
export function tocarSomPatrao(tipo, extra = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;

  switch (tipo) {
    case "dados": {
      // Chocalho rápido + 3 batidas secas sincronizadas com os quiques no feltro
      for (let i = 0; i < 6; i++) {
        tocarRuidoCurto(ctx, t + i * 0.055, 0.032, 1700 + i * 180, 0.09);
      }
      tocarRuidoCurto(ctx, t + 0.62, 0.06, 620, 0.22);
      tocarTom(ctx, t + 0.62, 0.07, 170, 72, 0.14, "triangle");
      tocarRuidoCurto(ctx, t + 0.94, 0.045, 760, 0.15);
      tocarTom(ctx, t + 0.94, 0.055, 210, 95, 0.09, "triangle");
      tocarRuidoCurto(ctx, t + 1.18, 0.035, 900, 0.08);
      break;
    }

    case "passo": {
      // Pop suave de peão de madeira a aterrar na casa
      const pitchMul = Math.min(1.45, 1 + (extra % 12) * 0.035);
      tocarTom(ctx, t, 0.085, 290 * pitchMul, 155 * pitchMul, 0.13, "triangle");
      tocarRuidoCurto(ctx, t, 0.028, 1200 * pitchMul, 0.05);
      break;
    }

    case "caixa": {
      // "Ka-ching!" clássico de caixa registadora
      tocarRuidoCurto(ctx, t, 0.055, 3200, 0.08, "highpass");
      tocarTom(ctx, t + 0.02, 0.16, 1318.5, 1318.5, 0.14, "sine");
      tocarTom(ctx, t + 0.09, 0.34, 1975.5, 1975.5, 0.16, "sine");
      tocarTom(ctx, t + 0.09, 0.28, 2637.0, 2637.0, 0.08, "triangle");
      break;
    }

    case "martelo": {
      // Duas pancadas secas de martelo de leiloeiro ("VENDIDO!")
      tocarTom(ctx, t, 0.09, 195, 68, 0.24, "triangle");
      tocarRuidoCurto(ctx, t, 0.045, 580, 0.22);
      tocarTom(ctx, t + 0.17, 0.12, 220, 62, 0.3, "triangle");
      tocarRuidoCurto(ctx, t + 0.17, 0.06, 520, 0.28);
      break;
    }

    case "sirene": {
      // Curta sirene de polícia (Esquadra)
      for (let i = 0; i < 2; i++) {
        const s = t + i * 0.44;
        tocarTom(ctx, s, 0.22, 620, 960, 0.12, "sawtooth");
        tocarTom(ctx, s + 0.22, 0.22, 960, 620, 0.12, "sawtooth");
      }
      break;
    }

    case "hotel": {
      // Fanfarra triunfante curta ao construir Hotel
      const notas = [523.25, 659.25, 783.99, 1046.5];
      notas.forEach((f, idx) => {
        const ini = t + idx * 0.095;
        tocarTom(ctx, ini, idx === 3 ? 0.46 : 0.18, f, f, 0.13, "triangle");
        tocarTom(ctx, ini, idx === 3 ? 0.46 : 0.18, f * 0.5, f * 0.5, 0.06, "sine");
      });
      break;
    }

    case "carta": {
      // Whoosh suave de papel a virar no centro do tabuleiro
      tocarRuidoCurto(ctx, t, 0.14, 1500, 0.11, "bandpass");
      tocarTom(ctx, t + 0.08, 0.18, 440, 660, 0.06, "sine");
      break;
    }

    case "monopolio": {
      // Brilho harmónico rápido ao fechar um grupo de cor
      [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
        tocarTom(ctx, t + idx * 0.065, 0.26, f, f, 0.1, "sine");
      });
      break;
    }

    default:
      break;
  }
}
