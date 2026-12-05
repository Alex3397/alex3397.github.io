const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function ambiente() {
  const contextoCanvas = new Proxy({}, { get: () => () => {} });
  const canvas = () => ({ style: {}, classList: { toggle() {} }, getContext: () => contextoCanvas });
  const area = { hidden: true, children: [], replaceChildren(...filhos) { this.children = filhos; } };
  const ficha = { parentElement: {}, getBoundingClientRect: () => ({ left: 0, right: 800, top: 0, bottom: 600 }) };
  const painel = { hidden: true, getBoundingClientRect: () => ({}) };
  const janela = { innerWidth: 800, innerHeight: 600, addEventListener() {}, removeEventListener() {} };
  const matematica = Object.create(Math);
  matematica.random = () => 0.125;
  let quadro;
  const observador = class { observe() {} disconnect() {} };
  const contexto = vm.createContext({
    window: janela, document: { createElement: canvas }, Math: matematica,
    ResizeObserver: observador, MutationObserver: observador,
    requestAnimationFrame: (funcao) => { quadro = funcao; return 1; }, cancelAnimationFrame() {},
    console
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "dado-3d.js"), "utf8"), contexto);
  const dados = Array.from({ length: 4 }, (_, indice) => ({ lados: 6, valor: 3, dano: indice === 3, canvas: canvas() }));
  const posicoes = () => area.children.map((item) => {
    const [, x, y] = /translate\(([-.\d]+)px, ([-.\d]+)px\)/.exec(item.style.transform);
    return [Number(x), Number(y), parseFloat(item.style.width)];
  });
  return { area, ficha, painel, janela, dados, posicoes, quadro: (instante) => quadro(instante) };
}

test("lança dados pelas quatro bordas e mantém as posições finais", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados, true, a);
  const [esquerda, direita, topo, base] = a.posicoes();
  assert.equal(esquerda[0], 0);
  assert.ok(Math.abs(direita[0] + direita[2] - 800) < 0.001);
  assert.equal(topo[1], 0);
  assert.ok(Math.abs(base[1] + base[2] - 600) < 0.001);
  a.quadro(1000);
  a.quadro(2800);
  const finais = a.posicoes();
  assert.ok(finais.every(([x, y, tamanho]) => x >= 0 && y >= 0 && x + tamanho <= 800 && y + tamanho <= 600));
  parar();
  assert.equal(a.area.children.length, 0);
});

test("mantém dados anteriores parados quando apenas o dano é animado", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados, true, { ...a, somenteDano: true });
  const inicio = a.posicoes();
  a.quadro(1000);
  a.quadro(2800);
  const fim = a.posicoes();
  assert.deepEqual(inicio.slice(0, 3), fim.slice(0, 3));
  assert.notDeepEqual(inicio[3], fim[3]);
  parar();
});
