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

  return { LIMITE_REMOCAO, quantidadesAjustadas, bonusFurtivo, ehAtaque };
})();

if (typeof module !== "undefined" && module.exports) module.exports = rolagemPura;
