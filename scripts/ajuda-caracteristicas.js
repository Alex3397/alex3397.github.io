(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const descricoes = {
    acrobacia: "Equilíbrio, saltos precisos e manobras para evitar obstáculos.",
    animais: "Acalmar, conduzir ou interpretar o comportamento de animais.",
    aptidao: "Resolver tarefas práticas e operar mecanismos desconhecidos.",
    atletismo: "Correr, escalar, saltar distâncias ou realizar esforço físico.",
    bruxaria: "Compreender e conduzir práticas mágicas e efeitos sobrenaturais.",
    carisma: "Persuadir, inspirar ou negociar por meio da presença e da fala.",
    crime: "Abrir fechaduras, desarmar dispositivos ou executar truques ilícitos.",
    disciplina: "Manter a concentração e resistir a pressão mental ou sobrenatural.",
    enganacao: "Mentir, disfarçar intenções ou sustentar uma identidade falsa.",
    furtividade: "Mover-se sem ser percebido ou encontrar locais para se ocultar.",
    inspecionar: "Investigar pistas, examinar objetos e identificar detalhes relevantes.",
    intimidar: "Coagir ou obter uma reação por ameaça ou presença imponente.",
    intuicao: "Perceber intenções, emoções ou inconsistências no comportamento alheio.",
    luta: "Atacar e se defender em confrontos corpo a corpo.",
    medicina: "Prestar primeiros socorros, avaliar ferimentos ou tratar doenças.",
    metalurgia: "Forjar, reparar ou avaliar objetos e estruturas de metal.",
    percepcao: "Notar sons, movimentos e outros sinais do ambiente.",
    pontaria: "Acertar alvos com armas ou objetos lançados a distância.",
    sobrevivencia: "Orientar-se, rastrear, encontrar abrigo e lidar com ambientes hostis.",
    vigor: "Suportar esforço prolongado, doenças, venenos e adversidades físicas.",
    fisico: "Expressa força e capacidade corporal em tarefas que exigem esforço.",
    mente: "Expressa raciocínio e concentração em tarefas intelectuais ou mágicas.",
    emocao: "Expressa sensibilidade e controle emocional em situações sociais ou de tensão."
  };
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
