const test = require("node:test");
const assert = require("node:assert/strict");
const catalogo = require("./assimilacoes-catalogo.js");
const arte = require("./assimilacoes-arte.js");
const assimilacoes = require("./assimilacoes-ficha.js");

test("o catálogo tem 39 cartas, 13 por tipo, cinco níveis e arte para todas", () => {
  assert.equal(catalogo.CARTAS.length, 39);
  for (const tipo of ["evolutiva", "adaptativa", "inoportuna"]) {
    assert.equal(catalogo.CARTAS.filter((carta) => carta.tipo === tipo).length, 13);
  }
  assert.ok(catalogo.CARTAS.every((carta) => carta.niveis.length === 5 && carta.niveis.every(Boolean)));
  assert.ok(catalogo.CARTAS.every((carta) => arte.ilustracao(carta.id).includes("<")));
  assert.equal(new Set(catalogo.CARTAS.map((carta) => carta.id)).size, 39);
});

test("valida o estado persistido", () => {
  assert.equal(assimilacoes.valido(undefined), true);
  assert.equal(assimilacoes.valido({ cartas: [{ id: catalogo.CARTAS[0].id, niveis: [1, 3] }] }), true);
  assert.equal(assimilacoes.valido({ cartas: [{ id: "inexistente", niveis: [] }] }), false);
  assert.equal(assimilacoes.valido({ cartas: [{ id: catalogo.CARTAS[0].id, niveis: [6] }] }), false);
  const carta = { id: catalogo.CARTAS[0].id, niveis: [] };
  assert.equal(assimilacoes.valido({ cartas: [carta, carta] }), false);
});

test("o limiar de 50% de Determinação é atingido ao cruzar a metade gasta", () => {
  assert.equal(assimilacoes.limiarAtingido(10, 6, 10), false);
  assert.equal(assimilacoes.limiarAtingido(10, 5, 10), true);
  assert.equal(assimilacoes.limiarAtingido(5, 3, 10), false);
  assert.equal(assimilacoes.limiarAtingido(6, 4, 10), true);
  assert.equal(assimilacoes.limiarAtingido(3, 8, 10), false);
});

test("o teste de assimilação indica o(s) tipo(s) de maior resultado", () => {
  const valores = [0.1, 0.9, 0.5];
  const teste = assimilacoes.rolarTeste(() => valores.shift());
  assert.equal(teste.resultados.length, 3);
  assert.equal(teste.tipos.length, 1);
  assert.equal(assimilacoes.rolarTeste(() => 0.5).tipos.length, 3);
});
