const progressaoFicha = (() => {
  class ErroRecurso extends Error {}
  function nivelValido(valor) {
    const numero = Number(valor);
    return String(valor).trim() !== "" && Number.isSafeInteger(numero) && numero >= 1;
  }

  function intensidadeAura(nivel) {
    if (!nivelValido(nivel)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    const numero = Number(nivel);
    if (numero <= 5) return 0.01 + (numero - 1) * 0.005;
    if (numero <= 15) return 0.03 + (numero - 5) * 0.013;
    if (numero >= 100) return 1;
    return 0.16 + (numero - 15) * 0.84 / 85;
  }

  function valorValido(valor) {
    const numero = Number(valor);
    return String(valor).trim() !== "" && Number.isInteger(numero) && numero >= 4 && numero <= 20 && numero % 2 === 0;
  }

  function estadoRecurso(atual, maximo) {
    if (String(atual).trim() === "" || String(maximo).trim() === "") return null;
    const valor = Number(atual);
    const limite = Number(maximo);
    if (!Number.isFinite(valor) || !Number.isFinite(limite) || valor < 0 || limite <= 0 || valor > limite) return null;
    if (valor === 0) return "critico";
    if (valor / limite <= 0.25) return "baixo";
    if (valor / limite <= 0.5) return "ferido";
    return null;
  }

  function estadoSanidade(atual, maximo) {
    const estado = estadoRecurso(atual, maximo);
    if (estado === "critico") return "colapso";
    if (Number(atual) === 1 && String(maximo).trim() !== ""
      && Number.isFinite(Number(maximo)) && Number(maximo) >= 1) return "critico";
    return estado;
  }

  function quantidadeDados(valor) {
    if (!valorValido(valor)) throw new Error("O valor do dado deve ser par entre 4 e 20.");
    return Math.floor(Number(valor) / 4) + 1;
  }

  function calcularRolagem(nivel, dados, critico = false) {
    if (!nivelValido(nivel)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    if (!Array.isArray(dados) || dados.length === 0 || dados.some(({ lados, valor, invalido }) =>
      !Number.isInteger(lados) || lados < 2 || lados > 20 || lados % 2 !== 0
      || !Number.isInteger(valor) || valor < (invalido ? 0 : 1) || valor > Number(lados))) {
      throw new Error("Os resultados dos dados são inválidos.");
    }

    // O bônus é aplicado uma vez pelo maior tipo; índices preservam a ordem original para destacar os resultados.
    const bonusPorPasso = [0, 1, 2, 2, 3, 3, 4, 4, 5, 6];
    const maiorPasso = Math.max(...dados.map((dado) => Number(dado.lados)));
    const bonus = maiorPasso === 2 ? 0 : bonusPorPasso[maiorPasso / 2 - 1];
    const quantidade = Math.min(5, Math.max(2, Math.floor(Number(nivel) / 10)));
    const indices = dados.map((dado, indice) => indice)
      .sort((a, b) => dados[b].valor - dados[a].valor || a - b)
      .slice(0, quantidade);
    const soma = indices.reduce((total, indice) => total + dados[indice].valor, 0);
    return { indices, soma, bonus, total: (soma + bonus) * (critico ? 2 : 1) };
  }

  function identificarCriticos(nivel, grupos) {
    if (!nivelValido(nivel)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    if (!Array.isArray(grupos) || grupos.some((grupo) => !Array.isArray(grupo)
      || grupo.some(({ lados, valor, invalido }) => !Number.isSafeInteger(Number(lados)) || Number(lados) < 2
        || !Number.isInteger(valor) || valor < (invalido ? 0 : 1) || valor > Number(lados)))) {
      throw new Error("Os grupos de dados são inválidos.");
    }
    // Críticos exigem resultados iguais do mesmo tipo dentro da margem; nível 50 aumenta a quantidade exigida.
    const quantidadeCritica = Number(nivel) >= 50 ? 3 : 2;
    const porTipoEValor = new Map();
    grupos.forEach((grupo, indiceGrupo) => {
      grupo.forEach(({ lados, valor }, indice) => {
        const numeroLados = Number(lados);
        const margem = numeroLados === 20 ? 2 : 1;
        if (numeroLados < 4 || valor < numeroLados - margem) return;
        const chave = `${numeroLados}:${valor}`;
        if (!porTipoEValor.has(chave)) porTipoEValor.set(chave, []);
        porTipoEValor.get(chave).push({ grupo: indiceGrupo, indice });
      });
    });
    const criticosPorGrupo = new Map();
    porTipoEValor.forEach((dados) => {
      if (dados.length < quantidadeCritica) return;
      dados.forEach(({ grupo, indice }) => {
        if (!criticosPorGrupo.has(grupo)) criticosPorGrupo.set(grupo, []);
        criticosPorGrupo.get(grupo).push(indice);
      });
    });
    return [...criticosPorGrupo].map(([grupo, indices]) => ({ grupo, indices }));
  }

  function calcularDano(nivel, grupos, bonusEquipamento) {
    if (!nivelValido(nivel)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    if (!Number.isSafeInteger(bonusEquipamento) || bonusEquipamento < 0) {
      throw new Error("O bônus do equipamento deve ser um inteiro não negativo.");
    }
    if (!Array.isArray(grupos) || !grupos.length || grupos.some((grupo) => !Array.isArray(grupo) || !grupo.length)) {
      throw new Error("Os grupos de dados são inválidos.");
    }
    grupos.forEach((grupo) => calcularRolagem(nivel, grupo));
    const criticos = identificarCriticos(nivel, grupos);
    const maiores = grupos.map((grupo) => grupo.map((dado, indice) => indice)
      .sort((a, b) => grupo[b].valor - grupo[a].valor || a - b).slice(0, 2));
    const somaDados = maiores.reduce((total, indices, grupo) =>
      total + indices.reduce((soma, indice) => soma + grupos[grupo][indice].valor, 0), 0);
    const bonusNivel = Math.floor(Number(nivel) / 10);
    const danoBase = somaDados + bonusEquipamento + bonusNivel;
    return { maiores, somaDados, bonusNivel, bonusEquipamento, criticos, danoBase, total: danoBase * (criticos.length ? 2 : 1) };
  }

  function calcularDadosDano(nivel, dados) {
    const criticos = identificarCriticos(nivel, [dados]).flatMap((grupo) => grupo.indices);
    const soma = dados.reduce((total, dado) => total + dado.valor, 0);
    return { criticos, soma, total: soma * (criticos.length ? 2 : 1) };
  }

  function calcularEfeitoHabilidade(dados, bonus, resultadoTeste = 0) {
    if (![dados, bonus, resultadoTeste].every((valor) => Number.isSafeInteger(valor) && valor >= 0)) {
      throw new Error("Os valores do efeito da habilidade são inválidos.");
    }
    return dados + bonus + resultadoTeste;
  }

  function comNivel(dados, nivel) {
    if (!nivelValido(nivel)) throw new Error("O nível da ficha no repositório é inválido.");
    return { ...dados, identificacao: { ...dados.identificacao, nivel: String(Number(nivel)) } };
  }

  function analisar(nivel, atributos, pericias) {
    if (!nivelValido(nivel)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    const valores = [...Object.values(atributos), ...Object.values(pericias)];
    if (valores.some((valor) => !valorValido(valor))) {
      throw new Error("Atributos e perícias devem ter valores pares entre 4 e 20.");
    }

    // Os pontos partem de valores 4; altere estes limites junto às regras e aos testes de progressão.
    const numeroNivel = Number(nivel);
    const gastos = (grupo) => Object.values(grupo).reduce((total, valor) => total + (Number(valor) - 4) / 2, 0);
    const totalAtributos = Math.min(24, 5 + Math.floor(numeroNivel / 3));
    const totalPericias = Math.min(160, 10 + 2 * (numeroNivel - 1));
    const gastoAtributos = gastos(atributos);
    const gastoPericias = gastos(pericias);
    const periciasAcimaDoLimite = numeroNivel === 1
      ? Object.keys(pericias).filter((nome) => Number(pericias[nome]) > 10)
      : [];
    return {
      nivel: numeroNivel,
      atributos: { total: totalAtributos, gastos: gastoAtributos, restantes: totalAtributos - gastoAtributos },
      pericias: { total: totalPericias, gastos: gastoPericias, restantes: totalPericias - gastoPericias },
      periciasAcimaDoLimite,
      irregular: gastoAtributos > totalAtributos || gastoPericias > totalPericias || periciasAcimaDoLimite.length > 0
    };
  }

  function calcularRecursos(nivel, atributos, pericias, bonusVida = 0) {
    analisar(nivel, atributos, pericias);
    const bonus = Math.floor(Number(nivel) / 10);
    return {
      vida: Math.max(0, (3 + bonus) * Number(atributos.fisico)
        + (2 + bonus) * (Number(pericias.vigor) + Number(pericias.sobrevivencia)) + bonusVida),
      determinacao: (3 + bonus) * (Number(atributos.mente) + Number(atributos.emocao))
        + (2 + bonus) * Number(pericias.disciplina)
    };
  }

  function ajustarAtual(atual, maximoAnterior, novoMaximo) {
    // Preserva o dano já sofrido ao mudar o máximo e limita o resultado ao intervalo válido.
    if (atual === "") return novoMaximo;
    const numeroAtual = Number(atual);
    if (!Number.isFinite(numeroAtual) || numeroAtual < 0) throw new Error("O recurso atual é inválido.");
    if (maximoAnterior === "") return Math.min(numeroAtual, novoMaximo);
    const numeroMaximo = Number(maximoAnterior);
    if (!Number.isFinite(numeroMaximo) || numeroMaximo < 0) throw new Error("O máximo anterior do recurso é inválido.");
    return Math.max(0, Math.min(novoMaximo, numeroAtual + novoMaximo - numeroMaximo));
  }

  function aplicarEfeitoRecurso(atual, maximo, quantidade, tipo) {
    const numeroAtual = Number(atual);
    const numeroMaximo = Number(maximo);
    if (atual === "" || maximo === "" || !Number.isFinite(numeroAtual) || !Number.isFinite(numeroMaximo)
        || numeroAtual < 0 || numeroMaximo < 0 || numeroAtual > numeroMaximo) {
      throw new ErroRecurso("Os valores atual e máximo do recurso devem ser válidos antes da rolagem.");
    }
    if (!Number.isSafeInteger(quantidade) || quantidade < 0 || !["dano", "cura"].includes(tipo)) {
      throw new ErroRecurso("O efeito recebido é inválido.");
    }
    return Math.max(0, Math.min(numeroMaximo, numeroAtual + (tipo === "cura" ? quantidade : -quantidade)));
  }

  function estadoPainel(situacao, anterior, aberto) {
    const pontosAtributos = Math.max(0, situacao.atributos.restantes);
    const pontosPericias = Math.max(0, situacao.pericias.restantes);
    const precisaAtencao = pontosAtributos > 0 || pontosPericias > 0 || situacao.irregular;
    if (!anterior) {
      aberto = precisaAtencao;
    } else if (pontosAtributos > anterior.pontosAtributos
        || pontosPericias > anterior.pontosPericias
        || (situacao.irregular && !anterior.irregular)) {
      aberto = true;
    } else if (anterior.precisaAtencao && !precisaAtencao) {
      aberto = false;
    }
    return { aberto, pontosAtributos, pontosPericias, irregular: situacao.irregular, precisaAtencao };
  }

  return { nivelValido, intensidadeAura, valorValido, estadoRecurso, estadoSanidade, quantidadeDados, calcularRolagem, calcularDano, calcularDadosDano, calcularEfeitoHabilidade, identificarCriticos, comNivel, analisar, calcularRecursos, ajustarAtual, aplicarEfeitoRecurso, ErroRecurso, estadoPainel };
})();

if (typeof module !== "undefined" && module.exports) module.exports = progressaoFicha;

function criarIndicadoresEstado(formulario, nomesMaximo = {}, { ignorarOcultacao = false } = {}) {
  const recursos = ["vida", "determinacao"].map((nome) => ({
    nome,
    atual: formulario.querySelector(`[name="${nome}-atual"]`),
    maximo: formulario.querySelector(`[name="${nomesMaximo[nome] || `${nome}-maxima`}"]`)
  })).filter(({ atual, maximo }) => atual && maximo);
  function atualizar() {
    recursos.forEach(({ nome, atual, maximo }) => {
      const oculto = !ignorarOcultacao && document.body.classList.contains("ficha-npc-valores-ocultos")
        && (!atual.classList.contains("valor-npc-revelado") || !maximo.classList.contains("valor-npc-revelado"));
      const estado = oculto ? null : (nome === "vida" ? progressaoFicha.estadoRecurso : progressaoFicha.estadoSanidade)(atual.value, maximo.value);
      const chave = `estado${nome === "vida" ? "Vida" : "Sanidade"}`;
      if (estado && formulario.dataset[chave] !== estado) formulario.dataset[chave] = estado;
      else if (!estado && chave in formulario.dataset) delete formulario.dataset[chave];
      if (nome === "vida") {
        const sangrando = estado && Number(atual.value) / Number(maximo.value) < 0.25;
        if (sangrando && !("sangueRetrato" in formulario.dataset)) formulario.dataset.sangueRetrato = "";
        else if (!sangrando && "sangueRetrato" in formulario.dataset) delete formulario.dataset.sangueRetrato;
        const extrema = estado && Number(atual.value) / Number(maximo.value) < 0.05;
        if (extrema && !("vidaExtrema" in formulario.dataset)) formulario.dataset.vidaExtrema = "";
        else if (!extrema && "vidaExtrema" in formulario.dataset) delete formulario.dataset.vidaExtrema;
      }
    });
  }
  formulario.addEventListener("input", (evento) => {
    if (recursos.some(({ atual, maximo }) => evento.target === atual || evento.target === maximo)) atualizar();
  });
  const observador = new MutationObserver(atualizar);
  observador.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  recursos.forEach(({ atual, maximo }) => {
    observador.observe(atual, { attributes: true, attributeFilter: ["class"] });
    observador.observe(maximo, { attributes: true, attributeFilter: ["class"], childList: true, characterData: true, subtree: true });
  });
  atualizar();
  return { atualizar };
}

function criarInterfaceProgressao({ formulario, chave, atualizarDado, agendarSalvamento, mostrarStatus, atualizarRecursos, coletarDados, aoDiminuirNivel = () => {}, bonusVida = () => 0 }) {
  const painel = document.querySelector(".painel-progressao");
  const resumo = painel.querySelector(".resumo-progressao");
  const aviso = painel.querySelector(".aviso-progressao");
  const subirNivel = painel.querySelector(".subir-nivel");
  const diminuirNivel = painel.querySelector(".diminuir-nivel");
  const redistribuir = painel.querySelector(".redistribuir-pontos");
  const seletorBackups = painel.querySelector(".selecionar-backup");
  const baixarBackup = painel.querySelector(".baixar-backup-progressao");
  const nivel = formulario.querySelector('[name="nivel"]');
  const campos = [...formulario.querySelectorAll(".grade-atributos .dado-valor, .grade-pericias .dado-valor")];
  const chaveBackup = `backups-progressao:${chave}`;
  let backups = [];
  let valoresConfirmados = new Map();
  let nivelConfirmado = 1;
  let pronto = false;
  let modoReducao = false;
  let situacaoAnterior = null;

  function grupos() {
    const atributos = {};
    const pericias = {};
    campos.forEach((campo) => {
      const grupo = campo.closest(".grade-atributos") ? atributos : pericias;
      grupo[campo.name] = campo.value;
    });
    return { atributos, pericias };
  }

  function analisar() {
    const { atributos, pericias } = grupos();
    return progressaoFicha.analisar(nivel.value, atributos, pericias);
  }

  function atualizarListaBackups() {
    seletorBackups.replaceChildren();
    backups.forEach((backup, indice) => {
      const opcao = document.createElement("option");
      opcao.value = String(indice);
      opcao.textContent = `${backup.ficha.identificacao.nome || "Personagem"} — ${new Date(backup.data).toLocaleString("pt-BR")}${backup.motivo ? ` (${backup.motivo})` : ""}`;
      seletorBackups.append(opcao);
    });
    seletorBackups.value = String(backups.length - 1);
    painel.querySelector(".grupo-backup-progressao").hidden = backups.length === 0;
  }

  async function preparar(dados, importacao = false) {
    const situacao = progressaoFicha.analisar(dados.identificacao.nivel, dados.atributos, dados.pericias);
    const historico = await armazenamentoFichas.ler(chaveBackup);
    if (historico !== undefined && !Array.isArray(historico)) {
      throw new Error("Os backups de progressão estão inválidos; a ficha não foi alterada.");
    }
    backups = historico || [];
    // Uma ficha irregular só pode ser ajustada depois que sua cópia original estiver salva.
    if (situacao.irregular && (importacao || backups.length === 0)) {
      try {
        backups = await armazenamentoFichas.adicionarBackup(chave, { data: new Date().toISOString(), ficha: dados });
      } catch (erro) {
        throw new Error(`Não foi possível guardar o backup obrigatório da ficha: ${erro.message}`);
      }
    }
    atualizarListaBackups();
  }

  async function guardarBackup(dados, motivo = "antes da importação") {
    backups = await armazenamentoFichas.adicionarBackup(chave, {
      data: new Date().toISOString(),
      ficha: dados,
      motivo
    });
    atualizarListaBackups();
  }

  function habilitar() {
    nivelConfirmado = Number(nivel.value);
    valoresConfirmados = new Map(campos.map((campo) => [campo, Number(campo.value)]));
    pronto = true;
    modoReducao = false;
    situacaoAnterior = null;
    formulario.style.setProperty("--intensidade-aura", progressaoFicha.intensidadeAura(nivelConfirmado));
    renderizar();
    if (bonusVida() !== 0) recalcularRecursos();
  }

  function recalcularRecursos() {
    try {
      calcularAtualizacoesRecursos("faixa");
    } catch (erro) {
      comunicarErro(erro.message);
    }
  }

  function calcularAtualizacoesRecursos(alteracao) {
    // Calcula ambos os valores antes de atualizar a interface, evitando alterações parciais em caso de erro.
    const { atributos, pericias } = grupos();
    const novos = progressaoFicha.calcularRecursos(nivel.value, atributos, pericias, bonusVida());
    const atualizacoes = [];
    ["vida", "determinacao"].forEach((recurso) => {
      const nomes = recurso === "vida" ? ["fisico", "vigor", "sobrevivencia"] : ["mente", "emocao", "disciplina"];
      if (alteracao !== "faixa" && alteracao !== "inicial" && !nomes.includes(alteracao)) return;
      const atual = formulario.querySelector(`[name="${recurso}-atual"]`);
      const maximo = formulario.querySelector(`[name="${recurso}-maxima"]`);
      atualizacoes.push({
        atual,
        maximo,
        novoAtual: progressaoFicha.ajustarAtual(atual.value, maximo.value, novos[recurso]),
        novoMaximo: novos[recurso]
      });
    });
    atualizacoes.forEach(({ atual, maximo, novoAtual, novoMaximo }) => {
      atual.value = novoAtual;
      maximo.value = novoMaximo;
    });
    atualizarRecursos();
  }

  function inicializarRecursos() {
    calcularAtualizacoesRecursos("inicial");
  }

  function mensagemSaldo(nome, saldo) {
    return saldo < 0 ? `${nome}: reduza ${-saldo}` : `${nome}: ${saldo}`;
  }

  function comunicarErro(mensagem) {
    mostrarStatus(mensagem, "erro");
  }

  function renderizar() {
    subirNivel.disabled = !pronto;
    diminuirNivel.disabled = !pronto || nivelConfirmado <= 1;
    redistribuir.disabled = !pronto;
    if (!pronto) return;
    const situacao = analisar();
    const anterior = situacaoAnterior;
    situacaoAnterior = progressaoFicha.estadoPainel(situacao, situacaoAnterior, painel.open);
    if (!anterior || anterior.precisaAtencao !== situacaoAnterior.precisaAtencao) {
      painel.hidden = !situacaoAnterior.precisaAtencao;
    }
    painel.open = situacaoAnterior.aberto;
    resumo.textContent = `${mensagemSaldo("Atributos", situacao.atributos.restantes)} · ${mensagemSaldo("Perícias", situacao.pericias.restantes)}`;
    painel.classList.toggle("tem-pontos", situacao.atributos.restantes > 0 || situacao.pericias.restantes > 0);
    painel.classList.toggle("tem-excesso", situacao.irregular);
    aviso.textContent = situacao.irregular
      ? `Ajuste os valores destacados. ${situacao.periciasAcimaDoLimite.length ? "No nível 1, perícias não podem passar de 10. " : ""}O backup original está disponível abaixo.`
      : modoReducao ? "Use − para devolver pontos; depois selecione Alocar pontos." : "";
    redistribuir.textContent = modoReducao ? "Alocar pontos" : "Redistribuir";
    redistribuir.setAttribute("aria-pressed", String(modoReducao));

    campos.forEach((campo) => {
      const atributo = Boolean(campo.closest(".grade-atributos"));
      const grupo = atributo ? situacao.atributos : situacao.pericias;
      const excessoLimite = !atributo && situacao.periciasAcimaDoLimite.length > 0;
      const valor = Number(campo.value);
      const deveReduzir = grupo.restantes < 0 || excessoLimite;
      const podeReduzir = valor > 4 && (grupo.restantes < 0 || !excessoLimite || valor > 10);
      const podeAumentar = grupo.restantes > 0 && !excessoLimite && valor < (atributo || situacao.nivel > 1 ? 20 : 10);
      const reduzir = deveReduzir || modoReducao;
      const controle = campo.closest(".atributo, .pericia").querySelector(".controle-progressao");
      const disponivel = reduzir ? podeReduzir : podeAumentar;
      controle.hidden = !disponivel;
      controle.textContent = reduzir ? "−" : "+";
      controle.dataset.direcao = reduzir ? "-2" : "2";
      const nome = campo.dataset.nome || campo.getAttribute("aria-label").replace(/^Valor de /, "");
      controle.setAttribute("aria-label", `${reduzir ? "Reduzir" : "Aumentar"} ${nome}`);
      campo.closest(".atributo, .pericia").classList.toggle("progressao-destacada", disponivel);
    });
  }

  function alterarCampo(campo, valor) {
    const anterior = valoresConfirmados.get(campo);
    const situacao = analisar();
    const atributo = Boolean(campo.closest(".grade-atributos"));
    const grupo = atributo ? situacao.atributos : situacao.pericias;
    if (valor > anterior && (grupo.restantes < (valor - anterior) / 2
        || (!atributo && (situacao.periciasAcimaDoLimite.length || (situacao.nivel === 1 && valor > 10))))) {
      throw new Error("Não há pontos disponíveis para esse aumento ou o limite da perícia foi atingido.");
    }
    campo.value = valor;
    atualizarDado(campo);
    try {
      calcularAtualizacoesRecursos(campo.name);
    } catch (erro) {
      campo.value = anterior;
      atualizarDado(campo);
      throw erro;
    }
    valoresConfirmados.set(campo, valor);
    renderizar();
  }

  campos.forEach((campo) => {
    const linha = campo.closest(".atributo, .pericia");
    const controle = document.createElement("button");
    controle.type = "button";
    controle.className = "controle-progressao";
    controle.hidden = true;
    linha.append(controle);
    controle.addEventListener("click", (evento) => {
      evento.preventDefault();
      evento.stopPropagation();
      if (!pronto) return;
      try {
        alterarCampo(campo, valoresConfirmados.get(campo) + Number(controle.dataset.direcao));
        agendarSalvamento();
      } catch (erro) {
        comunicarErro(erro.message);
      }
    });
    if (campo.tagName === "INPUT") {
      campo.addEventListener("change", () => {
        if (!pronto) return;
        const anterior = valoresConfirmados.get(campo);
        const valor = Number(campo.value);
        campo.value = anterior;
        atualizarDado(campo);
        if (valor === anterior) return;
        try {
          alterarCampo(campo, valor);
        } catch (erro) {
          comunicarErro(erro.message);
        }
      });
    }
  });

  function alterarNivel(valor, permitirExcesso = false) {
    if (!progressaoFicha.nivelValido(valor)) throw new Error("O nível deve ser um número inteiro maior ou igual a 1.");
    const anterior = nivelConfirmado;
    const { atributos, pericias } = grupos();
    const atual = progressaoFicha.analisar(anterior, atributos, pericias);
    const proximo = progressaoFicha.analisar(valor, atributos, pericias);
    if (!permitirExcesso && Number(valor) < anterior && (
      Math.min(0, proximo.atributos.restantes) < Math.min(0, atual.atributos.restantes)
      || Math.min(0, proximo.pericias.restantes) < Math.min(0, atual.pericias.restantes)
      || proximo.periciasAcimaDoLimite.length > atual.periciasAcimaDoLimite.length
    )) throw new Error("Reduza os valores antes de diminuir o nível.");
    nivel.value = valor;
    try {
      if (Math.floor(anterior / 10) !== Math.floor(Number(valor) / 10)) calcularAtualizacoesRecursos("faixa");
    } catch (erro) {
      nivel.value = anterior;
      throw erro;
    }
    nivelConfirmado = Number(valor);
    formulario.style.setProperty("--intensidade-aura", progressaoFicha.intensidadeAura(nivelConfirmado));
    renderizar();
  }

  nivel.addEventListener("change", () => {
    if (!pronto) return;
    const valor = nivel.value;
    nivel.value = nivelConfirmado;
    try {
      alterarNivel(valor);
    } catch (erro) {
      comunicarErro(erro.message);
    }
  });
  subirNivel.addEventListener("click", () => {
    if (!pronto) return;
    try {
      alterarNivel(nivelConfirmado + 1);
      agendarSalvamento();
    } catch (erro) {
      comunicarErro(erro.message);
    }
  });
  diminuirNivel.addEventListener("click", async () => {
    if (!pronto || nivelConfirmado <= 1) return;
    if (!confirm(`Diminuir o nível de ${nivelConfirmado} para ${nivelConfirmado - 1}? Ajuste os pontos excedentes manualmente.`)) return;
    aoDiminuirNivel();
    const anterior = nivelConfirmado;
    const estadoInert = formulario.inert;
    formulario.inert = true;
    painel.inert = true;
    try {
      await guardarBackup(coletarDados(), "antes de diminuir o nível");
      await armazenamentoFichas.salvar(`nivel-manual:${chave}`, anterior - 1);
      alterarNivel(anterior - 1, true);
      agendarSalvamento();
    } catch (erro) {
      comunicarErro(`Não foi possível diminuir o nível: ${erro.message}`);
    } finally {
      formulario.inert = estadoInert;
      painel.inert = false;
    }
  });
  redistribuir.addEventListener("click", () => {
    modoReducao = !modoReducao;
    renderizar();
  });
  baixarBackup.addEventListener("click", () => {
    const backup = backups[Number(seletorBackups.value)];
    if (!backup) {
      comunicarErro("Backup não encontrado.");
      return;
    }
    let exportacao;
    try {
      exportacao = retratoFicha.paraExportacao(backup.ficha);
    } catch (erro) {
      comunicarErro(erro.message);
      return;
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(sincronizacaoFichas.semPreco(exportacao.dados), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "ficha-antes-da-progressao.json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    if (exportacao.aviso) comunicarErro(exportacao.aviso);
  });

  function podeSalvar() {
    if (!pronto) {
      comunicarErro("Aguarde o carregamento da progressão antes de salvar.");
      return false;
    }
    if (!progressaoFicha.nivelValido(nivel.value) || Number(nivel.value) !== nivelConfirmado
        || campos.some((campo) => !progressaoFicha.valorValido(campo.value) || Number(campo.value) !== valoresConfirmados.get(campo))) {
      comunicarErro("Conclua a edição do nível ou dos dados antes de salvar.");
      return false;
    }
    return true;
  }

  async function copiarBackups(novaChave) {
    if (backups.length) await armazenamentoFichas.salvar(`backups-progressao:${novaChave}`, backups);
  }

  function mostrar() {
    painel.hidden = false;
    painel.open = true;
    painel.scrollIntoView({ block: "nearest" });
  }

  painel.addEventListener("toggle", () => {
    if (!painel.open && situacaoAnterior && !situacaoAnterior.precisaAtencao) painel.hidden = true;
  });

  renderizar();
  return { preparar, guardarBackup, habilitar, inicializarRecursos, recalcularRecursos, podeSalvar, copiarBackups, mostrar };
}
