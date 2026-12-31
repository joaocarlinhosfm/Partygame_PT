// ==========================================================================
// JOGO 9 — PATRÃO À TUGA (Monopoly Rápido em PT-PT — Tabuleiro 6×6, 20 Casas)
// ==========================================================================
import { escaparHtml, prefereMovimentoReduzido } from "./motor-core.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";
import { agoraServidor } from "./motor-firebase.js";
import {
  montarPatrao3D,
  sincronizarPatrao3D,
  lancarDados3D,
  focarCasa3D,
  mostrarTextoFlutuante3D,
  dispararParticulas3D,
  mostrarCarta3D
} from "./motor-patrao-3d.js";
import { tocarSomPatrao } from "./motor-patrao-sfx.js";

let seqLocalPatrao = 0;
let ultimoDadosChaveTV = "";
let modo3DAtivoTV = false;
let tentandoMontar3D = false;
let propsPainelAbertoMobile = false;
let estadoFxAnteriorTV = null;

const SALDO_INICIAL = 500;

// Deteção de abanão no telemóvel (DeviceMotionEvent com suporte iOS + fallback toque)
let listenerAbanarAtivo = null;
let ultimoAbanarMs = 0;

export function desligarAbanarDados() {
  if (listenerAbanarAtivo) {
    window.removeEventListener("devicemotion", listenerAbanarAtivo);
    listenerAbanarAtivo = null;
  }
}

function ligarAbanarDados(aoAbanar) {
  desligarAbanarDados();
  if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) return false;

  listenerAbanarAtivo = (e) => {
    const acc = e.accelerationIncludingGravity || e.acceleration;
    if (!acc) return;
    const x = acc.x || 0;
    const y = acc.y || 0;
    const z = acc.z || 0;
    const mag = Math.hypot(x, y, z);
    // Força deliberada de abanar (> ~20 m/s² com gravidade incluída)
    if (mag > 20) {
      const agora = Date.now();
      if (agora - ultimoAbanarMs < 1400) return;
      ultimoAbanarMs = agora;
      desligarAbanarDados();
      navigator.vibrate?.([90, 40, 120]);
      aoAbanar();
    }
  };
  window.addEventListener("devicemotion", listenerAbanarAtivo, { passive: true });
  return true;
}

async function pedirPermissaoAbanarSeNecessario() {
  try {
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      await DeviceMotionEvent.requestPermission();
    }
  } catch {}
}

// Mapeamento perimetral tradicional 11×11 (40 casas — 10 de cada lado, 0 = canto inferior direito, sentido horário)
export const CASAS_PATRAO = [
  // Lado Inferior (0 -> 10)
  { id: 0, nome: "Partida", curto: "Partida", tipo: "partida", cor: "#22c55e", icone: "🏁", row: 11, col: 11 },
  { id: 1, nome: "Mouraria", curto: "Mouraria", tipo: "prop", grupo: "castanho", cor: "#92400e", preco: 60, renda: 12, melhoria: 50, row: 11, col: 10 },
  { id: 2, nome: "Cofre", curto: "Cofre", tipo: "carta", cor: "#7c3aed", icone: "🎁", row: 11, col: 9 },
  { id: 3, nome: "Alfama", curto: "Alfama", tipo: "prop", grupo: "castanho", cor: "#92400e", preco: 60, renda: 14, melhoria: 50, row: 11, col: 8 },
  { id: 4, nome: "Imposto (IRS)", curto: "IRS", tipo: "imposto", cor: "#ef4444", valor: 200, icone: "💸", row: 11, col: 7 },
  { id: 5, nome: "Metro de Lisboa", curto: "Metro", tipo: "transp", grupo: "transp", cor: "#0ea5e9", preco: 200, renda: 40, icone: "🚇", row: 11, col: 6 },
  { id: 6, nome: "Costa da Caparica", curto: "Caparica", tipo: "prop", grupo: "azul_claro", cor: "#38bdf8", preco: 100, renda: 20, melhoria: 50, row: 11, col: 5 },
  { id: 7, nome: "Sorte", curto: "Sorte", tipo: "carta", cor: "#f97316", icone: "❓", row: 11, col: 4 },
  { id: 8, nome: "Setúbal", curto: "Setúbal", tipo: "prop", grupo: "azul_claro", cor: "#38bdf8", preco: 100, renda: 22, melhoria: 50, row: 11, col: 3 },
  { id: 9, nome: "Sintra", curto: "Sintra", tipo: "prop", grupo: "azul_claro", cor: "#38bdf8", preco: 120, renda: 24, melhoria: 50, row: 11, col: 2 },
  { id: 10, nome: "Esquadra", curto: "Esquadra", tipo: "esquadra", cor: "#64748b", icone: "🚔", row: 11, col: 1 },

  // Lado Esquerdo (11 -> 20)
  { id: 11, nome: "Bairro Alto", curto: "B. Alto", tipo: "prop", grupo: "rosa", cor: "#ec4899", preco: 140, renda: 28, melhoria: 100, row: 10, col: 1 },
  { id: 12, nome: "EDP / Luz", curto: "Luz", tipo: "transp", grupo: "servicos", cor: "#eab308", preco: 150, renda: 35, icone: "💡", row: 9, col: 1 },
  { id: 13, nome: "Príncipe Real", curto: "P. Real", tipo: "prop", grupo: "rosa", cor: "#ec4899", preco: 140, renda: 28, melhoria: 100, row: 8, col: 1 },
  { id: 14, nome: "Campo de Ourique", curto: "C. Ourique", tipo: "prop", grupo: "rosa", cor: "#ec4899", preco: 160, renda: 32, melhoria: 100, row: 7, col: 1 },
  { id: 15, nome: "Comboios CP", curto: "CP", tipo: "transp", grupo: "transp", cor: "#0ea5e9", preco: 200, renda: 40, icone: "🚆", row: 6, col: 1 },
  { id: 16, nome: "Aveiro", curto: "Aveiro", tipo: "prop", grupo: "laranja", cor: "#f97316", preco: 180, renda: 36, melhoria: 100, row: 5, col: 1 },
  { id: 17, nome: "Cofre", curto: "Cofre", tipo: "carta", cor: "#7c3aed", icone: "🎁", row: 4, col: 1 },
  { id: 18, nome: "Coimbra", curto: "Coimbra", tipo: "prop", grupo: "laranja", cor: "#f97316", preco: 180, renda: 36, melhoria: 100, row: 3, col: 1 },
  { id: 19, nome: "Braga", curto: "Braga", tipo: "prop", grupo: "laranja", cor: "#f97316", preco: 200, renda: 40, melhoria: 100, row: 2, col: 1 },
  { id: 20, nome: "Férias no Algarve", curto: "Algarve", tipo: "algarve", cor: "#f59e0b", icone: "🏖️", row: 1, col: 1 },

  // Lado Superior (21 -> 30)
  { id: 21, nome: "Nazaré", curto: "Nazaré", tipo: "prop", grupo: "vermelho", cor: "#ef4444", preco: 220, renda: 44, melhoria: 150, row: 1, col: 2 },
  { id: 22, nome: "Sorte", curto: "Sorte", tipo: "carta", cor: "#f97316", icone: "❓", row: 1, col: 3 },
  { id: 23, nome: "Guimarães", curto: "Guimarães", tipo: "prop", grupo: "vermelho", cor: "#ef4444", preco: 220, renda: 44, melhoria: 150, row: 1, col: 4 },
  { id: 24, nome: "Évora", curto: "Évora", tipo: "prop", grupo: "vermelho", cor: "#ef4444", preco: 240, renda: 48, melhoria: 150, row: 1, col: 5 },
  { id: 25, nome: "Elétrico 28", curto: "Elét. 28", tipo: "transp", grupo: "transp", cor: "#0ea5e9", preco: 200, renda: 40, icone: "🚋", row: 1, col: 6 },
  { id: 26, nome: "Vilamoura", curto: "Vilamoura", tipo: "prop", grupo: "amarelo", cor: "#eab308", preco: 260, renda: 52, melhoria: 150, row: 1, col: 7 },
  { id: 27, nome: "Portimão", curto: "Portimão", tipo: "prop", grupo: "amarelo", cor: "#eab308", preco: 260, renda: 52, melhoria: 150, row: 1, col: 8 },
  { id: 28, nome: "Águas de Portugal", curto: "Água", tipo: "transp", grupo: "servicos", cor: "#06b6d4", preco: 150, renda: 35, icone: "💧", row: 1, col: 9 },
  { id: 29, nome: "Tavira", curto: "Tavira", tipo: "prop", grupo: "amarelo", cor: "#eab308", preco: 280, renda: 56, melhoria: 150, row: 1, col: 10 },
  { id: 30, nome: "Vais p/ Esquadra", curto: "Preso!", tipo: "ir_esquadra", cor: "#dc2626", icone: "🚨", row: 1, col: 11 },

  // Lado Direito (31 -> 39)
  { id: 31, nome: "Ribeira do Porto", curto: "Ribeira", tipo: "prop", grupo: "verde", cor: "#16a34a", preco: 300, renda: 60, melhoria: 200, row: 2, col: 11 },
  { id: 32, nome: "Foz do Douro", curto: "Foz", tipo: "prop", grupo: "verde", cor: "#16a34a", preco: 300, renda: 60, melhoria: 200, row: 3, col: 11 },
  { id: 33, nome: "Cofre", curto: "Cofre", tipo: "carta", cor: "#7c3aed", icone: "🎁", row: 4, col: 11 },
  { id: 34, nome: "Matosinhos", curto: "Matosinhos", tipo: "prop", grupo: "verde", cor: "#16a34a", preco: 320, renda: 64, melhoria: 200, row: 5, col: 11 },
  { id: 35, nome: "Aeroporto", curto: "Aeroporto", tipo: "transp", grupo: "transp", cor: "#0ea5e9", preco: 200, renda: 40, icone: "✈️", row: 6, col: 11 },
  { id: 36, nome: "Sorte", curto: "Sorte", tipo: "carta", cor: "#f97316", icone: "❓", row: 7, col: 11 },
  { id: 37, nome: "Chiado", curto: "Chiado", tipo: "prop", grupo: "azul_escuro", cor: "#1d4ed8", preco: 350, renda: 70, melhoria: 200, row: 8, col: 11 },
  { id: 38, nome: "Taxa de Luxo", curto: "Luxo", tipo: "imposto", cor: "#ef4444", valor: 100, icone: "💎", row: 9, col: 11 },
  { id: 39, nome: "Av. da Liberdade", curto: "Avenida", tipo: "prop", grupo: "azul_escuro", cor: "#1d4ed8", preco: 400, renda: 80, melhoria: 200, row: 10, col: 11 }
];

const NIVEIS_INFO = [
  { nome: "Terreno", icone: "", mult: 1.0 },
  { nome: "Tasca", icone: "🏠", mult: 1.8 },
  { nome: "Restaurante", icone: "🍽️", mult: 2.6 },
  { nome: "Hotel", icone: "🏨", mult: 3.6 }
];

const CARTAS_SORTE_AZAR = [
  { id: "s1", tipo: "sorte", titulo: "Reembolso do IRS", desc: "A Autoridade Tributária finalmente acertou! Recebes 200 €.", acao: "receber", valor: 200 },
  { id: "s2", tipo: "sorte", titulo: "Nota no Casaco", desc: "Encontraste 100 € no casaco de inverno. Hoje há jantar!", acao: "receber", valor: 100 },
  { id: "s3", tipo: "sorte", titulo: "Primo na Câmara", desc: "Guardas 1 passe grátis para sair da Esquadra quando precisares.", acao: "passe_esquadra" },
  { id: "s4", tipo: "sorte", titulo: "Bónus da Empresa", desc: "Recebes 50 € de cada jogador da sala!", acao: "receber_todos", valor: 50 },
  { id: "s5", tipo: "sorte", titulo: "Avança até à Partida", desc: "Boleia vip até ao início! Recebes 200 €.", acao: "ir_partida" },
  { id: "s6", tipo: "sorte", titulo: "Férias no Algarve", desc: "Ganhaste um passatempo de rádio! Vais direto para o pote do Algarve.", acao: "ir_algarve" },
  { id: "s7", tipo: "sorte", titulo: "Raspadinha Premiada", desc: "Saíram 150 € na raspadinha do quiosque!", acao: "receber", valor: 150 },
  { id: "s8", tipo: "sorte", titulo: "Vendeu a Bicicleta", desc: "Negócio rápido no OLX! Recebes 120 €.", acao: "receber", valor: 120 },

  { id: "a1", tipo: "azar", titulo: "Excesso de Velocidade", desc: "Radar na A1! Pagas 100 € para o pote do Algarve.", acao: "pagar_pote", valor: 100 },
  { id: "a2", tipo: "azar", titulo: "Pagar a Ronda de Café", desc: "Pastéis de nata e cafés para todos: pagas 40 € a cada jogador.", acao: "pagar_todos", valor: 40 },
  { id: "a3", tipo: "azar", titulo: "Obra Surpresa", desc: "Infiltração no telhado! Pagas 40 € por cada melhoria tua.", acao: "pagar_obras", valor: 40 },
  { id: "a4", tipo: "azar", titulo: "Direto para a Esquadra", desc: "Estacionaste em segunda fila à frente da PSP. Sem passar na Partida!", acao: "ir_esquadra" },
  { id: "a5", tipo: "azar", titulo: "Reboque Levou o Carro", desc: "A EMEL não perdoa! Recuas 3 casas.", acao: "recuar", valor: 3 },
  { id: "a6", tipo: "azar", titulo: "Jantar no Mexicano", desc: "A comida estava picante demais. Pagas 80 € na farmácia.", acao: "pagar_pote", valor: 80 },
  { id: "a7", tipo: "azar", titulo: "Fatura da Luz", desc: "Aquecedor ligado a noite toda! Pagas 110 € para o pote.", acao: "pagar_pote", valor: 110 },
  { id: "a8", tipo: "azar", titulo: "Multa do Passe", desc: "Esqueceste-te de validar o bilhete! Pagas 60 € para o pote.", acao: "pagar_pote", valor: 60 }
];

const EVENTOS_GLOBAIS = [
  { id: "epoca_alta", titulo: "Época Alta", icone: "☀️", desc: "Todas as rendas valem 2× nesta ronda!" },
  { id: "saldo_obras", titulo: "Saldo de Obras", icone: "🔨", desc: "Melhorias com 50% de desconto nesta ronda!" },
  { id: "inspecao", titulo: "Inspeção das Finanças", icone: "🕵️", desc: "Quem tem mais dinheiro paga 100 € ao pote do Algarve!" },
  { id: "greve_transp", titulo: "Greve dos Transportes", icone: "🚧", desc: "Metro e CP não cobram renda nesta ronda!" },
  { id: "subsidios", titulo: "Chuva de Subsídios", icone: "💶", desc: "Todos os jogadores recebem +100 €!" }
];

function fmtEur(n) {
  return `${Math.round(n || 0)} €`;
}

function rolarDados() {
  return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
}

function contarDoGrupo(propriedades, grupo, uid) {
  return CASAS_PATRAO.filter((c) => c.grupo === grupo && propriedades[c.id]?.dono === uid).length;
}

function totalDoGrupo(grupo) {
  return CASAS_PATRAO.filter((c) => c.grupo === grupo).length;
}

function calcularRendaCasa(casa, propEstado, propriedades, eventoAtivo) {
  if (!propEstado || !propEstado.dono) return 0;
  if (casa.tipo === "transp") {
    if (eventoAtivo?.id === "greve_transp") return 0;
    const qtd = contarDoGrupo(propriedades, "transp", propEstado.dono);
    const base = qtd >= 2 ? 90 : casa.renda;
    return eventoAtivo?.id === "epoca_alta" ? base * 2 : base;
  }
  const nivel = Math.max(0, Math.min(3, propEstado.nivel || 0));
  const temPar = contarDoGrupo(propriedades, casa.grupo, propEstado.dono) >= totalDoGrupo(casa.grupo);
  let val = casa.renda * (temPar ? 2 : 1) * NIVEIS_INFO[nivel].mult;
  if (eventoAtivo?.id === "epoca_alta") val *= 2;
  return Math.round(val / 5) * 5;
}

function calcularPatrimonio(uid, st) {
  let total = st.saldos[uid] || 0;
  for (const casa of CASAS_PATRAO) {
    if (!casa.preco) continue;
    const p = st.propriedades[casa.id];
    if (p && p.dono === uid) {
      total += casa.preco;
      total += Math.round((p.nivel || 0) * (casa.melhoria || 0) * 0.5);
    }
  }
  return total;
}

function clonarPublico(st, extras = {}) {
  return {
    versao: 1,
    poteAlgarve: st.poteAlgarve,
    ordemTurnos: [...st.ordemTurnos],
    indiceTurno: st.indiceTurno,
    jogadorAtualUid: st.ordemTurnos[st.indiceTurno] || "",
    saldos: { ...st.saldos },
    posicoes: { ...st.posicoes },
    presos: { ...st.presos },
    cartasSaida: { ...st.cartasSaida },
    propriedades: JSON.parse(JSON.stringify(st.propriedades)),
    dados: st.dados ? [...st.dados] : null,
    casaDestaqueId: st.casaDestaqueId ?? -1,
    eventoAtivo: st.eventoAtivo || null,
    cartaAtual: st.cartaAtual || null,
    leilao: st.leilao ? { ...st.leilao } : null,
    avisoCentro: st.avisoCentro || "",
    ...extras
  };
}

function garantirSessaoPatrao(sessaoJogo, jogadoresLista, reiniciar = false) {
  if (!sessaoJogo.patrao || reiniciar) {
    sessaoJogo.patrao = {
      poteAlgarve: 0,
      saldos: {},
      posicoes: {},
      presos: {},
      cartasSaida: {},
      propriedades: {},
      patrimonioAnterior: {}
    };
  }
  const p = sessaoJogo.patrao;
  for (const j of jogadoresLista) {
    if (p.saldos[j.uid] === undefined) p.saldos[j.uid] = SALDO_INICIAL;
    if (p.posicoes[j.uid] === undefined) p.posicoes[j.uid] = 0;
    if (p.presos[j.uid] === undefined) p.presos[j.uid] = 0;
    if (p.cartasSaida[j.uid] === undefined) p.cartasSaida[j.uid] = 0;
    if (p.patrimonioAnterior[j.uid] === undefined) p.patrimonioAnterior[j.uid] = SALDO_INICIAL;
  }
  return p;
}

function renderFaceDado(valor) {
  const mapa = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };
  const pips = mapa[valor] || [4];
  let html = "";
  for (let i = 0; i < 9; i++) {
    html += `<span class="pt-pip ${pips.includes(i) ? "is-on" : ""}"></span>`;
  }
  return `<div class="pt-dado" aria-label="Dado ${valor}">${html}</div>`;
}

export const JOGO_PATRAO_TUGA = {
  id: "patrao_tuga",
  nome: "Patrão à Tuga",
  gerenciaProprioFluxoTV: true,

  obterTotalRondas(config) {
    const r = Number(config.totalRondas || 12);
    return Math.min(16, Math.max(12, r));
  },

  deveMostrarTabela(rondaNum) {
    // Mostra a classificação apenas a meio (ronda 6); nas outras segue direto para manter a emoção no tabuleiro 3D
    return rondaNum === 6;
  },

  prepararRonda({ numero, totalRondas, config, jogadoresLista, sessaoJogo }) {
    const ativos = jogadoresLista.filter((j) => j.conectado !== false);
    const p = garantirSessaoPatrao(sessaoJogo, jogadoresLista, numero === 1);
    const ordemTurnos = ativos.map((j) => j.uid);
    const eFinal = numero === totalRondas;
    const eventoAtivo = numero >= 3 && numero % 3 === 0
      ? EVENTOS_GLOBAIS[Math.floor(Math.random() * EVENTOS_GLOBAIS.length)]
      : null;

    const estadoLocalTV = {
      numero,
      totalRondas,
      eFinal,
      config,
      sessaoJogo,
      poteAlgarve: p.poteAlgarve,
      ordemTurnos,
      indiceTurno: 0,
      saldos: { ...p.saldos },
      posicoes: { ...p.posicoes },
      presos: { ...p.presos },
      cartasSaida: { ...p.cartasSaida },
      propriedades: JSON.parse(JSON.stringify(p.propriedades)),
      dados: null,
      casaDestaqueId: -1,
      eventoAtivo,
      cartaAtual: null,
      leilao: null,
      avisoCentro: eventoAtivo ? `${eventoAtivo.icone} ${eventoAtivo.titulo}!` : `Ronda ${numero} de ${totalRondas}`,
      ultimoSeqPorUid: {},
      aProcessar: false,
      rondaConcluida: false,
      fase: "PT_INTRO",
      leilaoRestanteMs: 0,
      leilaoUltimoTickMs: 0,
      passouLeilaoSet: new Set(),
      duplosSeguidos: 0,
      jogaOutraVez: false
    };

    return {
      mapaPrivado: {},
      estadoLocalTV,
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: "PT_INTRO",
        terminaEm: agoraServidor() + 3000,
        duracaoSeg: 3,
        perguntaId: `patrao_r${numero}`,
        dadosPublicos: clonarPublico(estadoLocalTV),
        respostas: {},
        votos: {}
      }
    };
  },

  persistirSessao(st) {
    if (!st?.sessaoJogo?.patrao) return;
    st.sessaoJogo.patrao.poteAlgarve = st.poteAlgarve;
    st.sessaoJogo.patrao.saldos = { ...st.saldos };
    st.sessaoJogo.patrao.posicoes = { ...st.posicoes };
    st.sessaoJogo.patrao.presos = { ...st.presos };
    st.sessaoJogo.patrao.cartasSaida = { ...st.cartasSaida };
    st.sessaoJogo.patrao.propriedades = JSON.parse(JSON.stringify(st.propriedades));
  },

  cobrarComLiquidacao(st, uid, valor, credorUid = null) {
    let divida = Math.round(valor);
    if (divida <= 0) return 0;

    let pago = 0;
    const disponivel = st.saldos[uid] || 0;
    if (disponivel >= divida) {
      st.saldos[uid] = disponivel - divida;
      pago = divida;
    } else {
      // Bancarrota simpática: liquida primeiro propriedades sem melhoria (70% do valor)
      const minhas = CASAS_PATRAO
        .filter((c) => c.preco && st.propriedades[c.id]?.dono === uid)
        .sort((a, b) => (st.propriedades[a.id].nivel || 0) - (st.propriedades[b.id].nivel || 0));

      let saldoTmp = disponivel;
      for (const casa of minhas) {
        if (saldoTmp >= divida) break;
        const prop = st.propriedades[casa.id];
        const reembolso = Math.round(casa.preco * 0.7 + (prop.nivel || 0) * (casa.melhoria || 0) * 0.5);
        saldoTmp += reembolso;
        delete st.propriedades[casa.id];
      }
      pago = Math.max(0, Math.min(divida, saldoTmp));
      st.saldos[uid] = Math.max(0, saldoTmp - divida);
    }

    if (credorUid && credorUid !== uid) {
      st.saldos[credorUid] = (st.saldos[credorUid] || 0) + pago;
    } else if (!credorUid) {
      st.poteAlgarve += pago;
    }
    return pago;
  },

  async publicar(ctx, fase, duracaoMs = 0) {
    const st = ctx.estadoLocal;
    st.fase = fase;
    this.persistirSessao(st);
    const patch = {
      fase,
      dadosPublicos: clonarPublico(st)
    };
    if (duracaoMs > 0) {
      patch.terminaEm = agoraServidor() + duracaoMs;
      patch.duracaoSeg = Math.max(1, Math.ceil(duracaoMs / 1000));
    }
    await ctx.atualizarRonda(patch);
  },

  iniciarRondaTV(ctx) {
    const st = ctx.estadoLocal;
    const gen = ctx.timers.geracao;
    ctx.ocultarTimer();
    const salaInicial = ctx.obterSala();
    if (salaInicial?.ronda) {
      this.renderTV(ctx.palcoJogo || document.getElementById("tv-palco-jogo"), salaInicial);
    }
    ctx.toze.falarEvento("pt_inicio", { ronda: st.numero });

    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || st.rondaConcluida) return;
      if (st.eventoAtivo) {
        await this.aplicarEventoGlobal(ctx);
        ctx.timers.agendar(() => {
          if (ctx.timers.geracao !== gen || st.rondaConcluida) return;
          this.iniciarTurnoAtual(ctx);
        }, 3800);
      } else {
        await this.iniciarTurnoAtual(ctx);
      }
    }, 2800);
  },

  async aplicarEventoGlobal(ctx) {
    const st = ctx.estadoLocal;
    const ev = st.eventoAtivo;
    if (!ev) return;
    const sala = ctx.obterSala();
    const jogadores = sala?.jogadores || {};

    if (ev.id === "inspecao") {
      let maisRicoUid = "";
      let maxSaldo = -1;
      for (const uid of st.ordemTurnos) {
        if ((st.saldos[uid] || 0) > maxSaldo) {
          maxSaldo = st.saldos[uid] || 0;
          maisRicoUid = uid;
        }
      }
      if (maisRicoUid) {
        this.cobrarComLiquidacao(st, maisRicoUid, 100, null);
        st.avisoCentro = `${ev.icone} ${ev.titulo}: ${jogadores[maisRicoUid]?.nome || "Líder"} pagou 100 € ao pote!`;
      }
    } else if (ev.id === "subsidios") {
      for (const uid of st.ordemTurnos) st.saldos[uid] = (st.saldos[uid] || 0) + 100;
      st.avisoCentro = `${ev.icone} ${ev.titulo}: +100 € para todos!`;
    } else {
      st.avisoCentro = `${ev.icone} ${ev.titulo}: ${ev.desc}`;
    }

    ctx.audio.tocar("revelar");
    ctx.toze.falarEvento("pt_evento", { titulo: ev.titulo });
    await this.publicar(ctx, "PT_EVENTO", 3800);
  },

  async iniciarTurnoAtual(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.rondaConcluida) return;
    const gen = ctx.timers.geracao;

    if (st.indiceTurno >= st.ordemTurnos.length) {
      await this.concluirRonda(ctx);
      return;
    }

    const uid = st.ordemTurnos[st.indiceTurno];
    const sala = ctx.obterSala();
    const jog = sala?.jogadores?.[uid];
    if (!jog || jog.conectado === false) {
      st.indiceTurno += 1;
      await this.iniciarTurnoAtual(ctx);
      return;
    }

    st.cartaAtual = null;
    st.leilao = null;
    st.casaDestaqueId = st.posicoes[uid] ?? 0;

    if ((st.presos[uid] || 0) > 0) {
      st.avisoCentro = `🚔 ${jog.nome} está na Esquadra!`;
      await this.publicar(ctx, "PT_PRESO", 12000);
      ctx.timers.agendar(() => {
        if (ctx.timers.geracao !== gen || st.fase !== "PT_PRESO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
        this.processarAcaoPreso(ctx, uid, "DUPLO");
      }, 12200);
      return;
    }

    st.avisoCentro = `🎲 Vez de ${jog.nome} lançar os dados!`;
    await this.publicar(ctx, "PT_LANCAR", 12000);
    ctx.timers.agendar(() => {
      if (ctx.timers.geracao !== gen || st.fase !== "PT_LANCAR" || st.ordemTurnos[st.indiceTurno] !== uid) return;
      this.processarLancamento(ctx, uid);
    }, 12200);
  },

  async processarAcaoPreso(ctx, uid, escolha) {
    const st = ctx.estadoLocal;
    if (st.aProcessar || st.fase !== "PT_PRESO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
    st.aProcessar = true;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";

    try {
      if (escolha === "CARTA" && (st.cartasSaida[uid] || 0) > 0) {
        st.cartasSaida[uid] -= 1;
        st.presos[uid] = 0;
        st.avisoCentro = `🃏 ${nome} usou o Primo na Câmara e saiu grátis!`;
        ctx.audio.tocar("verdade");
        st.aProcessar = false;
        await this.processarLancamento(ctx, uid);
        return;
      }

      if (escolha === "FIANCA" && (st.saldos[uid] || 0) >= 50) {
        this.cobrarComLiquidacao(st, uid, 50, null);
        st.presos[uid] = 0;
        st.avisoCentro = `💸 ${nome} pagou 50 € de fiança e saiu!`;
        ctx.audio.tocar("moeda");
        st.aProcessar = false;
        await this.processarLancamento(ctx, uid);
        return;
      }

      // Tentar duplo
      const [d1, d2] = rolarDados();
      st.dados = [d1, d2];
      if (d1 === d2) {
        st.presos[uid] = 0;
        st.avisoCentro = `🎉 Duplo (${d1}+${d2})! ${nome} escapou da Esquadra!`;
        ctx.audio.tocar("verdade");
        await this.moverJogador(ctx, uid, d1 + d2);
      } else {
        st.presos[uid] = Math.max(0, (st.presos[uid] || 1) - 1);
        if (st.presos[uid] === 0) {
          this.cobrarComLiquidacao(st, uid, 50, null);
          st.avisoCentro = `Sem duplo (${d1}+${d2}). ${nome} pagou 50 € e fica livre!`;
        } else {
          st.avisoCentro = `Sem duplo (${d1}+${d2}). ${nome} continua na Esquadra.`;
        }
        ctx.audio.tocar("erro");
        await this.publicar(ctx, "PT_MOVER", 2400);
        this.agendarProximoTurno(ctx, 2500);
      }
    } finally {
      st.aProcessar = false;
    }
  },

  async processarLancamento(ctx, uid) {
    const st = ctx.estadoLocal;
    if (st.aProcessar || (st.fase !== "PT_LANCAR" && st.fase !== "PT_PRESO") || st.ordemTurnos[st.indiceTurno] !== uid) return;
    st.aProcessar = true;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";
    try {
      const [d1, d2] = rolarDados();
      st.dados = [d1, d2];
      const eDuplo = d1 === d2;

      if (eDuplo) {
        st.duplosSeguidos = (st.duplosSeguidos || 0) + 1;
        if (st.duplosSeguidos >= 3) {
          // 3 duplos seguidos -> direto para a Esquadra
          st.duplosSeguidos = 0;
          st.jogaOutraVez = false;
          st.posicoes[uid] = 10;
          st.casaDestaqueId = 10;
          st.presos[uid] = 2;
          st.avisoCentro = `🚨 3 duplos seguidos! ${nome} foi direto para a Esquadra!`;
          ctx.audio.tocar("erro");
          ctx.toze.falarEvento("pt_prisao", { nome });
          await this.publicar(ctx, "PT_MOVER", 2800);
          this.agendarProximoTurno(ctx, 2900);
          return;
        }
        st.jogaOutraVez = true;
      } else {
        st.duplosSeguidos = 0;
        st.jogaOutraVez = false;
      }

      ctx.audio.tocar("clique");
      await this.moverJogador(ctx, uid, d1 + d2);
    } finally {
      st.aProcessar = false;
    }
  },

  async moverJogador(ctx, uid, passos) {
    const st = ctx.estadoLocal;
    const gen = ctx.timers.geracao;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";

    const posAntiga = st.posicoes[uid] || 0;
    const novaPos = (posAntiga + passos) % CASAS_PATRAO.length;
    const passouPartida = posAntiga + passos >= CASAS_PATRAO.length;
    st.posicoes[uid] = novaPos;
    st.casaDestaqueId = novaPos;

    let msgExtra = "";
    if (passouPartida) {
      const bonus = novaPos === 0 ? 300 : 200;
      st.saldos[uid] = (st.saldos[uid] || 0) + bonus;
      msgExtra = ` (+${bonus} € Partida!)`;
      ctx.audio.tocar("moeda");
    }

    const casa = CASAS_PATRAO[novaPos];
    const tempoMovimentoMs = Math.max(4600, 2350 + passos * 260);
    const duploTxt = st.jogaOutraVez ? " · DUPLO (joga outra vez!)" : "";
    st.avisoCentro = `${nome} tirou ${passos} e caiu em ${casa.nome}${msgExtra}${duploTxt}`;
    await this.publicar(ctx, "PT_MOVER", tempoMovimentoMs);

    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || st.rondaConcluida) return;
      await this.resolverCasa(ctx, uid, casa);
    }, tempoMovimentoMs + 120);
  },

  calcularValorOPA(casa, prop, propriedades, uid) {
    if (!casa || !casa.preco || !prop || !prop.dono || prop.dono === uid) return 0;
    if ((prop.nivel || 0) > 0) return 0;
    if (casa.tipo === "prop" && casa.grupo) {
      const qtdDono = contarDoGrupo(propriedades, casa.grupo, prop.dono);
      if (qtdDono >= totalDoGrupo(casa.grupo)) return 0; // Não permite OPA em monopólio fechado
    }
    return Math.round((casa.preco * 1.5) / 5) * 5;
  },

  async resolverCasa(ctx, uid, casa) {
    const st = ctx.estadoLocal;
    const gen = ctx.timers.geracao;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";

    if (casa.tipo === "partida" || casa.tipo === "esquadra") {
      this.agendarProximoTurno(ctx, 1800);
      return;
    }

    if (casa.tipo === "algarve") {
      const premio = st.poteAlgarve;
      if (premio > 0) {
        st.saldos[uid] = (st.saldos[uid] || 0) + premio;
        st.poteAlgarve = 0;
        st.avisoCentro = `🏖️ ${nome} limpou o pote de Férias no Algarve: +${fmtEur(premio)}!`;
        ctx.audio.tocar("verdade");
        ctx.fx.lancarConfetis(45);
      } else {
        st.avisoCentro = `🏖️ ${nome} está de férias no Algarve (pote vazio).`;
      }
      await this.publicar(ctx, "PT_MOVER", 2400);
      this.agendarProximoTurno(ctx, 2500);
      return;
    }

    if (casa.tipo === "ir_esquadra") {
      st.duplosSeguidos = 0;
      st.jogaOutraVez = false;
      st.posicoes[uid] = 10;
      st.casaDestaqueId = 10;
      st.presos[uid] = 2;
      st.avisoCentro = `🚨 ${nome} foi direto para a Esquadra!`;
      ctx.audio.tocar("erro");
      ctx.toze.falarEvento("pt_prisao", { nome });
      await this.publicar(ctx, "PT_MOVER", 2800);
      this.agendarProximoTurno(ctx, 2900);
      return;
    }

    if (casa.tipo === "imposto") {
      const pago = this.cobrarComLiquidacao(st, uid, casa.valor, null);
      st.avisoCentro = `💸 ${nome} pagou ${fmtEur(pago)} de ${casa.nome} (→ Pote Algarve).`;
      ctx.audio.tocar("erro");
      await this.publicar(ctx, "PT_MOVER", 2400);
      this.agendarProximoTurno(ctx, 2500);
      return;
    }

    if (casa.tipo === "carta") {
      await this.puxarCarta(ctx, uid);
      return;
    }

    // Propriedade ou transporte
    const prop = st.propriedades[casa.id];
    if (!prop || !prop.dono) {
      st.avisoCentro = `${casa.nome} está à venda por ${fmtEur(casa.preco)}!`;
      await this.publicar(ctx, "PT_DECISAO", 15000);
      ctx.timers.agendar(() => {
        if (ctx.timers.geracao !== gen || st.fase !== "PT_DECISAO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
        st.avisoCentro = `${nome} deixou passar ${casa.nome}.`;
        this.agendarProximoTurno(ctx, 400);
      }, 15200);
      return;
    }

    if (prop.dono === uid) {
      const podeMelhorar = casa.tipo === "prop" && (prop.nivel || 0) < 3;
      if (podeMelhorar) {
        const custo = this.obterCustoMelhoria(casa, st.eventoAtivo);
        st.avisoCentro = `${nome} pode melhorar ${casa.nome} por ${fmtEur(custo)}!`;
        await this.publicar(ctx, "PT_DECISAO", 15000);
        ctx.timers.agendar(() => {
          if (ctx.timers.geracao !== gen || st.fase !== "PT_DECISAO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
          this.agendarProximoTurno(ctx, 400);
        }, 15200);
      } else {
        st.avisoCentro = `${nome} está na sua propriedade ${casa.nome}.`;
        await this.publicar(ctx, "PT_MOVER", 1600);
        this.agendarProximoTurno(ctx, 1700);
      }
      return;
    }

    // Pagar renda a outro jogador
    const renda = calcularRendaCasa(casa, prop, st.propriedades, st.eventoAtivo);
    const donoNome = sala?.jogadores?.[prop.dono]?.nome || "Dono";
    let pago = 0;
    if (renda <= 0) {
      st.avisoCentro = `🚧 Greve! ${nome} não pagou renda em ${casa.nome}!`;
    } else {
      pago = this.cobrarComLiquidacao(st, uid, renda, prop.dono);
      st.avisoCentro = `💶 ${nome} pagou ${fmtEur(pago)} de renda a ${donoNome}!`;
      ctx.audio.tocar("moeda");
      ctx.toze.falarEvento("pt_renda", { nome, dono: donoNome, valor: fmtEur(pago) });
    }

    // Oportunidade de Compra Forçada (OPA 1,5×) se rival não tem monopólio nem melhorias
    const valorOPA = this.calcularValorOPA(casa, prop, st.propriedades, uid);
    if (valorOPA > 0 && (st.saldos[uid] || 0) >= valorOPA) {
      st.avisoCentro = `${pago > 0 ? `Pagou ${fmtEur(pago)}. ` : ""}${nome} pode fazer OPA a ${casa.nome} por ${fmtEur(valorOPA)}!`;
      await this.publicar(ctx, "PT_DECISAO", 12000);
      ctx.timers.agendar(() => {
        if (ctx.timers.geracao !== gen || st.fase !== "PT_DECISAO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
        this.agendarProximoTurno(ctx, 400);
      }, 12200);
      return;
    }

    await this.publicar(ctx, "PT_MOVER", 2800);
    this.agendarProximoTurno(ctx, 2900);
  },

  obterCustoMelhoria(casa, eventoAtivo) {
    if (!casa?.melhoria) return 0;
    return eventoAtivo?.id === "saldo_obras" ? Math.round(casa.melhoria * 0.5) : casa.melhoria;
  },

  async puxarCarta(ctx, uid) {
    const st = ctx.estadoLocal;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";
    const carta = CARTAS_SORTE_AZAR[Math.floor(Math.random() * CARTAS_SORTE_AZAR.length)];
    st.cartaAtual = carta;

    if (carta.acao === "receber") {
      st.saldos[uid] = (st.saldos[uid] || 0) + carta.valor;
    } else if (carta.acao === "passe_esquadra") {
      st.cartasSaida[uid] = (st.cartasSaida[uid] || 0) + 1;
    } else if (carta.acao === "receber_todos") {
      for (const outro of st.ordemTurnos) {
        if (outro !== uid) this.cobrarComLiquidacao(st, outro, carta.valor, uid);
      }
    } else if (carta.acao === "ir_partida") {
      st.posicoes[uid] = 0;
      st.casaDestaqueId = 0;
      st.saldos[uid] = (st.saldos[uid] || 0) + 200;
    } else if (carta.acao === "ir_algarve") {
      st.posicoes[uid] = 20;
      st.casaDestaqueId = 20;
      if (st.poteAlgarve > 0) {
        st.saldos[uid] = (st.saldos[uid] || 0) + st.poteAlgarve;
        st.poteAlgarve = 0;
      }
    } else if (carta.acao === "pagar_pote") {
      this.cobrarComLiquidacao(st, uid, carta.valor, null);
    } else if (carta.acao === "pagar_todos") {
      for (const outro of st.ordemTurnos) {
        if (outro !== uid) this.cobrarComLiquidacao(st, uid, carta.valor, outro);
      }
    } else if (carta.acao === "pagar_obras") {
      let qtd = 0;
      for (const c of CASAS_PATRAO) {
        if (st.propriedades[c.id]?.dono === uid) qtd += st.propriedades[c.id].nivel || 0;
      }
      if (qtd > 0) this.cobrarComLiquidacao(st, uid, qtd * carta.valor, null);
    } else if (carta.acao === "ir_esquadra") {
      st.duplosSeguidos = 0;
      st.jogaOutraVez = false;
      st.posicoes[uid] = 10;
      st.casaDestaqueId = 10;
      st.presos[uid] = 2;
    } else if (carta.acao === "recuar") {
      const nova = (st.posicoes[uid] - carta.valor + CASAS_PATRAO.length) % CASAS_PATRAO.length;
      st.posicoes[uid] = nova;
      st.casaDestaqueId = nova;
    }

    st.avisoCentro = `${carta.tipo === "sorte" ? "✨ Sorte" : "😬 Azar"}: ${carta.titulo}`;
    ctx.audio.tocar(carta.tipo === "sorte" ? "verdade" : "erro");
    ctx.toze.falarEvento(carta.tipo === "sorte" ? "pt_sorte" : "pt_azar", { nome, titulo: carta.titulo });
    await this.publicar(ctx, "PT_CARTA", 5200);
    this.agendarProximoTurno(ctx, 5400);
  },

  async processarDecisao(ctx, uid, acao) {
    const st = ctx.estadoLocal;
    if (st.aProcessar || st.fase !== "PT_DECISAO" || st.ordemTurnos[st.indiceTurno] !== uid) return;
    st.aProcessar = true;
    const sala = ctx.obterSala();
    const nome = sala?.jogadores?.[uid]?.nome || "Jogador";
    const casa = CASAS_PATRAO[st.posicoes[uid]];

    try {
      if (!casa || (!casa.preco && casa.tipo !== "prop")) {
        this.agendarProximoTurno(ctx, 300);
        return;
      }

      const prop = st.propriedades[casa.id];
      if (!prop || !prop.dono) {
        if (acao === "COMPRAR" && (st.saldos[uid] || 0) >= casa.preco) {
          st.saldos[uid] -= casa.preco;
          st.propriedades[casa.id] = { dono: uid, nivel: 0 };
          st.avisoCentro = `🏠 ${nome} comprou ${casa.nome} por ${fmtEur(casa.preco)}!`;
          ctx.audio.tocar("moeda");
          ctx.toze.falarEvento("pt_compra", { nome, casa: casa.nome });
          await this.publicar(ctx, "PT_MOVER", 2000);
          this.agendarProximoTurno(ctx, 2100);
        } else if (acao === "LEILOAR") {
          st.aProcessar = false;
          await this.iniciarLeilaoRelampago(ctx, casa);
        } else {
          st.avisoCentro = `${nome} deixou passar ${casa.nome}.`;
          await this.publicar(ctx, "PT_MOVER", 1200);
          this.agendarProximoTurno(ctx, 1300);
        }
        return;
      }

      if (prop.dono && prop.dono !== uid && acao === "OPA") {
        const valorOPA = this.calcularValorOPA(casa, prop, st.propriedades, uid);
        if (valorOPA > 0 && (st.saldos[uid] || 0) >= valorOPA) {
          const antigoDono = prop.dono;
          const antigoNome = sala?.jogadores?.[antigoDono]?.nome || "Rival";
          st.saldos[uid] -= valorOPA;
          st.saldos[antigoDono] = (st.saldos[antigoDono] || 0) + valorOPA;
          st.propriedades[casa.id] = { dono: uid, nivel: 0 };
          st.avisoCentro = `🔥 OPA! ${nome} comprou ${casa.nome} a ${antigoNome} por ${fmtEur(valorOPA)}!`;
          ctx.audio.tocar("verdade");
          ctx.fx.lancarConfetis(30);
          ctx.toze.falarEvento("pt_compra", { nome, casa: casa.nome });
          await this.publicar(ctx, "PT_MOVER", 2400);
          this.agendarProximoTurno(ctx, 2500);
          return;
        }
      }

      if (prop.dono === uid && acao === "MELHORAR" && casa.tipo === "prop" && (prop.nivel || 0) < 3) {
        const custo = this.obterCustoMelhoria(casa, st.eventoAtivo);
        if ((st.saldos[uid] || 0) >= custo) {
          st.saldos[uid] -= custo;
          prop.nivel = (prop.nivel || 0) + 1;
          const nv = NIVEIS_INFO[prop.nivel];
          st.avisoCentro = `${nv.icone} ${nome} construiu ${nv.nome} em ${casa.nome}!`;
          ctx.audio.tocar("verdade");
          if (prop.nivel === 3) {
            ctx.fx.lancarConfetis(40);
            ctx.toze.falarEvento("pt_hotel", { nome, casa: casa.nome });
          }
          await this.publicar(ctx, "PT_MOVER", 2200);
          this.agendarProximoTurno(ctx, 2300);
          return;
        }
      }

      this.agendarProximoTurno(ctx, 300);
    } finally {
      st.aProcessar = false;
    }
  },

  async iniciarLeilaoRelampago(ctx, casa) {
    const st = ctx.estadoLocal;
    const base = Math.round((casa.preco * 0.5) / 10) * 10;
    st.passouLeilaoSet = new Set();
    st.leilao = {
      casaId: casa.id,
      casaNome: casa.nome,
      cor: casa.cor,
      lanceMin: base,
      lanceAtual: 0,
      licitadorUid: "",
      licitadorNome: ""
    };
    st.leilaoRestanteMs = 10000;
    st.leilaoUltimoTickMs = performance.now();
    st.avisoCentro = `🔨 Leilão Relâmpago: ${casa.nome} (base ${fmtEur(base)})!`;
    ctx.audio.tocar("martelo");
    ctx.toze.falarEvento("pt_leilao", { casa: casa.nome });
    await this.publicar(ctx, "PT_LEILAO", 10000);
    if (st.rondaConcluida || st.fase !== "PT_LEILAO" || !st.leilao) return;
    this.iniciarLoopLeilao(ctx);
  },

  iniciarLoopLeilao(ctx) {
    const st = ctx.estadoLocal;
    const gen = ctx.timers.geracao;

    const tick = async () => {
      if (ctx.timers.geracao !== gen || st.fase !== "PT_LEILAO" || !st.leilao || st.rondaConcluida) return;
      if (ctx.obterSala()?.meta?.pausado) {
        st.leilaoUltimoTickMs = performance.now();
        ctx.timers.agendar(tick, 200);
        return;
      }
      const agora = performance.now();
      const dt = Math.min(400, Math.max(0, agora - st.leilaoUltimoTickMs));
      st.leilaoUltimoTickMs = agora;
      st.leilaoRestanteMs = Math.max(0, st.leilaoRestanteMs - dt);

      if (st.leilaoRestanteMs <= 0) {
        await this.fecharLeilaoRelampago(ctx);
        return;
      }
      ctx.timers.agendar(tick, 200);
    };
    ctx.timers.agendar(tick, 200);
  },

  async fecharLeilaoRelampago(ctx) {
    const st = ctx.estadoLocal;
    const l = st.leilao;
    if (!l) return;
    st.leilao = null;

    if (l.licitadorUid && (st.saldos[l.licitadorUid] || 0) >= l.lanceAtual) {
      st.saldos[l.licitadorUid] -= l.lanceAtual;
      st.propriedades[l.casaId] = { dono: l.licitadorUid, nivel: 0 };
      st.avisoCentro = `🔨 Vendido! ${l.licitadorNome} levou ${l.casaNome} por ${fmtEur(l.lanceAtual)}!`;
      ctx.audio.tocar("martelo");
      ctx.fx.lancarConfetis(30);
    } else {
      st.avisoCentro = `Sem lances! ${l.casaNome} continua livre.`;
    }
    await this.publicar(ctx, "PT_MOVER", 2600);
    this.agendarProximoTurno(ctx, 2700);
  },

  agendarProximoTurno(ctx, delayMs) {
    const st = ctx.estadoLocal;
    const gen = ctx.timers.geracao;
    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || st.rondaConcluida) return;
      const uidAtual = st.ordemTurnos[st.indiceTurno];
      const preso = (st.presos[uidAtual] || 0) > 0;
      if (st.jogaOutraVez && !preso) {
        st.jogaOutraVez = false;
        await this.iniciarTurnoAtual(ctx);
        return;
      }
      st.duplosSeguidos = 0;
      st.jogaOutraVez = false;
      st.indiceTurno += 1;
      await this.iniciarTurnoAtual(ctx);
    }, delayMs);
  },

  async aoSaltarFase(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.rondaConcluida) return false;
    ctx.timers.limparTudo();

    if (st.fase === "PT_LEILAO" && st.leilao) {
      await this.fecharLeilaoRelampago(ctx);
      return true;
    }

    if (st.fase === "PT_INTRO" || st.fase === "PT_EVENTO") {
      await this.iniciarTurnoAtual(ctx);
      return true;
    }

    if (st.indiceTurno >= st.ordemTurnos.length - 1) {
      await this.concluirRonda(ctx);
      return true;
    }

    st.duplosSeguidos = 0;
    st.jogaOutraVez = false;
    st.indiceTurno += 1;
    await this.iniciarTurnoAtual(ctx);
    return true;
  },

  async concluirRonda(ctx) {
    const st = ctx.estadoLocal;
    if (st.rondaConcluida) return;
    st.rondaConcluida = true;
    this.persistirSessao(st);

    const sala = ctx.obterSala();
    const jogadores = sala?.jogadores || {};
    const prevMap = st.sessaoJogo.patrao.patrimonioAnterior || {};
    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};

    for (const j of Object.values(jogadores)) {
      const atual = calcularPatrimonio(j.uid, st);
      const ant = prevMap[j.uid] ?? SALDO_INICIAL;
      const delta = atual - ant;
      prevMap[j.uid] = atual;
      pontosGanhos[j.uid] = delta;
      const numProps = CASAS_PATRAO.filter((c) => st.propriedades[c.id]?.dono === j.uid).length;
      resumos[j.uid] = `Património: ${fmtEur(atual)} (${numProps} props)`;
      estatisticasDelta[j.uid] = { patraoProps: numProps };
    }

    try {
      await ctx.aplicarPontosRonda({ pontosGanhos, resumos, estatisticasDelta });
    } catch (e) {
      console.error("Erro ao aplicar pontos Patrão à Tuga:", e);
    }

    estadoFxAnteriorTV = null;
    ctx.mostrarTabelaIntermedia();
  },

  aoAtualizarTV(ctx, sala) {
    const st = ctx.estadoLocal;
    if (!st || st.rondaConcluida || !sala?.ronda) return;

    const pub = sala.ronda.dadosPublicos || {};
    const chaveTV = `${sala.ronda.numero}|${sala.ronda.fase}|${pub.jogadorAtualUid || ""}|${pub.casaDestaqueId ?? -1}|${pub.poteAlgarve || 0}|${pub.avisoCentro || ""}|${(pub.dados || []).join(",")}|${pub.leilao?.lanceAtual || 0}|${JSON.stringify(pub.posicoes || {})}|${JSON.stringify(pub.propriedades || {})}|${JSON.stringify(pub.saldos || {})}`;
    if (st.ultimaChaveTV !== chaveTV) {
      st.ultimaChaveTV = chaveTV;
      this.renderTV(ctx.palcoJogo || document.getElementById("tv-palco-jogo"), sala);
    }

    const respostas = sala.ronda.respostas;
    if (!respostas) return;

    for (const [uid, r] of Object.entries(respostas)) {
      if (!r || !r.seq || (st.ultimoSeqPorUid[uid] || 0) >= r.seq) continue;
      st.ultimoSeqPorUid[uid] = r.seq;

      if (r.tipo === "LANCAR" && st.fase === "PT_LANCAR" && uid === st.ordemTurnos[st.indiceTurno]) {
        this.processarLancamento(ctx, uid);
      } else if (r.tipo === "PRESO" && st.fase === "PT_PRESO" && uid === st.ordemTurnos[st.indiceTurno]) {
        this.processarAcaoPreso(ctx, uid, r.escolha);
      } else if (r.tipo === "DECISAO" && st.fase === "PT_DECISAO" && uid === st.ordemTurnos[st.indiceTurno]) {
        this.processarDecisao(ctx, uid, r.acao);
      } else if (r.tipo === "LEILAO_LANCE" && st.fase === "PT_LEILAO" && st.leilao) {
        if (st.leilao.licitadorUid === uid) continue;
        const inc = Math.max(20, Number(r.incremento) || 20);
        const novoLance = st.leilao.lanceAtual === 0 ? st.leilao.lanceMin : st.leilao.lanceAtual + inc;
        if ((st.saldos[uid] || 0) >= novoLance) {
          st.leilao.lanceAtual = novoLance;
          st.leilao.licitadorUid = uid;
          st.leilao.licitadorNome = sala.jogadores?.[uid]?.nome || "Jogador";
          if (st.leilaoRestanteMs < 2000) st.leilaoRestanteMs = 2800;
          ctx.audio.tocar("moeda");
          this.publicar(ctx, "PT_LEILAO", Math.ceil(st.leilaoRestanteMs)).catch(() => {});
        }
      }
    }
  },

  calcularPremios(ordenados) {
    const campeao = ordenados[0] || { avatar: "🎩", nome: "?", pontos: 0 };
    const vice = ordenados[1] || campeao;
    return [
      { titulo: "🎩 Magnata do Bairro", avatar: campeao.avatar, nome: campeao.nome, detalhe: `Dominou Portugal com ${campeao.pontos || 0} pts` },
      { titulo: "🏠 Rei das Tascas", avatar: vice.avatar, nome: vice.nome, detalhe: "Sempre pronto a cobrar renda!" }
    ];
  },

  renderTV(container, sala) {
    if (!container || !sala?.ronda) return;
    const pub = sala.ronda.dadosPublicos || {};
    const jogadores = sala.jogadores || {};
    const listaJog = Object.values(jogadores).filter((j) => j.conectado !== false);
    const props = pub.propriedades || {};
    const posicoes = pub.posicoes || {};
    const saldos = pub.saldos || {};
    const atualUid = pub.jogadorAtualUid || "";
    const fase = sala.ronda.fase;

    const casasHtml = CASAS_PATRAO.map((casa) => {
      const p = props[casa.id];
      const dono = p?.dono ? jogadores[p.dono] : null;
      const nivel = p?.nivel || 0;
      const peoes = listaJog.filter((j) => (posicoes[j.uid] ?? 0) === casa.id);
      const isDestaque = pub.casaDestaqueId === casa.id;
      return `
        <div class="pt-casa ${casa.tipo !== "prop" && casa.tipo !== "transp" ? "is-especial" : ""} ${isDestaque ? "is-destaque" : ""}" style="grid-row:${casa.row};grid-column:${casa.col};--cor-casa:${casa.cor}">
          <div class="pt-casa-topo" style="background:${casa.cor}"></div>
          <div class="pt-casa-corpo">
            <span class="pt-casa-nome">${casa.icone ? `${casa.icone} ` : ""}${escaparHtml(casa.curto)}</span>
            ${casa.preco ? `<span class="pt-casa-preco mono-tabular">${casa.preco}€</span>` : ""}
            ${nivel > 0 ? `<span class="pt-casa-nivel">${NIVEIS_INFO[nivel].icone.repeat(1)} Nv.${nivel}</span>` : ""}
            ${dono ? `<span class="pt-dono-ponto" style="background:${escaparHtml(dono.cor || "#facc15")}" title="${escaparHtml(dono.nome)}"></span>` : ""}
          </div>
          ${peoes.length ? `
            <div class="pt-peoes">
              ${peoes.map((j) => `
                <div class="pt-peao ${j.uid === atualUid ? "is-vez" : ""}" style="--cor-peao:${escaparHtml(j.cor || "#ff4d6d")}">
                  ${avatar3dMiniHtml(j, "avatar-3d-pill")}
                </div>
              `).join("")}
            </div>
          ` : ""}
        </div>
      `;
    }).join("");

    let centroHtml = "";
    if (fase === "PT_LEILAO" && pub.leilao) {
      centroHtml = `
        <div class="pt-centro-card is-leilao">
          <span class="badge-dobro">LEILÃO RELÂMPAGO</span>
          <h3 class="titulo-cartao">${escaparHtml(pub.leilao.casaNome)}</h3>
          <div class="pt-leilao-valor mono-tabular">${fmtEur(pub.leilao.lanceAtual || pub.leilao.lanceMin)}</div>
          <p class="texto-apoio">${pub.leilao.licitadorNome ? `Líder: <strong>${escaparHtml(pub.leilao.licitadorNome)}</strong>` : "Abre o primeiro lance!"}</p>
        </div>
      `;
    } else if (fase === "PT_CARTA" && pub.cartaAtual) {
      centroHtml = `
        <div class="pt-centro-card is-${escaparHtml(pub.cartaAtual.tipo)}">
          <span class="badge-aviso">${pub.cartaAtual.tipo === "sorte" ? "✨ SORTE" : "😬 AZAR"}</span>
          <h3 class="titulo-cartao">${escaparHtml(pub.cartaAtual.titulo)}</h3>
          <p class="texto-apoio">${escaparHtml(pub.cartaAtual.desc)}</p>
        </div>
      `;
    } else if (pub.eventoAtivo && fase === "PT_EVENTO") {
      centroHtml = `
        <div class="pt-centro-card is-evento">
          <span class="badge-dobro">${pub.eventoAtivo.icone} EVENTO GLOBAL</span>
          <h3 class="titulo-cartao">${escaparHtml(pub.eventoAtivo.titulo)}</h3>
          <p class="texto-apoio">${escaparHtml(pub.eventoAtivo.desc)}</p>
        </div>
      `;
    } else {
      centroHtml = `
        <div class="pt-centro-info">
          <div class="pt-dados-wrap">
            ${pub.dados ? renderFaceDado(pub.dados[0]) + renderFaceDado(pub.dados[1]) : ""}
          </div>
          <p class="pt-aviso-centro">${escaparHtml(pub.avisoCentro || "")}</p>
          <span class="badge-aviso">🏖️ Pote Algarve: ${fmtEur(pub.poteAlgarve || 0)}</span>
        </div>
      `;
    }

    // Só cria o shell uma vez para nunca destruir o contexto WebGL do tabuleiro 3D
    let layout = container.querySelector(".pt-layout-3d");
    if (!layout) {
      modo3DAtivoTV = false;
      tentandoMontar3D = false;
      ultimoDadosChaveTV = "";
      estadoFxAnteriorTV = null;
      container.innerHTML = `
        <div class="pt-layout pt-layout-3d">
          <div class="pt-palco-3d-wrap">
            <canvas id="pt-canvas-3d" class="pt-canvas-3d" aria-label="Tabuleiro 3D Patrão à Tuga"></canvas>
            <div class="pt-tabuleiro-fallback is-oculto" id="pt-tabuleiro-fallback"></div>
            <div class="pt-hud-overlay" id="pt-hud-overlay"></div>
          </div>
        </div>
      `;
      layout = container.querySelector(".pt-layout-3d");
    }

    const canvas3d = layout.querySelector("#pt-canvas-3d");
    const fallbackEl = layout.querySelector("#pt-tabuleiro-fallback");
    const hudOverlay = layout.querySelector("#pt-hud-overlay");
    const jogadorVez = jogadores[atualUid];

    // Atualizar HUD central/superior sobre o 3D (sem barra lateral direita para maximizar o tabuleiro)
    if (hudOverlay) {
      hudOverlay.innerHTML = (fase === "PT_LEILAO" || fase === "PT_CARTA" || fase === "PT_EVENTO")
        ? centroHtml
        : `<div class="pt-hud-barra-topo">
             ${jogadorVez ? `<span class="pt-hud-vez" style="--cor-jog:${escaparHtml(jogadorVez.cor || "#ff4d6d")}">${escaparHtml(jogadorVez.nome)}</span>` : ""}
             <span class="pt-aviso-hud">${escaparHtml(pub.avisoCentro || "")}</span>
             <span class="badge-aviso">🏖️ Pote Algarve: ${fmtEur(pub.poteAlgarve || 0)}</span>
           </div>`;
    }

    const sincronizarCena = () => {
      let atrasoSaltoMs = 0;
      if (pub.dados && pub.dados.length === 2 && fase === "PT_MOVER") {
        const chaveDados = `${sala.ronda.numero}|${atualUid}|${pub.dados.join(",")}|${posicoes[atualUid] ?? 0}`;
        if (chaveDados !== ultimoDadosChaveTV) {
          ultimoDadosChaveTV = chaveDados;
          lancarDados3D(pub.dados[0], pub.dados[1]);
          atrasoSaltoMs = 2150;
        }
      }
      sincronizarPatrao3D({
        jogadores,
        posicoes,
        propriedades: props,
        destaqueId: pub.casaDestaqueId ?? -1,
        atualUid,
        atrasoSaltoMs
      });

      // Deteção de eventos para feedback visual 3D + efeitos sonoros
      const presosAtuais = pub.presos || {};
      const chaveCarta = (fase === "PT_CARTA" && pub.cartaAtual)
        ? `${sala.ronda.numero}|${pub.cartaAtual.tipo}|${pub.cartaAtual.titulo}`
        : "";
      const niveisAtuais = {};
      for (const [cid, p] of Object.entries(props)) {
        niveisAtuais[cid] = p?.nivel || 0;
      }

      if (estadoFxAnteriorTV) {
        const ant = estadoFxAnteriorTV;
        let tocouCaixa = false;

        // 1. Variações de saldo (+200 € / -120 € + chuva de moedas + caixa registadora)
        for (const uid of Object.keys(saldos)) {
          const novo = saldos[uid] ?? SALDO_INICIAL;
          const antigo = ant.saldos[uid] ?? novo;
          const delta = novo - antigo;
          if (delta === 0) continue;
          const casaRef = posicoes[uid] ?? (pub.casaDestaqueId >= 0 ? pub.casaDestaqueId : -1);
          if (delta > 0) {
            mostrarTextoFlutuante3D(casaRef, `+${fmtEur(delta)}`, "#34d399");
            if (delta >= 150) dispararParticulas3D(casaRef, "moedas");
            if (!tocouCaixa) {
              tocarSomPatrao("caixa");
              tocouCaixa = true;
            }
          } else {
            mostrarTextoFlutuante3D(casaRef, `${fmtEur(delta)}`, "#f87171");
            if (Math.abs(delta) >= 40) dispararParticulas3D(casaRef, "moedas");
            if (!tocouCaixa && Math.abs(delta) >= 20) {
              tocarSomPatrao("caixa");
              tocouCaixa = true;
            }
          }
        }

        // 2. Hotel construído (nível 3) -> fanfarra + confete + texto
        for (const [cid, nv] of Object.entries(niveisAtuais)) {
          const nvAnt = ant.niveis[cid] ?? 0;
          if (nv >= 3 && nvAnt < 3) {
            const idNum = Number(cid);
            mostrarTextoFlutuante3D(idNum, "HOTEL!", "#facc15");
            dispararParticulas3D(idNum, "confete");
            tocarSomPatrao("hotel");
          }
        }

        // 3. Jogador enviado para a Esquadra -> sirene + alerta
        for (const [uid, voltas] of Object.entries(presosAtuais)) {
          if (voltas > 0 && !(ant.presos[uid] > 0)) {
            mostrarTextoFlutuante3D(10, "PRESO!", "#f87171");
            tocarSomPatrao("sirene");
            break;
          }
        }

        // 4. Fecho de leilão -> martelo + confete
        if (ant.fase === "PT_LEILAO" && fase !== "PT_LEILAO") {
          const casaLeilao = ant.casaDestaqueId >= 0 ? ant.casaDestaqueId : -1;
          tocarSomPatrao("martelo");
          dispararParticulas3D(casaLeilao, "confete");
          mostrarTextoFlutuante3D(casaLeilao, "VENDIDO!", "#facc15");
        }

        // 5. Carta 3D de Sorte / Azar a voar e virar no centro
        if (chaveCarta && chaveCarta !== ant.chaveCarta) {
          mostrarCarta3D(pub.cartaAtual);
        }
      }

      estadoFxAnteriorTV = {
        fase,
        saldos: { ...saldos },
        presos: { ...presosAtuais },
        niveis: niveisAtuais,
        casaDestaqueId: pub.casaDestaqueId ?? -1,
        chaveCarta
      };

      if (fase === "PT_DECISAO" && pub.casaDestaqueId >= 0) {
        focarCasa3D(pub.casaDestaqueId);
      }
    };

    const mostrarFallback2D = () => {
      canvas3d?.classList.add("is-oculto");
      if (fallbackEl) {
        fallbackEl.classList.remove("is-oculto");
        fallbackEl.innerHTML = `<div class="pt-tabuleiro">${casasHtml}<div class="pt-centro">${centroHtml}</div></div>`;
        hidratarAvatares3D(fallbackEl);
      }
    };

    if (prefereMovimentoReduzido()) {
      mostrarFallback2D();
      return;
    }

    if (modo3DAtivoTV) {
      sincronizarCena();
    } else if (!tentandoMontar3D && canvas3d) {
      tentandoMontar3D = true;
      montarPatrao3D(canvas3d, CASAS_PATRAO).then((ok) => {
        tentandoMontar3D = false;
        modo3DAtivoTV = ok;
        if (ok) {
          fallbackEl?.classList.add("is-oculto");
          canvas3d.classList.remove("is-oculto");
          sincronizarCena();
        } else {
          mostrarFallback2D();
        }
      });
    }
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta }) {
    desligarAbanarDados();
    const pub = sala.ronda?.dadosPublicos || {};
    const fase = sala.ronda?.fase || "";
    const souVez = pub.jogadorAtualUid === meuUid;
    const saldos = pub.saldos || {};
    const meuSaldo = saldos[meuUid] ?? SALDO_INICIAL;
    const props = pub.propriedades || {};
    const minhasProps = CASAS_PATRAO.filter((c) => props[c.id]?.dono === meuUid);
    const patrimonio = calcularPatrimonio(meuUid, { saldos, propriedades: props });
    const estouPreso = ((pub.presos || {})[meuUid] || 0) > 0;
    const temPasse = ((pub.cartasSaida || {})[meuUid] || 0) > 0;

    const enviarCmd = (payload) => {
      desligarAbanarDados();
      const seqSala = sala.ronda?.respostas?.[meuUid]?.seq || 0;
      seqLocalPatrao = Math.max(seqLocalPatrao, seqSala) + 1;
      aoEnviarResposta({ ...payload, seq: seqLocalPatrao, ts: agoraServidor() });
    };

    const gruposMap = new Map();
    for (const casa of minhasProps) {
      const g = casa.grupo || casa.tipo || "outros";
      if (!gruposMap.has(g)) gruposMap.set(g, { cor: casa.cor || "#64748b", casas: [] });
      gruposMap.get(g).casas.push(casa);
    }

    const NOMES_GRUPO = {
      castanho: "Castanho",
      azul_claro: "Azul Claro",
      rosa: "Rosa",
      laranja: "Laranja",
      vermelho: "Vermelho",
      amarelo: "Amarelo",
      verde: "Verde",
      azul_escuro: "Azul Escuro",
      transp: "Transportes",
      servicos: "Serviços"
    };

    const gavetaPropsHtml = minhasProps.length
      ? [...gruposMap.entries()].map(([g, info]) => {
          const totalG = totalDoGrupo(g);
          const completo = totalG > 0 && info.casas.length >= totalG;
          return `
            <div class="pt-grupo-card" style="--cor-grupo:${escaparHtml(info.cor)}">
              <div class="pt-grupo-cab">
                <span>${escaparHtml(NOMES_GRUPO[g] || g)}</span>
                <span class="pt-grupo-estado ${completo ? "is-completo" : ""}">${completo ? "✓ Completo" : `${info.casas.length}/${totalG}`}</span>
              </div>
              ${info.casas.map((c) => {
                const p = props[c.id] || {};
                const nv = p.nivel || 0;
                const rendaAtual = calcularRendaCasa(c, p, props, pub.eventoAtivo);
                return `
                  <div class="pt-grupo-item">
                    <span class="pt-grupo-item-nome">${escaparHtml(c.nome)}</span>
                    <span class="pt-grupo-item-meta mono-tabular">
                      ${nv > 0 ? `<span class="pt-nivel-tag">${escaparHtml(NIVEIS_INFO[nv]?.nome || `Nv.${nv}`)}</span>` : ""}
                      <span>${c.grupo === "servicos" ? "Dados×" : fmtEur(rendaAtual)}</span>
                    </span>
                  </div>
                `;
              }).join("")}
            </div>
          `;
        }).join("")
      : `<p class="nota-discreta">Ainda não tens propriedades. Compra ou licita no leilão!</p>`;

    const resumoHtml = `
      <div class="pt-mob-carteira">
        <div class="pt-mob-carteira-topo">
          <div class="pt-mob-saldo-bloco">
            <span class="pt-mob-rotulo">Saldo</span>
            <span class="pt-mob-saldo-valor mono-tabular">${fmtEur(meuSaldo)}</span>
          </div>
          <div class="pt-mob-patrimonio">
            <span class="pt-mob-rotulo">Património</span>
            <strong class="mono-tabular">${fmtEur(patrimonio)}</strong>
          </div>
        </div>
        <div class="pt-mob-carteira-badges">
          <span class="pt-mob-badge">${minhasProps.length} prop.</span>
          ${estouPreso ? `<span class="pt-mob-badge is-preso">🚔 Na Esquadra</span>` : ""}
          ${temPasse ? `<span class="pt-mob-badge is-passe">🃏 Passe Esquadra</span>` : ""}
        </div>
      </div>
    `;

    const painelPropsHtml = (abertoPadrao = false) => {
      const aberto = abertoPadrao || propsPainelAbertoMobile;
      return `
        <div class="pt-mob-props-secao">
          <button type="button" class="pt-mob-props-toggle" id="btn-pt-toggle-props" aria-expanded="${aberto ? "true" : "false"}">
            <span>As minhas propriedades (${minhasProps.length})</span>
            <span>${aberto ? "▲" : "▼"}</span>
          </button>
          <div class="pt-mob-props-gaveta ${aberto ? "" : "is-oculto"}" id="pt-mob-props-gaveta">
            ${gavetaPropsHtml}
          </div>
        </div>
      `;
    };

    const ligarToggleProps = () => {
      const btn = container.querySelector("#btn-pt-toggle-props");
      const gaveta = container.querySelector("#pt-mob-props-gaveta");
      if (!btn || !gaveta) return;
      btn.addEventListener("click", () => {
        propsPainelAbertoMobile = !propsPainelAbertoMobile;
        gaveta.classList.toggle("is-oculto", !propsPainelAbertoMobile);
        btn.setAttribute("aria-expanded", propsPainelAbertoMobile ? "true" : "false");
        const seta = btn.querySelector("span:last-child");
        if (seta) seta.textContent = propsPainelAbertoMobile ? "▲" : "▼";
      });
    };

    if (fase === "PT_LEILAO" && pub.leilao) {
      const l = pub.leilao;
      const prox20 = l.lanceAtual === 0 ? l.lanceMin : l.lanceAtual + 20;
      const prox50 = l.lanceAtual === 0 ? l.lanceMin : l.lanceAtual + 50;
      container.innerHTML = `
        <div class="pt-mob-box">
          ${resumoHtml}
          <span class="badge-dobro">LEILÃO RELÂMPAGO</span>
          <h2 class="titulo-cartao">${escaparHtml(l.casaNome)}</h2>
          <div class="pt-leilao-valor mono-tabular">${fmtEur(l.lanceAtual || l.lanceMin)}</div>
          <div class="pt-mob-grid">
            <button type="button" class="btn btn-primario btn-lg" id="btn-pt-l20" ${meuSaldo < prox20 ? "disabled" : ""}>+20 € (${fmtEur(prox20)})</button>
            <button type="button" class="btn btn-secundario btn-lg" id="btn-pt-l50" ${meuSaldo < prox50 ? "disabled" : ""}>+50 € (${fmtEur(prox50)})</button>
          </div>
          ${painelPropsHtml(false)}
        </div>
      `;
      ligarToggleProps();
      container.querySelector("#btn-pt-l20")?.addEventListener("click", () => {
        navigator.vibrate?.(45);
        enviarCmd({ tipo: "LEILAO_LANCE", incremento: 20 });
      });
      container.querySelector("#btn-pt-l50")?.addEventListener("click", () => {
        navigator.vibrate?.(60);
        enviarCmd({ tipo: "LEILAO_LANCE", incremento: 50 });
      });
      return;
    }

    if (souVez && fase === "PT_PRESO") {
      container.innerHTML = `
        <div class="pt-mob-box">
          ${resumoHtml}
          <h2 class="titulo-cartao">🚔 Estás na Esquadra!</h2>
          <p class="nota-discreta">Abana o telemóvel para tentar duplo ou escolhe abaixo:</p>
          <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-pt-fianca" ${meuSaldo < 50 ? "disabled" : ""}>Pagar fiança (50 €)</button>
          <button type="button" class="btn btn-secundario btn-lg btn-full" id="btn-pt-duplo">Tentar duplo</button>
          ${temPasse ? `<button type="button" class="btn btn-ghost btn-full" id="btn-pt-passe">Usar Primo na Câmara</button>` : ""}
          ${painelPropsHtml(false)}
        </div>
      `;
      ligarToggleProps();
      ligarAbanarDados(() => enviarCmd({ tipo: "PRESO", escolha: "DUPLO" }));
      container.querySelector("#btn-pt-fianca")?.addEventListener("click", () => enviarCmd({ tipo: "PRESO", escolha: "FIANCA" }));
      container.querySelector("#btn-pt-duplo")?.addEventListener("click", async () => {
        await pedirPermissaoAbanarSeNecessario();
        enviarCmd({ tipo: "PRESO", escolha: "DUPLO" });
      });
      container.querySelector("#btn-pt-passe")?.addEventListener("click", () => enviarCmd({ tipo: "PRESO", escolha: "CARTA" }));
      return;
    }

    if (souVez && fase === "PT_LANCAR") {
      const suportaSensor = typeof window !== "undefined" && "DeviceMotionEvent" in window;
      container.innerHTML = `
        <div class="pt-mob-box">
          ${resumoHtml}
          <h2 class="titulo-cartao">É a tua vez!</h2>
          ${suportaSensor ? `<span class="badge-aviso">Abana o telemóvel para lançar os dados 3D!</span>` : ""}
          <button type="button" class="btn btn-primario btn-lg btn-full pt-btn-lancar" id="btn-pt-lancar">Lançar dados</button>
          ${painelPropsHtml(false)}
        </div>
      `;
      ligarToggleProps();
      ligarAbanarDados(() => enviarCmd({ tipo: "LANCAR" }));
      container.querySelector("#btn-pt-lancar")?.addEventListener("click", async () => {
        await pedirPermissaoAbanarSeNecessario();
        navigator.vibrate?.(70);
        enviarCmd({ tipo: "LANCAR" });
      });
      return;
    }

    if (souVez && fase === "PT_DECISAO") {
      const casa = CASAS_PATRAO[(pub.posicoes || {})[meuUid] ?? 0];
      const prop = props[casa?.id];
      const eLivre = !prop || !prop.dono;
      if (eLivre && casa?.preco) {
        container.innerHTML = `
          <div class="pt-mob-box">
            ${resumoHtml}
            <h2 class="titulo-cartao">${escaparHtml(casa.nome)}</h2>
            <p class="texto-apoio">Preço: <strong>${fmtEur(casa.preco)}</strong> · Renda base: ${fmtEur(casa.renda)}</p>
            <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-pt-comprar" ${meuSaldo < casa.preco ? "disabled" : ""}>Comprar (${fmtEur(casa.preco)})</button>
            <button type="button" class="btn btn-secundario btn-full" id="btn-pt-leiloar">Mandar a leilão</button>
            <button type="button" class="btn btn-ghost btn-full" id="btn-pt-passar">Passar (não comprar)</button>
            ${painelPropsHtml(false)}
          </div>
        `;
        ligarToggleProps();
        container.querySelector("#btn-pt-comprar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "COMPRAR" }));
        container.querySelector("#btn-pt-leiloar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "LEILOAR" }));
        container.querySelector("#btn-pt-passar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "PASSAR" }));
        return;
      }

      if (prop?.dono === meuUid && casa?.tipo === "prop" && (prop.nivel || 0) < 3) {
        const custo = this.obterCustoMelhoria(casa, pub.eventoAtivo);
        const proxNv = NIVEIS_INFO[(prop.nivel || 0) + 1];
        container.innerHTML = `
          <div class="pt-mob-box">
            ${resumoHtml}
            <h2 class="titulo-cartao">${escaparHtml(casa.nome)}</h2>
            <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-pt-melhorar" ${meuSaldo < custo ? "disabled" : ""}>Construir ${proxNv.nome} (${fmtEur(custo)})</button>
            <button type="button" class="btn btn-ghost btn-full" id="btn-pt-passar">Não melhorar</button>
            ${painelPropsHtml(false)}
          </div>
        `;
        ligarToggleProps();
        container.querySelector("#btn-pt-melhorar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "MELHORAR" }));
        container.querySelector("#btn-pt-passar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "PASSAR" }));
        return;
      }

      if (prop?.dono && prop.dono !== meuUid && casa?.preco) {
        const valorOPA = this.calcularValorOPA(casa, prop, props, meuUid);
        const donoNome = sala.jogadores?.[prop.dono]?.nome || "Rival";
        if (valorOPA > 0) {
          container.innerHTML = `
            <div class="pt-mob-box">
              ${resumoHtml}
              <span class="badge-dobro">COMPRA FORÇADA · OPA</span>
              <h2 class="titulo-cartao">${escaparHtml(casa.nome)}</h2>
              <p class="texto-apoio">Pertence a <strong>${escaparHtml(donoNome)}</strong>. Podes comprá-la por <strong>1,5×</strong> o preço!</p>
              <button type="button" class="btn btn-primario btn-lg btn-full" id="btn-pt-opa" ${meuSaldo < valorOPA ? "disabled" : ""}>Fazer OPA (${fmtEur(valorOPA)})</button>
              <button type="button" class="btn btn-ghost btn-full" id="btn-pt-passar">Não comprar (seguir)</button>
              ${painelPropsHtml(false)}
            </div>
          `;
          ligarToggleProps();
          container.querySelector("#btn-pt-opa")?.addEventListener("click", () => {
            navigator.vibrate?.(70);
            enviarCmd({ tipo: "DECISAO", acao: "OPA" });
          });
          container.querySelector("#btn-pt-passar")?.addEventListener("click", () => enviarCmd({ tipo: "DECISAO", acao: "PASSAR" }));
          return;
        }
      }
    }

    container.innerHTML = `
      <div class="pt-mob-box">
        ${resumoHtml}
        <p class="texto-apoio">${escaparHtml(pub.avisoCentro || "Acompanha o tabuleiro na TV.")}</p>
        ${painelPropsHtml(true)}
      </div>
    `;
    ligarToggleProps();
  }
};
