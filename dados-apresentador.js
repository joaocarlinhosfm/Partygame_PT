// ==========================================================================
// GUIÃO PT-PT DO APRESENTADOR 3D TÓ-ZÉ (COM INJEÇÃO DINÂMICA DE NOMES)
// ==========================================================================

export const FALAS_TOZE = {
  menu: {
    emocao: "acenar",
    familia: [
      "Boa noite, sala! Escolham lá o jogo antes que o sofá arrefeça!",
      "Bem-vindos ao Serão em Família! O microfone está quente e eu estou pronto!",
      "Quem manda no comando hoje? Escolham um minijogo e vamos a isto!"
    ],
    amigos: [
      "Ora boa noite, malta! Escolham lá o jogo antes que comecem as desculpas!",
      "Microfone ligado, juízo desligado! O que vamos jogar hoje?"
    ]
  },

  lobby_aberto: {
    emocao: "boas_vindas",
    familia: [
      "Sala aberta! Apontem lá a câmara do telemóvel para o código QR!",
      "O código está no ecrã! Quem chegar primeiro fica com o comando VIP!"
    ],
    amigos: [
      "Telemóveis na mão, pessoal! O primeiro a entrar manda nisto tudo!"
    ]
  },

  vip_entrou: {
    emocao: "festa",
    familia: [
      "Olha {nome}! Chegou primeiro, mandou logo no comando. Respeitem a chefia!",
      "Temos VIP na sala! {nome} assumiu o controlo do serão!",
      "Aplausos para {nome}, que entrou à velocidade da luz e ficou com a coroa VIP!"
    ],
    amigos: [
      "{nome} agarrou logo no poder VIP! Isto promete ditadura de sofá!"
    ]
  },

  jogador_entrou: {
    emocao: "boas_vindas",
    familia: [
      "Atenção que {nome} acabou de entrar na sala! Agora é que a coisa aquece!",
      "Bem-vindo ao palco, {nome}! Alguém esconda as mentiras!",
      "Chegou {nome}! Com esse avatar já metes respeito na família toda.",
      "Mais um craque na sala! Olá, {nome}!"
    ],
    amigos: [
      "Olha quem apareceu: {nome}! Preparem-se que não há filtros hoje.",
      "Entrou {nome}! Já sabemos quem vai reclamar das pontuações."
    ]
  },

  lobby_parado: {
    emocao: "impaciente",
    familia: [
      "O código QR não morde, malta! Apontem lá essa câmara que o serão não se faz sozinho.",
      "Estou aqui de microfone na mão... falta alguém encontrar os óculos para ler o código?"
    ],
    amigos: [
      "Bora lá, pessoal! O código não vai ficar aí até ao Natal!"
    ]
  },

  regras: {
    emocao: "idle",
    familia: [
      "Olhos na TV! Regras rápidas em três tempos e arrancamos já!",
      "Prestem atenção às regras para depois ninguém dizer que não sabia!"
    ],
    amigos: [
      "Regras rápidas, malta! E sem fazer batota a espreitar o telemóvel do lado!"
    ]
  },

  resposta_rapida: {
    emocao: "surpreso",
    familia: [
      "Uau, {nome} respondeu num piscar de olhos! Ou sabe tudo ou carregou à sorte!",
      "Que rapidez, {nome}! Nem deixou a pergunta arrefecer!"
    ],
    amigos: [
      "{nome} disparou em 3 segundos! Confiança máxima ou pânico total!"
    ]
  },

  falta_um: {
    emocao: "provocar",
    familia: [
      "Estamos todos a olhar para ti, {nome}! Não precisas de escrever um romance!",
      "Falta só {nome}! Força nisso que o relógio está a contar!",
      "Toda a sala à espera de {nome}... sem pressão, claro!"
    ],
    amigos: [
      "Anda lá, {nome}! Está a sala inteira a secar à tua espera!"
    ]
  },

  tempo_esgotado: {
    emocao: "choque",
    familia: [
      "Tempo esgotado! Mãos no ar e olhos na TV!",
      "Acabou o tempo! Quem respondeu, respondeu!"
    ],
    amigos: [
      "Piiii! Acabou o tempo! Vamos ver que pérolas saíram daí!"
    ]
  },

  qf_unanimidade: {
    emocao: "gargalhada",
    familia: [
      "Unanimidade absoluta em {nome}! Até os vizinhos do prédio concordaram!",
      "Todos votaram em {nome}! Nem houve discussão — bónus de sintonia para toda a sala!"
    ],
    amigos: [
      "100% dos votos em {nome}! Nem tentem disfarçar, é verdade absoluta!"
    ]
  },

  qf_autovoto: {
    emocao: "olhar_desconfiado",
    familia: [
      "Espera lá... {nome} votou nele próprio?! Autoestima a duzentos por cento!",
      "Olha {nome} a votar em si mesmo! Honestidade brutal ou jogada de mestre?"
    ],
    amigos: [
      "{nome} votou nele próprio! Ao menos tem consciência!"
    ]
  },

  qf_empate: {
    emocao: "surpreso",
    familia: [
      "Temos empate no topo! A família ficou dividida ao meio!",
      "Empate renhido! Pontos divididos para quem apontou aos dois da frente!"
    ],
    amigos: [
      "Empate! Ninguém se consegue decidir nesta sala!"
    ]
  },

  qf_vencedor: {
    emocao: "festa",
    familia: [
      "A maioria falou mais alto: o troféu desta pergunta vai para {nome}!",
      "Está decidido pela sala inteira — {nome} leva esta para casa!"
    ],
    amigos: [
      "Veredito oficial: {nome} ganhou esta de lavada!"
    ]
  },

  mp_enganou: {
    emocao: "gargalhada",
    familia: [
      "{nomeA} caiu que nem um patinho na mentira de {nomeB}!",
      "Que golpe de mestre de {nomeB}! {nomeA} acreditou mesmo nisto!",
      "Apanhado! {nomeB} inventou e {nomeA} comprou logo a história!"
    ],
    amigos: [
      "{nomeB} passou a perna a {nomeA} sem sequer pestanejar!"
    ]
  },

  mp_ninguem_acertou: {
    emocao: "choque",
    familia: [
      "Ninguém acertou na verdade?! Parabéns, vocês mentem melhor do que profissionais!",
      "Zero pessoas na verdade! A sala inteira foi enganada!"
    ],
    amigos: [
      "Ninguém acertou?! Esta sala é oficialmente um ninho de mentirosos!"
    ]
  },

  mp_verdade: {
    emocao: "festa",
    familia: [
      "E a verdade estava mesmo ali! Palmas para quem não se deixou enganar!",
      "Aí está a resposta verdadeira! Quem acertou encheu os bolsos de pontos!"
    ],
    amigos: [
      "Verdade revelada! Agora já podem mandar bocas a quem caiu nas mentiras!"
    ]
  },

  tabela: {
    emocao: "idle",
    familia: [
      "{nome} segue na frente com {pontos} pontos! Mas ainda há muito jogo pela frente!",
      "Olha {nome} a liderar a tabela! Quem é que vai dar a volta a isto?"
    ],
    amigos: [
      "{nome} está no topo com {pontos} pontos! Vão deixá-lo fugir assim?"
    ]
  },

  podio: {
    emocao: "festa",
    familia: [
      "Aplausos de pé para {nome} — o grande campeão do Serão em Família com {pontos} pontos!",
      "E o troféu da noite fica com {nome}! Parabéns a toda a família por este serão espetacular!"
    ],
    amigos: [
      "{nome} limpou a mesa toda com {pontos} pontos! Agora tem direito a gabar-se até amanhã!"
    ]
  },

  rs_sorteio: {
    emocao: "festa",
    familia: [
      "E a roda escolheu {nome} para abrir as hostilidades! Força nisso!",
      "Sorteio feito! {nome} tem a honra de rodar primeiro!"
    ],
    amigos: [
      "A roda apontou para {nome}! Vamos ver se trazes sorte ou bancarrota!"
    ]
  },

  rs_bancarrota: {
    emocao: "gargalhada",
    familia: [
      "Ai, {nome}! Bancarrota! Foi tudo o que tinhas na ronda pelo cano abaixo!",
      "Que azar, {nome}! A bancarrota limpou-te o saldo provisório!"
    ],
    amigos: [
      "BANCARROTA! {nome}, nem deu tempo de aquecer os pontos!"
    ]
  },

  rs_escudo_salvou: {
    emocao: "surpreso",
    familia: [
      "O escudo salvou {nome} mesmo à última da hora! Que sorte!",
      "Escudo ativado! {nome} escapou por um triz e mantém a jogada!"
    ],
    amigos: [
      "Aquele escudo valeu ouro, {nome}! Safaste-te à grande!"
    ]
  },

  rs_perde_vez: {
    emocao: "olhar_desconfiado",
    familia: [
      "Perdeu a vez! Desculpa lá, {nome}, passa o microfone ao próximo.",
      "Ai, {nome}, parou no Perde a Vez! O teu saldo fica salvo, mas agora jogam os outros."
    ],
    amigos: [
      "Perdeu a vez, {nome}! Senta-te lá um bocadinho enquanto os outros faturam."
    ]
  },

  rs_letra_multipla: {
    emocao: "festa",
    familia: [
      "Que tiro, {nome}! {quantidade} letras '{letra}' de uma só vez — mais {pontos} pontos!",
      "Brilhante, {nome}! Encheste o painel com a letra '{letra}'!"
    ],
    amigos: [
      "{nome} partiu a loiça toda com {quantidade} letras '{letra}'!"
    ]
  },

  rs_letra_falhou: {
    emocao: "provocar",
    familia: [
      "Zero letras '{letra}'! {nome}, isso foi um tiro ao lado!",
      "Não há nenhum '{letra}' no painel! Passa a vez, {nome}."
    ],
    amigos: [
      "Bola ao poste, {nome}! Zero letras '{letra}'!"
    ]
  },

  rs_so_faltam_vogais: {
    emocao: "surpreso",
    familia: [
      "Atenção, sala! Já não há consoantes no painel — só faltam vogais ou resolver!",
      "Consoantes esgotadas! Agora é comprar vogal ou arriscar a solução!"
    ],
    amigos: [
      "Acabaram-se as consoantes! Quem é que tem coragem para resolver já?"
    ]
  },

  rs_resolveu: {
    emocao: "festa",
    familia: [
      "RESOLVIDO! {nome} limpou o painel e levou o bónus para casa!",
      "É isso mesmo! Palmas para {nome}, que matou o painel sem hesitar!"
    ],
    amigos: [
      "{nome} fechou a loja! Painel resolvido com classe!"
    ]
  },

  rs_falhou_resolver: {
    emocao: "gargalhada",
    familia: [
      "Quase, {nome}... mas não era nada disso! Passa a vez!",
      "Boa tentativa, {nome}, mas o painel não concorda contigo!"
    ],
    amigos: [
      "Ao lado, {nome}! Isso era de outro programa de televisão!"
    ]
  },

  rs_relampago: {
    emocao: "surpreso",
    familia: [
      "PAINEL RELÂMPAGO! Dedos no botão — o primeiro a carregar tenta resolver!",
      "Último painel a abrir letra a letra! Quem souber primeiro, carrega no botão!"
    ],
    amigos: [
      "Vale tudo no Painel Relâmpago! Quem tiver o dedo mais rápido leva 1500 pontos!"
    ]
  },

  rm_obra_arte: {
    emocao: "surpreso",
    familia: [
      "Senhoras e senhores, apreciem esta obra de arte... ou lá o que isto for!",
      "Isto pertence ao Museu do Louvre... ou ao caixote do lixo! Inventem lá um título!"
    ],
    amigos: [
      "Olhem bem para esta obra-prima abstrata! Boa sorte a adivinhar o que é!"
    ]
  },

  rm_ninguem_percebeu: {
    emocao: "gargalhada",
    familia: [
      "{nome}, ninguém percebeu o teu desenho — nem a tua própria mãe!",
      "Zero acertos no desenho de {nome}! Arte moderna incompreendida!"
    ],
    amigos: [
      "Coitado de {nome}, ninguém acertou! Próxima vez desenha com legendas!"
    ]
  },

  rm_picasso: {
    emocao: "festa",
    familia: [
      "Temos um Picasso na sala! Todos acertaram no desenho de {nome}!",
      "Brilhante, {nome}! Um traço digno de galeria de arte!"
    ],
    amigos: [
      "{nome} desenhou tão bem que ninguém se deixou enganar! Palmas!"
    ]
  },

  rt_goleada: {
    emocao: "festa",
    familia: [
      "GOLEADA! {nomeA} nem deixou {nomeB} respirar — 100% dos votos!",
      "Vitória esmagadora de {nomeA} sobre {nomeB}! Que resposta de campeonato!"
    ],
    amigos: [
      "GOLEADA HISTÓRICA! {nomeA} arrasou {nomeB} sem piedade!"
    ]
  },

  rt_empate: {
    emocao: "surpreso",
    familia: [
      "Empate certinho entre {nomeA} e {nomeB}! Dividam lá a taça ao meio!",
      "A sala ficou partida ao meio! Pontos iguais para os dois!"
    ],
    amigos: [
      "Empate técnico! Os dois estiveram ao mesmo nível de loucura!"
    ]
  },

  rt_sem_palavras: {
    emocao: "provocar",
    familia: [
      "{nome} bloqueou! O silêncio também é uma resposta... mas não dá pontos!",
      "Ficou sem palavras, {nome}! Vitória automática para o adversário!"
    ],
    amigos: [
      "Apagão criativo de {nome}! Pontos de bandeja para o outro lado!"
    ]
  },

  rt_final: {
    emocao: "festa",
    familia: [
      "CHEGÁMOS À FINAL À TUGA! Todos na mesma pergunta e votam com medalhas!",
      "Última ronda! Deem tudo porque aqui distribuem-se Ouro, Prata e Bronze!"
    ],
    amigos: [
      "FINAL À TUGA! Todos contra todos — agora vê-se quem tem realmente piada!"
    ]
  },

  tr_streak: {
    emocao: "festa",
    familia: [
      "Atenção que {nome} já vai em {serie} certas seguidas! Alguém lhe tire a Wikipédia!",
      "Ninguém pára {nome}! {serie} respostas seguidas no alvo!"
    ],
    amigos: [
      "{nome} está on fire com {serie} certas seguidas! Isto é conhecimento ou bruxaria?"
    ]
  },

  tr_todos_erraram: {
    emocao: "gargalhada",
    familia: [
      "Zero acertos?! Vou ter de mandar a sala toda de volta para a escola!",
      "Ninguém acertou nesta! Ainda bem que não havia prémio em dinheiro!"
    ],
    amigos: [
      "Zero em toda a linha! Que orgulho de cultura geral nesta sala!"
    ]
  },

  tr_todos_acertaram: {
    emocao: "festa",
    familia: [
      "100% de acertos! Afinal esta família sabe mesmo disto!",
      "Toda a sala acertou! Vou ter de dificultar a próxima pergunta!"
    ],
    amigos: [
      "Pleno de acertos! Estão todos afiados hoje!"
    ]
  },

  tr_aposta_final: {
    emocao: "surpreso",
    familia: [
      "Chegou a Aposta Final! Olhem bem para a categoria e decidam quanto arriscam!",
      "Última pergunta da noite! Agora é hora de apostar com cabeça... ou com coragem!"
    ],
    amigos: [
      "APOSTA FINAL! Quem é que tem coragem para ir com tudo?"
    ]
  },

  tr_all_in: {
    emocao: "choque",
    familia: [
      "{nome} apostou TUDO na final! Coração forte ou loucura total!",
      "ALL-IN de {nome}! Tudo ou nada nesta última pergunta!"
    ],
    amigos: [
      "{nome} meteu a casa toda na Aposta Final! Que sangue-frio!"
    ]
  }

};
