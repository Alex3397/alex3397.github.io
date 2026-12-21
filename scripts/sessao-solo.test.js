const test = require("node:test");
const assert = require("node:assert/strict");
const solo = require("./solo.js");
const mundoSolo = require("./mundo-solo.js");
const downtimeSistema = require("./downtime-sistema.js");
const sessaoSolo = require("./sessao-solo.js");
const geradores = require("./geradores-solo.js");
const fs = require("node:fs");
const path = require("node:path");

const pasta = path.join(__dirname, "..", "rpg", "solo", "tabelas");
const tabelas = Object.fromEntries(fs.readdirSync(pasta).map((a) => [a.replace(".json", ""), JSON.parse(fs.readFileSync(path.join(pasta, a), "utf8"))]));

const deps = { solo, mundoSolo, downtimeSistema };
const config = require("../rpg/downtime/categorias.json");

test("a sessão completa faz ida e volta com diário, mundo e downtime", () => {
  const diario = solo.registrar(solo.novoEstado(), "nota", "Teste");
  const mundo = mundoSolo.novoMundo({ semente: 5, geradores, tabelas });
  const downtime = { ana: downtimeSistema.novoEstado("Ana", config) };
  const texto = sessaoSolo.empacotar({ diario, mundo, downtime }, deps);
  const volta = sessaoSolo.desempacotar(texto, deps);
  assert.equal(volta.diario.entradas.at(-1).texto, "Teste");
  assert.equal(volta.mundo.dia, mundo.dia);
  assert.equal(volta.downtime.ana.personagem, "Ana");
});

test("a sessão aceita partes opcionais e recusa arquivos inválidos sem aplicar nada", () => {
  assert.throws(() => sessaoSolo.empacotar({}, deps), /nada/);
  assert.throws(() => sessaoSolo.desempacotar("{", deps), /JSON/);
  assert.throws(() => sessaoSolo.desempacotar(JSON.stringify({ formato: "outro" }), deps), /sessão completa/);
  const bom = JSON.parse(sessaoSolo.empacotar({ diario: solo.novoEstado() }, deps));
  bom.mundo = { lixo: true };
  assert.throws(() => sessaoSolo.desempacotar(JSON.stringify(bom), deps));
  assert.deepEqual(Object.keys(sessaoSolo.desempacotar(JSON.stringify({ formato: sessaoSolo.formato, diario: solo.novoEstado() }), deps)), ["diario"]);
});
