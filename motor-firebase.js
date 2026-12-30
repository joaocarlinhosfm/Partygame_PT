// ==========================================================================
// MOTOR FIREBASE + MODO TESTE LOCAL AUTOMÁTICO (BroadcastChannel + Storage)
// ==========================================================================
// Para jogar online com a família em vários telemóveis:
// 1) Cria o projeto no Firebase Console (guia no README.md)
// 2) Cola as tuas credenciais no objeto FIREBASE_CONFIG abaixo.
// Enquanto estiver vazio, o jogo corre automaticamente em MODO TESTE LOCAL
// (podes abrir a TV num separador e vários comandos noutros separadores).

export const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  databaseURL: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

export const MODO_LOCAL = !FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.databaseURL;

let fbMod = null;
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let meuUid = null;

// Canal de sincronização para Modo Teste Local
const CANAL_NOME = "serao_em_familia_local_v1";
const busLocal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CANAL_NOME) : null;
const ouvintesLocais = new Map();

function chaveSalaLocal(codigo) {
  return `serao_sala_${codigo.toUpperCase()}`;
}

function lerSalaLocal(codigo) {
  try {
    const bruto = localStorage.getItem(chaveSalaLocal(codigo));
    return bruto ? JSON.parse(bruto) : null;
  } catch {
    return null;
  }
}

function gravarSalaLocal(codigo, dados) {
  const cod = codigo.toUpperCase();
  if (dados === null) {
    localStorage.removeItem(chaveSalaLocal(cod));
  } else {
    localStorage.setItem(chaveSalaLocal(cod), JSON.stringify(dados));
  }
  notificarOuvintesLocais(cod, dados);
  if (busLocal) {
    busLocal.postMessage({ tipo: "sync", codigo: cod, dados });
  }
}

function notificarOuvintesLocais(codigo, dados) {
  const cod = codigo.toUpperCase();
  const lista = ouvintesLocais.get(cod);
  if (!lista) return;
  for (const cb of lista) {
    try {
      cb(dados ? structuredClone(dados) : null);
    } catch (e) {
      console.error("Erro ao notificar ouvinte local:", e);
    }
  }
}

if (MODO_LOCAL) {
  if (busLocal) {
    busLocal.onmessage = (ev) => {
      if (ev.data && ev.data.tipo === "sync") {
        notificarOuvintesLocais(ev.data.codigo, ev.data.dados);
      }
    };
  }
  window.addEventListener("storage", (ev) => {
    if (!ev.key || !ev.key.startsWith("serao_sala_")) return;
    const cod = ev.key.replace("serao_sala_", "");
    const dados = ev.newValue ? JSON.parse(ev.newValue) : null;
    notificarOuvintesLocais(cod, dados);
  });
}

function gerarIdCurto(prefixo = "u") {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefixo}_${Date.now().toString(36)}_${rand}`;
}

export async function iniciarConexao() {
  if (MODO_LOCAL) {
    let uid = sessionStorage.getItem("serao_tab_uid");
    if (!uid) {
      uid = gerarIdCurto("loc");
      sessionStorage.setItem("serao_tab_uid", uid);
    }
    meuUid = uid;
    return { uid: meuUid, modoLocal: true };
  }

  if (!fbMod) {
    const [appSdk, authSdk, dbSdk] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js")
    ]);
    fbMod = { ...appSdk, ...authSdk, ...dbSdk };
    fbApp = fbMod.initializeApp(FIREBASE_CONFIG);
    fbAuth = fbMod.getAuth(fbApp);
    fbDb = fbMod.getDatabase(fbApp);
  }

  const cred = await fbMod.signInAnonymously(fbAuth);
  meuUid = cred.user.uid;
  return { uid: meuUid, modoLocal: false };
}

export function obterMeuUid() {
  return meuUid;
}

// ==========================================================================
// PERSISTÊNCIA DE RECONEXÃO (localStorage em produção, sessionStorage em local)
// ==========================================================================
function storageSessao() {
  return MODO_LOCAL ? sessionStorage : localStorage;
}

export function guardarSessao(codigo, dados) {
  try {
    storageSessao().setItem(`serao_sessao_${codigo.toUpperCase()}`, JSON.stringify(dados));
  } catch {}
}

export function obterSessaoGuardada(codigo) {
  try {
    const raw = storageSessao().getItem(`serao_sessao_${codigo.toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function limparSessao(codigo) {
  try {
    storageSessao().removeItem(`serao_sessao_${codigo.toUpperCase()}`);
  } catch {}
}

export function guardarUltimaSalaTV(codigo) {
  try {
    localStorage.setItem("serao_ultima_sala_tv", codigo.toUpperCase());
  } catch {}
}

export function obterUltimaSalaTV() {
  try {
    return localStorage.getItem("serao_ultima_sala_tv") || "";
  } catch {
    return "";
  }
}

export function limparUltimaSalaTV() {
  try {
    localStorage.removeItem("serao_ultima_sala_tv");
  } catch {}
}

// ==========================================================================
// OPERAÇÕES DA SALA (API UNIFICADA FIREBASE / LOCAL)
// ==========================================================================
export async function criarSala(codigo, metaInicial) {
  const cod = codigo.toUpperCase();
  const payload = {
    meta: {
      ...metaInicial,
      anfitriaoUid: meuUid,
      criadaEm: Date.now()
    },
    jogadores: {},
    reacoes: {},
    ronda: null,
    comandosVip: null
  };

  if (MODO_LOCAL) {
    gravarSalaLocal(cod, payload);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}`), payload);
}

export async function salaExiste(codigo) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    return Boolean(lerSalaLocal(cod));
  }
  const snap = await fbMod.get(fbMod.ref(fbDb, `salas/${cod}/meta/criadaEm`));
  return snap.exists();
}

export function escutarSala(codigo, callback) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    if (!ouvintesLocais.has(cod)) ouvintesLocais.set(cod, new Set());
    ouvintesLocais.get(cod).add(callback);
    // Disparo imediato com estado atual
    setTimeout(() => callback(lerSalaLocal(cod)), 0);
    return () => {
      const set = ouvintesLocais.get(cod);
      if (set) set.delete(callback);
    };
  }

  const r = fbMod.ref(fbDb, `salas/${cod}`);
  const unsub = fbMod.onValue(r, (snap) => {
    callback(snap.exists() ? snap.val() : null);
  });
  return unsub;
}

export async function atualizarMeta(codigo, patch) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.meta = { ...(sala.meta || {}), ...patch };
    if (patch.config && sala.meta.config) {
      sala.meta.config = { ...sala.meta.config, ...patch.config };
    }
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.update(fbMod.ref(fbDb, `salas/${cod}/meta`), patch);
}

export async function atualizarConfig(codigo, patchConfig) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.meta.config = { ...(sala.meta.config || {}), ...patchConfig };
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.update(fbMod.ref(fbDb, `salas/${cod}/meta/config`), patchConfig);
}

export async function definirRonda(codigo, objetoRonda) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.ronda = objetoRonda;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/ronda`), objetoRonda);
}

export async function atualizarRonda(codigo, patch) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala || !sala.ronda) return;
    sala.ronda = { ...sala.ronda, ...patch };
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.update(fbMod.ref(fbDb, `salas/${cod}/ronda`), patch);
}

export async function atualizarJogadoresTV(codigo, mapaAtualizacoes) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.jogadores = sala.jogadores || {};
    for (const [uid, patch] of Object.entries(mapaAtualizacoes)) {
      if (sala.jogadores[uid]) {
        sala.jogadores[uid] = { ...sala.jogadores[uid], ...patch };
      }
    }
    gravarSalaLocal(cod, sala);
    return;
  }
  const updates = {};
  for (const [uid, patch] of Object.entries(mapaAtualizacoes)) {
    for (const [k, v] of Object.entries(patch)) {
      updates[`salas/${cod}/jogadores/${uid}/${k}`] = v;
    }
  }
  if (Object.keys(updates).length) {
    await fbMod.update(fbMod.ref(fbDb), updates);
  }
}

export async function removerJogador(codigo, uid) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala || !sala.jogadores) return;
    delete sala.jogadores[uid];
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.remove(fbMod.ref(fbDb, `salas/${cod}/jogadores/${uid}`));
}

export async function encerrarSala(codigo) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    gravarSalaLocal(cod, null);
    return;
  }
  await fbMod.remove(fbMod.ref(fbDb, `salas/${cod}`));
}

// ==========================================================================
// AÇÕES DO TELEMÓVEL (ESCRITA ISOLADA NO PRÓPRIO UID)
// ==========================================================================
export async function entrarNaSala(codigo, dadosJogador) {
  const cod = codigo.toUpperCase();
  const registo = {
    uid: meuUid,
    nome: dadosJogador.nome,
    avatar: dadosJogador.avatar,
    cor: dadosJogador.cor,
    pontos: dadosJogador.pontos ?? 0,
    ultimoDelta: 0,
    resumoRonda: "",
    conectado: true,
    entrouEm: dadosJogador.entrouEm ?? Date.now()
  };

  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) throw new Error("SALA_INEXISTENTE");
    sala.jogadores = sala.jogadores || {};
    const existente = sala.jogadores[meuUid];
    sala.jogadores[meuUid] = existente
      ? { ...existente, ...registo, pontos: existente.pontos ?? 0, entrouEm: existente.entrouEm ?? registo.entrouEm }
      : registo;
    gravarSalaLocal(cod, sala);
    return sala.jogadores[meuUid];
  }

  const refJog = fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}`);
  const snap = await fbMod.get(refJog);
  const finalReg = snap.exists()
    ? { ...snap.val(), nome: registo.nome, avatar: registo.avatar, cor: registo.cor, conectado: true }
    : registo;

  await fbMod.set(refJog, finalReg);
  try {
    await fbMod.onDisconnect(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}/conectado`)).set(false);
  } catch {}
  return finalReg;
}

export async function marcarDesconectado(codigo, removerSeLobby = false) {
  const cod = codigo.toUpperCase();
  if (!meuUid) return;
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala || !sala.jogadores || !sala.jogadores[meuUid]) return;
    if (removerSeLobby && sala.meta?.estado === "LOBBY") {
      delete sala.jogadores[meuUid];
    } else {
      sala.jogadores[meuUid].conectado = false;
    }
    gravarSalaLocal(cod, sala);
    return;
  }
  if (removerSeLobby) {
    await fbMod.remove(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}`));
  } else {
    await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}/conectado`), false);
  }
}

export async function enviarResposta(codigo, payload) {
  const cod = codigo.toUpperCase();
  const dado = { ...payload, ts: Date.now() };
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala || !sala.ronda) return;
    sala.ronda.respostas = sala.ronda.respostas || {};
    sala.ronda.respostas[meuUid] = dado;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/ronda/respostas/${meuUid}`), dado);
}

export async function enviarVoto(codigo, payload) {
  const cod = codigo.toUpperCase();
  const dado = { ...payload, ts: Date.now() };
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala || !sala.ronda) return;
    sala.ronda.votos = sala.ronda.votos || {};
    sala.ronda.votos[meuUid] = dado;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/ronda/votos/${meuUid}`), dado);
}

export async function enviarReacao(codigo, emoji, autor) {
  const cod = codigo.toUpperCase();
  const item = { id: gerarIdCurto("reac"), emoji, autor, ts: Date.now() };
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.reacoes = sala.reacoes || {};
    // Manter apenas as últimas 12 reações
    const chaves = Object.keys(sala.reacoes);
    if (chaves.length > 12) delete sala.reacoes[chaves[0]];
    sala.reacoes[item.id] = item;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/reacoes/${item.id}`), item);
}

export async function enviarComandoVip(codigo, tipo, dados = {}) {
  const cod = codigo.toUpperCase();
  const cmd = { id: gerarIdCurto("vip"), tipo, dados, uid: meuUid, ts: Date.now() };
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.comandosVip = cmd;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/comandosVip`), cmd);
}

export function escutarConectividade(callback) {
  if (MODO_LOCAL) {
    callback(true);
    return () => {};
  }
  const refConn = fbMod.ref(fbDb, ".info/connected");
  return fbMod.onValue(refConn, (snap) => callback(Boolean(snap.val())));
}
