// Teste da camada de DOM da tela única: carrega rpg/solo.html no jsdom (sem rede) e exercita gavetas, foco e o menu Mestre.
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");

const arquivo = path.join(__dirname, "..", "rpg", "solo.html");

async function abrir() {
  const erros = [];
  const virtual = new VirtualConsole();
  virtual.on("jsdomError", (e) => erros.push(e.message));
  const dom = await JSDOM.fromFile(arquivo, {
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: virtual,
    beforeParse(window) { window.structuredClone = structuredClone; window.fetch = () => Promise.reject(new Error("sem rede")); }
  });
  await new Promise((resolver) => { if (dom.window.document.readyState === "complete") resolver(); else dom.window.addEventListener("load", resolver); });
  await new Promise((resolver) => setTimeout(resolver, 200));
  return { dom, document: dom.window.document, erros };
}

test("a tela única monta topo, dock e gavetas sem erros de script", async () => {
  const { dom, document, erros } = await abrir();
  assert.deepEqual(erros, []);
  for (const id of ["tu-dock", "tu-folhas", "tu-modal", "tu-cartao"]) assert.ok(document.getElementById(id), id);
  for (const id of ["mover", "atacar", "rituais", "mochila", "assimilacoes", "descansar", "pericia"]) assert.ok(document.getElementById(`tu-d-${id}`), id);
  dom.window.close();
});

test("sem personagem, os botões do dock ficam desativados", async () => {
  const { dom, document } = await abrir();
  for (const id of ["atacar", "rituais", "mochila", "assimilacoes", "descansar", "pericia"]) assert.equal(document.getElementById(`tu-d-${id}`).disabled, true, id);
  dom.window.close();
});

test("a gaveta abre, marca aria-expanded e fecha com o botão de fechar", async () => {
  const { dom, document } = await abrir();
  const botao = document.getElementById("tu-btn-diario");
  botao.click();
  const folha = document.getElementById("tu-folha-diario");
  assert.equal(folha.hidden, false);
  assert.equal(botao.getAttribute("aria-expanded"), "true");
  assert.ok(document.body.classList.contains("tu-folha-aberta"));
  folha.querySelector(".tu-fechar").click();
  assert.equal(folha.hidden, true);
  assert.equal(botao.getAttribute("aria-expanded"), "false");
  assert.ok(!document.body.classList.contains("tu-folha-aberta"));
  dom.window.close();
});

test("abrir outra gaveta fecha a anterior e clicar de novo no mesmo botão fecha", async () => {
  const { dom, document } = await abrir();
  document.getElementById("tu-btn-diario").click();
  document.getElementById("tu-btn-mestre").click();
  assert.equal(document.getElementById("tu-folha-diario").hidden, true);
  assert.equal(document.getElementById("tu-folha-mestre").hidden, false);
  document.getElementById("tu-btn-mestre").click();
  assert.equal(document.getElementById("tu-folha-mestre").hidden, true);
  dom.window.close();
});

test("o tutorial não aparece sem personagem", async () => {
  const { dom, document } = await abrir();
  assert.equal(document.getElementById("tu-tutorial").hidden, true);
  dom.window.close();
});

test("o relógio do jogo não corre sem personagem nem mundo", async () => {
  const { dom, document } = await abrir();
  const antes = document.getElementById("tu-relogio").textContent;
  await new Promise((resolver) => setTimeout(resolver, 2200));
  assert.equal(document.getElementById("tu-relogio").textContent, antes);
  dom.window.close();
});
