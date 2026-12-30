// ==========================================================================
// MOTOR RODA 3D — THREE.JS GAME SHOW WHEEL (1 WebGLRenderer Reutilizado)
// ==========================================================================
// Constrói uma roda moderna de estúdio de TV em 3D com environment map
// procedural (PMREM), ACES tone mapping, aro dourado/titânio, coroa de LEDs
// animados, cubo central "SF" fixo na vertical e ponteiro chanfrado.
// Desenha as fatias num canvas offscreen privado (1024×1024) para máxima nitidez
// e cai automaticamente no canvas 2D caso WebGL não esteja disponível.

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

let threePromise = null;
let THREE = null;
let webglFalhou = false;

let rendererRoda = null;
let canvasVinculado = null;
let scene = null;
let camera = null;
let rodaGrupo = null;
let hubGrupoFixo = null;
let ponteiroGrupo = null;
let texturaFace = null;
let canvasFace = null;
let malhaPinosGrupo = null;
let ledsGrupo = null;
let ledMateriais = [];
let texturaHub = null;
let envRT = null;
let ultimaAssinaturaFatias = "";

async function garantirThree() {
  if (webglFalhou) return false;
  if (THREE) return true;
  if (!threePromise) {
    threePromise = import(THREE_CDN)
      .then((mod) => {
        THREE = mod;
        return true;
      })
      .catch((err) => {
        console.warn("Three.js indisponível para Roda 3D (fallback 2D):", err);
        webglFalhou = true;
        return false;
      });
  }
  return threePromise;
}

/**
 * Gera um environment map de estúdio leve em runtime (zero downloads extra)
 * para dar reflexos reais ao ouro, titânio e fatias esmaltadas.
 */
function criarEnvMapEstudio(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b1020);

  const criarPainel = (cor, intensidade, w, h, pos, rot = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(cor).multiplyScalar(intensidade),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Softbox principal quente no topo-direita
  criarPainel(0xfff3d6, 3.2, 10, 6, [6, 7, 6], [Math.PI / 4, -Math.PI / 4, 0]);
  // Softbox de recorte fria (azul-ciano) à esquerda
  criarPainel(0x7dd3fc, 2.4, 8, 8, [-7, 2, 5], [0, Math.PI / 3, 0]);
  // Faixa de brilho superior tipo estúdio de concurso
  criarPainel(0xffffff, 2.8, 16, 2.5, [0, 9, 2], [Math.PI / 2.2, 0, 0]);
  // Preenchimento quente discreto em baixo
  criarPainel(0xfde68a, 1.3, 12, 4, [0, -6, 6], [-Math.PI / 3, 0, 0]);
  // Luz de fundo suave
  criarPainel(0x6366f1, 1.2, 14, 6, [0, 1, -8], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  envScene.traverse((obj) => {
    obj.geometry?.dispose();
    obj.material?.dispose();
  });
  pmrem.dispose();
  return rt;
}

function desenharTexturaFace(fatias, indiceDestaque = -1) {
  if (!canvasFace) {
    canvasFace = document.createElement("canvas");
    canvasFace.width = 1024;
    canvasFace.height = 1024;
  }
  const ctx = canvasFace.getContext("2d");
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const raio = size / 2 - 22;
  const n = fatias.length;
  const passo = (Math.PI * 2) / n;

  ctx.clearRect(0, 0, size, size);

  // Base escura do fundo da roda
  ctx.beginPath();
  ctx.arc(cx, cy, raio + 20, 0, Math.PI * 2);
  ctx.fillStyle = "#060a16";
  ctx.fill();

  for (let i = 0; i < n; i++) {
    const f = fatias[i];
    const ini = i * passo;
    const fim = ini + passo;
    const isDestaque = i === indiceDestaque;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, ini, fim);
    ctx.closePath();
    ctx.fillStyle = f.cor;
    ctx.fill();

    // Acabamento esmaltado moderno (brilho central + profundidade na borda)
    const grad = ctx.createRadialGradient(cx, cy, 85, cx, cy, raio);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
    grad.addColorStop(0.55, "rgba(255, 255, 255, 0.04)");
    grad.addColorStop(0.88, "rgba(0, 0, 0, 0.14)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.34)");
    ctx.fillStyle = grad;
    ctx.fill();

    // Realce de vitória refinado na fatia sorteada
    if (isDestaque) {
      ctx.save();
      ctx.fillStyle = "rgba(254, 240, 138, 0.34)";
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 11;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else {
      // Separador metálico fino e nítido
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Texto radial de alto contraste com contorno suave
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ini + passo / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const fonteSize = n > 14 ? 29 : n > 10 ? 35 : n > 8 ? 39 : 45;
    ctx.font = `800 ${fonteSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 6;
    const textoEscuro = /^#[0-3]/i.test(f.texto || "");
    ctx.strokeStyle = textoEscuro
      ? "rgba(255, 255, 255, 0.45)"
      : "rgba(2, 6, 23, 0.55)";
    ctx.strokeText(f.rotulo, raio - 46, 0);
    ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = f.texto || "#ffffff";
    ctx.fillText(f.rotulo, raio - 46, 0);
    ctx.restore();
  }

  // Sombra interior suave junto ao aro exterior
  const sombraBorda = ctx.createRadialGradient(cx, cy, raio - 34, cx, cy, raio);
  sombraBorda.addColorStop(0, "rgba(0, 0, 0, 0)");
  sombraBorda.addColorStop(1, "rgba(2, 6, 23, 0.42)");
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.fillStyle = sombraBorda;
  ctx.fill();

  // Aro dourado fino interior
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 7;
  ctx.stroke();

  // Colar metálico interior em torno do cubo central
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
  ctx.lineWidth = 5;
  ctx.stroke();

  if (texturaFace) {
    texturaFace.needsUpdate = true;
  }
}

function criarTexturaHub() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  // Medalhão obsidiana com reflexo diagonal de estúdio
  const grad = ctx.createRadialGradient(96, 82, 12, 128, 128, 124);
  grad.addColorStop(0, "#334155");
  grad.addColorStop(0.45, "#0f172a");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Reflexo diagonal suave (vidro/laca)
  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 114, 0, Math.PI * 2);
  ctx.clip();
  const brilho = ctx.createLinearGradient(0, 0, 220, 220);
  brilho.addColorStop(0, "rgba(255, 255, 255, 0.22)");
  brilho.addColorStop(0.42, "rgba(255, 255, 255, 0.04)");
  brilho.addColorStop(0.55, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();

  // Duplo anel dourado
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(254, 240, 138, 0.5)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  ctx.shadowColor = "rgba(250, 204, 21, 0.35)";
  ctx.shadowBlur = 12;
  ctx.fillStyle = "#f8fafc";
  ctx.font = `800 84px "Space Grotesk", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("SF", 128, 134);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function reconstruirPinos(quantidade) {
  if (!malhaPinosGrupo) return;
  while (malhaPinosGrupo.children.length) {
    const child = malhaPinosGrupo.children.pop();
    child.geometry?.dispose();
    child.material?.dispose();
  }

  const matPino = new THREE.MeshStandardMaterial({
    color: 0xffe596,
    roughness: 0.14,
    metalness: 0.92,
    envMapIntensity: 1.4
  });
  const pinoGeo = new THREE.CylinderGeometry(0.045, 0.048, 0.22, 12);
  const cabecaGeo = new THREE.SphereGeometry(0.064, 14, 14);
  const raioPino = 1.96;
  const passo = (Math.PI * 2) / quantidade;

  for (let i = 0; i < quantidade; i++) {
    const ang = -i * passo;
    const pino = new THREE.Mesh(pinoGeo, matPino);
    pino.rotation.x = Math.PI / 2;
    pino.position.set(Math.cos(ang) * raioPino, Math.sin(ang) * raioPino, 0.24);
    const bola = new THREE.Mesh(cabecaGeo, matPino);
    bola.position.set(Math.cos(ang) * raioPino, Math.sin(ang) * raioPino, 0.35);
    malhaPinosGrupo.add(pino, bola);
  }
}

function reconstruirLeds(quantidade) {
  if (!ledsGrupo) return;
  while (ledsGrupo.children.length) {
    const child = ledsGrupo.children.pop();
    child.geometry?.dispose();
    child.material?.dispose();
  }
  ledMateriais = [];

  const total = Math.max(18, quantidade);
  const geo = new THREE.SphereGeometry(0.042, 10, 10);
  const raioLed = 2.09;
  const passo = (Math.PI * 2) / total;

  for (let i = 0; i < total; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.1
    });
    const led = new THREE.Mesh(geo, mat);
    const ang = i * passo;
    led.position.set(Math.cos(ang) * raioLed, Math.sin(ang) * raioLed, 0.255);
    ledsGrupo.add(led);
    ledMateriais.push(mat);
  }
}

function atualizarLeds(emGiro, progresso) {
  const n = ledMateriais.length;
  if (!n) return;
  const agora = performance.now() * 0.001;

  if (emGiro && progresso < 0.995) {
    // Efeito chase rápido que acompanha a tensão até à paragem
    const vel = 14 - progresso * 9;
    const fase = agora * vel;
    for (let i = 0; i < n; i++) {
      const onda = Math.sin((i * 0.95) - fase);
      const ativo = onda > 0.35;
      ledMateriais[i].emissiveIntensity = ativo ? 1.85 : 0.28;
      ledMateriais[i].emissive.setHex(i % 2 === 0 ? 0xfacc15 : 0x38bdf8);
    }
  } else {
    // Pulso festivo dourado quando parada ou pronta
    const pulso = 0.5 + 0.5 * Math.sin(agora * 4.5);
    for (let i = 0; i < n; i++) {
      const par = i % 2 === 0;
      ledMateriais[i].emissive.setHex(par ? 0xfde047 : 0xf59e0b);
      ledMateriais[i].emissiveIntensity = par ? 0.95 + pulso * 1.15 : 0.55 + (1 - pulso) * 1.0;
    }
  }
}

function criarPonteiroEsculpido() {
  const grupo = new THREE.Group();
  grupo.position.set(0, 2.24, 0.36);

  const matOuro = new THREE.MeshStandardMaterial({
    color: 0xffe596,
    roughness: 0.16,
    metalness: 0.92,
    envMapIntensity: 1.4
  });

  // Base/pivô cilíndrico dourado
  const suporte = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.14, 24), matOuro);
  suporte.rotation.x = Math.PI / 2;

  const pinoCentral = new THREE.Mesh(
    new THREE.SphereGeometry(0.068, 16, 16),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfacc15),
      emissiveIntensity: 0.9,
      roughness: 0.15
    })
  );
  pinoCentral.position.z = 0.065;

  // Paleta/seta chanfrada extrudada
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.54);
  shape.lineTo(0.145, -0.06);
  shape.lineTo(0.075, 0.02);
  shape.lineTo(-0.075, 0.02);
  shape.lineTo(-0.145, -0.06);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 3
  });
  extrudeGeo.center();

  const matPaleta = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    emissive: new THREE.Color(0x9f1239),
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.45,
    envMapIntensity: 1.2
  });
  const paleta = new THREE.Mesh(extrudeGeo, matPaleta);
  paleta.position.set(0, -0.24, 0.01);

  grupo.add(suporte, pinoCentral, paleta);
  return grupo;
}

function montarCenaRoda(canvas) {
  if (rendererRoda && canvasVinculado === canvas && canvas.isConnected) {
    return true;
  }

  try {
    if (rendererRoda && canvasVinculado !== canvas) {
      if (scene) {
        const descartados = new Set();
        scene.traverse((obj) => {
          if (obj.geometry && !descartados.has(obj.geometry)) {
            descartados.add(obj.geometry);
            obj.geometry.dispose();
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!descartados.has(m)) {
                descartados.add(m);
                m.dispose();
              }
            }
          }
        });
      }
      texturaFace?.dispose();
      texturaFace = null;
      texturaHub?.dispose();
      texturaHub = null;
      envRT?.dispose();
      envRT = null;
      rendererRoda.dispose();
      rendererRoda = null;
    }

    rendererRoda = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
    canvasVinculado = canvas;
    rendererRoda.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendererRoda.outputColorSpace = THREE.SRGBColorSpace;
    rendererRoda.toneMapping = THREE.ACESFilmicToneMapping;
    rendererRoda.toneMappingExposure = 1.12;

    canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      webglFalhou = true;
      canvas.closest(".rs-roda-wrap")?.classList.remove("is-roda-3d");
    }, { once: true });

    scene = new THREE.Scene();
    envRT = criarEnvMapEstudio(rendererRoda);
    scene.environment = envRT.texture;

    camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    camera.position.set(0, -1.55, 8.15);
    camera.lookAt(0, 0.15, 0);

    // Iluminação de estúdio balanceada
    scene.add(new THREE.AmbientLight(0xffffff, 0.5));

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.5);
    keyLight.position.set(3.4, 4.4, 5.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    rimLight.position.set(-4.2, -2.4, 3.2);
    scene.add(rimLight);

    const spotTop = new THREE.PointLight(0xfde047, 1.2, 12);
    spotTop.position.set(0, 2.7, 2.8);
    scene.add(spotTop);

    // Grupo principal da roda (inclinação física suave)
    const conjunto = new THREE.Group();
    conjunto.rotation.x = -0.14;
    scene.add(conjunto);

    rodaGrupo = new THREE.Group();
    conjunto.add(rodaGrupo);

    // Corpo cilíndrico espesso em titânio escuro escovado
    const matTitanio = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.32,
      metalness: 0.78,
      envMapIntensity: 1.1
    });
    const discoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.10, 0.34, 64), matTitanio);
    discoBase.rotation.x = Math.PI / 2;
    discoBase.position.z = 0;
    rodaGrupo.add(discoBase);

    // Moldura exterior escura fixa para alojar os LEDs
    const molduraExterna = new THREE.Mesh(new THREE.TorusGeometry(2.09, 0.062, 16, 72), matTitanio);
    molduraExterna.position.z = 0.175;
    conjunto.add(molduraExterna);

    // Aro interior dourado polido em relevo
    const matOuro = new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.35
    });
    const aroFrente = new THREE.Mesh(new THREE.TorusGeometry(2.01, 0.055, 16, 72), matOuro);
    aroFrente.position.z = 0.185;
    const aroTras = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.072, 12, 56), matOuro);
    aroTras.position.z = -0.165;
    conjunto.add(aroFrente);
    rodaGrupo.add(aroTras);

    // Face frontal com a textura 1024x1024 das fatias
    if (!canvasFace) {
      canvasFace = document.createElement("canvas");
      canvasFace.width = 1024;
      canvasFace.height = 1024;
    }
    texturaFace = new THREE.CanvasTexture(canvasFace);
    texturaFace.colorSpace = THREE.SRGBColorSpace;
    texturaFace.anisotropy = 4;

    const matFace = new THREE.MeshStandardMaterial({
      map: texturaFace,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.8
    });
    const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(1.98, 72), matFace);
    faceMesh.position.z = 0.172;
    rodaGrupo.add(faceMesh);

    // Pinos 3D dourados (giram com a roda)
    malhaPinosGrupo = new THREE.Group();
    rodaGrupo.add(malhaPinosGrupo);

    // Coroa de luzes LED fixas no aro exterior
    ledsGrupo = new THREE.Group();
    conjunto.add(ledsGrupo);

    // Cubo central "SF" fixo na vertical (não fica de pernas para o ar!)
    hubGrupoFixo = new THREE.Group();
    texturaHub = criarTexturaHub();

    const hubAnelNeon = new THREE.Mesh(
      new THREE.TorusGeometry(0.49, 0.022, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.35,
        roughness: 0.2
      })
    );
    hubAnelNeon.position.z = 0.21;

    const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.50, 0.18, 40), matOuro);
    hubBase.rotation.x = Math.PI / 2;
    hubBase.position.z = 0.23;

    const hubTampa = new THREE.Mesh(
      new THREE.CircleGeometry(0.405, 40),
      new THREE.MeshStandardMaterial({
        map: texturaHub,
        roughness: 0.18,
        metalness: 0.3,
        envMapIntensity: 1.15
      })
    );
    hubTampa.position.z = 0.325;

    hubGrupoFixo.add(hubAnelNeon, hubBase, hubTampa);
    conjunto.add(hubGrupoFixo);

    // Ponteiro / paleta 3D esculpida no topo com pivô físico
    ponteiroGrupo = criarPonteiroEsculpido();
    conjunto.add(ponteiroGrupo);

    ultimaAssinaturaFatias = "";
    return true;
  } catch (err) {
    console.warn("Falha ao inicializar WebGL da Roda 3D:", err);
    webglFalhou = true;
    return false;
  }
}

let ultimoTamanhoCss = 0;
let ultimaAssinaturaPinos = "";

export async function prepararRoda3D(canvas, fatias, indiceDestaque = -1) {
  const ok = await garantirThree();
  if (!ok || !canvas || !fatias?.length) return false;
  const remount = !(rendererRoda && canvasVinculado === canvas && canvas.isConnected);
  if (!montarCenaRoda(canvas)) return false;
  if (remount) {
    ultimoTamanhoCss = 0;
    ultimaAssinaturaPinos = "";
  }

  const tamanhoCss = Math.max(320, Math.min(680, canvas.clientWidth || 520));
  if (tamanhoCss !== ultimoTamanhoCss) {
    ultimoTamanhoCss = tamanhoCss;
    rendererRoda.setSize(tamanhoCss, tamanhoCss, false);
  }

  const assinaturaFatias = fatias.map((f) => `${f.rotulo}|${f.cor}`).join(",");
  const assinaturaTextura = `${assinaturaFatias}#${indiceDestaque}`;
  if (assinaturaTextura !== ultimaAssinaturaFatias) {
    ultimaAssinaturaFatias = assinaturaTextura;
    desenharTexturaFace(fatias, indiceDestaque);
  }
  const assinaturaPinos = String(fatias.length);
  if (assinaturaPinos !== ultimaAssinaturaPinos) {
    ultimaAssinaturaPinos = assinaturaPinos;
    reconstruirPinos(fatias.length);
    reconstruirLeds(fatias.length);
  }
  return true;
}

const CAMARA_BASE = { px: 0, py: -1.55, pz: 8.15, lx: 0, ly: 0.15, lz: 0 };

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function atualizarCamaraDinamica(progresso, deflexaoPonteiro, ativa) {
  if (!camera) return;
  if (!ativa) {
    camera.position.set(CAMARA_BASE.px, CAMARA_BASE.py, CAMARA_BASE.pz);
    camera.lookAt(CAMARA_BASE.lx, CAMARA_BASE.ly, CAMARA_BASE.lz);
    return;
  }

  const t = Math.max(0, Math.min(1, progresso));
  let px = CAMARA_BASE.px;
  let py = CAMARA_BASE.py;
  let pz = CAMARA_BASE.pz;
  let lx = CAMARA_BASE.lx;
  let ly = CAMARA_BASE.ly;

  if (t < 0.18) {
    // Arranque: inclina ligeiramente para um plano baixo de estúdio de TV
    const k = easeInOutCubic(t / 0.18);
    py = -1.55 + (-2.05 - -1.55) * k;
    pz = 8.15 + (8.05 - 8.15) * k;
    ly = 0.15 + (0.12 - 0.15) * k;
    px = Math.sin(t * Math.PI * 2.2) * 0.34 * k;
  } else if (t < 0.58) {
    // Cruzeiro rápido: ligeiro balanço lateral e profundidade estável
    py = -2.05;
    pz = 8.05;
    ly = 0.12;
    px = Math.sin(t * Math.PI * 2.2) * 0.34;
  } else {
    // Abrandamento: aproximação frontal suave mantendo toda a roda, LEDs e ponteiro sem cortes
    const k = easeInOutCubic((t - 0.58) / 0.42);
    const swayBase = Math.sin(0.58 * Math.PI * 2.2) * 0.34;
    px = swayBase * (1 - k);
    py = -2.05 + (-0.45 - -2.05) * k;
    pz = 8.05 + (7.48 - 8.05) * k;
    ly = 0.12 + (0.10 - 0.12) * k;
  }

  // Micro-impacto subtil na câmara quando a paleta bate num pino
  const kick = deflexaoPonteiro * 0.06 * (1 - Math.max(0, (t - 0.85) / 0.15));
  camera.position.set(px + kick * 0.5, py, pz);
  camera.lookAt(lx, ly, 0);
}

export function renderizarRoda3DFrame(anguloRad2D, deflexaoPonteiro = 0, progresso = 0, camaraDinamica = false) {
  if (!rendererRoda || !scene || !camera || !rodaGrupo) return false;
  // Converte convenção 2D canvas (sentido horário positivo) para Three.js Z (anti-horário positivo)
  rodaGrupo.rotation.z = -anguloRad2D;
  if (ponteiroGrupo) {
    ponteiroGrupo.rotation.z = deflexaoPonteiro;
  }
  atualizarLeds(camaraDinamica, progresso);
  atualizarCamaraDinamica(progresso, deflexaoPonteiro, camaraDinamica);
  rendererRoda.render(scene, camera);
  return true;
}

export function limparCacheTexturaRoda3D() {
  ultimaAssinaturaFatias = "";
  ultimaAssinaturaPinos = "";
}
