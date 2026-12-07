const catalogoMestre = (() => {
  const fisico = { peso: 1, largura: 1, altura: 1 };
  const ritual = {
    nome: "", custo: 0, resistencia: { teste: "", dificuldade: 0 }, descricao: "",
    isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
    tipoDados: "d6", tipoDadosCura: "d6", bonusArmadura: 0, bonusDano: 0, bonusCura: 0,
    efeito: "", duracao: "", bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }
  };
  const modelos = {
    Itens: { nome: "", descricao: "", categoria: "consumivel", empilhavel: false, ...fisico },
    Armas: { nome: "", descricao: "", categoria: "", pericia: "", alcance: "",
      dano: { dados: "", tipo: "", bonus: 0 }, propriedades: [], propriedadesPossiveis: [],
      porcentagemRouboVida: 0, ...fisico, preco: 0 },
    Armaduras: { nome: "", descricao: "", categoria: "", slot: "tronco", categoriaPeso: "normal", bonusPericias: 0, equipada: false, reducaoDano: 0,
      caracteristicas: [], penalidades: [], ...fisico, preco: 0 },
    Rituais: ritual,
    Habilidades: ritual,
    Mochilas: { nome: "", descricao: "", peso: 1, colunas: 4, linhas: 4 },
    Rigs: { nome: "", descricao: "", peso: 1, colunas: 2, linhas: 3, armaduraEmbutida: false, reducaoDano: 0 }
  };
  const grupos = [
    ["Habilidades", "habilidades", "Habilidades"],
    ["Armas", "armas", "Armas"],
    ["Rituais", "rituais", "Rituais"],
    ["Armaduras", "armaduras", "Armaduras"],
    ["Mochilas", "mochilas", "Mochilas"],
    ["Rigs", "rigs", "Coletes táticos"],
    ["Itens", "itens", "Itens"]
  ];

  function agrupar(recursos, tipo, busca) {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return grupos.filter(([grupo]) => !tipo || grupo === tipo).map(([grupo, , titulo]) => ({
      grupo, titulo,
      itens: recursos.filter((recurso) => recurso.tipo === grupo && recurso.item.nome.toLocaleLowerCase("pt-BR").includes(termo))
    }));
  }

  const tiposChao = { Itens: "item", Armas: "arma", Armaduras: "armadura", Mochilas: "mochila", Rigs: "rig" };

  function detalhes(tipo, item, equipamentos) {
    const linhas = equipamentos.detalhesInformativos(item);
    const incluir = (nome, valor) => {
      if (valor !== undefined && valor !== null && valor !== "") linhas.push([nome, String(valor)]);
    };
    const grupo = { Armas: "armas", Armaduras: "armaduras", Rituais: "rituais", Habilidades: "rituais" }[tipo];
    if (grupo) linhas.push(...equipamentos.resumoEquipamento(grupo, item));
    incluir("Espaço da armadura", { cabeca: "Cabeça", tronco: "Tronco", pernas: "Pernas" }[item.slot]);
    incluir("Categoria de peso", item.categoriaPeso);
    incluir("Bônus de perícias", item.bonusPericias);
    if (Array.isArray(item.caracteristicas) && item.caracteristicas.length) incluir("Características", item.caracteristicas.join(", "));
    if (item.peso !== undefined) incluir("Peso", `${item.peso} kg`);
    if (item.largura !== undefined && item.altura !== undefined) incluir("Dimensões", `${item.largura} × ${item.altura} células`);
    if (item.colunas !== undefined && item.linhas !== undefined) incluir("Capacidade", `${item.colunas} × ${item.linhas} células`);
    if (item.empilhavel !== undefined) incluir("Empilhável", item.empilhavel ? "Sim" : "Não");
    if (item.armaduraEmbutida !== undefined) incluir("Armadura embutida", item.armaduraEmbutida ? "Sim" : "Não");
    if (!grupo && item.reducaoDano !== undefined) incluir("Redução de dano", item.reducaoDano);
    incluir("Preço", item.preco);
    return linhas;
  }

  function validar(tipo, item, equipamentos) {
    if (!Object.hasOwn(modelos, tipo) || !item || typeof item !== "object" || Array.isArray(item)
        || typeof item.nome !== "string" || !item.nome.trim() || typeof item.descricao !== "string") {
      throw new Error("Informe nome e descrição válidos.");
    }
    if (!equipamentos.imagemValida(item.imagem)) throw new Error("A imagem deve ser um data URL válido ou um caminho de imagem do catálogo.");
    if (["Itens", "Armas", "Armaduras"].includes(tipo)) {
      if (!Number.isFinite(item.peso) || item.peso < 0
          || !Number.isSafeInteger(item.largura) || item.largura < 1
          || !Number.isSafeInteger(item.altura) || item.altura < 1) {
        throw new Error("Informe peso não negativo e dimensões inteiras positivas.");
      }
    }
    if (tipo === "Itens" && (!["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"].includes(item.categoria)
        || typeof item.empilhavel !== "boolean")) {
      throw new Error("Informe uma categoria de item válida e se ele é empilhável.");
    }
    if (["Mochilas", "Rigs"].includes(tipo) && (!Number.isFinite(item.peso) || item.peso < 0
        || !Number.isSafeInteger(item.colunas) || item.colunas < 1 || item.colunas > 20
        || !Number.isSafeInteger(item.linhas) || item.linhas < 1 || item.linhas > 20)) {
      throw new Error("Informe peso não negativo e entre 1 e 20 linhas e colunas.");
    }
    if (tipo === "Rigs" && (typeof item.armaduraEmbutida !== "boolean"
        || !Number.isSafeInteger(item.reducaoDano) || item.reducaoDano < 0)) {
      throw new Error("Informe se o colete tático tem armadura embutida e sua redução de dano.");
    }
    const grupo = { Armas: "armas", Armaduras: "armaduras", Rituais: "rituais", Habilidades: "rituais" }[tipo];
    if (grupo && (!equipamentos.novoFormato(grupo, item)
        || !equipamentos.valido({ ...equipamentos.vazio(), [grupo]: [item] }))) {
      throw new Error("Os dados não correspondem ao formato de equipamento esperado.");
    }
    if (tipo === "Armas") equipamentos.interpretarDano(item.dano.dados);
    return item;
  }
  return { modelos, validar, grupos, agrupar, detalhes, tiposChao };
})();

if (typeof module !== "undefined" && module.exports) module.exports = catalogoMestre;

if (typeof document !== "undefined") {
  const formulario = document.querySelector("#form-catalogo");
  const tipo = document.querySelector("#tipo");
  const dados = document.querySelector("#dados");
  const campoToken = document.querySelector("#token");
  const status = document.querySelector("#status");
  const publicar = document.querySelector("#publicar");
  const chaveToken = "fichas-github-token-sessao";
  const rascunhos = new Map();
  let tipoAnterior = tipo.value;

  function exibirModelo() {
    dados.value = rascunhos.get(tipo.value) || JSON.stringify(catalogoMestre.modelos[tipo.value], null, 2);
  }
  exibirModelo();
  tipo.addEventListener("change", () => {
    rascunhos.set(tipoAnterior, dados.value);
    tipoAnterior = tipo.value;
    exibirModelo();
    status.textContent = "";
  });

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    publicar.disabled = true;
    tipo.disabled = true;
    dados.readOnly = true;
    campoToken.readOnly = true;
    try {
      let item;
      try {
        item = JSON.parse(dados.value);
      } catch (erro) {
        if (!(erro instanceof SyntaxError)) throw erro;
        throw new Error(`JSON inválido: ${erro.message}`);
      }
      catalogoMestre.validar(tipo.value, item, equipamentosFicha);
      const credencial = campoToken.value.trim() || sessionStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!confirm(`Publicar "${item.nome}" em ${tipo.value} no repositório público?`)) {
        status.textContent = "Publicação cancelada.";
        return;
      }
      sessionStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      status.textContent = "Publicando...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });
      await motor.publicarItemCatalogo(tipo.value, item, (arquivo) =>
        confirm(`Já existe um arquivo correspondente em ${arquivo}. Substituir a versão atual?`));
      status.textContent = "Recurso publicado no GitHub.";
    } catch (erro) {
      status.textContent = `Não foi possível publicar: ${erro.message}`;
    } finally {
      publicar.disabled = false;
      tipo.disabled = false;
      dados.readOnly = false;
      campoToken.readOnly = false;
    }
  });

  const publicarChao = document.querySelector("#publicar-chao");
  const statusChao = document.querySelector("#status-chao");
  const atualizarCatalogo = document.querySelector("#atualizar-catalogo");
  const filtroCatalogo = document.querySelector("#filtro-catalogo");
  const buscaCatalogo = document.querySelector("#buscar-catalogo");
  const cartoesCatalogo = document.querySelector("#cartoes-catalogo");
  const statusCatalogo = document.querySelector("#status-catalogo");
  const quantidadeChao = document.querySelector("#quantidade-chao");
  const dialogoDetalhes = document.querySelector("#detalhes-catalogo");
  const tituloDetalhes = document.querySelector("#titulo-detalhes-catalogo");
  const imagemDetalhes = document.querySelector("#imagem-detalhes-catalogo");
  const conteudoDetalhes = document.querySelector("#conteudo-detalhes-catalogo");
  const selecionarDetalhes = document.querySelector("#selecionar-detalhes-chao");
  const avisoDetalhes = document.querySelector("#aviso-detalhes-chao");
  const selecionados = new Map();
  const marcadores = new Map();
  let recursos = [];
  let falhasPorTipo = new Map();
  const validoGenerico = (item) => Boolean(item && typeof item === "object" && !Array.isArray(item)
    && typeof item.nome === "string" && item.nome.trim() && equipamentosFicha.imagemValida(item.imagem));

  function selecionar(grupo, item, caminho, marcado) {
    if (marcado) selecionados.set(caminho, { tipo: catalogoMestre.tiposChao[grupo], item });
    else selecionados.delete(caminho);
    const marcador = marcadores.get(caminho);
    if (marcador) marcador.checked = marcado;
    quantidadeChao.textContent = `${selecionados.size} item(ns) selecionado(s) para o chão.`;
  }

  function abrirDetalhes(grupo, item, caminho) {
    tituloDetalhes.textContent = item.nome;
    imagemDetalhes.hidden = !item.imagem;
    imagemDetalhes.alt = item.nome;
    if (item.imagem) imagemDetalhes.src = item.imagem;
    else imagemDetalhes.removeAttribute("src");
    conteudoDetalhes.replaceChildren();
    for (const [nome, valor] of catalogoMestre.detalhes(grupo, item, equipamentosFicha)) {
      const linha = document.createElement("p");
      const rotulo = document.createElement("strong");
      rotulo.textContent = `${nome}: `;
      linha.append(rotulo, document.createTextNode(valor));
      conteudoDetalhes.append(linha);
    }
    const tipo = catalogoMestre.tiposChao[grupo];
    const valido = tipo && inventarioFicha.itemChaoValido(tipo, item);
    selecionarDetalhes.hidden = !valido;
    avisoDetalhes.textContent = !tipo ? "Habilidades e rituais não são objetos físicos."
      : !valido ? "Este recurso não possui dados válidos para ser enviado ao chão." : "";
    selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    selecionarDetalhes.onclick = () => {
      selecionar(grupo, item, caminho, !selecionados.has(caminho));
      selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    };
    dialogoDetalhes.showModal();
  }
  imagemDetalhes.addEventListener("error", () => { imagemDetalhes.hidden = true; });
  document.querySelector("#fechar-detalhes-catalogo").addEventListener("click", () => dialogoDetalhes.close());
  dialogoDetalhes.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") {
      evento.preventDefault();
      dialogoDetalhes.close();
    }
  });

  function criarCartao(grupo, item, caminho) {
    const cartao = document.createElement("article");
    cartao.className = "item-equipamento cartao-catalogo";
    const cabecalho = document.createElement("div");
    cabecalho.className = "cabecalho-equipamento";
    if (grupo !== "Habilidades" || item.imagem) {
      const imagem = document.createElement("div");
      imagem.className = "imagem-equipamento";
      if (item.imagem) {
        const img = document.createElement("img");
        img.src = item.imagem;
        img.alt = item.nome;
        img.loading = "lazy";
        img.addEventListener("error", () => { imagem.textContent = "Imagem indisponível"; });
        imagem.append(img);
      } else {
        imagem.textContent = "Sem imagem";
      }
      cabecalho.append(imagem);
    }
    const conteudo = document.createElement("div");
    conteudo.className = "identificacao-equipamento";
    const categoria = document.createElement("p");
    categoria.className = "categoria-cartao-catalogo";
    categoria.textContent = catalogoMestre.grupos.find(([nome]) => nome === grupo)[2];
    const titulo = document.createElement("h4");
    const linkDetalhes = document.createElement("button");
    linkDetalhes.type = "button";
    linkDetalhes.className = "abrir-detalhes-catalogo";
    linkDetalhes.textContent = item.nome;
    linkDetalhes.addEventListener("click", () => abrirDetalhes(grupo, item, caminho));
    titulo.append(linkDetalhes);
    const descricao = document.createElement("p");
    descricao.className = "descricao-cartao-catalogo";
    descricao.textContent = item.descricao || "Sem descrição.";
    conteudo.append(categoria, titulo, descricao);
    const atributos = [];
    if (item.reducaoDano !== undefined) atributos.push(`RD ${item.reducaoDano}`);
    if (item.peso !== undefined) atributos.push(`${item.peso} kg`);
    if (item.largura !== undefined && item.altura !== undefined) atributos.push(`${item.largura} × ${item.altura} células`);
    if (item.colunas !== undefined && item.linhas !== undefined) atributos.push(`${item.colunas} × ${item.linhas} células`);
    if (item.preco !== undefined) atributos.push(`Preço: ${item.preco}`);
    if (atributos.length) {
      const detalhes = document.createElement("p");
      detalhes.className = "atributos-catalogo";
      detalhes.textContent = atributos.join(" · ");
      conteudo.append(detalhes);
    }
    if (catalogoMestre.tiposChao[grupo] && inventarioFicha.itemChaoValido(catalogoMestre.tiposChao[grupo], item)) {
      const label = document.createElement("label");
      label.className = "selecionar-chao";
      const marcar = document.createElement("input");
      marcar.type = "checkbox";
      marcar.checked = selecionados.has(caminho);
      marcar.addEventListener("change", () => selecionar(grupo, item, caminho, marcar.checked));
      marcadores.set(caminho, marcar);
      label.append(marcar, document.createTextNode(" Deixar no chão"));
      conteudo.append(label);
    }
    cabecalho.append(conteudo);
    cartao.append(cabecalho);
    return cartao;
  }

  function renderizarCatalogo() {
    cartoesCatalogo.replaceChildren();
    marcadores.clear();
    for (const { grupo, titulo: nomeGrupo, itens } of catalogoMestre.agrupar(recursos, filtroCatalogo.value, buscaCatalogo.value)) {
      const secao = document.createElement("section");
      secao.className = "secao-equipamentos secao-catalogo";
      secao.setAttribute("aria-labelledby", `catalogo-${grupo}`);
      const tituloSecao = document.createElement("h3");
      tituloSecao.id = `catalogo-${grupo}`;
      tituloSecao.textContent = nomeGrupo;
      const lista = document.createElement("div");
      lista.className = "lista-catalogo";
      secao.append(tituloSecao, lista);
      if (falhasPorTipo.has(grupo)) {
        const erro = document.createElement("p");
        erro.className = "aviso-catalogo";
        erro.textContent = `Não foi possível carregar esta seção: ${falhasPorTipo.get(grupo)}`;
        lista.append(erro);
      } else if (!itens.length) {
        const vazio = document.createElement("p");
        vazio.className = "vazio-catalogo";
        vazio.textContent = buscaCatalogo.value.trim() ? "Nenhum recurso corresponde à busca." : "Nenhum recurso publicado nesta seção.";
        lista.append(vazio);
      }
      for (const { item, caminho } of itens) lista.append(criarCartao(grupo, item, caminho));
      cartoesCatalogo.append(secao);
    }
    quantidadeChao.textContent = `${selecionados.size} item(ns) selecionado(s) para o chão.`;
  }

  async function carregarCatalogo() {
    atualizarCatalogo.disabled = true;
    publicarChao.disabled = true;
    statusCatalogo.textContent = "Carregando catálogo...";
    const entradas = catalogoMestre.grupos;
    const resultados = await Promise.allSettled(entradas.map(async ([grupo, tipoCatalogo]) => {
      const validar = grupo === "Itens" ? inventarioFicha.itemCatalogoValido
        : ["Habilidades", "Mochilas", "Rigs"].includes(grupo) ? validoGenerico : undefined;
      const itens = await equipamentosFicha.carregarCatalogo(tipoCatalogo, fetch, validar);
      return itens.filter((item) => grupo !== "Rituais" || equipamentosFicha.origemCatalogo(item).startsWith("Rituais/"))
        .map((item) => ({ tipo: grupo, item, caminho: equipamentosFicha.origemCatalogo(item) }));
    }));
    recursos = resultados.flatMap((resultado) => resultado.status === "fulfilled" ? resultado.value : []);
    const falhas = resultados.flatMap((resultado, indice) => resultado.status === "rejected"
      ? [`${entradas[indice][0]}: ${resultado.reason.message}`] : []);
    falhasPorTipo = new Map(resultados.flatMap((resultado, indice) => resultado.status === "rejected"
      ? [[entradas[indice][0], resultado.reason.message]] : []));
    const disponiveis = new Map(recursos.map((recurso) => [recurso.caminho, recurso]));
    let descartados = 0;
    for (const caminho of selecionados.keys()) {
      const recurso = disponiveis.get(caminho);
      const tipo = recurso && catalogoMestre.tiposChao[recurso.tipo];
      if (tipo && inventarioFicha.itemChaoValido(tipo, recurso.item)) selecionados.set(caminho, { tipo, item: recurso.item });
      else {
        selecionados.delete(caminho);
        descartados++;
      }
    }
    renderizarCatalogo();
    statusCatalogo.textContent = falhas.length
      ? `${recursos.length} recurso(s) carregado(s). Falha ao carregar ${falhas.join("; ")}`
      : `${recursos.length} recurso(s) carregado(s).`;
    if (descartados) statusCatalogo.textContent += ` ${descartados} seleção(ões) removida(s) por não estarem no catálogo atualizado.`;
    atualizarCatalogo.disabled = false;
    publicarChao.disabled = false;
  }
  atualizarCatalogo.addEventListener("click", carregarCatalogo);
  filtroCatalogo.addEventListener("change", renderizarCatalogo);
  buscaCatalogo.addEventListener("input", renderizarCatalogo);
  carregarCatalogo();

  publicarChao.addEventListener("click", async () => {
    publicarChao.disabled = true;
    atualizarCatalogo.disabled = true;
    cartoesCatalogo.inert = true;
    try {
      const itens = [...selecionados.values()];
      if (!itens.length) throw new Error("Selecione ao menos um item.");
      const credencial = campoToken.value.trim() || sessionStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!confirm(`Publicar ${itens.length} item(ns) no chão do repositório público?`)) {
        statusChao.textContent = "Publicação cancelada.";
        return;
      }
      sessionStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      statusChao.textContent = "Publicando itens no chão...";
      await chaoFicha.criar({ token: () => credencial }).adicionar(itens);
      selecionados.clear();
      renderizarCatalogo();
      statusChao.textContent = "Itens publicados no chão.";
    } catch (erro) {
      statusChao.textContent = `Não foi possível publicar os itens: ${erro.message} Confira o chão antes de tentar novamente.`;
    } finally {
      publicarChao.disabled = false;
      atualizarCatalogo.disabled = false;
      cartoesCatalogo.inert = false;
    }
  });
}
