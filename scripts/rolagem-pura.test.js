const test = require("node:test");
const assert = require("node:assert/strict");
const pura = require("./rolagem-pura.js");

test("medo invalida apenas valores menores, preserva o original e não conta duas vezes", () => {
  const medo = pura.rolarMedo(() => 0.45);
  const dados = [{ lados: 20, valor: 9 }, { lados: 20, valor: 10 }, { lados: 20, valor: 11 }];
  pura.invalidarPeloMedo(dados, medo);
  pura.invalidarPeloMedo(dados, medo);
  assert.equal(medo.valor, 10);
  assert.equal(medo.invalidados, 1);
  assert.deepEqual(dados.map((d) => d.valor), [0, 10, 11]);
  assert.equal(dados[0].original, 9);
  assert.equal(dados[0].invalido, true);
});

test("rolarGrupos sorteia a quantidade ajustada com o aleatório injetado", () => {
  const grupos = pura.rolarGrupos([{ lados: 8, base: 2 }], 1, () => 0.5);
  assert.equal(grupos[0].quantidade, 3);
  assert.deepEqual(grupos[0].valores, [5, 5, 5]);
});

test("totalTeste dobra bônus no crítico, soma furtividade e respeita o mínimo", () => {
  const calculo = { total: 10, soma: 8, bonus: 2 };
  const r = pura.totalTeste({ calculo, maiorPasso: 8, parcelas: [{ nome: "x", valor: 3 }], critico: true, bonusFurtivo: 2 });
  assert.equal(r.total, 18);
  assert.match(r.texto, /× 2 \(crítico\)/);
  assert.equal(pura.totalTeste({ calculo, maiorPasso: 8, penalidade: 50, minimo: 0 }).total, 0);
});

test("rotuloAjuste descreve vantagem e desvantagem", () => {
  assert.match(pura.rotuloAjuste(3, 2, 3), /extra/);
  assert.match(pura.rotuloAjuste(1, 3, 2), /1 dado/);
  assert.equal(pura.rotuloAjuste(1, 2, 2), "");
});
