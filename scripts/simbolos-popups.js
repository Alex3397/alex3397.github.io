const simbolosPopups = (() => {
  // O histórico pertence a cada popup sem impedir sua coleta; quantidade deve acompanhar os arquivos ritual-XX.svg.
  const anteriores = new WeakMap();
  const quantidade = 33;
  const matizes = [0, 227, 146, 295, 56, 343];
  const cores = ["#dfc06c", "#8d9fdf", "#82c9a6", "#d18ed7", "#c5d687", "#e690a4"];
  const letras = "abcefhilmnorstvx";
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

  function adicionarLetra(grupo, letra, x, y, tamanho) {
    const elemento = document.createElement("span");
    elemento.className = "letra-popup";
    elemento.style.left = `${x}%`;
    elemento.style.top = `${y}%`;
    elemento.style.width = `${tamanho}px`;
    elemento.style.height = `${tamanho}px`;
    elemento.style.setProperty("--imagem-letra-popup", `url("../rpg/rituais/alfabeto/simbolo-${letra}.svg")`);
    grupo.append(elemento);
  }

  function criarDecoracao(elemento) {
    const decoracao = document.createElement("div");
    decoracao.className = "decoracao-popup";
    decoracao.setAttribute("aria-hidden", "true");
    const ritual = document.createElement("img");
    ritual.className = "ritual-popup";
    ritual.alt = "";
    const circulos = document.createElement("div");
    circulos.className = "circulos-popup";
    decoracao.append(ritual, circulos);
    for (let camada = 0; camada < 7; camada += 1) {
      const total = 12 + camada * 2;
      const raio = 22 + camada * 4;
      for (let indice = 0; indice < total; indice += 1) {
        const angulo = 2 * Math.PI * (indice + (camada % 2 ? 0.5 : 0)) / total - Math.PI / 2;
        adicionarLetra(circulos, letras[(indice + camada * 3) % letras.length],
          (50 + raio * Math.cos(angulo)).toFixed(2), (50 + raio * Math.sin(angulo)).toFixed(2), 7 + camada);
      }
    }
    for (let linha = 0; linha < 6; linha += 1) {
      for (let coluna = 0; coluna < 6; coluna += 1) {
        adicionarLetra(decoracao, letras[(coluna + linha * 5) % letras.length],
          4 + coluna * 16 + (coluna * 17 + linha * 11) % 9,
          4 + linha * 17 + (coluna * 7 + linha * 5) % 6, 9 + (coluna * 3 + linha) % 6);
      }
    }
    elemento.append(decoracao);
    return ritual;
  }

  function sortear(elemento) {
    const anterior = anteriores.get(elemento);
    const ritual = anterior ? anterior.ritual : criarDecoracao(elemento);
    if (!anterior && observador) observador.observe(elemento);
    const simbolo = sortearIndice(quantidade, anterior?.simbolo);
    const cor = sortearIndice(matizes.length, anterior?.cor);
    anteriores.set(elemento, { simbolo, cor, ritual });
    const numero = String(simbolo + 1).padStart(2, "0");
    ritual.src = `../rpg/rituais/colecao/ritual-${numero}.svg`;
    elemento.style.setProperty("--matiz-simbolo-popup", `${matizes[cor]}deg`);
    elemento.style.setProperty("--cor-simbolo-popup", cores[cor]);
  }

  return { sortear };
})();

if (typeof module !== "undefined" && module.exports) module.exports = simbolosPopups;
