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
  const nivelPersonagem = document.querySelector('.metadado-nivel [name="nivel"]');
  const dialogoDanoContinuo = document.querySelector(".dialogo-dano-continuo");
  const formularioDanoContinuo = document.querySelector(".formulario-dano-continuo");
  const tituloDanoContinuo = document.querySelector("#titulo-dano-continuo");
  const descricaoDanoContinuo = document.querySelector(".descricao-dano-continuo");
  const seletorDadosContinuo = document.querySelector(".seletor-dados-continuo");
  const tipoEfeitoContinuo = document.querySelector("#tipo-efeito-continuo");
  const statusDanoContinuo = document.querySelector("#status-dano-continuo");
  const chaveAnimacao = "ficha-rpg-animacao-dados";
  const selecionados = new Set();
  // Respeita movimento reduzido por padrão, mas mantém a preferência explícita do usuário quando disponível.
  const movimentoReduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let animacaoAtivada = !movimentoReduzido;
  let erroPreferencia = "";
  let cenasAtuais = [];
  let modoToque = false;
  let toque = null;
  let cliqueSuprimido = null;
  let cancelarAnimacao = null;
  let recursoContinuo = "vida";
  const dadosContinuos = new Map([
    ["vida", { dano: "", tipoEfeito: "dano" }],
    ["determinacao", { dano: "", tipoEfeito: "dano" }]
  ]);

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
    if (painel.hidden) simbolosPopups.sortear(painel);
    painel.hidden = false;
    resultado.replaceChildren(conteudo);
    painel.scrollTop = 0;
  }

  function criarTotal(rotulo, classe) {
    const caixa = document.createElement("div");
    caixa.className = `caixa-total ${classe}`;
    const titulo = document.createElement("span");
    titulo.className = "rotulo-total";
    titulo.textContent = rotulo;
    const operacao = document.createElement("span");
    operacao.className = "operacao-total";
    const valor = document.createElement("strong");
    caixa.append(titulo, operacao, valor);
    return { caixa, operacao, valor };
  }

  function criarCenasDano(dados, indicesCriticos, lista, cura = false) {
    return dados.map((dado, indice) => {
      const linha = document.createElement("li");
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 120;
      canvas.setAttribute("aria-hidden", "true");
      const texto = document.createElement("span");
      const criticoDado = indicesCriticos.has(indice);
      linha.classList.toggle(cura ? "dado-critico-cura" : "dado-critico-dano", criticoDado);
      texto.textContent = `${cura ? "Cura" : "Dano"} (d${dado.lados}): ${dado.valor}${criticoDado ? " (crítico)" : ""}`;
      linha.append(canvas, texto);
      lista.append(linha);
      return { ...dado, canvas, dano: !cura, cura, critico: criticoDado };
    });
  }

  function mostrarErro(mensagem) {
    const texto = document.createElement("p");
    texto.textContent = mensagem;
    mostrarResultado(texto);
  }

  function valorNpcOculto(elemento) {
    return document.body.classList.contains("ficha-npc-valores-ocultos")
      && !elemento.classList.contains("valor-npc-revelado");
  }

  function abrirDanoContinuo(recurso) {
    // Mantém a configuração de dados de vida e sanidade separada durante a sessão.
    recursoContinuo = recurso;
    const ehVida = recurso === "vida";
    tituloDanoContinuo.textContent = ehVida ? "Dano ou cura de vida" : "Dano ou cura de sanidade";
    descricaoDanoContinuo.textContent = ehVida
      ? "Selecione os dados do efeito recebido na vida."
      : "Selecione os dados do efeito recebido na sanidade.";
    const configuracao = dadosContinuos.get(recurso);
    tipoEfeitoContinuo.value = configuracao.tipoEfeito;
    seletorDadosContinuo.replaceChildren(criarCampoDadosDano(configuracao, () => {
      statusDanoContinuo.textContent = "";
    }));
    statusDanoContinuo.textContent = "";
    simbolosPopups.sortear(dialogoDanoContinuo);
    dialogoDanoContinuo.showModal();
    tipoEfeitoContinuo.focus();
  }

  tipoEfeitoContinuo.addEventListener("change", () => {
    dadosContinuos.get(recursoContinuo).tipoEfeito = tipoEfeitoContinuo.value;
    statusDanoContinuo.textContent = "";
  });
  document.querySelectorAll(".acionar-dado-continuo").forEach((botao) => {
    botao.addEventListener("click", (evento) => {
      evento.preventDefault();
      abrirDanoContinuo(botao.dataset.recurso);
    });
  });
  document.querySelector(".fechar-dano-continuo").addEventListener("click", () => dialogoDanoContinuo.close());
  document.querySelector(".cancelar-dano-continuo").addEventListener("click", () => dialogoDanoContinuo.close());
  dialogoDanoContinuo.addEventListener("click", (evento) => {
    if (evento.target === dialogoDanoContinuo) dialogoDanoContinuo.close();
  });
  formularioDanoContinuo.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const expressao = dadosContinuos.get(recursoContinuo).dano;
    const tipoEfeito = tipoEfeitoContinuo.value;
    const atual = ficha.querySelector(`[name="${recursoContinuo}-atual"]`);
    const maximo = ficha.querySelector(`[name="${recursoContinuo}-maxima"]`);
    if (!progressaoFicha.nivelValido(nivelPersonagem.value)) {
      statusDanoContinuo.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
      return;
    }
    // Valida recurso e dados antes de alterar a ficha; a notificação input aciona o salvamento existente.
    let rolagem;
    try {
      progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, 0, tipoEfeito);
      rolagem = equipamentosFicha.rolarDano(expressao);
    } catch (erro) {
      if (!(erro instanceof equipamentosFicha.ErroDadosDano) && !(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
      statusDanoContinuo.textContent = erro.message;
      return;
    }
    if (!rolagem.dados.length) {
      statusDanoContinuo.textContent = "Informe pelo menos um dado para rolar.";
      return;
    }

    const ehVida = recursoContinuo === "vida";
    const cura = tipoEfeito === "cura";
    const calculo = progressaoFicha.calcularDadosDano(Number(nivelPersonagem.value), rolagem.dados);
    const valorAnterior = Number(atual.value);
    atual.value = progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, calculo.total, tipoEfeito);
    atual.dispatchEvent(new Event("input", { bubbles: true }));
    const conteudo = document.createDocumentFragment();
    const totais = document.createElement("div");
    totais.className = "totais-rolagem";
    const total = criarTotal(`${cura ? "Cura" : "Dano"} de ${ehVida ? "vida" : "sanidade"}`,
      cura ? "total-cura" : "total-dano");
    total.operacao.textContent = calculo.criticos.length
      ? `${calculo.soma} × 2 =` : rolagem.dados.map((dado) => dado.valor).join(" + ");
    total.valor.textContent = calculo.total;
    totais.append(total.caixa);
    const detalhes = document.createElement("p");
    const nomeRecurso = ehVida ? "Vida" : "Sanidade";
    detalhes.textContent = valorNpcOculto(atual)
      ? `${nomeRecurso} atualizada · ${expressao}`
      : `${nomeRecurso}: ${valorAnterior} → ${atual.value} · ${expressao}`;
    const lista = document.createElement("ul");
    lista.className = "dados-dano-rolados";
    const cenas = criarCenasDano(rolagem.dados, new Set(calculo.criticos), lista, cura);
    conteudo.append(totais, detalhes, lista);
    dialogoDanoContinuo.close();
    mostrarResultado(conteudo);
    cenasAtuais = cenas;
    cancelarAnimacao = window.animarDados3D(cenas, animacaoAtivada, { ficha, painel, area: areaDados });
  });

  function jogarArmadura() {
    const armadura = equipamentos.armaduraEquipada();
    if (!armadura) {
      mostrarErro("Equipe uma armadura para rolar seus dados.");
      return;
    }
    if (!progressaoFicha.nivelValido(nivelPersonagem.value)) {
      mostrarErro("O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.");
      return;
    }
    let rolagem;
    try {
      rolagem = equipamentosFicha.rolarDano(equipamentosFicha.dadosCombinadosLegados(armadura));
    } catch (erro) {
      if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
      mostrarErro(`Dados da armadura inválidos: ${erro.message} Corrija-os no cadastro da armadura.`);
      return;
    }
    if (!rolagem.dados.length) {
      mostrarErro("A armadura equipada não possui dados de dano ou cura cadastrados.");
      return;
    }
    const calculo = progressaoFicha.calcularDadosDano(Number(nivelPersonagem.value), rolagem.dados);
    const conteudo = document.createDocumentFragment();
    const totais = document.createElement("div");
    totais.className = "totais-rolagem";
    const total = criarTotal("Total da armadura", "total-dano");
    total.operacao.textContent = calculo.criticos.length ? `${calculo.soma} × 2 =` : "";
    total.valor.textContent = calculo.total;
    totais.append(total.caixa);
    const descricao = document.createElement("p");
    descricao.textContent = `Armadura: ${armadura.nome || "Sem nome"} · Dados: ${rolagem.dados.map((dado) => dado.valor).join(" + ")}${calculo.criticos.length ? " (crítico)" : ""}`;
    const lista = document.createElement("ul");
    lista.className = "dados-dano-rolados";
    const cenas = criarCenasDano(rolagem.dados, new Set(calculo.criticos), lista);
    conteudo.append(totais, descricao, lista);
    mostrarResultado(conteudo);
    cenasAtuais = cenas;
    cancelarAnimacao = window.animarDados3D(cenas, animacaoAtivada, { ficha, painel, area: areaDados });
  }

  document.querySelector(".rolar-armadura").addEventListener("click", jogarArmadura);

  function jogar(botoes) {
    // A lógica de regras calcula os resultados; os canvases apenas apresentam os números já sorteados.
    const dados = botoes.map((botao) => {
      const lados = Number(botao.value);
      return {
        nome: botao.dataset.nome,
        ataque: Boolean(botao.closest(".grade-pericias")) && ["pontaria", "luta", "bruxaria"].includes(botao.name),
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

    if (!progressaoFicha.nivelValido(nivelPersonagem.value)) {
      const mensagem = document.createElement("p");
      mensagem.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
      mostrarResultado(mensagem);
      return false;
    }

    const conteudo = document.createDocumentFragment();
    const lista = document.createElement("ul");
    const cenas = [];
    const nivelRolagem = Number(nivelPersonagem.value);

    dados.forEach((dado, grupo) => {
      const quantidade = progressaoFicha.quantidadeDados(dado.lados);
      for (let indice = 1; indice <= quantidade; indice += 1) {
        const valor = Math.floor(Math.random() * dado.lados) + 1;
        const item = document.createElement("li");
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 120;
        canvas.setAttribute("aria-hidden", "true");
        const texto = document.createElement("span");
        const descricao = dado.lados === 2 ? "moeda" : `${quantidade}d${dado.lados}, dado ${indice}/${quantidade}`;
        texto.textContent = `${dado.nome} (${descricao}): ${valor}`;
        item.append(canvas, texto);
        lista.append(item);
        cenas.push({ canvas, lados: dado.lados, valor, grupo });
      }
    });

    const grupos = dados.map((dado, indice) => cenas.filter((cena) => cena.grupo === indice));
    const calculoAtaque = dados.some((dado) => dado.ataque)
      ? progressaoFicha.calcularDano(nivelRolagem, grupos, 0)
      : null;
    const critico = Boolean(calculoAtaque && calculoAtaque.criticos.length);
    const calculo = progressaoFicha.calcularRolagem(nivelRolagem, cenas, critico);
    calculo.indices.forEach((indice) => {
      const item = lista.children[indice];
      item.classList.add("dado-contabilizado");
      item.querySelector("span").textContent += " (considerado)";
    });
    const totais = document.createElement("div");
    totais.className = "totais-rolagem";
    const total = criarTotal("Resultado do teste", "total-teste");
    total.operacao.textContent = critico ? `${calculo.soma + calculo.bonus} × 2 =` : "";
    total.valor.textContent = calculo.total;
    totais.append(total.caixa);
    const resultadoDano = calculoAtaque ? criarTotal("Dano total", "total-dano") : null;
    if (resultadoDano) totais.append(resultadoDano.caixa);
    const resultadoCura = calculoAtaque ? criarTotal("Cura do ritual", "total-cura") : null;
    if (resultadoCura) {
      resultadoCura.caixa.hidden = true;
      totais.append(resultadoCura.caixa);
    }
    conteudo.append(totais);
    const detalhes = document.createElement("p");
    detalhes.textContent = `Maiores dados: ${calculo.indices.map((indice) => cenas[indice].valor).join(" + ")} = ${calculo.soma} · Bônus de passo: +${calculo.bonus}`;
    conteudo.append(detalhes);

    if (calculoAtaque) {
      calculoAtaque.criticos.forEach(({ grupo, indices }) => {
        indices.forEach((indice) => {
          const cena = grupos[grupo][indice];
          cena.critico = true;
          const item = lista.children[cenas.indexOf(cena)];
          item.classList.add("dado-critico");
          item.querySelector("span").textContent += " (crítico)";
        });
      });

      const secaoDano = document.createElement("section");
      secaoDano.className = "resultado-dano";
      const titulo = document.createElement("h3");
      titulo.textContent = critico ? "Ataque crítico!" : "Dano do ataque";
      const label = document.createElement("label");
      label.textContent = "Arma ou ritual ";
      const seletor = document.createElement("select");
      seletor.setAttribute("aria-label", "Arma ou ritual usado no ataque");
      seletor.add(new Option("Nenhum (+0)", ""));
      const itens = equipamentos.listarAtaque();
      itens.forEach((item, indice) => {
        seletor.add(new Option(`${item.tipo}: ${item.nome || "Sem nome"}`, String(indice)));
      });
      label.append(seletor);
      const detalhesDano = document.createElement("p");
      const listaDadosDano = document.createElement("ul");
      listaDadosDano.className = "dados-dano-rolados";
      const detalhesEquipamento = document.createElement("div");
      detalhesEquipamento.className = "detalhes-ritual";
      const rolagensEquipamento = new Map();

      function atualizarCenas(cenasDano = [], animar = false) {
        pararAnimacao();
        cenasAtuais = [...cenas, ...cenasDano];
        cancelarAnimacao = window.animarDados3D(cenasAtuais, animar && animacaoAtivada,
          { ficha, painel, area: areaDados, somenteDano: true });
      }

      function atualizarDano(atualizarVisualizacao = true) {
        const item = seletor.value === "" ? null : itens[Number(seletor.value)];
        detalhesEquipamento.replaceChildren();
        listaDadosDano.replaceChildren();
        let configuracao = { bonusAtaque: 0, bonusDano: 0, bonusCura: 0, temDano: false, temCura: false };
        let rolagens = { dano: { dados: [], total: 0 }, cura: { dados: [], total: 0 } };
        let novosDados = false;
        try {
          if (item) {
            configuracao = equipamentosFicha.dadosRolagem(item, item.tipo);
            if (!rolagensEquipamento.has(seletor.value)) {
              const dano = equipamentosFicha.rolarDano(configuracao.dano);
              const cura = equipamentosFicha.rolarDano(configuracao.cura);
              rolagensEquipamento.set(seletor.value, { dano, cura });
              novosDados = true;
            }
            rolagens = rolagensEquipamento.get(seletor.value);
          }
        } catch (erro) {
          if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
          detalhesDano.textContent = `Dados ou bônus inválidos: ${erro.message} Corrija-os no cadastro e faça uma nova rolagem de ataque.`;
          resultadoDano.caixa.hidden = true;
          resultadoCura.caixa.hidden = true;
          if (atualizarVisualizacao) atualizarCenas();
          return;
        }
        resultadoDano.caixa.hidden = false;
        resultadoCura.caixa.hidden = !configuracao.temCura;
        const dano = progressaoFicha.calcularDano(nivelRolagem, grupos, configuracao.bonusAtaque);
        const calculoDados = progressaoFicha.calcularDadosDano(nivelRolagem, rolagens.dano.dados);
        const calculoCura = progressaoFicha.calcularDadosDano(nivelRolagem, rolagens.cura.dados);
        const cenasDano = [
          ...criarCenasDano(rolagens.dano.dados, new Set(calculoDados.criticos), listaDadosDano),
          ...criarCenasDano(rolagens.cura.dados, new Set(calculoCura.criticos), listaDadosDano, true)
        ];
        const parcelas = dano.maiores.map((indices, grupo) =>
          `${dados[grupo].nome}: ${indices.map((indice) => grupos[grupo][indice].valor).join(" + ")}`);
        const descreverDados = (nome, rolagem, calculo, bonus) =>
          ` · ${nome}: ${rolagem.dados.map((dado) => dado.valor).join(" + ") || "0"}${calculo.criticos.length ? ` × 2 = ${calculo.total} (crítico)` : ""} + ${bonus}`;
        detalhesDano.textContent = `${parcelas.join(" · ")} · Bônus de ataque: +${configuracao.bonusAtaque} · Nível: +${dano.bonusNivel}`
          + (configuracao.temDano ? descreverDados("Dano do equipamento", rolagens.dano, calculoDados, configuracao.bonusDano) : "")
          + (configuracao.temCura ? descreverDados("Cura do ritual", rolagens.cura, calculoCura, configuracao.bonusCura) : "");
        const ataqueTexto = dano.criticos.length ? `(${dano.danoBase} × 2)` : String(dano.total);
        resultadoDano.operacao.textContent = dano.criticos.length || calculoDados.criticos.length
          ? `${ataqueTexto} + ${calculoDados.total} + ${configuracao.bonusDano} =` : "";
        resultadoDano.valor.textContent = dano.total + calculoDados.total + configuracao.bonusDano;
        resultadoCura.operacao.textContent = calculoCura.criticos.length ? `(${calculoCura.soma} × 2) + ${configuracao.bonusCura} =` : "";
        resultadoCura.valor.textContent = configuracao.temCura ? calculoCura.total + configuracao.bonusCura : "";
        if (item) {
          Object.entries(item).forEach(([campo, valor]) => {
            if (campo === "tipo" || valor === undefined || valor === null || valor === "") return;
            const linha = document.createElement("p");
            linha.textContent = `${campo}: ${typeof valor === "object" ? JSON.stringify(valor) : valor}`;
            detalhesEquipamento.append(linha);
          });
        }
        if (atualizarVisualizacao) atualizarCenas(cenasDano, novosDados);
      }

      seletor.addEventListener("change", () => atualizarDano());
      secaoDano.append(titulo, label, detalhesDano, listaDadosDano, detalhesEquipamento);
      conteudo.append(secaoDano);
      atualizarDano(false);
    }
    conteudo.append(lista);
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
    if (valorNpcOculto(botao)) return;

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
    if (valorNpcOculto(botao)) return;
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
    if (valorNpcOculto(botao)) return;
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
