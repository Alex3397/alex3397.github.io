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

test("o limiar é atingido ao cruzar para 5% ou menos da Determinação", () => {
  assert.equal(assimilacoes.limiarAtingido(100, 6, 100), false);
  assert.equal(assimilacoes.limiarAtingido(100, 5, 100), true);
  assert.equal(assimilacoes.limiarAtingido(5, 2, 100), false);
  assert.equal(assimilacoes.limiarAtingido(6, 1, 100), true);
  assert.equal(assimilacoes.limiarAtingido(3, 8, 100), false);
});

test("cartas ganhas sobem um nível por vez até o máximo", () => {
  const id = catalogo.CARTAS[0].id;
  let estado = assimilacoes.adicionar(assimilacoes.vazio(), id);
  assert.deepEqual(estado.cartas[0].niveis, [1]);
  estado = assimilacoes.subirNivel(estado, id);
  assert.deepEqual(estado.cartas[0].niveis, [1, 2]);
  for (let i = 0; i < 6; i += 1) estado = assimilacoes.subirNivel(estado, id);
  assert.deepEqual(estado.cartas[0].niveis, [1, 2, 3, 4, 5]);
  assert.throws(() => assimilacoes.subirNivel(assimilacoes.vazio(), id));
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
  assert.equal(pilha.pilha.length, 11);
  assert.equal(pilha.escolhas, 3);
  const todas = pilha.pilha;
  assert.ok(pilha.involuntarias.every((id) => todas.includes(id)));
  assert.equal(new Set(todas).size, todas.length);
  assert.ok(!todas.includes(possuida));
  assert.equal(monta(["media"]).escolhas, 1);
  assert.equal(monta(["media"]).pilha.length, 2);
  assert.equal(monta(["baixa", "baixa"]).escolhas, 1);
  for (let dados = 2; dados <= 12; dados += 1) {
    const { pilha: cartas, escolhas } = monta(Array(dados).fill("alta"));
    assert.ok(escolhas >= 1 && escolhas < cartas.length);
  }
});

test("calcula bônus de perícias, dados e Vida máxima a partir das cartas, ignorando as condicionais sem ativação", () => {
  const estado = { cartas: [
    { id: "vigorosa", niveis: [1, 2, 3] },
    { id: "desgastada", niveis: [1] },
    { id: "pujante", niveis: [1] },
    { id: "silvestre", niveis: [1, 2] }
  ] };
  assert.deepEqual(assimilacoes.efeitos(estado), {
    pericias: { vigor: 4, atletismo: 6, luta: 2 },
    dados: { vigor: 1, atletismo: 1 },
    vida: 120
  });
  const ativado = assimilacoes.efeitos(estado, ["silvestre"]);
  assert.deepEqual([ativado.pericias.sobrevivencia, ativado.pericias.furtividade, ativado.dados.sobrevivencia], [4, 4, 1]);
});

test("bônus e penalidades de dado acumulam por nível e valem para as perícias de cada nível", () => {
  assert.deepEqual(assimilacoes.efeitos({ cartas: [{ id: "astuta", niveis: [1] }] }).dados, {});
  assert.deepEqual(assimilacoes.efeitos({ cartas: [{ id: "astuta", niveis: [1, 2] }] }).dados, { intuicao: 1, inspecionar: 1 });
  assert.deepEqual(assimilacoes.efeitos({ cartas: [{ id: "insegura", niveis: [1, 2] }] }).dados, { carisma: -1, enganacao: -1 });
  const maximo = assimilacoes.efeitos({ cartas: [{ id: "astuta", niveis: [1, 2, 3, 4, 5] }] });
  assert.deepEqual(maximo.dados, { intuicao: 3, inspecionar: 3 });
  assert.equal(maximo.pericias.intuicao, 10);
});

test("lista as cartas condicionais que citam as perícias da rolagem", () => {
  const estado = { cartas: [{ id: "anfibia", niveis: [1] }, { id: "astuta", niveis: [1] }, { id: "silvestre", niveis: [1] }] };
  assert.deepEqual(assimilacoes.condicionais(estado, ["furtividade"]).map((carta) => carta.id), ["anfibia", "silvestre"]);
  assert.deepEqual(assimilacoes.condicionais(estado, ["intuicao"]), []);
  assert.deepEqual(assimilacoes.condicionais(estado, ["atletismo"]).map((carta) => carta.id), ["anfibia"]);
});
