const test = require("node:test");
const assert = require("node:assert/strict");
const repositorio = require("./repositorio-fichas.js");

test("oculta apenas o identificador gerado no nome exibido da ficha", () => {
  assert.equal(repositorio.nomeLegivel("ficha-maya-b168b7970356c042406188a083734d17.json"), "Maya");
  assert.equal(repositorio.nomeLegivel("ficha-thrain-forja-eterea.json"), "Thrain Forja Eterea");
  assert.equal(repositorio.nomeLegivel("ficha-heroi-123.json"), "Heroi 123");
});

test("lista apenas arquivos de fichas do repositório", async (t) => {
  // Substitui fetch durante o teste e restaura o original para não afetar outros cenários.
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  global.fetch = async (url) => {
    assert.match(url, /contents\/rpg\/personagens\?ref=master$/);
    return { ok: true, json: async () => [
      { type: "file", name: "ficha-heroi.json" },
      { type: "file", name: "outro.json" },
      { type: "dir", name: "ficha-pasta.json" }
    ] };
  };
  assert.deepEqual(await repositorio.listar("Personagens"), [{ type: "file", name: "ficha-heroi.json" }]);
});

test("pasta ausente é tratada como lista vazia quando o diretório pai existe", async (t) => {
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  const requisicoes = [];
  global.fetch = async (url) => {
    requisicoes.push(url);
    if (requisicoes.length === 1) return new Response("", { status: 404 });
    return Response.json([{ type: "dir", name: "npcs" }]);
  };
  assert.deepEqual(await repositorio.listar("Personagens"), []);
  assert.match(requisicoes[1], /contents\/rpg\?ref=master$/);
});

test("não confunde erros de acesso ou pasta existente com ausência de fichas", async (t) => {
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  let respostaPai = new Response("", { status: 503 });
  global.fetch = async (url) => url.includes("/personagens?")
    ? new Response("", { status: 404 }) : respostaPai;
  await assert.rejects(repositorio.listar("Personagens"), /HTTP 503/);
  respostaPai = Response.json([{ type: "dir", name: "personagens" }]);
  await assert.rejects(repositorio.listar("Personagens"), /HTTP 404/);
  respostaPai = Response.json({ message: "inválido" });
  await assert.rejects(repositorio.listar("Personagens"), /lista inválida/);
});

test("tenta a API quando o acesso direto à ficha falha", async (t) => {
  const fetchOriginal = global.fetch;
  const avisoOriginal = console.warn;
  t.after(() => { global.fetch = fetchOriginal; console.warn = avisoOriginal; });
  console.warn = () => {};
  const requisicoes = [];
  global.fetch = async (url, opcoes) => {
    requisicoes.push({ url, opcoes });
    if (requisicoes.length === 1) throw new TypeError("indisponível");
    return { ok: true, json: async () => ({ nome: "NPC" }) };
  };
  let avisou = false;
  assert.deepEqual(await repositorio.ler("NPCs", "ficha-npc.json", () => { avisou = true; }), { nome: "NPC" });
  assert.equal(avisou, true);
  assert.match(requisicoes[1].url, /contents\/rpg\/npcs\/ficha-npc\.json\?ref=master$/);
  assert.equal(requisicoes[1].opcoes.headers.Accept, "application/vnd.github.raw+json");
});

test("sinaliza erros HTTP e rejeita identificadores inválidos", async (t) => {
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  global.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(repositorio.listar("Personagens"), /HTTP 503/);
  await assert.rejects(repositorio.ler("Personagens", "../ficha.json"), /identificador/i);
});

test("valida vínculos e busca dados atualizados sem usar o cache do navegador", async (t) => {
  assert.equal(repositorio.origemValida({ pasta: "Personagens", arquivo: "ficha-heroi.json" }), true);
  assert.equal(repositorio.origemValida({ pasta: "NPCs", arquivo: "ficha-npc.json" }), true);
  assert.equal(repositorio.origemValida({ pasta: "Outro", arquivo: "ficha-heroi.json" }), false);
  assert.equal(repositorio.origemValida({ pasta: "Personagens", arquivo: "../ficha.json" }), false);
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  global.fetch = async (url, opcoes) => {
    assert.equal(opcoes.cache, "no-store");
    return { ok: true, json: async () => ({}) };
  };
  await repositorio.ler("Personagens", "ficha-heroi.json");
});

test("não usa cópia offline para atualizar o nível local", async (t) => {
  const fetchOriginal = global.fetch;
  t.after(() => { global.fetch = fetchOriginal; });
  global.fetch = async () => new Response('{"nivel":2}', {
    headers: { "X-LancerLore-Offline": "1" }
  });
  assert.deepEqual(await repositorio.ler("Personagens", "ficha-heroi.json"), { nivel: 2 });
  await assert.rejects(repositorio.ler("Personagens", "ficha-heroi.json", undefined, { exigirAtual: true }), /nível local foi preservado/);
});
