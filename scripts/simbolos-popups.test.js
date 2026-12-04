const test = require("node:test");
const assert = require("node:assert/strict");
const simbolos = require("./simbolos-popups.js");

test("sorteia símbolo e cor ao abrir sem repetir os anteriores no mesmo popup", (contexto) => {
  contexto.mock.method(Math, "random", () => 0);
  const propriedades = {};
  const popup = { style: { setProperty: (nome, valor) => { propriedades[nome] = valor; } } };
  simbolos.sortear(popup);
  assert.equal(propriedades["--simbolo-popup"], 'url("../rpg/rituais/colecao/ritual-01.svg")');
  assert.equal(propriedades["--matiz-simbolo-popup"], "0deg");
  simbolos.sortear(popup);
  assert.equal(propriedades["--simbolo-popup"], 'url("../rpg/rituais/colecao/ritual-02.svg")');
  assert.equal(propriedades["--matiz-simbolo-popup"], "227deg");
  simbolos.sortear(popup);
  assert.equal(propriedades["--simbolo-popup"], 'url("../rpg/rituais/colecao/ritual-01.svg")');
  assert.equal(propriedades["--matiz-simbolo-popup"], "0deg");
});

test("o sorteio alcança o último símbolo da coleção", (contexto) => {
  contexto.mock.method(Math, "random", () => 0.999999);
  const propriedades = {};
  simbolos.sortear({ style: { setProperty: (nome, valor) => { propriedades[nome] = valor; } } });
  assert.equal(propriedades["--simbolo-popup"], 'url("../rpg/rituais/colecao/ritual-33.svg")');
  assert.equal(propriedades["--matiz-simbolo-popup"], "343deg");
});

test("distribui mais letras em círculos maiores, com tamanhos crescentes", () => {
  const propriedades = {};
  simbolos.sortear({ style: { setProperty: (nome, valor) => { propriedades[nome] = valor; } } });
  const imagens = propriedades["--imagens-letras-popup"].split(", ");
  const posicoes = propriedades["--posicoes-letras-popup"].split(", ");
  const tamanhos = propriedades["--tamanhos-letras-popup"].split(", ");
  assert.equal(imagens.length, 126);
  assert.equal(posicoes.length, imagens.length);
  assert.equal(tamanhos.length, imagens.length);
  let anterior = { quantidade: 0, tamanho: 0 };
  for (let camada = 0; camada < 7; camada += 1) {
    const raio = 22 + camada * 4;
    // Recupera cada camada pela distância ao centro, tolerando o arredondamento das coordenadas CSS.
    const indices = posicoes.flatMap((posicao, indice) => {
      const [x, y] = posicao.split(" ").map(parseFloat);
      return Math.abs(Math.hypot(x - 50, y - 50) - raio) < 0.02 ? [indice] : [];
    });

    const tamanhosCamada = new Set(indices.map((indice) => parseFloat(tamanhos[indice])));
    assert.ok(indices.length > anterior.quantidade);
    assert.equal(tamanhosCamada.size, 1);
    const tamanho = [...tamanhosCamada][0];
    assert.ok(tamanho > anterior.tamanho);
    anterior = { quantidade: indices.length, tamanho };
  }
});

test("espalha símbolos de tamanhos variados por todo o fundo", () => {
  const propriedades = {};
  simbolos.sortear({ style: { setProperty: (nome, valor) => { propriedades[nome] = valor; } } });
  const imagens = propriedades["--imagens-espalhadas-popup"].split(", ");
  const posicoes = propriedades["--posicoes-espalhadas-popup"].split(", ");
  const tamanhos = propriedades["--tamanhos-espalhados-popup"].split(", ");
  assert.equal(imagens.length, 36);
  assert.equal(posicoes.length, imagens.length);
  assert.equal(tamanhos.length, imagens.length);
  const coordenadas = posicoes.map((posicao) => posicao.split(" ").map(parseFloat));
  assert.ok(coordenadas.some(([x, y]) => x < 15 && y < 15));
  assert.ok(coordenadas.some(([x, y]) => x > 80 && y > 80));
  assert.ok(new Set(tamanhos).size > 1);
});
