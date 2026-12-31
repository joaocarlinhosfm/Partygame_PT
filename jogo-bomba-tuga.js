// ==========================================================================
// JOGO 7 — BOMBA À TUGA (Batata Quente em Tempo Real + Micro-Desafios)
// ==========================================================================
import { escaparHtml, paraLista } from "./motor-core.js";
import { avatar3dMiniHtml, hidratarAvatares3D } from "./motor-avatares-3d.js";
import { agoraServidor } from "./motor-firebase.js";

let seqLocalBomba = 0;
let ultimoCooldownAgitarMs = 0;
let estadoDesafioLocal = { id: "", seqProximo: 1, bloqueadoAte: 0, resolvidoId: "" };
let ultimaExplosaoVibradaKey = "";

const SIMBOLOS_POOL = ["🔥", "⚡", "🎯", "🍋", "🚀", "🎲", "🐸", "💎", "🍕", "🎸", "🌈", "🐙"];

const GRUPOS_INTRUSO = [
  { grupo: ["Maçã", "Banana", "Pêra"], intruso: "Martelo" },
  { grupo: ["Porto", "Lisboa", "Coimbra"], intruso: "Tostadeira" },
  { grupo: ["Cão", "Gato", "Coelho"], intruso: "Bicicleta" },
  { grupo: ["Garfo", "Faca", "Colher"], intruso: "Meia" },
  { grupo: ["Azul", "Verde", "Amarelo"], intruso: "Chouriço" },
  { grupo: ["Guitarra", "Piano", "Bateria"], intruso: "Sabonete" },
  { grupo: ["Benfica", "Sporting", "Braga"], intruso: "Frigorífico" },
  { grupo: ["Calças", "Camisa", "Casaco"], intruso: "Piscina" },
  { grupo: ["Comboio", "Avião", "Autocarro"], intruso: "Alface" },
  { grupo: ["Queijo", "Fiambre", "Manteiga"], intruso: "Parafuso" }
];

const CATEGORIAS_RAPIDAS = [
  { pergunta: "Toca numa FRUTA!", certa: "Laranja", erradas: ["Cadeira", "Tijolo", "Caneta"] },
  { pergunta: "Toca num ANIMAL!", certa: "Golfinho", erradas: ["Toalha", "Lampião", "Telemóvel"] },
  { pergunta: "Toca numa CIDADE PT!", certa: "Faro", erradas: ["Espada", "Panela", "Nuvem"] },
  { pergunta: "Toca em algo FRIO!", certa: "Gelado", erradas: ["Forno", "Vulcão", "Sopa"] },
  { pergunta: "Toca num DOCE PT!", certa: "Pastel de Nata", erradas: ["Bacalhau", "Broa", "Azeite"] },
  { pergunta: "Toca numa BEBIDA!", certa: "Sumo", erradas: ["Escada", "Saco", "Pente"] },
  { pergunta: "Toca num INSTRUMENTO!", certa: "Violino", erradas: ["Chave", "Garrafa", "Bota"] },
  { pergunta: "Toca em algo da COZINHA!", certa: "Frigideira", erradas: ["Pneu", "Capacete", "Almofada"] }
];

const CORES_STROOP = [
  { nome: "VERMELHO", hex: "#ef4444" },
  { nome: "AZUL", hex: "#3b82f6" },
  { nome: "VERDE", hex: "#22c55e" },
  { nome: "AMARELO", hex: "#facc15" }
];

const PERGUNTAS_VF = [
  { enunciado: "Lisboa fica a norte do Porto.", certa: "FALSO" },
  { enunciado: "O polvo tem três corações.", certa: "VERDADEIRO" },
  { enunciado: "Um ano bissexto tem 366 dias.", certa: "VERDADEIRO" },
  { enunciado: "A água ferve a 50 °C.", certa: "FALSO" },
  { enunciado: "O pastel de nata nasceu em Belém.", certa: "VERDADEIRO" },
  { enunciado: "Um triângulo tem 4 lados.", certa: "FALSO" },
  { enunciado: "O Sol é uma estrela.", certa: "VERDADEIRO" },
  { enunciado: "As aranhas são insetos.", certa: "FALSO" },
  { enunciado: "O mês de fevereiro nunca tem 30 dias.", certa: "VERDADEIRO" },
  { enunciado: "O rio Tejo desagua no Porto.", certa: "FALSO" },
  { enunciado: "Uma hora tem 60 minutos.", certa: "VERDADEIRO" },
  { enunciado: "Os pinguins voam melhor que as águias.", certa: "FALSO" }
];

function baralhar(arr) {
  const copia = [...arr];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function gerarDesafio() {
  const tipos = ["conta", "simbolo", "intruso", "categoria", "sequencia", "stroop", "vf"];
  const tipo = tipos[Math.floor(Math.random() * tipos.length)];
  const id = `d_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (tipo === "conta") {
    const op = Math.random();
    let a, b, certa, enunciado;
    if (op < 0.45) {
      a = 6 + Math.floor(Math.random() * 18);
      b = 4 + Math.floor(Math.random() * 15);
      certa = a + b;
      enunciado = `${a} + ${b} = ?`;
    } else if (op < 0.8) {
      a = 15 + Math.floor(Math.random() * 25);
      b = 3 + Math.floor(Math.random() * 12);
      certa = a - b;
      enunciado = `${a} − ${b} = ?`;
    } else {
      a = 3 + Math.floor(Math.random() * 7);
      b = 2 + Math.floor(Math.random() * 6);
      certa = a * b;
      enunciado = `${a} × ${b} = ?`;
    }
    const erradas = new Set();
    while (erradas.size < 3) {
      const delta = (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? 1 : -1);
      const cand = Math.max(0, certa + delta);
      if (cand !== certa) erradas.add(cand);
    }
    const opcoes = baralhar([certa, ...erradas]).map(String);
    return { id, tipo, enunciado, opcoes, respostaIdx: opcoes.indexOf(String(certa)) };
  }

  if (tipo === "simbolo") {
    const escolha = baralhar(SIMBOLOS_POOL).slice(0, 6);
    const respostaIdx = Math.floor(Math.random() * escolha.length);
    return {
      id,
      tipo,
      enunciado: `Toca em ${escolha[respostaIdx]}!`,
      opcoes: escolha,
      respostaIdx
    };
  }

  if (tipo === "intruso") {
    const item = GRUPOS_INTRUSO[Math.floor(Math.random() * GRUPOS_INTRUSO.length)];
    const opcoes = baralhar([...item.grupo, item.intruso]);
    return {
      id,
      tipo,
      enunciado: "Qual é o INTRUSO?",
      opcoes,
      respostaIdx: opcoes.indexOf(item.intruso)
    };
  }

  if (tipo === "categoria") {
    const item = CATEGORIAS_RAPIDAS[Math.floor(Math.random() * CATEGORIAS_RAPIDAS.length)];
    const opcoes = baralhar([item.certa, ...item.erradas]);
    return {
      id,
      tipo,
      enunciado: item.pergunta,
      opcoes,
      respostaIdx: opcoes.indexOf(item.certa)
    };
  }

  if (tipo === "stroop") {
    const palavras = baralhar(CORES_STROOP.map((c) => c.nome));
    const tintas = baralhar(CORES_STROOP.map((c) => c.hex));
    // Garante pelo menos 1 cor trocada para criar efeito Stroop real
    const respostaIdx = Math.floor(Math.random() * CORES_STROOP.length);
    const corAlvoObj = CORES_STROOP.find((c) => c.hex === tintas[respostaIdx]) || CORES_STROOP[0];
    return {
      id,
      tipo: "stroop",
      enunciado: `Toca na palavra escrita em ${corAlvoObj.nome}!`,
      opcoes: palavras,
      coresOpcoes: tintas,
      respostaIdx
    };
  }

  if (tipo === "vf") {
    const item = PERGUNTAS_VF[Math.floor(Math.random() * PERGUNTAS_VF.length)];
    const opcoes = ["VERDADEIRO", "FALSO"];
    return {
      id,
      tipo: "vf",
      enunciado: item.enunciado,
      opcoes,
      respostaIdx: opcoes.indexOf(item.certa)
    };
  }

  // Sequência rápida 1 -> 2 -> 3 -> 4
  const opcoes = baralhar(["1", "2", "3", "4"]);
  return {
    id,
    tipo: "sequencia",
    enunciado: "Toca por ordem: 1 → 2 → 3 → 4",
    opcoes,
    respostaIdx: 0
  };
}

function escolherOutroJogador(ativos, atualUid) {
  const outros = ativos.filter((j) => j.uid !== atualUid);
  if (!outros.length) return atualUid;
  return outros[Math.floor(Math.random() * outros.length)].uid;
}

export const JOGO_BOMBA_TUGA = {
  id: "bomba_tuga",
  nome: "Bomba à Tuga",
  gerenciaProprioFluxoTV: true,

  obterTotalRondas(config) {
    return Math.min(6, Math.max(4, config.totalRondas || 5));
  },

  prepararRonda({ numero, totalRondas, config, jogadoresLista, sessaoJogo }) {
    const ativos = jogadoresLista.filter((j) => j.conectado !== false);
    const eFinal = numero === totalRondas;
    const baseInicial = sessaoJogo.ultimoSobreviventeBombaUid;
    const portadorInicial = ativos.some((j) => j.uid === baseInicial)
      ? baseInicial
      : (ativos[Math.floor(Math.random() * Math.max(1, ativos.length))]?.uid || "");

    const minPavio = config.modoFamilia ? 22 : (eFinal ? 16 : 18);
    const maxPavio = config.modoFamilia ? 34 : (eFinal ? 25 : 29);
    const duracaoPavioMs = Math.round((minPavio + Math.random() * (maxPavio - minPavio)) * 1000);
    const desafio = gerarDesafio();

    const passesPorUid = {};
    ativos.forEach((j) => { passesPorUid[j.uid] = 0; });

    return {
      estadoLocalTV: {
        eFinal,
        duracaoPavioMs,
        restantePavioMs: duracaoPavioMs,
        ultimoTickMs: 0,
        ultimoSomTickMs: 0,
        ultimoSeqPorUid: {},
        ultimoAgitarPorUid: {},
        passesPorUid,
        totalPasses: 0,
        portadorUid: portadorInicial,
        desafioAtual: desafio,
        aPassar: false,
        explodiu: false,
        intensidadeEnviada: 1,
        anunciouMuitosPasses: false
      },
      rondaFirebase: {
        numero,
        totalRondas,
        eFinal,
        fase: "BOMBA_INTRO",
        terminaEm: agoraServidor() + 3500,
        duracaoSeg: 4,
        perguntaId: `bt_${numero}`,
        dadosPublicos: {
          portadorUid: portadorInicial,
          totalPasses: 0,
          passesPorUid,
          intensidadePavio: 1,
          desafioAtual: desafio,
          ultimoAgitou: null,
          avisoCentro: "Prepara-te! A bomba vai começar a arder!",
          vitimaUid: "",
          mestrePassesUid: ""
        },
        respostas: {},
        votos: {}
      }
    };
  },

  iniciarRondaTV(ctx) {
    const st = ctx.estadoLocal;
    ctx.ocultarTimer();
    ctx.audio.tocar("buzzer");
    ctx.toze.falarEvento("bt_inicio");

    const gen = ctx.timers.geracao;
    ctx.timers.agendar(async () => {
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      st.ultimoTickMs = performance.now();
      await ctx.atualizarRonda({
        fase: "BOMBA_ATIVA",
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          avisoCentro: "Resolve o desafio e ATIRA a bomba!",
          intensidadePavio: 1
        }
      });
      if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
      this.iniciarLoopPavio(ctx);
    }, 3500);
  },

  iniciarLoopPavio(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.explodiu) return;
    const gen = ctx.timers.geracao;

    const tick = async () => {
      if (ctx.timers.geracao !== gen || st.explodiu) return;
      const sala = ctx.obterSala();
      if (sala?.meta?.estado !== "RONDA") return;

      if (sala.meta.pausado) {
        st.ultimoTickMs = performance.now();
        ctx.timers.agendar(tick, 180);
        return;
      }

      const agora = performance.now();
      const dt = Math.min(400, Math.max(0, agora - (st.ultimoTickMs || agora)));
      st.ultimoTickMs = agora;
      st.restantePavioMs = Math.max(0, st.restantePavioMs - dt);

      const pct = st.restantePavioMs / Math.max(1, st.duracaoPavioMs);
      const intensidade = pct > 0.65 ? 1 : pct > 0.38 ? 2 : pct > 0.16 ? 3 : 4;

      // Tic-tac acelera conforme o pavio encurta
      const intervaloSom = intensidade === 4 ? 190 : intensidade === 3 ? 340 : intensidade === 2 ? 560 : 880;
      if (agora - st.ultimoSomTickMs >= intervaloSom) {
        st.ultimoSomTickMs = agora;
        ctx.audio.tocar("tick");
      }

      if (intensidade !== st.intensidadeEnviada) {
        st.intensidadeEnviada = intensidade;
        ctx.atualizarRonda({
          dadosPublicos: {
            ...(sala.ronda?.dadosPublicos || {}),
            portadorUid: st.portadorUid,
            totalPasses: st.totalPasses,
            passesPorUid: { ...st.passesPorUid },
            desafioAtual: st.desafioAtual,
            intensidadePavio: intensidade
          }
        }).catch(() => {});
      }

      if (st.restantePavioMs <= 0) {
        await this.explodir(ctx);
        return;
      }

      ctx.timers.agendar(tick, 160);
    };

    ctx.timers.agendar(tick, 160);
  },

  async aoSaltarFase(ctx) {
    const st = ctx.estadoLocal;
    if (!st) return false;
    ctx.timers.limparTudo();
    if (!st.explodiu) {
      await this.explodir(ctx);
      return true;
    }
    ctx.mostrarTabelaIntermedia();
    return true;
  },

  aoAtualizarTV(ctx, sala) {
    const st = ctx.estadoLocal;
    if (!st) return;

    const ronda = sala.ronda || {};
    const pub = ronda.dadosPublicos || {};
    const ativos = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);

    // Salvaguarda: se o portador se desligou, passa automaticamente a bomba
    if (ronda.fase === "BOMBA_ATIVA" && !st.explodiu && ativos.length > 0 && !ativos.some((j) => j.uid === st.portadorUid)) {
      const novo = ativos[0].uid;
      st.portadorUid = novo;
      st.desafioAtual = gerarDesafio();
      ctx.atualizarRonda({
        dadosPublicos: {
          ...pub,
          portadorUid: st.portadorUid,
          totalPasses: st.totalPasses,
          passesPorUid: { ...st.passesPorUid },
          desafioAtual: st.desafioAtual,
          intensidadePavio: st.intensidadeEnviada || 1,
          avisoCentro: `O jogador saiu — bomba passada a ${ativos[0].nome}!`
        }
      }).catch(() => {});
    }

    // Render TV controlado
    const chaveRender = `${ronda.numero}|${ronda.fase}|${pub.portadorUid}|${pub.intensidadePavio}|${pub.totalPasses}|${pub.ultimoAgitou?.ts || 0}|${pub.vitimaUid}`;
    ctx.renderSeMudou(chaveRender, () => {
      this.renderTV(ctx.palcoJogo || document.getElementById("tv-palco-jogo"), sala);
    });

    if (ronda.fase !== "BOMBA_ATIVA" || st.explodiu || st.aPassar) return;

    // Processa comandos dos telemóveis
    const resps = ronda.respostas || {};
    for (const [uid, cmd] of Object.entries(resps)) {
      if (!cmd || !cmd.seq) continue;
      if ((st.ultimoSeqPorUid[uid] || 0) >= cmd.seq) continue;
      st.ultimoSeqPorUid[uid] = cmd.seq;

      if (cmd.tipo === "AGITAR" && uid !== st.portadorUid) {
        const agora = Date.now();
        if (agora - (st.ultimoAgitarPorUid[uid] || 0) >= 2400) {
          st.ultimoAgitarPorUid[uid] = agora;
          st.restantePavioMs = Math.max(1500, st.restantePavioMs - 600);
          ctx.audio.tocar("agitar");
          const nome = sala.jogadores?.[uid]?.nome || "Alguém";
          ctx.atualizarRonda({
            dadosPublicos: {
              ...pub,
              portadorUid: st.portadorUid,
              totalPasses: st.totalPasses,
              passesPorUid: { ...st.passesPorUid },
              desafioAtual: st.desafioAtual,
              intensidadePavio: st.intensidadeEnviada || 1,
              ultimoAgitou: { uid, nome, ts: agora },
              avisoCentro: `🫨 ${nome} agitou a bomba!`
            }
          }).catch(() => {});
        }
        continue;
      }

      if (cmd.tipo === "PASSAR" && uid === st.portadorUid) {
        this.processarPasse(ctx, uid, cmd.alvoUid);
        break;
      }
    }
  },

  async processarPasse(ctx, origemUid, alvoUid) {
    const st = ctx.estadoLocal;
    if (!st || st.aPassar || st.explodiu) return;
    st.aPassar = true;
    try {
      const sala = ctx.obterSala();
      const ativos = Object.values(sala.jogadores || {}).filter((j) => j.conectado !== false);
      const destinoValido = ativos.length <= 1
        ? origemUid
        : (ativos.some((j) => j.uid === alvoUid && j.uid !== origemUid) ? alvoUid : escolherOutroJogador(ativos, origemUid));

      st.passesPorUid[origemUid] = (st.passesPorUid[origemUid] || 0) + 1;
      st.totalPasses += 1;
      st.portadorUid = destinoValido;
      st.desafioAtual = gerarDesafio();

      ctx.audio.tocar("pronto");
      const nomeOrigem = sala.jogadores?.[origemUid]?.nome || "Jogador";
      const nomeDest = sala.jogadores?.[destinoValido]?.nome || "Jogador";

      if (st.totalPasses === 5 && !st.anunciouMuitosPasses) {
        st.anunciouMuitosPasses = true;
        ctx.toze.falarEvento("bt_muitos_passes", { quantidade: st.totalPasses });
      }

      await ctx.atualizarRonda({
        dadosPublicos: {
          ...(sala.ronda?.dadosPublicos || {}),
          portadorUid: destinoValido,
          totalPasses: st.totalPasses,
          passesPorUid: { ...st.passesPorUid },
          desafioAtual: st.desafioAtual,
          avisoCentro: ativos.length <= 1
            ? `⚡ Bomba desarmada (${st.totalPasses})! Novo desafio!`
            : `💨 ${nomeOrigem} atirou a bomba para ${nomeDest}!`
        }
      });
    } finally {
      st.aPassar = false;
    }
  },

  async explodir(ctx) {
    const st = ctx.estadoLocal;
    if (!st || st.explodiu) return;
    st.explodiu = true;
    ctx.timers.limparTudo();
    const gen = ctx.timers.geracao;

    const sala = ctx.obterSala();
    const jogadores = sala.jogadores || {};
    const vitimaUid = st.portadorUid;
    const nomeVitima = jogadores[vitimaUid]?.nome || "Jogador";
    const mult = st.eFinal ? 2 : 1;

    // Mestre da Batata (quem passou mais vezes)
    let mestreUid = "";
    let maxPasses = 0;
    for (const [uid, n] of Object.entries(st.passesPorUid)) {
      if (n > maxPasses) {
        maxPasses = n;
        mestreUid = uid;
      }
    }

    const pontosGanhos = {};
    const resumos = {};
    const estatisticasDelta = {};
    const sobreviventes = [];

    for (const uid of Object.keys(jogadores)) {
      const passes = st.passesPorUid[uid] || 0;
      const eVitima = uid === vitimaUid;
      const eMestre = maxPasses >= 2 && uid === mestreUid;
      let pts = passes * 150 + (eVitima ? 0 : 400) + (eMestre ? 250 : 0);
      if (eVitima) pts = Math.round(pts * 0.5);
      pts *= mult;

      pontosGanhos[uid] = pts;
      estatisticasDelta[uid] = {};
      if (!eVitima) sobreviventes.push(uid);

      if (eVitima) {
        resumos[uid] = `BOOM! Explodiu na tua mão (+${pts} pts pelos ${passes} passes).`;
      } else {
        resumos[uid] = `Sobreviveste! ${passes} passe(s)${eMestre ? " + Mestre da Batata!" : ""} (+${pts} pts).`;
      }
    }

    if (sobreviventes.length) {
      ctx.sessaoJogo.ultimoSobreviventeBombaUid = sobreviventes[Math.floor(Math.random() * sobreviventes.length)];
    }

    ctx.audio.tocar("explosao");
    ctx.fx.lancarConfetis(45);
    ctx.toze.falarEvento("bt_explodiu", { nome: nomeVitima });

    try {
      await ctx.aplicarPontosRonda({ pontosGanhos, resumos, estatisticasDelta });
    } catch (e) {
      console.error("Erro ao aplicar pontos Bomba à Tuga:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    try {
      await ctx.atualizarRonda({
        fase: "BOMBA_EXPLOSAO",
        dadosPublicos: {
          ...(ctx.obterSala()?.ronda?.dadosPublicos || {}),
          vitimaUid,
          mestrePassesUid: maxPasses >= 2 ? mestreUid : "",
          avisoCentro: `💥 BOOM! Explodiu nas mãos de ${nomeVitima}!`
        }
      });
    } catch (e) {
      console.error("Erro ao atualizar fase BOMBA_EXPLOSAO:", e);
    }

    if (ctx.timers.geracao !== gen || ctx.obterSala()?.meta?.estado !== "RONDA") return;
    ctx.timers.agendar(() => {
      if (ctx.timers.geracao !== gen) return;
      ctx.mostrarTabelaIntermedia();
    }, 6800);
  },

  calcularPremios(ordenados) {
    const campeao = ordenados[0] || { avatar: "💣", nome: "?", pontos: 0 };
    const vice = ordenados[1] || campeao;
    return [
      { titulo: "🧊 Sangue-Frio", avatar: campeao.avatar, nome: campeao.nome, detalhe: `Dominou o pavio com ${campeao.pontos || 0} pts` },
      { titulo: "💨 Reflexos Relâmpago", avatar: vice.avatar, nome: vice.nome, detalhe: "Despachou a bomba como um raio" }
    ];
  },

  renderTV(container, sala) {
    if (!container || !sala?.ronda) return;
    const ronda = sala.ronda;
    const pub = ronda.dadosPublicos || {};
    const jogadores = sala.jogadores || {};
    const portador = jogadores[pub.portadorUid] || { nome: "?", avatar: "🙂", cor: "#ff4d6d" };
    const intensidade = pub.intensidadePavio || 1;
    const eExplosao = ronda.fase === "BOMBA_EXPLOSAO";
    const vitima = jogadores[pub.vitimaUid] || portador;
    const listaJog = Object.values(jogadores).filter((j) => j.conectado !== false);

    container.innerHTML = `
      <div class="bt-palco intensidade-${intensidade} ${eExplosao ? "is-explosao" : ""}">
        <div class="bt-topo">
          <span class="badge-aviso">Passes: ${pub.totalPasses || 0}</span>
          ${pub.ultimoAgitou?.nome ? `<span class="badge-aviso">🫨 ${escaparHtml(pub.ultimoAgitou.nome)} agitou!</span>` : ""}
        </div>

        <div class="bt-centro">
          <div class="bt-bomba-wrap">
            <div class="bt-bomba-icone">${eExplosao ? "💥" : "💣"}</div>
            ${!eExplosao ? `<div class="bt-faisca" aria-hidden="true"></div>` : ""}
          </div>
          <div class="bt-portador-cartao" style="--cor-jog:${escaparHtml((eExplosao ? vitima : portador).cor || "#ff4d6d")}">
            ${avatar3dMiniHtml(eExplosao ? vitima : portador, "avatar-3d-lobby-fallback")}
            <div class="bt-portador-info">
              <span class="rotulo-campo">${eExplosao ? "Explodiu nas mãos de" : "Com a bomba agora"}</span>
              <strong class="bt-portador-nome">${escaparHtml((eExplosao ? vitima : portador).nome)}</strong>
            </div>
          </div>
          <p class="bt-aviso">${escaparHtml(pub.avisoCentro || "")}</p>
        </div>

        <div class="bt-jogadores-linha">
          ${listaJog.map((j) => `
            <div class="bt-jog-chip ${j.uid === pub.portadorUid && !eExplosao ? "is-portador" : ""} ${eExplosao && j.uid === pub.vitimaUid ? "is-vitima" : ""}">
              ${avatar3dMiniHtml(j, "avatar-3d-pill")}
              <span>${escaparHtml(j.nome)}</span>
              <span class="mono-tabular bt-passes-num">${(pub.passesPorUid || {})[j.uid] || 0}×</span>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    hidratarAvatares3D(container);
  },

  renderMobile(container, { sala, meuUid, aoEnviarResposta }) {
    const pub = sala.ronda?.dadosPublicos || {};
    const jogadores = sala.jogadores || {};
    const ativos = Object.values(jogadores).filter((j) => j.conectado !== false);

    if (sala.ronda?.fase === "BOMBA_EXPLOSAO") {
      clearInterval(window.__btCooldownTimer);
      window.__btCooldownTimer = 0;
      const vitimaUid = pub.vitimaUid || pub.portadorUid;
      const euPerdi = vitimaUid === meuUid;
      const vitima = jogadores[vitimaUid] || { nome: "Alguém" };
      if (euPerdi) {
        const chaveExplosao = `${sala.ronda.numero || 1}-${vitimaUid}`;
        if (ultimaExplosaoVibradaKey !== chaveExplosao) {
          ultimaExplosaoVibradaKey = chaveExplosao;
          navigator.vibrate?.([220, 70, 220, 70, 450]);
        }
        container.innerHTML = `
          <div class="bt-mob-explodiu-tela" role="alert" aria-live="assertive">
            <div class="bt-mob-explodiu-icone" aria-hidden="true">💥</div>
            <div class="bt-mob-explodiu-titulo">BOOM!</div>
            <p class="bt-mob-explodiu-sub">A bomba explodiu na tua mão. Perdeste esta ronda!</p>
          </div>
        `;
      } else {
        container.innerHTML = `
          <div class="bt-mob-salvo-final">
            <div class="bt-mob-status">Sobreviveste!</div>
            <p class="texto-apoio">Explodiu nas mãos de <strong>${escaparHtml(vitima.nome)}</strong>.</p>
          </div>
        `;
      }
      return;
    }

    const tenhoBomba = pub.portadorUid === meuUid;
    const desafio = pub.desafioAtual;

    const enviarCmd = (payload) => {
      const seqSala = sala.ronda?.respostas?.[meuUid]?.seq || 0;
      seqLocalBomba = Math.max(seqLocalBomba, seqSala) + 1;
      aoEnviarResposta({ ...payload, seq: seqLocalBomba, ts: agoraServidor() });
    };

    if (!tenhoBomba) {
      const portador = jogadores[pub.portadorUid] || { nome: "Alguém" };
      container.innerHTML = `
        <div class="bt-mob-espera">
          <div class="bt-mob-status">😅 Estás a salvo!</div>
          <p class="texto-apoio">A bomba está com <strong>${escaparHtml(portador.nome)}</strong>.</p>
          <button type="button" class="btn btn-primario btn-full bt-btn-agitar" id="btn-bt-agitar">
            🫨 AGITAR A BOMBA!
          </button>
          <p class="nota-discreta">Acelera ligeiramente o pavio para meter pressão!</p>
        </div>
      `;
      const btnAgitar = container.querySelector("#btn-bt-agitar");
      const atualizarCooldown = () => {
        if (!btnAgitar || !btnAgitar.isConnected) {
          clearInterval(window.__btCooldownTimer);
          window.__btCooldownTimer = 0;
          return;
        }
        const restante = ultimoCooldownAgitarMs - Date.now();
        if (restante > 0) {
          btnAgitar.disabled = true;
          btnAgitar.textContent = `A recarregar (${(restante / 1000).toFixed(1)}s)...`;
        } else {
          btnAgitar.disabled = false;
          btnAgitar.textContent = "🫨 AGITAR A BOMBA!";
          clearInterval(window.__btCooldownTimer);
          window.__btCooldownTimer = 0;
        }
      };

      clearInterval(window.__btCooldownTimer);
      if (ultimoCooldownAgitarMs > Date.now()) {
        atualizarCooldown();
        window.__btCooldownTimer = setInterval(atualizarCooldown, 100);
      }

      btnAgitar?.addEventListener("click", () => {
        ultimoCooldownAgitarMs = Date.now() + 2500;
        navigator.vibrate?.(45);
        enviarCmd({ tipo: "AGITAR" });
        atualizarCooldown();
        clearInterval(window.__btCooldownTimer);
        window.__btCooldownTimer = setInterval(atualizarCooldown, 100);
      });
      return;
    }

    clearInterval(window.__btCooldownTimer);
    window.__btCooldownTimer = 0;

    if (!desafio) return;
    if (estadoDesafioLocal.id !== desafio.id) {
      estadoDesafioLocal = { id: desafio.id, seqProximo: 1, bloqueadoAte: 0, resolvidoId: "" };
    }

    navigator.vibrate?.([80, 50, 80]);

    const mostrarEscolhaAlvo = () => {
      const outros = ativos.filter((j) => j.uid !== meuUid);
      if (!outros.length) {
        enviarCmd({ tipo: "PASSAR", alvoUid: meuUid });
        container.innerHTML = `<div class="bt-mob-alerta"><p class="titulo-cartao">✅ Bomba desarmada!</p></div>`;
        return;
      }
      container.innerHTML = `
        <div class="bt-mob-alerta is-escolher">
          <span class="bt-badge-perigo">✅ ACERTASTE!</span>
          <h3 class="titulo-cartao">Atira a bomba para:</h3>
          <div class="bt-alvos-grelha">
            ${outros.map((j) => `
              <button type="button" class="btn btn-secundario bt-btn-alvo" data-alvo="${escaparHtml(j.uid)}">
                ${escaparHtml(j.avatar || "🙂")} ${escaparHtml(j.nome)}
              </button>
            `).join("")}
          </div>
        </div>
      `;
      container.querySelectorAll(".bt-btn-alvo").forEach((b) => {
        b.addEventListener("click", () => {
          navigator.vibrate?.(60);
          enviarCmd({ tipo: "PASSAR", alvoUid: b.dataset.alvo });
        });
      });
    };

    if (estadoDesafioLocal.resolvidoId === desafio.id) {
      mostrarEscolhaAlvo();
      return;
    }

    const opcoes = paraLista(desafio.opcoes);
    const coresOp = paraLista(desafio.coresOpcoes);
    container.innerHTML = `
      <div class="bt-mob-alerta">
        <span class="bt-badge-perigo">💣 ESTÁS COM A BOMBA!</span>
        <h3 class="bt-desafio-enunciado">${escaparHtml(desafio.enunciado)}</h3>
        <div class="bt-opcoes-grelha ${desafio.tipo === "simbolo" ? "cols-3" : "cols-2"}">
          ${opcoes.map((op, i) => `
            <button type="button" class="btn btn-secundario bt-btn-op ${desafio.tipo === "simbolo" ? "is-emoji" : ""}" data-idx="${i}" ${desafio.tipo === "stroop" && coresOp[i] ? `style="color:${escaparHtml(coresOp[i])};font-weight:900"` : ""}>
              ${escaparHtml(op)}
            </button>
          `).join("")}
        </div>
        <p class="nota-discreta bt-feedback-erro" id="bt-erro-msg"></p>
      </div>
    `;

    const erroEl = container.querySelector("#bt-erro-msg");
    container.querySelectorAll(".bt-btn-op").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (Date.now() < estadoDesafioLocal.bloqueadoAte) return;
        const idx = Number(btn.dataset.idx);
        const val = opcoes[idx];

        if (desafio.tipo === "sequencia") {
          if (Number(val) === estadoDesafioLocal.seqProximo) {
            btn.disabled = true;
            btn.classList.add("is-certo");
            estadoDesafioLocal.seqProximo += 1;
            if (estadoDesafioLocal.seqProximo > 4) {
              estadoDesafioLocal.resolvidoId = desafio.id;
              mostrarEscolhaAlvo();
            }
          } else {
            navigator.vibrate?.(120);
            estadoDesafioLocal.bloqueadoAte = Date.now() + 750;
            estadoDesafioLocal.seqProximo = 1;
            container.querySelectorAll(".bt-btn-op").forEach((b) => { b.disabled = false; b.classList.remove("is-certo"); });
            if (erroEl) erroEl.textContent = "Ordem errada! Começa no 1!";
          }
          return;
        }

        if (idx === desafio.respostaIdx) {
          estadoDesafioLocal.resolvidoId = desafio.id;
          mostrarEscolhaAlvo();
        } else {
          navigator.vibrate?.(140);
          estadoDesafioLocal.bloqueadoAte = Date.now() + 900;
          btn.classList.add("is-errado");
          if (erroEl) erroEl.textContent = "Errado! Tenta já outra vez!";
          setTimeout(() => btn.classList.remove("is-errado"), 500);
        }
      });
    });
  }
};
