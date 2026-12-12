const progressaoClasses = (() => {
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const dados = {
    druida: [
      {
        nome: "Círculo de Raízes",
        base: { custo: 3, isDano: true, isCura: false, quantidadeDadosDano: 3, quantidadeDadosCura: 0,
          tipoDados: "d8", bonusDano: 4, resistencia: { teste: "Vigor", dificuldade: 12 },
          bonusPericia: { nome: "Bruxaria", bonus: 2 }, bonusAtributo: { nome: "Mente", bonus: 2 } },
        marcos: [
          [10, "Dano +6 e dificuldade 15.", { bonusDano: 6, resistencia: { dificuldade: 15 } }],
          [20, "4d8; Bruxaria e Mente +3.", { quantidadeDadosDano: 4, bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 3 } }],
          [30, "Dados d10 e dificuldade 18.", { tipoDados: "d10", resistencia: { dificuldade: 18 } }],
          [40, "Dano +10; inimigos presos rolam um dado a menos para escapar.", { bonusDano: 10 }],
          [50, "6d10 e dificuldade 20.", { quantidadeDadosDano: 6, resistencia: { dificuldade: 20 } }]
        ]
      },
      {
        nome: "Sombrinha Escarlate",
        base: { custo: 1, isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
          tipoDados: "d6", bonusArmadura: 3, bonusPericia: { nome: "Disciplina", bonus: 1 },
          bonusAtributo: { nome: "Físico", bonus: 1 } },
        marcos: [
          [10, "Armadura +5; protege um aliado adjacente.", { bonusArmadura: 5 }],
          [20, "Disciplina e Físico +2; 1d6 de redução elemental/climática.", { bonusPericia: { bonus: 2 }, bonusAtributo: { bonus: 2 } }],
          [30, "Armadura +7; 2d8 de redução.", { tipoDados: "d8", bonusArmadura: 7 }],
          [40, "Duração de duas rodadas ou até quebrar; reflete 1d8 de dano mágico.", {}],
          [50, "Armadura +10; 3d10 de redução e imunidade a maldições.", { tipoDados: "d10", bonusArmadura: 10 }]
        ]
      }
    ],
    boticaria: [
      {
        nome: "Esporos Soníferos",
        base: { custo: 2, isDano: true, isCura: false, quantidadeDadosDano: 2, quantidadeDadosCura: 0,
          tipoDados: "d8", bonusDano: 2, resistencia: { teste: "Vigor", dificuldade: 12 },
          bonusPericia: { nome: "Bruxaria", bonus: 2 }, bonusAtributo: { nome: "Mente", bonus: 2 } },
        marcos: [
          [10, "Dano +4 e dificuldade 15.", { bonusDano: 4, resistencia: { dificuldade: 15 } }],
          [20, "3d8; Bruxaria e Mente +3.", { quantidadeDadosDano: 3, bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 3 } }],
          [30, "Dados d10; veneno causa 1d10 de dano contínuo por rodada.", { tipoDados: "d10" }],
          [40, "Dano +8 e dificuldade 18; ignora resistência comum a veneno.", { bonusDano: 8, resistencia: { dificuldade: 18 } }],
          [50, "5d10 e custo 1 PD.", { quantidadeDadosDano: 5, custo: 1 }]
        ]
      },
      {
        nome: "Infusão de Ervas",
        base: { custo: 2, isDano: false, isCura: true, quantidadeDadosDano: 0, quantidadeDadosCura: 2,
          tipoDados: "d6", bonusCura: 3, bonusPericia: { nome: "Medicina", bonus: 1 },
          bonusAtributo: { nome: "Mente", bonus: 1 } },
        marcos: [
          [10, "Cura +5; remove até duas condições negativas.", { bonusCura: 5 }],
          [20, "3d6; Medicina e Mente +2.", { quantidadeDadosCura: 3, bonusPericia: { bonus: 2 }, bonusAtributo: { bonus: 2 } }],
          [30, "Dados d8; pode ser arremessada a curta distância.", { tipoDados: "d8" }],
          [40, "Cura +9; concede Vigor +2 por duas rodadas.", { bonusCura: 9 }],
          [50, "5d10 +12 de cura em área.", { quantidadeDadosCura: 5, tipoDados: "d10", bonusCura: 12 }]
        ]
      }
    ],
    guerreiro: [
      {
        nome: "Golpe de Bigorna",
        base: { custo: 2, isDano: true, isCura: false, quantidadeDadosDano: 2, quantidadeDadosCura: 0,
          tipoDados: "d10", bonusDano: 5, resistencia: { teste: "Físico", dificuldade: 12 },
          bonusPericia: { nome: "Luta", bonus: 2 }, bonusAtributo: { nome: "Físico", bonus: 2 } },
        marcos: [
          [10, "Dano +7 e dificuldade 15 para resistir à derrubada.", { bonusDano: 7, resistencia: { dificuldade: 15 } }],
          [20, "3d10; Luta e Físico +3.", { quantidadeDadosDano: 3, bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 3 } }],
          [30, "Dados d12 e dificuldade 18.", { tipoDados: "d12", resistencia: { dificuldade: 18 } }],
          [40, "Dano +11; o alvo derrubado perde deslocamento até o próximo turno.", { bonusDano: 11 }],
          [50, "5d12, dano +14 e dificuldade 20.", { quantidadeDadosDano: 5, bonusDano: 14, resistencia: { dificuldade: 20 } }]
        ]
      },
      {
        nome: "Pele Calejada",
        base: { custo: 0, isDano: false, isCura: false, bonusArmadura: 1,
          bonusPericia: { nome: "Vigor", bonus: 0 }, bonusAtributo: { nome: "Físico", bonus: 1 } },
        marcos: [
          [10, "Reduz dano físico em 2 pontos.", { bonusArmadura: 2 }],
          [20, "Redução 3; Vigor e Físico +2.", { bonusArmadura: 3, bonusPericia: { bonus: 2 }, bonusAtributo: { bonus: 2 } }],
          [30, "Redução 5 contra dano físico.", { bonusArmadura: 5 }],
          [40, "Redução 7; uma vez por combate, ignora uma condição de deslocamento forçado.", { bonusArmadura: 7 }],
          [50, "Redução 10; também reduz dano de fogo em 5.", { bonusArmadura: 10 }]
        ]
      }
    ],
    ferreiro: [
      {
        nome: "Reparo Rápido",
        base: { custo: 0, isDano: false, isCura: false, bonusArmadura: 1,
          bonusPericia: { nome: "Metalurgia", bonus: 2 }, bonusAtributo: { nome: "Mente", bonus: 1 } },
        marcos: [
          [10, "Durante descanso curto, concede +2 à arma ou armadura de um aliado no próximo combate.", { bonusArmadura: 2 }],
          [20, "Pode reforçar dois aliados; Metalurgia +3 e Mente +2.", { bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 2 } }],
          [30, "O reforço concede +4 e pode reparar equipamento danificado.", { bonusArmadura: 4 }],
          [40, "Pode reforçar três aliados; uma peça recupera suas condições de uso.", {}],
          [50, "O reforço concede +6 e dura até o fim do próximo combate.", { bonusArmadura: 6 }]
        ]
      },
      {
        nome: "Postura Inabalável",
        base: { custo: 0, isDano: false, isCura: false, bonusArmadura: 2,
          bonusPericia: { nome: "Vigor", bonus: 1 }, bonusAtributo: { nome: "Físico", bonus: 1 } },
        marcos: [
          [10, "Armadura +3 enquanto mantiver a postura.", { bonusArmadura: 3 }],
          [20, "Vigor e Físico +2 contra deslocamento e intimidação.", { bonusPericia: { bonus: 2 }, bonusAtributo: { bonus: 2 } }],
          [30, "Armadura +5; um aliado adjacente recebe metade do bônus.", { bonusArmadura: 5 }],
          [40, "Uma vez por combate, resiste a um empurrão ou agarrão sem teste.", {}],
          [50, "Armadura +8; protege até dois aliados adjacentes.", { bonusArmadura: 8 }]
        ]
      }
    ],
    necromante: [
      {
        nome: "Semente Mórbida",
        base: { custo: 1, isDano: false, isCura: true, quantidadeDadosDano: 0, quantidadeDadosCura: 1,
          tipoDados: "d6", bonusCura: 2, bonusPericia: { nome: "Bruxaria", bonus: 2 }, bonusAtributo: { nome: "Mente", bonus: 1 } },
        marcos: [
          [10, "Cura +4; alcance curto.", { bonusCura: 4 }],
          [20, "2d6; Bruxaria +3 e Mente +2.", { quantidadeDadosCura: 2, bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 2 } }],
          [30, "Dados d8; pode transferir a cura a um aliado adjacente.", { tipoDados: "d8" }],
          [40, "Cura +8; remove uma condição ligada a exaustão a critério do mestre.", { bonusCura: 8 }],
          [50, "4d10 +10 de cura.", { quantidadeDadosCura: 4, tipoDados: "d10", bonusCura: 10 }]
        ]
      },
      {
        nome: "Toque da Podridão",
        base: { custo: 2, isDano: true, isCura: false, quantidadeDadosDano: 2, quantidadeDadosCura: 0,
          tipoDados: "d8", bonusDano: 8, resistencia: { teste: "Vigor", dificuldade: 12 },
          bonusPericia: { nome: "Luta ou Bruxaria", bonus: 3 }, bonusAtributo: { nome: "Mente", bonus: 2 } },
        marcos: [
          [10, "Dano +10 e dificuldade 15.", { bonusDano: 10, resistencia: { dificuldade: 15 } }],
          [20, "3d8; Bruxaria +4 e Mente +3.", { quantidadeDadosDano: 3, bonusPericia: { bonus: 4 }, bonusAtributo: { bonus: 3 } }],
          [30, "Dados d10; o efeito sobre Físico dura até o fim da cena.", { tipoDados: "d10" }],
          [40, "Dano +14 e dificuldade 18.", { bonusDano: 14, resistencia: { dificuldade: 18 } }],
          [50, "5d10, dano +16 e dificuldade 20.", { quantidadeDadosDano: 5, bonusDano: 16, resistencia: { dificuldade: 20 } }]
        ]
      }
    ],
    coveiro: [
      {
        nome: "Famélicos da Terra",
        base: { custo: 3, isDano: true, isCura: false, quantidadeDadosDano: 2, quantidadeDadosCura: 0,
          tipoDados: "d10", bonusDano: 3, bonusPericia: { nome: "Bruxaria", bonus: 2 }, bonusAtributo: { nome: "Mente", bonus: 2 } },
        marcos: [
          [10, "Servo com 30 PV; dano +5.", { bonusDano: 5 }],
          [20, "3d10; Bruxaria e Mente +3.", { quantidadeDadosDano: 3, bonusPericia: { bonus: 3 }, bonusAtributo: { bonus: 3 } }],
          [30, "Dados d12; servo com 45 PV.", { tipoDados: "d12" }],
          [40, "Dano +9; o servo pode proteger um aliado adjacente.", { bonusDano: 9 }],
          [50, "5d12; servo com 60 PV.", { quantidadeDadosDano: 5 }]
        ]
      },
      {
        nome: "Espiral da Colheita",
        base: { custo: 4, isDano: true, isCura: false, quantidadeDadosDano: 2, quantidadeDadosCura: 0,
          tipoDados: "d12", bonusDano: 5, resistencia: { teste: "Disciplina", dificuldade: 12 },
          bonusPericia: { nome: "Bruxaria", bonus: 3 }, bonusAtributo: { nome: "Mente", bonus: 3 } },
        marcos: [
          [10, "Dano +7 e dificuldade 15.", { bonusDano: 7, resistencia: { dificuldade: 15 } }],
          [20, "3d12; Bruxaria e Mente +4.", { quantidadeDadosDano: 3, bonusPericia: { bonus: 4 }, bonusAtributo: { bonus: 4 } }],
          [30, "A marca permanece até o fim da próxima rodada; dificuldade 18.", { resistencia: { dificuldade: 18 } }],
          [40, "Dano +11; pode marcar um segundo alvo, pagando o custo novamente.", { bonusDano: 11 }],
          [50, "5d12 e dificuldade 20.", { quantidadeDadosDano: 5, resistencia: { dificuldade: 20 } }]
        ]
      }
    ]
  };

  const arquetipos = {
    guerreiro: "marcial", lutador: "marcial", atirador: "marcial", sayf: "marcial", a-zar: "místico",
    druida: "mistico", necromante: "mistico", coveiro: "mistico",
    ocultista: "mistico", elementalista: "mistico", "rememorista": "mistico",
    boticaria: "suporte", boticario: "suporte", ferreiro: "suporte",
    medico: "suporte", bardo: "suporte", engenheiro: "suporte", "alquimista": "suporte"
  };
  const efeitos = {
    "circulo de raizes": { 40: "Inimigos presos rolam um dado a menos para escapar." },
    "sombrinha escarlate": { 10: "Protege um aliado adjacente.", 20: "1d6 de redução elemental/climática.",
      30: "2d8 de redução.", 40: "Dura duas rodadas ou até quebrar; reflete 1d8 de dano mágico.",
      50: "3d10 de redução e imunidade a maldições." },
    "esporos soniferos": { 30: "Veneno causa 1d10 de dano contínuo por rodada.", 40: "Ignora resistência comum a veneno." },
    "infusao de ervas": { 10: "Remove até duas condições negativas.", 30: "Pode ser arremessada a curta distância.",
      40: "Concede Vigor +2 por duas rodadas.", 50: "Cura em área." },
    "golpe de bigorna": { 40: "O alvo derrubado perde deslocamento até o próximo turno." },
    "pele calejada": { 40: "Uma vez por combate, ignora uma condição de deslocamento forçado.", 50: "Também reduz dano de fogo em 5." },
    "reparo rapido": { 10: "Durante descanso curto, reforça a arma ou armadura de um aliado no próximo combate.",
      20: "Pode reforçar dois aliados.", 30: "Pode reparar equipamento danificado.",
      40: "Pode reforçar três aliados; uma peça recupera suas condições de uso.",
      50: "O reforço dura até o fim do próximo combate." },
    "postura inabalavel": { 10: "O bônus vale enquanto mantiver a postura.", 20: "Os bônus ajudam contra deslocamento e intimidação.",
      30: "Um aliado adjacente recebe metade do bônus.", 40: "Uma vez por combate, resiste a um empurrão ou agarrão sem teste.",
      50: "Protege até dois aliados adjacentes." },
    "semente morbida": { 10: "Alcance curto.", 30: "Pode transferir a cura a um aliado adjacente.",
      40: "Remove uma condição ligada a exaustão a critério do mestre." },
    "toque da podridao": { 30: "O efeito sobre Físico dura até o fim da cena." },
    "famelicos da terra": { 10: "Servo com 30 PV.", 30: "Servo com 45 PV.",
      40: "O servo pode proteger um aliado adjacente.", 50: "Servo com 60 PV." },
    "espiral da colheita": { 30: "A marca permanece até o fim da próxima rodada.",
      40: "Pode marcar um segundo alvo, pagando o custo novamente." }
  };
  const descricoesMarcos = {
    10: "+2 ao bônus fixo e +3 à dificuldade.",
    20: "+2 ao bônus fixo, +1 dado, +1 nos bônus de teste e +3 à dificuldade.",
    30: "+4 ao bônus fixo, +1 dado, um passo no tipo, +1 nos bônus de teste e +6 à dificuldade.",
    40: "+6 ao bônus fixo, +2 dados, um passo no tipo, +2 nos bônus de teste e +6 à dificuldade.",
    50: "+8 ao bônus fixo, +3 dados, dois passos no tipo, +2 nos bônus de teste e +8 à dificuldade.",
    60: "+10 ao bônus fixo, +4 dados, três passos no tipo, +3 nos bônus de teste e +10 à dificuldade.",
    70: "+12 ao bônus fixo, +5 dados, três passos no tipo, +3 nos bônus de teste e +12 à dificuldade.",
    80: "+14 ao bônus fixo, +6 dados, quatro passos no tipo, +4 nos bônus de teste e +14 à dificuldade.",
    90: "+16 ao bônus fixo, +7 dados, quatro passos no tipo, +4 nos bônus de teste e +16 à dificuldade.",
    100: "+18 ao bônus fixo, +8 dados, cinco passos no tipo, +5 nos bônus de teste e +18 à dificuldade."
  };
  const efeitosArquetipo = {
    marcial: { 10: "Marcial: +2 de dano em ataques.", 30: "Marcial: custo de pelo menos 2 PD reduzido em 1 PD, mínimo 1.",
      50: "Marcial: crítico aplica condição física sem resistência." },
    mistico: { 10: "Místico: +2 à dificuldade de resistência.", 30: "Místico: +1 alvo próximo ou +1 categoria de alcance em área.",
      50: "Místico: pode pagar +2 PD para maximizar um dado antes dos críticos." },
    suporte: { 10: "Suporte: +2 à cura ou armadura e remove mais uma condição negativa.",
      30: "Suporte: +1 rodada benéfica ou +2 na próxima rolagem do aliado para efeitos instantâneos.",
      50: "Suporte: ao curar ou proteger um aliado, recebe metade da cura ou armadura." }
  };

  function normalizarClasse(nome) {
    const chave = normalizar(nome);
    return ["boticario", "apotecaria", "apotecario"].includes(chave) ? "boticaria" : chave;
  }

  function registros(nome) {
    const chave = normalizarClasse(nome);
    return Object.prototype.hasOwnProperty.call(dados, chave) ? dados[chave] : null;
  }

  function arquetipo(nome) {
    const chave = normalizarClasse(nome);
    return Object.prototype.hasOwnProperty.call(arquetipos, chave) ? arquetipos[chave] : null;
  }

  function focos(classe, subclasse) {
    return [classe, subclasse].map(arquetipo).filter(Boolean);
  }

  function obter(nome, classe = nome, subclasse = "") {
    const entradas = registros(nome);
    if (!entradas) return null;
    const selecionados = focos(classe, subclasse);
    return entradas.map((entrada) => ({
      ...entrada,
      marcos: [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((marco) => [
        marco,
        [descricoesMarcos[marco], ...selecionados.map((foco) => efeitosArquetipo[foco][marco]).filter(Boolean),
          (efeitos[normalizar(entrada.nome)] || {})[marco]].filter(Boolean).join(" ")
      ])
    }));
  }

  function combinar(destino, alteracoes) {
    for (const [chave, valor] of Object.entries(alteracoes)) {
      destino[chave] = valor && typeof valor === "object" && !Array.isArray(valor)
        ? { ...destino[chave], ...valor } : valor;
    }
    return destino;
  }

  function habilidade(nome, classe, subclasse, nivel, detalhes) {
    const referencia = [...(registros(classe) || []), ...(registros(subclasse) || [])]
      .find((entrada) => normalizar(entrada.nome) === normalizar(nome));
    if (!referencia && !detalhes) return null;
    const resultado = combinar(structuredClone(referencia ? referencia.base : {}), detalhes || {});
    resultado.nome = nome;
    const grau = Math.min(10, Math.max(0, Math.floor(Number(nivel) / 10)));
    const bonusFixo = [0, 2, 2, 4, 6, 8, 10, 12, 14, 16, 18][grau];
    const bonusTeste = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5][grau];
    const bonusDificuldade = [0, 3, 3, 6, 6, 8, 10, 12, 14, 16, 18][grau];
    const bonusDados = [0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8][grau];
    const passos = [0, 0, 0, 1, 1, 2, 3, 3, 4, 4, 5][grau];
    const temArmadura = Number(resultado.bonusArmadura) > 0;
    const temResistencia = resultado.resistencia && String(resultado.resistencia.teste || "").trim()
      && resultado.resistencia.dificuldade !== undefined && resultado.resistencia.dificuldade !== "";
    for (const [campo, ativo] of [["bonusDano", resultado.isDano], ["bonusCura", resultado.isCura],
      ["bonusArmadura", temArmadura]]) {
      if (ativo) resultado[campo] = Number(resultado[campo] || 0) + bonusFixo;
    }
    for (const [campo, ativo] of [["quantidadeDadosDano", resultado.isDano], ["quantidadeDadosCura", resultado.isCura]]) {
      if (ativo && Number(resultado[campo]) > 0) resultado[campo] = Number(resultado[campo]) + bonusDados;
    }
    for (const campo of ["tipoDados", "tipoDadosCura"]) {
      const tipo = /^d(\d+)$/i.exec(resultado[campo] || "");
      if (tipo && Number(tipo[1]) <= 20) resultado[campo] = `d${Math.min(20, Number(tipo[1]) + passos * 2)}`;
    }
    for (const campo of ["bonusPericia", "bonusAtributo"]) {
      if (resultado[campo] && resultado[campo].nome) resultado[campo].bonus = Number(resultado[campo].bonus || 0) + bonusTeste;
    }
    if (temResistencia) {
      resultado.resistencia.dificuldade = Number(resultado.resistencia.dificuldade) + bonusDificuldade;
    }
    for (const foco of focos(classe, subclasse)) {
      if (grau >= 1 && foco === "marcial" && resultado.isDano) resultado.bonusDano += 2;
      if (grau >= 1 && foco === "mistico" && temResistencia) {
        resultado.resistencia.dificuldade += 2;
      }
      if (grau >= 1 && foco === "suporte") {
        if (resultado.isCura) resultado.bonusCura += 2;
        if (temArmadura) resultado.bonusArmadura += 2;
      }
      if (grau >= 3 && foco === "marcial" && Number(resultado.custo) >= 2) resultado.custo = Number(resultado.custo) - 1;
    }
    return resultado;
  }

  return { obter, habilidade, arquetipo };
})();

if (typeof module !== "undefined" && module.exports) module.exports = progressaoClasses;
