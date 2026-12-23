(() => {
  const ficha = document.querySelector(".cartao-ficha");
  const painel = document.querySelector(".painel-rolagem");
  const areaDados = document.querySelector(".area-animacao-dados");
  const resultado = document.querySelector(".resultado-rolagem");
  const statusSelecao = document.querySelector("#status-selecao-dados");
  const acoesSelecao = document.querySelector(".acoes-selecao-dados");
  const contagemSelecao = document.querySelector(".contagem-selecao-dados");
  const statusConsultaHabilidades = document.querySelector(".status-consulta-habilidades");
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
  const valorEfeitoContinuo = document.querySelector("#valor-efeito-continuo");
  const statusDanoContinuo = document.querySelector("#status-dano-continuo");
  const textoPenalidade = (valor) => valor ? ` ${valor > 0 ? "−" : "+"} ${Math.abs(valor)} (condições)` : "";
  const botaoConsequencia = document.querySelector(".rolar-consequencia");
  const botaoCondicoes = document.querySelector(".abrir-condicoes-recurso");
  const painelCondicoes = document.querySelector("#condicoes-recurso");
  const condicaoRecurso = document.querySelector("#condicao-recurso");
  const duracaoCondicao = document.querySelector("#duracao-condicao-recurso");
  for (let turnos = 1; turnos <= 100; turnos++) duracaoCondicao.add(new Option(String(turnos), String(turnos)));
  const chaveAnimacao = "ficha-rpg-animacao-dados";
  const selecionados = new Set();
  const habilidadesSelecionadas = new Set();
  const consultasHabilidades = new Map();
  const avisosHabilidades = new Map();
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
    habilidadesSelecionadas.forEach((habilidade) => {
      habilidade.classList.remove("habilidade-selecionada");
      habilidade.removeAttribute("aria-selected");
    });
    habilidadesSelecionadas.clear();
    avisosHabilidades.clear();
    ficha.querySelectorAll(".bonus-habilidade-destacado").forEach((elemento) => elemento.classList.remove("bonus-habilidade-destacado"));
    modoToque = false;
    acoesSelecao.hidden = true;
    document.body.classList.remove("selecionando-dados");
    document.body.style.removeProperty("--espaco-selecao-dados");
    document.documentElement.style.removeProperty("--deslocamento-furtividade");
  }

  function atualizarEspacoSelecao() {
    if (acoesSelecao.hidden) return;
    const retangulo = acoesSelecao.getBoundingClientRect();
    const espaco = retangulo.height + window.innerHeight - retangulo.bottom + 12;
    document.body.style.setProperty("--espaco-selecao-dados", `${Math.ceil(espaco)}px`);
    document.body.classList.add("selecionando-dados");
    document.documentElement.style.setProperty("--deslocamento-furtividade", `${Math.ceil(retangulo.height + 8)}px`);
  }

  window.addEventListener("resize", atualizarEspacoSelecao);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(atualizarEspacoSelecao);
  }

  function pararAnimacao() {
    if (cancelarAnimacao) cancelarAnimacao();
    cancelarAnimacao = null;
  }

  function mostrarResultado(conteudo, titulo = "Rolagem de dados") {
    pararAnimacao();
    cenasAtuais = [];
    if (painel.hidden) simbolosPopups.sortear(painel);
    painel.hidden = false;
    painel.querySelector(".cabecalho-rolagem strong").textContent = titulo;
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
      linha.classList.toggle("dado-invalido", Boolean(dado.invalido));
      texto.textContent = `${cura ? "Cura" : "Dano"} (d${dado.lados}): ${dado.invalido ? `${dado.original} (anulado pelo medo; vale 0)` : dado.valor}${criticoDado ? " (crítico)" : ""}`;
      linha.append(canvas, texto);
      lista.append(linha);
      return { ...dado, canvas, dano: !cura, cura, critico: criticoDado };
    });
  }

  const cenasParaAnimacao = (cenas) => cenas.map((cena) => cena.invalido ? { ...cena, valor: cena.original } : cena);
  function mostrarMedo(conteudo, medo) {
    if (!medo) return [];
    const lista = document.createElement("ul");
    const item = document.createElement("li");
    item.className = "dado-medo";
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 120;
    canvas.setAttribute("aria-hidden", "true");
    const texto = document.createElement("span");
    texto.textContent = `Dado de medo (d20): ${medo.valor} · dados menores são anulados.`;
    item.append(canvas, texto);
    lista.append(item);
    conteudo.append(lista);
    return [{ canvas, lados: 20, valor: medo.valor }];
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

  function habilidadeNpcOculta(habilidade) {
    if (!document.body.classList.contains("ficha-npc-valores-ocultos")) return false;
    return [...habilidade.querySelectorAll("output"), ...ficha.querySelectorAll(
      '.metadado-nivel output, .metadado-classe output, .metadado-subclasse output'
    )].some((campo) => valorNpcOculto(campo));
  }

  function criarAplicacaoCura(valor, estado) {
    const container = document.createElement("div");
    container.className = "aplicacao-cura";
    const label = document.createElement("label");
    const escolha = document.createElement("input");
    escolha.type = "checkbox";
    label.append(escolha, document.createTextNode(" A cura é para meu personagem"));
    const status = document.createElement("span");
    status.setAttribute("role", "status");
    if (estado.aplicada) {
      escolha.checked = true;
      escolha.disabled = true;
      status.textContent = "Cura já aplicada.";
    }
    escolha.addEventListener("change", () => {
      if (!escolha.checked || estado.aplicada) return;
      const atual = ficha.querySelector('[name="vida-atual"]');
      const maximo = ficha.querySelector('[name="vida-maxima"]');
      if (valorNpcOculto(atual) || valorNpcOculto(maximo)) {
        escolha.checked = false;
        status.textContent = "Revele a vida atual e máxima do NPC antes de aplicar a cura.";
        return;
      }
      let novoValor;
      try {
        novoValor = progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, valor, "cura");
      } catch (erro) {
        if (!(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
        escolha.checked = false;
        status.textContent = erro.message;
        return;
      }
      estado.aplicada = true;
      escolha.disabled = true;
      atual.value = String(novoValor);
      atual.dispatchEvent(new Event("input", { bubbles: true }));
      status.textContent = `Cura aplicada. Vida atual: ${novoValor}.`;
    });
    container.append(label, status);
    return container;
  }

  function abrirDanoContinuo(recurso) {
    // Mantém a configuração de dados de vida e sanidade separada durante a sessão.
    recursoContinuo = recurso;
    const ehVida = recurso === "vida";
    tituloDanoContinuo.textContent = ehVida ? "Dano ou cura de vida" : "Dano ou cura de sanidade";
    if (botaoConsequencia) botaoConsequencia.textContent = ehVida ? "Rolar teste de morte" : "Rolar loucura";
    descricaoDanoContinuo.textContent = ehVida
      ? "Informe um valor ou selecione os dados do efeito recebido na vida."
      : "Informe um valor ou selecione os dados do efeito recebido na sanidade.";
    const configuracao = dadosContinuos.get(recurso);
    tipoEfeitoContinuo.value = configuracao.tipoEfeito;
    valorEfeitoContinuo.value = "";
    seletorDadosContinuo.replaceChildren(criarCampoDadosDano(configuracao, () => {
      statusDanoContinuo.textContent = "";
    }));
    statusDanoContinuo.textContent = "";
    painelCondicoes.hidden = true;
    botaoCondicoes.setAttribute("aria-expanded", "false");
    atualizarCondicoesRecurso();
    simbolosPopups.sortear(dialogoDanoContinuo);
    dialogoDanoContinuo.showModal();
    tipoEfeitoContinuo.focus();
  }

  function atualizarCondicoesRecurso() {
    const selecionada = condicaoRecurso.value;
    condicaoRecurso.replaceChildren(new Option("Selecione uma condição", ""));
    const dominio = recursoContinuo === "vida" ? "fisico" : "mental";
    for (const [valor, rotulo] of equipamentosFicha.condicoes.slice(1)) {
      const regra = combateSolo.efeitosCondicao[valor];
      if (regra && (regra.dominio === dominio || regra.dominio === "ambos" || !regra.dominio)) {
        condicaoRecurso.add(new Option(rotulo, valor));
      }
    }
    if ([...condicaoRecurso.options].some((opcao) => opcao.value === selecionada)) condicaoRecurso.value = selecionada;
  }
  botaoCondicoes.addEventListener("click", () => {
    painelCondicoes.hidden = !painelCondicoes.hidden;
    botaoCondicoes.setAttribute("aria-expanded", String(!painelCondicoes.hidden));
    if (!painelCondicoes.hidden) condicaoRecurso.focus();
  });
  document.querySelector(".confirmar-condicao-recurso").addEventListener("click", () => {
    try {
      consequenciasFicha.aplicarCondicao(condicaoRecurso.value, Number(duracaoCondicao.value));
      const regra = combateSolo.efeitosCondicao[condicaoRecurso.value];
      const acompanhamento = ["mov", "bloqueia", "perdeTurno", "alcance1", "aleatorio", "surdo"]
        .some((campo) => regra[campo]);
      statusDanoContinuo.textContent = "Condição aplicada. Você pode removê-la ou avançar seus turnos na gaveta de consequências."
        + (acompanhamento ? " Fora da cena de combate, acompanhe manualmente as restrições de movimento e ação." : "");
    } catch (erro) {
      statusDanoContinuo.textContent = erro.message;
    }
  });
  regrasCatalogo.assinar(() => { if (dialogoDanoContinuo.open) atualizarCondicoesRecurso(); });

  tipoEfeitoContinuo.addEventListener("change", () => {
    dadosContinuos.get(recursoContinuo).tipoEfeito = tipoEfeitoContinuo.value;
    statusDanoContinuo.textContent = "";
  });
  valorEfeitoContinuo.addEventListener("input", () => {
    statusDanoContinuo.textContent = "";
  });
  document.querySelectorAll(".acionar-dado-continuo").forEach((botao) => {
    botao.addEventListener("click", (evento) => {
      evento.preventDefault();
      abrirDanoContinuo(botao.dataset.recurso);
    });
  });
  document.querySelector(".fechar-dano-continuo").addEventListener("click", () => dialogoDanoContinuo.close());
  botaoConsequencia?.addEventListener("click", () => {
    try {
      consequenciasFicha.rolar(recursoContinuo === "vida" ? "vida" : "sanidade");
      dialogoDanoContinuo.close();
    } catch (erro) { statusDanoContinuo.textContent = erro.message; }
  });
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
    const manual = evento.submitter && evento.submitter.value === "manual";
    let rolagem = null;
    let calculo;
    try {
      progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, 0, tipoEfeito);
      if (manual) {
        const entrada = valorEfeitoContinuo.value;
        const quantidade = Number(entrada);
        if (!/^\d+$/.test(entrada) || !Number.isSafeInteger(quantidade)) {
          statusDanoContinuo.textContent = "Informe um valor inteiro maior ou igual a zero.";
          return;
        }
        calculo = { total: quantidade };
      } else {
        if (!progressaoFicha.nivelValido(nivelPersonagem.value)) {
          statusDanoContinuo.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
          return;
        }
        rolagem = equipamentosFicha.rolarDano(expressao);
        if (!rolagem.dados.length) {
          statusDanoContinuo.textContent = "Informe pelo menos um dado para rolar.";
          return;
        }
        calculo = progressaoFicha.calcularDadosDano(Number(nivelPersonagem.value), rolagem.dados);
      }
    } catch (erro) {
      if (!(erro instanceof equipamentosFicha.ErroDadosDano) && !(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
      statusDanoContinuo.textContent = erro.message;
      return;
    }
    const ehVida = recursoContinuo === "vida";
    const cura = tipoEfeito === "cura";
    const valorAnterior = Number(atual.value);
    atual.value = progressaoFicha.aplicarEfeitoRecurso(atual.value, maximo.value, calculo.total, tipoEfeito);
    atual.dispatchEvent(new Event("input", { bubbles: true }));
    const conteudo = document.createDocumentFragment();
    const totais = document.createElement("div");
    totais.className = "totais-rolagem";
    const total = criarTotal(`${cura ? "Cura" : "Dano"} de ${ehVida ? "vida" : "sanidade"}`,
      cura ? "total-cura" : "total-dano");
    if (rolagem) {
      total.operacao.textContent = calculo.criticos.length
        ? `${calculo.soma} × 2 =` : rolagem.dados.map((dado) => dado.valor).join(" + ");
    }
    total.valor.textContent = calculo.total;
    totais.append(total.caixa);
    const detalhes = document.createElement("p");
    const nomeRecurso = ehVida ? "Vida" : "Sanidade";
    detalhes.textContent = valorNpcOculto(atual)
      ? `${nomeRecurso} atualizada`
      : `${nomeRecurso}: ${valorAnterior} → ${atual.value}`;
    if (rolagem) detalhes.textContent += ` · ${expressao}`;
    conteudo.append(totais, detalhes);
    let cenas;
    if (rolagem) {
      const lista = document.createElement("ul");
      lista.className = "dados-dano-rolados";
      cenas = criarCenasDano(rolagem.dados, new Set(calculo.criticos), lista, cura);
      conteudo.append(lista);
    }
    dialogoDanoContinuo.close();
    mostrarResultado(conteudo, manual ? "Efeito aplicado" : "Rolagem de dados");
    if (rolagem) {
      cenasAtuais = cenas;
      cancelarAnimacao = window.animarDados3D(cenas, animacaoAtivada, { ficha, painel, area: areaDados });
    }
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
    const condicoes = consequenciasFicha.coletar().efeitosAplicados || [];
    const desconhecida = condicoes.find((condicao) => !Object.hasOwn(combateSolo.efeitosCondicao, condicao.tipo));
    if (desconhecida) {
      mostrarErro(`A condição "${desconhecida.tipo}" está indisponível no catálogo deste dispositivo.`);
      return;
    }
    const medo = combateSolo.penalidadesDe({ condicoes }).medo ? rolagemPura.rolarMedo() : null;
    rolagemPura.invalidarPeloMedo(rolagem.dados, medo);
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
    conteudo.append(totais, descricao);
    const cenasMedo = mostrarMedo(conteudo, medo);
    conteudo.append(lista);
    mostrarResultado(conteudo);
    cenasAtuais = [...cenasMedo, ...cenas];
    cancelarAnimacao = window.animarDados3D(cenasParaAnimacao(cenasAtuais), animacaoAtivada, { ficha, painel, area: areaDados });
  }

  document.querySelector(".rolar-armadura").addEventListener("click", jogarArmadura);

  function prepararHabilidades(elementos, dados = []) {
    const principais = prepararSelecionadas(elementos);
    const nomesDados = dados.map((dado) => dado.nome);
    const ataque = dados.some((dado) => dado.ataque);
    const jaUsadas = new Set(elementos);
    const automaticas = [];
    for (const elemento of interfaceHabilidades.listarAtivas()) {
      if (jaUsadas.has(elemento) || habilidadeNpcOculta(elemento)) continue;
      try {
        const [poder] = prepararSelecionadas([elemento]);
        if (principais.some((outro) => habilidadesFicha.normalizarNome(outro.nome) === habilidadesFicha.normalizarNome(poder.nome))) continue;
        if (habilidadesFicha.persistenteCompativel(poder.efetiva, nomesDados, ataque)) automaticas.push(poder);
      } catch (erro) {
        // Habilidade ativa incompleta não deve impedir a rolagem.
      }
    }
    return [...principais, ...automaticas];
  }

  function prepararSelecionadas(elementos) {
    const classe = ficha.querySelector('[name="classe"]').value;
    const subclasse = ficha.querySelector('[name="subclasse"]').value;
    const nivel = nivelPersonagem.value;
    const nomesSelecionados = new Set();
    return elementos.map((elemento) => {
      const nome = elemento.querySelector(".nome-habilidade output").value.trim();
      const nomeNormalizado = habilidadesFicha.normalizarNome(nome);
      if (nomesSelecionados.has(nomeNormalizado)) throw new Error(`A habilidade ${nome} foi selecionada mais de uma vez.`);
      nomesSelecionados.add(nomeNormalizado);
      const custoTexto = String(interfaceHabilidades.custoBase(elemento)).trim();
      const custoEncontrado = /^(\d+)\s*(?:pd)?$/i.exec(custoTexto);
      const passiva = /^passiv[ao]$/i.test(custoTexto);
      const detalhes = interfaceHabilidades.detalhesParaRolagem(elemento);
      if (!nome || (!custoEncontrado && !passiva && (custoTexto || !progressaoClasses.possuiPoderEstruturado(detalhes)))) {
        throw new Error("Informe o nome e um custo inteiro em PD para cada habilidade selecionada.");
      }
      const custo = passiva ? 0 : custoEncontrado ? Number(custoEncontrado[1]) : undefined;
      if (custo !== undefined && !Number.isSafeInteger(custo)) throw new Error(`Custo inválido para ${nome}.`);
      const efetiva = progressaoClasses.habilidade(nome, classe, subclasse, nivel,
        { ...detalhes, ...(custo === undefined ? {} : { custo }) });
      for (const campo of ["bonusPericia", "bonusAtributo"]) {
        const bonus = efetiva && efetiva[campo];
        if (bonus && bonus.bonus !== undefined && (!Number.isSafeInteger(Number(bonus.bonus)) || Number(bonus.bonus) < 0)) {
          throw new Error(`Bônus inválido em ${nome}.`);
        }
      }
      const configuracao = efetiva && (efetiva.isDano !== undefined || efetiva.isCura !== undefined)
        ? equipamentosFicha.dadosRolagem(efetiva, "Ritual")
        : { dano: "", cura: "", bonusDano: 0, bonusCura: 0, temDano: false, temCura: false };
      equipamentosFicha.interpretarDano(configuracao.dano);
      equipamentosFicha.interpretarDano(configuracao.cura);
      const ativa = interfaceHabilidades.estaAtiva(elemento);
      return { nome, custo: ativa ? 0 : efetiva ? efetiva.custo : custo, efetiva, configuracao, ativa };
    });
  }

  function tornarGuardavel(item, lados, valor) {
    item.classList.add("dado-guardavel");
    item.setAttribute("role", "button");
    item.tabIndex = 0;
    item.setAttribute("aria-pressed", "false");
    item.title = "Clique para guardar este dado de Furtividade";
    const guardar = () => {
      if (item.getAttribute("aria-pressed") === "true") return;
      if (furtividade.guardar({ lados, valor })) {
        item.setAttribute("aria-pressed", "true");
        item.title = "Dado guardado";
      } else {
        item.title = "Limite de 6 dados guardados atingido";
        item.setAttribute("aria-live", "polite");
        item.querySelector("span").textContent += " (limite de 6 dados guardados atingido)";
      }
    };
    item.addEventListener("click", guardar);
    item.addEventListener("keydown", (evento) => {
      if (evento.key !== "Enter" && evento.key !== " ") return;
      evento.preventDefault();
      guardar();
    });
  }

  const normalizarNome = (nome) => nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  let dialogoAssimilacoes;
  let listaCondicoes;
  function prepararDialogoAssimilacoes() {
    if (dialogoAssimilacoes) return;
    dialogoAssimilacoes = document.createElement("dialog");
    dialogoAssimilacoes.className = "menu-ficha-dialog dialogo-condicoes-assimilacao";
    dialogoAssimilacoes.setAttribute("aria-labelledby", "titulo-condicoes-assimilacao");
    dialogoAssimilacoes.innerHTML = '<form method="dialog" class="menu-ficha-dialog-conteudo"><button type="button" class="menu-ficha-dialog-fechar" aria-label="Cancelar rolagem">×</button><h2 id="titulo-condicoes-assimilacao">Assimilações para esta rolagem</h2><p class="menu-ficha-dialog-descricao">Marque as mutações cujas condições estão satisfeitas; seus bônus e dados entram na rolagem.</p><ul class="lista-condicoes-assimilacao"></ul><div class="menu-ficha-dialog-acoes"><button type="submit" value="jogar" class="menu-ficha-dialog-confirmar">Jogar dados</button></div></form>';
    document.body.append(dialogoAssimilacoes);
    listaCondicoes = dialogoAssimilacoes.querySelector("ul");
    dialogoAssimilacoes.querySelector(".menu-ficha-dialog-fechar").addEventListener("click", () => dialogoAssimilacoes.close("cancelar"));
    dialogoAssimilacoes.addEventListener("click", (evento) => {
      if (evento.target === dialogoAssimilacoes) dialogoAssimilacoes.close("cancelar");
    });
  }

  // Mutações com condição de uso (ex.: estar na água) só entram na rolagem se o jogador confirmar que a condição vale.
  function escolherAssimilacoes(candidatas, aoConfirmar) {
    prepararDialogoAssimilacoes();
    listaCondicoes.replaceChildren(...candidatas.map((carta, indice) => {
      const item = document.createElement("li");
      const rotulo = document.createElement("label");
      const caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.value = carta.id;
      caixa.id = `condicao-assimilacao-${indice}`;
      const titulo = document.createElement("strong");
      titulo.textContent = `${carta.nome} (nível ${carta.nivel})`;
      const condicao = document.createElement("span");
      condicao.textContent = `Condição: ${carta.condicao}`;
      const efeito = document.createElement("small");
      efeito.textContent = carta.texto;
      rotulo.append(caixa, titulo, condicao, efeito);
      item.append(rotulo);
      return item;
    }));
    dialogoAssimilacoes.addEventListener("close", () => {
      if (dialogoAssimilacoes.returnValue !== "jogar") return;
      aoConfirmar([...listaCondicoes.querySelectorAll("input:checked")].map((caixa) => caixa.value));
    }, { once: true });
    dialogoAssimilacoes.returnValue = "";
    dialogoAssimilacoes.showModal();
  }

  function jogar(botoes, habilidades = [], ativas = null, aoJogar = () => {}) {
    const condicaoIndisponivel = (consequenciasFicha.coletar().efeitosAplicados || [])
      .find((condicao) => !Object.hasOwn(combateSolo.efeitosCondicao, condicao.tipo));
    if (condicaoIndisponivel) {
      mostrarErro(`A condição "${condicaoIndisponivel.tipo}" está indisponível no catálogo deste dispositivo.`);
      return false;
    }
    if (ativas === null && !botoes.some(valorNpcOculto) && !habilidades.some(habilidadeNpcOculta)) {
      const candidatas = assimilacoesFicha.condicionais(assimilacoes.coletar(), botoes.map((botao) => normalizarNome(botao.dataset.nome)));
      if (candidatas.length) {
        escolherAssimilacoes(candidatas, (ids) => { if (jogar(botoes, habilidades, ids)) aoJogar(); });
        return "pendente";
      }
    }

    // A lógica de regras calcula os resultados; os canvases apenas apresentam os números já sorteados.
    if (botoes.some(valorNpcOculto) || habilidades.some(habilidadeNpcOculta)) {
      mostrarErro("Revele os valores selecionados do NPC antes de fazer a rolagem.");
      return false;
    }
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
      mensagem.textContent = `${invalido.nome}: o valor do dado deve ser par entre 4 e 20.`;
      mostrarResultado(mensagem);
      return false;
    }

    try {
      const carga = inventario.coletar();
      const armaduras = equipamentos.coletar();
      const efeitosAssimilacoes = assimilacoesFicha.efeitos(assimilacoes.coletar(), ativas || []);
      dados.forEach((dado) => {
        dado.lados = inventarioFicha.dadoComPenalidade(dado.lados, dado.nome, carga, armaduras);
        dado.ladosBase = dado.lados;
        dado.bonusArmadura = inventarioFicha.bonusArmadura(dado.nome, armaduras, carga.rig);
        const chave = dado.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        if (typeof consequenciasFicha !== "undefined") {
          dado.lados = Math.max(2, dado.lados - 2 * consequenciasRpg.passos(consequenciasFicha.coletar().condicoes, chave));
        }
        dado.bonusAssimilacao = efeitosAssimilacoes.pericias[chave] || 0;
        dado.dadosAssimilacao = efeitosAssimilacoes.dados[chave] || 0;
      });
    } catch (erro) {
      mostrarErro(`Não foi possível aplicar a carga do inventário: ${erro.message}`);
      return false;
    }

    if (!progressaoFicha.nivelValido(nivelPersonagem.value)) {
      const mensagem = document.createElement("p");
      mensagem.textContent = "O nível deve ser um número inteiro maior ou igual a 1 para jogar os dados.";
      mostrarResultado(mensagem);
      return false;
    }

    let poderes;
    let restanteSanidade;
    const sanidade = ficha.querySelector('[name="determinacao-atual"]');
    const sanidadeMaxima = ficha.querySelector('[name="determinacao-maxima"]');
    try {
      poderes = prepararHabilidades(habilidades, dados);
      const custoTotal = poderes.reduce((soma, poder) => soma + poder.custo, 0);
      if (!Number.isSafeInteger(custoTotal)) throw new Error("O custo total das habilidades é inválido.");
      if (poderes.some((poder) => !poder.ativa)) {
        progressaoFicha.aplicarEfeitoRecurso(sanidade.value, sanidadeMaxima.value, 0, "dano");
        if (custoTotal > Number(sanidade.value)) throw new Error(`Sanidade insuficiente: são necessários ${custoTotal} PD.`);
        restanteSanidade = progressaoFicha.aplicarEfeitoRecurso(sanidade.value, sanidadeMaxima.value, custoTotal, "dano");
      }
    } catch (erro) {
      mostrarErro(erro.message);
      return false;
    }

    const conteudo = document.createDocumentFragment();
    const lista = document.createElement("ul");
    const cenas = [];
    const nivelRolagem = Number(nivelPersonagem.value);

    const consequencias = consequenciasFicha.coletar();
    const efeitosConsequencias = consequenciasRpg.efeitos(consequencias.condicoes);
    const penalidadesCondicoes = combateSolo.penalidadesDe({ condicoes: consequencias.efeitosAplicados || [] });
    const medo = penalidadesCondicoes.medo ? rolagemPura.rolarMedo() : null;
    efeitosConsequencias.teste += penalidadesCondicoes.teste;
    efeitosConsequencias.dano += penalidadesCondicoes.dano;
    const basesDados = dados.map((dado) => Math.max(1, progressaoFicha.quantidadeDados(dado.ladosBase) + dado.dadosAssimilacao));
    const desvantagem = efeitosConsequencias?.desvantagemPercepcao && botoes.some((botao) => botao.name === "percepcao") ? 1 : 0;
    const sorteados = rolagemPura.rolarGrupos(dados.map((dado, grupo) => ({ lados: dado.lados, base: basesDados[grupo] })), window.ajusteDados.valor() - desvantagem);
    dados.forEach((dado, grupo) => {
      const quantidadeBase = basesDados[grupo];
      const { quantidade, valores } = sorteados[grupo];
      const resultados = valores.map((valor) => ({ lados: dado.lados, valor }));
      rolagemPura.invalidarPeloMedo(resultados, medo);
      resultados.forEach((resultadoDado, posicao) => {
        const { valor, original, invalido } = resultadoDado;
        const indice = posicao + 1;
        const item = document.createElement("li");
        const canvas = document.createElement("canvas");
        canvas.width = 120;
        canvas.height = 120;
        canvas.setAttribute("aria-hidden", "true");
        const texto = document.createElement("span");
        const descricao = dado.lados === 2 && quantidade === 1 ? "moeda" : `${quantidade}d${dado.lados}, dado ${indice}/${quantidade}`;
        texto.textContent = `${dado.nome} (${descricao}${dado.dadosAssimilacao ? `, ${dado.dadosAssimilacao > 0 ? "+" : ""}${dado.dadosAssimilacao} dado(s) de Assimilações` : ""}${rolagemPura.rotuloAjuste(indice, quantidadeBase, quantidade)}): ${invalido ? `${original} (anulado pelo medo; vale 0)` : valor}`;
        item.classList.toggle("dado-invalido", Boolean(invalido));
        item.append(canvas, texto);
        if (dado.nome === "Furtividade" && !invalido) tornarGuardavel(item, dado.lados, valor);
        lista.append(item);
        cenas.push({ canvas, ...resultadoDado, grupo });
      });
    });

    const grupos = dados.map((dado, indice) => cenas.filter((cena) => cena.grupo === indice));
    const calculoAtaque = dados.some((dado) => dado.ataque)
      ? progressaoFicha.calcularDano(nivelRolagem, grupos, 0)
      : null;
    const criticosTeste = progressaoFicha.identificarCriticos(nivelRolagem, grupos);
    const critico = criticosTeste.length > 0;
    const dadosFurtivos = calculoAtaque ? furtividade.consumirTodos() : [];
    const bonusFurtivo = dadosFurtivos.reduce((soma, dado) => soma + dado.valor, 0);
    const textoFurtivo = dadosFurtivos.length ? ` + ${bonusFurtivo} (Furtividade guardada: ${dadosFurtivos.map((dado) => dado.valor).join(" + ")})` : "";
    const calculo = cenas.length ? progressaoFicha.calcularRolagem(nivelRolagem, cenas, critico) : null;
    if (calculo) calculo.indices.forEach((indice) => {
      const item = lista.children[indice];
      if (!cenas[indice].invalido) {
        item.classList.add("dado-contabilizado");
        item.querySelector("span").textContent += " (considerado)";
      }
    });
    const totais = document.createElement("div");
    totais.className = "totais-rolagem";
    let resultadoTeste = 0;
    let atualizarTeste = () => {};
    const atualizadoresPoderes = [];
    const curasHabilidades = [];
    if (calculo) {
      const parcelasBonus = poderes.flatMap((poder) => ["bonusPericia", "bonusAtributo"].flatMap((campo) => {
        const bonus = poder.efetiva && poder.efetiva[campo];
        const nomes = bonus ? String(bonus.nome || "").split(/\s+ou\s+/i).map(habilidadesFicha.normalizarNome) : [];
        const dado = dados.find((entrada) => nomes.includes(habilidadesFicha.normalizarNome(entrada.nome)));
        return bonus && dado ? [{ nome: `${poder.nome} (${dado.nome})`, valor: Number(bonus.bonus || 0) }] : [];
      }));
      equipamentos.rituaisAtivos().forEach((ritual) => {
        try {
          parcelasBonus.push(...equipamentosFicha.bonusTeste(ritual, dados));
        } catch (erro) {
          if (!(erro instanceof equipamentosFicha.ErroDadosDano)) throw erro;
        }
      });
      dados.filter((dado) => dado.bonusArmadura).forEach((dado) => {
        parcelasBonus.push({ nome: `Armadura (${dado.nome})`, valor: dado.bonusArmadura });
      });
      dados.filter((dado) => dado.bonusAssimilacao).forEach((dado) => {
        parcelasBonus.push({ nome: `Assimilações (${dado.nome})`, valor: dado.bonusAssimilacao });
      });
      const total = criarTotal("Resultado do teste", "total-teste");
      const maiorPasso = Math.max(...dados.map((dado) => dado.lados));
      atualizarTeste = (bonusRitual = []) => {
        const todosBonus = [...parcelasBonus, ...bonusRitual];
        const penalidade = efeitosConsequencias?.teste || 0;
        const r = rolagemPura.totalTeste({ calculo, maiorPasso, parcelas: todosBonus, critico, bonusFurtivo, textoFurtivo, penalidade, minimo: 0 });
        resultadoTeste = r.total;
        total.operacao.textContent = penalidade ? `${r.texto.replace(/ =$/, "")}${textoPenalidade(penalidade)} =` : r.texto;
        total.valor.textContent = resultadoTeste;
        atualizadoresPoderes.forEach((atualizar) => atualizar());
      };
      atualizarTeste();
      totais.append(total.caixa);
    }
    const temDanoHabilidade = poderes.some((poder) => poder.configuracao.temDano);
    const resultadoDano = calculoAtaque || temDanoHabilidade ? criarTotal("Dano total", "total-dano") : null;
    let danoHabilidades = 0;
    const parcelasDanoHabilidades = [];
    const atualizarTotalHabilidades = () => {
      if (calculoAtaque || !resultadoDano) return;
      const penalidade = efeitosConsequencias?.dano || 0;
      resultadoDano.operacao.textContent = `${parcelasDanoHabilidades.join(" + ")}${textoPenalidade(penalidade)} =`;
      resultadoDano.valor.textContent = Math.max(0, danoHabilidades - penalidade);
    };
    if (resultadoDano) totais.append(resultadoDano.caixa);
    const resultadoCura = calculoAtaque ? criarTotal("Cura do ritual", "total-cura") : null;
    if (resultadoCura) {
      resultadoCura.caixa.hidden = true;
      totais.append(resultadoCura.caixa);
    }
    conteudo.append(totais);
    const detalhes = document.createElement("p");
    detalhes.textContent = calculo
      ? `Maiores dados: ${calculo.indices.map((indice) => `${cenas[indice].valor} (${dados[cenas[indice].grupo].nome}, d${cenas[indice].lados})`).join(" + ")} = ${calculo.soma} · Bônus do maior passo d${Math.max(...dados.map((dado) => dado.lados))}: +${calculo.bonus}`
      : "Habilidades selecionadas sem teste de perícia ou atributo.";
    conteudo.append(detalhes);
    const cenasMedo = mostrarMedo(conteudo, medo);

    const cenasHabilidades = [];
    poderes.forEach((poder) => {
      const secao = document.createElement("details");
      secao.className = "resultado-dano";
      secao.open = true;
      const titulo = document.createElement("summary");
      titulo.textContent = poder.ativa ? `${poder.nome} · persistente ativa · sem custo` : `${poder.nome} · ${poder.custo} PD`;
      secao.append(titulo);
      if (poder.efetiva) {
        equipamentosFicha.detalhesInformativos(poder.efetiva).forEach(([rotulo, valor]) => {
          const linha = document.createElement("p");
          linha.textContent = `${rotulo}: ${valor}`;
          secao.append(linha);
        });
      }
      for (const [tipo, cura] of [["dano", false], ["cura", true]]) {
        if (!poder.configuracao[cura ? "temCura" : "temDano"]) continue;
        const rolagem = equipamentosFicha.rolarDano(poder.configuracao[tipo]);
        rolagemPura.invalidarPeloMedo(rolagem.dados, medo);
        const calculoPoder = progressaoFicha.calcularDadosDano(nivelRolagem, rolagem.dados);
        const bonus = poder.configuracao[cura ? "bonusCura" : "bonusDano"];
        const totalPoder = criarTotal(cura ? "Cura da habilidade" : "Dano da habilidade", cura ? "total-cura" : "total-dano");
        const dadosTexto = rolagem.dados.map((dado) => dado.valor).join(" + ") || "0";
        const parcelaDados = calculoPoder.criticos.length ? `(${dadosTexto}) × 2 (crítico)` : `(${dadosTexto})`;
        const atualizarPoder = () => {
          const testeEfeito = cura ? resultadoTeste : 0;
          totalPoder.operacao.textContent = `${parcelaDados} + ${bonus} (bônus fixo)${cura && calculo ? ` + ${resultadoTeste} (teste)` : ""} =`;
          totalPoder.valor.textContent = progressaoFicha.calcularEfeitoHabilidade(calculoPoder.total, bonus, testeEfeito);
        };
        if (!cura) {
          const valorPoder = progressaoFicha.calcularEfeitoHabilidade(calculoPoder.total, bonus, 0);
          danoHabilidades += valorPoder;
          parcelasDanoHabilidades.push(`${valorPoder} (${poder.nome})`);
        }
        atualizadoresPoderes.push(atualizarPoder);
        atualizarPoder();
        const listaPoder = document.createElement("ul");
        cenasHabilidades.push(...criarCenasDano(rolagem.dados, new Set(calculoPoder.criticos), listaPoder, cura));
        secao.append(totalPoder.caixa, listaPoder);
        if (cura) {
          const aplicacao = document.createElement("div");
          const estado = { aplicada: false };
          curasHabilidades.push(estado);
          const atualizarCura = () => {
            if (!estado.aplicada) aplicacao.replaceChildren(criarAplicacaoCura(
              progressaoFicha.calcularEfeitoHabilidade(calculoPoder.total, bonus, resultadoTeste), estado));
          };
          atualizadoresPoderes.push(atualizarCura);
          atualizarCura();
          secao.append(aplicacao);
        }
      }
      if (!poder.configuracao.temDano && !poder.configuracao.temCura) {
        const aviso = document.createElement("p");
        aviso.textContent = "Sem dados de dano ou cura cadastrados; aplique os demais efeitos conforme a descrição.";
        secao.append(aviso);
      }
      conteudo.append(secao);
    });

    atualizarTotalHabilidades();

    criticosTeste.forEach(({ grupo, indices }) => {
      indices.forEach((indice) => {
        const cena = grupos[grupo][indice];
        cena.critico = true;
        const item = lista.children[cenas.indexOf(cena)];
        item.classList.add("dado-critico");
        item.querySelector("span").textContent += " (crítico)";
      });
    });

    if (calculoAtaque) {
      const secaoDano = document.createElement("details");
      secaoDano.className = "resultado-dano";
      secaoDano.open = true;
      const titulo = document.createElement("summary");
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
      function exibirDetalhesEquipamento(item) {
        const campos = equipamentosFicha.detalhesInformativos(item);
        if (!campos.length) return;
        const lista = document.createElement("dl");
        campos.forEach(([rotulo, valor]) => {
          const linha = document.createElement("div");
          const termo = document.createElement("dt");
          const descricao = document.createElement("dd");
          termo.textContent = rotulo;
          descricao.textContent = valor;
          linha.append(termo, descricao);
          lista.append(linha);
        });
        detalhesEquipamento.append(lista);
      }
      const aplicacaoCura = document.createElement("div");
      const rolagensEquipamento = new Map();
      const confirmarRitual = document.createElement("button");
      confirmarRitual.type = "button";
      confirmarRitual.className = "confirmar-ritual";
      confirmarRitual.textContent = "Lançar ritual";
      confirmarRitual.hidden = true;
      const statusRitual = document.createElement("p");
      statusRitual.setAttribute("role", "status");
      let ritualConfirmado = null;
      const manterRitual = document.createElement("button");
      manterRitual.type = "button";
      manterRitual.className = "manter-ritual";
      manterRitual.hidden = true;
      const encerrarRitual = document.createElement("button");
      encerrarRitual.type = "button";
      encerrarRitual.className = "encerrar-ritual";
      encerrarRitual.textContent = "Encerrar ritual";
      encerrarRitual.hidden = true;
      const acoesRitual = document.createElement("div");
      acoesRitual.className = "acoes-ritual";
      acoesRitual.append(manterRitual, encerrarRitual);

      function atualizarCenas(cenasDano = [], animar = false) {
        pararAnimacao();
        cenasAtuais = [...cenasMedo, ...cenas, ...cenasHabilidades, ...cenasDano];
        cancelarAnimacao = window.animarDados3D(cenasParaAnimacao(cenasAtuais), animar && animacaoAtivada,
          { ficha, painel, area: areaDados, somenteDano: true });
      }

      function atualizarDano(atualizarVisualizacao = true) {
        const item = seletor.value === "" ? null : itens[Number(seletor.value)];
        detalhesEquipamento.replaceChildren();
        aplicacaoCura.replaceChildren();
        listaDadosDano.replaceChildren();
        confirmarRitual.hidden = !item || item.tipo !== "Ritual" || ritualConfirmado === seletor.value;
        statusRitual.textContent = "";
        manterRitual.hidden = !item || item.tipo !== "Ritual" || item.persistente !== true || ritualConfirmado !== seletor.value;
        encerrarRitual.hidden = !item || item.tipo !== "Ritual" || !equipamentosFicha.ritualAtivo(item);
        if (!manterRitual.hidden) manterRitual.textContent = `Manter ritual (${item.custo || 0} PD)`;
        if (!confirmarRitual.hidden) {
          resultadoDano.caixa.hidden = true;
          resultadoCura.caixa.hidden = true;
          detalhesDano.textContent = "Confirme o ritual para aplicar seu custo, bônus e rolar seus dados.";
          exibirDetalhesEquipamento(item);
          if (atualizarVisualizacao) atualizarCenas();
          return;
        }
        let configuracao = { bonusAtaque: 0, bonusDano: 0, bonusCura: 0, temDano: false, temCura: false };
        let rolagens = { dano: { dados: [], total: 0 }, cura: { dados: [], total: 0 } };
        let novosDados = false;
        try {
          if (item) {
            configuracao = equipamentosFicha.dadosRolagem(item, item.tipo);
            if (!rolagensEquipamento.has(seletor.value)) {
              const dano = equipamentosFicha.rolarDano(configuracao.dano);
              const cura = equipamentosFicha.rolarDano(configuracao.cura);
              rolagemPura.invalidarPeloMedo(dano.dados, medo);
              rolagemPura.invalidarPeloMedo(cura.dados, medo);
              rolagensEquipamento.set(seletor.value, { dano, cura, estadoCura: { aplicada: false } });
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
        const ataqueTexto = `${dano.somaDados} (dados) + ${configuracao.bonusAtaque} (ataque) + ${dano.bonusNivel} (nível)`;
        const penalidade = efeitosConsequencias?.dano || 0;
        resultadoDano.operacao.textContent = `${dano.criticos.length ? `(${ataqueTexto}) × 2 (crítico)` : ataqueTexto} + ${calculoDados.total} (dados do equipamento) + ${configuracao.bonusDano} (bônus do equipamento)${textoFurtivo}${parcelasDanoHabilidades.map((parcela) => ` + ${parcela}`).join("")}${textoPenalidade(penalidade)} =`;
        resultadoDano.valor.textContent = Math.max(0, dano.total + calculoDados.total + configuracao.bonusDano + bonusFurtivo + danoHabilidades - penalidade);
        const dadosCuraTexto = rolagens.cura.dados.map((dado) => dado.valor).join(" + ") || "0";
        resultadoCura.operacao.textContent = `${calculoCura.criticos.length ? `(${dadosCuraTexto}) × 2 (crítico)` : `(${dadosCuraTexto})`} + ${configuracao.bonusCura} (bônus fixo) =`;
        resultadoCura.valor.textContent = configuracao.temCura ? calculoCura.total + configuracao.bonusCura : "";
        if (configuracao.temCura && item) {
          aplicacaoCura.append(criarAplicacaoCura(calculoCura.total + configuracao.bonusCura, rolagens.estadoCura));
        }
        if (item) exibirDetalhesEquipamento(item);
        if (atualizarVisualizacao) atualizarCenas(cenasDano, novosDados);
      }

      confirmarRitual.addEventListener("click", () => {
        const item = itens[Number(seletor.value)];
        try {
          const custo = item.custo === undefined ? 0 : item.custo;
          if (!Number.isSafeInteger(custo) || custo < 0) throw new equipamentosFicha.ErroDadosDano("O custo do ritual é inválido.");
          if (valorNpcOculto(sanidade) || valorNpcOculto(sanidadeMaxima)) {
            throw new equipamentosFicha.ErroDadosDano("Revele a sanidade atual e máxima do NPC antes de usar um ritual.");
          }
          if (curasHabilidades.some((estado) => estado.aplicada)) {
            throw new equipamentosFicha.ErroDadosDano("Uma cura desta rolagem já foi aplicada. Faça uma nova rolagem para usar o ritual.");
          }
          const configuracao = equipamentosFicha.dadosRolagem(item, item.tipo);
          equipamentosFicha.interpretarDano(configuracao.dano);
          equipamentosFicha.interpretarDano(configuracao.cura);
          const jaAtivo = equipamentosFicha.ritualAtivo(item);
          const bonus = jaAtivo ? [] : equipamentosFicha.bonusTeste(item, dados);
          const atual = progressaoFicha.aplicarEfeitoRecurso(sanidade.value, sanidadeMaxima.value, 0, "dano");
          if (custo > atual) throw new equipamentosFicha.ErroDadosDano(`Sanidade insuficiente: são necessários ${custo} PD.`);
          const restante = progressaoFicha.aplicarEfeitoRecurso(atual, sanidadeMaxima.value, custo, "dano");
          ritualConfirmado = seletor.value;
          seletor.disabled = true;
          atualizarTeste(bonus);
          atualizarDano();
          sanidade.value = String(restante);
          sanidade.dispatchEvent(new Event("input", { bubbles: true }));
          if (item.persistente === true && equipamentos.definirRitualAtivo(item.indiceRitual, true)) {
            item.ativo = true;
            encerrarRitual.hidden = false;
            detalhesEquipamento.replaceChildren();
            exibirDetalhesEquipamento(item);
          }
          statusRitual.textContent = item.persistente === true
            ? `Ritual ativado: ${custo} PD gasto(s). Seus bônus valem até ele ser encerrado.`
            : `Ritual confirmado: ${custo} PD gasto(s).`;
        } catch (erro) {
          if (!(erro instanceof equipamentosFicha.ErroDadosDano) && !(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
          statusRitual.textContent = `Não foi possível usar o ritual: ${erro.message}`;
        }
      });
      manterRitual.addEventListener("click", () => {
        const item = itens[Number(seletor.value)];
        try {
          const custo = item.custo === undefined ? 0 : item.custo;
          if (!Number.isSafeInteger(custo) || custo < 0) throw new equipamentosFicha.ErroDadosDano("O custo do ritual é inválido.");
          if (valorNpcOculto(sanidade) || valorNpcOculto(sanidadeMaxima)) {
            throw new equipamentosFicha.ErroDadosDano("Revele a sanidade atual e máxima do NPC antes de manter um ritual.");
          }
          const atual = progressaoFicha.aplicarEfeitoRecurso(sanidade.value, sanidadeMaxima.value, 0, "dano");
          if (custo > atual) throw new equipamentosFicha.ErroDadosDano(`Sanidade insuficiente: são necessários ${custo} PD.`);
          sanidade.value = String(progressaoFicha.aplicarEfeitoRecurso(atual, sanidadeMaxima.value, custo, "dano"));
          sanidade.dispatchEvent(new Event("input", { bubbles: true }));
          statusRitual.textContent = `Ritual mantido: ${custo} PD gasto(s).`;
        } catch (erro) {
          if (!(erro instanceof equipamentosFicha.ErroDadosDano) && !(erro instanceof progressaoFicha.ErroRecurso)) throw erro;
          statusRitual.textContent = `Não foi possível manter o ritual: ${erro.message}`;
        }
      });
      encerrarRitual.addEventListener("click", () => {
        const item = itens[Number(seletor.value)];
        if (!equipamentos.definirRitualAtivo(item.indiceRitual, false)) return;
        item.ativo = false;
        encerrarRitual.hidden = true;
        detalhesEquipamento.replaceChildren();
        exibirDetalhesEquipamento(item);
        statusRitual.textContent = `${item.nome || "Ritual"} encerrado.`;
      });
      seletor.addEventListener("change", () => atualizarDano());
      secaoDano.append(titulo, label, confirmarRitual, acoesRitual, statusRitual, detalhesDano, listaDadosDano, aplicacaoCura, detalhesEquipamento);
      conteudo.append(secaoDano);
      atualizarDano(false);
    }
    if (dados.some((dado) => dado.nome === "Furtividade")) {
      const dica = document.createElement("p");
      dica.className = "dica-guardar-dado";
      dica.textContent = "Clique em um dado de Furtividade para guardá-lo (até 6).";
      conteudo.append(dica);
    }
    conteudo.append(lista);
    mostrarResultado(conteudo);
    cenasAtuais = [...cenasMedo, ...cenas, ...cenasHabilidades];
    cancelarAnimacao = window.animarDados3D(cenasParaAnimacao(cenasAtuais), animacaoAtivada, { ficha, painel, area: areaDados });
    if (restanteSanidade !== undefined) {
      sanidade.value = String(restanteSanidade);
      sanidade.dispatchEvent(new Event("input", { bubbles: true }));
    }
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
      cancelarAnimacao = window.animarDados3D(cenasParaAnimacao(cenasAtuais), animacaoAtivada, { ficha, painel, area: areaDados });
    }
  });

  function atualizarSelecao() {
    const nomes = new Set();
    habilidadesSelecionadas.forEach((elemento) => {
      const nome = elemento.querySelector(".nome-habilidade output").value.trim();
      const detalhes = interfaceHabilidades.detalhesParaRolagem(elemento);
      const habilidade = progressaoClasses.habilidade(nome, ficha.querySelector('[name="classe"]').value,
        ficha.querySelector('[name="subclasse"]').value,
        progressaoFicha.nivelValido(nivelPersonagem.value) ? nivelPersonagem.value : 1, detalhes);
      ["bonusPericia", "bonusAtributo"].forEach((campo) => {
        const bonus = habilidade && habilidade[campo];
        if (bonus && Number(bonus.bonus) > 0) {
          String(bonus.nome || "").split(/\s+ou\s+/i).forEach((nomeBonus) => nomes.add(habilidadesFicha.normalizarNome(nomeBonus)));
        }
      });
    });
    ficha.querySelectorAll(".dado-valor").forEach((dado) => {
      dado.closest(".pericia, .atributo").classList.toggle("bonus-habilidade-destacado",
        nomes.has(habilidadesFicha.normalizarNome(dado.dataset.nome)));
    });
    const contagem = `${selecionados.size} dado(s) e ${habilidadesSelecionadas.size} habilidade(s) selecionado(s)`;
    contagemSelecao.textContent = contagem;
    const consultando = [...habilidadesSelecionadas].some((habilidade) => consultasHabilidades.has(habilidade));
    botaoJogar.disabled = consultando || (!selecionados.size && !habilidadesSelecionadas.size);
    const status = modoToque
      ? `${contagem}. Toque em Jogar selecionados para jogar.`
      : `${contagem}. Solte Ctrl para jogar.`;
    const consulta = consultando ? "Buscando detalhes das habilidades..."
      : [...habilidadesSelecionadas].map((habilidade) => avisosHabilidades.get(habilidade)).filter(Boolean).join(" ");
    statusConsultaHabilidades.textContent = consulta;
    statusConsultaHabilidades.hidden = !consulta;
    statusSelecao.textContent = `${status} ${consulta}`.trim();
    atualizarEspacoSelecao();
  }

  function selecionarHabilidade(habilidade) {
    if (habilidadeNpcOculta(habilidade)) {
      statusSelecao.textContent = "Revele os dados da habilidade, nível, classe e subclasse do NPC antes de selecioná-la.";
      return;
    }
    if (habilidadesSelecionadas.has(habilidade)) {
      habilidadesSelecionadas.delete(habilidade);
      habilidade.classList.remove("habilidade-selecionada");
      avisosHabilidades.delete(habilidade);
    } else {
      habilidadesSelecionadas.add(habilidade);
      habilidade.classList.add("habilidade-selecionada");
      if (!interfaceHabilidades.detalhesParaRolagem(habilidade) && !consultasHabilidades.has(habilidade)) {
        const consulta = interfaceHabilidades.consultarParaRolagem(habilidade);
        consultasHabilidades.set(habilidade, consulta);
        consulta.then((aviso) => {
          if (aviso && habilidadesSelecionadas.has(habilidade)) avisosHabilidades.set(habilidade, aviso);
        }, (erro) => {
          if (habilidadesSelecionadas.has(habilidade)) {
            avisosHabilidades.set(habilidade, `Não foi possível consultar os detalhes: ${erro.message} Usando os dados disponíveis na ficha.`);
          }
        }).finally(() => {
          consultasHabilidades.delete(habilidade);
          if (habilidadesSelecionadas.has(habilidade)) atualizarSelecao();
        });
      }
    }
    atualizarSelecao();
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
    atualizarSelecao();
  }

  function jogarSelecao() {
    if (!selecionados.size && !habilidadesSelecionadas.size) return;
    if ([...habilidadesSelecionadas].some((habilidade) => consultasHabilidades.has(habilidade))) return;
    const dados = [...selecionados];
    const habilidades = [...habilidadesSelecionadas];
    const jogou = jogar(dados, habilidades, null, () => {
      limparSelecao();
      statusSelecao.textContent = "Dados e habilidades selecionados jogados.";
    });
    if (jogou === "pendente") return;
    if (jogou) {
      limparSelecao();
      statusSelecao.textContent = "Dados e habilidades selecionados jogados.";
    } else {
      statusSelecao.textContent = "Não foi possível jogar os dados e habilidades selecionados.";
    }
  }

  function cancelarToque() {
    if (!toque) return;
    clearTimeout(toque.temporizador);
    toque = null;
  }

  ficha.addEventListener("pointerdown", (evento) => {
    cliqueSuprimido = null;
    if (!(evento.target instanceof Element)) return;
    const campoHabilidade = evento.target.closest(".poder output");
    if (campoHabilidade) {
      if (evento.button !== 0 || valorNpcOculto(campoHabilidade) || habilidadeNpcOculta(campoHabilidade.closest(".poder"))) return;
      cancelarToque();
      const inicio = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, botao: campoHabilidade };
      inicio.temporizador = setTimeout(() => {
        if (toque !== inicio) return;
        if (!modoToque) {
          modoToque = true;
          pararAnimacao();
          painel.hidden = true;
          acoesSelecao.hidden = false;
        }
        selecionarHabilidade(campoHabilidade.closest(".poder"));
        cliqueSuprimido = campoHabilidade;
      }, 550);
      toque = inicio;
      return;
    }
    if (modoToque || (evento.pointerType !== "touch" && evento.pointerType !== "pen")) return;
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
    if (toque && evento.target instanceof Element && (evento.target.closest(".dado-valor") === toque.botao
      || evento.target.closest(".poder output") === toque.botao)) {
      evento.preventDefault();
    }
  });

  ficha.addEventListener("click", (evento) => {
    if (!(evento.target instanceof Element)) return;
    const campo = evento.target.closest(".poder output");
    if (!campo) return;
    if (cliqueSuprimido === campo && evento.detail !== 0) {
      cliqueSuprimido = null;
      evento.preventDefault();
      evento.stopImmediatePropagation();
    } else if (modoToque && !valorNpcOculto(campo)) {
      evento.preventDefault();
      evento.stopImmediatePropagation();
      selecionarHabilidade(campo.closest(".poder"));
    }
  }, true);

  ficha.addEventListener("keydown", (evento) => {
    if (!evento.shiftKey || evento.repeat || (evento.key !== "Enter" && evento.key !== " ")) return;
    if (!(evento.target instanceof Element)) return;
    const campo = evento.target.closest(".poder output");
    if (!campo || valorNpcOculto(campo)) return;
    evento.preventDefault();
    evento.stopImmediatePropagation();
    modoToque = true;
    acoesSelecao.hidden = false;
    selecionarHabilidade(campo.closest(".poder"));
  }, true);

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
