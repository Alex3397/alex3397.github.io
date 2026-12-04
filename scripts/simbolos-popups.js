const simbolosPopups = (() => {
  // O histórico pertence a cada popup sem impedir sua coleta; quantidade deve acompanhar os arquivos ritual-XX.svg.
  const anteriores = new WeakMap();
  const quantidade = 33;
  // Os ângulos variam a cor do filtro dourado definido em ficha-rpg.css.
  const matizes = [0, 227, 146, 295, 56, 343];
  const letras = "abcefhilmnorstvx";
  const imagens = [];
  const posicoes = [];
  const tamanhos = [];

  // Cada camada acrescenta letras e aumenta o raio e o tamanho; ajuste os limites para mudar a composição.
  for (let camada = 0; camada < 7; camada += 1) {
    const total = 12 + camada * 2;
    const raio = 22 + camada * 4;
    for (let indice = 0; indice < total; indice += 1) {
      const angulo = 2 * Math.PI * (indice + (camada % 2 ? 0.5 : 0)) / total - Math.PI / 2;
      const x = (50 + raio * Math.cos(angulo)).toFixed(2);
      const y = (50 + raio * Math.sin(angulo)).toFixed(2);
      imagens.push(`url("../rpg/rituais/alfabeto/simbolo-${letras[(indice + camada * 3) % letras.length]}.svg")`);
      posicoes.push(`${x}% ${y}%`);
      tamanhos.push(`${7 + camada}px ${7 + camada}px`);
    }
  }
  // A grade com deslocamentos determinísticos preenche o fundo sem exigir animação contínua.
  const imagensEspalhadas = [];
  const posicoesEspalhadas = [];
  const tamanhosEspalhados = [];
  for (let linha = 0; linha < 6; linha += 1) {
    for (let coluna = 0; coluna < 6; coluna += 1) {
      const x = 4 + coluna * 16 + (coluna * 17 + linha * 11) % 9;
      const y = 4 + linha * 17 + (coluna * 7 + linha * 5) % 6;
      const tamanho = 9 + (coluna * 3 + linha) % 6;
      imagensEspalhadas.push(`url("../rpg/rituais/alfabeto/simbolo-${letras[(coluna + linha * 5) % letras.length]}.svg")`);
      posicoesEspalhadas.push(`${x}% ${y}%`);
      tamanhosEspalhados.push(`${tamanho}px ${tamanho}px`);
    }
  }
  const camadas = {
    "--imagens-letras-popup": imagens.join(", "),
    "--posicoes-letras-popup": posicoes.join(", "),
    "--tamanhos-letras-popup": tamanhos.join(", "),
    "--imagens-espalhadas-popup": imagensEspalhadas.join(", "),
    "--posicoes-espalhadas-popup": posicoesEspalhadas.join(", "),
    "--tamanhos-espalhados-popup": tamanhosEspalhados.join(", ")
  };
  // Limita os círculos às dimensões do popup; o CSS fornece um tamanho alternativo sem ResizeObserver.
  const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver((entradas) => {
    entradas.forEach(({ target, contentRect }) => {
      if (contentRect.width > 0 && contentRect.height > 0) {
        const tamanho = Math.min(contentRect.width * 0.9, contentRect.height * 0.98, 440);
        target.style.setProperty("--tamanho-circulos-popup", `${tamanho}px`);
      }
    });
  });

  function sortearIndice(total, anterior) {
    // Exclui o índice anterior sem repetir sorteios; total deve ser maior que 1 quando há valor anterior.
    let indice = Math.floor(Math.random() * (anterior === undefined ? total : total - 1));
    if (anterior !== undefined && indice >= anterior) indice += 1;
    return indice;
  }

  function sortear(elemento) {
    const anterior = anteriores.get(elemento);
    if (!anterior) {
      Object.entries(camadas).forEach(([nome, valor]) => elemento.style.setProperty(nome, valor));
      if (observador) observador.observe(elemento);
    }
    const simbolo = sortearIndice(quantidade, anterior?.simbolo);
    const cor = sortearIndice(matizes.length, anterior?.cor);
    anteriores.set(elemento, { simbolo, cor });
    const numero = String(simbolo + 1).padStart(2, "0");
    elemento.style.setProperty("--simbolo-popup", `url("../rpg/rituais/colecao/ritual-${numero}.svg")`);
    elemento.style.setProperty("--matiz-simbolo-popup", `${matizes[cor]}deg`);
  }

  return { sortear };
})();

if (typeof module !== "undefined" && module.exports) module.exports = simbolosPopups;
