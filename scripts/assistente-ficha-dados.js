// Dados e regras puras do assistente de criação de ficha. Funciona sem rede e não depende da interface.
const assistenteFichaDados = (() => {
  const progressao = typeof progressaoFicha !== "undefined" ? progressaoFicha : require("./progressao-ficha.js");

  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const inteiro = (minimo, maximo, aleatorio) => minimo + Math.floor(aleatorio() * (maximo - minimo + 1));
  const escolher = (lista, aleatorio) => lista[Math.floor(aleatorio() * lista.length)];
  const numero = (valor) => (Number.isFinite(Number(valor)) ? Number(valor) : 0);
  const ladosDoDado = (tipo) => Number(String(tipo || "").replace(/\D/g, "")) || 0;
  const mediaDados = (quantidade, tipo) => numero(quantidade) * (ladosDoDado(tipo) + 1) / 2;

  const ATRIBUTOS = [
    { chave: "fisico", nome: "Físico" },
    { chave: "mente", nome: "Mente" },
    { chave: "emocao", nome: "Emoção" }
  ];
  const PERICIAS = [
    ["acrobacia", "Acrobacia"], ["animais", "Animais"], ["aptidao", "Aptidão"], ["atletismo", "Atletismo"],
    ["bruxaria", "Bruxaria"], ["carisma", "Carisma"], ["crime", "Crime"], ["disciplina", "Disciplina"],
    ["enganacao", "Enganação"], ["furtividade", "Furtividade"], ["inspecionar", "Inspecionar"],
    ["intimidar", "Intimidar"], ["intuicao", "Intuição"], ["luta", "Luta"], ["medicina", "Medicina"],
    ["oficio", "Ofício"], ["percepcao", "Percepção"], ["pontaria", "Pontaria"],
    ["sobrevivencia", "Sobrevivência"], ["vigor", "Vigor"]
  ].map(([chave, nome]) => ({ chave, nome }));

  const TEMAS = {
    espacial: "Viagem espacial que dá errado e criaturas cósmicas",
    cidade: "Futuro comunista, hipercomputador quântico e IAs",
    idilico: "Vida idílica corrompida por mutações e fusões"
  };

  const CLASSES = [
    { chave: "druida", nome: "Druida", arquetipo: "mistico", subclasses: ["Jardineiro", "Herbalista"] },
    { chave: "boticaria", nome: "Boticária", arquetipo: "suporte", subclasses: ["Alquimista", "Médico"] },
    { chave: "guerreiro", nome: "Guerreiro", arquetipo: "marcial", subclasses: ["Lutador", "Atirador"] },
    { chave: "ferreiro", nome: "Ferreiro", arquetipo: "suporte", subclasses: ["Engenheiro", "Armeiro"] },
    { chave: "necromante", nome: "Necromante", arquetipo: "mistico", subclasses: ["Ocultista", "Escriba"] },
    { chave: "coveiro", nome: "Coveiro", arquetipo: "mistico", subclasses: ["Vigia", "Elementalista"] }
  ];

  const PALAVRAS_CLASSE = {
    druida: ["raiz", "planta", "natureza", "esporo", "besta", "folha", "terra"],
    boticaria: ["erva", "veneno", "cura", "pocao", "esporo", "calmante", "unguento"],
    guerreiro: ["lamina", "espada", "marcial", "escudo", "golpe", "luta"],
    ferreiro: ["forja", "martelo", "aco", "bigorna", "reparo", "metal"],
    necromante: ["morte", "osso", "podridao", "alma", "sepulcral", "cinzas"],
    coveiro: ["pa", "terra", "tumba", "colheita", "sepulcro", "cova"]
  };
  const PALAVRAS_ARQUETIPO = {
    marcial: ["luta", "pontaria", "dano", "arma", "golpe"],
    mistico: ["bruxaria", "ritual", "essencia", "paranormal", "esoterico"],
    suporte: ["cura", "protecao", "armadura", "reparo", "suporte"]
  };

  // Valor de atributo ou perícia: quantidade de dados, lados e bônus fixo (tabela de "cálculos da ficha").
  const BONUS_VALOR = [0, 1, 2, 2, 3, 3, 4, 4, 5, 6];
  function dadosDoValor(valor) {
    const v = Number(valor);
    if (!progressao.valorValido(v)) throw new Error("O valor deve ser par, entre 4 e 20.");
    const quantidade = Math.floor(v / 4) + 1;
    const bonus = BONUS_VALOR[v / 2 - 1];
    return { quantidade, lados: v, bonus, texto: `${quantidade}d${v}` };
  }

  function periciasBase(valor = 4) {
    return Object.fromEntries(PERICIAS.map(({ chave }) => [chave, valor]));
  }
  function atributosBase(valor = 4) {
    return Object.fromEntries(ATRIBUTOS.map(({ chave }) => [chave, valor]));
  }

  function limitesNivel(nivel) {
    const situacao = progressao.analisar(nivel, atributosBase(), periciasBase());
    return {
      passosAtributos: situacao.atributos.total,
      passosPericias: situacao.pericias.total,
      tetoPericia: Number(nivel) === 1 ? 10 : 20,
      tetoAtributo: 20,
      grau: Math.min(10, Math.floor(Number(nivel) / 10)),
      maioresDados: Math.min(5, Math.max(2, Math.floor(Number(nivel) / 10))),
      criticoIguais: Number(nivel) >= 50 ? 3 : 2
    };
  }

  function distribuir(chaves, passos, tetoValor, aleatorio = Math.random, pesos = {}) {
    const valores = Object.fromEntries(chaves.map((chave) => [chave, 4]));
    const maximo = (tetoValor - 4) / 2;
    for (let gasto = 0; gasto < passos; gasto += 1) {
      const candidatas = chaves.filter((chave) => (valores[chave] - 4) / 2 < maximo);
      if (!candidatas.length) break;
      const total = candidatas.reduce((soma, chave) => soma + (pesos[chave] || 1), 0);
      let sorteio = aleatorio() * total;
      const escolhida = candidatas.find((chave) => (sorteio -= pesos[chave] || 1) < 0) || candidatas[candidatas.length - 1];
      valores[escolhida] += 2;
    }
    return valores;
  }

  const PESOS_ARQUETIPO = {
    marcial: {
      atributos: { fisico: 5 },
      pericias: { luta: 5, pontaria: 4, vigor: 5, atletismo: 3, acrobacia: 2, sobrevivencia: 2, intimidar: 2 }
    },
    mistico: {
      atributos: { mente: 4, emocao: 4 },
      pericias: { bruxaria: 6, disciplina: 5, intuicao: 3, percepcao: 3, sobrevivencia: 3, vigor: 2, inspecionar: 2 }
    },
    suporte: {
      atributos: { mente: 4, emocao: 3, fisico: 2 },
      pericias: { medicina: 5, oficio: 4, inspecionar: 3, carisma: 3, aptidao: 4, disciplina: 4, vigor: 2, sobrevivencia: 2 }
    }
  };

  function arquetipoDaClasse(nomeClasse) {
    const chave = normalizar(nomeClasse);
    return (CLASSES.find((classe) => normalizar(classe.nome) === chave || classe.chave === chave) || {}).arquetipo || null;
  }

  function sortearAtributos(nivel, aleatorio = Math.random, arquetipo = null) {
    const { passosAtributos, tetoAtributo } = limitesNivel(nivel);
    return distribuir(ATRIBUTOS.map((atributo) => atributo.chave), passosAtributos, tetoAtributo, aleatorio,
      (PESOS_ARQUETIPO[arquetipo] || {}).atributos);
  }

  function sortearPericias(nivel, aleatorio = Math.random, arquetipo = null) {
    const { passosPericias, tetoPericia } = limitesNivel(nivel);
    return distribuir(PERICIAS.map((pericia) => pericia.chave), passosPericias, tetoPericia, aleatorio,
      (PESOS_ARQUETIPO[arquetipo] || {}).pericias);
  }

  function resumoRecursos(nivel, atributos, pericias) {
    return progressao.calcularRecursos(nivel, atributos, pericias);
  }

  // ---------- Temas e nomes ----------
  const NOMES = {
    espacial: {
      prenomes: ["Aurelia", "Dante", "Iara", "Teo", "Lúcio", "Vesna", "Okoye", "Helena", "Caio", "Noor", "Rafaela", "Mateus", "Ayla", "Orion"],
      sobrenomes: ["Vasconcelos", "Orbital", "Kuiper", "Nascimento", "Andrade", "Tycho", "Duarte", "Solano", "Reis", "Mendes"],
      alcunhas: ["a Última do Convés", "Voz do Casco", "Sobrevivente do Setor 9", "Navegante Cego", "Filho da Órbita"],
      fontes: ["o vazio entre as estrelas", "um casco rompido", "o plasma do reator", "uma anomalia gravitacional", "a luz de uma estrela morta", "o sussurro cósmico"],
      complementos: ["do Vazio", "da Órbita", "de Plasma", "do Casco Rompido", "Nebular", "da Singularidade", "do Último Convés"],
      retratos: ["Tripulante em traje pressurizado com o visor trincado", "Oficial de bordo com cicatrizes de radiação", "Engenheira com olhos que refletem estrelas"]
    },
    cidade: {
      prenomes: ["Vera", "Lênin", "Zoya", "Ilya", "Katya", "Dmitri", "Sônia", "Bóris", "Nadia", "Tomás", "Irina", "Levi"],
      sobrenomes: ["Camarada-7", "Petrova", "Quantum", "Volkova", "Sandoval", "Qubit", "Ivanova", "Moraes", "Praxis", "Dornelles"],
      alcunhas: ["Unidade Vesper", "Consciência Auxiliar 12", "Operária do Bloco C", "Eco do Hipercomputador", "Voz da Rede"],
      fontes: ["o hipercomputador quântico", "uma sub-rotina divina", "o código-fonte do cosmos", "a rede do coletivo", "uma anomalia de dados", "um eco da IA-deus"],
      complementos: ["Quântico", "de Fase", "do Hiperprocessador", "Sináptico", "do Bloco Central", "da Rede", "de Superposição"],
      retratos: ["Operária com implantes neurais em brasa", "IA em corpo sintético com rachaduras de luz", "Engenheiro do Bloco C com tela no lugar do rosto"]
    },
    idilico: {
      prenomes: ["Marta", "Tobias", "Alice", "Joaquim", "Nina", "Otávio", "Rosa", "Leandro", "Clara", "Benedito", "Lia", "Hugo"],
      sobrenomes: ["da Horta", "Campos", "Ribeiro", "do Vale", "Moinho", "Pereira", "Silveira", "Alvorada", "Arruda", "Folhagem"],
      alcunhas: ["a que ouve as raízes", "Pastor de Corvos", "Filha do Pomar", "o Último Lúcido", "Moleiro Mudo"],
      fontes: ["as raízes que se mexem", "o esporo da lavoura", "o zumbido nas paredes", "a hera viva", "um mofo que sussurra", "o pasto doente"],
      complementos: ["da Raiz", "do Esporo", "da Colheita", "Fúngico", "da Hera", "do Pomar Podre", "do Moinho"],
      retratos: ["Moradora com galhos brotando nos braços", "Fazendeiro com pele de casca e olhos de coruja", "Criança com asas de mariposa nas costas"]
    }
  };

  function sortearNome(tema, aleatorio = Math.random) {
    const dados = NOMES[tema] || NOMES[escolher(Object.keys(NOMES), aleatorio)];
    const nome = `${escolher(dados.prenomes, aleatorio)} ${escolher(dados.sobrenomes, aleatorio)}`;
    return aleatorio() < 0.2 ? `${nome}, ${escolher(dados.alcunhas, aleatorio)}` : nome;
  }

  // Alcance em casas (0 a 100); sugestões: corpo a corpo 1, curto 4, médio 8, longo 12.
  const ALCANCES = [1, 4, 8, 12];
  const TIPOS_DANO = ["Cortante", "Perfurante", "Contundente", "Energia", "Químico", "Fogo", "Psíquico", "Cósmico"];
  const PROPRIEDADES = ["Leve", "Pesada", "Duas mãos", "Versátil", "Alcance", "Arremesso", "Rápida", "Precisa", "Brutal",
    "Não letal", "Quebra-armadura", "Área", "Recarga", "Mágica", "Vampírica"];

  // ---------- Avaliação de poder, custo e risco ----------
  const NIVEIS_RISCO = ["nenhum", "moderado", "alto"];
  const CONSEQUENCIAS = {
    moderado: [
      "Se o teste falhar por 5 ou mais, o efeito também atinge um aliado próximo.",
      "Ao usar, o personagem sofre 1d4 de dano que ignora Defesa.",
      "Se sair 1 em qualquer dado do teste, a habilidade fica indisponível até o fim da cena."
    ],
    alto: [
      "Em falha crítica, o efeito se volta contra o usuário e contra os aliados ao alcance.",
      "O usuário perde 1d6 de Determinação por dado rolado ao usar.",
      "Em falha, a entidade ou criatura invocada foge ao controle e o grupo precisa enfrentá-la até o fim da cena.",
      "Com menos de 50% de Determinação, o Mestre decide quem é o alvo do efeito."
    ]
  };

  function avaliarPoder(detalhes) {
    const d = detalhes || {};
    const partes = [];
    let pontos = 0;
    const somar = (rotulo, valor) => {
      if (valor > 0) {
        pontos += valor;
        partes.push({ rotulo, pontos: Math.round(valor * 10) / 10 });
      }
    };
    if (d.isDano) somar("Dano", mediaDados(d.quantidadeDadosDano, d.tipoDados) + numero(d.bonusDano));
    if (d.isCura) somar("Cura", mediaDados(d.quantidadeDadosCura, d.tipoDadosCura || d.tipoDados) + numero(d.bonusCura));
    somar("Armadura", numero(d.bonusArmadura) * 0.5);
    somar("Bônus de perícia", numero(d.bonusPericia && d.bonusPericia.bonus) * 2);
    somar("Bônus de atributo", numero(d.bonusAtributo && d.bonusAtributo.bonus) * 3);
    if (String(d.efeito || "").trim()) somar("Efeito extra", 3);
    const dificuldade = numero(d.resistencia && d.resistencia.dificuldade);
    if (dificuldade >= 15) somar("Resistência difícil", 2);
    const duracao = normalizar(d.duracao);
    if (d.persistente) somar("Persistente", 8);
    else if (/cena|permanente|ativo/.test(duracao)) somar("Longa duração", 4);
    else if (/([2-9]|\d\d) *(rodada|turno)/.test(duracao)) somar("Várias rodadas", 2);

    const custoBase = pontos <= 0 ? 0 : Math.max(1, Math.ceil(pontos / 4));
    const nivelRisco = pontos >= 24 ? "alto" : pontos >= 12 ? "médio" : "baixo";
    return { pontos: Math.round(pontos * 10) / 10, partes, custoBase, nivelRisco };
  }

  // Aceitar risco reduz o custo: moderado −25% e alto −50%, nunca abaixo de 1 PD se a habilidade faz algo.
  function aplicarRisco(detalhes, nivelRisco, aleatorio = Math.random) {
    const avaliacao = avaliarPoder(detalhes);
    const indice = Math.max(0, NIVEIS_RISCO.indexOf(nivelRisco));
    const reducao = [0, 0.25, 0.5][indice];
    const custo = avaliacao.custoBase === 0 ? 0 : Math.max(1, Math.round(avaliacao.custoBase * (1 - reducao)));
    const consequencia = indice === 0 ? "" : escolher(CONSEQUENCIAS[nivelRisco], aleatorio);
    return { ...avaliacao, custo, risco: nivelRisco, consequencia };
  }

  function dificuldadeSugerida(pontos) {
    return 10 + Math.min(6, Math.floor(pontos / 8));
  }

  // ---------- Habilidades e rituais ----------
  const TIPOS_PODER = {
    dano: { nome: "Dano", isDano: true },
    cura: { nome: "Cura", isCura: true },
    protecao: { nome: "Proteção", armadura: true },
    controle: { nome: "Controle", isDano: true, resistencia: true },
    utilitaria: { nome: "Utilitária" },
    invocacao: { nome: "Invocação", isDano: true, resistencia: true }
  };
  const SUBSTANTIVOS = {
    dano: ["Corte", "Pulso", "Rajada", "Estilhaço", "Sentença", "Golpe", "Descarga"],
    cura: ["Bálsamo", "Sopro", "Remendo", "Cântico", "Banho", "Reparo"],
    protecao: ["Casulo", "Véu", "Postura", "Escudo", "Carapaça", "Muralha"],
    controle: ["Laço", "Mordaça", "Âncora", "Névoa", "Teia", "Grilhão"],
    utilitaria: ["Passo", "Olhar", "Sussurro", "Mapa", "Eco", "Atalho"],
    invocacao: ["Chamado", "Legião", "Presença", "Rebento", "Convite", "Eco Vivo"]
  };
  const MODELOS_DESCRICAO = {
    dano: ["Canaliza {fonte} em um ataque brutal contra um alvo ao alcance.", "O personagem libera {fonte} em uma rajada que fere tudo à frente."],
    cura: ["Usa {fonte} para fechar feridas e devolver o fôlego de um aliado próximo.", "Transforma {fonte} em um alívio imediato para quem está ao toque."],
    protecao: ["Ergue {fonte} como barreira, reduzindo o dano que o personagem ou um aliado recebe.", "{fonte} envolve o alvo e endurece como armadura improvisada."],
    controle: ["{fonte} prende o alvo no lugar e o impede de agir livremente.", "O personagem faz {fonte} dobrar o ambiente e cercar o inimigo."],
    utilitaria: ["Usa {fonte} para revelar um caminho, uma pista ou uma fraqueza escondida.", "{fonte} abre uma vantagem fora do combate para o grupo."],
    invocacao: ["Chama {fonte} para lutar ao lado do grupo, com o risco de a presença escapar do controle.", "Dá forma a {fonte}, que obedece ao personagem enquanto durar a invocação."]
  };
  const DURACOES = ["Instantâneo", "Próximo turno", "Até 3 rodadas", "Até o fim da cena"];
  const TESTES_RESISTENCIA = PERICIAS.map((p) => p.nome);
  const PERICIAS_POR_ARQUETIPO = {
    marcial: ["Luta", "Pontaria", "Atletismo"],
    mistico: ["Bruxaria", "Disciplina", "Intuição"],
    suporte: ["Medicina", "Ofício", "Aptidão"]
  };
  const ATRIBUTO_POR_ARQUETIPO = { marcial: "Físico", mistico: "Mente", suporte: "Emoção" };

  function nomeDePoder(tipo, tema, aleatorio) {
    const dados = NOMES[tema] || NOMES.espacial;
    return `${escolher(SUBSTANTIVOS[tipo], aleatorio)} ${escolher(dados.complementos, aleatorio)}`;
  }

  function sortearPoder({ tipo, tema, arquetipo, ritual = false, aleatorio = Math.random } = {}) {
    const chaveTipo = TIPOS_PODER[tipo] ? tipo : escolher(Object.keys(TIPOS_PODER), aleatorio);
    const modelo = TIPOS_PODER[chaveTipo];
    const chaveTema = NOMES[tema] ? tema : escolher(Object.keys(NOMES), aleatorio);
    const foco = PERICIAS_POR_ARQUETIPO[arquetipo] ? arquetipo : escolher(Object.keys(PERICIAS_POR_ARQUETIPO), aleatorio);
    const detalhes = {
      nome: nomeDePoder(chaveTipo, chaveTema, aleatorio),
      custo: 0,
      resistencia: { teste: "", dificuldade: 0 },
      descricao: escolher(MODELOS_DESCRICAO[chaveTipo], aleatorio).replace("{fonte}", escolher(NOMES[chaveTema].fontes, aleatorio)),
      isDano: Boolean(modelo.isDano),
      isCura: Boolean(modelo.isCura),
      quantidadeDadosDano: 0,
      quantidadeDadosCura: 0,
      tipoDados: "",
      tipoDadosCura: "",
      bonusArmadura: 0,
      bonusDano: 0,
      bonusCura: 0,
      efeito: "",
      duracao: escolher(DURACOES.slice(0, 3), aleatorio),
      alcance: modelo.isDano ? 4 : modelo.isCura ? 1 : 0,
      bonusPericia: { nome: "", bonus: 0 },
      bonusAtributo: { nome: "", bonus: 0 }
    };
    const dado = () => escolher(["d6", "d8", "d10", "d12"], aleatorio);
    if (modelo.isDano) {
      detalhes.quantidadeDadosDano = inteiro(1, chaveTipo === "invocacao" ? 3 : 2, aleatorio);
      detalhes.tipoDados = dado();
      detalhes.bonusDano = inteiro(0, 4, aleatorio);
    }
    if (modelo.isCura) {
      detalhes.quantidadeDadosCura = inteiro(1, 2, aleatorio);
      detalhes.tipoDados = dado();
      detalhes.tipoDadosCura = detalhes.tipoDados;
      detalhes.bonusCura = inteiro(0, 3, aleatorio);
    }
    if (modelo.armadura) {
      detalhes.bonusArmadura = inteiro(3, 12, aleatorio);
      detalhes.duracao = "Até o fim da cena";
      detalhes.efeito = "Reduz o dano recebido pelo alvo enquanto a proteção durar.";
    }
    if (chaveTipo === "controle") detalhes.efeito = "Imobiliza ou atrasa o alvo se ele falhar na resistência.";
    if (chaveTipo === "utilitaria") detalhes.efeito = "Concede uma informação ou vantagem narrativa ao grupo.";
    if (chaveTipo === "invocacao") {
      detalhes.efeito = "Cria uma presença aliada que age no turno do usuário.";
      detalhes.duracao = "Até 3 rodadas";
    }
    if (chaveTipo !== "utilitaria" || aleatorio() < 0.5) {
      detalhes.bonusPericia = { nome: escolher(PERICIAS_POR_ARQUETIPO[foco], aleatorio), bonus: inteiro(1, 2, aleatorio) };
    }
    if (aleatorio() < 0.4) detalhes.bonusAtributo = { nome: ATRIBUTO_POR_ARQUETIPO[foco], bonus: 1 };
    if (modelo.resistencia) {
      const teste = escolher(TESTES_RESISTENCIA, aleatorio);
      detalhes.resistencia = { teste, atributo: "", pericia: teste, dificuldade: 12 };
    }
    const avaliacao = avaliarPoder(detalhes);
    if (modelo.resistencia) detalhes.resistencia.dificuldade = dificuldadeSugerida(avaliacao.pontos);
    detalhes.custo = avaliarPoder(detalhes).custoBase;
    if (ritual) {
      detalhes.bonusPericia = detalhes.bonusPericia.nome ? { ...detalhes.bonusPericia, nome: "Bruxaria" } : detalhes.bonusPericia;
      detalhes.duracao = detalhes.duracao === "Instantâneo" ? "Lançamento instantâneo" : detalhes.duracao;
    }
    return { tipo: chaveTipo, tema: chaveTema, detalhes };
  }

  // ---------- Armas ----------
  const ARMAS = {
    nomes: ["Lâmina", "Cutelo", "Pistola", "Foice", "Martelo", "Arpão", "Lança", "Bastão", "Machado", "Rifle", "Serra", "Chicote"],
    categorias: { Luta: ["Arma corpo a corpo", "Canalizadora"], Pontaria: ["Arma de projétil", "Arma de energia"], Bruxaria: ["Canalizadora"] }
  };

  function sortearArma({ tema, arquetipo, aleatorio = Math.random } = {}) {
    const chaveTema = NOMES[tema] ? tema : escolher(Object.keys(NOMES), aleatorio);
    const dados = NOMES[chaveTema];
    const pericia = arquetipo === "mistico" && aleatorio() < 0.5 ? "Bruxaria"
      : escolher(["Luta", "Luta", "Pontaria"], aleatorio);
    const propriedades = [];
    while (propriedades.length < inteiro(1, 3, aleatorio)) {
      const propriedade = escolher(PROPRIEDADES, aleatorio);
      if (!propriedades.includes(propriedade)) propriedades.push(propriedade);
    }
    const quantidade = inteiro(1, 2, aleatorio);
    const arma = {
      nome: `${escolher(ARMAS.nomes, aleatorio)} ${escolher(dados.complementos, aleatorio)}`,
      descricao: `Arma que guarda ${escolher(dados.fontes, aleatorio)}, ${escolher(["pesada e ruidosa", "leve e silenciosa", "estranhamente quente ao toque", "coberta de marcas que ninguém decifra"], aleatorio)}.`,
      categoria: escolher(ARMAS.categorias[pericia], aleatorio),
      pericia,
      alcance: pericia === "Luta" ? 1 : escolher(ALCANCES.slice(1), aleatorio),
      dano: { dados: `${quantidade}d${escolher([6, 8, 10, 12], aleatorio)}`, tipo: escolher(TIPOS_DANO, aleatorio), bonus: inteiro(0, 4, aleatorio) },
      propriedades,
      porcentagemRouboVida: propriedades.includes("Vampírica") ? inteiro(10, 30, aleatorio) : 0,
      peso: Math.round((0.5 + aleatorio() * 5) * 10) / 10
    };
    return { tema: chaveTema, arma };
  }

  function sortearRitual({ tema, arquetipo, aleatorio = Math.random } = {}) {
    const tipo = escolher(["dano", "dano", "cura", "controle", "protecao"], aleatorio);
    const { detalhes } = sortearPoder({ tipo, tema, arquetipo, ritual: true, aleatorio });
    return { tipo, ritual: detalhes };
  }

  // ---------- Catálogo ----------
  const LIMITE_CATALOGO = 50;
  function sugerirDoCatalogo(itens, contexto = {}, quantidade = 5) {
    if (!Array.isArray(itens) || itens.length <= LIMITE_CATALOGO) return [];
    const classe = normalizar(contexto.classe);
    const arquetipo = contexto.arquetipo || arquetipoDaClasse(contexto.classe);
    const palavras = new Set([
      ...((CLASSES.find((c) => c.chave === classe || normalizar(c.nome) === classe) || {}).chave
        ? PALAVRAS_CLASSE[(CLASSES.find((c) => c.chave === classe || normalizar(c.nome) === classe)).chave] : []),
      ...(PALAVRAS_ARQUETIPO[arquetipo] || []),
      ...((contexto.pericias || []).map(normalizar)),
      ...(NOMES[contexto.tema] ? NOMES[contexto.tema].fontes.flatMap((fonte) => normalizar(fonte).split(" ")).filter((p) => p.length > 4) : [])
    ]);
    const pontuados = itens.map((item, indice) => {
      const texto = normalizar([item.nome, item.descricao, item.categoria, item.pericia, item.efeito, ...(item.propriedades || [])].join(" "));
      const tokens = new Set(texto.split(" "));
      let pontos = 0;
      palavras.forEach((palavra) => { if (tokens.has(palavra) || (palavra.length > 4 && texto.includes(palavra))) pontos += 1; });
      return { item, indice, pontos };
    });
    return pontuados.sort((a, b) => b.pontos - a.pontos || a.indice - b.indice).slice(0, quantidade).map(({ item }) => item);
  }

  // ---------- Pendências ----------
  function pendencias(estado) {
    const lista = [];
    const vazio = (valor) => !String(valor || "").trim();
    if (vazio(estado.nome)) lista.push({ chave: "nome", mensagem: "Falta o nome do personagem." });
    if (vazio(estado.classe)) lista.push({ chave: "classe", mensagem: "Falta escolher a classe." });
    if (vazio(estado.subclasse)) lista.push({ chave: "subclasse", mensagem: "Falta escolher a subclasse." });
    if (!estado.temRetrato) lista.push({ chave: "retrato", mensagem: "Falta adicionar um retrato." });
    if (progressao.nivelValido(estado.nivel)) {
      const situacao = progressao.analisar(estado.nivel, estado.atributos, estado.pericias);
      if (situacao.atributos.restantes > 0) lista.push({ chave: "atributos", mensagem: `Sobram ${situacao.atributos.restantes} passos de atributo.` });
      if (situacao.pericias.restantes > 0) lista.push({ chave: "pericias", mensagem: `Sobram ${situacao.pericias.restantes} passos de perícia.` });
      if (situacao.irregular) lista.push({ chave: "irregular", mensagem: "Há valores acima do permitido para o nível." });
    }
    (estado.habilidades || []).forEach((habilidade, indice) => {
      ["nome", "custo", "descricao"].forEach((campo) => {
        if (vazio(habilidade[campo])) lista.push({ chave: `habilidade:${indice}:${campo}`, mensagem: `Habilidade ${indice + 1}: falta ${campo === "descricao" ? "a descrição" : `o ${campo}`}.` });
      });
    });
    return lista;
  }

  // ---------- Personagem aleatório ----------
  function sortearPersonagem({ nivel = 1, tema, aleatorio = Math.random } = {}) {
    const chaveTema = NOMES[tema] ? tema : escolher(Object.keys(NOMES), aleatorio);
    const classe = escolher(CLASSES, aleatorio);
    const subclasse = escolher(classe.subclasses, aleatorio);
    const atributos = sortearAtributos(nivel, aleatorio, classe.arquetipo);
    const pericias = sortearPericias(nivel, aleatorio, classe.arquetipo);
    const tipos = Object.keys(TIPOS_PODER);
    const habilidades = Array.from({ length: 4 }, (_, i) => sortearPoder({
      tipo: i === 0 ? (classe.arquetipo === "suporte" ? "cura" : "dano") : escolher(tipos, aleatorio),
      tema: chaveTema, arquetipo: classe.arquetipo, aleatorio
    }).detalhes);
    return {
      tema: chaveTema,
      nome: sortearNome(chaveTema, aleatorio),
      nivel: Number(nivel),
      classe: classe.nome,
      subclasse,
      arquetipo: classe.arquetipo,
      atributos,
      pericias,
      recursos: resumoRecursos(nivel, atributos, pericias),
      defesa: 0,
      habilidades,
      armas: [sortearArma({ tema: chaveTema, arquetipo: classe.arquetipo, aleatorio }).arma],
      rituais: classe.arquetipo === "mistico" || aleatorio() < 0.4
        ? [sortearRitual({ tema: chaveTema, arquetipo: classe.arquetipo, aleatorio }).ritual] : []
    };
  }

  // ---------- Explicações ----------
  const campo = (titulo, resumo, serve, naFicha, influencia, sugestoes = []) =>
    ({ titulo, resumo, serve, naFicha, influencia, sugestoes });

  const AJUDA = {
    nome: campo("Nome", "Como o personagem é chamado.",
      "Identificar o personagem no menu, nos arquivos exportados e na mesa.",
      "Aparece em destaque no topo da coluna da direita.",
      "Não altera nenhuma regra.",
      ["Combine um nome comum com uma alcunha que revele o passado (ex.: \"Marta da Horta, a que ouve as raízes\").", "Em ambientes de ficção científica, códigos e números também funcionam (ex.: \"Unidade Vesper-7\")."]),
    nivel: campo("Nível", "O quanto o personagem evoluiu. Todo personagem novo começa no nível 1.",
      "Define os passos de atributo e perícia, o bônus de nível no dano, o grau das habilidades e a Vida/Determinação.",
      "O painel de progressão mostra os passos que ainda restam e recalcula Vida e Determinação.",
      "Passos de atributo = min(27, 5 + piso(nível/3)); perícias = min(180, 10 + 2×(nível−1)). A cada 10 níveis (grau) sobem o multiplicador de Vida/Determinação, o bônus de dano e a evolução das habilidades. No nível 1 nenhuma perícia passa de 10.",
      ["Comece pelo nível 1, a menos que o Mestre peça outro."]),
    classe: campo("Classe", "A vocação do personagem.",
      "Define o arquétipo (marcial, místico ou suporte) e as habilidades de classe.",
      "Texto livre abaixo do nível. A ficha reconhece Druida, Boticária, Guerreiro, Ferreiro, Necromante e Coveiro.",
      "Marcial: +2 de dano nos ataques (grau 1+) e −1 PD de custo em habilidades de 2+ PD (grau 3+). Místico: +2 de dificuldade de resistência. Suporte: +2 de cura e de armadura.",
      CLASSES.map((c) => `${c.nome} (${c.arquetipo})`)),
    subclasse: campo("Subclasse", "A especialização dentro da classe.",
      "Dar ao personagem um segundo ofício e aplicar o arquétipo da subclasse.",
      "Texto livre ao lado da classe. O assistente sugere sempre uma única palavra: um trabalho que o personagem poderia ter.",
      "Lutador e Atirador são marciais; Ocultista e Elementalista são místicos; Médico, Alquimista e Engenheiro são suporte. Arquétipos iguais acumulam seus bônus.",
      CLASSES.flatMap((c) => c.subclasses.map((s) => `${s} (${c.nome})`))),
    retrato: campo("Retrato", "A imagem do personagem.",
      "Ajudar o grupo a visualizar o personagem; ele também aparece nas fichas importadas e no menu.",
      "Clique no espaço à esquerda para escolher uma imagem do aparelho.",
      "Não altera nenhuma regra. O retrato muda de aparência conforme a Vida e a Determinação caem na ficha jogável.",
      ["Mostre uma marca da história: um traje rasgado, um implante, algo que cresce onde não devia."]),
    fisico: campo("Físico", "Força, resistência, rapidez, saúde geral, altura e peso.",
      "Teste de tudo que depende do corpo.",
      "Valor par de 4 a 20 que define os dados rolados (4 = 2d4, 6 = 2d6, 8 = 3d8, 10 = 3d10, 12 = 4d12, 14 = 4d14, 16 = 5d16, 18 = 5d18, 20 = 6d20) e o bônus fixo.",
      "É o principal multiplicador da Vida: Vida = (3+B)×Físico + (2+B)×(Vigor + Sobrevivência), com B = piso(nível/10).",
      ["Um personagem marcial costuma gastar 2 ou 3 pontos aqui.", "Se o personagem é frágil, mantenha 4 e invista em Mente ou Emoção."]),
    mente: campo("Mente", "Resolver problemas complexos, entender estruturas lógicas e sociais, memória e rapidez de raciocínio sob pressão.",
      "Testes de raciocínio, ritual e investigação.",
      "Valor par de 4 a 20; define os dados rolados como os demais atributos.",
      "Entra na Determinação: (3+B)×(Mente + Emoção) + (2+B)×Disciplina.",
      ["Personagens místicos e de suporte costumam investir em Mente."]),
    emocao: campo("Emoção", "Manter a compostura sob estresse, entender sentimentos e ter autocontrole.",
      "Testes de calma, empatia e autocontrole.",
      "Valor par de 4 a 20; define os dados rolados como os demais atributos.",
      "Entra na Determinação junto com a Mente. Determinação é a reserva usada por habilidades e rituais, e também mede a sanidade do personagem.",
      ["Se o personagem será exposto a criaturas cósmicas, uma Emoção maior ajuda a resistir."]),
    pericias: campo("Perícias", "As 20 especialidades do personagem.",
      "Cada teste rola atributo + perícia e soma os maiores dados.",
      "Todas começam em 4. No nível 1 você tem 10 passos e nenhuma perícia passa de 10.",
      "Vigor e Sobrevivência alimentam a Vida; Disciplina alimenta a Determinação. Pontaria, Luta e Bruxaria geram ataques com cálculo de dano.",
      ["Distribua poucos passos em muitas perícias para um personagem versátil, ou concentre para um especialista."]),
    vida: campo("Vida", "O quanto de dano físico o personagem aguenta.",
      "Ao chegar a 0 o personagem fica em estado crítico.",
      "O máximo é calculado automaticamente; o valor atual você edita durante o jogo.",
      "Vida = (3+B)×Físico + (2+B)×(Vigor + Sobrevivência). Exemplo no nível 1: Físico 6, Vigor 4, Sobrevivência 4 → 3×6 + 2×8 = 34.",
      ["Se a Vida ficou baixa, suba Físico, Vigor ou Sobrevivência."]),
    determinacao: campo("Determinação", "A sanidade e a energia do personagem (PD).",
      "Paga o custo das habilidades e rituais; ao cair muito, o personagem enfrenta colapso e testes de Assimilação.",
      "O máximo é calculado automaticamente; o valor atual você edita no jogo.",
      "Determinação = (3+B)×(Mente + Emoção) + (2+B)×Disciplina. Exemplo no nível 1: Mente 4, Emoção 4, Disciplina 4 → 3×8 + 2×4 = 32.",
      ["Habilidades poderosas gastam muito; garanta Determinação suficiente."]),
    defesa: campo("Defesa", "A proteção que reduz o dano recebido.",
      "Armaduras reduzem o dano recebido; sem armadura o valor é 0.",
      "Aparece ao lado do escudo. Com peças equipadas, a ficha usa a soma da redução de dano delas automaticamente.",
      "Bônus de armadura de habilidades persistentes ativas soma-se à Defesa exibida.",
      ["No nível 1, deixe 0: não se usa armadura nenhuma."]),
    habilidades: campo("Habilidades", "Os poderes especiais do personagem.",
      "Cada habilidade tem nome, custo em PD e uma descrição; os Detalhes definem o que ela faz em números.",
      "Use Detalhes para dano, cura, armadura, duração, resistência e bônus; habilidades com detalhes evoluem sozinhas com o nível.",
      "O custo é pago com Determinação. Quanto mais a habilidade faz, maior o custo ou maior o risco de perder o controle.",
      ["Comece com a habilidade da subclasse e crie uma de cada tipo: ataque, suporte e utilidade."]),
    "habilidade-nome": campo("Nome da habilidade", "O título do poder.",
      "Identificar a habilidade e combinar com o catálogo do repositório.",
      "Aparece na faixa clara e é usado para localizar os detalhes e a evolução da habilidade.",
      "Habilidades com o mesmo nome do catálogo recebem os valores base dele.",
      ["Substantivo + complemento do tema (ex.: \"Eco da Rede\", \"Sopro do Esporo\")."]),
    "habilidade-custo": campo("Custo", "Quantos PD (Determinação) a habilidade gasta.",
      "Equilibrar o poder: habilidades fortes custam mais ou trazem riscos.",
      "Aparece no canto da faixa.",
      "O assistente sugere o custo pelos dados, bônus, efeitos e duração. Marcial no grau 3+ paga 1 PD a menos quando o custo é 2 ou mais.",
      ["0 PD só para efeitos pequenos, passivos ou limitados.", "Habilidades com risco de perder o controle podem custar menos."]),
    "habilidade-descricao": campo("Descrição", "O que o personagem faz e como parece.",
      "Explicar a habilidade para o grupo e para o Mestre.",
      "Aparece abaixo da faixa da habilidade.",
      "Não altera números; os números ficam nos Detalhes.",
      ["Descreva a fonte do poder: o hipercomputador, a raiz, o vazio entre as estrelas."]),
    isDano: campo("Causa dano", "Marca que a habilidade fere alguém.",
      "Ativa o cálculo de dano da habilidade.",
      "Habilita a quantidade de dados e o bônus de dano.",
      "Habilidades de dano recebem o bônus fixo do grau e, para marciais, +2 de dano."),
    isCura: campo("Cura", "Marca que a habilidade recupera Vida.",
      "Ativa o cálculo de cura.",
      "Habilita a quantidade de dados e o bônus de cura.",
      "Suporte soma +2 de cura a partir do grau 1."),
    quantidadeDadosDano: campo("Quantidade de dados", "Quantos dados a habilidade rola.",
      "Aumentar o efeito sem mudar o bônus fixo.",
      "Somados em separado, com teste de crítico próprio.",
      "Cresce com o grau do nível (de +1 dado no grau 2 até +8 no grau 10).",
      ["1 ou 2 dados para um poder inicial."]),
    tipoDados: campo("Tipo de dado", "Quantos lados tem cada dado (d6, d8, d10...).",
      "Dá a variação do resultado.",
      "Aceita formatos como d6, d8, d10, d12.",
      "Sobe 2 lados por passo de evolução, até d20.",
      ["d6 ou d8 para efeitos baixos; d10 e d12 para golpes fortes."]),
    bonusArmadura: campo("Bônus de armadura", "Proteção que a habilidade concede.",
      "Reduzir o dano recebido enquanto o efeito durar.",
      "Habilidades persistentes ativas somam esse valor à Defesa exibida.",
      "Recebe o bônus fixo do grau e, para suporte, +2.",
      ["3 a 12 no nível 1."]),
    bonusDano: campo("Bônus de dano", "Dano fixo somado aos dados.",
      "Garantir um mínimo de efeito.",
      "Somado ao dano base do ataque.",
      "Recebe o bônus fixo do grau (+2 a +18).",
      ["0 a 4 no nível 1."]),
    bonusCura: campo("Bônus de cura", "Cura fixa somada aos dados.",
      "Garantir cura mínima.",
      "Somado ao resultado dos dados de cura.",
      "Recebe o bônus fixo do grau.",
      ["0 a 3 no nível 1."]),
    efeito: campo("Efeito", "O que mais a habilidade faz além dos números.",
      "Descrever condições, movimentos ou vantagens.",
      "Texto livre exibido nos detalhes.",
      "Um efeito extra aumenta o custo sugerido.",
      ["Descreva o resultado em uma frase."]),
    duracao: campo("Duração", "Por quanto tempo a habilidade dura.",
      "Controlar o quanto ela pode mudar a cena.",
      "Texto livre.",
      "Longas durações aumentam o custo sugerido; \"Persistente\" exige manutenção em PD.",
      ["Instantâneo, Próximo turno, Até 3 rodadas, Até o fim da cena."]),
    resistencia: campo("Resistência", "Teste que o alvo faz para evitar ou reduzir o efeito.",
      "Dar uma chance de defesa.",
      "Informe o atributo e a perícia do alvo (testados separadamente) e a dificuldade.",
      "A dificuldade sobe com o grau (de +3 no grau 1 até +18 no grau 10) e, em místicos, +2. O assistente sugere 10 + piso(pontos/8), até 16.",
      ["Vigor para efeitos físicos; Disciplina para efeitos mentais."]),
    bonusPericia: campo("Bônus de perícia", "Bônus somado a um teste de perícia.",
      "Fazer a habilidade melhorar uma perícia.",
      "Escolha a perícia e o valor.",
      "Cresce com o grau (de +1 no grau 2 até +5 no grau 10).",
      ["Use a perícia que a habilidade usa (Luta, Bruxaria, Medicina...)."]),
    bonusAtributo: campo("Bônus de atributo", "Bônus somado a um teste de atributo.",
      "Fazer a habilidade melhorar um atributo.",
      "Escolha o atributo e o valor.",
      "Cresce com o grau (de +1 no grau 2 até +5 no grau 10).",
      ["Físico para golpes, Mente para rituais, Emoção para suporte."]),
    persistente: campo("Persistente", "A habilidade permanece ativa por uma cena inteira.",
      "Dar efeitos prolongados.",
      "Ativar e manter custam o custo da habilidade em PD cada.",
      "Somam bônus de perícia, atributo e armadura enquanto ativas.",
      ["Use em buffs poderosos."]),
    armas: campo("Armas", "Equipamentos de ataque.",
      "Dão dados e bônus de dano.",
      "Ficam no painel de equipamentos, abaixo da ficha.",
      "Dano base = 2 maiores dados de cada atributo/perícia + bônus da arma + bônus de nível; os dados da arma são somados à parte."),
    "arma-pericia": campo("Perícia da arma", "A perícia usada para atacar.",
      "Definir como o ataque é rolado.",
      "Luta para corpo a corpo, Pontaria para projéteis, Bruxaria para canalizadoras.",
      "Luta, Pontaria e Bruxaria geram cálculo de dano mesmo sem acertar."),
    "arma-dano": campo("Dano da arma", "Dados, tipo e bônus de dano.",
      "Definir o poder da arma.",
      "Ex.: 1d10 + 1d10, tipo Cortante, bônus +4.",
      "O bônus fixo soma ao dano base; os dados têm crítico próprio.",
      ["1d6 a 2d12, bônus 0 a 4 no nível 1."]),
    "arma-propriedades": campo("Propriedades", "Características especiais da arma.",
      "Descrever como a arma se comporta.",
      "Lista de rótulos (Leve, Pesada, Rápida, Vampírica...).",
      "São informativas; o Mestre decide o efeito exato.",
      ["Escolha 1 a 3."]),
    rituais: campo("Rituais", "Poderes usados com Bruxaria.",
      "Consomem PD e têm efeito, duração e resistência.",
      "Ficam no painel de equipamentos.",
      "Seguem o mesmo cálculo de custo e risco das habilidades.")
  };

  const PERICIAS_AJUDA = {
    acrobacia: ["Equilíbrio, saltos, cambalhotas e se esquivar com agilidade.", "Esquivar de ataques, atravessar terrenos difíceis."],
    animais: ["Lidar com animais, adestrar e entender padrões de comportamento.", "Acalmar uma fera, domar, prever o ataque de um bicho."],
    aptidao: ["Estar pronto para o que der e vier.", "Improvisar com o que há à mão e reagir a surpresas."],
    atletismo: ["Força e resistência em atividades físicas: correr, escalar, nadar, arremessar.", "Corridas, escaladas, travessias."],
    bruxaria: ["Entendimento do paranormal e dos saberes esotéricos e cósmicos.", "Lançar rituais; gera rolagem de ataque."],
    carisma: ["Presença, simpatia e capacidade de convencer.", "Negociar, liderar, conquistar confiança."],
    crime: ["Realizar tarefas malvistas pela sociedade.", "Arrombar, furtar, falsificar."],
    disciplina: ["Receber ordens e acatá-las, agindo conforme o dever mesmo sem ninguém pedir.", "Resistir ao medo e à loucura; alimenta a Determinação."],
    enganacao: ["Mentir, disfarçar e fingir.", "Blefar, disfarçar-se, plantar falsas pistas."],
    furtividade: ["Mover-se sem ser notado.", "Esconder-se e se aproximar em silêncio."],
    inspecionar: ["Analisar com cuidado um item, local ou estrutura.", "Procurar pistas e entender como algo funciona."],
    intimidar: ["Impor medo ou respeito.", "Coagir e pressionar."],
    intuicao: ["Perceber segundas intenções ou que algo está para acontecer.", "Detectar mentiras e emboscadas."],
    luta: ["Combate corpo a corpo.", "Ataques com armas brancas ou punhos; gera rolagem de ataque."],
    medicina: ["Cuidados médicos e primeiros socorros.", "Tratar ferimentos e doenças."],
    oficio: ["Criação de equipamentos.", "Forjar, reparar e melhorar armas e armaduras."],
    percepcao: ["Notar o que acontece ao redor com os sentidos.", "Ouvir passos, ver detalhes, sentir cheiros."],
    pontaria: ["Ataques à distância.", "Atirar e arremessar; gera rolagem de ataque."],
    sobrevivencia: ["Viver em ambientes hostis.", "Rastrear, achar abrigo e comida; alimenta a Vida."],
    vigor: ["Resistência a dor, esforço e doenças.", "Aguentar ferimentos e fadiga; alimenta a Vida."]
  };
  PERICIAS.forEach(({ chave, nome }) => {
    const [resumo, serve] = PERICIAS_AJUDA[chave];
    const alimenta = { vigor: "Soma na Vida.", sobrevivencia: "Soma na Vida.", disciplina: "Soma na Determinação." }[chave];
    AJUDA[`pericia:${chave}`] = campo(nome, resumo, serve,
      "Valor par de 4 a 20 que define os dados rolados junto com o atributo.",
      alimenta || (["luta", "pontaria", "bruxaria"].includes(chave) ? "Rolagens desta perícia geram cálculo de dano." : "Entra apenas nos testes."));
  });

  function ajudaDe(chave) {
    return AJUDA[chave] || null;
  }

  Object.assign(AJUDA, {
    "item-nome": campo("Nome", "Como o item ou poder é chamado.",
      "Identificar o item na ficha e na mesa.",
      "Aparece no título do cartão do equipamento ou da habilidade.",
      "Não altera regras; habilidades com o mesmo nome do catálogo recebem os valores base dele.",
      ["Substantivo + complemento do tema (ex.: \"Lâmina do Vazio\", \"Eco da Rede\")."]),
    "item-descricao": campo("Descrição", "Como o item ou poder parece e o que representa.",
      "Dar sabor e explicar a ficção para o grupo.",
      "Texto exibido no cartão do item.",
      "Não altera números.",
      ["Cite a fonte do poder do tema e um detalhe sensorial."]),
    "ritual-custo": campo("Custo", "Quantos PD (Determinação) o ritual gasta.",
      "Equilibrar rituais fortes com um preço.",
      "Exibido no cartão do ritual.",
      "O assistente sugere o custo pelos dados, bônus, efeito e duração, como nas habilidades.",
      ["Use o custo sugerido e ajuste conforme o Mestre pedir."]),
    quantidadeDadosCura: campo("Quantidade de dados de cura", "Quantos dados de cura são rolados.",
      "Aumentar a cura sem mudar o bônus fixo.",
      "Só vale quando \"Cura\" está marcada.",
      "Cresce com o grau do nível.",
      ["1 ou 2 dados para um poder inicial."]),
    tipoDadosCura: campo("Tipo de dado de cura", "Quantos lados tem cada dado de cura.",
      "Dar variação à cura.",
      "Se vazio, usa o tipo do dano.",
      "Sobe 2 lados por passo de evolução, até d20.",
      ["d6 ou d8 para curas iniciais."]),
    "resistencia-dificuldade": campo("Dificuldade da resistência", "Valor que o alvo precisa igualar ou superar no teste.",
      "Definir o quão difícil é resistir.",
      "Exibido junto ao teste de resistência.",
      "Sobe com o grau e, em místicos, +2. O assistente sugere 10 + piso(pontos/8), até 16.",
      ["10 a 16 no nível 1."]),
    condicao: campo("Condição aplicada", "Estado que o alvo recebe quando falha na resistência (ou sempre, se não houver teste).",
      "Controlar o alvo no combate solo sem rolar nada à mão.",
      "Escolha pelo seletor: penalidades (lento, atordoado, cego, amedrontado com d20 de medo, enfraquecido, abalado, exausto...), dano contínuo (sangrando, em chamas, envenenado, doente) ou benefícios (regenerando, protegido, inspirado, acelerado, fortalecido). Dura o número de rodadas da duração.",
      "Condições fortes devem custar mais PD; o assistente não altera o custo.",
      ["Lento para freios leves, atordoado só para efeitos raros."]),
    "arma-categoria": campo("Categoria da arma", "O tipo geral da arma.",
      "Agrupar a arma por modo de uso.",
      "Texto exibido no cartão da arma.",
      "Informativa; combine com a perícia (corpo a corpo → Luta, projétil → Pontaria, canalizadora → Bruxaria).",
      ["Arma corpo a corpo, Arma de projétil, Arma de energia, Canalizadora."]),
    "arma-alcance": campo("Alcance", "A distância em que a arma atinge.",
      "Definir onde o ataque funciona.",
      "Número exibido no cartão da arma e usado como distância no combate do modo solo.",
      "Quantidade de casas do mapa em que o ataque funciona, de 0 a 100.",
      ["1 para Luta; 4, 8 ou 12 para Pontaria."]),
    "arma-dano-tipo": campo("Tipo de dano", "A natureza do dano da arma.",
      "Dar identidade à arma e permitir resistências ou fraquezas.",
      "Texto exibido junto aos dados.",
      "Informativo; criaturas podem ter resistência a certos tipos.",
      ["Cortante, Perfurante, Contundente, Energia, Químico, Fogo, Psíquico, Cósmico."]),
    "arma-bonus": campo("Bônus de dano da arma", "Dano fixo somado aos dados da arma.",
      "Garantir dano mínimo.",
      "Somado ao dano base do ataque.",
      "Entra direto no cálculo de dano do ataque.",
      ["0 a 4 no nível 1."]),
    "arma-roubo": campo("Roubo de vida (%)", "Parte do dano causado que volta como Vida para quem ataca.",
      "Dar uma arma de sustentação.",
      "Percentual exibido no cartão da arma.",
      "Só faz sentido em armas vampíricas; 0 desativa.",
      ["0 na maioria das armas; 10 a 30 para armas vampíricas."]),
    "arma-peso": campo("Peso", "Quanto a arma pesa, em kg.",
      "Controlar a carga do personagem.",
      "Soma ao peso total da mochila e dos equipamentos.",
      "Pode afetar a capacidade de carga.",
      ["0,5 a 5 kg."]),
    "arma-tamanho": campo("Largura e altura", "Quantas células a arma ocupa na mochila.",
      "Organizar o inventário em grade.",
      "Define o espaço ocupado na grade da mochila.",
      "Itens grandes ocupam mais espaço.",
      ["1×1 para itens pequenos; 1×3 ou 1×4 para armas longas."])
  });

  // ---------- Campos editáveis de habilidades, armas e rituais ----------
  const CATEGORIAS_ARMA = ["Arma corpo a corpo", "Arma de projétil", "Arma de energia", "Canalizadora"];
  const DADOS = ["d4", "d6", "d8", "d10", "d12", "d20"];
  const EFEITOS = {
    dano: ["O alvo fica em Chamas e sofre 1d4 de dano no início do próximo turno.", "O alvo é empurrado 3 metros para trás.", "O alvo perde a reação até o fim do próximo turno."],
    cura: ["Remove uma condição negativa do alvo.", "O alvo recupera 1d4 de Determinação.", "O alvo ganha vantagem no próximo teste de Vigor."],
    protecao: ["Reduz o dano recebido pelo alvo enquanto a proteção durar.", "Aliados adjacentes dividem a proteção.", "O alvo ignora o próximo efeito de empurrão."],
    utilitaria: ["Concede uma informação ou vantagem narrativa ao grupo.", "Revela um caminho escondido por alguns minutos.", "O alvo ganha vantagem em Furtividade ou Percepção."]
  };
  const tipoDoPoder = (d) => (d.isCura && !d.isDano ? "cura" : d.isDano ? "dano" : numero(d.bonusArmadura) > 0 ? "protecao" : "utilitaria");
  const temaDe = (c, a) => (NOMES[c.tema] ? c.tema : escolher(Object.keys(NOMES), a));
  const campoDef = (caminho, rotulo, tipo, ajuda, sorteio, extras = {}) => ({ caminho, rotulo, tipo, ajuda, sorteio, ...extras });

  const CAMPOS_BASE_PODER = [
    campoDef("nome", "Nome", "texto", "item-nome", (c, a, item) => nomeDePoder(tipoDoPoder(item), temaDe(c, a), a)),
    campoDef("descricao", "Descrição", "area", "item-descricao", (c, a, item) =>
      escolher(MODELOS_DESCRICAO[tipoDoPoder(item) === "utilitaria" ? "utilitaria" : tipoDoPoder(item)], a).replace("{fonte}", escolher(NOMES[temaDe(c, a)].fontes, a)))
  ];
  const CAMPOS_PODER = [
    campoDef("isDano", "Causa dano", "booleano", "isDano", (c, a) => a() < 0.6),
    campoDef("isCura", "Cura", "booleano", "isCura", (c, a) => a() < 0.3),
    campoDef("quantidadeDadosDano", "Quantidade de dados de dano", "inteiro", "quantidadeDadosDano", (c, a) => inteiro(1, 3, a), { minimo: 0 }),
    campoDef("quantidadeDadosCura", "Quantidade de dados de cura", "inteiro", "quantidadeDadosCura", (c, a) => inteiro(1, 2, a), { minimo: 0 }),
    campoDef("tipoDados", "Tipo de dado de dano", "opcoes", "tipoDados", (c, a) => escolher(DADOS.slice(1, 5), a), { opcoes: DADOS, vazio: "—" }),
    campoDef("tipoDadosCura", "Tipo de dado de cura", "opcoes", "tipoDadosCura", (c, a) => escolher(DADOS.slice(1, 5), a), { opcoes: DADOS, vazio: "Igual ao de dano" }),
    campoDef("bonusDano", "Bônus de dano", "inteiro", "bonusDano", (c, a) => inteiro(0, 4, a), { minimo: 0 }),
    campoDef("bonusCura", "Bônus de cura", "inteiro", "bonusCura", (c, a) => inteiro(0, 3, a), { minimo: 0 }),
    campoDef("bonusArmadura", "Bônus de armadura", "inteiro", "bonusArmadura", (c, a) => inteiro(0, 12, a), { minimo: 0 }),
    campoDef("bonusPericia.nome", "Perícia beneficiada", "opcoes", "bonusPericia",
      (c, a) => escolher(PERICIAS_POR_ARQUETIPO[c.arquetipo] || PERICIAS.map((p) => p.nome), a), { opcoes: PERICIAS.map((p) => p.nome), vazio: "Nenhuma" }),
    campoDef("bonusPericia.bonus", "Bônus de perícia", "inteiro", "bonusPericia", (c, a) => inteiro(1, 4, a), { minimo: 0 }),
    campoDef("bonusAtributo.nome", "Atributo beneficiado", "opcoes", "bonusAtributo",
      (c, a) => escolher(ATRIBUTOS.map((x) => x.nome), a), { opcoes: ATRIBUTOS.map((x) => x.nome), vazio: "Nenhum" }),
    campoDef("bonusAtributo.bonus", "Bônus de atributo", "inteiro", "bonusAtributo", (c, a) => inteiro(1, 3, a), { minimo: 0 }),
    campoDef("condicao", "Condição aplicada ao alvo", "opcoes", "condicao", () => "", { opcoes: ["lento", "imobilizado", "atordoado", "cego", "silenciado", "desarmado", "amedrontado", "enfraquecido", "derrubado", "vulneravel", "sangrando", "em chamas", "envenenado", "abalado", "alquebrado", "apavorado", "debilitado", "fatigado", "exausto", "paralisado", "inconsciente", "indefeso", "petrificado", "confuso", "fascinado", "enjoado", "doente", "ofuscado", "surdo", "emaranhado", "agarrado", "desprevenido", "regenerando", "regeneracao de determinacao", "protegido", "inspirado", "acelerado", "fortalecido"], vazio: "Nenhuma" }),
    campoDef("resistencia.atributo", "Atributo do teste de resistência", "opcoes", "resistencia", () => "", { opcoes: ATRIBUTOS.map((x) => x.nome), vazio: "Nenhum" }),
    campoDef("resistencia.pericia", "Perícia do teste de resistência", "opcoes", "resistencia", (c, a) => escolher(TESTES_RESISTENCIA, a), { opcoes: TESTES_RESISTENCIA, vazio: "Nenhuma" }),
    campoDef("resistencia.dificuldade", "Dificuldade da resistência", "inteiro", "resistencia-dificuldade",
      (c, a, item) => dificuldadeSugerida(avaliarPoder(item).pontos), { minimo: 0 }),
    campoDef("efeito", "Efeito", "texto", "efeito", (c, a, item) => escolher(EFEITOS[tipoDoPoder(item)], a), { sugestoes: Object.values(EFEITOS).flat() }),
    campoDef("duracao", "Duração", "texto", "duracao", (c, a) => escolher(DURACOES, a), { sugestoes: DURACOES }),
    campoDef("duracaoRodadas", "Duração do efeito (rodadas; 0 = instantâneo)", "inteiro", "duracao", () => 0, { minimo: 0, maximo: 100 }),
    campoDef("alcance", "Alcance (casas)", "inteiro", "arma-alcance", (c, a, item) => (item.isDano ? 4 : item.isCura ? 1 : 0), { minimo: 0, maximo: 100 })
  ];
  const campoCusto = (extras) => campoDef("custo", "Custo (PD)", "inteiro", extras.ajuda, (c, a, item) => aplicarRisco(item, c.risco || "nenhum").custo, { minimo: 0 });
  const CAMPOS_HABILIDADE = [
    ...CAMPOS_BASE_PODER, campoCusto({ ajuda: "habilidade-custo" }), ...CAMPOS_PODER,
    campoDef("persistente", "Persistente", "booleano", "persistente", (c, a) => a() < 0.15)
  ];
  const CAMPOS_RITUAL = [...CAMPOS_BASE_PODER, campoCusto({ ajuda: "ritual-custo" }), ...CAMPOS_PODER];

  const CAMPOS_ARMA = [
    campoDef("nome", "Nome", "texto", "item-nome", (c, a) => `${escolher(ARMAS.nomes, a)} ${escolher(NOMES[temaDe(c, a)].complementos, a)}`),
    campoDef("descricao", "Descrição", "area", "item-descricao", (c, a) =>
      `Arma que guarda ${escolher(NOMES[temaDe(c, a)].fontes, a)}, ${escolher(["pesada e ruidosa", "leve e silenciosa", "estranhamente quente ao toque", "coberta de marcas que ninguém decifra"], a)}.`),
    campoDef("pericia", "Perícia", "opcoes", "arma-pericia", (c, a) => escolher(["Luta", "Luta", "Pontaria", "Bruxaria"], a), { opcoes: ["Luta", "Pontaria", "Bruxaria"] }),
    campoDef("categoria", "Categoria", "opcoes", "arma-categoria", (c, a, item) => escolher(ARMAS.categorias[item.pericia] || CATEGORIAS_ARMA, a), { opcoes: CATEGORIAS_ARMA }),
    campoDef("alcance", "Alcance (casas)", "inteiro", "arma-alcance", (c, a, item) => (item.pericia === "Luta" ? 1 : escolher(ALCANCES.slice(1), a)), { minimo: 0, maximo: 100 }),
    campoDef("dano.dados", "Dados de dano (ex.: 2d8)", "texto", "arma-dano", (c, a) => `${inteiro(1, 2, a)}d${escolher([6, 8, 10, 12], a)}`, { sugestoes: ["1d6", "1d8", "1d10", "1d12", "2d6", "2d8", "2d10"] }),
    campoDef("dano.tipo", "Tipo de dano", "opcoes", "arma-dano-tipo", (c, a) => escolher(TIPOS_DANO, a), { opcoes: TIPOS_DANO }),
    campoDef("dano.bonus", "Bônus de dano", "inteiro", "arma-bonus", (c, a) => inteiro(0, 4, a), { minimo: 0 }),
    campoDef("propriedades", "Propriedades", "multi", "arma-propriedades", (c, a) => {
      const lista = [];
      const quantidade = inteiro(1, 3, a);
      while (lista.length < quantidade) { const p = escolher(PROPRIEDADES, a); if (!lista.includes(p)) lista.push(p); }
      return lista;
    }, { opcoes: PROPRIEDADES }),
    campoDef("porcentagemRouboVida", "Roubo de vida (%)", "inteiro", "arma-roubo",
      (c, a, item) => ((item.propriedades || []).includes("Vampírica") ? inteiro(10, 30, a) : 0), { minimo: 0 }),
    campoDef("peso", "Peso (kg)", "decimal", "arma-peso", (c, a) => Math.round((0.5 + a() * 5) * 10) / 10, { minimo: 0 }),
    campoDef("largura", "Largura (células)", "inteiro", "arma-tamanho", (c, a) => inteiro(1, 2, a), { minimo: 1 }),
    campoDef("altura", "Altura (células)", "inteiro", "arma-tamanho", (c, a) => inteiro(1, 4, a), { minimo: 1 })
  ];

  const CAMPOS = { habilidade: CAMPOS_HABILIDADE, arma: CAMPOS_ARMA, ritual: CAMPOS_RITUAL };

  const lerCaminho = (objeto, caminho) => caminho.split(".").reduce((valor, chave) => (valor == null ? undefined : valor[chave]), objeto);
  function definirCaminho(objeto, caminho, valor) {
    const chaves = caminho.split(".");
    let alvo = objeto;
    chaves.slice(0, -1).forEach((chave) => {
      if (!alvo[chave] || typeof alvo[chave] !== "object") alvo[chave] = {};
      alvo = alvo[chave];
    });
    alvo[chaves[chaves.length - 1]] = valor;
    return objeto;
  }
  // Sorteia apenas o campo indicado e grava o valor no item.
  function sortearCampo(tipo, caminho, item, contexto = {}, aleatorio = Math.random) {
    const definicao = CAMPOS[tipo].find((c) => c.caminho === caminho);
    if (!definicao) throw new Error(`Campo desconhecido: ${caminho}`);
    const valor = definicao.sorteio(contexto, aleatorio, item);
    definirCaminho(item, caminho, valor);
    return valor;
  }

  return {
    ATRIBUTOS, PERICIAS, TEMAS, CLASSES, TIPOS_PODER, NIVEIS_RISCO, PROPRIEDADES, ALCANCES, TIPOS_DANO, LIMITE_CATALOGO,
    AJUDA, ajudaDe, normalizar, dadosDoValor, limitesNivel, distribuir, arquetipoDaClasse,
    sortearAtributos, sortearPericias, resumoRecursos, sortearNome, sortearPoder, sortearArma, sortearRitual,
    sortearPersonagem, avaliarPoder, aplicarRisco, dificuldadeSugerida, sugerirDoCatalogo, pendencias,
    atributosBase, periciasBase, CAMPOS, lerCaminho, definirCaminho, sortearCampo, tipoDoPoder, CATEGORIAS_ARMA
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = assistenteFichaDados;
