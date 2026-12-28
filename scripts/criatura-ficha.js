(() => {
  const chaveToken = "fichas-github-token-sessao";
  const periciasPorLado = {
    esquerdo: ["Acrobacia", "Animais", "Aptidão", "Atletismo", "Bruxaria", "Carisma", "Crime", "Disciplina", "Enganação", "Furtividade"],
    direito: ["Inspecionar", "Intimidar", "Intuição", "Luta", "Medicina", "Ofício", "Percepção", "Pontaria", "Sobrevivência", "Vigor"]
  };
  const $ = (seletor) => document.querySelector(seletor);
  const corpo = document.body;
  // A página de leitura nunca edita; a página editável (data-modo="editar") nunca borra.
  const editor = corpo.dataset.modo === "editar";
  const opcional = (seletor) => $(seletor) ?? document.createElement("div");
  const formulario = $(".cartao-ficha");
  const listaHabilidades = $(".lista-habilidades");
  const nome = $(".nome-personagem");
  const descricao = $("[name=descricao]");
  const fraqueza = $("[name=fraqueza]");
  // O tipo da criatura (chefe e paranormal) é editado na gaveta de IA e só guardado aqui.
  const chefe = { checked: false };
  const paranormal = { checked: false };
  const secaoChefe = $(".chefe-detalhes");
  const listaFases = $(".fases-chefe");
  const listaRecompensas = $(".recompensas-chefe");
  const botaoFase = $(".adicionar-fase");
  const linkProximaFase = opcional(".proxima-fase");
  const secaoProximaFase = opcional(".proxima-fase-secao");
  const botaoRecompensa = $(".adicionar-recompensa");
  const status = $(".status-ficha");
  const botaoSalvar = opcional(".botao-salvar-criatura");
  const botaoRemover = opcional(".botao-remover-criatura");
  const botaoAdicionar = opcional(".botao-adicionar-habilidade");
  const botaoRemoverHabilidade = opcional(".botao-remover-habilidade-ficha");
  const voltarFicha = $(".voltar-ficha");
  const vidaAtual = $("[name=vida-atual]");
  const botaoImagem = opcional(".botao-escolher-imagem");
  const arquivoImagem = opcional(".arquivo-imagem-criatura");
  const prefixoImagemLocal = "bestiario-imagem-v1:";
  const tamanhoMaximoImagem = 1400;
  let imagemPendente = null;
  const preview = $(".preview-retrato");
  const moldura = $(".moldura-retrato");
  const botaoEspelhar = opcional(".espelhar-retrato");
  botaoEspelhar?.addEventListener("click", () => {
    formulario.dataset.retratoEspelhado = String(formulario.dataset.retratoEspelhado !== "true");
    botaoEspelhar.setAttribute("aria-pressed", formulario.dataset.retratoEspelhado);
  });
  const medidor = document.createElement("canvas").getContext("2d");
  const parametros = new URLSearchParams(location.search);
  const idCriatura = parametros.get("id");
  const repositorio = bestiarioRepositorio.criar({ token: () => localStorage.getItem(chaveToken) || "" });
  let criaturas = [];
  let sha = null;
  let criaturaAtual = null;
  let iaCriatura;
  // Ao editar ou ler uma fase, criaturaAtual é a ficha da fase (com id sintético) e paiFase é o chefe que a contém.
  let paiFase = null;
  let indiceFase = -1;
  let ocupado = false;
  let contadorHabilidades = 0;
  const interfaceHabilidades = criarInterfaceHabilidades(listaHabilidades, !editor, { semCusto: true });

  function mostrar(mensagem, tipo = "info") {
    status.textContent = mensagem;
    status.dataset.tipo = tipo;
  }

  function normalizarDado(input) {
    const informado = Number(input.value) || 4;
    const valor = Math.min(20, Math.max(4, Math.round((informado - 4) / 2) * 2 + 4));
    input.value = valor;
    input.closest(".dado-pericia").dataset.lados = valor;
  }

  function ajustarLarguraNivel() {
    const campoNivel = formulario.elements.nivel;
    if (!campoNivel) return;
    const texto = String(campoNivel.value || "").trim();
    const digitos = Math.max(1, texto.replace(/\D/g, "").length);
    campoNivel.style.setProperty("--digitos-nivel", String(digitos));
  }
  ajustarLarguraNivel();
  formulario.elements.nivel?.addEventListener("input", ajustarLarguraNivel);

  function habilitarDado(input) {
    input.addEventListener("change", () => normalizarDado(input));
    input.closest(".dado-pericia").addEventListener("wheel", (evento) => {
      if (evento.deltaY === 0) return;
      normalizarDado(input);
      const atual = Number(input.value);
      const novo = Math.min(20, Math.max(4, atual + (evento.deltaY < 0 ? 2 : -2)));
      if (novo === atual) return;
      evento.preventDefault();
      input.value = novo;
      normalizarDado(input);
    }, { passive: false });
  }

  // No editor a perícia removida continua visível (apagada) para poder ser restaurada; não é salva na criatura.
  function definirPericiaRemovida(linha, removida) {
    const nomePericia = linha.querySelector(".nome-pericia").textContent;
    linha.classList.toggle("pericia-removida", removida);
    linha.querySelector("input").disabled = removida;
    const botao = linha.querySelector(".alternar-pericia");
    botao.textContent = removida ? "+" : "×";
    botao.title = botao.ariaLabel = `${removida ? "Restaurar" : "Remover"} ${nomePericia}`;
  }

  function criarPericia(rotulo) {
    const chave = rotulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const linha = document.createElement("div");
    linha.className = "pericia";
    const texto = document.createElement("span");
    texto.className = "nome-pericia";
    texto.textContent = rotulo;
    const dado = document.createElement("span");
    dado.className = "dado-pericia";
    dado.dataset.lados = "4";
    const input = document.createElement("input");
    Object.assign(input, { className: "valor-pericia dado-valor", type: "number", name: chave, min: "4", max: "20", step: "2", value: "4" });
    input.setAttribute("aria-label", `Valor de ${rotulo}`);
    dado.append(input);
    habilitarDado(input);
    linha.append(texto, dado);
    if (editor) {
      const remover = document.createElement("button");
      remover.type = "button";
      remover.className = "alternar-pericia";
      remover.addEventListener("click", () => {
        definirPericiaRemovida(linha, !linha.classList.contains("pericia-removida"));
        if (chave === "sobrevivencia") atualizarVida();
      });
      linha.append(remover);
      definirPericiaRemovida(linha, false);
    }
    return linha;
  }

  Object.entries(periciasPorLado).forEach(([lado, nomes]) => {
    const lista = $(`[data-lado="${lado}"]`);
    nomes.forEach((rotulo) => lista.append(criarPericia(rotulo)));
  });
  document.querySelectorAll(".valor-atributo").forEach(habilitarDado);

  function campoHabilidade(classe, rotulo, campo, placeholder, tipo) {
    const label = document.createElement("label");
    label.className = classe;
    const acessivel = document.createElement("span");
    acessivel.className = "texto-acessivel";
    acessivel.textContent = rotulo;
    const entrada = document.createElement(tipo);
    entrada.name = campo;
    entrada.placeholder = placeholder;
    if (tipo === "textarea") entrada.rows = 2;
    else entrada.type = "text";
    label.append(acessivel, entrada);
    return label;
  }

  function criarHabilidade(dados = { nome: "", custo: "", descricao: "" }) {
    const numero = ++contadorHabilidades;
    const poder = document.createElement("div");
    poder.className = "poder";
    const titulo = document.createElement("div");
    titulo.className = "titulo-poder";
    titulo.append(campoHabilidade("nome-habilidade", `Nome da habilidade ${numero}`, `habilidade-${numero}`, "Habilidade", "input"));
    const texto = campoHabilidade("descricao-poder", `Descrição da habilidade ${numero}`, `descricao-habilidade-${numero}`, "Descrição da habilidade...", "textarea");
    poder.append(titulo, texto);
    if (editor) {
      const acoes = document.createElement("div");
      acoes.className = "acoes-habilidade";
      poder.append(acoes);
    }
    interfaceHabilidades.preparar(poder);
    poder.querySelector(".nome-habilidade input").value = dados.nome;
    poder.dataset.custoOriginal = dados.custo || "";
    poder.querySelector(".descricao-poder textarea").value = dados.descricao;
    return poder;
  }

  function lerHabilidade(poder) {
    return {
      nome: poder.querySelector(".nome-habilidade input").value.trim(),
      custo: poder.dataset.custoOriginal,
      descricao: poder.querySelector(".descricao-poder textarea").value.trim(),
      ...(({ detalhes }) => (detalhes ? { detalhes } : {}))(interfaceHabilidades.coletar(poder))
    };
  }

  botaoAdicionar.addEventListener("click", () => listaHabilidades.append(criarHabilidade()));
  botaoRemoverHabilidade.addEventListener("click", () => listaHabilidades.lastElementChild?.remove());

  // A vida máxima é calculada (físico, vigor, sobrevivência e nível); a vida atual nunca passa da máxima.
  const campoVida = $("[name=vida]");
  campoVida.readOnly = true;
  campoVida.tabIndex = -1;
  const periciaParaVida = (campo) => {
    const entrada = formulario.elements[campo];
    if (!entrada || entrada.disabled || entrada.value.trim() === "") return 2;
    const valor = Number(entrada.value);
    return Number.isSafeInteger(valor) && valor >= 2 ? valor : 2;
  };
  function atualizarVida() {
    const valor = (campo) => Number(formulario.elements[campo].value);
    const nivel = valor("nivel");
    const fisico = valor("fisico");
    if (!Number.isSafeInteger(nivel) || nivel < 1 || !Number.isSafeInteger(fisico) || fisico < 2) return;
    const vidaAnterior = Number(campoVida.value);
    campoVida.value = bestiarioRepositorio.calcularVida(nivel, fisico, periciaParaVida("vigor"), periciaParaVida("sobrevivencia"));
    campoVida.readOnly = true;
    if (!Number.isFinite(Number(vidaAtual.value)) || vidaAtual.value === "" || Number(vidaAtual.value) > Number(campoVida.value)
        || Number(vidaAtual.value) === vidaAnterior) vidaAtual.value = campoVida.value;
  }
  ["nivel", "fisico", "vigor", "sobrevivencia"].forEach((campo) => ["input", "change"].forEach((tipo) => formulario.elements[campo].addEventListener(tipo, atualizarVida)));

  // Pontos por nível: 1 de atributo a cada 2 níveis e 3 de perícia por nível. O saldo é relativo
  // ao que a criatura já tem; saldo negativo (ao diminuir o nível) exige devolver pontos.
  const pontosDoNivel = (nivel) => ({ atributos: Math.floor(nivel / 2), pericias: 3 * nivel });
  let progressaoCriatura = { reiniciar() {} };
  function ativarProgressao() {
    const painel = $(".painel-progressao");
    if (!editor || !painel) return;
    const resumo = painel.querySelector(".resumo-progressao");
    const aviso = painel.querySelector(".aviso-progressao");
    const botaoSubir = painel.querySelector(".subir-nivel");
    const botaoDiminuir = painel.querySelector(".diminuir-nivel");
    const botaoRedistribuir = painel.querySelector(".redistribuir-pontos");
    const campos = [...formulario.querySelectorAll(".grade-atributos .dado-valor, .grade-pericias .dado-valor")];
    const nivelCampo = formulario.elements.nivel;
    const pontos = { atributos: 0, pericias: 0 };
    let nivelConfirmado = 1;
    let modoReducao = false;
    const nivelValido = (valor) => String(valor).trim() !== "" && Number.isSafeInteger(Number(valor)) && Number(valor) >= 1;

    function mensagem(nome, saldo) {
      return saldo < 0 ? `${nome}: reduza ${-saldo}` : `${nome}: ${saldo}`;
    }
    function renderizar() {
      const excesso = pontos.atributos < 0 || pontos.pericias < 0;
      const atributosDisponiveis = campos
        .filter((campo) => campo.closest(".grade-atributos"))
        .some((campo) => !campo.disabled && Number(campo.value) < 20);
      const periciasDisponiveis = campos
        .filter((campo) => campo.closest(".grade-pericias"))
        .some((campo) => !campo.disabled && Number(campo.value) < 20);
      const saldoAtributos = pontos.atributos > 0 && !atributosDisponiveis ? 0 : pontos.atributos;
      const saldoPericias = pontos.pericias > 0 && !periciasDisponiveis ? 0 : pontos.pericias;
      resumo.textContent = `${mensagem("Atributos", saldoAtributos)} · ${mensagem("Perícias", saldoPericias)}`;
      aviso.textContent = excesso ? "Reduza os valores destacados para ajustar ao nível."
        : modoReducao ? "Use − para devolver pontos; depois selecione Alocar pontos." : "";
      painel.classList.toggle("tem-pontos", saldoAtributos > 0 || saldoPericias > 0);
      painel.classList.toggle("tem-excesso", excesso);
      botaoDiminuir.disabled = nivelConfirmado <= 1;
      botaoRedistribuir.textContent = modoReducao ? "Alocar pontos" : "Redistribuir";
      botaoRedistribuir.setAttribute("aria-pressed", String(modoReducao));
      campos.forEach((campo) => {
        const grupo = campo.closest(".grade-atributos") ? "atributos" : "pericias";
        const linha = campo.closest(".atributo, .pericia");
        const controle = linha.querySelector(".controle-progressao");
        const nome = campo.getAttribute("aria-label").replace(/^Valor de /, "");
        const reduzir = pontos[grupo] < 0 || modoReducao;
        const disponivel = reduzir ? Number(campo.value) > 4 : pontos[grupo] > 0 && Number(campo.value) < 20;
        controle.hidden = !disponivel;
        controle.textContent = reduzir ? "−" : "+";
        controle.dataset.direcao = reduzir ? "-2" : "2";
        controle.setAttribute("aria-label", `${reduzir ? "Reduzir" : "Aumentar"} ${nome}`);
        linha.classList.toggle("progressao-destacada", disponivel);
      });
    }
    function aplicarNivel(novo) {
      const antes = pontosDoNivel(nivelConfirmado);
      const depois = pontosDoNivel(novo);
      pontos.atributos += depois.atributos - antes.atributos;
      pontos.pericias += depois.pericias - antes.pericias;
      nivelConfirmado = novo;
      nivelCampo.value = novo;
      nivelCampo.dispatchEvent(new Event("input", { bubbles: true }));
      if (pontos.atributos !== 0 || pontos.pericias !== 0) painel.open = true;
      renderizar();
    }
    campos.forEach((campo) => {
      const controle = document.createElement("button");
      controle.type = "button";
      controle.className = "controle-progressao";
      controle.hidden = true;
      campo.closest(".atributo, .pericia").append(controle);
      controle.addEventListener("click", (evento) => {
        evento.preventDefault();
        evento.stopPropagation();
        const grupo = campo.closest(".grade-atributos") ? "atributos" : "pericias";
        const passo = Number(controle.dataset.direcao);
        const valor = Number(campo.value) + passo;
        if (valor < 4 || valor > 20 || (passo > 0 && pontos[grupo] <= 0)) return;
        campo.value = valor;
        normalizarDado(campo);
        campo.dispatchEvent(new Event("input", { bubbles: true }));
        pontos[grupo] -= passo / 2;
        renderizar();
      });
    });
    botaoSubir.addEventListener("click", () => {
      if (!nivelValido(nivelCampo.value)) return mostrar("O nível deve ser um número inteiro maior ou igual a 1.", "erro");
      aplicarNivel(nivelConfirmado + 1);
    });
    botaoDiminuir.addEventListener("click", () => {
      if (nivelConfirmado <= 1) return;
      if (!confirm(`Diminuir o nível de ${nivelConfirmado} para ${nivelConfirmado - 1}? Ajuste os pontos excedentes manualmente.`)) return;
      aplicarNivel(nivelConfirmado - 1);
    });
    botaoRedistribuir.addEventListener("click", () => {
      modoReducao = !modoReducao;
      renderizar();
    });
    nivelCampo.addEventListener("change", () => {
      if (!nivelValido(nivelCampo.value)) {
        nivelCampo.value = nivelConfirmado;
        return mostrar("O nível deve ser um número inteiro maior ou igual a 1.", "erro");
      }
      aplicarNivel(Number(nivelCampo.value));
    });
    progressaoCriatura = {
      reiniciar() {
        nivelConfirmado = nivelValido(nivelCampo.value) ? Number(nivelCampo.value) : 1;
        pontos.atributos = pontos.pericias = 0;
        modoReducao = false;
        renderizar();
      }
    };
    renderizar();
  }

  const barraAcoes = $(".barra-acoes-ficha");
  const toleranciaMovimento = 8;

  // Toque longo compartilhado: o movimento além da tolerância (rolagem da página) ou pointercancel cancela o temporizador.
  function pressaoLonga(raiz, { alvo, duracao = 1000, aoSegurar, aoToque }) {
    let atual = null;
    const cancelar = () => { if (atual) clearTimeout(atual.temporizador); atual = null; };
    raiz.addEventListener("pointerdown", (evento) => {
      if (!evento.isPrimary || evento.button !== 0) return;
      const elemento = alvo(evento);
      if (!elemento) return;
      cancelar();
      const inicio = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, elemento, concluido: false };
      inicio.temporizador = setTimeout(() => {
        if (atual !== inicio) return;
        inicio.concluido = true;
        aoSegurar(elemento);
      }, duracao);
      atual = inicio;
    });
    window.addEventListener("pointermove", (evento) => {
      if (atual && evento.pointerId === atual.id && Math.hypot(evento.clientX - atual.x, evento.clientY - atual.y) > toleranciaMovimento) cancelar();
    });
    window.addEventListener("pointerup", (evento) => {
      if (!atual || evento.pointerId !== atual.id) return;
      const terminado = atual;
      cancelar();
      if (!terminado.concluido && aoToque) aoToque(terminado.elemento);
    });
    for (const tipo of ["pointercancel", "blur"]) window.addEventListener(tipo, cancelar);
    return { cancelar, ativa: () => atual !== null };
  }

  // Na leitura o nome ignora o toque (pointer-events: none) para o celular não iniciar a seleção; o toque cai nos contêineres atrás da ficha, então o toque longo é detectado no documento pela posição.
  const tocouNoNome = (evento) => {
    const caixa = nome.getBoundingClientRect();
    return evento.clientX >= caixa.left && evento.clientX <= caixa.right && evento.clientY >= caixa.top && evento.clientY <= caixa.bottom;
  };
  const pressaoNome = pressaoLonga(editor ? nome : document, {
    alvo: (evento) => (editor || tocouNoNome(evento) ? nome : null),
    aoSegurar: () => { if (!barraAcoes.classList.toggle("esconder")) barraAcoes.scrollIntoView({ block: "nearest" }); }
  });
  nome.addEventListener("contextmenu", (evento) => { if (pressaoNome.ativa()) evento.preventDefault(); });

  const camposEditaveis = () => formulario.querySelectorAll("input, textarea");
  function definirEdicao(editando) {
    corpo.classList.toggle("modo-edicao-criatura", editando);
    camposEditaveis().forEach((campo) => { campo.readOnly = !editando; });
    botaoImagem.disabled = !editando;
  }

  function atualizarLinks() {
    const consulta = paiFase
      ? `id=${encodeURIComponent(paiFase.id)}${indiceFase < (paiFase.fases || []).length ? `&fase=${indiceFase + 2}` : ""}`
      : criaturaAtual && `id=${encodeURIComponent(criaturaAtual.id)}`;
    const alvo = consulta ? `criatura.html?${consulta}` : "bestiario.html";
    if (voltarFicha) voltarFicha.href = alvo;
    if (linkProximaFase) {
      const chefeAtual = paiFase || criaturaAtual;
      const proxima = indiceFase + 3;
      const existe = chefeAtual?.chefe && (paiFase ? indiceFase + 1 : 0) < (chefeAtual.fases || []).length;
      const fase = existe ? chefeAtual.fases[paiFase ? indiceFase + 1 : 0] : null;
      const revelar = !editor && fase && vidaAtual.value !== "" && Number(vidaAtual.value) <= 0;
      secaoProximaFase.hidden = !revelar;
      if (revelar) {
        linkProximaFase.href = `criatura.html?id=${encodeURIComponent(chefeAtual.id)}&fase=${paiFase ? proxima : 2}`;
        linkProximaFase.textContent = `Fase ${paiFase ? proxima : 2}: ${fase.nome} (nível ${fase.nivel})`;
      } else {
        linkProximaFase.removeAttribute("href");
        linkProximaFase.textContent = "";
      }
    }
    if (consulta) document.querySelectorAll(".editar-ficha").forEach((editar) => { editar.href = `criatura-editar.html?${consulta}`; });
  }
  if (!editor) vidaAtual.addEventListener("input", atualizarLinks);

  // Na leitura nada pode ser selecionado nem abrir o menu de texto do celular; os toques caem nos contêineres, então o bloqueio é global.
  if (!editor) {
    for (const tipo of ["selectstart", "dragstart", "contextmenu"]) document.addEventListener(tipo, (evento) => evento.preventDefault());
    document.addEventListener("selectionchange", () => {
      const selecao = getSelection();
      if (selecao && !selecao.isCollapsed) selecao.removeAllRanges();
    });
  }

  function ajustarNome() {
    nome.style.removeProperty("font-size");
    const estilo = getComputedStyle(nome);
    const base = parseFloat(estilo.fontSize);
    const texto = (nome.value || nome.placeholder).toLocaleUpperCase("pt-BR");
    const espaco = parseFloat(estilo.paddingLeft) + parseFloat(estilo.paddingRight);
    const disponivel = Math.max(1, nome.clientWidth - espaco - 28);
    medidor.font = `${estilo.fontStyle} ${estilo.fontWeight} ${base}px ${estilo.fontFamily}`;
    const largura = Math.max(...texto.split(/\r?\n/).map((linha) => medidor.measureText(linha).width + Math.max(0, linha.length - 1) * (parseFloat(estilo.letterSpacing) || 0)));
    nome.style.fontSize = `${Math.max(36, base * Math.min(1, disponivel / Math.max(1, largura)))}px`;
    nome.style.height = "auto";
    nome.style.height = `${nome.scrollHeight}px`;
  }
  const camposTexto = () => formulario.querySelectorAll(".lista-habilidades .descricao-poder textarea, .descricao-criatura textarea");
  function ajustarAlturaTextos() {
    camposTexto().forEach((campo) => {
      campo.style.height = "auto";
      campo.style.height = `${campo.scrollHeight}px`;
    });
  }
  // Procura a maior fonte em que habilidades, descrição e fraqueza ainda cabem na tela sem rolagem.
  function ajustarTextos() {
    if (editor || !camposTexto().length) return;
    const raiz = document.documentElement;
    const cabe = (fonte) => {
      raiz.style.setProperty("--fonte-texto-criatura", `${fonte}px`);
      ajustarAlturaTextos();
      return raiz.scrollHeight <= window.innerHeight;
    };
    let baixo = 9;
    let alto = 30;
    while (alto - baixo > 0.25) {
      const meio = (alto + baixo) / 2;
      if (cabe(meio)) baixo = meio; else alto = meio;
    }
    cabe(baixo);
  }
  function ajustarCampos() {
    ajustarNome();
    ajustarTextos();
  }
  nome.addEventListener("input", ajustarNome);

  const botaoAnimacao = $(".alternar-animacao");
  function definirAnimacao(ligada) {
    document.body.classList.toggle("criaturas-sem-animacao", !ligada);
    if (!botaoAnimacao) return;
    botaoAnimacao.setAttribute("aria-pressed", String(ligada));
    botaoAnimacao.textContent = ligada ? "Animação: ligada" : "Animação: desligada";
  }
  definirAnimacao(localStorage.getItem("criatura-animacao") !== "desligada");
  botaoAnimacao?.addEventListener("click", () => {
    const ligar = botaoAnimacao.getAttribute("aria-pressed") !== "true";
    localStorage.setItem("criatura-animacao", ligar ? "ligada" : "desligada");
    definirAnimacao(ligar);
  });
  window.addEventListener("resize", ajustarCampos);
  if (window.ResizeObserver) new ResizeObserver(ajustarTextos).observe(barraAcoes);
  if (document.fonts?.ready) document.fonts.ready.then(ajustarCampos);

  const molduraFicha = $(".ficha-moldura");
  const corPadrao = { principal: [196, 18, 34], realce: [255, 120, 24], escuro: [34, 0, 6] };

  function hslParaRgb(h, s, l) {
    const f = (n) => {
      const k = (n + h / 30) % 12;
      return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    };
    return [f(0), f(8), f(4)];
  }

  // A cor principal vem do tom dominante da imagem, forçado a ficar vívido; o realce é um tom vizinho mais claro.
  function paletaDaImagem(img) {
    const tamanho = 48;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = tamanho;
    const contexto = canvas.getContext("2d", { willReadFrequently: true });
    contexto.drawImage(img, 0, 0, tamanho, tamanho);
    const { data } = contexto.getImageData(0, 0, tamanho, tamanho);
    let x = 0, y = 0, peso = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;
      const [r, g, b] = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      const l = (max + min) / 2;
      if (d < 0.05) continue;
      const sat = d / (1 - Math.abs(2 * l - 1));
      let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
      const w = sat * (1 - Math.abs(2 * l - 1)) ** 2;
      x += Math.cos(h * Math.PI / 180) * w;
      y += Math.sin(h * Math.PI / 180) * w;
      peso += w;
    }
    if (peso < 1) return corPadrao;
    const matiz = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    return {
      principal: hslParaRgb(matiz, 0.95, 0.46),
      realce: hslParaRgb((matiz + 24) % 360, 1, 0.6),
      escuro: hslParaRgb(matiz, 0.85, 0.08)
    };
  }

  function aplicarPaleta(paleta) {
    const rgb = (cor) => cor.join(", ");
    molduraFicha.style.setProperty("--tema-classe", rgb(paleta.principal));
    molduraFicha.style.setProperty("--tema-subclasse", rgb(paleta.realce));
    molduraFicha.style.setProperty("--tema-sigilo-contraste", rgb(paleta.realce));
    molduraFicha.style.setProperty("--tema-escuro-classe", rgb(paleta.escuro));
  }

  let imagemPaleta = null;
  function atualizarPaleta(url) {
    aplicarPaleta(corPadrao);
    if (!url) return;
    const img = imagemPaleta = new Image();
    img.crossOrigin = "anonymous";
    img.addEventListener("load", () => {
      if (imagemPaleta !== img) return;
      try { aplicarPaleta(paletaDaImagem(img)); } catch { /* imagem sem permissão de leitura: mantém as cores padrão */ }
    });
    img.src = url;
  }

  // A aura cresce com o nível e é sempre forte, chegando ao máximo em níveis altos.
  function atualizarAura() {
    const nivel = Number(formulario.elements.nivel.value);
    const progresso = Number.isFinite(nivel) && nivel >= 1 ? 1 - Math.exp(-(nivel - 1) / 25) : 0;
    const intensidade = (0.4 + 0.6 * progresso).toFixed(3);
    formulario.style.setProperty("--intensidade-aura", intensidade);
    formulario.style.setProperty("--aura-nivel", intensidade);
  }
  formulario.elements.nivel.addEventListener("input", atualizarAura);

  const chaveImagemLocal = () => `${prefixoImagemLocal}${criaturaAtual?.id || "novo"}`;
  function lerImagemLocal() {
    try { return localStorage.getItem(chaveImagemLocal()) || ""; } catch { return ""; }
  }

  function atualizarImagem() {
    const valor = (imagemPendente?.dataUrl || lerImagemLocal() || criaturaAtual?.imagem || "").trim();
    const valida = Boolean(valor) && (valor.startsWith("data:image/") || bestiarioRepositorio.imagemValida(valor));
    atualizarPaleta(valida ? valor : "");
    if (valida) {
      preview.src = valor;
      preview.hidden = false;
      moldura.classList.add("com-retrato");
    } else {
      preview.removeAttribute("src");
      preview.hidden = true;
      moldura.classList.remove("com-retrato");
    }
  }
  preview.addEventListener("error", () => { preview.hidden = true; moldura.classList.remove("com-retrato"); });

  function lerComoDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.addEventListener("load", () => resolve(leitor.result));
      leitor.addEventListener("error", () => reject(new Error("Não foi possível ler a imagem.")));
      leitor.readAsDataURL(blob);
    });
  }

  // Reduz a foto do celular antes de guardar, para caber no armazenamento local e no repositório.
  async function prepararImagem(arquivo) {
    if (!/^image\//.test(arquivo.type)) throw new Error("Escolha um arquivo de imagem.");
    const origem = await lerComoDataUrl(arquivo);
    const img = await new Promise((resolve, reject) => {
      const carregada = new Image();
      carregada.addEventListener("load", () => resolve(carregada));
      carregada.addEventListener("error", () => reject(new Error("Não foi possível abrir a imagem.")));
      carregada.src = origem;
    });
    const escala = Math.min(1, tamanhoMaximoImagem / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/webp", 0.85);
    const webp = dataUrl.startsWith("data:image/webp");
    const final = webp ? dataUrl : canvas.toDataURL("image/jpeg", 0.85);
    return { dataUrl: final, extensao: webp ? "webp" : "jpg", base64: final.slice(final.indexOf(",") + 1) };
  }

  botaoImagem.addEventListener("click", () => arquivoImagem.click());
  arquivoImagem.addEventListener("change", async () => {
    const [arquivo] = arquivoImagem.files;
    arquivoImagem.value = "";
    if (!arquivo) return;
    try {
      const preparada = await prepararImagem(arquivo);
      try {
        localStorage.setItem(chaveImagemLocal(), preparada.dataUrl);
      } catch {
        mostrar("A imagem não coube no armazenamento do aparelho; ela será enviada ao GitHub ao publicar.", "erro");
      }
      imagemPendente = preparada;
      atualizarImagem();
      if (status.dataset.tipo !== "erro") mostrar("Imagem salva neste aparelho. Publique para enviá-la ao GitHub.", "sucesso");
    } catch (erro) {
      mostrar(erro.message, "erro");
    }
  });

  // Na leitura, a armadura soma o bônus de nível e o das habilidades persistentes ativas; a edição guarda apenas a base.
  let armaduraBase = 0;
  function atualizarArmadura() {
    if (editor) {
      formulario.elements.armadura.value = armaduraBase;
      return;
    }
    const nivel = Number(formulario.elements.nivel.value);
    const base = Number.isSafeInteger(nivel) && nivel >= 1 ? bestiarioRepositorio.calcularArmadura(armaduraBase, nivel) : armaduraBase;
    formulario.elements.armadura.value = base + interfaceHabilidades.bonusArmaduraAtivas();
  }
  if (!editor) formulario.addEventListener("input", atualizarArmadura);

  function linhaRemovivel(conteudo, rotulo, aoRemover) {
    const item = document.createElement("li");
    const remover = document.createElement("button");
    remover.type = "button";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", rotulo);
    remover.addEventListener("click", () => { item.remove(); aoRemover(); });
    item.append(...conteudo, remover);
    return item;
  }

  // As fases são fichas guardadas dentro do chefe; cada uma abre na própria página, com ?fase=N (a fase 1 é o chefe).
  let fasesChefe = [];
  const paginaCriatura = editor ? "criatura-editar.html" : "criatura.html";

  function desenharFases() {
    if (!editor) {
      listaFases.replaceChildren();
      atualizarSecaoChefe();
      return;
    }
    const fasesExibidas = paiFase ? (paiFase.fases || []) : fasesChefe;
    listaFases.replaceChildren(...fasesExibidas.map((fase, indice) => {
      const item = document.createElement("li");
      const texto = `Fase ${indice + 2}: ${fase.nome} (nível ${fase.nivel})`;
      if (criaturaAtual && !paiFase) {
        const link = document.createElement("a");
        link.href = `${paginaCriatura}?id=${encodeURIComponent(criaturaAtual.id)}&fase=${indice + 2}`;
        link.textContent = texto;
        item.append(link);
      } else item.textContent = texto;
      if (editor && !paiFase) {
        const remover = document.createElement("button");
        remover.type = "button";
        remover.textContent = "Remover";
        remover.setAttribute("aria-label", `Remover fase ${indice + 2}`);
        remover.addEventListener("click", () => { fasesChefe.splice(indice, 1); desenharFases(); });
        item.append(remover);
      }
      return item;
    }));
    botaoFase.disabled = fasesExibidas.length >= 10;
    atualizarSecaoChefe();
  }

  const rotulosTipo = { item: "Itens", arma: "Armas", ritual: "Rituais" };
  let catalogoItens = [];

  function adicionarRecompensa(dados = { tipo: "", nome: "", quantidade: 1 }) {
    if (!editor) {
      const item = document.createElement("li");
      item.textContent = `${dados.quantidade}× ${dados.nome}`;
      listaRecompensas.append(item);
      return;
    }
    const seletor = document.createElement("select");
    seletor.className = "recompensa-item";
    seletor.setAttribute("aria-label", "Item do catálogo");
    seletor.append(new Option("Escolha um item do catálogo", ""));
    for (const tipo of [...new Set(catalogoItens.map((i) => i.tipo))]) {
      const grupo = document.createElement("optgroup");
      grupo.label = rotulosTipo[tipo] || tipo;
      for (const entrada of catalogoItens.filter((i) => i.tipo === tipo)) grupo.append(new Option(entrada.nome, `${tipo}::${entrada.nome}`));
      seletor.append(grupo);
    }
    const atual = dados.nome ? `${dados.tipo}::${dados.nome}` : "";
    seletor.value = atual;
    if (seletor.value !== atual) {
      seletor.append(new Option(`Fora do catálogo (${dados.nome})`, atual));
      seletor.value = atual;
    }
    const quantidade = document.createElement("input");
    quantidade.type = "number";
    quantidade.className = "recompensa-quantidade";
    quantidade.min = 1;
    quantidade.max = 99;
    quantidade.step = 1;
    quantidade.value = dados.quantidade;
    quantidade.setAttribute("aria-label", "Quantidade");
    listaRecompensas.append(linhaRemovivel([seletor, quantidade], "Remover recompensa", () => {}));
  }

  function lerFases() {
    return fasesChefe;
  }

  function lerRecompensas() {
    return [...listaRecompensas.children].map((item) => {
      const [tipo, ...resto] = item.querySelector(".recompensa-item").value.split("::");
      return { tipo, nome: resto.join("::"), quantidade: Number(item.querySelector(".recompensa-quantidade").value) };
    }).filter((r) => r.nome);
  }

  function atualizarSecaoChefe() {
    const tituloRecompensas = secaoChefe.querySelector("h3");
    const faseAtual = !!paiFase;
    secaoChefe.hidden = faseAtual ? !editor : (!chefe.checked || (!editor && !listaRecompensas.children.length));
    listaFases.hidden = faseAtual;
    if (tituloRecompensas) tituloRecompensas.hidden = faseAtual;
    listaRecompensas.hidden = faseAtual;
    botaoFase.hidden = !editor;
    botaoRecompensa.hidden = !editor || faseAtual;
  }

  function preencherChefe(criatura) {
    listaRecompensas.replaceChildren();
    fasesChefe = structuredClone(criatura.fases || []);
    (criatura.recompensas || []).forEach(adicionarRecompensa);
    desenharFases();
  }

  // A ficha da fase fica dentro do chefe; um chefe ainda não publicado é salvo antes de abrir a nova fase.
  let abrirFaseAoSalvar = false;
  botaoFase.addEventListener("click", () => {
    if (paiFase) {
      location.href = `criatura-editar.html?id=${encodeURIComponent(paiFase.id)}&fase=nova`;
      return;
    }
    if (criaturaAtual) {
      location.href = `criatura-editar.html?id=${encodeURIComponent(criaturaAtual.id)}&fase=nova`;
      return;
    }
    if (!confirm("O chefe será publicado agora no bestiário do GitHub para que a fase seja criada dentro dele. Continuar?")) return;
    abrirFaseAoSalvar = true;
    botaoSalvar.click();
  });
  botaoRecompensa.addEventListener("click", () => adicionarRecompensa());

  function preencher(criatura) {
    formulario.dataset.retratoEspelhado = String(criatura.retratoEspelhado === true);
    botaoEspelhar?.setAttribute("aria-pressed", formulario.dataset.retratoEspelhado);
    nome.value = criatura.nome;
    formulario.elements.nivel.value = criatura.nivel;
    ajustarLarguraNivel();
    formulario.elements.tamanho.value = String(criatura.tamanho ?? 1);
    if (!editor) formulario.elements.tamanho.textContent = criatura.tamanho === 0.5 ? "½" : String(criatura.tamanho ?? 1);
    formulario.elements.vida.value = criatura.vida;
    vidaAtual.value = criatura.vida;
    // A leitura mostra a armadura com o bônus de nível; a edição guarda apenas a base.
    armaduraBase = criatura.armadura;
    atualizarArmadura();
    descricao.value = criatura.descricao;
    fraqueza.value = criatura.fraqueza || "";
    chefe.checked = criatura.chefe === true;
    paranormal.checked = criatura.paranormal === true;
    iaCriatura = criatura.ia;
    gavetaDeIa?.carregar(iaCriatura);
    preencherChefe(criatura);
    for (const campo of bestiarioRepositorio.atributos) {
      formulario.elements[campo].value = criatura.atributos[campo];
      normalizarDado(formulario.elements[campo]);
    }
    for (const campo of bestiarioRepositorio.pericias) {
      const entrada = formulario.elements[campo];
      const linha = entrada.closest(".pericia");
      const usada = campo in criatura.pericias;
      entrada.value = criatura.pericias[campo] ?? 2;
      normalizarDado(entrada);
      if (editor) definirPericiaRemovida(linha, !usada);
      else if (!usada) linha.remove();
    }
    const poderes = criatura.habilidades.map(criarHabilidade);
    listaHabilidades.replaceChildren(...poderes);
    poderes.forEach((poder, indice) => interfaceHabilidades.carregar(poder, criatura.habilidades[indice]));
    atualizarArmadura();
    atualizarImagem();
    atualizarAura();
    atualizarVida();
    progressaoCriatura.reiniciar();
    ajustarCampos();
    document.title = `${criatura.nome || "Criatura"} | Bestiário`;
  }

  function coletar() {
    const valor = (campo) => formulario.elements[campo].value;
    const inteiro = (campo) => (valor(campo).trim() === "" ? NaN : Number(valor(campo)));
    const imagem = (criaturaAtual?.imagem || "").trim();
    const pericias = Object.fromEntries(bestiarioRepositorio.pericias.filter((campo) => !formulario.elements[campo].disabled)
      .map((campo) => [campo, inteiro(campo)]));
    return {
      id: criaturaAtual?.id,
      retratoEspelhado: formulario.dataset.retratoEspelhado === "true",
      nome: nome.value.trim(),
      nivel: inteiro("nivel"),
      tamanho: Number(valor("tamanho")),
      descricao: descricao.value.trim(),
      ...(fraqueza.value.trim() ? { fraqueza: fraqueza.value.trim() } : {}),
      ...(paranormal.checked ? { paranormal: true } : {}),
      ...(chefe.checked ? { chefe: true } : {}),
      ...(iaCriatura ? { ia: iaCriatura } : {}),
      ...(chefe.checked && lerFases().length ? { fases: lerFases() } : {}),
      ...(chefe.checked && lerRecompensas().length ? { recompensas: lerRecompensas() } : {}),
      vida: bestiarioRepositorio.calcularVida(inteiro("nivel"), inteiro("fisico"), pericias.vigor ?? 2, pericias.sobrevivencia ?? 2),
      armadura: inteiro("armadura"),
      atributos: Object.fromEntries(bestiarioRepositorio.atributos.map((campo) => [campo, inteiro(campo)])),
      pericias,
      habilidades: [...listaHabilidades.querySelectorAll(".poder")].map(lerHabilidade).filter((item) => item.nome || item.descricao),
      ...(imagem ? { imagem } : {})
    };
  }

  function bloquear(valor) {
    ocupado = valor;
    botaoSalvar.disabled = botaoRemover.disabled = botaoRemoverHabilidade.disabled = valor;
  }

  async function publicar(lista, mensagemSucesso) {
    bloquear(true);
    mostrar("Publicando no GitHub...");
    try {
      sha = await repositorio.salvar(lista, sha);
      criaturas = lista;
      mostrar(mensagemSucesso, "sucesso");
      return true;
    } catch (erro) {
      mostrar(`Não foi possível publicar: ${erro.message}`, "erro");
      return false;
    } finally {
      bloquear(false);
    }
  }

  botaoSalvar.addEventListener("click", async () => {
    const abrirFase = abrirFaseAoSalvar;
    abrirFaseAoSalvar = false;
    if (ocupado) return;
    const dados = coletar();
    if (carregamento) {
      try {
        await (carregamento = carregamento.catch(carregarLista));
      } catch (erro) {
        mostrar(`Não foi possível ler o bestiário: ${erro.message}`, "erro");
        return;
      }
    }
    if (!bestiarioRepositorio.imagemValida(dados.imagem)) {
      mostrar("Informe um caminho de imagem do projeto ou uma URL HTTPS válida.", "erro");
      return;
    }
    let id;
    try {
      id = paiFase ? criaturaAtual.id : bestiarioRepositorio.novoId(dados.nome, criaturas, criaturaAtual?.id);
    } catch (erro) {
      mostrar(erro.message, "erro");
      return;
    }
    if (paiFase && ((!dados.imagem && !imagemPendente) || (dados.imagem && dados.imagem === paiFase.imagem))) {
      mostrar("Cada fase precisa de uma imagem própria: use Escolher imagem.", "erro");
      return;
    }
    let imagemPublicada = dados.imagem;
    if (imagemPendente) {
      imagemPublicada = `imagens/bestiario/${id}.${imagemPendente.extensao}`;
      bloquear(true);
      mostrar("Enviando imagem ao GitHub...");
      try {
        await repositorio.salvarImagem(imagemPublicada, imagemPendente.base64);
      } catch (erro) {
        mostrar(`Não foi possível enviar a imagem: ${erro.message}`, "erro");
        return;
      } finally {
        bloquear(false);
      }
    }
    const criatura = { ...dados, id, ...(imagemPublicada ? { imagem: imagemPublicada } : {}) };
    const { id: _, ...conteudoFase } = criatura;
    if (!bestiarioRepositorio.criaturaValida(criatura) || (paiFase && !bestiarioRepositorio.faseValida(conteudoFase))) {
      mostrar("Preencha nome, nível, vida e armadura com valores válidos.", "erro");
      return;
    }
    let paiAtualizado = null;
    if (paiFase) {
      const fases = [...(paiFase.fases || [])];
      fases[indiceFase] = conteudoFase;
      paiAtualizado = { ...paiFase, fases };
    }
    const nova = paiFase ? criaturas.map((item) => item.id === paiFase.id ? paiAtualizado : item)
      : criaturaAtual ? criaturas.map((item) => item.id === criaturaAtual.id ? criatura : item) : [...criaturas, criatura];
    if (await publicar(nova, "Criatura publicada no GitHub.")) {
      if (imagemPendente) {
        try {
          localStorage.setItem(`${prefixoImagemLocal}${id}`, imagemPendente.dataUrl);
          if (criaturaAtual === null || criaturaAtual.id !== id) localStorage.removeItem(`${prefixoImagemLocal}novo`);
        } catch { /* o arquivo já está no GitHub */ }
        imagemPendente = null;
      }
      criaturaAtual = criatura;
      if (paiFase) paiFase = paiAtualizado;
      atualizarLinks();
      desenharFases();
      botaoRemover.hidden = false;
      if (abrirFase && !paiFase) {
        location.href = `criatura-editar.html?id=${encodeURIComponent(id)}&fase=nova`;
        return;
      }
      history.replaceState(null, "", paiFase ? `?id=${encodeURIComponent(paiFase.id)}&fase=${indiceFase + 2}` : `?id=${encodeURIComponent(id)}`);
    }
  });

  botaoRemover.addEventListener("click", async () => {
    if (paiFase) {
      if (ocupado || !confirm("Remover esta fase do chefe no bestiário público do GitHub?")) return;
      const fases = (paiFase.fases || []).filter((_, indice) => indice !== indiceFase);
      const { fases: _antigas, ...semFases } = paiFase;
      const atualizado = fases.length ? { ...semFases, fases } : semFases;
      if (await publicar(criaturas.map((item) => (item.id === paiFase.id ? atualizado : item)), "Fase removida.")) location.href = `criatura-editar.html?id=${encodeURIComponent(paiFase.id)}`;
      return;
    }
    if (ocupado || !criaturaAtual || !confirm("Remover esta criatura do bestiário público no GitHub?")) return;
    if (await publicar(criaturas.filter((item) => item.id !== criaturaAtual.id), "Criatura removida.")) location.href = "bestiario.html";
  });

  opcional("#usar-token").addEventListener("click", () => {
    const credencial = opcional("#token-criatura").value.trim();
    if (!credencial) {
      opcional("#status-token").textContent = "Informe um token do GitHub.";
      return;
    }
    localStorage.setItem(chaveToken, credencial);
    opcional("#token-criatura").value = "";
    opcional("#status-token").textContent = "Token guardado nesta sessão.";
  });

  let carregamento = null;
  let indicadoresEstado = null;

  const seletorValores = ".valor-recurso, .metadado-nivel input, .nome-habilidade input, .descricao-poder textarea, .descricao-criatura textarea";
  const moldurasRetrato = $(".moldura-retrato");

  // Tudo começa borrado; segurar a imagem por um segundo revela ou borra tudo de novo.
  function ativarOcultacao() {
    corpo.classList.add("ficha-npc-valores-ocultos");
    moldurasRetrato.title = "Mantenha pressionado por um segundo para revelar todos os valores";
    moldurasRetrato.tabIndex = 0;
    moldurasRetrato.setAttribute("role", "button");
    moldurasRetrato.setAttribute("aria-label", "Revelar todos os valores da criatura");

    function alternarTudo() {
      const revelar = corpo.classList.contains("ficha-npc-valores-ocultos");
      corpo.classList.toggle("ficha-npc-valores-ocultos", !revelar);
      document.querySelectorAll(".valor-npc-revelado").forEach((valor) => valor.classList.remove("valor-npc-revelado"));
      moldurasRetrato.title = revelar ? "Mantenha pressionado por um segundo para borrar os valores" : "Mantenha pressionado por um segundo para revelar todos os valores";
    }
    const pressao = pressaoLonga(moldurasRetrato, { alvo: () => moldurasRetrato, aoSegurar: alternarTudo });
    // Os campos ignoram o toque (pointer-events: none), então o campo segurado é achado pela posição; os dados têm gesto próprio.
    const campoNoPonto = (evento) => [...formulario.querySelectorAll(seletorValores)].find((campo) => {
      const caixa = campo.getBoundingClientRect();
      return evento.clientX >= caixa.left && evento.clientX <= caixa.right && evento.clientY >= caixa.top && evento.clientY <= caixa.bottom;
    }) ?? null;
    pressaoLonga(document, {
      alvo: (evento) => (corpo.classList.contains("ficha-npc-valores-ocultos") && !moldurasRetrato.contains(evento.target) ? campoNoPonto(evento) : null),
      aoSegurar: (campo) => campo.classList.toggle("valor-npc-revelado")
    });
    moldurasRetrato.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); alternarTudo(); }
    });
    moldurasRetrato.addEventListener("pointerleave", pressao.cancelar);
  }

  // Toque rápido rola o dado; segurar entra no modo de seleção para rolar vários dados e habilidades juntos.
  function ativarRolagem() {
    const selecionados = new Set();
    const habilidadesSelecionadas = new Set();
    const consultas = new Set();
    let modoSelecao = false;
    let cliqueSuprimido = null;
    const painel = document.createElement("aside");
    painel.className = "painel-rolagem painel-rolagem-criatura";
    painel.setAttribute("aria-label", "Resultado dos dados");
    painel.hidden = true;
    painel.innerHTML = `<div class="cabecalho-rolagem"><strong>Rolagem de dados</strong>
      <button type="button" class="fechar-rolagem" aria-label="Fechar resultado da rolagem">×</button></div>
      <div class="resultado-rolagem" role="status" aria-live="polite"></div>`;
    const resultado = painel.querySelector(".resultado-rolagem");
    const areaDados = document.createElement("div");
    areaDados.className = "area-animacao-dados";
    areaDados.setAttribute("aria-hidden", "true");
    areaDados.hidden = true;
    const animar = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    const barra = document.createElement("div");
    barra.className = "acoes-selecao-criatura";
    barra.hidden = true;
    barra.innerHTML = `<p class="dica-selecao">Toque nos dados e nas habilidades para marcar ou desmarcar. Depois, toque em Rolar selecionados.</p>
      <span class="contagem-selecao-criatura"></span>
      <span><button type="button" class="botao-ficha rolar-selecionados-criatura">Rolar selecionados</button>
      <button type="button" class="botao-ficha cancelar-selecao-criatura">Cancelar</button></span>`;
    document.body.append(areaDados, painel, barra);
    // Mantém os dados guardados de Furtividade acima da barra de seleção e do resultado da rolagem.
    const atualizarDeslocamentoFurtividade = () => {
      const altura = [barra, painel].reduce((maior, janela) => (janela.hidden ? maior : Math.max(maior, janela.offsetHeight + 8)), 0);
      document.documentElement.style.setProperty("--deslocamento-furtividade", `${altura}px`);
    };
    const observadorJanelas = new ResizeObserver(atualizarDeslocamentoFurtividade);
    [barra, painel].forEach((janela) => {
      observadorJanelas.observe(janela);
      new MutationObserver(atualizarDeslocamentoFurtividade).observe(janela, { attributes: true, attributeFilter: ["hidden"] });
    });
    const contagem = barra.querySelector(".contagem-selecao-criatura");
    const botaoRolar = barra.querySelector(".rolar-selecionados-criatura");
    // A criatura vem do bestiário compartilhado; os dados guardados ficam neste navegador, por criatura.
    const chaveFurtividade = `criatura-furtividade-${criaturaAtual.id}`;
    const furtividade = furtividadeGuardados.criar({
      raiz: document.body,
      aoAlterar: () => {
        try { localStorage.setItem(chaveFurtividade, JSON.stringify(furtividade.coletar())); } catch { /* sem armazenamento local os dados valem só nesta sessão */ }
      }
    });
    try {
      const salvos = JSON.parse(localStorage.getItem(chaveFurtividade) || "[]");
      if (furtividadeGuardados.valido(salvos)) furtividade.carregar(salvos);
    } catch { /* dados guardados ilegíveis são ignorados */ }
    const rolagem = criaturaRolagem.criar({ formulario, corpo, interfaceHabilidades, painel, resultado, areaDados, animacao: () => animar, furtividade });
    const dadosDa = (dado) => dado.querySelector(".dado-valor");

    function destacarBonus() {
      const nomes = new Set();
      habilidadesSelecionadas.forEach((poder) => {
        const detalhes = interfaceHabilidades.detalhesParaRolagem(poder);
        if (!detalhes) return;
        const efetiva = progressaoClasses.habilidade(poder.querySelector(".nome-habilidade input").value.trim(), "", "",
          progressaoFicha.nivelValido(formulario.elements.nivel.value) ? formulario.elements.nivel.value : 1, { ...detalhes });
        ["bonusPericia", "bonusAtributo"].forEach((campo) => {
          const bonus = efetiva && efetiva[campo];
          if (bonus && Number(bonus.bonus) > 0) String(bonus.nome || "").split(/\s+ou\s+/i).forEach((nome) => nomes.add(habilidadesFicha.normalizarNome(nome)));
        });
      });
      formulario.querySelectorAll(".pericia, .atributo").forEach((linha) => {
        linha.classList.toggle("bonus-habilidade-destacado", nomes.has(habilidadesFicha.normalizarNome(rolagem.rotuloDado(linha.querySelector(".dado-pericia")))));
      });
    }
    function atualizar() {
      barra.hidden = !modoSelecao;
      contagem.textContent = `${selecionados.size} dado(s) e ${habilidadesSelecionadas.size} habilidade(s) selecionado(s)`;
      botaoRolar.disabled = (!selecionados.size && !habilidadesSelecionadas.size) || consultas.size > 0;
      destacarBonus();
    }
    function limpar() {
      selecionados.forEach((dado) => { dado.classList.remove("dado-selecionado"); dado.removeAttribute("aria-pressed"); });
      selecionados.clear();
      habilidadesSelecionadas.forEach((poder) => { poder.classList.remove("habilidade-selecionada"); poder.removeAttribute("aria-selected"); });
      habilidadesSelecionadas.clear();
      modoSelecao = false;
      atualizar();
    }
    function alternar(dado) {
      if (rolagem.dadoOculto(dado)) {
        rolagem.fechar();
        dadosDa(dado).classList.add("valor-npc-revelado");
        return;
      }
      modoSelecao = true;
      rolagem.fechar();
      if (selecionados.delete(dado)) {
        dado.classList.remove("dado-selecionado");
        dado.removeAttribute("aria-pressed");
      } else {
        selecionados.add(dado);
        dado.classList.add("dado-selecionado");
        dado.setAttribute("aria-pressed", "true");
      }
      atualizar();
    }
    function consultar(poder) {
      if (interfaceHabilidades.detalhesParaRolagem(poder) || consultas.has(poder)) return;
      consultas.add(poder);
      interfaceHabilidades.consultarParaRolagem(poder).catch(() => {}).finally(() => {
        consultas.delete(poder);
        atualizar();
      });
    }
    function alternarHabilidade(poder) {
      if (rolagem.habilidadeOculta(poder)) return;
      modoSelecao = true;
      rolagem.fechar();
      if (habilidadesSelecionadas.delete(poder)) {
        poder.classList.remove("habilidade-selecionada");
        poder.removeAttribute("aria-selected");
      } else {
        habilidadesSelecionadas.add(poder);
        poder.classList.add("habilidade-selecionada");
        poder.setAttribute("aria-selected", "true");
        consultar(poder);
      }
      atualizar();
    }
    function tocar(dado) {
      if (modoSelecao) alternar(dado);
      else rolagem.rolar([dado]);
    }

    pressaoLonga(formulario, {
      duracao: 600,
      alvo: (evento) => evento.target instanceof Element ? evento.target.closest(".dado-pericia") : null,
      aoSegurar: alternar,
      aoToque: tocar
    });
    pressaoLonga(formulario, {
      duracao: 550,
      alvo: (evento) => evento.target instanceof Element ? evento.target.closest(".poder") : null,
      aoSegurar: (poder) => {
        if (rolagem.habilidadeOculta(poder)) return;
        cliqueSuprimido = poder;
        alternarHabilidade(poder);
      }
    });
    // Em modo de seleção o toque na habilidade a marca em vez de abrir os detalhes; depois de um toque longo o clique seguinte é ignorado.
    formulario.addEventListener("click", (evento) => {
      const poder = evento.target instanceof Element ? evento.target.closest(".poder") : null;
      if (!poder) return;
      if (cliqueSuprimido === poder) {
        cliqueSuprimido = null;
        evento.stopImmediatePropagation();
      } else if (modoSelecao) {
        evento.stopImmediatePropagation();
        alternarHabilidade(poder);
      }
    }, true);
    document.querySelectorAll(".dado-pericia").forEach((dado) => {
      dado.tabIndex = 0;
      dado.setAttribute("role", "button");
      dado.addEventListener("keydown", (evento) => {
        if (evento.key !== "Enter" && evento.key !== " ") return;
        evento.preventDefault();
        if (evento.shiftKey) alternar(dado);
        else tocar(dado);
      });
    });
    botaoRolar.addEventListener("click", () => {
      if (!selecionados.size && !habilidadesSelecionadas.size) return;
      if (rolagem.rolar([...selecionados], [...habilidadesSelecionadas])) limpar();
    });
    painel.querySelector(".fechar-rolagem").addEventListener("click", rolagem.fechar);
    $(".acionar-dado-continuo").addEventListener("click", (evento) => { evento.preventDefault(); rolagem.abrirVida(); });
    $(".rolar-armadura").addEventListener("click", rolagem.mostrarArmadura);
    barra.querySelector(".cancelar-selecao-criatura").addEventListener("click", limpar);
  }

  async function carregarLista() {
    ({ criaturas, sha } = await repositorio.carregar());
    if (editor) {
      catalogoItens = await fetch("solo/loot-catalogo.json").then((r) => (r.ok ? r.json() : [])).catch(() => []);
      const recompensas = lerRecompensas();
      listaRecompensas.replaceChildren();
      recompensas.forEach(adicionarRecompensa);
    }
  }

  async function iniciar() {
    window.addEventListener("pageshow", () => simbolosPopups.sortearFundo($(".ficha-cv")));
    formulario.inert = true;
    const progressao = editor ? null : progressaoClasses.carregar().catch(() => { /* sem a progressão as habilidades usam apenas os valores cadastrados */ });
    definirEdicao(editor);
    botaoSalvar.disabled = true;
    try {
      ativarProgressao();
      if (editor && !idCriatura) {
        carregamento = carregarLista();
        carregamento.catch((erro) => mostrar(`Não foi possível ler o bestiário: ${erro.message}`, "erro"));
        criaturaAtual = null;
        preencher({ nome: "", nivel: 1, descricao: "", vida: 1, armadura: 0,
          atributos: { fisico: 2, mente: 2, emocao: 2 },
          pericias: Object.fromEntries(bestiarioRepositorio.pericias.map((campo) => [campo, 2])),
          habilidades: [{ nome: "", custo: "", descricao: "" }] });
      } else {
        await carregarLista();
        criaturaAtual = criaturas.find((item) => item.id === idCriatura);
        if (!criaturaAtual) throw new Error("Criatura não encontrada no bestiário.");
        const pedidoFase = parametros.get("fase");
        if (pedidoFase) {
          paiFase = criaturaAtual;
          const nova = pedidoFase === "nova";
          indiceFase = nova ? (paiFase.fases || []).length : Number(pedidoFase) - 2;
          if (!paiFase.chefe || (nova && (!editor || indiceFase >= 10)) || (!nova && !paiFase.fases?.[indiceFase])) throw new Error("Fase não encontrada neste chefe.");
          // A nova fase começa com tudo o que foi preenchido no chefe, exceto o que é próprio de cada fase.
          const base = nova ? (({ id: _id, nome: _nome, imagem: _imagem, fases: _fases, recompensas: _recompensas, chefe: _chefe, ...herdado }) =>
            ({ ...structuredClone(herdado), nome: "" }))(paiFase) : paiFase.fases[indiceFase];
          criaturaAtual = { ...base, id: `${paiFase.id}-fase-${indiceFase + 2}` };
          corpo.classList.add("modo-fase-chefe");
        }
        preencher(criaturaAtual);
        botaoRemover.hidden = paiFase && indiceFase >= (paiFase.fases || []).length;
        if (!editor) { await progressao; ativarOcultacao(); ativarRolagem(); indicadoresEstado = criarIndicadoresEstado(formulario, { vida: "vida" }, { ignorarOcultacao: true }); }
      }
      definirEdicao(editor);
      atualizarLinks();
      if (editor) barraAcoes.classList.remove("esconder");
      formulario.inert = false;
      botaoSalvar.disabled = false;
    } catch (erro) {
      mostrar(`Não foi possível carregar a criatura: ${erro.message}`, "erro");
    }
  }

  // A IA de combate fica na ficha da criatura e é lida pela cena de combate e pelo RPG solo.
  const botaoIa = opcional(".botao-ia-criatura");
  const gavetaDeIa = editor && botaoIa ? gavetaIa.criar({
    raiz: document.body,
    acoes: () => simulacaoCombate.listarAcoes({ tipo: "Criatura", nome: nome.value, dados: coletar() }),
    alcance: (acao) => combateSolo.alcance(acao),
    aoAlterar: (ia) => { iaCriatura = ia; },
    criatura: {
      obter: () => ({ chefe: chefe.checked, paranormal: paranormal.checked, podeSerChefe: !paiFase }),
      aoAlterar: (tipo) => { chefe.checked = tipo.chefe; paranormal.checked = tipo.paranormal; atualizarSecaoChefe(); }
    }
  }) : null;
  botaoIa?.addEventListener("click", () => gavetaDeIa?.abrir());

  iniciar();
})();
