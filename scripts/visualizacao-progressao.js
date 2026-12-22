(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const dialogo = document.createElement("dialog");
  dialogo.className = "menu-ficha-dialog dialogo-habilidade";
  dialogo.setAttribute("aria-label", "Progressão de classe");
  const conteudo = document.createElement("div");
  conteudo.className = "menu-ficha-dialog-conteudo";
  const fechar = document.createElement("button");
  fechar.type = "button";
  fechar.className = "menu-ficha-dialog-fechar";
  fechar.setAttribute("aria-label", "Fechar progressão");
  fechar.textContent = "×";
  const titulo = document.createElement("h2");
  titulo.tabIndex = 0;
  titulo.title = "Mantenha pressionado para mostrar ou ocultar todos os marcos";
  const lista = document.createElement("div");
  lista.className = "conteudo-habilidade";
  conteudo.append(fechar, titulo, lista);
  dialogo.append(conteudo);
  document.body.append(dialogo);
  let nome = "";
  let completa = false;
  let temporizador;
  let pressao;

  function cancelar() {
    clearTimeout(temporizador);
    pressao = null;
  }

  const descreverMarco = (modificadores) => progressaoClasses.descrever(modificadores);

  function exibir() {
    lista.replaceChildren();
    const nivelCampo = ficha.querySelector('[name="nivel"]');
    if (!completa && document.body.classList.contains("ficha-npc-valores-ocultos")
      && !nivelCampo.classList.contains("valor-npc-revelado")) {
      const aviso = document.createElement("p");
      aviso.textContent = "Revele o nível do NPC para consultar os marcos alcançados.";
      lista.append(aviso);
      return;
    }
    if (document.body.classList.contains("ficha-npc-valores-ocultos")
      && [...ficha.querySelectorAll('.metadado-classe output, .metadado-subclasse output')]
        .some((campo) => !campo.classList.contains("valor-npc-revelado"))) {
      const aviso = document.createElement("p");
      aviso.textContent = "Revele a classe e a subclasse do NPC para consultar seus arquétipos.";
      lista.append(aviso);
      return;
    }
    const habilidades = progressaoClasses.obter(nome, ficha.querySelector('[name="classe"]').value,
      ficha.querySelector('[name="subclasse"]').value);
    if (!habilidades) {
      const aviso = document.createElement("p");
      aviso.textContent = "Ainda não há progressão cadastrada para esta classe ou subclasse.";
      lista.append(aviso);
      return;
    }
    if (!progressaoFicha.nivelValido(nivelCampo.value)) {
      const aviso = document.createElement("p");
      aviso.textContent = "Informe um nível válido para consultar a progressão.";
      lista.append(aviso);
      return;
    }
    const nivel = Number(nivelCampo.value);
    habilidades.forEach((habilidade) => {
      const grupo = document.createElement("details");
      grupo.className = "grupo-progressao-habilidade";
      grupo.open = true;
      const cabecalho = document.createElement("summary");
      cabecalho.textContent = habilidade.nome;
      if (typeof progressaoClasses.habilidade === "function") {
        const cartao = [...ficha.querySelectorAll(".poder")].find((item) =>
          item.querySelector?.(".nome-habilidade input, .nome-habilidade output")?.value.trim().toLocaleLowerCase("pt-BR")
          === habilidade.nome.trim().toLocaleLowerCase("pt-BR"));
        const salvo = cartao && typeof interfaceHabilidades !== "undefined" ? interfaceHabilidades.coletar(cartao) : null;
        const custo = salvo && /^\s*(\d+)/.exec(String(salvo.custo));
        const passiva = salvo && /^\s*passiv[ao]\s*$/i.test(String(salvo.custo));
        const detalhes = salvo ? { ...salvo.detalhes, ...(custo ? { custo: Number(custo[1]) } : passiva ? { custo: 0 } : {}) } : undefined;
        const efetiva = progressaoClasses.habilidade(habilidade.nome, ficha.querySelector('[name="classe"]').value,
          ficha.querySelector('[name="subclasse"]').value, nivel, detalhes);
        if (efetiva) cabecalho.textContent += ` · ${efetiva.custo} PD`;
      }
      cabecalho.className = "detalhe-habilidade detalhe-habilidade-amplo";
      grupo.append(cabecalho);
      const visiveis = habilidade.marcos.filter(([, modificadores]) => descreverMarco(modificadores).length).filter(([marco]) => completa || nivel >= marco);
      if (!visiveis.length) {
        const aviso = document.createElement("p");
        aviso.textContent = "Nenhum marco alcançado.";
        grupo.append(aviso);
      }
      visiveis.forEach(([marco, modificadores]) => {
        const linha = document.createElement("p");
        linha.className = "detalhe-habilidade detalhe-habilidade-amplo";
        const rotulo = document.createElement("strong");
        rotulo.textContent = `Nível ${marco}${marco === 100 ? "+" : ""}:`;
        const texto = document.createElement("span");
        texto.className = "progressao-marco-bonus";
        descreverMarco(modificadores).forEach((bonus) => {
          const chip = document.createElement("span");
          chip.className = "progressao-chip";
          chip.textContent = bonus;
          texto.append(chip);
        });
        linha.append(rotulo, texto);
        grupo.append(linha);
      });
      lista.append(grupo);
    });
  }

  function abrir(campo) {
    if (document.body.classList.contains("ficha-npc-valores-ocultos")
      && !campo.classList.contains("valor-npc-revelado")) return;
    nome = campo.value;
    completa = false;
    titulo.textContent = `Progressão: ${nome || "não informada"}`;
    exibir();
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
  }

  function iniciarPressao(evento, acao) {
    if (!evento.isPrimary || evento.button !== 0) return;
    cancelar();
    pressao = { id: evento.pointerId, x: evento.clientX, y: evento.clientY };
    temporizador = setTimeout(() => { if (pressao) acao(); }, 1000);
  }

  ficha.querySelectorAll(".metadado-classe output, .metadado-subclasse output").forEach((campo) => {
    campo.tabIndex = 0;
    campo.setAttribute("role", "button");
    campo.title = "Mantenha pressionado por um segundo para ver a progressão";
    campo.addEventListener("pointerdown", (evento) => iniciarPressao(evento, () => abrir(campo)));
    campo.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); abrir(campo); }
    });
    campo.addEventListener("contextmenu", (evento) => evento.preventDefault());
  });
  titulo.addEventListener("pointerdown", (evento) => iniciarPressao(evento, () => { completa = !completa; exibir(); }));
  titulo.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); completa = !completa; exibir(); }
  });
  titulo.addEventListener("contextmenu", (evento) => evento.preventDefault());
  window.addEventListener("pointermove", (evento) => {
    if (pressao && evento.pointerId === pressao.id && Math.hypot(evento.clientX - pressao.x, evento.clientY - pressao.y) > 10) cancelar();
  });
  window.addEventListener("pointerup", cancelar);
  window.addEventListener("pointercancel", cancelar);
  window.addEventListener("blur", cancelar);
  fechar.addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", (evento) => { if (evento.target === dialogo) dialogo.close(); });
})();
