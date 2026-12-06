const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const equipamentos = require("./equipamentos-ficha.js");
const progressao = require("./progressao-ficha.js");

test("remove equipamento pelo cartão, preservando a defesa e os rituais sorteados", () => {
  class Elemento {
    constructor(tipo = "") {
      this.tagName = tipo.toUpperCase();
      this.children = [];
      this.dataset = {};
      this.listeners = {};
      this.attributes = {};
      this.style = { setProperty(nome, valor) { this[nome] = valor; } };
      this.value = "";
    }
    get value() { return this.valor; }
    set value(valor) { this.valor = String(valor); }
    append(...filhos) { this.children.push(...filhos); }
    add(filho) { this.append(filho); }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute(nome, valor) { this.attributes[nome] = valor; }
    removeAttribute(nome) { delete this.attributes[nome]; }
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    querySelectorAll() { return []; }
    descendentes() { return this.children.flatMap((filho) => [filho, ...filho.descendentes()]); }
  }
  const grupos = new Elemento();
  const seletor = new Elemento("select");
  const status = new Elemento();
  const raiz = new Elemento();
  raiz.querySelector = (nome) => ({
    ".grupos-equipamentos": grupos, ".armadura-equipada": seletor, ".status-equipamentos": status
  })[nome];
  const defesa = new Elemento("input");
  defesa.value = "9";
  let confirmar = false;
  let alteracoes = 0;
  let sorteios = 0;
  const contexto = vm.createContext({
    document: { createElement: (tipo) => new Elemento(tipo), createTextNode: () => new Elemento() },
    Option: class extends Elemento { constructor(texto, valor) { super("option"); this.textContent = texto; this.value = valor; } },
    simbolosPopups: { sortearRituais: () => [sorteios++ % 33, 1, 2] },
    confirm: () => confirmar,
    structuredClone
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "equipamentos-ficha.js"), "utf8"), contexto);
  const ui = contexto.criarInterfaceEquipamentos({ raiz, defesa, aoAlterar: () => alteracoes++, aoAtualizarDefesa() {} });
  ui.carregar({ armas: [], rituais: [], armaduras: [
    { nome: "Cota", reducaoDano: 3 }, { nome: "Manto", reducaoDano: 5 }
  ], armaduraEquipada: 1, defesaSemArmadura: "9" });
  const botoes = () => grupos.descendentes().filter((elemento) => elemento.className === "remover-equipamento");
  const cartoes = () => grupos.descendentes().filter((elemento) => elemento.className === "item-equipamento");
  const ritual = cartoes()[1].style["--ritual-equipamento-1"];
  botoes()[0].listeners.click();
  assert.equal(ui.coletar().armaduras.length, 2);
  assert.equal(alteracoes, 0);
  confirmar = true;
  botoes()[0].listeners.click();
  assert.equal(ui.coletar().armaduraEquipada, 0);
  assert.equal(defesa.value, "5");
  assert.equal(cartoes()[0].style["--ritual-equipamento-1"], ritual);
  botoes()[0].listeners.click();
  assert.equal(ui.coletar().armaduraEquipada, null);
  assert.equal(ui.coletar().armaduras.length, 0);
  assert.equal(defesa.value, "9");
  assert.equal(alteracoes, 2);
});

test("aceita fichas anteriores e valida equipamentos e seleção", () => {
  assert.equal(equipamentos.valido(undefined), true);
  const dados = equipamentos.vazio();
  dados.armas.push({ nome: "Espada", bonus: "4" });
  dados.rituais.push({
    nome: "Ritual", bonus: "2", descricao: "Descrição", resistencia: "Teste",
    efeito: "Efeito", dano: "Dano", cura: "Cura", rodadas: "3"
  });
  dados.armaduras.push({ nome: "Armadura", bonus: "12" });
  dados.armaduraEquipada = 0;
  dados.defesaSemArmadura = "8";
  assert.equal(equipamentos.valido(dados), true);
  assert.equal(equipamentos.valido({ ...dados, armaduraEquipada: 1 }), false);
  assert.equal(equipamentos.valido({ ...dados, armaduras: [{ nome: "Cota", bonus: "" }] }), false);
  assert.equal(equipamentos.valido({ ...dados, armas: [{ nome: "Espada", bonus: "-1" }] }), false);
  assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "2" }] }), true);
});

test("a armadura equipada do NPC aponta para um item existente", () => {
  const ficha = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "npcs", "ficha-lev-davidovich-bronstein.json"), "utf8"));
  assert.equal(equipamentos.valido(ficha.equipamentos), true);
});

test("preserva imagens de equipamentos e rejeita dados de imagem inseguros", () => {
  const imagem = "data:image/png;base64,AAAA";
  for (const tipo of ["armas", "rituais", "armaduras"]) {
    const item = { nome: "Item", bonus: "1", imagem };
    const dados = { ...equipamentos.vazio(), [tipo]: [item] };
    assert.equal(equipamentos.valido(dados), true);
    assert.deepEqual(equipamentos.unificarDados(item), item);
    for (const invalida of [null, 42, "https://example.com/imagem.png", "data:image/svg+xml;base64,AAAA", "data:text/html;base64,AAAA"]) {
      assert.equal(equipamentos.valido({ ...dados, [tipo]: [{ ...item, imagem: invalida }] }), false);
    }
  }
});

test("apresenta efeitos e bônus do equipamento sem exibir JSON ou imagem", () => {
  const detalhes = equipamentos.detalhesInformativos({
    descricao: "Uma magia", resistencia: { teste: "Vigor", dificuldade: 12 },
    efeito: "Atordoa", bonusPericia: { nome: "Luta", bonus: 2 },
    propriedades: ["Vampírica", "Leve"], porcentagemRouboVida: 25,
    dano: { dados: "1d6", tipo: "cortante", bonus: 1 }, imagem: "data:image/png;base64,AAAA"
  });
  assert.deepEqual(detalhes, [
    ["Descrição", "Uma magia"], ["Tipo de dano", "cortante"], ["Propriedades", "Vampírica, Leve"],
    ["Roubo de vida", "25%"], ["Resistência", "Vigor · dificuldade 12"], ["Efeito", "Atordoa"],
    ["Bônus de perícia", "Luta +2"]
  ]);
  assert.deepEqual(equipamentos.detalhesInformativos({ resistencia: "Teste de Vigor", rodadas: "3" }),
    [["Resistência", "Teste de Vigor"], ["Rodadas", "3"]]);
});

test("resume valores de armas, rituais e armaduras sem confundir bônus legados", () => {
  const resumo = (tipo, item) => Object.fromEntries(equipamentos.resumoEquipamento(tipo, item));
  assert.deepEqual(resumo("armas", { pericia: "Luta", dano: { dados: "2d6", bonus: 3 } }),
    { "Perícia": "Luta", "Dados de dano": "2d6", "Bônus de dano": "3" });
  assert.deepEqual(resumo("armaduras", { reducaoDano: 2, penalidades: ["Furtividade", "Esquiva"] }),
    { "Redução de dano": "2", Penalidades: "Furtividade, Esquiva" });
  assert.deepEqual(resumo("rituais", { custo: 2, isDano: true, isCura: true, quantidadeDadosDano: 3,
    quantidadeDadosCura: 2, tipoDados: "d8", bonusDano: 5, bonusCura: 4, resistencia: { teste: "Vigor", dificuldade: 12 } }),
  { Custo: "2", "Dados de dano": "3d8", "Bônus de dano": "5", "Dados de cura": "2d8",
    "Bônus de cura": "4", "Teste de resistência": "Vigor", Dificuldade: "12" });
  const legado = resumo("rituais", { bonus: "3", tipoEfeito: "cura", dano: "2d6", resistencia: "Vigor" });
  assert.equal(legado["Dados de dano"], "—");
  assert.equal(legado["Dados de cura"], "2d6");
  assert.equal(legado["Bônus de cura"], "—");
  assert.equal(legado["Teste de resistência"], "Vigor");
  assert.equal(resumo("rituais", { isDano: true, quantidadeDadosDano: 2 })["Dados de dano"], "2 (tipo não informado)");
});

test("aceita os detalhes comuns e rejeita valores inválidos em qualquer equipamento", () => {
  const dados = equipamentos.vazio();
  const item = {
    nome: "Item", bonus: "2", efeito: "Atordoamento", dano: "2d6",
    cura: "1d4", rodadas: "3", resistencia: "Vigor"
  };
  for (const tipo of ["armas", "rituais", "armaduras"]) {
    assert.equal(equipamentos.valido({ ...dados, [tipo]: [item] }), true);
    for (const campo of ["efeito", "dano", "cura", "rodadas", "resistencia"]) {
      assert.equal(equipamentos.valido({ ...dados, [tipo]: [{ ...item, [campo]: 2 }] }), false);
    }
  }
});

test("preserva e valida o tipo de efeito de rituais sem invalidar fichas antigas", () => {
  const dados = equipamentos.vazio();
  for (const tipoEfeito of [undefined, "dano", "cura"]) {
    assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "0", tipoEfeito }] }), true);
  }
  assert.equal(equipamentos.valido({ ...dados, rituais: [{ nome: "Ritual", bonus: "0", tipoEfeito: "outro" }] }), false);
  assert.equal(equipamentos.unificarDados({ nome: "Ritual", bonus: "0", tipoEfeito: "cura", dano: "d4" }).tipoEfeito, "cura");
});

test("preserva dados antigos de dano e cura sem alterar o item original", () => {
  const antigo = { nome: "Ritual", bonus: "2", dano: "2d6", cura: "1d8" };
  const unificado = equipamentos.unificarDados(antigo);
  assert.deepEqual(unificado, antigo);
  assert.deepEqual(equipamentos.unificarDados(unificado), unificado);
  assert.equal(antigo.cura, "1d8");
  assert.deepEqual(equipamentos.dadosRolagem(antigo, "Ritual"), {
    dano: "2d6", cura: "1d8", bonusAtaque: 2, bonusDano: 0, bonusCura: 0, temDano: true, temCura: true
  });
  assert.equal(equipamentos.dadosRolagem({ bonus: "0", dano: "d4", tipoEfeito: "cura" }, "Ritual").cura, "d4");
  const comCuraSeparada = { bonus: "0", tipoEfeito: "cura", dano: "d6", cura: "d4" };
  assert.deepEqual([equipamentos.dadosRolagem(comCuraSeparada, "Ritual").dano,
    equipamentos.dadosRolagem(comCuraSeparada, "Ritual").cura], ["d6", "d4"]);
  assert.equal(equipamentos.dadosRolagem({ ...comCuraSeparada, tipoEfeito: "somente-cura" }, "Ritual").dano, "");
  assert.equal(equipamentos.dadosRolagem({ ...comCuraSeparada, tipoEfeito: "somente-dano" }, "Ritual").cura, "");
});

test("aceita formato público e calcula dados e bônus independentes", () => {
  const arma = { nome: "Espada vampírica", descricao: "Espada", categoria: "Arma corpo a corpo", pericia: "Luta",
    alcance: "Corpo a corpo", dano: { dados: "1d6", tipo: "cortante", bonus: 3 },
    propriedades: ["Vampírica"], porcentagemRouboVida: 25, peso: 1, preco: 10 };
  const ritual = { nome: "Ritual", custo: 10, resistencia: { teste: "Acrobacia", dificuldade: 12 },
    descricao: "Teste", isDano: true, isCura: true, quantidadeDadosDano: 3, quantidadeDadosCura: 2,
    tipoDados: "d8", bonusArmadura: 1, bonusDano: 5, bonusCura: 4, efeito: "Área", duracao: "Instantâneo",
    bonusPericia: { nome: "Bruxaria", bonus: 3 }, bonusAtributo: { nome: "Mente", bonus: 2 } };
  const armadura = { nome: "Couro", equipada: false, reducaoDano: 2, caracteristicas: ["Flexível"], penalidades: [], peso: 4, preco: 25 };
  const ficha = { ...equipamentos.vazio(), armas: [arma], rituais: [ritual], armaduras: [armadura], armaduraEquipada: 0 };
  assert.equal(equipamentos.valido(ficha), true);
  assert.deepEqual(equipamentos.unificarDados(ficha), ficha);
  assert.deepEqual(equipamentos.dadosRolagem(arma, "Arma"), {
    dano: "1d6", cura: "", bonusAtaque: 0, bonusDano: 3, bonusCura: 0, temDano: true, temCura: false
  });
  assert.deepEqual(equipamentos.dadosRolagem(ritual, "Ritual"), {
    dano: "3d8", cura: "2d8", bonusAtaque: 0, bonusDano: 5, bonusCura: 4, temDano: true, temCura: true
  });
  const passivo = equipamentos.dadosRolagem({ ...ritual, isDano: false, isCura: false }, "Ritual");
  assert.deepEqual([passivo.dano, passivo.cura, passivo.bonusDano, passivo.bonusCura], ["", "", 0, 0]);
  assert.throws(() => equipamentos.dadosRolagem({ ...ritual, bonusCura: -1 }, "Ritual"), equipamentos.ErroDadosDano);
});

test("combina dados de armas e armaduras antigas na rolagem sem modificar a ficha", () => {
  for (const tipo of ["Arma", "Armadura"]) {
    const item = { nome: tipo, bonus: "2", dano: "d6", cura: "d6", extra: { preservado: true } };
    const original = structuredClone(item);
    const expressao = tipo === "Arma"
      ? equipamentos.dadosRolagem(item, tipo).dano : equipamentos.dadosCombinadosLegados(item);
    assert.equal(expressao, "d6 + d6");
    const rolagem = equipamentos.rolarDano(expressao, () => 0.99);
    assert.deepEqual(progressao.calcularDadosDano(1, rolagem.dados), { soma: 12, total: 24, criticos: [0, 1] });
    assert.deepEqual(item, original);
    assert.equal(equipamentos.dadosCombinadosLegados({ cura: "d4" }), "d4");
    assert.equal(equipamentos.dadosCombinadosLegados({ dano: " d6 ", cura: " " }), " d6 ");
    assert.equal(equipamentos.dadosCombinadosLegados({}), "");
    assert.throws(() => equipamentos.rolarDano(equipamentos.dadosCombinadosLegados({ dano: "d6", cura: "inválido" })), equipamentos.ErroDadosDano);
    assert.throws(() => equipamentos.rolarDano(equipamentos.dadosCombinadosLegados({ dano: "100d6", cura: "d6" })), equipamentos.ErroDadosDano);
  }
  const arma = equipamentos.dadosRolagem({ bonus: "2", dano: "d6", cura: "d8" }, "Arma");
  assert.deepEqual([arma.dano, arma.cura, arma.temCura, arma.bonusAtaque], ["d6 + d8", "", false, 2]);
});

test("valida formato público mesmo com bônus legado extra", () => {
  const itens = {
    armas: { nome: "Espada", bonus: "1", dano: { dados: "d6", tipo: "cortante", bonus: 2 }, propriedades: ["Leve"] },
    armaduras: { nome: "Couro", bonus: "1", reducaoDano: 2, caracteristicas: ["Leve"] },
    rituais: { nome: "Ritual", bonus: "1", isDano: true, isCura: false, quantidadeDadosDano: 2, tipoDados: "d6",
      resistencia: { teste: "Vigor", dificuldade: 12 }, bonusPericia: { nome: "Luta", bonus: 1 } }
  };
  for (const [tipo, item] of Object.entries(itens)) {
    assert.equal(equipamentos.valido({ ...equipamentos.vazio(), [tipo]: [item] }), true);
  }
  const invalidos = [
    ["armas", { ...itens.armas, dano: { dados: "d6", bonus: "ruim" } }],
    ["armas", { ...itens.armas, propriedades: "Leve" }],
    ["armaduras", { ...itens.armaduras, reducaoDano: "2" }],
    ["armaduras", { ...itens.armaduras, caracteristicas: [3] }],
    ["rituais", { ...itens.rituais, isDano: "sim" }],
    ["rituais", { ...itens.rituais, resistencia: { teste: "Vigor", dificuldade: "12" } }],
    ["rituais", { ...itens.rituais, bonusPericia: { nome: "Luta", bonus: "1" } }]
  ];
  for (const [tipo, item] of invalidos) {
    assert.equal(equipamentos.valido({ ...equipamentos.vazio(), [tipo]: [item] }), false, `${tipo}: ${JSON.stringify(item)}`);
  }
  assert.equal(equipamentos.valido({ ...equipamentos.vazio(), armas: [{ nome: "Antiga", bonus: "1", dano: "d6", peso: "desconhecido" }] }), true);
});

test("catálogo trata pasta ausente como vazio, carrega JSON e expõe erros", async () => {
  // A busca injetada simula as etapas da API sem rede e permite verificar erros e cabeçalhos.
  const resposta = (dados, status = 200) => ({ ok: status === 200, status, json: async () => dados });
  assert.deepEqual(await equipamentos.carregarCatalogo("armas", async () => resposta([])), []);
  const requisicoes = [];
  const buscar = async (url, opcoes) => {
    requisicoes.push({ url, opcoes });
    if (requisicoes.length === 1) return resposta([{ name: "Armas", type: "dir" }]);
    if (requisicoes.length === 2) return resposta([{ name: "espada.json", type: "file" }, { name: "README.md", type: "file" }]);
    return resposta({ nome: "Espada", dano: { dados: "1d6", bonus: 0 } });
  };
  assert.deepEqual(await equipamentos.carregarCatalogo("armas", buscar), [{ nome: "Espada", dano: { dados: "1d6", bonus: 0 } }]);
  assert.equal(requisicoes.length, 3);
  assert.equal(requisicoes[2].url, "https://raw.githubusercontent.com/Alex3397/alex3397.github.io/master/rpg/equipamentos/Armas/espada.json");
  await assert.rejects(equipamentos.carregarCatalogo("rituais", async () => resposta({}, 403)), /HTTP 403/);
  await assert.rejects(equipamentos.carregarCatalogo("rituais", async () => { throw new Error("rede indisponível"); }), /rede indisponível/);
  let chamadas = 0;
  await assert.rejects(equipamentos.carregarCatalogo("armas", async () => {
    chamadas += 1;
    return chamadas === 1 ? resposta([{ name: "Armas", type: "dir" }]) : resposta({}, 404);
  }), /HTTP 404/);
});

test("catálogo de rituais combina pastas e oferece habilidades compatíveis sem duplicar caminhos", async () => {
  const raiz = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos";
  const ok = (valor) => ({ ok: true, json: async () => valor });
  const publico = (nome) => ({ nome, isDano: false, isCura: true, quantidadeDadosCura: 1, tipoDados: "d6" });
  const urls = [];
  const buscar = async (url) => {
    urls.push(url);
    if (url === raiz) return ok([{ name: "Rituais", type: "dir" }, { name: "Habilidades", type: "dir" }]);
    if (url === `${raiz}/Rituais`) return ok([{ type: "file", name: "cura.json" }, { type: "file", name: "cura.json" }]);
    if (url === `${raiz}/Habilidades`) return ok([{ type: "file", name: "cura.json" }, { type: "file", name: "outro.json" }]);
    if (url.endsWith("/Rituais/cura.json")) return ok(publico("Ritual"));
    if (url.endsWith("/Habilidades/cura.json")) return ok(publico("Habilidade selecionável"));
    if (url.endsWith("/Habilidades/outro.json")) return ok({ nome: "Outro formato" });
    throw new Error(`URL inesperada: ${url}`);
  };
  const itens = await equipamentos.carregarCatalogo("rituais", buscar);
  assert.deepEqual(itens.map((item) => item.nome), ["Ritual", "Habilidade selecionável"]);
  assert.deepEqual(itens.map(equipamentos.origemCatalogo), ["Rituais/cura.json", "Habilidades/cura.json"]);
  assert.equal(urls.filter((url) => url.endsWith("/Rituais/cura.json")).length, 1);
  assert.deepEqual(structuredClone(itens[1]), publico("Habilidade selecionável"));

  const soHabilidades = async (url) => url === raiz
    ? ok([{ name: "Habilidades", type: "dir" }])
    : url === `${raiz}/Habilidades` ? ok([{ type: "file", name: "infusao.json" }]) : ok(publico("Infusão de Ervas"));
  assert.equal((await equipamentos.carregarCatalogo("rituais", soHabilidades))[0].nome, "Infusão de Ervas");
  assert.deepEqual(await equipamentos.carregarCatalogo("rituais", async () => ok([])), []);
});

test("catálogo de rituais identifica arquivo JSON ou formato inválido e erros de rede", async () => {
  const raiz = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/equipamentos";
  const ok = (valor) => ({ ok: true, json: async () => valor });
  const buscar = (respostaArquivo) => async (url) => {
    if (url === raiz) return ok([{ name: "Habilidades", type: "dir" }]);
    if (url === `${raiz}/Habilidades`) return ok([{ type: "file", name: "quebrado.json" }]);
    return respostaArquivo;
  };
  await assert.rejects(equipamentos.carregarCatalogo("rituais", buscar({
    ok: true, json: async () => { throw new SyntaxError("JSON inválido"); }
  })), /Habilidades\/quebrado\.json: JSON inválido/);
  await assert.rejects(equipamentos.carregarCatalogo("rituais", buscar(ok({
    nome: "Inválido", isDano: "sim", bonus: "1"
  }))), /Item inválido no catálogo: Habilidades\/quebrado\.json/);
  await assert.rejects(equipamentos.carregarCatalogo("rituais", buscar({ ok: false, status: 403 })),
    /Habilidades\/quebrado\.json: GitHub respondeu HTTP 403/);
});

test("rola e soma todos os dados de dano, incluindo grupos de tipos diferentes", () => {
  const valores = [0, 0.99, 0.5];
  assert.deepEqual(equipamentos.rolarDano("2d6 + d8", () => valores.shift()), {
    dados: [{ lados: 6, valor: 1 }, { lados: 6, valor: 6 }, { lados: 8, valor: 5 }],
    total: 12
  });
  assert.deepEqual(equipamentos.rolarDano("  "), { dados: [], total: 0 });
});

test("agrupa dados iguais no resumo sem alterar dados antigos ou esconder expressões inválidas", () => {
  const ritual = { nome: "Ritual", bonus: "6", dano: "1d12 + 1d2 + 1d12 + 1d4 + 1d2 + 1d12" };
  const arma = { nome: "Arma", dano: { dados: "1d8 + 1d6 + 1d8", bonus: 0 } };
  assert.equal(Object.fromEntries(equipamentos.resumoEquipamento("rituais", ritual))["Dados de dano"], "2d2 + 1d4 + 3d12");
  assert.equal(Object.fromEntries(equipamentos.resumoEquipamento("armas", arma))["Dados de dano"], "1d6 + 2d8");
  assert.equal(ritual.dano, "1d12 + 1d2 + 1d12 + 1d4 + 1d2 + 1d12");
  assert.equal(equipamentos.resumirDados("d6 + inválido"), "d6 + inválido");
});

test("ritual com dano e cura usa tipos e bônus independentes nos formatos público e legado", () => {
  const ritual = { nome: "Ritual", isDano: true, isCura: true, quantidadeDadosDano: 3,
    quantidadeDadosCura: 2, tipoDados: "d12", tipoDadosCura: "d4", bonusDano: 5, bonusCura: 7 };
  assert.equal(equipamentos.valido({ ...equipamentos.vazio(), rituais: [ritual] }), true);
  assert.deepEqual(equipamentos.dadosRolagem(ritual, "Ritual"), {
    dano: "3d12", cura: "2d4", bonusAtaque: 0, bonusDano: 5, bonusCura: 7, temDano: true, temCura: true
  });
  assert.equal(Object.fromEntries(equipamentos.resumoEquipamento("rituais", ritual))["Dados de cura"], "2d4");
  const legado = { nome: "Antigo", bonus: "6", tipoEfeito: "ambos", dano: "d12", cura: "2d4", bonusDano: 5, bonusCura: 7, custo: 2 };
  assert.equal(equipamentos.valido({ ...equipamentos.vazio(), rituais: [legado] }), true);
  assert.deepEqual(equipamentos.dadosRolagem(legado, "Ritual"), {
    dano: "d12", cura: "2d4", bonusAtaque: 6, bonusDano: 5, bonusCura: 7, temDano: true, temCura: true
  });
  assert.equal(equipamentos.valido({ ...equipamentos.vazio(), rituais: [{ ...ritual, tipoDadosCura: 4 }] }), false);
  assert.equal(equipamentos.valido({ ...equipamentos.vazio(), rituais: [{ ...legado, custo: -1 }] }), false);
});

test("aplica bônus de ritual apenas aos testes de perícia e atributo correspondentes", () => {
  const ritual = { nome: "Ritual", bonusPericia: { nome: "Luta ou Bruxaria", bonus: 3 },
    bonusAtributo: { nome: "Mente", bonus: 2 } };
  assert.deepEqual(equipamentos.bonusTeste(ritual, [{ nome: "Bruxaria" }, { nome: "Mente" }, { nome: "Luta" }]),
    [{ nome: "Ritual (Bruxaria)", valor: 3 }, { nome: "Ritual (Mente)", valor: 2 }]);
  assert.deepEqual(equipamentos.bonusTeste(ritual, [{ nome: "Físico" }]), []);
  assert.throws(() => equipamentos.bonusTeste({ bonusPericia: { nome: "Luta", bonus: -1 } }, []), equipamentos.ErroDadosDano);
});

test("rejeita expressões de dano inválidas antes de rolar", () => {
  for (const expressao of ["informação antiga", "0d6", "d1", "101d6", "50d6+51d8", "d6+", "2d6+4"]) {
    assert.throws(() => equipamentos.rolarDano(expressao, () => {
      throw new Error("Não deveria rolar");
    }), equipamentos.ErroDadosDano);
  }
});
