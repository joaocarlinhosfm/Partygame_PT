// ==========================================================================
// MOTOR APRESENTADOR 3D — TÓ-ZÉ (Three.js + Fallback SVG + Voz Híbrida PT-PT)
// ==========================================================================
import { FALAS_CRISTINA } from "./dados-apresentador.js";
import { audio } from "./motor-core.js";

const CORES_EMOCAO = {
  idle: 0x38bdf8,
  acenar: 0xfacc15,
  boas_vindas: 0x22c55e,
  festa: 0xfacc15,
  impaciente: 0xf59e0b,
  surpreso: 0x38bdf8,
  provocar: 0xf97316,
  gargalhada: 0xff4d6d,
  choque: 0xef4444,
  olhar_desconfiado: 0xa855f7
};

export class ApresentadorToZe {
  constructor({ canvas, fallbackEl, balaoEl, textoEl }) {
    this.canvas = canvas;
    this.fallbackEl = fallbackEl;
    this.balaoEl = balaoEl;
    this.textoEl = textoEl;

    this.modoVoz = "audio"; // 'audio' | 'pt' | 'cartoon' | 'mudo'
    this.vozPreferidaUri = "";
    this.ttsProxyUrl = "";
    this.cacheTtsAoVivo = new Map();
    this.ttsAbortCtrl = null;
    this.somGlobalAtivo = true;
    this.rafAtivo = false;
    this.rafId = 0;
    this.renderFn = null;
    this.filtro = "familia";  // 'familia' | 'amigos'
    this.emocao = "idle";
    this.emocaoTimer = null;
    this.balaoTimer = null;
    this.cartoonTimer = null;
    this.historicoFalas = [];
    this.historicoAudio = [];
    this.manifestoAudio = null;
    this.audioPlayer = null;
    this.usandoAndroidTTS = false;

    this.aFalar = false;
    this.bocaAberta = 0;
    this.olharAlvo = { x: 0, y: 0 };
    this.olharAtual = { x: 0, y: 0 };

    this.usando3D = false;
    this.vozesPt = [];
    this.onVozesAtualizadas = null;

    this.carregarManifestoAudio();
    this.iniciarMotoresVoz();

    this.iniciarVisual();
  }

  carregarManifestoAudio() {
    if (typeof fetch !== "function") return;
    fetch("./audio/mila/manifest.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((dados) => {
        if (dados && typeof dados === "object") this.manifestoAudio = dados;
      })
      .catch(() => {});
  }

  iniciarMotoresVoz() {
    const carregarVozes = () => {
      // Prioriza a ponte nativa AndroidTTS quando corre no APK da Android TV
      if (window.AndroidTTS && typeof window.AndroidTTS.isAvailable === "function" && window.AndroidTTS.isAvailable()) {
        this.usandoAndroidTTS = true;
        try {
          const lista = JSON.parse(window.AndroidTTS.getVoices() || "[]");
          if (Array.isArray(lista)) {
            this.vozesPt = lista.sort((a, b) => this.pontuarVoz(b) - this.pontuarVoz(a));
          }
        } catch {
          this.vozesPt = [];
        }
        if (typeof this.onVozesAtualizadas === "function") {
          this.onVozesAtualizadas(this.vozesPt);
        }
        return;
      }

      if ("speechSynthesis" in window) {
        const todas = window.speechSynthesis.getVoices() || [];
        const pt = todas.filter((v) => v.lang && v.lang.toLowerCase().startsWith("pt"));
        this.vozesPt = pt.sort((a, b) => this.pontuarVoz(b) - this.pontuarVoz(a));
        if (typeof this.onVozesAtualizadas === "function") {
          this.onVozesAtualizadas(this.vozesPt);
        }
      }
    };

    window.__onAndroidTtsReady = () => carregarVozes();
    window.__onAndroidTtsEvent = (seq, tipo) => {
      if (seq !== (this.falaSeq || 0)) return;
      if (tipo === "start") {
        this.aFalar = true;
        audio.definirDuckMusica(true);
      } else if (tipo === "end") {
        this.aFalar = false;
        this.bocaAberta = 0;
        audio.definirDuckMusica(false);
      } else if (tipo === "error") {
        this.aFalar = false;
        this.bocaAberta = 0;
        audio.definirDuckMusica(false);
        this.falarCartoon(this._ultimoTextoFala || "");
      }
    };

    carregarVozes();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = carregarVozes;
    }
  }

  pontuarVoz(v) {
    if (!v) return 0;
    const lang = String(v.lang || "").toLowerCase();
    const nome = String(v.name || "").toLowerCase();
    let score = 0;
    if (lang === "pt-pt") score += 100;
    else if (lang.startsWith("pt-pt")) score += 90;
    else if (lang.startsWith("pt")) score += 30;

    if (/natural|neural/.test(nome)) score += 60;
    if (/enhanced|premium|studio/.test(nome)) score += 50;
    if (/google/.test(nome)) score += 35;
    if (/online/.test(nome)) score += 25;
    if (/duarte|joao|joão|tiago|diogo|pedro|miguel|rui|cristiano|antonio|antónio/.test(nome)) score += 15;
    if (/espeak|compact|festival|flite/.test(nome)) score -= 40;
    return score;
  }

  obterVozesPt() {
    return this.vozesPt;
  }

  obterVozAtiva() {
    if (!this.vozesPt.length) return null;
    if (this.vozPreferidaUri) {
      const escolhida = this.vozesPt.find((v) => v.voiceURI === this.vozPreferidaUri || v.name === this.vozPreferidaUri);
      if (escolhida) return escolhida;
    }
    return this.vozesPt[0];
  }

  definirVozPt(uri) {
    this.vozPreferidaUri = String(uri || "");
  }

  definirTtsProxyUrl(url) {
    this.ttsProxyUrl = String(url || "").trim().replace(/\/+$/, "");
  }

  definirModoVoz(modo) {
    this.modoVoz = modo;
    if (modo === "mudo") this.calar();
  }

  definirSomGlobal(ativo) {
    this.somGlobalAtivo = Boolean(ativo);
    if (!this.somGlobalAtivo) this.calar();
  }

  definirVisivel3D(visivel) {
    this.visivelExplicito = Boolean(visivel);
    if (this.visivelExplicito) this.retomarLoop3D();
    else this.pausarLoop3D();
  }

  pausarLoop3D() {
    if (!this.rafAtivo) return;
    this.rafAtivo = false;
    cancelAnimationFrame(this.rafId);
  }

  retomarLoop3D() {
    if (this.visivelExplicito === false || !this.usando3D || this.rafAtivo || !this.renderFn || document.hidden) return;
    this.rafAtivo = true;
    this.rafId = requestAnimationFrame(this.renderFn);
  }

  definirFiltro(filtro) {
    this.filtro = filtro === "amigos" ? "amigos" : "familia";
  }

  definirPalco(modo) {
    // Estúdio dedicado à esquerda (280px): orienta o olhar da Cristina Ferreira para o palco à direita
    if (modo === "lobby") this.olharPara(0.42, 0.12);
    else if (modo === "ronda" || modo === "tabela") this.olharPara(0.36, 0.16);
    else if (modo === "podio") this.olharPara(0.28, 0.08);
    else this.olharPara(0.34, 0.06);
  }

  olharPara(x, y) {
    this.olharAlvo.x = Math.max(-0.6, Math.min(0.6, x));
    this.olharAlvo.y = Math.max(-0.4, Math.min(0.4, y));
  }

  definirEmocao(emocao, duracaoMs = 3400) {
    this.emocao = emocao || "idle";
    clearTimeout(this.emocaoTimer);
    if (this.emocao !== "idle" && duracaoMs > 0) {
      this.emocaoTimer = setTimeout(() => {
        this.emocao = "idle";
        this.atualizarSvgFallback();
      }, duracaoMs);
    }
    this.atualizarSvgFallback();
  }

  calar() {
    this.falaSeq = (this.falaSeq || 0) + 1;
    this._aoTerminarFala = null;
    this.aFalar = false;
    this.bocaAberta = 0;
    audio.definirDuckMusica(false);
    clearTimeout(this.cartoonTimer);
    clearTimeout(this.balaoTimer);
    clearTimeout(this.falaTimer);
    if (this.ttsAbortCtrl) {
      try { this.ttsAbortCtrl.abort(); } catch {}
      this.ttsAbortCtrl = null;
    }
    if (this.audioPlayer) {
      try {
        this.audioPlayer.pause();
        this.audioPlayer.currentTime = 0;
      } catch {}
    }
    if (window.AndroidTTS && typeof window.AndroidTTS.stop === "function") {
      try { window.AndroidTTS.stop(); } catch {}
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  esconderBalao() {
    if (this.balaoEl) this.balaoEl.classList.remove("is-visivel");
  }

  falarEvento(evento, variaveis = {}, duracaoBalaoMs = 6800, aoTerminar = null) {
    const bloco = FALAS_CRISTINA[evento] || (String(evento || "").startsWith("regras_") ? FALAS_CRISTINA.regras : null);
    if (!bloco) {
      aoTerminar?.();
      return;
    }
    const pool = Array.isArray(bloco.falas) && bloco.falas.length
      ? bloco.falas
      : [...(bloco.familia || []), ...(bloco.amigos || [])];

    if (!pool.length) {
      aoTerminar?.();
      return;
    }

    // Anti-repetição das últimas 25 falas
    let candidatas = pool.filter((f) => !this.historicoFalas.includes(f));
    if (!candidatas.length) candidatas = pool;

    const escolhida = candidatas[Math.floor(Math.random() * candidatas.length)];
    this.historicoFalas.push(escolhida);
    if (this.historicoFalas.length > 25) this.historicoFalas.shift();

    const textoFinal = escolhida.replace(/\{(\w+)\}/g, (_, chave) => {
      return variaveis[chave] !== undefined ? String(variaveis[chave]) : "";
    });

    this.falarTexto(textoFinal, bloco.emocao || "idle", duracaoBalaoMs, {
      evento,
      textoOriginal: escolhida,
      aoTerminar
    });
  }

  falarTexto(texto, emocao = "idle", duracaoBalaoMs = 6800, meta = {}) {
    this.calar();
    this._ultimoTextoFala = texto;
    this._aoTerminarFala = typeof meta.aoTerminar === "function" ? meta.aoTerminar : null;
    this.definirEmocao(emocao, Math.max(2600, duracaoBalaoMs));

    if (this.textoEl && this.balaoEl) {
      this.textoEl.textContent = texto;
      this.balaoEl.classList.add("is-visivel");
      this.balaoTimer = setTimeout(() => {
        this.esconderBalao();
      }, duracaoBalaoMs);
    }

    if (this.modoVoz === "mudo" || !this.somGlobalAtivo) {
      this.animarBocaSilenciosa(Math.min(4800, Math.max(2600, texto.length * 46)));
      return;
    }

    if (this.modoVoz === "audio") {
      const ehDinamica = /\{\w+\}/.test(meta.textoOriginal || "");
      // Híbrido: frases estáticas usam MP3 em memória (0 créditos); só frases com {nome}/etc. usam proxy ao vivo
      if (ehDinamica && this.ttsProxyUrl) {
        this.falarTtsAoVivo(texto, meta.evento, meta.textoOriginal || texto);
        return;
      }
      if (this.falarAudioEstudio(meta.evento, meta.textoOriginal || texto, texto)) return;
      this.falarPorSistemaOuCartoon(texto);
      return;
    }

    if (this.modoVoz === "pt") {
      this.falarPorSistemaOuCartoon(texto);
      return;
    }

    this.falarCartoon(texto);
  }

  notificarFimFala() {
    const cb = this._aoTerminarFala;
    this._aoTerminarFala = null;
    cb?.();
  }

  reproduzirUrlAudio(url, seq, onFalha) {
    if (!this.audioPlayer) {
      this.audioPlayer = new Audio();
      this.audioPlayer.preload = "auto";
    }
    const player = this.audioPlayer;
    player.pause();
    player.onplay = () => {
      if (seq !== this.falaSeq) return;
      this.aFalar = true;
      audio.definirDuckMusica(true);
    };
    player.onended = () => {
      if (seq !== this.falaSeq) return;
      this.aFalar = false;
      this.bocaAberta = 0;
      audio.definirDuckMusica(false);
      this.notificarFimFala();
    };
    player.onerror = () => {
      if (seq !== this.falaSeq) return;
      this.aFalar = false;
      this.bocaAberta = 0;
      audio.definirDuckMusica(false);
      onFalha?.();
    };
    player.src = url;
    player.volume = 1;
    player.preservesPitch = false;
    player.webkitPreservesPitch = false;
    player.mozPreservesPitch = false;
    player.playbackRate = 1.04;
    const prom = player.play();
    if (prom && typeof prom.catch === "function") {
      prom.catch(() => {
        if (seq !== this.falaSeq) return;
        onFalha?.();
      });
    }
  }

  async falarTtsAoVivo(texto, evento, textoOriginal) {
    const seq = this.falaSeq || 0;
    const chaveCache = String(texto || "").replace(/\s+/g, " ").trim();
    const fallback = () => {
      if (seq !== this.falaSeq) return;
      if (!this.falarAudioEstudio(evento, textoOriginal, texto)) {
        this.falarPorSistemaOuCartoon(texto);
      }
    };

    if (!chaveCache || !this.ttsProxyUrl) {
      fallback();
      return;
    }

    // Hit em memória local: instantâneo e sem gasto de rede/créditos
    const cachedUrl = this.cacheTtsAoVivo.get(chaveCache);
    if (cachedUrl) {
      this.reproduzirUrlAudio(cachedUrl, seq, fallback);
      return;
    }

    const ctrl = new AbortController();
    this.ttsAbortCtrl = ctrl;
    const timeoutId = setTimeout(() => {
      try { ctrl.abort(); } catch {}
    }, 4500);

    try {
      const prosodia = this.obterProsodiaEmocao();
      const endpoint = this.ttsProxyUrl.endsWith("/tts")
        ? this.ttsProxyUrl
        : `${this.ttsProxyUrl}/tts`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: chaveCache,
          speed: Math.min(1.18, Math.max(0.95, prosodia.rate + 0.05))
        }),
        signal: ctrl.signal
      });
      clearTimeout(timeoutId);
      if (seq !== this.falaSeq) return;
      if (!resp.ok) {
        fallback();
        return;
      }
      const blob = await resp.blob();
      if (seq !== this.falaSeq || !blob || blob.size < 500) {
        fallback();
        return;
      }
      const blobUrl = URL.createObjectURL(blob);
      // Limita cache em RAM para TVs com pouca memória
      if (this.cacheTtsAoVivo.size >= 60) {
        const maisAntiga = this.cacheTtsAoVivo.keys().next().value;
        const urlAntiga = this.cacheTtsAoVivo.get(maisAntiga);
        this.cacheTtsAoVivo.delete(maisAntiga);
        try { URL.revokeObjectURL(urlAntiga); } catch {}
      }
      this.cacheTtsAoVivo.set(chaveCache, blobUrl);
      this.reproduzirUrlAudio(blobUrl, seq, fallback);
    } catch {
      clearTimeout(timeoutId);
      fallback();
    } finally {
      if (this.ttsAbortCtrl === ctrl) this.ttsAbortCtrl = null;
    }
  }

  falarPorSistemaOuCartoon(texto) {
    if (window.AndroidTTS && typeof window.AndroidTTS.isAvailable === "function" && window.AndroidTTS.isAvailable()) {
      this.falarAndroidTTS(texto);
    } else if ("speechSynthesis" in window && this.vozesPt.length) {
      this.falarWebSpeech(texto);
    } else {
      this.falarCartoon(texto);
    }
  }

  obterProsodiaEmocao() {
    return {
      idle: { rate: 1.01, pitch: 0.98 },
      boas_vindas: { rate: 1.03, pitch: 1.01 },
      acenar: { rate: 1.04, pitch: 1.02 },
      festa: { rate: 1.06, pitch: 1.04 },
      gargalhada: { rate: 1.08, pitch: 1.06 },
      surpreso: { rate: 1.0, pitch: 1.05 },
      choque: { rate: 0.97, pitch: 1.04 },
      provocar: { rate: 0.96, pitch: 0.94 },
      olhar_desconfiado: { rate: 0.95, pitch: 0.93 },
      impaciente: { rate: 1.06, pitch: 0.96 }
    }[this.emocao] || { rate: 1.01, pitch: 0.98 };
  }

  falarAudioEstudio(evento, textoOriginal, textoFallback) {
    if (!evento || !this.manifestoAudio || !Array.isArray(this.manifestoAudio[evento])) return false;
    const entradas = this.manifestoAudio[evento];
    if (!entradas.length) return false;

    const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();
    const alvoNorm = norm(textoOriginal);
    let escolhida = entradas.find((e) => norm(e.texto) === alvoNorm);

    if (!escolhida) {
      let candidatas = entradas.filter((e) => !this.historicoAudio.includes(e.file));
      if (!candidatas.length) candidatas = entradas;
      escolhida = candidatas[Math.floor(Math.random() * candidatas.length)];
    }

    this.historicoAudio.push(escolhida.file);
    if (this.historicoAudio.length > 25) this.historicoAudio.shift();

    // Garante que o texto no balão coincide exatamente com o áudio MP3 reproduzido
    if (escolhida.texto) {
      this._ultimoTextoFala = escolhida.texto;
      if (this.textoEl && this.textoEl.textContent !== escolhida.texto) {
        this.textoEl.textContent = escolhida.texto;
      }
    }

    const seq = this.falaSeq || 0;
    const url = `./audio/mila/${escolhida.file}`;
    try {
      this.reproduzirUrlAudio(url, seq, () => this.falarPorSistemaOuCartoon(textoFallback));
      return true;
    } catch {
      return false;
    }
  }

  falarAndroidTTS(texto) {
    const seq = this.falaSeq || 0;
    try {
      const prosodia = this.obterProsodiaEmocao();
      const voz = this.obterVozAtiva();
      const voiceName = voz ? voz.name : "";
      this.falaTimer = setTimeout(() => {
        if (seq !== this.falaSeq) return;
        try {
          window.AndroidTTS.speak(texto, prosodia.rate, prosodia.pitch, voiceName, seq);
        } catch {
          this.falarCartoon(texto);
        }
      }, 20);
    } catch {
      this.falarCartoon(texto);
    }
  }

  animarBocaSilenciosa(ms) {
    this.aFalar = true;
    this.cartoonTimer = setTimeout(() => {
      this.aFalar = false;
      this.bocaAberta = 0;
      this.notificarFimFala();
    }, ms);
  }

  falarWebSpeech(texto) {
    const seq = this.falaSeq || 0;
    try {
      const u = new SpeechSynthesisUtterance(texto);
      const voz = this.obterVozAtiva();
      if (voz) u.voice = voz;
      u.lang = voz ? voz.lang : "pt-PT";

      // Prosódia mais natural de apresentador de talk show consoante a emoção
      const prosodia = {
        idle: { rate: 1.01, pitch: 0.98 },
        boas_vindas: { rate: 1.03, pitch: 1.01 },
        acenar: { rate: 1.04, pitch: 1.02 },
        festa: { rate: 1.06, pitch: 1.04 },
        gargalhada: { rate: 1.08, pitch: 1.06 },
        surpreso: { rate: 1.0, pitch: 1.05 },
        choque: { rate: 0.97, pitch: 1.04 },
        provocar: { rate: 0.96, pitch: 0.94 },
        olhar_desconfiado: { rate: 0.95, pitch: 0.93 },
        impaciente: { rate: 1.06, pitch: 0.96 }
      }[this.emocao] || { rate: 1.01, pitch: 0.98 };

      u.rate = prosodia.rate;
      u.pitch = prosodia.pitch;
      u.onstart = () => {
        if (seq !== this.falaSeq) return;
        this.aFalar = true;
        audio.definirDuckMusica(true);
      };
      u.onend = () => {
        if (seq !== this.falaSeq) return;
        this.aFalar = false;
        this.bocaAberta = 0;
        audio.definirDuckMusica(false);
      };
      u.onerror = (ev) => {
        if (seq !== this.falaSeq) return;
        this.aFalar = false;
        this.bocaAberta = 0;
        audio.definirDuckMusica(false);
        if (ev?.error && ev.error !== "canceled" && ev.error !== "interrupted") {
          this.falarCartoon(texto);
        }
      };
      // Pequeno diferimento evita que cancel() síncrono descarte a nova utterance em Chrome/Safari
      this.falaTimer = setTimeout(() => {
        if (seq !== this.falaSeq) return;
        try {
          window.speechSynthesis.speak(u);
        } catch {
          this.falarCartoon(texto);
        }
      }, 20);
    } catch {
      this.falarCartoon(texto);
    }
  }

  falarCartoon(texto) {
    if (!this.somGlobalAtivo) {
      this.animarBocaSilenciosa(Math.min(2600, texto.length * 42));
      return;
    }
    const ctx = audio.obterContexto();
    this.aFalar = true;
    const silabas = Math.min(18, Math.max(5, Math.ceil(texto.length / 4)));
    let i = 0;

    const tocarSilaba = () => {
      if (!this.aFalar || !this.somGlobalAtivo || i >= silabas) {
        this.aFalar = false;
        this.bocaAberta = 0;
        return;
      }
      i++;
      if (ctx && ctx.state === "running") {
        const agora = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const base = this.emocao === "gargalhada" ? 410 : this.emocao === "choque" ? 480 : 310;
        const freq = base + (Math.sin(i * 1.9) * 70) + (Math.random() * 45);
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, agora);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.14, agora + 0.065);

        gain.gain.setValueAtTime(0.0001, agora);
        gain.gain.exponentialRampToValueAtTime(0.26, agora + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, agora + 0.085);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(agora);
        osc.stop(agora + 0.095);
        osc.onended = () => {
          try { osc.disconnect(); gain.disconnect(); } catch {}
        };
      }
      this.cartoonTimer = setTimeout(tocarSilaba, 95);
    };

    tocarSilaba();
  }

  // ========================================================================
  // MOTOR 3D THREE.JS (COM FALLBACK SVG AUTOMÁTICO PARA TVS SEM WEBGL)
  // ========================================================================
  async iniciarVisual() {
    try {
      const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
      this.construirCena3D(THREE);
      this.usando3D = true;
    } catch (e) {
      console.warn("WebGL/Three.js indisponível, a ativar Cristina Ferreira SVG:", e);
      this.ativarSvgFallback();
    }
  }

  construirCena3D(THREE) {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(320, 400, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 0.8, 0.1, 100);
    camera.position.set(0, 0.48, 4.65);

    // Iluminação quente de estúdio de TV
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    keyLight.position.set(3, 4.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-3.5, 2, -2);
    scene.add(rimLight);

    // Grupo raiz da Cristina Ferreira
    const boneco = new THREE.Group();
    boneco.position.y = -0.35;
    boneco.scale.setScalar(1.04);
    scene.add(boneco);

    // Materiais estilo vinyl toy premium — Visual da Cristina Ferreira
    const matPele = new THREE.MeshStandardMaterial({ color: 0xffd2b3, roughness: 0.38, metalness: 0.04 });
    const matPeleInt = new THREE.MeshStandardMaterial({ color: 0xf4a889, roughness: 0.45, metalness: 0.02 });
    const matCabelo = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.42, metalness: 0.08 });
    const matFato = new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.36, metalness: 0.16 });
    const matLapela = new THREE.MeshStandardMaterial({ color: 0x4c0519, roughness: 0.32, metalness: 0.22 });
    const matCamisa = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.42 });
    const matOuro = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.78 });
    const matBranco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16 });
    const matPupila = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.2 });
    const matBoca = new THREE.MeshStandardMaterial({ color: 0xd9385f, roughness: 0.28 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.22, metalness: 0.85 });
    const matLed = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 });
    const matBochecha = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.55, transparent: true, opacity: 0.58 });

    // Corpo / Blazer de gala rubi da Cristina Ferreira
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.05, 32), matFato);
    torso.position.y = 0.05;
    boneco.add(torso);

    // Pedestal discreto de estúdio com anel LED reativo
    const baseDisco = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.1, 32), matLapela);
    baseDisco.position.y = -0.5;
    const baseAnel = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.028, 10, 36), matLed);
    baseAnel.rotation.x = Math.PI / 2;
    baseAnel.position.y = -0.45;
    boneco.add(baseDisco, baseAnel);

    // Decote creme em V suave + colar dourado com pendente
    const camisaPeito = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.58, 16), matCamisa);
    camisaPeito.rotation.z = Math.PI;
    camisaPeito.scale.set(1.05, 1, 0.4);
    camisaPeito.position.set(0, 0.3, 0.41);
    const colar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.022, 10, 28, Math.PI * 1.1), matOuro);
    colar.position.set(0, 0.52, 0.34);
    colar.rotation.x = 1.18;
    colar.rotation.z = -Math.PI * 0.05;
    const pendente = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 14), matOuro);
    pendente.position.set(0, 0.34, 0.49);
    boneco.add(camisaPeito, colar, pendente);

    // Lapelas escuras elegantes do blazer
    const lapGeo = new THREE.BoxGeometry(0.13, 0.52, 0.08);
    const lapE = new THREE.Mesh(lapGeo, matLapela);
    lapE.position.set(-0.2, 0.28, 0.42);
    lapE.rotation.z = 0.3;
    const lapD = new THREE.Mesh(lapGeo, matLapela);
    lapD.position.set(0.2, 0.28, 0.42);
    lapD.rotation.z = -0.3;
    boneco.add(lapE, lapD);

    // Pregadeira dourada (broche de estrela) na lapela
    const broche = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), matOuro);
    broche.position.set(0.26, 0.26, 0.48);
    boneco.add(broche);

    // Botões dourados discretos do blazer
    const btGeo = new THREE.SphereGeometry(0.04, 12, 12);
    for (const by of [-0.04, -0.22]) {
      const bt = new THREE.Mesh(btGeo, matOuro);
      bt.position.set(0, by, 0.51);
      boneco.add(bt);
    }

    // Braços / mangas curtas articuladas
    const mangaGeo = new THREE.CapsuleGeometry(0.13, 0.32, 8, 14);
    const mangaE = new THREE.Mesh(mangaGeo, matFato);
    mangaE.position.set(-0.58, 0.18, 0.16);
    mangaE.rotation.z = 0.62;
    const mangaD = new THREE.Mesh(mangaGeo, matFato);
    mangaD.position.set(0.58, 0.22, 0.24);
    mangaD.rotation.z = -0.58;
    boneco.add(mangaE, mangaD);

    // Cabeça articulada
    const cabecaGrupo = new THREE.Group();
    cabecaGrupo.position.y = 1.24;
    boneco.add(cabecaGrupo);

    const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.68, 36, 36), matPele);
    cabeca.scale.set(1.01, 0.98, 0.96);
    cabecaGrupo.add(cabeca);

    // Orelhas com brincos dourados de argola
    const orelhaGeo = new THREE.SphereGeometry(0.145, 16, 16);
    const orelhaIntGeo = new THREE.SphereGeometry(0.08, 12, 12);
    const brincoGeo = new THREE.TorusGeometry(0.072, 0.019, 10, 20);
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(orelhaGeo, matPele);
      o.position.set(lado * 0.66, -0.02, 0);
      const oInt = new THREE.Mesh(orelhaIntGeo, matPeleInt);
      oInt.position.set(lado * 0.65, -0.02, 0.08);
      const brinco = new THREE.Mesh(brincoGeo, matOuro);
      brinco.position.set(lado * 0.67, -0.18, 0.05);
      brinco.rotation.y = Math.PI / 2;
      cabecaGrupo.add(o, oInt, brinco);
    }

    // Cabelo comprido ondulado da Cristina Ferreira (coroa + ondas laterais + franja lateral + volume atrás)
    const cabeloBase = new THREE.Mesh(new THREE.SphereGeometry(0.71, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.56), matCabelo);
    cabeloBase.position.y = 0.08;
    cabeloBase.rotation.x = -0.16;

    const cabeloTras = new THREE.Mesh(new THREE.CapsuleGeometry(0.56, 0.56, 12, 24), matCabelo);
    cabeloTras.position.set(0, -0.22, -0.26);
    cabeloTras.scale.set(1.18, 1.05, 0.72);

    const ondaGeo = new THREE.CapsuleGeometry(0.24, 0.68, 10, 18);
    const ondaE = new THREE.Mesh(ondaGeo, matCabelo);
    ondaE.position.set(-0.62, -0.18, -0.04);
    ondaE.rotation.z = 0.14;
    const ondaD = new THREE.Mesh(ondaGeo, matCabelo);
    ondaD.position.set(0.62, -0.18, -0.04);
    ondaD.rotation.z = -0.14;

    const franjaE = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), matCabelo);
    franjaE.scale.set(1.25, 0.65, 0.9);
    franjaE.position.set(-0.24, 0.58, 0.36);
    franjaE.rotation.z = 0.35;
    const franjaD = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 22), matCabelo);
    franjaD.scale.set(1.28, 0.68, 0.92);
    franjaD.position.set(0.26, 0.56, 0.36);
    franjaD.rotation.z = -0.32;

    cabecaGrupo.add(cabeloBase, cabeloTras, ondaE, ondaD, franjaE, franjaD);

    // Olhos + Pupilas + Pestanas + Duplo brilho expressivo
    const olhoGeo = new THREE.SphereGeometry(0.155, 22, 22);
    const pupilaGeo = new THREE.SphereGeometry(0.078, 16, 16);
    const brilhoGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const brilhoMiniGeo = new THREE.SphereGeometry(0.016, 8, 8);
    const pestanaGeo = new THREE.CapsuleGeometry(0.02, 0.16, 6, 10);

    const olhoE = new THREE.Mesh(olhoGeo, matBranco);
    olhoE.position.set(-0.24, 0.08, 0.56);
    const pupilaE = new THREE.Mesh(pupilaGeo, matPupila);
    pupilaE.position.set(-0.24, 0.08, 0.68);
    const brE = new THREE.Mesh(brilhoGeo, matBranco);
    brE.position.set(-0.205, 0.12, 0.742);
    const brE2 = new THREE.Mesh(brilhoMiniGeo, matBranco);
    brE2.position.set(-0.27, 0.05, 0.74);
    const pestE = new THREE.Mesh(pestanaGeo, matPupila);
    pestE.position.set(-0.26, 0.21, 0.65);
    pestE.rotation.z = Math.PI / 2 - 0.18;

    const olhoD = new THREE.Mesh(olhoGeo, matBranco);
    olhoD.position.set(0.24, 0.08, 0.56);
    const pupilaD = new THREE.Mesh(pupilaGeo, matPupila);
    pupilaD.position.set(0.24, 0.08, 0.68);
    const brD = new THREE.Mesh(brilhoGeo, matBranco);
    brD.position.set(0.275, 0.12, 0.742);
    const brD2 = new THREE.Mesh(brilhoMiniGeo, matBranco);
    brD2.position.set(0.21, 0.05, 0.74);
    const pestD = new THREE.Mesh(pestanaGeo, matPupila);
    pestD.position.set(0.26, 0.21, 0.65);
    pestD.rotation.z = Math.PI / 2 + 0.18;

    cabecaGrupo.add(olhoE, pupilaE, brE, brE2, pestE, olhoD, pupilaD, brD, brD2, pestD);

    // Bochechas coradas suaves
    const bchGeo = new THREE.SphereGeometry(0.115, 14, 14);
    const bchE = new THREE.Mesh(bchGeo, matBochecha);
    bchE.scale.set(1.25, 0.62, 0.32);
    bchE.position.set(-0.42, -0.1, 0.5);
    const bchD = new THREE.Mesh(bchGeo, matBochecha);
    bchD.scale.set(1.25, 0.62, 0.32);
    bchD.position.set(0.42, -0.1, 0.5);
    cabecaGrupo.add(bchE, bchD);

    // Sobrancelhas articuladas (mais finas e expressivas)
    const sobGeo = new THREE.CapsuleGeometry(0.028, 0.19, 6, 12);
    const sobE = new THREE.Mesh(sobGeo, matCabelo);
    sobE.position.set(-0.24, 0.3, 0.62);
    sobE.rotation.z = Math.PI / 2;
    const sobD = new THREE.Mesh(sobGeo, matCabelo);
    sobD.position.set(0.24, 0.3, 0.62);
    sobD.rotation.z = Math.PI / 2;
    cabecaGrupo.add(sobE, sobD);

    // Nariz simpático
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 16), matPele);
    nariz.position.set(0, -0.04, 0.675);
    cabecaGrupo.add(nariz);

    // Boca com batom rosa-rubi (escala vertical no lip-sync)
    const boca = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.15, 8, 16), matBoca);
    boca.rotation.z = Math.PI / 2;
    boca.position.set(0, -0.26, 0.6);
    cabecaGrupo.add(boca);

    // Mão esquerda (gesticula / acena)
    const maoE = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), matPele);
    maoE.position.set(-0.82, 0.12, 0.35);
    boneco.add(maoE);

    // Mão direita + Microfone profissional com grade, anel dourado e LED reativo
    const maoDirGrupo = new THREE.Group();
    maoDirGrupo.position.set(0.76, 0.22, 0.52);
    const maoD = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), matPele);
    const caboMic = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.44, 16), matLapela);
    caboMic.position.set(0, 0.12, 0.06);
    caboMic.rotation.z = 0.28;
    const anelBaseMic = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 16), matOuro);
    anelBaseMic.position.set(0.05, -0.06, 0.06);
    anelBaseMic.rotation.x = Math.PI / 2;
    const cabecaMic = new THREE.Mesh(new THREE.SphereGeometry(0.128, 22, 22), matMetal);
    cabecaMic.position.set(-0.08, 0.36, 0.08);
    const faixaMic = new THREE.Mesh(new THREE.TorusGeometry(0.129, 0.018, 10, 24), matOuro);
    faixaMic.position.set(-0.08, 0.36, 0.08);
    faixaMic.rotation.x = Math.PI / 2;
    const anelLed = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.024, 10, 24), matLed);
    anelLed.position.set(-0.08, 0.275, 0.08);
    anelLed.rotation.x = Math.PI / 2;
    maoDirGrupo.add(maoD, caboMic, anelBaseMic, cabecaMic, faixaMic, anelLed);
    boneco.add(maoDirGrupo);

    // Estado interpolado contínuo (independente dos Hz do ecrã: 30/60/120Hz)
    const pose = {
      posY: -0.35,
      rotCabZ: 0,
      sobEY: 0.29,
      sobDY: 0.29,
      sobERot: 0,
      sobDRot: 0,
      maoEX: -0.82,
      maoEY: 0.12,
      maoDY: 0.22
    };
    const corAtual = new THREE.Color(CORES_EMOCAO.idle);
    const corAlvo = new THREE.Color(CORES_EMOCAO.idle);

    let ultimoTs = performance.now();
    let tAcum = 0;

    this.canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      this.pausarLoop3D();
      this.usando3D = false;
      this.ativarSvgFallback();
    });

    const animar = (agora) => {
      if (!this.rafAtivo) return;
      const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoTs) / 1000));
      ultimoTs = agora;

      if (document.hidden || !this.canvas || this.canvas.offsetParent === null) {
        this.rafAtivo = false;
        return;
      }
      this.rafId = requestAnimationFrame(animar);

      tAcum += dt;
      const t = tAcum;
      const kOlhar = 1 - Math.exp(-5.5 * dt);
      const kPose = 1 - Math.exp(-10.5 * dt);
      const kBoca = 1 - Math.exp(-18 * dt);

      this.olharAtual.x += (this.olharAlvo.x - this.olharAtual.x) * kOlhar;
      this.olharAtual.y += (this.olharAlvo.y - this.olharAtual.y) * kOlhar;

      // Alvos da emoção ativa
      let posY = -0.35 + Math.sin(t * 2.4) * 0.04;
      let rotCabZ = Math.sin(t * 1.4) * 0.04;
      let sobEY = 0.29, sobDY = 0.29, sobERot = 0, sobDRot = 0;
      let maoEY = 0.12 + Math.sin(t * 2.2) * 0.05;
      let maoEX = -0.82;

      if (this.emocao === "acenar" || this.emocao === "boas_vindas") {
        maoEY = 0.85 + Math.sin(t * 9) * 0.16;
        maoEX = -0.95 + Math.cos(t * 9) * 0.08;
        sobEY = 0.33; sobDY = 0.33;
      } else if (this.emocao === "festa") {
        posY = -0.35 + Math.abs(Math.sin(t * 6.5)) * 0.2;
        maoEY = 0.95 + Math.sin(t * 10) * 0.12;
        sobEY = 0.35; sobDY = 0.35;
      } else if (this.emocao === "gargalhada") {
        posY = -0.35 + Math.abs(Math.sin(t * 12)) * 0.1;
        rotCabZ = Math.sin(t * 12) * 0.1;
        sobERot = 0.18; sobDRot = -0.18;
      } else if (this.emocao === "surpreso" || this.emocao === "choque") {
        sobEY = 0.38; sobDY = 0.38;
        rotCabZ = Math.sin(t * 14) * 0.04;
      } else if (this.emocao === "olhar_desconfiado" || this.emocao === "provocar") {
        sobEY = 0.23; sobERot = -0.25;
        sobDY = 0.35; sobDRot = 0.18;
      } else if (this.emocao === "impaciente") {
        rotCabZ = -0.1;
        sobEY = 0.25; sobDY = 0.25;
        sobERot = -0.15; sobDRot = 0.15;
      }

      const alvoMaoDY = 0.22 + (this.aFalar ? Math.sin(t * 9) * 0.05 : Math.sin(t * 2.4) * 0.025);

      // Suavização exponencial entre emoções (sem saltos secos)
      pose.posY += (posY - pose.posY) * kPose;
      pose.rotCabZ += (rotCabZ - pose.rotCabZ) * kPose;
      pose.sobEY += (sobEY - pose.sobEY) * kPose;
      pose.sobDY += (sobDY - pose.sobDY) * kPose;
      pose.sobERot += (sobERot - pose.sobERot) * kPose;
      pose.sobDRot += (sobDRot - pose.sobDRot) * kPose;
      pose.maoEX += (maoEX - pose.maoEX) * kPose;
      pose.maoEY += (maoEY - pose.maoEY) * kPose;
      pose.maoDY += (alvoMaoDY - pose.maoDY) * kPose;

      boneco.position.y = pose.posY;
      cabecaGrupo.rotation.y = this.olharAtual.x * 0.85;
      cabecaGrupo.rotation.x = -this.olharAtual.y * 0.45;
      cabecaGrupo.rotation.z = pose.rotCabZ;

      pupilaE.position.x = -0.24 + this.olharAtual.x * 0.055;
      pupilaD.position.x = 0.24 + this.olharAtual.x * 0.055;
      pupilaE.position.y = 0.08 + this.olharAtual.y * 0.045;
      pupilaD.position.y = 0.08 + this.olharAtual.y * 0.045;

      const piscar = (t % 4.1) > 3.96 ? 0.12 : 1;
      const olhoAberto = piscar > 0.5;
      olhoE.scale.y = piscar;
      olhoD.scale.y = piscar;
      pupilaE.scale.y = piscar;
      pupilaD.scale.y = piscar;
      brE.visible = olhoAberto;
      brE2.visible = olhoAberto;
      brD.visible = olhoAberto;
      brD2.visible = olhoAberto;
      brE.position.x = pupilaE.position.x + 0.035;
      brE.position.y = pupilaE.position.y + 0.04;
      brE2.position.x = pupilaE.position.x - 0.03;
      brE2.position.y = pupilaE.position.y - 0.03;
      brD.position.x = pupilaD.position.x + 0.035;
      brD.position.y = pupilaD.position.y + 0.04;
      brD2.position.x = pupilaD.position.x - 0.03;
      brD2.position.y = pupilaD.position.y - 0.03;

      sobE.position.y = pose.sobEY;
      sobD.position.y = pose.sobDY;
      sobE.rotation.z = pose.sobERot;
      sobD.rotation.z = pose.sobDRot;

      maoE.position.set(pose.maoEX, pose.maoEY, 0.35);
      maoDirGrupo.position.y = pose.maoDY;

      const alvoBoca = this.aFalar
        ? 0.6 + Math.abs(Math.sin(t * 19)) * 1.1
        : (this.emocao === "choque" || this.emocao === "surpreso" ? 1.25 : 0.45);
      this.bocaAberta += (alvoBoca - this.bocaAberta) * kBoca;
      boca.scale.set(this.bocaAberta, 1, 1);

      corAlvo.setHex(CORES_EMOCAO[this.emocao] || 0x38bdf8);
      corAtual.lerp(corAlvo, kPose);
      matLed.color.copy(corAtual);
      matLed.emissive.copy(corAtual);
      matLed.emissiveIntensity = this.aFalar ? 2.1 + Math.sin(t * 22) * 0.7 : 0.9;

      renderer.render(scene, camera);
    };

    this.renderFn = (agora) => {
      ultimoTs = agora;
      animar(agora);
    };

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.pausarLoop3D();
      else if (this.canvas && this.canvas.offsetParent !== null) this.retomarLoop3D();
    });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        if (this.canvas && this.canvas.offsetParent !== null) this.retomarLoop3D();
        else this.pausarLoop3D();
      });
      ro.observe(this.canvas);
    }

    if (this.canvas && this.canvas.offsetParent !== null) {
      this.rafAtivo = true;
      this.rafId = requestAnimationFrame(this.renderFn);
    }
  }

  ativarSvgFallback() {
    if (this.canvas) this.canvas.classList.add("canvas-oculto");
    if (!this.fallbackEl) return;
    this.fallbackEl.classList.add("is-ativo");
    this.atualizarSvgFallback();
  }

  atualizarSvgFallback() {
    if (this.usando3D || !this.fallbackEl) return;
    const bocaPath = this.emocao === "choque"
      ? "M 88 124 A 12 12 0 1 0 112 124 A 12 12 0 1 0 88 124"
      : "M 82 120 Q 100 136 118 120";
    this.fallbackEl.innerHTML = `
      <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden="true">
        <path d="M 38 92 Q 34 156 54 176 L 146 176 Q 166 156 162 92 Q 160 22 100 22 Q 40 22 38 92 Z" fill="#3b2314"/>
        <circle cx="100" cy="96" r="54" fill="#ffd2b3"/>
        <circle cx="44" cy="110" r="7" fill="none" stroke="#facc15" stroke-width="3.5"/>
        <circle cx="156" cy="110" r="7" fill="none" stroke="#facc15" stroke-width="3.5"/>
        <path d="M 46 86 Q 94 26 154 84 Q 134 54 100 58 Q 68 54 46 86 Z" fill="#3b2314"/>
        <circle cx="80" cy="92" r="11" fill="#ffffff"/><circle cx="82" cy="92" r="5" fill="#0f172a"/>
        <path d="M 69 83 Q 80 76 91 83" stroke="#0f172a" stroke-width="3" fill="none" stroke-linecap="round"/>
        <circle cx="120" cy="92" r="11" fill="#ffffff"/><circle cx="122" cy="92" r="5" fill="#0f172a"/>
        <path d="M 109 83 Q 120 76 131 83" stroke="#0f172a" stroke-width="3" fill="none" stroke-linecap="round"/>
        <ellipse cx="64" cy="108" rx="9" ry="5" fill="#ff8fab" opacity="0.5"/>
        <ellipse cx="136" cy="108" rx="9" ry="5" fill="#ff8fab" opacity="0.5"/>
        <path d="${bocaPath}" stroke="#d9385f" stroke-width="6" fill="none" stroke-linecap="round"/>
        <rect x="64" y="150" width="72" height="40" rx="18" fill="#9f1239"/>
        <polygon points="100,174 86,150 114,150" fill="#fff7ed"/>
        <circle cx="100" cy="164" r="4" fill="#facc15"/>
      </svg>`;
  }
}
