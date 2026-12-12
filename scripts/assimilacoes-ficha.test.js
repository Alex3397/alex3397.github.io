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

test("classifica cada dado como baixo, médio ou alto pela posição no dado", () => {
  assert.equal(assimilacoes.classificarDado(1, 2), "baixa");
  assert.equal(assimilacoes.classificarDado(2, 2), "alta");
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((valor) => assimilacoes.classificarDado(valor, 6)),
    ["baixa", "baixa", "media", "media", "alta", "alta"]);
  assert.throws(() => assimilacoes.classificarDado(7, 6));
});

test("o teste rola a quantidade de dados da ficha e mapeia faixas para tipos", () => {
  const valores = [0, 0.5, 0.99, 0];
  const rolagens = assimilacoes.rolarTeste([{ nome: "Emoção", lados: 8 }, { nome: "Aptidão", lados: 2 }], () => valores.shift());
  assert.equal(rolagens.length, 4);
  assert.deepEqual(rolagens.map((item) => item.tipo), ["inoportuna", "evolutiva", "adaptativa", "inoportuna"]);
});

test("a pilha separa involuntárias das escolhas e não repete nem sorteia cartas já possuídas", () => {
  const rolagens = ["baixa", "media", "alta", "media"].map((faixa) => ({ faixa, tipo: { baixa: "inoportuna", media: "evolutiva", alta: "adaptativa" }[faixa] }));
  const possuida = catalogo.CARTAS.find((carta) => carta.tipo === "evolutiva").id;
  const pilha = assimilacoes.montarPilha(rolagens, [possuida], Math.random);
  assert.equal(pilha.involuntarias.length, 1);
  assert.equal(pilha.escolhas.length, 3);
  const todas = [...pilha.involuntarias, ...pilha.escolhas.flatMap((escolha) => escolha.candidatas)];
  assert.equal(new Set(todas).size, todas.length);
  assert.ok(!todas.includes(possuida));
  pilha.escolhas.forEach((escolha) => assert.ok(escolha.candidatas.every((id) => catalogo.porId(id).tipo === escolha.tipo)));
});
