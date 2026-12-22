// Itens de recipientes acessíveis usados como ações de combate. Os valores são sugestões para playtest.
// Um item pode trazer o próprio `efeito` ({ danoVida, danoSanidade, cura, curaSanidade, area, condicao, duracao, remove, negar, resistir }); sem ele vale a tabela abaixo, pelo nome.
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
    const proprio = e && typeof e === "object" && !Array.isArray(e) && (e.cura || e.curaSanidade || e.danoVida || e.danoSanidade || e.condicao || (e.remove || []).length) ? e : null;
    return proprio || tabela[normalizar(item?.nome)] || null;
  };

  const testeDe = (t) => (t && t.dificuldade > 0 && (t.atributo || t.pericia) ? { atributo: t.atributo || "", pericia: t.pericia || "", dificuldade: t.dificuldade } : null);
  // Itens que ferem ou pedem teste do alvo são arremessados (alcance 5); os demais só valem para quem os usa.
  const ofensivo = (e) => Boolean(e.danoVida || e.danoSanidade || (e.condicao && !beneficas.includes(e.condicao)));
  const beneficas = ["regenerando", "regeneracao de determinacao", "protegido", "inspirado", "acelerado", "fortalecido"];
  const acessivelEmCombate = (container) => container.equipado || container.id === "bolsos";

  // Itens equipados e os que estão nos bolsos podem ser usados durante o combate.
  function acoes(containers) {
    return containers.filter(acessivelEmCombate).flatMap((c) => c.itens)
      .filter((entrada) => entrada.tipo === "item" && entrada.quantidade > 0)
      .map((entrada) => ({ entrada, efeito: efeitoDe(entrada) }))
      .filter(({ efeito }) => efeito)
      .map(({ entrada, efeito }) => ({
        id: `item:${entrada.chave}`, tipo: "Item", grupo: "Itens", nome: `Usar ${entrada.nome}`, alcanceTexto: ofensivo(efeito) ? "5" : "0", custoPD: 0,
        cura: efeito.cura || "", bonusCura: 0, dano: efeito.danoVida || "", bonusDano: 0, ataque: false, descricao: entrada.descricao || "",
        danoSanidade: efeito.danoSanidade || "", bonusDanoSanidade: 0, curaSanidade: efeito.curaSanidade || "", area: efeito.area > 1 ? efeito.area : 1, natureza: efeito.natureza || "",
        negacao: testeDe(efeito.negar), resistencia: testeDe(efeito.resistir),
        condicao: efeito.condicao || "", duracao: efeito.duracao || 0, remove: Array.isArray(efeito.remove) ? efeito.remove : [],
        chaveItem: entrada.chave, totalItem: entrada.total
      }));
  }

  // Resumo curto dos efeitos de uma ação de item, para listas e detalhes: dados, área, condição e testes.
  const rotuloTeste = (t) => [t.atributo, t.pericia].filter(Boolean).join(" + ");
  function resumo(acao) {
    const partes = [acao.dano && `dano à vida ${acao.dano}`, acao.danoSanidade && `dano à sanidade ${acao.danoSanidade}`,
      acao.cura && `cura de vida ${acao.cura}`, acao.curaSanidade && `cura de sanidade ${acao.curaSanidade}`,
      acao.area > 1 && `área ${acao.area} casas`, acao.condicao && `condição ${acao.condicao}${acao.duracao ? ` (${acao.duracao} turno(s))` : ""}`,
      acao.remove?.length && `remove ${acao.remove.join(", ")}`,
      acao.negacao && `negar ${rotuloTeste(acao.negacao)} ${acao.negacao.dificuldade}`, acao.resistencia && `resistir ${rotuloTeste(acao.resistencia)} ${acao.resistencia.dificuldade}`];
    return partes.filter(Boolean).join(" · ");
  }

  // Armas de projétil gastam uma munição por cena (item de categoria "municao" em recipiente acessível); sem ela a arma fica indisponível.
  // Depois que a munição da cena foi gasta, os demais tiros da cena não gastam mais.
  function comMunicao(lista, containers, jaGastou = false) {
    const municao = containers.filter(acessivelEmCombate).flatMap((c) => c.itens)
      .find((entrada) => normalizar(entrada.categoria) === "municao" && entrada.quantidade > 0);
    return lista.map((acao) => {
      if (!acao.precisaMunicao || jaGastou) return acao;
      return municao ? { ...acao, chaveItem: municao.chave, totalItem: municao.total, rotuloItem: `munição (${acao.nome})` } : { ...acao, semMunicao: true };
    });
  }

  return { acoes, comMunicao, efeitoDe, tabela, resumo };
})();

if (typeof module !== "undefined" && module.exports) module.exports = itensCombate;
