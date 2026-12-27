const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

test("alterna os marcos completos pelo título sem exibir a instrução", () => {
  class Elemento {
    constructor() {
      this.children = [];
      this.listeners = {};
      this.classList = { contains: () => false };
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute() {}
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    disparar(tipo, evento = {}) { this.listeners[tipo]({ preventDefault() {}, ...evento }); }
  }
  const campo = new Elemento();
  campo.value = "Guerreiro";
  const nivel = { value: "1", classList: { contains: () => false } };
  const ficha = new Elemento();
  ficha.querySelector = (seletor) => seletor === '[name="nivel"]' ? nivel : campo;
  ficha.querySelectorAll = () => [campo];
  const body = new Elemento();
  const contexto = {
    document: { body, querySelector: () => ficha, createElement: () => new Elemento() },
    window: { addEventListener() {} },
    progressaoClasses: {
      obter: () => [{ nome: "Habilidade", marcos: [[1, { bonusDano: 1 }], [10, { bonusDano: 2 }]] }],
      habilidade: () => ({ custo: 7 }),
      descrever: (modificadores) => Object.values(modificadores).map((valor) => `+${valor}`)
    },
    progressaoFicha: { nivelValido: () => true },
    simbolosPopups: { sortear() {} },
    setTimeout, clearTimeout
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "visualizacao-progressao.js"), "utf8"), contexto);
  const dialogo = body.children[0];
  const conteudo = dialogo.children[0];
  const titulo = conteudo.children[1];
  const lista = conteudo.children[2];
  assert.equal(conteudo.children.length, 4);
  campo.disparar("keydown", { key: "Enter" });
  assert.equal(dialogo.open, true);
  assert.equal(lista.children.length, 1);
  assert.equal(lista.children[0].children[0].textContent, "Habilidade · 7 PD");
  assert.equal(lista.children[0].open, true);
  assert.equal(lista.children[0].children.length, 2);
  titulo.disparar("keydown", { key: "Enter" });
  assert.equal(lista.children[0].open, true);
  assert.equal(lista.children[0].children.length, 3);
  titulo.disparar("keydown", { key: " " });
  assert.equal(lista.children[0].children.length, 2);
});

test("edição salva níveis livres e arquétipo e atualiza os cálculos após recarregar", () => {
  function criar(copia) {
    const dom = new JSDOM(`<div class="cartao-ficha"><input name="nivel" value="123">
      <div class="metadado-classe"><output name="classe"></output></div><input name="subclasse"></div>`,
    { runScripts: "outside-only", url: "https://site.test/" });
    const { window } = dom;
    window.structuredClone = structuredClone;
    window.document.querySelector('[name="classe"]').value = "Teste";
    if (copia) window.localStorage.setItem("progressao-classes-edicoes-v1", copia);
    window.simbolosPopups = { sortear() {} };
    window.progressaoFicha = { nivelValido: () => true };
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    const classes = fs.readFileSync(path.join(__dirname, "progressao-classes.js"), "utf8");
    const visualizacao = fs.readFileSync(path.join(__dirname, "visualizacao-progressao.js"), "utf8");
    window.eval(`${classes}
      progressaoClasses.definir({ arquetipos: { marcial: ["teste"], mistico: [], suporte: [] },
        progressao: { marcial: {}, mistico: {}, suporte: {} } },
        [{ classe: "teste", habilidades: [{ nome: "Cura", base: { isCura: true, quantidadeDadosCura: 1, tipoDadosCura: "d4", bonusCura: 1 }, marcos: {} }] }]);
      window.progresso = progressaoClasses;
      ${visualizacao}`);
    return dom;
  }
  const dom = criar();
  const { window } = dom;
  const doc = window.document;
  assert.throws(() => window.progresso.salvarEdicao("Teste", { arquetipo: "suporte", habilidades: [
    { nome: "Cura", marcos: { 10: { campoLivre: 1 } } }
  ] }), /inválida/);
  assert.equal(window.localStorage.getItem("progressao-classes-edicoes-v1"), null);
  doc.querySelector(".metadado-classe output").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
  doc.querySelector(".editar-progressao").click();
  const form = doc.querySelector(".formulario-progressao");
  form.querySelector("select").value = "suporte";
  [...form.querySelectorAll("button")].find((b) => b.textContent === "Adicionar modificador").click();
  const linha = form.querySelector(".linha-progressao");
  linha.querySelector('input[type="number"]').value = "123";
  linha.querySelector("select").value = "bonusCura";
  linha.querySelectorAll('input[type="number"]')[1].value = "7";
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(window.progresso.arquetipo("Teste"), "suporte");
  assert.equal(window.progresso.habilidade("Cura", "Teste", "", 122).bonusCura, 1);
  assert.equal(window.progresso.habilidade("Cura", "Teste", "", 123).bonusCura, 8);
  assert.match(doc.querySelector(".conteudo-habilidade").textContent, /Nível 123/);
  const copia = window.localStorage.getItem("progressao-classes-edicoes-v1");
  dom.window.close();
  const nova = criar(copia);
  assert.equal(nova.window.progresso.arquetipo("Teste"), "suporte");
  assert.equal(nova.window.progresso.habilidade("Cura", "Teste", "", 123).bonusCura, 8);
  nova.window.close();
});

test("cadastra habilidades e arquétipo em classe sem progressão e esconde o botão de edição", () => {
  const dom = new JSDOM(`<div class="cartao-ficha"><input name="nivel" value="10">
    <div class="metadado-classe"><output name="classe"></output></div><input name="subclasse"></div>`,
  { runScripts: "outside-only", url: "https://site.test/" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  window.document.querySelector('[name="classe"]').value = "Oráculo";
  window.simbolosPopups = { sortear() {} };
  window.progressaoFicha = { nivelValido: () => true };
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  const classes = fs.readFileSync(path.join(__dirname, "progressao-classes.js"), "utf8");
  const visualizacao = fs.readFileSync(path.join(__dirname, "visualizacao-progressao.js"), "utf8");
  window.eval(`${classes}
    progressaoClasses.definir({ arquetipos: { marcial: [], mistico: [], suporte: [] }, progressao: {} }, []);
    window.progresso = progressaoClasses;
    ${visualizacao}`);
  const doc = window.document;
  doc.querySelector(".metadado-classe output").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
  const editar = doc.querySelector(".editar-progressao");
  assert.equal(editar.hidden, true);
  doc.querySelector(".dialogo-progressao h2").dispatchEvent(new window.KeyboardEvent("keydown", { key: "Enter" }));
  assert.equal(editar.hidden, false);
  editar.click();
  const form = doc.querySelector(".formulario-progressao");
  form.querySelector("select").value = "mistico";
  form.querySelector(".cadastro-habilidade-progressao input").value = "Trama dos Ramos";
  form.querySelector(".adicionar-habilidade-progressao").click();
  form.querySelector(".adicionar-modificador-progressao").click();
  const linha = form.querySelector(".linha-progressao");
  linha.querySelector('input[type="number"]').value = "5";
  linha.querySelectorAll('input[type="number"]')[1].value = "2";
  form.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
  assert.equal(window.progresso.arquetipo("Oráculo"), "mistico");
  assert.match(doc.querySelector(".conteudo-habilidade").textContent, /Trama dos Ramos/);
  assert.equal(window.progresso.obter("Oráculo")[0].marcos[0][1].bonusDano, 2);
  window.close();
});

test("publicar grava o arquivo da classe, cria classes novas e move o arquétipo no repositório", async () => {
  const arquivos = {
    "rpg/progressao/teste.json": { classe: "teste", habilidades: [{ nome: "Cura", marcos: {} }] },
    "rpg/progressao/arquetipos.json": { arquetipos: { marcial: ["teste"], suporte: [] }, aliasesClasses: {}, progressao: {} }
  };
  const buscar = async (url, opcoes) => {
    const caminho = decodeURIComponent(new URL(url).pathname.replace(/^.*\/contents\//, ""));
    if (opcoes.method === "PUT") {
      arquivos[caminho] = JSON.parse(Buffer.from(JSON.parse(opcoes.body).content, "base64").toString("utf8"));
      return { ok: true };
    }
    if (!arquivos[caminho]) return { ok: false, status: 404 };
    return { ok: true, status: 200, json: async () => ({ type: "file", sha: "a".repeat(40),
      encoding: "base64", content: Buffer.from(JSON.stringify(arquivos[caminho])).toString("base64") }) };
  };
  const dom = new JSDOM("", { runScripts: "outside-only", url: "https://site.test/rpg/ficha.html" });
  const { window } = dom;
  window.structuredClone = structuredClone;
  window.TextEncoder = TextEncoder;
  window.TextDecoder = TextDecoder;
  window.eval(`${fs.readFileSync(path.join(__dirname, "progressao-classes.js"), "utf8")}
    progressaoClasses.definir({ arquetipos: { marcial: ["teste"], suporte: [] }, progressao: {} },
      [{ classe: "teste", habilidades: [{ nome: "Cura", base: { isCura: true }, marcos: {} }] }]);
    window.progresso = progressaoClasses;`);
  const progresso = window.progresso;
  assert.throws(() => progresso.salvarEdicao("Teste", { arquetipo: "suporte", aliases: ["Teste"], habilidades: [
    { nome: "Cura", marcos: {} }] }), /Aliases inválidos/);
  progresso.salvarEdicao("Teste", { arquetipo: "suporte", aliases: ["Testa"], habilidades: [
    { nome: "Cura", marcos: { 10: { bonusCura: 7 } } }, { nome: "Nova", marcos: { 5: { bonusDano: 1 } } }
  ] });
  await progresso.publicarEdicao("Teste", "token-teste", () => false, buscar);
  assert.deepEqual(arquivos["rpg/progressao/teste.json"].habilidades.map((h) => h.nome), ["Cura", "Nova"]);
  assert.equal(arquivos["rpg/progressao/teste.json"].habilidades[0].marcos[10].bonusCura, 7);
  assert.deepEqual(arquivos["rpg/progressao/arquetipos.json"].arquetipos, { marcial: [], suporte: ["teste"] });
  assert.deepEqual(arquivos["rpg/progressao/arquetipos.json"].aliasesClasses, { teste: ["testa"] });
  assert.equal(progresso.arquetipo("Testa"), "suporte");
  assert.deepEqual(JSON.parse(window.localStorage.getItem("progressao-classes-edicoes-v1")), {});
  assert.equal(progresso.habilidade("Cura", "Teste", "", 10).bonusCura, 7);
  progresso.salvarEdicao("Oráculo", { arquetipo: "suporte", habilidades: [{ nome: "Tecer", marcos: {} }] });
  await progresso.publicarEdicao("Oráculo", "token-teste", () => false, buscar);
  assert.deepEqual(arquivos["rpg/progressao/oraculo.json"], { classe: "oraculo", habilidades: [{ nome: "Tecer", marcos: {} }] });
  assert.deepEqual(arquivos["rpg/progressao/arquetipos.json"].arquetipos.suporte, ["teste", "oraculo"]);
  window.close();
});
