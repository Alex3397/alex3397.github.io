// Gera as versões otimizadas (WebP) da arte das cartas de Assimilação a partir das ilustrações SVG.
// Uso: NODE_PATH=<pasta com sharp> node scripts/gerar-arte-assimilacoes.js
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");
const arte = require("./assimilacoes-arte.js");
const catalogo = require("./assimilacoes-catalogo.js");

const PALETAS = {
  evolutiva: { c1: "#e8c25c", c2: "#c0273f", c3: "#4a0f1b", cw: "#fbeccd" },
  adaptativa: { c1: "#f2b84a", c2: "#b9772b", c3: "#4f2e10", cw: "#ffe9bf" },
  inoportuna: { c1: "#c3cbe0", c2: "#7a66b3", c3: "#272240", cw: "#e9ecf5" }
};
const TAMANHO = 256;
const saida = path.join(__dirname, "..", "rpg", "imagens", "assimilacoes", "otimizados");

const hex = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16));
const misturar = (a, b, p) => `rgb(${hex(a).map((v, i) => Math.round(v * p + hex(b)[i] * (1 - p))).join(",")})`;

function svg(id, p) {
  const estilo = `.f1{fill:${p.c1}}.f2{fill:${p.c2}}.f3{fill:${p.c3};stroke:${p.c1};stroke-opacity:.4;stroke-width:1}.fw{fill:${p.cw}}`
    + `.s1,.s2,.s3,.sw{fill:none;stroke-linecap:round;stroke-linejoin:round;stroke-width:3.2}`
    + `.s1{stroke:${p.c1}}.s2{stroke:${p.c2}}.s3{stroke:${misturar(p.c1, p.c2, 0.7)};stroke-width:2.2}.sw{stroke:${p.cw}}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${TAMANHO}" height="${TAMANHO}"><style>${estilo}</style>${arte.ilustracao(id)}</svg>`;
}

(async () => {
  fs.mkdirSync(saida, { recursive: true });
  for (const carta of catalogo.CARTAS) {
    const paleta = PALETAS[carta.tipo] || PALETAS.evolutiva;
    await sharp(Buffer.from(svg(carta.id, paleta))).webp({ quality: 85, effort: 6 }).toFile(path.join(saida, `${carta.id}.webp`));
  }
  console.log(`${catalogo.CARTAS.length} imagens geradas em ${saida}`);
})();
