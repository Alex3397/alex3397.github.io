// Teste da camada de DOM da tela única: carrega rpg/solo.html no jsdom (sem rede) e exercita gavetas, foco e o menu Mestre.
const test = require("node:test");
const { after } = test;
const assert = require("node:assert/strict");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");

const arquivo = path.join(__dirname, "..", "rpg", "solo.html");

const janelas = [];
// Garante que o relógio da página não mantenha o processo vivo se um teste falhar antes do close.
after(() => janelas.forEach((w) => w.close()));

async function abrir() {
  const erros = [];
  const virtual = new VirtualConsole();
  virtual.on("jsdomError", (e) => erros.push(e.message));
  const dom = await JSDOM.fromFile(arquivo, {
    runScripts: "dangerously", resources: "usable", pretendToBeVisual: true, virtualConsole: virtual,
    beforeParse(window) {
      // Em file:// o jsdom nega o localStorage; usa um armazenamento em memória.
      const memoria = new Map();
      Object.defineProperty(window, "localStorage", { value: { getItem: (k) => (memoria.has(k) ? memoria.get(k) : null), setItem: (k, v) => memoria.set(k, String(v)), removeItem: (k) => memoria.delete(k), clear: () => memoria.clear() } });
      window.structuredClone = structuredClone; window.fetch = () => Promise.reject(new Error("sem rede")); }
  });
  janelas.push(dom.window);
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

const comPersonagem = async (dom) => {
  const { soloTela } = dom.window;
  soloTela.atualizar({ ...dom.window.eval("solo.novoEstado()"), local: "Refeitório",
    personagem: { fonte: "local:a", nome: "Kaelen", nivel: 2, vida: 10, vidaMaxima: 10, determinacao: 5, determinacaoMaxima: 5, furtividadeGuardados: [] } });
  await new Promise((resolver) => setTimeout(resolver, 100));
};

test("com personagem, o tutorial aparece, avança e não volta depois de pular", async () => {
  const { dom, document } = await abrir();
  await comPersonagem(dom);
  const caixa = document.getElementById("tu-tutorial");
  assert.equal(caixa.hidden, false);
  assert.match(caixa.textContent, /Dica 1\//);
  caixa.querySelector("button.principal").click();
  assert.match(caixa.textContent, /Dica 2\//);
  [...caixa.querySelectorAll("button")].find((b) => b.textContent === "Pular").click();
  assert.equal(caixa.hidden, true);
  assert.equal(dom.window.localStorage.getItem("solo-tutorial-visto"), "1");
  await comPersonagem(dom);
  assert.equal(caixa.hidden, true);
  dom.window.close();
});

test("com personagem, o dock liga e o cartão de um marcador mostra as ações e fecha", async () => {
  const { dom, document } = await abrir();
  await comPersonagem(dom);
  assert.equal(document.getElementById("tu-d-mochila").disabled, false);
  assert.match(document.getElementById("tu-d-nome").textContent, /Kaelen/);
  dom.window.soloTelaGancho.aoMarcador({ id: "p1", origem: "ponto", tipo: "npc", x: 1, y: 1, rotulo: "NPC: Mercador", texto: "Alguém.", ponto: {} });
  const cartao = document.getElementById("tu-cartao");
  assert.equal(cartao.hidden, false);
  assert.match(cartao.textContent, /Falar/);
  cartao.querySelector(".tu-fechar").click();
  assert.equal(cartao.hidden, true);
  dom.window.close();
});

test("a tela começa narrativa e a voz leva à exploração e de volta", async () => {
  const { dom, document, erros } = await abrir();
  const palco = document.getElementById("tu-palco");
  assert.equal(palco.dataset.vista, "narrativa");
  assert.ok(document.getElementById("tu-narrativa-texto").textContent.length > 0);
  dom.window.soloVoz.executarTexto("explorar");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(palco.dataset.vista, "mapa");
  dom.window.soloVoz.executarTexto("voltar para a narrativa");
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(palco.dataset.vista, "narrativa");
  assert.deepEqual(erros, []);
  dom.window.close();
});

test("diálogos de confirmação respondem por voz", async () => {
  const { dom, document } = await abrir();
  document.getElementById("tu-nar-fim-cena").disabled = false;
  document.getElementById("tu-fim-cena").click();
  assert.equal(document.getElementById("tu-modal").hidden, false);
  dom.window.soloVoz.executarTexto("cancelar");
  assert.equal(document.getElementById("tu-modal").hidden, true);
  dom.window.close();
});
