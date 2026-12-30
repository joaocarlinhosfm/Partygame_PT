// ==========================================================================
// MOTOR CORE — CATÁLOGO, ÁUDIO WEB API, QR CODE, RELÓGIO ÚNICO E FX CANVAS
// ==========================================================================

export const AVATARES = ["🦊", "🐻", "🐙", "🦁", "🐸", "🐼", "🦄", "🐧", "🐯", "🦖", "🐝", "🦉"];
export const CORES_JOGADOR = ["#ff4d6d", "#f59e0b", "#22c55e", "#06b6d4", "#6366f1", "#ec4899"];
export const REACOES_EMOJIS = ["😂", "🔥", "👏", "😱", "❤️"];

export const CATALOGO_JOGOS = [
  {
    id: "quem_familia",
    nome: "Quem da Família?",
    icone: "👀",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 10,
    etiqueta: "Votação Social · Todas as idades",
    descricao: "A TV lança um cenário sobre a sala e todos votam no familiar que melhor encaixa. Acerta na maioria para somar pontos!",
    regras: [
      "Lê a pergunta na TV e pensa bem em quem encaixa melhor.",
      "Escolhe um jogador no teu telemóvel e confirma o voto.",
      "Acertar na maioria dá +500 pts · Unanimidade dá +750 pts · Última ronda a dobrar!"
    ]
  },
  {
    id: "mentira_pegada",
    nome: "Mentira Pegada",
    icone: "🤥",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 8,
    etiqueta: "Bluff & Criatividade",
    descricao: "Preenche factos reais com uma mentira convincente. Ganha pontos ao enganar a família e ao descobrir a verdade!",
    regras: [
      "Surge um facto real com uma lacuna — inventa uma mentira que pareça verdadeira.",
      "A TV mistura as mentiras com a verdade. Vota na que achas certa!",
      "Acertar na verdade: +1000 pts · Cada familiar enganado: +500 pts · Final a dobrar!"
    ]
  },
  {
    id: "sem_filtro",
    nome: "Resposta à Tuga",
    icone: "🎤",
    ativo: false,
    etiqueta: "Em breve · Criatividade",
    descricao: "Duelos de respostas absurdas frente a frente com votação da sala inteira."
  },
  {
    id: "rabisco_maluco",
    nome: "Rabisco Maluco",
    icone: "🎨",
    ativo: false,
    etiqueta: "Em breve · Desenho",
    descricao: "Desenha expressões portuguesas com o dedo sem borracha e tenta adivinhar."
  }
];

// ==========================================================================
// UTILITÁRIOS DE TEXTO, BARALHAMENTO E CÓDIGO DE SALA
// ==========================================================================
export function gerarCodigoSala() {
  const letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Sem O, I, 0, 1
  let cod = "";
  for (let i = 0; i < 4; i++) {
    cod += letras[Math.floor(Math.random() * letras.length)];
  }
  return cod;
}

export function normalizarTexto(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function limparExibicaoMentira(str) {
  return String(str || "")
    .trim()
    .replace(/[.!?]+$/g, "")
    .toUpperCase();
}

// Hash determinístico leve (FNV-1a 32-bit) para validar a verdade sem expor o texto no Firebase
export function hashCurto(textoNormalizado) {
  let h = 2166136261;
  for (let i = 0; i < textoNormalizado.length; i++) {
    h ^= textoNormalizado.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

export function escaparHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ==========================================================================
// GERADOR DE QR CODE VETORIAL (SVG)
// ==========================================================================
export function renderizarQrCode(container, urlDestino) {
  if (!container) return;
  if (typeof window.qrcode === "function") {
    try {
      const qr = window.qrcode(0, "M");
      qr.addData(urlDestino);
      qr.make();
      container.innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
      return;
    } catch (e) {
      console.warn("Falha ao gerar QR SVG:", e);
    }
  }
  container.innerHTML = `<div style="color:#0f172a;font-weight:800;font-size:13px;padding:12px;text-align:center;">Usa o código abaixo em<br>jogar.html</div>`;
}

// ==========================================================================
// SINTETIZADOR DE ÁUDIO WEB AUDIO API (ZERO FICHEIROS MP3)
// ==========================================================================
class MotorAudio {
  constructor() {
    this.ctx = null;
    this.ativo = true;
  }

  desbloquear() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  definirAtivo(v) {
    this.ativo = Boolean(v);
  }

  nota(freq, duracao = 0.12, tipo = "triangle", volume = 0.12, atraso = 0) {
    if (!this.ativo) return;
    this.desbloquear();
    if (!this.ctx) return;

    const agora = this.ctx.currentTime + atraso;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, agora);

    gain.gain.setValueAtTime(0.0001, agora);
    gain.gain.exponentialRampToValueAtTime(volume, agora + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, agora + duracao);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(agora);
    osc.stop(agora + duracao + 0.02);
  }

  tocar(evento) {
    if (!this.ativo) return;
    switch (evento) {
      case "clique":
        this.nota(540, 0.06, "sine", 0.09);
        break;
      case "entrada":
        this.nota(440, 0.1, "triangle", 0.11, 0);
        this.nota(660, 0.14, "triangle", 0.12, 0.08);
        break;
      case "pronto":
        this.nota(587, 0.08, "sine", 0.09, 0);
        this.nota(880, 0.1, "sine", 0.09, 0.06);
        break;
      case "tick":
        this.nota(760, 0.045, "square", 0.05);
        break;
      case "revelar":
        this.nota(330, 0.12, "triangle", 0.11, 0);
        this.nota(494, 0.14, "triangle", 0.11, 0.09);
        this.nota(659, 0.22, "triangle", 0.13, 0.18);
        break;
      case "mentira":
        this.nota(380, 0.11, "sawtooth", 0.08, 0);
        this.nota(290, 0.18, "sawtooth", 0.08, 0.1);
        break;
      case "verdade":
        this.nota(523.25, 0.12, "triangle", 0.13, 0);
        this.nota(659.25, 0.12, "triangle", 0.13, 0.09);
        this.nota(783.99, 0.14, "triangle", 0.14, 0.18);
        this.nota(1046.5, 0.34, "triangle", 0.15, 0.27);
        break;
      case "podio":
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
          this.nota(f, i === 5 ? 0.48 : 0.14, "triangle", 0.14, i * 0.12);
        });
        break;
    }
  }
}

export const audio = new MotorAudio();

// ==========================================================================
// GESTOR DE TIMERS CANCELÁVEIS (ZERO TIMERS FANTASMA EM INTERRUPÇÕES)
// ==========================================================================
export class GestorTimers {
  constructor() {
    this.timeouts = new Set();
    this.intervals = new Set();
  }

  agendar(fn, ms) {
    const id = setTimeout(() => {
      this.timeouts.delete(id);
      fn();
    }, ms);
    this.timeouts.add(id);
    return id;
  }

  repetir(fn, ms) {
    const id = setInterval(fn, ms);
    this.intervals.add(id);
    return id;
  }

  limparTudo() {
    for (const id of this.timeouts) clearTimeout(id);
    for (const id of this.intervals) clearInterval(id);
    this.timeouts.clear();
    this.intervals.clear();
  }
}

// ==========================================================================
// NÚMEROS ROLANTES SUAVES (d3motion-updated: contagem tabular sem tremer)
// ==========================================================================
export function rollNumero(el, de, para, duracaoMs = 680, sufixo = " pts") {
  if (!el) return;
  const inicio = performance.now();
  const diff = para - de;
  function passo(agora) {
    const t = Math.min(1, (agora - inicio) / duracaoMs);
    const ease = 1 - Math.pow(1 - t, 3);
    const atual = Math.round(de + diff * ease);
    el.textContent = `${atual}${sufixo}`;
    if (t < 1) requestAnimationFrame(passo);
  }
  requestAnimationFrame(passo);
}

// ==========================================================================
// MOTOR FX CANVAS (CONFETIS + REAÇÕES FLUTUANTES COM DPR NÍTIDO)
// ==========================================================================
export class MotorFxCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.particulas = [];
    this.emojis = [];
    this.rodando = false;
    this.ultimoT = 0;

    if (this.canvas) {
      this.redimensionar();
      window.addEventListener("resize", () => this.redimensionar());
    }
  }

  redimensionar() {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.largura = window.innerWidth;
    this.altura = window.innerHeight;
    this.canvas.width = Math.round(this.largura * dpr);
    this.canvas.height = Math.round(this.altura * dpr);
    this.dpr = dpr;
  }

  lancarConfetis(quantidade = 90) {
    if (!this.ctx) return;
    const cores = ["#ff4d6d", "#facc15", "#22c55e", "#38bdf8", "#a855f7", "#ffffff"];
    for (let i = 0; i < quantidade; i++) {
      this.particulas.push({
        x: this.largura * (0.2 + Math.random() * 0.6),
        y: -16 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 260,
        vy: 140 + Math.random() * 240,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        w: 8 + Math.random() * 7,
        h: 5 + Math.random() * 5,
        cor: cores[i % cores.length],
        vida: 3.4 + Math.random() * 1.4
      });
    }
    this.iniciarLoop();
  }

  lancarReacao(emoji, autor = "") {
    if (!this.ctx) return;
    this.emojis.push({
      emoji,
      autor,
      x: this.largura * (0.22 + Math.random() * 0.62),
      y: this.altura - 30,
      vy: 130 + Math.random() * 65,
      fase: Math.random() * Math.PI * 2,
      vida: 2.8,
      vidaMax: 2.8
    });
    this.iniciarLoop();
  }

  iniciarLoop() {
    if (this.rodando || !this.ctx) return;
    this.rodando = true;
    this.ultimoT = performance.now();
    const tick = (agora) => {
      const dt = Math.min(0.05, (agora - this.ultimoT) / 1000);
      this.ultimoT = agora;
      this.desenhar(dt);
      if (this.particulas.length || this.emojis.length) {
        requestAnimationFrame(tick);
      } else {
        this.rodando = false;
      }
    };
    requestAnimationFrame(tick);
  }

  desenhar(dt) {
    const g = this.ctx;
    g.save();
    g.resetTransform();
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.scale(this.dpr, this.dpr);

    // Confetis
    for (let i = this.particulas.length - 1; i >= 0; i--) {
      const p = this.particulas[i];
      p.vida -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.rot += p.vrot * dt;
      if (p.vida <= 0 || p.y > this.altura + 30) {
        this.particulas.splice(i, 1);
        continue;
      }
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.globalAlpha = Math.min(1, p.vida);
      g.fillStyle = p.cor;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }

    // Emojis flutuantes
    for (let i = this.emojis.length - 1; i >= 0; i--) {
      const e = this.emojis[i];
      e.vida -= dt;
      e.y -= e.vy * dt;
      e.x += Math.sin(e.vida * 4 + e.fase) * 32 * dt;
      if (e.vida <= 0) {
        this.emojis.splice(i, 1);
        continue;
      }
      const alpha = Math.min(1, e.vida / 0.7);
      g.save();
      g.globalAlpha = alpha;
      g.font = "44px system-ui, Apple Color Emoji, Segoe UI Emoji";
      g.textAlign = "center";
      g.fillText(e.emoji, e.x, e.y);
      if (e.autor) {
        g.font = "700 13px Plus Jakarta Sans, system-ui, sans-serif";
        g.fillStyle = "#ffffff";
        g.shadowColor = "rgba(0,0,0,0.65)";
        g.shadowBlur = 6;
        g.fillText(e.autor, e.x, e.y + 18);
      }
      g.restore();
    }

    g.restore();
  }
}
