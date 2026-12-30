// ==========================================================================
// MOTOR APRESENTADOR 3D — TÓ-ZÉ (Three.js + Fallback SVG + Voz Híbrida PT-PT)
// ==========================================================================
import { FALAS_TOZE } from "./dados-apresentador.js";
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

    this.modoVoz = "pt"; // 'pt' | 'cartoon' | 'mudo'
    this.vozPreferidaUri = "";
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

    this.aFalar = false;
    this.bocaAberta = 0;
    this.olharAlvo = { x: 0, y: 0 };
    this.olharAtual = { x: 0, y: 0 };

    this.usando3D = false;
    this.vozesPt = [];
    this.onVozesAtualizadas = null;

    if ("speechSynthesis" in window) {
      const carregarVozes = () => {
        const todas = window.speechSynthesis.getVoices() || [];
        const pt = todas.filter((v) => v.lang && v.lang.toLowerCase().startsWith("pt"));
        this.vozesPt = pt.sort((a, b) => this.pontuarVoz(b) - this.pontuarVoz(a));
        if (typeof this.onVozesAtualizadas === "function") {
          this.onVozesAtualizadas(this.vozesPt);
        }
      };
      carregarVozes();
      window.speechSynthesis.onvoiceschanged = carregarVozes;
    }

    this.iniciarVisual();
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

  definirModoVoz(modo) {
    this.modoVoz = modo;
    if (modo === "mudo") this.calar();
  }

  definirSomGlobal(ativo) {
    this.somGlobalAtivo = Boolean(ativo);
    if (!this.somGlobalAtivo) this.calar();
  }

  definirVisivel3D(visivel) {
    if (visivel) this.retomarLoop3D();
    else this.pausarLoop3D();
  }

  pausarLoop3D() {
    if (!this.rafAtivo) return;
    this.rafAtivo = false;
    cancelAnimationFrame(this.rafId);
  }

  retomarLoop3D() {
    if (!this.usando3D || this.rafAtivo || !this.renderFn || document.hidden) return;
    this.rafAtivo = true;
    this.rafId = requestAnimationFrame(this.renderFn);
  }

  definirFiltro(filtro) {
    this.filtro = filtro === "amigos" ? "amigos" : "familia";
  }

  definirPalco(modo) {
    // Estúdio dedicado à esquerda (280px): orienta o olhar do Tó-Zé para o palco à direita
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
    this.aFalar = false;
    this.bocaAberta = 0;
    clearTimeout(this.cartoonTimer);
    clearTimeout(this.balaoTimer);
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
  }

  esconderBalao() {
    if (this.balaoEl) this.balaoEl.classList.remove("is-visivel");
  }

  falarEvento(evento, variaveis = {}, duracaoBalaoMs = 5200) {
    const bloco = FALAS_TOZE[evento];
    if (!bloco) return;
    const pool = bloco[this.filtro] && bloco[this.filtro].length
      ? [...bloco[this.filtro], ...(bloco.familia || [])]
      : (bloco.familia || []);

    if (!pool.length) return;

    // Anti-repetição das últimas 15 falas
    let candidatas = pool.filter((f) => !this.historicoFalas.includes(f));
    if (!candidatas.length) candidatas = pool;

    const escolhida = candidatas[Math.floor(Math.random() * candidatas.length)];
    this.historicoFalas.push(escolhida);
    if (this.historicoFalas.length > 15) this.historicoFalas.shift();

    const textoFinal = escolhida.replace(/\{(\w+)\}/g, (_, chave) => {
      return variaveis[chave] !== undefined ? String(variaveis[chave]) : "";
    });

    this.falarTexto(textoFinal, bloco.emocao || "idle", duracaoBalaoMs);
  }

  falarTexto(texto, emocao = "idle", duracaoBalaoMs = 5200) {
    this.calar();
    this.definirEmocao(emocao, Math.max(2600, duracaoBalaoMs));

    if (this.textoEl && this.balaoEl) {
      this.textoEl.textContent = texto;
      this.balaoEl.classList.add("is-visivel");
      this.balaoTimer = setTimeout(() => {
        this.esconderBalao();
      }, duracaoBalaoMs);
    }

    if (this.modoVoz === "mudo" || !this.somGlobalAtivo) {
      this.animarBocaSilenciosa(Math.min(2600, texto.length * 42));
      return;
    }

    if (this.modoVoz === "pt" && "speechSynthesis" in window && this.vozesPt.length) {
      this.falarWebSpeech(texto);
    } else {
      this.falarCartoon(texto);
    }
  }

  animarBocaSilenciosa(ms) {
    this.aFalar = true;
    this.cartoonTimer = setTimeout(() => {
      this.aFalar = false;
      this.bocaAberta = 0;
    }, ms);
  }

  falarWebSpeech(texto) {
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
      u.onstart = () => { this.aFalar = true; };
      u.onend = () => { this.aFalar = false; this.bocaAberta = 0; };
      u.onerror = () => { this.aFalar = false; this.bocaAberta = 0; };
      window.speechSynthesis.speak(u);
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
        gain.gain.exponentialRampToValueAtTime(0.07, agora + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, agora + 0.085);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(agora);
        osc.stop(agora + 0.095);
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
      console.warn("WebGL/Three.js indisponível, a ativar Tó-Zé SVG:", e);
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
    renderer.setSize(320, 320, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0.45, 5.1);

    // Iluminação quente de estúdio de TV
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    keyLight.position.set(3, 4.5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-3.5, 2, -2);
    scene.add(rimLight);

    // Grupo raiz do Tó-Zé
    const boneco = new THREE.Group();
    boneco.position.y = -0.35;
    scene.add(boneco);

    // Materiais estilo vinyl toy
    const matPele = new THREE.MeshStandardMaterial({ color: 0xffd2b3, roughness: 0.42, metalness: 0.05 });
    const matCabelo = new THREE.MeshStandardMaterial({ color: 0x261c15, roughness: 0.5 });
    const matFato = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.1 });
    const matCamisa = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const matLaco = new THREE.MeshStandardMaterial({ color: 0xff3b5c, roughness: 0.35, metalness: 0.15 });
    const matBranco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const matPupila = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
    const matBoca = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.4 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.8 });
    const matLed = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 });

    // Corpo / Fato
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 1.05, 28), matFato);
    torso.position.y = 0.05;
    boneco.add(torso);

    const colarinho = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.24, 20), matCamisa);
    colarinho.position.y = 0.54;
    boneco.add(colarinho);

    // Laço vermelho de apresentador
    const lacoGrupo = new THREE.Group();
    lacoGrupo.position.set(0, 0.48, 0.45);
    const asaEsq = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), matLaco);
    asaEsq.rotation.z = -Math.PI / 2;
    asaEsq.position.x = -0.14;
    const asaDir = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), matLaco);
    asaDir.rotation.z = Math.PI / 2;
    asaDir.position.x = 0.14;
    const noLaco = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 14), matLaco);
    lacoGrupo.add(asaEsq, asaDir, noLaco);
    boneco.add(lacoGrupo);

    // Cabeça articulada
    const cabecaGrupo = new THREE.Group();
    cabecaGrupo.position.y = 1.24;
    boneco.add(cabecaGrupo);

    const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.68, 32, 32), matPele);
    cabeca.scale.set(1.02, 0.98, 0.96);
    cabecaGrupo.add(cabeca);

    // Orelhas
    const orelhaGeo = new THREE.SphereGeometry(0.15, 16, 16);
    const orelhaE = new THREE.Mesh(orelhaGeo, matPele);
    orelhaE.position.set(-0.68, -0.02, 0);
    const orelhaD = new THREE.Mesh(orelhaGeo, matPele);
    orelhaD.position.set(0.68, -0.02, 0);
    cabecaGrupo.add(orelhaE, orelhaD);

    // Topete estilizado
    const cabeloBase = new THREE.Mesh(new THREE.SphereGeometry(0.69, 28, 28, 0, Math.PI * 2, 0, Math.PI * 0.52), matCabelo);
    cabeloBase.position.y = 0.08;
    cabeloBase.rotation.x = -0.18;
    const topete = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), matCabelo);
    topete.scale.set(1.25, 0.72, 1.15);
    topete.position.set(0.08, 0.68, 0.34);
    topete.rotation.z = -0.25;
    cabecaGrupo.add(cabeloBase, topete);

    // Olhos + Pupilas
    const olhoGeo = new THREE.SphereGeometry(0.155, 20, 20);
    const pupilaGeo = new THREE.SphereGeometry(0.075, 16, 16);

    const olhoE = new THREE.Mesh(olhoGeo, matBranco);
    olhoE.position.set(-0.24, 0.08, 0.56);
    const pupilaE = new THREE.Mesh(pupilaGeo, matPupila);
    pupilaE.position.set(-0.24, 0.08, 0.68);

    const olhoD = new THREE.Mesh(olhoGeo, matBranco);
    olhoD.position.set(0.24, 0.08, 0.56);
    const pupilaD = new THREE.Mesh(pupilaGeo, matPupila);
    pupilaD.position.set(0.24, 0.08, 0.68);

    cabecaGrupo.add(olhoE, pupilaE, olhoD, pupilaD);

    // Sobrancelhas articuladas
    const sobGeo = new THREE.BoxGeometry(0.26, 0.065, 0.07);
    const sobE = new THREE.Mesh(sobGeo, matCabelo);
    sobE.position.set(-0.24, 0.29, 0.62);
    const sobD = new THREE.Mesh(sobGeo, matCabelo);
    sobD.position.set(0.24, 0.29, 0.62);
    cabecaGrupo.add(sobE, sobD);

    // Nariz simpático
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), matPele);
    nariz.position.set(0, -0.04, 0.67);
    cabecaGrupo.add(nariz);

    // Boca (escala vertical no lip-sync)
    const boca = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 8, 14), matBoca);
    boca.rotation.z = Math.PI / 2;
    boca.position.set(0, -0.26, 0.6);
    cabecaGrupo.add(boca);

    // Mão esquerda (gesticula / acena)
    const maoE = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), matPele);
    maoE.position.set(-0.82, 0.12, 0.35);
    boneco.add(maoE);

    // Mão direita + Microfone com LED reativo
    const maoDirGrupo = new THREE.Group();
    maoDirGrupo.position.set(0.76, 0.22, 0.52);
    const maoD = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), matPele);
    const caboMic = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.42, 14), matFato);
    caboMic.position.set(0, 0.12, 0.06);
    caboMic.rotation.z = 0.28;
    const cabecaMic = new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 18), matMetal);
    cabecaMic.position.set(-0.08, 0.36, 0.08);
    const anelLed = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 10, 20), matLed);
    anelLed.position.set(-0.08, 0.28, 0.08);
    anelLed.rotation.x = Math.PI / 2;
    maoDirGrupo.add(maoD, caboMic, cabecaMic, anelLed);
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
      olhoE.scale.y = piscar;
      olhoD.scale.y = piscar;
      pupilaE.scale.y = piscar;
      pupilaD.scale.y = piscar;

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
        <circle cx="100" cy="96" r="56" fill="#ffd2b3"/>
        <path d="M 48 84 Q 100 20 152 84 Q 130 56 100 62 Q 70 56 48 84 Z" fill="#261c15"/>
        <circle cx="80" cy="92" r="11" fill="#ffffff"/><circle cx="82" cy="92" r="5" fill="#0f172a"/>
        <circle cx="120" cy="92" r="11" fill="#ffffff"/><circle cx="122" cy="92" r="5" fill="#0f172a"/>
        <path d="${bocaPath}" stroke="#7f1d1d" stroke-width="6" fill="none" stroke-linecap="round"/>
        <rect x="64" y="150" width="72" height="40" rx="18" fill="#1e293b"/>
        <polygon points="100,158 84,150 84,166" fill="#ff3b5c"/>
        <polygon points="100,158 116,150 116,166" fill="#ff3b5c"/>
      </svg>`;
  }
}
