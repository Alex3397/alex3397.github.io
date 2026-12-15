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
  titulo.title = "Toque para mostrar ou ocultar todos os marcos; mantenha pressionado ou use o botão ao lado para editar a progressão";
  const lista = document.createElement("div");
  lista.className = "conteudo-habilidade";
  const cabecalho = document.createElement("div");
  cabecalho.className = "cabecalho-progressao";
  const alternar = document.createElement("button");
  alternar.type = "button";
  alternar.className = "alternar-progressao";
  cabecalho.append(titulo, alternar);
  conteudo.append(fechar, cabecalho, lista);
  dialogo.append(conteudo);
  document.body.append(dialogo);
  let nome = "";
  let completa = false;
  let temporizador;
  let pressao;
  let longo = false;
  let editando = false;
  const iconeOlho = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const iconeCaneta = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

  // O ícone mostra o modo para o qual o botão leva: caneta na visualização, olho na edição.
  function atualizarModo() {
    alternar.innerHTML = editando ? iconeOlho : iconeCaneta;
    const rotulo = editando ? "Visualizar progressão" : "Editar progressão";
    alternar.setAttribute("aria-label", rotulo);
    alternar.title = rotulo;
  }
  const marcosEditaveis = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  function cancelar() {
    clearTimeout(temporizador);
    pressao = null;
  }

  function exibir() {
    editando = false;
    atualizarModo();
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
      const cabecalho = document.createElement("h3");
      cabecalho.textContent = habilidade.nome;
      cabecalho.className = "detalhe-habilidade detalhe-habilidade-amplo";
      lista.append(cabecalho);
      const visiveis = habilidade.marcos.filter(([marco]) => completa || nivel >= marco);
      if (!visiveis.length) {
        const aviso = document.createElement("p");
        aviso.textContent = "Nenhum marco alcançado.";
        lista.append(aviso);
      }
      visiveis.forEach(([marco, descricao]) => {
        const linha = document.createElement("p");
        linha.className = "detalhe-habilidade detalhe-habilidade-amplo";
        const rotulo = document.createElement("strong");
        rotulo.textContent = `Nível ${marco}${marco === 100 ? "+" : ""}:`;
        const texto = document.createElement("span");
        texto.textContent = descricao;
        linha.append(rotulo, texto);
        lista.append(linha);
      });
    });
  }

  function criar(tag, texto, classe) {
    const elemento = document.createElement(tag);
    if (texto) elemento.textContent = texto;
    if (classe) elemento.className = classe;
    return elemento;
  }

  async function salvarEPublicar() {
    const publicado = nome;
    exibir();
    const aviso = document.createElement("p");
    aviso.textContent = "Publicando no GitHub...";
    lista.prepend(aviso);
    try {
      await progressaoClasses.publicar(publicado, localStorage.getItem("fichas-github-token-sessao"));
      aviso.textContent = "Publicado no GitHub.";
    } catch (erro) {
      aviso.textContent = `Salvo apenas neste dispositivo. ${erro.message}`;
    }
  }

  function editar() {
    editando = true;
    atualizarModo();
    const atual = progressaoClasses.personalizacao(nome) || {};
    lista.replaceChildren();
    const formulario = criar("form", "", "editor-progressao");
    const rotuloArquetipo = criar("label", "Arquétipo", "editor-progressao-rotulo");
    const seletor = criar("select");
    [["", "Padrão"], ...progressaoClasses.arquetiposDisponiveis().map((tipo) => [tipo, tipo[0].toUpperCase() + tipo.slice(1)])]
      .forEach(([valor, texto]) => {
        const opcao = criar("option", texto);
        opcao.value = valor;
        seletor.append(opcao);
      });
    seletor.value = atual.arquetipo || progressaoClasses.arquetipo(nome) || "";
    rotuloArquetipo.append(seletor);
    const blocos = criar("div");

    function adicionar(habilidade = { nome: "", marcos: {} }) {
      const bloco = criar("fieldset", "", "editor-progressao-habilidade");
      const campoNome = criar("input", "", "editor-progressao-nome");
      campoNome.type = "text";
      campoNome.placeholder = "Nome da habilidade";
      campoNome.value = habilidade.nome;
      const remover = criar("button", "Remover habilidade", "menu-ficha-dialog-cancelar editor-progressao-remover");
      remover.type = "button";
      remover.addEventListener("click", () => bloco.remove());
      bloco.append(campoNome);
      marcosEditaveis.forEach((marco) => {
        const rotulo = criar("label", `Nível ${marco}${marco === 100 ? "+" : ""}`, "editor-progressao-rotulo");
        const texto = criar("textarea");
        texto.rows = 2;
        texto.dataset.marco = String(marco);
        texto.value = (habilidade.marcos || {})[marco] || "";
        rotulo.append(texto);
        bloco.append(rotulo);
      });
      bloco.append(remover);
      blocos.append(bloco);
    }

    (atual.habilidades || []).forEach(adicionar);
    if (!(atual.habilidades || []).length) adicionar();
    const novo = criar("button", "Adicionar habilidade", "menu-ficha-dialog-cancelar editor-progressao-adicionar");
    novo.type = "button";
    novo.addEventListener("click", () => adicionar());
    const salvar = criar("button", "Salvar", "menu-ficha-dialog-confirmar");
    salvar.type = "submit";
    const restaurar = criar("button", "Restaurar padrão", "menu-ficha-dialog-cancelar");
    restaurar.type = "button";
    restaurar.addEventListener("click", () => { progressaoClasses.personalizar(nome, null); salvarEPublicar(); });
    const cancelar = criar("button", "Cancelar", "menu-ficha-dialog-cancelar");
    const acoes = criar("div", "", "editor-progressao-acoes");
    acoes.append(restaurar, cancelar, salvar);
    cancelar.type = "button";
    cancelar.addEventListener("click", exibir);
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const habilidades = [...blocos.querySelectorAll("fieldset")].map((bloco) => {
        const marcos = {};
        bloco.querySelectorAll("textarea").forEach((texto) => {
          if (texto.value.trim()) marcos[texto.dataset.marco] = texto.value.trim();
        });
        return { nome: bloco.querySelector("input").value.trim(), marcos };
      }).filter((habilidade) => habilidade.nome);
      progressaoClasses.personalizar(nome, { arquetipo: seletor.value, habilidades });
      salvarEPublicar();
    });
    const sincronizar = criar("button", "Sincronizar com o GitHub", "menu-ficha-dialog-cancelar editor-progressao-sincronizar");
    sincronizar.type = "button";
    const estado = criar("p", "", "menu-ficha-dialog-status");
    estado.setAttribute("role", "status");
    sincronizar.addEventListener("click", async () => {
      sincronizar.disabled = true;
      estado.textContent = "Sincronizando...";
      try {
        const { publicadas } = await progressaoClasses.sincronizar(localStorage.getItem("fichas-github-token-sessao"));
        editar();
        const aviso = lista.querySelector(".menu-ficha-dialog-status");
        aviso.textContent = publicadas ? "Sincronizado: alterações locais publicadas e dados do GitHub atualizados." : "Sincronizado: dados do GitHub atualizados.";
      } catch (erro) {
        estado.textContent = erro.message;
        sincronizar.disabled = false;
      }
    });
    formulario.append(rotuloArquetipo, blocos, novo, acoes, sincronizar, estado);
    lista.append(formulario);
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
  titulo.addEventListener("pointerdown", (evento) => {
    longo = false;
    iniciarPressao(evento, () => { longo = true; editar(); });
  });
  titulo.addEventListener("click", () => {
    if (longo) { longo = false; return; }
    completa = !completa;
    exibir();
  });
  titulo.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter" || evento.key === " ") {
      evento.preventDefault();
      if (evento.shiftKey) editar();
      else { completa = !completa; exibir(); }
    }
  });
  alternar.addEventListener("click", () => (editando ? exibir() : editar()));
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
