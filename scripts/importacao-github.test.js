const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const { JSDOM } = require("jsdom");
const fs = require("node:fs");
const path = require("node:path");
const importacao = require("./importacao-github.js");
const marcador = require("./marcador-github.js");

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const ficha = (nome, extra = {}) => ({ schemaVersion: 1, identificacao: { nome, nivel: "1" }, ...extra });
const arquivo = "ficha-maya-0123456789abcdef0123456789abcdef.json";
const sha = "a".repeat(40);

function ambiente(remoto, locais = {}, obrigatorio = true) {
  const dados = new Map(Object.entries(locais));
  const lista = new Set(Object.keys(locais).filter((id) => !id.startsWith("sincronizacao:")));
  const armazenamento = {
    async listar() { return [...lista].map((id) => ({ id })); },
    async ler(id) { return structuredClone(dados.get(id)); },
    async salvar(id, valor, listar) { dados.set(id, structuredClone(valor)); if (listar) lista.add(id); },
    async substituirVersaoRemota(id, anterior, novo, meta, opcoes) {
      dados.set(`backups:${id}`, anterior);
      dados.set(`opcoes:${id}`, opcoes);
      dados.set(id, structuredClone(novo));
      dados.set(`sincronizacao:${id}`, structuredClone(meta));
    }
  };
  const buscar = async (url) => {
    const resposta = (corpo, status = 200) => ({ ok: status < 400, status, json: async () => corpo });
    if (url.includes("usar-dados-github.json")) return resposta({ usarDadosGithub: obrigatorio });
    if (url.includes("/contents/rpg/personagens")) return resposta([{ type: "file", name: arquivo, sha }]);
    if (url.includes("/contents/rpg/npcs")) return resposta(null, 404);
    if (url.includes(`/git/blobs/${sha}`)) {
      return resposta({ encoding: "base64", content: Buffer.from(JSON.stringify(remoto)).toString("base64") });
    }
    return resposta(null, 500);
  };
  return { dados, motor: importacao.criar({ armazenamento, buscar, token: () => "t", locks: null, marcador }) };
}

test("baixa fichas novas do GitHub", async () => {
  const { dados, motor } = ambiente(ficha("Maya"));
  const resumo = await motor.importarTudo();
  assert.equal(resumo.novas, 1);
  const salva = dados.get(`remoto:${arquivo}`);
  assert.equal(salva.identificacao.nome, "Maya");
  assert.equal(dados.get(`sincronizacao:remoto:${arquivo}`).sha, sha);
});

test("não importa nem altera fichas quando o marcador está desativado", async () => {
  const id = `remoto:${arquivo}`;
  const local = ficha("Maya local", { origemRepositorio: { pasta: "Personagens", arquivo } });
  const ambienteTeste = ambiente(ficha("Maya"), { [id]: local }, false);
  const resumo = await ambienteTeste.motor.importarTudo();
  assert.equal(resumo.desativada, true);
  assert.equal(ambienteTeste.dados.get(id).identificacao.nome, "Maya local");
});

test("marcador pode ser consultado sem token e erros não habilitam a importação", async () => {
  let chamada;
  assert.equal(await marcador.consultar({ buscar: async (_url, opcoes) => {
    chamada = opcoes;
    return { ok: true, json: async () => ({ usarDadosGithub: false }) };
  } }), false);
  assert.equal(chamada.headers.Authorization, undefined);
  await assert.rejects(marcador.consultar({ buscar: async () => ({ ok: false, status: 500 }) }), /HTTP 500/);
  await assert.rejects(marcador.consultar({ buscar: async () => ({
    ok: true, json: async () => ({ usarDadosGithub: "true" })
  }) }), /inválida/);
});

test("importação não lista arquivos quando a configuração é desativada antes da execução", async () => {
  const chamadas = [];
  const motor = importacao.criar({
    armazenamento: {},
    token: () => "t",
    locks: null,
    marcador,
    buscar: async (url) => {
      chamadas.push(url);
      return { ok: true, json: async () => ({ usarDadosGithub: false }) };
    }
  });
  assert.equal((await motor.importarTudo()).desativada, true);
  assert.equal(chamadas.length, 1);
  assert.match(chamadas[0], /usar-dados-github\.json/);
});

test("marcador ativo importa a versão do GitHub mesmo com alterações locais", async () => {
  const id = `remoto:${arquivo}`;
  const local = ficha("Maya local", { origemRepositorio: { pasta: "Personagens", arquivo } });
  const ambienteTeste = ambiente(ficha("Maya"), { [id]: local }, true);
  const resumo = await ambienteTeste.motor.importarTudo();
  assert.equal(resumo.atualizadas, 1);
  assert.equal(ambienteTeste.dados.get(id).identificacao.nome, "Maya");
  assert.deepEqual(ambienteTeste.dados.get(`opcoes:${id}`), { apagarBackups: true });
});

test("a interface só abre a importação quando o marcador é verdadeiro", async () => {
  for (const habilitado of [false, true]) {
    const dom = new JSDOM("<body></body>", { runScripts: "outside-only", url: "https://site.test/rpg/menu-ficha.html" });
    const { window } = dom;
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.marcadorGithub = { consultar: async () => habilitado };
    window.armazenamentoFichas = {};
    window.fetch = async () => { throw new Error("Requisição inesperada"); };
    window.module = { exports: {} };
    window.eval(fs.readFileSync(path.join(__dirname, "importacao-github.js"), "utf8"));
    await window.module.exports.iniciarInterface();
    const dialogo = window.document.querySelector(".dialogo-importacao-github");
    assert.equal(Boolean(dialogo?.open), habilitado);
    dom.window.close();
  }
});

test("erro ao consultar marcador impede importação e avisa sem bloquear o menu", async () => {
  const dom = new JSDOM("<body></body>", { runScripts: "outside-only", url: "https://site.test/rpg/menu-ficha.html" });
  const { window } = dom;
  window.marcadorGithub = { consultar: async () => { throw new Error("Falha de rede"); } };
  window.module = { exports: {} };
  window.eval(fs.readFileSync(path.join(__dirname, "importacao-github.js"), "utf8"));
  await window.module.exports.iniciarInterface();
  assert.equal(window.document.querySelector(".dialogo-importacao-github"), null);
  assert.match(window.document.querySelector('[role="alert"]').textContent, /Falha de rede/);
  dom.window.close();
});

test("token expirado não impede consultar o marcador público e pedir outro token", async () => {
  const dom = new JSDOM("<body></body>", { runScripts: "outside-only", url: "https://site.test/rpg/menu-ficha.html" });
  const { window } = dom;
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.localStorage.setItem("fichas-github-token-sessao", "expirado");
  let consultas = 0;
  window.marcadorGithub = { consultar: async (opcoes) => {
    consultas += 1;
    if (opcoes?.token?.()) throw Object.assign(new Error("Token recusado"), { status: 401 });
    return true;
  } };
  window.fetch = async () => { throw new Error("Requisição inesperada"); };
  window.armazenamentoFichas = {};
  window.module = { exports: {} };
  window.eval(fs.readFileSync(path.join(__dirname, "importacao-github.js"), "utf8"));
  await window.module.exports.iniciarInterface();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(consultas, 3);
  assert.equal(window.document.querySelector(".dialogo-importacao-github").open, true);
  assert.equal(window.document.querySelector(".campo-token-github").hidden, false);
  assert.equal(window.localStorage.getItem("fichas-github-token-sessao"), null);
  dom.window.close();
});

test("atualiza silenciosamente cópias locais sem alterações desde a última importação", async () => {
  const id = `remoto:${arquivo}`;
  const antigo = ficha("Maya antiga", { origemRepositorio: { pasta: "Personagens", arquivo } });
  const hash = await (async () => {
    const r = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(antigo)));
    return Array.from(new Uint8Array(r), (b) => b.toString(16).padStart(2, "0")).join("");
  })();
  const { dados, motor } = ambiente(ficha("Maya"), {
    [id]: antigo, [`sincronizacao:${id}`]: { ativo: false, sha: "b".repeat(40), fingerprint: hash }
  });
  const resumo = await motor.importarTudo();
  assert.equal(resumo.atualizadas, 1);
  assert.equal(dados.get(id).identificacao.nome, "Maya");
});
