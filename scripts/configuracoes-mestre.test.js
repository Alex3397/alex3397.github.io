const test = require("node:test");
const assert = require("node:assert/strict");
const configuracoes = require("./configuracoes-mestre.js");

const sha = "a".repeat(40);
const arquivo = (dados) => ({
  ok: true, status: 200,
  json: async () => ({ type: "file", sha, encoding: "base64", content: Buffer.from(JSON.stringify(dados)).toString("base64") })
});

test("publica JSON preservando dados remotos e usando a versão consultada", async () => {
  const remoto = { versao: 1, progresso: { outra: { arquetipo: "suporte" } }, regras: [] };
  let corpo;
  const buscar = async (url, opcoes) => {
    assert.match(url, /^https:\/\/api\.github\.com\/repos\/Alex3397\/alex3397\.github\.io\/contents\/rpg\/regras\/configuracoes-mestre\.json/);
    if (!opcoes.method) return arquivo(remoto);
    corpo = JSON.parse(opcoes.body);
    return { ok: true, status: 200 };
  };
  await configuracoes.publicar({ token: "teste", buscar, confirmar: () => false, alterar: (dados) => {
    dados.regras.push({ nome: "Bênção" });
    return dados;
  } });
  assert.equal(corpo.sha, sha);
  const resultado = JSON.parse(Buffer.from(corpo.content, "base64").toString("utf8"));
  assert.equal(resultado.progresso.outra.arquetipo, "suporte");
  assert.equal(resultado.regras[0].nome, "Bênção");
});

test("falha de gravação não troca configurações locais compartilhadas", async () => {
  const anterior = configuracoes.obter();
  const buscar = async (_url, opcoes) => opcoes.method
    ? { ok: false, status: 409 }
    : arquivo({ versao: 1, progresso: {}, regras: [] });
  await assert.rejects(configuracoes.publicar({ token: "teste", buscar, alterar: (dados) => {
    dados.progresso.x = { arquetipo: "marcial" };
    return dados;
  } }), /HTTP 409/);
  assert.deepEqual(configuracoes.obter(), anterior);
});

test("informa publicação concluída quando não consegue guardar cópia local", async () => {
  const anterior = global.localStorage;
  global.localStorage = { setItem() { throw new Error("Armazenamento cheio"); } };
  try {
    const buscar = async (_url, opcoes) => opcoes.method
      ? { ok: true, status: 200 }
      : arquivo({ versao: 1, revisao: 2, progresso: {}, regras: [] });
    await assert.rejects(configuracoes.publicar({ token: "teste", buscar, alterar: (dados) => {
      dados.regras.push({ nome: "Teste" });
      return dados;
    } }), /foram publicadas no GitHub.*cópia local/);
    assert.equal(configuracoes.obter().revisao, 3);
    assert.equal(configuracoes.obter().regras[0].nome, "Teste");
  } finally {
    if (anterior === undefined) delete global.localStorage;
    else global.localStorage = anterior;
  }
});
