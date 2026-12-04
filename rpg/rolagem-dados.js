(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const painel = document.querySelector(".painel-rolagem");
  const areaDados = document.querySelector(".area-animacao-dados");
  const resultado = document.querySelector(".resultado-rolagem");
  const statusSelecao = document.querySelector("#status-selecao-dados");
  const acoesSelecao = document.querySelector(".acoes-selecao-dados");
  const contagemSelecao = document.querySelector(".contagem-selecao-dados");
  const botaoJogar = document.querySelector(".jogar-selecionados");
  const botaoAnimacao = document.querySelector(".alternar-animacao-dados");
  const statusAnimacao = document.querySelector(".status-animacao-dados");
  const chaveAnimacao = "ficha-rpg-animacao-dados";
  const selecionados = new Set();
  const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let animacaoAtivada = !movimentoReduzido;
  let erroPreferencia = "";
  let cenasAtuais = [];
  let modoToque = false;
  let toque = null;
  let cliqueSuprimido = null;
  let cancelarAnimacao = null;

  try {
    const preferencia = localStorage.getItem(chaveAnimacao);
    if (preferencia === "ativada" || preferencia === "desativada") {
      animacaoAtivada = preferencia === "ativada";
    } else if (preferencia !== null) {
      erroPreferencia = "A preferência de animação salva é inválida. Escolha novamente.";
    }
  } catch (erro) {
    erroPreferencia = `Não foi possível carregar a preferência de animação: ${erro.message}`;
  }

  function atualizarControleAnimacao() {
    botaoAnimacao.textContent = animacaoAtivada ? "Desativar animação" : "Ativar animação";
    botaoAnimacao.setAttribute("aria-pressed", String(animacaoAtivada));
    statusAnimacao.textContent = erroPreferencia || (animacaoAtivada
      ? ""
      : movimentoReduzido
        ? "A animação está desativada. Seu navegador prefere movimento reduzido."
        : "A animação está desativada.");
    statusAnimacao.hidden = !statusAnimacao.textContent;
  }

  atualizarControleAnimacao();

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
    document.body.classList.remove("selecionando-dados");
    document.body.style.removeProperty("--espaco-selecao-dados");
  }

  function atualizarEspacoSelecao() {
    if (acoesSelecao.hidden) return;
    const retangulo = acoesSelecao.getBoundingClientRect();
    const espaco = retangulo.height + window.innerHeight - retangulo.bottom + 12;
    document.body.style.setProperty("--espaco-selecao-dados", `${Math.ceil(espaco)}px`);
    document.body.classList.add("selecionando-dados");
  }

  window.addEventListener("resize", atualizarEspacoSelecao);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(atualizarEspacoSelecao);
  }

  function pararAnimacao() {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
  }

  function mostrarResultado(conteudo) {
    pararAnimacao();
    cenasAtuais = [];
    painel.hidden = false;
    resultado.replaceChildren(conteudo);
    painel.scrollTop = 0;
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
    const cenas = [];
    let total = 0;

    dados.forEach((dado) => {
      const valor = Math.floor(Math.random() * dado.lados) + 1;
      total += valor;
      const item = document.createElement("li");
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 120;
      canvas.setAttribute("aria-hidden", "true");
      const texto = document.createElement("span");
      texto.textContent = `${dado.nome} (${dado.lados === 2 ? "moeda" : `d${dado.lados}`}): ${valor}`;
      item.append(canvas, texto);
      lista.append(item);
      cenas.push({ canvas, lados: dado.lados, valor });
    });

    conteudo.append(lista);
    if (dados.length > 1) {
      const soma = document.createElement("strong");
      soma.textContent = `Total: ${total}`;
      conteudo.append(soma);
    }
    mostrarResultado(conteudo);
    cenasAtuais = cenas;
    cancelarAnimacao = window.animarDados3D(cenasAtuais, animacaoAtivada, { ficha, painel, area: areaDados });
    return true;
  }

  botaoAnimacao.addEventListener("click", () => {
    animacaoAtivada = !animacaoAtivada;
    erroPreferencia = "";
    try {
      localStorage.setItem(chaveAnimacao, animacaoAtivada ? "ativada" : "desativada");
    } catch (erro) {
      erroPreferencia = `Não foi possível salvar a preferência de animação: ${erro.message}`;
    }
    atualizarControleAnimacao();
    if (cenasAtuais.length) {
      pararAnimacao();
      cancelarAnimacao = window.animarDados3D(cenasAtuais, animacaoAtivada, { ficha, painel, area: areaDados });
    }
  });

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
    atualizarEspacoSelecao();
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
      pararAnimacao();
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
    pararAnimacao();
    painel.hidden = true;
  });
})();
