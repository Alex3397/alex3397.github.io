const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("redimensiona as faixas sem criar imagens individuais e adiciona os rituais aos cantos", () => {
  let largura = 1200;
  let altura = 600;
  let atualizar;
  class Elemento {
    constructor() {
      this.children = [];
      this.attributes = {};
      this.style = { setProperty: (nome, valor) => { this.style[nome] = valor; } };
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
  for (const faixa of faixas) {
    assert.equal(faixa.attributes["aria-hidden"], "true");
    assert.equal(faixa.children.length, 0);
  }
  assert.equal(moldura.style["--tamanho-sigilo"], "20px");
  for (const orientacao of ["horizontal", "vertical"]) {
    const imagem = fs.readFileSync(path.join(__dirname, "..", "rpg", "imagens", "rituais", "otimizados", `faixa-${orientacao}.svg`), "utf8");
    for (const letra of letras) assert.match(imagem, new RegExp(`<use href="#s-${letra}"`));
  }
  const rituais = moldura.children.slice(4);
  assert.deepEqual(rituais.map((ritual) => ritual.src), [1, 2, 3, 4].map((indice) =>
    `../rpg/imagens/rituais/otimizados/ritual-0${indice}.webp`));
  assert.ok(rituais.every((ritual) => ritual.attributes["aria-hidden"] === "true"));
  for (let indice = 1; indice <= 4; indice++) {
    assert.ok(fs.existsSync(path.join(__dirname, "..", "rpg", "imagens", "rituais", "otimizados", `ritual-0${indice}.webp`)));
  }

  largura = 260;
  altura = 1200;
  atualizar();
  assert.equal(moldura.style["--tamanho-sigilo"], "10px");
});

test("atualiza as faixas ao redimensionar sem ResizeObserver", () => {
  let largura = 600;
  let atualizar;
  class Elemento {
    constructor() {
      this.children = [];
      this.style = { setProperty: (nome, valor) => { this.style[nome] = valor; } };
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
  largura = 260;
  atualizar();
  assert.equal(moldura.style["--tamanho-sigilo"], "10px");
});

test("as máscaras preservam apenas os sigilos dourados e suas posições originais", () => {
  for (const orientacao of ["horizontal", "vertical"]) {
    const diretorio = path.join(__dirname, "..", "rpg", "imagens", "rituais", "otimizados");
    const original = fs.readFileSync(path.join(diretorio, `faixa-${orientacao}.svg`), "utf8");
    const mascara = fs.readFileSync(path.join(diretorio, `faixa-dourada-${orientacao}.svg`), "utf8");
    const simbolosOriginais = [...original.matchAll(/<symbol id="s-([a-z])"[^>]*>[\s\S]*?<\/symbol>/g)];
    const dourados = simbolosOriginais.filter((simbolo) => simbolo[0].includes('fill="#dfc06c"'));
    const simbolosMascara = [...mascara.matchAll(/<symbol id="s-([a-z])"[^>]*>[\s\S]*?<\/symbol>/g)];
    const usosOriginais = [...original.matchAll(/<use href="#s-([a-z])"[^>]*\/>/g)];
    const usosMascara = [...mascara.matchAll(/<use href="#s-([a-z])"[^>]*\/>/g)];
    assert.equal(dourados.length, 13);
    assert.deepEqual(simbolosMascara.map((simbolo) => simbolo[0]), dourados.map((simbolo) => simbolo[0]));
    assert.deepEqual(usosMascara.map((uso) => uso[0]), usosOriginais.filter((uso) =>
      dourados.some((simbolo) => simbolo[1] === uso[1])).map((uso) => uso[0]));
  }
});
