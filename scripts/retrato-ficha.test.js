const test = require("node:test");
const assert = require("node:assert/strict");
const retrato = require("./retrato-ficha.js");

test("exporta retrato local como URL prevista sem alterar a ficha armazenada", () => {
  const ficha = { identificacao: { nome: "Thrain Forja Etérea" }, retrato: "data:image/png;base64,AAAA" };
  const resultado = retrato.paraExportacao(ficha);
  assert.equal(resultado.dados.retrato, "imagens/personagens/thrain-forja-eterea.png");
  assert.match(resultado.aviso, /coloque a imagem PNG/);
  assert.equal(ficha.retrato, "data:image/png;base64,AAAA");
  assert.equal(retrato.paraExportacao({ ...ficha, tipoFicha: "npc" }).dados.retrato, "imagens/npcs/thrain-forja-eterea.png");
  assert.throws(() => retrato.paraExportacao({ ...ficha, identificacao: { nome: "" } }), /nome/);
});

test("aceita URLs de retrato e fichas antigas sem aceitar URLs inseguras", () => {
  for (const valor of [null, "https://example.com/foto.png", "imagensPersonagens/lev.png", "imagens/npcs/lev.png",
    "imagens/personagens/heroina.png", "data:image/jpeg;base64,AAAA"]) {
    assert.equal(retrato.valido(valor), true);
  }
  for (const valor of ["javascript:alert(1)", "data:text/html;base64,AAAA", "../outra.png", "blob:local"]) {
    assert.equal(retrato.valido(valor), false);
  }
  const ficha = { identificacao: { nome: "Lev" }, retrato: "https://example.com/foto.png" };
  assert.equal(retrato.paraExportacao(ficha).dados.retrato, ficha.retrato);
  assert.equal(retrato.caminhoAtual("imagensPersonagens/lev.png"), "imagens/npcs/lev.png");
});
