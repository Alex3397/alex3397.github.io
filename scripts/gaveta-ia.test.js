// A gaveta da IA de combate abre pela esquerda e grava `ia` na ficha só com o que o mestre restringiu.
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

const abrir = () => {
  const { window } = new JSDOM("<body></body>", { pretendToBeVisual: true });
  global.document = window.document;
  global.HTMLElement = window.HTMLElement;
  return window;
};
const gavetaIa = require("./gaveta-ia.js");
const acoes = [{ nome: "Arco", ataque: true, alcanceTexto: "Longo" }, { nome: "Faca", ataque: true, alcanceTexto: "Corpo a corpo" }];
const alcance = (a) => (a.alcanceTexto === "Longo" ? 12 : 1);

test("a gaveta lista as ações da ficha e emite a IA editada", () => {
  const window = abrir();
  const mudancas = [];
  const gaveta = gavetaIa.criar({ raiz: window.document.body, acoes: () => acoes, alcance, aoAlterar: (ia) => mudancas.push(ia) });
  const painel = window.document.getElementById("gaveta-ia");
  assert.equal(painel.inert, true);
  gaveta.abrir();
  assert.equal(painel.classList.contains("aberta"), true);
  const caixas = [...painel.querySelectorAll('input[type="checkbox"]')];
  assert.deepEqual(caixas.map((c) => c.value), ["Arco", "Faca"]);
  caixas[1].checked = false;
  caixas[1].dispatchEvent(new window.Event("change"));
  const distancia = painel.querySelector('input[type="number"]');
  distancia.value = "8";
  distancia.dispatchEvent(new window.Event("change"));
  assert.deepEqual(mudancas.at(-1), { acoes: ["Arco"], distancia: 8 });
  assert.deepEqual(gaveta.coletar(), { acoes: ["Arco"], distancia: 8 });
  caixas[1].checked = true;
  caixas[1].dispatchEvent(new window.Event("change"));
  distancia.value = "";
  distancia.dispatchEvent(new window.Event("change"));
  assert.equal(mudancas.at(-1), undefined);
  gaveta.fechar();
  assert.equal(painel.inert, true);
});

test("carregar mostra a IA salva na ficha", () => {
  const window = abrir();
  const gaveta = gavetaIa.criar({ raiz: window.document.body, acoes: () => acoes, alcance, aoAlterar: () => {} });
  gaveta.carregar({ acoes: ["Faca"], distancia: 2 });
  gaveta.abrir();
  const painel = window.document.getElementById("gaveta-ia");
  assert.deepEqual([...painel.querySelectorAll("input:checked")].map((c) => c.value), ["Faca"]);
  assert.equal(painel.querySelector('input[type="number"]').value, "2");
});

test("tamanho do personagem é editado na gaveta e preservado ao reabrir", () => {
  const window = abrir();
  let tamanho = "2";
  const gaveta = gavetaIa.criar({ raiz: window.document.body, acoes: () => acoes, alcance, aoAlterar: () => {},
    tamanho: { obter: () => tamanho, aoAlterar: (valor) => { tamanho = valor; } } });
  gaveta.abrir();
  const seletor = window.document.querySelector('#gaveta-ia select[name="tamanho-personagem"]');
  assert.equal(seletor.value, "2");
  assert.deepEqual([...seletor.options].map((o) => o.value), ["0.5", "1", "2", "3", "4"]);
  seletor.value = "4";
  seletor.dispatchEvent(new window.Event("change"));
  gaveta.fechar();
  gaveta.abrir();
  assert.equal(window.document.querySelector('#gaveta-ia select[name="tamanho-personagem"]').value, "4");
  window.close();
});

test("configura cada invocação na gaveta e preserva as opções ao alterar a distância", () => {
  const window = abrir();
  const invocacoes = [{ nome: "Sussurro", invocacao: { modelo: "bestiario", gatilho: "primeiroDano" } },
    { nome: "Cópia", invocacao: { modelo: "clone" } }];
  const gaveta = gavetaIa.criar({ raiz: window.document.body, acoes: () => invocacoes, alcance, aoAlterar: () => {} });
  gaveta.abrir();
  const grupos = [...window.document.querySelectorAll(".gaveta-ia-invocacao")];
  assert.equal(grupos.length, 2);
  assert.equal(grupos[0].querySelector('[name="gatilho"]').value, "primeiroDano");
  const disparo = grupos[0].querySelector('[name="gatilho"]');
  disparo.value = "acao";
  disparo.dispatchEvent(new window.Event("change"));
  const morte = grupos[1].querySelector('[name="morreAoInvocar"]');
  morte.checked = true;
  morte.dispatchEvent(new window.Event("change"));
  const armas = grupos[1].querySelector('[name="equipamentosClone"]');
  armas.value = "armaPrincipal";
  armas.dispatchEvent(new window.Event("change"));
  const distancia = window.document.querySelector("#gaveta-ia-distancia");
  distancia.value = "3";
  distancia.dispatchEvent(new window.Event("change"));
  const salvo = gaveta.coletar();
  assert.equal(salvo.invocacoes.find((i) => i.nome === "Sussurro").gatilho, "acao");
  assert.equal(salvo.invocacoes.find((i) => i.nome === "Cópia").morreAoInvocar, true);
  assert.equal(salvo.invocacoes.find((i) => i.nome === "Cópia").equipamentosClone, "armaPrincipal");
  assert.equal(salvo.distancia, 3);
  gaveta.fechar();
  gaveta.abrir();
  assert.equal(window.document.querySelectorAll('[name="morreAoInvocar"]')[1].checked, true);
  window.close();
});
