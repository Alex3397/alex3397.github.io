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
        || !Number.isSafeInteger(item.linhas) || item.linhas < 1 || item.linhas > 20
        || ["largura", "altura"].some((campo) => item[campo] !== undefined
          && (!Number.isSafeInteger(item[campo]) || item[campo] < 1)))) {
      throw new Error("Informe peso não negativo, entre 1 e 20 linhas e colunas e dimensões externas inteiras positivas.");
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
  const atualizarDisputas = document.querySelector("#atualizar-disputas");
  const listaDisputas = document.querySelector("#disputas-chao");
  const statusDisputas = document.querySelector("#status-disputas");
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
  const formDetalhes = document.querySelector("#form-detalhes-catalogo");
  const salvarDetalhes = document.querySelector("#salvar-detalhes-catalogo");
  const statusDetalhes = document.querySelector("#status-detalhes-catalogo");
  const tokenDetalhes = document.querySelector("#token-detalhes");
  const fecharDetalhes = document.querySelector("#fechar-detalhes-catalogo");
  const selecionarDetalhes = document.querySelector("#selecionar-detalhes-chao");
  const avisoDetalhes = document.querySelector("#aviso-detalhes-chao");
  const selecionados = new Map();
  const marcadores = new Map();
  const secoesRecolhidas = new Set();
  let recursos = [];
  let falhasPorTipo = new Map();
  let recursoDetalhes;
  let camposDetalhes = [];
  let salvandoDetalhes = false;
  const validoGenerico = (item) => Boolean(item && typeof item === "object" && !Array.isArray(item)
    && typeof item.nome === "string" && item.nome.trim() && equipamentosFicha.imagemValida(item.imagem));

  function selecionar(grupo, item, caminho, marcado) {
    if (marcado) selecionados.set(caminho, { tipo: catalogoMestre.tiposChao[grupo], item });
    else selecionados.delete(caminho);
    const marcador = marcadores.get(caminho);
    if (marcador) marcador.checked = marcado;
    quantidadeChao.textContent = `${selecionados.size} item(ns) selecionado(s) para o chão.`;
  }

  const rotulos = {
    nome: "Nome", descricao: "Descrição", imagem: "Caminho da imagem", peso: "Peso (kg)",
    largura: "Largura (células)", altura: "Altura (células)", colunas: "Colunas", linhas: "Linhas",
    categoria: "Categoria", categoriaPeso: "Categoria de peso", slot: "Espaço da armadura",
    bonusPericias: "Bônus de perícias", reducaoDano: "Redução de dano", armaduraEmbutida: "Armadura embutida",
    empilhavel: "Empilhável", equipada: "Equipada", pericia: "Perícia", alcance: "Alcance",
    dano: "Dano", dados: "Dados", tipo: "Tipo", bonus: "Bônus", preco: "Preço",
    propriedades: "Propriedades", propriedadesPossiveis: "Propriedades possíveis", caracteristicas: "Características",
    penalidades: "Penalidades", porcentagemRouboVida: "Roubo de vida (%)", custo: "Custo",
    resistencia: "Resistência", teste: "Teste", dificuldade: "Dificuldade", efeito: "Efeito",
    duracao: "Duração", rodadas: "Rodadas", isDano: "Causa dano", isCura: "Cura",
    quantidadeDadosDano: "Quantidade de dados de dano", quantidadeDadosCura: "Quantidade de dados de cura",
    tipoDados: "Tipo de dado de dano", tipoDadosCura: "Tipo de dado de cura",
    bonusArmadura: "Bônus de armadura", bonusDano: "Bônus de dano", bonusCura: "Bônus de cura",
    bonusPericia: "Bônus de perícia", bonusAtributo: "Bônus de atributo"
  };

  function renderizarDetalhes() {
    const { grupo, item, caminho } = recursoDetalhes;
    tituloDetalhes.textContent = `Detalhes e edição — ${catalogoMestre.grupos.find(([nome]) => nome === grupo)[2]}`;
    imagemDetalhes.hidden = !item.imagem;
    imagemDetalhes.alt = item.nome;
    if (item.imagem) imagemDetalhes.src = item.imagem;
    else imagemDetalhes.removeAttribute("src");
    conteudoDetalhes.replaceChildren();
    camposDetalhes = [];
    function adicionarCampos(objeto, destino, caminhoCampo = []) {
      const entradas = Object.entries(objeto);
      if (!caminhoCampo.length && !Object.hasOwn(objeto, "imagem")) entradas.push(["imagem", ""]);
      for (const [chave, valor] of entradas) {
        const caminhoAtual = [...caminhoCampo, chave];
        const nome = rotulos[chave] || chave;
        if (valor && typeof valor === "object" && !Array.isArray(valor)) {
          const grupoCampos = document.createElement("fieldset");
          const legenda = document.createElement("legend");
          legenda.textContent = nome;
          grupoCampos.append(legenda);
          adicionarCampos(valor, grupoCampos, caminhoAtual);
          destino.append(grupoCampos);
          continue;
        }
        const label = document.createElement("label");
        label.append(document.createTextNode(nome));
        const complexo = Array.isArray(valor) || valor === null;
        const amplo = complexo || ["descricao", "imagem", "efeito", "duracao"].includes(chave);
        const opcoes = chave === "slot" ? [["cabeca", "Cabeça"], ["tronco", "Tronco"], ["pernas", "Pernas"]]
          : chave === "categoriaPeso" ? [["leve", "Leve"], ["normal", "Normal"], ["pesada", "Pesada"]]
          : chave === "categoria" && grupo === "Itens"
            ? ["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"].map((opcao) => [opcao, opcao])
            : null;
        const campo = document.createElement(opcoes && opcoes.some(([opcao]) => opcao === valor) ? "select"
          : amplo && chave !== "imagem" ? "textarea" : "input");
        if (campo.tagName === "SELECT") {
          for (const [opcao, texto] of opcoes) {
            const elemento = document.createElement("option");
            elemento.value = opcao;
            elemento.textContent = texto;
            campo.append(elemento);
          }
        }
        if (amplo) label.className = "campo-amplo-catalogo";
        campo.name = caminhoAtual.join(".");
        if (campo.tagName === "INPUT") {
          campo.type = typeof valor === "number" ? "number" : typeof valor === "boolean" ? "checkbox" : "text";
          if (campo.type === "number") {
            campo.step = "any";
            campo.required = true;
          }
        }
        if (typeof valor === "boolean") campo.checked = valor;
        else campo.value = complexo ? JSON.stringify(valor, null, 2) : String(valor);
        if (chave === "imagem" && caminhoCampo.length === 0) {
          campo.addEventListener("change", () => {
            const caminhoImagem = campo.value.trim();
            if (!caminhoImagem) {
              imagemDetalhes.hidden = true;
              imagemDetalhes.removeAttribute("src");
            } else if (equipamentosFicha.imagemValida(caminhoImagem)) {
              imagemDetalhes.hidden = false;
              imagemDetalhes.src = caminhoImagem;
            }
          });
        }
        if (complexo) {
          const ajuda = document.createElement("small");
          ajuda.textContent = "Formato JSON";
          label.append(ajuda);
        }
        label.append(campo);
        camposDetalhes.push({ caminho: caminhoAtual, campo, valor });
        destino.append(label);
      }
    }
    adicionarCampos(item, conteudoDetalhes);
    const tipo = catalogoMestre.tiposChao[grupo];
    const valido = tipo && inventarioFicha.itemChaoValido(tipo, item);
    selecionarDetalhes.hidden = !valido;
    avisoDetalhes.textContent = !tipo ? "Habilidades e rituais não são objetos físicos."
      : !valido ? "Este recurso não possui dados válidos para ser enviado ao chão." : "";
    selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    selecionarDetalhes.onclick = () => {
      selecionar(grupo, recursoDetalhes.item, caminho, !selecionados.has(caminho));
      selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    };
  }

  function abrirDetalhes(grupo, item, caminho) {
    recursoDetalhes = { grupo, item, caminho };
    statusDetalhes.textContent = "";
    tokenDetalhes.value = "";
    renderizarDetalhes();
    simbolosPopups.sortear(dialogoDetalhes);
    dialogoDetalhes.showModal();
  }
  imagemDetalhes.addEventListener("error", () => { imagemDetalhes.hidden = true; });
  fecharDetalhes.addEventListener("click", () => dialogoDetalhes.close());
  dialogoDetalhes.addEventListener("close", () => { tokenDetalhes.value = ""; });
  dialogoDetalhes.addEventListener("cancel", (evento) => {
    if (salvandoDetalhes) evento.preventDefault();
  });
  dialogoDetalhes.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") {
      evento.preventDefault();
      if (!salvandoDetalhes) dialogoDetalhes.close();
    }
  });

  formDetalhes.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    salvandoDetalhes = true;
    salvarDetalhes.disabled = true;
    fecharDetalhes.disabled = true;
    selecionarDetalhes.disabled = true;
    atualizarCatalogo.disabled = true;
    publicarChao.disabled = true;
    conteudoDetalhes.inert = true;
    tokenDetalhes.readOnly = true;
    try {
      const { grupo, item, caminho } = recursoDetalhes;
      const atualizado = structuredClone(item);
      for (const { caminho: partes, campo, valor } of camposDetalhes) {
        let novoValor;
        if (typeof valor === "boolean") novoValor = campo.checked;
        else if (typeof valor === "number") {
          if (!campo.value.trim() || !Number.isFinite(campo.valueAsNumber)) throw new Error(`Informe um número válido em ${partes.join(".")}.`);
          novoValor = campo.valueAsNumber;
        } else if (Array.isArray(valor) || valor === null) {
          try { novoValor = JSON.parse(campo.value); }
          catch (erro) {
            if (!(erro instanceof SyntaxError)) throw erro;
            throw new Error(`JSON inválido em ${partes.join(".")}: ${erro.message}`);
          }
          if (Array.isArray(valor) && !Array.isArray(novoValor)) throw new Error(`${partes.join(".")} deve ser uma lista JSON.`);
        } else novoValor = campo.value;
        let destino = atualizado;
        for (const parte of partes.slice(0, -1)) destino = destino[parte];
        if (partes.length === 1 && partes[0] === "imagem" && !novoValor.trim()) delete destino.imagem;
        else destino[partes[partes.length - 1]] = novoValor;
      }
      catalogoMestre.validar(grupo, atualizado, equipamentosFicha);
      const credencial = tokenDetalhes.value.trim() || campoToken.value.trim() || sessionStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub para salvar as alterações.");
      sessionStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      tokenDetalhes.value = "";
      statusDetalhes.textContent = "Verificando e publicando...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });
      await motor.atualizarItemCatalogo(grupo, caminho, item, atualizado, (arquivo) =>
        confirm(`Substituir ${arquivo} no repositório público?`));
      const recurso = recursos.find((entrada) => entrada.tipo === grupo && entrada.caminho === caminho);
      if (recurso) recurso.item = atualizado;
      recursoDetalhes.item = atualizado;
      if (selecionados.has(caminho)) {
        const tipoChao = catalogoMestre.tiposChao[grupo];
        if (tipoChao && inventarioFicha.itemChaoValido(tipoChao, atualizado)) selecionados.set(caminho, { tipo: tipoChao, item: atualizado });
        else selecionados.delete(caminho);
      }
      renderizarCatalogo();
      renderizarDetalhes();
      statusDetalhes.textContent = "Alterações salvas no GitHub.";
    } catch (erro) {
      statusDetalhes.textContent = `Não foi possível salvar: ${erro.message}`;
    } finally {
      salvandoDetalhes = false;
      salvarDetalhes.disabled = false;
      fecharDetalhes.disabled = false;
      selecionarDetalhes.disabled = false;
      atualizarCatalogo.disabled = false;
      publicarChao.disabled = false;
      conteudoDetalhes.inert = false;
      tokenDetalhes.readOnly = false;
      if (dialogoDetalhes.open) salvarDetalhes.focus();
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
      const lista = document.createElement("div");
      lista.className = "lista-catalogo";
      lista.id = `lista-catalogo-${grupo}`;
      const alternar = document.createElement("button");
      alternar.type = "button";
      alternar.className = "alternar-secao-catalogo";
      alternar.setAttribute("aria-controls", lista.id);
      const nome = document.createElement("span");
      nome.textContent = nomeGrupo;
      const indicador = document.createElement("span");
      indicador.setAttribute("aria-hidden", "true");
      function atualizarSecao() {
        const expandida = !secoesRecolhidas.has(grupo);
        lista.hidden = !expandida;
        alternar.setAttribute("aria-expanded", String(expandida));
        indicador.textContent = expandida ? "−" : "+";
      }
      alternar.addEventListener("click", () => {
        if (secoesRecolhidas.has(grupo)) secoesRecolhidas.delete(grupo);
        else secoesRecolhidas.add(grupo);
        atualizarSecao();
      });
      alternar.append(nome, indicador);
      tituloSecao.append(alternar);
      atualizarSecao();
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

  async function carregarDisputas() {
    atualizarDisputas.disabled = true;
    statusDisputas.textContent = "Carregando itens do chão...";
    try {
      const motor = chaoFicha.criar({ token: () => campoToken.value.trim() || sessionStorage.getItem(chaveToken) });
      const { dados } = await motor.ler();
      listaDisputas.replaceChildren();
      const disputas = dados.itens.filter((entrada) => !entrada.retirado && chaoFicha.marcacoes(entrada).length > 1);
      for (const entrada of disputas) {
        const bloco = document.createElement("section");
        const titulo = document.createElement("h4");
        titulo.textContent = entrada.item.nome;
        bloco.append(titulo);
        for (const pessoa of chaoFicha.marcacoes(entrada)) {
          const botao = document.createElement("button");
          botao.type = "button";
          botao.textContent = entrada.reservado?.id === pessoa.id ? `${pessoa.nome} — escolhido` : `Escolher ${pessoa.nome}`;
          botao.disabled = entrada.reservado?.id === pessoa.id;
          botao.addEventListener("click", async () => {
            listaDisputas.inert = true;
            atualizarDisputas.disabled = true;
            try {
              const credencial = campoToken.value.trim() || sessionStorage.getItem(chaveToken);
              if (!credencial) throw new Error("Informe um token do GitHub para decidir a disputa.");
              if (!confirm(`Escolher ${pessoa.nome} para receber ${entrada.item.nome}?`)) return;
              sessionStorage.setItem(chaveToken, credencial);
              campoToken.value = "";
              await motor.decidir(entrada.id, pessoa.id);
              await carregarDisputas();
              statusDisputas.textContent = `Escolha publicada para ${pessoa.nome}.`;
            } catch (erro) {
              statusDisputas.textContent = `Não foi possível decidir a disputa: ${erro.message}`;
            } finally {
              listaDisputas.inert = false;
              atualizarDisputas.disabled = false;
            }
          });
          bloco.append(botao);
        }
        listaDisputas.append(bloco);
      }
      statusDisputas.textContent = disputas.length ? `${disputas.length} item(ns) disputado(s).` : "Não há itens disputados.";
    } catch (erro) {
      statusDisputas.textContent = `Não foi possível carregar as disputas: ${erro.message}`;
    } finally {
      atualizarDisputas.disabled = false;
    }
  }
  atualizarDisputas.addEventListener("click", carregarDisputas);
}
