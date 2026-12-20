// Cadastra no bestiário criaturas comuns (não paranormais) geradas por `gerador-criaturas.js`, sem sobrescrever as existentes.
// Uso: node scripts/gerar-criaturas-comuns.js [pastaDosSvg]  (os SVG servem de base para as imagens .webp em rpg/imagens/bestiario)
const fs = require("node:fs");
const path = require("node:path");
const gerador = require("./gerador-criaturas.js");
const bestiario = require("./bestiario.js");

const arquivo = path.join(__dirname, "..", "rpg", "bestiario", "criaturas.json");
const pastaSvg = process.argv[2];
const niveis = [2, 4, 7];
const lista = JSON.parse(fs.readFileSync(arquivo, "utf8"));
const comuns = Object.entries(gerador.tipos).filter(([, t]) => !t.paranormal).map(([chave]) => chave);
let adicionadas = 0;
comuns.forEach((tipo, i) => niveis.forEach((nivel, j) => {
  const criatura = gerador.gerarCriatura({ semente: 4100 + i * 31 + j * 7, nivel, tipo, ids: lista.map((c) => c.id), nomesUsados: lista.map((c) => c.nome) });
  if (pastaSvg) fs.writeFileSync(path.join(pastaSvg, `${criatura.id}.svg`), gerador.imagemSvg(criatura));
  const { semente, tipo: _, ...ficha } = criatura;
  lista.push({ ...ficha, imagem: `imagens/bestiario/${criatura.id}.webp` });
  adicionadas++;
}));
bestiario.validar(lista);
fs.writeFileSync(arquivo, `${JSON.stringify(lista, null, 2)}\n`);
console.log(`${adicionadas} criaturas comuns adicionadas.`);
