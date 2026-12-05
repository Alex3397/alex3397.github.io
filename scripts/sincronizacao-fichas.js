const sincronizacaoFichas = (() => {
  const api = "https://api.github.com/repos/Alex3397/alex3397.github.io";
  const pasta = { Personagens: "personagens", NPCs: "npcs" };
  const chaveMeta = (id) => `sincronizacao:${id}`;

  function base64(bytes) {
    let texto = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(texto);
  }

  function bytesBase64(texto) {
    const binario = atob(texto.replace(/\s/g, ""));
    return Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0));
  }

  async function hash(algoritmo, bytes) {
    const resultado = await crypto.subtle.digest(algoritmo, bytes);
    return Array.from(new Uint8Array(resultado), (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function fingerprint(dados) {
    return hash("SHA-256", new TextEncoder().encode(JSON.stringify(dados)));
  }

  async function hashGit(bytes) {
    const cabecalho = new TextEncoder().encode(`blob ${bytes.length}\0`);
    const conjunto = new Uint8Array(cabecalho.length + bytes.length);
    conjunto.set(cabecalho);
    conjunto.set(bytes, cabecalho.length);
    return hash("SHA-1", conjunto);
  }

  function criar({ armazenamento, buscar = fetch, token, escolher, confirmarNova, converterPng, validar, avisar, locks, substituir = (_id, operacao) => operacao() }) {
    function caminho(origem) {
      if (!origem || !pasta[origem.pasta] || !/^ficha-[a-z0-9-]+\.json$/i.test(origem.arquivo)) {
        throw new Error("O destino da ficha no repositório é inválido.");
      }
      return `rpg/${pasta[origem.pasta]}/${origem.arquivo}`;
    }

    async function requisicao(url, opcoes = {}) {
      const credencial = token();
      if (!credencial) throw new Error("Conecte seu token do GitHub para sincronizar.");
      const resposta = await buscar(`${api}${url}`, {
        ...opcoes,
        cache: "no-store",
        redirect: "error",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${credencial}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...opcoes.headers
        }
      });
      if (resposta.status === 404 && opcoes.permitirAusente) return null;
      if (!resposta.ok) {
        const erro = new Error(`O GitHub respondeu HTTP ${resposta.status}. Confira a conexão e a permissão de escrita no repositório.`);
        erro.status = resposta.status;
        throw erro;
      }
      return resposta.json();
    }

    async function metadadosArquivo(arquivo) {
      return requisicao(`/contents/${arquivo.split("/").map(encodeURIComponent).join("/")}?ref=master`, { permitirAusente: true });
    }

    async function lerRemoto(info) {
      if (info.type !== "file" || !/^[a-f0-9]{40}$/i.test(info.sha)) throw new Error("O GitHub retornou metadados de arquivo inválidos.");
      const blob = await requisicao(`/git/blobs/${info.sha}`);
      if (blob.encoding !== "base64" || typeof blob.content !== "string") throw new Error("O GitHub retornou uma ficha ilegível.");
      const bytes = bytesBase64(blob.content);
      if (await hashGit(bytes) !== info.sha) throw new Error("A ficha remota não corresponde à versão informada pelo GitHub.");
      const dados = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      if (!validar(dados)) throw new Error("A ficha remota é inválida; nenhuma versão foi substituída.");
      return { sha: info.sha, dados };
    }

    async function gravar(arquivo, bytes, sha) {
      return requisicao(`/contents/${arquivo.split("/").map(encodeURIComponent).join("/")}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Atualizar ${arquivo}`,
          content: base64(bytes),
          branch: "master",
          ...(sha ? { sha } : {})
        })
      });
    }

    async function publicarRetrato(retrato) {
      if (!retrato || !/^data:/i.test(retrato)) return retrato;
      const png = await converterPng(retrato);
      if (!(png instanceof Uint8Array) || png.length < 8
          || ![137, 80, 78, 71, 13, 10, 26, 10].every((valor, indice) => png[indice] === valor)) {
        throw new Error("Não foi possível converter o retrato em PNG.");
      }
      const nome = `retrato-${await hash("SHA-256", png)}.png`;
      const arquivo = `rpg/imagensPersonagens/${nome}`;
      const existente = await metadadosArquivo(arquivo);
      if (existente) {
        if (existente.type !== "file" || existente.sha !== await hashGit(png)) {
          throw new Error("Já existe uma imagem diferente no destino do retrato; a ficha não foi publicada.");
        }
      } else {
        await gravar(arquivo, png);
      }
      return `imagensPersonagens/${nome}`;
    }

    async function baixarRetrato(retrato) {
      if (typeof retrato !== "string" || !/^imagensPersonagens\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato)) return retrato;
      const info = await metadadosArquivo(`rpg/${retrato}`);
      if (!info || info.type !== "file" || !/^[a-f0-9]{40}$/i.test(info.sha)) {
        throw new Error("O retrato da ficha remota não foi encontrado; a ficha local não foi substituída.");
      }
      const blob = await requisicao(`/git/blobs/${info.sha}`);
      if (blob.encoding !== "base64" || typeof blob.content !== "string") {
        throw new Error("Não foi possível ler o retrato da ficha remota.");
      }
      const bytes = bytesBase64(blob.content);
      if (await hashGit(bytes) !== info.sha
          || ![137, 80, 78, 71, 13, 10, 26, 10].every((valor, indice) => bytes[indice] === valor)) {
        throw new Error("O retrato da ficha remota está inválido; a ficha local não foi substituída.");
      }
      return `data:image/png;base64,${blob.content.replace(/\s/g, "")}`;
    }

    async function executar(id, iniciar = false) {
      if (!locks || typeof locks.request !== "function") {
        throw new Error("Este navegador não oferece proteção contra gravações simultâneas. Use um navegador atualizado.");
      }
      return locks.request("sincronizacao-fichas-github", async () => {
        let dados = await armazenamento.ler(id);
        if (!dados) throw new Error("A ficha local não foi encontrada.");
        if (!validar(dados)) throw new Error("A ficha local está inválida e não foi enviada.");
        let meta = await armazenamento.ler(chaveMeta(id));
        if (meta?.bloqueado && !iniciar) return;
        if (meta?.bloqueado && iniciar) {
          meta = { ...meta, bloqueado: false };
          await armazenamento.salvar(chaveMeta(id), meta);
        }
        if (!meta || !meta.ativo) {
          if (!iniciar) return;
          let origem = dados.origemRepositorio;
          if (dados.tipoFicha === "npc" && origem && origem.pasta !== "NPCs") {
            throw new Error("Esta ficha de NPC está vinculada a um arquivo de personagem. Importe uma ficha de NPC do repositório antes de sincronizar.");
          }
          if (!origem) {
            const nome = dados.identificacao.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
              .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
            if (!nome) throw new Error("Informe o nome do personagem antes de sincronizar.");
            origem = { pasta: dados.tipoFicha === "npc" ? "NPCs" : "Personagens", arquivo: `ficha-${nome}-${id.replace(/^local-/, "")}.json` };
          }
          caminho(origem);
          meta = { ativo: true, origem, sha: null, fingerprint: null, confirmada: false };
          await armazenamento.salvar(chaveMeta(id), meta);
        }
        if (dados.tipoFicha === "npc" && meta.origem?.pasta !== "NPCs") {
          throw new Error("Esta ficha de NPC está vinculada a um arquivo de personagem. Desative a sincronização e importe uma ficha de NPC antes de conectar novamente.");
        }
        if (dados.origemRepositorio && (dados.origemRepositorio.pasta !== meta.origem.pasta
            || dados.origemRepositorio.arquivo !== meta.origem.arquivo)) {
          throw new Error("A ficha foi vinculada a outro arquivo. Desative a sincronização desta ficha e conecte-a novamente antes de publicar.");
        }

        const arquivo = caminho(meta.origem);
        const infoRemota = await metadadosArquivo(arquivo);
        if (infoRemota && (infoRemota.type !== "file" || !/^[a-f0-9]{40}$/i.test(infoRemota.sha))) {
          throw new Error("O GitHub retornou metadados de arquivo inválidos.");
        }
        let remoto = infoRemota && { sha: infoRemota.sha };
        const hashLocal = await fingerprint(dados);
        if (remoto && (meta.sha !== remoto.sha || !meta.fingerprint)) {
          remoto = await lerRemoto(infoRemota);
          await armazenamento.salvar(`conflito-sincronizacao:${id}`, {
            data: new Date().toISOString(), local: dados, remoto: remoto.dados, sha: remoto.sha
          });
          const motivo = meta.sha && meta.fingerprint ? "alterada" : "sem-referencia";
          const decisao = await escolher({ id, origem: meta.origem, local: dados, remoto: remoto.dados, motivo });
          if (decisao === "importar") {
            await substituir(id, async () => {
              const copia = { ...remoto.dados, retrato: await baixarRetrato(remoto.dados.retrato), origemRepositorio: meta.origem };
              if (!validar(copia)) throw new Error("A ficha remota é inválida; nenhuma versão foi substituída.");
              const ultima = await metadadosArquivo(arquivo);
              if (!ultima || ultima.type !== "file" || ultima.sha !== remoto.sha) {
                throw new Error("A ficha no GitHub mudou durante a escolha; compare as versões novamente.");
              }
              await armazenamento.substituirVersaoRemota(id, dados, copia, {
                ativo: true, origem: meta.origem, sha: remoto.sha,
                fingerprint: await fingerprint(copia), confirmada: true
              });
            });
            avisar("A ficha do GitHub foi importada. A versão local anterior foi guardada nos backups.");
            return;
          }
          if (decisao === "remoto") {
            const copia = { ...remoto.dados, retrato: await baixarRetrato(remoto.dados.retrato), origemRepositorio: meta.origem };
            const novoId = armazenamento.novoId();
            await armazenamento.escolherVersaoRemota(id, novoId, copia, {
              ativo: true, origem: meta.origem, sha: remoto.sha,
              fingerprint: await fingerprint(copia), confirmada: true
            }, meta);
            avisar("A versão remota foi salva como outra ficha neste navegador. A versão local anterior foi preservada; abra a nova cópia pelo menu.");
            return;
          }
          if (decisao !== "local") {
            await armazenamento.salvar(chaveMeta(id), { ...meta, bloqueado: true });
            avisar("Conflito pendente. As versões local e remota foram preservadas.");
            return;
          }
          const atual = await armazenamento.ler(id);
          if (!atual || await fingerprint(atual) !== hashLocal) {
            throw new Error("A ficha local mudou durante a escolha; tente novamente para comparar as versões atuais.");
          }
          meta = { ...meta, sha: remoto.sha };
        } else if (!remoto && meta.sha) {
          await armazenamento.salvar(`conflito-sincronizacao:${id}`, {
            data: new Date().toISOString(), local: dados, remoto: null, sha: null
          });
          const decisao = await escolher({ id, origem: meta.origem, local: dados, remoto: null, motivo: "removida" });
          if (decisao === "remoto") {
            await armazenamento.salvar(chaveMeta(id), { ...meta, ativo: false });
            avisar("A remoção remota foi mantida. A cópia local foi preservada e a sincronização foi desativada.");
            return;
          }
          if (decisao !== "local") {
            await armazenamento.salvar(chaveMeta(id), { ...meta, bloqueado: true });
            avisar("Conflito pendente. A ficha local foi preservada.");
            return;
          }
          const atual = await armazenamento.ler(id);
          if (!atual || await fingerprint(atual) !== hashLocal) {
            throw new Error("A ficha local mudou durante a escolha; tente novamente para comparar as versões atuais.");
          }
          meta = { ...meta, sha: null, confirmada: true };
        }
        if (!remoto && !meta.confirmada) {
          if (!await confirmarNova({ id, origem: meta.origem, dados })) {
            await armazenamento.salvar(chaveMeta(id), { ...meta, bloqueado: true });
            avisar("Publicação cancelada. A ficha continua salva neste navegador.");
            return;
          }
          meta = { ...meta, confirmada: true };
          await armazenamento.salvar(chaveMeta(id), meta);
        }
        if (remoto && meta.sha === remoto.sha && meta.fingerprint === hashLocal) {
          avisar("Ficha sincronizada com o GitHub.");
          return;
        }
        const retrato = await publicarRetrato(dados.retrato);
        const publicacao = { ...dados, retrato, origemRepositorio: meta.origem };
        const conteudo = new TextEncoder().encode(`${JSON.stringify(publicacao, null, 2)}\n`);
        const resultado = await gravar(arquivo, conteudo, remoto?.sha);
        const sha = resultado.content?.sha;
        if (!sha || !/^[a-f0-9]{40}$/i.test(sha)) throw new Error("O GitHub não confirmou a versão salva. Verifique a ficha remota antes de tentar novamente.");
        await armazenamento.salvar(chaveMeta(id), { ...meta, sha, fingerprint: hashLocal, confirmada: true });
        const atual = await armazenamento.ler(id);
        if (atual && await fingerprint(atual) !== hashLocal) {
          avisar("Uma versão foi enviada; alterações mais recentes continuam pendentes.");
          return { pendente: true };
        }
        avisar("Ficha e imagens sincronizadas com o GitHub.");
      });
    }

    async function desativar(id) {
      if (!locks || typeof locks.request !== "function") {
        throw new Error("Este navegador não oferece proteção contra gravações simultâneas.");
      }
      await locks.request("sincronizacao-fichas-github", async () => {
        const meta = await armazenamento.ler(chaveMeta(id));
        if (meta) await armazenamento.salvar(chaveMeta(id), { ...meta, ativo: false });
      });
    }

    return { executar, desativar };
  }

  return { criar };
})();

if (typeof module !== "undefined" && module.exports) module.exports = sincronizacaoFichas;
