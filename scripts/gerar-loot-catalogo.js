// Gera rpg/solo/loot-catalogo.json a partir de rpg/equipamentos (itens, armas e rituais). Uso: node scripts/gerar-loot-catalogo.js
const fs = require("node:fs");
const path = require("node:path");
const inventario = require("./inventario-ficha.js");

const raiz = path.join(__dirname, "..", "rpg");
const pastas = [["Itens", "item"], ["Armas", "arma"], ["Rituais", "ritual"]];

function catalogo() {
  const itens = [];
  for (const [pasta, tipo] of pastas) {
    const dir = path.join(raiz, "equipamentos", pasta);
    for (const arquivo of fs.readdirSync(dir).filter((a) => a.endsWith(".json")).sort()) {
      const dados = JSON.parse(fs.readFileSync(path.join(dir, arquivo), "utf8"));
      if (typeof dados.nome !== "string" || !dados.nome.trim()) continue;
      const entrada = { tipo, nome: dados.nome.trim(), categoria: String(dados.categoria || "").trim(), descricao: String(dados.descricao || "").trim() };
      // `recurso` é o item aceito pelo chão do repositório (rituais viram pergaminhos); imagens embutidas em base64 ficam de fora para não pesar.
      const modelo = typeof dados.imagem === "string" && dados.imagem.startsWith("data:") ? { ...dados, imagem: undefined } : dados;
      if (tipo === "ritual") {
        const pergaminho = { nome: `Pergaminho: ${modelo.nome.trim()}`, descricao: String(modelo.descricao || ""), peso: 0.1, largura: 1, altura: 1, ritual: JSON.parse(JSON.stringify(modelo)) };
        if (inventario.itemChaoValido("pergaminho", pergaminho)) entrada.recurso = { tipo: "pergaminho", item: pergaminho };
      } else if (inventario.itemChaoValido(tipo, modelo)) entrada.recurso = { tipo, item: JSON.parse(JSON.stringify(modelo)) };
      itens.push(entrada);
    }
  }
  return itens;
}

if (require.main === module) {
  fs.writeFileSync(path.join(raiz, "solo", "loot-catalogo.json"), `${JSON.stringify(catalogo(), null, 2)}\n`);
}

module.exports = { catalogo };
