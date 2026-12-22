const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

async function abrir(memoria) {
  const html = fs.readFileSync(path.join(__dirname, "..", "vampiro", "ficha.html"), "utf8");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://site.test/vampiro/ficha.html" });
  const w = dom.window;
  w.structuredClone = structuredClone;
  w.crypto.randomUUID = require("node:crypto").randomUUID;
  w.armazenamentoFichas = {
    ler: async () => structuredClone(memoria.valor),
    salvarSeIgual: async (_chave, valor, anterior) => {
      if (JSON.stringify(memoria.valor) !== JSON.stringify(anterior)) throw new Error("As fichas foram alteradas em outra aba.");
      memoria.valor = structuredClone(valor);
    }
  };
  w.vampiroRegras = require("./vampiro-regras.js");
  w.eval(fs.readFileSync(path.join(__dirname, "vampiro-ficha.js"), "utf8"));
  await new Promise((resolve) => setImmediate(resolve));
  return dom;
}

test("edita, salva, reabre e rola usando os dados da ficha", async () => {
  const memoria = {};
  const dom = await abrir(memoria);
  const w = dom.window;
  const doc = w.document;
  assert.equal(doc.querySelector("#aplicacao").disabled, false, doc.querySelector("#status").textContent);
  const nome = doc.querySelector('[name="nome"]');
  nome.value = "Marta";
  nome.dispatchEvent(new w.Event("input", { bubbles: true }));
  doc.querySelector('[aria-label="Força: 3"]').click();
  const permanente = doc.querySelector('[aria-label="Força de Vontade permanente: 2"]');
  permanente.click();
  doc.querySelector('[aria-label="Força de Vontade atual: 2"]').click();
  doc.querySelector("#saude button").click();
  doc.querySelector("#modo").click();
  assert.equal(doc.querySelector('[name="nome"]').disabled, true);
  doc.querySelector("#dado-atributo").value = "fisicos|Força";
  doc.querySelector("#dado-extra").value = "-1";
  w.Math.random = () => 0.9;
  doc.querySelector("#usar-vontade").checked = true;
  doc.querySelector("#rolagem").dispatchEvent(new w.Event("submit", { bubbles: true, cancelable: true }));
  assert.match(doc.querySelector("#resultado").textContent, /3 sucesso/);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(memoria.valor.fichas[0].dados.vontade.atual, 1);
  dom.window.close();
  const reaberta = await abrir(memoria);
  assert.equal(reaberta.window.document.querySelector('[name="nome"]').value, "Marta");
  assert.match(reaberta.window.document.querySelector("#saude button").textContent, /contusão/);
  assert.equal(reaberta.window.document.querySelector('[aria-label="Força: 3"]').getAttribute("aria-pressed"), "true");
  reaberta.window.close();
});

test("avisa e preserva os dados se outra aba salvar primeiro", async () => {
  const memoria = {};
  const primeira = await abrir(memoria);
  const segunda = await abrir(memoria);
  const alterar = (dom, valor) => {
    const nome = dom.window.document.querySelector('[name="nome"]');
    nome.value = valor;
    nome.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  };
  alterar(primeira, "Primeira");
  await new Promise((resolve) => setImmediate(resolve));
  alterar(segunda, "Segunda");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(memoria.valor.fichas[0].dados.identidade.nome, "Primeira");
  assert.match(segunda.window.document.querySelector("#status").textContent, /outra aba/);
  primeira.window.close();
  segunda.window.close();
});

test("importação inválida informa o erro sem substituir fichas existentes", async () => {
  const memoria = {};
  const dom = await abrir(memoria);
  const w = dom.window;
  const entrada = w.document.querySelector("#importar");
  Object.defineProperty(entrada, "files", { configurable: true, value: [{ size: 2, text: async () => "{}" }] });
  entrada.dispatchEvent(new w.Event("change", { bubbles: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.match(w.document.querySelector("#status").textContent, /Não foi possível importar/);
  assert.equal(w.document.querySelectorAll("#personagem option").length, 1);
  dom.window.close();
});

test("importa ficha válida como personagem separado e salva o resultado", async () => {
  const memoria = {};
  const dom = await abrir(memoria);
  const w = dom.window;
  const ficha = require("./vampiro-regras.js").novaFicha();
  ficha.identidade.nome = "Importada";
  const entrada = w.document.querySelector("#importar");
  Object.defineProperty(entrada, "files", { configurable: true, value: [{ size: 100, text: async () => JSON.stringify(ficha) }] });
  entrada.dispatchEvent(new w.Event("change", { bubbles: true }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(w.document.querySelectorAll("#personagem option").length, 2);
  assert.equal(w.document.querySelector('[name="nome"]').value, "Importada");
  assert.equal(memoria.valor.fichas.length, 2);
  dom.window.close();
});
