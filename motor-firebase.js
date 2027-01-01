// ==========================================================================
// MOTOR FIREBASE + MODO TESTE LOCAL AUTOMÁTICO (BroadcastChannel + Storage)
// ==========================================================================
// Configuração Firebase (partygame-pt). Se apiKey/databaseURL forem limpos,
// ativa automaticamente o modo local (localStorage + BroadcastChannel).
import { AVATARES, CORES_JOGADOR, ACESSORIOS_AVATAR } from "./motor-core.js";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBO-Ti--BzXRMQJ8GZ4FDZicyeBUnYUiZ0",
  authDomain: "partygame-pt.firebaseapp.com",
  databaseURL: "https://partygame-pt-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "partygame-pt",
  storageBucket: "partygame-pt.firebasestorage.app",
  messagingSenderId: "584524937689",
  appId: "1:584524937689:web:800f7bb651ba820ab181c8",
  measurementId: "G-MMKTJ5QPBJ"
};

export const MODO_LOCAL = !FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.databaseURL;

let fbMod = null;
let fbApp = null;
let fbAuth = null;
let fbDb = null;
let meuUid = null;
let slotReacaoIdx = Math.floor(Math.random() * 8);
let offsetServidorMs = 0;
let offsetSubscrito = false;

const CANAL_NOME = "serao_em_familia_local_v1";
const busLocal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CANAL_NOME) : null;
const ouvintesLocais = new Map();

function sanitizarAvatar(av) {
  return AVATARES.includes(av) ? av : AVATARES[0];
}

function sanitizarCor(cor) {
  if (CORES_JOGADOR.includes(cor)) return cor;
  return /^#[0-9a-fA-F]{6}$/.test(String(cor || "")) ? cor : CORES_JOGADOR[0];
}

function sanitizarAcessorio(ac) {
  const validos = ACESSORIOS_AVATAR.map((a) => a.id);
  return validos.includes(ac) ? ac : "nenhum";
}

function chaveSalaLocal(codigo) {
  return `serao_sala_${codigo.toUpperCase()}`;
}

function lerSalaLocal(codigo) {
  try {
    const bruto = localStorage.getItem(chaveSalaLocal(codigo));
    return bruto ? JSON.parse(bruto) : null;
  } catch (e) {
    console.warn("Falha ao ler sala local:", e);
    return null;
  }
}

function gravarSalaLocal(codigo, dados) {
  const cod = codigo.toUpperCase();
  try {
    if (dados === null) {
      localStorage.removeItem(chaveSalaLocal(cod));
    } else {
      localStorage.setItem(chaveSalaLocal(cod), JSON.stringify(dados));
    }
  } catch (e) {
    console.warn("Falha ao gravar sala local:", e);
  }
  notificarOuvintesLocais(cod, dados);
  if (busLocal) {
    busLocal.postMessage({ tipo: "sync", codigo: cod, dados });
  }
}

function filtrarSalaParaConsumidor(dados, comoAnfitriao) {
  if (!dados) return null;
  const copia = structuredClone(dados);
  if (!comoAnfitriao) {
    const meuPriv = copia.privado && meuUid ? copia.privado[meuUid] || null : null;
    delete copia.privado;
    copia.meuPrivado = meuPriv;
  }
  return copia;
}

function notificarOuvintesLocais(codigo, dados) {
  const cod = codigo.toUpperCase();
  const lista = ouvintesLocais.get(cod);
  if (!lista) return;
  for (const entry of lista) {
    try {
      entry.cb(filtrarSalaParaConsumidor(dados, entry.comoAnfitriao));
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
    try {
      const dados = ev.newValue ? JSON.parse(ev.newValue) : null;
      notificarOuvintesLocais(cod, dados);
    } catch (e) {
      console.warn("Erro ao interpretar evento storage:", e);
    }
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

  if (!offsetSubscrito && fbDb) {
    offsetSubscrito = true;
    fbMod.onValue(fbMod.ref(fbDb, ".info/serverTimeOffset"), (snap) => {
      offsetServidorMs = Number(snap.val()) || 0;
    });
  }

  const cred = await fbMod.signInAnonymously(fbAuth);
  meuUid = cred.user.uid;
  return { uid: meuUid, modoLocal: false };
}

export function obterMeuUid() {
  return meuUid;
}

export function agoraServidor() {
  return Date.now() + offsetServidorMs;
}

// ==========================================================================
// PERSISTÊNCIA DE RECONEXÃO
// ==========================================================================
function storageSessao() {
  return MODO_LOCAL ? sessionStorage : localStorage;
}

export function guardarSessao(codigo, dados) {
  const cod = codigo.toUpperCase();
  try {
    storageSessao().setItem(`serao_sessao_${cod}`, JSON.stringify(dados));
    if (!MODO_LOCAL) {
      localStorage.setItem("serao_ultima_sala_mobile", cod);
    }
  } catch (e) {
    console.warn("Sem permissão de armazenamento local:", e);
  }
}

export function obterUltimaSalaMobile() {
  if (MODO_LOCAL) return "";
  try {
    return localStorage.getItem("serao_ultima_sala_mobile") || "";
  } catch {
    return "";
  }
}

export function obterSessaoGuardada(codigo) {
  try {
    const raw = storageSessao().getItem(`serao_sessao_${codigo.toUpperCase()}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.warn("Falha ao ler sessão guardada:", e);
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
// OPERAÇÕES DA SALA (TV + TELEMÓVEIS)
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
    privado: {},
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

export async function obterResumoEntradaSala(codigo) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const s = lerSalaLocal(cod);
    if (!s) return null;
    return { meta: s.meta || {}, jogadores: s.jogadores || {} };
  }
  const [snapMeta, snapJog] = await Promise.all([
    fbMod.get(fbMod.ref(fbDb, `salas/${cod}/meta`)),
    fbMod.get(fbMod.ref(fbDb, `salas/${cod}/jogadores`))
  ]);
  if (!snapMeta.exists()) return null;
  return {
    meta: snapMeta.val() || {},
    jogadores: snapJog.exists() ? snapJog.val() : {}
  };
}

export function escutarSala(codigo, callback, { comoAnfitriao = false } = {}) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    if (!ouvintesLocais.has(cod)) ouvintesLocais.set(cod, new Set());
    const entry = { cb: callback, comoAnfitriao };
    ouvintesLocais.get(cod).add(entry);
    setTimeout(() => callback(filtrarSalaParaConsumidor(lerSalaLocal(cod), comoAnfitriao)), 0);
    return () => {
      const set = ouvintesLocais.get(cod);
      if (set) set.delete(entry);
    };
  }

  // Anfitrião (TV) lê a raiz completa da sala
  if (comoAnfitriao) {
    const r = fbMod.ref(fbDb, `salas/${cod}`);
    return fbMod.onValue(
      r,
      (snap) => {
        callback(snap.exists() ? snap.val() : null);
      },
      (err) => {
        console.warn("Erro no listener RTDB da sala (TV):", err);
        callback(null);
      }
    );
  }

  // Telemóveis lêem apenas nós públicos + o seu próprio nó privado (respeitando RTDB Rules)
  const estado = { meta: null, jogadores: {}, ronda: null, meuPrivado: null };
  let metaCarregada = false;
  let jogadoresCarregado = false;
  let agendado = false;
  let ativo = true;

  const emitir = () => {
    if (!ativo || !metaCarregada) return;
    if (estado.meta && !jogadoresCarregado) return;
    if (agendado) return;
    agendado = true;
    queueMicrotask(() => {
      agendado = false;
      if (!ativo) return;
      callback(estado.meta ? { ...estado } : null);
    });
  };

  const aoErroNo = (no) => (err) => {
    console.warn(`Erro no listener RTDB (${no}):`, err);
    if (no === "meta") {
      metaCarregada = true;
      estado.meta = null;
      emitir();
    } else if (no === "jogadores") {
      jogadoresCarregado = true;
      emitir();
    }
  };

  const unsubs = [
    fbMod.onValue(fbMod.ref(fbDb, `salas/${cod}/meta`), (s) => {
      metaCarregada = true;
      estado.meta = s.exists() ? s.val() : null;
      emitir();
    }, aoErroNo("meta")),
    fbMod.onValue(fbMod.ref(fbDb, `salas/${cod}/jogadores`), (s) => {
      jogadoresCarregado = true;
      estado.jogadores = s.exists() ? s.val() : {};
      emitir();
    }, aoErroNo("jogadores")),
    fbMod.onValue(fbMod.ref(fbDb, `salas/${cod}/ronda`), (s) => {
      estado.ronda = s.exists() ? s.val() : null;
      emitir();
    }, aoErroNo("ronda")),
    fbMod.onValue(fbMod.ref(fbDb, `salas/${cod}/privado/${meuUid}`), (s) => {
      estado.meuPrivado = s.exists() ? s.val() : null;
      emitir();
    }, aoErroNo("privado"))
  ];

  return () => {
    ativo = false;
    unsubs.forEach((u) => { try { u(); } catch {} });
  };
}

export async function atualizarMeta(codigo, patch) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    const configAnterior = sala.meta?.config || {};
    sala.meta = { ...(sala.meta || {}), ...patch };
    if (patch.config) {
      sala.meta.config = { ...configAnterior, ...patch.config };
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

export async function definirRonda(codigo, objetoRonda, mapaPrivado = null) {
  const cod = codigo.toUpperCase();
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.ronda = objetoRonda;
    sala.privado = mapaPrivado || {};
    gravarSalaLocal(cod, sala);
    return;
  }
  const updates = {
    [`salas/${cod}/ronda`]: objetoRonda,
    [`salas/${cod}/privado`]: mapaPrivado || {}
  };
  await fbMod.update(fbMod.ref(fbDb), updates);
}

export async function definirPrivadoJogador(codigo, uid, dados) {
  const cod = codigo.toUpperCase();
  if (!uid) return;
  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.privado = sala.privado || {};
    sala.privado[uid] = dados;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/privado/${uid}`), dados);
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
// AÇÕES DO TELEMÓVEL (ESCRITA ISOLADA + VALIDAÇÃO DE AVATAR/COR)
// ==========================================================================
export async function entrarNaSala(codigo, dadosJogador) {
  const cod = codigo.toUpperCase();
  const nomeLimpo = String(dadosJogador.nome || "Jogador").trim().slice(0, 14);
  const avatarLimpo = sanitizarAvatar(dadosJogador.avatar);
  const corLimpa = sanitizarCor(dadosJogador.cor);
  const acessorioLimpo = sanitizarAcessorio(dadosJogador.acessorio);

  const perfilCliente = {
    uid: meuUid,
    nome: nomeLimpo,
    avatar: avatarLimpo,
    cor: corLimpa,
    acessorio: acessorioLimpo,
    conectado: true
  };

  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) throw new Error("SALA_INEXISTENTE");
    sala.jogadores = sala.jogadores || {};
    const existente = sala.jogadores[meuUid];
    sala.jogadores[meuUid] = existente
      ? { ...existente, ...perfilCliente }
      : { ...perfilCliente, pontos: 0, ultimoDelta: 0, resumoRonda: "", entrouEm: Date.now() };
    gravarSalaLocal(cod, sala);
    return sala.jogadores[meuUid];
  }

  const refJog = fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}`);
  const snap = await fbMod.get(refJog);

  if (snap.exists()) {
    // Em reconexão, o cliente só atualiza campos de perfil/presença (nunca toca em pontos)
    await fbMod.update(refJog, perfilCliente);
  } else {
    await fbMod.set(refJog, {
      ...perfilCliente,
      pontos: 0,
      ultimoDelta: 0,
      resumoRonda: "",
      entrouEm: Date.now()
    });
  }

  iniciarPresencaPersistente(cod);
  return snap.exists() ? { ...snap.val(), ...perfilCliente } : { ...perfilCliente, pontos: 0 };
}

// Presença resiliente: o onDisconnect é de uso único, por isso a cada (re)ligação
// (ex.: ecrã bloqueado/desbloqueado) voltamos a registá-lo e a marcar "conectado".
let cancelarPresenca = null;
export function iniciarPresencaPersistente(cod) {
  if (MODO_LOCAL || !fbMod || !meuUid) return;
  if (cancelarPresenca) cancelarPresenca();
  const refConectado = fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}/conectado`);
  const refConn = fbMod.ref(fbDb, ".info/connected");
  const aplicar = async () => {
    try {
      await fbMod.onDisconnect(refConectado).set(false);
      await fbMod.set(refConectado, true);
    } catch (e) {
      console.warn("Presença não atualizada:", e);
    }
  };
  const unsub = fbMod.onValue(refConn, (snap) => { if (snap.val()) aplicar(); });
  const aoVoltar = () => {
    if (document.visibilityState === "visible") {
      try { fbMod.goOnline(fbDb); } catch {}
      aplicar();
    }
  };
  document.addEventListener("visibilitychange", aoVoltar);
  window.addEventListener("pageshow", aoVoltar);
  window.addEventListener("online", aoVoltar);
  cancelarPresenca = () => {
    unsub();
    document.removeEventListener("visibilitychange", aoVoltar);
    window.removeEventListener("pageshow", aoVoltar);
    window.removeEventListener("online", aoVoltar);
    cancelarPresenca = null;
  };
}

export function pararPresencaPersistente() {
  if (cancelarPresenca) cancelarPresenca();
}

export async function marcarDesconectado(codigo, removerSeLobby = false) {
  const cod = codigo.toUpperCase();
  if (!meuUid) return;
  pararPresencaPersistente();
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
    try {
      await fbMod.onDisconnect(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}/conectado`)).cancel();
    } catch (e) {
      console.warn("Falha ao cancelar onDisconnect:", e);
    }
    await fbMod.remove(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}`));
  } else {
    await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/jogadores/${meuUid}/conectado`), false);
  }
}

export async function enviarResposta(codigo, payload) {
  const cod = codigo.toUpperCase();
  const dado = { ...payload, ts: agoraServidor() };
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
  const dado = { ...payload, ts: agoraServidor() };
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

// Reações com buffer circular de 8 slots fixos (zero crescimento ilimitado no Firebase)
export async function enviarReacao(codigo, emoji, autor) {
  const cod = codigo.toUpperCase();
  const slot = `s_${(slotReacaoIdx++) % 8}`;
  const item = { id: gerarIdCurto("reac"), emoji, autor: String(autor || "").slice(0, 14), ts: agoraServidor() };

  if (MODO_LOCAL) {
    const sala = lerSalaLocal(cod);
    if (!sala) return;
    sala.reacoes = sala.reacoes || {};
    sala.reacoes[slot] = item;
    gravarSalaLocal(cod, sala);
    return;
  }
  await fbMod.set(fbMod.ref(fbDb, `salas/${cod}/reacoes/${slot}`), item);
}

export async function enviarComandoVip(codigo, tipo, dados = {}) {
  const cod = codigo.toUpperCase();
  const cmd = { id: gerarIdCurto("vip"), tipo, dados, uid: meuUid, ts: agoraServidor() };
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

// ==========================================================================
// HISTÓRICO PERSISTENTE DE FRASES/ITENS USADOS (FIREBASE + LOCALSTORAGE)
// ==========================================================================
const PREFIXO_FRASES_LOCAL = "serao_frases_usadas_v1_";

function lerFrasesUsadasLocal(jogoId) {
  try {
    const raw = JSON.parse(localStorage.getItem(`${PREFIXO_FRASES_LOCAL}${jogoId}`) || "[]");
    return Array.isArray(raw) ? raw.filter((v) => typeof v === "string" && v) : [];
  } catch {
    return [];
  }
}

function gravarFrasesUsadasLocal(jogoId, ids) {
  try {
    localStorage.setItem(`${PREFIXO_FRASES_LOCAL}${jogoId}`, JSON.stringify(Array.from(new Set(ids))));
  } catch {}
}

export async function carregarFrasesUsadas(jogoId) {
  const chave = String(jogoId || "").trim();
  if (!chave) return [];
  const locais = lerFrasesUsadasLocal(chave);
  if (MODO_LOCAL || !fbDb || !fbMod) return locais;

  try {
    const snap = await fbMod.get(fbMod.ref(fbDb, `historico/frasesUsadas/${chave}`));
    const remotosObj = snap.exists() ? (snap.val() || {}) : {};
    const remotos = Object.keys(remotosObj).filter((k) => Boolean(remotosObj[k]));
    const uniao = Array.from(new Set([...locais, ...remotos]));
    gravarFrasesUsadasLocal(chave, uniao);
    return uniao;
  } catch (e) {
    console.warn(`Não foi possível ler historico/frasesUsadas/${chave} do Firebase (a usar cache local):`, e);
    return locais;
  }
}

export async function registarFrasesUsadas(jogoId, ids, { limparAntes = false } = {}) {
  const chave = String(jogoId || "").trim();
  const lista = Array.isArray(ids)
    ? Array.from(new Set(ids.map((v) => String(v || "").trim()).filter(Boolean)))
    : [];
  if (!chave || !lista.length) return;

  const locais = limparAntes ? lista : [...lerFrasesUsadasLocal(chave), ...lista];
  gravarFrasesUsadasLocal(chave, locais);

  if (MODO_LOCAL || !fbDb || !fbMod) return;
  try {
    const r = fbMod.ref(fbDb, `historico/frasesUsadas/${chave}`);
    const agora = Date.now();
    const patch = {};
    for (const itemId of lista) patch[itemId] = agora;
    if (limparAntes) {
      await fbMod.set(r, patch);
    } else {
      await fbMod.update(r, patch);
    }
  } catch (e) {
    console.warn(`Não foi possível gravar historico/frasesUsadas/${chave} no Firebase (guardado em cache local):`, e);
  }
}

export async function registarFraseUsada(jogoId, id, opts = {}) {
  return registarFrasesUsadas(jogoId, [id], opts);
}

