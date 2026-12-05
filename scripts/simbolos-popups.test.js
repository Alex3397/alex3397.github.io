const test = require("node:test");
const assert = require("node:assert/strict");
const simbolos = require("./simbolos-popups.js");

function popup(t) {
  class Elemento {
    constructor() {
      this.children = [];
      this.style = { setProperty(nome, valor) { this[nome] = valor; } };
    }
    append(...filhos) { this.children.push(...filhos); }
    setAttribute() {}
  }
  globalThis.document = { createElement: () => new Elemento() };
  t.after(() => { delete globalThis.document; });
  return new Elemento();
}

test("sorteia símbolo e cor sem recriar a decoração ou repetir o sorteio anterior", (t) => {
  t.mock.method(Math, "random", () => 0);
  const elemento = popup(t);
  simbolos.sortear(elemento);
  const decoracao = elemento.children[0];
  assert.equal(decoracao.children[0].src, "../rpg/rituais/colecao/ritual-01.svg");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "0deg");
  simbolos.sortear(elemento);
  assert.equal(elemento.children.length, 1);
  assert.equal(decoracao.children[0].src, "../rpg/rituais/colecao/ritual-02.svg");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "227deg");
});

test("o sorteio alcança o último símbolo da coleção", (t) => {
  t.mock.method(Math, "random", () => 0.999999);
  const elemento = popup(t);
  simbolos.sortear(elemento);
  assert.equal(elemento.children[0].children[0].src, "../rpg/rituais/colecao/ritual-33.svg");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "343deg");
});

test("distribui mais letras em círculos maiores, com tamanhos crescentes", (t) => {
  const elemento = popup(t);
  simbolos.sortear(elemento);
  const letras = elemento.children[0].children[1].children;
  assert.equal(letras.length, 126);
  let anterior = { quantidade: 0, tamanho: 0 };
  for (let camada = 0; camada < 7; camada += 1) {
    const raio = 22 + camada * 4;
    const grupo = letras.filter((letra) => Math.abs(Math.hypot(
      parseFloat(letra.style.left) - 50, parseFloat(letra.style.top) - 50
    ) - raio) < 0.02);
    const tamanhos = new Set(grupo.map((letra) => parseFloat(letra.style.width)));
    assert.ok(grupo.length > anterior.quantidade);
    assert.equal(tamanhos.size, 1);
    const tamanho = [...tamanhos][0];
    assert.ok(tamanho > anterior.tamanho);
    anterior = { quantidade: grupo.length, tamanho };
  }
});

test("espalha símbolos de tamanhos variados por todo o fundo", (t) => {
  const elemento = popup(t);
  simbolos.sortear(elemento);
  const letras = elemento.children[0].children.slice(2);
  assert.equal(letras.length, 36);
  assert.ok(letras.some((letra) => parseFloat(letra.style.left) < 15 && parseFloat(letra.style.top) < 15));
  assert.ok(letras.some((letra) => parseFloat(letra.style.left) > 80 && parseFloat(letra.style.top) > 80));
  assert.ok(new Set(letras.map((letra) => letra.style.width)).size > 1);
});
