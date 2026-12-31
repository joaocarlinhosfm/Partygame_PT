// ==========================================================================
// MOTOR DE AVATARES 3D — VINYL TOY PROCEDURAL (1 WebGLRenderer Partilhado)
// ==========================================================================
// Renderiza os 12 personagens em 3D (estilo Cristina Ferreira) personalizados com cor e
// acessório, usando um único contexto WebGL offscreen para retratos em cache
// e palcos animados (Seletor Mobile, Lobby e Pódio TV) com fallback automático.
import { AVATARES, CORES_JOGADOR, ACESSORIOS_AVATAR, prefereMovimentoReduzido, escaparHtml } from "./motor-core.js";

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const ANIMAIS_META = {
  "🦊": { nome: "Raposa", prim: 0xf97316, sec: 0xfff7ed, foco: 0x1e293b, tipo: "raposa" },
  "🐻": { nome: "Urso", prim: 0x8b5a2b, sec: 0xd6b08c, foco: 0x1e293b, tipo: "urso" },
  "🐙": { nome: "Polvo", prim: 0xec4899, sec: 0xfbcfe8, foco: 0x831843, tipo: "polvo" },
  "🦁": { nome: "Leão", prim: 0xf59e0b, sec: 0x92400e, foco: 0x1e293b, tipo: "leao" },
  "🐸": { nome: "Sapo", prim: 0x22c55e, sec: 0xbbf7d0, foco: 0x14532d, tipo: "sapo" },
  "🐼": { nome: "Panda", prim: 0xf8fafc, sec: 0x1e293b, foco: 0x0f172a, tipo: "panda" },
  "🦄": { nome: "Unicórnio", prim: 0xf8fafc, sec: 0xd946ef, foco: 0xfacc15, tipo: "unicornio" },
  "🐧": { nome: "Pinguim", prim: 0x1e293b, sec: 0xf8fafc, foco: 0xf97316, tipo: "pinguim" },
  "🐯": { nome: "Tigre", prim: 0xf97316, sec: 0x1e293b, foco: 0xfff7ed, tipo: "tigre" },
  "🦖": { nome: "Dinossauro", prim: 0x16a34a, sec: 0x86efac, foco: 0xfacc15, tipo: "dino" },
  "🐝": { nome: "Abelha", prim: 0xfacc15, sec: 0x1e293b, foco: 0xbae6fd, tipo: "abelha" },
  "🦉": { nome: "Coruja", prim: 0x7c5c44, sec: 0xfef3c7, foco: 0xf59e0b, tipo: "coruja" }
};

let threePromise = null;
let THREE = null;
let rendererOffscreen = null;
let scenePartilhada = null;
let cameraPartilhada = null;
let webglFalhou = false;

const cacheRetratos = new Map();
const palcosAtivos = new Set();
let rafLoopId = 0;
let ultimoFrameMs = 0;

function normalizarSpecAvatar(spec = {}) {
  const avatar = AVATARES.includes(spec.avatar) ? spec.avatar : AVATARES[0];
  const corRaw = String(spec.cor || "");
  const cor = /^#[0-9a-fA-F]{6}$/.test(corRaw) ? corRaw : CORES_JOGADOR[0];
  const acValidos = ACESSORIOS_AVATAR.map((a) => a.id);
  const acessorio = acValidos.includes(spec.acessorio) ? spec.acessorio : "nenhum";
  return { avatar, cor, acessorio };
}

export function obterNomeAnimalAvatar(emoji) {
  return ANIMAIS_META[emoji]?.nome || "Jogador";
}

function chaveSpec(spec) {
  return `${spec.avatar}|${spec.cor}|${spec.acessorio}`;
}

async function garantirEngine3D() {
  if (webglFalhou) return false;
  if (rendererOffscreen && THREE) return true;

  if (!threePromise) {
    threePromise = (async () => {
      try {
        THREE = await import(THREE_CDN);
        const canvasOff = document.createElement("canvas");
        canvasOff.width = 256;
        canvasOff.height = 256;

        rendererOffscreen = new THREE.WebGLRenderer({
          canvas: canvasOff,
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          powerPreference: "default"
        });
        rendererOffscreen.setPixelRatio(1);
        rendererOffscreen.setSize(256, 256, false);

        canvasOff.addEventListener("webglcontextlost", (ev) => {
          ev.preventDefault();
          webglFalhou = true;
          pararLoopPalcos();
          for (const palco of palcosAtivos) {
            palco.canvas?.parentElement?.classList.remove("is-3d-pronto");
          }
        });

        scenePartilhada = new THREE.Scene();
        cameraPartilhada = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
        cameraPartilhada.position.set(0, 0.55, 4.95);
        cameraPartilhada.lookAt(0, 0.42, 0);

        scenePartilhada.add(new THREE.AmbientLight(0xffffff, 0.9));

        const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
        keyLight.position.set(3.2, 4.8, 4.2);
        scenePartilhada.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
        rimLight.position.set(-3.5, 2.2, -2.4);
        scenePartilhada.add(rimLight);

        const fillLight = new THREE.DirectionalLight(0xffffff, 0.35);
        fillLight.position.set(-2.5, -1.5, 3.0);
        scenePartilhada.add(fillLight);

        return true;
      } catch (err) {
        console.warn("Motor Avatares 3D indisponível (fallback emoji):", err);
        webglFalhou = true;
        return false;
      }
    })();
  }
  return threePromise;
}

function criarMaterial(corHex, roughness = 0.42, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({ color: corHex, roughness, metalness });
}

export function criarBonecoAvatar3D(spec) {
  const { avatar, cor, acessorio } = normalizarSpecAvatar(spec);
  const meta = ANIMAIS_META[avatar] || ANIMAIS_META["🦊"];

  const raiz = new THREE.Group();
  const corpoGrupo = new THREE.Group();
  raiz.add(corpoGrupo);

  const matPrim = criarMaterial(meta.prim, 0.38, 0.06);
  const matSec = criarMaterial(meta.sec, 0.44, 0.05);
  const matFoco = criarMaterial(meta.foco, 0.32, 0.12);
  const matRoupa = criarMaterial(cor, 0.34, 0.16);
  const matBranco = criarMaterial(0xffffff, 0.18, 0.03);
  const matPupila = criarMaterial(0x0f172a, 0.1, 0.2);
  const matOuro = criarMaterial(0xfacc15, 0.22, 0.72);
  const matPrata = criarMaterial(0xe2e8f0, 0.22, 0.75);
  const matBochecha = new THREE.MeshStandardMaterial({
    color: 0xff8fab,
    roughness: 0.55,
    metalness: 0.02,
    transparent: true,
    opacity: meta.tipo === "polvo" ? 0.5 : 0.65
  });

  // Base/pedestal duplo com anel metálico subtil na cor do jogador
  const baseDisco = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.76, 0.13, 28), matRoupa);
  baseDisco.position.y = -0.68;
  const baseAro = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.032, 10, 32), matPrata);
  baseAro.rotation.x = Math.PI / 2;
  baseAro.position.y = -0.62;
  const baseSombra = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.025, 24), matBranco);
  baseSombra.position.y = -0.608;
  raiz.add(baseDisco, baseAro, baseSombra);

  // Tronco (fato/camisola estilizado com gola e botões)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.56, 0.92, 28), matRoupa);
  torso.position.y = -0.16;
  corpoGrupo.add(torso);

  const gola = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.068, 12, 28), matBranco);
  gola.rotation.x = Math.PI / 2;
  gola.position.y = 0.27;
  corpoGrupo.add(gola);

  // Barriguinha / peitilho contrastante + dois botões brilhantes
  const peito = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 20), matBranco);
  peito.scale.set(0.86, 0.98, 0.44);
  peito.position.set(0, -0.16, 0.36);
  corpoGrupo.add(peito);

  const botaoGeo = new THREE.SphereGeometry(0.042, 12, 12);
  for (const by of [-0.08, -0.26]) {
    const bt = new THREE.Mesh(botaoGeo, matOuro);
    bt.position.set(0, by, 0.515);
    corpoGrupo.add(bt);
  }

  // Bracinhos curtos + mãozinhas articuladas
  const bracoGeo = new THREE.CapsuleGeometry(0.11, 0.22, 8, 12);
  const bracoE = new THREE.Mesh(bracoGeo, matRoupa);
  bracoE.position.set(-0.54, -0.02, 0.08);
  bracoE.rotation.z = 0.65;
  const bracoD = new THREE.Mesh(bracoGeo, matRoupa);
  bracoD.position.set(0.54, -0.02, 0.08);
  bracoD.rotation.z = -0.65;
  corpoGrupo.add(bracoE, bracoD);

  const maoGeo = new THREE.SphereGeometry(0.155, 18, 18);
  const maoE = new THREE.Mesh(maoGeo, matPrim);
  maoE.position.set(-0.69, -0.1, 0.2);
  const maoD = new THREE.Mesh(maoGeo, matPrim);
  maoD.position.set(0.69, -0.1, 0.2);
  corpoGrupo.add(maoE, maoD);

  // Cabeça articulada
  const cabecaGrupo = new THREE.Group();
  cabecaGrupo.position.y = 0.82;
  corpoGrupo.add(cabecaGrupo);

  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.66, 32, 32), matPrim);
  cabeca.scale.set(1.04, 0.96, 0.96);
  cabecaGrupo.add(cabeca);

  // Olhos expressivos com duplo brilho e sobrancelhas
  const olhoGeo = new THREE.SphereGeometry(0.148, 20, 20);
  const pupilaGeo = new THREE.SphereGeometry(0.078, 16, 16);
  const brilhoGeo = new THREE.SphereGeometry(0.032, 10, 10);
  const brilhoMiniGeo = new THREE.SphereGeometry(0.016, 8, 8);

  const olhoE = new THREE.Mesh(olhoGeo, matBranco);
  const olhoD = new THREE.Mesh(olhoGeo, matBranco);
  const pupilaE = new THREE.Mesh(pupilaGeo, matPupila);
  const pupilaD = new THREE.Mesh(pupilaGeo, matPupila);
  const brilhoE = new THREE.Mesh(brilhoGeo, matBranco);
  const brilhoD = new THREE.Mesh(brilhoGeo, matBranco);
  const brilhoE2 = new THREE.Mesh(brilhoMiniGeo, matBranco);
  const brilhoD2 = new THREE.Mesh(brilhoMiniGeo, matBranco);

  const olhoY = meta.tipo === "sapo" ? 0.42 : 0.08;
  const olhoX = meta.tipo === "sapo" ? 0.34 : 0.24;
  const olhoZ = meta.tipo === "sapo" ? 0.44 : 0.55;

  olhoE.position.set(-olhoX, olhoY, olhoZ);
  olhoD.position.set(olhoX, olhoY, olhoZ);
  pupilaE.position.set(-olhoX, olhoY, olhoZ + 0.11);
  pupilaD.position.set(olhoX, olhoY, olhoZ + 0.11);
  brilhoE.position.set(-olhoX + 0.038, olhoY + 0.048, olhoZ + 0.165);
  brilhoD.position.set(olhoX + 0.038, olhoY + 0.048, olhoZ + 0.165);
  brilhoE2.position.set(-olhoX - 0.032, olhoY - 0.035, olhoZ + 0.162);
  brilhoD2.position.set(olhoX - 0.032, olhoY - 0.035, olhoZ + 0.162);

  cabecaGrupo.add(olhoE, olhoD, pupilaE, pupilaD, brilhoE, brilhoD, brilhoE2, brilhoD2);

  // Sobrancelhas expressivas (exceto sapo com olhos no topo)
  if (meta.tipo !== "sapo") {
    const sobGeo = new THREE.CapsuleGeometry(0.028, 0.12, 6, 10);
    const sobE = new THREE.Mesh(sobGeo, matFoco);
    sobE.position.set(-olhoX, olhoY + 0.21, olhoZ + 0.03);
    sobE.rotation.z = Math.PI / 2 - 0.16;
    const sobD = new THREE.Mesh(sobGeo, matFoco);
    sobD.position.set(olhoX, olhoY + 0.21, olhoZ + 0.03);
    sobD.rotation.z = Math.PI / 2 + 0.16;
    cabecaGrupo.add(sobE, sobD);
  }

  // Bochechas coradas (toque kawaii / vinyl toy)
  const bochechaGeo = new THREE.SphereGeometry(0.11, 14, 14);
  const bchE = new THREE.Mesh(bochechaGeo, matBochecha);
  bchE.scale.set(1.25, 0.65, 0.35);
  bchE.position.set(-0.4, -0.09, 0.5);
  const bchD = new THREE.Mesh(bochechaGeo, matBochecha);
  bchD.scale.set(1.25, 0.65, 0.35);
  bchD.position.set(0.4, -0.09, 0.5);
  cabecaGrupo.add(bchE, bchD);

  // Traços característicos por animal (versão detalhada)
  if (meta.tipo === "raposa") {
    const orelhaGeo = new THREE.ConeGeometry(0.23, 0.48, 16);
    const orelhaIntGeo = new THREE.ConeGeometry(0.12, 0.28, 12);
    const pontaGeo = new THREE.ConeGeometry(0.09, 0.18, 12);
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(orelhaGeo, matPrim);
      o.position.set(lado * 0.42, 0.58, -0.02);
      o.rotation.z = -lado * 0.28;
      const oInt = new THREE.Mesh(orelhaIntGeo, matSec);
      oInt.position.set(lado * 0.41, 0.55, 0.08);
      oInt.rotation.z = -lado * 0.28;
      const ponta = new THREE.Mesh(pontaGeo, matFoco);
      ponta.position.set(lado * 0.48, 0.78, -0.02);
      ponta.rotation.z = -lado * 0.28;
      cabecaGrupo.add(o, oInt, ponta);
    }

    const bochecha = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 20), matSec);
    bochecha.scale.set(1.24, 0.54, 0.72);
    bochecha.position.set(0, -0.2, 0.28);

    const focinho = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.38, 16), matSec);
    focinho.rotation.x = Math.PI / 2;
    focinho.position.set(0, -0.14, 0.68);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), matFoco);
    nariz.position.set(0, -0.12, 0.87);
    cabecaGrupo.add(bochecha, focinho, nariz);
  } else if (meta.tipo === "urso") {
    const oGeo = new THREE.SphereGeometry(0.22, 18, 18);
    const oIntGeo = new THREE.SphereGeometry(0.12, 14, 14);
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(oGeo, matPrim);
      o.position.set(lado * 0.5, 0.52, -0.04);
      const oInt = new THREE.Mesh(oIntGeo, matSec);
      oInt.position.set(lado * 0.5, 0.52, 0.09);
      cabecaGrupo.add(o, oInt);
    }
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 18), matSec);
    focinho.scale.set(1.18, 0.85, 0.85);
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), matFoco);
    nariz.position.set(0, -0.09, 0.79);
    const sorriso = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16, Math.PI), matFoco);
    sorriso.rotation.z = Math.PI;
    sorriso.position.set(0, -0.2, 0.78);
    cabecaGrupo.add(focinho, nariz, sorriso);
  } else if (meta.tipo === "polvo") {
    const ventGeo = new THREE.SphereGeometry(0.042, 10, 10);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const tent = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.38, 8, 12), matPrim);
      tent.position.set(Math.cos(ang) * 0.55, -0.52, Math.sin(ang) * 0.45);
      tent.rotation.z = -Math.cos(ang) * 0.65;
      tent.rotation.x = Math.sin(ang) * 0.45;
      const vent = new THREE.Mesh(ventGeo, matSec);
      vent.position.set(Math.cos(ang) * 0.64, -0.56, Math.sin(ang) * 0.52);
      corpoGrupo.add(tent, vent);
    }
    const pintaGeo = new THREE.SphereGeometry(0.075, 12, 12);
    const p1 = new THREE.Mesh(pintaGeo, matSec);
    p1.position.set(0.32, 0.44, 0.28);
    p1.scale.set(1.2, 0.8, 0.5);
    const p2 = new THREE.Mesh(pintaGeo, matSec);
    p2.position.set(0.45, 0.32, 0.26);
    p2.scale.set(0.75, 0.6, 0.4);
    const boca = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.035, 10, 18), matFoco);
    boca.position.set(0, -0.18, 0.62);
    cabecaGrupo.add(p1, p2, boca);
  } else if (meta.tipo === "leao") {
    const jubaGrupo = new THREE.Group();
    const tufoGeo = new THREE.SphereGeometry(0.25, 16, 16);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const tufo = new THREE.Mesh(tufoGeo, matSec);
      tufo.scale.set(1, i % 2 === 0 ? 1.1 : 0.96, 0.92);
      tufo.position.set(Math.cos(ang) * 0.66, Math.sin(ang) * 0.64, -0.12 - (i % 2) * 0.04);
      jubaGrupo.add(tufo);
    }
    const oGeo = new THREE.SphereGeometry(0.16, 14, 14);
    const oE = new THREE.Mesh(oGeo, matPrim);
    oE.position.set(-0.48, 0.52, 0.08);
    const oD = new THREE.Mesh(oGeo, matPrim);
    oD.position.set(0.48, 0.52, 0.08);
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), criarMaterial(0xfef3c7, 0.45));
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 3), matFoco);
    nariz.rotation.x = Math.PI;
    nariz.position.set(0, -0.09, 0.79);
    cabecaGrupo.add(jubaGrupo, oE, oD, focinho, nariz);
  } else if (meta.tipo === "sapo") {
    const globoGeo = new THREE.SphereGeometry(0.225, 18, 18);
    const gE = new THREE.Mesh(globoGeo, matPrim);
    gE.position.set(-0.34, 0.44, 0.36);
    const gD = new THREE.Mesh(globoGeo, matPrim);
    gD.position.set(0.34, 0.44, 0.36);
    const narinaGeo = new THREE.SphereGeometry(0.032, 8, 8);
    const nE = new THREE.Mesh(narinaGeo, matFoco);
    nE.position.set(-0.08, 0.02, 0.64);
    const nD = new THREE.Mesh(narinaGeo, matFoco);
    nD.position.set(0.08, 0.02, 0.64);
    const sorriso = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 10, 22, Math.PI), matFoco);
    sorriso.rotation.z = Math.PI;
    sorriso.position.set(0, -0.06, 0.58);
    cabecaGrupo.add(gE, gD, nE, nD, sorriso);
  } else if (meta.tipo === "panda") {
    const oGeo = new THREE.SphereGeometry(0.21, 18, 18);
    const oE = new THREE.Mesh(oGeo, matSec);
    oE.position.set(-0.5, 0.52, -0.04);
    const oD = new THREE.Mesh(oGeo, matSec);
    oD.position.set(0.5, 0.52, -0.04);
    const manchaGeo = new THREE.SphereGeometry(0.215, 18, 18);
    const mE = new THREE.Mesh(manchaGeo, matSec);
    mE.scale.set(1.06, 1.22, 0.55);
    mE.position.set(-0.25, 0.06, 0.52);
    const mD = new THREE.Mesh(manchaGeo, matSec);
    mD.scale.set(1.06, 1.22, 0.55);
    mD.position.set(0.25, 0.06, 0.52);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 14), matSec);
    nariz.position.set(0, -0.14, 0.66);
    const sorriso = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16, Math.PI), matSec);
    sorriso.rotation.z = Math.PI;
    sorriso.position.set(0, -0.23, 0.64);
    cabecaGrupo.add(oE, oD, mE, mD, nariz, sorriso);
  } else if (meta.tipo === "unicornio") {
    const chifreGrupo = new THREE.Group();
    chifreGrupo.position.set(0, 0.7, 0.24);
    chifreGrupo.rotation.x = 0.28;
    const chifre = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.56, 16), matOuro);
    chifreGrupo.add(chifre);
    const anelGeo = new THREE.TorusGeometry(0.095, 0.018, 8, 16);
    for (let i = 0; i < 3; i++) {
      const anel = new THREE.Mesh(anelGeo, criarMaterial(0xfef08a, 0.2, 0.8));
      anel.rotation.x = Math.PI / 2 + 0.15;
      anel.scale.setScalar(1 - i * 0.24);
      anel.position.y = -0.12 + i * 0.12;
      chifreGrupo.add(anel);
    }

    // Crina arco-íris em tufos
    const coresCrina = [0xec4899, 0xa855f7, 0x38bdf8, 0xfacc15];
    coresCrina.forEach((hex, idx) => {
      const tufo = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), criarMaterial(hex, 0.35, 0.1));
      tufo.scale.set(0.9, 0.9, 1.1);
      tufo.position.set(0, 0.55 - idx * 0.22, -0.46 - idx * 0.04);
      cabecaGrupo.add(tufo);
    });

    const oGeo = new THREE.ConeGeometry(0.14, 0.35, 14);
    const oIntGeo = new THREE.ConeGeometry(0.075, 0.2, 10);
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(oGeo, matPrim);
      o.position.set(lado * 0.36, 0.58, -0.05);
      o.rotation.z = -lado * 0.3;
      const oInt = new THREE.Mesh(oIntGeo, matSec);
      oInt.position.set(lado * 0.35, 0.55, 0.03);
      oInt.rotation.z = -lado * 0.3;
      cabecaGrupo.add(o, oInt);
    }
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 18), criarMaterial(0xfce7f3, 0.4));
    focinho.position.set(0, -0.16, 0.56);
    cabecaGrupo.add(chifreGrupo, focinho);
  } else if (meta.tipo === "pinguim") {
    const cara = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 22), matSec);
    cara.scale.set(0.96, 0.92, 0.65);
    cara.position.set(0, -0.05, 0.32);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.36, 16), matFoco);
    bico.rotation.x = Math.PI / 2;
    bico.position.set(0, -0.14, 0.72);
    const peGeo = new THREE.SphereGeometry(0.15, 12, 12);
    for (const lado of [-1, 1]) {
      const pe = new THREE.Mesh(peGeo, matFoco);
      pe.scale.set(1.15, 0.5, 1.45);
      pe.position.set(lado * 0.25, -0.56, 0.34);
      corpoGrupo.add(pe);
    }
    cabecaGrupo.add(cara, bico);
  } else if (meta.tipo === "tigre") {
    const oGeo = new THREE.SphereGeometry(0.2, 18, 18);
    const oIntGeo = new THREE.SphereGeometry(0.1, 12, 12);
    for (const lado of [-1, 1]) {
      const o = new THREE.Mesh(oGeo, matPrim);
      o.position.set(lado * 0.48, 0.52, -0.04);
      const oInt = new THREE.Mesh(oIntGeo, matFoco);
      oInt.position.set(lado * 0.48, 0.52, 0.08);
      cabecaGrupo.add(o, oInt);
      // Riscas nas bochechas
      const rLat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.08), matSec);
      rLat.position.set(lado * 0.56, -0.05, 0.32);
      rLat.rotation.y = lado * 0.45;
      cabecaGrupo.add(rLat);
    }
    const riscaGeo = new THREE.BoxGeometry(0.08, 0.24, 0.08);
    for (let i = -1; i <= 1; i++) {
      const r = new THREE.Mesh(riscaGeo, matSec);
      r.position.set(i * 0.16, 0.42, 0.52);
      cabecaGrupo.add(r);
    }
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 18), matFoco);
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 14), matSec);
    nariz.position.set(0, -0.1, 0.78);
    cabecaGrupo.add(focinho, nariz);
  } else if (meta.tipo === "dino") {
    const cristaGeo = new THREE.ConeGeometry(0.135, 0.28, 12);
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(cristaGeo, matFoco);
      c.position.set(0, 0.62 - i * 0.2, -0.16 - i * 0.18);
      c.rotation.x = -0.45 - i * 0.24;
      cabecaGrupo.add(c);
    }
    const focinho = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.46), matPrim);
    focinho.position.set(0, -0.15, 0.56);
    const denteGeo = new THREE.ConeGeometry(0.055, 0.11, 8);
    for (const lado of [-1, 1]) {
      const d = new THREE.Mesh(denteGeo, matBranco);
      d.rotation.x = Math.PI;
      d.position.set(lado * 0.16, -0.32, 0.72);
      cabecaGrupo.add(d);
    }
    cabecaGrupo.add(focinho);
  } else if (meta.tipo === "abelha") {
    const faixaGeo = new THREE.TorusGeometry(0.47, 0.072, 10, 28);
    const faixa1 = new THREE.Mesh(faixaGeo, matSec);
    faixa1.rotation.x = Math.PI / 2;
    faixa1.position.y = -0.06;
    const faixa2 = new THREE.Mesh(faixaGeo, matSec);
    faixa2.rotation.x = Math.PI / 2;
    faixa2.scale.setScalar(1.09);
    faixa2.position.y = -0.3;
    corpoGrupo.add(faixa1, faixa2);

    const antGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8);
    const bolaGeo = new THREE.SphereGeometry(0.085, 14, 14);
    for (const lado of [-1, 1]) {
      const ant = new THREE.Mesh(antGeo, matSec);
      ant.position.set(lado * 0.24, 0.74, 0.08);
      ant.rotation.z = -lado * 0.35;
      const bola = new THREE.Mesh(bolaGeo, matSec);
      bola.position.set(lado * 0.32, 0.9, 0.08);
      cabecaGrupo.add(ant, bola);
    }
    const matAsa = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.15, transparent: true, opacity: 0.78 });
    const asaGeo = new THREE.SphereGeometry(0.28, 16, 16);
    for (const lado of [-1, 1]) {
      const asaSup = new THREE.Mesh(asaGeo, matAsa);
      asaSup.scale.set(1.32, 0.66, 0.22);
      asaSup.position.set(lado * 0.56, 0.12, -0.44);
      asaSup.rotation.z = lado * 0.2;
      const asaInf = new THREE.Mesh(asaGeo, matAsa);
      asaInf.scale.set(0.95, 0.48, 0.2);
      asaInf.position.set(lado * 0.48, -0.14, -0.42);
      asaInf.rotation.z = -lado * 0.18;
      corpoGrupo.add(asaSup, asaInf);
    }
  } else if (meta.tipo === "coruja") {
    const anelGeo = new THREE.TorusGeometry(0.185, 0.045, 10, 22);
    const aE = new THREE.Mesh(anelGeo, matSec);
    aE.position.set(-0.24, 0.08, 0.56);
    const aD = new THREE.Mesh(anelGeo, matSec);
    aD.position.set(0.24, 0.08, 0.56);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.25, 14), matFoco);
    bico.rotation.x = Math.PI / 2;
    bico.position.set(0, -0.1, 0.68);
    const penGeo = new THREE.ConeGeometry(0.14, 0.32, 12);
    const pE = new THREE.Mesh(penGeo, matPrim);
    pE.position.set(-0.46, 0.54, 0);
    pE.rotation.z = 0.45;
    const pD = new THREE.Mesh(penGeo, matPrim);
    pD.position.set(0.46, 0.54, 0);
    pD.rotation.z = -0.45;
    // Pequenas penas V no peito
    const penaPeitoGeo = new THREE.ConeGeometry(0.08, 0.14, 8);
    for (const px of [-0.14, 0, 0.14]) {
      const pp = new THREE.Mesh(penaPeitoGeo, matSec);
      pp.rotation.x = Math.PI;
      pp.position.set(px, -0.1, 0.5);
      corpoGrupo.add(pp);
    }
    cabecaGrupo.add(aE, aD, bico, pE, pD);
  }

  // Acessório escolhido pelo jogador (versão detalhada)
  if (acessorio === "oculos") {
    const matArm = criarMaterial(0x0f172a, 0.2, 0.55);
    const matLente = criarMaterial(0x1e293b, 0.08, 0.9);
    const matReflexo = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.55 });
    const lenteGeo = new THREE.BoxGeometry(0.32, 0.21, 0.06);
    const reflexoGeo = new THREE.BoxGeometry(0.05, 0.18, 0.02);
    const hasteGeo = new THREE.BoxGeometry(0.045, 0.055, 0.62);
    for (const lado of [-1, 1]) {
      const l = new THREE.Mesh(lenteGeo, matLente);
      l.position.set(lado * 0.24, olhoY, olhoZ + 0.17);
      const ref = new THREE.Mesh(reflexoGeo, matReflexo);
      ref.position.set(lado * 0.24 - 0.06, olhoY, olhoZ + 0.205);
      ref.rotation.z = -0.45;
      const haste = new THREE.Mesh(hasteGeo, matArm);
      haste.position.set(lado * 0.44, olhoY + 0.03, olhoZ - 0.12);
      cabecaGrupo.add(l, ref, haste);
    }
    const ponte = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), matArm);
    ponte.position.set(0, olhoY + 0.02, olhoZ + 0.17);
    cabecaGrupo.add(ponte);
  } else if (acessorio === "coroa") {
    const coroaGrupo = new THREE.Group();
    coroaGrupo.position.set(0, 0.72, 0.02);
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.18, 20), matOuro);
    coroaGrupo.add(aro);
    const gemasCores = [0xef4444, 0x38bdf8, 0x22c55e, 0xa855f7, 0xef4444];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.23, 10), matOuro);
      ponta.position.set(Math.cos(ang) * 0.24, 0.16, Math.sin(ang) * 0.24);
      const bola = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), matOuro);
      bola.position.set(Math.cos(ang) * 0.24, 0.28, Math.sin(ang) * 0.24);
      const gema = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), criarMaterial(gemasCores[i], 0.15, 0.35));
      gema.position.set(Math.cos(ang) * 0.3, 0, Math.sin(ang) * 0.3);
      coroaGrupo.add(ponta, bola, gema);
    }
    cabecaGrupo.add(coroaGrupo);
  } else if (acessorio === "cartola") {
    const matChapeu = criarMaterial(0x1e293b, 0.38, 0.18);
    const cartola = new THREE.Group();
    cartola.position.set(0, 0.68, 0);
    cartola.rotation.z = -0.08;
    const aba = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.06, 26), matChapeu);
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.48, 24), matChapeu);
    copa.position.y = 0.25;
    const fita = new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.368, 0.11, 24), matRoupa);
    fita.position.y = 0.095;
    const fivela = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.04), matOuro);
    fivela.position.set(0, 0.095, 0.365);
    cartola.add(aba, copa, fita, fivela);
    cabecaGrupo.add(cartola);
  } else if (acessorio === "laco") {
    const matLaco = criarMaterial(0xff3b5c, 0.28, 0.18);
    const lacoGrupo = new THREE.Group();
    lacoGrupo.position.set(0, 0.22, 0.47);
    const asaGeo = new THREE.SphereGeometry(0.14, 16, 16);
    for (const lado of [-1, 1]) {
      const asa = new THREE.Mesh(asaGeo, matLaco);
      asa.scale.set(1.25, 0.78, 0.58);
      asa.position.x = lado * 0.145;
      asa.rotation.z = -lado * 0.16;
      lacoGrupo.add(asa);
    }
    const no = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 14), matLaco);
    no.position.z = 0.03;
    lacoGrupo.add(no);
    corpoGrupo.add(lacoGrupo);
  } else if (acessorio === "auriculares") {
    const matFone = criarMaterial(0x1e293b, 0.28, 0.45);
    const matAlmofada = criarMaterial(0x0f172a, 0.72, 0.05);
    const arco = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.06, 12, 28, Math.PI), matFone);
    arco.position.set(0, 0.08, 0);
    const conchaGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.13, 20);
    const almofadaGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.06, 18);
    const ledGeo = new THREE.TorusGeometry(0.145, 0.02, 8, 22);
    const matLed = new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 0.9, roughness: 0.2 });
    for (const lado of [-1, 1]) {
      const alm = new THREE.Mesh(almofadaGeo, matAlmofada);
      alm.rotation.z = Math.PI / 2;
      alm.position.set(lado * 0.65, 0.05, 0);
      const concha = new THREE.Mesh(conchaGeo, matFone);
      concha.rotation.z = Math.PI / 2;
      concha.position.set(lado * 0.72, 0.05, 0);
      const led = new THREE.Mesh(ledGeo, matLed);
      led.rotation.y = Math.PI / 2;
      led.position.set(lado * 0.788, 0.05, 0);
      cabecaGrupo.add(alm, concha, led);
    }
    cabecaGrupo.add(arco);
  }

  return { raiz, corpoGrupo, cabecaGrupo, maoE, maoD };
}

function descartarGrupo(grupo) {
  if (!grupo) return;
  grupo.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  });
}

// ==========================================================================
// 1. RETRATOS 3D EM CACHE (PNG DATA URL — ZERO CONTEXTOS WEBGL EXTRAS)
// ==========================================================================
const inFlightRetratos = new Map();

async function obterRetratoAvatar3D(spec) {
  const norm = normalizarSpecAvatar(spec);
  const chave = chaveSpec(norm);
  if (cacheRetratos.has(chave)) return cacheRetratos.get(chave);
  if (inFlightRetratos.has(chave)) return inFlightRetratos.get(chave);

  const promessa = (async () => {
    const ok = await garantirEngine3D();
    if (!ok) return null;

    const boneco = criarBonecoAvatar3D(norm);
    boneco.raiz.rotation.y = 0.28;
    boneco.cabecaGrupo.rotation.y = -0.1;

    scenePartilhada.add(boneco.raiz);
    rendererOffscreen.render(scenePartilhada, cameraPartilhada);
    const dataUrl = rendererOffscreen.domElement.toDataURL("image/png");
    scenePartilhada.remove(boneco.raiz);
    descartarGrupo(boneco.raiz);

    cacheRetratos.set(chave, dataUrl);
    return dataUrl;
  })();

  inFlightRetratos.set(chave, promessa);
  try {
    return await promessa;
  } finally {
    inFlightRetratos.delete(chave);
  }
}

export function aplicarRetratoAvatar3D(el, spec) {
  if (!el) return;
  const norm = normalizarSpecAvatar(spec);
  const chave = chaveSpec(norm);

  if (el.dataset.avatar3dChave === chave && el.querySelector("img.avatar-3d-img")) {
    return;
  }
  el.dataset.avatar3dChave = chave;

  const cached = cacheRetratos.get(chave);
  if (cached) {
    el.innerHTML = `<img class="avatar-3d-img" src="${cached}" alt="" decoding="async">`;
    return;
  }

  // Fallback imediato com emoji enquanto o retrato 3D é gerado
  el.textContent = norm.avatar;
  obterRetratoAvatar3D(norm).then((url) => {
    if (!url || el.dataset.avatar3dChave !== chave) return;
    el.innerHTML = `<img class="avatar-3d-img" src="${url}" alt="" decoding="async">`;
  });
}

export function avatar3dMiniHtml(spec = {}, classeExtra = "avatar-3d-mini") {
  const norm = normalizarSpecAvatar(spec);
  const chave = chaveSpec(norm);
  const cached = cacheRetratos.get(chave);
  const specJson = escaparHtml(JSON.stringify(norm));
  const miolo = cached
    ? `<img class="avatar-3d-img" src="${cached}" alt="" decoding="async">`
    : escaparHtml(norm.avatar);
  return `<span class="avatar-3d-inline ${escaparHtml(classeExtra)}" data-avatar3d-spec="${specJson}"${cached ? ` data-avatar3d-chave="${escaparHtml(chave)}"` : ""} aria-hidden="true">${miolo}</span>`;
}

export function hidratarAvatares3D(container) {
  if (!container) return;
  container.querySelectorAll("[data-avatar3d-spec]").forEach((el) => {
    try {
      const spec = JSON.parse(el.dataset.avatar3dSpec || "{}");
      aplicarRetratoAvatar3D(el, spec);
    } catch {}
  });
}

// ==========================================================================
// 2. PALCOS 3D ANIMADOS (SELETOR MOBILE + PRAÇA WII + PÓDIO TV — 1 LOOP PARTILHADO)
// ==========================================================================
function iniciarLoopPalcos() {
  if (rafLoopId || !palcosAtivos.size) return;
  ultimoFrameMs = performance.now();

  const tick = (agora) => {
    if (!palcosAtivos.size || webglFalhou) {
      rafLoopId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoFrameMs) / 1000));
    ultimoFrameMs = agora;

    if (!document.hidden && rendererOffscreen) {
      for (const palco of palcosAtivos) {
        if (!palco.canvas.isConnected || palco.canvas.offsetParent === null) continue;
        renderizarPalco(palco, dt);
      }
    }

    if (prefereMovimentoReduzido()) {
      rafLoopId = 0;
      return;
    }
    rafLoopId = requestAnimationFrame(tick);
  };

  rafLoopId = requestAnimationFrame(tick);
}

function pararLoopPalcos() {
  if (rafLoopId) {
    cancelAnimationFrame(rafLoopId);
    rafLoopId = 0;
  }
}

function renderizarPalco(palco, dt) {
  if (!palco.boneco || !rendererOffscreen) return;
  palco.t += dt;
  const t = palco.t;
  const { raiz, corpoGrupo, cabecaGrupo, maoE, maoD } = palco.boneco;

  if (palco.impulsoSalto > 0) {
    palco.impulsoSalto = Math.max(0, palco.impulsoSalto - dt * 2.4);
  }
  const saltoExtra = Math.sin(palco.impulsoSalto * Math.PI) * 0.28;

  const rotAlvo = typeof palco.rotAlvo === "number" ? palco.rotAlvo : palco.rotY;

  if (palco.modo === "celebrar") {
    const fase = palco.fase || 0;
    corpoGrupo.position.y = Math.abs(Math.sin(t * 5.2 + fase)) * 0.2 + saltoExtra;
    corpoGrupo.rotation.x = 0;
    corpoGrupo.rotation.z = 0;
    raiz.rotation.y = Math.sin(t * 2.2 + fase) * 0.38;
    cabecaGrupo.rotation.z = Math.sin(t * 5.2 + fase) * 0.1;
    maoE.position.y = 0.26 + Math.sin(t * 9 + fase) * 0.16;
    maoD.position.y = 0.26 + Math.cos(t * 9 + fase) * 0.16;
  } else if (palco.modo === "passear") {
    const fase = palco.fase || 0;
    const suavizar = Math.min(1, dt * 8);
    palco.rotY += (rotAlvo - palco.rotY) * suavizar;
    raiz.rotation.y = palco.rotY;

    if (palco.andando) {
      const passo = t * 7.8 + fase;
      corpoGrupo.position.y = Math.abs(Math.sin(passo)) * 0.13 + saltoExtra;
      corpoGrupo.rotation.z = Math.sin(passo) * 0.085;
      corpoGrupo.rotation.x = 0.06;
      cabecaGrupo.rotation.z = -Math.sin(passo) * 0.05;
      maoE.position.y = -0.06 + Math.sin(passo) * 0.11 + saltoExtra * 0.8;
      maoD.position.y = -0.06 - Math.sin(passo) * 0.11 + saltoExtra * 0.8;
    } else {
      const resp = t * 2.5 + fase;
      corpoGrupo.position.y = Math.sin(resp) * 0.04 + saltoExtra;
      corpoGrupo.rotation.z *= Math.max(0, 1 - dt * 10);
      corpoGrupo.rotation.x *= Math.max(0, 1 - dt * 10);
      cabecaGrupo.rotation.z = Math.sin(t * 1.5 + fase) * 0.045;
      maoE.position.y = -0.1 + Math.sin(resp * 1.15) * 0.05 + saltoExtra * 0.8;
      maoD.position.y = -0.1 + Math.cos(resp * 1.15) * 0.05 + saltoExtra * 0.8;
    }
  } else {
    corpoGrupo.position.y = Math.sin(t * 2.6) * 0.045 + saltoExtra;
    corpoGrupo.rotation.x = 0;
    corpoGrupo.rotation.z = 0;
    raiz.rotation.y = palco.rotY;
    cabecaGrupo.rotation.z = Math.sin(t * 1.7) * 0.04;
    maoE.position.y = -0.1 + Math.sin(t * 3.1) * 0.055 + saltoExtra * 0.9;
    maoD.position.y = -0.1 + Math.cos(t * 3.1) * 0.055 + saltoExtra * 0.9;
  }

  scenePartilhada.add(raiz);
  rendererOffscreen.render(scenePartilhada, cameraPartilhada);
  scenePartilhada.remove(raiz);

  const ctx2d = palco.ctx2d;
  ctx2d.clearRect(0, 0, palco.canvas.width, palco.canvas.height);
  ctx2d.drawImage(rendererOffscreen.domElement, 0, 0, palco.canvas.width, palco.canvas.height);
}

export function montarPalcoAvatar3D(canvas, specInicial, { modo = "preview", interativo = false, fase = 0 } = {}) {
  const ctx2d = canvas ? canvas.getContext("2d") : null;
  if (!canvas || !ctx2d) {
    return { atualizar() {}, pular() {}, definirEstadoPasseio() {}, destruir() {} };
  }

  const palco = {
    canvas,
    ctx2d,
    spec: normalizarSpecAvatar(specInicial),
    modo,
    fase,
    t: 0,
    rotY: modo === "passear" ? 0 : 0.18,
    rotAlvo: 0,
    andando: false,
    impulsoSalto: 0,
    arrastando: false,
    ultimoX: 0,
    boneco: null,
    destruido: false
  };

  let cleanupPointer = null;
  if (interativo) {
    const onDown = (e) => {
      palco.arrastando = true;
      palco.ultimoX = e.clientX;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onMove = (e) => {
      if (!palco.arrastando) return;
      const dx = e.clientX - palco.ultimoX;
      palco.ultimoX = e.clientX;
      palco.rotY += dx * 0.015;
      if (prefereMovimentoReduzido() && palco.boneco) renderizarPalco(palco, 0);
    };
    const onUp = () => { palco.arrastando = false; };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    cleanupPointer = () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
    };
  }

  const reconstruir = async (comSalto = false) => {
    const ok = await garantirEngine3D();
    if (!ok || palco.destruido) return;
    if (palco.boneco) descartarGrupo(palco.boneco.raiz);
    palco.boneco = criarBonecoAvatar3D(palco.spec);
    if (comSalto) palco.impulsoSalto = 1;
    palcosAtivos.add(palco);
    renderizarPalco(palco, 0);
    canvas.parentElement?.classList.add("is-3d-pronto");
    if (!prefereMovimentoReduzido()) iniciarLoopPalcos();
  };

  reconstruir(false);

  return {
    atualizar(novoSpec, comSalto = true) {
      if (palco.destruido) return;
      const norm = normalizarSpecAvatar(novoSpec);
      if (chaveSpec(norm) === chaveSpec(palco.spec)) return;
      palco.spec = norm;
      reconstruir(comSalto);
    },
    pular() {
      if (palco.destruido) return;
      palco.impulsoSalto = 1;
      if (prefereMovimentoReduzido() && palco.boneco) renderizarPalco(palco, 0);
    },
    definirEstadoPasseio(andando, rotAlvo) {
      if (palco.destruido) return;
      palco.andando = Boolean(andando);
      if (typeof rotAlvo === "number" && Number.isFinite(rotAlvo)) {
        palco.rotAlvo = rotAlvo;
      }
    },
    destruir() {
      palco.destruido = true;
      palcosAtivos.delete(palco);
      if (cleanupPointer) cleanupPointer();
      if (palco.boneco) {
        descartarGrupo(palco.boneco.raiz);
        palco.boneco = null;
      }
      if (!palcosAtivos.size) pararLoopPalcos();
    }
  };
}

export async function garantirThreeAvatares() {
  const ok = await garantirEngine3D();
  return ok ? THREE : null;
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && palcosAtivos.size && !prefereMovimentoReduzido()) {
    iniciarLoopPalcos();
  }
});
