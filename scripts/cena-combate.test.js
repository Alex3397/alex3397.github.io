const test = require("node:test");
const assert = require("node:assert/strict");
const cenaCombate = require("./cena-combate.js");

const id = "1".repeat(32);
const sha = "a".repeat(40);
const inicial = { versao: 1, nome: "Câmara", participantes: ["Herói", "Criatura"], rodada: 1, turno: 0, estado: "ativa" };

function ambiente() {
  let dados = null;
  let versao = sha;
  const chamadas = [];
  const repositorio = cenaCombate.criarRepositorio({
    token: () => "token-de-teste",
    buscar: async (url, opcoes) => {
      chamadas.push({ url, ...opcoes });
      if (opcoes.method === "GET") {
        return dados ? Response.json({ type: "file", sha: versao, encoding: "base64", content: Buffer.from(JSON.stringify(dados)).toString("base64") })
          : new Response("", { status: 404 });
      }
      const corpo = JSON.parse(opcoes.body);
      if ((dados && corpo.sha !== versao) || (!dados && corpo.sha)) return new Response("", { status: 409 });
      dados = JSON.parse(Buffer.from(corpo.content, "base64").toString("utf8"));
      versao = versao === sha ? "b".repeat(40) : sha;
      return Response.json({ content: { sha: versao } });
    }
  });
  return { repositorio, chamadas, mudarRemoto: () => { versao = "c".repeat(40); } };
}

test("avança na ordem e incrementa rodada ao voltar ao início", () => {
  const primeiro = cenaCombate.avancar(inicial);
  assert.equal(primeiro.turno, 1);
  assert.equal(primeiro.rodada, 1);
  assert.equal(inicial.turno, 0);
  const segundo = cenaCombate.avancar(primeiro);
  assert.equal(segundo.turno, 0);
  assert.equal(segundo.rodada, 2);
  const sozinho = cenaCombate.avancar({ ...inicial, participantes: ["Herói"] });
  assert.equal(sozinho.rodada, 2);
  assert.throws(() => cenaCombate.avancar({ ...inicial, estado: "pausada" }), /ativa/);
  assert.throws(() => cenaCombate.avancar({ ...inicial, estado: "encerrada" }), /ativa/);
});

test("rejeita dados inválidos antes de usar a cena", () => {
  for (const alteracao of [
    { participantes: [] }, { participantes: [" "] }, { participantes: Array(51).fill("a") },
    { turno: 2 }, { rodada: 0 }, { estado: "outra" }, { nome: "" }
  ]) assert.throws(() => cenaCombate.validar({ ...inicial, ...alteracao }), /inválidos/);
});

test("publica e lê cena com UTF-8 e usa versão para alterações", async () => {
  const { repositorio, chamadas } = ambiente();
  const criada = await repositorio.salvar(id, inicial);
  const lida = await repositorio.carregar(id);
  assert.deepEqual(lida, { cena: inicial, sha: criada });
  await repositorio.salvar(id, cenaCombate.avancar(lida.cena), lida.sha);
  assert.equal((await repositorio.carregar(id)).cena.turno, 1);
  assert.equal(JSON.parse(chamadas[2].body).sha, criada);
  assert.equal(chamadas[0].headers.Authorization, "Bearer token-de-teste");
  assert.equal(chamadas[0].redirect, "error");
  assert.equal(chamadas[1].cache, "no-store");
});

test("conflito não sobrescreve a cena e requer atualização", async () => {
  const { repositorio, mudarRemoto } = ambiente();
  const versao = await repositorio.salvar(id, inicial);
  mudarRemoto();
  await assert.rejects(repositorio.salvar(id, cenaCombate.avancar(inicial), versao), /mudou/);
  assert.deepEqual((await repositorio.carregar(id)).cena, inicial);
});

test("exige token para publicar e rejeita identificações e respostas inválidas", async () => {
  let chamadas = 0;
  const repositorio = cenaCombate.criarRepositorio({
    token: () => "",
    buscar: async () => {
      chamadas++;
      return Response.json({ type: "file", sha, encoding: "base64", content: "e30=" });
    }
  });
  await assert.rejects(repositorio.salvar(id, inicial), /token/);
  await assert.rejects(repositorio.carregar("../arquivo"), /Identificação/);
  assert.equal(chamadas, 0);
  await assert.rejects(repositorio.carregar(id), /inválidos/);
  assert.equal(chamadas, 1);
});
