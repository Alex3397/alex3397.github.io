// Simula ações de combate a partir dos dados de fichas e criaturas, usando as mesmas regras de rolagem da ficha.
const simulacaoCombate = (() => {
  const dependencias = typeof module !== "undefined" && module.exports
    ? { ficha: require("./progressao-ficha.js"), equipamentos: require("./equipamentos-ficha.js"), classes: require("./progressao-classes.js"), pura: require("./rolagem-pura.js"), propriedades: require("./propriedades-equipamento.js") }
    : { ficha: progressaoFicha, equipamentos: equipamentosFicha, classes: typeof progressaoClasses !== "undefined" ? progressaoClasses : null, pura: rolagemPura, propriedades: propriedadesEquipamento };
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const nomesAtaque = ["luta", "pontaria", "bruxaria"];
  const rotulos = { fisico: "Físico", mente: "Mente", emocao: "Emoção" };
  const numero = (valor) => (Number.isFinite(Number(valor)) ? Number(valor) : 0);
  const inteiro = (valor) => Math.max(0, Math.trunc(numero(valor)));
  const unirDados = (...expressoes) => expressoes.map((valor) => String(valor || "").trim()).filter(Boolean).join(" + ");
  const aleatorioSeguro = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const invocacaoPadrao = (config) => {
    const { modelo, gatilho, criaturaId, atributo, pericia, equipamentosClone, habilidadesClone,
      manutencaoAtributo1, manutencaoPericia1, manutencaoDificuldade1, limiteUsos = 1 } = config;
    return { modelo, gatilho, criaturaId, atributo, pericia, equipamentosClone, habilidadesClone,
      manutencaoAtributo1, manutencaoPericia1, manutencaoDificuldade1, limiteUsos,
      quantidade: 1, porResultado: 0, alcance: 1, limite: 30, percentualVida: 100,
      ...([manutencaoAtributo1, manutencaoPericia1, manutencaoDificuldade1].some((valor) => valor !== undefined)
        ? { aoFalharManutencao: "permanece" } : {}) };
  };

  function perfil(fonte) {
    const dados = fonte.dados;
    if (fonte.tipo === "Criatura") {
      return { nome: fonte.nome, criatura: true, nivel: inteiro(dados.nivel) || 1, atributos: dados.atributos || {},
        pericias: dados.pericias || {}, classe: "", subclasse: "" };
    }
    // dataLados guarda o passo efetivo, já com penalidades de equipamentos.
    const lados = dados.dataLados || {};
    const escolher = (grupo) => Object.fromEntries(Object.entries(dados[grupo] || {}).map(([nome, valor]) => [nome, lados[nome] ?? valor]));
    return { nome: fonte.nome, criatura: false, nivel: inteiro(dados.identificacao?.nivel) || 1, atributos: escolher("atributos"),
      pericias: escolher("pericias"), classe: dados.identificacao?.classe || "", subclasse: dados.identificacao?.subclasse || "" };
  }

  function valorPasso(perfilFonte, nome) {
    const chave = normalizar(nome);
    const grupo = chave in rotulos ? perfilFonte.atributos : perfilFonte.pericias;
    const bruto = inteiro(grupo[chave]) || 4;
    return Math.min(20, Math.max(4, bruto - (bruto % 2)));
  }

  function nomeAtributo(nome) {
    const chave = normalizar(String(nome || "").split(/\s+ou\s+/i)[0]);
    return chave in rotulos ? chave : "";
  }

  // Resistência do alvo: atributo e perícia separados, mais a dificuldade. Fichas antigas guardavam só o nome de um teste.
  function resistenciaDe(r) {
    if (!r || typeof r !== "object") return null;
    const dificuldade = inteiro(r.dificuldade);
    const partes = normalizar(r.teste).split(/\s*\+\s*/);
    const combinado = partes.length === 2 && nomeAtributo(partes[0])
      && dependencias.equipamentos.periciasResistencia.some(([nome]) => nome === partes[1]);
    const atributo = nomeAtributo(r.atributo || (combinado ? partes[0] : r.teste));
    const pericia = normalizar(r.pericia || (combinado ? partes[1] : nomeAtributo(r.teste) ? "" : r.teste));
    return dificuldade && (atributo || pericia) ? { atributo, pericia, dificuldade } : null;
  }

  // Teste de resistência de quem sofre o efeito, rolado e comparado à dificuldade.
  function resistir(fonte, resistencia, aleatorio = aleatorioSeguro, resolverTeste = resolver) {
    const teste = resolverTeste(fonte, { tipo: "Teste", atributo: resistencia.atributo, pericia: resistencia.pericia, dano: "", bonusDano: 0, cura: "", bonusCura: 0, ataque: false }, aleatorio).teste;
    const total = teste ? teste.total : 0;
    return { total, dificuldade: resistencia.dificuldade, sucesso: total >= resistencia.dificuldade };
  }

  function acoesFicha(dados, p) {
    const acoes = [];
    for (const arma of dados.equipamentos?.armas || []) {
      const config = dependencias.equipamentos.dadosRolagem(arma, "Arma");
      const efeito = arma.efeitos || {};
      const pericia = normalizar(arma.pericia);
      const prop = dependencias.propriedades.efeitoArma(arma.propriedades);
      acoes.push({ id: `arma:${acoes.length}`, tipo: "Arma", nome: arma.nome, pericia: nomesAtaque.includes(pericia) ? pericia : "luta",
        atributo: "fisico", dano: unirDados(config.dano, efeito.danoVida), bonusDano: config.bonusDano + prop.dano,
        cura: unirDados(config.cura, efeito.cura), bonusCura: config.bonusCura, ataque: true,
        bonusTestePericia: prop.teste, descricao: [arma.categoria, ...(Array.isArray(arma.propriedades) ? arma.propriedades : [])].filter(Boolean).join(" · "),
        efeitosPropriedades: [...prop.aplicadas, ...prop.notas],
        ...(Array.isArray(arma.propriedades) && arma.propriedades.includes("Recarga") ? { recarga: true } : {}),
        precisaMunicao: pericia === "pontaria" || /proj[eé]til/i.test(String(arma.categoria || "")),
        alcanceTexto: arma.alcance ?? "", duracao: inteiro(efeito.duracao || arma.duracaoRodadas),
        resistencia: resistenciaDe(efeito.resistir) || resistenciaDe(arma.resistencia), negacao: resistenciaDe(efeito.negar),
        danoSanidade: unirDados(arma.danoSanidade, efeito.danoSanidade), curaSanidade: efeito.curaSanidade || "",
        area: inteiro(efeito.area) || 1, natureza: efeito.natureza || "", condicao: efeito.condicao || condicaoDe(arma, arma.descricao),
        remove: Array.isArray(efeito.remove) ? efeito.remove : [], tempoAtivacao: inteiro(arma.tempoAtivacao),
        ...(prop.alcanceExtra ? { alcanceExtra: prop.alcanceExtra } : {}), ...(prop.alcanceMin ? { alcanceMin: prop.alcanceMin } : {}),
        ...(prop.perfura ? { perfura: prop.perfura } : {}), ...(prop.naoLetal ? { naoLetal: true } : {}),
        rouboVida: Array.isArray(arma.propriedades) && arma.propriedades.includes("Vampírica") ? Math.max(0, Math.min(100, inteiro(arma.porcentagemRouboVida))) : 0 });
    }
    const poderes = [...(dados.equipamentos?.rituais || []).map((detalhes) => ({ nome: detalhes.nome, detalhes, ritual: true })),
      ...(dados.habilidades || []).filter((h) => h.detalhes).map((h) => ({ nome: h.nome || h.detalhes.nome, detalhes: h.detalhes, custo: h.custo }))];
    const vistos = new Set();
    for (const poder of poderes) {
      if (!poder.nome || vistos.has(normalizar(poder.nome))) continue;
      vistos.add(normalizar(poder.nome));
      const custoManual = /^\s*(\d+)/.exec(String(poder.custo ?? ""));
      const passiva = /^\s*passiv[ao]\s*$/i.test(String(poder.custo ?? ""));
      let detalhes = { ...poder.detalhes, ...(custoManual ? { custo: Number(custoManual[1]) } : passiva ? { custo: 0 } : {}) };
      if (!dependencias.classes) throw new Error("A progressão de classes não está disponível para calcular o custo.");
      detalhes = dependencias.classes.habilidade(poder.nome, p.classe, p.subclasse, p.nivel, detalhes, { custoAutomatico: !poder.ritual });
      if (detalhes.isDano === undefined && detalhes.isCura === undefined && !detalhes.invocacao) continue;
      const config = dependencias.equipamentos.dadosRolagem(detalhes, "Ritual");
      const efeito = detalhes.efeitos || {};
      const condicao = efeito.condicao || condicaoDe(detalhes, detalhes.descricao);
      const danoSanidade = unirDados(detalhes.danoSanidade, efeito.danoSanidade);
      const danoVida = unirDados(config.dano, efeito.danoVida);
      const curaVida = unirDados(config.cura, efeito.cura);
      if (!danoVida && !curaVida && !efeito.curaSanidade && !condicao && !danoSanidade && !detalhes.invocacao) continue;
      const pericia = normalizar(detalhes.invocacao?.pericia || detalhes.bonusPericia?.nome);
      acoes.push({ id: `poder:${acoes.length}`, tipo: "Habilidade", nome: poder.nome, pericia,
        atributo: nomeAtributo(detalhes.invocacao?.atributo || detalhes.bonusAtributo?.nome), bonusTestePericia: inteiro(detalhes.bonusPericia?.bonus),
        bonusTesteAtributo: inteiro(detalhes.bonusAtributo?.bonus), dano: danoVida, bonusDano: config.bonusDano,
        cura: curaVida, bonusCura: config.bonusCura, ataque: Boolean(danoVida) && nomesAtaque.includes(pericia), custo: detalhes.custo,
        ...(danoSanidade ? { danoSanidade, bonusDanoSanidade: inteiro(detalhes.bonusDanoSanidade) } : {}),
        ...(efeito.curaSanidade ? { curaSanidade: efeito.curaSanidade } : {}),
        descricao: detalhes.efeito || detalhes.descricao || "", alcanceTexto: detalhes.aura === true ? "0" : alcanceEmCasas(detalhes.alcance),
        duracao: inteiro(efeito.duracao || detalhes.duracaoRodadas), duracaoTexto: typeof detalhes.duracao === "string" ? detalhes.duracao : "",
        resistencia: resistenciaDe(efeito.resistir) || resistenciaDe(detalhes.resistencia), negacao: resistenciaDe(efeito.negar),
        area: inteiro(efeito.area) || 1, alvosArea: "todos", areaIndiscriminada: inteiro(efeito.area) > 1 || detalhes.aura === true, aura: detalhes.aura === true,
        persistente: detalhes.persistente === true,
        natureza: efeito.natureza || "", remove: Array.isArray(efeito.remove) ? efeito.remove : [], condicao,
        tempoAtivacao: inteiro(detalhes.tempoAtivacao),
        ...(detalhes.invocacao ? { invocacao: invocacaoPadrao(detalhes.invocacao) } : {}) });
    }
    return acoes;
  }

  function periciaDaDescricao(texto, p) {
    const t = normalizar(texto);
    if (/mental|bruxaria/.test(t)) return "bruxaria";
    if (/distancia|alcance/.test(t)) return "pontaria";
    if (/corpo a corpo|ameaca/.test(t)) return "luta";
    return ["luta", "pontaria", "bruxaria"].sort((a, b) => valorPasso(p, b) - valorPasso(p, a))[0];
  }

  // O alcance de habilidade é um número inteiro de casas; qualquer outro valor é ignorado.
  const alcanceEmCasas = (valor) => (Number.isInteger(valor) && valor >= 0 ? String(Math.min(100, valor)) : /^\d+$/.test(String(valor ?? "").trim()) ? String(Math.min(100, Number(valor))) : "");
  // O bestiário não tem campo de alcance: ele sai da descrição da habilidade.
  function alcanceDaDescricao(texto, pericia) {
    const t = normalizar(texto);
    const nome = /(curto|medio|longo)/.exec(t);
    if (/corpo a corpo/.test(t)) return "Corpo a corpo";
    if (nome) return nome[1] === "medio" ? "Médio" : nome[1] === "curto" ? "Curto" : "Longo";
    return pericia === "luta" ? "Corpo a corpo" : "Médio";
  }

  // Condição explícita (`condicao`) ou deduzida das palavras do efeito/descrição.
  function condicaoDe(detalhes, texto) {
    if (detalhes?.condicao === "") return "";
    if (dependencias.equipamentos.condicoes.some(([valor]) => valor === detalhes?.condicao && valor !== "")) return detalhes.condicao;
    const t = normalizar(`${detalhes?.efeito || ""} ${texto || ""}`);
    if (/paralis/.test(t)) return "paralisado";
    if (/atordo/.test(t)) return "atordoado";
    if (/inconscien|desmai/.test(t)) return "inconsciente";
    if (/petrific/.test(t)) return "petrificado";
    if (/agarra/.test(t)) return "agarrado";
    if (/emaranh|enred/.test(t)) return "emaranhado";
    if (/prende|imobiliz/.test(t)) return "imobilizado";
    if (/derrub|\bcaid[oa]|\bao chao\b/.test(t)) return "derrubado";
    if (/indefes/.test(t)) return "indefeso";
    if (/desprevenid/.test(t)) return "desprevenido";
    if (/vulneravel/.test(t)) return "vulneravel";
    if (/sangra|hemorrag/.test(t)) return "sangrando";
    if (/envenen|veneno|toxin/.test(t)) return "envenenado";
    if (/em chamas|incendi|ignit/.test(t)) return "em chamas";
    if (/apavor/.test(t)) return "apavorado";
    if (/amedront|aterroriz/.test(t)) return "amedrontado";
    if (/exaust/.test(t)) return "exausto";
    if (/fatig/.test(t)) return "fatigado";
    if (/debilit/.test(t)) return "debilitado";
    if (/enfraquec/.test(t)) return "enfraquecido";
    if (/alquebr/.test(t)) return "alquebrado";
    if (/abalad/.test(t)) return "abalado";
    if (/confus|desorient/.test(t)) return "confuso";
    if (/fascin|hipnot|encantad/.test(t)) return "fascinado";
    if (/enjo|nausea/.test(t)) return "enjoado";
    if (/doente|doenca|enferm/.test(t)) return "doente";
    if (/ensurdec|\bsurd[oa]/.test(t)) return "surdo";
    if (/ofusc/.test(t)) return "ofuscado";
    if (/\bceg[oa]|cegueira/.test(t)) return "cego";
    if (/silenci|\bmud[oa]\b|nao pode (?:falar|conjurar)/.test(t)) return "silenciado";
    if (/desarma/.test(t)) return "desarmado";
    if (/reduz o deslocamento|desacelera|\blent[oa]s?\b|metade do deslocamento/.test(t)) return "lento";
    return "";
  }

  function acoesCriatura(dados, p) {
    const acoes = [];
    (dados.habilidades || []).forEach((habilidade, indice) => {
      const texto = `${habilidade.descricao || ""}`;
      const d = habilidade.detalhes;
      if (d && (d.isDano !== undefined || d.isCura !== undefined || d.invocacao)) {
        // Habilidade estruturada: dano, cura, alcance, duração e resistência vêm dos campos, sem ler o texto.
        const config = dependencias.equipamentos.dadosRolagem(d, "Ritual");
        const efeito = d.efeitos || {};
        const condicao = efeito.condicao || condicaoDe(d, texto);
        const danoSanidade = unirDados(d.danoSanidade, efeito.danoSanidade);
        const danoVida = unirDados(config.dano, efeito.danoVida);
        const curaVida = unirDados(config.cura, efeito.cura);
        const ofensiva = Boolean(danoVida || danoSanidade);
        if (!ofensiva && !curaVida && !efeito.curaSanidade && !condicao && !d.invocacao) return;
        const pericia = normalizar(d.invocacao?.pericia || d.bonusPericia?.nome) || periciaDaDescricao(texto, p);
        acoes.push({ id: `habilidade:${indice}`, tipo: "Habilidade", nome: habilidade.nome, pericia: ofensiva || d.invocacao ? pericia : "",
          ...(danoSanidade ? { danoSanidade, bonusDanoSanidade: inteiro(d.bonusDanoSanidade) } : {}),
          ...(efeito.curaSanidade ? { curaSanidade: efeito.curaSanidade } : {}),
          atributo: ofensiva || d.invocacao ? (nomeAtributo(d.invocacao?.atributo || d.bonusAtributo?.nome) || (p.criatura ? "fisico" : "")) : "",
          bonusTestePericia: inteiro(d.bonusPericia?.bonus), bonusTesteAtributo: inteiro(d.bonusAtributo?.bonus),
          dano: danoVida, bonusDano: config.bonusDano, cura: curaVida, bonusCura: config.bonusCura,
          ataque: Boolean(danoVida) && nomesAtaque.includes(pericia), descricao: texto, alcanceTexto: d.aura === true ? "0" : alcanceEmCasas(d.alcance),
          duracao: inteiro(efeito.duracao || d.duracaoRodadas), duracaoTexto: typeof d.duracao === "string" ? d.duracao : "",
          resistencia: resistenciaDe(efeito.resistir) || resistenciaDe(d.resistencia), negacao: resistenciaDe(efeito.negar),
          area: inteiro(efeito.area) || 1, alvosArea: "todos", areaIndiscriminada: inteiro(efeito.area) > 1 || d.aura === true, aura: d.aura === true,
          persistente: d.persistente === true,
          natureza: efeito.natureza || "", remove: Array.isArray(efeito.remove) ? efeito.remove : [], condicao,
          tempoAtivacao: inteiro(d.tempoAtivacao), ...(d.invocacao ? { invocacao: invocacaoPadrao(d.invocacao) } : {}) });
        return;
      }
      const dano = /(\d+)d(\d+)(?:\s*\+\s*(\d+))?/i.exec(texto);
      const cura = /(?:recupera|restaura)\s+(?:(\d+)d(\d+)|(\d+))\s*(?:\+\s*(\d+)\s*)?PV/i.exec(texto);
      if (cura) {
        acoes.push({ id: `habilidade:${indice}`, tipo: "Habilidade", nome: habilidade.nome, pericia: "", atributo: "",
          dano: "", bonusDano: 0, cura: cura[1] ? `${cura[1]}d${cura[2]}` : "", bonusCura: inteiro(cura[3] || cura[4]), ataque: false, descricao: texto });
      } else if (dano) {
        acoes.push({ id: `habilidade:${indice}`, tipo: "Habilidade", nome: habilidade.nome, pericia: periciaDaDescricao(texto, p),
          atributo: p.criatura ? "fisico" : "", dano: `${dano[1]}d${dano[2]}`, bonusDano: inteiro(dano[3]), cura: "", bonusCura: 0,
          ataque: true, descricao: texto, alcanceTexto: alcanceDaDescricao(texto, periciaDaDescricao(texto, p)) });
      }
    });
    return acoes;
  }

  function listarAcoes(fonte) {
    const p = perfil(fonte);
    const acoes = p.criatura ? acoesCriatura(fonte.dados, p) : acoesFicha(fonte.dados, p);
    // Sem arma equipada (ou, para criaturas, sem ataque próprio) o golpe é desarmado; não há ataque genérico por perícia.
    const temAtaque = acoes.some((a) => (p.criatura ? a.ataque : a.tipo === "Arma"));
    if (!temAtaque) {
      acoes.push({ id: "ataque:desarmado", tipo: "Ataque", nome: "Ataque desarmado", pericia: "luta", atributo: "fisico", dano: "", bonusDano: 0,
        cura: "", bonusCura: 0, ataque: true, descricao: "Golpe sem arma.", alcanceTexto: "Corpo a corpo" });
    }
    return acoes.map((acao) => {
      if (!acao.invocacao) return acao;
      const config = fonte.dados.ia?.invocacoes?.find((item) => item.nome === acao.nome);
      if (!config) return acao;
      const invocacao = { ...acao.invocacao };
      if (config.gatilho !== undefined) invocacao.gatilho = config.gatilho === "acao" ? undefined : config.gatilho;
      for (const campo of ["equipamentosClone", "habilidadesClone", "morreAoInvocar"]) {
        if (config[campo] !== undefined) invocacao[campo] = config[campo];
      }
      return { ...acao, invocacao };
    });
  }

  // Dado de medo (d20): dados já lançados com valor menor que o dele são invalidados e passam a valer 0.
  function invalidarPeloMedo(dados, medo) {
    if (!medo) return 0;
    let invalidos = 0;
    for (const dado of dados) {
      if (dado.valor < medo.valor) { dado.original = dado.valor; dado.valor = 0; dado.invalido = true; invalidos++; }
    }
    medo.invalidados += invalidos;
    return invalidos;
  }

  function parteEfeito(rotulo, expressao, bonus, nivel, aleatorio, testeExtra, medo) {
    const rolagem = dependencias.equipamentos.rolarDano(expressao || "", aleatorio);
    invalidarPeloMedo(rolagem.dados, medo);
    const calculo = dependencias.ficha.calcularDadosDano(nivel, rolagem.dados);
    return { rotulo, dados: rolagem.dados, criticos: calculo.criticos, soma: calculo.soma, bonus, teste: testeExtra,
      total: dependencias.ficha.calcularEfeitoHabilidade(calculo.total, bonus, testeExtra) };
  }

  function resolver(fonte, acao, aleatorio = aleatorioSeguro) {
    const p = perfil(fonte);
    const nivel = p.nivel;
    const condicoesFicha = fonte.penalidades ? [] : fonte.dados?.consequencias?.efeitosAplicados || [];
    const regrasCondicoes = condicoesFicha.length
      ? (typeof combateSolo !== "undefined" ? combateSolo : typeof module !== "undefined" && module.exports ? require("./combate-solo.js") : null)
      : null;
    if (condicoesFicha.some((c) => !regrasCondicoes || !Object.hasOwn(regrasCondicoes.efeitosCondicao, c.tipo))) {
      throw new Error("Uma condição da ficha está indisponível no catálogo deste dispositivo.");
    }
    const penalidadesFicha = regrasCondicoes?.penalidadesDe({ condicoes: condicoesFicha });
    const penalidade = { dano: Math.trunc(numero(fonte.penalidades?.dano)), teste: Math.trunc(numero(fonte.penalidades?.teste)) };
    penalidade.dano += penalidadesFicha?.dano || 0;
    penalidade.teste += penalidadesFicha?.teste || 0;
    const medo = fonte.penalidades?.medo || penalidadesFicha?.medo ? { lados: 20, valor: Math.floor(aleatorio() * 20) + 1, invalidados: 0 } : null;
    const pools = [acao.atributo && rotulos[acao.atributo] ? { rotulo: rotulos[acao.atributo], chave: acao.atributo } : null,
      acao.pericia ? { rotulo: acao.pericia.charAt(0).toUpperCase() + acao.pericia.slice(1), chave: acao.pericia } : null].filter(Boolean);
    // Vantagem/desvantagem (`acao.ajusteDados`) muda a quantidade de dados do teste, como o controle "Dados extras" da ficha.
    // Cada reação extra no mesmo round rebaixa o dado em um passo (de 2 em 2, até d2), mas a quantidade de dados continua a original.
    const brutos = pools.map((pool) => valorPasso(p, pool.chave));
    const passosPerdidos = Math.max(0, Math.trunc(numero(fonte.penalidades?.passosDado)));
    const consequencias = fonte.dados?.consequencias?.condicoes || [];
    const regrasConsequencias = typeof module !== "undefined" && module.exports ? require("./consequencias-rpg.js")
      : typeof consequenciasRpg !== "undefined" ? consequenciasRpg : null;
    if (consequencias.length && !regrasConsequencias) throw new Error("As regras de consequências não estão disponíveis.");
    const efeitosConsequencias = regrasConsequencias?.efeitos(consequencias);
    penalidade.teste += efeitosConsequencias?.teste || 0;
    penalidade.dano += efeitosConsequencias?.dano || 0;
    const passos = brutos.map((lados, i) => Math.max(2, lados - 2 * (passosPerdidos
      + (regrasConsequencias ? regrasConsequencias.passos(consequencias, pools[i].chave) : 0))));
    const ajuste = (Number(acao.ajusteDados) || 0) - (efeitosConsequencias?.desvantagemPercepcao && pools.some((p) => p.chave === "percepcao") ? 1 : 0);
    const sorteados = dependencias.pura.rolarGrupos(passos.map((lados, i) => ({ lados, base: dependencias.ficha.quantidadeDados(brutos[i]) })), ajuste, aleatorio);
    const grupos = pools.map((pool, i) => ({ rotulo: pool.rotulo, lados: passos[i], dados: sorteados[i].valores.map((valor) => ({ lados: passos[i], valor })) }));
    grupos.forEach((grupo) => invalidarPeloMedo(grupo.dados, medo));
    const planos = grupos.map((grupo) => grupo.dados);
    const ataque = acao.ataque && planos.length ? dependencias.ficha.calcularDano(nivel, planos, acao.tipo === "Arma" ? acao.bonusDano : 0) : null;
    const criticosTeste = dependencias.ficha.identificarCriticos(nivel, planos);
    const critico = criticosTeste.length > 0;
    const furtivos = dependencias.pura.ehAtaque(acao) && Array.isArray(acao.furtivos) ? acao.furtivos : [];
    const bonusFurtivo = dependencias.pura.bonusFurtivo(furtivos);
    let teste = null;
    if (planos.length) {
      const calculo = dependencias.ficha.calcularRolagem(nivel, planos.flat(), critico);
      const bonusPoder = inteiro(acao.bonusTestePericia) + inteiro(acao.bonusTesteAtributo);
      const maiorPasso = Math.max(...planos.flat().map((dado) => dado.lados));
      const parcelas = bonusPoder ? [{ nome: "bônus", valor: bonusPoder }] : [];
      teste = { indices: calculo.indices, soma: calculo.soma, bonusPasso: calculo.bonus, bonusPoder, critico,
        total: dependencias.pura.totalTeste({ calculo, maiorPasso, parcelas, critico, bonusFurtivo, penalidade: penalidade.teste, minimo: 0 }).total };
    }
    const partes = [];
    if (acao.dano || (acao.tipo !== "Arma" && acao.bonusDano)) {
      partes.push({ tipo: "dano", ...parteEfeito("Dano", acao.dano, acao.tipo === "Arma" ? 0 : acao.bonusDano, nivel, aleatorio, 0, medo) });
    }
    // Habilidades persistentes ativas rolam o próprio dano como seção separada, igual à ficha.
    for (const poder of acao.poderesDano || []) partes.push({ tipo: "dano", ...parteEfeito(`Dano (${poder.nome})`, poder.dano, poder.bonusDano, nivel, aleatorio, 0, medo) });
    if (acao.danoSanidade) partes.push({ tipo: "sanidade", ...parteEfeito("Sanidade", acao.danoSanidade, acao.bonusDanoSanidade, nivel, aleatorio, 0, medo) });
    if (acao.curaSanidade) partes.push({ tipo: "curaSanidade", ...parteEfeito("Cura de sanidade", acao.curaSanidade, 0, nivel, aleatorio, 0, medo) });
    if (acao.cura || acao.bonusCura) {
      partes.push({ tipo: "cura", ...parteEfeito("Cura", acao.cura, acao.bonusCura, nivel, aleatorio, teste ? teste.total : 0, medo) });
    }
    const danoBruto = (ataque ? ataque.total + bonusFurtivo : 0) + partes.filter((parte) => parte.tipo === "dano").reduce((soma, parte) => soma + parte.total, 0);
    const danoTotal = danoBruto > 0 ? Math.max(0, danoBruto - penalidade.dano) : 0;
    const sanidadeTotal = partes.filter((parte) => parte.tipo === "sanidade").reduce((soma, parte) => soma + parte.total, 0);
    const curaTotal = partes.filter((parte) => parte.tipo === "cura").reduce((soma, parte) => soma + parte.total, 0);
    const efeitos = [];
    if (danoTotal > 0) efeitos.push({ tipo: "dano", valor: danoTotal });
    if (sanidadeTotal > 0) efeitos.push({ tipo: "sanidade", valor: sanidadeTotal });
    if (curaTotal > 0) efeitos.push({ tipo: "cura", valor: curaTotal });
    const curaSanidadeTotal = partes.filter((parte) => parte.tipo === "curaSanidade").reduce((soma, parte) => soma + parte.total, 0);
    if (curaSanidadeTotal > 0) efeitos.push({ tipo: "curaSanidade", valor: curaSanidadeTotal });

    const dados = [];
    grupos.forEach((grupo, g) => {
      const criticos = new Set(criticosTeste.find((c) => c.grupo === g)?.indices || []);
      grupo.dados.forEach((dado, i) => dados.push({ ...dado, rotulo: `${grupo.rotulo} (d${dado.lados})`, tipo: "teste", critico: criticos.has(i) }));
    });
    for (const parte of partes) {
      parte.dados.forEach((dado, i) => dados.push({ ...dado, rotulo: `${parte.rotulo} (d${dado.lados})`, tipo: parte.tipo, critico: parte.criticos.includes(i) }));
    }
    if (medo) dados.push({ lados: 20, valor: medo.valor, rotulo: "Dado de medo (d20)", tipo: "medo", critico: false });
    return { autor: p.nome, acao, nivel, grupos, teste, ataque, partes, efeitos, dados, critico, medo, furtivos, bonusFurtivo };
  }

  return { listarAcoes, resolver, resistir, perfil };
})();

if (typeof module !== "undefined" && module.exports) module.exports = simulacaoCombate;
