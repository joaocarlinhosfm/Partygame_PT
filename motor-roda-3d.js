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
let pinosInst = null;
let bolasInst = null;
let ledsGrupo = null;
let ledsInst = null;
let ledCount = 0;
let ledCorTmp = null;
let destaqueMesh = null;
let destaqueTotalFatias = 0;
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

function desenharPadraoDiagonalFatia(ctx, cx, cy, raio, ini, fim, cor, passoPx = 18, espessura = 6) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, raio, ini, fim);
  ctx.closePath();
  ctx.clip();

  const mid = ini + (fim - ini) / 2;
  ctx.translate(cx, cy);
  ctx.rotate(mid + Math.PI / 2);
  ctx.strokeStyle = cor;
  ctx.lineWidth = espessura;
  for (let d = -raio - 260; d < raio + 260; d += passoPx) {
    ctx.beginPath();
    ctx.moveTo(-260, d);
    ctx.lineTo(260, d - 160);
    ctx.stroke();
  }
  ctx.restore();
}

function desenharBrilhoDouradoFatia(ctx, cx, cy, raio, ini, fim) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, raio, ini, fim);
  ctx.closePath();
  ctx.clip();

  // Glitter metálico determinístico para não cintilar ao redesenhar
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let s = 0; s < 140; s++) {
    const r = 135 + rand() * (raio - 145);
    const a = ini + rand() * (fim - ini);
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const sz = 1.6 + rand() * 3.2;
    ctx.fillStyle = rand() > 0.45 ? "rgba(255, 251, 235, 0.55)" : "rgba(180, 83, 9, 0.35)";
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.restore();
}

function desenharCartaoEspecialFatia(ctx, raioExt, raioInt, larguraTop, larguraBot, corFundo, corBorda) {
  const yTop = -raioExt;
  const yBot = -raioInt;
  const ht = larguraTop / 2;
  const hb = larguraBot / 2;
  const r = 14;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-ht + r, yTop);
  ctx.lineTo(ht - r, yTop);
  ctx.quadraticCurveTo(ht, yTop, ht - 1, yTop + r);
  ctx.lineTo(hb + 1, yBot - r);
  ctx.quadraticCurveTo(hb, yBot, hb - r, yBot);
  ctx.lineTo(-hb + r, yBot);
  ctx.quadraticCurveTo(-hb, yBot, -hb - 1, yBot - r);
  ctx.lineTo(-ht + 1, yTop + r);
  ctx.quadraticCurveTo(-ht, yTop, -ht + r, yTop);
  ctx.closePath();
  // Sombra sólida deslocada (muito mais rápida que shadowBlur em TV boxes)
  ctx.save();
  ctx.translate(2, 6);
  ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = corFundo;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = corBorda;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.stroke();
  ctx.restore();
}

function desenharCaractereTV(ctx, char, x, y, fontStr, fill, stroke, strokeW = 7) {
  ctx.save();
  ctx.font = fontStr;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  // Sombra projetada sólida (sem blur pesado no CPU da TV)
  ctx.fillStyle = "rgba(0, 0, 0, 0.56)";
  ctx.fillText(char, x + 3, y + 5);

  // Contorno brilhante tipo estúdio de TV
  ctx.lineWidth = strokeW;
  ctx.strokeStyle = stroke;
  ctx.strokeText(char, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(char, x, y);
  ctx.restore();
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
    const mid = ini + passo / 2;
    const isDestaque = i === indiceDestaque;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, ini, fim);
    ctx.closePath();

    // Fundo especial por tipo (estilo TVI Roda da Sorte)
    if (f.tipo === "bancarrota") {
      ctx.fillStyle = "#181d2b";
      ctx.fill();
      desenharPadraoDiagonalFatia(ctx, cx, cy, raio, ini, fim, "rgba(255, 255, 255, 0.06)", 22, 7);
    } else if (f.tipo === "perde") {
      ctx.fillStyle = "#334155";
      ctx.fill();
      desenharPadraoDiagonalFatia(ctx, cx, cy, raio, ini, fim, "rgba(248, 250, 252, 0.14)", 26, 9);
    } else if (f.tipo === "dobro") {
      const gradOuro = ctx.createRadialGradient(cx, cy, 110, cx, cy, raio);
      gradOuro.addColorStop(0, "#ca8a04");
      gradOuro.addColorStop(0.5, "#facc15");
      gradOuro.addColorStop(1, "#eab308");
      ctx.fillStyle = gradOuro;
      ctx.fill();
      desenharBrilhoDouradoFatia(ctx, cx, cy, raio, ini, fim);
    } else if (f.tipo === "escudo") {
      ctx.fillStyle = "#059669";
      ctx.fill();
      desenharPadraoDiagonalFatia(ctx, cx, cy, raio, ini, fim, "rgba(209, 250, 229, 0.12)", 22, 6);
    } else {
      ctx.fillStyle = f.cor;
      ctx.fill();
    }

    // Acabamento esmaltado brilhante nas fatias
    const grad = ctx.createRadialGradient(cx, cy, 95, cx, cy, raio);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.20)");
    grad.addColorStop(0.52, "rgba(255, 255, 255, 0.06)");
    grad.addColorStop(0.88, "rgba(0, 0, 0, 0.08)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0.26)");
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, raio, ini, fim);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Realce de vitória na fatia sorteada
    if (isDestaque) {
      ctx.save();
      ctx.fillStyle = "rgba(254, 240, 138, 0.32)";
      ctx.fill();
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 12;
      ctx.stroke();
      ctx.restore();
    } else {
      // Separador branco/prateado espesso estilo concurso de TV
      ctx.strokeStyle = "#f1f5f9";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Desenho dos textos/números
    if (f.tipo) {
      // Modo Roda de Prémios: caracteres grandes empilhados na VERTICAL (lidos direitos no ponteiro!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid + Math.PI / 2);

      const rExt = raio - 52;
      const rInt = 160;
      const alturaDisp = rExt - rInt;

      if (f.tipo === "pontos") {
        const chars = String(f.rotulo).trim().split("");
        const k = chars.length;
        const passoY = alturaDisp / Math.max(1, k);
        // Escala proporcional à largura real da fatia (mais largo no exterior, mais estreito perto do cubo)
        chars.forEach((ch, idx) => {
          const y = -rExt + passoY * (idx + 0.5);
          const raioAtual = Math.abs(y);
          const larguraFatia = 2 * raioAtual * Math.sin(passo / 2);
          const maxFonteAltura = k >= 4 ? 76 : k === 3 ? 96 : 108;
          const fontSize = Math.round(Math.min(maxFonteAltura, Math.max(46, larguraFatia * 0.88)));
          const fontStr = `900 ${fontSize}px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
          desenharCaractereTV(ctx, ch, 0, y, fontStr, "#0f172a", "rgba(255, 255, 255, 0.92)", Math.max(5, fontSize * 0.075));
        });
      } else if (f.tipo === "bancarrota") {
        const chars = "BANCARROTA".split("");
        const passoY = (alturaDisp + 14) / chars.length;
        const fontStr = `900 30px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
        chars.forEach((ch, idx) => {
          const y = -(rExt + 8) + passoY * (idx + 0.5);
          desenharCaractereTV(ctx, ch, 0, y, fontStr, "#f8fafc", "rgba(2, 6, 23, 0.85)", 4);
        });
      } else if (f.tipo === "perde") {
        const chars = "PERDEAVEZ".split("");
        const passoY = (alturaDisp + 10) / chars.length;
        const fontStr = `900 29px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
        chars.forEach((ch, idx) => {
          const y = -(rExt + 4) + passoY * (idx + 0.5);
          desenharCaractereTV(ctx, ch, 0, y, fontStr, "#fef3c7", "rgba(15, 23, 42, 0.9)", 4.5);
        });
      } else if (f.tipo === "dobro") {
        // Cartão especial "2× DOBRO" ajustado à forma trapezoidal da fatia
        const rCardExt = raio - 36;
        const rCardInt = 158;
        const wTop = Math.round(2 * rCardExt * Math.sin(passo / 2) * 0.78);
        const wBot = Math.round(2 * rCardInt * Math.sin(passo / 2) * 0.78);
        desenharCartaoEspecialFatia(ctx, rCardExt, rCardInt, wTop, wBot, "#0f172a", "#fef08a");
        desenharCaractereTV(
          ctx,
          "2×",
          0,
          -(raio - 86),
          `900 50px "Space Grotesk", system-ui, sans-serif`,
          "#facc15",
          "rgba(0, 0, 0, 0.65)",
          4
        );
        const chars = "DOBRO".split("");
        const passoY = 196 / chars.length;
        const fontStr = `900 32px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
        chars.forEach((ch, idx) => {
          const y = -(raio - 144) + passoY * (idx + 0.5);
          desenharCaractereTV(ctx, ch, 0, y, fontStr, "#ffffff", "rgba(2, 6, 23, 0.7)", 3.5);
        });
      } else if (f.tipo === "escudo") {
        // Cartão especial "ESCUDO" (inspirado no cartão Joker da referência)
        const rCardExt = raio - 36;
        const rCardInt = 158;
        const wTop = Math.round(2 * rCardExt * Math.sin(passo / 2) * 0.78);
        const wBot = Math.round(2 * rCardInt * Math.sin(passo / 2) * 0.78);
        desenharCartaoEspecialFatia(ctx, rCardExt, rCardInt, wTop, wBot, "#2563eb", "#ffffff");
        const chars = "ESCUDO".split("");
        const passoY = (alturaDisp - 30) / chars.length;
        const fontStr = `900 33px "Space Grotesk", "Plus Jakarta Sans", system-ui, sans-serif`;
        chars.forEach((ch, idx) => {
          const y = -(raio - 70) + passoY * (idx + 0.5);
          desenharCaractereTV(ctx, ch, 0, y, fontStr, "#ffffff", "rgba(15, 23, 42, 0.75)", 4);
        });
      }
      ctx.restore();
    } else {
      // Modo Sorteio de Jogadores: texto radial nítido com nomes/avatares
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid);
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      const fonteSize = n > 10 ? 34 : n > 7 ? 38 : 44;
      ctx.font = `800 ${fonteSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(2, 6, 23, 0.7)";
      ctx.strokeText(f.rotulo, raio - 46, 0);
      ctx.fillStyle = f.texto || "#ffffff";
      ctx.fillText(f.rotulo, raio - 46, 0);
      ctx.restore();
    }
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
  ctx.strokeStyle = "rgba(250, 204, 21, 0.8)";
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
  if (pinosInst) {
    malhaPinosGrupo.remove(pinosInst);
    pinosInst.geometry?.dispose();
    pinosInst.material?.dispose();
    pinosInst = null;
  }
  if (bolasInst) {
    malhaPinosGrupo.remove(bolasInst);
    bolasInst.geometry?.dispose();
    bolasInst = null;
  }

  const matPino = new THREE.MeshStandardMaterial({
    color: 0xffe596,
    roughness: 0.16,
    metalness: 0.9,
    envMapIntensity: 1.3
  });
  const pinoGeo = new THREE.CylinderGeometry(0.045, 0.048, 0.22, 8);
  const cabecaGeo = new THREE.SphereGeometry(0.064, 8, 8);
  const raioPino = 1.96;
  const passo = (Math.PI * 2) / quantidade;

  pinosInst = new THREE.InstancedMesh(pinoGeo, matPino, quantidade);
  bolasInst = new THREE.InstancedMesh(cabecaGeo, matPino, quantidade);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < quantidade; i++) {
    const ang = -i * passo;
    const x = Math.cos(ang) * raioPino;
    const y = Math.sin(ang) * raioPino;

    dummy.position.set(x, y, 0.24);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.updateMatrix();
    pinosInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y, 0.35);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bolasInst.setMatrixAt(i, dummy.matrix);
  }
  pinosInst.instanceMatrix.needsUpdate = true;
  bolasInst.instanceMatrix.needsUpdate = true;
  malhaPinosGrupo.add(pinosInst, bolasInst);
}

function reconstruirLeds(quantidade) {
  if (!ledsGrupo) return;
  if (ledsInst) {
    ledsGrupo.remove(ledsInst);
    ledsInst.geometry?.dispose();
    ledsInst.material?.dispose();
    ledsInst = null;
  }

  const total = Math.max(18, quantidade);
  ledCount = total;
  const geo = new THREE.SphereGeometry(0.044, 8, 8);
  // MeshBasicMaterial com vertex/instanceColor: 1 único draw call sem shader PBR
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  ledsInst = new THREE.InstancedMesh(geo, mat, total);
  if (!ledCorTmp) ledCorTmp = new THREE.Color();

  const raioLed = 2.09;
  const passo = (Math.PI * 2) / total;
  const dummy = new THREE.Object3D();

  for (let i = 0; i < total; i++) {
    const ang = i * passo;
    dummy.position.set(Math.cos(ang) * raioLed, Math.sin(ang) * raioLed, 0.255);
    dummy.updateMatrix();
    ledsInst.setMatrixAt(i, dummy.matrix);
    ledCorTmp.setHex(i % 2 === 0 ? 0xfde047 : 0xf59e0b);
    ledsInst.setColorAt(i, ledCorTmp);
  }
  ledsInst.instanceMatrix.needsUpdate = true;
  if (ledsInst.instanceColor) ledsInst.instanceColor.needsUpdate = true;
  ledsGrupo.add(ledsInst);
}

function atualizarLeds(emGiro, progresso) {
  if (!ledsInst || !ledCount || !ledCorTmp) return;
  const agora = performance.now() * 0.001;

  if (emGiro && progresso < 0.995) {
    const vel = 14 - progresso * 9;
    const fase = agora * vel;
    for (let i = 0; i < ledCount; i++) {
      const ativo = Math.sin((i * 0.95) - fase) > 0.35;
      if (ativo) ledCorTmp.setHex(i % 2 === 0 ? 0xfef08a : 0x38bdf8);
      else ledCorTmp.setHex(0x475569);
      ledsInst.setColorAt(i, ledCorTmp);
    }
  } else {
    const pulso = 0.5 + 0.5 * Math.sin(agora * 4.5);
    for (let i = 0; i < ledCount; i++) {
      const par = i % 2 === 0;
      const brilho = par ? 0.65 + pulso * 0.35 : 0.5 + (1 - pulso) * 0.5;
      ledCorTmp.setRGB(brilho, brilho * (par ? 0.9 : 0.72), brilho * 0.25);
      ledsInst.setColorAt(i, ledCorTmp);
    }
  }
  if (ledsInst.instanceColor) ledsInst.instanceColor.needsUpdate = true;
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
    const eTV = typeof navigator !== "undefined" && navigator.userAgent.includes("SeraoTV-APK");
    rendererRoda.setPixelRatio(Math.min(window.devicePixelRatio || 1, eTV ? 1.25 : 1.5));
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

    // Iluminação de estúdio otimizada (2 luzes direcionais sem PointLight cara por píxel)
    scene.add(new THREE.AmbientLight(0xffffff, 0.62));

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    keyLight.position.set(3.4, 4.4, 5.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    rimLight.position.set(-4.2, -2.4, 3.2);
    scene.add(rimLight);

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
      envMapIntensity: 1.05
    });
    const discoBase = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.10, 0.34, 48), matTitanio);
    discoBase.rotation.x = Math.PI / 2;
    discoBase.position.z = 0;
    rodaGrupo.add(discoBase);

    // Moldura exterior escura fixa para alojar os LEDs
    const molduraExterna = new THREE.Mesh(new THREE.TorusGeometry(2.09, 0.062, 10, 48), matTitanio);
    molduraExterna.position.z = 0.175;
    conjunto.add(molduraExterna);

    // Aro interior dourado polido em relevo
    const matOuro = new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.25
    });
    const aroFrente = new THREE.Mesh(new THREE.TorusGeometry(2.01, 0.055, 10, 48), matOuro);
    aroFrente.position.z = 0.185;
    const aroTras = new THREE.Mesh(new THREE.TorusGeometry(2.04, 0.072, 8, 36), matOuro);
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
    texturaFace.anisotropy = Math.min(eTV ? 2 : 4, rendererRoda.capabilities.getMaxAnisotropy?.() || 2);

    const matFace = new THREE.MeshStandardMaterial({
      map: texturaFace,
      roughness: 0.24,
      metalness: 0.14,
      envMapIntensity: 0.75
    });
    const faceMesh = new THREE.Mesh(new THREE.CircleGeometry(1.98, 48), matFace);
    faceMesh.position.z = 0.172;
    rodaGrupo.add(faceMesh);

    // Cunha de destaque 3D leve (evita redesenhar textura 1024×1024 no fim do giro!)
    const destaqueMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    destaqueMesh = new THREE.Mesh(new THREE.RingGeometry(0.49, 1.98, 6, 1, 0, Math.PI / 9), destaqueMat);
    destaqueMesh.position.z = 0.178;
    destaqueMesh.visible = false;
    rodaGrupo.add(destaqueMesh);
    destaqueTotalFatias = 0;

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
      new THREE.TorusGeometry(0.49, 0.022, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    hubAnelNeon.position.z = 0.21;

    const hubBase = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.50, 0.18, 28), matOuro);
    hubBase.rotation.x = Math.PI / 2;
    hubBase.position.z = 0.23;

    const hubTampa = new THREE.Mesh(
      new THREE.CircleGeometry(0.405, 28),
      new THREE.MeshStandardMaterial({
        map: texturaHub,
        roughness: 0.2,
        metalness: 0.25,
        envMapIntensity: 1.0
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

function atualizarDestaque3D(totalFatias, indiceDestaque) {
  if (!destaqueMesh || !THREE) return;
  if (indiceDestaque < 0 || !totalFatias) {
    destaqueMesh.visible = false;
    return;
  }
  const passo = (Math.PI * 2) / totalFatias;
  if (destaqueTotalFatias !== totalFatias) {
    destaqueTotalFatias = totalFatias;
    destaqueMesh.geometry?.dispose();
    destaqueMesh.geometry = new THREE.RingGeometry(0.49, 1.98, 6, 1, 0, passo);
  }
  // Alinha com a convenção da face 2D (ângulo horário no canvas -> -Z em Three.js)
  destaqueMesh.rotation.z = -(indiceDestaque + 1) * passo;
  destaqueMesh.visible = true;
}

export async function prepararRoda3D(canvas, fatias, indiceDestaque = -1) {
  const ok = await garantirThree();
  if (!ok || !canvas || !fatias?.length) return false;
  const remount = !(rendererRoda && canvasVinculado === canvas && canvas.isConnected);
  if (!montarCenaRoda(canvas)) return false;
  if (remount) {
    ultimoTamanhoCss = 0;
    ultimaAssinaturaPinos = "";
  }

  const tamanhoCss = Math.max(360, Math.min(920, canvas.clientWidth || 640));
  if (tamanhoCss !== ultimoTamanhoCss) {
    ultimoTamanhoCss = tamanhoCss;
    rendererRoda.setSize(tamanhoCss, tamanhoCss, false);
  }

  // Redesenha a textura 1024×1024 APENAS quando as fatias mudam (destaque é feito em 3D!)
  const assinaturaFatias = fatias.map((f) => `${f.rotulo}|${f.cor}`).join(",");
  if (assinaturaFatias !== ultimaAssinaturaFatias) {
    ultimaAssinaturaFatias = assinaturaFatias;
    desenharTexturaFace(fatias, -1);
  }
  atualizarDestaque3D(fatias.length, indiceDestaque);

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
    const k = easeInOutCubic(t / 0.18);
    py = -1.55 + (-2.05 - -1.55) * k;
    pz = 8.15 + (8.05 - 8.15) * k;
    ly = 0.15 + (0.12 - 0.15) * k;
    px = Math.sin(t * Math.PI * 2.2) * 0.34 * k;
  } else if (t < 0.52) {
    py = -2.05;
    pz = 8.05;
    ly = 0.12;
    px = Math.sin(t * Math.PI * 2.2) * 0.34;
  } else {
    // Abrandamento final: zoom mais próximo e nítido focado no ponteiro e na fatia vencedora
    const k = easeInOutCubic((t - 0.52) / 0.48);
    const swayBase = Math.sin(0.52 * Math.PI * 2.2) * 0.34;
    px = swayBase * (1 - k);
    py = -2.05 + (0.85 - -2.05) * k;
    pz = 8.05 + (3.95 - 8.05) * k;
    ly = 0.12 + (1.25 - 0.12) * k;
  }

  const kick = deflexaoPonteiro * 0.055 * (1 - Math.max(0, (t - 0.85) / 0.15));
  camera.position.set(px + kick * 0.5, py, pz);
  camera.lookAt(lx, ly, 0);
}

export function renderizarRoda3DFrame(anguloRad2D, deflexaoPonteiro = 0, progresso = 0, camaraDinamica = false) {
  if (!rendererRoda || !scene || !camera || !rodaGrupo) return false;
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

export function destruirRoda3D() {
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
  if (rendererRoda) {
    rendererRoda.dispose();
    rendererRoda = null;
  }
  canvasVinculado = null;
  scene = null;
  camera = null;
  rodaGrupo = null;
  hubGrupoFixo = null;
  ponteiroGrupo = null;
  malhaPinosGrupo = null;
  pinosInst = null;
  bolasInst = null;
  ledsGrupo = null;
  ledsInst = null;
  ledCount = 0;
  destaqueMesh = null;
  destaqueTotalFatias = 0;
  ultimoTamanhoCss = 0;
  ultimaAssinaturaFatias = "";
  ultimaAssinaturaPinos = "";
}
