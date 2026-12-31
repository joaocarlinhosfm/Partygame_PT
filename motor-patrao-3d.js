// ==========================================================================
// MOTOR 3D — PATRÃO À TUGA (Tabuleiro 6×6, Dados 3D, Bonecos a Saltar e Câmaras)
// 1 único WebGLRenderer reutilizado (padrão motor-roda-3d.js)
// ==========================================================================
import { criarBonecoAvatar3D, garantirThreeAvatares } from "./motor-avatares-3d.js";

const TILE_PITCH = 2.0;
const TILE_Y_TOP = 0.32;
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

let camAtual = { px: 0, py: 14.2, pz: 13.8, lx: 0, ly: 0.2, lz: 0.4 };
let camAlvo = { px: 0, py: 14.2, pz: 13.8, lx: 0, ly: 0.2, lz: 0.4 };
let camModo = "overview";
let camVoltarOverviewMs = 0;

function tileCoords(casa) {
  return {
    x: (casa.col - 3.5) * TILE_PITCH,
    z: (casa.row - 3.5) * TILE_PITCH
  };
}

function criarTexturaCasa(casa) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d");

  // Fundo escuro elegante de alto contraste
  ctx.fillStyle = "#18223d";
  ctx.fillRect(0, 0, 256, 256);

  // Moldura interior sutil
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 244, 244);

  // Faixa de cor no topo
  ctx.fillStyle = casa.cor || "#64748b";
  ctx.fillRect(0, 0, 256, 54);

  // Brilho suave na faixa
  const grad = ctx.createLinearGradient(0, 0, 0, 54);
  grad.addColorStop(0, "rgba(255,255,255,0.28)");
  grad.addColorStop(1, "rgba(0,0,0,0.12)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 54);

  // Ícone (se houver)
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let yNome = 128;
  if (casa.icone) {
    ctx.font = "54px sans-serif";
    ctx.fillText(casa.icone, 128, 108);
    yNome = 166;
  }

  // Nome curto
  ctx.fillStyle = "#f8fafc";
  ctx.font = "800 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(casa.curto || casa.nome, 128, yNome, 224);

  // Preço
  if (casa.preco) {
    ctx.fillStyle = "#facc15";
    ctx.font = "800 30px ui-monospace, monospace";
    ctx.fillText(`${casa.preco}€`, 128, 214);
  } else if (casa.valor) {
    ctx.fillStyle = "#f87171";
    ctx.font = "800 28px ui-monospace, monospace";
    ctx.fillText(`-${casa.valor}€`, 128, 214);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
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

function criarTexturaFeltroCentro() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");

  const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 360);
  grad.addColorStop(0, "#1d3557");
  grad.addColorStop(1, "#0f172a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = "rgba(250, 204, 21, 0.28)";
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 468);

  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-0.22);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
  ctx.font = "900 54px system-ui, sans-serif";
  ctx.fillText("PATRÃO", 0, -28);
  ctx.fillStyle = "rgba(248, 250, 252, 0.16)";
  ctx.font = "800 34px system-ui, sans-serif";
  ctx.fillText("À TUGA", 0, 28);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function criarEdificio3D(nivel) {
  const g = new THREE.Group();
  if (nivel <= 0) return g;

  if (nivel === 1) {
    // Tasca acolhedora
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.34, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 })
    );
    base.position.y = 0.17;
    const telhado = new THREE.Mesh(
      new THREE.ConeGeometry(0.38, 0.26, 4),
      new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 })
    );
    telhado.position.y = 0.47;
    telhado.rotation.y = Math.PI / 4;
    g.add(base, telhado);
  } else if (nivel === 2) {
    // Restaurante
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.52, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.38, metalness: 0.12 })
    );
    base.position.y = 0.26;
    const toldo = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.12, 0.54),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    toldo.position.y = 0.54;
    g.add(base, toldo);
  } else {
    // Hotel dourado
    const torre = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 1.05, 0.52),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.62 })
    );
    torre.position.y = 0.525;
    const topo = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.22, 0.36),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xf59e0b, emissiveIntensity: 0.55 })
    );
    topo.position.y = 1.16;
    g.add(torre, topo);
  }
  return g;
}

function criarDado3D() {
  const ordemFaces = [3, 4, 1, 6, 2, 5];
  const mats = ordemFaces.map((v) => new THREE.MeshStandardMaterial({
    map: criarTexturaFaceDado(v),
    roughness: 0.22,
    metalness: 0.06
  }));
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), mats);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function posOffsetEdificio(casa) {
  const { x, z } = tileCoords(casa);
  // Encosta o edifício para a borda exterior para deixar espaço aos peões
  let ox = 0;
  let oz = 0;
  if (casa.row === 6) oz = 0.6;
  else if (casa.row === 1) oz = -0.6;
  if (casa.col === 6) ox = 0.6;
  else if (casa.col === 1) ox = -0.6;
  return { x: x + ox, z: z + oz };
}

function posAvatarNaCasa(casa, idxSlot, totalNaCasa) {
  const { x, z } = tileCoords(casa);
  if (totalNaCasa <= 1) return { x, z };
  const ang = (idxSlot / totalNaCasa) * Math.PI * 2;
  const raio = totalNaCasa === 2 ? 0.36 : 0.44;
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
  camAlvo = { px: 0, py: 14.0, pz: 13.6, lx: 0, ly: 0.2, lz: 0.35 };
}

function definirCamDados() {
  camModo = "dice";
  camAlvo = { px: 0, py: 7.4, pz: 7.0, lx: 0, ly: 0.45, lz: 0 };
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
          const yRepouso = FELT_Y + 0.46;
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } catch {
      return false;
    }

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1.4, 0.1, 80);

    // Iluminação de estúdio de TV
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const key = new THREE.DirectionalLight(0xfff5e4, 1.35);
    key.position.set(8, 16, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 36;
    const d = 10;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.65);
    rim.position.set(-10, 9, -8);
    scene.add(rim);

    // Mesa / base dourada do tabuleiro
    const mesa = new THREE.Mesh(
      new THREE.BoxGeometry(12.7, 0.56, 12.7),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.25 })
    );
    mesa.position.y = -0.26;
    mesa.receiveShadow = true;
    scene.add(mesa);

    const aroOuro = new THREE.Mesh(
      new THREE.BoxGeometry(12.92, 0.14, 12.92),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.72 })
    );
    aroOuro.position.y = 0.02;
    scene.add(aroOuro);

    // Feltro central onde os dados caem e quicam
    const feltro = new THREE.Mesh(
      new THREE.PlaneGeometry(8.05, 8.05),
      new THREE.MeshStandardMaterial({ map: criarTexturaFeltroCentro(), roughness: 0.72 })
    );
    feltro.rotation.x = -Math.PI / 2;
    feltro.position.y = FELT_Y;
    feltro.receiveShadow = true;
    scene.add(feltro);

    // 20 Casas 3D em relevo
    gruposCasas.clear();
    for (const casa of casas) {
      const { x, z } = tileCoords(casa);
      const tex = criarTexturaCasa(casa);
      const matLado = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
      const matTopo = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
      const mats = [matLado, matLado, matTopo, matLado, matLado, matLado];

      const bloco = new THREE.Mesh(new THREE.BoxGeometry(1.88, TILE_Y_TOP, 1.88), mats);
      bloco.position.set(x, TILE_Y_TOP / 2, z);
      bloco.receiveShadow = true;
      bloco.castShadow = true;
      scene.add(bloco);

      const bordaMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0 });
      const borda = new THREE.Mesh(new THREE.RingGeometry(0.84, 0.94, 4), bordaMat);
      borda.rotation.x = -Math.PI / 2;
      borda.rotation.z = Math.PI / 4;
      borda.position.set(x, TILE_Y_TOP + 0.015, z);
      scene.add(borda);

      gruposCasas.set(casa.id, {
        casa,
        mesh: bloco,
        bordaMat,
        nivelAtual: 0,
        edificioGroup: null
      });
    }

    // 2 Dados 3D
    const d1 = criarDado3D();
    const d2 = criarDado3D();
    d1.position.set(-0.85, FELT_Y + 0.46, 0.25);
    d2.position.set(0.85, FELT_Y + 0.46, -0.25);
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

  // 1. Atualizar bordas de dono e edifícios 3D (Tasca / Restaurante / Hotel)
  for (const [casaId, info] of gruposCasas.entries()) {
    const p = propriedades[casaId];
    const dono = p?.dono ? jogadores[p.dono] : null;
    if (casaId === destaqueId) {
      info.bordaMat.color.set("#facc15");
      info.bordaMat.opacity = 0.95;
    } else if (dono) {
      info.bordaMat.color.set(dono.cor || "#38bdf8");
      info.bordaMat.opacity = 0.82;
    } else {
      info.bordaMat.opacity = 0;
    }

    const nivel = p?.nivel || 0;
    if (nivel !== info.nivelAtual) {
      info.nivelAtual = nivel;
      if (info.edificioGroup) {
        scene.remove(info.edificioGroup);
        info.edificioGroup = null;
      }
      if (nivel > 0) {
        const ed = criarEdificio3D(nivel);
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
      boneco.raiz.scale.setScalar(0.56);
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
          av.salto = { passos, idx: 0, t: 0, atraso: Math.max(0, atrasoSaltoMs / 1000), aoPasso: null };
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
      { x: -1.8, y: 6.4, z: 2.2 },
      { x: 1.9, y: 7.0, z: -1.8 }
    ],
    finais: [
      { x: -0.95, y: FELT_Y + 0.46, z: 0.35 },
      { x: 0.95, y: FELT_Y + 0.46, z: -0.35 }
    ]
  };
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
