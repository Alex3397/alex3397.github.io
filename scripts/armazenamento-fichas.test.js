const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

function ambiente(locks) {
  const fichas = new Map();
  const personagens = new Map();
  const banco = {
    transaction() {
      const tx = {
        objectStore(nome) {
          const loja = nome === "fichas" ? fichas : personagens;
          return { delete: (chave) => loja.delete(chave) };
        }
      };
      setImmediate(() => tx.oncomplete());
      return tx;
    }
  };
  const indexedDB = {
    open() {
      const pedido = { result: banco };
      setImmediate(() => pedido.onsuccess());
      return pedido;
    }
  };
  const contexto = vm.createContext({ indexedDB, navigator: { locks } });
  const fonte = fs.readFileSync(path.join(__dirname, "armazenamento-fichas.js"), "utf8");
  vm.runInContext(fonte, contexto);
  return { fichas, personagens, armazenamento: vm.runInContext("armazenamentoFichas", contexto) };
}

test("exclui ficha, backups e metadados sem afetar outros personagens", async () => {
  const { fichas, personagens, armazenamento } = ambiente();
  for (const chave of ["id", "sincronizacao:id", "conflito-sincronizacao:id", "backups-progressao:id", "outro"]) {
    fichas.set(chave, true);
  }
  personagens.set("id", true);
  personagens.set("outro", true);

  await armazenamento.removerPersonagem("id");

  assert.deepEqual([...fichas.keys()], ["outro"]);
  assert.deepEqual([...personagens.keys()], ["outro"]);
});

test("aguarda o bloqueio de sincronização antes de excluir", async () => {
  let liberar;
  const espera = new Promise((resolve) => { liberar = resolve; });
  let nomeLock;
  const locks = { async request(nome, operacao) { nomeLock = nome; await espera; return operacao(); } };
  const { fichas, armazenamento } = ambiente(locks);
  fichas.set("id", true);

  const exclusao = armazenamento.removerPersonagem("id");
  assert.equal(nomeLock, "sincronizacao-fichas-github");
  assert.equal(fichas.has("id"), true);
  liberar();
  await exclusao;
  assert.equal(fichas.has("id"), false);
});
