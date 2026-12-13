const test = require("node:test");
const assert = require("node:assert/strict");
const fundoFicha = require("./fundo-ficha.js");

test("aceita fundos de imagem incorporada e fichas antigas, rejeitando URLs e conteúdo inseguro", () => {
  for (const fundo of [undefined, null, "data:image/png;base64,AAAA", "data:image/jpeg;base64,AABB", "data:image/webp;base64,AA=="]) {
    assert.equal(fundoFicha.valido(fundo), true);
  }
  for (const fundo of ["", "https://example.com/image.png", "data:image/svg+xml;base64,AAAA", 'data:image/png;base64,AA");color:red', 42]) {
    assert.equal(fundoFicha.valido(fundo), false);
  }
});

test("restaura o fundo anterior quando a remoção não puder ser salva", async () => {
  const botoes = Object.fromEntries([".escolher-fundo", ".remover-fundo", ".arquivo-fundo"].map((seletor) => [
    seletor, { addEventListener(tipo, funcao) { this[tipo] = funcao; } }
  ]));
  const propriedades = new Map();
  const classes = new Set();
  const superficie = {
    classList: { toggle(nome, ativo) { if (ativo) classes.add(nome); else classes.delete(nome); } },
    style: { setProperty(nome, valor) { propriedades.set(nome, valor); }, removeProperty(nome) { propriedades.delete(nome); } }
  };
  let mensagem = "";
  const fundo = fundoFicha.criar({
    raiz: { querySelector: (seletor) => botoes[seletor] },
    superficie,
    disponivel: () => true,
    salvar: async () => false,
    mostrarStatus: (texto) => { mensagem = texto; }
  });
  const imagem = "data:image/png;base64,AAAA";
  fundo.atualizar(imagem);
  await botoes[".remover-fundo"].click();
  assert.equal(fundo.obter(), imagem);
  assert.equal(classes.has("fundo-personalizado"), true);
  assert.equal(propriedades.get("--imagem-fundo-ficha"), `url("${imagem}")`);
  assert.match(mensagem, /Não foi possível salvar/);
});
