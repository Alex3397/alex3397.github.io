function criarInterfaceInventario({ secao, secaoColete, equipamentos, defesa, aplicarColete, aoAlterar, identidadeChao, salvarAgora }) {
  const botaoEquipamentos = secao.querySelector(".abrir-mochila-equipamentos");
  const botaoImagemMochila = secao.querySelector(".abrir-imagem-mochila");
  const imagemEquipamentos = secao.querySelector(".imagem-mochila-equipamentos");
  const semImagem = secao.querySelector(".sem-imagem-mochila");
  const nomeEquipamentos = secao.querySelector(".nome-mochila-equipamentos");
  const resumoEquipamentos = secao.querySelector(".resumo-mochila-equipamentos");
  const botaoEquipamentosColete = secaoColete.querySelector(".abrir-colete-equipamentos");
  const botaoImagemColete = secaoColete.querySelector(".abrir-imagem-colete");
  const imagemColete = secaoColete.querySelector(".imagem-colete-equipamentos");
  const semImagemColete = secaoColete.querySelector(".sem-imagem-colete");
  const nomeColete = secaoColete.querySelector(".nome-colete-equipamentos");
  const resumoColete = secaoColete.querySelector(".resumo-colete-equipamentos");
  const acessoRapido = secaoColete.querySelector(".acesso-rapido-colete");

  const dialogo = document.createElement("dialog");
  dialogo.className = "menu-ficha-dialog dialogo-inventario";
  dialogo.setAttribute("aria-labelledby", "titulo-inventario");
  dialogo.innerHTML = `
    <div class="menu-ficha-dialog-conteudo">
      <button type="button" class="menu-ficha-dialog-fechar fechar-inventario" aria-label="Fechar mochila">×</button>
      <h2 id="titulo-inventario">Mochila</h2>
      <details class="modelo-mochila">
        <summary class="titulo-modelo-inventario">Configurar mochila</summary>
        <div class="acoes-catalogo-inventario">
          <button type="button" class="buscar-mochilas">Buscar mochilas no catálogo</button>
          <select class="mochilas-catalogo" aria-label="Mochila do catálogo" hidden></select>
          <button type="button" class="escolher-mochila" hidden>Usar modelo</button>
        </div>
        <div class="campos-mochila">
          <label>Nome <input class="mochila-nome" maxlength="120"></label>
          <label>Descrição <textarea class="mochila-descricao" rows="2"></textarea></label>
          <label>Peso (kg) <input class="mochila-peso" type="number" min="0" step="any"></label>
          <label>Colunas <input class="mochila-colunas" type="number" min="1" max="20" step="1"></label>
          <label>Linhas <input class="mochila-linhas" type="number" min="1" max="20" step="1"></label>
          <label class="controle-armadura-colete" hidden>Armadura embutida <input class="colete-armadura" type="checkbox"></label>
          <label class="controle-reducao-colete" hidden>Redução de dano <input class="colete-reducao" type="number" min="0" step="1"></label>
          <label>Imagem <input class="mochila-imagem" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>
          <button type="button" class="salvar-modelo-mochila">Salvar modelo</button>
        </div>
      </details>
      <div class="conteudo-mochila" hidden>
        <p class="mochila-descricao-exibida"></p>
        <p class="resumo-carga" aria-live="polite"></p>
        <button type="button" class="alternar-mochila"></button>
        <div class="acoes-catalogo-inventario">
          <button type="button" class="buscar-itens-inventario">Buscar itens no catálogo</button>
          <select class="itens-catalogo" aria-label="Item do catálogo" hidden></select>
          <label class="controle-quantidade-inventario" hidden>Quantidade
            <input type="number" class="quantidade-inventario" min="1" step="1" value="1">
          </label>
          <label class="controle-rotacao-inventario" hidden>
            <input type="checkbox" class="rotacao-inventario"> Girar antes de adicionar
          </label>
          <button type="button" class="adicionar-item-inventario" hidden>Adicionar item</button>
        </div>
        <p>Toque ou clique no item e escolha Girar. Para movê-lo, selecione uma célula livre. No computador também é possível arrastar.</p>
        <div class="grade-inventario" aria-label="Grade da mochila"></div>
        <div class="acoes-item-inventario" hidden>
          <h3 class="nome-item-inventario"></h3>
          <p class="detalhes-item-inventario"></p>
          <button type="button" class="girar-item-inventario">Girar</button>
          <button type="button" class="usar-item-inventario">Usar</button>
          <button type="button" class="equipar-item-inventario" hidden>Equipar</button>
          <label class="controle-dividir-inventario">Quantidade a separar
            <input type="number" class="quantidade-dividir-inventario" min="1" step="1" value="1">
          </label>
          <button type="button" class="dividir-item-inventario">Dividir pilha</button>
          <button type="button" class="remover-item-inventario">Remover</button>
        </div>
      </div>
      <section class="secao-chao-inventario" aria-label="Itens no chão">
        <h3>Itens no chão</h3>
        <p>As marcações são públicas e publicadas imediatamente no GitHub.</p>
        <button type="button" class="atualizar-chao">Atualizar chão</button>
        <ul class="lista-chao"></ul>
        <p class="status-chao-inventario" role="status" aria-live="polite" tabindex="0"></p>
      </section>
      <p class="status-inventario" role="status" aria-live="polite" tabindex="0"></p>
    </div>`;
  document.body.append(dialogo);
  const obter = (seletor) => dialogo.querySelector(seletor);
  const modelo = obter(".modelo-mochila");
  const conteudo = obter(".conteudo-mochila");
  const grade = obter(".grade-inventario");
  const status = obter(".status-inventario");
  const acoes = obter(".acoes-item-inventario");
  const catalogo = obter(".itens-catalogo");
  const controleQuantidade = obter(".controle-quantidade-inventario");
  const controleRotacao = obter(".controle-rotacao-inventario");
  const quantidade = obter(".quantidade-inventario");
  const adicionar = obter(".adicionar-item-inventario");
  let dados = inventarioFicha.vazio();
  let tipoAtual = "mochila";
  let itensCatalogo = [];
  let mochilasCatalogo = [];
  let selecionado = null;
  let arrastando = null;
  let versaoLeitura = 0;
  const motorChao = chaoFicha.criar({ token: () => sessionStorage.getItem("fichas-github-token-sessao") });
  let itensChao = [];
  let ocupacaoChao = false;
  let versaoChao = 0;
  let temporizadorChao = null;
  let ultimaConsultaChao = 0;

  function renderizarChao() {
    const lista = obter(".lista-chao");
    let personagem;
    let erroIdentidade = "";
    try {
      personagem = identidadeChao();
    } catch (erro) {
      erroIdentidade = `Não foi possível identificar o personagem: ${erro.message}`;
      obter(".status-chao-inventario").textContent = erroIdentidade;
    }
    lista.replaceChildren();
    itensChao.forEach((entrada) => {
      const linha = document.createElement("li");
      const texto = document.createElement("span");
      const minha = personagem && entrada.reservado?.id === personagem.id;
      const recebido = (dados.recebimentosChao || []).includes(entrada.id);
      texto.textContent = `${entrada.item.nome} — ${entrada.retirado
        ? `retirado por ${entrada.reservado.nome}` : entrada.reservado ? `marcado por ${entrada.reservado.nome}` : "disponível"}`;
      linha.append(texto);
      if (!entrada.retirado && !entrada.reservado) {
        const marcar = document.createElement("button");
        marcar.type = "button";
        marcar.textContent = "Marcar para mim";
        marcar.disabled = ocupacaoChao;
        marcar.addEventListener("click", () => agirNoChao(entrada, "marcar"));
        linha.append(marcar);
      } else if (minha && !entrada.retirado) {
        const desmarcar = document.createElement("button");
        desmarcar.type = "button";
        desmarcar.textContent = "Desmarcar";
        desmarcar.disabled = ocupacaoChao;
        desmarcar.addEventListener("click", () => agirNoChao(entrada, "desmarcar"));
        const pegar = document.createElement("button");
        pegar.type = "button";
        pegar.textContent = "Pegar na mochila";
        pegar.disabled = ocupacaoChao;
        pegar.addEventListener("click", () => agirNoChao(entrada, "pegar"));
        linha.append(desmarcar, pegar);
      } else if (minha && entrada.retirado && !recebido) {
        const recuperar = document.createElement("button");
        recuperar.type = "button";
        recuperar.textContent = "Recuperar item na mochila";
        recuperar.disabled = ocupacaoChao;
        recuperar.addEventListener("click", () => agirNoChao(entrada, "pegar"));
        linha.append(recuperar);
      }
      lista.append(linha);
    });
    return erroIdentidade;
  }

  async function atualizarChao() {
    if (ocupacaoChao || tipoAtual !== "mochila" || !dialogo.open) return;
    const leitura = ++versaoChao;
    ultimaConsultaChao = Date.now();
    try {
      const resultado = await motorChao.ler();
      if (leitura !== versaoChao || !dialogo.open || tipoAtual !== "mochila") return;
      itensChao = resultado.dados.itens;
      const erroIdentidade = renderizarChao();
      obter(".status-chao-inventario").textContent = erroIdentidade || (itensChao.length ? "" : "Não há itens no chão.");
    } catch (erro) {
      if (leitura === versaoChao && dialogo.open) obter(".status-chao-inventario").textContent = `Não foi possível atualizar o chão: ${erro.message}`;
    }
  }

  async function agirNoChao(entrada, acao) {
    if (ocupacaoChao) return;
    const mensagem = obter(".status-chao-inventario");
    ocupacaoChao = true;
    versaoChao += 1;
    renderizarChao();
    try {
      const personagem = identidadeChao();
      if (!personagem || !personagem.nome.trim()) throw new Error("Salve e nomeie o personagem antes de interagir com o chão.");
      if (acao === "pegar") {
        inventarioFicha.receberDoChao(dados, entrada);
        const resultado = await motorChao.retirar(entrada.id, personagem);
        const retirada = resultado.itens.find((item) => item.id === entrada.id);
        dados = inventarioFicha.receberDoChao(dados, retirada);
        versaoLeitura += 1;
        renderizar();
        aoAlterar();
        if (!await salvarAgora()) throw new Error("O item foi reservado no GitHub, mas a ficha não pôde ser salva. Tente salvar ou recuperar o item.");
      } else {
        await motorChao.reservar(entrada.id, personagem, acao === "desmarcar");
      }
      mensagem.textContent = acao === "pegar" ? "Item guardado na mochila." : "Marcação publicada no GitHub.";
    } catch (erro) {
      mensagem.textContent = `Não foi possível concluir a operação: ${erro.message}`;
    } finally {
      ocupacaoChao = false;
      renderizarChao();
      if (dialogo.open && tipoAtual === "mochila") {
        const texto = mensagem.textContent;
        await atualizarChao();
        if (texto) mensagem.textContent = texto;
      }
    }
  }
  obter(".atualizar-chao").addEventListener("click", atualizarChao);

  function atualizarModelo() {
    const mochila = dados[tipoAtual];
    obter(".mochila-nome").value = mochila ? mochila.nome : "";
    obter(".mochila-descricao").value = mochila ? mochila.descricao : "";
    obter(".mochila-peso").value = mochila ? mochila.peso : 1;
    obter(".mochila-colunas").value = mochila ? mochila.colunas : 4;
    obter(".mochila-linhas").value = mochila ? mochila.linhas : 4;
    obter(".controle-armadura-colete").hidden = tipoAtual !== "rig";
    obter(".controle-reducao-colete").hidden = tipoAtual !== "rig";
    obter(".colete-armadura").checked = mochila ? Boolean(mochila.armaduraEmbutida) : true;
    obter(".colete-reducao").value = mochila && tipoAtual === "rig" ? mochila.reducaoDano : 0;
    obter(".mochila-imagem").value = "";
    modelo.open = !mochila;
  }

  function renderizar() {
    const mochila = dados.mochila;
    const colete = dados.rig;
    nomeEquipamentos.textContent = mochila ? mochila.nome : "Nenhuma mochila configurada";
    imagemEquipamentos.hidden = !mochila?.imagem;
    semImagem.hidden = Boolean(mochila?.imagem);
    if (mochila?.imagem) imagemEquipamentos.src = mochila.imagem;
    else imagemEquipamentos.removeAttribute("src");
    resumoEquipamentos.textContent = mochila
      ? `${mochila.peso.toLocaleString("pt-BR")} kg · ${mochila.colunas} × ${mochila.linhas} células · ${mochila.equipado ? "Equipada" : "Desequipada"}`
      : "Configure uma mochila para guardar itens.";
    botaoEquipamentos.textContent = mochila ? `Abrir ${mochila.nome}` : "Configurar mochila";
    botaoImagemMochila.setAttribute("aria-label", botaoEquipamentos.textContent);
    nomeColete.textContent = colete ? colete.nome : "Nenhum colete configurado";
    imagemColete.hidden = !colete?.imagem;
    semImagemColete.hidden = Boolean(colete?.imagem);
    if (colete?.imagem) imagemColete.src = colete.imagem;
    else imagemColete.removeAttribute("src");
    resumoColete.textContent = colete
      ? `${colete.peso.toLocaleString("pt-BR")} kg · ${colete.colunas} × ${colete.linhas} células · ${colete.equipado ? "Equipado" : "Desequipado"}${colete.armaduraEmbutida ? ` · RD ${colete.reducaoDano}` : ""}`
      : "Configure um colete tático para guardar itens.";
    botaoEquipamentosColete.textContent = colete ? `Abrir ${colete.nome}` : "Configurar colete tático";
    botaoImagemColete.setAttribute("aria-label", botaoEquipamentosColete.textContent);
    acessoRapido.replaceChildren();
    if (colete?.equipado) {
      colete.itens.forEach((entrada, indice) => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = `Usar ${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
        botao.addEventListener("click", () => usarItem("rig", indice));
        acessoRapido.append(botao);
      });
    }
    const atual = dados[tipoAtual];
    conteudo.hidden = !atual;
    if (!atual) return;
    obter(".mochila-descricao-exibida").textContent = atual.descricao;
    const carga = inventarioFicha.carga(dados, equipamentos.coletar());
    const espaco = atual.itens.reduce((total, entrada) => total + entrada.item.largura * entrada.item.altura, 0);
    const resumoCarga = obter(".resumo-carga");
    resumoCarga.textContent = `Espaço: ${espaco}/${atual.colunas * atual.linhas} · Peso equipado: ${carga.peso.toLocaleString("pt-BR")} kg · Penalidade: ${carga.passosPeso} passo(s) por peso e ${carga.passosVolume} por volume`;
    resumoCarga.classList.toggle("penalidade-ativa", carga.passosPeso > 0 || carga.passosVolume > 0);
    const nomeTipo = tipoAtual === "rig" ? "colete tático" : "mochila";
    obter(".alternar-mochila").textContent = `${atual.equipado ? "Desequipar" : "Equipar"} ${nomeTipo}`;
    grade.style.setProperty("--colunas-inventario", atual.colunas);
    grade.style.setProperty("--linhas-inventario", atual.linhas);
    grade.replaceChildren();
    for (let y = 0; y < atual.linhas; y++) {
      for (let x = 0; x < atual.colunas; x++) {
        const celula = document.createElement("button");
        celula.type = "button";
        celula.className = "celula-inventario";
        celula.style.gridColumn = String(x + 1);
        celula.style.gridRow = String(y + 1);
        celula.dataset.x = x;
        celula.dataset.y = y;
        celula.setAttribute("aria-label", `Posição ${x + 1}, ${y + 1}`);
        celula.addEventListener("click", () => moverSelecionado(x, y));
        grade.append(celula);
      }
    }
    atual.itens.forEach((entrada, indice) => {
      const dimensao = entrada.rotacao
        ? { largura: entrada.item.altura, altura: entrada.item.largura }
        : { largura: entrada.item.largura, altura: entrada.item.altura };
      const botao = document.createElement("button");
      botao.type = "button";
      botao.className = "item-na-grade";
      botao.dataset.indice = indice;
      botao.draggable = true;
      botao.style.gridColumn = `${entrada.x + 1} / span ${dimensao.largura}`;
      botao.style.gridRow = `${entrada.y + 1} / span ${dimensao.altura}`;
      if (entrada.item.imagem) {
        const imagem = document.createElement("img");
        imagem.src = entrada.item.imagem;
        imagem.alt = "";
        botao.append(imagem);
      }
      const rotuloItem = document.createElement("span");
      rotuloItem.textContent = `${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
      botao.append(rotuloItem);
      botao.setAttribute("aria-label", rotuloItem.textContent);
      botao.setAttribute("aria-pressed", String(selecionado === indice));
      botao.addEventListener("click", () => {
        selecionado = indice;
        status.textContent = "";
        renderizar();
        grade.querySelector(`[data-indice="${indice}"]`).focus();
      });
      botao.addEventListener("dragstart", (evento) => {
        arrastando = indice;
        evento.dataTransfer.effectAllowed = "move";
        evento.dataTransfer.setData("text/plain", String(indice));
      });
      botao.addEventListener("dragend", () => { arrastando = null; limparPrevia(); });
      grade.append(botao);
    });
    const entrada = atual.itens[selecionado];
    acoes.hidden = !entrada;
    if (entrada) {
      obter(".nome-item-inventario").textContent = entrada.item.nome;
      obter(".detalhes-item-inventario").textContent = `${entrada.item.descricao || "Sem descrição."} Peso: ${entrada.item.peso} kg por unidade. Quantidade: ${entrada.quantidade}.`;
      const equipamento = entrada.tipo === "arma" || entrada.tipo === "armadura";
      obter(".usar-item-inventario").hidden = entrada.tipo !== "item";
      obter(".equipar-item-inventario").hidden = !equipamento;
      obter(".equipar-item-inventario").disabled = !atual.equipado;
      obter(".usar-item-inventario").disabled = !atual.equipado;
      obter(".controle-dividir-inventario").hidden = entrada.quantidade < 2;
      obter(".dividir-item-inventario").hidden = entrada.quantidade < 2;
    }
  }

  function alterar(container, tipo = tipoAtual) {
    const novos = { ...dados, [tipo]: container };
    inventarioFicha.carga(novos, equipamentos.coletar());
    if (tipo === "rig") aplicarColete(container);
    versaoLeitura += 1;
    dados = novos;
    status.textContent = "";
    renderizar();
    aoAlterar();
  }

  function aplicarTransferencia(resultado) {
    defesa.value = resultado.defesa;
    equipamentos.carregar(resultado.equipamentos, resultado.inventario.rig);
    versaoLeitura += 1;
    dados = resultado.inventario;
    selecionado = null;
    status.textContent = "";
    renderizar();
    aoAlterar();
  }

  function guardarEquipamento(tipo, indice) {
    aplicarTransferencia(inventarioFicha.guardarEquipamento(dados, equipamentos.coletar(), defesa.value, tipo, indice));
  }

  obter(".equipar-item-inventario").addEventListener("click", () => {
    try {
      aplicarTransferencia(inventarioFicha.equiparDaMochila(dados, equipamentos.coletar(), defesa.value, selecionado));
      status.textContent = "";
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  function moverSelecionado(x, y) {
    if (selecionado === null) {
      status.textContent = "Selecione um item antes de escolher uma posição.";
      return;
    }
    try {
      alterar(inventarioFicha.mover(dados[tipoAtual], selecionado, x, y, dados[tipoAtual].itens[selecionado].rotacao, tipoAtual));
    } catch (erro) {
      status.textContent = erro.message;
    }
  }

  function limparPrevia() {
    grade.querySelectorAll(".posicao-valida, .posicao-invalida").forEach((celula) =>
      celula.classList.remove("posicao-valida", "posicao-invalida"));
  }

  function posicao(evento) {
    const retangulo = grade.getBoundingClientRect();
    return {
      x: Math.floor((evento.clientX - retangulo.left + grade.scrollLeft) / 48),
      y: Math.floor((evento.clientY - retangulo.top + grade.scrollTop) / 48)
    };
  }

  grade.addEventListener("dragover", (evento) => {
    if (arrastando === null) return;
    evento.preventDefault();
    const { x, y } = posicao(evento);
    const entrada = { ...dados[tipoAtual].itens[arrastando], x, y };
    const valida = inventarioFicha.cabe(dados[tipoAtual], entrada, arrastando);
    evento.dataTransfer.dropEffect = valida ? "move" : "none";
    limparPrevia();
    const largura = entrada.rotacao ? entrada.item.altura : entrada.item.largura;
    const altura = entrada.rotacao ? entrada.item.largura : entrada.item.altura;
    grade.querySelectorAll(".celula-inventario").forEach((celula) => {
      const cx = Number(celula.dataset.x), cy = Number(celula.dataset.y);
      if (cx >= x && cx < x + largura && cy >= y && cy < y + altura) celula.classList.add(valida ? "posicao-valida" : "posicao-invalida");
    });
  });
  grade.addEventListener("drop", (evento) => {
    if (arrastando === null) return;
    evento.preventDefault();
    selecionado = arrastando;
    arrastando = null;
    limparPrevia();
    const { x, y } = posicao(evento);
    moverSelecionado(x, y);
  });

  function lerImagem(arquivo) {
    if (!arquivo) return Promise.resolve(dados[tipoAtual]?.imagem);
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024) {
      return Promise.reject(new Error("Escolha uma imagem PNG, JPEG, WebP ou GIF de até 3 MB."));
    }
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
      leitor.onload = () => {
        if (typeof leitor.result !== "string" || !equipamentosFicha.imagemValida(leitor.result)) {
          reject(new Error("A imagem selecionada é inválida."));
          return;
        }
        const imagem = new Image();
        imagem.onload = () => resolve(leitor.result);
        imagem.onerror = () => reject(new Error("A imagem selecionada é inválida."));
        imagem.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }

  function abrirInventario(tipo) {
    tipoAtual = tipo;
    selecionado = null;
    arrastando = null;
    catalogo.hidden = adicionar.hidden = true;
    controleQuantidade.hidden = true;
    controleRotacao.hidden = true;
    obter(".mochilas-catalogo").hidden = obter(".escolher-mochila").hidden = true;
    const nome = tipo === "rig" ? "Colete tático" : "Mochila";
    obter("#titulo-inventario").textContent = nome;
    obter(".fechar-inventario").setAttribute("aria-label", `Fechar ${nome.toLowerCase()}`);
    obter(".titulo-modelo-inventario").textContent = `Configurar ${nome.toLowerCase()}`;
    obter(".buscar-mochilas").textContent = `Buscar ${tipo === "rig" ? "coletes táticos" : "mochilas"} no catálogo`;
    grade.setAttribute("aria-label", `Grade ${tipo === "rig" ? "do colete tático" : "da mochila"}`);
    atualizarModelo();
    renderizar();
    status.textContent = "";
    obter(".secao-chao-inventario").hidden = tipo !== "mochila";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    if (tipo === "mochila") {
      atualizarChao();
      temporizadorChao = setInterval(() => {
        try {
          const intervalo = sessionStorage.getItem("fichas-github-token-sessao") ? 20000 : 120000;
          if (Date.now() - ultimaConsultaChao >= intervalo) atualizarChao();
        } catch (erro) {
          obter(".status-chao-inventario").textContent = `Não foi possível acessar a sessão do GitHub: ${erro.message}`;
        }
      }, 20000);
    }
  }
  botaoEquipamentos.addEventListener("click", () => abrirInventario("mochila"));
  botaoImagemMochila.addEventListener("click", () => abrirInventario("mochila"));
  botaoEquipamentosColete.addEventListener("click", () => abrirInventario("rig"));
  botaoImagemColete.addEventListener("click", () => abrirInventario("rig"));
  obter(".fechar-inventario").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("close", () => {
    versaoLeitura += 1;
    versaoChao += 1;
    clearInterval(temporizadorChao);
    temporizadorChao = null;
  });

  obter(".salvar-modelo-mochila").addEventListener("click", async () => {
    const campos = [".mochila-nome", ".mochila-peso", ".mochila-colunas", ".mochila-linhas"].map(obter);
    if (!campos[0].value.trim() || campos.slice(1).some((campo) => campo.value === "" || !campo.validity.valid)) {
      status.textContent = "Informe nome, peso e dimensões válidos (até 20 linhas e colunas).";
      return;
    }
    if (tipoAtual === "rig" && (obter(".colete-reducao").value === "" || !obter(".colete-reducao").validity.valid)) {
      status.textContent = "Informe uma redução de dano inteira e não negativa.";
      return;
    }
    const leitura = ++versaoLeitura;
    const botao = obter(".salvar-modelo-mochila");
    botao.disabled = true;
    try {
      const imagem = await lerImagem(obter(".mochila-imagem").files[0]);
      if (leitura !== versaoLeitura) return;
      const novo = {
        nome: campos[0].value.trim(), descricao: obter(".mochila-descricao").value,
        peso: Number(campos[1].value), colunas: Number(campos[2].value), linhas: Number(campos[3].value),
        ...(imagem ? { imagem } : {}),
        ...(tipoAtual === "rig" ? { armaduraEmbutida: obter(".colete-armadura").checked, reducaoDano: Number(obter(".colete-reducao").value) } : {})
      };
      alterar(inventarioFicha.trocarModelo(dados[tipoAtual], novo, tipoAtual));
      modelo.open = false;
    } catch (erro) {
      if (leitura === versaoLeitura) status.textContent = erro.message;
    } finally {
      botao.disabled = false;
    }
  });
  obter(".alternar-mochila").addEventListener("click", () => {
    try {
      alterar({ ...dados[tipoAtual], equipado: !dados[tipoAtual].equipado });
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  obter(".buscar-mochilas").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    const leitura = versaoLeitura;
    const tipo = tipoAtual;
    const seletor = obter(".mochilas-catalogo");
    const escolher = obter(".escolher-mochila");
    botao.disabled = true;
    status.textContent = "Carregando catálogo...";
    try {
      const resultado = await equipamentosFicha.carregarCatalogo(tipo === "rig" ? "rigs" : "mochilas", fetch, (item) => {
        try {
          inventarioFicha.trocarModelo(null, item, tipo);
          return true;
        } catch (erro) {
          if (!(erro instanceof Error)) throw erro;
          return false;
        }
      });
      if (leitura !== versaoLeitura || tipo !== tipoAtual) return;
      mochilasCatalogo = resultado;
      seletor.replaceChildren(...mochilasCatalogo.map((item, indice) => new Option(item.nome, String(indice))));
      seletor.hidden = escolher.hidden = !mochilasCatalogo.length;
      status.textContent = mochilasCatalogo.length ? "Selecione um modelo." : "O catálogo está vazio.";
    } catch (erro) {
      if (leitura === versaoLeitura && tipo === tipoAtual) status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    } finally {
      botao.disabled = false;
    }
  });
  obter(".escolher-mochila").addEventListener("click", () => {
    try {
      const item = mochilasCatalogo[Number(obter(".mochilas-catalogo").value)];
      if (!item) throw new Error("Selecione um modelo do catálogo.");
      alterar(inventarioFicha.trocarModelo(dados[tipoAtual], structuredClone(item), tipoAtual));
      atualizarModelo();
      modelo.open = false;
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  obter(".buscar-itens-inventario").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    const leitura = versaoLeitura;
    const tipo = tipoAtual;
    botao.disabled = true;
    status.textContent = "Carregando catálogo...";
    try {
      const resultado = await equipamentosFicha.carregarCatalogo("itens", fetch, inventarioFicha.itemCatalogoValido);
      if (leitura !== versaoLeitura || tipo !== tipoAtual) return;
      itensCatalogo = tipo === "rig"
        ? resultado.filter((item) => inventarioFicha.permitido("rig", { tipo: "item", item }))
        : resultado;
      catalogo.replaceChildren(...itensCatalogo.map((item, indice) => new Option(item.nome, String(indice))));
      catalogo.hidden = adicionar.hidden = !itensCatalogo.length;
      controleRotacao.hidden = !itensCatalogo.length;
      obter(".rotacao-inventario").checked = false;
      atualizarQuantidade();
      status.textContent = itensCatalogo.length ? "Selecione um item." : "O catálogo de itens está vazio.";
    } catch (erro) {
      if (leitura === versaoLeitura && tipo === tipoAtual) status.textContent = `Não foi possível carregar o catálogo: ${erro.message}`;
    } finally {
      botao.disabled = false;
    }
  });
  function atualizarQuantidade() {
    const item = itensCatalogo[Number(catalogo.value)];
    controleQuantidade.hidden = catalogo.hidden || !item?.empilhavel;
    quantidade.value = "1";
  }
  catalogo.addEventListener("change", atualizarQuantidade);
  adicionar.addEventListener("click", () => {
    try {
      const item = itensCatalogo[Number(catalogo.value)];
      if (!item) throw new Error("Selecione um item do catálogo.");
      const unidades = item.empilhavel ? Number(quantidade.value) : 1;
      if (!Number.isSafeInteger(unidades) || unidades < 1) throw new Error("Informe uma quantidade inteira positiva.");
      const entrada = { tipo: "item", item: inventarioFicha.dimensoes(structuredClone(item)), quantidade: unidades, x: 0, y: 0,
        rotacao: obter(".rotacao-inventario").checked };
      Object.assign(entrada, inventarioFicha.primeiraPosicao(dados[tipoAtual], entrada));
      const novo = inventarioFicha.adicionar(dados[tipoAtual], tipoAtual, entrada);
      selecionado = dados[tipoAtual].itens.length;
      alterar(novo);
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  obter(".girar-item-inventario").addEventListener("click", () => {
    const entrada = dados[tipoAtual].itens[selecionado];
    try {
      alterar(inventarioFicha.mover(dados[tipoAtual], selecionado, entrada.x, entrada.y, !entrada.rotacao, tipoAtual));
    } catch (erro) {
      status.textContent = erro.message;
    }
  });
  function usarItem(tipo, indice) {
    const container = dados[tipo];
    const entrada = container.itens[indice];
    if (!container.equipado) {
      status.textContent = "Equipe o contêiner para usar seus itens.";
      return;
    }
    if (!confirm(`${entrada.item.nome}\n\n${entrada.item.descricao || "Sem descrição."}\n\nConsumir uma unidade? Os efeitos são aplicados pelo mestre.`)) return;
    const itens = container.itens.map((item) => ({ ...item }));
    if (entrada.quantidade > 1) itens[indice].quantidade -= 1;
    else {
      itens.splice(indice, 1);
      if (tipoAtual === tipo) selecionado = null;
    }
    alterar({ ...container, itens }, tipo);
  }
  obter(".usar-item-inventario").addEventListener("click", () => usarItem(tipoAtual, selecionado));
  obter(".remover-item-inventario").addEventListener("click", () => {
    if (!confirm(`Remover ${dados[tipoAtual].itens[selecionado].item.nome} do contêiner?`)) return;
    const itens = dados[tipoAtual].itens.filter((_item, indice) => indice !== selecionado);
    selecionado = null;
    alterar({ ...dados[tipoAtual], itens });
  });
  obter(".dividir-item-inventario").addEventListener("click", () => {
    try {
      const entrada = dados[tipoAtual].itens[selecionado];
      const quantidade = Number(obter(".quantidade-dividir-inventario").value);
      if (!Number.isSafeInteger(quantidade) || quantidade < 1 || quantidade >= entrada.quantidade) {
        throw new Error("Informe uma quantidade menor que a pilha atual.");
      }
      const nova = { ...entrada, quantidade };
      Object.assign(nova, inventarioFicha.primeiraPosicao(dados[tipoAtual], nova));
      const itens = dados[tipoAtual].itens.map((item, indice) =>
        indice === selecionado ? { ...item, quantidade: item.quantidade - quantidade } : item);
      const mochila = inventarioFicha.adicionar({ ...dados[tipoAtual], itens }, tipoAtual, nova);
      selecionado = mochila.itens.length - 1;
      alterar(mochila);
    } catch (erro) {
      status.textContent = erro.message;
    }
  });

  renderizar();
  return {
    guardarEquipamento,
    carregar(novos) {
      if (!inventarioFicha.valido(novos)) throw new Error("O inventário da ficha é inválido.");
      const copia = novos === undefined ? inventarioFicha.vazio() : structuredClone(novos);
      versaoLeitura += 1;
      dados = copia;
      selecionado = null;
      renderizar();
    },
    coletar: () => structuredClone(dados)
  };
}
