// ==========================================================================
// MOTOR 3D — PATRÃO À TUGA (Tabuleiro 6×6, Dados 3D, Bonecos a Saltar e Câmaras)
// 1 único WebGLRenderer reutilizado (padrão motor-roda-3d.js)
// ==========================================================================
import { criarBonecoAvatar3D, garantirThreeAvatares } from "./motor-avatares-3d.js";
import { tocarSomPatrao } from "./motor-patrao-sfx.js";

const GRID_SIZE = 11;
const TILE_PITCH = 1.15;
const TILE_W = 1.09;       // Largura ao longo da aresta
const TILE_D = 1.50;       // Altura/profundidade radial (mais alta, estilo Monopoly clássico)
const CORNER_SIZE = 1.50;  // Cantos quadrados alinhados com TILE_D
const SIDE_SPAN = 9 * TILE_PITCH; // 10.35 (centro das 9 casas laterais)
const RING_CENTER = SIDE_SPAN / 2 + CORNER_SIZE / 2; // 5.925 (aresta interior = ±5.175)
const TILE_Y_TOP = 0.28;
const FELT_Y = 0.08;

// Rotação Euler exata para colocar a face [1..6] virada para cima (+Y)
// Ordem BoxGeometry: [+X:3, -X:4, +Y:1, -Y:6, +Z:2, -Z:5]
const ROTACAO_DADO_TOPO = {
  1: [0, 0, 0],
  2: [-Math.PI / 2, 0, 0],
  3: [0, 0, Math.PI / 2],
  4: [0, 0, -Math.PI / 2],
  5: [Math.PI / 2, 0, 0],
  6: [Math.PI, 0, 0]
};

let THREE = null;
let renderer = null;
let scene = null;
let camera = null;
let canvasAtivo = null;
let rafId = 0;
let ultimoFrameMs = 0;
let resizeObserver = null;

let casasListaRef = [];
let gruposCasas = new Map();       // casaId -> { mesh, bordaMat, nivelAtual, edificioGroup, corDono }
let avataresMap = new Map();       // uid -> { specKey, boneco, posAtual, alvoPos, salto, rotY }
let dadosState = {
  meshes: [],
  anim: null, // { t, dur, alvos: [d1, d2], inicios: [...], finais: [...], quiques }
  valores: [1, 1]
};

let camAtual = { px: 0, py: 13.4, pz: 12.6, lx: 0, ly: 0.15, lz: 0.3 };
let camAlvo = { px: 0, py: 13.4, pz: 12.6, lx: 0, ly: 0.15, lz: 0.3 };
let camModo = "overview";
let camVoltarOverviewMs = 0;

let textosFlutuantes3D = [];       // { sprite, mat, tex, t, dur, y0 }
let particulas3D = [];             // { mesh, mat, vx, vy, vz, rx, ry, t, dur }
let carta3DState = null;           // { mesh, mats, texFrente, texVerso, t, dur, tipo }
let monopoliosVistos = new Set();  // "${grupo}|${uid}"
let fxGeo = null;                  // Geometrias partilhadas para moedas/confete/carta

function ehCanto(casa) {
  return (casa.row === 1 || casa.row === GRID_SIZE) && (casa.col === 1 || casa.col === GRID_SIZE);
}

function tileCoords(casa) {
  const meio = (GRID_SIZE + 1) / 2; // 6 para 11×11
  const x = casa.col === 1 ? -RING_CENTER : casa.col === GRID_SIZE ? RING_CENTER : (casa.col - meio) * TILE_PITCH;
  const z = casa.row === 1 ? -RING_CENTER : casa.row === GRID_SIZE ? RING_CENTER : (casa.row - meio) * TILE_PITCH;
  return { x, z };
}

function rotacaoCasaParaCentro(casa) {
  const canto = (casa.row === 1 || casa.row === GRID_SIZE) && (casa.col === 1 || casa.col === GRID_SIZE);
  if (canto) return 0; // Cantos rodam o conteúdo na textura a 45° para o bloco 3D alinhar perfeito
  if (casa.row === GRID_SIZE) return 0;    // Baixo -> faixa em cima (-Z, virada para o centro)
  if (casa.row === 1) return Math.PI;      // Topo -> faixa em baixo (+Z, virada para o centro)
  if (casa.col === 1) return -Math.PI / 2; // Esquerda -> faixa à direita (+X, virada para o centro)
  if (casa.col === GRID_SIZE) return Math.PI / 2; // Direita -> faixa à esquerda (-X, virada para o centro)
  return 0;
}

function anguloTextoCanto(casa) {
  if (casa.row === GRID_SIZE && casa.col === GRID_SIZE) return -Math.PI / 4; // Inferior direito
  if (casa.row === GRID_SIZE && casa.col === 1) return Math.PI / 4;          // Inferior esquerdo
  if (casa.row === 1 && casa.col === 1) return (3 * Math.PI) / 4;            // Superior esquerdo
  if (casa.row === 1 && casa.col === GRID_SIZE) return (-3 * Math.PI) / 4;   // Superior direito
  return 0;
}

function criarTexturaCasa(casa) {
  const eCanto = ["partida", "esquadra", "algarve", "ir_esquadra"].includes(casa.tipo);
  const eProp = casa.tipo === "prop";

  const c = document.createElement("canvas");
  if (eCanto) {
    c.width = 384;
    c.height = 384;
  } else {
    // Proporção exata da casa retangular mais alta (1.09 : 1.50)
    c.width = 320;
    c.height = 440;
  }
  const ctx = c.getContext("2d");

  if (eCanto) {
    ctx.scale(1.5, 1.5);
    // 4 Cantos com fundos únicos e ilustração rodada 45° para o centro
    const estilos = {
      partida: { f1: "#16a34a", f2: "#14532d", borda: "#fde047", sub: "RECEBE +200€", seta: true },
      esquadra: { f1: "#ea580c", f2: "#9a3412", borda: "#f8fafc", sub: "VISITA / PRESO", grades: true },
      algarve: { f1: "#0284c7", f2: "#075985", borda: "#fde047", sub: "POTE GRÁTIS", sol: true },
      ir_esquadra: { f1: "#dc2626", f2: "#7f1d1d", borda: "#fecaca", sub: "CASA 10!", listras: true }
    };
    const st = estilos[casa.tipo];
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 185);
    grad.addColorStop(0, st.f1);
    grad.addColorStop(1, st.f2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    if (st.listras) {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      for (let i = -256; i < 512; i += 44) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 20, 0);
        ctx.lineTo(i - 236, 256);
        ctx.lineTo(i - 256, 256);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    if (st.grades) {
      ctx.save();
      ctx.strokeStyle = "rgba(15,23,42,0.55)";
      ctx.lineWidth = 8;
      for (let gx = 68; gx <= 188; gx += 30) {
        ctx.beginPath();
        ctx.moveTo(gx, 52);
        ctx.lineTo(gx, 204);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (st.sol) {
      ctx.save();
      ctx.fillStyle = "rgba(253,224,71,0.34)";
      ctx.beginPath();
      ctx.arc(128, 128, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = st.borda;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 240, 240);

    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(anguloTextoCanto(casa));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (casa.icone) {
      ctx.font = "66px sans-serif";
      ctx.fillText(casa.icone, 0, -38);
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.strokeText(casa.curto.toUpperCase(), 0, 24, 190);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(casa.curto.toUpperCase(), 0, 24, 190);
    ctx.font = "900 22px system-ui, sans-serif";
    ctx.strokeText(st.sub, 0, 58, 196);
    ctx.fillStyle = st.borda;
    ctx.fillText(st.sub, 0, 58, 196);
    if (st.seta) {
      ctx.fillStyle = "#ef4444";
      ctx.font = "900 32px sans-serif";
      ctx.fillText("⬅", 0, 90);
    }
    ctx.restore();
  } else if (eProp) {
    // Propriedade normal: carta alta e clara de alto contraste estilo Monopoly clássico
    ctx.fillStyle = "#faf8f2";
    ctx.fillRect(0, 0, 320, 440);

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 310, 430);

    // Faixa de cor vibrante virada para o centro (topo da textura)
    ctx.fillStyle = casa.cor || "#64748b";
    ctx.fillRect(10, 10, 300, 106);
    const brilho = ctx.createLinearGradient(0, 10, 0, 116);
    brilho.addColorStop(0, "rgba(255,255,255,0.34)");
    brilho.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = brilho;
    ctx.fillRect(10, 10, 300, 106);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(10, 116, 300, 7);

    // Nome da propriedade bem grande e legível
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 50px system-ui, -apple-system, sans-serif";
    ctx.fillText(casa.curto || casa.nome, 160, 224, 276);

    // Caixa do preço na base exterior com borda dourada fina
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(46, 320, 228, 76);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 3;
    ctx.strokeRect(47, 321, 226, 74);
    ctx.fillStyle = "#fde047";
    ctx.font = "900 46px ui-monospace, monospace";
    ctx.fillText(`${casa.preco}€`, 160, 360);
  } else if (casa.tipo === "carta") {
    // Sorte (laranja + ?) / Cofre (roxo + 🎁)
    const eSorte = (casa.nome || "").toLowerCase().includes("sorte");
    const grad = ctx.createLinearGradient(0, 0, 320, 440);
    grad.addColorStop(0, eSorte ? "#fb923c" : "#8b5cf6");
    grad.addColorStop(1, eSorte ? "#c2410c" : "#4c1d95");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 320, 440);

    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 12;
    ctx.strokeRect(12, 12, 296, 416);
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "rgba(255,255,255,0.72)";
    ctx.strokeRect(28, 28, 264, 384);
    ctx.setLineDash([]);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText(eSorte ? "SORTE" : "COFRE", 160, 96, 250);
    ctx.fillStyle = "#fde047";
    ctx.font = eSorte ? "900 184px system-ui, sans-serif" : "136px sans-serif";
    ctx.fillText(eSorte ? "?" : "🎁", 160, 260);
  } else if (casa.tipo === "transp") {
    // Transportes (Metro / CP / Água / Luz): fundo claro prateado de alto contraste + cabeçalho azul vivo
    ctx.fillStyle = "#e8eef5";
    ctx.fillRect(0, 0, 320, 440);

    const hdr = ctx.createLinearGradient(0, 0, 0, 102);
    hdr.addColorStop(0, "#0284c7");
    hdr.addColorStop(1, "#0369a1");
    ctx.fillStyle = hdr;
    ctx.fillRect(10, 10, 300, 90);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(10, 100, 300, 6);

    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 310, 430);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 32px system-ui, sans-serif";
    ctx.fillText("TRANSPORTE", 160, 56, 270);
    ctx.font = "96px sans-serif";
    ctx.fillText(casa.icone || "🚆", 160, 186);
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 44px system-ui, sans-serif";
    ctx.fillText(casa.curto, 160, 278, 276);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(46, 324, 228, 72);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.strokeRect(47, 325, 226, 70);
    ctx.fillStyle = "#fde047";
    ctx.font = "900 42px ui-monospace, monospace";
    ctx.fillText(`${casa.preco}€`, 160, 362);
  } else {
    // Impostos (IRS / LUXO): fundo claro rosado + cabeçalho vermelho vivo e faixa de alerta
    ctx.fillStyle = "#fef2f2";
    ctx.fillRect(0, 0, 320, 440);

    ctx.fillStyle = "#dc2626";
    ctx.fillRect(10, 40, 300, 66);

    ctx.fillStyle = "#facc15";
    ctx.fillRect(10, 10, 300, 30);
    ctx.fillStyle = "#0f172a";
    for (let x = -20; x < 340; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x + 24, 10);
      ctx.lineTo(x + 8, 40);
      ctx.lineTo(x - 16, 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(10, 106, 300, 6);

    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 310, 430);

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 30px system-ui, sans-serif";
    ctx.fillText("IMPOSTO", 160, 74, 260);
    ctx.font = "90px sans-serif";
    ctx.fillText(casa.icone || "💸", 160, 186);
    ctx.fillStyle = "#7f1d1d";
    ctx.font = "900 48px system-ui, sans-serif";
    ctx.fillText(casa.curto.toUpperCase(), 160, 278, 276);

    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(42, 324, 236, 72);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 3;
    ctx.strokeRect(43, 325, 234, 70);
    ctx.fillStyle = "#fde047";
    ctx.font = "900 44px ui-monospace, monospace";
    ctx.fillText(`-${casa.valor}€`, 160, 362);
  }

  const tex = new THREE.CanvasTexture(c);
  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 1;
  const eTV = typeof navigator !== "undefined" && navigator.userAgent.includes("SeraoTV-APK");
  tex.anisotropy = Math.min(eTV ? 2 : 4, maxAniso);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarTexturaFaceDado(valor) {
  const c = document.createElement("canvas");
  c.width = 192;
  c.height = 192;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, 192, 192);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 176, 176);

  const coords = {
    1: [[96, 96]],
    2: [[52, 52], [140, 140]],
    3: [[52, 52], [96, 96], [140, 140]],
    4: [[52, 52], [140, 52], [52, 140], [140, 140]],
    5: [[52, 52], [140, 52], [96, 96], [52, 140], [140, 140]],
    6: [[52, 48], [140, 48], [52, 96], [140, 96], [52, 144], [140, 144]]
  };

  ctx.fillStyle = valor === 1 ? "#dc2626" : "#0f172a";
  for (const [px, py] of coords[valor] || coords[1]) {
    ctx.beginPath();
    ctx.arc(px, py, 19, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarTexturaMadeira() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#3a2314";
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const varCor = Math.sin(y * 0.08) * 10 + Math.cos(y * 0.23) * 6;
    const r = Math.max(25, Math.min(85, Math.round(58 + varCor)));
    const g = Math.max(15, Math.min(55, Math.round(35 + varCor * 0.6)));
    const b = Math.max(10, Math.min(35, Math.round(20 + varCor * 0.35)));
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, 512, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarTexturaCartaPilha(tipo) {
  const c = document.createElement("canvas");
  c.width = 320;
  c.height = 240;
  const ctx = c.getContext("2d");
  const eSorte = tipo === "sorte";
  const grad = ctx.createLinearGradient(0, 0, 320, 240);
  grad.addColorStop(0, eSorte ? "#fb923c" : "#8b5cf6");
  grad.addColorStop(1, eSorte ? "#c2410c" : "#4c1d95");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 320, 240);

  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 9;
  ctx.strokeRect(10, 10, 300, 220);
  ctx.setLineDash([12, 8]);
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.strokeRect(22, 22, 276, 196);
  ctx.setLineDash([]);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = eSorte ? "900 104px system-ui, sans-serif" : "86px sans-serif";
  ctx.fillText(eSorte ? "?" : "🎁", 160, 96);
  ctx.fillStyle = "#fef08a";
  ctx.font = "900 40px system-ui, sans-serif";
  ctx.fillText(eSorte ? "SORTE" : "COFRE", 160, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarTexturaFeltroCentro() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext("2d");
  ctx.scale(2, 2);

  // Feltro esmeralda-azul suave (dá destaque às cartas brancas e coloridas da borda)
  const grad = ctx.createRadialGradient(256, 256, 28, 256, 256, 370);
  grad.addColorStop(0, "#1c7a92");
  grad.addColorStop(0.55, "#114960");
  grad.addColorStop(1, "#092334");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Micro-textura discreta de feltro para aspeto físico
  ctx.fillStyle = "rgba(255,255,255,0.025)";
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 512;
    const py = (i * 197 + 31) % 512;
    ctx.fillRect(px, py, 2, 2);
  }

  // Moldura dupla dourada elegante
  ctx.strokeStyle = "rgba(250, 204, 21, 0.58)";
  ctx.lineWidth = 5;
  ctx.strokeRect(16, 16, 480, 480);
  ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, 460, 460);

  // Pequena rosa dos ventos/ornamento subtil no centro atrás da faixa
  ctx.save();
  ctx.translate(256, 256);
  ctx.strokeStyle = "rgba(250, 204, 21, 0.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 155, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Espaço marcado no feltro onde pousam as pilhas 3D de COFRE (cima) e SORTE (baixo)
  const desenharSlotBaralho = (x, y, ang, rotulo) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.42)";
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-62, -48, 124, 96);
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(254, 240, 138, 0.35)";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(rotulo, 0, 0);
    ctx.restore();
  };

  desenharSlotBaralho(184, 150, -0.68, "COFRE");
  desenharSlotBaralho(278, 377, -0.68, "SORTE");

  // Faixa diagonal vermelha/dourada estilo Monopoly clássico
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-0.68);
  ctx.fillStyle = "rgba(0,0,0,0.42)";
  ctx.fillRect(-176, -34, 356, 76);
  const bgLogo = ctx.createLinearGradient(-178, -38, 178, 38);
  bgLogo.addColorStop(0, "#e11d48");
  bgLogo.addColorStop(0.5, "#dc2626");
  bgLogo.addColorStop(1, "#991b1b");
  ctx.fillStyle = bgLogo;
  ctx.fillRect(-178, -38, 356, 76);
  ctx.strokeStyle = "#fde047";
  ctx.lineWidth = 4.5;
  ctx.strokeRect(-174, -34, 348, 68);
  ctx.strokeStyle = "#f8fafc";
  ctx.lineWidth = 2;
  ctx.strokeRect(-168, -28, 336, 56);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.font = "900 36px system-ui, sans-serif";
  ctx.fillText("PATRÃO À TUGA", 2, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("PATRÃO À TUGA", 0, 1);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let recursosEdificio = null;
const cacheMatDono = new Map();

function obterRecursosEdificio() {
  if (!recursosEdificio) {
    recursosEdificio = {
      matBranco: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85, metalness: 0.0 }),
      matJanela: new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.25,
        roughness: 0.65
      }),
      matOuro: new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.62, metalness: 0.18 }),
      placaGeo: new THREE.BoxGeometry(0.66, 0.06, 0.56),
      corpo0Geo: new THREE.BoxGeometry(0.46, 0.3, 0.38),
      telhado0Geo: new THREE.ConeGeometry(0.38, 0.26, 4),
      porta0Geo: new THREE.BoxGeometry(0.1, 0.16, 0.04),
      corpo1Geo: new THREE.BoxGeometry(0.56, 0.42, 0.46),
      telhado1Geo: new THREE.ConeGeometry(0.46, 0.3, 4),
      jan1Geo: new THREE.BoxGeometry(0.24, 0.14, 0.04),
      corpo2Geo: new THREE.BoxGeometry(0.68, 0.62, 0.5),
      toldo2Geo: new THREE.BoxGeometry(0.74, 0.11, 0.58),
      faixa2Geo: new THREE.BoxGeometry(0.7, 0.08, 0.52),
      jan2Geo: new THREE.BoxGeometry(0.16, 0.15, 0.04),
      torre3Geo: new THREE.BoxGeometry(0.64, 1.08, 0.5),
      coroa3Geo: new THREE.BoxGeometry(0.7, 0.13, 0.56),
      farol3Geo: new THREE.ConeGeometry(0.18, 0.3, 4),
      jan3Geo: new THREE.BoxGeometry(0.14, 0.13, 0.04)
    };
  }
  return recursosEdificio;
}

function obterMatDono(corHex) {
  const chave = corHex || "#facc15";
  if (!cacheMatDono.has(chave)) {
    cacheMatDono.set(chave, new THREE.MeshStandardMaterial({
      color: new THREE.Color(chave),
      roughness: 0.84,
      metalness: 0.0
    }));
  }
  return cacheMatDono.get(chave);
}

function descartarGrupo3D(grupo) {
  if (!grupo) return;
  grupo.traverse((obj) => {
    obj.geometry?.dispose?.();
    if (Array.isArray(obj.material)) {
      obj.material.forEach((m) => {
        m?.map?.dispose?.();
        m?.dispose?.();
      });
    } else if (obj.material) {
      obj.material.map?.dispose?.();
      obj.material.dispose?.();
    }
  });
}

function criarEdificio3D(nivel, corJogadorHex = "#facc15") {
  const g = new THREE.Group();
  const r = obterRecursosEdificio();
  const matCor = obterMatDono(corJogadorHex);

  const basePlaca = new THREE.Mesh(r.placaGeo, r.matBranco);
  basePlaca.position.y = 0.03;
  basePlaca.receiveShadow = true;
  g.add(basePlaca);

  if (nivel <= 0) {
    const corpo = new THREE.Mesh(r.corpo0Geo, r.matBranco);
    corpo.position.y = 0.21;
    corpo.castShadow = true;
    const telhado = new THREE.Mesh(r.telhado0Geo, matCor);
    telhado.position.y = 0.49;
    telhado.rotation.y = Math.PI / 4;
    telhado.castShadow = true;
    const porta = new THREE.Mesh(r.porta0Geo, matCor);
    porta.position.set(0, 0.14, 0.19);
    g.add(corpo, telhado, porta);
  } else if (nivel === 1) {
    const corpo = new THREE.Mesh(r.corpo1Geo, matCor);
    corpo.position.y = 0.27;
    corpo.castShadow = true;
    const telhado = new THREE.Mesh(r.telhado1Geo, r.matBranco);
    telhado.position.y = 0.62;
    telhado.rotation.y = Math.PI / 4;
    telhado.castShadow = true;
    const jan = new THREE.Mesh(r.jan1Geo, r.matJanela);
    jan.position.set(0, 0.3, 0.23);
    g.add(corpo, telhado, jan);
  } else if (nivel === 2) {
    const corpo = new THREE.Mesh(r.corpo2Geo, matCor);
    corpo.position.y = 0.37;
    corpo.castShadow = true;
    const toldo = new THREE.Mesh(r.toldo2Geo, r.matBranco);
    toldo.position.y = 0.34;
    const faixa = new THREE.Mesh(r.faixa2Geo, r.matOuro);
    faixa.position.y = 0.69;
    const janE = new THREE.Mesh(r.jan2Geo, r.matJanela);
    janE.position.set(-0.16, 0.52, 0.25);
    const janD = janE.clone();
    janD.position.x = 0.16;
    g.add(corpo, toldo, faixa, janE, janD);
  } else {
    const torre = new THREE.Mesh(r.torre3Geo, matCor);
    torre.position.y = 0.6;
    torre.castShadow = true;
    const coroa = new THREE.Mesh(r.coroa3Geo, r.matOuro);
    coroa.position.y = 1.16;
    const farol = new THREE.Mesh(r.farol3Geo, r.matJanela);
    farol.position.y = 1.37;
    farol.rotation.y = Math.PI / 4;
    for (let fy = 0.36; fy <= 0.92; fy += 0.26) {
      const wE = new THREE.Mesh(r.jan3Geo, r.matJanela);
      wE.position.set(-0.15, fy, 0.25);
      const wD = wE.clone();
      wD.position.x = 0.15;
      g.add(wE, wD);
    }
    g.add(torre, coroa, farol);
  }
  return g;
}

function criarDado3D() {
  const ordemFaces = [3, 4, 1, 6, 2, 5];
  const mats = ordemFaces.map((v) => new THREE.MeshStandardMaterial({
    map: criarTexturaFaceDado(v),
    roughness: 0.45,
    metalness: 0.0
  }));
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.04, 1.04), mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function posOffsetEdificio(casa) {
  const { x, z } = tileCoords(casa);
  // Encosta o edifício para a borda interior/faixa de cor para deixar espaço aos peões
  let ox = 0;
  let oz = 0;
  if (casa.row === GRID_SIZE) oz = -0.48;
  else if (casa.row === 1) oz = 0.48;
  if (casa.col === GRID_SIZE) ox = -0.48;
  else if (casa.col === 1) ox = 0.48;
  return { x: x + ox, z: z + oz };
}

function posAvatarNaCasa(casa, idxSlot, totalNaCasa) {
  const { x, z } = tileCoords(casa);
  if (totalNaCasa <= 1) return { x, z };
  const ang = (idxSlot / totalNaCasa) * Math.PI * 2;
  const raio = totalNaCasa === 2 ? 0.22 : 0.28;
  return {
    x: x + Math.cos(ang) * raio,
    z: z + Math.sin(ang) * raio
  };
}

function ajustarTamanho() {
  if (!renderer || !camera || !canvasAtivo) return;
  const rect = canvasAtivo.parentElement?.getBoundingClientRect();
  const w = Math.max(320, Math.round(rect?.width || canvasAtivo.clientWidth || 800));
  const h = Math.max(240, Math.round(rect?.height || canvasAtivo.clientHeight || 520));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function definirCamOverview() {
  camModo = "overview";
  camAlvo = { px: 0, py: 13.4, pz: 12.6, lx: 0, ly: 0.15, lz: 0.3 };
}

function definirCamDados() {
  camModo = "dice";
  camAlvo = { px: 1.9, py: 7.0, pz: 7.2, lx: 2.35, ly: 0.5, lz: 1.9 };
  camVoltarOverviewMs = performance.now() + 2600;
}

function definirCamFocoCasa(casa) {
  if (!casa) return;
  const { x, z } = tileCoords(casa);
  camModo = "focus";
  camAlvo = {
    px: x * 0.62,
    py: 6.1,
    pz: z * 0.62 + 5.6,
    lx: x,
    ly: 0.55,
    lz: z
  };
  camVoltarOverviewMs = performance.now() + 2400;
}

function obterFxGeo() {
  if (!fxGeo && THREE) {
    fxGeo = {
      moeda: new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12),
      confete: new THREE.BoxGeometry(0.14, 0.025, 0.1),
      carta: new THREE.BoxGeometry(3.8, 2.35, 0.06),
      matMoeda: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.65 }),
      matCartaLado: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85, metalness: 0.0 })
    };
  }
  return fxGeo;
}

function quebrarLinhasCanvas(ctx, texto, maxLargura) {
  const palavras = String(texto || "").split(/\s+/);
  const linhas = [];
  let atual = "";
  for (const p of palavras) {
    const teste = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(teste).width > maxLargura && atual) {
      linhas.push(atual);
      atual = p;
    } else {
      atual = teste;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.slice(0, 4);
}

function criarTexturaCarta3D(tipo, titulo, desc, ehVerso = false) {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 316;
  const ctx = cv.getContext("2d");
  const eSorte = tipo === "sorte";

  if (ehVerso) {
    ctx.fillStyle = eSorte ? "#0f766e" : "#991b1b";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, cv.width - 36, cv.height - 36);
    ctx.fillStyle = "#fef9c3";
    ctx.font = "900 54px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(eSorte ? "SORTE ?" : "AZAR ⚡", cv.width / 2, cv.height / 2);
  } else {
    ctx.fillStyle = eSorte ? "#ecfdf5" : "#fef2f2";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = eSorte ? "#059669" : "#dc2626";
    ctx.fillRect(0, 0, cv.width, 66);
    ctx.strokeStyle = eSorte ? "#047857" : "#991b1b";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, cv.width - 10, cv.height - 10);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 32px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(eSorte ? "✨ SORTE" : "😬 AZAR", cv.width / 2, 34);

    ctx.fillStyle = "#0f172a";
    ctx.font = "900 30px sans-serif";
    const titLinhas = quebrarLinhasCanvas(ctx, titulo, 450).slice(0, 2);
    titLinhas.forEach((ln, i) => ctx.fillText(ln, cv.width / 2, 118 + i * 36));

    ctx.fillStyle = "#334155";
    ctx.font = "600 22px sans-serif";
    const descLinhas = quebrarLinhasCanvas(ctx, desc, 440).slice(0, 3);
    const yBase = titLinhas.length > 1 ? 204 : 186;
    descLinhas.forEach((ln, i) => ctx.fillText(ln, cv.width / 2, yBase + i * 28));
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function mostrarTextoFlutuante3D(casaId, texto, corHex = "#facc15") {
  if (!scene || !THREE) return;
  const cv = document.createElement("canvas");
  cv.width = 384;
  cv.height = 112;
  const ctx = cv.getContext("2d");

  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.font = "900 58px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 14;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.92)";
  ctx.strokeText(String(texto), cv.width / 2, cv.height / 2);
  ctx.fillStyle = corHex;
  ctx.fillText(String(texto), cv.width / 2, cv.height / 2);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);

  const casa = casaId >= 0 ? casasListaRef[casaId] : null;
  const base = casa ? tileCoords(casa) : { x: 0, z: 0 };
  const y0 = casa ? 1.55 : 2.3;
  sprite.position.set(base.x, y0, base.z);
  sprite.scale.set(2.9, 0.85, 1);
  sprite.renderOrder = 20;
  scene.add(sprite);

  textosFlutuantes3D.push({ sprite, mat, tex, t: 0, dur: 1.85, y0 });
}

export function dispararParticulas3D(casaId, tipo = "confete") {
  if (!scene || !THREE) return;
  const geos = obterFxGeo();
  if (!geos) return;
  const casa = casaId >= 0 ? casasListaRef[casaId] : null;
  const base = casa ? tileCoords(casa) : { x: 0, z: 0 };
  const coresConfete = [0xfacc15, 0xff4d6d, 0x38bdf8, 0x34d399, 0xa855f7, 0xf97316];
  const qtd = tipo === "moedas" ? 18 : 26;

  for (let i = 0; i < qtd; i++) {
    const eMoeda = tipo === "moedas";
    const geo = eMoeda ? geos.moeda : geos.confete;
    const mat = eMoeda
      ? geos.matMoeda
      : new THREE.MeshBasicMaterial({
          color: coresConfete[i % coresConfete.length],
          transparent: true,
          opacity: 1
        });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(
      base.x + (Math.random() - 0.5) * 0.9,
      TILE_Y_TOP + 0.9 + Math.random() * 0.6,
      base.z + (Math.random() - 0.5) * 0.9
    );
    const ang = Math.random() * Math.PI * 2;
    const spd = 1.1 + Math.random() * 2.4;
    scene.add(mesh);
    particulas3D.push({
      mesh,
      mat,
      descartavel: !eMoeda,
      vx: Math.cos(ang) * spd,
      vy: 3.4 + Math.random() * 3.1,
      vz: Math.sin(ang) * spd,
      rx: (Math.random() - 0.5) * 12,
      ry: (Math.random() - 0.5) * 12,
      t: 0,
      dur: 1.45 + Math.random() * 0.4
    });
  }
}

export function mostrarCarta3D({ tipo = "sorte", titulo = "", desc = "" } = {}) {
  if (!scene || !THREE) return;
  limparCarta3D();
  const geos = obterFxGeo();
  if (!geos) return;

  const texFrente = criarTexturaCarta3D(tipo, titulo, desc, false);
  const texVerso = criarTexturaCarta3D(tipo, titulo, desc, true);
  const matFrente = new THREE.MeshBasicMaterial({ map: texFrente, transparent: true, opacity: 1 });
  const matVerso = new THREE.MeshBasicMaterial({ map: texVerso, transparent: true, opacity: 1 });
  const lado = geos.matCartaLado;
  const mats = [lado, lado, lado, lado, matFrente, matVerso];

  const mesh = new THREE.Mesh(geos.carta, mats);
  mesh.position.set(tipo === "sorte" ? -1.8 : 1.8, 0.4, 1.4);
  mesh.rotation.set(-Math.PI / 2, Math.PI, 0);
  mesh.scale.setScalar(0.35);
  mesh.renderOrder = 15;
  scene.add(mesh);

  carta3DState = { mesh, matFrente, matVerso, texFrente, texVerso, t: 0, dur: 3.6, tipo };
  tocarSomPatrao("carta");
}

function limparCarta3D() {
  if (!carta3DState) return;
  scene?.remove(carta3DState.mesh);
  carta3DState.matFrente?.dispose?.();
  carta3DState.matVerso?.dispose?.();
  carta3DState.texFrente?.dispose?.();
  carta3DState.texVerso?.dispose?.();
  carta3DState = null;
}

function limparFx3D() {
  for (const tf of textosFlutuantes3D) {
    scene?.remove(tf.sprite);
    tf.mat?.dispose?.();
    tf.tex?.dispose?.();
  }
  textosFlutuantes3D = [];
  for (const pt of particulas3D) {
    scene?.remove(pt.mesh);
    if (pt.descartavel) pt.mat?.dispose?.();
  }
  particulas3D = [];
  limparCarta3D();
}

function atualizarFx3D(dt) {
  // Textos flutuantes (+200 €, -120 €, HOTEL!, MONOPÓLIO!)
  for (let i = textosFlutuantes3D.length - 1; i >= 0; i--) {
    const tf = textosFlutuantes3D[i];
    tf.t += dt;
    const p = Math.min(1, tf.t / tf.dur);
    const ease = 1 - Math.pow(1 - p, 2.5);
    tf.sprite.position.y = tf.y0 + ease * 2.15;
    tf.mat.opacity = p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
    if (p >= 1) {
      scene?.remove(tf.sprite);
      tf.mat.dispose();
      tf.tex.dispose();
      textosFlutuantes3D.splice(i, 1);
    }
  }

  // Partículas (moedas e confete)
  for (let i = particulas3D.length - 1; i >= 0; i--) {
    const pt = particulas3D[i];
    pt.t += dt;
    const p = Math.min(1, pt.t / pt.dur);
    pt.vy -= 9.5 * dt;
    pt.mesh.position.x += pt.vx * dt;
    pt.mesh.position.y = Math.max(TILE_Y_TOP + 0.04, pt.mesh.position.y + pt.vy * dt);
    pt.mesh.position.z += pt.vz * dt;
    pt.mesh.rotation.x += pt.rx * dt;
    pt.mesh.rotation.y += pt.ry * dt;
    if (pt.descartavel) {
      pt.mat.opacity = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
    }
    if (p >= 1) {
      scene?.remove(pt.mesh);
      if (pt.descartavel) pt.mat.dispose();
      particulas3D.splice(i, 1);
    }
  }

  // Carta 3D de Sorte / Azar a voar e virar no centro
  if (carta3DState) {
    const c = carta3DState;
    c.t += dt;
    const p = c.t / c.dur;
    if (p < 0.24) {
      const q = p / 0.24;
      const ease = 1 - Math.pow(1 - q, 3);
      const sx = c.tipo === "sorte" ? -1.8 : 1.8;
      c.mesh.position.set(sx * (1 - ease), 0.4 + ease * 4.4, 1.4 + ease * 2.2);
      c.mesh.rotation.x = -Math.PI / 2 + ease * (Math.PI / 2 - 0.55);
      c.mesh.rotation.y = Math.PI * (1 - ease);
      c.mesh.scale.setScalar(0.35 + ease * 0.85);
    } else if (p < 0.82) {
      const flutua = Math.sin((c.t - 0.24 * c.dur) * 3.2) * 0.08;
      c.mesh.position.set(0, 4.8 + flutua, 3.6);
      c.mesh.rotation.set(-0.55, 0, 0);
      c.mesh.scale.setScalar(1.2);
    } else if (p < 1) {
      const q = (p - 0.82) / 0.18;
      c.mesh.position.y = 4.8 + q * 0.9;
      c.mesh.scale.setScalar(1.2 * (1 - q * 0.2));
      const op = Math.max(0, 1 - q);
      c.matFrente.opacity = op;
      c.matVerso.opacity = op;
    } else {
      limparCarta3D();
    }
  }
}

function iniciarLoop() {
  if (rafId || !renderer || !scene || !camera) return;
  ultimoFrameMs = performance.now();

  const tick = (agora) => {
    if (!renderer || !scene || !camera || !canvasAtivo?.isConnected) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (agora - ultimoFrameMs) / 1000));
    ultimoFrameMs = agora;

    if (!document.hidden) {
      // Volta suavemente para a visão geral depois de close-ups
      if (camModo !== "overview" && camVoltarOverviewMs > 0 && agora > camVoltarOverviewMs) {
        definirCamOverview();
        camVoltarOverviewMs = 0;
      }

      // 1. Animação dos dados 3D a cair e quicar
      if (dadosState.anim) {
        const a = dadosState.anim;
        a.t += dt;
        const p = Math.min(1, a.t / a.dur);

        for (let i = 0; i < 2; i++) {
          const m = dadosState.meshes[i];
          if (!m) continue;
          const ini = a.inicios[i];
          const fin = a.finais[i];
          const rotFim = ROTACAO_DADO_TOPO[a.alvos[i]] || ROTACAO_DADO_TOPO[1];

          const easeOut = 1 - Math.pow(1 - p, 2.4);
          m.position.x = ini.x + (fin.x - ini.x) * easeOut;
          m.position.z = ini.z + (fin.z - ini.z) * easeOut;

          // Queda com 2 quiques realistas no feltro central
          const yRepouso = FELT_Y + 0.52;
          if (p < 0.52) {
            const q = p / 0.52;
            m.position.y = ini.y + (yRepouso - ini.y) * (q * q);
          } else if (p < 0.78) {
            const q = (p - 0.52) / 0.26;
            m.position.y = yRepouso + Math.sin(q * Math.PI) * 1.15;
          } else {
            const q = (p - 0.78) / 0.22;
            m.position.y = yRepouso + Math.sin(q * Math.PI) * 0.38;
          }

          if (p < 1) {
            const spinRest = Math.pow(1 - p, 2);
            m.rotation.x = rotFim[0] + spinRest * (i === 0 ? 10 : 12);
            m.rotation.y = rotFim[1] + spinRest * (i === 0 ? 8 : -9);
            m.rotation.z = rotFim[2] + spinRest * (i === 0 ? -7 : 8);
          } else {
            m.rotation.set(rotFim[0], rotFim[1], rotFim[2]);
            m.position.y = yRepouso;
          }
        }

        if (p >= 1) {
          dadosState.anim = null;
        }
      }

      // 2. Animação dos bonecos 3D a saltar de casa em casa
      for (const av of avataresMap.values()) {
        const raiz = av.boneco.raiz;
        if (av.salto) {
          const s = av.salto;
          if (s.atraso > 0) {
            s.atraso = Math.max(0, s.atraso - dt);
            raiz.position.y = TILE_Y_TOP + 0.04;
            continue;
          }
          s.t += dt;
          const stepDur = 0.24;
          const p = Math.min(1, s.t / stepDur);
          const de = s.passos[s.idx];
          const para = s.passos[s.idx + 1];

          raiz.position.x = de.x + (para.x - de.x) * p;
          raiz.position.z = de.z + (para.z - de.z) * p;
          raiz.position.y = TILE_Y_TOP + 0.04 + Math.sin(p * Math.PI) * 1.12;

          // Direção do salto
          const dx = para.x - de.x;
          const dz = para.z - de.z;
          if (Math.hypot(dx, dz) > 0.01) {
            raiz.rotation.y = Math.atan2(dx, dz);
          }

          // Squash & stretch subtil
          const stretch = 1 + Math.sin(p * Math.PI) * 0.14;
          av.boneco.corpoGrupo.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

          // Follow cam enquanto salta
          camAlvo = {
            px: raiz.position.x * 0.45 + 2.8,
            py: 6.8,
            pz: raiz.position.z * 0.45 + 6.4,
            lx: raiz.position.x,
            ly: 0.7,
            lz: raiz.position.z
          };
          camModo = "follow";
          camVoltarOverviewMs = agora + 1600;

          if (p >= 1) {
            s.idx += 1;
            s.t = 0;
            if (typeof s.aoPasso === "function") s.aoPasso();
            if (s.idx >= s.passos.length - 1) {
              av.boneco.corpoGrupo.scale.set(1, 1, 1);
              raiz.position.y = TILE_Y_TOP + 0.04;
              av.salto = null;
            }
          }
        } else {
          // Pequena respiração suave parada na casa
          raiz.position.x += (av.alvoPos.x - raiz.position.x) * Math.min(1, dt * 8);
          raiz.position.z += (av.alvoPos.z - raiz.position.z) * Math.min(1, dt * 8);
          raiz.position.y = TILE_Y_TOP + 0.04 + (av.isVez ? Math.abs(Math.sin(agora * 0.005)) * 0.16 : 0);
        }
      }

      // 3. Interpolação suave da câmara dinâmica
      const kCam = Math.min(1, dt * 4.2);
      camAtual.px += (camAlvo.px - camAtual.px) * kCam;
      camAtual.py += (camAlvo.py - camAtual.py) * kCam;
      camAtual.pz += (camAlvo.pz - camAtual.pz) * kCam;
      camAtual.lx += (camAlvo.lx - camAtual.lx) * kCam;
      camAtual.ly += (camAlvo.ly - camAtual.ly) * kCam;
      camAtual.lz += (camAlvo.lz - camAtual.lz) * kCam;
      camera.position.set(camAtual.px, camAtual.py, camAtual.pz);
      camera.lookAt(camAtual.lx, camAtual.ly, camAtual.lz);

      // 4. Pulso suave nas molduras de grupos com monopólio completo
      const pulsoMono = 0.72 + Math.sin(agora * 0.0055) * 0.28;
      for (const info of gruposCasas.values()) {
        if (info.eMonopolio && info.bordaGrupo.visible) {
          info.bordaMat.opacity = pulsoMono;
          info.bordaGrupo.scale.y = 1 + Math.sin(agora * 0.0055) * 0.45;
        } else if (info.bordaGrupo.scale.y !== 1) {
          info.bordaGrupo.scale.y = 1;
        }
      }

      // 5. Atualizar partículas, textos flutuantes e carta 3D
      atualizarFx3D(dt);

      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);
}

export async function montarPatrao3D(canvas, casas) {
  if (!canvas || !casas?.length) return false;
  if (!THREE) {
    THREE = await garantirThreeAvatares();
    if (!THREE) return false;
  }

  casasListaRef = casas;

  if (!renderer || canvasAtivo !== canvas) {
    destruirPatrao3D();
    canvasAtivo = canvas;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
      const eTV = typeof navigator !== "undefined" && navigator.userAgent.includes("SeraoTV-APK");
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, eTV ? 1.25 : 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.98;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch {
      return false;
    }

    const eTV = typeof navigator !== "undefined" && navigator.userAgent.includes("SeraoTV-APK");
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1.4, 0.1, 80);

    // Iluminação difusa de sala (efeito de papel/cartão mate sem reflexos de plástico)
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.92));
    scene.add(new THREE.AmbientLight(0xffffff, 0.52));
    const key = new THREE.DirectionalLight(0xfff8ed, 1.02);
    key.position.set(8, 17, 11);
    key.castShadow = true;
    const shadowSize = eTV ? 512 : 1024;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 38;
    const d = 10.5;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xe2e8f0, 0.22);
    rim.position.set(-10, 9, -8);
    scene.add(rim);

    // Base do tabuleiro em madeira nogueira com friso dourado acetinado
    const texMadeira = criarTexturaMadeira();
    const mesa = new THREE.Mesh(
      new THREE.BoxGeometry(14.18, 0.68, 14.18),
      new THREE.MeshStandardMaterial({ map: texMadeira, roughness: 0.78, metalness: 0.05 })
    );
    mesa.position.y = -0.32;
    mesa.receiveShadow = true;
    scene.add(mesa);

    const aroOuro = new THREE.Mesh(
      new THREE.BoxGeometry(13.68, 0.14, 13.68),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.45, metalness: 0.48 })
    );
    // Topo em +0.05 (< FELT_Y = 0.08) para não tapar o feltro central, faixa e baralhos
    aroOuro.position.y = -0.02;
    scene.add(aroOuro);

    // Feltro/papel central esmeralda mate (interior 9×9) onde os dados caem e quicam
    const feltro = new THREE.Mesh(
      new THREE.PlaneGeometry(SIDE_SPAN, SIDE_SPAN),
      new THREE.MeshStandardMaterial({ map: criarTexturaFeltroCentro(), roughness: 0.94, metalness: 0.0 })
    );
    feltro.rotation.x = -Math.PI / 2;
    feltro.position.y = FELT_Y;
    feltro.receiveShadow = true;
    scene.add(feltro);

    // Pilhas 3D de cartas (COFRE em cima, SORTE em baixo), paralelas ao banner diagonal
    const criarPilha3D = (tipo, px, pz) => {
      const matLadoPilha = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88, metalness: 0.0 });
      const matTopoPilha = new THREE.MeshStandardMaterial({
        map: criarTexturaCartaPilha(tipo),
        roughness: 0.72,
        metalness: 0.04
      });
      const matsPilha = [matLadoPilha, matLadoPilha, matTopoPilha, matLadoPilha, matLadoPilha, matLadoPilha];
      const pilha = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.28, 1.66), matsPilha);
      pilha.position.set(px, FELT_Y + 0.14, pz);
      pilha.rotation.y = 0.68;
      pilha.castShadow = true;
      pilha.receiveShadow = true;
      scene.add(pilha);
    };
    criarPilha3D("cofre", -1.45, -2.15);
    criarPilha3D("sorte", 0.45, 2.45);

    // Pinos dourados discretos acetinados via 1 único InstancedMesh
    const studCoords = [];
    for (let s = -4.9; s <= 4.91; s += 1.96) {
      studCoords.push([s, -5.12], [s, 5.12], [-5.12, s], [5.12, s]);
    }
    const studGeo = new THREE.SphereGeometry(0.07, 10, 10);
    const studMat = new THREE.MeshStandardMaterial({ color: 0xd9b94e, emissive: 0x926815, emissiveIntensity: 0.08, roughness: 0.62, metalness: 0.2 });
    const studsInst = new THREE.InstancedMesh(studGeo, studMat, studCoords.length);
    const dummy = new THREE.Object3D();
    studCoords.forEach(([sx, sz], i) => {
      dummy.position.set(sx, FELT_Y + 0.055, sz);
      dummy.updateMatrix();
      studsInst.setMatrixAt(i, dummy.matrix);
    });
    studsInst.instanceMatrix.needsUpdate = true;
    scene.add(studsInst);

    // 40 Casas 3D em relevo: laterais retangulares mais altas (TILE_W×TILE_D) e cantos quadrados
    gruposCasas.clear();
    const tBorda = 0.055;
    const blocoLatGeo = new THREE.BoxGeometry(TILE_W, TILE_Y_TOP, TILE_D);
    const blocoCantoGeo = new THREE.BoxGeometry(CORNER_SIZE, TILE_Y_TOP, CORNER_SIZE);
    const matLadoPartilhado = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.92, metalness: 0.0 });
    const barGeoHLat = new THREE.BoxGeometry(TILE_W + 0.01, 0.026, tBorda);
    const barGeoVLat = new THREE.BoxGeometry(tBorda, 0.026, TILE_D + 0.01);
    const barGeoHCanto = new THREE.BoxGeometry(CORNER_SIZE + 0.01, 0.026, tBorda);
    const barGeoVCanto = new THREE.BoxGeometry(tBorda, 0.026, CORNER_SIZE + 0.01);

    for (const casa of casas) {
      const { x, z } = tileCoords(casa);
      const canto = ehCanto(casa);
      const rot = rotacaoCasaParaCentro(casa);
      const tex = criarTexturaCasa(casa);
      const matTopo = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.94, metalness: 0.0 });
      const mats = [matLadoPartilhado, matLadoPartilhado, matTopo, matLadoPartilhado, matLadoPartilhado, matLadoPartilhado];

      const bloco = new THREE.Mesh(canto ? blocoCantoGeo : blocoLatGeo, mats);
      bloco.position.set(x, TILE_Y_TOP / 2, z);
      bloco.rotation.y = rot;
      bloco.receiveShadow = true;
      bloco.castShadow = false; // Blocos fixos não precisam projetar sombra a cada frame
      scene.add(bloco);

      // MeshBasicMaterial sem PBR + visible=false quando não há dono/destaque (0 custo)
      const bordaMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.92
      });
      const bordaGrupo = new THREE.Group();
      bordaGrupo.visible = false;
      bordaGrupo.position.set(x, TILE_Y_TOP + 0.016, z);
      bordaGrupo.rotation.y = rot;
      const hx = (canto ? CORNER_SIZE : TILE_W) / 2 - 0.015;
      const hz = (canto ? CORNER_SIZE : TILE_D) / 2 - 0.015;
      const barN = new THREE.Mesh(canto ? barGeoHCanto : barGeoHLat, bordaMat);
      barN.position.z = -hz;
      const barS = new THREE.Mesh(canto ? barGeoHCanto : barGeoHLat, bordaMat);
      barS.position.z = hz;
      const barO = new THREE.Mesh(canto ? barGeoVCanto : barGeoVLat, bordaMat);
      barO.position.x = -hx;
      const barE = new THREE.Mesh(canto ? barGeoVCanto : barGeoVLat, bordaMat);
      barE.position.x = hx;
      bordaGrupo.add(barN, barS, barO, barE);
      scene.add(bordaGrupo);

      gruposCasas.set(casa.id, {
        casa,
        mesh: bloco,
        bordaGrupo,
        bordaMat,
        estadoEdificioKey: "",
        edificioGroup: null
      });
    }

    // 2 Dados 3D (posicionados na zona livre inferior direita para não tapar o título)
    const d1 = criarDado3D();
    const d2 = criarDado3D();
    d1.position.set(2.95, FELT_Y + 0.52, 2.25);
    d2.position.set(3.85, FELT_Y + 0.52, 1.25);
    scene.add(d1, d2);
    dadosState.meshes = [d1, d2];

    ajustarTamanho();
    if (typeof ResizeObserver !== "undefined" && canvas.parentElement) {
      resizeObserver = new ResizeObserver(() => ajustarTamanho());
      resizeObserver.observe(canvas.parentElement);
    }
    definirCamOverview();
  }

  iniciarLoop();
  return true;
}

export function sincronizarPatrao3D({ jogadores = {}, posicoes = {}, propriedades = {}, destaqueId = -1, atualUid = "", atrasoSaltoMs = 0 }) {
  if (!scene || !THREE || !casasListaRef.length) return;

  // 0. Detetar grupos de cor completos (monopólio) para destaque pulsante + efeito
  const contagemTotalGrupo = new Map();
  const contagemPorDono = new Map(); // "${grupo}|${uid}" -> count
  for (const c of casasListaRef) {
    if (c.tipo !== "prop" || !c.grupo) continue;
    contagemTotalGrupo.set(c.grupo, (contagemTotalGrupo.get(c.grupo) || 0) + 1);
    const donoUid = propriedades[c.id]?.dono;
    if (donoUid) {
      const k = `${c.grupo}|${donoUid}`;
      contagemPorDono.set(k, (contagemPorDono.get(k) || 0) + 1);
    }
  }
  const chavesMonoAtuais = new Set();
  for (const [k, qtd] of contagemPorDono.entries()) {
    const grupo = k.split("|")[0];
    if (qtd >= (contagemTotalGrupo.get(grupo) || 99)) {
      chavesMonoAtuais.add(k);
    }
  }

  // 1. Atualizar molduras de dono (visible culling), monopólio e casas 3D partilhadas
  for (const [casaId, info] of gruposCasas.entries()) {
    const p = propriedades[casaId];
    const dono = p?.dono ? jogadores[p.dono] : null;
    const corDono = dono?.cor || "#38bdf8";
    const chaveMono = (dono && info.casa?.tipo === "prop" && info.casa?.grupo)
      ? `${info.casa.grupo}|${dono.uid}`
      : "";
    info.eMonopolio = Boolean(chaveMono && chavesMonoAtuais.has(chaveMono));

    if (info.eMonopolio && !monopoliosVistos.has(chaveMono)) {
      monopoliosVistos.add(chaveMono);
      tocarSomPatrao("monopolio");
      dispararParticulas3D(casaId, "confete");
      mostrarTextoFlutuante3D(casaId, "MONOPÓLIO!", "#facc15");
    }

    if (casaId === destaqueId) {
      info.bordaGrupo.visible = true;
      info.bordaMat.color.set("#facc15");
      info.bordaMat.opacity = 0.96;
    } else if (dono) {
      info.bordaGrupo.visible = true;
      info.bordaMat.color.set(info.eMonopolio ? "#fde047" : corDono);
      info.bordaMat.opacity = info.eMonopolio ? 0.98 : 0.9;
    } else {
      info.bordaGrupo.visible = false;
    }

    const nivel = p?.nivel || 0;
    const chaveEd = dono ? `${dono.uid}|${corDono}|${nivel}` : "";
    if (chaveEd !== info.estadoEdificioKey) {
      info.estadoEdificioKey = chaveEd;
      if (info.edificioGroup) {
        scene.remove(info.edificioGroup);
        info.edificioGroup = null;
      }
      if (dono) {
        const ed = criarEdificio3D(nivel, corDono);
        ed.scale.setScalar(0.58);
        const { x, z } = posOffsetEdificio(info.casa);
        ed.position.set(x, TILE_Y_TOP, z);
        scene.add(ed);
        info.edificioGroup = ed;
      }
    }
  }

  // 2. Atualizar bonecos 3D dos jogadores
  const listaJog = Object.values(jogadores).filter((j) => j.conectado !== false);
  const presentes = new Set(listaJog.map((j) => j.uid));

  for (const [uid, av] of avataresMap.entries()) {
    if (!presentes.has(uid)) {
      scene.remove(av.boneco.raiz);
      avataresMap.delete(uid);
    }
  }

  // Agrupar por casa para distribuir lado a lado sem sobrepor
  const porCasa = new Map();
  for (const j of listaJog) {
    const cid = posicoes[j.uid] ?? 0;
    if (!porCasa.has(cid)) porCasa.set(cid, []);
    porCasa.get(cid).push(j);
  }

  for (const j of listaJog) {
    const cid = posicoes[j.uid] ?? 0;
    const casa = casasListaRef[cid] || casasListaRef[0];
    const colegas = porCasa.get(cid) || [j];
    const slotIdx = colegas.findIndex((c) => c.uid === j.uid);
    const destino = posAvatarNaCasa(casa, slotIdx, colegas.length);
    const specKey = `${j.avatar}|${j.cor}|${j.acessorio || "nenhum"}`;

    let av = avataresMap.get(j.uid);
    if (!av || av.specKey !== specKey) {
      if (av) scene.remove(av.boneco.raiz);
      const boneco = criarBonecoAvatar3D({ avatar: j.avatar, cor: j.cor, acessorio: j.acessorio || "nenhum" });
      boneco.raiz.scale.setScalar(0.38);
      boneco.raiz.position.set(destino.x, TILE_Y_TOP + 0.04, destino.z);
      scene.add(boneco.raiz);
      av = { specKey, boneco, posAtual: cid, alvoPos: destino, salto: null, isVez: j.uid === atualUid };
      avataresMap.set(j.uid, av);
    } else {
      av.isVez = j.uid === atualUid;
      av.alvoPos = destino;
      if (av.posAtual !== cid && !av.salto) {
        // Construir caminho de saltos casa a casa (máx 12 passos para não dar volta excessiva)
        const passos = [];
        const total = casasListaRef.length;
        const delta = (cid - av.posAtual + total) % total;
        if (delta > 0 && delta <= 12) {
          for (let s = 0; s <= delta; s++) {
            const idStep = (av.posAtual + s) % total;
            const cStep = casasListaRef[idStep];
            passos.push(s === delta ? destino : tileCoords(cStep));
          }
          const saltoObj = { passos, idx: 0, t: 0, atraso: Math.max(0, atrasoSaltoMs / 1000), aoPasso: null };
          saltoObj.aoPasso = () => tocarSomPatrao("passo", saltoObj.idx);
          av.salto = saltoObj;
        }
        av.posAtual = cid;
      }
    }
  }
}

export function lancarDados3D(d1, d2) {
  if (!scene || !dadosState.meshes.length) return;
  const v1 = Math.max(1, Math.min(6, Number(d1) || 1));
  const v2 = Math.max(1, Math.min(6, Number(d2) || 1));
  dadosState.valores = [v1, v2];
  dadosState.anim = {
    t: 0,
    dur: 1.25,
    alvos: [v1, v2],
    inicios: [
      { x: 0.4, y: 6.4, z: 3.4 },
      { x: 3.3, y: 7.0, z: 0.3 }
    ],
    finais: [
      { x: 2.95, y: FELT_Y + 0.52, z: 2.25 },
      { x: 3.85, y: FELT_Y + 0.52, z: 1.25 }
    ]
  };
  tocarSomPatrao("dados");
  definirCamDados();
}

export function focarCasa3D(casaId) {
  const casa = casasListaRef[casaId];
  if (casa) definirCamFocoCasa(casa);
}

export function voltarCamGeral3D() {
  definirCamOverview();
}

export function destruirPatrao3D() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
  resizeObserver?.disconnect();
  resizeObserver = null;
  limparFx3D();
  if (fxGeo) {
    Object.values(fxGeo).forEach((res) => res?.dispose?.());
    fxGeo = null;
  }
  if (scene) {
    descartarGrupo3D(scene);
  }
  if (recursosEdificio) {
    Object.values(recursosEdificio).forEach((res) => res?.dispose?.());
    recursosEdificio = null;
  }
  for (const m of cacheMatDono.values()) {
    m?.dispose?.();
  }
  cacheMatDono.clear();
  monopoliosVistos.clear();
  avataresMap.clear();
  gruposCasas.clear();
  dadosState.meshes = [];
  dadosState.anim = null;
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
  scene = null;
  camera = null;
  canvasAtivo = null;
}
