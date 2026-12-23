const catalogoMestre = (() => {
  const fisico = { peso: 1, largura: 1, altura: 1 };
  // Efeito de um item usado no combate solo: dano e cura (vida e sanidade, em dados), área em casas, condição aplicada (com duração),
  // condições removidas, teste para negar o efeito por completo e teste de resistência (metade do dano).
  const testeItem = { atributo: "", pericia: "", dificuldade: 0 };
  const efeitoItem = {
    danoVida: "", danoSanidade: "", cura: "", curaSanidade: "", area: 1, natureza: "", condicao: "", duracao: 0, remove: [],
    negar: { ...testeItem }, resistir: { ...testeItem }
  };
  const ritual = {
    nome: "", custo: 0, alcance: 1, duracaoRodadas: 0, tempoAtivacao: 0, condicao: "", resistencia: { atributo: "", pericia: "", dificuldade: 0 }, descricao: "",
    isDano: false, isCura: false, quantidadeDadosDano: 0, quantidadeDadosCura: 0,
    tipoDados: "d6", tipoDadosCura: "d6", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, danoSanidade: "", bonusDanoSanidade: 0,
    bonusPericia: { nome: "", bonus: 0 }, bonusAtributo: { nome: "", bonus: 0 }, persistente: false, ativo: false,
    efeitos: structuredClone(efeitoItem)
  };
  const nomesAtributo = ["fisico", "mente", "emocao"];
  const nomesPericia = ["acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao",
    "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "oficio", "percepcao", "pontaria", "sobrevivencia", "vigor"];
  const categoriasItens = [
    ["consumivel", "Consumíveis"], ["cura", "Cura"], ["municao", "Munições"],
    ["ritualistico", "Ritualísticos"], ["ferramenta", "Ferramentas"], ["tatico", "Táticos"]
  ];
  const categoriasArmaValidas = ["", "Arma corpo a corpo", "Arma de projétil", "Canalizadora", "Leve", "Amaldiçoada"];
  const categoriasArmaduraValidas = ["", "Armadura leve", "Armadura normal", "Armadura pesada", "Leve", "leve", "media", "pesada"];
  const dadosEfeito = /^[1-9]\d?d(4|6|8|10|12|20)$/;
  const dadosArmaValidos = /^\s*(?:[1-9]\d?d(?:4|6|8|10|12|20)\s*)(?:\+\s*[1-9]\d?d(?:4|6|8|10|12|20)\s*)*$/i;
  const testeValido = (t) => t && typeof t === "object" && !Array.isArray(t) && (t.atributo === "" || nomesAtributo.includes(t.atributo))
    && (t.pericia === "" || nomesPericia.includes(t.pericia)) && Number.isSafeInteger(t.dificuldade) && t.dificuldade >= 0 && t.dificuldade <= 100;
  const modelos = {
    Itens: { nome: "", descricao: "", categoria: "consumivel", empilhavel: false, ...fisico, efeito: structuredClone(efeitoItem) },
    Armas: {
      nome: "", descricao: "", categoria: "", pericia: "", alcance: 1,
      dano: { dados: "", tipo: "", bonus: 0 }, quantidadeDadosCura: 0, tipoDadosCura: "", bonusCura: 0, duracaoRodadas: 0, condicao: "",
      resistencia: { atributo: "", pericia: "", dificuldade: 0 }, efeitos: structuredClone(efeitoItem), propriedades: [],
      porcentagemRouboVida: 0, tempoAtivacao: 0, ...fisico
    },
    Armaduras: {
      nome: "", descricao: "", categoria: "", slot: "tronco", categoriaPeso: "normal", bonusPericias: 0, equipada: false, reducaoDano: 0,
      caracteristicas: [], penalidades: [], condicoesPassivas: [], imunidades: [], efeitos: structuredClone(efeitoItem), ...fisico
    },
    Rituais: ritual,
    Habilidades: { ...structuredClone(ritual), tipoCusto: "ativo", riscoCusto: "nenhum" },
    Mochilas: { nome: "", descricao: "", ...fisico, colunas: 4, linhas: 4 },
    Rigs: {
      nome: "", descricao: "", peso: 1, colunas: 2, linhas: 3, armaduraEmbutida: false, reducaoDano: 0,
      categoriaPeso: "normal", bonusPericias: 0, penalidades: [], largura: 1, altura: 1
    }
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

  function mesclarModelo(modelo, origem) {
    if (Array.isArray(modelo)) return Array.isArray(origem) ? origem : structuredClone(modelo);
    if (!modelo || typeof modelo !== "object") return origem === undefined ? modelo : origem;
    const resultado = structuredClone(modelo);
    if (!origem || typeof origem !== "object" || Array.isArray(origem)) return resultado;
    for (const [chave, valor] of Object.entries(origem)) {
      if (Object.hasOwn(modelo, chave)) resultado[chave] = mesclarModelo(modelo[chave], valor);
    }
    return resultado;
  }

  function rotuloCategoriaItem(categoria) {
    return categoriasItens.find(([valor]) => valor === categoria)?.[1] || "Outros";
  }

  function agruparItensPorCategoria(itens) {
    const gruposPorCategoria = new Map(categoriasItens.map(([categoria, titulo]) => [categoria, { categoria, titulo, itens: [] }]));
    const outros = { categoria: "outros", titulo: "Outros", itens: [] };
    for (const recurso of itens) {
      (gruposPorCategoria.get(recurso.item.categoria) || outros).itens.push(recurso);
    }
    return [...gruposPorCategoria.values()].filter((grupo) => grupo.itens.length).concat(outros.itens.length ? [outros] : []);
  }

  function agrupar(recursos, tipo, busca, categoria = "") {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return grupos.filter(([grupo]) => !tipo || grupo === tipo).map(([grupo, , titulo]) => ({
      grupo, titulo,
      itens: recursos.filter((recurso) => recurso.tipo === grupo
        && (!categoria || grupo !== "Itens" || recurso.item.categoria === categoria)
        && recurso.item.nome.toLocaleLowerCase("pt-BR").includes(termo))
    }));
  }

  const tiposChao = { Itens: "item", Armas: "arma", Armaduras: "armadura", Mochilas: "mochila", Rigs: "rig", Rituais: "pergaminho" };

  // Rituais vão ao chão como pergaminhos (1x1); os demais recursos seguem como estão.
  function itemParaChao(grupo, item) {
    if (grupo !== "Rituais" || !item) return item;
    return { nome: `Pergaminho: ${item.nome}`, descricao: item.descricao || "", peso: 0.1, largura: 1, altura: 1, ritual: structuredClone(item) };
  }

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
    if (!grupo && Array.isArray(item.penalidades) && item.penalidades.length) incluir("Penalidades", item.penalidades.join(", "));
    if (item.peso !== undefined) incluir("Peso", `${item.peso} kg`);
    if (item.largura !== undefined && item.altura !== undefined) incluir("Dimensões", `${item.largura} × ${item.altura} células`);
    if (item.colunas !== undefined && item.linhas !== undefined) incluir("Capacidade", `${item.colunas} × ${item.linhas} células`);
    if (item.empilhavel !== undefined) incluir("Empilhável", item.empilhavel ? "Sim" : "Não");
    if (item.armaduraEmbutida !== undefined) incluir("Armadura embutida", item.armaduraEmbutida ? "Sim" : "Não");
    if (!grupo && item.reducaoDano !== undefined) incluir("Redução de dano", item.reducaoDano);
    return linhas;
  }

  const listasArmadura = ["condicoesPassivas", "imunidades"];
  const comPadroes = (tipo, item) => {
    if (!item) return item;
    const modelo = modelos[tipo];
    if (!modelo) return item;
    const origem = { ...item };
    for (const texto of [origem.efeito, origem.efeitoTexto]) {
      if (typeof texto !== "string" || !texto.trim()) continue;
      const descricao = typeof origem.descricao === "string" ? origem.descricao : "";
      if (!descricao.includes(texto.trim())) origem.descricao = [descricao.trim(), texto.trim()].filter(Boolean).join("\n\n");
    }
    delete origem.propriedadesPossiveis;
    delete origem.efeitoTexto;
    if (typeof origem.duracao === "string") {
      const turnos = /^\s*(\d+)\s*(?:turnos?|rodadas?)?\s*$/i.exec(origem.duracao);
      if (turnos && origem.duracaoRodadas === undefined) origem.duracaoRodadas = Number(turnos[1]);
      delete origem.duracao;
    }
    const resultado = mesclarModelo(modelo, origem);
    if (tipo === "Habilidades" && !origem.tipoCusto) {
      resultado.tipoCusto = Number(origem.custo) === 0 ? "passivo" : "ativo";
    }
    if (typeof origem.imagem === "string") resultado.imagem = origem.imagem;
    if (["Habilidades", "Rituais"].includes(tipo) && origem.invocacao !== undefined) resultado.invocacao = structuredClone(origem.invocacao);
    if (typeof resultado.resistencia === "string") {
      const busca = resultado.resistencia.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const pericia = nomesPericia.find((nome) => nome === busca);
      resultado.resistencia = { ...modelos[tipo].resistencia, ...(pericia ? { pericia } : {}) };
    }
    if (tipo === "Armas") {
      const padronizar = (valor, opcoes) => opcoes.find((opcao) => opcao.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        === String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) || "";
      resultado.categoria = padronizar(resultado.categoria, categoriasArmaValidas);
      resultado.pericia = padronizar(resultado.pericia, [...nomesPericia, "Luta + Bruxaria"]);
      if (resultado.dano && typeof resultado.dano === "object") {
        resultado.dano.tipo = padronizar(resultado.dano.tipo, ["Contundente", "Cortante", "Morte", "Perfurante"]);
      }
    }
    if (tipo === "Armaduras") {
      const padronizar = (valor, opcoes) => opcoes.find((opcao) => opcao.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        === String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) || "";
      resultado.categoria = padronizar(resultado.categoria, categoriasArmaduraValidas);
    }
    if (["Rituais", "Habilidades"].includes(tipo)) {
      const dadosPermitidos = ["d4", "d6", "d8", "d10", "d12", "d20"];
      for (const chave of ["tipoDados", "tipoDadosCura"]) {
        if (!dadosPermitidos.includes(resultado[chave])) resultado[chave] = "";
      }
      const pericia = String(resultado.bonusPericia?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const atributo = String(resultado.bonusAtributo?.nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      resultado.bonusPericia.nome = nomesPericia.includes(pericia) ? pericia : resultado.bonusPericia.nome;
      resultado.bonusAtributo.nome = nomesAtributo.includes(atributo) ? atributo : "";
    }
    if (tipo === "Armas") delete resultado.propriedadesPossiveis;
    if (tipo === "Armaduras") for (const campo of listasArmadura) resultado[campo] = Array.isArray(resultado[campo]) ? resultado[campo] : [];
    return resultado;
  };
  const normalizar = (tipo, item) => {
    if (!item) return item;
    const resultado = comPadroes(tipo, item);
    if (tipo === "Armas") delete resultado.propriedadesPossiveis;
    return resultado;
  };

  function validar(tipo, item, equipamentos) {
    if (!Object.hasOwn(modelos, tipo) || !item || typeof item !== "object" || Array.isArray(item)
      || typeof item.nome !== "string" || !item.nome.trim() || typeof item.descricao !== "string") {
      throw new Error("Informe nome e descrição válidos.");
    }
    if (!equipamentos.imagemValida(item.imagem)) throw new Error("A imagem deve ser um data URL válido ou um caminho de imagem do catálogo.");
    if (["Habilidades", "Rituais"].includes(tipo) && item.invocacao !== undefined) {
      const invocacao = item.invocacao;
      const faixas = { quantidade: [1, 10], porResultado: [0, 1000], alcance: [0, 100], limite: [1, 30], limiteUsos: [1, 100],
        percentualVida: [1, 100], vidaFixa: [1, Number.MAX_SAFE_INTEGER], duracaoTurnos: [0, 100],
        manutencaoDificuldade1: [1, 100], manutencaoDificuldade2: [1, 100] };
      const escolhas = { modelo: ["bestiario", "clone"], gatilho: ["primeiroDano"], atributo: nomesAtributo, pericia: nomesPericia,
        aoMorrerInvocador: ["permanece", "desaparece"], equipamentosClone: ["todos", "armaPrincipal", "nenhum"],
        habilidadesClone: ["copiar", "nenhuma"], materialInvocacao: ["restos"], vinculoRitual: ["proprio"], manutencaoAtributo1: nomesAtributo, manutencaoAtributo2: nomesAtributo,
        manutencaoPericia1: nomesPericia, manutencaoPericia2: nomesPericia,
        aoFalharManutencao: ["permanece", "aliado", "inimigo", "desaparece"] };
      if (!invocacao || typeof invocacao !== "object" || Array.isArray(invocacao)
        || Object.keys(invocacao).some((chave) => !Object.hasOwn(faixas, chave) && !Object.hasOwn(escolhas, chave) && chave !== "criaturaId")
        || Object.entries(faixas).some(([chave, [minimo, maximo]]) => invocacao[chave] !== undefined
          && (!Number.isSafeInteger(invocacao[chave]) || invocacao[chave] < minimo || invocacao[chave] > maximo))
        || Object.entries(escolhas).some(([chave, opcoes]) => invocacao[chave] !== undefined && !opcoes.includes(invocacao[chave]))
        || (invocacao.criaturaId !== undefined && (typeof invocacao.criaturaId !== "string"
          || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(invocacao.criaturaId)))) {
        throw new Error("A configuração de invocação contém campos ou valores inválidos.");
      }
      if (invocacao.vinculoRitual === "proprio" && invocacao.aoMorrerInvocador === "permanece") {
        throw new Error("Invocados vinculados ao ritual desaparecem quando o invocador morre.");
      }
    }
    if (["Itens", "Armas", "Armaduras"].includes(tipo)) {
      if (!Number.isFinite(item.peso) || item.peso < 0
        || !Number.isSafeInteger(item.largura) || item.largura < 1
        || !Number.isSafeInteger(item.altura) || item.altura < 1) {
        throw new Error("Informe peso não negativo e dimensões inteiras positivas.");
      }
    }
    if (tipo === "Itens" && item.efeito !== undefined) {
      const e = item.efeito;
      const dadosOk = (v) => typeof v === "string" && (!v || dadosEfeito.test(v));
      const condicoesPermitidas = equipamentos.condicoes.map(([valor]) => valor);
      if (!e || typeof e !== "object" || Array.isArray(e) || !["danoVida", "danoSanidade", "cura", "curaSanidade"].every((campo) => e[campo] === undefined || dadosOk(e[campo]))
        || (e.area !== undefined && (!Number.isSafeInteger(e.area) || e.area < 1 || e.area > 20))
        || (e.natureza !== undefined && !["", "calor", "luz", "calorELuz"].includes(e.natureza))
        || !Number.isSafeInteger(e.duracao) || e.duracao < 0 || e.duracao > 100
        || !(e.condicao === "" || condicoesPermitidas.includes(e.condicao))
        || !Array.isArray(e.remove) || !e.remove.every((c) => condicoesPermitidas.includes(c) && c)
        || (e.negar !== undefined && !testeValido(e.negar)) || (e.resistir !== undefined && !testeValido(e.resistir))) {
        throw new Error("O efeito do item deve ter dano e cura como dados (ex.: 1d6), área de 1 a 20, duração de 0 a 100, condições e testes válidos.");
      }
    }
    if (tipo === "Itens" && (!["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"].includes(item.categoria)
      || typeof item.empilhavel !== "boolean")) {
      throw new Error("Informe uma categoria de item válida e se ele é empilhável.");
    }
    const periciaArma = String(item.pericia || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (tipo === "Armas" && (!categoriasArmaValidas.includes(item.categoria)
      || !(item.pericia === "" || nomesPericia.includes(periciaArma) || item.pericia === "Luta + Bruxaria")
      || !(item.dano?.tipo === undefined || ["Contundente", "Cortante", "Morte", "Perfurante", ""].includes(item.dano.tipo)))) {
      throw new Error("Selecione uma categoria, perícia e tipo de dano disponíveis para a arma.");
    }
    if (tipo === "Armaduras" && !categoriasArmaduraValidas.includes(item.categoria)) {
      throw new Error("Selecione uma categoria de armadura disponível.");
    }
    if (["Mochilas", "Rigs"].includes(tipo) && (!Number.isFinite(item.peso) || item.peso < 0
      || !Number.isSafeInteger(item.colunas) || item.colunas < 1 || item.colunas > 20
      || !Number.isSafeInteger(item.linhas) || item.linhas < 1 || item.linhas > 20
      || ["largura", "altura"].some((campo) => item[campo] !== undefined
        && (!Number.isSafeInteger(item[campo]) || item[campo] < 1)))) {
      throw new Error("Informe peso não negativo, entre 1 e 20 linhas e colunas e dimensões externas inteiras positivas.");
    }
    if (tipo === "Rigs" && (typeof item.armaduraEmbutida !== "boolean"
      || !Number.isSafeInteger(item.reducaoDano) || item.reducaoDano < 0
      || (item.categoriaPeso !== undefined && !["leve", "normal", "pesada"].includes(item.categoriaPeso))
      || (item.bonusPericias !== undefined && (!Number.isSafeInteger(item.bonusPericias) || item.bonusPericias < 0))
      || (item.penalidades !== undefined && (!Array.isArray(item.penalidades) || !item.penalidades.every((valor) => typeof valor === "string"))))) {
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
  function buscarCatalogo(buscar, token) {
    return (endereco, opcoes = {}) => {
      const url = new URL(endereco);
      const apiCatalogo = url.origin === "https://api.github.com"
        && (url.pathname === "/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos"
          || url.pathname.startsWith("/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos/"));
      if (!token || !apiCatalogo) return buscar(endereco, opcoes);
      return buscar(endereco, { ...opcoes, headers: { ...opcoes.headers, Authorization: `Bearer ${token}` }, redirect: "error" });
    };
  }
  return { modelos, validar, comPadroes, normalizar, grupos, categoriasItens, rotuloCategoriaItem, agruparItensPorCategoria,
    agrupar, detalhes, tiposChao, itemParaChao, buscarCatalogo };
})();

if (typeof module !== "undefined" && module.exports) module.exports = catalogoMestre;

if (typeof document !== "undefined") {
  const formulario = document.querySelector("#form-catalogo");
  const tipo = document.querySelector("#tipo");
  const camposCriacao = document.querySelector("#campos-criacao-catalogo");
  const dialogoCriacao = document.querySelector("#criacao-catalogo");
  const fecharCriacao = document.querySelector("#fechar-criacao-catalogo");
  const tokenCriacao = document.querySelector("#token-criacao");
  const campoToken = document.querySelector("#token");
  const conectarToken = document.querySelector("#conectar-token");
  const statusToken = document.querySelector("#status-token");
  const status = document.querySelector("#status");
  const publicar = document.querySelector("#publicar");
  const chaveToken = "fichas-github-token-sessao";
  const publicarChao = document.querySelector("#publicar-chao");
  const statusChao = document.querySelector("#status-chao");
  const atualizarDisputas = document.querySelector("#atualizar-disputas");
  const limparChao = document.querySelector("#limpar-chao");
  const listaDisputas = document.querySelector("#disputas-chao");
  const statusDisputas = document.querySelector("#status-disputas");
  const atualizarCatalogo = document.querySelector("#atualizar-catalogo");
  const filtroCatalogo = document.querySelector("#filtro-catalogo");
  const filtroCategoriaCatalogo = document.querySelector("#filtro-categoria-catalogo");
  const rotuloFiltroCategoriaCatalogo = document.querySelector("#filtro-categoria-catalogo-label");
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
  const removerDetalhes = document.querySelector("#remover-detalhes-catalogo");
  const statusDetalhes = document.querySelector("#status-detalhes-catalogo");
  const tokenDetalhes = document.querySelector("#token-detalhes");
  const fecharDetalhes = document.querySelector("#fechar-detalhes-catalogo");
  const selecionarDetalhes = document.querySelector("#selecionar-detalhes-chao");
  const avisoDetalhes = document.querySelector("#aviso-detalhes-chao");
  const detalhesChao = document.createElement("dialog");
  detalhesChao.className = "menu-ficha-dialog dialogo-detalhes-catalogo";
  detalhesChao.setAttribute("aria-labelledby", "titulo-detalhes-chao");
  detalhesChao.innerHTML = '<div class="menu-ficha-dialog-conteudo"><button type="button" class="menu-ficha-dialog-fechar" aria-label="Fechar detalhes">×</button><h2 id="titulo-detalhes-chao"></h2><div class="dados-detalhes-chao"></div></div>';
  document.body.append(detalhesChao);
  detalhesChao.querySelector("button").addEventListener("click", () => detalhesChao.close());

  function abrirDetalhesChao(entrada) {
    const grupo = { item: "Itens", arma: "Armas", armadura: "Armaduras", mochila: "Mochilas", rig: "Rigs" }[entrada.tipo || "item"];
    detalhesChao.querySelector("h2").textContent = entrada.item.nome;
    const conteudo = detalhesChao.querySelector(".dados-detalhes-chao");
    conteudo.replaceChildren();
    if (entrada.item.imagem) {
      const imagem = document.createElement("img");
      imagem.className = "imagem-detalhes-chao";
      imagem.src = entrada.item.imagem;
      imagem.alt = entrada.item.nome;
      imagem.addEventListener("error", () => { imagem.hidden = true; });
      conteudo.append(imagem);
    }
    for (const [rotulo, valor] of catalogoMestre.detalhes(grupo, entrada.item, equipamentosFicha)) {
      const linha = document.createElement("div");
      linha.className = "campo-detalhes-chao";
      if (rotulo === "Descrição") linha.classList.add("campo-amplo");
      const titulo = document.createElement("span");
      titulo.textContent = rotulo;
      const conteudoValor = document.createElement("output");
      conteudoValor.textContent = valor;
      linha.append(titulo, conteudoValor);
      conteudo.append(linha);
    }
    simbolosPopups.sortear(detalhesChao);
    detalhesChao.showModal();
  }
  const selecionados = new Map();
  const marcadores = new Map();
  const secoesRecolhidas = new Set(catalogoMestre.grupos.map(([grupo]) => grupo));
  const gruposCarregados = new Set();
  const carregamentos = new Map();
  let recursos = [];
  let falhasPorTipo = new Map();
  let recursoDetalhes;
  let camposDetalhes = [];
  let camposNovo = [];
  let salvandoDetalhes = false;
  let itensDisponiveis = [];
  let geracaoChao = 0;
  const validoGenerico = (item) => Boolean(item && typeof item === "object" && !Array.isArray(item)
    && typeof item.nome === "string" && item.nome.trim() && equipamentosFicha.imagemValida(item.imagem));

  function selecionar(grupo, item, caminho, marcado, quantidade = 1) {
    if (marcado) {
      const qtd = Number.isSafeInteger(quantidade) && quantidade > 0 ? quantidade : 1;
      selecionados.set(caminho, { tipo: catalogoMestre.tiposChao[grupo], item: catalogoMestre.itemParaChao(grupo, item), quantidade: qtd });
    } else {
      selecionados.delete(caminho);
    }
    const marcador = marcadores.get(caminho);
    if (marcador) marcador.checked = marcado;
    const totalUnidades = [...selecionados.values()].reduce((acc, it) => acc + (it.quantidade || 1), 0);
    quantidadeChao.textContent = `${selecionados.size} tipo(s) selecionado(s) (${totalUnidades} unidade(s) no total) para o chão.`;
  }

  const rotulos = {
    nome: "Nome", descricao: "Descrição", imagem: "Selecionar imagem", peso: "Peso (kg)",
    largura: "Largura (células)", altura: "Altura (células)", colunas: "Colunas", linhas: "Linhas",
    categoria: "Categoria", categoriaPeso: "Categoria de peso", slot: "Espaço da armadura",
    bonusPericias: "Bônus de perícias", reducaoDano: "Redução de dano", armaduraEmbutida: "Armadura embutida",
    duracaoRodadas: "Duração do efeito (rodadas; 0 = instantâneo)", condicao: "Condição aplicada ao alvo", empilhavel: "Empilhável", equipada: "Equipada", pericia: "Perícia", alcance: "Alcance",
    dano: "Dano", dados: "Dados", tipo: "Tipo", bonus: "Bônus",
    propriedades: "Propriedades", caracteristicas: "Características", caracteristicasPossiveis: "Características possíveis",
    penalidades: "Penalidades", porcentagemRouboVida: "Roubo de vida (%)", custo: "Custo",
    tipoCusto: "Tipo de custo", riscoCusto: "Risco aceito",
    resistencia: "Resistência", teste: "Teste", dificuldade: "Dificuldade", efeito: "Efeito",
    duracao: "Duração", rodadas: "Rodadas", isDano: "Causa dano", isCura: "Cura",
    quantidadeDadosDano: "Quantidade de dados de dano", quantidadeDadosCura: "Quantidade de dados de cura",
    tipoDados: "Tipo de dado de dano", tipoDadosCura: "Tipo de dado de cura",
    bonusArmadura: "Bônus de armadura", bonusDano: "Bônus de dano", bonusCura: "Bônus de cura",
    danoSanidade: "Dano de sanidade (dados, ex.: 1d6)", bonusDanoSanidade: "Bônus do dano de sanidade",
    condicoesPassivas: "Condições passivas no combate", imunidades: "Imune a estas condições", bonusPericia: "Bônus de perícia", bonusAtributo: "Bônus de atributo",
    invocacao: "Invocação", modelo: "Modelo de invocação", gatilho: "Quando invocar", criaturaId: "Criatura do bestiário",
    quantidade: "Quantidade máxima por uso", porResultado: "Pontos do teste por invocado (0 = quantidade fixa)",
    limite: "Limite de invocados ativos", limiteUsos: "Usos por batalha", percentualVida: "Vida do invocado (%)",
    vidaFixa: "Vida fixa do invocado (opcional; substitui o percentual)", duracaoTurnos: "Duração em turnos do invocado (0 = até o fim da cena)",
    aoMorrerInvocador: "Quando o invocador morrer", equipamentosClone: "Equipamentos do clone", habilidadesClone: "Habilidades do clone",
    manutencaoAtributo1: "Atributo do teste de manutenção", manutencaoPericia1: "Perícia do teste de manutenção",
    manutencaoDificuldade1: "Dificuldade do teste de manutenção", manutencaoAtributo2: "Atributo do teste de manutenção 2",
    manutencaoPericia2: "Perícia do teste de manutenção 2", manutencaoDificuldade2: "Dificuldade do teste de manutenção 2",
    aoFalharManutencao: "Após falhar na manutenção", materialInvocacao: "Material necessário para invocar",
    vinculoRitual: "Duração vinculada ao ritual (invocados desaparecem se o invocador morrer)"
  };

  const faixa = (de, ate, texto, valor = (n) => n) => Array.from({ length: ate - de + 1 }, (_, i) => [valor(de + i), texto(de + i)]);
  const opcoesAtributo = [["", "Nenhum"], ["fisico", "Físico"], ["mente", "Mente"], ["emocao", "Emoção"]];
  const opcoesPericia = ["acrobacia", "animais", "aptidao", "atletismo", "bruxaria", "carisma", "crime", "disciplina", "enganacao",
    "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "oficio", "percepcao", "pontaria", "sobrevivencia", "vigor"]
    .map((pericia) => [pericia, pericia.charAt(0).toUpperCase() + pericia.slice(1)]);
  const opcoesCondicao = () => equipamentosFicha.condicoes.slice(1);
  const opcoesDados = [["", "Nenhum"], ...[4, 6, 8, 10, 12, 20].flatMap((lados) => faixa(1, 10, (n) => `${n}d${lados}`, (n) => `${n}d${lados}`))];
  const opcoesPropriedadeArma = typeof propriedadesEquipamento !== "undefined" ? propriedadesEquipamento.arma : [];
  const categoriasArma = [["", "Nenhuma"], ["Arma corpo a corpo", "Arma corpo a corpo"], ["Arma de projétil", "Arma de projétil"],
    ["Canalizadora", "Canalizadora"], ["Leve", "Leve"], ["Amaldiçoada", "Amaldiçoada"]];
  const numerosInvocacao = ["manutencaoDificuldade1", "limiteUsos"];
  const escolhasInvocacao = ["modelo", "gatilho", "criaturaId", "atributo", "pericia", "equipamentosClone", "habilidadesClone",
    "manutencaoAtributo1", "manutencaoPericia1"];
  function adicionarCampos(objeto, destino, grupo, campos, caminhoCampo = []) {
    const entradas = Object.entries(objeto);
    if (!caminhoCampo.length && !Object.hasOwn(objeto, "imagem")) entradas.push(["imagem", ""]);
    if (!caminhoCampo.length && ["Habilidades", "Rituais"].includes(grupo) && !Object.hasOwn(objeto, "invocacao")) entradas.push(["invocacao", {}]);
    if (caminhoCampo.length === 1 && caminhoCampo[0] === "invocacao") {
      for (const chave of [...escolhasInvocacao, ...numerosInvocacao]) if (!Object.hasOwn(objeto, chave)) entradas.push([chave, null]);
    }
    for (const [chave, valor] of entradas) {
      const caminhoAtual = [...caminhoCampo, chave];
      if (chave === "natureza" && ["efeito", "efeitos"].includes(caminhoCampo[0])) continue;
      if (caminhoCampo[0] === "invocacao" && ["gatilho", "equipamentosClone", "habilidadesClone"].includes(chave)) continue;
      if (caminhoCampo[0] === "invocacao" && ![...escolhasInvocacao, ...numerosInvocacao].includes(chave)) continue;
      const emInvocacao = caminhoCampo[0] === "invocacao";
      const emResistencia = caminhoCampo[0] === "resistencia";
      const emBlocoEfeitos = (grupo === "Itens" && caminhoCampo[0] === "efeito")
        || (["Armas", "Armaduras", "Rituais", "Habilidades"].includes(grupo) && caminhoCampo[0] === "efeitos");
      const testeItemEfeito = emBlocoEfeitos && ["negar", "resistir"].includes(caminhoCampo[1]) ? caminhoCampo[1] : "";
      const emTeste = emResistencia || Boolean(testeItemEfeito);
      const nome = (emInvocacao && { atributo: "Atributo do teste de invocação", pericia: "Perícia do teste de invocação",
        alcance: "Alcance da invocação (hexágonos)" }[chave]) || (emBlocoEfeitos && !testeItemEfeito && {
        danoVida: "Dano à vida", danoSanidade: "Dano à sanidade", cura: "Cura à vida", curaSanidade: "Cura à sanidade", area: "Área de efeito (em casas; 1 = só o alvo)", natureza: "Natureza do impacto",
        condicao: "Condição aplicada aos alvos", duracao: "Quantidade de turnos da condição aplicada", remove: "Condições removidas pelo uso do item",
        negar: "Teste para negar o efeito e o dano", resistir: "Teste de resistência do efeito e do dano" }[chave])
        || (testeItemEfeito && { atributo: { negar: "Atributo para negar", resistir: "Atributo para resistir" }[testeItemEfeito],
          pericia: { negar: "Perícia para negar", resistir: "Perícia para resistir" }[testeItemEfeito],
          dificuldade: { negar: "Dificuldade de negação", resistir: "Dificuldade para resistir" }[testeItemEfeito] }[chave])
        || (emResistencia && { atributo: "Atributo do teste", pericia: "Perícia do teste", dificuldade: "Dificuldade (0 = sem teste)" }[chave]) || rotulos[chave] || chave;
      if (valor && typeof valor === "object" && !Array.isArray(valor)) {
        const grupoCampos = document.createElement("fieldset");
        const legenda = document.createElement("legend");
        legenda.textContent = nome;
        grupoCampos.append(legenda);
        adicionarCampos(valor, grupoCampos, grupo, campos, caminhoAtual);
        destino.append(grupoCampos);
        continue;
      }
      const label = document.createElement("label");
      label.append(document.createTextNode(nome));
      const listaTexto = Array.isArray(valor) && valor.every((entrada) => typeof entrada === "string");
      if (Array.isArray(valor) && !listaTexto) throw new Error(`O campo ${caminhoAtual.join(".")} precisa de uma lista de opções.`);
      const amplo = chave === "descricao" || chave === "imagem";
      const opcoes = emInvocacao && chave === "modelo" ? [["", "Selecione um modelo"], ["bestiario", "Criatura do bestiário"], ["clone", "Cópia do invocador"]]
        : emInvocacao && chave === "gatilho" ? [["", "Usar como ação"], ["primeiroDano", "Ao receber o primeiro dano à vida"]]
        : emInvocacao && chave === "criaturaId" ? [["", "Selecione uma criatura"], ...(valor ? [[valor, valor]] : [])]
        : emInvocacao && chave === "atributo" ? opcoesAtributo
        : emInvocacao && chave === "pericia" ? [["", "Nenhuma"], ...opcoesPericia]
        : emInvocacao && /^manutencaoAtributo[12]$/.test(chave) ? opcoesAtributo
        : emInvocacao && /^manutencaoPericia[12]$/.test(chave) ? [["", "Nenhuma"], ...opcoesPericia]
        : emInvocacao && chave === "aoFalharManutencao" ? [["", "Selecione uma consequência"], ["permanece", "Independente, mantém a equipe"],
          ["aliado", "Independente, equipe aliada"], ["inimigo", "Independente, equipe inimiga"], ["desaparece", "Desaparece"]]
        : emInvocacao && chave === "aoMorrerInvocador" ? [["", "Padrão: depende do vínculo"], ["permanece", "Permanece"], ["desaparece", "Desaparece"]]
        : emInvocacao && chave === "equipamentosClone" ? [["", "Padrão: todos"], ["todos", "Todos"], ["armaPrincipal", "Só a arma principal"], ["nenhum", "Nenhum"]]
        : emInvocacao && chave === "habilidadesClone" ? [["", "Padrão: copiar"], ["copiar", "Todas, exceto invocações"], ["nenhuma", "Nenhuma"]]
        : emInvocacao && chave === "materialInvocacao" ? [["", "Nenhum"], ["restos", "Um cadáver ou restos orgânicos"]]
        : emInvocacao && chave === "vinculoRitual" ? [["", "Sem vínculo com ritual"], ["proprio", "Enquanto a própria invocação estiver ativa"]]
        : emInvocacao && numerosInvocacao.includes(chave) ? null
        : chave === "tipoCusto" ? [["ativo", "Ativa (custo automático)"], ["passivo", "Passiva (0 PD)"]]
        : chave === "riscoCusto" ? [["nenhum", "Nenhum"], ["moderado", "Moderado (−25%)"], ["alto", "Alto (−50%)"]]
        : chave === "condicao" ? [["", "Nenhuma"], ...opcoesCondicao()]
        : emBlocoEfeitos && ["danoVida", "danoSanidade", "cura", "curaSanidade"].includes(chave) ? opcoesDados
        : emBlocoEfeitos && chave === "area" ? faixa(1, 20, (n) => `${n} casa(s)`)
        : emBlocoEfeitos && chave === "natureza" ? [["", "Nenhuma"], ["calor", "Calor"], ["luz", "Luz"], ["calorELuz", "Calor e luz"]]
        : emBlocoEfeitos && chave === "duracao" ? faixa(0, 100, (n) => (n ? `${n} turno(s)` : "Instantâneo (0)"))
        : testeItemEfeito && chave === "dificuldade" ? [[0, "Sem teste (0)"], ...faixa(4, 40, (n) => String(n))]
        : emTeste && chave === "atributo" ? opcoesAtributo
        : emTeste && chave === "pericia" ? [["", "Nenhuma"], ...opcoesPericia]
        : chave === "slot" ? [["cabeca", "Cabeça"], ["tronco", "Tronco"], ["pernas", "Pernas"]]
        : chave === "categoriaPeso" ? [["leve", "Leve"], ["normal", "Normal"], ["pesada", "Pesada"]]
        : chave === "categoria" && grupo === "Itens" ? ["consumivel", "municao", "ritualistico", "ferramenta", "cura", "tatico"].map((opcao) => [opcao, opcao])
        : chave === "categoria" && grupo === "Armas" ? categoriasArma
        : chave === "categoria" && grupo === "Armaduras" ? categoriasArmaduraValidas.map((opcao) => [opcao, opcao || "Nenhuma"])
        : chave === "pericia" ? [["", "Nenhuma"], ...opcoesPericia, ["Luta + Bruxaria", "Luta + Bruxaria"]]
        : chave === "nome" && caminhoCampo[0] === "bonusPericia" ? [["", "Nenhuma"], ...opcoesPericia, ["Luta, Pontaria, Intimidar", "Luta, Pontaria, Intimidar"]]
        : chave === "nome" && caminhoCampo[0] === "bonusAtributo" ? opcoesAtributo
        : ["tipoDados", "tipoDadosCura"].includes(chave) ? [["", "Nenhum"], ...[2, 4, 6, 8, 10, 12, 20].map((n) => [`d${n}`, `d${n}`])]
        : chave === "danoSanidade" ? opcoesDados
        : chave === "tipo" && caminhoCampo[0] === "dano" ? [["", "Nenhum"], ...["Contundente", "Cortante", "Morte", "Perfurante"].map((tipo) => [tipo, tipo])]
        : chave === "dados" && caminhoCampo[0] === "dano" ? opcoesDados
        : chave === "tempoAtivacao" ? faixa(0, 20, (n) => `${n} turno(s)`)
        : chave === "alcance" || chave === "duracaoRodadas" ? faixa(0, 100, (n) => String(n))
        : null;
      if (opcoes && typeof valor === "string" && valor && !opcoes.some(([opcao]) => String(opcao) === valor)
        && (dadosEfeito.test(valor) || (caminhoCampo[0] === "dano" && chave === "dados" && dadosArmaValidos.test(valor)))) {
        opcoes.push([valor, valor]);
      }
      const campo = document.createElement(listaTexto ? "input" : opcoes ? "select" : amplo && chave !== "imagem" ? "textarea" : "input");
      if (listaTexto) campo.type = "hidden";
      if (campo.tagName === "SELECT") {
        for (const [opcao, texto] of opcoes) {
          const elemento = document.createElement("option");
          elemento.value = opcao;
          elemento.textContent = texto;
          campo.append(elemento);
        }
        const valorSelecionado = String(valor ?? "");
        if (opcoes.some(([opcao]) => String(opcao) === valorSelecionado)) campo.value = valorSelecionado;
      }
      if (emInvocacao && chave === "criaturaId") {
        const aviso = document.createElement("small");
        aviso.setAttribute("role", "status");
        label.append(aviso);
        fetch("bestiario/criaturas.json").then((resposta) => {
          if (!resposta.ok) throw new Error("Não foi possível carregar o bestiário.");
          return resposta.json();
        }).then((criaturas) => {
          if (!Array.isArray(criaturas)) throw new Error("O bestiário está inválido.");
          const atual = campo.value;
          const opcoesCriaturas = criaturas.map((criatura) => new Option(criatura.nome, criatura.id));
          if (atual && !criaturas.some((criatura) => criatura.id === atual)) {
            opcoesCriaturas.push(new Option(atual, atual));
            aviso.textContent = "A criatura configurada não está no bestiário.";
          }
          campo.replaceChildren(new Option("Selecione uma criatura", ""), ...opcoesCriaturas);
          campo.value = atual;
        }).catch((erro) => { aviso.textContent = `Não foi possível carregar as criaturas: ${erro.message}`; });
      } else if (emInvocacao && opcoes && typeof valor === "string" && valor && !opcoes.some(([opcao]) => String(opcao) === valor)) {
        throw new Error(`O campo ${caminhoAtual.join(".")} possui uma opção inválida.`);
      }
      if (amplo) label.className = "campo-amplo-catalogo";
      campo.name = caminhoAtual.join(".");
      if (grupo === "Habilidades" && campo.name === "custo") campo.readOnly = true;
      if (campo.tagName === "INPUT") {
        if (campo.type !== "hidden") campo.type = chave === "imagem" ? "text"
          : typeof valor === "number" || (emInvocacao && numerosInvocacao.includes(chave)) ? "number" : typeof valor === "boolean" ? "checkbox" : "text";
        if (campo.type === "number") {
          campo.step = "any";
          campo.required = !emInvocacao;
          if (chave === "alcance" || chave === "duracaoRodadas" || chave === "tempoAtivacao") { campo.min = "0"; campo.max = "100"; campo.step = "1"; }
          if (emInvocacao && ["quantidade", "porResultado", "limite", "limiteUsos", "percentualVida", "vidaFixa", "duracaoTurnos", "manutencaoDificuldade1", "manutencaoDificuldade2"].includes(chave)) {
            campo.min = ["quantidade", "limite", "limiteUsos", "percentualVida", "vidaFixa", "manutencaoDificuldade1", "manutencaoDificuldade2"].includes(chave) ? "1" : "0";
            campo.max = String({ quantidade: 10, porResultado: 1000, limite: 30, limiteUsos: 100, percentualVida: 100, vidaFixa: Number.MAX_SAFE_INTEGER, duracaoTurnos: 100, manutencaoDificuldade1: 100, manutencaoDificuldade2: 100 }[chave]);
            campo.step = "1";
            if (chave === "limiteUsos") campo.placeholder = "1 (padrão)";
          }
        }
      }
      if (chave === "imagem" && caminhoCampo.length === 0) {
        campo.type = "file";
        campo.accept = "image/png,image/jpeg,image/webp,image/gif";
      } else if (typeof valor === "boolean") campo.checked = valor;
      else if (listaTexto) campo.value = valor.join("\n");
      else if (campo.tagName !== "SELECT") campo.value = valor === null ? "" : String(valor);
      label.append(campo);
      campos.push({ caminho: caminhoAtual, campo, valor, listaTexto });
      destino.append(label);
      const tabelas = typeof propriedadesEquipamento !== "undefined" && listaTexto && (caminhoCampo.length === 0 || (emBlocoEfeitos && chave === "remove"))
        ? { propriedades: propriedadesEquipamento.arma,
          caracteristicas: propriedadesEquipamento.armadura, caracteristicasPossiveis: propriedadesEquipamento.armadura,
          condicoesPassivas: propriedadesEquipamento.condicoes, imunidades: propriedadesEquipamento.condicoes, remove: propriedadesEquipamento.condicoes }[chave] : null;
      if (tabelas) {
        label.hidden = true;
        const seletor = propriedadesEquipamento.criarSeletor({ titulo: nome, tabela: tabelas, atuais: valor,
          aoAlterar: (marcados) => { campo.value = marcados.join("\n"); campo.dispatchEvent(new Event("input", { bubbles: true })); } });
        seletor.classList.add("campo-amplo-catalogo");
        destino.append(seletor);
      } else if (listaTexto) {
        const escolhas = chave === "penalidades" ? opcoesPericia
          : chave === "itens" ? recursos.filter((recurso) => recurso.tipo === "Itens").map((recurso) => [recurso.item.nome, recurso.item.nome])
            : chave === "remove" ? opcoesCondicao() : [];
        for (const valorAtual of valor) {
          if (!escolhas.some(([opcao]) => opcao === valorAtual)) escolhas.push([valorAtual, valorAtual]);
        }
        const seletor = document.createElement("select");
        seletor.multiple = true;
        seletor.setAttribute("aria-label", nome);
        if (!escolhas.length) {
          const opcaoVazia = new Option("Nenhuma opção disponível", "");
          opcaoVazia.disabled = true;
          seletor.add(opcaoVazia);
        }
        for (const [opcao, rotulo] of escolhas) {
          const itemOpcao = new Option(rotulo, opcao);
          itemOpcao.selected = valor.includes(opcao);
          seletor.add(itemOpcao);
        }
        seletor.addEventListener("change", () => {
          campo.value = [...seletor.selectedOptions].map((opcao) => opcao.value).join("\n");
          campo.dispatchEvent(new Event("input", { bubbles: true }));
        });
        label.append(seletor);
      } else if (typeof valor === "string" && !["nome", "descricao", "imagem"].includes(chave) && !opcoes) {
        throw new Error(`O campo ${caminhoAtual.join(".")} precisa de opções definidas.`);
      }
    }
  }

  function coletarCampos(original, campos) {
    const resultado = sincronizacaoFichas.semPreco(original);
    if (resultado.invocacao) {
      resultado.invocacao = Object.fromEntries(Object.entries(resultado.invocacao)
        .filter(([chave]) => [...escolhasInvocacao, ...numerosInvocacao].includes(chave)));
    }
    let imagem = null;
    for (const { caminho, campo, valor, listaTexto } of campos) {
      if (caminho.length === 1 && caminho[0] === "imagem") {
        imagem = campo.files[0] || null;
        continue;
      }
      if (caminho[0] === "invocacao" && caminho.length === 2) {
        const chave = caminho[1];
        if (!campo.value.trim()) {
          if (resultado.invocacao) delete resultado.invocacao[chave];
        } else if (numerosInvocacao.includes(chave)) {
          if (!campo.validity.valid || !Number.isSafeInteger(campo.valueAsNumber)) throw new Error(`Informe um número válido em ${caminho.join(".")}.`);
          if (!resultado.invocacao) resultado.invocacao = {};
          resultado.invocacao[chave] = campo.valueAsNumber;
        } else {
          if (!resultado.invocacao) resultado.invocacao = {};
          resultado.invocacao[chave] = campo.value;
        }
        continue;
      }
      let novoValor;
      if (typeof valor === "boolean") novoValor = campo.checked;
      else if (typeof valor === "number") {
        const numero = campo.tagName === "SELECT" ? Number(campo.value) : campo.valueAsNumber;
        if (!campo.value.trim() || !Number.isFinite(numero)) throw new Error(`Informe um número válido em ${caminho.join(".")}.`);
        novoValor = numero;
        if (["alcance", "duracaoRodadas", "duracao"].includes(caminho[caminho.length - 1]) && (!Number.isInteger(novoValor) || novoValor < 0 || novoValor > 100)) throw new Error("Alcance e duração devem ser números inteiros de 0 a 100.");
      } else if (listaTexto) novoValor = campo.value.split(/\r?\n/).map((linha) => linha.trim()).filter(Boolean);
      else if (Array.isArray(valor) || valor === null) {
        try { novoValor = JSON.parse(campo.value); }
        catch (erro) {
          if (!(erro instanceof SyntaxError)) throw erro;
          throw new Error(`JSON inválido em ${caminho.join(".")}: ${erro.message}`);
        }
        if (Array.isArray(valor) && !Array.isArray(novoValor)) throw new Error(`${caminho.join(".")} deve ser uma lista.`);
      } else novoValor = campo.value;
      let destino = resultado;
      for (const parte of caminho.slice(0, -1)) destino = destino[parte];
      destino[caminho[caminho.length - 1]] = novoValor;
    }
    if (resultado.invocacao && !Object.keys(resultado.invocacao).length) delete resultado.invocacao;
    return { resultado, imagem };
  }

  function atualizarCustoEditor(grupo, original, campos, aviso) {
    if (grupo !== "Habilidades") return;
    const custo = campos.find(({ caminho }) => caminho.length === 1 && caminho[0] === "custo")?.campo;
    if (!custo) return;
    if (campos.some(({ campo }) => campo.validity && !campo.validity.valid)) {
      aviso.textContent = "Corrija os campos inválidos para atualizar o custo automático.";
      return;
    }
    try {
      const { resultado } = coletarCampos(original, campos);
      custo.value = String(progressaoClasses.calcularCustoPD(resultado));
      aviso.textContent = "";
    } catch (erro) {
      aviso.textContent = `Não foi possível calcular o custo: ${erro.message}`;
    }
  }

  async function publicarImagem(motor, arquivo) {
    if (!arquivo) return null;
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(arquivo.type) || arquivo.size > 3 * 1024 * 1024 || !arquivo.size) {
      throw new Error("Escolha uma imagem PNG, JPEG, WebP ou GIF de até 3 MB.");
    }
    const url = URL.createObjectURL(arquivo);
    try {
      await new Promise((resolve, reject) => {
        const imagem = new Image();
        imagem.onload = resolve;
        imagem.onerror = () => reject(new Error("O arquivo selecionado não é uma imagem válida."));
        imagem.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
    return motor.publicarImagemCatalogo(new Uint8Array(await arquivo.arrayBuffer()), arquivo.type);
  }

  function renderizarCriacao() {
    camposCriacao.replaceChildren();
    camposNovo = [];
    adicionarCampos(catalogoMestre.modelos[tipo.value], camposCriacao, tipo.value, camposNovo);
    status.textContent = "";
    atualizarCustoEditor(tipo.value, catalogoMestre.modelos[tipo.value], camposNovo, status);
  }
  renderizarCriacao();
  camposCriacao.addEventListener("input", () => atualizarCustoEditor(tipo.value, catalogoMestre.modelos[tipo.value], camposNovo, status));
  camposCriacao.addEventListener("change", () => atualizarCustoEditor(tipo.value, catalogoMestre.modelos[tipo.value], camposNovo, status));
  tipo.addEventListener("change", renderizarCriacao);
  document.querySelector("#abrir-criacao-catalogo").addEventListener("click", () => {
    simbolosPopups.sortear(dialogoCriacao);
    dialogoCriacao.showModal();
  });
  fecharCriacao.addEventListener("click", () => { if (!publicar.disabled) dialogoCriacao.close(); });
  dialogoCriacao.addEventListener("close", () => { tokenCriacao.value = ""; });
  dialogoCriacao.addEventListener("cancel", (evento) => { if (publicar.disabled) evento.preventDefault(); });
  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    publicar.disabled = true;
    fecharCriacao.disabled = true;
    tipo.disabled = true;
    camposCriacao.inert = true;
    let imagemPublicada = false;
    try {
      const { resultado: bruto, imagem } = coletarCampos(catalogoMestre.modelos[tipo.value], camposNovo);
      if (tipo.value === "Habilidades") bruto.custo = progressaoClasses.calcularCustoPD(bruto);
      const item = catalogoMestre.normalizar(tipo.value, bruto);
      catalogoMestre.validar(tipo.value, item, equipamentosFicha);
      const credencial = tokenCriacao.value.trim() || campoToken.value.trim() || localStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita na configuração de publicação.");
      if (!confirm(`Criar "${item.nome}" em ${tipo.value} no repositório público?`)) {
        status.textContent = "Publicação cancelada.";
        return;
      }
      localStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      tokenCriacao.value = "";
      status.textContent = "Publicando...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });
      if (imagem) {
        item.imagem = await publicarImagem(motor, imagem);
        imagemPublicada = true;
      }
      await motor.publicarItemCatalogo(tipo.value, item, () => false, { somenteCriar: true });
      status.textContent = "Recurso publicado no GitHub.";
      if (tipo.value === "Habilidades") {
        await equipamentosFicha.invalidarCacheCatalogo("rituais");
        if (gruposCarregados.has("Rituais")) await carregarGrupo("Rituais", true);
      }
      secoesRecolhidas.delete(tipo.value);
      await carregarGrupo(tipo.value, true);
    } catch (erro) {
      status.textContent = `Não foi possível criar o recurso: ${erro.message}${imagemPublicada ? " A imagem pode ter sido publicada separadamente." : ""}`;
    } finally {
      publicar.disabled = false;
      fecharCriacao.disabled = false;
      tipo.disabled = false;
      camposCriacao.inert = false;
    }
  });

  function renderizarDetalhes() {
    const { grupo, item, caminho } = recursoDetalhes;
    tituloDetalhes.textContent = `Detalhes e edição — ${catalogoMestre.grupos.find(([nome]) => nome === grupo)[2]}`;
    imagemDetalhes.hidden = !item.imagem;
    imagemDetalhes.alt = item.nome;
    if (item.imagem) imagemDetalhes.src = item.imagem;
    else imagemDetalhes.removeAttribute("src");
    conteudoDetalhes.replaceChildren();
    camposDetalhes = [];
    adicionarCampos(catalogoMestre.comPadroes(grupo, sincronizacaoFichas.semPreco(item)), conteudoDetalhes, grupo, camposDetalhes);
    atualizarCustoEditor(grupo, catalogoMestre.comPadroes(grupo, item), camposDetalhes, statusDetalhes);
    const tipo = catalogoMestre.tiposChao[grupo];
    const valido = tipo && inventarioFicha.itemChaoValido(tipo, catalogoMestre.itemParaChao(grupo, item));

    let campoQtdChao = dialogoDetalhes.querySelector(".campo-qtd-chao-detalhes");
    if (!campoQtdChao) {
      campoQtdChao = document.createElement("label");
      campoQtdChao.className = "campo-qtd-chao-detalhes";
      campoQtdChao.innerHTML = 'Quantidade para o chão <input type="number" min="1" max="999" step="1" value="1">';
      selecionarDetalhes.before(campoQtdChao);
    }
    const inputQtdChao = campoQtdChao.querySelector("input");
    campoQtdChao.hidden = !valido;
    inputQtdChao.value = String(selecionados.get(caminho)?.quantidade || 1);

    const lerQuantidade = () => Math.max(1, Math.floor(Number(inputQtdChao.value) || 1));
    campoQtdChao.hidden = !valido || !item.empilhavel;
    if (!item.empilhavel) inputQtdChao.value = "1";
    inputQtdChao.oninput = () => {
      if (selecionados.has(caminho)) selecionar(grupo, recursoDetalhes.item, caminho, true, lerQuantidade());
    };
    selecionarDetalhes.hidden = !valido;
    avisoDetalhes.textContent = !tipo ? "Habilidades não são objetos físicos."
      : !valido ? "Este recurso não possui dados válidos para ser enviado ao chão." : "";
    selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    selecionarDetalhes.onclick = () => {
      selecionar(grupo, recursoDetalhes.item, caminho, !selecionados.has(caminho), lerQuantidade());
      selecionarDetalhes.textContent = selecionados.has(caminho) ? "Remover da seleção" : "Selecionar para o chão";
    };
  }

  const atualizarCustoDetalhes = () => {
    if (recursoDetalhes) atualizarCustoEditor(recursoDetalhes.grupo,
      catalogoMestre.comPadroes(recursoDetalhes.grupo, recursoDetalhes.item), camposDetalhes, statusDetalhes);
  };
  conteudoDetalhes.addEventListener("input", atualizarCustoDetalhes);
  conteudoDetalhes.addEventListener("change", atualizarCustoDetalhes);

  function abrirDetalhes(grupo, item, caminho) {
    recursoDetalhes = { grupo, item, caminho };
    salvarDetalhes.disabled = removerDetalhes.disabled = selecionarDetalhes.disabled = false;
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
    removerDetalhes.disabled = true;
    fecharDetalhes.disabled = true;
    selecionarDetalhes.disabled = true;
    atualizarCatalogo.disabled = true;
    publicarChao.disabled = true;
    conteudoDetalhes.inert = true;
    tokenDetalhes.readOnly = true;
    let imagemPublicada = false;
    let recursoPublicado = false;
    try {
      const { grupo, item, caminho } = recursoDetalhes;
      const { resultado: bruto, imagem } = coletarCampos(catalogoMestre.comPadroes(grupo, item), camposDetalhes);
      if (grupo === "Habilidades") bruto.custo = progressaoClasses.calcularCustoPD(bruto);
      const atualizado = catalogoMestre.normalizar(grupo, bruto);
      catalogoMestre.validar(grupo, atualizado, equipamentosFicha);
      const credencial = tokenDetalhes.value.trim() || campoToken.value.trim() || localStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub para salvar as alterações.");
      localStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      tokenDetalhes.value = "";
      statusDetalhes.textContent = "Verificando e publicando...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });

      if (imagem) {
        if (!confirm("Publicar a imagem selecionada no repositório público?")) throw new Error("Publicação da imagem cancelada.");
        atualizado.imagem = await publicarImagem(motor, imagem);
        imagemPublicada = true;
      }

      await motor.atualizarItemCatalogo(grupo, caminho, item, atualizado, (arquivo) =>
        confirm(`Substituir ${arquivo} no repositório público?`));
      recursoPublicado = true;

      const tipoCache = catalogoMestre.grupos.find(([nome]) => nome === grupo)[1];
      await equipamentosFicha.invalidarCacheCatalogo(tipoCache);

      if (grupo === "Habilidades") await equipamentosFicha.invalidarCacheCatalogo("rituais");

      const recurso = recursos.find((entrada) => entrada.tipo === grupo && entrada.caminho === caminho);
      if (recurso) recurso.item = atualizado;
      recursoDetalhes.item = atualizado;

      if (selecionados.has(caminho)) {
        const tipoChao = catalogoMestre.tiposChao[grupo];
        if (tipoChao && inventarioFicha.itemChaoValido(tipoChao, catalogoMestre.itemParaChao(grupo, atualizado))) selecionados.set(caminho, { tipo: tipoChao, item: catalogoMestre.itemParaChao(grupo, atualizado) });
        else selecionados.delete(caminho);
      }

      renderizarCatalogo();
      renderizarDetalhes();

      const tipoChao = catalogoMestre.tiposChao[grupo];
      if (tipoChao) {
        statusDetalhes.textContent = "Alterações salvas. Sincronizando itens no chão...";
        await chaoFicha.criar({ token: () => credencial }).sincronizarItemCatalogo(tipoChao, item, atualizado);
        await carregarDisputas();
      }

      statusDetalhes.textContent = "Alterações salvas no GitHub e sincronizadas com o chão.";
    } catch (erro) {
      statusDetalhes.textContent = recursoPublicado
        ? `O recurso foi salvo no GitHub, mas não foi possível atualizar o catálogo local: ${erro.message}`
        : `Não foi possível salvar: ${erro.message}${imagemPublicada ? " A imagem pode ter sido publicada separadamente." : ""}`;
    } finally {
      salvandoDetalhes = false;
      salvarDetalhes.disabled = false;
      removerDetalhes.disabled = false;
      fecharDetalhes.disabled = false;
      selecionarDetalhes.disabled = false;
      atualizarCatalogo.disabled = false;
      publicarChao.disabled = false;
      conteudoDetalhes.inert = false;
      tokenDetalhes.readOnly = false;
      if (dialogoDetalhes.open) salvarDetalhes.focus();
    }
  });

  removerDetalhes.addEventListener("click", async () => {
    if (salvandoDetalhes) return;
    salvandoDetalhes = true;
    salvarDetalhes.disabled = removerDetalhes.disabled = fecharDetalhes.disabled = selecionarDetalhes.disabled = true;
    atualizarCatalogo.disabled = publicarChao.disabled = true;
    conteudoDetalhes.inert = true;
    tokenDetalhes.readOnly = true;
    let removido = false;
    try {
      const { grupo, item, caminho } = recursoDetalhes;
      const credencial = tokenDetalhes.value.trim() || campoToken.value.trim() || localStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub para remover o recurso.");
      localStorage.setItem(chaveToken, credencial);
      tokenDetalhes.value = campoToken.value = "";
      statusDetalhes.textContent = "Verificando o recurso no GitHub...";
      const motor = sincronizacaoFichas.criar({ token: () => credencial, locks: navigator.locks });
      await motor.removerItemCatalogo(grupo, caminho, item, (arquivo) =>
        confirm(`Remover ${arquivo} do repositório público? Esta ação não remove imagens, itens no chão nem itens em fichas existentes.`));
      removido = true;
      recursos = recursos.filter((recurso) => recurso.tipo !== grupo || recurso.caminho !== caminho);
      selecionados.delete(caminho);
      renderizarCatalogo();
      await equipamentosFicha.invalidarCacheCatalogo(catalogoMestre.grupos.find(([nome]) => nome === grupo)[1]);
      if (grupo === "Habilidades") await equipamentosFicha.invalidarCacheCatalogo("rituais");
      statusCatalogo.textContent = "Recurso removido do GitHub.";
      dialogoDetalhes.close();
    } catch (erro) {
      statusDetalhes.textContent = removido
        ? `O recurso foi removido do GitHub, mas não foi possível limpar o catálogo local: ${erro.message}`
        : `Não foi possível remover: ${erro.message}`;
      if (removido) {
        salvarDetalhes.disabled = removerDetalhes.disabled = true;
      }
    } finally {
      salvandoDetalhes = false;
      if (!removido) salvarDetalhes.disabled = removerDetalhes.disabled = false;
      fecharDetalhes.disabled = false;
      selecionarDetalhes.disabled = removido;
      atualizarCatalogo.disabled = publicarChao.disabled = false;
      conteudoDetalhes.inert = false;
      tokenDetalhes.readOnly = false;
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
    categoria.textContent = grupo === "Itens" ? catalogoMestre.rotuloCategoriaItem(item.categoria)
      : catalogoMestre.grupos.find(([nome]) => nome === grupo)[2];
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
    if (atributos.length) {
      const detalhes = document.createElement("p");
      detalhes.className = "atributos-catalogo";
      detalhes.textContent = atributos.join(" · ");
      conteudo.append(detalhes);
    }
    if (catalogoMestre.tiposChao[grupo] && inventarioFicha.itemChaoValido(catalogoMestre.tiposChao[grupo], catalogoMestre.itemParaChao(grupo, item))) {
      const linhaChao = document.createElement("div");
      linhaChao.className = "linha-selecionar-chao";
      linhaChao.style.display = "flex";
      linhaChao.style.alignItems = "center";
      linhaChao.style.gap = "0.5rem";
      linhaChao.style.position = "relative"; // <-- Traz a linha para cima de qualquer camada decorativa do cartão
      linhaChao.style.zIndex = "2";          // <-- Garante que o input receba o clique normalmente

      const label = document.createElement("label");
      label.className = "selecionar-chao";
      label.style.flex = "1";
      const marcar = document.createElement("input");
      marcar.type = "checkbox";
      marcar.checked = selecionados.has(caminho);
      marcadores.set(caminho, marcar);
      label.append(marcar, document.createTextNode(" Deixar no chão"));

      const inputQtd = document.createElement("input");
      inputQtd.type = "number";
      inputQtd.min = "1";
      inputQtd.max = "999";
      inputQtd.step = "1";
      inputQtd.value = String(selecionados.get(caminho)?.quantidade || 1);
      inputQtd.title = item.empilhavel ? "Quantidade na pilha" : "Quantidade de unidades separadas";
      inputQtd.setAttribute("aria-label", `Quantidade de ${item.nome}`);
      inputQtd.style.width = "4.5rem";

      const obterQtd = () => Math.max(1, Math.floor(Number(inputQtd.value) || 1));

      inputQtd.addEventListener("input", () => {
        if (marcar.checked) {
          selecionar(grupo, item, caminho, true, obterQtd());
        }
      });

      marcar.addEventListener("change", () => {
        selecionar(grupo, item, caminho, marcar.checked, obterQtd());
      });

      linhaChao.append(label, inputQtd);
      conteudo.append(linhaChao);
    }
    cabecalho.append(conteudo);
    cartao.append(cabecalho);
    return cartao;
  }

  function renderizarCatalogo() {
    cartoesCatalogo.replaceChildren();
    marcadores.clear();
    for (const { grupo, titulo: nomeGrupo, itens } of catalogoMestre.agrupar(
      recursos, filtroCatalogo.value, buscaCatalogo.value, filtroCategoriaCatalogo.value
    )) {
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
        if (!secoesRecolhidas.has(grupo) && !gruposCarregados.has(grupo)) {
          lista.textContent = "Carregando categoria...";
          carregarGrupo(grupo);
        }
      });
      alternar.append(nome, indicador);
      tituloSecao.append(alternar);
      atualizarSecao();
      secao.append(tituloSecao, lista);
      if (carregamentos.has(grupo)) {
        const carregando = document.createElement("p");
        carregando.textContent = "Carregando categoria...";
        lista.append(carregando);
      } else if (falhasPorTipo.has(grupo)) {
        const erro = document.createElement("p");
        erro.className = "aviso-catalogo";
        erro.textContent = `Não foi possível carregar esta seção: ${falhasPorTipo.get(grupo)}`;
        lista.append(erro);
      } else if (!gruposCarregados.has(grupo)) {
        const vazio = document.createElement("p");
        vazio.textContent = "Abra a categoria para carregar os itens.";
        lista.append(vazio);
      } else if (!itens.length) {
        const vazio = document.createElement("p");
        vazio.className = "vazio-catalogo";
        vazio.textContent = filtroCategoriaCatalogo.value ? "Nenhum item nesta categoria."
          : buscaCatalogo.value.trim() ? "Nenhum recurso corresponde à busca." : "Nenhum recurso publicado nesta seção.";
        lista.append(vazio);
      }
      if (grupo === "Itens") {
        for (const categoria of catalogoMestre.agruparItensPorCategoria(itens)) {
          const subsecao = document.createElement("section");
          subsecao.className = "subsecao-itens-catalogo";
          const tituloCategoria = document.createElement("h4");
          tituloCategoria.id = `catalogo-itens-${categoria.categoria}`;
          tituloCategoria.textContent = categoria.titulo;
          subsecao.setAttribute("aria-labelledby", tituloCategoria.id);
          const listaCategoria = document.createElement("div");
          listaCategoria.className = "lista-itens-categoria";
          for (const { item, caminho } of categoria.itens) listaCategoria.append(criarCartao(grupo, item, caminho));
          subsecao.append(tituloCategoria, listaCategoria);
          lista.append(subsecao);
        }
      } else {
        for (const { item, caminho } of itens) lista.append(criarCartao(grupo, item, caminho));
      }
      cartoesCatalogo.append(secao);
    }
    quantidadeChao.textContent = `${selecionados.size} item(ns) selecionado(s) para o chão.`;
  }

  async function carregarGrupo(grupo, atualizar = false) {
    const existente = carregamentos.get(grupo);
    if (existente) {
      try { await existente; } catch (erro) {
        if (!atualizar) return;
      }
      if (!atualizar) return;
    }
    const tipoCatalogo = catalogoMestre.grupos.find(([nome]) => nome === grupo)[1];
    const validar = grupo === "Itens" ? inventarioFicha.itemCatalogoValido
      : ["Habilidades", "Mochilas", "Rigs"].includes(grupo) ? validoGenerico : undefined;
    const buscar = catalogoMestre.buscarCatalogo(fetch, campoToken.value.trim() || localStorage.getItem(chaveToken));
    const tarefa = (async () => {
      const itens = await equipamentosFicha.carregarCatalogo(tipoCatalogo, buscar, validar, { atualizar });
      const novos = itens.filter((item) => grupo !== "Rituais" || equipamentosFicha.origemCatalogo(item).startsWith("Rituais/"))
        .map((item) => ({ tipo: grupo, item, caminho: equipamentosFicha.origemCatalogo(item) }));
      if (atualizar) {
        const imagens = [...new Set(novos.map(({ item }) => item.imagem)
          .filter((imagem) => imagem && !imagem.startsWith("data:")))];
        for (let i = 0; i < imagens.length; i += 6) {
          await Promise.all(imagens.slice(i, i + 6).map(async (imagem) => {
            const url = new URL(imagem, location.href);
            if (url.origin !== location.origin) throw new Error(`A imagem ${imagem} não pertence ao catálogo local.`);
            const resposta = await fetch(url.href, { cache: "reload" });
            if (!resposta.ok) throw new Error(`Não foi possível salvar a imagem ${imagem} para uso offline (HTTP ${resposta.status}).`);
          }));
        }
      }
      recursos = [...recursos.filter((recurso) => recurso.tipo !== grupo), ...novos];
      gruposCarregados.add(grupo);
      falhasPorTipo.delete(grupo);
      const disponiveis = new Map(novos.map((recurso) => [recurso.caminho, recurso]));
      let descartados = 0;
      for (const [caminho, selecionado] of selecionados) {
        if (selecionado.tipo !== catalogoMestre.tiposChao[grupo]) continue;
        const recurso = disponiveis.get(caminho);
        if (recurso && inventarioFicha.itemChaoValido(selecionado.tipo, catalogoMestre.itemParaChao(grupo, recurso.item))) selecionados.set(caminho, { tipo: selecionado.tipo, item: catalogoMestre.itemParaChao(grupo, recurso.item) });
        else { selecionados.delete(caminho); descartados++; }
      }
      statusCatalogo.textContent = `${recursos.length} recurso(s) carregado(s).${descartados ? ` ${descartados} seleção(ões) removida(s) por não estarem no catálogo atualizado.` : ""}`;
    })();
    carregamentos.set(grupo, tarefa);
    try {
      await tarefa;
    } catch (erro) {
      if (atualizar) {
        try {
          const itens = await equipamentosFicha.carregarCatalogo(tipoCatalogo, buscar, validar);
          const locais = itens.filter((item) => grupo !== "Rituais" || equipamentosFicha.origemCatalogo(item).startsWith("Rituais/"))
            .map((item) => ({ tipo: grupo, item, caminho: equipamentosFicha.origemCatalogo(item) }));
          recursos = [...recursos.filter((recurso) => recurso.tipo !== grupo), ...locais];
          gruposCarregados.add(grupo);
          falhasPorTipo.set(grupo, `Atualização indisponível (${erro.message}); exibindo a cópia local.`);
          statusCatalogo.textContent = `${grupo} carregado da cópia local. Não foi possível atualizar: ${erro.message}`;
        } catch (erroLocal) {
          falhasPorTipo.set(grupo, `${erro.message} Cópia local indisponível: ${erroLocal.message}`);
          statusCatalogo.textContent = `Não foi possível carregar ${grupo}: ${erro.message}`;
        }
      } else {
        falhasPorTipo.set(grupo, erro.message);
        statusCatalogo.textContent = `Não foi possível carregar ${grupo}: ${erro.message}`;
      }
    } finally {
      carregamentos.delete(grupo);
      renderizarCatalogo();
    }
  }
  async function carregarCatalogo() {
    atualizarCatalogo.disabled = true;
    statusCatalogo.textContent = "Atualizando todas as categorias e salvando imagens para uso offline...";
    try {
      await Promise.all(catalogoMestre.grupos.map(([grupo]) => carregarGrupo(grupo, true)));
      const falhas = [...falhasPorTipo.keys()];
      statusCatalogo.textContent = falhas.length
        ? `Catálogo parcialmente atualizado: ${recursos.length} recurso(s) disponível(is). Falha em: ${falhas.join(", ")}.`
        : `Catálogo atualizado: ${recursos.length} recurso(s) e suas imagens salvos para uso offline.`;
    } finally {
      atualizarCatalogo.disabled = false;
    }
  }
  function filtrarCatalogo() {
    const busca = buscaCatalogo.value.trim();
    const grupo = filtroCatalogo.value;
    const categoriaAtiva = grupo === "Itens";
    rotuloFiltroCategoriaCatalogo.hidden = !categoriaAtiva;
    if (!categoriaAtiva) filtroCategoriaCatalogo.value = "";
    if (busca || grupo) {
      for (const [nome] of catalogoMestre.grupos) {
        if (grupo && grupo !== nome) continue;
        secoesRecolhidas.delete(nome);
        if (!gruposCarregados.has(nome) && !carregamentos.has(nome)) carregarGrupo(nome);
      }
    }
    renderizarCatalogo();
  }
  atualizarCatalogo.addEventListener("click", carregarCatalogo);
  filtroCatalogo.addEventListener("change", filtrarCatalogo);
  filtroCategoriaCatalogo.addEventListener("change", filtrarCatalogo);
  buscaCatalogo.addEventListener("input", filtrarCatalogo);
  statusCatalogo.textContent = "Abra uma categoria para carregar seus itens ou atualize o catálogo inteiro para uso offline.";
  renderizarCatalogo();

  publicarChao.addEventListener("click", async () => {
    publicarChao.disabled = true;
    atualizarCatalogo.disabled = true;
    cartoesCatalogo.inert = true;
    try {
      const itens = [...selecionados.values()];
      if (!itens.length) throw new Error("Selecione ao menos um item.");
      const credencial = campoToken.value.trim() || localStorage.getItem(chaveToken);
      if (!credencial) throw new Error("Informe um token do GitHub com permissão de escrita.");
      if (!confirm(`Publicar ${itens.length} item(ns) no chão do repositório público?`)) {
        statusChao.textContent = "Publicação cancelada.";
        return;
      }
      localStorage.setItem(chaveToken, credencial);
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
    const geracao = ++geracaoChao;
    atualizarDisputas.disabled = true;
    limparChao.disabled = true;
    listaDisputas.inert = true;
    statusDisputas.textContent = "Carregando itens do chão...";
    try {
      const motor = chaoFicha.criar({ token: () => campoToken.value.trim() || localStorage.getItem(chaveToken) });
      const { dados } = await motor.ler();
      if (geracao !== geracaoChao) return false;
      listaDisputas.replaceChildren();
      const disponiveis = dados.itens.filter((entrada) => !entrada.retirado);
      itensDisponiveis = disponiveis;
      const disputas = disponiveis.filter((entrada) => chaoFicha.marcacoes(entrada).length > 1);
      listaDisputas.className = "lista-catalogo";
      for (const entrada of disponiveis) {
        const bloco = document.createElement("section");
        bloco.className = "item-equipamento cartao-chao-mestre";
        bloco.addEventListener("click", (evento) => {
          if (!evento.target.closest("button")) abrirDetalhesChao(entrada);
        });
        const abrir = document.createElement("button");
        abrir.type = "button";
        abrir.className = "abrir-detalhes-chao";
        abrir.setAttribute("aria-label", `Ver detalhes de ${entrada.item.nome}`);
        abrir.addEventListener("click", () => abrirDetalhesChao(entrada));
        const figura = document.createElement("div");
        figura.className = "imagem-equipamento";
        if (entrada.item.imagem) {
          const imagem = document.createElement("img");
          imagem.src = entrada.item.imagem;
          imagem.alt = entrada.item.nome;
          imagem.addEventListener("error", () => { figura.textContent = "Imagem indisponível"; });
          figura.append(imagem);
        } else figura.textContent = "Sem imagem";
        const titulo = document.createElement("h4");
        titulo.textContent = `${entrada.item.nome}${entrada.quantidade > 1 ? ` ×${entrada.quantidade}` : ""}`;
        const pessoas = chaoFicha.marcacoes(entrada);
        const marcacoes = document.createElement("p");
        marcacoes.textContent = pessoas.length ? `Marcado por: ${pessoas.map((pessoa) => pessoa.nome).join(", ")}` : "Disponível";
        abrir.append(figura, titulo);
        bloco.append(abrir, marcacoes);
        const remover = document.createElement("button");
        remover.type = "button";
        remover.textContent = "Remover do chão";
        remover.addEventListener("click", () => removerDoChao([entrada]));
        bloco.append(remover);
        if (pessoas.length < 2) {
          listaDisputas.append(bloco);
          continue;
        }
        const aviso = document.createElement("p");
        aviso.textContent = entrada.reservado ? `Escolhido: ${entrada.reservado.nome}` : "Disputado: escolha quem recebe.";
        bloco.append(aviso);
        for (const pessoa of chaoFicha.marcacoes(entrada)) {
          const botao = document.createElement("button");
          botao.type = "button";
          botao.textContent = entrada.reservado?.id === pessoa.id ? `${pessoa.nome} — escolhido` : `Escolher ${pessoa.nome}`;
          botao.disabled = entrada.reservado?.id === pessoa.id;
          botao.addEventListener("click", async () => {
            listaDisputas.inert = true;
            atualizarDisputas.disabled = limparChao.disabled = true;
            try {
              const credencial = campoToken.value.trim() || localStorage.getItem(chaveToken);
              if (!credencial) throw new Error("Informe um token do GitHub para decidir a disputa.");
              if (!confirm(`Escolher ${pessoa.nome} para receber ${entrada.item.nome}?`)) return;
              localStorage.setItem(chaveToken, credencial);
              campoToken.value = "";
              await motor.decidir(entrada.id, pessoa.id);
              if (await carregarDisputas()) statusDisputas.textContent = `Escolha publicada para ${pessoa.nome}.`;
            } catch (erro) {
              if (geracao !== geracaoChao) return false;
              statusDisputas.textContent = `Não foi possível decidir a disputa: ${erro.message}`;
            } finally {
              listaDisputas.inert = false;
              atualizarDisputas.disabled = false;
              limparChao.disabled = !itensDisponiveis.length;
            }
          });
          bloco.append(botao);
        }
        listaDisputas.append(bloco);
      }
      statusDisputas.textContent = `${disponiveis.length} item(ns) no chão · ${disputas.length} disputa(s).`;
      return true;
    } catch (erro) {
      itensDisponiveis = [];
      statusDisputas.textContent = `Não foi possível carregar as disputas: ${erro.message}`;
      return false;
    } finally {
      if (geracao === geracaoChao) {
        atualizarDisputas.disabled = false;
        limparChao.disabled = !itensDisponiveis.length;
        listaDisputas.inert = false;
      }
    }
  }
  async function removerDoChao(entradas) {
    const credencial = campoToken.value.trim() || localStorage.getItem(chaveToken);
    if (!credencial) {
      statusDisputas.textContent = "Informe um token do GitHub para remover itens do chão.";
      return;
    }
    const descricao = entradas.length === 1 ? `"${entradas[0].item.nome}"` : `${entradas.length} itens disponíveis`;
    if (!confirm(`Remover ${descricao} do chão? As marcações desses itens também serão removidas.`)) return;
    listaDisputas.inert = true;
    atualizarDisputas.disabled = limparChao.disabled = true;
    try {
      localStorage.setItem(chaveToken, credencial);
      campoToken.value = "";
      const resultado = await chaoFicha.criar({ token: () => credencial }).removerDisponiveis(entradas.map((entrada) => entrada.id));
      const recolhidos = resultado.itens.filter((entrada) => entrada.retirado && entradas.some((item) => item.id === entrada.id)).length;
      if (await carregarDisputas()) {
        statusDisputas.textContent = recolhidos
          ? `Itens disponíveis removidos. ${recolhidos} item(ns) já recolhido(s) foram preservados para recuperação.`
          : "Itens removidos do chão.";
      }
    } catch (erro) {
      statusDisputas.textContent = `Não foi possível remover itens do chão: ${erro.message}`;
    } finally {
      listaDisputas.inert = false;
      atualizarDisputas.disabled = false;
      limparChao.disabled = !itensDisponiveis.length;
    }
  }
  limparChao.addEventListener("click", () => removerDoChao(itensDisponiveis.slice()));
  atualizarDisputas.addEventListener("click", carregarDisputas);
  conectarToken.addEventListener("click", async () => {
    const credencial = campoToken.value.trim();
    if (!credencial) {
      statusToken.textContent = "Informe um token do GitHub para usar nas consultas.";
      return;
    }
    try {
      localStorage.setItem(chaveToken, credencial);
    } catch (erro) {
      statusToken.textContent = `Não foi possível guardar o token nesta sessão: ${erro.message}`;
      return;
    }
    campoToken.value = "";
    statusToken.textContent = "Token guardado nesta sessão. Atualizando consultas; confira os resultados abaixo.";
    window.dispatchEvent(new Event("fichas-token-atualizado"));
    await Promise.all([carregarCatalogo(), carregarDisputas()]);
  });
  carregarDisputas();
}
