const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const validacao = require("./validacao-ficha-solo.js");
const simulacao = require("./simulacao-combate.js");
const combate = require("./combate-solo.js");

const raiz = path.join(__dirname, "..", "rpg");
const fichas = ["personagens", "npcs"].flatMap((pasta) => fs.readdirSync(path.join(raiz, pasta)).filter((a) => /^ficha-.*\.json$/.test(a))
  .map((a) => ({ nome: `${pasta}/${a}`, dados: JSON.parse(fs.readFileSync(path.join(raiz, pasta, a), "utf8")) })));

test("há fichas de personagens e NPCs para testar", () => {
  assert.ok(fichas.length >= 11);
});

for (const { nome, dados } of fichas) {
  test(`${nome}: válida, com ações resolvíveis e pronta para o combate`, () => {
    assert.equal(validacao.valida(dados), true);
    const fonte = { tipo: "Personagem", nome: dados.identificacao.nome, dados };
    const acoes = simulacao.listarAcoes(fonte);
    assert.ok(acoes.length > 0);
    const metade = () => 0.5;
    for (const acao of acoes) assert.doesNotThrow(() => simulacao.resolver(fonte, acao, metade), acao.nome);
    const c = combate.iniciar({
      jogador: { nome: fonte.nome, nivel: 1, vida: 20, vidaMaxima: 20, defesa: 0, iniciativa: 10 },
      inimigos: [{ tipo: "criatura", nome: "Alvo", nivel: 1, vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 1 }]
    });
    assert.ok(c.combatentes.length >= 2);
  });
}
