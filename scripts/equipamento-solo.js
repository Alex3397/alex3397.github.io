// Lê equipamentos e inventário de uma ficha para o modo solo, usando as mesmas regras da ficha jogável.
const equipamentoSolo = (() => {
  const dependencias = typeof module !== "undefined" && module.exports
    ? { equipamentos: require("./equipamentos-ficha.js"), simulacao: require("./simulacao-combate.js") }
    : { equipamentos: equipamentosFicha, simulacao: simulacaoCombate };
  const inteiro = (valor) => Math.max(0, Math.trunc(Number(valor)) || 0);
  const nomesSlots = { cabeca: "Cabeça", tronco: "Tronco", pernas: "Pernas" };

  function poderes(dados) {
    return [...(dados.equipamentos?.rituais || []).map((detalhes) => ({ nome: detalhes.nome, detalhes })),
      ...(dados.habilidades || []).filter((h) => h.detalhes).map((h) => ({ nome: h.nome || h.detalhes.nome, detalhes: h.detalhes }))]
      .filter((p) => p.nome);
  }

  // Habilidades persistentes podem ser ligadas e desligadas; só as ativas somam à Defesa.
  function persistentes(dados) {
    return poderes(dados).filter((p) => p.detalhes.persistente === true)
      .map((p) => ({ nome: p.nome, bonusArmadura: inteiro(p.detalhes.bonusArmadura) }));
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
    const defesaBase = protecao ? resumo.reducaoDano : base;
    return { protecao, pecas, colete: coleteAtivo, reducaoDano: resumo.reducaoDano, defesaBase, bonusAtivo, defesa: defesaBase + bonusAtivo };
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
            descricao: entrada.item.descricao || "", quantidade: Math.max(0, total - (usados[chave] || 0)), total };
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

  return { armadura, containers, persistentes, acoes, custoPD };
})();

if (typeof module !== "undefined" && module.exports) module.exports = equipamentoSolo;
