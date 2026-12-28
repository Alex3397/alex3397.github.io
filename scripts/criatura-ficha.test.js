const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

test("tamanho da criatura fica ao lado do nível na edição e na leitura", () => {
  for (const arquivo of ["criatura-editar.html", "criatura.html"]) {
    const html = fs.readFileSync(path.join(__dirname, "..", "rpg", arquivo), "utf8");
    const dom = new JSDOM(html);
    const metadados = dom.window.document.querySelector(".metadados-personagem");
    assert.ok(metadados.querySelector('[name="nivel"]'));
    assert.ok(metadados.querySelector('[name="tamanho"]'));
    dom.window.close();
  }
});

test("criatura no máximo não mostra pontos de aumento e o nível acompanha quatro dígitos", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "criatura-editar.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true,
    url: "https://site.test/rpg/criatura-editar.html?id=teste" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  const pericias = Object.fromEntries(require("./bestiario.js").pericias.map((campo) => [campo, 20]));
  const criatura = { id: "teste", nome: "Teste", nivel: 1001, vida: 18420, armadura: 0, descricao: "",
    atributos: { fisico: 20, mente: 20, emocao: 20 }, pericias, habilidades: [] };
  window.bestiarioRepositorio = { ...require("./bestiario.js"), criar: () => ({
    carregar: async () => ({ criaturas: [criatura], sha: "teste" }),
    salvar: async () => "novo-sha"
  }) };
  window.progressaoFicha = require("./progressao-ficha.js");
  window.progressaoClasses = { habilidade: (_nome, _classe, _subclasse, _nivel, detalhes) => detalhes };
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.gavetaIa = { criar: () => ({ carregar() {} }) };
  window.simbolosPopups = { sortear() {}, sortearFundo() {} };
  window.fetch = async () => ({ ok: true, json: async () => [] });
  window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: (texto) => ({ width: texto.length * 8 }) });
  const contexto = dom.getInternalVMContext();
  for (const nome of ["habilidades-ficha.js", "criatura-ficha.js"]) {
    new vm.Script(fs.readFileSync(path.join(__dirname, nome), "utf8"), { filename: nome }).runInContext(contexto);
  }
  await new Promise((resolve) => setTimeout(resolve, 30));

  const painel = window.document.querySelector(".painel-progressao");
  assert.equal(painel.querySelector(".resumo-progressao").textContent,
    "Atributos: 0 · Perícias: 0");
  for (const controle of window.document.querySelectorAll(".controle-progressao")) {
    assert.equal(controle.hidden, true);
  }
  const nivel = window.document.querySelector('[name="nivel"]');
  assert.equal(nivel.style.getPropertyValue("--digitos-nivel"), "4");
  dom.window.close();
});

test("editor da fase de chefe mantém visível o botão para adicionar outra fase", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "criatura-editar.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true,
    url: "https://site.test/rpg/criatura-editar.html?id=chefe&fase=2" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  const repositorio = require("./bestiario.js");
  const base = { nome: "Chefe", nivel: 1, vida: 10, armadura: 0, descricao: "",
    atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: { luta: 4, vigor: 4, sobrevivencia: 4 }, habilidades: [] };
  const chefe = { ...base, id: "chefe", chefe: true, fases: [
    { ...base, nome: "Segunda fase", descricao: "Segunda" }
  ] };
  window.bestiarioRepositorio = { ...repositorio, criar: () => ({
    carregar: async () => ({ criaturas: [chefe], sha: "teste" }),
    salvar: async () => "novo-sha"
  }) };
  window.progressaoFicha = require("./progressao-ficha.js");
  window.progressaoClasses = { habilidade: (_nome, _classe, _subclasse, _nivel, detalhes) => detalhes };
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.gavetaIa = { criar: () => ({ carregar() {} }) };
  window.simbolosPopups = { sortear() {}, sortearFundo() {} };
  window.fetch = async () => ({ ok: true, json: async () => [] });
  window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: (texto) => ({ width: texto.length * 8 }) });
  const contexto = dom.getInternalVMContext();
  for (const nome of ["habilidades-ficha.js", "criatura-ficha.js"]) {
    new vm.Script(fs.readFileSync(path.join(__dirname, nome), "utf8"), { filename: nome }).runInContext(contexto);
  }
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(window.document.querySelector(".chefe-detalhes").hidden, false);
  assert.equal(window.document.querySelector(".adicionar-fase").hidden, false);
  assert.equal(window.document.querySelector(".adicionar-recompensa").hidden, true);
  dom.window.close();
});

test("editor da criatura cria e carrega habilidades sem campo de custo", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "criatura-editar.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true,
    url: "https://site.test/rpg/criatura-editar.html?id=vigia" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  const repositorio = require("./bestiario.js");
  const criatura = { id: "vigia", nome: "Vigia", nivel: 1, vida: 10, armadura: 0, descricao: "Vigia",
    atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: { luta: 4, vigor: 4, sobrevivencia: 4 },
    habilidades: [{ nome: "Garras", custo: "5 PD", descricao: "Golpe", detalhes: { nome: "Garras", descricao: "Golpe", custo: 5 } }] };
  let publicado;
  window.bestiarioRepositorio = { ...repositorio, criar: () => ({
    carregar: async () => ({ criaturas: [criatura], sha: "teste" }),
    salvar: async (criaturas) => { publicado = criaturas; return "novo-sha"; }
  }) };
  window.progressaoFicha = require("./progressao-ficha.js");
  window.progressaoClasses = { habilidade: (_nome, _classe, _subclasse, _nivel, detalhes) => detalhes };
  window.equipamentosFicha = require("./equipamentos-ficha.js");
  window.gavetaIa = { criar: () => ({ carregar() {} }) };
  window.simbolosPopups = { sortear() {}, sortearFundo() {} };
  window.fetch = async () => ({ ok: true, json: async () => [] });
  window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: (texto) => ({ width: texto.length * 8 }) });
  const contexto = dom.getInternalVMContext();
  for (const nome of ["habilidades-ficha.js", "criatura-ficha.js"]) {
    new vm.Script(fs.readFileSync(path.join(__dirname, nome), "utf8"), { filename: nome }).runInContext(contexto);
  }
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.notEqual(window.document.querySelector(".status-ficha").dataset.tipo, "erro",
    window.document.querySelector(".status-ficha").textContent);
  assert.equal(window.document.querySelector(".nome-habilidade input").value, "Garras");
  assert.equal(window.document.querySelector(".custo-habilidade"), null);
  assert.equal(window.document.querySelector('[name="tamanho"]').value, "1");
  window.document.querySelector('[name="tamanho"]').value = "4";
  window.document.querySelector(".botao-adicionar-habilidade").click();
  assert.equal(window.document.querySelectorAll(".poder").length, 2);
  assert.equal(window.document.querySelector(".custo-habilidade"), null);
  window.document.querySelector(".espelhar-retrato").click();
  window.document.querySelector(".botao-salvar-criatura").click();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.ok(publicado, window.document.querySelector(".status-ficha").textContent);
  assert.equal(publicado[0].habilidades[0].custo, "5 PD");
  assert.equal(publicado[0].habilidades[0].detalhes.custo, 5);
  assert.equal(publicado[0].retratoEspelhado, true);
  assert.equal(publicado[0].tamanho, 4);
  dom.window.close();
});

test("ficha só revela a próxima fase enquanto a vida atual é zero", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "rpg", "criatura.html"), "utf8");
  const base = { nome: "Chefe", nivel: 1, vida: 10, armadura: 0, descricao: "",
    atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: { luta: 4, vigor: 4, sobrevivencia: 4 }, habilidades: [] };
  const chefe = { ...base, id: "chefe", chefe: true, fases: [
    { ...base, nome: "Segunda" }, { ...base, nome: "Terceira" }
  ] };
  for (const [parametro, esperado, posterior] of [["", "Segunda", "Terceira"], ["&fase=2", "Terceira", "Segunda"], ["&fase=3", "", "Segunda"]]) {
    const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true,
      url: `https://site.test/rpg/criatura.html?id=chefe${parametro}` });
    const { window } = dom;
    window.structuredClone = structuredClone;
    window.bestiarioRepositorio = { ...require("./bestiario.js"), criar: () => ({ carregar: async () => ({ criaturas: [chefe], sha: "teste" }) }) };
    window.progressaoFicha = require("./progressao-ficha.js");
    window.progressaoClasses = { carregar: async () => {}, habilidade: (_n, _c, _s, _v, detalhes) => detalhes };
    window.equipamentosFicha = require("./equipamentos-ficha.js");
    window.simbolosPopups = { sortear() {}, sortearFundo() {} };
    window.furtividadeGuardados = { criar: () => ({ carregar() {} }), valido: () => false };
    window.criaturaRolagem = { criar: () => ({}) };
    window.criarIndicadoresEstado = () => ({ atualizar() {} });
    window.ResizeObserver = class { observe() {} disconnect() {} };
    window.HTMLCanvasElement.prototype.getContext = () => ({ measureText: (texto) => ({ width: texto.length * 8 }) });
    const contexto = dom.getInternalVMContext();
    for (const nome of ["habilidades-ficha.js", "criatura-ficha.js"]) {
      new vm.Script(fs.readFileSync(path.join(__dirname, nome), "utf8"), { filename: nome }).runInContext(contexto);
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.notEqual(window.document.querySelector(".status-ficha").dataset.tipo, "erro",
      window.document.querySelector(".status-ficha").textContent);
    const secao = window.document.querySelector(".proxima-fase-secao");
    const vida = window.document.querySelector('[name="vida-atual"]');
    assert.equal(secao.hidden, true);
    assert.equal(window.document.querySelector(".fases-chefe").textContent, "");
    vida.value = "0";
    vida.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(secao.hidden, !esperado);
    if (esperado) {
      assert.match(secao.textContent, new RegExp(esperado));
      assert.doesNotMatch(secao.textContent, new RegExp(posterior));
      assert.match(secao.querySelector("a").href, new RegExp(parametro ? "fase=3" : "fase=2"));
    }
    vida.value = "1";
    vida.dispatchEvent(new window.Event("input", { bubbles: true }));
    assert.equal(secao.hidden, true);
    if (esperado) assert.equal(secao.textContent.includes(esperado), false);
    dom.window.close();
  }
});
