// Itens de mochila usados como ação no combate solo. Os valores são sugestões para playtest.
// Um item pode trazer o próprio `efeito` ({ cura, duracao, condicao, remove }); sem ele vale a tabela abaixo, pelo nome.
const itensCombate = (() => {
  const normalizar = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

  const tabela = {
    ataduras: { cura: "1d6", remove: ["sangrando"] },
    "caixa de primeiros socorros": { cura: "2d6", remove: ["sangrando", "envenenado"] },
    "kit medico avancado": { cura: "3d6", remove: ["sangrando", "envenenado", "doente", "enjoado"] },
    "analgesicos estimulante": { condicao: "inspirado", duracao: 3, remove: ["fatigado", "abalado"] },
    "calmante sedativo leve": { remove: ["amedrontado", "apavorado", "abalado", "confuso"] }
  };

  const efeitoDe = (item) => {
    const e = item?.efeito;
    const proprio = e && typeof e === "object" && !Array.isArray(e) && (e.cura || e.condicao || (e.remove || []).length) ? e : null;
    return proprio || tabela[normalizar(item?.nome)] || null;
  };

  // Ações de item para os recipientes equipados; só entram itens com efeito e quantidade disponível.
  function acoes(containers) {
    return containers.filter((c) => c.equipado).flatMap((c) => c.itens)
      .filter((entrada) => entrada.tipo === "item" && entrada.quantidade > 0)
      .map((entrada) => ({ entrada, efeito: efeitoDe(entrada) }))
      .filter(({ efeito }) => efeito)
      .map(({ entrada, efeito }) => ({
        id: `item:${entrada.chave}`, tipo: "Item", grupo: "Itens", nome: `Usar ${entrada.nome}`, alcanceTexto: "0", custoPD: 0,
        cura: efeito.cura || "", bonusCura: 0, dano: "", bonusDano: 0, ataque: false, descricao: entrada.descricao || "",
        condicao: efeito.condicao || "", duracao: efeito.duracao || 0, remove: Array.isArray(efeito.remove) ? efeito.remove : [],
        chaveItem: entrada.chave, totalItem: entrada.total
      }));
  }

  // Armas de projétil gastam uma munição por cena (item de categoria "municao" nos recipientes equipados); sem ela a arma fica indisponível.
  // Depois que a munição da cena foi gasta, os demais tiros da cena não gastam mais.
  function comMunicao(lista, containers, jaGastou = false) {
    const municao = containers.filter((c) => c.equipado).flatMap((c) => c.itens)
      .find((entrada) => normalizar(entrada.categoria) === "municao" && entrada.quantidade > 0);
    return lista.map((acao) => {
      if (!acao.precisaMunicao || jaGastou) return acao;
      return municao ? { ...acao, chaveItem: municao.chave, totalItem: municao.total, rotuloItem: `munição (${acao.nome})` } : { ...acao, semMunicao: true };
    });
  }

  return { acoes, comMunicao, efeitoDe, tabela };
})();

if (typeof module !== "undefined" && module.exports) module.exports = itensCombate;
