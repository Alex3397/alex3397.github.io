const test = require("node:test");
const assert = require("node:assert/strict");
const furtividade = require("./furtividade-guardados.js");

test("guarda no máximo 6 dados de Furtividade e consome por posição", () => {
  let lista = [];
  for (let i = 1; i <= 6; i += 1) lista = furtividade.adicionar(lista, { lados: 6, valor: i });
  assert.throws(() => furtividade.adicionar(lista, { lados: 6, valor: 1 }));
  assert.deepEqual(furtividade.consumir(lista, 1).map((dado) => dado.valor), [1, 3, 4, 5, 6]);
  assert.throws(() => furtividade.consumir(lista, 6));
});

test("valida dados persistidos", () => {
  assert.equal(furtividade.valido(undefined), true);
  assert.equal(furtividade.valido([{ lados: 8, valor: 8 }]), true);
  assert.equal(furtividade.valido([{ lados: 8, valor: 9 }]), false);
  assert.equal(furtividade.valido([{ lados: 7, valor: 1 }]), false);
  assert.equal(furtividade.valido(Array(7).fill({ lados: 4, valor: 1 })), false);
});
