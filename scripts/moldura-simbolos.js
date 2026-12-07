(() => {
  const moldura = document.querySelector(".ficha-moldura");
  const faixas = [
    ["horizontal", "superior"],
    ["vertical", "direita"],
    ["horizontal", "inferior"],
    ["vertical", "esquerda"]
  ].map(([orientacao, lado]) => {
    const faixa = document.createElement("div");
    faixa.className = `faixa-simbolos faixa-simbolos-${orientacao} faixa-simbolos-${lado}`;
    faixa.setAttribute("aria-hidden", "true");
    return faixa;
  });
  const cantos = ["superior-esquerdo", "superior-direito", "inferior-direito", "inferior-esquerdo"]
    .map((canto, indice) => {
      const ritual = document.createElement("img");
      ritual.className = `ritual-canto ritual-canto-${canto}`;
      ritual.src = `../rpg/imagens/rituais/otimizados/ritual-0${indice + 1}.webp`;
      ritual.alt = "";
      ritual.setAttribute("aria-hidden", "true");
      return ritual;
    });
  moldura.append(...faixas, ...cantos);

  let tamanhoAnterior;
  function atualizar() {
    const horizontal = faixas[0].clientWidth;
    const vertical = faixas[1].clientHeight;
    if (!horizontal || !vertical) return;
    const tamanho = Math.min(horizontal / 26, vertical / 26, 20);
    if (tamanho === tamanhoAnterior) return;
    tamanhoAnterior = tamanho;
    moldura.style.setProperty("--tamanho-sigilo", `${tamanho}px`);
  }

  atualizar();
  moldura.classList.add("simbolos-completos");
  if (typeof ResizeObserver !== "undefined") {
    const observador = new ResizeObserver(atualizar);
    observador.observe(moldura);
  } else {
    window.addEventListener("resize", atualizar);
  }
})();
