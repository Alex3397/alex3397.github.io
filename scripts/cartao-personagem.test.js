const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const cartao = require("./cartao-personagem.js");
const retratoFicha = require("./retrato-ficha.js");
const fundoFicha = require("./fundo-ficha.js");

const deps = { retratoFicha, fundoFicha };

test("o cartão resume a ficha e calcula as barras e seus estados", () => {
  const c = cartao.montar({ identificacao: { nome: " Ana ", nivel: "3", classe: "Bardo", subclasse: "" }, recursos: { "vida-atual": "10", "vida-maxima": "40", "determinacao-atual": "0", "determinacao-maxima": "20" } }, deps);
  assert.equal(c.nome, "Ana");
  assert.equal(c.nivel, 3);
  assert.equal(c.vida.pct, 25);
  assert.equal(c.vida.estado, "critico");
  assert.equal(c.determinacao.estado, "zerado");
});

test("retrato e fundo inválidos são ignorados e o retrato antigo é convertido", () => {
  const base = { identificacao: { nome: "X", nivel: 1 } };
  assert.equal(cartao.montar({ ...base, retrato: "javascript:alert(1)" }, deps).retrato, null);
  assert.equal(cartao.montar({ ...base, retrato: "imagensPersonagens/x.png" }, deps).retrato, "imagens/npcs/x.png");
  assert.equal(cartao.montar({ ...base, fundo: "http://x/y.png" }, deps).fundo, null);
  assert.equal(cartao.montar(null, deps), null);
});

test("todas as fichas reais geram cartão sem lançar erro", () => {
  for (const pasta of ["personagens", "npcs"]) {
    const dir = path.join(__dirname, "..", "rpg", pasta);
    for (const arquivo of fs.readdirSync(dir).filter((a) => a.endsWith(".json"))) {
      const c = cartao.montar(JSON.parse(fs.readFileSync(path.join(dir, arquivo), "utf8")), deps);
      assert.ok(c.nome && c.vida.pct >= 0 && c.vida.pct <= 100, arquivo);
    }
  }
});
