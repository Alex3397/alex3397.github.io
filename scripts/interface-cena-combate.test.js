const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const cenaCombate = require("./cena-combate.js");

function ambiente() {
  const elementos = new Map();
  function elemento() {
    return {
      listeners: {}, children: [], hidden: false, value: "", textContent: "", style: {}, classList: { add() {} },
      addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; },
      setAttribute() {}, append(...filhos) { this.children.push(...filhos); },
      replaceChildren(...filhos) { this.children = filhos; }
    };
  }
  const obter = (id) => {
    if (!elementos.has(id)) elementos.set(id, elemento());
    return elementos.get(id);
  };
  let batalha;
  const dadosFicha = { identificacao: { nome: "Luna" }, recursos: { "vida-atual": "5", "vida-maxima": "10" },
    retrato: "imagens/personagens/luna.png" };
  const storage = {
    async listar() { return [{ id: "local-1", nome: "Luna" }]; },
    async ler(id) { return id === cenaCombate.chave ? batalha : dadosFicha; },
    async salvar(id, valor) { batalha = structuredClone(valor); },
    async remover() { batalha = undefined; },
    novoId: (() => { let n = 0; return () => `id-${++n}`; })()
  };
  const document = { getElementById: obter, createElement: elemento };
  const contexto = { document, window: {}, armazenamentoFichas: storage, cenaCombate,
    Option: function (texto, valor) { this.textContent = texto; this.value = valor; },
    fetch: async (url) => {
      assert.equal(url, "bestiario/criaturas.json");
      return { ok: true, json: async () => [{ id: "vigia", nome: "Vigia", vida: 8 }] };
    },
    confirm: () => true };
  vm.runInNewContext(fs.readFileSync(require.resolve("./interface-cena-combate.js"), "utf8"), contexto);
  return { obter, dadosFicha, batalha: () => batalha };
}
const aguardar = () => new Promise((resolve) => setImmediate(resolve));

test("cria batalha local com fichas existentes e aplica dano sem modificar a ficha", async () => {
  const a = ambiente();
  await aguardar();
  a.obter("origem").value = "local:local-1";
  a.obter("lado").value = "aliado";
  a.obter("adicionar").listeners.click();
  a.obter("origem").value = "criatura:vigia";
  a.obter("lado").value = "inimigo";
  a.obter("adicionar").listeners.click();
  a.obter("iniciar").listeners.click();
  await aguardar();
  assert.equal(a.batalha().participantes.length, 2);
  assert.equal(a.obter("turno").textContent, "Turno de Luna");
  assert.deepEqual(a.obter("ordem").children.map((li) => li.children[1].textContent), ["Luna", "Vigia"]);
  const figura = a.obter("aliados").children[0].children[0];
  const icone = a.obter("ordem").children[0].children[0];
  figura.children[0].listeners.error();
  icone.children[0].listeners.error();
  assert.equal(figura.textContent, "L");
  assert.equal(icone.textContent, "L");
  a.obter("tipo-acao").value = "dano";
  a.obter("comando").value = "Ataque";
  a.obter("alvo").value = "id-1";
  a.obter("valor").value = "3";
  a.obter("aplicar").listeners.click();
  await aguardar();
  assert.equal(a.batalha().participantes[0].vida, 2);
  assert.equal(a.dadosFicha.recursos["vida-atual"], "5");
  a.obter("avancar").listeners.click();
  await aguardar();
  assert.equal(a.obter("turno").textContent, "Turno de Vigia");
  assert.deepEqual(a.obter("ordem").children.map((li) => li.children[1].textContent), ["Vigia", "Luna"]);
});
