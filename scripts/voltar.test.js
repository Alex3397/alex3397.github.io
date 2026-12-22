const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const codigo = fs.readFileSync(path.join(__dirname, "voltar.js"), "utf8");

function navegar(pathname, search = "") {
  let controle;
  const grupo = { prepend: (elemento) => { controle = elemento; } };
  const contexto = {
    URLSearchParams,
    location: { pathname, search },
    history: { length: 1, back() {} },
    document: {
      querySelectorAll: () => [grupo],
      createElement: (tag) => ({ tag, addEventListener() {} })
    }
  };
  vm.runInNewContext(codigo, contexto);
  return controle;
}

test("ficha principal retorna ao bestiário no lugar de página anterior", () => {
  const link = navegar("/rpg/criatura.html");
  assert.equal(link.tag, "a");
  assert.equal(link.href, "bestiario.html");
  assert.equal(link.textContent, "Voltar ao bestiário");
});

test("cada fase tem link para a fase anterior", () => {
  const faseDois = navegar("/rpg/criatura.html", "?id=sarkoth&fase=2");
  assert.equal(faseDois.href, "criatura.html?id=sarkoth");
  assert.equal(faseDois.textContent, "← Fase anterior");

  const faseTres = navegar("/rpg/criatura.html", "?id=sarkoth&fase=3");
  assert.equal(faseTres.href, "criatura.html?id=sarkoth&fase=2");
});

test("o editor continua usando o botão de página anterior", () => {
  const botao = navegar("/rpg/criatura-editar.html");
  assert.equal(botao.tag, "button");
  assert.equal(botao.textContent, "← Página anterior");
});
