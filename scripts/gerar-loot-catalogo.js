// Gera rpg/solo/loot-catalogo.json a partir de rpg/equipamentos (itens, armas e rituais). Uso: node scripts/gerar-loot-catalogo.js
const fs = require("node:fs");
const path = require("node:path");

const raiz = path.join(__dirname, "..", "rpg");
const pastas = [["Itens", "item"], ["Armas", "arma"], ["Rituais", "ritual"]];

function catalogo() {
  const itens = [];
  for (const [pasta, tipo] of pastas) {
    const dir = path.join(raiz, "equipamentos", pasta);
    for (const arquivo of fs.readdirSync(dir).filter((a) => a.endsWith(".json")).sort()) {
      const dados = JSON.parse(fs.readFileSync(path.join(dir, arquivo), "utf8"));
      if (typeof dados.nome !== "string" || !dados.nome.trim()) continue;
      itens.push({ tipo, nome: dados.nome.trim(), categoria: String(dados.categoria || "").trim(), descricao: String(dados.descricao || "").trim() });
    }
  }
  return itens;
}

if (require.main === module) {
  fs.writeFileSync(path.join(raiz, "solo", "loot-catalogo.json"), `${JSON.stringify(catalogo(), null, 2)}\n`);
}

module.exports = { catalogo };
