(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const descricoes = descricoesCaracteristicas;
  let aberto;

  function fechar() {
    if (!aberto) return;
    aberto.caixa.hidden = true;
    aberto.rotulo.setAttribute("aria-expanded", "false");
    aberto = null;
  }

  ficha.querySelectorAll(".pericia, .atributo").forEach((grupo) => {
    const dado = grupo.querySelector(".dado-valor");
    const rotulo = grupo.querySelector(".nome-pericia, .texto-atributo");
    const descricao = descricoes[dado.name];
    if (!descricao) return;
    rotulo.removeAttribute("aria-hidden");
    rotulo.setAttribute("role", "button");
    rotulo.setAttribute("aria-label", `Descrição de ${dado.dataset.nome}`);
    rotulo.setAttribute("aria-expanded", "false");
    rotulo.tabIndex = 0;
    const caixa = document.createElement("div");
    caixa.className = "ajuda-caracteristica";
    caixa.hidden = true;
    caixa.setAttribute("role", "button");
    caixa.setAttribute("aria-label", `Fechar descrição de ${dado.dataset.nome}`);
    caixa.tabIndex = 0;
    caixa.textContent = `${descricao} Para um teste, selecione o dado correspondente; combine-o com outros dados quando a situação justificar.`;
    document.body.append(caixa);
    function alternar() {
      const mostrar = caixa.hidden;
      fechar();
      if (mostrar) {
        caixa.hidden = false;
        const ancora = rotulo.getBoundingClientRect();
        const largura = caixa.offsetWidth;
        const altura = caixa.offsetHeight;
        caixa.style.left = `${Math.max(4, Math.min(ancora.left, window.innerWidth - largura - 4))}px`;
        caixa.style.top = `${Math.max(4, Math.min(ancora.bottom + 4, window.innerHeight - altura - 4))}px`;
        rotulo.setAttribute("aria-expanded", "true");
        aberto = { caixa, rotulo };
      }
    }
    caixa.addEventListener("click", fechar);
    caixa.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        fechar();
        rotulo.focus();
      }
    });
    rotulo.addEventListener("click", alternar);
    rotulo.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        alternar();
      }
    });
  });
  document.addEventListener("click", (evento) => {
    if (aberto && !aberto.caixa.contains(evento.target) && !aberto.rotulo.contains(evento.target)) fechar();
  });
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && aberto) {
      const rotulo = aberto.rotulo;
      fechar();
      rotulo.focus();
    }
  });
  window.addEventListener("resize", fechar);
  document.addEventListener("scroll", fechar, true);
})();
