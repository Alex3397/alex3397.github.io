const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { gerar } = require("./gerar-papel-geradores.js");

test("a versão em papel dos geradores está atualizada com as tabelas", () => {
  const arquivo = fs.readFileSync(path.join(__dirname, "..", "rpg", "solo", "GERADORES-PAPEL.md"), "utf8");
  assert.equal(arquivo.replace(/\r\n/g, "\n"), gerar(), "rode: node scripts/gerar-papel-geradores.js");
  assert.match(arquivo, /Coluna estacao/);
});
