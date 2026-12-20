const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const solo = require("./solo.js");

const fixo = (...valores) => { let i = 0; return () => valores[i++ % valores.length]; };

test("oráculo responde sim até o limite da chance e aplica a nuance do d6", () => {
  // d20 = 10 (0.45 -> 10), d6 = 1 (0.0)
  const r = solo.oraculo("cinquenta", fixo(0.45, 0));
  assert.deepEqual([r.d20, r.d6, r.sim, r.texto], [10, 1, true, "Sim, e…"]);
  const n = solo.oraculo("cinquenta", fixo(0.5, 0.99));
  assert.deepEqual([n.d20, n.d6, n.sim, n.texto], [11, 6, false, "Não, mas…"]);
  assert.equal(solo.oraculo("provavel", fixo(0, 0.5)).texto, "Sim");
  assert.throws(() => solo.oraculo("invalida"));
});

test("caos só afeta a cena quando o d10 é menor ou igual ao fator", () => {
  assert.equal(solo.testarCaos(5, fixo(0.5)).tipo, "normal");   // d10 = 6
  assert.equal(solo.testarCaos(5, fixo(0.4)).tipo, "alterada"); // d10 = 5
  assert.equal(solo.testarCaos(5, fixo(0.3)).tipo, "interrompida"); // d10 = 4
});

test("rolarTabela sorteia por entrada e por coluna", () => {
  const simples = solo.rolarTabela({ id: "t", nome: "T", entradas: ["a", "b"] }, fixo(0.99));
  assert.equal(simples.resultados[0].indice, 2);
  assert.equal(simples.texto, "b");
  const colunas = solo.rolarTabela({ id: "c", nome: "C", colunas: { x: ["1", "2"], y: ["3"] } }, fixo(0));
  assert.equal(colunas.texto, "x: 1 · y: 3");
  assert.throws(() => solo.rolarTabela({ id: "v", entradas: [] }));
});

test("todas as tabelas do repositório têm o número de entradas igual ao dado", () => {
  const pasta = path.join(__dirname, "..", "rpg", "solo", "tabelas");
  const arquivos = fs.readdirSync(pasta).filter((a) => a.endsWith(".json"));
  assert.ok(arquivos.length > 0);
  for (const arquivo of arquivos) {
    const tabela = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
    const lados = Number(tabela.dado.slice(1));
    const listas = tabela.entradas ? [tabela.entradas] : Object.values(tabela.colunas);
    for (const lista of listas) assert.equal(lista.length, lados, arquivo);
    assert.doesNotThrow(() => solo.rolarTabela(tabela));
  }
});

test("encerrar a cena ajusta o caos entre 1 e 9 e avança a cena", () => {
  let e = solo.novoEstado();
  e = solo.encerrarCena(e, false);
  assert.deepEqual([e.caos, e.cena], [6, 2]);
  e = { ...e, caos: 9 };
  assert.equal(solo.encerrarCena(e, false).caos, 9);
  assert.equal(solo.encerrarCena({ ...e, caos: 1 }, true).caos, 1);
});

test("diário registra, valida e exporta em Markdown", () => {
  let e = { ...solo.novoEstado(), titulo: "Teste", objetivo: "Achar a raiz" };
  e = solo.registrar(e, "oraculo", "  Sim, e…  ");
  e = solo.registrar(e, "nota", "   ");
  e = solo.adicionarItem(e, "npcs", "Maia");
  e = solo.adicionarItem(e, "npcs", "Maia");
  assert.equal(e.entradas.length, 1);
  assert.deepEqual(e.npcs, ["Maia"]);
  const md = solo.paraMarkdown(e);
  assert.match(md, /# Teste/);
  assert.match(md, /- \*\*Oráculo:\*\* Sim, e…/);
  assert.match(md, /## NPCs\n- Maia/);
  assert.throws(() => solo.validar({ ...e, caos: 12 }));
  assert.throws(() => solo.adicionarItem(e, "outra", "x"));
});
