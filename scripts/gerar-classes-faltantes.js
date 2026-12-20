// Gera a progressão e as habilidades das classes listadas em `semArquivo` (rpg/progressao/arquetipos.json) com o gerador de classes.
// Uso: node scripts/gerar-classes-faltantes.js   (não sobrescreve arquivos existentes; a semente de cada classe é fixa)
const fs = require("node:fs");
const path = require("node:path");
const gerador = require("./gerador-classes.js");

const raiz = path.join(__dirname, "..", "rpg");
const pastaClasses = path.join(raiz, "progressao");
const pastaHabilidades = path.join(raiz, "equipamentos", "Habilidades");
const caminhoArquetipos = path.join(pastaClasses, "arquetipos.json");
const regras = JSON.parse(fs.readFileSync(caminhoArquetipos, "utf8"));
const escrever = (arquivo, dados) => fs.writeFileSync(arquivo, `${JSON.stringify(dados, null, 2)}\n`);

const existentes = new Set(fs.readdirSync(pastaHabilidades).map((f) => f.replace(/\.json$/, "")));
const pendentes = regras.semArquivo || [];
const geradas = [];
for (const classe of pendentes) {
  const tema = gerador.temas[classe];
  const arquivoClasse = path.join(pastaClasses, `${classe}.json`);
  if (!tema || fs.existsSync(arquivoClasse)) continue;
  const semente = [...classe].reduce((h, c) => Math.imul(h, 31) + c.charCodeAt(0), 7) >>> 0;
  const gerada = gerador.gerarClasse({ tema, semente, habilidades: 3, nomesUsados: new Set(existentes) });
  const arquivos = gerador.paraArquivos(gerada);
  for (const [nome, base] of Object.entries(arquivos.habilidades)) {
    existentes.add(nome);
    escrever(path.join(pastaHabilidades, `${nome}.json`), base);
  }
  escrever(arquivoClasse, arquivos.progressao);
  geradas.push(classe);
}
if (geradas.length) {
  regras.semArquivo = pendentes.filter((c) => !geradas.includes(c));
  if (!regras.semArquivo.length) delete regras.semArquivo;
  const texto = fs.readFileSync(caminhoArquetipos, "utf8");
  // Preserva a formatação do arquivo: só remove ou atualiza a linha de semArquivo.
  const linha = regras.semArquivo ? `  "semArquivo": ${JSON.stringify(regras.semArquivo)},\n` : "";
  fs.writeFileSync(caminhoArquetipos, texto.replace(/  "semArquivo": \[[^\]]*\],\n/, linha));
}
console.log(geradas.length ? `Classes geradas: ${geradas.join(", ")}` : "Nada a gerar.");
