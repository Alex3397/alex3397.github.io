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

test("a pilha usa todos os dados: todas as cartas, inclusive as Inoportunas, vão para a pilha e as escolhas são parciais", () => {
  const tipos = { baixa: "inoportuna", media: "evolutiva", alta: "adaptativa" };
  const monta = (faixas, possuidas = []) => assimilacoes.montarPilha(faixas.map((faixa) => ({ faixa, tipo: tipos[faixa] })), possuidas, Math.random);
  const possuida = catalogo.CARTAS.find((carta) => carta.tipo === "evolutiva").id;
  const pilha = monta(["baixa", "media", "alta", "media", "alta", "media"], [possuida]);
  assert.equal(pilha.involuntarias.length, 1);
  assert.equal(pilha.pilha.length, 6);
  assert.equal(pilha.escolhas, 3);
  const todas = pilha.pilha;
  assert.ok(pilha.involuntarias.every((id) => todas.includes(id)));
  assert.equal(new Set(todas).size, todas.length);
  assert.ok(!todas.includes(possuida));
  assert.equal(monta(["media"]).escolhas, 1);
  assert.equal(monta(["media"]).pilha.length, 1);
  assert.equal(monta(Array(20).fill("media")).pilha.length, 12);
  assert.equal(monta(["baixa", "baixa"]).escolhas, 1);
  for (let dados = 2; dados <= 12; dados += 1) {
    const { pilha: cartas, escolhas } = monta(Array(dados).fill("alta"));
    assert.ok(escolhas >= 1 && escolhas < cartas.length);
  }
});
