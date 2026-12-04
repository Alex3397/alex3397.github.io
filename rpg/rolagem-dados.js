(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const painel = document.querySelector(".painel-rolagem");
  const resultado = document.querySelector(".resultado-rolagem");
  const statusSelecao = document.querySelector("#status-selecao-dados");
  const acoesSelecao = document.querySelector(".acoes-selecao-dados");
  const contagemSelecao = document.querySelector(".contagem-selecao-dados");
  const botaoJogar = document.querySelector(".jogar-selecionados");
  const selecionados = new Set();
  let modoToque = false;
  let toque = null;
  let cliqueSuprimido = null;

  ficha.querySelectorAll(".dado-valor").forEach((botao) => {
    botao.setAttribute("aria-describedby", "instrucoes-rolagem");
    botao.title = "Clique para jogar. Ctrl+clique seleciona dados para jogar juntos.";
  });

  function limparSelecao() {
    selecionados.forEach((botao) => {
      botao.closest(".dado-pericia").classList.remove("dado-selecionado");
      botao.removeAttribute("aria-pressed");
    });
    selecionados.clear();
    modoToque = false;
    acoesSelecao.hidden = true;
  }

  function mostrarResultado(conteudo) {
    painel.hidden = false;
    resultado.replaceChildren(conteudo);
  }

  function jogar(botoes) {
    const dados = botoes.map((botao) => {
      const lados = Number(botao.value);
      return {
        nome: botao.dataset.nome,
        lados,
        valido: botao.value !== "" && Number.isInteger(lados) && lados >= 2 && lados <= 20 && lados % 2 === 0
      };
    });

    const invalido = dados.find((dado) => !dado.valido);
    if (invalido) {
      const mensagem = document.createElement("p");
      mensagem.textContent = `${invalido.nome}: o valor do dado deve ser par entre 2 e 20.`;
      mostrarResultado(mensagem);
      return false;
    }

    const conteudo = document.createDocumentFragment();
    const lista = document.createElement("ul");
    let total = 0;

    dados.forEach((dado) => {
      const valor = Math.floor(Math.random() * dado.lados) + 1;
      total += valor;
      const item = document.createElement("li");
      item.textContent = `${dado.nome} (${dado.lados === 2 ? "moeda" : `d${dado.lados}`}): ${valor}`;
      lista.append(item);
    });

    conteudo.append(lista);
    if (dados.length > 1) {
      const soma = document.createElement("strong");
      soma.textContent = `Total: ${total}`;
      conteudo.append(soma);
    }
    mostrarResultado(conteudo);
    return true;
  }

  function selecionar(botao) {
    const dado = botao.closest(".dado-pericia");
    if (selecionados.has(botao)) {
      selecionados.delete(botao);
      dado.classList.remove("dado-selecionado");
      botao.removeAttribute("aria-pressed");
    } else {
      selecionados.add(botao);
      dado.classList.add("dado-selecionado");
      botao.setAttribute("aria-pressed", "true");
    }
    const contagem = `${selecionados.size} dado(s) selecionado(s)`;
    contagemSelecao.textContent = contagem;
    botaoJogar.disabled = !selecionados.size;
    statusSelecao.textContent = modoToque
      ? `${contagem}. Toque em Jogar selecionados para jogar.`
      : `${contagem}. Solte Ctrl para jogar.`;
  }

  function jogarSelecao() {
    if (!selecionados.size) return;
    const dados = [...selecionados];
    limparSelecao();
    statusSelecao.textContent = jogar(dados)
      ? "Dados selecionados jogados."
      : "Não foi possível jogar os dados selecionados.";
  }

  function cancelarToque() {
    if (!toque) return;
    clearTimeout(toque.temporizador);
    toque = null;
  }

  ficha.addEventListener("pointerdown", (evento) => {
    cliqueSuprimido = null;
    if (modoToque || (evento.pointerType !== "touch" && evento.pointerType !== "pen")) return;
    if (!(evento.target instanceof Element)) return;
    const botao = evento.target.closest(".dado-valor");
    if (!botao) return;

    cancelarToque();
    const inicio = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, botao };
    inicio.temporizador = setTimeout(() => {
      if (toque !== inicio) return;
      limparSelecao();
      modoToque = true;
      painel.hidden = true;
      acoesSelecao.hidden = false;
      selecionar(botao);
      cliqueSuprimido = botao;
    }, 550);
    toque = inicio;
  });

  ficha.addEventListener("pointermove", (evento) => {
    if (!toque || evento.pointerId !== toque.id) return;
    if (Math.hypot(evento.clientX - toque.x, evento.clientY - toque.y) > 10) cancelarToque();
  });
  ficha.addEventListener("pointerup", (evento) => {
    if (toque && evento.pointerId === toque.id) cancelarToque();
  });
  ficha.addEventListener("pointercancel", (evento) => {
    if (toque && evento.pointerId === toque.id) cancelarToque();
  });
  ficha.addEventListener("contextmenu", (evento) => {
    if (toque && evento.target instanceof Element && evento.target.closest(".dado-valor") === toque.botao) {
      evento.preventDefault();
    }
  });

  ficha.addEventListener("click", (evento) => {
    if (!(evento.target instanceof Element)) return;
    const botao = evento.target.closest(".dado-valor");
    if (!botao) return;
    if (cliqueSuprimido === botao && evento.detail !== 0) {
      cliqueSuprimido = null;
      return;
    }

    if (modoToque || evento.ctrlKey) {
      selecionar(botao);
    } else {
      limparSelecao();
      jogar([botao]);
    }
  });

  ficha.addEventListener("keydown", (evento) => {
    if (!evento.ctrlKey || evento.repeat || (evento.key !== "Enter" && evento.key !== " ")) return;
    if (!(evento.target instanceof Element)) return;
    const botao = evento.target.closest(".dado-valor");
    if (!botao) return;
    evento.preventDefault();
    selecionar(botao);
  });

  window.addEventListener("keyup", (evento) => {
    if (evento.key === "Control" && !modoToque) jogarSelecao();
  });

  window.addEventListener("blur", () => {
    cancelarToque();
    if (!selecionados.size || modoToque) return;
    limparSelecao();
    statusSelecao.textContent = "Seleção de dados cancelada porque a janela perdeu o foco.";
  });

  botaoJogar.addEventListener("click", jogarSelecao);
  document.querySelector(".cancelar-selecao-dados").addEventListener("click", () => {
    limparSelecao();
    statusSelecao.textContent = "Seleção de dados cancelada.";
  });
  document.querySelector(".fechar-rolagem").addEventListener("click", () => {
    painel.hidden = true;
  });
})();
