const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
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
  assert.equal(decoracao.children[0].src, "../rpg/imagens/rituais/otimizados/ritual-01.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "0deg");
  simbolos.sortear(elemento);
  assert.equal(elemento.children.length, 1);
  assert.equal(decoracao.children[0].src, "../rpg/imagens/rituais/otimizados/ritual-02.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "227deg");
});

test("o sorteio alcança o último símbolo da coleção", (t) => {
  t.mock.method(Math, "random", () => 0.999999);
  const elemento = popup(t);
  simbolos.sortear(elemento);
  assert.equal(elemento.children[0].children[0].src, "../rpg/imagens/rituais/otimizados/ritual-33.webp");
  assert.equal(elemento.style["--matiz-simbolo-popup"], "343deg");
});

test("sorteia rituais distintos para cada cartão usando toda a coleção", (t) => {
  const aleatorio = t.mock.method(Math, "random", () => 0);
  assert.deepEqual(simbolos.sortearRituais(3), [0, 1, 2]);
  aleatorio.mock.mockImplementation(() => 0.999999);
  assert.deepEqual(simbolos.sortearRituais(3), [32, 31, 30]);
});

test("sorteia dois rituais diferentes da coleção para o fundo da ficha", (t) => {
  const elemento = popup(t);
  const aleatorio = t.mock.method(Math, "random", () => 0);
  simbolos.sortearFundo(elemento);
  assert.equal(elemento.style["--ritual-ficha-1"], 'url("../rpg/imagens/rituais/otimizados/ritual-01.webp")');
  assert.equal(elemento.style["--ritual-ficha-2"], 'url("../rpg/imagens/rituais/otimizados/ritual-02.webp")');
  aleatorio.mock.mockImplementation(() => 0.999999);
  simbolos.sortearFundo(elemento);
  assert.equal(elemento.style["--ritual-ficha-1"], 'url("../rpg/imagens/rituais/otimizados/ritual-33.webp")');
  assert.equal(elemento.style["--ritual-ficha-2"], 'url("../rpg/imagens/rituais/otimizados/ritual-32.webp")');
  assert.equal(elemento.children.length, 0);
});

test("evita os dois rituais anteriores ao reabrir a ficha", (t) => {
  t.mock.method(Math, "random", () => 0);
  const dados = new Map();
  const localStorage = {
    getItem: (chave) => dados.get(chave) || null,
    setItem: (chave, valor) => dados.set(chave, valor)
  };
  const codigo = fs.readFileSync(path.join(__dirname, "simbolos-popups.js"), "utf8");
  function abrirFicha() {
    const contexto = { module: { exports: {} }, localStorage, Math };
    vm.runInNewContext(codigo, contexto);
    const elemento = popup(t);
    contexto.module.exports.sortearFundo(elemento);
    return [elemento.style["--ritual-ficha-1"], elemento.style["--ritual-ficha-2"]];
  }
  const anterior = abrirFicha();
  const proximo = abrirFicha();
  assert.notEqual(proximo[0], proximo[1]);
  assert.ok(proximo.every((ritual) => !anterior.includes(ritual)));
});

test("alterna os sigilos do fundo sem alterar ou dividir os desenhos originais", () => {
  const diretorio = path.join(__dirname, "..", "rpg", "imagens", "rituais", "otimizados");
  const original = fs.readFileSync(path.join(diretorio, "letras-popup.svg"), "utf8");
  const usos = [...original.matchAll(/<use href="#s-([a-z])"[^>]*\/>/g)];
  const simbolos = [...original.matchAll(/<symbol id="s-([a-z])"[^>]*>[\s\S]*?<\/symbol>/g)];
  assert.equal(usos.length, 36);
  for (let grupo = 0; grupo < 2; grupo++) {
    const mascara = fs.readFileSync(path.join(diretorio, `letras-fundo-${grupo + 1}.svg`), "utf8");
    const selecionados = usos.filter((_, indice) => (indice + Math.floor(indice / 6)) % 2 === grupo);
    const letras = new Set(selecionados.map((uso) => uso[1]));
    assert.deepEqual([...mascara.matchAll(/<use href="#s-([a-z])"[^>]*\/>/g)].map((uso) => uso[0]),
      selecionados.map((uso) => uso[0]));
    assert.deepEqual([...mascara.matchAll(/<symbol id="s-([a-z])"[^>]*>[\s\S]*?<\/symbol>/g)].map((simbolo) => simbolo[0]),
      simbolos.filter((simbolo) => letras.has(simbolo[1])).map((simbolo) => simbolo[0]));
    assert.match(mascara, /viewBox="0 0 440 440"/);
  }
});

test("tenta a imagem original quando a otimizada falha", (t) => {
  t.mock.method(Math, "random", () => 0);
  t.mock.method(console, "warn", () => {});
  t.mock.method(console, "error", () => {});
  const elemento = popup(t);
  simbolos.sortear(elemento);
  const ritual = elemento.children[0].children[0];
  ritual.onerror();
  assert.equal(ritual.src, "../rpg/imagens/rituais/colecao/ritual-01.svg");
  assert.equal(console.warn.mock.callCount(), 1);
  ritual.onerror();
  assert.equal(console.error.mock.callCount(), 1);
});
