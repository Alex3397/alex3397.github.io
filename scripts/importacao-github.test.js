const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const importacao = require("./importacao-github.js");
const marcador = require("./marcador-github.js");

if (!globalThis.crypto) globalThis.crypto = webcrypto;

const ficha = (nome, extra = {}) => ({ schemaVersion: 1, identificacao: { nome, nivel: "1" }, ...extra });
const arquivo = "ficha-maya-0123456789abcdef0123456789abcdef.json";
const sha = "a".repeat(40);

function ambiente(remoto, locais = {}, obrigatorio = false) {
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

test("preserva alterações locais, exceto quando o JSON do GitHub marca os dados como obrigatórios", async () => {
  const id = `remoto:${arquivo}`;
  const local = ficha("Maya local", { origemRepositorio: { pasta: "Personagens", arquivo } });
  let ambienteTeste = ambiente(ficha("Maya"), { [id]: local });
  let resumo = await ambienteTeste.motor.importarTudo();
  assert.deepEqual(resumo.mantidas, ["Maya"]);
  assert.equal(ambienteTeste.dados.get(id).identificacao.nome, "Maya local");

  ambienteTeste = ambiente(ficha("Maya"), { [id]: local }, true);
  resumo = await ambienteTeste.motor.importarTudo();
  assert.equal(resumo.atualizadas, 1);
  assert.equal(ambienteTeste.dados.get(id).identificacao.nome, "Maya");
  assert.deepEqual(ambienteTeste.dados.get(`opcoes:${id}`), { apagarBackups: true });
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
