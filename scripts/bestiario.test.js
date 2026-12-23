const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, webcrypto } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const bestiario = require("./bestiario.js");
const inicial = require("../rpg/bestiario/criaturas.json");

if (!globalThis.crypto) globalThis.crypto = webcrypto;

function ambiente() {
  let bytes = Buffer.from(JSON.stringify(inicial));
  const hash = (valor) => createHash("sha1").update(`blob ${valor.length}\0`).update(valor).digest("hex");
  let sha = hash(bytes);
  const requisicoes = [];
  async function buscar(url, opcoes) {
    requisicoes.push({ url, opcoes });
    if (opcoes.method === "PUT") {
      const corpo = JSON.parse(opcoes.body);
      if (corpo.sha !== sha) return new Response("", { status: 409 });
      bytes = Buffer.from(corpo.content, "base64");
      sha = hash(bytes);
      return Response.json({ content: { sha } });
    }
    return Response.json({ type: "file", sha, encoding: "base64", content: bytes.toString("base64") });
  }
  return {
    repositorio: bestiario.criar({ buscar, token: () => "token-de-teste" }),
    requisicoes,
    alterarRemoto: () => { bytes = Buffer.from(JSON.stringify(inicial.slice(1))); sha = hash(bytes); }
  };
}

test("acervo inicial tem identificadores sem prefixos de sistema", () => {
  bestiario.validar(inicial);
  assert.ok(inicial.length > 0);
  assert.ok(inicial.every((item) => !/^(?:ordem|lancer)-/.test(item.id)));
  assert.ok(inicial.every((item) => !/\/(?:ordem|lancer)-/.test(item.imagem)));
  assert.ok(inicial.every((item) => !("sistema" in item)));
  assert.ok(inicial.every((item) => !("estatisticas" in item) && !("classe" in item) && !("subclasse" in item)));
  assert.throws(() => bestiario.validar([...inicial, inicial[0]]), /duplicado/);
});

test("cada criatura inicial tem uma imagem própria disponível", () => {
  assert.equal(new Set(inicial.map((item) => item.imagem)).size, inicial.length);
  for (const item of inicial) {
    const bytes = fs.readFileSync(path.join(__dirname, "..", "rpg", item.imagem));
    assert.equal(bytes.subarray(0, 4).toString(), "RIFF");
    assert.equal(bytes.subarray(8, 12).toString(), "WEBP");
  }
});

test("normaliza criaturas antigas e gera IDs por nome sem colisões", () => {
  const { id, ...dados } = inicial[0];
  const [legado] = bestiario.normalizarLegado([{ ...dados, id: "criatura-123", sistema: "Ordem Paranormal" }]);
  assert.equal(legado.id, "criatura-123");
  assert.ok(!("sistema" in legado));
  assert.doesNotThrow(() => bestiario.validar([legado]));
  assert.equal(bestiario.novoId("Vigia de Cinzas", inicial), "vigia-de-cinzas-2");
  assert.equal(bestiario.novoId("Nome alterado", inicial, id), id);
  assert.throws(() => bestiario.novoId("!!!", []), /letras ou números/);
});

test("valida a ficha da criatura: nível, PV e armadura manuais, perícias reduzidas e habilidades", () => {
  const base = inicial[0];
  assert.ok(Object.keys(base.pericias).every((nome) => bestiario.pericias.includes(nome)));
  assert.equal(bestiario.pericias.length, 20);
  assert.doesNotThrow(() => bestiario.validar([{ ...base, pericias: { luta: 4 } }]));
  assert.doesNotThrow(() => bestiario.validar([{ ...base, pericias: {} }]));
  const invalidar = (alteracao) => assert.throws(() => bestiario.validar([{ ...base, ...alteracao }]), /inválida/);
  invalidar({ nivel: 0 });
  for (const tamanho of [0.5, 1, 2, 3, 4]) assert.doesNotThrow(() => bestiario.validar([{ ...base, tamanho }]));
  for (const tamanho of [0, 1.5, 5, "2"]) invalidar({ tamanho });
  invalidar({ vida: -1 });
  invalidar({ armadura: 1.5 });
  invalidar({ pericias: { ...base.pericias, nadar: 4 } });
  invalidar({ pericias: { ...base.pericias, luta: 5 } });
  invalidar({ atributos: { ...base.atributos, fisico: 5 } });
  invalidar({ habilidades: [{ nome: "", custo: "", descricao: "" }] });
  invalidar({ habilidades: [{ nome: "Sopro", custo: "", descricao: "", detalhes: "texto" }] });
  assert.doesNotThrow(() => bestiario.validar([{ ...base, habilidades: [{ nome: "Sopro", custo: "", descricao: "", detalhes: { isDano: true } }] }]));
  invalidar({ fraqueza: 3 });
  assert.doesNotThrow(() => bestiario.validar([{ ...base, fraqueza: "Fogo" }]));
  assert.doesNotThrow(() => bestiario.validar([{ ...base, habilidades: [] }]));
});

test("imagens são opcionais e aceitam caminhos locais ou URLs HTTPS", () => {
  assert.equal(bestiario.imagemValida(undefined), true);
  assert.equal(bestiario.imagemValida("imagens/bestiario/teste.webp"), true);
  assert.equal(bestiario.imagemValida("https://example.test/monstro.png"), true);
  assert.equal(bestiario.imagemValida("../segredo.png"), false);
  assert.equal(bestiario.imagemValida("javascript:alert(1)"), false);
  const semImagem = { ...inicial[0] };
  delete semImagem.imagem;
  assert.doesNotThrow(() => bestiario.validar([semImagem]));
});

test("cria, edita e remove criaturas preservando caracteres e versão remota", async () => {
  const a = ambiente();
  const dados = await a.repositorio.carregar();
  const nova = { ...inicial[0], id: "criatura-teste", nome: "Criatura de São João", sistema: "Lancer" };
  let lista = [...dados.criaturas, nova];
  let sha = await a.repositorio.salvar(lista, dados.sha);
  lista = lista.map((item) => item.id === nova.id ? { ...item, descricao: "Descrição alterada." } : item);
  sha = await a.repositorio.salvar(lista, sha);
  let atual = await a.repositorio.carregar();
  assert.equal(atual.criaturas.at(-1).nome, nova.nome);
  assert.equal(atual.criaturas.at(-1).descricao, "Descrição alterada.");
  assert.ok(!("sistema" in atual.criaturas.at(-1)));
  sha = await a.repositorio.salvar(atual.criaturas.filter((item) => item.id !== nova.id), sha);
  atual = await a.repositorio.carregar();
  assert.equal(atual.sha, sha);
  assert.deepEqual(atual.criaturas.map((item) => item.id), inicial.map((item) => item.id));
  const put = a.requisicoes.find((item) => item.opcoes.method === "PUT");
  assert.equal(put.opcoes.headers.Authorization, "Bearer token-de-teste");
  assert.equal(put.opcoes.redirect, "error");
});

test("não sobrescreve alterações concorrentes e informa o conflito", async () => {
  const a = ambiente();
  const dados = await a.repositorio.carregar();
  a.alterarRemoto();
  await assert.rejects(a.repositorio.salvar(dados.criaturas, dados.sha), /mudou no GitHub/);
  assert.deepEqual((await a.repositorio.carregar()).criaturas.map((item) => item.id), inicial.slice(1).map((item) => item.id));
});

test("recusa arquivo alterado e falhas de consulta", async () => {
  const arquivoInvalido = bestiario.criar({ buscar: async () => Response.json({
    type: "file", sha: "a".repeat(40), encoding: "base64", content: Buffer.from(JSON.stringify(inicial)).toString("base64")
  }) });
  await assert.rejects(arquivoInvalido.carregar(), /não corresponde/);
  const ausente = bestiario.criar({ buscar: async () => new Response("", { status: 404 }) });
  await assert.rejects(ausente.carregar(), /não foi encontrado/);
  await assert.rejects(ausente.salvar(inicial, "a".repeat(40)), /token/);
});

test("verifica o bestiário mesmo sem Web Crypto, sem aceitar conteúdo alterado", async () => {
  const contexto = vm.createContext({ crypto: {}, TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, atob, btoa });
  contexto.window = contexto;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "vendor", "sha1.min.js"), "utf8"), contexto);
  contexto.module = { exports: {} };
  vm.runInContext(fs.readFileSync(path.join(__dirname, "bestiario.js"), "utf8"), contexto);
  const bytes = Buffer.from("[]");
  const sha = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  let shaRecebido = sha;
  const repositorio = contexto.module.exports.criar({ buscar: async () => Response.json({
    type: "file", sha: shaRecebido, encoding: "base64", content: bytes.toString("base64")
  }) });
  assert.equal((await repositorio.carregar()).sha, sha);
  shaRecebido = "a".repeat(40);
  await assert.rejects(repositorio.carregar(), /não corresponde/);
});

test("envia a imagem da criatura ao repositório, reaproveitando a versão existente", async () => {
  const chamadas = [];
  const repositorio = bestiario.criar({
    token: () => "token-de-teste",
    buscar: async (url, opcoes) => {
      chamadas.push({ url, opcoes });
      if (opcoes.method === "PUT") return Response.json({});
      return chamadas.length === 1 ? new Response("", { status: 404 }) : Response.json({ sha: "a".repeat(40) });
    }
  });
  await repositorio.salvarImagem("imagens/bestiario/novo.webp", "AAAA");
  await repositorio.salvarImagem("imagens/bestiario/novo.webp", "AAAA");
  const [, primeiro, , segundo] = chamadas.map((item) => item.opcoes.body && JSON.parse(item.opcoes.body));
  assert.equal(primeiro.sha, undefined);
  assert.equal(segundo.sha, "a".repeat(40));
  assert.match(chamadas[1].url, /\/contents\/rpg\/imagens\/bestiario\/novo\.webp$/);
  await assert.rejects(repositorio.salvarImagem("../x.webp", "AAAA"), /inválida/);
});

test("calcula vida (3× a do jogador) e armadura por nível", () => {
  assert.equal(bestiario.calcularVida(1, 4, 6), 3 * (3 * 4 + 2 * (6 + 2)));
  assert.equal(bestiario.calcularVida(10, 4, 6), 3 * (4 * 4 + 3 * (6 + 2)));
  assert.equal(bestiario.calcularVida(1, 4, 6, 10), 3 * (3 * 4 + 2 * (6 + 10)));
  assert.equal(bestiario.calcularVida(10, 4, 6, 10), 3 * (4 * 4 + 3 * (6 + 10)));
  assert.equal(bestiario.calcularVida(1, 10, undefined, undefined), 3 * (3 * 10 + 2 * (2 + 2)));
  assert.equal(bestiario.calcularArmadura(3, 1), 3);
  assert.equal(bestiario.calcularArmadura(3, 20), 22);
});

test("a IA de combate da criatura é validada", () => {
  const base = { nome: "Lobo", descricao: "", nivel: 1, vida: 5, armadura: 0, atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: {}, habilidades: [] };
  assert.equal(bestiario.criaturaValida({ ...base, ia: { acoes: ["Mordida"], distancia: 2 } }), true);
  assert.equal(bestiario.criaturaValida({ ...base, ia: { distancia: 0 } }), false);
  assert.equal(bestiario.criaturaValida({ ...base, ia: { outro: 1 } }), false);
});

test("uma fase aceita campos próprios de criatura, inclusive imagem", () => {
  const fase = {
    nome: "Fase seguinte",
    nivel: 4,
    descricao: "Descrição da fase.",
    fraqueza: "Fogo",
    paranormal: true,
    ia: { distancia: 2 },
    vida: 48,
    armadura: 3,
    atributos: { fisico: 8, mente: 6, emocao: 4 },
    pericias: { luta: 8, sobrevivencia: 6 },
    habilidades: [{ nome: "Investida", custo: "", descricao: "Avança contra o alvo." }],
    imagem: "imagens/bestiario/fase-seguinte.webp"
  };
  assert.equal(bestiario.faseValida(fase), true);
});
