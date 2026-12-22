const test = require("node:test");
const assert = require("node:assert/strict");
const regras = require("./vampiro-regras.js");

test("rolagem cancela sucessos com uns e distingue falha de falha crítica", () => {
  assert.equal(regras.resultado([1, 7, 5], 7).tipo, "falha");
  assert.equal(regras.resultado([1, 5, 6], 7).tipo, "falha crítica");
  assert.equal(regras.resultado([1, 10, 10], 8, true).sucessos, 3);
  assert.deepEqual(regras.resultado([1], 6, false, 1), { dados: [1], sucessos: 1, tipo: "sucesso" });
  assert.throws(() => regras.resultado([11], 6), /inválidos/);
});

test("valida fichas da edição e os limites dos recursos antes de importar", () => {
  const ficha = regras.novaFicha();
  assert.doesNotThrow(() => regras.validar(ficha));
  assert.throws(() => regras.validar({ ...ficha, sangue: 12 }), /inválida/);
  assert.throws(() => regras.validar({ ...ficha, vontade: { permanente: 2, atual: 3 } }), /inválida/);
  assert.throws(() => regras.validar({ ...ficha, sistema: "outro" }), /inválida/);
});
