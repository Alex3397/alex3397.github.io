const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const catalogo = require("./catalogo-mestre.js");
const equipamentos = require("./equipamentos-ficha.js");
const inventario = require("./inventario-ficha.js");

test("catálogo edita configuração de invocação com opções predefinidas do bestiário", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "catalogo-mestre.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://site.test/rpg/catalogo-mestre.html" });
  const { window } = dom;
  const item = { ...require("../rpg/equipamentos/Habilidades/imagem_de_ifrit.json"), invocacao: {
    modelo: "bestiario", criaturaId: "susurros", quantidade: 2, porResultado: 5, alcance: 1,
    percentualVida: 100, atributo: "mente", pericia: "bruxaria", aoMorrerInvocador: "desaparece", gatilho: "primeiroDano"
  } };
  const comum = { ...structuredClone(catalogo.modelos.Habilidades), nome: "Habilidade comum" };
  comum.efeitos.natureza = "calor";
  let publicado;
  window.structuredClone = structuredClone;
  window.progressaoClasses = require("./progressao-classes.js");
  window.equipamentosFicha = { ...equipamentos, carregarCatalogo: async () => [item, comum],
    origemCatalogo: (recurso) => recurso === item ? "Habilidades/imagem_de_ifrit.json" : "Habilidades/comum.json", invalidarCacheCatalogo: async () => {} };
  window.inventarioFicha = inventario;
  window.sincronizacaoFichas = { semPreco: structuredClone, criar: () => ({
    atualizarItemCatalogo: async (grupo, caminho, anterior, atualizado) => { publicado = atualizado; }
  }) };
  window.simbolosPopups = { sortear() {} };
  window.fetch = async () => ({ ok: true, json: async () => [{ id: "susurros", nome: "Susurros" }] });
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.eval(fs.readFileSync(path.join(__dirname, "catalogo-mestre.js"), "utf8"));
  const filtro = window.document.getElementById("filtro-catalogo");
  filtro.value = "Habilidades";
  filtro.dispatchEvent(new window.Event("change"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  window.document.querySelector(".abrir-detalhes-catalogo").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  for (const nome of ["modelo", "criaturaId", "atributo", "pericia"]) {
    assert.equal(window.document.querySelector(`[name="invocacao.${nome}"]`).tagName, "SELECT", nome);
  }
  assert.equal(window.document.querySelector('[name="invocacao.criaturaId"]').value, "susurros");
  assert.equal(window.document.querySelector('[name="invocacao.criaturaId"] option:checked').textContent, "Susurros");
  assert.equal(window.document.querySelector('[name="custo"]').readOnly, true);
  window.document.querySelector('[name="invocacao.manutencaoPericia1"]').value = "bruxaria";
  window.document.querySelector('[name="invocacao.manutencaoDificuldade1"]').value = "25";
  window.document.querySelector('[name="invocacao.limiteUsos"]').value = "3";
  for (const nome of ["gatilho", "equipamentosClone", "habilidadesClone", "limite", "quantidade", "vinculoRitual", "materialInvocacao", "aoFalharManutencao", "manutencaoDificuldade2"]) {
    assert.equal(window.document.querySelector(`[name="invocacao.${nome}"]`), null, nome);
  }
  window.document.getElementById("token-detalhes").value = "token-de-teste";
  window.document.getElementById("form-detalhes-catalogo").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(publicado.invocacao.limite, undefined);
  assert.equal(publicado.invocacao.criaturaId, "susurros");
  assert.equal(publicado.invocacao.manutencaoPericia1, "bruxaria");
  assert.equal(publicado.invocacao.manutencaoDificuldade1, 25);
  assert.equal(publicado.invocacao.limiteUsos, 3);
  assert.equal(publicado.invocacao.aoFalharManutencao, undefined);
  assert.equal(publicado.invocacao.materialInvocacao, undefined);
  assert.equal(publicado.invocacao.gatilho, "primeiroDano");
  assert.equal(publicado.invocacao.vinculoRitual, undefined);
  assert.equal(publicado.custo, window.progressaoClasses.calcularCustoPD(publicado));
  assert.equal(Object.hasOwn(publicado.invocacao, "vidaFixa"), false);
  [...window.document.querySelectorAll(".abrir-detalhes-catalogo")].find((botao) => botao.textContent === "Habilidade comum").click();
  window.document.getElementById("token-detalhes").value = "token-de-teste";
  window.document.getElementById("form-detalhes-catalogo").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(Object.hasOwn(publicado, "invocacao"), false);
  assert.equal(publicado.efeitos.natureza, "calor");
  window.document.querySelector('[name="invocacao.modelo"]').value = "clone";
  window.document.getElementById("token-detalhes").value = "token-de-teste";
  window.document.getElementById("form-detalhes-catalogo").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(publicado.invocacao, { modelo: "clone" });
  window.document.querySelector('[name="invocacao.modelo"]').value = "";
  window.document.getElementById("token-detalhes").value = "token-de-teste";
  window.document.getElementById("form-detalhes-catalogo").dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(Object.hasOwn(publicado, "invocacao"), false);
  dom.window.close();
});

test("consultas autenticam apenas a API do catálogo, sem enviar token a outros destinos", async () => {
  const requisicoes = [];
  const buscar = async (url, opcoes) => { requisicoes.push({ url, opcoes }); };
  const autenticado = catalogo.buscarCatalogo(buscar, "token-de-teste");
  await autenticado("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos", { headers: { Accept: "application/json" } });
  await autenticado("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos/Armas", {});
  await autenticado("https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos/arma.json", {});
  await autenticado("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos-malicioso", {});
  await autenticado("https://api.github.com.exemplo.invalid/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos", {});
  await catalogo.buscarCatalogo(buscar, null)("https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos", {});
  for (const requisicao of requisicoes.slice(0, 2)) {
    assert.equal(requisicao.opcoes.headers.Authorization, "Bearer token-de-teste");
    assert.equal(requisicao.opcoes.redirect, "error");
  }
  assert.equal(requisicoes[0].opcoes.headers.Accept, "application/json");
  for (const requisicao of requisicoes.slice(2)) assert.equal(requisicao.opcoes.headers?.Authorization, undefined);
});

test("modelos com nome aceitam os formatos e dimensões esperados", () => {
  for (const [tipo, modelo] of Object.entries(catalogo.modelos)) {
    const item = { ...structuredClone(modelo), nome: "Exemplo" };
    assert.doesNotThrow(() => catalogo.validar(tipo, item, equipamentos), tipo);
  }
});

test("catálogo rejeita invocação ligada a ritual que permanece após a morte do invocador", () => {
  const item = { ...structuredClone(catalogo.modelos.Habilidades), nome: "Ritual",
    invocacao: { modelo: "bestiario", vinculoRitual: "proprio", aoMorrerInvocador: "permanece" } };
  assert.throws(() => catalogo.validar("Habilidades", item, equipamentos), /desaparecem quando o invocador morre/);
});

test("catálogo preserva passivas legadas e o risco configurado das habilidades", () => {
  const antiga = catalogo.comPadroes("Habilidades", { nome: "Passiva", custo: 0 });
  assert.equal(antiga.tipoCusto, "passivo");
  const ativa = catalogo.normalizar("Habilidades", { nome: "Ativa", custo: 0, tipoCusto: "ativo", riscoCusto: "alto" });
  assert.equal(ativa.tipoCusto, "ativo");
  assert.equal(ativa.riscoCusto, "alto");
});

test("preserva textos legados de efeito junto à descrição existente", () => {
  const habilidade = catalogo.comPadroes("Habilidades", {
    nome: "Legada", descricao: "Descrição original", efeito: "Efeito anterior", efeitoTexto: "Detalhe anterior"
  });
  assert.equal(habilidade.descricao, "Descrição original\n\nEfeito anterior\n\nDetalhe anterior");
  assert.equal(habilidade.efeitoTexto, undefined);
  const repetida = catalogo.comPadroes("Habilidades", habilidade);
  assert.equal(repetida.descricao, habilidade.descricao);
});

test("remove metadados de sugestão de armas e conteúdo pessoal de mochilas", () => {
  const arma = catalogo.normalizar("Armas", { ...catalogo.modelos.Armas, nome: "Espada", propriedadesPossiveis: ["Duas mãos"] });
  const mochila = catalogo.comPadroes("Mochilas", { ...catalogo.modelos.Mochilas, nome: "Mochila", itens: [{ nome: "Atadura" }] });
  assert.equal(Object.hasOwn(arma, "propriedadesPossiveis"), false);
  assert.equal(Object.hasOwn(mochila, "itens"), false);
});

test("normaliza campos legados aninhados sem expor textos arbitrários", () => {
  const habilidade = catalogo.normalizar("Habilidades", {
    ...catalogo.modelos.Habilidades, nome: "Primeiros Socorros", tipoDados: "d0",
    resistencia: { teste: "Não existe", dificuldade: 0 }, bonusAtributo: { nome: "Mente", bonus: 1 }
  });
  assert.equal(habilidade.tipoDados, "");
  assert.equal(Object.hasOwn(habilidade.resistencia, "teste"), false);
  assert.equal(habilidade.bonusAtributo.nome, "mente");
});

test("normalização preserva invocação parcial e rejeita opções inválidas", () => {
  const invocacao = { modelo: "clone", quantidade: 1, porResultado: 0, alcance: 2, percentualVida: 50 };
  const item = catalogo.normalizar("Habilidades", { ...catalogo.modelos.Habilidades, nome: "Imagem", invocacao });
  assert.deepEqual(item.invocacao, invocacao);
  assert.doesNotThrow(() => catalogo.validar("Habilidades", item, equipamentos));
  assert.throws(() => catalogo.validar("Habilidades", { ...item, invocacao: { ...invocacao, modelo: "texto livre" } }, equipamentos), /invocação/);
  assert.throws(() => catalogo.validar("Habilidades", { ...item, invocacao: { ...invocacao, limite: -1 } }, equipamentos), /invocação/);
  assert.throws(() => catalogo.validar("Habilidades", { ...item, invocacao: { ...invocacao, manutencaoDificuldade1: 101 } }, equipamentos), /invocação/);
  assert.throws(() => catalogo.validar("Habilidades", { ...item, invocacao: { ...invocacao, aoFalharManutencao: "texto livre" } }, equipamentos), /invocação/);
});

test("rejeita dimensões, armas e rigs inválidos", () => {
  assert.throws(() => catalogo.validar("Itens", { ...catalogo.modelos.Itens, nome: "Atadura", largura: 0 }, equipamentos), /dimensões/);
  assert.throws(() => catalogo.validar("Armas", { ...catalogo.modelos.Armas, nome: "Espada", dano: { dados: "abc" } }, equipamentos), /dados/);
  assert.throws(() => catalogo.validar("Rigs", { ...catalogo.modelos.Rigs, nome: "Rig", armaduraEmbutida: "sim" }, equipamentos), /armadura/);
  assert.throws(() => catalogo.validar("Rigs", { ...catalogo.modelos.Rigs, nome: "Rig", penalidades: [4] }, equipamentos), /armadura/);
  assert.throws(() => catalogo.validar("Mochilas", { ...catalogo.modelos.Mochilas, nome: "Bolsa", largura: 0 }, equipamentos), /dimensões externas/);
});

test("separa os recursos por tipo e combina filtro com busca sem misturar seções", () => {
  const recursos = [
    { tipo: "Itens", item: { nome: "Espada de treino" }, caminho: "Itens/espada.json" },
    { tipo: "Armas", item: { nome: "Espada" }, caminho: "Armas/espada.json" },
    { tipo: "Habilidades", item: { nome: "Golpe" }, caminho: "Habilidades/golpe.json" }
  ];
  const grupos = catalogo.agrupar(recursos, "", "");
  assert.deepEqual(grupos.map(({ grupo }) => grupo), ["Habilidades", "Armas", "Rituais", "Armaduras", "Mochilas", "Rigs", "Itens"]);
  assert.deepEqual(grupos.find(({ grupo }) => grupo === "Armas").itens, [recursos[1]]);
  assert.deepEqual(grupos.find(({ grupo }) => grupo === "Itens").itens, [recursos[0]]);
  assert.deepEqual(catalogo.agrupar(recursos, "Itens", " ESPADA ").map(({ itens }) => itens), [[recursos[0]]]);
  assert.deepEqual(catalogo.agrupar(recursos, "Armas", "golpe")[0].itens, []);
});

test("separa itens por categoria e filtra sem alterar as seções por tipo", () => {
  const recursos = [
    { tipo: "Itens", item: { nome: "Ataduras", categoria: "cura" } },
    { tipo: "Itens", item: { nome: "Corda", categoria: "ferramenta" } },
    { tipo: "Itens", item: { nome: "Kit", categoria: "cura" } },
    { tipo: "Itens", item: { nome: "Antigo", categoria: "legado" } }
  ];
  assert.deepEqual(catalogo.agruparItensPorCategoria(recursos).map(({ titulo, itens }) => [titulo, itens.length]),
    [["Cura", 2], ["Ferramentas", 1], ["Outros", 1]]);
  assert.deepEqual(catalogo.agrupar(recursos, "Itens", "", "ferramenta")[0].itens, [recursos[1]]);
  assert.equal(catalogo.rotuloCategoriaItem("municao"), "Munições");
});

test("detalhes apresentam atributos específicos de armas, rituais e contêineres", () => {
  const arma = catalogo.detalhes("Armas", { nome: "Espada", descricao: "Rápida", dano: { dados: "1d6", tipo: "corte", bonus: 2 },
    pericia: "Luta", peso: 1, largura: 1, altura: 3 }, equipamentos);
  assert.ok(arma.some(([nome, valor]) => nome === "Dados de dano" && valor === "1d6"));
  assert.ok(arma.some(([nome, valor]) => nome === "Tipo de dano" && valor === "corte"));
  const ritual = catalogo.detalhes("Rituais", { nome: "Cura", isCura: true, isDano: false,
    quantidadeDadosCura: 2, tipoDados: "d8", bonusCura: 3 }, equipamentos);
  assert.ok(ritual.some(([nome, valor]) => nome === "Dados de cura" && valor === "2d8"));
  const colete = catalogo.detalhes("Rigs", { nome: "Colete", armaduraEmbutida: true, reducaoDano: 6, colunas: 2, linhas: 3, penalidades: ["Tarkov (informativo): giro -2%"] }, equipamentos);
  assert.ok(colete.some(([nome, valor]) => nome === "Armadura embutida" && valor === "Sim"));
  assert.ok(colete.some(([nome, valor]) => nome === "Capacidade" && valor === "2 × 3 células"));
  assert.ok(colete.some(([nome, valor]) => nome === "Penalidades" && valor.includes("giro -2%")));
});

test("catálogo de itens contém os recursos solicitados em formatos publicáveis e sem colisões", () => {
  const pasta = path.join(__dirname, "..", "rpg", "equipamentos", "Itens");
  const arquivos = fs.readdirSync(pasta).filter((arquivo) => arquivo.endsWith(".json"));
  const itens = arquivos.map((arquivo) => {
    const item = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
    catalogo.validar("Itens", item, equipamentos);
    const nome = item.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    assert.equal(arquivo, `${nome}.json`);
    return item;
  });

  const nomes = itens.map((item) => item.nome);
  assert.equal(new Set(nomes).size, nomes.length);
  for (const nome of ["Ataduras", "Caixa de Primeiros Socorros", "Kit Médico Avançado",
    "Analgésicos / Estimulante", "Calmante / Sedativo Leve", "Ração de Emergência e Cantil",
    "Munições (Caixa/Cartucho)", "Granada de Fumaça/Clarão", "Granada de Fragmentação / Incendiária",
    "Pedra de Amolar / Kit de Manutenção", "Placa de Reforço Balístico / Couro", "Componentes de Ritual",
    "Pergaminho / Grimório Selado", "Amuleto / Relíquia Protetora", "Giz Ritualístico / Sal Grosso",
    "Diário de Campo / Lupa de Investigação", "Molho de Chaves / Gazua", "Lanterna Tática / Lampião",
    "Corda com Gancho (15m)", "Pé de Cabra / Alicate de Corte", "Rádio Comunicador / Sinalizador",
    "Binóculo / Luneta"]) assert.ok(nomes.includes(nome), nome);
});

test("imagens do catálogo de itens existem e todas as imagens de catálogo têm um item associado", () => {
  const rpg = path.join(__dirname, "..", "rpg");
  const pastaItens = path.join(rpg, "equipamentos", "Itens");
  const referenciadas = new Set();
  for (const arquivo of fs.readdirSync(pastaItens).filter((nome) => nome.endsWith(".json"))) {
    const item = JSON.parse(fs.readFileSync(path.join(pastaItens, arquivo), "utf8"));
    if (!item.imagem || !item.imagem.startsWith("imagens/itens/catalogo/")) continue;
    assert.ok(fs.existsSync(path.join(rpg, ...item.imagem.split("/"))), item.imagem);
    referenciadas.add(item.imagem);
  }
  const imagens = fs.readdirSync(path.join(rpg, "imagens", "itens", "catalogo"))
    .filter((nome) => /^recurso-.*\.jpg$/i.test(nome))
    .map((nome) => `imagens/itens/catalogo/${nome}`);
  assert.deepEqual([...referenciadas].sort(), imagens.sort());
});

test("habilidades e rituais em formato atual passam pela validação estrita do catálogo", () => {
  const raiz = path.join(__dirname, "..", "rpg", "equipamentos");
  for (const pasta of ["Rituais", "Habilidades"]) {
    const diretorio = path.join(raiz, pasta);
    for (const arquivo of fs.readdirSync(diretorio).filter((nome) => nome.endsWith(".json"))) {
      const item = JSON.parse(fs.readFileSync(path.join(diretorio, arquivo), "utf8"));
      if (!equipamentos.novoFormato("rituais", item)) continue;
      assert.equal(equipamentos.valido({ ...equipamentos.vazio(), rituais: [item] }), true, `${pasta}/${arquivo}`);
    }
  }
});

test("cada imagem de armadura, mochila e colete tem um modelo publicável e selecionável", () => {
  const rpg = path.join(__dirname, "..", "rpg");
  const grupos = [
    { tipo: "Armaduras", imagens: [["armadura", "capacetes"], ["armadura", "pernas"]] },
    { tipo: "Mochilas", imagens: [["mochilas", "costas"]], container: "mochila" },
    { tipo: "Rigs", imagens: [["mochilas", "rigs"]], container: "rig" }
  ];
  for (const grupo of grupos) {
    const esperadas = grupo.imagens.flatMap((partes) => {
      const diretorio = path.join(rpg, "imagens", ...partes);
      return fs.readdirSync(diretorio).filter((nome) => nome.endsWith(".png"))
        .map((nome) => ["imagens", ...partes, nome].join("/"));
    });
    const pasta = path.join(rpg, "equipamentos", grupo.tipo);
    const subpastas = grupo.tipo === "Armaduras" ? ["Capacetes", "Pernas", "Coletes"] : [""];
    const itens = subpastas.flatMap((subpasta) => fs.readdirSync(path.join(pasta, subpasta))
      .filter((nome) => nome.endsWith(".json"))
      .map((arquivo) => ({ arquivo, item: JSON.parse(fs.readFileSync(path.join(pasta, subpasta, arquivo), "utf8")) })));
    for (const imagem of esperadas) {
      const modelos = itens.filter(({ item }) => item.imagem === imagem);
      assert.equal(modelos.length, 1, imagem);
      const { item, arquivo } = modelos[0];
      const nome = item.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
      assert.equal(arquivo, `${nome}.json`);
      if (grupo.tipo === "Rigs" || imagem.includes("/capacetes/")) {
        assert.match(item.descricao, /Classe/);
        assert.equal(item.reducaoDano % 5, 0);
      } else {
        assert.match(item.descricao, /provisórios/);
      }
      assert.doesNotMatch(item.nome, /\?/);
      catalogo.validar(grupo.tipo, item, equipamentos);
      if (grupo.container) inventario.trocarModelo(null, item, grupo.container);
    }
  }
});

test("ritual vai ao chão como pergaminho válido", () => {
  const inventario = require("./inventario-ficha.js");
  const ritual = { nome: "Mãos Sepulcrais", custo: 3, descricao: "x", isDano: true, isCura: false, quantidadeDadosDano: 3, quantidadeDadosCura: 0, tipoDados: "d12", tipoDadosCura: "", bonusArmadura: 0, bonusDano: 0, bonusCura: 0, efeito: "", duracao: "", persistente: false };
  const item = catalogo.itemParaChao("Rituais", ritual);
  assert.equal(catalogo.tiposChao.Rituais, "pergaminho");
  assert.equal(item.nome, "Pergaminho: Mãos Sepulcrais");
  assert.equal(inventario.itemChaoValido("pergaminho", item), true);
  assert.equal(catalogo.itemParaChao("Itens", { nome: "a" }).nome, "a");
});

test("efeito de item: valida dados, área, duração, condições e testes; todo item guarda o bloco", () => {
  const modelo = catalogo.modelos.Itens.efeito;
  const item = (efeito) => ({ ...structuredClone(catalogo.modelos.Itens), nome: "Atadura", efeito: { ...structuredClone(modelo), ...efeito } });
  const completo = { danoVida: "3d8", danoSanidade: "1d6", cura: "2d6", curaSanidade: "1d4", area: 3, duracao: 3, condicao: "regeneracao de determinacao", remove: ["sangrando"],
    negar: { atributo: "fisico", pericia: "acrobacia", dificuldade: 24 }, resistir: { atributo: "fisico", pericia: "vigor", dificuldade: 16 } };
  assert.doesNotThrow(() => catalogo.validar("Itens", item(completo), equipamentos));
  for (const ruim of [{ cura: "muito" }, { danoVida: "3d7" }, { duracao: 101 }, { area: 0 }, { negar: { atributo: "x", pericia: "", dificuldade: 1 } }, { resistir: { atributo: "", pericia: "", dificuldade: -1 } }]) {
    assert.throws(() => catalogo.validar("Itens", item(ruim), equipamentos), /efeito do item/);
  }
  assert.equal(catalogo.normalizar("Itens", item({})).efeito.area, 1);
  assert.deepEqual(catalogo.comPadroes("Itens", { nome: "x", efeito: { cura: "1d4", resistir: { dificuldade: 9 } } }).efeito,
    { ...modelo, cura: "1d4", resistir: { atributo: "", pericia: "", dificuldade: 9 } });
});
