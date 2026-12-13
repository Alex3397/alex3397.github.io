const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, webcrypto } = require("node:crypto");
const localizacoes = require("./localizacoes.js");
if (!globalThis.crypto) globalThis.crypto = webcrypto;

test("lista apenas imagens da pasta, em ordem natural", async () => {
  const nomes = await localizacoes.listar(async () => Response.json([
    { type: "file", name: "cenário 10.jpg" },
    { type: "file", name: ".gitkeep" },
    { type: "dir", name: "outra.png" },
    { type: "file", name: "cenário 2.webp" },
    { type: "file", name: "mapa.PNG" }
  ]));
  assert.deepEqual(nomes, ["cenário 2.webp", "cenário 10.jpg", "mapa.PNG"]);
  assert.equal(localizacoes.nomeLegivel("castelo_em-ruínas.png"), "castelo em ruínas");
  assert.deepEqual(await localizacoes.listar(async () => Response.json([])), []);
});

test("informa falhas e listagens incompletas em vez de mostrar uma pasta vazia", async () => {
  await assert.rejects(localizacoes.listar(async () => new Response("", { status: 404 })), /pasta de cenários/);
  await assert.rejects(localizacoes.listar(async () => new Response("", { status: 403 })), /HTTP 403/);
  await assert.rejects(localizacoes.listar(async () => Response.json(Array(1000).fill({}))), /limite/);
  await assert.rejects(localizacoes.listar(async () => Response.json([
    { type: "file", name: "../arquivo.png" }
  ])), /inválido/);
});

test("setas voltam ao início e ao fim da lista", () => {
  assert.equal(localizacoes.proximoIndice(0, -1, 3), 2);
  assert.equal(localizacoes.proximoIndice(2, 1, 3), 0);
  assert.throws(() => localizacoes.proximoIndice(0, 1, 0), /Não há cenários/);
});

test("publica a imagem sem substituir arquivos existentes e confirma seu conteúdo", async () => {
  const arquivo = new File(["imagem"], "minha paisagem.webp", { type: "image/webp" });
  const sha = createHash("sha1").update("blob 6\0imagem").digest("hex");
  await localizacoes.publicar(arquivo, "token-de-teste", async (url, opcoes) => {
    assert.match(url, /\/cenarios\/minha%20paisagem\.webp$/);
    assert.equal(opcoes.method, "PUT");
    assert.equal(opcoes.redirect, "error");
    assert.equal(opcoes.headers.Authorization, "Bearer token-de-teste");
    const corpo = JSON.parse(opcoes.body);
    assert.equal(corpo.branch, "master");
    assert.equal(corpo.content, Buffer.from("imagem").toString("base64"));
    assert.equal("sha" in corpo, false);
    return Response.json({ content: { sha } });
  });
  await assert.rejects(localizacoes.publicar(arquivo, "token", async () => new Response("", { status: 422 })), /já existe/);
  await assert.rejects(localizacoes.publicar(arquivo, "token", async () => new Response("", { status: 403 })), /HTTP 403/);
  await assert.rejects(localizacoes.publicar(arquivo, "token", async () => Response.json({ content: { sha: "incorreto" } })), /não confirmou/);
});

test("rejeita arquivos inválidos e publicação sem credencial", async () => {
  const arquivo = new File(["imagem"], "paisagem.png", { type: "image/png" });
  await assert.rejects(localizacoes.publicar(arquivo, ""), /token/);
  assert.throws(() => localizacoes.validarArquivo(new File(["x"], "imagem.png", { type: "text/plain" })), /Escolha uma imagem/);
  assert.throws(() => localizacoes.validarArquivo(new File(["x"], "../imagem.png", { type: "image/png" })), /inválido/);
  assert.throws(() => localizacoes.validarArquivo(new File([new Uint8Array(3 * 1024 * 1024 + 1)], "imagem.png", { type: "image/png" })), /3 MB/);
});
