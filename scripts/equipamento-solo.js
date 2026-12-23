// Lê equipamentos e inventário de uma ficha para o modo solo, usando as mesmas regras da ficha jogável.
const equipamentoSolo = (() => {
  const dependencias = typeof module !== "undefined" && module.exports
    ? { equipamentos: require("./equipamentos-ficha.js"), inventario: require("./inventario-ficha.js"), classes: require("./progressao-classes.js"), simulacao: require("./simulacao-combate.js"), propriedades: require("./propriedades-equipamento.js") }
    : { equipamentos: equipamentosFicha, inventario: inventarioFicha, classes: typeof progressaoClasses !== "undefined" ? progressaoClasses : null, simulacao: simulacaoCombate, propriedades: propriedadesEquipamento };
  const inteiro = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);
  const nomesSlots = { cabeca: "Cabeça", tronco: "Tronco", pernas: "Pernas" };

  // A ficha guarda o custo da habilidade no próprio item ("12 pd"); os detalhes só têm o custo cadastrado.
  function custoBase(custoItem, custoDetalhes) {
    const achado = /^\s*(\d+)/.exec(String(custoItem ?? ""));
    return achado ? Number(achado[1]) : /^\s*passiv[ao]\s*$/i.test(String(custoItem ?? "")) ? 0 : custoDetalhes;
  }

  function poderes(dados) {
    return [...(dados.equipamentos?.rituais || []).map((detalhes) => ({ nome: detalhes.nome, detalhes, ritual: true })),
      ...(dados.habilidades || []).filter((h) => h.detalhes).map((h) => ({ nome: h.nome || h.detalhes.nome, detalhes: h.detalhes, custo: h.custo }))]
      .filter((p) => p.nome);
  }

  // Habilidades persistentes podem ser ligadas e desligadas; só as ativas somam à Defesa.
  // O bônus de armadura soma a progressão de classe e nível quando ela já foi carregada.
  function persistentes(dados) {
    const id = dados.identificacao || {};
    const nivel = inteiro(id.nivel) || 1;
    return poderes(dados).filter((p) => p.detalhes.persistente === true)
      .map((p) => {
        if (!dependencias.classes) throw new Error("A progressão de classes não está disponível para calcular o custo.");
        const detalhes = dependencias.classes.habilidade(p.nome, id.classe || "", id.subclasse || "", nivel,
          { ...p.detalhes, custo: custoBase(p.custo, p.detalhes.custo) }, { custoAutomatico: !p.ritual });
        const config = dependencias.equipamentos.dadosRolagem(detalhes, "Ritual");
        return { nome: p.nome, dano: detalhes.isDano && config.temDano ? config.dano : "", custo: /^\d+$/.test(String(detalhes.custo ?? "").trim()) ? Number(detalhes.custo) : 0, bonusArmadura: inteiro(detalhes.bonusArmadura),
          aura: detalhes.aura === true, invocacao: Boolean(detalhes.invocacao), tempoAtivacao: inteiro(detalhes.tempoAtivacao),
          bonusPericia: detalhes.bonusPericia?.nome ? { nome: String(detalhes.bonusPericia.nome), bonus: Math.trunc(Number(detalhes.bonusPericia.bonus)) || 0 } : null,
          bonusAtributo: detalhes.bonusAtributo?.nome ? { nome: String(detalhes.bonusAtributo.nome), bonus: Math.trunc(Number(detalhes.bonusAtributo.bonus)) || 0 } : null,
          bonusDano: detalhes.isDano ? inteiro(detalhes.bonusDano) : 0, bonusCura: detalhes.isCura ? inteiro(detalhes.bonusCura) : 0, duracao: typeof detalhes.duracao === "string" ? detalhes.duracao : "", resistencia: detalhes.resistencia?.dificuldade > 0 ? detalhes.resistencia : null };
      });
  }

  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const combina = (bonus, nome) => Boolean(bonus && nome) && bonus.nome.split(/\s+ou\s+/i).some((parte) => normalizar(parte) === normalizar(nome));

  // Bônus das habilidades persistentes ativas que valem para a ação: testes de perícia e atributo, dano nos ataques e cura nas curas.
  function bonusAtivos(dados, ativos, acao) {
    const total = { bonusTestePericia: 0, bonusTesteAtributo: 0, bonusDano: 0, bonusCura: 0, poderesDano: [] };
    for (const p of persistentes(dados).filter((x) => (ativos || []).includes(x.nome) && x.nome !== acao.nome)) {
      if (combina(p.bonusPericia, acao.pericia)) total.bonusTestePericia += p.bonusPericia.bonus;
      if (combina(p.bonusAtributo, acao.atributo)) total.bonusTesteAtributo += p.bonusAtributo.bonus;
      if ((acao.ataque || acao.dano) && (p.dano || p.bonusDano)) total.poderesDano.push({ nome: p.nome, dano: p.dano, bonusDano: p.bonusDano });
      if (acao.cura || acao.bonusCura) total.bonusCura += p.bonusCura;
    }
    return total;
  }

  // Peças de armadura equipadas e o efeito somado das suas características (Reforçada, Flexível, Resistente a fogo...).
  function caracteristicasEquipadas(dados) {
    const equipamentos = dados.equipamentos || {};
    let selecao;
    try { selecao = dependencias.equipamentos.selecaoArmadurasLegada(equipamentos); } catch { return dependencias.propriedades.efeitoArmadura([]); }
    const lista = Object.values(selecao).filter((indice) => indice !== null && equipamentos.armaduras?.[indice]).flatMap((indice) => equipamentos.armaduras[indice].caracteristicas || []);
    return dependencias.propriedades.efeitoArmadura(lista);
  }

  // Maior bônus de iniciativa entre as armas da ficha (Leve, Rápida).
  function bonusIniciativa(fonte) {
    if (fonte?.tipo === "Criatura") return 0;
    return Math.max(0, ...(fonte?.dados?.equipamentos?.armas || []).map((arma) => dependencias.propriedades.efeitoArma(arma.propriedades).iniciativa));
  }

  function armadura(dados, ativos = []) {
    const equipamentos = dados.equipamentos || {};
    const colete = dados.inventario?.rig;
    const base = inteiro(dados.recursos?.defesa);
    const bonusAtivo = persistentes(dados).filter((p) => ativos.includes(p.nome)).reduce((soma, p) => soma + p.bonusArmadura, 0);
    let selecao;
    let resumo;
    try {
      selecao = dependencias.equipamentos.selecaoArmadurasLegada(equipamentos);
      resumo = dependencias.equipamentos.resumoArmaduras(equipamentos, selecao, colete);
    } catch {
      return { protecao: false, pecas: [], colete: null, reducaoDano: 0, defesaBase: base, bonusAtivo, defesa: base + bonusAtivo };
    }
    const pecas = Object.entries(selecao).filter(([, indice]) => indice !== null && equipamentos.armaduras?.[indice])
      .map(([slot, indice]) => ({ slot: nomesSlots[slot] || slot, nome: equipamentos.armaduras[indice].nome,
        reducaoDano: inteiro(equipamentos.armaduras[indice].reducaoDano ?? equipamentos.armaduras[indice].bonus) }));
    const coleteAtivo = colete?.equipado && colete.armaduraEmbutida ? { nome: colete.nome, reducaoDano: inteiro(colete.reducaoDano) } : null;
    const protecao = dependencias.equipamentos.temProtecao(selecao, colete);
    const bonusCaracteristicas = protecao ? caracteristicasEquipadas(dados).reducao : 0;
    const defesaBase = (protecao ? resumo.reducaoDano : base) + bonusCaracteristicas;
    return { protecao, pecas, colete: coleteAtivo, reducaoDano: resumo.reducaoDano, bonusCaracteristicas, defesaBase, bonusAtivo, defesa: defesaBase + bonusAtivo };
  }

  // Condições passivas, imunidades e efeitos disparados quando uma peça equipada é atingida.
  function efeitosArmadura(dados) {
    const equipamentos = dados.equipamentos || {};
    let selecao;
    try { selecao = dependencias.equipamentos.selecaoArmadurasLegada(equipamentos); } catch { return { passivas: [], imunidades: [], efeitos: [] }; }
    const pecas = Object.values(selecao).filter((indice) => indice !== null && equipamentos.armaduras?.[indice]).map((indice) => equipamentos.armaduras[indice]);
    const juntar = (campo) => [...new Set(pecas.flatMap((peca) => (Array.isArray(peca[campo]) ? peca[campo] : [])))];
    const caracteristicas = caracteristicasEquipadas(dados);
    const teste = (valor) => valor && valor.dificuldade > 0 && (valor.atributo || valor.pericia)
      ? { atributo: valor.atributo || "", pericia: valor.pericia || "", dificuldade: inteiro(valor.dificuldade) } : null;
    const efeitos = pecas.flatMap((peca) => {
      const e = peca.efeitos || {};
      if (![e.danoVida, e.danoSanidade, e.cura, e.curaSanidade, e.condicao, e.remove?.length].some(Boolean)) return [];
      return [{
        tipo: "Armadura", nome: peca.nome, pericia: "", atributo: "", dano: e.danoVida || "", bonusDano: 0,
        danoSanidade: e.danoSanidade || "", bonusDanoSanidade: 0, cura: e.cura || "", bonusCura: 0,
        curaSanidade: e.curaSanidade || "", ataque: false, area: inteiro(e.area) || 1, natureza: e.natureza || "", condicao: e.condicao || "",
        duracao: 0, duracaoCondicao: inteiro(e.duracao), remove: Array.isArray(e.remove) ? e.remove : [],
        negacao: teste(e.negar), resistencia: teste(e.resistir), alcanceTexto: "0"
      }];
    });
    return { passivas: [...new Set([...juntar("condicoesPassivas"), ...caracteristicas.passivas])],
      imunidades: [...new Set([...juntar("imunidades"), ...caracteristicas.imunidades])], efeitos };
  }

  function containers(dados, usados = {}) {
    return [["mochila", "Mochila"], ["rig", "Colete"], ["bolsos", "Bolsos"]]
      .map(([id, rotulo]) => ({ id, rotulo, container: dados.inventario?.[id] }))
      .filter(({ container }) => container && Array.isArray(container.itens))
      .map(({ id, rotulo, container }) => ({
        id, rotulo, nome: container.nome || rotulo, equipado: container.equipado === true,
        itens: container.itens.filter((entrada) => entrada?.item?.nome).map((entrada) => {
          const total = inteiro(entrada.quantidade) || 1;
          const chave = `${id}:${entrada.item.nome}`;
          return { chave, nome: entrada.item.nome, tipo: entrada.tipo, categoria: entrada.item.categoria || "",
            descricao: entrada.item.descricao || "", efeito: entrada.item.efeito, quantidade: Math.max(0, total - (usados[chave] || 0)), total };
        })
      }));
  }

  function custoPD(acao) {
    const texto = String(acao.custo ?? "");
    const achado = /(\d+)\s*PD/i.exec(texto) || /^\s*(\d+)\s*$/.exec(texto);
    return achado ? Number(achado[1]) : 0;
  }

  // Agrupa as ações da ficha: armas, rituais e habilidades, e ataques por perícia.
  function acoes(fonte) {
    const lista = dependencias.simulacao.listarAcoes(fonte).map((acao) => ({ ...acao, custoPD: custoPD(acao) }));
    const ritual = new Set((fonte.dados.equipamentos?.rituais || []).map((r) => r.nome));
    const grupo = (acao) => acao.tipo === "Arma" ? "Armas" : acao.tipo === "Habilidade" ? (ritual.has(acao.nome) ? "Rituais" : "Habilidades") : "Ataques";
    return lista.map((acao) => ({ ...acao, grupo: grupo(acao) }));
  }

  // A arma principal é a primeira da lista de armas equipadas; sem arma, o golpe desarmado. O contra-ataque rola o dano dela.
  function armaPrincipal(lista) {
    return lista.find((acao) => acao.tipo === "Arma") || lista.find((acao) => acao.id === "ataque:desarmado") || null;
  }

  const danoCausado = (resolucao) => (resolucao.efeitos || []).filter((e) => e.tipo === "dano").reduce((soma, e) => soma + e.valor, 0);

  // Peso, volume e armadura pesada reduzem os dados; armadura leve soma bônus fixo, como na ficha jogável.
  function carga(dados) {
    try {
      const c = dependencias.inventario.carga(dados.inventario, dados.equipamentos);
      const r = dependencias.equipamentos.resumoArmaduras(dados.equipamentos || {}, dependencias.equipamentos.selecaoArmadurasLegada(dados.equipamentos || {}), dados.inventario?.rig);
      return { passosPeso: c.passosPeso, passosVolume: c.passosVolume, passosArmadura: r.passosPenalidade, bonusPericias: r.bonusPericias, peso: c.peso, ocupadas: c.ocupadas };
    } catch {
      return { passosPeso: 0, passosVolume: 0, passosArmadura: 0, bonusPericias: 0, peso: 0, ocupadas: 0 };
    }
  }

  function ajustar(fonte, acaoOriginal) {
    const extra = fonte.dados && fonte.ativos?.length ? bonusAtivos(fonte.dados, fonte.ativos, acaoOriginal) : null;
    const acao = extra ? { ...acaoOriginal, bonusTestePericia: (Number(acaoOriginal.bonusTestePericia) || 0) + extra.bonusTestePericia,
      bonusTesteAtributo: (Number(acaoOriginal.bonusTesteAtributo) || 0) + extra.bonusTesteAtributo, ...(extra.poderesDano.length ? { poderesDano: extra.poderesDano } : {}),
      bonusCura: (Number(acaoOriginal.bonusCura) || 0) + extra.bonusCura } : acaoOriginal;
    if (fonte.tipo === "Criatura" || !fonte.dados?.inventario) return { fonte, acao };
    const { inventario } = dependencias;
    const dados = fonte.dados;
    const dataLados = { ...(dados.dataLados || {}) };
    try {
      for (const grupo of [dados.atributos || {}, dados.pericias || {}]) {
        for (const [nome, valor] of Object.entries(grupo)) {
          const bruto = Number(dataLados[nome] ?? valor);
          if (Number.isInteger(bruto) && bruto >= 4 && bruto <= 20 && bruto % 2 === 0) {
            dataLados[nome] = inventario.dadoComPenalidade(bruto, nome, dados.inventario, dados.equipamentos);
          }
        }
      }
      const bonus = acao.pericia ? inventario.bonusArmadura(acao.pericia, dados.equipamentos || {}, dados.inventario.rig) + (caracteristicasEquipadas(dados).pericias[acao.pericia] || 0) : 0;
      return { fonte: { ...fonte, dados: { ...dados, dataLados } }, acao: { ...acao, bonusTestePericia: (Number(acao.bonusTestePericia) || 0) + bonus } };
    } catch {
      return { fonte, acao };
    }
  }

  function resolver(fonte, acao, aleatorio) {
    const ajustado = ajustar(fonte, acao);
    return dependencias.simulacao.resolver(ajustado.fonte, ajustado.acao, aleatorio);
  }

  return { efeitosArmadura, caracteristicasEquipadas, bonusIniciativa, armadura, carga, ajustar, resolver, containers, persistentes, bonusAtivos, acoes, custoPD, armaPrincipal, danoCausado };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentoSolo;
