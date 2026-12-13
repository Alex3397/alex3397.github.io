(() => {
  const chaveToken = "fichas-github-token-sessao";
  const periciasPorLado = {
    esquerdo: ["Acrobacia", "Atletismo", "Bruxaria", "Furtividade"],
    direito: ["Luta", "Pontaria", "Vigor"]
  };
  const $ = (seletor) => document.querySelector(seletor);
  const formulario = $(".cartao-ficha");
  const listaHabilidades = $(".lista-habilidades");
  const nome = $(".nome-personagem");
  const descricao = $("[name=descricao]");
  const fraqueza = $("[name=fraqueza]");
  const status = $(".status-ficha");
  const botaoSalvar = $(".botao-salvar-criatura");
  const botaoRemover = $(".botao-remover-criatura");
  const botaoAdicionar = $(".botao-adicionar-habilidade");
  const preview = $(".preview-retrato");
  const moldura = $(".moldura-retrato");
  const medidor = document.createElement("canvas").getContext("2d");
  const parametros = new URLSearchParams(location.search);
  const idCriatura = parametros.get("id");
  const repositorio = bestiarioRepositorio.criar({ token: () => sessionStorage.getItem(chaveToken) || "" });
  let criaturas = [];
  let sha = null;
  let criaturaAtual = null;
  let ocupado = false;
  let contadorHabilidades = 0;

  function mostrar(mensagem, tipo = "info") {
    status.textContent = mensagem;
    status.dataset.tipo = tipo;
  }

  function normalizarDado(input) {
    const informado = Number(input.value) || 2;
    const valor = Math.min(20, Math.max(2, Math.round((informado - 2) / 2) * 2 + 2));
    input.value = valor;
    input.closest(".dado-pericia").dataset.lados = valor;
  }

  function habilitarDado(input) {
    input.addEventListener("change", () => normalizarDado(input));
    input.closest(".dado-pericia").addEventListener("wheel", (evento) => {
      if (evento.deltaY === 0) return;
      normalizarDado(input);
      const atual = Number(input.value);
      const novo = Math.min(20, Math.max(2, atual + (evento.deltaY < 0 ? 2 : -2)));
      if (novo === atual) return;
      evento.preventDefault();
      input.value = novo;
      normalizarDado(input);
    }, { passive: false });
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
    dado.dataset.lados = "2";
    const input = document.createElement("input");
    Object.assign(input, { className: "valor-pericia dado-valor", type: "number", name: chave, min: "2", max: "20", step: "2", value: "2" });
    input.setAttribute("aria-label", `Valor de ${rotulo}`);
    dado.append(input);
    habilitarDado(input);
    linha.append(texto, dado);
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
    titulo.append(
      campoHabilidade("nome-habilidade", `Nome da habilidade ${numero}`, `habilidade-${numero}`, "Habilidade", "input"),
      campoHabilidade("custo-habilidade", `Custo da habilidade ${numero}`, `custo-habilidade-${numero}`, "Custo", "input")
    );
    const texto = campoHabilidade("descricao-poder", `Descrição da habilidade ${numero}`, `descricao-habilidade-${numero}`, "Descrição da habilidade...", "textarea");
    const acoes = document.createElement("div");
    acoes.className = "acoes-habilidade";
    const passar = document.createElement("button");
    passar.type = "button";
    passar.className = "botao-passar-habilidade";
    passar.textContent = "Passar para personagem";
    passar.addEventListener("click", () => abrirPassagem(poder));
    const remover = document.createElement("button");
    remover.type = "button";
    remover.className = "botao-remover-habilidade";
    remover.textContent = "Remover";
    remover.setAttribute("aria-label", `Remover habilidade ${numero}`);
    remover.addEventListener("click", () => poder.remove());
    acoes.append(passar, remover);
    poder.append(titulo, texto, acoes);
    poder.querySelector(".nome-habilidade input").value = dados.nome;
    poder.querySelector(".custo-habilidade input").value = dados.custo;
    poder.querySelector(".descricao-poder textarea").value = dados.descricao;
    return poder;
  }

  function lerHabilidade(poder) {
    return {
      nome: poder.querySelector(".nome-habilidade input").value.trim(),
      custo: poder.querySelector(".custo-habilidade input").value.trim(),
      descricao: poder.querySelector(".descricao-poder textarea").value.trim()
    };
  }

  botaoAdicionar.addEventListener("click", () => listaHabilidades.append(criarHabilidade()));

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
  function ajustarCampos() {
    ajustarNome();
  }
  nome.addEventListener("input", ajustarNome);
  window.addEventListener("resize", ajustarCampos);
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

  function atualizarImagem() {
    const valor = (criaturaAtual?.imagem || "").trim();
    const valida = Boolean(valor) && bestiarioRepositorio.imagemValida(valor);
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

  function preencher(criatura) {
    nome.value = criatura.nome;
    formulario.elements.nivel.value = criatura.nivel;
    formulario.elements.vida.value = criatura.vida;
    formulario.elements.armadura.value = criatura.armadura;
    descricao.value = criatura.descricao;
    fraqueza.value = criatura.fraqueza || "";
    for (const campo of [...bestiarioRepositorio.atributos, ...bestiarioRepositorio.pericias]) {
      formulario.elements[campo].value = (criatura.atributos[campo] ?? criatura.pericias[campo]);
      normalizarDado(formulario.elements[campo]);
    }
    listaHabilidades.replaceChildren(...criatura.habilidades.map(criarHabilidade));
    atualizarImagem();
    atualizarAura();
    ajustarCampos();
    document.title = `${criatura.nome || "Criatura"} | Bestiário`;
  }

  function coletar() {
    const valor = (campo) => formulario.elements[campo].value;
    const inteiro = (campo) => (valor(campo).trim() === "" ? NaN : Number(valor(campo)));
    const imagem = (criaturaAtual?.imagem || "").trim();
    return {
      id: criaturaAtual?.id,
      nome: nome.value.trim(),
      nivel: inteiro("nivel"),
      descricao: descricao.value.trim(),
      ...(fraqueza.value.trim() ? { fraqueza: fraqueza.value.trim() } : {}),
      vida: inteiro("vida"),
      armadura: inteiro("armadura"),
      atributos: Object.fromEntries(bestiarioRepositorio.atributos.map((campo) => [campo, inteiro(campo)])),
      pericias: Object.fromEntries(bestiarioRepositorio.pericias.map((campo) => [campo, inteiro(campo)])),
      habilidades: [...listaHabilidades.querySelectorAll(".poder")].map(lerHabilidade).filter((item) => item.nome || item.descricao || item.custo),
      ...(imagem ? { imagem } : {})
    };
  }

  function bloquear(valor) {
    ocupado = valor;
    botaoSalvar.disabled = botaoRemover.disabled = valor;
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
      id = bestiarioRepositorio.novoId(dados.nome, criaturas, criaturaAtual?.id);
    } catch (erro) {
      mostrar(erro.message, "erro");
      return;
    }
    const criatura = { ...dados, id };
    if (!bestiarioRepositorio.criaturaValida(criatura)) {
      mostrar("Preencha nome, nível, vida e armadura com valores válidos.", "erro");
      return;
    }
    const nova = criaturaAtual ? criaturas.map((item) => item.id === criaturaAtual.id ? criatura : item) : [...criaturas, criatura];
    if (await publicar(nova, "Criatura publicada no GitHub.")) {
      criaturaAtual = criatura;
      botaoRemover.hidden = false;
      history.replaceState(null, "", `?id=${encodeURIComponent(id)}`);
    }
  });

  botaoRemover.addEventListener("click", async () => {
    if (ocupado || !criaturaAtual || !confirm("Remover esta criatura do bestiário público no GitHub?")) return;
    if (await publicar(criaturas.filter((item) => item.id !== criaturaAtual.id), "Criatura removida.")) location.href = "bestiario.html";
  });

  $("#usar-token").addEventListener("click", () => {
    const credencial = $("#token-criatura").value.trim();
    if (!credencial) {
      $("#status-token").textContent = "Informe um token do GitHub.";
      return;
    }
    sessionStorage.setItem(chaveToken, credencial);
    $("#token-criatura").value = "";
    $("#status-token").textContent = "Token guardado nesta sessão.";
  });

  const dialogo = $(".dialogo-passar-habilidade");
  const seletor = $("#personagem-habilidade");
  const statusDialogo = dialogo.querySelector(".menu-ficha-dialog-status");
  const confirmar = dialogo.querySelector(".menu-ficha-dialog-confirmar");
  let habilidadeEmPassagem = null;

  async function abrirPassagem(poder) {
    const habilidade = lerHabilidade(poder);
    if (!habilidade.nome) {
      mostrar("Dê um nome à habilidade antes de passá-la a um personagem.", "erro");
      return;
    }
    habilidadeEmPassagem = habilidade;
    dialogo.querySelector(".resumo-passar-habilidade").textContent = `Habilidade: ${habilidade.nome}`;
    seletor.disabled = confirmar.disabled = true;
    seletor.replaceChildren(new Option("Carregando personagens...", ""));
    statusDialogo.textContent = "";
    simbolosPopups.sortear(dialogo);
    dialogo.showModal();
    try {
      const personagens = (await armazenamentoFichas.listar()).filter((item) => !item.npc);
      if (!personagens.length) {
        seletor.replaceChildren(new Option("Nenhum personagem neste navegador", ""));
        statusDialogo.textContent = "Abra ou crie um personagem neste navegador para receber habilidades.";
        return;
      }
      seletor.replaceChildren(new Option("Selecione um personagem", ""), ...personagens.map((item) => new Option(item.nome || "(sem nome)", item.id)));
      seletor.disabled = false;
    } catch (erro) {
      seletor.replaceChildren(new Option("Não foi possível listar", ""));
      statusDialogo.textContent = `Não foi possível listar os personagens: ${erro.message}`;
    }
  }

  seletor.addEventListener("change", () => { confirmar.disabled = !seletor.value; });
  dialogo.querySelector(".menu-ficha-dialog-cancelar").addEventListener("click", () => dialogo.close());
  confirmar.addEventListener("click", async () => {
    confirmar.disabled = seletor.disabled = true;
    try {
      const ficha = await armazenamentoFichas.ler(seletor.value);
      if (!ficha || !Array.isArray(ficha.habilidades)) throw new Error("A ficha selecionada é inválida.");
      const vazia = ficha.habilidades.findIndex((item) => !item.nome.trim() && !item.descricao.trim() && !item.custo.trim() && !item.detalhes);
      const copia = { nome: habilidadeEmPassagem.nome, custo: habilidadeEmPassagem.custo, descricao: habilidadeEmPassagem.descricao };
      if (vazia >= 0) ficha.habilidades[vazia] = copia;
      else ficha.habilidades.push(copia);
      await armazenamentoFichas.salvar(seletor.value, ficha, true);
      dialogo.close();
      mostrar(`Habilidade "${copia.nome}" passada para ${ficha.identificacao?.nome || "o personagem"}.`, "sucesso");
    } catch (erro) {
      statusDialogo.textContent = `Não foi possível passar a habilidade: ${erro.message}`;
      seletor.disabled = false;
      confirmar.disabled = !seletor.value;
    }
  });

  let carregamento = null;

  const seletorValores = [
    ".grade-atributos .dado-valor", ".grade-pericias .dado-valor", ".valor-recurso", ".metadado-nivel input",
    ".nome-habilidade input", ".custo-habilidade input", ".descricao-poder textarea", ".descricao-criatura textarea"
  ].join(", ");
  const corpo = document.body;
  const moldurasRetrato = $(".moldura-retrato");

  // Como nos NPCs: tudo começa borrado; segurar um valor o revela e segurar a imagem revela ou oculta tudo.
  function ativarOcultacao() {
    let pressao = null;
    let suprimido = null;
    corpo.classList.add("ficha-npc-valores-ocultos");
    moldurasRetrato.title = "Mantenha pressionado por um segundo para revelar ou ocultar todos os valores";
    moldurasRetrato.tabIndex = 0;
    moldurasRetrato.setAttribute("role", "button");
    moldurasRetrato.setAttribute("aria-label", "Revelar ou ocultar todos os valores da criatura");

    const cancelar = () => { if (pressao) clearTimeout(pressao.temporizador); pressao = null; };
    function alternarTudo() {
      const ocultos = corpo.classList.toggle("ficha-npc-valores-ocultos");
      document.querySelectorAll(".valor-npc-revelado").forEach((valor) => valor.classList.remove("valor-npc-revelado"));
      if (ocultos) document.querySelectorAll(seletorValores).forEach((valor) => valor.blur());
    }
    function segurar(evento, aoConcluir) {
      if (!evento.isPrimary || evento.button !== 0) return;
      cancelar();
      const atual = { temporizador: setTimeout(() => {
        if (pressao !== atual) return;
        aoConcluir();
      }, 1000) };
      pressao = atual;
    }

    document.addEventListener("pointerdown", (evento) => {
      if (!(evento.target instanceof Element) || !corpo.classList.contains("ficha-npc-valores-ocultos")) return;
      const valor = evento.target.closest(seletorValores);
      if (!valor || valor.classList.contains("valor-npc-revelado")) return;
      evento.stopPropagation();
      evento.preventDefault();
      segurar(evento, () => { valor.classList.toggle("valor-npc-revelado"); suprimido = valor; });
    }, true);
    document.addEventListener("click", (evento) => {
      if (!suprimido || !(evento.target instanceof Element) || evento.target.closest(seletorValores) !== suprimido) return;
      evento.preventDefault();
      evento.stopImmediatePropagation();
      suprimido = null;
    }, true);
    moldurasRetrato.addEventListener("pointerdown", (evento) => segurar(evento, alternarTudo));
    moldurasRetrato.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") { evento.preventDefault(); alternarTudo(); }
    });
    moldurasRetrato.addEventListener("pointerleave", cancelar);
    for (const tipo of ["pointerup", "pointercancel"]) document.addEventListener(tipo, cancelar);
    window.addEventListener("blur", cancelar);
    document.addEventListener("contextmenu", (evento) => {
      if (evento.target instanceof Element && corpo.classList.contains("ficha-npc-valores-ocultos")
          && (pressao || evento.target.closest(seletorValores))) evento.preventDefault();
    });
  }

  async function carregarLista() {
    ({ criaturas, sha } = await repositorio.carregar());
  }

  async function iniciar() {
    window.addEventListener("pageshow", () => simbolosPopups.sortearFundo($(".ficha-cv")));
    formulario.inert = true;
    botaoSalvar.disabled = true;
    try {
      if (parametros.has("novo")) {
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
        preencher(criaturaAtual);
        botaoRemover.hidden = false;
        ativarOcultacao();
      }
      formulario.inert = false;
      botaoSalvar.disabled = false;
    } catch (erro) {
      mostrar(`Não foi possível carregar a criatura: ${erro.message}`, "erro");
    }
  }

  iniciar();
})();
