const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function ambiente(aleatorio = () => 0.5) {
  const copias = [];
  const contextoCanvas = new Proxy({}, { get: (_, nome) => nome === "drawImage"
    ? (...argumentos) => copias.push(argumentos) : () => {} });
  const canvas = () => ({ style: {}, classList: { toggle() {} }, getContext: () => contextoCanvas });
  const area = { hidden: true, children: [], replaceChildren(...filhos) { this.children = filhos; } };
  const ficha = { parentElement: {}, getBoundingClientRect: () => ({ left: 0, right: 800, top: 0, bottom: 600 }) };
  const painel = { hidden: true, getBoundingClientRect: () => ({}) };
  const janela = { innerWidth: 800, innerHeight: 600, addEventListener() {}, removeEventListener() {} };
  const matematica = Object.create(Math);
  matematica.random = aleatorio;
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
  return { area, ficha, painel, janela, dados, posicoes, copias, quadro: (instante) => quadro(instante) };
}

test("lança dados pelas laterais e pela base, sem lançar pelo topo", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados, true, a);
  const [direita, base, esquerda] = a.posicoes();
  assert.ok(Math.abs(direita[0] + direita[2] - 800) < 0.001);
  assert.ok(Math.abs(base[1] + base[2] - 600) < 0.001);
  assert.equal(esquerda[0], 0);
  assert.ok(a.posicoes().every(([, y]) => y > 0));
  a.quadro(1000);
  a.quadro(2800);
  const finais = a.posicoes();
  assert.ok(finais.every(([x, y, tamanho]) => x >= 0 && y >= 0 && x + tamanho <= 800 && y + tamanho <= 600));
  parar();
  assert.equal(a.area.children.length, 0);
});

test("não mede novamente a ficha em cada quadro da animação", () => {
  const a = ambiente();
  const medir = a.ficha.getBoundingClientRect;
  let medicoes = 0;
  a.ficha.getBoundingClientRect = () => { medicoes++; return medir(); };
  const parar = a.janela.animarDados3D(a.dados, true, a);
  const inicial = medicoes;
  a.quadro(1000);
  a.quadro(1016);
  a.quadro(1032);
  assert.equal(medicoes, inicial);
  parar();
});

test("dados colidem entre si e invertem a direção", () => {
  let chamada = 0;
  const a = ambiente(() => chamada++ === 0 ? 0.1 : 0.5);
  const parar = a.janela.animarDados3D(a.dados.slice(0, 2), true, a);
  a.quadro(1000);
  a.quadro(1350);
  const antes = a.posicoes();
  a.quadro(1500);
  const depois = a.posicoes();
  assert.ok(depois[0][0] < antes[0][0]);
  assert.ok(depois[1][0] > antes[1][0]);
  const distancia = Math.hypot(depois[1][0] - depois[0][0], depois[1][1] - depois[0][1]);
  assert.ok(distancia >= depois[0][2] * 0.8 - 1);
  parar();
});

test("dados ricocheteiam nas bordas da tela", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados.slice(0, 1), true, a);
  a.quadro(1000);
  a.quadro(1800);
  const antes = a.posicoes()[0][0];
  a.quadro(2100);
  const depois = a.posicoes()[0][0];
  assert.ok(depois > antes);
  parar();
});

test("limite responsivo reduz o tamanho usado na animação e nas colisões", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados.slice(0, 1), true, { ...a, tamanhoMaximo: () => 76 });
  assert.equal(a.posicoes()[0][2], 76 * 0.76);
  a.quadro(1000);
  a.quadro(2800);
  const [x, y, tamanho] = a.posicoes()[0];
  assert.ok(x >= 0 && y >= 0 && x + tamanho <= 800 && y + tamanho <= 600);
  parar();
});

test("evita que os dados fiquem atrás do painel de resultados", () => {
  let chamada = 0;
  const a = ambiente(() => chamada++ === 0 ? 0.8 : 0.5);
  a.painel.hidden = false;
  a.painel.getBoundingClientRect = () => ({ left: 0, right: 360, top: 360, bottom: 600 });
  const parar = a.janela.animarDados3D(a.dados.slice(0, 1), true, a);
  a.quadro(1000);
  a.quadro(2800);
  const [x, y, tamanho] = a.posicoes()[0];
  assert.ok(x >= 360 || y + tamanho <= 360);
  parar();
});

test("mantém dados anteriores parados quando apenas o dano é animado", () => {
  const a = ambiente();
  const parar = a.janela.animarDados3D(a.dados, true, { ...a, somenteDano: true });
  const inicio = a.posicoes();
  a.quadro(1000);
  assert.equal(a.copias.length, 4);
  a.quadro(2800);
  assert.equal(a.copias.length, 5);
  const fim = a.posicoes();
  assert.deepEqual(inicio.slice(0, 3), fim.slice(0, 3));
  assert.notDeepEqual(inicio[3], fim[3]);
  parar();
});

test("limita o custo do efeito crítico e interrompe sua animação ao limpar", () => {
  let limpezas = 0;
  let tracos = 0;
  let medicoes = 0;
  let quadro;
  let cancelado = false;
  const contextoCanvas = {
    setTransform() {}, clearRect() { limpezas++; }, beginPath() {}, moveTo() {}, lineTo() {},
    stroke() { tracos++; }, fillRect() {},
    createRadialGradient() { return { addColorStop() {} }; }
  };
  const tela = { getContext: () => contextoCanvas, remove() { this.removida = true; } };
  const area = {
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    append(elemento) { this.filho = elemento; }
  };
  const ficha = { style: { transform: "scale(1)" } };
  const janela = { devicePixelRatio: 3 };
  const contexto = vm.createContext({
    window: janela, document: { createElement: () => tela }, Math,
    requestAnimationFrame: (funcao) => { quadro = funcao; return 1; },
    cancelAnimationFrame: () => { cancelado = true; }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "dado-3d.js"), "utf8"), contexto);
  const parar = janela.iniciarRaiosCritico(area, [{
    x: 200, y: 200, raio: 40, cor: "255, 205, 70",
    posicao: () => { medicoes++; return { x: 200, y: 200, raio: 40 }; }
  }], ficha);

  assert.equal(tela.width, 800);
  assert.equal(tela.height, 600);
  quadro(1000);
  quadro(1016);
  assert.equal(limpezas, 2);
  assert.equal(ficha.style.transform, "scale(1)");
  tracos = 0;
  quadro(2000);
  assert.ok(tracos > 0 && tracos < 150);
  assert.equal(medicoes, 3);
  const ultimoQuadro = quadro;
  parar();
  assert.ok(cancelado);
  assert.ok(tela.removida);
  assert.equal(ficha.style.transform, "scale(1)");
  ultimoQuadro(2040);
  assert.equal(limpezas, 3);
});

test("não inicia o efeito crítico quando movimento reduzido está ativado", () => {
  const contexto = vm.createContext({
    window: { matchMedia: () => ({ matches: true }) },
    document: { createElement() { throw new Error("não deve criar canvas"); } },
    Math
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "dado-3d.js"), "utf8"), contexto);
  const parar = contexto.window.iniciarRaiosCritico({ append() {} }, [{ x: 0, y: 0 }]);
  assert.equal(typeof parar, "function");
  parar();
});
