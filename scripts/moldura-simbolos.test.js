const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("repete as letras para equilibrar a densidade e adiciona os rituais aos cantos", () => {
  let largura = 1200;
  let altura = 600;
  let atualizar;
  class Elemento {
    constructor() {
      this.children = [];
      this.attributes = {};
      this.style = { setProperty: (nome, valor) => { this[nome] = valor; } };
      this.classList = { add: (nome) => { this.classeAdicionada = nome; } };
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute(nome, valor) { this.attributes[nome] = valor; }
    get clientWidth() { return largura; }
    get clientHeight() { return altura; }
  }
  const moldura = new Elemento();
  const contexto = vm.createContext({
    ResizeObserver: class {
      constructor(callback) { atualizar = callback; }
      observe() {}
    },
    document: {
      querySelector: () => moldura,
      createElement: () => new Elemento()
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "moldura-simbolos.js"), "utf8"), contexto);
  assert.equal(moldura.classeAdicionada, "simbolos-completos");
  assert.equal(moldura.children.length, 8);
  const letras = "abcdefghijklmnopqrstuvwxyz".split("");
  const faixas = moldura.children.slice(0, 4);
  assert.deepEqual(faixas.map((faixa) => faixa.children.length), [52, 26, 52, 26]);
  for (const faixa of faixas) {
    assert.equal(faixa.attributes["aria-hidden"], "true");
    assert.deepEqual(faixa.children.slice(0, 26).map((imagem) => imagem.src), letras.map((letra) =>
      `../rpg/rituais/alfabeto/simbolo-${letra}.svg`));
  }
  assert.equal(faixas[0].children[26].src, faixas[0].children[0].src);
  for (const letra of letras) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", "rpg", "rituais", "alfabeto", `simbolo-${letra}.svg`)));
  }
  const rituais = moldura.children.slice(4);
  assert.deepEqual(rituais.map((ritual) => ritual.src), [1, 2, 3, 4].map((indice) =>
    `../rpg/rituais/otimizados/ritual-0${indice}.webp`));
  assert.ok(rituais.every((ritual) => ritual.attributes["aria-hidden"] === "true"));
  for (let indice = 1; indice <= 4; indice++) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", "rpg", "rituais", "otimizados", `ritual-0${indice}.webp`)));
  }

  largura = 600;
  altura = 1200;
  atualizar();
  assert.deepEqual(faixas.map((faixa) => faixa.children.length), [26, 52, 26, 52]);
});

test("atualiza as faixas ao redimensionar sem ResizeObserver", () => {
  let largura = 600;
  let atualizar;
  class Elemento {
    constructor() {
      this.children = [];
      this.style = { setProperty() {} };
      this.classList = { add() {} };
    }
    append(...filhos) { this.children.push(...filhos); }
    replaceChildren(...filhos) { this.children = filhos; }
    setAttribute() {}
    get clientWidth() { return largura; }
    get clientHeight() { return 600; }
  }
  const moldura = new Elemento();
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "moldura-simbolos.js"), "utf8"), {
    document: {
      querySelector: () => moldura,
      createElement: () => new Elemento()
    },
    window: { addEventListener: (evento, callback) => {
      assert.equal(evento, "resize");
      atualizar = callback;
    } }
  });
  largura = 1200;
  atualizar();
  assert.deepEqual(moldura.children.slice(0, 4).map((faixa) => faixa.children.length), [52, 26, 52, 26]);
});
