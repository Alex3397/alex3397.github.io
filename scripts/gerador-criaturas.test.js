const test = require("node:test");
const assert = require("node:assert/strict");
const gerador = require("./gerador-criaturas.js");
const bestiario = require("./bestiario.js");

test("gera criaturas válidas de todos os tipos e níveis, repetindo pela semente", () => {
  for (const tipo of Object.keys(gerador.tipos)) {
    for (const nivel of [1, 5, 12, 30, 100]) {
      const c = gerador.gerarCriatura({ semente: 7 + nivel, nivel, tipo });
      assert.ok(bestiario.criaturaValida(c), `${tipo} nível ${nivel}`);
      assert.equal(c.tipo, tipo);
      assert.equal(c.vida, bestiario.calcularVida(c.nivel, c.atributos.fisico, c.pericias.vigor, c.pericias.sobrevivencia ?? 2));
      assert.deepEqual(gerador.gerarCriatura({ semente: 7 + nivel, nivel, tipo }), c);
      assert.match(gerador.imagemSvg(c), /^<svg[\s\S]*<\/svg>$/);
    }
  }
});

test("chefes têm fases válidas e a criatura entra no bestiário sem repetir id", () => {
  const inicial = require("../rpg/bestiario/criaturas.json");
  const lista = gerador.gerarVarias({ quantidade: 12, semente: 3, nivel: 10, chefe: true, ids: inicial.map((c) => c.id), nomesUsados: inicial.map((c) => c.nome) });
  assert.equal(new Set(lista.map((c) => c.id)).size, 12);
  for (const c of lista) {
    assert.equal(c.chefe, true);
    assert.ok(c.fases.length >= 2 && c.fases.length <= 3);
    assert.notEqual(gerador.imagemSvg(c, 0), gerador.imagemSvg(c, 1));
  }
  assert.doesNotThrow(() => bestiario.validar([...inicial, ...lista.map(({ semente, ...c }) => c)]));
});

test("criaturas não paranormais são válidas e ficam marcadas como comuns", () => {
  const comuns = Object.entries(gerador.tipos).filter(([, t]) => !t.paranormal).map(([k]) => k);
  assert.ok(comuns.length >= 4);
  for (const c of gerador.gerarVarias({ quantidade: 20, semente: 9, nivel: 6, paranormal: false })) {
    assert.ok(comuns.includes(c.tipo) && c.paranormal === false && bestiario.criaturaValida(c));
  }
  assert.equal(gerador.gerarCriatura({ semente: 1, paranormal: true }).paranormal, true);
});

test("chefes gerados com catálogo ganham recompensas válidas e fases com imagem própria", () => {
  const catalogo = require("../rpg/solo/loot-catalogo.json");
  const c = gerador.gerarCriatura({ semente: 11, nivel: 40, chefe: true, catalogo });
  assert.ok(c.recompensas.length >= 3);
  for (const r of c.recompensas) assert.ok(catalogo.some((i) => i.tipo === r.tipo && i.nome === r.nome));
  assert.equal(new Set(c.recompensas.map((r) => `${r.tipo}/${r.nome}`)).size, c.recompensas.length);
  assert.ok(bestiario.criaturaValida(c));
  assert.deepEqual(gerador.gerarCriatura({ semente: 11, nivel: 40, chefe: true, catalogo }), c);
  assert.equal(gerador.gerarCriatura({ semente: 11, nivel: 40, chefe: true }).recompensas, undefined);
  assert.equal(gerador.gerarCriatura({ semente: 11, nivel: 40, catalogo }).recompensas, undefined);
});
