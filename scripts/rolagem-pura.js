// Regras de rolagem sem DOM, usadas pela ficha, pela criatura, pela cena de combate e pelo modo solo.
const rolagemPura = (() => {
  const LIMITE_REMOCAO = 10;

  // Vantagem soma um dado ao maior tipo; desvantagem retira um dado por vez do maior tipo que ainda tenha mais de 1 (limite de remoção).
  function quantidadesAjustadas(grupos, ajuste) {
    const ajusteLimitado = Math.max(-LIMITE_REMOCAO, Math.trunc(Number(ajuste)) || 0);
    const total = grupos.map(({ base }) => base);
    const maior = (candidatos) => candidatos.reduce((melhor, indice) =>
      (melhor === -1 || grupos[indice].lados > grupos[melhor].lados ? indice : melhor), -1);
    if (ajusteLimitado > 0) {
      const alvo = maior(grupos.map((_, indice) => indice));
      if (alvo !== -1) total[alvo] += ajusteLimitado;
    }
    for (let passo = 0; passo < -ajusteLimitado; passo += 1) {
      const alvo = maior(grupos.map((_, indice) => indice).filter((indice) => total[indice] > 1));
      if (alvo === -1) break;
      total[alvo] -= 1;
    }
    return total;
  }

  // Furtividade guardada só entra em ataques: soma os valores dos dados guardados ao teste e ao dano, sem dobrar no crítico.
  const bonusFurtivo = (dados) => (Array.isArray(dados) ? dados : []).reduce((soma, dado) => soma + (Number(dado?.valor) || 0), 0);
  const ehAtaque = (acao) => Boolean(acao) && acao.ataque === true && acao.tipo !== "Teste";

  const aleatorioSeguro = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

  const rolarMedo = (aleatorio = aleatorioSeguro) => ({ lados: 20, valor: Math.floor(aleatorio() * 20) + 1, invalidados: 0 });

  function invalidarPeloMedo(dados, medo) {
    if (!medo) return;
    for (const dado of dados) {
      if (!dado.invalido && dado.valor < medo.valor) {
        dado.original = dado.valor;
        dado.valor = 0;
        dado.invalido = true;
        medo.invalidados++;
      }
    }
  }

  // Sorteia os dados de cada grupo ({ lados, base }) já com vantagem/desvantagem aplicada; devolve os valores na ordem de rolagem.
  function rolarGrupos(grupos, ajuste = 0, aleatorio = aleatorioSeguro) {
    const quantidades = quantidadesAjustadas(grupos, ajuste);
    return grupos.map((grupo, i) => ({
      lados: grupo.lados, base: grupo.base, quantidade: quantidades[i],
      valores: Array.from({ length: quantidades[i] }, () => Math.floor(aleatorio() * grupo.lados) + 1)
    }));
  }

  // Texto que explica o dado extra ou a falta dele no grupo (indice começa em 1).
  function rotuloAjuste(indice, base, quantidade) {
    if (quantidade > base && indice > base) return ", dado extra de vantagem";
    if (quantidade < base && indice === 1) return `, desvantagem: ${base - quantidade} dado(s) a menos`;
    return "";
  }

  // Total do teste: dados considerados + bônus do maior passo + bônus fixos (dobrados no crítico) + Furtividade guardada − penalidade.
  function totalTeste({ calculo, maiorPasso, parcelas = [], critico = false, bonusFurtivo = 0, textoFurtivo = "", penalidade = 0, minimo = null }) {
    const bonusTotal = parcelas.reduce((soma, parcela) => soma + parcela.valor, 0);
    const bruto = calculo.total + bonusTotal * (critico ? 2 : 1) + bonusFurtivo - penalidade;
    return { bonusTotal, total: minimo === null ? bruto : Math.max(minimo, bruto), texto: textoTotalTeste({ calculo, parcelas, critico, textoFurtivo, maiorPasso }) };
  }

  function textoTotalTeste({ calculo, parcelas, critico, textoFurtivo = "", maiorPasso }) {
    const partes = [`${calculo.soma} (dados)`, `${calculo.bonus} (passo d${maiorPasso})`, ...parcelas.map((parcela) => `${parcela.valor} (${parcela.nome})`)];
    return `${critico ? `(${partes.join(" + ")}) × 2 (crítico)` : partes.join(" + ")}${textoFurtivo} =`;
  }

  return { LIMITE_REMOCAO, quantidadesAjustadas, bonusFurtivo, ehAtaque, rolarMedo, invalidarPeloMedo, rolarGrupos, rotuloAjuste, totalTeste, textoTotalTeste };
})();

if (typeof module !== "undefined" && module.exports) module.exports = rolagemPura;
