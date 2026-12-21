const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const gerador = require("./gerador-classes.js");

const habilidades = path.join(__dirname, "..", "rpg", "equipamentos", "Habilidades");

test("progressão gerada é repetível, numérica e segue a tabela por grau", () => {
  const efeitos = { dano: true, resistencia: true, pericia: true, atributo: true };
  const a = gerador.gerarProgressao({ efeitos, semente: 4, enfase: "equilibrada" });
  assert.deepEqual(a, gerador.gerarProgressao({ efeitos, semente: 4, enfase: "equilibrada" }));
  assert.deepEqual(Object.keys(a), ["10", "20", "30", "40", "50", "60", "70", "80", "90", "100"]);
  assert.deepEqual(a["10"], { bonusDano: 2, dificuldade: 3 });
  const soma = (campo) => Object.values(a).reduce((t, m) => t + (m[campo] || 0), 0);
  assert.deepEqual([soma("bonusDano"), soma("quantidadeDadosDano"), soma("passosTipoDados"), soma("dificuldade")], [18, 8, 5, 18]);
  assert.equal(a["10"].bonusCura, undefined);
});

test("passiva só ganha bônus de perícia e atributo, e nível a nível chega aos mesmos totais", () => {
  const passiva = gerador.gerarProgressao({ efeitos: { passiva: true } });
  assert.ok(Object.values(passiva).every((m) => Object.keys(m).every((k) => ["bonusPericia", "bonusAtributo"].includes(k))));
  const efeitos = { cura: true };
  const total = (m, campo) => Object.values(m).reduce((t, x) => t + (x[campo] || 0), 0);
  const fino = gerador.gerarProgressao({ efeitos, passo: 1, semente: 2, enfase: "equilibrada" });
  assert.ok(Object.keys(fino).every((n) => Number(n) >= 1 && Number(n) <= 100));
  assert.equal(total(fino, "bonusCura"), 18);
  assert.equal(total(fino, "quantidadeDadosCura"), 8);
  assert.throws(() => gerador.gerarProgressao({ passo: 7 }), /passo/);
});

test("classes geradas têm habilidades com base válida e nomes únicos", () => {
  for (const [id, tema] of Object.entries(gerador.temas)) {
    const classe = gerador.gerarClasse({ tema, semente: 9 });
    assert.equal(classe.classe, id);
    assert.equal(classe.habilidades.length, 3);
    assert.equal(new Set(classe.habilidades.map((h) => h.nome)).size, 3);
    const { progressao, habilidades: bases } = gerador.paraArquivos(classe);
    assert.equal(progressao.habilidades.length, 3);
    for (const base of Object.values(bases)) assert.ok(base.nome && typeof base.custo === "number" && base.resistencia && base.bonusAtributo);
  }
  const livre = gerador.gerarClasse({ semente: 5, habilidades: 4 });
  assert.deepEqual(livre, gerador.gerarClasse({ semente: 5, habilidades: 4 }));
  assert.ok(gerador.arquetipos.includes(livre.arquetipo) && livre.habilidades.length === 4);
  assert.throws(() => gerador.gerarClasse({ tema: { ...gerador.temas.lutador, arquetipo: "x" } }), /arquétipo/);
});

test("as classes que faltavam foram geradas com os arquivos de habilidade correspondentes", () => {
  for (const classe of Object.keys(gerador.temas)) {
    const dados = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "rpg", "progressao", `${classe}.json`), "utf8"));
    assert.equal(dados.classe, classe);
    for (const h of dados.habilidades) assert.ok(fs.existsSync(path.join(habilidades, `${gerador.normalizar(h.nome)}.json`)), h.nome);
  }
});
