const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const pasta = path.join(__dirname, "..", "rpg", "equipamentos", "Habilidades");

test("toda habilidade com dano ou cura tem alcance (0 a 100 casas), para poder ser usada no combate", () => {
  const faltam = [];
  for (const arquivo of fs.readdirSync(pasta).filter((f) => f.endsWith(".json"))) {
    const d = JSON.parse(fs.readFileSync(path.join(pasta, arquivo), "utf8"));
    if ((d.isDano || d.isCura) && !(Number.isInteger(d.alcance) && d.alcance >= 0 && d.alcance <= 100)) faltam.push(arquivo);
  }
  assert.deepEqual(faltam, []);
});
