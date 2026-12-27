(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const dialogo = document.createElement("dialog");
  dialogo.className = "menu-ficha-dialog dialogo-habilidade dialogo-progressao";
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
  titulo.title = "Mantenha pressionado para mostrar todos os marcos e o botão de edição";
  const lista = document.createElement("div");
  lista.className = "conteudo-habilidade";
  const editar = document.createElement("button");
  editar.type = "button";
  editar.className = "editar-progressao";
  editar.setAttribute("aria-label", "Editar progressão");
  editar.textContent = "Editar";
  editar.hidden = true;
  conteudo.append(fechar, titulo, lista, editar);
  dialogo.append(conteudo);
  document.body.append(dialogo);
  let nome = "";
  let completa = false;
  let editando = false;
  let temporizador;
  let pressao;

  function cancelar() {
    clearTimeout(temporizador);
    pressao = null;
  }

  const descreverMarco = (modificadores) => progressaoClasses.descrever(modificadores);

  function editarProgressao() {
    const configuracao = progressaoClasses.configuracao(nome);
    if (!configuracao) {
      lista.textContent = "Informe a classe ou subclasse para editar sua progressão.";
      return;
    }
    editando = true;
    editar.disabled = true;
    lista.replaceChildren();
    const form = document.createElement("form");
    form.className = "formulario-progressao";
    const aviso = document.createElement("p");
    aviso.className = "aviso-progressao";
    aviso.textContent = "Salve neste navegador e use “Salvar no repositório” para gravar a progressão nos arquivos do GitHub. Os modificadores do arquétipo são somados aos da habilidade. Dano, cura, armadura, bônus e resistência só mudam quando seus campos estiverem configurados.";
    const label = document.createElement("label");
    label.className = "arquetipo-progressao";
    label.textContent = "Arquétipo ";
    const arquetipo = document.createElement("select");
    for (const [valor, texto] of [["marcial", "Marcial"], ["mistico", "Místico"], ["suporte", "Suporte"]]) {
      const opcao = document.createElement("option");
      opcao.value = valor;
      opcao.textContent = texto;
      arquetipo.append(opcao);
    }
    arquetipo.value = configuracao.arquetipo || "marcial";
    label.append(arquetipo);
    const labelAliases = document.createElement("label");
    labelAliases.className = "aliases-progressao";
    labelAliases.textContent = "Aliases (separados por vírgula) ";
    const aliases = document.createElement("input");
    aliases.type = "text";
    aliases.value = configuracao.aliases.join(", ");
    aliases.placeholder = "Ex.: guerreira";
    labelAliases.append(aliases);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.className = "status-progressao";
    const linhas = [];
    const secoes = [];
    const cadastro = document.createElement("div");
    cadastro.className = "cadastro-habilidade-progressao";
    const novoNome = document.createElement("input");
    novoNome.type = "text";
    novoNome.setAttribute("aria-label", "Nome da nova habilidade");
    novoNome.placeholder = "Nome da nova habilidade";
    const incluirHabilidade = document.createElement("button");
    incluirHabilidade.type = "button";
    incluirHabilidade.className = "adicionar-habilidade-progressao";
    incluirHabilidade.textContent = "Cadastrar habilidade";
    cadastro.append(novoNome, incluirHabilidade);
    form.append(aviso, label, labelAliases);
    const rotulos = {
      custo: "PD de custo", bonusDano: "Bônus de dano", bonusCura: "Bônus de cura", bonusArmadura: "Armadura",
      quantidadeDadosDano: "Dados de dano", quantidadeDadosCura: "Dados de cura", passosTipoDados: "Passos do dado de dano",
      passosTipoDadosCura: "Passos do dado de cura", bonusPericia: "Bônus de perícia", bonusAtributo: "Bônus de atributo",
      dificuldade: "Dificuldade de resistência"
    };
    function criarSecao(habilidade) {
      const registroHabilidade = { habilidade };
      const secao = document.createElement("fieldset");
      const legenda = document.createElement("legend");
      legenda.textContent = habilidade.nome;
      secao.append(legenda);
      registroHabilidade.secao = secao;
      secoes.push(registroHabilidade);
      function adicionar(nivel = "", campo = "bonusDano", valor = 0) {
        const linha = document.createElement("div");
        linha.className = "linha-progressao";
        const nivelInput = document.createElement("input");
        nivelInput.type = "number";
        nivelInput.min = "1";
        nivelInput.step = "1";
        nivelInput.required = true;
        nivelInput.value = String(nivel);
        nivelInput.setAttribute("aria-label", `Nível: ${habilidade.nome}`);
        nivelInput.title = "Nível do marco";
        const tipo = document.createElement("select");
        tipo.setAttribute("aria-label", `Modificador: ${habilidade.nome}`);
        for (const chave of progressaoClasses.camposEditaveis) {
          const opcao = document.createElement("option");
          opcao.value = chave;
          opcao.textContent = rotulos[chave];
          tipo.append(opcao);
        }
        tipo.value = campo;
        const numero = document.createElement("input");
        numero.type = "number";
        numero.min = "-1000";
        numero.max = "1000";
        numero.step = "1";
        numero.required = true;
        numero.value = String(valor);
        numero.setAttribute("aria-label", `Valor: ${habilidade.nome}`);
        numero.title = "Valor do modificador";
        const remover = document.createElement("button");
        remover.type = "button";
        remover.className = "remover-modificador-progressao";
        remover.textContent = "×";
        remover.setAttribute("aria-label", `Remover modificador: ${habilidade.nome}`);
        const registro = { habilidade: registroHabilidade, linha, nivelInput, tipo, numero };
        remover.addEventListener("click", () => { linhas.splice(linhas.indexOf(registro), 1); linha.remove(); });
        linha.append(nivelInput, tipo, numero, remover);
        secao.insertBefore(linha, incluir);
        linhas.push(registro);
      }
      const incluir = document.createElement("button");
      incluir.type = "button";
      incluir.className = "adicionar-modificador-progressao";
      incluir.textContent = "Adicionar modificador";
      incluir.addEventListener("click", () => adicionar());
      secao.append(incluir);
      for (const [nivel, modificadores] of Object.entries(habilidade.marcos)) {
        for (const [campo, valor] of Object.entries(modificadores)) adicionar(nivel, campo, valor);
      }
      if (secoes.length > configuracao.fixas) {
        const removerHabilidade = document.createElement("button");
        removerHabilidade.type = "button";
        removerHabilidade.className = "remover-habilidade-progressao";
        removerHabilidade.textContent = "Remover habilidade";
        removerHabilidade.addEventListener("click", () => {
          secoes.splice(secoes.indexOf(registroHabilidade), 1);
          for (let i = linhas.length - 1; i >= 0; i--) if (linhas[i].habilidade === registroHabilidade) linhas.splice(i, 1);
          secao.remove();
        });
        secao.append(removerHabilidade);
      }
      form.append(secao);
    }
    configuracao.habilidades.forEach(criarSecao);
    incluirHabilidade.addEventListener("click", () => {
      const novo = novoNome.value.trim();
      if (!novo) { status.textContent = "Informe o nome da habilidade."; return; }
      if (secoes.some(({ habilidade }) => habilidade.nome.trim().toLocaleLowerCase("pt-BR") === novo.toLocaleLowerCase("pt-BR"))) {
        status.textContent = "Essa habilidade já está cadastrada nesta progressão.";
        return;
      }
      status.textContent = "";
      novoNome.value = "";
      criarSecao({ nome: novo, marcos: {} });
      form.insertBefore(secoes.at(-1).secao, cadastro);
    });
    form.insertBefore(cadastro, null);
    const salvar = document.createElement("button");
    salvar.type = "submit";
    salvar.className = "salvar-progressao";
    salvar.textContent = "Salvar progressão";
    const cancelarEdicao = document.createElement("button");
    cancelarEdicao.type = "button";
    cancelarEdicao.className = "cancelar-progressao";
    cancelarEdicao.textContent = "Cancelar";
    cancelarEdicao.addEventListener("click", exibir);
    const publicar = document.createElement("button");
    publicar.type = "button";
    publicar.textContent = "Salvar no repositório";
    publicar.addEventListener("click", async () => {
      publicar.disabled = true;
      status.textContent = "Gravando nos arquivos do repositório...";
      try {
        const token = localStorage.getItem("fichas-github-token-sessao");
        await progressaoClasses.publicarEdicao(nome, token, (mensagem) => window.confirm(mensagem));
        status.textContent = "Progressão gravada no repositório.";
      } catch (erro) {
        status.textContent = erro.message;
      } finally {
        publicar.disabled = false;
      }
    });
    form.append(status, salvar, cancelarEdicao, publicar);
    form.addEventListener("submit", (evento) => {
      evento.preventDefault();
      try {
        const habilidades = secoes.map(({ habilidade }) => ({ nome: habilidade.nome, marcos: {} }));
        for (const { habilidade, nivelInput, tipo, numero } of linhas) {
          const indice = secoes.indexOf(habilidade);
          const nivel = nivelInput.value;
          if (!/^[1-9]\d*$/.test(nivel) || !Number.isSafeInteger(Number(nivel)) || numero.value.trim() === ""
            || !Number.isSafeInteger(Number(numero.value))) throw new Error("Informe níveis e modificadores inteiros válidos.");
          const marco = habilidades[indice].marcos[nivel] ||= {};
          if (Object.hasOwn(marco, tipo.value)) throw new Error("Não repita o mesmo modificador no mesmo nível e habilidade.");
          marco[tipo.value] = Number(numero.value);
        }
        progressaoClasses.salvarEdicao(nome, { arquetipo: arquetipo.value, aliases: aliases.value.split(",").map((a) => a.trim()).filter(Boolean), habilidades });
        exibir();
      } catch (erro) {
        status.textContent = erro.message;
      }
    });
    lista.append(form);
  }

  function exibir() {
    editando = false;
    editar.disabled = false;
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
    if (!habilidades.length) {
      const aviso = document.createElement("p");
      aviso.textContent = "Nenhuma habilidade cadastrada nesta progressão.";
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
        rotulo.textContent = `Nível ${marco}:`;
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
    editar.hidden = true;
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
  titulo.addEventListener("pointerdown", (evento) => { if (!editando) iniciarPressao(evento, () => { editar.hidden = false; completa = !completa; exibir(); }); });
  titulo.addEventListener("keydown", (evento) => {
    if (!editando && (evento.key === "Enter" || evento.key === " ")) { evento.preventDefault(); editar.hidden = false; completa = !completa; exibir(); }
  });
  titulo.addEventListener("contextmenu", (evento) => evento.preventDefault());
  window.addEventListener("pointermove", (evento) => {
    if (pressao && evento.pointerId === pressao.id && Math.hypot(evento.clientX - pressao.x, evento.clientY - pressao.y) > 10) cancelar();
  });
  window.addEventListener("pointerup", cancelar);
  window.addEventListener("pointercancel", cancelar);
  window.addEventListener("blur", cancelar);
  fechar.addEventListener("click", () => dialogo.close());
  editar.addEventListener("click", editarProgressao);
  dialogo.addEventListener("click", (evento) => { if (evento.target === dialogo) dialogo.close(); });
})();
