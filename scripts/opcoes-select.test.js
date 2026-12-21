const test = require("node:test");
const assert = require("node:assert/strict");
const opcoesSelect = require("./opcoes-select.js");

function falso(valor) {
  const opcoes = [];
  return {
    dataset: {}, value: valor, options: opcoes,
    replaceChildren(...nos) { opcoes.splice(0, opcoes.length, ...nos); }
  };
}
const op = (value, textContent, defaultSelected = false) => ({ value, textContent, defaultSelected });

test("só troca as opções quando o conteúdo muda e mantém a seleção", () => {
  const s = falso("b");
  assert.equal(opcoesSelect.atualizar(s, [op("a", "A"), op("b", "B")]), true);
  assert.equal(s.value, "b");
  const primeira = s.options[0];
  assert.equal(opcoesSelect.atualizar(s, [op("a", "A"), op("b", "B")]), false);
  assert.equal(s.options[0], primeira);
  assert.equal(opcoesSelect.atualizar(s, [op("a", "A"), op("b", "B2")]), true);
});
