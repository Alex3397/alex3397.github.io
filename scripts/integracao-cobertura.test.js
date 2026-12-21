const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..");
const inventario = fs.readFileSync(path.join(raiz, "rpg", "solo", "INTEGRACAO.md"), "utf8").split("\n").filter((l) => l.startsWith("|"));
const soloHtml = fs.readFileSync(path.join(raiz, "rpg", "solo.html"), "utf8");
const modulos = fs.readdirSync(__dirname).filter((n) => n.endsWith(".js") && !n.endsWith(".test.js"))
  .filter((n) => /module\.exports/.test(fs.readFileSync(path.join(__dirname, n), "utf8")));

test("todo módulo puro com module.exports está no inventário de integração", () => {
  const faltando = modulos.filter((m) => !inventario.some((l) => l.includes(`\`${m}\``)));
  assert.deepEqual(faltando, [], "adicione estes módulos a rpg/solo/INTEGRACAO.md");
});

test("módulo que o solo.html não carrega precisa estar marcado como parcial, falta ou não se aplica", () => {
  const sem = modulos.filter((m) => !soloHtml.includes(`scripts/${m}`));
  const ruins = sem.filter((m) => !inventario.some((l) => l.includes(`\`${m}\``) && /não se aplica|falta|parcial/.test(l)));
  assert.deepEqual(ruins, []);
});

test("todo script citado no inventário existe", () => {
  const citados = new Set(inventario.flatMap((l) => [...l.matchAll(/`([\w-]+\.js)`/g)].map((m) => m[1])));
  const inexistentes = [...citados].filter((n) => !fs.existsSync(path.join(__dirname, n)) && !fs.existsSync(path.join(raiz, n)));
  assert.deepEqual(inexistentes, []);
});
