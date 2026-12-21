const chaoFicha = ((sincronizacao, inventario) => {
  const url = "https://api.github.com/repos/Alex3397/alex3397.github.io/contents/rpg/Ch%C3%A3o/itens.json";
  const vazio = () => ({ versao: 1, itens: [] });
  const identidadeValida = (valor) => valor && typeof valor === "object" && !Array.isArray(valor)
    && typeof valor.id === "string" && valor.id.length > 0 && valor.id.length <= 200
    && typeof valor.nome === "string" && valor.nome.trim().length > 0 && valor.nome.length <= 120
    && (valor.retrato === undefined || /^imagens\/(?:personagens|npcs)\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(valor.retrato));
  const idValido = (id) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

  function identidade(chave, nome, armazenamento = localStorage, retrato) {
    if (typeof chave !== "string" || !chave || typeof nome !== "string" || !nome.trim()) return null;
    const chaveDispositivo = "fichas-chao-identidade-dispositivo";
    let dispositivo = armazenamento.getItem(chaveDispositivo);
    if (dispositivo === null) {
      dispositivo = crypto.randomUUID();
      armazenamento.setItem(chaveDispositivo, dispositivo);
    }
    if (!idValido(dispositivo)) throw new Error("A identificação deste navegador para o chão é inválida.");
    const resultado = {
      id: `${chave}:${dispositivo}`, nome: nome.trim(),
      ...(typeof retrato === "string" && /^imagens\/(?:personagens|npcs)\/[a-z0-9]+(?:-[a-z0-9]+)*\.png$/i.test(retrato) ? { retrato } : {})
    };
    if (!identidadeValida(resultado)) throw new Error("A identificação do personagem para o chão é inválida.");
    return resultado;
  }

  function valido(dados) {
    if (!dados || ![1, 2, 3].includes(dados.versao) || !Array.isArray(dados.itens)) return false;
    const ids = new Set();
    return dados.itens.every((entrada) => {
      if (!entrada || !idValido(entrada.id) || ids.has(entrada.id)
        || (dados.versao === 1 && entrada.tipo !== undefined)
        || !inventario.itemChaoValido(entrada.tipo === undefined ? "item" : entrada.tipo, entrada.item)
        || (entrada.quantidade !== undefined && (!Number.isSafeInteger(entrada.quantidade) || entrada.quantidade < 1
          || (entrada.quantidade > 1 && entrada.item?.empilhavel !== true)))
        || typeof entrada.retirado !== "boolean"
        || !(entrada.reservado === null || identidadeValida(entrada.reservado))
        || (entrada.retirado && !entrada.reservado)) return false;
      if (dados.versao === 3 && (!Array.isArray(entrada.marcacoes)
        || !entrada.marcacoes.every(identidadeValida)
        || new Set(entrada.marcacoes.map((pessoa) => pessoa.id)).size !== entrada.marcacoes.length
        || (entrada.reservado && !entrada.marcacoes.some((pessoa) => pessoa.id === entrada.reservado.id)))) return false;
      ids.add(entrada.id);
      return true;
    });
  }

  function marcacoes(entrada) {
    return entrada.marcacoes || (entrada.reservado ? [entrada.reservado] : []);
  }

  function migrarMarcacoes(dados) {
    if (dados.versao === 3) return;
    for (const entrada of dados.itens) {
      entrada.marcacoes = entrada.reservado ? [entrada.reservado] : [];
      if (!entrada.retirado) entrada.reservado = null;
    }
    dados.versao = 3;
  }

  function criar({ buscar = fetch, token = () => null, gerarId = () => crypto.randomUUID() } = {}) {
    async function requisicao(metodo, corpo) {
      const credencial = token();
      if (metodo !== "GET" && !credencial) throw new Error("Conecte um token do GitHub com permissão de escrita.");
      const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
      if (credencial) headers.Authorization = `Bearer ${credencial}`;
      if (corpo) headers["Content-Type"] = "application/json";
      const resposta = await buscar(`${url}${metodo === "GET" ? "?ref=master" : ""}`, {
        method: metodo, headers, cache: "no-store", redirect: "error", ...(corpo ? { body: JSON.stringify(corpo) } : {})
      });
      if (resposta.headers?.get("X-LancerLore-Offline") === "1") {
        throw new Error("O chão está indisponível offline; conecte-se ao GitHub para consultar a versão atual.");
      }
      if (metodo === "GET" && resposta.status === 404) return null;
      if (!resposta.ok) {
        const erro = new Error(`O GitHub respondeu HTTP ${resposta.status} ao acessar os itens do chão.`);
        erro.status = resposta.status;
        throw erro;
      }
      return resposta.json();
    }

    async function ler() {
      const remoto = await requisicao("GET");
      if (!remoto) return { dados: vazio(), sha: null };
      if (remoto.type !== "file" || !/^[a-f0-9]{40}$/i.test(remoto.sha)
        || remoto.encoding !== "base64" || typeof remoto.content !== "string") {
        throw new Error("O GitHub retornou dados inválidos para o chão.");
      }
      const bytes = sincronizacao.bytesBase64(remoto.content);
      if (await sincronizacao.hashGit(bytes) !== remoto.sha) throw new Error("O conteúdo do chão não corresponde à versão informada.");
      let dados;
      try {
        dados = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      } catch (erro) {
        throw new Error(`Não foi possível ler os itens do chão: ${erro.message}`);
      }
      if (!valido(dados)) throw new Error("Os itens do chão estão em formato inválido; nenhuma alteração foi feita.");
      return { dados, sha: remoto.sha };
    }

    async function alterar(transformar) {
      if (!token()) throw new Error("Conecte um token do GitHub com permissão de escrita.");
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        const atual = await ler();
        const novo = transformar(structuredClone(atual.dados));
        if (!valido(novo)) throw new Error("A alteração dos itens do chão é inválida.");
        if (JSON.stringify(novo) === JSON.stringify(atual.dados)) return novo;
        const bytes = new TextEncoder().encode(`${JSON.stringify(sincronizacao.semPreco(novo), null, 2)}\n`);
        try {
          const resultado = await requisicao("PUT", {
            message: "Atualizar itens do chão",
            content: sincronizacao.base64(bytes), branch: "master", ...(atual.sha ? { sha: atual.sha } : {})
          });
          if (resultado.content?.sha !== await sincronizacao.hashGit(bytes)) throw new Error("O GitHub não confirmou os itens do chão.");
          return novo;
        } catch (erro) {
          if (!([409, 422].includes(erro.status) || erro instanceof TypeError) || tentativa === 2) throw erro;
        }
      }
      throw new Error("Não foi possível atualizar o chão devido a alterações simultâneas.");
    }

    async function adicionar(itens) {
      if (!Array.isArray(itens) || !itens.length) {
        throw new Error("Selecione itens válidos do catálogo.");
      }
      const novos = [];
      for (const recurso of itens) {
        const tipo = recurso?.item && recurso?.tipo ? recurso.tipo : "item";
        const item = tipo === "item" && !recurso?.item ? recurso : recurso.item;
        if (!inventario.itemChaoValido(tipo, item)) {
          throw new Error(`O recurso "${item?.nome || "sem nome"}" não pode ser enviado ao chão.`);
        }
        const qtd = Number.isSafeInteger(recurso?.quantidade) && recurso.quantidade > 1 ? recurso.quantidade : 1;

        if (item.empilhavel) {
          novos.push({
            id: gerarId(),
            ...(tipo === "item" ? {} : { tipo }),
            ...(qtd > 1 ? { quantidade: qtd } : {}),
            item: sincronizacao.semPreco(item),
            reservado: null,
            retirado: false
          });
        } else {
          for (let i = 0; i < qtd; i++) {
            novos.push({
              id: gerarId(),
              ...(tipo === "item" ? {} : { tipo }),
              item: sincronizacao.semPreco(structuredClone(item)),
              reservado: null,
              retirado: false
            });
          }
        }
      }
      return alterar((dados) => {
        if (dados.versao === 1 && novos.some((entrada) => entrada.tipo)) dados.versao = 2;
        for (const entrada of novos) {
          if (dados.versao === 3) entrada.marcacoes = [];
          if (!dados.itens.some((item) => item.id === entrada.id)) dados.itens.push(entrada);
        }
        return dados;
      });
    }

    async function reservar(id, personagem, cancelar = false) {
      if (!idValido(id) || !identidadeValida(personagem)) throw new Error("Item ou personagem inválido.");
      return alterar((dados) => {
        migrarMarcacoes(dados);
        const entrada = dados.itens.find((item) => item.id === id);
        if (!entrada || entrada.retirado) throw new Error("O item não está mais disponível no chão.");
        const indice = entrada.marcacoes.findIndex((pessoa) => pessoa.id === personagem.id);
        if (cancelar) {
          if (indice < 0) throw new Error("Este personagem não marcou o item.");
          entrada.marcacoes.splice(indice, 1);
          if (entrada.reservado?.id === personagem.id) entrada.reservado = null;
        } else if (indice < 0) {
          entrada.marcacoes.push(structuredClone(personagem));
          entrada.reservado = null;
        } else {
          entrada.marcacoes[indice] = structuredClone(personagem);
        }
        return dados;
      });
    }

    async function reservarLote(personagem, escolhas) {
      if (!identidadeValida(personagem) || !Array.isArray(escolhas) || !escolhas.length
        || !escolhas.every((escolha) => escolha && idValido(escolha.id) && typeof escolha.marcar === "boolean")
        || new Set(escolhas.map((escolha) => escolha.id)).size !== escolhas.length) {
        throw new Error("Personagem ou seleção de itens inválida.");
      }
      return alterar((dados) => {
        migrarMarcacoes(dados);
        for (const escolha of escolhas) {
          const entrada = dados.itens.find((item) => item.id === escolha.id);
          if (!entrada || entrada.retirado) throw new Error("Um item selecionado não está mais disponível. Atualize o chão e revise as escolhas.");
          const indice = entrada.marcacoes.findIndex((pessoa) => pessoa.id === personagem.id);
          if (escolha.marcar && indice < 0) {
            entrada.marcacoes.push(structuredClone(personagem));
            entrada.reservado = null;
          } else if (escolha.marcar) {
            entrada.marcacoes[indice] = structuredClone(personagem);
          } else if (indice >= 0) {
            entrada.marcacoes.splice(indice, 1);
            if (entrada.reservado?.id === personagem.id) entrada.reservado = null;
          }
        }
        return dados;
      });
    }

    async function decidir(id, personagemId) {
      if (!idValido(id) || typeof personagemId !== "string" || !personagemId) throw new Error("Item ou personagem inválido.");
      return alterar((dados) => {
        migrarMarcacoes(dados);
        const entrada = dados.itens.find((item) => item.id === id);
        if (!entrada || entrada.retirado) throw new Error("O item não está mais disponível no chão.");
        const escolhido = entrada.marcacoes.find((pessoa) => pessoa.id === personagemId);
        if (!escolhido) throw new Error("O personagem não está mais entre as marcações. Atualize o chão.");
        entrada.reservado = structuredClone(escolhido);
        return dados;
      });
    }

    async function retirar(id, personagem) {
      if (!idValido(id) || !identidadeValida(personagem)) throw new Error("Item ou personagem inválido.");
      return alterar((dados) => {
        migrarMarcacoes(dados);
        const entrada = dados.itens.find((item) => item.id === id);
        if (!entrada || !entrada.marcacoes.some((pessoa) => pessoa.id === personagem.id)) throw new Error("O item não está marcado para este personagem.");
        if (entrada.retirado && entrada.reservado?.id === personagem.id) return dados;
        if (entrada.retirado) throw new Error("O item já foi retirado por outro personagem.");
        if (entrada.marcacoes.length > 1 && !entrada.reservado) throw new Error("O mestre precisa decidir quem recebe o item disputado.");
        if (entrada.reservado && entrada.reservado.id !== personagem.id) throw new Error("O mestre escolheu outro personagem para receber o item.");
        entrada.reservado = structuredClone(entrada.marcacoes.find((pessoa) => pessoa.id === personagem.id));
        entrada.retirado = true;
        return dados;
      });
    }

    // Desiste de recuperar um item já retirado: ele volta ao chão, livre de marcações e reservas deste personagem.
    async function descartarRetirada(id, personagem) {
      if (!idValido(id) || !identidadeValida(personagem)) throw new Error("Item ou personagem inválido.");
      return alterar((dados) => {
        migrarMarcacoes(dados);
        const entrada = dados.itens.find((item) => item.id === id);
        if (!entrada?.retirado || entrada.reservado?.id !== personagem.id) throw new Error("Este personagem não tem recuperação pendente desse item.");
        entrada.retirado = false;
        entrada.reservado = null;
        entrada.marcacoes = entrada.marcacoes.filter((pessoa) => pessoa.id !== personagem.id);
        return dados;
      });
    }

    async function retirarLote(ids, personagem) {
      if (!identidadeValida(personagem) || !Array.isArray(ids) || !ids.length
        || !ids.every(idValido) || new Set(ids).size !== ids.length) {
        throw new Error("Personagem ou seleção de itens inválida.");
      }
      let recusados = [];
      const dados = await alterar((atual) => {
        migrarMarcacoes(atual);
        recusados = [];
        for (const id of ids) {
          const entrada = atual.itens.find((item) => item.id === id);
          let motivo;
          if (!entrada) motivo = "não está mais no chão";
          else if (entrada.retirado && entrada.reservado?.id === personagem.id) continue;
          else if (entrada.retirado) motivo = "já foi retirado";
          else if (!entrada.marcacoes.some((pessoa) => pessoa.id === personagem.id)) motivo = "não está marcado para este personagem";
          else if (entrada.marcacoes.length > 1 && !entrada.reservado) motivo = "aguarda decisão do mestre";
          else if (entrada.reservado && entrada.reservado.id !== personagem.id) motivo = "foi destinado a outro personagem";
          if (motivo) {
            recusados.push({ id, motivo });
            continue;
          }
          entrada.reservado = structuredClone(entrada.marcacoes.find((pessoa) => pessoa.id === personagem.id));
          entrada.retirado = true;
        }
        return atual;
      });
      return { dados, recusados };
    }

    async function removerDisponiveis(ids) {
      if (!Array.isArray(ids) || !ids.length || !ids.every(idValido) || new Set(ids).size !== ids.length) {
        throw new Error("Selecione itens válidos do chão para remover.");
      }
      const selecionados = new Set(ids);
      return alterar((dados) => {
        dados.itens = dados.itens.filter((entrada) => entrada.retirado || !selecionados.has(entrada.id));
        return dados;
      });
    }

    async function soltarItemJogador(recurso) {
      const tipo = recurso?.tipo || "item";
      const item = recurso?.item;
      if (!inventario.itemChaoValido(tipo, item)) {
        throw new Error(`O objeto "${item?.nome || "sem nome"}" não pode ser colocado no chão.`);
      }
      const novo = {
        id: gerarId(),
        ...(tipo === "item" ? {} : { tipo }),
        item: sincronizacao.semPreco(item),
        reservado: null,
        retirado: false,
        marcacoes: []
      };
      return alterar((dados) => {
        migrarMarcacoes(dados);
        dados.itens.push(novo);
        return dados;
      });
    }

    async function atualizarContainerChao(id, novosItens) {
      if (!idValido(id) || !Array.isArray(novosItens)) throw new Error("Dados inválidos para atualizar contêiner no chão.");
      return alterar((dados) => {
        migrarMarcacoes(dados);
        const entrada = dados.itens.find((item) => item.id === id);
        if (!entrada || entrada.retirado || !["mochila", "rig"].includes(entrada.tipo)) {
          throw new Error("Este contêiner não está mais disponível no chão.");
        }
        const atualizado = { ...entrada.item, itens: structuredClone(novosItens) };
        if (!inventario.itemChaoValido(entrada.tipo, atualizado)) {
          throw new Error("Os itens dentro do contêiner são inválidos.");
        }
        entrada.item = atualizado;
        return dados;
      });
    }

    async function sincronizarItemCatalogo(tipoChao, itemAntigo, itemNovo) {
      if (!["item", "arma", "armadura", "mochila", "rig"].includes(tipoChao)) return;
      const nomeAntigo = itemAntigo?.nome?.trim().toLowerCase();
      if (!nomeAntigo) return;

      return alterar((dados) => {
        migrarMarcacoes(dados);
        for (const entrada of dados.itens) {
          if (entrada.retirado) continue; // Não mexe em itens já retirados por jogadores
          const tipoEntrada = entrada.tipo || "item";
          if (tipoEntrada !== tipoChao) continue;
          if (entrada.item?.nome?.trim().toLowerCase() !== nomeAntigo) continue;

          const atualizado = sincronizacao.semPreco(structuredClone(itemNovo));

          // Preserva itens guardados dentro de mochilas ou coletes que estejam no chão
          if ((tipoChao === "mochila" || tipoChao === "rig") && Array.isArray(entrada.item.itens)) {
            atualizado.itens = entrada.item.itens;
          }

          if (inventario.itemChaoValido(tipoChao, atualizado)) {
            entrada.item = atualizado;
          }
        }
        return dados;
      });
    }

    return { ler, adicionar, reservar, reservarLote, decidir, retirar, descartarRetirada, retirarLote, removerDisponiveis, soltarItemJogador, atualizarContainerChao, sincronizarItemCatalogo };
  }
  return { vazio, valido, criar, identidade, marcacoes };
})(typeof module !== "undefined" && module.exports ? require("./sincronizacao-fichas.js") : sincronizacaoFichas,
  typeof module !== "undefined" && module.exports ? require("./inventario-ficha.js") : inventarioFicha);

if (typeof module !== "undefined" && module.exports) module.exports = chaoFicha;
