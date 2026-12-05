const armazenamentoFichas = (() => {
  // Reutiliza a conexão; alterações no esquema exigem incrementar a versão e migrar os dados em onupgradeneeded.
  let abertura;

  function abrir() {
    if (!abertura) {
      abertura = new Promise((resolve, reject) => {
        const pedido = indexedDB.open("fichas-rpg", 1);
        pedido.onupgradeneeded = () => {
          pedido.result.createObjectStore("fichas");
          pedido.result.createObjectStore("personagens", { keyPath: "id" });
        };
        pedido.onsuccess = () => {
          pedido.result.onversionchange = () => {
            pedido.result.close();
            abertura = undefined;
          };
          resolve(pedido.result);
        };
        pedido.onerror = () => reject(pedido.error);
        pedido.onblocked = () => reject(new Error("Feche as outras abas da ficha e tente novamente."));
      }).catch((erro) => {
        abertura = undefined;
        throw erro;
      });
    }
    return abertura;
  }

  async function executar(lojas, modo, operacao) {
    const banco = await abrir();
    return new Promise((resolve, reject) => {
      // Aguarda o commit, não apenas o sucesso do pedido: a transação ainda pode falhar.
      const transacao = banco.transaction(lojas, modo);
      const pedido = operacao(transacao);
      transacao.oncomplete = () => resolve(pedido ? pedido.result : undefined);
      transacao.onerror = () => reject(transacao.error);
      transacao.onabort = () => reject(transacao.error || new Error("A operação de armazenamento foi cancelada."));
    });
  }

  return {
    ler(id) {
      return executar(["fichas"], "readonly", (tx) => tx.objectStore("fichas").get(id));
    },
    listar() {
      return executar(["personagens"], "readonly", (tx) => tx.objectStore("personagens").getAll());
    },
    salvar(id, dados, listar = false) {
      // A ficha e sua entrada no menu são gravadas juntas para evitar uma lista inconsistente.
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        tx.objectStore("fichas").put(dados, id);
        if (listar) {
          tx.objectStore("personagens").put({ id, nome: dados.identificacao.nome });
        }
      });
    },
    escolherVersaoRemota(id, novoId, dados, metadados, metadadosOriginais) {
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        fichas.put(dados, novoId);
        fichas.put(metadados, `sincronizacao:${novoId}`);
        fichas.put({ ...metadadosOriginais, ativo: false }, `sincronizacao:${id}`);
        tx.objectStore("personagens").put({ id: novoId, nome: dados.identificacao.nome });
      });
    },
    remover(id) {
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        tx.objectStore("fichas").delete(id);
        tx.objectStore("fichas").delete(`sincronizacao:${id}`);
        tx.objectStore("personagens").delete(id);
      });
    },
    async removerPersonagem(id) {
      const remover = () => executar(["fichas", "personagens"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        fichas.delete(id);
        fichas.delete(`sincronizacao:${id}`);
        fichas.delete(`conflito-sincronizacao:${id}`);
        fichas.delete(`backups-progressao:${id}`);
        tx.objectStore("personagens").delete(id);
      });
      if (navigator.locks && typeof navigator.locks.request === "function") {
        return navigator.locks.request("sincronizacao-fichas-github", remover);
      }
      return remover();
    },
    novoId() {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return `local-${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    }
  };
})();
