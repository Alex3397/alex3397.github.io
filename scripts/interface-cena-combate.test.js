const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const cenaCombate = require("./cena-combate.js");

function ambiente() {
  const elementos = new Map();
  function criarElemento() {
    return {
      listeners: {}, hidden: false, value: "", textContent: "", disabled: false,
      addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; },
      setAttribute() {},
      replaceChildren(...filhos) { this.filhos = filhos; },
      querySelector() { return this.botao || (this.botao = criarElemento()); }
    };
  }
  const obter = (id) => {
    if (!elementos.has(id)) elementos.set(id, criarElemento());
    return elementos.get(id);
  };
  const document = {
    hidden: false, listeners: {}, getElementById: obter, createElement: criarElemento,
    addEventListener(tipo, funcao) { this.listeners[tipo] = funcao; }
  };
  let remoto = { versao: 1, nome: "Cena", participantes: ["Um", "Dois"], rodada: 1, turno: 0, estado: "ativa" };
  let sha = "a".repeat(40);
  let conflito = false;
  let agendado = null;
  const chamadas = [];
  const repositorio = {
    async carregar() { chamadas.push("carregar"); return { cena: remoto, sha }; },
    async salvar(id, cena, versao) {
      chamadas.push({ id, cena, versao });
      if (conflito) throw new Error("Conflito.");
      remoto = cena;
      sha = "b".repeat(40);
      return sha;
    }
  };
  const contexto = {
    document, URL, location: { href: `https://site.test/rpg/cena-combate.html?id=${"1".repeat(32)}` },
    cenaCombate: { ...cenaCombate, criarRepositorio: () => repositorio },
    localStorage: { getItem: () => "token-de-teste" },
    setTimeout: (funcao, tempo) => { agendado = { funcao, tempo }; return agendado; },
    clearTimeout: () => { agendado = null; },
    confirm: () => true
  };
  vm.runInNewContext(fs.readFileSync(require.resolve("./interface-cena-combate.js"), "utf8"), contexto);
  return {
    document, obter, chamadas,
    agendado: () => agendado,
    conflito: (valor) => { conflito = valor; }
  };
}
const aguardar = () => new Promise((resolve) => setImmediate(resolve));

test("exibe turno e publica o próximo sem avançar novamente em caso de conflito", async () => {
  const a = ambiente();
  await aguardar();
  assert.equal(a.obter("turno-cena").textContent, "Turno de: Um");
  assert.equal(a.agendado().tempo, 60000);
  a.obter("avancar-cena").listeners.click();
  await aguardar();
  assert.equal(a.obter("turno-cena").textContent, "Turno de: Dois");
  assert.equal(a.chamadas[1].versao, "a".repeat(40));

  a.conflito(true);
  a.obter("avancar-cena").listeners.click();
  await aguardar();
  assert.equal(a.obter("turno-cena").textContent, "Turno de: Dois");
  assert.match(a.obter("status-cena").textContent, /atualização automática foi pausada/);
  assert.equal(a.agendado(), null);
  a.document.hidden = true;
  a.document.listeners.visibilitychange();
  a.document.hidden = false;
  a.document.listeners.visibilitychange();
  assert.equal(a.agendado(), null);

  a.obter("atualizar-cena").listeners.click();
  await aguardar();
  assert.equal(a.agendado().tempo, 60000);
});
