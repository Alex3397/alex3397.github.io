const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function ambiente(classe = "controle-tela-cheia") {
  const eventos = {};
  const botao = {
    hidden: false,
    setAttribute(nome, valor) { this[nome] = valor; },
    addEventListener(tipo, funcao) { eventos[tipo] = funcao; }
  };
  const status = { hidden: true };
  const controle = {
    hidden: false,
    contains(alvo) { return alvo === botao; },
    querySelector(seletor) { return seletor === ".botao-tela-cheia" ? botao : status; }
  };
  const documento = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {},
    querySelector(seletor) { return seletor.split(", ").includes(`.${classe}`) ? controle : null; },
    addEventListener(tipo, funcao) { eventos[tipo] = funcao; }
  };
  documento.documentElement.requestFullscreen = async () => {
    documento.fullscreenElement = documento.documentElement;
    eventos.fullscreenchange();
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "tela-cheia.js"), "utf8"), { document: documento });
  return { botao, controle, status, documento, eventos };
}

test("ativa a tela cheia e restaura o controle quando o navegador sai dela", async () => {
  const a = ambiente();
  await a.eventos.click();
  assert.equal(a.controle.hidden, true);
  assert.equal(a.botao["aria-pressed"], "true");
  a.documento.fullscreenElement = null;
  a.eventos.fullscreenchange();
  assert.equal(a.controle.hidden, false);
  assert.equal(a.botao.hidden, false);
  assert.equal(a.botao.textContent, "Tela cheia");
  assert.equal(a.botao["aria-pressed"], "false");
});

test("encontra os controles do menu e da ficha editável", async () => {
  for (const classe of ["controle-tela-cheia-menu-ficha", "controle-tela-cheia-ficha-editavel", "controle-tela-cheia-localizacoes"]) {
    const a = ambiente(classe);
    await a.eventos.click();
    assert.equal(a.documento.fullscreenElement, a.documento.documentElement);
    assert.equal(a.controle.hidden, true);
    a.documento.fullscreenElement = null;
    a.eventos.fullscreenchange();
    assert.equal(a.controle.hidden, false);
  }
});

test("informa quando tela cheia não é suportada ou a solicitação falha", async () => {
  const a = ambiente();
  a.documento.fullscreenEnabled = false;
  await a.eventos.click();
  assert.match(a.status.textContent, /indisponível/);
  assert.equal(a.status.hidden, false);
  a.documento.fullscreenEnabled = true;
  a.documento.documentElement.requestFullscreen = async () => { throw new Error("Permissão negada"); };
  await a.eventos.click();
  assert.match(a.status.textContent, /Permissão negada/);
  assert.equal(a.controle.hidden, false);
});

test("não ativa tela cheia ao interagir fora do botão", () => {
  const a = ambiente();
  assert.equal(a.eventos.pointerdown, undefined);
  assert.equal(a.eventos.keydown, undefined);
  assert.equal(a.documento.fullscreenElement, null);
});
