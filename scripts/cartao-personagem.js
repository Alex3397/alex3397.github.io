// Cartão do personagem no solo: nome, nível, classe, retrato, fundo e barras de Vida e Determinação, lidos da ficha sem alterá-la.
// Reaproveita a validação de `retrato-ficha.js` e `fundo-ficha.js` (globais no navegador ou injetadas nos testes).
const cartaoPersonagem = (() => {
  const numero = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const texto = (v) => (typeof v === "string" ? v.trim() : "");

  const barra = (atual, maximo) => {
    const max = Math.max(0, numero(maximo));
    const valor = Math.min(max, Math.max(0, numero(atual)));
    return { atual: valor, maximo: max, pct: max ? Math.round((valor / max) * 100) : 0 };
  };

  // Estados visuais iguais aos da ficha: até 50%, até 25% e zero.
  const estado = (pct, maximo) => (!maximo ? "indefinido" : pct <= 0 ? "zerado" : pct <= 25 ? "critico" : pct <= 50 ? "ferido" : "estavel");

  function montar(dados, injetados = {}) {
    const retratoFichaMod = injetados.retratoFicha || (typeof retratoFicha !== "undefined" ? retratoFicha : null);
    const fundoFichaMod = injetados.fundoFicha || (typeof fundoFicha !== "undefined" ? fundoFicha : null);
    if (!dados || typeof dados !== "object") return null;
    const id = dados.identificacao || {};
    const r = dados.recursos || {};
    const vida = barra(r["vida-atual"], r["vida-maxima"]);
    const determinacao = barra(r["determinacao-atual"], r["determinacao-maxima"]);
    const retrato = dados.retrato && retratoFichaMod?.valido(dados.retrato) ? retratoFichaMod.caminhoAtual(dados.retrato) : null;
    return {
      nome: texto(id.nome) || "Sem nome",
      nivel: Math.max(1, Math.trunc(numero(id.nivel)) || 1),
      classe: texto(id.classe),
      subclasse: texto(id.subclasse),
      retrato,
      fundo: dados.fundo && fundoFichaMod?.valido(dados.fundo) ? dados.fundo : null,
      vida: { ...vida, estado: estado(vida.pct, vida.maximo) },
      determinacao: { ...determinacao, estado: estado(determinacao.pct, determinacao.maximo) }
    };
  }

  return { montar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = cartaoPersonagem;
