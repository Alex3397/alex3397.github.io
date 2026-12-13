(() => {
  const chaveToken = "fichas-github-token-sessao";
  const periciasPorLado = {
    esquerdo: ["Acrobacia", "Atletismo", "Bruxaria", "Furtividade"],
    direito: ["Luta", "Pontaria", "Vigor"]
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
    poder.append(titulo, texto);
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
  botaoRemoverHabilidade.addEventListener("click", () => listaHabilidades.lastElementChild?.remove());

  // A vida atual começa cheia e nunca passa da máxima; só a máxima é publicada.
  $("[name=vida]").addEventListener("input", (evento) => {
    if (Number(vidaAtual.value) > Number(evento.target.value) || vidaAtual.value === "") vidaAtual.value = evento.target.value;
  });

  const barraAcoes = $(".barra-acoes-ficha");
  let pressaoNome = null;
  const cancelarPressaoNome = () => { clearTimeout(pressaoNome?.temporizador); pressaoNome = null; };
  // Na leitura o nome ignora o toque (pointer-events: none) para o celular não iniciar a seleção; o toque longo é detectado pela posição.
  const tocouNoNome = (evento) => {
    const caixa = nome.getBoundingClientRect();
    return evento.clientX >= caixa.left && evento.clientX <= caixa.right && evento.clientY >= caixa.top && evento.clientY <= caixa.bottom;
  };
  (editor ? nome : formulario).addEventListener("pointerdown", (evento) => {
    if (!evento.isPrimary || evento.button !== 0 || (!editor && !tocouNoNome(evento))) return;
    cancelarPressaoNome();
    const atual = { x: evento.clientX, y: evento.clientY, temporizador: setTimeout(() => {
      if (pressaoNome !== atual) return;
      pressaoNome = null;
      if (!barraAcoes.classList.toggle("esconder")) barraAcoes.scrollIntoView({ block: "nearest" });
    }, 1000) };
    pressaoNome = atual;
  });
  window.addEventListener("pointermove", (evento) => {
    if (pressaoNome && Math.hypot(evento.clientX - pressaoNome.x, evento.clientY - pressaoNome.y) > 10) cancelarPressaoNome();
  });
  for (const tipo of ["pointerup", "pointercancel"]) window.addEventListener(tipo, cancelarPressaoNome);
  nome.addEventListener("contextmenu", (evento) => { if (pressaoNome) evento.preventDefault(); });

  const camposEditaveis = () => formulario.querySelectorAll("input, textarea");
  function definirEdicao(editando) {
    corpo.classList.toggle("modo-edicao-criatura", editando);
    camposEditaveis().forEach((campo) => { campo.readOnly = !editando; });
    botaoImagem.disabled = !editando;
  }

  function atualizarLinks() {
    const alvo = criaturaAtual ? `criatura.html?id=${encodeURIComponent(criaturaAtual.id)}` : "bestiario.html";
    if (voltarFicha) voltarFicha.href = alvo;
    if (criaturaAtual) document.querySelectorAll(".editar-ficha").forEach((editar) => { editar.href = `criatura-editar.html?id=${encodeURIComponent(criaturaAtual.id)}`; });
  }

  // Na leitura nada pode ser selecionado nem abrir o menu de texto do celular.
  if (!editor) {
    for (const tipo of ["selectstart", "dragstart"]) formulario.addEventListener(tipo, (evento) => evento.preventDefault());
    formulario.addEventListener("contextmenu", (evento) => evento.preventDefault());
    document.addEventListener("selectionchange", () => {
      const selecao = getSelection();
      if (selecao && !selecao.isCollapsed && formulario.contains(selecao.anchorNode)) selecao.removeAllRanges();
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

  function preencher(criatura) {
    nome.value = criatura.nome;
    formulario.elements.nivel.value = criatura.nivel;
    formulario.elements.vida.value = criatura.vida;
    vidaAtual.value = criatura.vida;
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
    if (!bestiarioRepositorio.criaturaValida(criatura)) {
      mostrar("Preencha nome, nível, vida e armadura com valores válidos.", "erro");
      return;
    }
    const nova = criaturaAtual ? criaturas.map((item) => item.id === criaturaAtual.id ? criatura : item) : [...criaturas, criatura];
    if (await publicar(nova, "Criatura publicada no GitHub.")) {
      if (imagemPendente) {
        try {
          localStorage.setItem(`${prefixoImagemLocal}${id}`, imagemPendente.dataUrl);
          if (criaturaAtual === null || criaturaAtual.id !== id) localStorage.removeItem(`${prefixoImagemLocal}novo`);
        } catch { /* o arquivo já está no GitHub */ }
        imagemPendente = null;
      }
      criaturaAtual = criatura;
      atualizarLinks();
      botaoRemover.hidden = false;
      history.replaceState(null, "", `?id=${encodeURIComponent(id)}`);
    }
  });

  botaoRemover.addEventListener("click", async () => {
    if (ocupado || !criaturaAtual || !confirm("Remover esta criatura do bestiário público no GitHub?")) return;
    if (await publicar(criaturas.filter((item) => item.id !== criaturaAtual.id), "Criatura removida.")) location.href = "bestiario.html";
  });

  opcional("#usar-token").addEventListener("click", () => {
    const credencial = opcional("#token-criatura").value.trim();
    if (!credencial) {
      opcional("#status-token").textContent = "Informe um token do GitHub.";
      return;
    }
    sessionStorage.setItem(chaveToken, credencial);
    opcional("#token-criatura").value = "";
    opcional("#status-token").textContent = "Token guardado nesta sessão.";
  });

  let carregamento = null;

  const seletorValores = [
    ".grade-atributos .dado-valor", ".grade-pericias .dado-valor", ".valor-recurso", ".metadado-nivel input",
    ".nome-habilidade input", ".custo-habilidade input", ".descricao-poder textarea", ".descricao-criatura textarea"
  ].join(", ");
  const moldurasRetrato = $(".moldura-retrato");

  // Como nos NPCs: tudo começa borrado; segurar um valor o revela e segurar a imagem revela ou borra tudo de novo.
  function ativarOcultacao() {
    let pressao = null;
    let suprimido = null;
    corpo.classList.add("ficha-npc-valores-ocultos");
    moldurasRetrato.title = "Mantenha pressionado por um segundo para revelar todos os valores";
    moldurasRetrato.tabIndex = 0;
    moldurasRetrato.setAttribute("role", "button");
    moldurasRetrato.setAttribute("aria-label", "Revelar todos os valores da criatura");

    const cancelar = () => { if (pressao) clearTimeout(pressao.temporizador); pressao = null; };
    function alternarTudo() {
      const revelar = corpo.classList.contains("ficha-npc-valores-ocultos");
      corpo.classList.toggle("ficha-npc-valores-ocultos", !revelar);
      document.querySelectorAll(".valor-npc-revelado").forEach((valor) => valor.classList.remove("valor-npc-revelado"));
      moldurasRetrato.title = revelar ? "Mantenha pressionado por um segundo para borrar os valores" : "Mantenha pressionado por um segundo para revelar todos os valores";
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
      if (!(evento.target instanceof Element)) return;
      if (evento.target.closest(".moldura-retrato")
          || (corpo.classList.contains("ficha-npc-valores-ocultos") && (pressao || evento.target.closest(seletorValores)))) evento.preventDefault();
    });
  }

  async function carregarLista() {
    ({ criaturas, sha } = await repositorio.carregar());
  }

  async function iniciar() {
    window.addEventListener("pageshow", () => simbolosPopups.sortearFundo($(".ficha-cv")));
    formulario.inert = true;
    definirEdicao(editor);
    botaoSalvar.disabled = true;
    try {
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
        preencher(criaturaAtual);
        botaoRemover.hidden = false;
        if (!editor) ativarOcultacao();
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

  iniciar();
})();
