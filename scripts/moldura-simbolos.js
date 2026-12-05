(() => {
  const moldura = document.querySelector(".ficha-moldura");
  const letras = "abcdefghijklmnopqrstuvwxyz";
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
      ritual.src = `../rpg/rituais/otimizados/ritual-0${indice + 1}.webp`;
      ritual.alt = "";
      ritual.setAttribute("aria-hidden", "true");
      return ritual;
    });
  moldura.append(...faixas, ...cantos);

  function preencher(faixa, quantidade) {
    if (faixa.children.length === quantidade) return;
    const simbolos = Array.from({ length: quantidade }, (_, indice) => {
      const simbolo = document.createElement("img");
      simbolo.src = `../rpg/rituais/alfabeto/simbolo-${letras[indice % letras.length]}.svg`;
      simbolo.alt = "";
      return simbolo;
    });
    faixa.style.setProperty("--quantidade-simbolos", quantidade);
    faixa.replaceChildren(...simbolos);
  }

  function atualizar() {
    const horizontal = faixas[0].clientWidth;
    const vertical = faixas[1].clientHeight;
    const menor = Math.min(horizontal, vertical);
    const quantidadeHorizontal = menor > 0 ? Math.max(letras.length, Math.round(letras.length * horizontal / menor)) : letras.length;
    const quantidadeVertical = menor > 0 ? Math.max(letras.length, Math.round(letras.length * vertical / menor)) : letras.length;
    faixas.forEach((faixa, indice) => preencher(faixa, indice % 2 === 0 ? quantidadeHorizontal : quantidadeVertical));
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
