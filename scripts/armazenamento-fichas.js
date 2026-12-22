const armazenamentoFichas = (() => {
  // Reutiliza a conexão; alterações no esquema exigem incrementar a versão e migrar os dados em onupgradeneeded.
  let abertura;
  const geracoes = new Map();
  const chaveGeracao = (id) => `geracao-ficha:${id}`;
  const entradaPersonagem = (id, dados) => ({
    id,
    nome: dados.identificacao.nome,
    ...(dados.tipoFicha === "npc" || dados.origemRepositorio?.pasta === "NPCs" || id.startsWith("remoto:npc:")
      ? { npc: true } : {})
  });
  function migrarPericiaOficio(dados) {
    if (!dados || typeof dados !== "object") return dados;
    if (dados.pericias?.metalurgia !== undefined) {
      if (dados.pericias.oficio === undefined) dados.pericias.oficio = dados.pericias.metalurgia;
      delete dados.pericias.metalurgia;
    }
    if (dados.dataLados?.metalurgia !== undefined) {
      if (dados.dataLados.oficio === undefined) dados.dataLados.oficio = dados.dataLados.metalurgia;
      delete dados.dataLados.metalurgia;
    }
    // Fichas antigas guardavam valores 2; o mínimo atual de atributos, perícias e dados é 4.
    for (const grupo of [dados.atributos, dados.pericias, dados.dataLados]) {
      if (!grupo || typeof grupo !== "object") continue;
      for (const [chave, valor] of Object.entries(grupo)) {
        if (valor !== "" && Number.isFinite(Number(valor)) && Number(valor) < 4) {
          grupo[chave] = typeof valor === "string" ? "4" : 4;
        }
      }
    }
    return dados;
  }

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
      transacao.onabort = () => reject(transacao.erroPersonalizado || transacao.error || new Error("A operação de armazenamento foi cancelada."));
    });
  }

  return {
    migrarPericiaOficio,
    ler(id) {
      return executar(["fichas"], "readonly", (tx) => {
        const fichas = tx.objectStore("fichas");
        const pedido = fichas.get(id);
        if (!geracoes.has(id)) {
          const geracao = fichas.get(chaveGeracao(id));
          geracao.onsuccess = () => {
            if (!geracoes.has(id)) geracoes.set(id, geracao.result);
          };
        }
        return pedido;
      }).then(migrarPericiaOficio);
    },
    listar() {
      return executar(["personagens"], "readonly", (tx) => tx.objectStore("personagens").getAll());
    },
    salvar(id, dados, listar = false) {
      // A ficha e sua entrada no menu são gravadas juntas para evitar uma lista inconsistente.
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        const gravar = () => {
          fichas.put(dados, id);
          if (listar) tx.objectStore("personagens").put(entradaPersonagem(id, dados));
        };
        if (!listar) return gravar();
        const pedido = fichas.get(chaveGeracao(id));
        pedido.onsuccess = () => {
          if (geracoes.has(id) && geracoes.get(id) !== pedido.result) {
            tx.erroPersonalizado = new Error("Esta ficha foi substituída em outra aba. Exporte suas alterações e recarregue a página antes de salvar.");
            tx.abort();
            return;
          }
          if (!geracoes.has(id)) geracoes.set(id, pedido.result);
          gravar();
        };
      });
    },
    salvarSeIgual(id, dados, anterior) {
      return executar(["fichas"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        const pedido = fichas.get(id);
        pedido.onsuccess = () => {
          if (JSON.stringify(pedido.result) !== JSON.stringify(anterior)) {
            tx.erroPersonalizado = new Error("As fichas foram alteradas em outra aba. Exporte suas alterações e recarregue a página.");
            tx.abort();
            return;
          }
          fichas.put(dados, id);
        };
      });
    },
    async adicionarBackup(id, backup) {
      let novoHistorico;
      await executar(["fichas"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        const geracao = fichas.get(chaveGeracao(id));
        geracao.onsuccess = () => {
          if (geracoes.has(id) && geracoes.get(id) !== geracao.result) {
            tx.erroPersonalizado = new Error("Esta ficha foi substituída em outra aba. Exporte suas alterações e recarregue a página.");
            tx.abort();
            return;
          }
          const historico = fichas.get(`backups-progressao:${id}`);
          historico.onsuccess = () => {
            if (historico.result !== undefined && !Array.isArray(historico.result)) {
              tx.erroPersonalizado = new Error("Os backups estão inválidos; a ficha não foi alterada.");
              tx.abort();
              return;
            }
            novoHistorico = [...(historico.result || []), backup];
            fichas.put(novoHistorico, `backups-progressao:${id}`);
          };
        };
      });
      return novoHistorico;
    },
    substituirVersaoRemota(id, anterior, dados, metadados, { apagarBackups = false } = {}) {
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        const atual = fichas.get(id);
        atual.onsuccess = () => {
          if (!atual.result || JSON.stringify(atual.result) !== JSON.stringify(anterior)) {
            tx.erroPersonalizado = new Error("A ficha local mudou durante a escolha; compare as versões novamente.");
            tx.abort();
            return;
          }
          const historico = fichas.get(`backups-progressao:${id}`);
          historico.onsuccess = () => {
            if (historico.result !== undefined && !Array.isArray(historico.result)) {
              tx.erroPersonalizado = new Error("Os backups estão inválidos; a ficha não foi substituída.");
              tx.abort();
              return;
            }
            if (apagarBackups) {
              fichas.delete(`backups-progressao:${id}`);
            } else {
              fichas.put([...(historico.result || []), {
                data: new Date().toISOString(), ficha: anterior, motivo: "antes da importação do GitHub"
              }], `backups-progressao:${id}`);
            }
            fichas.put(dados, id);
            fichas.put(metadados, `sincronizacao:${id}`);
            fichas.delete(`nivel-manual:${id}`);
            fichas.put(armazenamentoFichas.novoId(), chaveGeracao(id));
            tx.objectStore("personagens").put(entradaPersonagem(id, dados));
          };
        };
      });
    },
    escolherVersaoRemota(id, novoId, dados, metadados, metadadosOriginais) {
      return executar(["fichas", "personagens"], "readwrite", (tx) => {
        const fichas = tx.objectStore("fichas");
        fichas.put(dados, novoId);
        fichas.put(metadados, `sincronizacao:${novoId}`);
        fichas.put({ ...metadadosOriginais, ativo: false }, `sincronizacao:${id}`);
        tx.objectStore("personagens").put(entradaPersonagem(novoId, dados));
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
        fichas.delete(`nivel-manual:${id}`);
        fichas.delete(chaveGeracao(id));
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
