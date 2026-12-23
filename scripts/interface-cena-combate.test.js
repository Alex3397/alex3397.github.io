// Teste da cena de combate no jsdom: a página usa a grade hexagonal e os turnos automáticos do combate solo.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");

const raiz = path.join(__dirname, "..");
const scripts = ["combate-solo", "cena-combate", "progressao-ficha", "equipamentos-ficha", "inventario-ficha", "progressao-classes", "rolagem-pura",
  "propriedades-equipamento", "consequencias-rpg", "simulacao-combate", "equipamento-solo", "interface-mapa-solo", "itens-combate", "persistentes-combate", "interface-cena-combate"];

async function abrir(criaturas = [{ id: "vigia", nome: "Vigia", vida: 8, nivel: 1, armadura: 0 }], cenaSalva, telaLarga = false) {
  const html = fs.readFileSync(path.join(raiz, "rpg", "cena-combate.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true });
  const { window } = dom;
  if (telaLarga) {
    Object.defineProperty(window.document.documentElement, "clientWidth", { value: 1200 });
    window.innerWidth = 1200;
    window.innerHeight = 600;
  }
  window.structuredClone = structuredClone;
  let salva = cenaSalva;
  const removidas = [];
  const ficha = { identificacao: { nome: "Luna", nivel: 1 }, retrato: "imagens/personagens/luna.png",
    recursos: { "vida-atual": "300", "vida-maxima": "500", "determinacao-atual": "4", "determinacao-maxima": "5" },
    habilidades: [{ nome: "Escudo", detalhes: { nome: "Escudo", persistente: true, custo: "2", bonusArmadura: 1 } }, { nome: "Foco", detalhes: { nome: "Foco", persistente: true, custo: "1" } }],
    inventario: { mochila: { nome: "Mochila", equipado: true, itens: [{ tipo: "item", quantidade: 1, item: { nome: "Ataduras", categoria: "cura", descricao: "", empilhavel: true } }] } } };
  window.armazenamentoFichas = {
    async listar() { return [{ id: "luna", nome: "Luna" }]; },
    async ler(id) { return id === "cena-combate-local-v3" ? salva : ficha; },
    async salvar(id, valor) { salva = structuredClone(valor); },
    async remover(id) { removidas.push(id); if (id === "cena-combate-local-v3") salva = undefined; },
    novoId: (() => { let n = 0; return () => `id-${++n}`; })()
  };
  window.fetch = async () => ({ ok: true, json: async () => criaturas });
  window.confirm = () => true;
  const contexto = dom.getInternalVMContext();
  for (const nome of scripts) {
    let codigo = fs.readFileSync(path.join(__dirname, `${nome}.js`), "utf8");
    if (nome === "interface-cena-combate") codigo = codigo.replace("  function mostrarRolagem(r, alvoNome, aplicado = []) {",
      "  window.mostrarRolagemTeste = mostrarRolagem;\n  function mostrarRolagem(r, alvoNome, aplicado = []) {");
    new vm.Script(codigo, { filename: nome }).runInContext(contexto);
  }
  await new Promise((resolver) => setTimeout(resolver, 20));
  return { window, document: window.document, salva: () => salva, ficha, contexto, removidas };
}

function zoomDaCamera(document) {
  const transform = document.getElementById("combate-mundo").style.transform;
  return Number(/scale\(([-.\d]+)\)/.exec(transform)?.[1] || 1);
}

test("cena mostra o dado de medo e o valor original dos dados anulados", async () => {
  const aberta = await abrir();
  try {
    const r = vm.runInContext(`simulacaoCombate.resolver(
      { tipo: "Criatura", nome: "Vigia", dados: { nivel: 1, atributos: { fisico: 4 }, pericias: {} },
        penalidades: { medo: true } },
      { nome: "Teste", tipo: "Teste", atributo: "fisico" }, () => 0.45)`, aberta.contexto);
    aberta.window.animarDados3D = (cenas) => { aberta.window.cenasTeste = cenas; return () => {}; };
    aberta.window.mostrarRolagemTeste(r, "");
    const texto = aberta.document.getElementById("resultado-dados").textContent;
    assert.match(texto, /Dado de medo \(d20\): 10/);
    assert.match(texto, /2 \(anulado pelo medo; vale 0\)/);
    assert.ok(aberta.window.cenasTeste.some((cena) => cena.lados === 4 && cena.valor === 2));
  } finally { aberta.window.close(); }
});

function simularLayoutCamera({ window, document }) {
  const grade = document.getElementById("combate-grade");
  const mundo = document.getElementById("combate-mundo");
  Object.defineProperties(grade, { clientWidth: { value: 800 }, clientHeight: { value: 500 } });
  const zoom = () => zoomDaCamera(document);
  const colunas = () => Number(grade.style.getPropertyValue("--colunas"));
  const altura = () => mundo.querySelectorAll(".combate-linha").length;
  Object.defineProperties(mundo, {
    offsetWidth: { get: () => 800 },
    offsetHeight: { get: () => 800 * (altura() * 0.866 + 0.289) / colunas() }
  });
  window.Element.prototype.getBoundingClientRect = function () {
    const deslocamento = /translate\(([-.\d]+)px, ([-.\d]+)px\)/.exec(mundo.style.transform);
    const left = deslocamento ? Number(deslocamento[1]) : 0;
    const top = deslocamento ? Number(deslocamento[2]) : 0;
    if (this === mundo) return { left, top, width: mundo.offsetWidth * zoom(), height: mundo.offsetHeight * zoom() };
    if (this.classList.contains("combate-hex")) {
      const x = Number(this.dataset.x);
      const y = Number(this.dataset.y);
      const largura = mundo.offsetWidth * zoom() / colunas();
      return { left: left + (x + (y % 2) * 0.5) * largura, top: top + y * 0.866 * largura,
        width: largura, height: largura * 1.1548 };
    }
    return { left: 0, top: 0, width: 800, height: 500 };
  };
  const timer = window.setTimeout.bind(window);
  window.setTimeout = (fn, tempo, ...args) => timer(fn, [200, 300, 400].includes(tempo) ? 0 : tempo, ...args);
  let relogio = 0;
  window.requestAnimationFrame = (fn) => timer(() => fn(relogio += 200), 0);
  window.cancelAnimationFrame = (id) => window.clearTimeout(id);
}

async function esperarCondicao(condicao) {
  for (let i = 0; i < 500; i++) {
    if (condicao()) return;
    await new Promise((resolver) => setTimeout(resolver, 10));
  }
  assert.fail("A animação não chegou à etapa esperada.");
}

test("amplia batalha salva para tela larga preservando posições e obstáculos", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", dados: { nome: "Vigia", nivel: 1 }, vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }],
    obstaculos: [{ x: 5, y: 5, tipo: "parede" }] });
  const original = structuredClone(combate);
  const aberta = await abrir(undefined, { versao: 3, cenario: "", grade: { largura: 16, altura: 12 }, combate }, true);
  try {
    assert.ok(aberta.salva().grade.largura > 16);
    assert.ok(aberta.salva().grade.largura >= 36);
    assert.equal(aberta.salva().grade.altura, 18);
    assert.deepEqual(aberta.salva().combate, original);
    assert.equal(aberta.document.querySelectorAll("#combate-grade .combate-hex").length,
      aberta.salva().grade.largura * aberta.salva().grade.altura, aberta.document.getElementById("status-cena").textContent);
  } finally { aberta.window.close(); }
});

test("amplia mapa antigo pequeno ao reabrir mesmo sem medidas da tela", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }],
    obstaculos: [{ x: 5, y: 5, tipo: "parede" }] });
  combate.terrenos = [{ x: 4, y: 4, tipo: "neon" }];
  const original = structuredClone(combate);
  for (const largura of [16, 40]) {
    const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false,
      rituais: [1, 2, 3, 4, 5], grade: { largura, altura: 12 }, combate });
    try {
      const novaLargura = Math.max(36, largura);
      assert.deepEqual(aberta.salva().grade, { largura: novaLargura, altura: 18 });
      assert.deepEqual(aberta.salva().combate, original);
      assert.equal(aberta.document.querySelectorAll("#combate-grade .combate-hex").length, novaLargura * 18);
    } finally { aberta.window.close(); }
  }
});

test("reabre mapa antigo maior sem cortar combatentes, terreno ou obstáculos", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(64, 25);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }],
    obstaculos: [{ x: 62, y: 24, tipo: "parede" }] });
  combate.combatentes[1].x = 63;
  combate.combatentes[1].y = 24;
  combate.terrenos = [{ x: 63, y: 24, tipo: "neon" }];
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 64, altura: 25 }, combate }, true);
  try {
    assert.deepEqual(aberta.salva().grade, { largura: 64, altura: 25 });
    const hex = aberta.document.querySelector('#combate-grade [data-x="63"][data-y="24"]');
    assert.equal(hex.dataset.combatenteId, "inimigo-1");
    assert.equal(hex.dataset.terreno, "neon");
    assert.ok(aberta.document.querySelector('#combate-grade [data-x="62"][data-y="24"]').classList.contains("combate-parede"));
  } finally { aberta.window.close(); }
});

test("destaca apenas destinos alcançáveis, inclusive terreno difícil e cobertura", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10, movimento: 2 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.obstaculos = [{ x: 5, y: 4, tipo: "dificil" }, { x: 5, y: 4, tipo: "cobertura" },
    { x: 4, y: 5, tipo: "cobertura" }, { x: 3, y: 4, tipo: "parede" }];
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    const hex = (x, y) => aberta.document.querySelector(`#combate-grade [data-x="${x}"][data-y="${y}"]`);
    assert.ok(hex(5, 4).classList.contains("combate-alcance"));
    assert.ok(hex(5, 4).classList.contains("combate-dificil"));
    assert.ok(!hex(5, 4).classList.contains("combate-cobertura"));
    assert.match(hex(5, 4).getAttribute("aria-label"), /custo 2/);
    assert.ok(hex(4, 5).classList.contains("combate-alcance"));
    assert.ok(!hex(3, 4).classList.contains("combate-alcance"));
    assert.ok(!hex(12, 4).classList.contains("combate-alcance"));
    assert.ok(!hex(4, 4).classList.contains("combate-alcance"));
  } finally { aberta.window.close(); }
  const comMenosMovimento = structuredClone(combate);
  comMenosMovimento.movido = 1;
  comMenosMovimento.combatentes[1].x = 4;
  comMenosMovimento.combatentes[1].y = 3;
  const outra = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate: comMenosMovimento });
  try {
    assert.ok(!outra.document.querySelector('#combate-grade [data-x="5"][data-y="4"]').classList.contains("combate-alcance"));
    assert.ok(outra.document.querySelector('#combate-grade [data-x="4"][data-y="5"]').classList.contains("combate-alcance"));
    assert.ok(!outra.document.querySelector('#combate-grade [data-x="4"][data-y="3"]').classList.contains("combate-alcance"));
  } finally { outra.window.close(); }
});

test("reutiliza hexágonos inalterados e atualiza os selecionados", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    const hex = (x, y) => aberta.document.querySelector(`#combate-grade [data-x="${x}"][data-y="${y}"]`);
    const destino = hex(5, 4);
    const distante = hex(30, 15);
    destino.click();
    assert.equal(hex(30, 15), distante);
    assert.ok(hex(5, 4).classList.contains("combate-pendente"));
    aberta.document.querySelector("#combate-balao-movimento .secundario").click();
    assert.equal(hex(30, 15), distante);
    assert.ok(!hex(5, 4).classList.contains("combate-pendente"));
    assert.equal(aberta.document.querySelector(".sigilos-arena"), null);
  } finally { aberta.window.close(); }
});

test("mostra a área de uma aura ativa usando o centro e o raio do combate", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.auras = [{ origemId: combate.combatentes[0].id, rodadas: 2, recemCriada: true,
    acao: { nome: "Aura de teste", area: 2 }, resolucao: { efeitos: [] } }];
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    const hex = (x, y) => aberta.document.querySelector(`#combate-grade [data-x="${x}"][data-y="${y}"]`);
    assert.ok(hex(4, 4).classList.contains("combate-aura"));
    assert.ok(hex(5, 4).classList.contains("combate-aura"));
    assert.match(hex(5, 4).getAttribute("aria-label"), /Aura de teste/);
    assert.ok(!hex(6, 4).classList.contains("combate-aura"));
  } finally { aberta.window.close(); }
});

test("miniatura da criatura usa o tamanho da fase atual sem bloquear cliques no mapa", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({ jogador: { nome: "Sarkoth", tipo: "criatura", tamanho: 2, dados: { tamanho: 2 },
    imagem: "imagens/bestiario/sarkoth.webp", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: "Alvo", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    const hex = aberta.document.querySelector('[data-combatente-id="jogador"]');
    assert.equal(aberta.document.querySelectorAll('[data-combatente-id="jogador"]').length, 3);
    assert.equal(hex.dataset.tamanho, "2");
    assert.match(hex.getAttribute("aria-label"), /tamanho 2/);
    const mini = aberta.document.querySelector(".combate-miniatura-grande");
    assert.equal(mini.style.getPropertyValue("--tamanho"), "2");
    assert.match(mini.textContent, /T2/);
  } finally { aberta.window.close(); }
});

test("restaura batalha antiga, reposiciona sobreposição e avisa", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({ jogador: { nome: "Sarkoth", tipo: "criatura", dados: { tamanho: 2 },
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: "Alvo", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  delete combate.tamanhos;
  combate.combatentes[0].x = 5;
  combate.combatentes[0].y = 4;
  combate.combatentes[1].x = 6;
  combate.combatentes[1].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    assert.equal(aberta.salva().combate.tamanhos, 1);
    assert.equal(aberta.document.querySelectorAll('[data-combatente-id="jogador"]').length, 3);
    assert.match(aberta.document.getElementById("status-cena").textContent, /reposicionados/);
  } finally { aberta.window.close(); }
});

test("posiciona o balão acima do hexágono quando falta espaço abaixo", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    const { window, document } = aberta;
    window.Element.prototype.getBoundingClientRect = function () {
      if (this.classList.contains("combate-hex")) return { left: 140, top: 160, right: 160, bottom: 180, width: 20, height: 20 };
      return { left: 0, top: 0, right: 300, bottom: 200, width: 300, height: 200 };
    };
    Object.defineProperty(window.HTMLElement.prototype, "offsetWidth", { configurable: true, get() { return this.classList.contains("balao-ativacao") ? 100 : 0; } });
    Object.defineProperty(window.HTMLElement.prototype, "offsetHeight", { configurable: true, get() { return this.classList.contains("balao-ativacao") ? 100 : 0; } });
    document.querySelector('#combate-grade [data-x="5"][data-y="4"]').click();
    assert.equal(document.getElementById("combate-balao-movimento").style.top, "54px");
  } finally { aberta.window.close(); }
});

test("anima movimento pelo caminho disponível e aguarda antes de liberar os controles", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10, movimento: 4 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.obstaculos = [{ x: 5, y: 4, tipo: "parede" }];
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    let terminar;
    let quadros;
    aberta.window.Element.prototype.getBoundingClientRect = function () {
      const x = Number(this.dataset.x || 0);
      const y = Number(this.dataset.y || 0);
      return { left: x * 100 + (y % 2) * 50, top: y * 75, width: 100, height: 100 };
    };
    aberta.window.Element.prototype.animate = function (frames) {
      quadros = frames;
      return { finished: new Promise((resolver) => { terminar = resolver; }) };
    };
    aberta.document.querySelector('#combate-grade [data-x="6"][data-y="4"]').click();
    assert.ok(aberta.document.getElementById("combate-balao-movimento").classList.contains("anima-entrada"));
    aberta.document.querySelector("#combate-balao-movimento button.principal").click();
    await new Promise((resolver) => setTimeout(resolver, 20));
    assert.ok(quadros.length >= 4);
    assert.ok(!quadros.some((q) => q.transform.includes("translate(100px, 0px)")));
    assert.ok(aberta.document.querySelector(".animacao-miniatura"));
    assert.equal(aberta.document.getElementById("combate-turno").disabled, true);
    terminar();
    await new Promise((resolver) => setTimeout(resolver, 20));
    assert.equal(aberta.document.querySelector(".animacao-miniatura"), null);
    assert.equal(aberta.document.getElementById("combate-turno").disabled, false);
    assert.equal(aberta.salva().combate.combatentes[0].x, 6);
  } finally { aberta.window.close(); }
});

test("câmera aproxima, acompanha o movimento e retorna à visão geral sem antecipar o estado final", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10, movimento: 4 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    simularLayoutCamera(aberta);
    const mundo = aberta.document.getElementById("combate-mundo");
    let terminar;
    aberta.window.Element.prototype.animate = function () {
      assert.equal(this.parentElement, mundo);
      return { finished: new Promise((resolver) => { terminar = resolver; }) };
    };
    aberta.document.querySelector('#combate-grade [data-x="6"][data-y="4"]').click();
    aberta.document.querySelector("#combate-balao-movimento button.principal").click();
    await esperarCondicao(() => terminar);
    const zoomFoco = zoomDaCamera(aberta.document);
    const inicio = mundo.style.transform;
    assert.ok(zoomFoco > 1);
    assert.equal(aberta.salva().combate.combatentes[0].x, 6);
    assert.equal(mundo.querySelector('[data-combatente-id="jogador"]').dataset.x, "4");
    await esperarCondicao(() => mundo.style.transform !== inicio);
    terminar();
    await esperarCondicao(() => !aberta.document.getElementById("combate-turno").disabled);
    assert.equal(mundo.querySelector('[data-combatente-id="jogador"]').dataset.x, "6");
    assert.ok(zoomDaCamera(aberta.document) < zoomFoco);
  } finally { aberta.window.close(); }
});

test("controle manual interrompe a câmera automática até o fim da sequência", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10, movimento: 4 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    simularLayoutCamera(aberta);
    let terminar;
    let quadros;
    aberta.window.Element.prototype.animate = (frames) => {
      quadros = frames;
      return { finished: new Promise((resolver) => { terminar = resolver; }) };
    };
    aberta.document.querySelector('#combate-grade [data-x="6"][data-y="4"]').click();
    aberta.document.querySelector("#combate-balao-movimento button.principal").click();
    await esperarCondicao(() => terminar);
    assert.ok(quadros.every((quadro) => quadro.transform.includes("translate(")));
    aberta.document.getElementById("camera-mais").click();
    const zoomManual = zoomDaCamera(aberta.document);
    const posicaoManual = aberta.document.getElementById("combate-mundo").style.transform;
    terminar();
    await esperarCondicao(() => !aberta.document.getElementById("combate-turno").disabled);
    assert.equal(zoomDaCamera(aberta.document), zoomManual);
    assert.equal(aberta.document.getElementById("combate-mundo").style.transform, posicaoManual);
  } finally { aberta.window.close(); }
});

test("a câmera mostra a visão geral entre turnos automáticos de unidades diferentes", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [5, 4].map((iniciativa) => ({ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa })) });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: true, combate });
  try {
    simularLayoutCamera(aberta);
    const zooms = [];
    const observador = new aberta.window.MutationObserver(() => zooms.push(zoomDaCamera(aberta.document)));
    observador.observe(aberta.document.getElementById("combate-mundo"), { attributes: true, attributeFilter: ["style"] });
    const acoes = [];
    aberta.window.Element.prototype.animate = function () {
      acoes.push(zooms.length);
      return { finished: Promise.resolve() };
    };
    vm.runInContext(`combateSolo.turnoAutomatico = (c, opcoes) => {
      opcoes.observar({ tipo: "acao", estado: c, acao: { tipo: "Arma" }, alvoId: "jogador" });
      return { ...c, agiu: true };
    };`, aberta.contexto);
    aberta.document.getElementById("combate-turno").click();
    await esperarCondicao(() => acoes.length === 2);
    await esperarCondicao(() => !aberta.document.getElementById("combate-turno").disabled);
    const intervalo = zooms.slice(acoes[0], acoes[1]);
    assert.ok(Math.min(...intervalo) < zooms[acoes[0] - 1]);
    assert.ok(zooms[acoes[1] - 1] > Math.min(...intervalo));
    observador.disconnect();
  } finally { aberta.window.close(); }
});

test("ocultar a página durante o foco não deixa a batalha bloqueada", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    simularLayoutCamera(aberta);
    let quadroSolicitado = false;
    aberta.window.requestAnimationFrame = () => { quadroSolicitado = true; return 1; };
    aberta.window.Element.prototype.animate = () => ({ finished: new Promise(() => {}) });
    aberta.document.querySelector('#combate-grade [data-x="5"][data-y="4"]').click();
    aberta.document.querySelector("#combate-balao-movimento button.principal").click();
    await esperarCondicao(() => quadroSolicitado);
    Object.defineProperty(aberta.document, "hidden", { value: true, configurable: true });
    aberta.document.dispatchEvent(new aberta.window.Event("visibilitychange"));
    await esperarCondicao(() => !aberta.document.getElementById("combate-turno").disabled);
    assert.equal(aberta.salva().combate.combatentes[0].x, 5);
    assert.equal(aberta.document.querySelector(".animacao-miniatura"), null);
  } finally { aberta.window.close(); }
});

test("movimento reduzido dispensa animação sem alterar o resultado", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    simularLayoutCamera(aberta);
    aberta.document.getElementById("camera-centro").click();
    let animacoes = 0;
    const zoomInicial = zoomDaCamera(aberta.document);
    aberta.window.matchMedia = () => ({ matches: true });
    aberta.window.Element.prototype.animate = () => { animacoes++; };
    aberta.document.querySelector('#combate-grade [data-x="5"][data-y="4"]').click();
    aberta.document.querySelector("#combate-balao-movimento button.principal").click();
    await new Promise((resolver) => setTimeout(resolver, 20));
    assert.equal(animacoes, 0);
    assert.equal(zoomDaCamera(aberta.document), zoomInicial);
    assert.equal(aberta.salva().combate.combatentes[0].x, 5);
  } finally { aberta.window.close(); }
});

test("ação escolhida contra um alvo produz efeito visual depois de salva", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.combatentes[1].x = 5;
  combate.combatentes[1].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    let animacoes = 0;
    aberta.window.Element.prototype.animate = function () {
      if (this.classList.contains("animacao-efeito")) animacoes++;
      return { finished: Promise.resolve() };
    };
    aberta.document.querySelector("#combate-grade .combate-inimigo").click();
    assert.ok(aberta.document.getElementById("combate-balao-alvo").classList.contains("anima-entrada"));
    const acao = [...aberta.document.querySelectorAll("#combate-balao-alvo .balao-acoes button")].find((b) => !b.disabled);
    assert.ok(acao);
    acao.click();
    await new Promise((resolver) => setTimeout(resolver, 30));
    assert.equal(animacoes, 1);
    assert.equal(aberta.salva().combate.agiu, true);
  } finally { aberta.window.close(); }
});

test("turnos automáticos reproduzem movimento e ação na ordem escolhida", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.combatentes[1].x = 8;
  combate.combatentes[1].y = 4;
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: true, combate });
  try {
    const animacoes = [];
    const posicoes = [];
    aberta.window.Element.prototype.animate = function () {
      animacoes.push(this.classList.contains("animacao-miniatura") ? "movimento" : "acao");
      posicoes.push(aberta.document.querySelector('[data-combatente-id="inimigo-1"]').dataset.x);
      return { finished: Promise.resolve() };
    };
    vm.runInContext(`combateSolo.turnoAutomatico = (c, opcoes) => {
      opcoes.observar({ tipo: "movimento", estado: c, destino: { x: 7, y: 4 } });
      const movido = combateSolo.mover(c, 7, 4);
      opcoes.observar({ tipo: "acao", estado: movido, acao: { tipo: "Arma" }, alvoId: "jogador" });
      return { ...movido, agiu: true };
    };`, aberta.contexto);
    aberta.document.getElementById("combate-turno").click();
    await new Promise((resolver) => setTimeout(resolver, 40));
    assert.deepEqual(animacoes, ["movimento", "acao"]);
    assert.deepEqual(posicoes, ["8", "7"]);
    assert.equal(aberta.salva().combate.combatentes[1].x, 7);
  } finally { aberta.window.close(); }
});

test("conclusão de conjuração também produz efeito visual", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  let combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.combatentes[1].x = 5;
  combate.combatentes[1].y = 4;
  combate = motor.usarAcao(combate, "inimigo-1",
    { nome: "Raio", tipo: "Habilidade", pericia: "bruxaria", alcanceTexto: "10", tempoAtivacao: 2 },
    { efeitos: [{ tipo: "dano", valor: 4 }] });
  combate = motor.finalizarTurno(motor.finalizarTurno(combate));
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    let animacoes = 0;
    aberta.window.Element.prototype.animate = function () {
      if (this.classList.contains("animacao-efeito")) animacoes++;
      return { finished: Promise.resolve() };
    };
    aberta.document.getElementById("combate-turno").click();
    await new Promise((resolver) => setTimeout(resolver, 30));
    assert.equal(animacoes, 1);
    assert.equal(aberta.salva().combate.combatentes[1].vida, 76);
  } finally { aberta.window.close(); }
});

test("pincel de terreno modifica o mapa e mantém os rituais ao reabrir", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    const rituais = aberta.salva().rituais;
    assert.equal(rituais.length, 5);
    assert.equal(aberta.document.querySelector(".sigilos-arena"), null);
    aberta.document.getElementById("editar-terreno").click();
    assert.ok([...aberta.document.querySelectorAll("#combate-grade .combate-hex")].every((hex) => hex.dataset.terreno));
    aberta.document.getElementById("tipo-terreno").value = "neon";
    aberta.document.querySelector('#combate-grade [data-x="4"][data-y="4"]').click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    aberta.document.getElementById("tipo-terreno").value = "parede";
    aberta.document.querySelector('#combate-grade [data-x="4"][data-y="4"]').click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(aberta.salva().combate.obstaculos.find((o) => o.x === 4 && o.y === 4)?.tipo, "parede");
    const tipo = aberta.document.getElementById("tipo-terreno");
    tipo.value = "cobertura";
    tipo.dispatchEvent(new aberta.window.Event("change"));
    assert.equal(aberta.document.getElementById("campo-tamanho-parede").hidden, false);
    aberta.document.getElementById("tamanho-parede").value = "2";
    aberta.document.querySelector('#combate-grade [data-x="5"][data-y="4"]').click();
    await esperarCondicao(() => aberta.salva().combate.obstaculos.some((o) => o.x === 5 && o.y === 4 && o.tipo === "cobertura" && o.tamanho === 2));
    const reaberta = await abrir(undefined, aberta.salva());
    try {
      assert.deepEqual(reaberta.salva().rituais, rituais);
      assert.ok(reaberta.document.querySelector('#combate-grade [data-x="4"][data-y="4"]').classList.contains("combate-parede"));
      assert.equal(reaberta.document.querySelector('#combate-grade [data-x="4"][data-y="4"]').dataset.terreno, "neon");
      assert.match(reaberta.document.querySelector('#combate-grade [data-x="5"][data-y="4"]').getAttribute("aria-label"), /cobertura.*tamanho 2/);
    } finally { reaberta.window.close(); }
  } finally { aberta.window.close(); }
});

test("morrendo restaurado aparece e pode ser selecionado como alvo", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const base = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Caído", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  const combate = motor.usarAcao(base, "inimigo-1",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "100" }, { efeitos: [{ tipo: "dano", valor: 5 }] });
  const alvo = combate.combatentes[1];
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate: { ...combate, agiu: false } });
  try {
    const hex = aberta.document.querySelector(`#combate-grade [data-x="${alvo.x}"][data-y="${alvo.y}"]`);
    assert.match(hex.getAttribute("aria-label"), /Caído.*morrendo/);
    hex.click();
    assert.match(aberta.document.getElementById("combate-balao-alvo").textContent, /Caído/);
    assert.equal(aberta.salva().combate.combatentes[1].morrendo, true);
  } finally { aberta.window.close(); }
});

test("item selecionado no alvo cura aliado morrendo após confirmação", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const inicial = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 10 },
    aliados: [{ nome: "Caído", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 5 }],
    inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, iniciativa: 1 }]
  });
  const combate = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 4, y: 4 }
    : x.id === "aliado-1" ? { ...x, x: 5, y: 4, vida: 0, morrendo: true } : x) };
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    const { document, salva } = aberta;
    document.querySelector('#combate-grade [data-x="5"][data-y="4"]').click();
    const item = [...document.querySelectorAll("#combate-balao-alvo button")].find((b) => /Ataduras/.test(b.textContent));
    assert.ok(item);
    assert.equal(item.disabled, false);
    item.click();
    assert.equal(salva().combate.combatentes[1].vida, 0);
    [...document.querySelectorAll("#combate-balao-alvo button")].find((b) => b.textContent === "Confirmar uso").click();
    await esperarCondicao(() => salva().combate.combatentes[1].vida > 0);
    assert.equal(salva().combate.combatentes[1].morrendo, undefined);
    assert.equal(salva().combate.combatentes[0].usados["mochila:Ataduras"], 1);
  } finally { aberta.window.close(); }
});

test("IA de aliado usa item da ficha para socorrer personagem morrendo", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const inicial = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 20 },
    aliados: [{ nome: "Socorrista", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 10 }],
    inimigos: [{ nome: "Vigia", tipo: "criatura", dados: { nome: "Vigia" }, vida: 8, vidaMaxima: 8, defesa: 0, iniciativa: 5 }]
  });
  const combate = { ...inicial, combatentes: inicial.combatentes.map((x) => x.id === "jogador" ? { ...x, x: 5, y: 4, vida: 0, morrendo: true }
    : x.id === "aliado-1" ? { ...x, x: 3, y: 4 } : { ...x, x: 12, y: 4 }) };
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: true,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    aberta.window.Math.random = () => 0.5;
    aberta.document.getElementById("combate-turno").click();
    await esperarCondicao(() => aberta.salva().combate.combatentes[0].vida > 0);
    const [jogador, socorrista] = aberta.salva().combate.combatentes;
    assert.equal(jogador.morrendo, undefined);
    assert.equal(socorrista.usados["mochila:Ataduras"], 1);
  } finally { aberta.window.close(); }
});

test("turno e ordem de participante estabilizado são preservados ao reabrir", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const base = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 10 },
    inimigos: [{ nome: "Caído", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 5 }]
  });
  let combate = motor.usarAcao(base, "inimigo-1",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "100" }, { efeitos: [{ tipo: "dano", valor: 5 }] });
  combate = motor.finalizarTurno(combate);
  combate = motor.resolverTesteMorte(combate, "inimigo-1", { teste: { total: 2, critico: false }, dados: [{ tipo: "teste", valor: 2 }] }, 20);
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    assert.equal(aberta.salva().combate.turno, combate.turno);
    assert.match(aberta.document.getElementById("ordem").textContent, /Caído/);
    assert.match(aberta.document.getElementById("status-combatentes").textContent, /Caído.*estabilizado/);
  } finally { aberta.window.close(); }
});

test("IA e observador aguardam teste manual no turno de NPC morrendo", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const base = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 10 },
    inimigos: [{ nome: "Caído", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 5 }] });
  let combate = motor.usarAcao(base, "inimigo-1",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "100" }, { efeitos: [{ tipo: "dano", valor: 5 }] });
  combate = motor.finalizarTurno(combate);
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: true, observador: true,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    assert.equal(aberta.salva().combate.turno, combate.turno);
    assert.match(aberta.document.getElementById("status-cena").textContent, /Físico \+ Vigor/);
    aberta.document.getElementById("combate-observador").click();
    await esperarCondicao(() => !aberta.salva().observador && !aberta.document.getElementById("combate-turno").disabled);
    assert.equal(aberta.document.getElementById("combate-turno").disabled, false);
    aberta.document.getElementById("combate-turno").click();
    await esperarCondicao(() => aberta.salva().combate.turno !== combate.turno);
  } finally { aberta.window.close(); }
});

test("botão da cena rola e salva teste de morte com dificuldade progressiva", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const base = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, iniciativa: 10 },
    inimigos: [{ nome: "Caído", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 5 }] });
  let combate = motor.usarAcao(base, "inimigo-1",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "100" }, { efeitos: [{ tipo: "dano", valor: 5 }] });
  combate = motor.finalizarTurno(combate);
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false,
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    vm.runInContext(`equipamentoSolo.resolver = (fonte, acao) => ({ autor: fonte.nome, acao,
      teste: { total: 15, soma: 15, bonusPasso: 0, critico: false, indices: [0] },
      dados: [{ tipo: "teste", valor: 15, lados: 20, rotulo: "Físico", critico: false }], partes: [], efeitos: [] });`, aberta.contexto);
    assert.equal(aberta.document.getElementById("teste-morte").hidden, false);
    aberta.document.getElementById("teste-morte").click();
    await esperarCondicao(() => aberta.salva().combate.combatentes[1].consequencias?.dificuldadeMorte === 12);
    assert.match(aberta.document.getElementById("resultado-dados").textContent, /15 contra 10, sucesso/);
    await esperarCondicao(() => !aberta.document.getElementById("teste-morte").disabled);
    aberta.document.getElementById("teste-morte").click();
    await esperarCondicao(() => aberta.salva().combate.combatentes[1].consequencias?.dificuldadeMorte === 14);
    assert.match(aberta.salva().combate.historico.at(-1), /15 contra 12, sucesso/);
  } finally { aberta.window.close(); }
});

test("após a morte do controlado, outras equipes continuam e podem ser controladas", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const base = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 5, vidaMaxima: 5, defesa: 0, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", tipo: "criatura", dados: { nome: "Vigia" }, vida: 20, vidaMaxima: 20, defesa: 0, iniciativa: 20 },
      { nome: "Terceiro", tipo: "criatura", dados: { nome: "Terceiro" }, equipe: "equipe-3", vida: 20, vidaMaxima: 20, defesa: 0, iniciativa: 5 }] });
  let combate = motor.usarAcao(base, "jogador",
    { nome: "Tiro", tipo: "Arma", alcanceTexto: "100" }, { efeitos: [{ tipo: "dano", valor: 5 }] });
  combate = motor.finalizarTurno(combate);
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: true, equipes: ["Aliados", "Inimigos", "Outra"],
    rituais: [1, 2, 3, 4, 5], grade: { largura: 36, altura: 18 }, combate });
  try {
    vm.runInContext(`equipamentoSolo.resolver = (fonte, acao) => ({ autor: fonte.nome, acao,
      teste: { total: 2, soma: 2, bonusPasso: 0, critico: false, indices: [0, 1] },
      dados: [{ tipo: "teste", valor: 1, lados: 4, rotulo: "Físico", critico: false },
        { tipo: "teste", valor: 1, lados: 4, rotulo: "Vigor", critico: false }], partes: [], efeitos: [] });`, aberta.contexto);
    aberta.document.getElementById("teste-morte").click();
    await esperarCondicao(() => aberta.salva().observador === true
      && aberta.document.getElementById("combate-observador").textContent === "Encerrar observação"
      && !aberta.document.getElementById("combate-observador").disabled);
    assert.equal(aberta.salva().combate.combatentes[0].morrendo, undefined);
    assert.equal(motor.resultado(aberta.salva().combate), null);
    aberta.document.getElementById("combate-observador").click();
    await esperarCondicao(() => !aberta.salva().observador && aberta.salva().ia === false);
  } finally { aberta.window.close(); }
});

test("ao reabrir cancela ataque pendente de combatente já derrotado", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 8, armadura: 0 };
  const estado = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 20 },
      { ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 8, defesa: 0, iniciativa: 5 }] });
  const combate = { ...estado, combatentes: estado.combatentes.map((x) => x.id === "inimigo-1" ? { ...x, vida: 0 } : x),
    avisoAtaquePendente: { atacanteId: "inimigo-1", alvoId: "jogador", acao: { nome: "Golpe", tipo: "Arma", pericia: "luta" } } };
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    assert.equal(aberta.salva().combate.avisoAtaquePendente, undefined);
    assert.notEqual(aberta.salva().combate.ordem[aberta.salva().combate.turno], "inimigo-1");
    assert.equal(aberta.document.getElementById("combate-aviso-ataque"), null);
    assert.match(aberta.salva().combate.historico.join("\n"), /cancelada.*derrotado/i);
  } finally { aberta.window.close(); }
});

test("cena antiga permanece armazenada e batalha com gestação avisa que a regra foi removida", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  combate.combatentes[0].gestacao = {};
  const cena = { versao: 3, cenario: "1000409281.jpg", combate };
  const aberta = await abrir(undefined, cena);
  assert.match(aberta.document.getElementById("status-cena").textContent, /gestação.*removida/i);
  assert.equal(aberta.removidas.includes("cena-combate-local-v2"), false);
  assert.deepEqual(aberta.salva().combate, cena.combate);
  aberta.window.close();
});

test("menu bloqueia invocação sem usos restantes ao reabrir a batalha", async () => {
  const criaturas = [
    { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
      habilidades: [{ nome: "Invocar", detalhes: { invocacao: { modelo: "bestiario", criaturaId: "servo", limiteUsos: 2 } } }] },
    { id: "servo", nome: "Servo", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 300, vidaMaxima: 500,
    defesa: 0, nivel: 1, iniciativa: 10, determinacao: 100 },
  inimigos: [{ tipo: "criatura", nome: "Arauto", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20, dados: criaturas[0] }] });
  combate.combatentes.find((x) => x.nome === "Arauto").usosInvocacao = { Invocar: 2 };
  const aberta = await abrir(criaturas, { versao: 3, cenario: "1000409281.jpg", ia: false, combate });
  const opcao = [...aberta.document.getElementById("combate-acao").options].find((item) => /Invocar/.test(item.textContent));
  assert.ok(opcao.disabled);
  aberta.document.querySelector("#combate-grade .combate-inimigo").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  assert.equal([...aberta.document.querySelectorAll("#combate-menu-eu .menu-personagem-painel button")].some((item) => /Invocar/.test(item.textContent)), false);
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao.disabled);
  assert.match(botao.textContent, /0 uso.*limite de usos atingido/i);
  aberta.window.close();
});

test("criatura com configuração de invocação editada pode invocar do bestiário", async () => {
  const criaturas = [
    { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
      atributos: { mente: 4, emocao: 4 }, pericias: { bruxaria: 4, aptidao: 4 },
      ia: { invocacoes: [{ nome: "Invocar", gatilho: "acao", morreAoInvocar: true }] },
      habilidades: [{ nome: "Invocar", detalhes: { isDano: false, isCura: false,
        invocacao: { modelo: "bestiario", criaturaId: "servo", atributo: "mente", pericia: "bruxaria", limiteUsos: 1 } } }] },
    { id: "servo", nome: "Servo", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  aberta.document.querySelector(".combate-jogador").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false, botao.textContent);
  botao.click();
  aberta.document.querySelector("#combate-balao-movimento .principal").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(aberta.salva().combate.combatentes.some((item) => item.nome === "Servo"));
  assert.equal(aberta.salva().combate.combatentes.find((item) => item.nome === "Arauto").vida, 0);
  aberta.window.close();
});

test("rolagem de invocação demorada informa que os efeitos aguardam a conclusão", async () => {
  const criaturas = [
    { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
      atributos: { mente: 4, emocao: 4 }, pericias: { bruxaria: 4, aptidao: 4 },
      habilidades: [{ nome: "Consagração", detalhes: { isDano: true, aura: true, tempoAtivacao: 2,
        efeitos: { danoVida: "1d4", area: 2, duracao: 2 },
        invocacao: { modelo: "bestiario", criaturaId: "servo", atributo: "mente", pericia: "bruxaria", alcance: 1 } } }] },
    { id: "servo", nome: "Servo", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Alvo", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  try {
    aberta.document.querySelector(".combate-jogador").click();
    aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
    [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Consagração/.test(item.textContent)).click();
    aberta.document.querySelector("#combate-balao-movimento .principal").click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.match(aberta.document.getElementById("resultado-dados").textContent, /efeitos da rolagem só serão aplicados ao concluir/i);
    assert.equal(aberta.salva().combate.combatentes.find((item) => item.nome === "Alvo").vida, 30);
  } finally { aberta.window.close(); }
});

test("arauto invoca mesmo após 30 participantes históricos e pode mover sem selecionar invocação", async () => {
  const criaturas = JSON.parse(fs.readFileSync(path.join(raiz, "rpg", "bestiario", "criaturas.json"), "utf8"));
  const arauto = criaturas.find((criatura) => criatura.id === "arauto-dos-susurros");
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const inimigo = { nome: "Oponente", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 };
  const combate = motor.iniciar({ jogador: { nome: arauto.nome, tipo: "criatura", dados: arauto,
    vida: arauto.vida, vidaMaxima: arauto.vida, defesa: arauto.armadura, nivel: arauto.nivel, iniciativa: 50 },
  inimigos: Array.from({ length: 29 }, () => ({ ...inimigo })) });
  combate.combatentes.slice(2).forEach((combatente) => { combatente.vida = 0; });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  try {
    const casa = aberta.document.querySelector("#combate-grade .combate-alcance");
    assert.ok(casa);
    casa.click();
    assert.equal(aberta.document.querySelector("#combate-balao-movimento").getAttribute("aria-label"), "Confirmar movimento");
    aberta.document.querySelector("#combate-balao-movimento .secundario").click();
    aberta.document.querySelector(".combate-jogador").click();
    aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
    const invocar = [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Gestar sussuro/.test(item.textContent));
    assert.equal(invocar.disabled, false, invocar.textContent);
    invocar.click();
    aberta.document.querySelector("#combate-balao-movimento .principal").click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const estado = aberta.salva().combate;
    assert.equal(estado.combatentes.length, 31);
    assert.ok(estado.combatentes.some((combatente) => combatente.invocadorId === "jogador" && combatente.vida > 0));
    assert.equal(estado.combatentes.filter((combatente) => combatente.vida === 0).length, 28);
    assert.doesNotThrow(() => motor.validar(JSON.parse(JSON.stringify(estado))));
  } finally { aberta.window.close(); }
});

test("invocação indisponível informa a criatura ausente da cena", async () => {
  const arauto = { id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
    habilidades: [{ nome: "Invocar", detalhes: { invocacao: { modelo: "bestiario", criaturaId: "ausente", limiteUsos: 1 } } }] };
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: arauto,
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir([arauto], { versao: 3, cenario: "", ia: false, combate });
  aberta.document.querySelector(".combate-jogador").click();
  aberta.document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...aberta.document.querySelectorAll("#combate-menu-eu-painel button")].find((item) => /Invocar/.test(item.textContent));
  assert.ok(botao.disabled);
  assert.match(botao.textContent, /criatura "ausente" indisponível no bestiário da cena/i);
  aberta.window.close();
});

// O Vigia pode atacar antes ou depois do personagem controlado, que então escolhe como reagir ao golpe.
async function dispensarReacao(document, salva) {
  for (let i = 0; i < 10; i += 1) {
    const c = salva()?.combate;
    if (!c?.avisoAtaquePendente && !c?.reacaoMovimentoPendente && !c?.reacaoPendente) break;
    const janela = document.getElementById("combate-reacao");
    if (c.avisoAtaquePendente) document.querySelector("#combate-aviso-ataque button").click();
    else {
      assert.ok(janela);
      [...janela.querySelectorAll("button")].find((b) => b.textContent === "Não reagir").click();
    }
    await new Promise((resolver) => setTimeout(resolver, 20));
  }
  assert.equal(document.getElementById("combate-reacao"), null);
}

test("a câmera não afasta além da largura da área visível", async () => {
  const { window, document } = await abrir();
  for (let i = 0; i < 10; i += 1) document.getElementById("camera-menos").click();
  assert.equal(zoomDaCamera(document), 1);
  window.close();
});

test("menu compacto acompanha o tamanho do hexágono ao mudar o zoom", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna",
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: "Vigia", tipo: "criatura", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const { window, document } = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  const retangulo = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
  window.Element.prototype.getBoundingClientRect = function () {
    if (this.classList.contains("combate-hex")) {
      const zoom = zoomDaCamera(document);
      return retangulo(100, 100, 100 * zoom, 120 * zoom);
    }
    return retangulo(0, 0, 800, 600);
  };
  document.querySelector(".combate-jogador").click();
  const menu = document.getElementById("combate-menu-eu");
  assert.equal(menu.style.width, "100px");
  assert.equal(menu.style.height, "120px");
  document.getElementById("camera-mais").click();
  assert.equal(menu.style.width, "125px");
  assert.equal(menu.style.height, "150px");
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, true);
  document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  assert.equal(document.activeElement.getAttribute("aria-label"), "Itens");
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, false);
  window.close();
});

test("iniciativa identifica nomes repetidos e destaca o hexágono do turno", async () => {
  const criatura = { id: "vigia", nome: "Vigia com nome comprido", vida: 8, nivel: 1, armadura: 0 };
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: criatura.nome, tipo: "npc", fonteId: "local:luna",
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
  inimigos: [{ nome: criatura.nome, tipo: "criatura", dados: criatura, vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 20 },
    { nome: criatura.nome, tipo: "criatura", dados: criatura, vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir([criatura], { versao: 3, cenario: "1000409281.jpg", ia: false, combate });
  const conferir = () => {
    const cards = [...aberta.document.querySelectorAll("#ordem li")];
    assert.deepEqual(cards.map((card) => card.querySelector(".iniciativa-copia").textContent).sort(), ["#1", "#2", "#3"]);
    assert.ok(cards.every((card) => card.title.startsWith(criatura.nome)));
    for (const [i, participante] of combate.combatentes.entries()) {
      const hex = aberta.document.querySelector(`#combate-grade [data-x="${participante.x}"][data-y="${participante.y}"]`);
      assert.equal(hex.textContent, `#${i + 1}`);
    }
    assert.equal(aberta.document.querySelectorAll(".combate-hex.combate-ativo").length, 1);
    const atual = aberta.salva().combate.combatentes.find((x) => x.id === aberta.salva().combate.ordem[aberta.salva().combate.turno]);
    assert.ok(aberta.document.querySelector(`.combate-ativo[data-x="${atual.x}"][data-y="${atual.y}"]`));
  };
  conferir();
  aberta.document.getElementById("combate-turno").click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  conferir();
  aberta.window.close();
});

test("prepara 100 criaturas, salva o mapa ampliado e reabre a batalha", async () => {
  const aberta = await abrir();
  const { window, document, salva } = aberta;
  try {
    window.Math.random = () => 0.5;
    document.getElementById("origem").value = "local:luna";
    document.getElementById("lado").value = "aliado";
    document.getElementById("adicionar").click();
    document.getElementById("origem").value = "criatura:vigia";
    document.getElementById("lado").value = "inimigo";
    for (let i = 0; i < 100; i++) document.getElementById("adicionar").click();
    assert.equal(document.querySelectorAll("#preparados > li").length, 101);
    document.getElementById("adicionar").click();
    assert.match(document.getElementById("status-cena").textContent, /limite/i);
    document.getElementById("iniciar").click();
    await new Promise((resolver) => setTimeout(resolver, 50));
    assert.equal(salva().combate.combatentes.length, 101);
    assert.deepEqual(salva().grade, { largura: 59, altura: 31 });
    assert.ok(salva().combate.obstaculos.length > 40);
    assert.equal(document.querySelectorAll("#combate-grade .combate-hex").length, salva().grade.largura * salva().grade.altura);
    const reaberta = await abrir(undefined, JSON.parse(JSON.stringify(salva())));
    try {
      assert.equal(reaberta.document.querySelectorAll("#combate-grade .combate-hex").length, salva().grade.largura * salva().grade.altura);
      assert.equal(reaberta.salva().combate.combatentes.length, 101);
    } finally { reaberta.window.close(); }
  } finally { window.close(); }
});

test("reforços ampliam o mapa sem alterar os obstáculos existentes", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }],
    obstaculos: [{ x: 5, y: 5, tipo: "parede" }]
  });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    const { document, window, salva } = aberta;
    document.getElementById("origem").value = "criatura:vigia";
    document.getElementById("lado").value = "inimigo";
    for (let i = 0; i < 20; i++) document.getElementById("adicionar").click();
    document.getElementById("reforcos").click();
    await new Promise((resolver) => setTimeout(resolver, 50));
    assert.equal(salva().combate.combatentes.length, 22);
    assert.ok(salva().grade.largura > 16 && salva().grade.altura > 12);
    assert.ok(salva().combate.obstaculos.some((o) => o.x === 5 && o.y === 5 && o.tipo === "parede"));
    assert.equal(document.querySelectorAll("#combate-grade .combate-hex").length, salva().grade.largura * salva().grade.altura);
  } finally { aberta.window.close(); }
});

test("cria equipe durante batalha e preserva reforços independentes e de equipe", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({
    jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ nome: "Vigia", vida: 8, vidaMaxima: 8, defesa: 0, nivel: 1, iniciativa: 5 }]
  });
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  let reaberta;
  try {
    const { document, salva } = aberta;
    document.getElementById("nome-equipe").value = "Guardiões";
    document.getElementById("criar-equipe").click();
    await esperarCondicao(() => document.getElementById("lado").value === "equipe-3");
    document.getElementById("origem").value = "criatura:vigia";
    document.getElementById("adicionar").click();
    document.getElementById("lado").value = "independente";
    document.getElementById("adicionar").click();
    document.getElementById("reforcos").click();
    await esperarCondicao(() => salva().combate.combatentes.length === 4);
    reaberta = await abrir(undefined, structuredClone(salva()));
    assert.deepEqual(reaberta.salva().equipes, ["Aliados", "Inimigos", "Guardiões"]);
    assert.equal(reaberta.salva().combate.combatentes.filter((p) => p.equipe === "equipe-3").length, 1);
    assert.equal(reaberta.salva().combate.combatentes.filter((p) => p.independente).length, 1);
  } finally { aberta.window.close(); reaberta?.window.close(); }
});

test("prepara e inicia uma batalha na grade hexagonal com turnos automáticos", async () => {
  const { window, document, salva } = await abrir();
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  await dispensarReacao(document, salva);
  assert.equal(document.getElementById("batalha").hidden, false);
  assert.equal(document.getElementById("preparacao").hidden, true);
  assert.equal(salva().versao, 3);
  assert.equal(document.querySelectorAll("#combate-grade .combate-hex").length, salva().grade.largura * salva().grade.altura);
  assert.equal(document.querySelectorAll("#status-combatentes .status-combatente").length, 2);
  assert.match(document.getElementById("turno").textContent, /Turno de Luna/);
  // Equipe e registro começam escondidos (mas existem) e alternam pelos botões do topo.
  for (const [botao, painel] of [["alternar-equipe", "painel-equipe"], ["alternar-registro", "registro-batalha"]]) {
    assert.equal(document.getElementById(botao).hidden, false);
    assert.equal(document.getElementById(painel).hidden, true);
    document.getElementById(botao).click();
    assert.equal(document.getElementById(painel).hidden, false);
    assert.equal(document.getElementById(botao).getAttribute("aria-pressed"), "true");
    document.getElementById(botao).click();
    assert.equal(document.getElementById(painel).hidden, true);
  }
  assert.equal(document.querySelector("aside.comandos").closest("#batalha") !== null, true);
  assert.equal(document.querySelector("aside.comandos").hidden, true);
  assert.ok(salva().combate.combatentes.find((c) => c.lado === "jogador").vida <= 300);

  const livre = [...document.querySelectorAll("#combate-grade .combate-alcance")][0];
  livre.click();
  const confirmarMovimento = document.querySelector("#combate-balao-movimento button.principal");
  assert.ok(confirmarMovimento);
  confirmarMovimento.click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  assert.ok(salva().combate.movido > 0);
  assert.ok(document.querySelectorAll("#feed-combate .feed-evento").length > 0, "eventos novos animam sobre o mapa");

  document.getElementById("combate-turno").click();
  await new Promise((resolver) => setTimeout(resolver, 20));
  await dispensarReacao(document, salva);
  assert.equal(salva().combate.reacaoPendente, undefined);
  assert.equal(salva().combate.movido, 0);
  assert.equal(salva().combate.rodada, 2);
  window.close();
});

test("personagem invoca criatura do bestiário como NPC vinculado na cena", async () => {
  const criaturas = [
    { id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 },
    { id: "servo", nome: "Servo", vida: 20, nivel: 1, armadura: 1,
      atributos: { fisico: 4, mente: 4, emocao: 6 }, pericias: { aptidao: 8 },
      habilidades: [{ nome: "Garras do servo", descricao: "Ataca corpo a corpo causando 2d6 de dano." }] }
  ];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const resolverOriginal = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = resolverOriginal(fonte, acao, ...resto);
      if (acao.invocacao) resultado.teste.total = 9;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Invocar servo", custo: "2 PD", detalhes: {
    nome: "Invocar servo", custo: 2, isDano: false, isCura: false,
    invocacao: { modelo: "bestiario", criaturaId: "servo", quantidade: 2, porResultado: 5, limite: 2, alcance: 1,
      vidaFixa: 7, atributo: "mente", pericia: "bruxaria", duracaoTurnos: 2, aoMorrerInvocador: "desaparece" }
  } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Invocar servo/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false);
  botao.click();
  const confirmar = [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent));
  assert.ok(confirmar);
  confirmar.click();
  await esperar();
  const invocado = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(salva().combate.combatentes.find((item) => item.id === "jogador").usosInvocacao["Invocar servo"], 1);
  assert.equal(salva().combate.combatentes.filter((item) => item.invocadorId === "jogador").length, 1);
  assert.equal(invocado.nome, "Servo");
  assert.equal(invocado.tipo, "npc");
  assert.equal(invocado.vidaMaxima, 20);
  assert.equal(invocado.dadosInvocado.pericias.aptidao, 8);
  assert.equal(invocado.turnosInvocacao, undefined);
  assert.equal(invocado.aoMorrerInvocador, "permanece");
  assert.ok(salva().combate.combatentes.find((item) => item.id === "jogador").determinacao < 20);
  assert.ok(Number.isInteger(invocado.iniciativa));
  document.getElementById("combate-ia").click();
  await esperar();
  for (let i = 0; i < 4 && !/Turno de Servo/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Servo/);
  assert.ok([...document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras do servo")));
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  assert.match(reaberta.document.getElementById("turno").textContent, /Turno de Servo/);
  assert.ok([...reaberta.document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras do servo")));
  reaberta.window.close();
});

for (const valorDano of [4, 20]) test(`primeiro dano ${valorDano} ativa a invocação configurada nas opções de combate`, async () => {
  const criaturas = [
    { id: "ninho", nome: "Ninho", vida: 8, nivel: 1, armadura: 0,
      ia: { invocacoes: [{ nome: "Ninho", gatilho: "primeiroDano", morreAoInvocar: true }] }, habilidades: [{
      nome: "Ninho", descricao: "Invoca um inseto ao sofrer dano.",
      detalhes: { invocacao: { modelo: "bestiario", criaturaId: "inseto",
        quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 100 } }
    }] },
    { id: "inseto", nome: "Inseto", vida: 5, nivel: 1, armadura: 0, habilidades: [] }
  ];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  vm.runInContext(`{
    combateSolo.gerarObstaculos = () => [];
    const simOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = simOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
    const original = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = original(fonte, acao, ...resto);
      if (acao.nome === "Raio") resultado.efeitos = [{ tipo: "dano", valor: ${valorDano} }];
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Raio", detalhes: { nome: "Raio", isDano: true, quantidadeDadosDano: 1, tipoDados: "d6", alcance: 100 } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:ninho";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  const seletor = document.getElementById("combate-acao");
  seletor.value = [...seletor.options].find((o) => o.textContent.includes("Raio")).value;
  seletor.dispatchEvent(new window.Event("change"));
  const ninho = salva().combate.combatentes.find((x) => x.nome === "Ninho");
  document.querySelector(`#combate-grade [data-x="${ninho.x}"][data-y="${ninho.y}"]`).click();
  document.getElementById("combate-confirmar-acao").click();
  await esperar();
  const combate = salva().combate;
  const inseto = combate.combatentes.find((x) => x.nome === "Inseto");
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).usosInvocacao.Ninho, 1);
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).vida, 0);
  assert.ok(inseto);
  assert.equal(inseto.invocadorId, ninho.id);
  assert.equal(inseto.lado, "inimigo");
  assert.doesNotMatch(document.getElementById("status-cena").textContent, /Vitória/);
  assert.equal(combate.combatentes.find((x) => x.id === ninho.id).eventoPrimeiroDano, undefined);
  window.close();
});

test("clone copia somente a arma principal e dispensa outras habilidades quando configurado", async () => {
  const { window, document, salva, ficha } = await abrir([{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 }]);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.equipamentos = { armas: [{ nome: "Espada", pericia: "Luta", alcance: "1" },
    { nome: "Adaga", pericia: "Luta", alcance: "1" }], armaduras: [{ nome: "Armadura" }], rituais: [{ nome: "Ritual" }] };
  ficha.habilidades = [{ nome: "Imagem", custo: "0", detalhes: { nome: "Imagem",
    invocacao: { modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50,
      equipamentosClone: "armaPrincipal", habilidadesClone: "nenhuma" } } },
    { nome: "Outra habilidade", detalhes: { nome: "Outra habilidade", isDano: true, quantidadeDadosDano: 1, tipoDados: "d6" } }];
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Imagem/.test(item.textContent)).click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const copia = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(copia.vidaMaxima, 500);
  assert.deepEqual(copia.dadosInvocado.equipamentos.armas.map((arma) => arma.nome), ["Espada"]);
  assert.deepEqual(copia.dadosInvocado.equipamentos.armaduras, []);
  assert.deepEqual(copia.dadosInvocado.equipamentos.rituais, []);
  assert.deepEqual(copia.dadosInvocado.habilidades, []);
  window.close();
});

test("criatura pode invocar clone com as habilidades da ficha original", async () => {
  const criaturas = [{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0,
    habilidades: [
      { nome: "Garras", descricao: "Ataque corpo a corpo, 2d6 de dano." },
      { nome: "Duplicar", detalhes: { nome: "Duplicar",
        invocacao: { modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50 } } }
    ] }];
  const { window, document, salva, contexto } = await abrir(criaturas);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const resolverOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = resolverOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
  }`, contexto);
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  for (let i = 0; i < 4 && !/Turno de Vigia/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
    await dispensarReacao(document, salva);
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Vigia/);
  document.querySelector("#combate-grade .combate-inimigo").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  const botao = [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Duplicar/.test(item.textContent));
  assert.ok(botao);
  assert.equal(botao.disabled, false);
  botao.click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const clone = salva().combate.combatentes.find((item) => item.invocadorId && item.nome === "Vigia (cópia)");
  assert.ok(clone);
  assert.equal(clone.vidaMaxima, 80);
  assert.deepEqual(clone.dadosCriaturaInvocada.habilidades.map((item) => item.nome), ["Garras"]);
  for (let i = 0; i < 4 && !/Turno de Vigia \(cópia\)/.test(document.getElementById("turno").textContent); i++) {
    document.getElementById("combate-turno").click();
    await esperar();
  }
  assert.match(document.getElementById("turno").textContent, /Turno de Vigia \(cópia\)/);
  assert.ok([...document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras")));
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  assert.ok([...reaberta.document.getElementById("combate-acao").options].some((opcao) => opcao.textContent.includes("Garras")));
  reaberta.window.close();
});

test("cena executa os testes de manutenção no turno seguinte e salva a perda de controle", async () => {
  const { window, document, salva, ficha, contexto } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    const simOriginal = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = simOriginal(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
    const equipamentoOriginal = equipamentoSolo.resolver;
    equipamentoSolo.resolver = (fonte, acao, ...resto) => {
      const resultado = equipamentoOriginal(fonte, acao, ...resto);
      if (acao.tipo === "Teste" && acao.pericia === "bruxaria") resultado.teste.total = 1;
      if (acao.tipo === "Teste" && acao.pericia === "disciplina") resultado.teste.total = 1;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Cópia", custo: "0", detalhes: { nome: "Cópia", invocacao: {
    modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50,
    manutencaoPericia1: "bruxaria", manutencaoDificuldade1: 20,
    manutencaoPericia2: "disciplina", manutencaoDificuldade2: 20, aoFalharManutencao: "inimigo"
  } } });
  ficha.habilidades.push({ nome: "Cópia incompleta", custo: "0", detalhes: { nome: "Cópia incompleta", invocacao: {
    modelo: "clone", quantidade: 1, porResultado: 0, limite: 1, alcance: 1, percentualVida: 50, manutencaoPericia1: "bruxaria"
  } } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  document.getElementById("combate-ia").click();
  await esperar();
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  assert.equal([...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Cópia incompleta/.test(item.textContent)).disabled, true);
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Cópia/.test(item.textContent)).click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  assert.equal(salva().combate.combatentes.find((item) => item.invocadorId === "jogador").lado, "aliado");
  for (let i = 0; i < 4; i++) {
    document.getElementById("combate-turno").click();
    await esperar();
    if (/Turno de Luna$/.test(document.getElementById("turno").textContent)) break;
  }
  const clone = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.equal(clone.independente, true);
  assert.equal(clone.manutencaoInvocacao, undefined);
  assert.match(salva().combate.historico.join("\n"), /bruxaria 1\/20/);
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(undefined, estadoSalvo);
  assert.equal(reaberta.salva().combate.combatentes.find((item) => item.invocadorId === "jogador").independente, true);
  reaberta.window.close();
});

test("restos salvos continuam disponíveis para reanimar sem botão de edição manual", async () => {
  const criaturas = [{ id: "vigia", nome: "Vigia", vida: 80, nivel: 1, armadura: 0 },
    { id: "servo", nome: "Servo", vida: 30, nivel: 1, armadura: 0, habilidades: [] }];
  const { window, document, salva, ficha, contexto } = await abrir(criaturas);
  ficha.recursos["determinacao-atual"] = "20";
  ficha.recursos["determinacao-maxima"] = "20";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  vm.runInContext(`{
    combateSolo.gerarObstaculos = () => [];
    const iniciarOriginal = combateSolo.iniciar;
    combateSolo.iniciar = (opcoes) => {
      const combate = iniciarOriginal(opcoes);
      const jogador = combate.combatentes.find((item) => item.id === "jogador");
      return { ...combate, restos: [{ x: jogador.x + 1, y: jogador.y }] };
    };
    const original = simulacaoCombate.resolver;
    simulacaoCombate.resolver = (fonte, acao, ...resto) => {
      const resultado = original(fonte, acao, ...resto);
      if (acao.pericia === "aptidao" && acao.atributo === "emocao") resultado.teste.total = fonte.nome === "Luna" ? 100 : 1;
      return resultado;
    };
  }`, contexto);
  ficha.habilidades.push({ nome: "Reanimar", custo: "3 PD", detalhes: { nome: "Reanimar", invocacao: {
    modelo: "bestiario", criaturaId: "servo", quantidade: 1, porResultado: 0, limite: 2,
    alcance: 1, vidaFixa: 20, materialInvocacao: "restos", vinculoRitual: "proprio"
  } } });
  document.getElementById("origem").value = "local:luna";
  document.getElementById("lado").value = "aliado";
  document.getElementById("adicionar").click();
  document.getElementById("origem").value = "criatura:vigia";
  document.getElementById("lado").value = "inimigo";
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  document.getElementById("combate-ia").click();
  await esperar();
  const eu = salva().combate.combatentes.find((item) => item.id === "jogador");
  const x = eu.x + 1;
  const y = eu.y;
  const casa = () => document.querySelector(`#combate-grade [data-x="${x}"][data-y="${y}"]`);
  assert.equal(document.getElementById("combate-restos"), null);
  assert.deepEqual(salva().combate.restos, [{ x, y }]);
  assert.match(casa().getAttribute("aria-label"), /resto/);
  document.querySelector("#combate-grade .combate-jogador").click();
  document.querySelector('#combate-menu-eu [data-aba="invocacoes"]').click();
  [...document.querySelectorAll("#combate-menu-eu button")].find((item) => /Reanimar/.test(item.textContent)).click();
  assert.equal(document.querySelector("#combate-balao-movimento .principal").disabled, false);
  casa().click();
  [...document.querySelectorAll("#combate-balao-movimento button")].find((item) => /Confirmar invocação/.test(item.textContent)).click();
  await esperar();
  const servo = salva().combate.combatentes.find((item) => item.invocadorId === "jogador");
  assert.deepEqual({ x: servo.x, y: servo.y, vida: servo.vida }, { x, y, vida: 30 });
  assert.deepEqual(salva().combate.restos, [{ x, y }]);
  assert.ok(salva().combate.combatentes.find((item) => item.id === "jogador").determinacao < 20);
  const estadoSalvo = structuredClone(salva());
  window.close();
  const reaberta = await abrir(criaturas, estadoSalvo);
  reaberta.document.querySelector("#combate-grade .combate-jogador").click();
  const encerrar = [...reaberta.document.querySelectorAll("#combate-menu-eu button")].find((item) => /Encerrar ritual Reanimar/.test(item.textContent));
  assert.equal(encerrar, undefined);
  assert.equal(reaberta.salva().combate.combatentes.find((item) => item.id === servo.id).vida, 30);
  reaberta.window.close();
});

test("exige um aliado e um inimigo para iniciar", async () => {
  const { window, document } = await abrir();
  document.getElementById("iniciar").click();
  assert.match(document.getElementById("status-cena").textContent, /aliado/);
  window.close();
});

test("adiciona independentes e equipes extras, preservando-as ao reabrir", async () => {
  const aberta = await abrir();
  let reaberta;
  try {
    const { document, window, salva } = aberta;
    window.Math.random = () => 0.5;
    document.getElementById("nome-equipe").value = "Guardiões";
    document.getElementById("criar-equipe").click();
    assert.equal(document.getElementById("lado").value, "equipe-3");
    const adicionar = (id, lado) => {
      document.getElementById("origem").value = id;
      document.getElementById("lado").value = lado;
      document.getElementById("adicionar").click();
    };
    adicionar("local:luna", "aliado");
    adicionar("criatura:vigia", "equipe-3");
    document.querySelector('[data-id="criatura:vigia"] .fonte-acoes button:last-child').click();
    assert.match(document.getElementById("preparados").textContent, /Guardiões/);
    assert.match(document.getElementById("preparados").textContent, /Independente/);
    document.getElementById("iniciar").click();
    await esperarCondicao(() => Boolean(salva()?.combate));
    assert.deepEqual(salva().equipes, ["Aliados", "Inimigos", "Guardiões"]);
    assert.equal(salva().combate.combatentes.filter((p) => p.equipe === "equipe-3").length, 1);
    assert.equal(salva().combate.combatentes.filter((p) => p.independente).length, 1);
    reaberta = await abrir(undefined, structuredClone(salva()));
    assert.equal(reaberta.document.querySelector('#lado option[value="equipe-3"]').textContent, "Guardiões");
    assert.match(reaberta.document.getElementById("status-combatentes").textContent, /Guardiões/);
    assert.match(reaberta.document.getElementById("status-combatentes").textContent, /Independente/);
  } finally { aberta.window.close(); reaberta?.window.close(); }
});

test("com a IA desligada o mestre controla cada turno; itens e PD ficam só na batalha", async () => {
  const { window, document, salva, ficha } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);

  document.getElementById("combate-ia").click();
  await esperar();
  assert.equal(salva().ia, false);
  assert.equal(document.getElementById("combate-ia").getAttribute("aria-pressed"), "true");
  document.getElementById("combate-turno").click();
  await esperar();
  // Sem IA, o turno passa para o Vigia sem que ele aja sozinho.
  assert.match(document.getElementById("turno").textContent, /Turno de (Vigia|Luna)/);
  const atorAtual = document.getElementById("turno").textContent;
  assert.equal(document.getElementById("combate-turno").disabled, false);
  if (/Vigia/.test(atorAtual)) { document.getElementById("combate-turno").click(); await esperar(); }
  assert.match(document.getElementById("turno").textContent, /Turno de Luna/);

  const opcoes = [...document.getElementById("combate-acao").options];
  const ataduras = opcoes.find((o) => /Ataduras/.test(o.textContent));
  assert.ok(ataduras);
  const eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  document.querySelector(`#combate-grade .combate-jogador`).click();
  assert.equal(document.getElementById("combate-menu-eu").parentElement.classList.contains("equipes"), true);
  assert.equal(document.getElementById("combate-menu-eu").getAttribute("aria-modal"), null);
  assert.equal(document.getElementById("combate-menu-eu-painel").hidden, true);
  document.querySelector('#combate-menu-eu [data-aba="itens"]').click();
  const botaoItem = [...document.querySelectorAll("#combate-menu-eu .menu-personagem-painel button")].find((b) => /Ataduras/.test(b.textContent));
  botaoItem.click();
  assert.equal(document.getElementById("combate-menu-eu"), null);
  assert.equal(document.getElementById("combate-acao").value, ataduras.value);
  document.getElementById("combate-confirmar-acao").click();
  await esperar();
  const depois = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.equal(depois.usados["mochila:Ataduras"], 1);
  assert.ok(depois.vida >= eu.vida);
  assert.equal(depois.determinacao, 4);
  assert.equal(ficha.inventario.mochila.itens[0].quantidade, 1);
  assert.equal(ficha.recursos["determinacao-atual"], "4");
  window.close();
});

test("item de área pode ser apontado para um hexágono vazio e pede confirmação", async () => {
  const { window, document, salva, ficha } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  ficha.inventario.mochila.itens[0].item = {
    nome: "Granada", descricao: "", empilhavel: true,
    efeito: { danoVida: "1d6", area: 3 }
  };
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna"); escolher("lado", "aliado"); document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia"); escolher("lado", "inimigo"); document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) {
    document.getElementById("combate-turno").click();
    await esperar();
  }

  const eu = salva().combate.combatentes.find((x) => x.id === "jogador");
  const centro = { x: eu.x + 1, y: eu.y };
  document.querySelector(`#combate-grade .combate-hex[data-x="${centro.x}"][data-y="${centro.y}"]`).click();
  let balao = document.getElementById("combate-balao-movimento");
  assert.ok([...balao.querySelectorAll("button")].some((botao) => /Granada/.test(botao.textContent)),
    "o balão do chão deve listar itens com área sem precisar da janela de comandos");
  [...balao.querySelectorAll("button")].find((botao) => /Granada/.test(botao.textContent)).click();
  balao = document.getElementById("combate-balao-movimento");
  assert.ok(balao);
  assert.match(balao.textContent, /área de 3 casas/);
  const confirmar = [...balao.querySelectorAll("button")].find((botao) => botao.textContent === "Confirmar uso");
  assert.ok(confirmar);
  assert.equal(confirmar.disabled, false);
  confirmar.click();
  await esperar();
  assert.equal(salva().combate.combatentes.find((x) => x.id === "jogador").usados["mochila:Granada"], 1);
  window.close();
});

test("modo observador automatiza todos os turnos e avança com intervalo maior", async () => {
  const { window, document, salva } = await abrir();
  const esperar = (ms = 20) => new Promise((resolver) => setTimeout(resolver, ms));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna");
  escolher("lado", "aliado");
  document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia");
  escolher("lado", "inimigo");
  document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);

  const turnoInicial = salva().combate.turno;
  document.getElementById("combate-observador").click();
  await esperar();
  assert.equal(salva().observador, true);
  assert.equal(document.getElementById("combate-turno").disabled, true);
  await esperar(300);
  assert.equal(salva().combate.turno, turnoInicial);
  await esperar(3000);
  assert.notEqual(salva().combate.turno, turnoInicial);
  window.close();
});

test("observador mostra movimento e ação da IA antes de aplicar o turno", async () => {
  const criaturas = [{ id: "vigia", nome: "Vigia", vida: 30, nivel: 1, armadura: 0,
    atributos: { fisico: 4 }, pericias: { luta: 4 },
    habilidades: [{ nome: "Garras", detalhes: { nome: "Garras", isDano: true, quantidadeDadosDano: 1,
      tipoDados: "d6", alcance: 1, bonusPericia: { nome: "Luta" }, bonusAtributo: { nome: "Físico" } } }] }];
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const combate = motor.iniciar({ jogador: { nome: "Vigia", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 300, vidaMaxima: 300, defesa: 0, nivel: 1, iniciativa: 5 }] });
  Object.assign(combate.combatentes[0], { x: 2, y: 4 });
  Object.assign(combate.combatentes[1], { x: 5, y: 4 });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  try {
    const fila = [];
    const original = aberta.window.setTimeout.bind(aberta.window);
    aberta.window.setTimeout = (fn, tempo, ...args) => tempo === 800 || tempo === 1200
      ? (fila.push(() => fn(...args)), fila.length) : original(fn, tempo, ...args);
    aberta.window.Math.random = () => 0.8;
    aberta.document.getElementById("combate-observador").click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    fila.shift()();
    assert.match(aberta.document.getElementById("combate-previa-observador").textContent, /escolhe mover/);
    assert.ok(aberta.document.querySelector("#combate-grade .combate-alcance"));
    assert.equal(aberta.salva().combate.combatentes[0].x, 2);
    const etapaCancelada = fila.shift();
    aberta.document.getElementById("combate-observador").click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    etapaCancelada();
    assert.equal(aberta.salva().combate.combatentes[0].x, 2);
    assert.equal(aberta.document.getElementById("combate-previa-observador"), null);
    aberta.document.getElementById("combate-observador").click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    fila.shift()();
    assert.match(aberta.document.getElementById("combate-previa-observador").textContent, /escolhe mover/);
    fila.shift()();
    const previa = aberta.document.getElementById("combate-previa-observador");
    assert.match(previa.textContent, /Escolha da IA/);
    assert.equal(previa.querySelector(".observador-escolhida").textContent, "Garras");
    assert.equal(aberta.salva().combate.combatentes[0].x, 2);
    fila.shift()();
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.notEqual(aberta.salva().combate.combatentes[0].x, 2);
    assert.equal(aberta.document.getElementById("combate-previa-observador"), null);
  } finally { aberta.window.close(); }
});

test("persistentes: ativar cobra PD na hora sem gastar a ação e cada turno pede para manter", async () => {
  const { window, document, salva, ficha } = await abrir();
  ficha.recursos["determinacao-atual"] = "4";
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const escolher = (id, valor) => { document.getElementById(id).value = valor; };
  escolher("origem", "local:luna"); escolher("lado", "aliado"); document.getElementById("adicionar").click();
  escolher("origem", "criatura:vigia"); escolher("lado", "inimigo"); document.getElementById("adicionar").click();
  document.getElementById("iniciar").click();
  await esperar();
  await dispensarReacao(document, salva);
  document.getElementById("combate-ia").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }

  document.querySelector("#combate-grade .combate-jogador").click();
  assert.ok(document.getElementById("combate-menu-eu"));
  document.querySelector('#combate-menu-eu [data-aba="persistentes"]').click();
  const caixas = [...document.querySelectorAll("#combate-menu-eu input")];
  assert.equal(caixas.length, 2);
  for (const caixa of caixas) { caixa.checked = true; caixa.dispatchEvent(new window.Event("change")); }
  [...document.querySelectorAll("#combate-menu-eu button")].find((b) => b.textContent === "Revisar ativação").click();
  assert.equal(document.getElementById("combate-menu-eu"), null);
  // Nada é cobrado até confirmar no balão abaixo do personagem.
  assert.equal(salva().combate.combatentes.find((c) => c.lado === "jogador").ativos?.length || 0, 0);
  const balao = document.getElementById("combate-confirmar-ativacao");
  assert.ok(balao);
  [...balao.querySelectorAll("button")].find((x) => x.textContent === "Confirmar").click();
  await esperar();
  let eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.deepEqual(eu.ativos, ["Escudo", "Foco"]);
  assert.equal(eu.determinacao, 1);
  assert.equal(salva().combate.agiu, false);
  assert.equal(document.getElementById("combate-confirmar-ativacao"), null);

  document.getElementById("combate-turno").click();
  await esperar();
  while (!/Turno de Luna/.test(document.getElementById("turno").textContent)) { document.getElementById("combate-turno").click(); await esperar(); }
  assert.ok(document.getElementById("combate-manutencao"));
  assert.equal(document.getElementById("combate-turno").disabled, true);
  // Com 1 PD só dá para manter uma; a outra vem desmarcada.
  const marcas = [...document.querySelectorAll("#combate-manutencao input")];
  assert.equal(marcas.filter((m) => m.checked).length, 1);
  document.querySelector("#combate-manutencao button").click();
  await esperar();
  assert.equal(document.getElementById("combate-manutencao"), null);
  eu = salva().combate.combatentes.find((c) => c.lado === "jogador");
  assert.equal(eu.ativos.length, 1);
  assert.equal(eu.determinacao, 0);
  assert.equal(salva().combate.manutencao, undefined);
  assert.equal(ficha.recursos["determinacao-atual"], "4");
  window.close();
});

test("IA na cena ativa persistentes de NPC com bônus e custo", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const criatura = { nome: "Vigia", nivel: 1, vida: 300, armadura: 0 };
  const combate = motor.iniciar({ jogador: { ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 300, defesa: 0, iniciativa: 20 },
    inimigos: [{ nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 300, vidaMaxima: 300,
      determinacao: 4, determinacaoMaxima: 5, defesa: 0, nivel: 1, iniciativa: 5 }] });
  const aberta = await abrir([criatura], { versao: 3, cenario: "", ia: true, combate });
  try {
    simularLayoutCamera(aberta);
    aberta.document.getElementById("combate-turno").click();
    await esperarCondicao(() => aberta.salva().combate.combatentes.find((x) => x.nome === "Luna").manutencaoPersistentesRodada === 1);
    const npc = aberta.salva().combate.combatentes.find((x) => x.nome === "Luna");
    assert.equal(npc.determinacao, 1);
    assert.equal(npc.defesa, 1);
    assert.deepEqual(npc.ativos, ["Escudo", "Foco"]);
  } finally { aberta.window.close(); }
});

test("criatura ativa e desativa aura persistente pela gaveta", async () => {
  const criaturas = [{ id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
    atributos: { fisico: 4 }, pericias: { bruxaria: 4 },
    habilidades: [{ nome: "Aura", detalhes: { isDano: true, aura: true, persistente: true,
      efeitos: { danoVida: "1d4", area: 2 } } }] }];
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Alvo", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  Object.assign(combate.combatentes[0], { x: 4, y: 4 });
  Object.assign(combate.combatentes[1], { x: 5, y: 4 });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, combate });
  try {
    const alterar = async (marcar) => {
      aberta.document.querySelector(".combate-jogador").click();
      aberta.document.querySelector('#combate-menu-eu [data-aba="persistentes"]').click();
      const caixa = aberta.document.querySelector("#combate-menu-eu input");
      assert.ok(caixa);
      caixa.checked = marcar;
      caixa.dispatchEvent(new aberta.window.Event("change"));
      [...aberta.document.querySelectorAll("#combate-menu-eu button")].find((b) => b.textContent === "Revisar ativação").click();
      [...aberta.document.querySelectorAll("#combate-confirmar-ativacao button")].find((b) => b.textContent === "Confirmar").click();
      await esperarCondicao(() => aberta.salva().combate.auras?.length === (marcar ? 1 : 0)
        && !aberta.document.querySelector("#combate-confirmar-ativacao")
        && !aberta.document.getElementById("combate-turno").disabled);
    };
    await alterar(true);
    assert.equal(aberta.salva().combate.auras.length, 1);
    assert.ok(aberta.salva().combate.combatentes.find((x) => x.nome === "Alvo").vida < 30);
    await alterar(false);
    assert.equal(aberta.salva().combate.auras.length, 0);
  } finally { aberta.window.close(); }
});

test("persistente que também invoca aguarda a conjuração antes de marcar aura ou ferir alvo", async () => {
  const criaturas = [{ id: "arauto", nome: "Arauto", vida: 30, nivel: 1, armadura: 0,
    atributos: { fisico: 4 }, pericias: { bruxaria: 4 },
    habilidades: [{ nome: "Consagração", detalhes: { isDano: true, aura: true, persistente: true, bonusArmadura: 3,
      tempoAtivacao: 5, invocacao: { modelo: "bestiario", criaturaId: "servo" }, efeitos: { danoVida: "1d4", area: 2 } } }] },
  { id: "servo", nome: "Servo", vida: 10, nivel: 1, armadura: 0 }];
  const motor = require("./combate-solo.js");
  motor.definirGrade(36, 18);
  const combate = motor.iniciar({ jogador: { nome: "Arauto", tipo: "criatura", dados: criaturas[0],
    vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 20 },
  inimigos: [{ nome: "Alvo", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 }] });
  Object.assign(combate.combatentes[0], { x: 4, y: 4 });
  Object.assign(combate.combatentes[1], { x: 5, y: 4 });
  const aberta = await abrir(criaturas, { versao: 3, cenario: "", ia: false, grade: { largura: 36, altura: 18 }, combate });
  try {
    aberta.document.querySelector(".combate-jogador").click();
    aberta.document.querySelector('#combate-menu-eu [data-aba="persistentes"]').click();
    const caixa = aberta.document.querySelector("#combate-menu-eu input");
    caixa.checked = true;
    caixa.dispatchEvent(new aberta.window.Event("change"));
    [...aberta.document.querySelectorAll("#combate-menu-eu button")].find((b) => b.textContent === "Revisar ativação").click();
    [...aberta.document.querySelectorAll("#combate-confirmar-ativacao button")].find((b) => b.textContent === "Confirmar").click();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const estado = aberta.salva().combate;
    assert.equal(estado.auras?.length || 0, 0);
    assert.equal(estado.combatentes[0].concentracao.turnosRestantes, 5);
    assert.equal(estado.combatentes[0].defesa, 0);
    assert.equal(estado.combatentes[1].vida, 30);
    assert.equal(aberta.document.querySelector('[data-x="5"][data-y="4"]').classList.contains("combate-aura"), false);
  } finally { aberta.window.close(); }
});

test("o seletor não repete fichas, filtra por tipo e busca pelo nome", async () => {
  const { window, document } = await abrir([{ id: "a", nome: "Corvo", vida: 4, nivel: 1, armadura: 0 }, { id: "b", nome: "corvo", vida: 4, nivel: 1, armadura: 0 },
    { id: "c", nome: "Lobo", vida: 6, nivel: 2, armadura: 0 }]);
  const nomes = () => [...document.querySelectorAll("#lista-fontes .fonte-nome")].map((n) => n.textContent);
  assert.deepEqual(nomes(), ["Corvo", "Lobo", "Luna"]);
  document.getElementById("busca").value = "lo";
  document.getElementById("busca").dispatchEvent(new window.Event("input"));
  assert.deepEqual(nomes(), ["Lobo"]);
  document.getElementById("busca").value = "";
  document.querySelector('#filtros [data-tipo="Personagem"]').click();
  assert.deepEqual(nomes(), ["Luna"]);
  document.querySelector("#lista-fontes .fonte-acoes button").click();
  assert.match(document.getElementById("preparados").textContent, /Luna · Aliado/);
  window.close();
});

test("a cena lê a IA salva na ficha de cada criatura e não oferece editor próprio", async () => {
  const { window, document, salva } = await abrir([{ id: "vigia", nome: "Vigia", vida: 8, nivel: 1, armadura: 0, ia: { distancia: 3 } }, { id: "lobo", nome: "Lobo", vida: 8, nivel: 1, armadura: 0 }]);
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const adicionar = (id, lado) => { document.getElementById("origem").value = id; document.getElementById("lado").value = lado; document.getElementById("adicionar").click(); };
  adicionar("local:luna", "aliado");
  adicionar("criatura:vigia", "inimigo");
  adicionar("criatura:lobo", "inimigo");
  assert.equal(document.querySelector(".editor-ia, #editor-ia-batalha"), null);
  document.getElementById("iniciar").click();
  await esperar();
  const [vigia, lobo] = ["Vigia", "Lobo"].map((nome) => salva().combate.combatentes.find((c) => c.nome === nome));
  assert.deepEqual(vigia.dados.ia, { distancia: 3 });
  assert.equal(lobo.dados.ia, undefined);
  assert.equal(document.getElementById("reforcos").hidden, true);
  window.close();
});

test("tocar num inimigo abre o balão de ações e a rolagem mostra os totais detalhados", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 5 }] });
  combate.combatentes[0].x = 4;
  combate.combatentes[0].y = 4;
  combate.combatentes[1].x = 5;
  combate.combatentes[1].y = 4;
  const { window, document } = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  let cancelada = false;
  window.animarDados3D = () => () => { cancelada = true; };
  assert.equal(document.getElementById("combate-balao-alvo"), null);
  document.querySelector("#combate-grade .combate-inimigo").click();
  const balao = document.getElementById("combate-balao-alvo");
  assert.ok(balao);
  assert.match(balao.textContent, /Vigia/);
  assert.ok(balao.querySelectorAll(".balao-acoes button").length > 0);
  const disponivel = [...balao.querySelectorAll(".balao-acoes button")].find((b) => !b.disabled);
  assert.ok(disponivel);
  disponivel.click();
  await esperar();
  assert.ok(document.querySelector("#resultado-dados .caixa-total"));
  assert.ok(document.querySelector("#resultado-dados .resultado-dano summary"));
  document.getElementById("alternar-dados").click();
  assert.equal(cancelada, true);
  assert.equal(document.getElementById("painel-dados").hidden, true);
  assert.equal(document.getElementById("combate-balao-alvo"), null);
  assert.equal(document.getElementById("status-cena").textContent.includes("salva"), false);
  window.close();
});

test("alternador esconde os dados e preserva o último resultado para reabrir", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 10 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 5 }] });
  Object.assign(combate.combatentes[0], { x: 4, y: 4 });
  Object.assign(combate.combatentes[1], { x: 5, y: 4 });
  const { window, document } = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    let animacoes = 0;
    window.animarDados3D = () => { animacoes++; return () => {}; };
    const alternar = document.getElementById("alternar-dados");
    alternar.click();
    assert.equal(alternar.getAttribute("aria-pressed"), "false");
    document.querySelector("#combate-grade .combate-inimigo").click();
    [...document.querySelectorAll("#combate-balao-alvo .balao-acoes button")].find((b) => !b.disabled).click();
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(document.getElementById("painel-dados").hidden, true);
    assert.equal(animacoes, 0);
    assert.ok(document.querySelector("#resultado-dados .caixa-total"));
    alternar.click();
    assert.equal(alternar.getAttribute("aria-pressed"), "true");
    assert.equal(document.getElementById("painel-dados").hidden, false);
  } finally { window.close(); }
});

test("contra-atacar um ataque avisado resolve o revide e avança o combate", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 },
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 10 }] });
  Object.assign(combate.combatentes[0], { x: 4, y: 4 });
  Object.assign(combate.combatentes[1], { x: 5, y: 4 });
  combate.avisoAtaquePendente = { atacanteId: "inimigo-1", alvoId: "jogador",
    acao: { nome: "Golpe", tipo: "Ataque", atributo: "fisico", pericia: "luta", ataque: true, alcanceTexto: "Corpo a corpo" } };
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    aberta.window.Math.random = () => 0.9;
    vm.runInContext(`{
      const original = equipamentoSolo.resolver;
      equipamentoSolo.resolver = (fonte, acao, ...resto) => {
        const resultado = original(fonte, acao, ...resto);
        return acao.tipo ? resultado : { ...resultado, teste: { ...resultado.teste, total: 9999 } };
      };
    }`, aberta.contexto);
    const botao = [...aberta.document.querySelectorAll("#combate-aviso-ataque button")].find((b) => b.textContent === "Contra-atacar");
    assert.ok(botao);
    botao.click();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.doesNotMatch(aberta.document.getElementById("status-cena").textContent, /undefined|erro/i);
    assert.equal(aberta.salva().combate.avisoAtaquePendente, undefined);
    assert.ok(aberta.salva().combate.combatentes.find((c) => c.id === "inimigo-1").vida < 80);
  } finally { aberta.window.close(); }
});

test("aviso de área centrada em aliado oferece a reação do jogador", async () => {
  const motor = require("./combate-solo.js");
  motor.definirGrade(16, 12);
  const criatura = { nome: "Vigia", nivel: 1, vida: 80, armadura: 0 };
  const combate = motor.iniciar({ jogador: { nome: "Luna", tipo: "npc", fonteId: "local:luna", vida: 30, vidaMaxima: 30, defesa: 0, nivel: 1, iniciativa: 5 },
    aliados: [{ nome: "Aliado", vida: 10, vidaMaxima: 10, defesa: 0, nivel: 1, iniciativa: 4 }],
    inimigos: [{ ...criatura, tipo: "criatura", dados: criatura, vidaMaxima: 80, defesa: 0, iniciativa: 10 }] });
  const posicoes = { jogador: [4, 4], "aliado-1": [5, 4], "inimigo-1": [6, 4] };
  for (const x of combate.combatentes) [x.x, x.y] = posicoes[x.id];
  combate.avisoAtaquePendente = { atacanteId: "inimigo-1", alvoId: "aliado-1", reacaoAlvoId: "jogador",
    acao: { nome: "Explosão", tipo: "Ataque", pericia: "luta", ataque: true, alcanceTexto: "1", area: 2 } };
  const aberta = await abrir(undefined, { versao: 3, cenario: "", ia: false, combate });
  try {
    assert.match(aberta.document.getElementById("combate-aviso-ataque").textContent, /vai atacar Luna/);
    assert.ok([...aberta.document.querySelectorAll("#combate-aviso-ataque button")].some((b) => b.textContent === "Não reagir"));
  } finally { aberta.window.close(); }
});

test("o aviso de ataque oferece as reações antes da rolagem, sem abrir modal", async () => {
  const { window, document, salva } = await abrir();
  const esperar = () => new Promise((resolver) => setTimeout(resolver, 20));
  const adicionar = (id, lado) => {
    document.getElementById("origem").value = id;
    document.getElementById("lado").value = lado;
    document.getElementById("adicionar").click();
  };
  adicionar("local:luna", "aliado");
  adicionar("criatura:vigia", "inimigo");
  document.getElementById("iniciar").click();
  await esperar();
  for (let i = 0; i < 10 && !salva().combate.avisoAtaquePendente; i += 1) {
    const c = salva().combate;
    if (c.reacaoMovimentoPendente) {
      [...document.querySelectorAll("#combate-reacao button")].find((b) => b.textContent === "Não reagir").click();
    } else if (c.reacaoPendente) {
      [...document.querySelectorAll("#combate-reacao button")].find((b) => b.textContent === "Não reagir").click();
    } else if (!document.getElementById("combate-turno").disabled) document.getElementById("combate-turno").click();
    await esperar();
  }
  const aviso = document.getElementById("combate-aviso-ataque");
  assert.ok(aviso);
  assert.match(aviso.textContent, /vai atacar/);
  assert.equal(aviso.parentElement.classList.contains("equipes"), true);
  assert.equal(aviso.getAttribute("aria-modal"), null);
  const botoes = [...aviso.querySelectorAll("button")].map((b) => b.textContent);
  assert.ok(botoes.includes("Defender"));
  assert.ok(botoes.includes("Esquivar"));
  assert.ok(botoes.includes("Não reagir"));
  assert.ok(botoes.every((texto) => ["Defender", "Esquivar", "Contra-atacar", "Não reagir"].includes(texto)));
  window.close();
  window.close();
});
