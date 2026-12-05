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
  assert.equal(decoracao.children[0].src, "../rpg/rituais/otimizados/ritual-01.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "0deg");
  simbolos.sortear(elemento);
  assert.equal(elemento.children.length, 1);
  assert.equal(decoracao.children[0].src, "../rpg/rituais/otimizados/ritual-02.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "227deg");
});

test("o sorteio alcança o último símbolo da coleção", (t) => {
  t.mock.method(Math, "random", () => 0.999999);
  const elemento = popup(t);
  simbolos.sortear(elemento);
  assert.equal(elemento.children[0].children[0].src, "../rpg/rituais/otimizados/ritual-33.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "343deg");
});

test("sorteia um ritual da coleção para o fundo da ficha", (t) => {
  const elemento = popup(t);
  const aleatorio = t.mock.method(Math, "random", () => 0);
  simbolos.sortearFundo(elemento);
  assert.equal(elemento.style["--ritual-ficha"], 'url("../rpg/rituais/otimizados/ritual-01.webp")');
  aleatorio.mock.mockImplementation(() => 0.999999);
  simbolos.sortearFundo(elemento);
  assert.equal(elemento.style["--ritual-ficha"], 'url("../rpg/rituais/otimizados/ritual-33.webp")');
  assert.equal(elemento.children.length, 0);
});

test("tenta a imagem original quando a otimizada falha", (t) => {
  t.mock.method(Math, "random", () => 0);
  t.mock.method(console, "warn", () => {});
  t.mock.method(console, "error", () => {});
  const elemento = popup(t);
  simbolos.sortear(elemento);
  const ritual = elemento.children[0].children[0];
  ritual.onerror();
  assert.equal(ritual.src, "../rpg/rituais/colecao/ritual-01.svg");
  assert.equal(console.warn.mock.callCount(), 1);
  ritual.onerror();
  assert.equal(console.error.mock.callCount(), 1);
});
