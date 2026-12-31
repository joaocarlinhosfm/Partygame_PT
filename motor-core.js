// ==========================================================================
// MOTOR CORE — CATÁLOGO, ÁUDIO WEB API, QR CODE, TIMERS PAUSÁVEIS E FX CANVAS
// ==========================================================================

export const AVATARES = ["🦊", "🐻", "🐙", "🦁", "🐸", "🐼", "🦄", "🐧", "🐯", "🦖", "🐝", "🦉"];
export const CORES_JOGADOR = ["#ff4d6d", "#f59e0b", "#22c55e", "#06b6d4", "#6366f1", "#ec4899", "#a855f7", "#f97316"];
export const ACESSORIOS_AVATAR = [
  { id: "nenhum", nome: "Sem acessório", icone: "✨" },
  { id: "oculos", nome: "Óculos", icone: "🕶️" },
  { id: "coroa", nome: "Coroa", icone: "👑" },
  { id: "cartola", nome: "Cartola", icone: "🎩" },
  { id: "laco", nome: "Laço", icone: "🎀" },
  { id: "auriculares", nome: "Fones", icone: "🎧" }
];
export const REACOES_EMOJIS = ["😂", "🔥", "👏", "😱", "❤️"];

export const CATALOGO_JOGOS = [
  {
    id: "quem_familia",
    nome: "Quem da Família?",
    icone: "👀",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 10,
    etiqueta: "",
    descricao: "A TV lança um cenário sobre a sala e todos votam no familiar que melhor encaixa. Acerta na maioria para somar pontos!",
    regras: [
      "Lê a pergunta na TV e pensa bem em quem encaixa melhor.",
      "Escolhe um jogador no teu telemóvel e confirma o voto.",
      "Acertar na maioria vale 500 pontos (750 em unanimidade). A última ronda vale o dobro."
    ]
  },
  {
    id: "mentira_pegada",
    nome: "Mentira Pegada",
    icone: "🤥",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 8,
    etiqueta: "",
    descricao: "Preenche factos reais com uma mentira convincente. Ganha pontos ao enganar a família e ao descobrir a verdade!",
    regras: [
      "Surge um facto real com uma lacuna — inventa uma mentira que pareça verdadeira.",
      "A TV mistura as mentiras com a verdade. Vota na que achas certa!",
      "Acertar na verdade vale 1000 pontos e cada familiar enganado vale 500. A última ronda vale o dobro."
    ]
  },
  {
    id: "roda_sorte",
    nome: "Roda da Sorte",
    icone: "🎡",
    ativo: true,
    minJogadores: 2,
    maxJogadores: 8,
    etiqueta: "",
    descricao: "Desliza no telemóvel para rodar a roda, adivinha consoantes, compra vogais e resolve frases hilariantes antes dos outros!",
    regras: [
      "A roda sorteia quem começa. Na tua vez, desliza para rodar, compra uma vogal (-250 pts) ou resolve o painel.",
      "Acertar numa consoante soma o prémio por cada letra e mantém o turno. Cuidado com a Bancarrota!",
      "Quem resolver leva tudo (saldo da ronda + bónus: +1000 normal, +1500 Relâmpago) e os restantes ficam com 0 pts!"
    ]
  },
  {
    id: "rabisco_maluco",
    nome: "Rabisco Maluco",
    icone: "🎨",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 8,
    etiqueta: "",
    descricao: "Desenha expressões portuguesas com o dedo sem borracha! A sala inventa títulos falsos e tenta descobrir o original.",
    regras: [
      "Desenha no telemóvel a expressão secreta com apenas 2 cores — sem borracha nem desfazer!",
      "A TV faz replay de cada obra e todos (menos o autor) inventam um título falso convincente.",
      "Acertar no original dá +1000 pts (para ti e para o autor) e cada familiar enganado dá +500 pts!"
    ]
  },
  {
    id: "resposta_tuga",
    nome: "Resposta à Tuga",
    icone: "🎤",
    ativo: true,
    minJogadores: 3,
    maxJogadores: 10,
    etiqueta: "",
    descricao: "Duelos de comédia 1 contra 1 frente a frente! A família vota na resposta mais engraçada e decide tudo na Final com medalhas.",
    regras: [
      "Nas Rondas 1 a 4 respondes a perguntas absurdas em duelos 1 contra 1 (Ronda 4 vale o dobro).",
      "Os restantes familiares votam na melhor resposta. Conseguir 100% dos votos dá bónus de Goleada!",
      "Na Ronda 5 (Final à Tuga) todos respondem à mesma sigla e distribuem Ouro, Prata e Bronze!"
    ]
  },
  {
    id: "trivia_tuga",
    nome: "Trívia à Portuguesa",
    icone: "📚",
    ativo: true,
    minJogadores: 2,
    maxJogadores: 10,
    etiqueta: "",
    descricao: "Concurso rápido A/B/C/D sem escrita em 11 categorias divertidas, com ajuda 50/50, séries de acertos e Aposta Final!",
    regras: [
      "Lê a pergunta na TV e toca rápido em A, B, C ou D no telemóvel (quanto mais rápido, mais pontos).",
      "Tens 1 ajuda 50/50 por jogo para eliminar duas erradas e bónus por acertar várias seguidas!",
      "Na 10.ª ronda (Aposta Final) vês só a categoria, apostas os teus pontos e decides tudo no fim!"
    ]
  },
  {
    id: "bomba_tuga",
    nome: "Bomba à Tuga",
    icone: "💣",
    ativo: true,
    minJogadores: 2,
    maxJogadores: 10,
    etiqueta: "NOVO",
    descricao: "Batata quente em tempo real! Resolve micro-desafios no telemóvel para passar a bomba ao acaso antes que expluda enquanto a sala agita o pavio.",
    regras: [
      "Quem tem a bomba resolve um micro-desafio rápido no telemóvel e ela é atirada ao acaso para outro familiar.",
      "Quem não tem a bomba pode carregar em Agitar para acelerar ligeiramente o pavio e criar pressão!",
      "Cada passe dá +150 pts e sobreviver à explosão dá +400 pts (quem rebenta fica com metade da ronda)."
    ]
  },
  {
    id: "leilao_maluco",
    nome: "Leilão Maluco",
    icone: "🔨",
    ativo: true,
    minJogadores: 2,
    maxJogadores: 10,
    etiqueta: "NOVO",
    descricao: "Leilão ao vivo de caixas mistério! Alguns jogadores recebem pistas secretas — faz blefe ou apanha o melhor tesouro antes do martelo.",
    regras: [
      "Todos começam com 2000 moedas. Cada ronda põe em leilão uma caixa mistério com pista na TV.",
      "Alguns jogadores recebem uma pista secreta no telemóvel — cuidado com os blefes!",
      "Cada lance reinicia o martelo (5.8s). O valor das caixas entra logo no saldo — vence quem tiver mais moedas!"
    ]
  },
  {
    id: "patrao_tuga",
    nome: "Patrão à Tuga",
    icone: "🎩",
    ativo: true,
    minJogadores: 2,
    maxJogadores: 10,
    etiqueta: "NOVO",
    descricao: "Monopoly tradicional de 40 casas em Portugal! Compra bairros, abre Tascas e Hotéis, foge da Esquadra e disputa leilões relâmpago.",
    regras: [
      "Começas com 500 €. Na tua vez, lança os dados no telemóvel e avança pelo tabuleiro de 40 casas.",
      "Se caíres numa propriedade livre, podes comprar, abrir Leilão Relâmpago (10s) ou passar!",
      "A cada 3 rondas entra um Evento Global. No fim vence quem tiver maior património total!"
    ]
  }
];

export function prefereMovimentoReduzido() {
  return typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function paraLista(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === "object") return Object.values(val);
  return [];
}

export function cssEscape(valor) {
  const s = String(valor ?? "");
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(s);
  }
  return s.replace(/["\\#.:[\]()]/g, "\\$&");
}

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
  container.innerHTML = `<div class="qr-fallback-msg">Introduz o código abaixo no telemóvel.</div>`;
}

// ==========================================================================
// SINTETIZADOR DE ÁUDIO WEB AUDIO API (PARTILHADO COM A CRISTINA FERREIRA)
// ==========================================================================
class MotorAudio {
  constructor() {
    this.ctx = null;
    this.saida = null;
    this.ativo = true;
    this.musicaAtiva = false;
    this.musicaTimer = 0;
    this.musicaPasso = 0;
    this.musicaModo = "lobby";
    this.musicaDuck = false;
  }

  definirDuckMusica(ativo) {
    this.musicaDuck = Boolean(ativo);
  }

  definirMusicaAtiva(v) {
    this.musicaAtiva = Boolean(v);
    if (!this.musicaAtiva || !this.ativo) {
      this.pararMusica();
    } else {
      this.iniciarMusica(this.musicaModo);
    }
  }

  pararMusica() {
    clearInterval(this.musicaTimer);
    this.musicaTimer = 0;
  }

  iniciarMusica(modo = "lobby") {
    this.musicaModo = modo;
    if (!this.musicaAtiva || !this.ativo) return;
    if (this.musicaTimer) return;
    this.desbloquear();

    // Progressão quente e subtil de estúdio (sem cansar os ouvidos)
    const acordes = {
      lobby: [
        [261.63, 329.63, 392.00], // C
        [220.00, 261.63, 329.63], // Am
        [174.61, 220.00, 261.63], // F
        [196.00, 246.94, 293.66]  // G
      ],
      podio: [
        [261.63, 329.63, 392.00, 523.25],
        [293.66, 369.99, 440.00, 587.33],
        [329.63, 415.30, 493.88, 659.25],
        [261.63, 329.63, 392.00, 523.25]
      ]
    };

    const tocarCompasso = () => {
      if (!this.musicaAtiva || !this.ativo || !this.ctx || this.ctx.state !== "running") return;
      const seq = acordes[this.musicaModo] || acordes.lobby;
      const notas = seq[this.musicaPasso % seq.length];
      this.musicaPasso += 1;
      const vol = this.musicaDuck ? 0.008 : 0.028;
      notas.forEach((f, idx) => {
        this.nota(f, this.musicaModo === "podio" ? 1.1 : 1.7, "sine", vol, idx * 0.14);
      });
    };

    tocarCompasso();
    this.musicaTimer = setInterval(tocarCompasso, 1900);
  }

  obterContexto() {
    this.desbloquear();
    return this.ctx;
  }

  desbloquear() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
          // Compressor suave + ganho mestre para igualar volume na TV sem distorção
          const master = this.ctx.createGain();
          master.gain.value = 1.65;
          const comp = this.ctx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 18;
          comp.ratio.value = 6;
          comp.attack.value = 0.004;
          comp.release.value = 0.14;
          master.connect(comp);
          comp.connect(this.ctx.destination);
          this.saida = master;
        } catch (e) {
          console.warn("AudioContext indisponível:", e);
        }
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  definirAtivo(v) {
    this.ativo = Boolean(v);
    if (!this.ativo) this.pararMusica();
    else if (this.musicaAtiva) this.iniciarMusica(this.musicaModo);
  }

  nota(freq, duracao = 0.12, tipo = "triangle", volume = 0.22, atraso = 0) {
    if (!this.ativo) return;
    this.desbloquear();
    if (!this.ctx) return;

    const agora = this.ctx.currentTime + atraso;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const ataque = Math.min(0.012, duracao * 0.18);
    const vol = Math.max(0.001, Math.min(0.45, volume));

    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, agora);

    gain.gain.setValueAtTime(0.0001, agora);
    gain.gain.exponentialRampToValueAtTime(vol, agora + ataque);
    gain.gain.exponentialRampToValueAtTime(0.0001, agora + Math.max(ataque + 0.01, duracao));

    osc.connect(gain);
    gain.connect(this.saida || this.ctx.destination);
    osc.start(agora);
    osc.stop(agora + duracao + 0.03);
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch {}
    };
  }

  tocar(evento, extra = 0) {
    if (!this.ativo) return;
    switch (evento) {
      case "clique":
        this.nota(540, 0.07, "sine", 0.18);
        break;
      case "pino": {
        // Claque físico de duas camadas (paleta + madeira) audível na TV
        const tom = (Math.abs(extra) % 4);
        this.nota(980 + tom * 70, 0.042, "triangle", 0.26, 0);
        this.nota(290 + tom * 22, 0.032, "square", 0.14, 0);
        break;
      }
      case "letra":
        this.nota(523.25 * Math.pow(1.06, Math.min(extra, 10)), 0.18, "triangle", 0.28);
        break;
      case "erro":
        this.nota(220, 0.15, "sawtooth", 0.16, 0);
        this.nota(175, 0.22, "sawtooth", 0.17, 0.12);
        break;
      case "bancarrota":
        this.nota(311, 0.16, "sawtooth", 0.22, 0);
        this.nota(277, 0.16, "sawtooth", 0.22, 0.15);
        this.nota(246, 0.18, "sawtooth", 0.23, 0.30);
        this.nota(185, 0.42, "sawtooth", 0.26, 0.46);
        break;
      case "buzzer":
        this.nota(660, 0.1, "square", 0.2, 0);
        this.nota(880, 0.18, "square", 0.22, 0.08);
        break;
      case "entrada":
        this.nota(440, 0.11, "triangle", 0.22, 0);
        this.nota(660, 0.15, "triangle", 0.24, 0.08);
        break;
      case "pronto":
        this.nota(587, 0.09, "triangle", 0.22, 0);
        this.nota(880, 0.14, "triangle", 0.24, 0.07);
        break;
      case "tick":
        this.nota(760, 0.05, "square", 0.12);
        break;
      case "revelar":
        this.nota(330, 0.12, "triangle", 0.22, 0);
        this.nota(494, 0.14, "triangle", 0.22, 0.09);
        this.nota(659, 0.24, "triangle", 0.25, 0.18);
        break;
      case "mentira":
        this.nota(380, 0.12, "sawtooth", 0.16, 0);
        this.nota(290, 0.2, "sawtooth", 0.17, 0.1);
        break;
      case "verdade":
        this.nota(523.25, 0.12, "triangle", 0.25, 0);
        this.nota(659.25, 0.12, "triangle", 0.25, 0.09);
        this.nota(783.99, 0.14, "triangle", 0.26, 0.18);
        this.nota(1046.5, 0.36, "triangle", 0.28, 0.27);
        break;
      case "podio":
        [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => {
          this.nota(f, i === 5 ? 0.48 : 0.14, "triangle", 0.26, i * 0.12);
        });
        break;
      case "agitar":
        this.nota(310, 0.055, "square", 0.16, 0);
        this.nota(440, 0.055, "square", 0.18, 0.05);
        break;
      case "explosao":
        this.nota(140, 0.18, "sawtooth", 0.4, 0);
        this.nota(95, 0.28, "sawtooth", 0.42, 0.05);
        this.nota(62, 0.52, "triangle", 0.45, 0.1);
        this.nota(190, 0.12, "square", 0.25, 0.02);
        break;
      case "martelo":
        // Pancada de martelo de leilão em madeira
        this.nota(240, 0.06, "triangle", 0.34, 0);
        this.nota(140, 0.08, "square", 0.2, 0);
        this.nota(190, 0.05, "triangle", 0.18, 0.06);
        break;
      case "moeda":
        this.nota(987.77, 0.075, "triangle", 0.2, 0);
        this.nota(1318.51, 0.16, "triangle", 0.24, 0.06);
        break;
    }
  }
}

export const audio = new MotorAudio();

// ==========================================================================
// GESTOR DE TIMERS PAUSÁVEIS E CANCELÁVEIS (ZERO DEADLOCKS EM PAUSA)
// ==========================================================================
export class GestorTimers {
  constructor() {
    this.tarefas = new Set(); // { id, fn, terminaEm, restanteMs }
    this.contagens = new Set(); // { rafId, duracaoMs, restanteMs, inicio, aoProgresso, aoTerminar }
    this.canceladores = new Set();
    this.pausado = false;
    this.geracao = 0;
  }

  agendar(fn, ms) {
    const espera = Math.max(0, ms);
    const tarefa = { id: 0, fn, terminaEm: performance.now() + espera, restanteMs: espera };
    this.tarefas.add(tarefa);
    if (!this.pausado) {
      tarefa.id = setTimeout(() => {
        this.tarefas.delete(tarefa);
        fn();
      }, espera);
    }
    return tarefa;
  }

  // Espera assíncrona pausável e cancelável: retorna true se concluiu normalmente, false se cancelada
  esperar(ms) {
    const geracaoAtual = this.geracao;
    return new Promise((resolve) => {
      const tarefa = this.agendar(() => {
        resolve(this.geracao === geracaoAtual);
      }, ms);
      tarefa.resolveCancelado = () => resolve(false);
    });
  }

  // Contagem suave a 60fps com suporte nativo a pausa/retoma
  contar(duracaoMs, aoProgresso, aoTerminar) {
    const item = {
      rafId: 0,
      duracaoMs: Math.max(1, duracaoMs),
      restanteMs: Math.max(0, duracaoMs),
      inicio: performance.now(),
      aoProgresso,
      aoTerminar
    };
    this.contagens.add(item);

    const rodar = () => {
      if (this.pausado || !this.contagens.has(item)) return;
      const agora = performance.now();
      const decorrido = agora - item.inicio;
      const rest = Math.max(0, item.restanteMs - decorrido);
      const prog = rest / item.duracaoMs;

      if (typeof item.aoProgresso === "function") {
        item.aoProgresso(prog, rest);
      }

      if (this.pausado || !this.contagens.has(item)) return;

      if (rest > 0) {
        item.rafId = requestAnimationFrame(rodar);
      } else {
        this.contagens.delete(item);
        if (typeof item.aoTerminar === "function") item.aoTerminar();
      }
    };

    item.rodar = rodar;
    if (!this.pausado) {
      item.rafId = requestAnimationFrame(rodar);
    }
    return item;
  }

  obterTempoRestantePrincipal() {
    for (const item of this.contagens) {
      if (this.pausado) return item.restanteMs;
      return Math.max(0, item.restanteMs - (performance.now() - item.inicio));
    }
    for (const tarefa of this.tarefas) {
      if (this.pausado) return tarefa.restanteMs;
      return Math.max(0, tarefa.terminaEm - performance.now());
    }
    return 0;
  }

  pausar() {
    if (this.pausado) return;
    this.pausado = true;
    const agora = performance.now();

    for (const tarefa of this.tarefas) {
      clearTimeout(tarefa.id);
      tarefa.id = 0;
      tarefa.restanteMs = Math.max(0, tarefa.terminaEm - agora);
    }

    for (const item of this.contagens) {
      cancelAnimationFrame(item.rafId);
      item.rafId = 0;
      item.restanteMs = Math.max(0, item.restanteMs - (agora - item.inicio));
    }
  }

  retomar() {
    if (!this.pausado) return;
    this.pausado = false;
    const agora = performance.now();

    for (const tarefa of [...this.tarefas]) {
      tarefa.terminaEm = agora + tarefa.restanteMs;
      tarefa.id = setTimeout(() => {
        this.tarefas.delete(tarefa);
        tarefa.fn();
      }, tarefa.restanteMs);
    }

    for (const item of [...this.contagens]) {
      item.inicio = agora;
      item.rafId = requestAnimationFrame(item.rodar);
    }
  }

  // Avança imediatamente a próxima espera/contagem pendente (usado em "Saltar fase")
  forcarFimAtual() {
    if (this.contagens.size > 0) {
      const [item] = [...this.contagens];
      cancelAnimationFrame(item.rafId);
      this.contagens.delete(item);
      this.retomar();
      if (typeof item.aoTerminar === "function") item.aoTerminar();
      return true;
    }

    if (this.tarefas.size > 0) {
      const [tarefa] = [...this.tarefas];
      clearTimeout(tarefa.id);
      this.tarefas.delete(tarefa);
      this.retomar();
      tarefa.fn();
      return true;
    }

    this.retomar();
    return false;
  }

  registarCancelador(fn) {
    if (typeof fn === "function") this.canceladores.add(fn);
  }

  limparTudo() {
    this.geracao += 1;
    this.pausado = false;

    for (const tarefa of this.tarefas) {
      clearTimeout(tarefa.id);
      if (typeof tarefa.resolveCancelado === "function") {
        tarefa.resolveCancelado();
      }
    }
    this.tarefas.clear();

    for (const item of this.contagens) {
      cancelAnimationFrame(item.rafId);
    }
    this.contagens.clear();

    for (const fn of this.canceladores) {
      try { fn(); } catch (e) { console.warn("Erro ao cancelar efeito:", e); }
    }
    this.canceladores.clear();
  }
}

// ==========================================================================
// NÚMEROS ROLANTES SUAVES CANCELÁVEIS (d3motion-updated)
// ==========================================================================
export function rollNumero(el, de, para, duracaoMs = 720, sufixo = " pts") {
  if (!el) return () => {};
  if (prefereMovimentoReduzido() || de === para || duracaoMs <= 0) {
    el.textContent = `${para}${sufixo}`;
    return () => {};
  }
  let cancelado = false;
  let rafId = 0;
  const inicio = performance.now();
  const diff = para - de;

  function passo(agora) {
    if (cancelado) return;
    const t = Math.min(1, (agora - inicio) / duracaoMs);
    const ease = 1 - Math.pow(1 - t, 3);
    const atual = Math.round(de + diff * ease);
    el.textContent = `${atual}${sufixo}`;
    if (t < 1) {
      rafId = requestAnimationFrame(passo);
    }
  }
  rafId = requestAnimationFrame(passo);
  return () => {
    cancelado = true;
    cancelAnimationFrame(rafId);
  };
}

// ==========================================================================
// MOTOR FX CANVAS (CANHÕES LATERAIS 3D + REAÇÕES + DEBOUNCE RESIZE)
// ==========================================================================
export class MotorFxCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.particulas = [];
    this.emojis = [];
    this.rodando = false;
    this.ultimoT = 0;
    this.resizeTimer = null;

    if (this.canvas) {
      this.redimensionar();
      window.addEventListener("resize", () => {
        clearTimeout(this.resizeTimer);
        this.resizeTimer = setTimeout(() => this.redimensionar(), 120);
      });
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

  lancarConfetis(quantidade = 80) {
    if (!this.ctx || prefereMovimentoReduzido()) return;
    const cores = ["#ff4d6d", "#facc15", "#22c55e", "#38bdf8", "#a855f7", "#ffffff"];
    const metade = Math.ceil(quantidade / 2);

    for (let lado = 0; lado < 2; lado++) {
      const origemX = lado === 0 ? Math.min(310, this.largura * 0.25) : this.largura - 24;
      const dir = lado === 0 ? 1 : -1;
      for (let i = 0; i < metade; i++) {
        const ang = (Math.PI * 0.22) + Math.random() * (Math.PI * 0.28);
        const vel = 420 + Math.random() * 440;
        this.particulas.push({
          x: origemX,
          y: this.altura * (0.68 + Math.random() * 0.22),
          vx: dir * Math.cos(ang) * vel,
          vy: -Math.sin(ang) * vel - 120,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 6 + Math.random() * 8,
          w: 9 + Math.random() * 6,
          h: 5 + Math.random() * 5,
          cor: cores[(i + lado * 3) % cores.length],
          vida: 2.8 + Math.random() * 1.4
        });
      }
    }
    this.iniciarLoop();
  }

  lancarReacao(emoji, autor = "") {
    if (!this.ctx || prefereMovimentoReduzido()) return;
    this.emojis.push({
      emoji,
      autor,
      x: this.largura * (0.3 + Math.random() * 0.58),
      y: this.altura - 30,
      vy: 140 + Math.random() * 60,
      fase: Math.random() * Math.PI * 2,
      vida: 2.6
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

    const drag = Math.exp(-1.35 * dt);

    for (let i = this.particulas.length - 1; i >= 0; i--) {
      const p = this.particulas[i];
      p.vida -= dt;
      p.vx *= drag;
      p.vy = p.vy * drag + 520 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.tilt += p.vtilt * dt;

      if (p.vida <= 0 || p.y > this.altura + 40) {
        this.particulas.splice(i, 1);
        continue;
      }
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.scale(1, Math.max(0.18, Math.abs(Math.cos(p.tilt))));
      g.globalAlpha = Math.min(1, p.vida / 0.7);
      g.fillStyle = p.cor;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }

    for (let i = this.emojis.length - 1; i >= 0; i--) {
      const e = this.emojis[i];
      e.vida -= dt;
      e.y -= e.vy * dt;
      e.x += Math.sin(e.vida * 4 + e.fase) * 28 * dt;
      if (e.vida <= 0) {
        this.emojis.splice(i, 1);
        continue;
      }
      g.save();
      g.globalAlpha = Math.min(1, e.vida / 0.65);
      g.font = "42px system-ui, Apple Color Emoji, Segoe UI Emoji";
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
