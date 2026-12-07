const simbolosPopups = (() => {
  // O histórico pertence a cada popup sem impedir sua coleta; quantidade deve acompanhar os arquivos ritual-XX.svg.
  const anteriores = new WeakMap();
  const quantidade = 33;
  const matizes = [0, 227, 146, 295, 56, 343];
  const cores = ["#dfc06c", "#8d9fdf", "#82c9a6", "#d18ed7", "#c5d687", "#e690a4"];
  const chaveFundo = "rituais-ficha-anteriores-v1";
  let ultimoFundo;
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

  function sortearRituais(total, excluir = []) {
    const disponiveis = Array.from({ length: quantidade }, (_, indice) => indice)
      .filter((indice) => !excluir.includes(indice));
    if (!Number.isInteger(total) || total < 0 || total > disponiveis.length) {
      throw new RangeError("Quantidade de rituais inválida.");
    }
    return Array.from({ length: total }, () => disponiveis.splice(sortearIndice(disponiveis.length), 1)[0]);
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
    const letras = document.createElement("div");
    letras.className = "letras-popup";
    decoracao.append(ritual, circulos, letras);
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
    ritual.onerror = () => {
      console.warn(`Não foi possível carregar o ritual otimizado ${numero}; tentando o original.`);
      ritual.onerror = () => console.error(`Não foi possível carregar o ritual ${numero}.`);
      ritual.src = `../rpg/imagens/rituais/colecao/ritual-${numero}.svg`;
    };
    ritual.src = `../rpg/imagens/rituais/otimizados/ritual-${numero}.webp`;
    elemento.style.setProperty("--imagem-ritual-popup", `url("../rpg/imagens/rituais/otimizados/ritual-${numero}.webp")`);
    elemento.style.setProperty("--matiz-simbolo-popup", `${matizes[cor]}deg`);
    elemento.style.setProperty("--cor-simbolo-popup", cores[cor]);
  }

  function sortearFundo(elemento) {
    let anterioresFundo = ultimoFundo;
    try {
      if (typeof localStorage !== "undefined") {
        const salvo = localStorage.getItem(chaveFundo);
        if (salvo && /^\d{1,2},\d{1,2}$/.test(salvo)) {
          const indices = salvo.split(",").map(Number);
          if (indices.every((indice) => indice < quantidade) && indices[0] !== indices[1]) anterioresFundo = indices;
        }
      }
    } catch (erro) {
      console.warn("Não foi possível consultar os rituais anteriores.", erro);
    }

    const sorteados = sortearRituais(2, anterioresFundo || []);
    ultimoFundo = sorteados;
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem(chaveFundo, sorteados.join(","));
    } catch (erro) {
      console.warn("Não foi possível guardar os rituais sorteados.", erro);
    }
    sorteados.forEach((indice, posicao) => {
      const numero = String(indice + 1).padStart(2, "0");
      elemento.style.setProperty(`--ritual-ficha-${posicao + 1}`, `url("../rpg/imagens/rituais/otimizados/ritual-${numero}.webp")`);
    });
  }

  return { sortear, sortearFundo, sortearRituais };
})();

if (typeof module !== "undefined" && module.exports) module.exports = simbolosPopups;
