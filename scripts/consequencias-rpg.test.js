const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const consequencias = require("./consequencias-rpg.js");

test("tabelas cobrem todos os resultados e rejeitam dados inválidos", () => {
  for (const tipo of ["vida", "sanidade"]) {
    for (let valor = 1; valor <= 20; valor++) assert.ok(consequencias.resultado(tipo, valor));
    assert.throws(() => consequencias.resultado(tipo, 0), /inválido/);
    assert.throws(() => consequencias.resultado(tipo, 21), /inválido/);
  }
  assert.throws(() => consequencias.resultado("outra", 1), /inválido/);
  assert.match(consequencias.resultado("vida", 20), /estabiliza/);
  assert.match(consequencias.resultado("sanidade", 20), /1 PD/);
});

test("controles apresentam tabelas e resultado sem alterar recursos", () => {
  const dom = new JSDOM('<div id="tabelas"></div><input value="12">');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  assert.equal(raiz.querySelectorAll("details").length, 2);
  raiz.querySelector("button").click();
  assert.match(raiz.querySelector('[role="status"]').textContent, /^\d+: /);
  assert.equal(dom.window.document.querySelector("input").value, "12");
  dom.window.close();
});
