const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const consequencias = require("./consequencias-rpg.js");

test("tabelas cobrem todos os resultados e rejeitam dados inválidos", () => {
  for (const tipo of ["vida", "sanidade"]) {
    for (let valor = 1; valor <= 20; valor++) assert.ok(consequencias.resultado(tipo, valor));
    assert.throws(() => consequencias.resultado(tipo, 0), /inválido/);
    assert.throws(() => consequencias.resultado(tipo, 21), /inválido/);
  }
  assert.throws(() => consequencias.resultado("outra", 1), /inválido/);
  assert.match(consequencias.resultado("vida", 20), /estabiliza/);
  assert.match(consequencias.resultado("sanidade", 20), /1 PD/);
});

test("teste de morte exibe o dado de medo quando a rolagem foi afetada", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  global.simulacaoCombate = { resolver: () => ({ teste: { total: 12, critico: false },
    dados: [], medo: { valor: 10, invalidados: 2 } }) };
  try {
    const controle = consequencias.criarControle(raiz, { dadosFicha: () => ({
      identificacao: { nome: "Ana" }, recursos: { "vida-atual": 0, "vida-maxima": 20 }
    }), aoAlterar: () => {}, aoMudarRecurso: () => {} });
    controle.rolar("vida");
    assert.match(raiz.querySelector('[role="status"]').textContent, /Dado de medo: 10; 2 dado\(s\) anulado\(s\)/);
  } finally { delete global.simulacaoCombate; dom.window.close(); }
});

test("controles apresentam tabelas e resultado sem alterar recursos", () => {
  const dom = new JSDOM('<div id="tabelas"></div><input value="12">');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  assert.equal(raiz.querySelectorAll("details").length, 2);
  raiz.querySelector("button").click();
  assert.match(raiz.querySelector('[role="status"]').textContent, /^\d+: /);
  assert.equal(dom.window.document.querySelector("input").value, "12");
  dom.window.close();
});

test("condições são guardadas, aplicam passos e podem ser removidas ou expirar", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  let alteracoes = 0;
  const controle = consequencias.criarControle(raiz, { dadosFicha: () => ({}), aoAlterar: () => alteracoes++, aoMudarRecurso: () => {} });
  raiz.dispatchEvent(new dom.window.CustomEvent("consequencia-sorteada", { detail: { tipo: "vida", valor: 3 } }));
  raiz.dispatchEvent(new dom.window.CustomEvent("consequencia-sorteada", { detail: { tipo: "sanidade", valor: 8 } }));
  let salvo = controle.coletar();
  assert.equal(consequencias.passos(salvo.condicoes, "fisico"), 2);
  assert.equal(consequencias.efeitos(salvo.condicoes).teste, 2);
  controle.carregar(JSON.parse(JSON.stringify(salvo)));
  assert.equal(raiz.querySelectorAll("button").length >= 4, true);
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
  salvo = controle.coletar();
  assert.equal(salvo.condicoes.length, 1);
  assert.equal(salvo.condicoes[0].valor, 3);
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Remover condição").click();
  assert.equal(controle.coletar().condicoes.length, 0);
  assert.ok(alteracoes >= 5);
  dom.window.close();
});

test("avançar turno aplica hemorragia até a condição ser removida", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  const danos = [];
  consequencias.criarControle(raiz, { dadosFicha: () => ({}), aoAlterar: () => {},
    aoMudarRecurso: (nome, valor) => danos.push({ nome, valor }) });
  raiz.dispatchEvent(new dom.window.CustomEvent("consequencia-sorteada", { detail: { tipo: "vida", valor: 8 } }));
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
  assert.equal(danos.length, 1);
  assert.equal(danos[0].nome, "vida");
  assert.ok(danos[0].valor <= -1 && danos[0].valor >= -4);
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Remover condição").click();
  assert.equal([...raiz.querySelectorAll("button")].some((b) => b.textContent === "Avançar turno das condições"), false);
  dom.window.close();
});

test("efeitos aplicados são persistidos, substituídos, removidos e avançam por turno", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  const recursos = [];
  const controle = consequencias.criarControle(raiz, { dadosFicha: () => ({}), aoAlterar: () => {},
    aoMudarRecurso: (nome, valor) => recursos.push([nome, valor]) });
  assert.throws(() => controle.aplicarCondicao("inexistente", 1), /válida/);
  assert.throws(() => controle.aplicarCondicao("sangrando", 0), /duração/);
  controle.aplicarCondicao("sangrando", 1);
  controle.aplicarCondicao("sangrando", 2);
  controle.carregar(JSON.parse(JSON.stringify(controle.coletar())));
  assert.equal(controle.coletar().efeitosAplicados.length, 1);
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
  assert.deepEqual(recursos, [["vida", -2]]);
  assert.equal(controle.coletar().efeitosAplicados[0].rodadas, 1);
  [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Remover condição").click();
  assert.equal(controle.coletar().efeitosAplicados.length, 0);
  dom.window.close();
});

test("gaveta acompanha alterações do catálogo sem acumular assinaturas por turno", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  const assinantes = [];
  global.regrasCatalogo = { assinar: (funcao) => assinantes.push(funcao) };
  try {
    const controle = consequencias.criarControle(raiz, { dadosFicha: () => ({}), aoAlterar: () => {}, aoMudarRecurso: () => {} });
    controle.aplicarCondicao("sangrando", 3);
    assert.equal(assinantes.length, 1);
    [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
    [...raiz.querySelectorAll("button")].find((b) => b.textContent === "Avançar turno das condições").click();
    assert.equal(assinantes.length, 1);
  } finally {
    delete global.regrasCatalogo;
    dom.window.close();
  }
});

test("resultado 20 estabiliza e recuperação limpa o estado de morte", () => {
  const dom = new JSDOM('<details><div id="tabelas"></div></details>');
  const raiz = dom.window.document.getElementById("tabelas");
  consequencias.montar(raiz);
  const controle = consequencias.criarControle(raiz, { dadosFicha: () => ({ recursos: { "vida-atual": 0 } }),
    aoAlterar: () => {}, aoMudarRecurso: () => {} });
  raiz.dispatchEvent(new dom.window.CustomEvent("consequencia-sorteada", { detail: { tipo: "vida", valor: 20 } }));
  assert.equal(controle.coletar().estabilizado, true);
  assert.throws(() => controle.rolar("vida"), /estabilizado/);
  controle.recuperar();
  assert.equal(controle.coletar().estabilizado, undefined);
  assert.equal(controle.coletar().dificuldadeMorte, 10);
  dom.window.close();
});

test("gaveta abre por gesto da borda e fecha pelo cabeçalho sem interceptar rolagem do conteúdo", () => {
  const dom = new JSDOM('<button class="abrir-consequencias" aria-expanded="false"></button><div class="consequencias-fundo" hidden></div><aside class="gaveta-consequencias"><header><button class="fechar-consequencias"></button></header><div data-tabelas-consequencias></div></aside>');
  const { document, Event } = dom.window;
  const raiz = document.querySelector("[data-tabelas-consequencias]");
  const gaveta = document.querySelector(".gaveta-consequencias");
  consequencias.montar(raiz);
  consequencias.criarControle(raiz, { dadosFicha: () => ({}), aoAlterar: () => {}, aoMudarRecurso: () => {} });
  const toque = (alvo, tipo, x, y) => {
    const evento = new Event(tipo, { bubbles: true });
    const ponto = { clientX: x, clientY: y };
    Object.defineProperty(evento, tipo === "touchstart" ? "touches" : "changedTouches", { value: [ponto] });
    alvo.dispatchEvent(evento);
  };
  toque(document.body, "touchstart", 100, dom.window.innerHeight - 10);
  toque(document.body, "touchend", 100, dom.window.innerHeight - 90);
  assert.ok(gaveta.classList.contains("aberta"));
  assert.equal(document.querySelector(".abrir-consequencias").getAttribute("aria-expanded"), "true");
  toque(raiz, "touchstart", 100, 100);
  toque(raiz, "touchend", 100, 190);
  assert.ok(gaveta.classList.contains("aberta"));
  toque(gaveta.querySelector("header"), "touchstart", 100, 100);
  toque(gaveta.querySelector("header"), "touchend", 100, 190);
  assert.equal(gaveta.classList.contains("aberta"), false);
  dom.window.close();
});
