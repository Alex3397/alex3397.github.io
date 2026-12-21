// Gera rpg/solo/GERADORES-PAPEL.md: as tabelas d12/d20 do solo em texto, para rolar os geradores com dados de verdade.
// Uso: node scripts/gerar-papel-geradores.js (o teste confere se o arquivo está atualizado).
const fs = require("node:fs");
const path = require("node:path");

const pasta = path.join(__dirname, "..", "rpg", "solo", "tabelas");
const receitas = [
  ["Calabouço", "Role `salas` (coluna do tema) para cada sala; `inimigos`, `armadilhas`, `enigmas`, `tesouros` e `sonhos` conforme o tipo da sala; o último é o chefe (`chefes`)."],
  ["Ruínas", "Role as colunas de `ruinas`: lugar, origem, estado e segredo."],
  ["Mundo dos sonhos", "Role as colunas de `mundo-sonhos`: camada, símbolo e guardião; use `sonhos` para a visão."],
  ["Localidade", "Role as colunas de `localidades`; depois `facoes`, `npcs` e `rumores` para o que há nela."],
  ["Facção", "Role `facoes` e as colunas de `faccoes-detalhes`."],
  ["NHP e servos", "Role as colunas de `nhps`: natureza, desejo e servos."],
  ["Criatura paranormal", "Role `inimigos` (ou escolha no bestiário) e as colunas de `criaturas-extras`: mutação, culto e marca."],
  ["NPC", "Role `nomes` (primeiro, sobrenome, apelido) e `npcs` (papel, atitude, segredo)."],
  ["Missão ou contrato", "Role as colunas de `missoes`: objetivo, complicação, recompensa e prazo."],
  ["Viagem", "Role as colunas de `viagem`: rota, encontro e descanso; `clima` e `perigos` se quiser mais."],
  ["Loot", "Role `tesouros`; o catálogo de itens fica fora das tabelas."],
  ["Reviravolta", "Role `reviravoltas` (e `nomes` para quem aparece)."],
  ["Campanha", "Role as colunas de `campanha`: ameaça e os três atos."]
];

function tabela(t) {
  const linhas = [`### ${t.nome} (\`${t.id}\`, ${t.dado})`, "", t.uso, ""];
  if (t.colunas) {
    const nomes = Object.keys(t.colunas);
    for (const nome of nomes) {
      linhas.push(`**Coluna ${nome}**`, "", ...t.colunas[nome].map((texto, i) => `${i + 1}. ${texto}`), "");
    }
  } else {
    linhas.push(...t.entradas.map((texto, i) => `${i + 1}. ${texto}`), "");
  }
  return linhas.join("\n");
}

function gerar() {
  const tabelas = fs.readdirSync(pasta).filter((n) => n.endsWith(".json")).sort().map((n) => JSON.parse(fs.readFileSync(path.join(pasta, n), "utf8")));
  return ["# Geradores no papel", "",
    "Cada gerador do site combina as tabelas abaixo. Role o dado indicado (d12 ou d20) e leia a linha de mesmo número; em tabelas com colunas, role uma vez por coluna. Arquivo gerado por `node scripts/gerar-papel-geradores.js`; não edite à mão.", "",
    "## Receitas", "", ...receitas.map(([nome, texto]) => `- **${nome}**: ${texto}`), "",
    "## Tabelas", "", ...tabelas.map(tabela)].join("\n");
}

if (require.main === module) {
  fs.writeFileSync(path.join(__dirname, "..", "rpg", "solo", "GERADORES-PAPEL.md"), gerar());
}
module.exports = { gerar };
