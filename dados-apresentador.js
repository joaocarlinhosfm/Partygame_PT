// ==========================================================================
// GUIÃO PT-PT DO APRESENTADOR 3D TÓ-ZÉ (COM INJEÇÃO DINÂMICA DE NOMES)
// ==========================================================================

export const FALAS_TOZE = {
  menu: {
    emocao: "acenar",
    familia: [
      "Boa noite, sala! Escolham lá o jogo antes que o sofá arrefeça!",
      "Bem-vindos ao Serão em Família! O microfone está quente e eu estou pronto!",
      "Quem manda no comando hoje? Escolham um minijogo e vamos a isto!",
      "Fato passado a ferro, laço alinhado e zero paciência para empates! Escolham o jogo!",
      "Atenção que hoje ninguém sai deste sofá sem rir ou sem reclamar dos pontos!"
    ],
    amigos: [
      "Ora boa noite, malta! Escolham lá o jogo antes que comecem as desculpas!",
      "Microfone ligado, juízo desligado! O que vamos jogar hoje?",
      "Já têm os telemóveis carregados ou vão pôr a culpa na bateria outra vez?",
      "Bem-vindos ao serão onde as amizades são postas à prova por pontos a fingir!"
    ]
  },

  lobby_aberto: {
    emocao: "boas_vindas",
    familia: [
      "Sala aberta! Apontem lá a câmara do telemóvel para o código QR!",
      "O código está no ecrã! Quem chegar primeiro fica com o comando VIP!",
      "Entrem todos com calma... ou a correr para apanhar o lugar VIP!",
      "Atenção família: telemóveis a apontar para a TV como se fosse um eclipse!"
    ],
    amigos: [
      "Telemóveis na mão, pessoal! O primeiro a entrar manda nisto tudo!",
      "Código QR na TV! Quem for lento fica para o banco dos suplentes!",
      "Bora lá escanear isso antes que o Wi-Fi da sala decida tirar folga!"
    ]
  },

  vip_entrou: {
    emocao: "festa",
    familia: [
      "Olha {nome}! Chegou primeiro, mandou logo no comando. Respeitem a chefia!",
      "Temos VIP na sala! {nome} assumiu o controlo do serão!",
      "Aplausos para {nome}, que entrou à velocidade da luz e ficou com a coroa VIP!",
      "{nome} é oficialmente o dono do comando! Não abusem da sorte!",
      "Primeira chegada da noite: {nome}! A família já sabe a quem pedir favores!"
    ],
    amigos: [
      "{nome} agarrou logo no poder VIP! Isto promete ditadura de sofá!",
      "Ora cá está {nome} a mandar na sala antes sequer de o jogo começar!",
      "{nome} chegou primeiro e agora não larga a coroa nem por nada!"
    ]
  },

  jogador_entrou: {
    emocao: "boas_vindas",
    familia: [
      "Atenção que {nome} acabou de entrar na sala! Agora é que a coisa aquece!",
      "Bem-vindo ao palco, {nome}! Alguém esconda as mentiras!",
      "Chegou {nome}! Com esse avatar já metes respeito na família toda.",
      "Mais um craque na sala! Olá, {nome}!",
      "Aí está {nome}! Já temos mesa composta para a confusão!",
      "Palmas para {nome}, que acaba de aterrar no estúdio diretamente do sofá!"
    ],
    amigos: [
      "Olha quem apareceu: {nome}! Preparem-se que não há filtros hoje.",
      "Entrou {nome}! Já sabemos quem vai reclamar das pontuações.",
      "{nome} está na sala! Alguém avise o árbitro que isto vai aquecer!",
      "Atenção, {nome} juntou-se à festa! O nível de caos acabou de subir!"
    ]
  },

  lobby_parado: {
    emocao: "impaciente",
    familia: [
      "O código QR não morde, malta! Apontem lá essa câmara que o serão não se faz sozinho.",
      "Estou aqui de microfone na mão... falta alguém encontrar os óculos para ler o código?",
      "Se demorarem mais um bocadinho, eu próprio pego num telemóvel e jogo contra mim!",
      "Malta, eu ganho à hora mas não é para ficar a olhar para um código parado!"
    ],
    amigos: [
      "Bora lá, pessoal! O código não vai ficar aí até ao Natal!",
      "Isto é para jogar hoje ou só quando a próxima novela acabar?",
      "Mexam esses dedos! O meu laço vermelho não brilha de graça!"
    ]
  },

  regras: {
    emocao: "idle",
    familia: [
      "Olhos na TV! Regras rápidas em três tempos e arrancamos já!",
      "Prestem atenção às regras para depois ninguém dizer que não sabia!",
      "Vou explicar isto depressinha para ninguém adormecer no intervalo!",
      "Atenção às instruções — ler as regras também dá vantagem!"
    ],
    amigos: [
      "Regras rápidas, malta! E sem fazer batota a espreitar o telemóvel do lado!",
      "Leiam lá isto antes de dizerem que o jogo está estragado!",
      "Dois minutos de atenção que a seguir é só caos organizado!"
    ]
  },

  resposta_rapida: {
    emocao: "surpreso",
    familia: [
      "Uau, {nome} respondeu num piscar de olhos! Ou sabe tudo ou carregou à sorte!",
      "Que rapidez, {nome}! Nem deixou a pergunta arrefecer!",
      "{nome} carregou antes de eu acabar de piscar o olho! Reflexos de águia!",
      "Velocidade máxima para {nome}! Agora falta saber se foi genial ou precipitado!"
    ],
    amigos: [
      "{nome} disparou em 3 segundos! Confiança máxima ou pânico total!",
      "{nome} nem pensou duas vezes! Admiro a coragem, duvido do resultado!",
      "Ui, {nome} atirou logo a primeira coisa que lhe veio à cabeça!"
    ]
  },

  falta_um: {
    emocao: "provocar",
    familia: [
      "Estamos todos a olhar para ti, {nome}! Não precisas de escrever um romance!",
      "Falta só {nome}! Força nisso que o relógio está a contar!",
      "Toda a sala à espera de {nome}... sem pressão, claro!",
      "{nome}, diz a verdade: estás a pensar muito ou a dormir de olhos abertos?",
      "A câmara da TV já está virada só para ti, {nome}! Faz lá magia!"
    ],
    amigos: [
      "Anda lá, {nome}! Está a sala inteira a secar à tua espera!",
      "{nome}, o relógio não espera por inspiração divina! Despacha isso!",
      "Só falta {nome}! Alguém lhe mande um café bem forte!"
    ]
  },

  tempo_esgotado: {
    emocao: "choque",
    familia: [
      "Tempo esgotado! Mãos no ar e olhos na TV!",
      "Acabou o tempo! Quem respondeu, respondeu!",
      "Plim-plim! Fechou a bilheteira — agora é hora da verdade!",
      "Já está! Larga o telemóvel antes que o botão parta!"
    ],
    amigos: [
      "Piiii! Acabou o tempo! Vamos ver que pérolas saíram daí!",
      "Fim de linha! Quem não escreveu, agora vê os outros brilhar!",
      "Acabou! Ninguém chora por mais cinco segundos!"
    ]
  },

  qf_unanimidade: {
    emocao: "gargalhada",
    familia: [
      "Unanimidade absoluta em {nome}! Até os vizinhos do prédio concordaram!",
      "Todos votaram em {nome}! Nem houve discussão — bónus de sintonia para toda a sala!",
      "{nome} fez o pleno! Nem o tribunal decidia tão depressa!",
      "Isto nem foi votação, foi uma sentença unânime para {nome}!"
    ],
    amigos: [
      "100% dos votos em {nome}! Nem tentem disfarçar, é verdade absoluta!",
      "Todos apontaram para {nome}! Agora não vale ficar ofendido!",
      "{nome} levou todos os votos! A reputação acabou de ficar oficialmente carimbada!"
    ]
  },

  qf_autovoto: {
    emocao: "olhar_desconfiado",
    familia: [
      "Espera lá... {nome} votou nele próprio?! Autoestima a duzentos por cento!",
      "Olha {nome} a votar em si mesmo! Honestidade brutal ou jogada de mestre?",
      "{nome} olhou ao espelho e disse: sim, sou mesmo eu!",
      "Pontos pela sinceridade, {nome}! Votou em si próprio sem pestanejar!"
    ],
    amigos: [
      "{nome} votou nele próprio! Ao menos tem consciência!",
      "Auto-voto de {nome}! Não há melhor crítico do que o próprio!",
      "{nome} acabou de se entregar às autoridades do sofá!"
    ]
  },

  qf_empate: {
    emocao: "surpreso",
    familia: [
      "Temos empate no topo! A família ficou dividida ao meio!",
      "Empate renhido! Pontos divididos para quem apontou aos dois da frente!",
      "Nem o VAR desempata isto! Metade diz um, metade diz outro!",
      "Que equilíbrio! Esta família não se consegue decidir nem sobre isto!"
    ],
    amigos: [
      "Empate! Ninguém se consegue decidir nesta sala!",
      "Divisão total! Isto agora dava direito a debate televisivo!",
      "Empate técnico! Ambos têm culpa no cartório!"
    ]
  },

  qf_vencedor: {
    emocao: "festa",
    familia: [
      "A maioria falou mais alto: o troféu desta pergunta vai para {nome}!",
      "Está decidido pela sala inteira — {nome} leva esta para casa!",
      "Sem recurso possível: a família elegeu {nome}!",
      "Palmas para {nome}, o escolhido oficial desta ronda!"
    ],
    amigos: [
      "Veredito oficial: {nome} ganhou esta de lavada!",
      "A malta não perdoa: {nome} levou o prémio desta pergunta!",
      "Carimbo posto: {nome} é oficialmente a lenda desta ronda!"
    ]
  },

  mp_enganou: {
    emocao: "gargalhada",
    familia: [
      "{nomeA} caiu que nem um patinho na mentira de {nomeB}!",
      "Que golpe de mestre de {nomeB}! {nomeA} acreditou mesmo nisto!",
      "Apanhado! {nomeB} inventou e {nomeA} comprou logo a história!",
      "{nomeB} merece um Óscar pela mentira e {nomeA} caiu com as duas mãos!",
      "História completamente inventada por {nomeB}... e {nomeA} engoliu sem mastigar!"
    ],
    amigos: [
      "{nomeB} passou a perna a {nomeA} sem sequer pestanejar!",
      "{nomeA} acreditou mesmo na cantiga de {nomeB}! Que inocência!",
      "{nomeB} devia trabalhar nas notícias falsas — {nomeA} comprou tudo!"
    ]
  },

  mp_ninguem_acertou: {
    emocao: "choque",
    familia: [
      "Ninguém acertou na verdade?! Parabéns, vocês mentem melhor do que profissionais!",
      "Zero pessoas na verdade! A sala inteira foi enganada!",
      "Que vergonha alheia deliciosa! Ninguém reconheceu o facto verdadeiro!",
      "Incrível! A verdade estava à frente de todos e ninguém lhe pegou!"
    ],
    amigos: [
      "Ninguém acertou?! Esta sala é oficialmente um ninho de mentirosos!",
      "Zero na verdade! Não consigo confiar em mais ninguém nesta sala!",
      "Toda a gente caiu no conto do vigário! Que nível de criatividade!"
    ]
  },

  mp_verdade: {
    emocao: "festa",
    familia: [
      "E a verdade estava mesmo ali! Palmas para quem não se deixou enganar!",
      "Aí está a resposta verdadeira! Quem acertou encheu os bolsos de pontos!",
      "A verdade vem sempre ao de cima! Parabéns aos detetives da família!",
      "Facto confirmado! Quem estudou ou teve sorte acabou de subir na tabela!"
    ],
    amigos: [
      "Verdade revelada! Agora já podem mandar bocas a quem caiu nas mentiras!",
      "E aí está ela! Alguns acertaram, outros acreditaram em contos de fadas!",
      "Fim do mistério! Palmas para quem ainda tem bom faro!"
    ]
  },

  tabela: {
    emocao: "idle",
    familia: [
      "{nome} segue na frente com {pontos} pontos! Mas ainda há muito jogo pela frente!",
      "Olha {nome} a liderar a tabela! Quem é que vai dar a volta a isto?",
      "No topo da classificação está {nome} com {pontos} pontos! Vai ser preciso transpirar para apanhar!",
      "Atenção ao líder: {nome} já soma {pontos} pontos! O resto da sala que acorde!"
    ],
    amigos: [
      "{nome} está no topo com {pontos} pontos! Vão deixá-lo fugir assim?",
      "Alguém pare {nome}, já vai com {pontos} pontos!",
      "{nome} está a dar uma aula com {pontos} pontos! Cadê a concorrência?"
    ]
  },

  podio: {
    emocao: "festa",
    familia: [
      "Aplausos de pé para {nome} — o grande campeão do Serão em Família com {pontos} pontos!",
      "E o troféu da noite fica com {nome}! Parabéns a toda a família por este serão espetacular!",
      "Fim de emissão! {nome} vence com {pontos} pontos e tem direito a escolher o filme da próxima vez!",
      "Que noite épica! {nome} subiu ao lugar mais alto do pódio com {pontos} pontos!"
    ],
    amigos: [
      "{nome} limpou a mesa toda com {pontos} pontos! Agora tem direito a gabar-se até amanhã!",
      "Vitória categórica de {nome} com {pontos} pontos! Os outros que treinem para a desforra!",
      "Taça levantada por {nome}! {pontos} pontos e respeito eterno no grupo!"
    ]
  },

  rs_sorteio: {
    emocao: "festa",
    familia: [
      "E a roda escolheu {nome} para abrir as hostilidades! Força nisso!",
      "Sorteio feito! {nome} tem a honra de rodar primeiro!",
      "A sorte sorriu para {nome}! Mãos no telemóvel e roda com alma!",
      "Primeiro giro da noite entregue a {nome}! Mostra lá o que vales!"
    ],
    amigos: [
      "A roda apontou para {nome}! Vamos ver se trazes sorte ou bancarrota!",
      "{nome} abre o espetáculo! A aposta está aberta para saber se acerta na primeira!",
      "Começa {nome}! Cuidado com o pino da bancarrota logo à saída!"
    ]
  },

  rs_bancarrota: {
    emocao: "gargalhada",
    familia: [
      "Ai, {nome}! Bancarrota! Foi tudo o que tinhas na ronda pelo cano abaixo!",
      "Que azar, {nome}! A bancarrota limpou-te o saldo provisório!",
      "Aí está o terror do programa! {nome} caiu na Bancarrota e voltou ao zero!",
      "Ui, que dor no coração! {nome}, a roda não teve piedade nenhuma!",
      "Lá se foram os pontos de {nome}! Ao menos a saúde está boa!"
    ],
    amigos: [
      "BANCARROTA! {nome}, nem deu tempo de aquecer os pontos!",
      "Limpeza geral na conta de {nome}! A roda é fria como gelo!",
      "Tchau, tchau pontos de {nome}! Bancarrota servida com classe!"
    ]
  },

  rs_escudo_salvou: {
    emocao: "surpreso",
    familia: [
      "O escudo salvou {nome} mesmo à última da hora! Que sorte!",
      "Escudo ativado! {nome} escapou por um triz e mantém a jogada!",
      "Que defesa monumental! O escudo de {nome} travou o desastre!",
      "Ninguém toca em {nome}! O escudo fez milagres nesta jogada!"
    ],
    amigos: [
      "Aquele escudo valeu ouro, {nome}! Safaste-te à grande!",
      "Não é hoje que {nome} cai! Escudo a brilhar!",
      "{nome} escapou ao abismo por um cabelo graças ao escudo!"
    ]
  },

  rs_perde_vez: {
    emocao: "olhar_desconfiado",
    familia: [
      "Perdeu a vez! Desculpa lá, {nome}, passa o microfone ao próximo.",
      "Ai, {nome}, parou no Perde a Vez! O teu saldo fica salvo, mas agora jogam os outros.",
      "Intervalo forçado para {nome}! Pelo menos não perdeste nenhum ponto!",
      "Que pena, {nome}! Desta vez ficas a assistir da bancada!"
    ],
    amigos: [
      "Perdeu a vez, {nome}! Senta-te lá um bocadinho enquanto os outros faturam.",
      "Folga obrigatória para {nome}! O teu saldo agradece, a paciência nem tanto!",
      "Passa o comando, {nome}! Agora é a vez da concorrência brilhar!"
    ]
  },

  rs_letra_multipla: {
    emocao: "festa",
    familia: [
      "Que tiro, {nome}! {quantidade} letras '{letra}' de uma só vez — mais {pontos} pontos!",
      "Brilhante, {nome}! Encheste o painel com a letra '{letra}'!",
      "Chuva de letras '{letra}'! {nome} acabou de somar {pontos} pontos numa só tacada!",
      "Que olhinho clínico, {nome}! {quantidade} vezes '{letra}' e +{pontos} na conta!"
    ],
    amigos: [
      "{nome} partiu a loiça toda com {quantidade} letras '{letra}'!",
      "Que assalto ao painel, {nome}! {quantidade} letras '{letra}' e +{pontos} pontos!",
      "{nome} descobriu o segredo do painel! +{pontos} pontos de bandeja!"
    ]
  },

  rs_letra_falhou: {
    emocao: "provocar",
    familia: [
      "Zero letras '{letra}'! {nome}, isso foi um tiro ao lado!",
      "Não há nenhum '{letra}' no painel! Passa a vez, {nome}.",
      "A letra '{letra}' hoje não veio trabalhar, {nome}!",
      "Procurámos por todo o lado e nada de '{letra}'! Mais sorte no próximo giro, {nome}!"
    ],
    amigos: [
      "Bola ao poste, {nome}! Zero letras '{letra}'!",
      "'{letra}'? Só se for no outro programa, {nome}!",
      "Falhanço épico com o '{letra}'! Obrigado por ajudares os outros, {nome}!"
    ]
  },

  rs_so_faltam_vogais: {
    emocao: "surpreso",
    familia: [
      "Atenção, sala! Já não há consoantes no painel — só faltam vogais ou resolver!",
      "Consoantes esgotadas! Agora é comprar vogal ou arriscar a solução!",
      "O painel está quase nu! Só sobram vogais para quem tiver coragem!",
      "Momento de decisão! Não há mais consoantes — quem fecha isto?"
    ],
    amigos: [
      "Acabaram-se as consoantes! Quem é que tem coragem para resolver já?",
      "Agora ou resolvem isto ou gastam os pontos em vogais!",
      "Cheira a vitória! Só faltam as vogais para o golpe final!"
    ]
  },

  rs_resolveu: {
    emocao: "festa",
    familia: [
      "RESOLVIDO! {nome} limpou o painel e levou o bónus para casa!",
      "É isso mesmo! Palmas para {nome}, que matou o painel sem hesitar!",
      "E assim se ganha uma ronda! {nome} acertou na mouche!",
      "Fantástico, {nome}! Painel fechado com chave de ouro!",
      "Aplausos no estúdio! {nome} decifrou tudo e encheu o cofre!"
    ],
    amigos: [
      "{nome} fechou a loja! Painel resolvido com classe!",
      "E pimba! {nome} resolveu o painel antes que os outros percebessem!",
      "Roubo limpo de {nome}! Painel resolvido e bónus no bolso!"
    ]
  },

  rs_falhou_resolver: {
    emocao: "gargalhada",
    familia: [
      "Quase, {nome}... mas não era nada disso! Passa a vez!",
      "Boa tentativa, {nome}, mas o painel não concorda contigo!",
      "Ai que susto! Pensei que era agora, {nome}, mas não!",
      "Palavra parecida, frase errada! Obrigado pela risada, {nome}!"
    ],
    amigos: [
      "Ao lado, {nome}! Isso era de outro programa de televisão!",
      "Inventaste uma frase nova, {nome}, mas o computador disse que não!",
      "Que tiro no pé, {nome}! Agora os outros agradecem a dica!"
    ]
  },

  rs_relampago: {
    emocao: "surpreso",
    familia: [
      "PAINEL RELÂMPAGO! Dedos no botão — o primeiro a carregar tenta resolver!",
      "Último painel a abrir letra a letra! Quem souber primeiro, carrega no botão!",
      "Atenção aos reflexos! O painel vai abrir sozinho — quem carregar primeiro leva o prémio!",
      "Energia máxima! Painel Relâmpago para decidir o grande vencedor!"
    ],
    amigos: [
      "Vale tudo no Painel Relâmpago! Quem tiver o dedo mais rápido leva 1500 pontos!",
      "Olhos colados na TV! Se carregarem à toa ficam cinco segundos congelados!",
      "Chegou o caos final! Painel Relâmpago a abrir!"
    ]
  },

  rm_obra_arte: {
    emocao: "surpreso",
    familia: [
      "Senhoras e senhores, apreciem esta obra de arte... ou lá o que isto for!",
      "Isto pertence ao Museu do Louvre... ou ao caixote do lixo! Inventem lá um título!",
      "Atenção ao talento artístico desta família! O que é que está aqui desenhado?",
      "Um minuto de silêncio para admirar este traço... alguém faz ideia do que é?"
    ],
    amigos: [
      "Olhem bem para esta obra-prima abstrata! Boa sorte a adivinhar o que é!",
      "Eu juro que tentei perceber isto antes do programa começar!",
      "Isto foi desenhado com um dedo ou com um cotovelo? Escrevam lá um palpite!"
    ]
  },

  rm_ninguem_percebeu: {
    emocao: "gargalhada",
    familia: [
      "{nome}, ninguém percebeu o teu desenho — nem a tua própria mãe!",
      "Zero acertos no desenho de {nome}! Arte moderna incompreendida!",
      "Não fiques triste, {nome}: o Picasso também não era entendido no início!",
      "{nome}, para a próxima escreve uma seta a dizer o que é!"
    ],
    amigos: [
      "Coitado de {nome}, ninguém acertou! Próxima vez desenha com legendas!",
      "Zero pessoas acertaram no rabisco de {nome}! Que mistério da humanidade!",
      "{nome}, oficialmente banido de aulas de educação visual!"
    ]
  },

  rm_picasso: {
    emocao: "festa",
    familia: [
      "Temos um Picasso na sala! Todos acertaram no desenho de {nome}!",
      "Brilhante, {nome}! Um traço digno de galeria de arte!",
      "Toda a sala reconheceu a obra de {nome}! Talento puro!",
      "Já podem emoldurar o telemóvel de {nome}! Pleno de acertos!"
    ],
    amigos: [
      "{nome} desenhou tão bem que ninguém se deixou enganar! Palmas!",
      "Impressionante, {nome}! Todos acertaram sem sequer suar!",
      "{nome} salvou a honra dos artistas amadores desta sala!"
    ]
  },

  rt_goleada: {
    emocao: "festa",
    familia: [
      "GOLEADA! {nomeA} nem deixou {nomeB} respirar — 100% dos votos!",
      "Vitória esmagadora de {nomeA} sobre {nomeB}! Que resposta de campeonato!",
      "{nomeA} atropelou {nomeB} nesta votação! Sem apelo nem agravo!",
      "Pleno de votos para {nomeA}! {nomeB}, isto doeu só de ver!"
    ],
    amigos: [
      "GOLEADA HISTÓRICA! {nomeA} arrasou {nomeB} sem piedade!",
      "Nem um voto de consolação para {nomeB}! {nomeA} levou tudo!",
      "Que tareia cómica de {nomeA} sobre {nomeB}!"
    ]
  },

  rt_empate: {
    emocao: "surpreso",
    familia: [
      "Empate certinho entre {nomeA} e {nomeB}! Dividam lá a taça ao meio!",
      "A sala ficou partida ao meio! Pontos iguais para os dois!",
      "Duelo digno de final! {nomeA} e {nomeB} empataram com categoria!",
      "Não há maneira de escolher entre {nomeA} e {nomeB}! Um ponto para cada!"
    ],
    amigos: [
      "Empate técnico! Os dois estiveram ao mesmo nível de loucura!",
      "Ninguém cedeu um milímetro entre {nomeA} e {nomeB}!",
      "Empate! A sala não soube se ria mais de {nomeA} ou de {nomeB}!"
    ]
  },

  rt_sem_palavras: {
    emocao: "provocar",
    familia: [
      "{nome} bloqueou! O silêncio também é uma resposta... mas não dá pontos!",
      "Ficou sem palavras, {nome}! Vitória automática para o adversário!",
      "Ecrã em branco para {nome}! A musa da comédia foi lanchar!",
      "{nome} decidiu que a melhor piada é o silêncio absoluto!"
    ],
    amigos: [
      "Apagão criativo de {nome}! Pontos de bandeja para o outro lado!",
      "{nome} desistiu de competir antes do apito final!",
      "Nem uma letra de {nome}! O adversário até agradece!"
    ]
  },

  rt_final: {
    emocao: "festa",
    familia: [
      "CHEGÁMOS À FINAL À TUGA! Todos na mesma pergunta e votam com medalhas!",
      "Última ronda! Deem tudo porque aqui distribuem-se Ouro, Prata e Bronze!",
      "Palco iluminado para a grande final! Todos contra todos pela melhor resposta!",
      "Agora é a doer! Usem a melhor piada da noite para levar o Ouro!"
    ],
    amigos: [
      "FINAL À TUGA! Todos contra todos — agora vê-se quem tem realmente piada!",
      "Hora das medalhas! Não guardem nada para a próxima vida!",
      "Última ronda! Aqui não há desculpas, é só pontaria!"
    ]
  },

  tr_streak: {
    emocao: "festa",
    familia: [
      "Atenção que {nome} já vai em {serie} certas seguidas! Alguém lhe tire a Wikipédia!",
      "Ninguém pára {nome}! {serie} respostas seguidas no alvo!",
      "{nome} está numa série imparável de {serie} certas! Já dá para ir ao concurso da TV!",
      "Que demonstração de cultura geral! {serie} seguidas para {nome}!"
    ],
    amigos: [
      "{nome} está on fire com {serie} certas seguidas! Isto é conhecimento ou bruxaria?",
      "Verifiquem o telemóvel de {nome}! {serie} seguidas não pode ser normal!",
      "{nome} vai em {serie} seguidas! Alguém lhe faça uma pergunta impossível!"
    ]
  },

  tr_todos_erraram: {
    emocao: "gargalhada",
    familia: [
      "Zero acertos?! Vou ter de mandar a sala toda de volta para a escola!",
      "Ninguém acertou nesta! Ainda bem que não havia prémio em dinheiro!",
      "Que silêncio constrangedor! Zero pessoas acertaram na resposta!",
      "Olha, ao menos erraram todos juntos! União familiar acima de tudo!"
    ],
    amigos: [
      "Zero em toda a linha! Que orgulho de cultura geral nesta sala!",
      "Ninguém acertou! Os professores de história acabaram de chorar!",
      "Que show de palpites ao lado! Zero pontos para o grupo inteiro!"
    ]
  },

  tr_todos_acertaram: {
    emocao: "festa",
    familia: [
      "100% de acertos! Afinal esta família sabe mesmo disto!",
      "Toda a sala acertou! Vou ter de dificultar a próxima pergunta!",
      "Pleno! Que orgulho apresentar um serão com gente tão sabida!",
      "Ninguém falhou esta! Pontos para toda a gente!"
    ],
    amigos: [
      "Pleno de acertos! Estão todos afiados hoje!",
      "Todos acertaram! Essa foi demasiado fácil, confessamos!",
      "100% no alvo! Parece que alguém estudou para o teste!"
    ]
  },

  tr_aposta_final: {
    emocao: "surpreso",
    familia: [
      "Chegou a Aposta Final! Olhem bem para a categoria e decidam quanto arriscam!",
      "Última pergunta da noite! Agora é hora de apostar com cabeça... ou com coragem!",
      "Tudo se decide agora! Escolham a aposta antes que o coração comece a disparar!",
      "Momento de tensão máxima! A categoria está no ecrã — quanto vale a vossa confiança?"
    ],
    amigos: [
      "APOSTA FINAL! Quem é que tem coragem para ir com tudo?",
      "Última ronda! É agora que se separam os corajosos dos cautelosos!",
      "Aposta na mesa! Quem acertar leva a glória, quem falhar paga a conta!"
    ]
  },

  tr_all_in: {
    emocao: "choque",
    familia: [
      "{nome} apostou TUDO na final! Coração forte ou loucura total!",
      "ALL-IN de {nome}! Tudo ou nada nesta última pergunta!",
      "Atenção ao gesto dramático: {nome} meteu todos os pontos em jogo!",
      "{nome} não tem medo do perigo — aposta máxima na final!"
    ],
    amigos: [
      "{nome} meteu a casa toda na Aposta Final! Que sangue-frio!",
      "ALL-IN de {nome}! Ou sai campeão ou sai com uma história épica!",
      "Sem rede de segurança! {nome} foi com tudo até ao fim!"
    ]
  }
};
