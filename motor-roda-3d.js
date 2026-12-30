// ==========================================================================
// MOTOR RODA 3D — THREE.JS GAME SHOW WHEEL (1 WebGLRenderer Reutilizado)
// ==========================================================================
// Constrói uma roda física em 3D com espessura, aro metálico dourado,
// pinos 3D, cubo central "SF" e ponteiro com deflexão física nos pinos.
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
let ponteiroGrupo = null;
let texturaFace = null;
let canvasFace = null;
let malhaPinosGrupo = null;
let texturaHub = null;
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

  // Anel exterior escuro
  ctx.beginPath();
  ctx.arc(cx, cy, raio + 20, 0, Math.PI * 2);
  ctx.fillStyle = "#0b1224";
  ctx.fill();

  for (let i = 0; i < n; i++) {
    const f = fatias[i];
    const ini = i * passo;
    const fim = ini + passo;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, ini, fim);
    ctx.closePath();
    ctx.fillStyle = f.cor;
    ctx.fill();

    // Brilho radial suave para parecer esmaltado
    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, raio);
    grad.addColorStop(0, "rgba(255,255,255,0.16)");
    grad.addColorStop(0.7, "rgba(255,255,255,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = grad;
    ctx.fill();

    if (i === indiceDestaque) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.fill();
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 10;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.lineWidth = 4;
      ctx.stroke();
    }

    // Texto radial nítido
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ini + passo / 2);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const fonteSize = n > 14 ? 28 : n > 10 ? 34 : n > 8 ? 38 : 44;
    ctx.font = `800 ${fonteSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.shadowColor = "rgba(0,0,0,0.38)";
    ctx.shadowBlur = 8;
    ctx.fillStyle = f.texto || "#ffffff";
    ctx.fillText(f.rotulo, raio - 42, 0);
    ctx.restore();
  }

  // Aro dourado fino interior
  ctx.beginPath();
  ctx.arc(cx, cy, raio, 0, Math.PI * 2);
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 6;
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

  const grad = ctx.createRadialGradient(128, 96, 16, 128, 128, 124);
  grad.addColorStop(0, "#1e293b");
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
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
    color: 0xfacc15,
    roughness: 0.18,
    metalness: 0.85
  });
  const pinoGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12);
  const cabecaGeo = new THREE.SphereGeometry(0.068, 12, 12);
  const raioPino = 1.97;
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

    canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      webglFalhou = true;
      canvas.closest(".rs-roda-wrap")?.classList.remove("is-roda-3d");
    }, { once: true });

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    // Câmara recuada para enquadrar toda a roda, aro dourado, pinos e ponteiro 3D sem cortes
    camera.position.set(0, -1.55, 8.15);
    camera.lookAt(0, 0.15, 0);

    // Iluminação de estúdio
    scene.add(new THREE.AmbientLight(0xffffff, 0.85));

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    keyLight.position.set(3.2, 4.2, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-4, -2.5, 3);
    scene.add(rimLight);

    const spotTop = new THREE.PointLight(0xfacc15, 0.9, 12);
    spotTop.position.set(0, 2.5, 2.6);
    scene.add(spotTop);

    // Grupo principal da roda (inclinação física suave)
    const conjunto = new THREE.Group();
    conjunto.rotation.x = -0.14;
    scene.add(conjunto);

    rodaGrupo = new THREE.Group();
    conjunto.add(rodaGrupo);

    // Corpo cilíndrico espesso da roda (lateral metálica escura)
    const matLateral = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.65
    });
    const discoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.04, 2.04, 0.32, 48), matLateral);
    discoBase.rotation.x = Math.PI / 2;
    discoBase.position.z = 0;
    rodaGrupo.add(discoBase);

    // Aro exterior dourado em relevo
    const matOuro = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.22,
      metalness: 0.82
    });
    const aroFrente = new THREE.Mesh(new THREE.TorusGeometry(2.03, 0.085, 16, 64), matOuro);
    aroFrente.position.z = 0.16;
    const aroTras = new THREE.Mesh(new THREE.TorusGeometry(2.03, 0.075, 12, 48), matOuro);
    aroTras.position.z = -0.16;
    rodaGrupo.add(aroFrente, aroTras);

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
      roughness: 0.28,
      metalness: 0.12
    });
    const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(1.98, 64), matFace);
    faceMesh.position.z = 0.168;
    rodaGrupo.add(faceMesh);

    // Pinos 3D dourados
    malhaPinosGrupo = new THREE.Group();
    rodaGrupo.add(malhaPinosGrupo);

    // Cubo central 3D em relevo ("SF")
    texturaHub = criarTexturaHub();
    const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.18, 28), matOuro);
    hubBase.rotation.x = Math.PI / 2;
    hubBase.position.z = 0.22;
    const hubTampa = new THREE.Mesh(
      new THREE.CircleGeometry(0.39, 28),
      new THREE.MeshStandardMaterial({ map: texturaHub, roughness: 0.25, metalness: 0.2 })
    );
    hubTampa.position.z = 0.315;
    rodaGrupo.add(hubBase, hubTampa);

    // Ponteiro / paleta 3D no topo com pivô para coice físico nos pinos
    ponteiroGrupo = new THREE.Group();
    ponteiroGrupo.position.set(0, 2.24, 0.34);

    const matPonteiro = new THREE.MeshStandardMaterial({
      color: 0xff4d6d,
      roughness: 0.25,
      metalness: 0.35
    });
    const suporte = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.16, 16), matOuro);
    suporte.rotation.x = Math.PI / 2;
    const lamina = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 4), matPonteiro);
    lamina.rotation.z = Math.PI;
    lamina.rotation.y = Math.PI / 4;
    lamina.scale.set(1, 1, 0.38);
    lamina.position.set(0, -0.25, 0);
    ponteiroGrupo.add(suporte, lamina);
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
    // Abrandamento: aproximação frontal suave mantendo toda a roda e o ponteiro sem cortes
    const k = easeInOutCubic((t - 0.58) / 0.42);
    const swayBase = Math.sin(0.58 * Math.PI * 2.2) * 0.34;
    px = swayBase * (1 - k);
    py = -2.05 + (-0.45 - -2.05) * k;
    pz = 8.05 + (7.35 - 8.05) * k;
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
  atualizarCamaraDinamica(progresso, deflexaoPonteiro, camaraDinamica);
  rendererRoda.render(scene, camera);
  return true;
}

export function limparCacheTexturaRoda3D() {
  ultimaAssinaturaFatias = "";
  ultimaAssinaturaPinos = "";
}
