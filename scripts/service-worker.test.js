const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const equipamentos = require("./equipamentos-ficha.js");

function ambiente() {
  const armazenados = new Map();
  const eventos = {};
  const requisicoes = [];
  let arvore = {
    sha: "versao1",
    tree: [
      { type: "tree", path: "Personagens" },
      { type: "blob", path: "Personagens/ficha-heroi.json", sha: "arquivo1" }
    ]
  };
  let falharArquivo = false;
  let falharExclusao = false;
  let conteudoArquivo = () => ({ versao: arvore.sha });
  const caches = {
    async open(nome) {
      if (!armazenados.has(nome)) {
        const dados = new Map();
        armazenados.set(nome, {
          async put(url, resposta) { dados.set(String(url), resposta.clone()); },
          async match(url) { return dados.get(String(url))?.clone(); },
          async addAll(urls) {
            if (new Set(urls).size !== urls.length) throw new Error("URLs duplicadas");
          }
        });
      }
      return armazenados.get(nome);
    },
    async has(nome) { return armazenados.has(nome); },
    async keys() { return [...armazenados.keys()]; },
    async delete(nome) {
      if (falharExclusao) throw new Error("Falha ao remover cache antigo");
      return armazenados.delete(nome);
    }
  };
  const self = {
    registration: { scope: "https://site.test/" },
    location: { origin: "https://site.test" },
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener(tipo, funcao) { eventos[tipo] = funcao; }
  };
  async function fetch(url) {
    requisicoes.push(String(url));
    if (String(url).includes("/git/trees/")) return Response.json(arvore);
    if (String(url).includes("fonts.googleapis.com")) {
      return new Response("url(https://fonts.gstatic.com/a.woff2) url(https://fonts.gstatic.com/a.woff2)");
    }
    if (String(url).includes("/imagensPersonagens/")) return new Response("", { status: 404 });
    if (falharArquivo) return new Response("", { status: 503 });
    return Response.json(conteudoArquivo(String(url)));
  }
  const contexto = vm.createContext({ self, caches, fetch, URL, Response, Headers, console });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "service-worker.js"), "utf8"), contexto);
  return {
    caches, eventos, requisicoes,
    atualizar: () => contexto.atualizar(() => {}),
    offline: (url) => contexto.respostaOffline({ url }),
    definirArvore: (valor) => { arvore = valor; },
    definirConteudo: (funcao) => { conteudoArquivo = funcao; },
    falharArquivo: (valor) => { falharArquivo = valor; },
    falharExclusao: (valor) => { falharExclusao = valor; }
  };
}

test("instala mesmo quando o CSS repete URLs de fontes", async () => {
  const ambienteTeste = ambiente();
  let instalacao;
  ambienteTeste.eventos.install({ waitUntil(promessa) { instalacao = promessa; } });
  await instalacao;
});

test("preserva o snapshot completo quando o download falha e identifica respostas offline", async () => {
  const a = ambiente();
  await a.atualizar();
  assert.ok(a.requisicoes.some((url) => url.includes("/versao1/Personagens/ficha-heroi.json")));
  const url = "https://raw.githubusercontent.com/Alex3397/LancerLore/main/Personagens/ficha-heroi.json";
  const resposta = await a.offline(url);
  assert.equal(resposta.headers.get("X-LancerLore-Offline"), "1");
  assert.equal((await resposta.json()).versao, "versao1");
  const lista = await a.offline("https://api.github.com/repos/Alex3397/LancerLore/contents/Personagens?ref=main");
  assert.equal((await lista.json())[0].name, "ficha-heroi.json");
  assert.equal((await a.offline("https://raw.githubusercontent.com/Alex3397/LancerLore/main/Personagens/inexistente.json")).status, 404);
  const downloadsAntes = a.requisicoes.filter((item) => item.includes("/versao1/")).length;
  await a.atualizar();
  assert.equal(a.requisicoes.filter((item) => item.includes("/versao1/")).length, downloadsAntes);
  assert.equal(a.requisicoes.filter((item) => item.includes("/imagensPersonagens/heroi.png")).length, 2);

  a.definirArvore({
    sha: "versao2",
    tree: [
      { type: "tree", path: "Personagens" },
      { type: "blob", path: "Personagens/ficha-heroi.json", sha: "arquivo2" }
    ]
  });
  a.falharArquivo(true);
  await assert.rejects(a.atualizar(), /HTTP 503/);
  assert.equal((await (await a.offline(url)).json()).versao, "versao1");
  assert.equal(await a.caches.has("lancerlore-dados-versao2"), false);
});

test("reconstitui as listagens usadas pelos catálogos offline", async () => {
  const a = ambiente();
  const pastas = ["Armas", "Rituais", "Armaduras", "Habilidades"];
  a.definirArvore({
    sha: "catalogo",
    tree: [
      { type: "tree", path: "Equipamentos" },
      ...pastas.flatMap((pasta) => [
        { type: "tree", path: `Equipamentos/${pasta}` },
        { type: "blob", path: `Equipamentos/${pasta}/item.json`, sha: pasta }
      ])
    ]
  });
  a.definirConteudo(() => ({ nome: "Item", bonus: "1" }));
  await a.atualizar();
  for (const tipo of ["armas", "rituais", "armaduras"]) {
    const itens = await equipamentos.carregarCatalogo(tipo, (url) => a.offline(url));
    assert.equal(itens.length, 1);
    assert.equal(itens[0].nome, "Item");
  }
});

test("mantém o snapshot novo quando a limpeza do anterior falha", async (t) => {
  const a = ambiente();
  await a.atualizar();
  a.definirArvore({
    sha: "versao2",
    tree: [
      { type: "tree", path: "Personagens" },
      { type: "blob", path: "Personagens/ficha-heroi.json", sha: "arquivo2" }
    ]
  });
  const aviso = console.warn;
  t.after(() => { console.warn = aviso; });
  console.warn = () => {};
  a.falharExclusao(true);
  await a.atualizar();
  assert.equal(await a.caches.has("lancerlore-dados-versao2"), true);
  const url = "https://raw.githubusercontent.com/Alex3397/LancerLore/main/Personagens/ficha-heroi.json";
  assert.equal((await (await a.offline(url)).json()).versao, "versao2");
});
