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
      let abortada = false;
      const tx = {
        abort() { abortada = true; setImmediate(() => tx.onabort()); },
        objectStore(nome) {
          const loja = nome === "fichas" ? fichas : personagens;
          return {
            delete: (chave) => loja.delete(chave),
            put: (valor, chave) => loja.set(chave === undefined ? valor.id : chave, valor),
            get(chave) {
              const pedido = {};
              setImmediate(() => { pedido.result = loja.get(chave); pedido.onsuccess(); });
              return pedido;
            }
          };
        }
      };
      setImmediate(() => setImmediate(() => { if (!abortada) tx.oncomplete(); }));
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

test("salva somente se os dados anteriores ainda forem os mesmos", async () => {
  const { armazenamento, fichas } = ambiente();
  await armazenamento.salvarSeIgual("vampiro", { valor: 1 }, undefined);
  await assert.rejects(armazenamento.salvarSeIgual("vampiro", { valor: 2 }, undefined), /outra aba/);
  assert.deepEqual(fichas.get("vampiro"), { valor: 1 });
  await armazenamento.salvarSeIgual("vampiro", { valor: 3 }, { valor: 1 });
  assert.deepEqual(fichas.get("vampiro"), { valor: 3 });
});

test("classifica NPCs locais e de repositório sem alterar a classificação de personagens", async () => {
  const { personagens, armazenamento } = ambiente();
  await armazenamento.salvar("local-npc", { identificacao: { nome: "NPC" }, tipoFicha: "npc" }, true);
  await armazenamento.salvar("local-copia", { identificacao: { nome: "Cópia" }, origemRepositorio: { pasta: "NPCs" } }, true);
  await armazenamento.salvar("local-jogador", { identificacao: { nome: "Jogador" } }, true);
  assert.equal(personagens.get("local-npc").npc, true);
  assert.equal(personagens.get("local-copia").npc, true);
  assert.equal(personagens.get("local-jogador").npc, undefined);
});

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

test("eleva valores antigos abaixo de 4 ao carregar uma ficha", () => {
  const { armazenamento } = ambiente();
  const dados = armazenamento.migrarPericiaOficio({
    atributos: { fisico: "2", mente: "6" }, pericias: { luta: "2", crime: "" }, dataLados: { fisico: 2, mente: 6 }
  });
  assert.deepEqual(JSON.parse(JSON.stringify(dados)), {
    atributos: { fisico: "4", mente: "6" }, pericias: { luta: "4", crime: "" }, dataLados: { fisico: 4, mente: 6 }
  });
});
