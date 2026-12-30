// ==========================================================================
// MOTOR DE AVATARES 3D — VINYL TOY PROCEDURAL (1 WebGLRenderer Partilhado)
// ==========================================================================
// Renderiza os 12 personagens em 3D (estilo Tó-Zé) personalizados com cor e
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

export function normalizarSpecAvatar(spec = {}) {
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

function criarBonecoAvatar3D(spec) {
  const { avatar, cor, acessorio } = normalizarSpecAvatar(spec);
  const meta = ANIMAIS_META[avatar] || ANIMAIS_META["🦊"];

  const raiz = new THREE.Group();
  const corpoGrupo = new THREE.Group();
  raiz.add(corpoGrupo);

  const matPrim = criarMaterial(meta.prim, 0.44, 0.05);
  const matSec = criarMaterial(meta.sec, 0.48, 0.04);
  const matFoco = criarMaterial(meta.foco, 0.35, 0.1);
  const matRoupa = criarMaterial(cor, 0.4, 0.12);
  const matBranco = criarMaterial(0xffffff, 0.2, 0.02);
  const matPupila = criarMaterial(0x0f172a, 0.15, 0.1);
  const matOuro = criarMaterial(0xfacc15, 0.25, 0.65);

  // Base/pedestal subtil com a cor do jogador
  const baseDisco = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.12, 24), matRoupa);
  baseDisco.position.y = -0.68;
  raiz.add(baseDisco);

  // Tronco (fato/camisola na cor escolhida pelo jogador)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.92, 24), matRoupa);
  torso.position.y = -0.16;
  corpoGrupo.add(torso);

  // Barriguinha / peitilho contrastante
  const peito = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 18), matBranco);
  peito.scale.set(0.85, 1.0, 0.45);
  peito.position.set(0, -0.16, 0.36);
  corpoGrupo.add(peito);

  // Mãozinhas / patinhas
  const maoGeo = new THREE.SphereGeometry(0.155, 16, 16);
  const maoE = new THREE.Mesh(maoGeo, matPrim);
  maoE.position.set(-0.68, -0.1, 0.2);
  const maoD = new THREE.Mesh(maoGeo, matPrim);
  maoD.position.set(0.68, -0.1, 0.2);
  corpoGrupo.add(maoE, maoD);

  // Cabeça articulada
  const cabecaGrupo = new THREE.Group();
  cabecaGrupo.position.y = 0.82;
  corpoGrupo.add(cabecaGrupo);

  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.66, 28, 28), matPrim);
  cabeca.scale.set(1.04, 0.96, 0.96);
  cabecaGrupo.add(cabeca);

  // Olhos expressivos (padrão, ajustados para sapo/coruja abaixo)
  const olhoGeo = new THREE.SphereGeometry(0.145, 18, 18);
  const pupilaGeo = new THREE.SphereGeometry(0.075, 14, 14);
  const brilhoGeo = new THREE.SphereGeometry(0.028, 10, 10);

  const olhoE = new THREE.Mesh(olhoGeo, matBranco);
  const olhoD = new THREE.Mesh(olhoGeo, matBranco);
  const pupilaE = new THREE.Mesh(pupilaGeo, matPupila);
  const pupilaD = new THREE.Mesh(pupilaGeo, matPupila);
  const brilhoE = new THREE.Mesh(brilhoGeo, matBranco);
  const brilhoD = new THREE.Mesh(brilhoGeo, matBranco);

  const olhoY = meta.tipo === "sapo" ? 0.42 : 0.08;
  const olhoX = meta.tipo === "sapo" ? 0.34 : 0.24;
  const olhoZ = meta.tipo === "sapo" ? 0.44 : 0.55;

  olhoE.position.set(-olhoX, olhoY, olhoZ);
  olhoD.position.set(olhoX, olhoY, olhoZ);
  pupilaE.position.set(-olhoX, olhoY, olhoZ + 0.11);
  pupilaD.position.set(olhoX, olhoY, olhoZ + 0.11);
  brilhoE.position.set(-olhoX + 0.04, olhoY + 0.045, olhoZ + 0.16);
  brilhoD.position.set(olhoX + 0.04, olhoY + 0.045, olhoZ + 0.16);

  cabecaGrupo.add(olhoE, olhoD, pupilaE, pupilaD, brilhoE, brilhoD);

  // Traços característicos por animal
  if (meta.tipo === "raposa") {
    const orelhaGeo = new THREE.ConeGeometry(0.22, 0.46, 14);
    const oE = new THREE.Mesh(orelhaGeo, matPrim);
    oE.position.set(-0.42, 0.58, -0.02);
    oE.rotation.z = 0.28;
    const oD = new THREE.Mesh(orelhaGeo, matPrim);
    oD.position.set(0.42, 0.58, -0.02);
    oD.rotation.z = -0.28;

    const bochecha = new THREE.Mesh(new THREE.SphereGeometry(0.48, 20, 20), matSec);
    bochecha.scale.set(1.22, 0.55, 0.72);
    bochecha.position.set(0, -0.2, 0.28);

    const focinho = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.36, 14), matSec);
    focinho.rotation.x = Math.PI / 2;
    focinho.position.set(0, -0.14, 0.68);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), matFoco);
    nariz.position.set(0, -0.13, 0.86);
    cabecaGrupo.add(oE, oD, bochecha, focinho, nariz);
  } else if (meta.tipo === "urso") {
    const oGeo = new THREE.SphereGeometry(0.22, 16, 16);
    const oE = new THREE.Mesh(oGeo, matPrim);
    oE.position.set(-0.5, 0.52, -0.04);
    const oD = new THREE.Mesh(oGeo, matPrim);
    oD.position.set(0.5, 0.52, -0.04);
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), matSec);
    focinho.scale.set(1.15, 0.85, 0.85);
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), matFoco);
    nariz.position.set(0, -0.1, 0.78);
    cabecaGrupo.add(oE, oD, focinho, nariz);
  } else if (meta.tipo === "polvo") {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const tent = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.36, 6, 10), matPrim);
      tent.position.set(Math.cos(ang) * 0.55, -0.52, Math.sin(ang) * 0.45);
      tent.rotation.z = -Math.cos(ang) * 0.65;
      tent.rotation.x = Math.sin(ang) * 0.45;
      corpoGrupo.add(tent);
    }
    const boca = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 10, 18), matFoco);
    boca.position.set(0, -0.18, 0.62);
    cabecaGrupo.add(boca);
  } else if (meta.tipo === "leao") {
    const jubaGrupo = new THREE.Group();
    const tufoGeo = new THREE.SphereGeometry(0.25, 14, 14);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const tufo = new THREE.Mesh(tufoGeo, matSec);
      tufo.position.set(Math.cos(ang) * 0.66, Math.sin(ang) * 0.64, -0.12);
      jubaGrupo.add(tufo);
    }
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 14), criarMaterial(0xfef3c7, 0.45));
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.12, 3), matFoco);
    nariz.rotation.x = Math.PI;
    nariz.position.set(0, -0.1, 0.78);
    cabecaGrupo.add(jubaGrupo, focinho, nariz);
  } else if (meta.tipo === "sapo") {
    const globoGeo = new THREE.SphereGeometry(0.22, 16, 16);
    const gE = new THREE.Mesh(globoGeo, matPrim);
    gE.position.set(-0.34, 0.44, 0.36);
    const gD = new THREE.Mesh(globoGeo, matPrim);
    gD.position.set(0.34, 0.44, 0.36);
    const sorriso = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 10, 20, Math.PI), matFoco);
    sorriso.rotation.z = Math.PI;
    sorriso.position.set(0, -0.06, 0.58);
    cabecaGrupo.add(gE, gD, sorriso);
  } else if (meta.tipo === "panda") {
    const oGeo = new THREE.SphereGeometry(0.21, 16, 16);
    const oE = new THREE.Mesh(oGeo, matSec);
    oE.position.set(-0.5, 0.52, -0.04);
    const oD = new THREE.Mesh(oGeo, matSec);
    oD.position.set(0.5, 0.52, -0.04);
    const manchaGeo = new THREE.SphereGeometry(0.21, 16, 16);
    const mE = new THREE.Mesh(manchaGeo, matSec);
    mE.scale.set(1.05, 1.2, 0.55);
    mE.position.set(-0.25, 0.06, 0.52);
    const mD = new THREE.Mesh(manchaGeo, matSec);
    mD.scale.set(1.05, 1.2, 0.55);
    mD.position.set(0.25, 0.06, 0.52);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), matSec);
    nariz.position.set(0, -0.14, 0.66);
    cabecaGrupo.add(oE, oD, mE, mD, nariz);
  } else if (meta.tipo === "unicornio") {
    const chifre = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.54, 14), matOuro);
    chifre.position.set(0, 0.72, 0.24);
    chifre.rotation.x = 0.28;
    const crina = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), matSec);
    crina.scale.set(0.7, 1.35, 1.15);
    crina.position.set(0, 0.32, -0.5);
    const oGeo = new THREE.ConeGeometry(0.14, 0.34, 12);
    const oE = new THREE.Mesh(oGeo, matPrim);
    oE.position.set(-0.36, 0.58, -0.05);
    oE.rotation.z = 0.3;
    const oD = new THREE.Mesh(oGeo, matPrim);
    oD.position.set(0.36, 0.58, -0.05);
    oD.rotation.z = -0.3;
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), criarMaterial(0xfce7f3, 0.4));
    focinho.position.set(0, -0.16, 0.56);
    cabecaGrupo.add(chifre, crina, oE, oD, focinho);
  } else if (meta.tipo === "pinguim") {
    const cara = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 20), matSec);
    cara.scale.set(0.95, 0.92, 0.65);
    cara.position.set(0, -0.05, 0.32);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 14), matFoco);
    bico.rotation.x = Math.PI / 2;
    bico.position.set(0, -0.14, 0.72);
    cabecaGrupo.add(cara, bico);
  } else if (meta.tipo === "tigre") {
    const oGeo = new THREE.SphereGeometry(0.2, 16, 16);
    const oE = new THREE.Mesh(oGeo, matPrim);
    oE.position.set(-0.48, 0.52, -0.04);
    const oD = new THREE.Mesh(oGeo, matPrim);
    oD.position.set(0.48, 0.52, -0.04);
    const riscaGeo = new THREE.BoxGeometry(0.08, 0.24, 0.08);
    for (let i = -1; i <= 1; i++) {
      const r = new THREE.Mesh(riscaGeo, matSec);
      r.position.set(i * 0.16, 0.42, 0.52);
      cabecaGrupo.add(r);
    }
    const focinho = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), matFoco);
    focinho.position.set(0, -0.16, 0.58);
    const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), matSec);
    nariz.position.set(0, -0.1, 0.78);
    cabecaGrupo.add(oE, oD, focinho, nariz);
  } else if (meta.tipo === "dino") {
    const cristaGeo = new THREE.ConeGeometry(0.13, 0.26, 10);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(cristaGeo, matFoco);
      c.position.set(0, 0.62 - i * 0.22, -0.18 - i * 0.18);
      c.rotation.x = -0.5 - i * 0.25;
      cabecaGrupo.add(c);
    }
    const focinho = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.32, 0.44), matPrim);
    focinho.position.set(0, -0.15, 0.56);
    cabecaGrupo.add(focinho);
  } else if (meta.tipo === "abelha") {
    const faixa = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.075, 10, 24), matSec);
    faixa.rotation.x = Math.PI / 2;
    faixa.position.y = -0.16;
    corpoGrupo.add(faixa);
    const antGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8);
    const bolaGeo = new THREE.SphereGeometry(0.085, 12, 12);
    for (const lado of [-1, 1]) {
      const ant = new THREE.Mesh(antGeo, matSec);
      ant.position.set(lado * 0.24, 0.74, 0.08);
      ant.rotation.z = -lado * 0.35;
      const bola = new THREE.Mesh(bolaGeo, matSec);
      bola.position.set(lado * 0.32, 0.9, 0.08);
      cabecaGrupo.add(ant, bola);
    }
    const asaGeo = new THREE.SphereGeometry(0.28, 14, 14);
    const matAsa = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2, transparent: true, opacity: 0.75 });
    const asaE = new THREE.Mesh(asaGeo, matAsa);
    asaE.scale.set(1.3, 0.65, 0.25);
    asaE.position.set(-0.56, 0.05, -0.44);
    const asaD = new THREE.Mesh(asaGeo, matAsa);
    asaD.scale.set(1.3, 0.65, 0.25);
    asaD.position.set(0.56, 0.05, -0.44);
    corpoGrupo.add(asaE, asaD);
  } else if (meta.tipo === "coruja") {
    const anelGeo = new THREE.TorusGeometry(0.18, 0.045, 10, 20);
    const aE = new THREE.Mesh(anelGeo, matSec);
    aE.position.set(-0.24, 0.08, 0.56);
    const aD = new THREE.Mesh(anelGeo, matSec);
    aD.position.set(0.24, 0.08, 0.56);
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 12), matFoco);
    bico.rotation.x = Math.PI / 2;
    bico.position.set(0, -0.1, 0.68);
    const penGeo = new THREE.ConeGeometry(0.14, 0.3, 10);
    const pE = new THREE.Mesh(penGeo, matPrim);
    pE.position.set(-0.46, 0.54, 0);
    pE.rotation.z = 0.45;
    const pD = new THREE.Mesh(penGeo, matPrim);
    pD.position.set(0.46, 0.54, 0);
    pD.rotation.z = -0.45;
    cabecaGrupo.add(aE, aD, bico, pE, pD);
  }

  // Acessório escolhido pelo jogador
  if (acessorio === "oculos") {
    const matArm = criarMaterial(0x0f172a, 0.2, 0.5);
    const matLente = criarMaterial(0x1e293b, 0.1, 0.85);
    const lenteGeo = new THREE.BoxGeometry(0.32, 0.2, 0.06);
    const lE = new THREE.Mesh(lenteGeo, matLente);
    lE.position.set(-0.24, olhoY, olhoZ + 0.17);
    const lD = new THREE.Mesh(lenteGeo, matLente);
    lD.position.set(0.24, olhoY, olhoZ + 0.17);
    const ponte = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), matArm);
    ponte.position.set(0, olhoY + 0.02, olhoZ + 0.17);
    cabecaGrupo.add(lE, lD, ponte);
  } else if (acessorio === "coroa") {
    const coroaGrupo = new THREE.Group();
    coroaGrupo.position.set(0, 0.72, 0.02);
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.18, 16), matOuro);
    coroaGrupo.add(aro);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 8), matOuro);
      ponta.position.set(Math.cos(ang) * 0.24, 0.16, Math.sin(ang) * 0.24);
      coroaGrupo.add(ponta);
    }
    cabecaGrupo.add(coroaGrupo);
  } else if (acessorio === "cartola") {
    const matChapeu = criarMaterial(0x1e293b, 0.4, 0.15);
    const cartola = new THREE.Group();
    cartola.position.set(0, 0.68, 0);
    cartola.rotation.z = -0.08;
    const aba = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 22), matChapeu);
    const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.46, 20), matChapeu);
    copa.position.y = 0.24;
    const fita = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.1, 20), matRoupa);
    fita.position.y = 0.09;
    cartola.add(aba, copa, fita);
    cabecaGrupo.add(cartola);
  } else if (acessorio === "laco") {
    const matLaco = criarMaterial(0xff3b5c, 0.32, 0.15);
    const lacoGrupo = new THREE.Group();
    lacoGrupo.position.set(0, 0.22, 0.46);
    const aE = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), matLaco);
    aE.rotation.z = -Math.PI / 2;
    aE.position.x = -0.14;
    const aD = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.28, 12), matLaco);
    aD.rotation.z = Math.PI / 2;
    aD.position.x = 0.14;
    const no = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), matLaco);
    lacoGrupo.add(aE, aD, no);
    corpoGrupo.add(lacoGrupo);
  } else if (acessorio === "auriculares") {
    const matFone = criarMaterial(0x1e293b, 0.3, 0.4);
    const arco = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 10, 24, Math.PI), matFone);
    arco.position.set(0, 0.08, 0);
    const conchaGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.14, 16);
    const cE = new THREE.Mesh(conchaGeo, matRoupa);
    cE.rotation.z = Math.PI / 2;
    cE.position.set(-0.7, 0.05, 0);
    const cD = new THREE.Mesh(conchaGeo, matRoupa);
    cD.rotation.z = Math.PI / 2;
    cD.position.set(0.7, 0.05, 0);
    cabecaGrupo.add(arco, cE, cD);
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
export async function obterRetratoAvatar3D(spec) {
  const norm = normalizarSpecAvatar(spec);
  const chave = chaveSpec(norm);
  if (cacheRetratos.has(chave)) return cacheRetratos.get(chave);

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
// 2. PALCOS 3D ANIMADOS (SELETOR MOBILE + PÓDIO TV — 1 LOOP PARTILHADO)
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

  if (palco.modo === "celebrar") {
    const fase = palco.fase || 0;
    corpoGrupo.position.y = Math.abs(Math.sin(t * 5.2 + fase)) * 0.2 + saltoExtra;
    raiz.rotation.y = Math.sin(t * 2.2 + fase) * 0.38;
    cabecaGrupo.rotation.z = Math.sin(t * 5.2 + fase) * 0.1;
    maoE.position.y = 0.26 + Math.sin(t * 9 + fase) * 0.16;
    maoD.position.y = 0.26 + Math.cos(t * 9 + fase) * 0.16;
  } else {
    if (!palco.arrastando) {
      palco.rotY += dt * 0.55;
    }
    corpoGrupo.position.y = Math.sin(t * 2.6) * 0.045 + saltoExtra;
    raiz.rotation.y = palco.rotY + saltoExtra * 1.4;
    cabecaGrupo.rotation.z = Math.sin(t * 1.7) * 0.05;
    maoE.position.y = -0.1 + Math.sin(t * 3.1) * 0.06 + saltoExtra * 0.9;
    maoD.position.y = -0.1 + Math.cos(t * 3.1) * 0.06 + saltoExtra * 0.9;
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
    return { atualizar() {}, pular() {}, destruir() {} };
  }

  const palco = {
    canvas,
    ctx2d,
    spec: normalizarSpecAvatar(specInicial),
    modo,
    fase,
    t: 0,
    rotY: 0.28,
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

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && palcosAtivos.size && !prefereMovimentoReduzido()) {
    iniciarLoopPalcos();
  }
});
